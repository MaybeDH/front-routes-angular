import { Component, computed, inject, Pipe } from '@angular/core';
import { RtCard } from '../../../../shared/components/rt-card/rt-card';
import { RtButton } from '../../../../shared/components/rt-button/rt-button';
import { RtBadge } from '../../../../shared/components/rt-badge/rt-badge';
import { RtAlert } from '../../../../shared/components/rt-alert/rt-alert';
import { LucideAngularModule, MapPin, X , Navigation} from 'lucide-angular';
import { ReportsService } from '../../services/reports.service';
import { DialogRef } from '../../../../shared/dialog/dialog-ref';
import { DIALOG_DATA } from '../../../../shared/dialog/dialog.tokens';
import { rxResource } from '@angular/core/rxjs-interop';
import { DatePipe, DecimalPipe } from '@angular/common';
import { VisitService } from '../../../visits/service/visit.service';

@Component({
  selector: 'app-audit-map-dialog',
  imports: [RtCard, RtButton, RtBadge, RtAlert, LucideAngularModule, DatePipe, DecimalPipe],
  templateUrl: './audit-map-dialog.html',
})
export class AuditMapDialog {


  protected readonly X = X;
  protected readonly MapPin = MapPin;
  protected readonly Navigation = Navigation;

  // 2. Servicios
  private readonly visitService = inject(VisitService);
  protected readonly dialogRef = inject(DialogRef);
  private readonly visitId = inject<string>(DIALOG_DATA);

  // 3. Resources
  readonly mapResource = rxResource({
    stream: () => this.visitService.getAuditMap(this.visitId),
  });

  // 5. Computeds para SVG (viewBox 200x200, centro = cliente)
  private readonly SVG_SIZE = 200;
  private readonly SVG_PAD = 30;

  readonly svgCenter = computed(() => ({
    x: this.SVG_SIZE / 2,
    y: this.SVG_SIZE / 2,
  }));

  readonly svgRadius = computed(() => {
    const d = this.mapResource.value()?.data;
    if (!d) return 60;
    // radio real en metros → escalar a SVG (radio permitido = 60px como referencia)
    return 60;
  });

  readonly svgCollab = computed(() => {
    const d = this.mapResource.value()?.data;
    if (!d) return { x: this.SVG_SIZE / 2, y: this.SVG_SIZE / 2 };

    const { clientOfficialLocation: cl, collaboratorActualLocation: col, tenantValidationRadiusMeters: r } =
      d.geoData;

    // Diferencia en grados → convertir a píxeles relativos al radio de referencia (60px)
    const metersPerDeg = 111320;
    const dLat = (col.lat - cl.lat) * metersPerDeg;
    const dLng = (col.lng - cl.lng) * metersPerDeg * Math.cos((cl.lat * Math.PI) / 180);

    const scale = 60 / r; // 60px = radio permitido
    return {
      x: this.SVG_SIZE / 2 + dLng * scale,
      y: this.SVG_SIZE / 2 - dLat * scale,
    };
  });

  readonly svgViewBox = computed(() => `0 0 ${this.SVG_SIZE} ${this.SVG_SIZE}`);
}
