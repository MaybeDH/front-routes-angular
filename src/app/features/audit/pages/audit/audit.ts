import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { rxResource } from '@angular/core/rxjs-interop';
import { Eye, LucideAngularModule } from 'lucide-angular';
import { RtCard } from '../../../../shared/components/rt-card/rt-card';
import { RtButton } from '../../../../shared/components/rt-button/rt-button';
import { RtBadge, RtBadgeVariant } from '../../../../shared/components/rt-badge/rt-badge';
import { RtSkeleton } from '../../../../shared/components/rt-skeleton/rt-skeleton';
import { RtPaginator } from '../../../../shared/components/rt-paginator/rt-paginator';
import { PageChangeEvent } from '../../../../shared/components/rt-paginator/interfaces/page-change-event.interface';
import { RtPaginatorData } from '../../../../shared/components/rt-paginator/interfaces/paginator-data.interface';
import { DialogService } from '../../../../shared/dialog/dialog.service';
import { AuditLogsService } from '../../services/audit-logs.service';
import { AuditLog } from '../../models/audit-log';
import { AuditDetailDialog } from '../../components/audit-detail-dialog/audit-detail-dialog';
import { RtDatepicker } from '../../../../shared/components/rt-datepicker';

const ACTION_BADGE: Record<string, RtBadgeVariant> = {
  CREATE: 'success',
  UPDATE: 'warning',
  DELETE: 'danger',
};

/** Entidades de negocio auditadas en el backend (lista blanca del subscriber). */
const ENTITY_OPTIONS = [
  'Waypoint',
  'Visit',
  'VisitProof',
  'User',
  'UserTenant',
  'RouteTemplate',
  'RouteTemplateStop',
  'RouteExecution',
  'RouteExecutionStop',
];

@Component({
  selector: 'app-audit',
  imports: [
    RtCard,
    RtButton,
    RtBadge,
    RtSkeleton,
    RtPaginator,
    LucideAngularModule,
    DatePipe,
    RtDatepicker,
  ],
  templateUrl: './audit.html',
  host: { class: 'flex flex-col flex-1 min-h-0 overflow-y-auto' },
})
export default class Audit {
  protected readonly Eye = Eye;
  protected readonly entityOptions = ENTITY_OPTIONS;

  private readonly auditLogsService = inject(AuditLogsService);
  private readonly dialogService = inject(DialogService);

  protected readonly page = signal(1);
  protected readonly limit = signal(10);
  protected readonly startDate = signal('');
  protected readonly endDate = signal('');
  protected readonly action = signal('');
  protected readonly entity = signal('');
  protected readonly userId = signal('');

  protected readonly logsResource = rxResource({
    params: () => ({
      page: this.page(),
      limit: this.limit(),
      startDate: this.startDate() || undefined,
      endDate: this.endDate() || undefined,
      action: this.action() || undefined,
      entity: this.entity() || undefined,
      userId: this.userId() || undefined,
    }),
    stream: ({ params }) => this.auditLogsService.getAuditLogs(params),
  });

  protected readonly logs = computed<AuditLog[]>(() =>
    this.logsResource.hasValue() ? (this.logsResource.value()?.items ?? []) : [],
  );

  protected readonly pagination = computed<RtPaginatorData | undefined>(() =>
    this.logsResource.hasValue() ? (this.logsResource.value() ?? undefined) : undefined,
  );

  protected actionVariant(action: string): RtBadgeVariant {
    return ACTION_BADGE[action] ?? 'neutral';
  }

  protected setStartDate(value: string | null): void {
    this.startDate.set(value ?? '');
    this.page.set(1);
  }

  protected setEndDate(value: string | null): void {
    this.endDate.set(value ?? '');
    this.page.set(1);
  }

  protected setAction(event: Event): void {
    this.action.set((event.target as HTMLSelectElement).value);
    this.page.set(1);
  }

  protected setEntity(event: Event): void {
    this.entity.set((event.target as HTMLSelectElement).value);
    this.page.set(1);
  }

  protected setUserId(value: string): void {
    this.userId.set(value.trim());
    this.page.set(1);
  }

  protected onPageChange(event: PageChangeEvent): void {
    this.page.set(event.currentPage);
    this.limit.set(event.pageSize);
  }

  protected openDetail(log: AuditLog): void {
    this.dialogService.open(AuditDetailDialog, { data: log });
  }
}
