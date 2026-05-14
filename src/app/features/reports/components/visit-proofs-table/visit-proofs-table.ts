import { Component, computed, inject, signal } from '@angular/core';
import { RtButton } from '../../../../shared/components/rt-button/rt-button';
import { ChevronLeft, ChevronRight, Eye, LucideAngularModule } from 'lucide-angular';
import { RtCard } from '../../../../shared/components/rt-card/rt-card';
import { RtBadge } from '../../../../shared/components/rt-badge/rt-badge';
import { RtAlert } from '../../../../shared/components/rt-alert/rt-alert';
import { DatePipe } from '@angular/common';
import { DialogService } from '../../../../shared/dialog/dialog.service';
import { rxResource } from '@angular/core/rxjs-interop';
import { AuditMapDialog } from '../audit-map-dialog/audit-map-dialog';
import { VisitProofService } from '../../services/visit-proofs.service';
import { RtSkeleton } from '../../../../shared/components/rt-skeleton/rt-skeleton';
import { VisitProof } from '../../models/response/visit-proof';
const STATUS_MAP: Record<
  string,
  { label: string; variant: 'success' | 'warning' | 'danger' | 'neutral' }
> = {
  pending: { label: 'Pendiente', variant: 'warning' },
  generated: { label: 'Generado', variant: 'success' },
  sent: { label: 'Enviado', variant: 'success' },
};

@Component({
  selector: 'app-visit-proofs-table',
  imports: [RtCard, RtButton, RtBadge, LucideAngularModule, DatePipe, RtSkeleton],
  templateUrl: './visit-proofs-table.html',
})
export class VisitProofsTable {
  // 1. Iconos / constantes
  protected readonly Eye = Eye;
  protected readonly ChevronLeft = ChevronLeft;
  protected readonly ChevronRight = ChevronRight;
  protected readonly statusMap = STATUS_MAP;

  // 2. Servicios
  private readonly visitProofService = inject(VisitProofService);
  private readonly dialogService = inject(DialogService);

  // 3. Signals de datos
  readonly page = signal(1);
  readonly limit = signal(10);
  readonly statusFilter = signal<string>('');
  readonly startDate = signal<string>('');
  readonly endDate = signal<string>('');
  readonly collaboratorId = signal<string>('');

  readonly proofsResource = rxResource({
    params: () => ({
      page: this.page(),
      limit: this.limit(),
      status: this.statusFilter() || undefined,
      startDate: this.startDate() || undefined,
      endDate: this.endDate() || undefined,
      collaboratorId: this.collaboratorId() || undefined,
    }),
    stream: ({ params }) => this.visitProofService.getVisitProofs(params),
  });

  // 4. Signals de UI
  readonly isLoading = computed(() => this.proofsResource.isLoading());

  // 5. Computeds
  readonly proofs = computed<VisitProof[]>(() =>
    this.proofsResource.hasValue() ? (this.proofsResource.value()?.items ?? []) : [],
  );

  readonly totalItems = computed(() =>
    this.proofsResource.hasValue() ? (this.proofsResource.value()?.total ?? 0) : 0,
  );
  readonly totalPages = computed(() =>
    this.proofsResource.hasValue() ? (this.proofsResource.value()?.totalPages ?? 0) : 0,
  );
  readonly statusBadge = (status: string) =>
    this.statusMap[status] ?? { label: status, variant: 'neutral' as const };

  // 6. Métodos
  setStatus(event: Event): void {
    this.statusFilter.set((event.target as HTMLSelectElement).value);
    this.page.set(1);
  }

  setDate(field: 'start' | 'end', event: Event): void {
    const val = (event.target as HTMLInputElement).value;
    field === 'start' ? this.startDate.set(val) : this.endDate.set(val);
    this.page.set(1);
  }

  prevPage(): void {
    if (this.page() > 1) this.page.update((p) => p - 1);
  }

  nextPage(): void {
    if (this.page() < this.totalPages()) this.page.update((p) => p + 1);
  }

  openAuditMap(visitId: string): void {
    this.dialogService.open(AuditMapDialog, { data: visitId });
  }
}
