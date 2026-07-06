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
  Check,
  TriangleAlert,
  type LucideIconData,
} from 'lucide-angular';
import { RtButton } from '../../../../../shared/components/rt-button/rt-button';
import { VisitService } from '../../../service/visit.service';
import { rxResource } from '@angular/core/rxjs-interop';
import { ToastService } from '../../../../../core/services/toast.service';
import { AuditMap } from '../../../models/request/audit-map';
import { VisitAuditMap } from '../../../components/visit-audit-map/visit-audit-map';
import { RtSkeleton } from '../../../../../shared/components/rt-skeleton/rt-skeleton';

interface ValidationCheck {
  title: string;
  description: string;
  icon: LucideIconData;
  iconClass: string;
  containerClass: string;
}
const STATUS_LABELS: Record<string, { label: string; color: string; badge: string }> = {
  completed: {
    label: 'Completada',
    color: 'bg-green-500',
    badge: 'bg-green-50 text-green-700 ring-green-600/20',
  },
  failed: {
    label: 'Fallida',
    color: 'bg-red-500',
    badge: 'bg-red-50 text-red-700 ring-red-600/20',
  },
  pending: {
    label: 'Pendiente',
    color: 'bg-yellow-500',
    badge: 'bg-yellow-50 text-yellow-800 ring-yellow-600/20',
  },
  failed_closed: {
    label: 'No completada',
    color: 'bg-orange-500',
    badge: 'bg-orange-50 text-orange-700 ring-orange-600/20',
  },
  skipped: {
    label: 'Saltada',
    color: 'bg-red-500',
    badge: 'bg-red-50 text-red-700 ring-red-600/20',
  },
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
  protected readonly Check = Check;
  protected readonly TriangleAlert = TriangleAlert;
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
    return (
      STATUS_LABELS[status] ?? {
        label: status,
        color: 'bg-gray-500',
        badge: 'bg-gray-100 text-gray-700 ring-gray-500/20',
      }
    );
  });

  protected readonly durationMinutes = computed(() => {
    const data = this.auditMap();
    if (!data?.timeline?.arrivalTimestamp || !data?.timeline?.departureTimestamp) return null;
    const arrival = new Date(data.timeline.arrivalTimestamp).getTime();
    const departure = new Date(data.timeline.departureTimestamp).getTime();
    return Math.round((departure - arrival) / 60000);
  });

  protected readonly validationChecks = computed<ValidationCheck[]>(() => {
    const data = this.auditMap();
    if (!data) return [];

    const checks: ValidationCheck[] = [];

    // 1) Verificación de ubicación (siempre aplica)
    if (data.isWithinRadius) {
      checks.push({
        title: 'Ubicación correcta',
        description: 'El colaborador estaba dentro del radio permitido.',
        icon: Check,
        iconClass: 'text-green-600',
        containerClass: 'bg-green-50 border-green-200',
      });
    } else {
      checks.push({
        title: 'Fuera del radio',
        description: 'El colaborador estaba fuera del radio permitido.',
        icon: XCircle,
        iconClass: 'text-red-600',
        containerClass: 'bg-red-50 border-red-200',
      });
    }

    // 2) Verificación según el estado de la visita
    switch (data.validationStatus) {
      case 'failed_closed':
        checks.push({
          title: 'Punto de venta cerrado',
          description: 'El local estaba cerrado al momento de la visita.',
          icon: TriangleAlert,
          iconClass: 'text-amber-600',
          containerClass: 'bg-amber-50 border-amber-200',
        });
        break;
      case 'completed':
        checks.push({
          title: 'Visita completada',
          description: 'La visita se registró correctamente.',
          icon: CheckCircle,
          iconClass: 'text-green-600',
          containerClass: 'bg-green-50 border-green-200',
        });
        break;
      case 'failed':
        checks.push({
          title: 'Visita fallida',
          description: 'La visita no cumplió los criterios de validación.',
          icon: XCircle,
          iconClass: 'text-red-600',
          containerClass: 'bg-red-50 border-red-200',
        });
        break;
      case 'skipped':
        checks.push({
          title: 'Visita saltada',
          description: 'La visita fue omitida por el colaborador.',
          icon: TriangleAlert,
          iconClass: 'text-amber-600',
          containerClass: 'bg-amber-50 border-amber-200',
        });
        break;
      // 'pending' no agrega una segunda card
    }

    return checks;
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
