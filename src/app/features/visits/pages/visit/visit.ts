import { Component, signal, computed, inject } from '@angular/core';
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
import { VisitService } from '../../service/visit.service';
import { tap } from 'rxjs';
import { rxResource } from '@angular/core/rxjs-interop';
import { HistoryVisits } from '../../../../models/visits/history-visit.response';
import { VisitStatus } from '../../../../models/visits/enums/status-visit.enum';
import { SyncStatus } from '../../../../models/visits/enums/sync-status.enum';

const STATUS_CONFIG: Record<VisitStatus, { label: string; variant: RtBadgeVariant }> = {
  completed: { label: 'Exitosa', variant: 'success' },
  failed_closed: { label: 'Fallida', variant: 'danger' },
  failed_other: { label: 'Omitida', variant: 'warning' },
  skipped: { label: 'Omitida', variant: 'warning' },
};

@Component({
  selector: 'app-visit',
  imports: [CommonModule, RtButton, RtBadge, RtCard, LucideAngularModule, Filter],
  host: { class: 'flex flex-col flex-1 min-h-0 overflow-y-auto' },
  templateUrl: './visit.html',
})
export default class VisitHistory {
  readonly statusConfig = STATUS_CONFIG;

  private readonly visitService = inject(VisitService);

  selectedDate = signal('11/09/2025');
  totalRecords = signal(50);
  isLoading = signal(false);
  filterOpen = signal(false);

  visitsResource = rxResource({
    stream: () => this.visitService.getVisits().pipe(tap(console.log)),
  });

  protected readonly ListFilterPlus = ListFilterPlus;
  protected readonly MapPinHouse = MapPinHouse;
  protected readonly ClockCheck = ClockCheck;
  protected readonly CloudAlert = CloudAlert;
  protected readonly CloudCheck = CloudCheck;
  protected readonly SquareCheckBig = SquareCheckBig;
  protected readonly Cloud = Cloud;
  protected readonly SquareChevronDown = SquareChevronDown;

  hasMore = computed(() => this.visitsResource.value()?.data.length < this.totalRecords());
  getBorderClass(status: VisitStatus) {
    switch (status) {
      case VisitStatus.COMPLETED:
        return 'border-rt-success-500';
      case VisitStatus.FAILED_CLOSED:
        return 'border-rt-danger-500';
      case VisitStatus.FAILED_OTHER:
        return 'border-rt-warning-500';
      case VisitStatus.SKIPPED:
        return 'border-rt-info-500';
    }
  }

  getStatusConfig(status: VisitStatus) {
    return this.statusConfig[status];
  }

  getSyncIcon(syncStatus: SyncStatus): string {
    const icons: Record<SyncStatus, string> = {
      synced: 'cloud_done',
      pending: 'cloud_sync',
      // offline: 'cloud_off',
    };
    return icons[syncStatus];
  }

  getSyncIconClass(syncStatus: SyncStatus): string {
    const classes: Record<SyncStatus, string> = {
      synced: 'text-primary',
      pending: 'text-warning',
      // offline: 'text-neutral-400',
    };
    return classes[syncStatus];
  }

  onFilterChanged(f: ActivityFilter) {
    // reacciona al cambio en tiempo real si lo necesitas
  }
  onGenerateReport(f: ActivityFilter) {
    this.filterOpen.set(false); // cierra el panel al generar
    // llamada al servicio con f
  }
  loadMore(): void {
    this.visitsResource.reload();
  }
}
