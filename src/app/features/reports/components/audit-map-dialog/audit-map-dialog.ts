import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RtCard } from '../../../../shared/components/rt-card/rt-card';
import { RtButton } from '../../../../shared/components/rt-button/rt-button';
import { RtBadge } from '../../../../shared/components/rt-badge/rt-badge';
import { RtAlert } from '../../../../shared/components/rt-alert/rt-alert';
import { LucideAngularModule, MapPin, X, Navigation } from 'lucide-angular';
import { DialogRef } from '../../../../shared/dialog/dialog-ref';
import { DIALOG_DATA } from '../../../../shared/dialog/dialog.tokens';
import { rxResource } from '@angular/core/rxjs-interop';
import { DatePipe, DecimalPipe } from '@angular/common';
import { VisitService } from '../../../visits/service/visit.service';
import { VisitAuditMap } from '../../../visits/components/visit-audit-map/visit-audit-map';

@Component({
  selector: 'app-audit-map-dialog',
  imports: [RtCard, RtButton, RtBadge, RtAlert, LucideAngularModule, DatePipe, DecimalPipe, VisitAuditMap],
  templateUrl: './audit-map-dialog.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuditMapDialog {

  protected readonly X = X;
  protected readonly MapPin = MapPin;

  private readonly visitService = inject(VisitService);
  protected readonly dialogRef = inject(DialogRef);
  private readonly visitId = inject<string>(DIALOG_DATA);

  readonly mapResource = rxResource({
    stream: () => this.visitService.getAuditMap(this.visitId),
  });

  readonly auditData = computed(() => this.mapResource.value() ?? null);
}