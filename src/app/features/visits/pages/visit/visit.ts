import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DatePipe, NgClass } from '@angular/common';
import { RouterLink } from '@angular/router';
import { RtButton } from '../../../../shared/components/rt-button/rt-button';
import { RtBadge } from '../../../../shared/components/rt-badge/rt-badge';
import { RtCard } from '../../../../shared/components/rt-card/rt-card';
import { RtBadgeVariant } from '../../../../shared/components/rt-badge/rt-badge';
import { RtSkeleton } from '../../../../shared/components/rt-skeleton/rt-skeleton';
import {
  ClockCheck,
  ListFilterPlus,
  MapPinHouse,
  SquareCheckBig,
  LucideAngularModule,
  CloudAlert,
  Cloud,
  SquareChevronDown,
  ChevronRight,
} from 'lucide-angular';
import { CloudCheck } from 'lucide-angular/src/icons';
import { ActivityFilter, Filter } from '../../components/filter/filter';
import { VisitFilters, VisitService } from '../../service/visit.service';
import { rxResource } from '@angular/core/rxjs-interop';
import { ToastService } from '../../../../core/services/toast.service';
import { tap } from 'rxjs';
import { HistoryVisits } from '../../models/request/history-visit.response';
import { VisitStatus } from '../../../routes/models/visit/visit.model';

const STATUS_CONFIG: Record<VisitStatus, { label: string; variant: RtBadgeVariant }> = {
  completed: { label: 'Exitosa', variant: 'success' },
  failed_closed: { label: 'Fallida', variant: 'danger' },
  failed_other: { label: 'Omitida', variant: 'warning' },
  skipped: { label: 'Omitida', variant: 'warning' },
};

const BORDER_CLASS: Record<VisitStatus, string> = {
  completed: 'border-rt-success-500',
  failed_closed: 'border-rt-danger-500',
  failed_other: 'border-rt-warning-500',
  skipped: 'border-rt-info-500',
};

@Component({
  selector: 'app-visit',
  imports: [
    DatePipe,
    NgClass,
    RouterLink,
    RtButton,
    RtBadge,
    RtCard,
    RtSkeleton,
    LucideAngularModule,
    Filter,
  ],
  host: { class: 'flex flex-col flex-1 min-h-0 overflow-y-auto' },
  templateUrl: './visit.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class VisitHistory {
  // #region Dependencies
  readonly #visitService = inject(VisitService);
  readonly #toast = inject(ToastService);

  // #endregion

  // #region Icons
  protected readonly ListFilterPlus = ListFilterPlus;
  protected readonly MapPinHouse = MapPinHouse;
  protected readonly ClockCheck = ClockCheck;
  protected readonly CloudAlert = CloudAlert;
  protected readonly CloudCheck = CloudCheck;
  protected readonly SquareCheckBig = SquareCheckBig;
  protected readonly Cloud = Cloud;
  protected readonly SquareChevronDown = SquareChevronDown;
  protected readonly ChevronRight = ChevronRight;

  // #endregion

  // #region State

  protected readonly filterOpen = signal(false);
  readonly #activeFilter = signal<ActivityFilter | null>({
    specificDate: new Date().toISOString().split('T')[0], // hoy
    dateRange: null,
    collaborator: null,
    visitStatus: null,
  });

  // #endregion

  // #region Resource

  protected readonly visitsResource = rxResource<HistoryVisits[], VisitFilters>({
    params: () => this.#buildVisitFilters(this.#activeFilter()),
    stream: ({ params: filters }) =>
      this.#visitService.getVisits(filters).pipe(
        tap({
          error: () =>
            this.#toast.error(
              'Error al cargar visitas',
              'No se pudieron obtener los registros. Intenta nuevamente.',
            ),
        }),
        // el error sigue propagándose solo → resource entra en error() limpiamente
      ),
  });

  // #endregion

  // #region Computed

  protected readonly visits = computed(() =>
    this.visitsResource.hasValue() ? (this.visitsResource.value() ?? []) : [],
  );
  protected readonly totalRecords = computed(() => this.visits().length);
  protected readonly selectedDate = computed(() => this.#resolveDateLabel(this.#activeFilter()));

  // #endregion

  // #region Filter handlers

  protected onFilterChanged(filter: ActivityFilter): void {
    this.#activeFilter.set(filter);
  }

  protected onGenerateReport(filter: ActivityFilter): void {
    this.#activeFilter.set(filter);
    this.filterOpen.set(false);
  }

  // #endregion

  // #region Status helpers

  protected getBorderClass(status: VisitStatus): string {
    return BORDER_CLASS[status] ?? '';
  }

  protected getStatusConfig(status: VisitStatus) {
    return STATUS_CONFIG[status];
  }

  // #endregion

  // #region Private helpers

  #buildVisitFilters(filter: ActivityFilter | null): VisitFilters {
    if (!filter) return {};

    let fromDate = '';
    let toDate = '';

    // Prioridad: fecha específica > rango (Opción A, excluyentes)
    if (filter.specificDate) {
      fromDate = filter.specificDate;
      toDate = filter.specificDate; // mismo día: inicio y fin
    } else if (filter.dateRange?.value) {
      const range = this.#resolveDateRange(filter.dateRange.value);
      fromDate = range.fromDate;
      toDate = range.toDate;
    }

    return {
      ...(filter.visitStatus?.value &&
        filter.visitStatus.value !== 'all' && { status: filter.visitStatus.value }),
      ...(fromDate && { fromDate }),
      ...(toDate && { toDate }),
      ...(filter.collaborator?.value &&
        filter.collaborator.value !== 'all' && { userTenantId: filter.collaborator.value }),
    };
  }

  #resolveDateRange(dateRange: string): { fromDate: string; toDate: string } {
    const today = new Date();
    const toDate = today.toISOString().split('T')[0];

    const daysMap: Record<string, number> = { last7: 7, last30: 30, last90: 90 };
    const days = daysMap[dateRange];
    if (!days) return { fromDate: '', toDate: '' };

    const from = new Date(today);
    from.setDate(today.getDate() - days);
    return { fromDate: from.toISOString().split('T')[0], toDate };
  }

  #resolveDateLabel(filter: ActivityFilter | null): string {
    if (!filter) return 'Todos';
    if (filter.specificDate) return filter.specificDate; // o formatéala bonito
    const labels: Record<string, string> = {
      last7: 'Últimos 7 días',
      last30: 'Últimos 30 días',
      last90: 'Últimos 90 días',
      custom: 'Personalizado',
    };
    return labels[filter.dateRange?.value ?? ''] ?? 'Todos';
  }
  protected readonly activeFilterChips = computed<string[]>(() => {
    const filter = this.#activeFilter();
    if (!filter) return [];
    const chips: string[] = [];

    if (filter.collaborator?.value && filter.collaborator.value !== 'all') {
      chips.push(`Colaborador: ${filter.collaborator.label}`);
    }
    if (filter.visitStatus?.value && filter.visitStatus.value !== 'all') {
      chips.push(`Estado: ${filter.visitStatus.label}`);
    }
    return chips;
  });
  protected readonly activeFilterValue = computed(() => this.#activeFilter());
  // #endregion
}
