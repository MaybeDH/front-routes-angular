import { computed, inject, Injectable, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { ToastService } from '../../../core/services/toast.service';
import { RouteTemplateService } from '../../routes/services/route-template.service';
import { UserService } from '../../tenant/service/user.service';
import { WaypointService } from '../../waypoints/services/waypoints.service';
import { AnalyticsFilters } from '../models/request/analytics-filters';
import { AnalyticsMetric } from '../models/response/analytics-report';
import { ReportsService } from './reports.service';

export interface SelectOption {
  id: string;
  name: string;
}

/**
 * Route-scoped state shared by every analytics screen. Keeping it here means
 * changing screens does not reset filters or issue duplicate analytics calls.
 */
@Injectable()
export class ReportsAnalyticsStore {
  private readonly reports = inject(ReportsService);
  private readonly users = inject(UserService);
  private readonly templates = inject(RouteTemplateService);
  private readonly waypoints = inject(WaypointService);
  private readonly toast = inject(ToastService);

  readonly collaboratorId = signal('');
  readonly templateId = signal('');
  readonly waypointId = signal('');
  readonly range = signal<'month' | '1' | '2' | '30' | 'custom'>('month');
  readonly startDate = signal(this.firstDayOfMonth());
  readonly endDate = signal(this.today());
  readonly isExporting = signal(false);
  readonly filters = computed<AnalyticsFilters>(() => ({
    startDate: this.startDate(),
    endDate: this.endDate(),
    ...(this.collaboratorId() && { collaboratorId: this.collaboratorId() }),
    ...(this.templateId() && { templateId: this.templateId() }),
    ...(this.waypointId() && { waypointId: this.waypointId() }),
  }));
  readonly analyticsResource = rxResource({
    params: () => this.filters(),
    stream: ({ params }) => this.reports.getAnalytics(params),
  });
  readonly calendarResource = rxResource({
    params: () => this.filters(),
    stream: ({ params }) => this.reports.getActivityCalendar(params),
  });
  readonly trendResource = rxResource({
    params: () => this.filters(),
    stream: ({ params }) => this.reports.getAnalyticsTrend(params),
  });
  readonly collaboratorsResource = rxResource<SelectOption[], void>({
    stream: () =>
      this.users
        .getCollaborators()
        .pipe(
          map((items) => items.map((item) => ({ id: item.userTenantId, name: item.fullName }))),
        ),
  });
  readonly templatesResource = rxResource<SelectOption[], void>({
    stream: () =>
      this.templates
        .findAllRouteTemplatesLite()
        .pipe(map((response) => response.data.map((item) => ({ id: item.id, name: item.name })))),
  });
  readonly waypointsResource = rxResource<SelectOption[], void>({
    stream: () =>
      this.waypoints
        .getAll()
        .pipe(map((response) => response.data.map((item) => ({ id: item.id, name: item.name })))),
  });
  readonly data = computed(() => this.analyticsResource.value() ?? null);
  readonly noData = computed(() => !!this.data() && !this.data()!.hasData);
  readonly isApplying = computed(
    () =>
      this.analyticsResource.isLoading() ||
      this.calendarResource.isLoading() ||
      this.trendResource.isLoading(),
  );
  readonly activeFilterCount = computed(
    () => [this.collaboratorId(), this.templateId(), this.waypointId()].filter(Boolean).length,
  );

  setRange(range: 'month' | '1' | '2' | '30'): void {
    this.range.set(range);
    const end = this.today();
    const start = new Date(`${end}T00:00:00-04:00`);
    if (range === 'month') this.startDate.set(this.firstDayOfMonth());
    else {
      start.setDate(start.getDate() - (Number(range) - 1));
      this.startDate.set(this.iso(start));
    }
    this.endDate.set(end);
  }

  onCustomDate(kind: 'start' | 'end', event: Event): void {
    this.range.set('custom');
    const value = (event.target as HTMLInputElement).value;
    if (kind === 'start') this.startDate.set(value);
    else this.endDate.set(value);
    this.enforceMaximumRange();
  }

  onFilter(kind: 'collaborator' | 'template' | 'waypoint', option: SelectOption | null): void {
    const value = option?.id ?? '';
    if (kind === 'collaborator') this.collaboratorId.set(value);
    if (kind === 'template') this.templateId.set(value);
    if (kind === 'waypoint') this.waypointId.set(value);
  }

  clearFilters(): void {
    this.collaboratorId.set('');
    this.templateId.set('');
    this.waypointId.set('');
    this.setRange('month');
    this.toast.info('Filtros restablecidos', 'Mostrando el mes actual para toda la operación.');
  }

  refresh(): void {
    this.analyticsResource.reload();
    this.calendarResource.reload();
    this.trendResource.reload();
    this.toast.info('Actualizando resultados', 'Los datos se volverán a consultar ahora.');
  }

  exportPdf(): void {
    if (this.isExporting() || this.noData()) return;
    this.isExporting.set(true);
    this.reports.exportAnalyticsPdf(this.filters()).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `reporte-analiticas-${this.endDate()}.pdf`;
        link.click();
        URL.revokeObjectURL(url);
        this.isExporting.set(false);
        this.toast.success('PDF generado', 'La descarga del reporte ya comenzó.');
      },
      error: () => {
        this.toast.error('No se pudo exportar el PDF', 'Intentá nuevamente.');
        this.isExporting.set(false);
      },
    });
  }

  metricValue(metric: AnalyticsMetric): string {
    if (metric.value === null) return 'No disponible';
    if (metric.unit === 'percent') return `${metric.value.toFixed(1)}%`;
    if (metric.unit === 'minutes') return `${metric.value.toFixed(0)} min`;
    if (metric.unit === 'hours') return `${metric.value.toFixed(1)} h`;
    if (metric.unit === 'per_hour') return `${metric.value.toFixed(1)} / h`;
    return metric.value.toLocaleString('es-BO');
  }

  comparison(metric: AnalyticsMetric): string {
    const name = Object.entries(this.data()?.metrics ?? {}).find(
      ([, value]) => value === metric,
    )?.[0];
    const comparison = name ? this.data()?.comparison.metrics[name] : undefined;
    if (!this.data()?.comparison.available || !comparison || comparison.absoluteChange === null)
      return 'Sin comparación anterior';
    const delta = comparison.absoluteChange;
    if (metric.unit === 'percent')
      return `${delta >= 0 ? '+' : ''}${delta.toFixed(1)} puntos vs. período anterior`;
    return `${delta >= 0 ? '+' : ''}${delta.toFixed(1)}${metric.unit === 'minutes' ? ' min' : ''}${comparison.percentChange === null ? '' : ` (${comparison.percentChange >= 0 ? '+' : ''}${comparison.percentChange.toFixed(1)}%)`} vs. período anterior`;
  }

  private enforceMaximumRange(): void {
    const start = new Date(`${this.startDate()}T00:00:00-04:00`);
    const end = new Date(`${this.endDate()}T00:00:00-04:00`);
    if (end < start) {
      this.endDate.set(this.startDate());
      return;
    }
    if ((end.getTime() - start.getTime()) / 86400000 > 29) {
      const max = new Date(start);
      max.setDate(max.getDate() + 29);
      this.endDate.set(this.iso(max));
      this.toast.warning(
        'El intervalo máximo es de 30 días',
        'La fecha final se ajustó automáticamente.',
      );
    }
  }
  private today(): string {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/La_Paz' }).format(new Date());
  }
  private firstDayOfMonth(): string {
    const now = new Date();
    return `${new Intl.DateTimeFormat('en-CA', { timeZone: 'America/La_Paz', year: 'numeric', month: '2-digit' }).format(now)}-01`;
  }
  private iso(date: Date): string {
    return date.toISOString().slice(0, 10);
  }
}
