import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  untracked,
} from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { rxResource } from '@angular/core/rxjs-interop';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import {
  ArrowLeft,
  Download,
  FileText,
  Filter,
  LucideAngularModule,
  RefreshCw,
} from 'lucide-angular';
import { RtButton } from '../../../../shared/components/rt-button/rt-button';
import { RtSelect } from '../../../../shared/components/rt-select';
import { RtDatepicker } from '../../../../shared/components/rt-datepicker';
import { ReportOrientation } from '../../models/report-document';
import { ReportPreviewStore, SelectOption } from '../../services/report-preview.store';
import { resourceList } from '../../../../core/utils/resource';
import { ReportsApiService } from '../../services/reports-api.service';

@Component({
  selector: 'app-report-preview',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, LucideAngularModule, RtButton, RtSelect, RtDatepicker],
  providers: [ReportPreviewStore],
  host: { class: 'flex flex-col flex-1 min-h-0' },
  templateUrl: './report-preview.html',
})
export default class ReportPreview {
  /** Bound from the `:reportId` route parameter. */
  readonly reportId = input<string>('');

  private readonly api = inject(ReportsApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly sanitizer = inject(DomSanitizer);

  protected readonly store = inject(ReportPreviewStore);
  protected readonly ArrowLeft = ArrowLeft;
  protected readonly Download = Download;
  protected readonly FileText = FileText;
  protected readonly Filter = Filter;
  protected readonly RefreshCw = RefreshCw;

  private readonly catalogResource = rxResource({
    stream: () => this.api.getCatalog(),
  });
  private readonly catalog = resourceList(this.catalogResource);

  protected readonly notFound = computed(
    () =>
      this.catalogResource.hasValue() &&
      !this.catalog().some((item) => item.id === this.reportId()),
  );

  /**
   * Blob URLs are safe here: they are produced by this page from a PDF it just
   * rendered in memory, never from user or server-supplied markup.
   */
  protected readonly safePreviewUrl = computed<SafeResourceUrl | null>(() => {
    const url = this.store.previewUrl();
    return url ? this.sanitizer.bypassSecurityTrustResourceUrl(url) : null;
  });

  constructor() {
    // `open()` resets filters and sections, so it runs once per report: the
    // guard stops a catalog refetch from wiping what the user already chose.
    // The writes happen untracked because this effect must not depend on the
    // store signals it seeds.
    effect(() => {
      const catalog = this.catalog();
      const id = this.reportId();
      if (!catalog.length || !id) return;

      untracked(() => {
        if (this.store.entry()?.id === id) return;
        const entry = catalog.find((item) => item.id === id);
        if (entry)
          this.store.open(entry, {
            ...this.route.snapshot.queryParams,
          } as Record<string, string>);
      });
    });
  }

  protected optionsFor(source: string | undefined): SelectOption[] {
    if (source === 'collaborators') return this.store.collaborators();
    if (source === 'templates') return this.store.templates();
    if (source === 'waypoints') return this.store.waypointOptions();
    if (source === 'executions') return this.store.executionOptions();
    return [];
  }

  /** `valueFormat` defaults to 'iso', so the picker hands over YYYY-MM-DD. */
  protected onDateChange(key: string, value: string | null): void {
    this.store.setFilter(key, value ?? '');
  }

  /** Keeps the end date from being picked before the start date. */
  protected minDateFor(key: string): string | undefined {
    return key === 'endDate' ? this.store.endDateMin() : undefined;
  }

  /** Makes the report's maximum period unreachable in the calendar itself. */
  protected maxDateFor(key: string): string | undefined {
    if (key === 'startDate') return this.store.startDateMax();
    if (key === 'endDate') return this.store.endDateMax();
    return undefined;
  }

  protected onSelect(key: string, option: SelectOption | null): void {
    this.store.setFilter(key, option?.id ?? '');
  }

  protected setOrientation(orientation: ReportOrientation): void {
    this.store.setOrientation(orientation);
  }
}
