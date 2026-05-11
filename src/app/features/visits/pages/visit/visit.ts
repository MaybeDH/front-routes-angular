import { Component, signal, computed, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RtButton } from '../../../../shared/components/rt-button/rt-button';
import { RtBadge } from '../../../../shared/components/rt-badge/rt-badge';
import { RtCard } from '../../../../shared/components/rt-card/rt-card';
import { RtBadgeVariant } from '../../../../shared/components/rt-badge/rt-badge';
import {
  ClockCheck,
  ListFilterPlus,
  MapPinHouse,
  SquareCheckBig,
  LucideAngularModule,
  SquareX,
  CloudAlert,
  Cloud,
  SquareChevronDown,
} from 'lucide-angular';
import { CloudCheck } from 'lucide-angular/src/icons';
import { ActivityFilter, Filter } from '../../components/filter/filter';
import { VisitFilters, VisitService } from '../../service/visit.service';
import { tap } from 'rxjs';
import { rxResource } from '@angular/core/rxjs-interop';
import { HistoryVisits } from '../../../../models/visits/history-visit.response';
import { SyncStatus } from '../../../../models/visits/enums/sync-status.enum';
import { VisitStatus } from '../../../../models/visits/enums/status-visit.enum';

const STATUS_CONFIG: Record<VisitStatus, { label: string; variant: RtBadgeVariant }> = {
  completed:    { label: 'Exitosa', variant: 'success' },
  failed_closed:{ label: 'Fallida', variant: 'danger' },
  failed_other: { label: 'Omitida', variant: 'warning' },
  skipped:      { label: 'Omitida', variant: 'warning' },
};

const BORDER_CLASS: Record<VisitStatus, string> = {
  completed:    'border-rt-success-500',
  failed_closed:'border-rt-danger-500',
  failed_other: 'border-rt-warning-500',
  skipped:      'border-rt-info-500',
};

@Component({
  selector: 'app-visit',
  imports: [CommonModule, RtButton, RtBadge, RtCard, LucideAngularModule, Filter],
  host: { class: 'flex flex-col flex-1 min-h-0 overflow-y-auto' },
  templateUrl: './visit.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class VisitHistory {
  //#region SERVICES
  private readonly visitService = inject(VisitService);
  //#endregion SERVICES

  //#region ICONS
  protected readonly ListFilterPlus  = ListFilterPlus;
  protected readonly MapPinHouse     = MapPinHouse;
  protected readonly ClockCheck      = ClockCheck;
  protected readonly CloudAlert      = CloudAlert;
  protected readonly CloudCheck      = CloudCheck;
  protected readonly SquareCheckBig  = SquareCheckBig;
  protected readonly Cloud           = Cloud;
  protected readonly SquareChevronDown = SquareChevronDown;
  //#endregion ICONS

  //#region STATE
  protected readonly filterOpen   = signal(false);
  private  readonly activeFilter  = signal<ActivityFilter | null>(null);
  //#endregion STATE

  //#region RESOURCE
  protected readonly visitsResource = rxResource({
  stream: () => this.visitService.getVisits(this.buildVisitFilters(this.activeFilter())),
});
  //#endregion RESOURCE

  //#region COMPUTED
  protected readonly visits = computed(() => this.visitsResource.value()?.data ?? []);
  protected readonly totalRecords  = computed(() => this.visits().length);
  protected readonly isLoading     = computed(() => this.visitsResource.isLoading());
  protected readonly selectedDate  = computed(() => this.resolveDateLabel(this.activeFilter()));
  //#endregion COMPUTED

  //#region FILTER HANDLERS
  protected onFilterChanged(filter: ActivityFilter): void {
    this.activeFilter.set(filter);
  }

  protected onGenerateReport(filter: ActivityFilter): void {
    this.activeFilter.set(filter);
    this.filterOpen.set(false);
  }
  //#endregion FILTER HANDLERS

  //#region STATUS HELPERS
  protected getBorderClass(status: VisitStatus): string {
    return BORDER_CLASS[status] ?? '';
  }

  protected getStatusConfig(status: VisitStatus) {
    return STATUS_CONFIG[status];
  }
  //#endregion STATUS HELPERS

  //#region PRIVATE HELPERS
  private buildVisitFilters(filter: ActivityFilter | null): VisitFilters {
  if (!filter) return {};
  const { fromDate, toDate } = this.resolveDateRange(filter.dateRange?.value ?? '');
  return {
    ...(filter.visitStatus?.value && filter.visitStatus.value !== 'all'
      && { status: filter.visitStatus.value }),
    ...(fromDate && { fromDate }),
    ...(toDate   && { toDate }),
  };
}

  private resolveDateRange(dateRange: string): { fromDate: string; toDate: string } {
    const today = new Date();
    const toDate = today.toISOString().split('T')[0];

    const daysMap: Record<string, number> = {
      last7:  7,
      last30: 30,
      last90: 90,
    };

    const days = daysMap[dateRange];
    if (!days) return { fromDate: '', toDate: '' };

    const from = new Date(today);
    from.setDate(today.getDate() - days);
    return { fromDate: from.toISOString().split('T')[0], toDate };
  }

  private resolveDateLabel(filter: ActivityFilter | null): string {
    if (!filter) return 'Todos';

    const labels: Record<string, string> = {
      last7:  'Últimos 7 días',
      last30: 'Últimos 30 días',
      last90: 'Últimos 90 días',
      custom: 'Personalizado',
    };

    return labels[filter.dateRange?.value ?? ''] ?? 'Todos';
  }
  //#endregion PRIVATE HELPERS
}
