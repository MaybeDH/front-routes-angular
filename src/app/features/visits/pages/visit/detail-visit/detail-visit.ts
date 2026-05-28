import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { DatePipe } from '@angular/common';
import { NgClass } from '@angular/common';
import {
  ArrowLeft,
  Clock,
  Download,
  FileText,
  LucideAngularModule,
  MapPin,
  Store,
  Timer,
  CheckCircle,
  XCircle,
  Wifi,
  WifiOff,
} from 'lucide-angular';
import { RtButton } from '../../../../../shared/components/rt-button/rt-button';
import { VisitService } from '../../../service/visit.service';
import { rxResource } from '@angular/core/rxjs-interop';
import { ToastService } from '../../../../../core/services/toast.service';
import { AuditMap } from '../../../models/request/audit-map';
import { VisitAuditMap } from '../../../components/visit-audit-map/visit-audit-map';
import { RtSkeleton } from '../../../../../shared/components/rt-skeleton/rt-skeleton';

const STATUS_LABELS: Record<string, { label: string; color: string }> = {
  completed: { label: 'Completada', color: 'bg-green-500' },
  failed: { label: 'Fallida', color: 'bg-red-500' },
  pending: { label: 'Pendiente', color: 'bg-yellow-500' },
};

@Component({
  selector: 'app-detail-visit',
  imports: [DatePipe, NgClass, LucideAngularModule, RtButton, VisitAuditMap, RtSkeleton],
  templateUrl: './detail-visit.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-col flex-1 min-h-0 overflow-y-auto' },
})
export default class DetailVisit {
  idVisit = input.required<string>();

  protected readonly ArrowLeft = ArrowLeft;
  protected readonly MapPin = MapPin;
  protected readonly Store = Store;
  protected readonly Clock = Clock;
  protected readonly Timer = Timer;
  protected readonly FileText = FileText;
  protected readonly Download = Download;
  protected readonly CheckCircle = CheckCircle;
  protected readonly XCircle = XCircle;
  protected readonly Wifi = Wifi;
  protected readonly WifiOff = WifiOff;
  protected readonly Math = Math;

  readonly #visitService = inject(VisitService);
  readonly #router = inject(Router);
  readonly #toast = inject(ToastService);

  readonly auditMapResource = rxResource<AuditMap, string>({
    params: () => this.idVisit(),
    stream: ({ params: id }) =>
      this.#visitService
        .getAuditMap(id)
        .pipe
        // Error handled by resource error state
        (),
  });

  protected readonly auditMap = computed(() => this.auditMapResource.value() ?? null);
  protected readonly isLoading = computed(() => this.auditMapResource.isLoading());
  protected readonly hasError = computed(() => !!this.auditMapResource.error());

  protected readonly statusConfig = computed(() => {
    const status = this.auditMap()?.validationStatus ?? 'pending';
    return STATUS_LABELS[status] ?? { label: status, color: 'bg-gray-500' };
  });

  protected readonly durationMinutes = computed(() => {
    const data = this.auditMap();
    if (!data?.timeline?.arrivalTimestamp || !data?.timeline?.departureTimestamp) return null;
    const arrival = new Date(data.timeline.arrivalTimestamp).getTime();
    const departure = new Date(data.timeline.departureTimestamp).getTime();
    return Math.round((departure - arrival) / 60000);
  });

  onBack(): void {
    this.#router.navigate(['/visits']);
  }

  onRetry(): void {
    this.auditMapResource.reload();
  }

  onDownloadReport(): void {
    const data = this.auditMap();
    if (!data) return;
    this.#toast.info('Descargar reporte', `Reporte de visita ${data.visitId} en desarrollo.`);
  }
}
