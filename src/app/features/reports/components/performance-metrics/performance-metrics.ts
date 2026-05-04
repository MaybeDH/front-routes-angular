import { Component, computed, inject, signal } from '@angular/core';
import { RtCard } from '../../../../shared/components/rt-card/rt-card';
import { RtButton } from '../../../../shared/components/rt-button/rt-button';
import { RtProgress, RtProgressVariant } from '../../../../shared/components/rt-progress/rt-progress';
import { RtBadge } from '../../../../shared/components/rt-badge/rt-badge';
import { RtAlert } from '../../../../shared/components/rt-alert/rt-alert';
import { FileText, LucideAngularModule } from 'lucide-angular';
import { rxResource } from '@angular/core/rxjs-interop';
import { ReportsService } from '../../services/reports.service';
import { UserService } from '../../../tenant/service/user.service';
import { Collaborator } from '../../../tenant/interfaces/collaborators.interface';
import { VisitProofsTable } from "../visit-proofs-table/visit-proofs-table";

export interface ChartPoint {
  label: string;
  value: number;
}

export interface Incidence {
  label: string;
  sublabel: string;
  percent: number;
  cases: number;
  progressVariant: RtProgressVariant;
  bg: string;
}

@Component({
  selector: 'app-performance-metrics',
  imports: [RtCard, RtButton, RtProgress, RtAlert, LucideAngularModule, VisitProofsTable],
  templateUrl: './performance-metrics.html',
})
export class PerformanceMetrics {

  // 1. Iconos
  protected readonly FileText = FileText;

  // 2. Servicios
  private readonly reportsService = inject(ReportsService);
  private readonly userService = inject(UserService);

  // 3. Signals de datos
  readonly selectedUserTenantId = signal<string | null>(null);
  readonly startDate = signal<string | null>(null);
  readonly endDate = signal<string | null>(null);

  readonly collaboratorsResource = rxResource({
    stream: () => this.userService.getCollaborators(),
  });

  readonly kpisResource = rxResource({
    params: () => ({
      userTenantId: this.selectedUserTenantId() ?? undefined,
      startDate: this.startDate() ?? undefined,
      endDate: this.endDate() ?? undefined,
    }),
    stream: ({ params }) => this.reportsService.getKpis(params),
  });

  // 4. Signals de UI
  readonly isSaving = signal(false);
  readonly errorMessage = signal<string | null>(null);

  // 5. Computeds
  readonly collaborators = computed<Collaborator[]>(
    () => this.collaboratorsResource.value()?.data ?? []
  );

  readonly kpis = computed(() => {
    const data = this.kpisResource.value()?.data;
    if (!data) return null;

    const totalVisits =
      data.visits.completed +
      data.visits.failed_closed +
      data.visits.failed_other +
      data.visits.skipped;

    const successRate = totalVisits > 0
      ? ((data.visits.completed / totalVisits) * 100).toFixed(1)
      : '0.0';

    const totalFailed =
      data.visits.failed_closed + data.visits.failed_other + data.visits.skipped;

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
    const data = this.kpisResource.value()?.data;
    if (!data) return [];

    const total =
      data.visits.failed_closed + data.visits.failed_other + data.visits.skipped;

    if (total === 0) return [];

    const pct = (n: number) => Math.round((n / total) * 100);

    return [
      {
        label: 'Visitas Fallidas (Cerradas)',
        sublabel: 'No se pudo completar',
        percent: pct(data.visits.failed_closed),
        cases: data.visits.failed_closed,
        progressVariant: 'danger',
        bg: 'bg-rose-500',
      },
      {
        label: 'Visitas Omitidas',
        sublabel: 'Saltadas por el colaborador',
        percent: pct(data.visits.skipped),
        cases: data.visits.skipped,
        progressVariant: 'warning',
        bg: 'bg-amber-400',
      },
      {
        label: 'Otros Fallos',
        sublabel: 'Causas variadas',
        percent: pct(data.visits.failed_other),
        cases: data.visits.failed_other,
        progressVariant: 'accent',
        bg: 'bg-neutral-300',
      },
    ];
  });

  readonly chartData = computed<ChartPoint[]>(() => {
    const data = this.kpisResource.value()?.data;
    if (!data) return [];
    return [
      { label: 'Completadas', value: data.visits.completed },
      { label: 'Fallidas', value: data.visits.failed_closed + data.visits.failed_other },
      { label: 'Omitidas', value: data.visits.skipped },
      { label: 'Canceladas', value: data.routes.cancelled },
    ];
  });

  readonly isLoading = computed(
    () => this.kpisResource.isLoading() || this.collaboratorsResource.isLoading()
  );

  // 6. Métodos
  selectCollaborator(event: Event): void {
    const val = (event.target as HTMLSelectElement).value;
    this.selectedUserTenantId.set(val || null);
  }

  setDate(field: 'start' | 'end', event: Event): void {
    const val = (event.target as HTMLInputElement).value;
    field === 'start'
      ? this.startDate.set(val || null)
      : this.endDate.set(val || null);
  }

  clearFilters(): void {
    this.selectedUserTenantId.set(null);
    this.startDate.set(null);
    this.endDate.set(null);
  }

  getBarHeight(value: number): number {
    const max = Math.max(...this.chartData().map(d => d.value), 1);
    return Math.round((value / max) * 100);
  }
}