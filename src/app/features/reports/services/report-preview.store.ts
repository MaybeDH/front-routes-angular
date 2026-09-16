import { computed, DestroyRef, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { map } from 'rxjs';
import { ToastService } from '../../../core/services/toast.service';
import { RouteTemplateService } from '../../routes/services/route-template.service';
import { UserService } from '../../tenant/service/user.service';
import { WaypointService } from '../../waypoints/services/waypoints.service';
import {
  ReportCatalogEntry,
  ReportDocument,
  ReportFilterSpec,
  ReportOrientation,
} from '../models/report-document';
import { resourceList, resourceValue } from '../../../core/utils/resource';
import { PdfmakeRendererService } from './pdfmake-renderer.service';
import { ReportsApiService } from './reports-api.service';

export interface SelectOption {
  id: string;
  name: string;
}

const DAY_MS = 86_400_000;
/** Dates are read in the operation's timezone, never the browser's. */
const TIMEZONE = 'America/La_Paz';

/**
 * State for a single report preview.
 *
 * The definition is fetched once per filter change; toggling a section or
 * flipping the orientation never hits the network, it only re-renders the
 * definition already in memory.
 */
@Injectable()
export class ReportPreviewStore {
  private readonly api = inject(ReportsApiService);
  private readonly renderer = inject(PdfmakeRendererService);
  private readonly users = inject(UserService);
  private readonly templateService = inject(RouteTemplateService);
  private readonly waypointService = inject(WaypointService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly reportId = signal('');
  readonly entry = signal<ReportCatalogEntry | null>(null);
  readonly filterValues = signal<Record<string, string>>({});
  readonly excludedSections = signal<readonly string[]>([]);
  /** Null keeps whatever orientation the document declares. */
  readonly orientationOverride = signal<ReportOrientation | null>(null);

  readonly previewUrl = signal<string | null>(null);
  readonly isRendering = signal(false);
  readonly isDownloading = signal(false);

  /**
   * Guards against a slow render finishing after a newer one and painting a
   * stale PDF: only the newest generation is allowed to publish its result.
   */
  private renderGeneration = 0;

  readonly documentResource = rxResource({
    params: () => {
      const id = this.reportId();
      return id ? { id, filters: this.filterValues() } : undefined;
    },
    stream: ({ params }) => this.api.getDocument(params.id, params.filters),
  });

  /**
   * Guarded on purpose: `value()` throws while the resource is in an error
   * state, and reading it directly is what made a 400 blow up inside the
   * render effect, leaving the screen stuck on "loading" instead of showing
   * the error. See `resourceValue`.
   */
  readonly document = resourceValue(this.documentResource);
  readonly isLoading = computed(() => this.documentResource.isLoading());

  /**
   * Explains the failure in the UI's language. The backend answers in English,
   * so the case we can recognise is translated and anything else falls back to
   * a generic sentence, keeping the raw text as a secondary detail.
   */
  readonly errorMessage = computed(() => {
    if (!this.documentResource.error()) return null;
    const max = this.maxRangeDays();
    if (max && this.backendMessage()?.includes('cannot exceed'))
      return `El período no puede superar los ${max} días. Acortá el rango de fechas.`;
    return 'No pudimos armar este reporte con estos filtros. Probá cambiar el período o actualizar.';
  });

  /** Raw server text, shown small so the cause stays traceable. */
  readonly errorDetail = computed(() => this.backendMessage());

  readonly hasError = computed(() => !!this.documentResource.error());

  readonly noData = computed(() => {
    const document = this.document();
    return !!document && !document.hasData;
  });

  readonly sections = computed(() => this.document()?.sections ?? []);
  readonly includedSections = computed(() =>
    this.sections()
      .map((section) => section.key)
      .filter((key) => !this.excludedSections().includes(key)),
  );
  /**
   * A report built as a fixed form owns its orientation: rotating it splits every
   * page in two instead of widening it, so the switch is hidden and ignored.
   */
  readonly orientationLocked = computed(() => !!this.entry()?.fixedOrientation);
  readonly orientation = computed<ReportOrientation>(() => {
    const entry = this.entry();
    if (entry?.fixedOrientation) return entry.defaultOrientation;
    return this.orientationOverride() ?? this.document()?.pageOrientation ?? 'landscape';
  });
  readonly activeFilterCount = computed(
    () =>
      Object.entries(this.filterValues()).filter(
        ([key, value]) => !!value && key !== 'startDate' && key !== 'endDate',
      ).length,
  );
  readonly maxRangeDays = computed(() => this.entry()?.maxRangeDays ?? null);

  /**
   * Bounds handed to the date pickers so out-of-range days are simply not
   * selectable. The clamp in `setFilter` still runs — these only stop the user
   * from aiming at a date that would be corrected anyway.
   */
  readonly startDateMax = computed(() => this.filterValues()['endDate'] || undefined);
  readonly endDateMin = computed(() => this.filterValues()['startDate'] || undefined);
  readonly endDateMax = computed(() => {
    const start = this.filterValues()['startDate'];
    const max = this.maxRangeDays();
    if (!start || !max) return undefined;
    return this.iso(Date.parse(`${start}T00:00:00Z`) + (max - 1) * DAY_MS);
  });

  readonly collaboratorsResource = rxResource<SelectOption[], void>({
    stream: () =>
      this.users.getMembers().pipe(
        map((items) =>
          items.map((item) => ({
            id: item.userTenantId,
            name: item.fullName,
          })),
        ),
      ),
  });
  readonly templatesResource = rxResource<SelectOption[], void>({
    stream: () =>
      this.templateService
        .findAllRouteTemplatesLite()
        .pipe(map((response) => response.data.map((item) => ({ id: item.id, name: item.name })))),
  });
  readonly waypointsResource = rxResource<SelectOption[], void>({
    stream: () =>
      this.waypointService
        .getAll()
        .pipe(map((response) => response.data.map((item) => ({ id: item.id, name: item.name })))),
  });

  /**
   * The only option list that follows the filters, and the only one gated on the
   * report needing it: a tenant piles up route runs far faster than clients or
   * collaborators, so an unfiltered select stops being usable within a month —
   * and every other report would pay for a request it never reads.
   */
  readonly executionsResource = rxResource({
    params: () => {
      const usesExecutions = this.entry()?.filters.some(
        (filter) => filter.optionsSource === 'executions',
      );
      if (!usesExecutions) return undefined;
      const values = this.filterValues();
      return {
        startDate: values['startDate'] ?? '',
        endDate: values['endDate'] ?? '',
      };
    },
    stream: ({ params }) => this.api.getExecutionOptions(params),
  });

  /** Option lists a failing lookup must not be able to crash the screen with. */
  readonly collaborators = resourceList(this.collaboratorsResource);
  readonly executionOptions = resourceList(this.executionsResource);
  readonly templates = resourceList(this.templatesResource);
  readonly waypointOptions = resourceList(this.waypointsResource);

  constructor() {
    // Reads the inputs reactively, then leaves the tracked context before doing
    // anything: the render writes `previewUrl`, which `replacePreviewUrl` also
    // reads to revoke the old object URL. Without `untracked` that read would
    // make the effect depend on a signal it writes.
    effect(() => {
      const document = this.document();
      const included = this.includedSections();
      const orientation = this.orientation();

      untracked(() => {
        if (!document) {
          this.replacePreviewUrl(null);
          return;
        }
        void this.render(document, included, orientation);
      });
    });

    this.destroyRef.onDestroy(() => this.replacePreviewUrl(null));
  }

  /** Seeds the store from the route: report id plus any incoming query filters. */
  open(entry: ReportCatalogEntry, incoming: Record<string, string>): void {
    this.entry.set(entry);
    this.excludedSections.set([]);
    this.orientationOverride.set(null);
    this.filterValues.set(this.initialFilters(entry.filters, incoming));
    this.reportId.set(entry.id);
  }

  /**
   * Applies a filter, keeping the date range inside the limit the catalog
   * declares. Clamping here is what stops the backend from rejecting the
   * period with a 400 the user cannot act on.
   */
  setFilter(key: string, value: string): void {
    // Clamping warns through the toast service, so it stays outside the signal
    // update callback, which must remain a pure computation.
    const next = { ...this.filterValues(), [key]: value };
    this.filterValues.set(
      key === 'startDate' || key === 'endDate' ? this.clampRange(next, key) : next,
    );
  }

  toggleSection(key: string): void {
    this.excludedSections.update((current) =>
      current.includes(key) ? current.filter((item) => item !== key) : [...current, key],
    );
  }

  isSectionIncluded(key: string): boolean {
    return !this.excludedSections().includes(key);
  }

  setOrientation(orientation: ReportOrientation): void {
    this.orientationOverride.set(orientation);
  }

  reload(): void {
    this.documentResource.reload();
  }

  async download(): Promise<void> {
    const document = this.document();
    if (!document || this.isDownloading()) return;
    this.isDownloading.set(true);
    try {
      await this.renderer.download(document, {
        includeSections: this.includedSections(),
        orientation: this.orientation(),
      });
      this.toast.success('Reporte descargado', 'El PDF es exactamente el que estabas viendo.');
    } catch {
      this.toast.error('No se pudo generar el PDF', 'Intentá nuevamente.');
    } finally {
      this.isDownloading.set(false);
    }
  }

  private async render(
    document: ReportDocument,
    includeSections: string[],
    orientation: ReportOrientation,
  ): Promise<void> {
    const generation = ++this.renderGeneration;
    this.isRendering.set(true);
    try {
      const blob = await this.renderer.toBlob(document, {
        includeSections,
        orientation,
      });
      if (generation !== this.renderGeneration) return;
      this.replacePreviewUrl(URL.createObjectURL(blob));
    } catch {
      if (generation !== this.renderGeneration) return;
      this.replacePreviewUrl(null);
      this.toast.error(
        'No se pudo generar la vista previa',
        'Revisá los filtros e intentá otra vez.',
      );
    } finally {
      if (generation === this.renderGeneration) this.isRendering.set(false);
    }
  }

  /** Swaps the preview object URL, releasing the previous one. */
  private replacePreviewUrl(next: string | null): void {
    const previous = untracked(() => this.previewUrl());
    if (previous) URL.revokeObjectURL(previous);
    this.previewUrl.set(next);
  }

  /**
   * Keeps `startDate`/`endDate` ordered and within `maxRangeDays`, moving the
   * date the user did not just touch. Warns once so the correction is visible.
   */
  private clampRange(
    values: Record<string, string>,
    edited: 'startDate' | 'endDate',
  ): Record<string, string> {
    const startDate = values['startDate'];
    const endDate = values['endDate'];
    if (!startDate || !endDate) return values;

    if (startDate > endDate) {
      this.toast.warning(
        'Revisá las fechas',
        'La fecha inicial no puede ser posterior a la final.',
      );
      return edited === 'startDate'
        ? { ...values, endDate: startDate }
        : { ...values, startDate: endDate };
    }

    const max = this.maxRangeDays();
    if (!max) return values;

    const start = Date.parse(`${startDate}T00:00:00Z`);
    const end = Date.parse(`${endDate}T00:00:00Z`);
    if (Math.floor((end - start) / DAY_MS) + 1 <= max) return values;

    this.toast.warning(
      `El período máximo es de ${max} días`,
      'Ajustamos la otra fecha para que el reporte se pueda generar.',
    );
    return edited === 'startDate'
      ? { ...values, endDate: this.iso(start + (max - 1) * DAY_MS) }
      : { ...values, startDate: this.iso(end - (max - 1) * DAY_MS) };
  }

  private initialFilters(
    specs: ReportFilterSpec[],
    incoming: Record<string, string>,
  ): Record<string, string> {
    const values: Record<string, string> = {};
    for (const spec of specs) {
      if (incoming[spec.key]) {
        values[spec.key] = incoming[spec.key];
        continue;
      }
      if (spec.key === 'startDate') values[spec.key] = this.firstDayOfMonth();
      else if (spec.key === 'endDate') values[spec.key] = this.today();
      else values[spec.key] = '';
    }
    // Incoming query params come from another screen and are not trusted to
    // respect this report's limit.
    return values['startDate'] && values['endDate'] ? this.clampRange(values, 'startDate') : values;
  }

  private today(): string {
    return new Intl.DateTimeFormat('en-CA', { timeZone: TIMEZONE }).format(new Date());
  }

  private firstDayOfMonth(): string {
    return `${new Intl.DateTimeFormat('en-CA', {
      timeZone: TIMEZONE,
      year: 'numeric',
      month: '2-digit',
    }).format(new Date())}-01`;
  }

  private iso(timestamp: number): string {
    return new Date(timestamp).toISOString().slice(0, 10);
  }

  private backendMessage(): string | null {
    const body = (this.documentResource.error() as HttpErrorResponse | undefined)?.error as
      { message?: string } | undefined;
    return body?.message ?? null;
  }
}
