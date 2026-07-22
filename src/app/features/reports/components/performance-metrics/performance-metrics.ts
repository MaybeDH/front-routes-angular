import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FileText, LucideAngularModule } from 'lucide-angular';

import { ReportsService } from '../../services/reports.service';
import { UserService } from '../../../tenant/service/user.service';
import { Collaborator } from '../../../tenant/interfaces/collaborators.interface';

import { RtAlert } from '../../../../shared/components/rt-alert/rt-alert';
import { RtButton } from '../../../../shared/components/rt-button/rt-button';
import { RtCard } from '../../../../shared/components/rt-card/rt-card';
import {
  RtProgress,
  RtProgressVariant,
} from '../../../../shared/components/rt-progress/rt-progress';
import { RtSelect } from '../../../../shared/components/rt-select';
import { VisitProofsTable } from '../visit-proofs-table/visit-proofs-table';
import { ToastService } from '../../../../core/services/toast.service';
import { RtSkeleton } from '../../../../shared/components/rt-skeleton/rt-skeleton';
import { KpiCards } from '../kpi-cards/kpi-cards';
import { VisitFrecuencyTable } from '../visit-frecuency-table/visit-frecuency-table';
import { VisitFrequencyItem } from '../../models/response/visit-frecuency-item';
import { PdfExportService } from '../../services/pdf-export.service';
import { KpiFilters } from '../../models/request/kpi-filters';

// #region Tipos de dominio visual

export interface ChartBar {
  label: string;
  value: number;
  colorClass: string;
}

export interface Incidence {
  label: string;
  sublabel: string;
  percent: number;
  cases: number;
  progressVariant: RtProgressVariant;
  bg: string;
}

// #endregion

@Component({
  selector: 'app-performance-metrics',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    LucideAngularModule,
    RtAlert,
    RtButton,
    RtCard,
    RtProgress,
    RtSelect,
    VisitProofsTable,
    RtSkeleton,
    KpiCards,
    VisitFrecuencyTable,
  ],
  templateUrl: './performance-metrics.html',
})
export class PerformanceMetrics {
  // #region Icons
  protected readonly FileText = FileText;
  // #endregion

  // #region Services
  private readonly reportsService = inject(ReportsService);
  private readonly userService = inject(UserService);
  private readonly pdfExportService = inject(PdfExportService);
  readonly #toast = inject(ToastService);
  // #endregion

  // #region Signals
  readonly isExporting = signal(false);
  readonly selectedCollaborator = signal<Collaborator | null>(null);
  readonly startDate = signal<string | null>(null);
  readonly endDate = signal<string | null>(null);

// Frecuencia (paginada + filtros propios)
readonly freqPage = signal(1);
readonly freqSearch = signal<string>('');
readonly freqTemplateId = signal<string | null>(null);
private searchDebounce?: ReturnType<typeof setTimeout>;
// #endregion
  

  // #region Resources
  readonly collaboratorsResource = rxResource<Collaborator[], void>({
    stream: () => this.userService.getCollaborators(),
  });

  readonly kpisResource = rxResource({
    params: () => ({
      collaboratorId: this.selectedCollaborator()?.userTenantId ?? undefined,
      startDate: this.startDate() ?? undefined,
      endDate: this.endDate() ?? undefined,
    }),
    stream: ({ params }) => this.reportsService.getKpis(params),
  });
  readonly frequencyResource = rxResource({
    params: () => ({
    page: this.freqPage(),
    limit: 10,
    search: this.freqSearch() || undefined,
    templateId: this.freqTemplateId() ?? undefined,
  }),
  stream: ({ params }) => this.reportsService.getVisitFrecuency(params),
  });
  // #endregion

  // #region Computeds — dominio
  readonly frequency = computed<VisitFrequencyItem[]>(() =>
  this.frequencyResource.hasValue() ? (this.frequencyResource.value()?.items ?? []) : [],
);

readonly freqMeta = computed(() => {
  const v = this.frequencyResource.hasValue() ? this.frequencyResource.value() : null;
  return {
    page: v?.page ?? 1,
    totalPages: v?.totalPages ?? 1,
    total: v?.total ?? 0,
  };
});
  readonly collaborators = computed<Collaborator[]>(() =>
    this.collaboratorsResource.hasValue() ? (this.collaboratorsResource.value() ?? []) : [],
  );

  readonly isLoading = computed(
    () =>
      this.kpisResource.isLoading() ||
      this.collaboratorsResource.isLoading() ||
      this.frequencyResource.isLoading(),
  );

  readonly kpis = computed(() => {
    if (!this.kpisResource.hasValue()) return null;
    const data = this.kpisResource.value();
    if (!data) return null;

    const totalVisits =
      data.visits.completed +
      data.visits.failed_closed +
      data.visits.failed_other +
      data.visits.skipped;

    const totalFailed = data.visits.failed_closed + data.visits.failed_other + data.visits.skipped;

    const successRate =
      totalVisits > 0 ? ((data.visits.completed / totalVisits) * 100).toFixed(1) : '0.0';

    return {
      routesCompleted: data.routes.completed,
      routesCancelled: data.routes.cancelled,
      visitsCompleted: data.visits.completed,
      successRate,
      totalVisits,
      totalFailed,
    };
  });

  readonly incidences = computed<Incidence[]>(() => {
    if (!this.kpisResource.hasValue()) return [];
    const data = this.kpisResource.value();
    if (!data) return [];

    const total = data.visits.failed_closed + data.visits.failed_other + data.visits.skipped;

    if (total === 0) return [];

    const pct = (n: number) => Math.round((n / total) * 100);

    return [
      {
        label: 'Visitas Fallidas (Cerradas)',
        sublabel: 'No se pudo completar',
        percent: pct(data.visits.failed_closed),
        cases: data.visits.failed_closed,
        progressVariant: 'danger' as RtProgressVariant,
        bg: 'bg-rose-500',
      },
      {
        label: 'Visitas Omitidas',
        sublabel: 'Saltadas por el colaborador',
        percent: pct(data.visits.skipped),
        cases: data.visits.skipped,
        progressVariant: 'warning' as RtProgressVariant,
        bg: 'bg-amber-400',
      },
      {
        label: 'Otros Fallos',
        sublabel: 'Causas variadas',
        percent: pct(data.visits.failed_other),
        cases: data.visits.failed_other,
        progressVariant: 'accent' as RtProgressVariant,
        bg: 'bg-neutral-300',
      },
    ];
  });
  // #endregion

  // #region Computeds — gráfico SVG
  protected readonly svgHeight = 160;
  private readonly barPadding = 0.3;
  readonly svgWidth = signal(400);
  private readonly chartContainer = viewChild<ElementRef>('chartContainer');

  constructor() {
    effect(() => {
      const hasError = this.collaboratorsResource.error() || this.kpisResource.error();
      if (hasError) {
        this.#toast.error(
          'Error al cargar métricas',
          'No se pudieron obtener los datos. Intenta nuevamente.',
        );
      }
    });

    // ResizeObserver — igual que antes
    effect(() => {
      const el = this.chartContainer()?.nativeElement;
      if (!el) return;
      const ro = new ResizeObserver((entries) => {
        const width = entries[0]?.contentRect.width;
        if (width > 0) this.svgWidth.set(Math.floor(width));
      });
      ro.observe(el);
      return () => ro.disconnect();
    });
  }

  readonly chartBars = computed<ChartBar[]>(() => {
    if (!this.kpisResource.hasValue()) return [];
    const data = this.kpisResource.value();
    if (!data) return [];

    return [
      { label: 'Completadas', value: data.visits.completed, colorClass: 'fill-emerald-500' },
      {
        label: 'Fallidas',
        value: data.visits.failed_closed + data.visits.failed_other,
        colorClass: 'fill-rose-500',
      },
      { label: 'Omitidas', value: data.visits.skipped, colorClass: 'fill-amber-400' },
      { label: 'Canceladas', value: data.routes.cancelled, colorClass: 'fill-neutral-400' },
    ];
  });

  readonly showEmptyChart = computed(() => {
    const bars = this.chartBars();
    return bars.length > 0 && bars.every((b) => b.value === 0);
  });

  readonly chartRects = computed(() => {
    const bars = this.chartBars();
    if (!bars.length) return [];

    const maxValue = Math.max(...bars.map((b) => b.value), 1);
    const slotWidth = this.svgWidth() / bars.length;
    const barWidth = slotWidth * (1 - this.barPadding);
    const gap = slotWidth * this.barPadding;

    return bars.map((bar, i) => {
      const barHeight = bar.value > 0 ? Math.max((bar.value / maxValue) * this.svgHeight, 4) : 2;
      const x = i * slotWidth + gap / 2;
      const y = this.svgHeight - barHeight;
      return { ...bar, x, y, barWidth, barHeight };
    });
  });
  // #endregion

  // #region Actions
  selectCollaborator(value: Collaborator | Collaborator[] | null): void {
    const collaborator = Array.isArray(value) ? (value[0] ?? null) : value;
    this.selectedCollaborator.set(collaborator);
  }

  setStartDate(event: Event): void {
    this.startDate.set((event.target as HTMLInputElement).value || null);
  }

  setEndDate(event: Event): void {
    this.endDate.set((event.target as HTMLInputElement).value || null);
  }

  clearFilters(): void {
    this.selectedCollaborator.set(null);
    this.startDate.set(null);
    this.endDate.set(null);
  }
  onFreqSearch(event: Event): void {
  const value = (event.target as HTMLInputElement).value;
  clearTimeout(this.searchDebounce);
  this.searchDebounce = setTimeout(() => {
    this.freqPage.set(1);       // reset a página 1 al buscar
    this.freqSearch.set(value);
  }, 300);
}

prevFreqPage(): void {
  if (this.freqPage() > 1) this.freqPage.update((p) => p - 1);
}

nextFreqPage(): void {
  if (this.freqPage() < this.freqMeta().totalPages) this.freqPage.update((p) => p + 1);
}
exportPdf(): void {
  if (this.isExporting()) return; // evita doble click

  this.isExporting.set(true);

  const filters: KpiFilters = {
    collaboratorId: this.selectedCollaborator()?.userTenantId ?? undefined,
    startDate: this.startDate() ?? undefined,
    endDate: this.endDate() ?? undefined,
  };

  this.pdfExportService.exportKpisPdf(filters).subscribe({
    next: (blob) => {
      const stamp = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
      this.pdfExportService.triggerDownload(blob, `reporte-kpis-${stamp}.pdf`);
      this.isExporting.set(false);
    },
    error: () => {
      this.#toast.error('Error al exportar', 'No se pudo generar el PDF. Intenta nuevamente.');
      this.isExporting.set(false);
    },
  });
}
  // #endregion
}
