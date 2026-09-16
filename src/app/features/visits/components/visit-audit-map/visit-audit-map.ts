import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { MapContainer } from '../../../../shared/components/maps/map-container/map-container';
import {
  MapAreaHandle,
  MapLineHandle,
  MapMarkerHandle,
  MapPopupHandle,
  MapProvider,
  MarkerIcon,
  Unsubscribe,
} from '../../../../shared/components/maps/map-provider/map-provider';
import { AuditMap } from '../../models/request/audit-map';
import { CheckCircle, LucideAngularModule, Ruler, XCircle } from 'lucide-angular';
import { NgClass } from '@angular/common';
import { UserService } from '../../../tenant/service/user.service';
import { rxResource } from '@angular/core/rxjs-interop';

@Component({
  selector: 'app-visit-audit-map',
  imports: [MapContainer, LucideAngularModule, NgClass],
  templateUrl: './visit-audit-map.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VisitAuditMap {
  private readonly userService = inject(UserService);
  protected readonly CheckCircle = CheckCircle;
  protected readonly XCircle = XCircle;
  protected readonly Ruler = Ruler;

  protected popupVisible = signal(true);

  readonly auditData = input.required<AuditMap>();

  private map: MapProvider | null = null;
  private clientMarker: MapMarkerHandle | null = null;
  private collabMarker: MapMarkerHandle | null = null;
  private radiusArea: MapAreaHandle | null = null;
  private line: MapLineHandle | null = null;
  private distancePopup: MapPopupHandle | null = null;
  private distancePopupClosed: Unsubscribe | null = null;

  //#region MEMBER RESOURCE

  private readonly memberResource = rxResource({
    params: () => {
      const id = this.auditData().collaborator.id;
      return id ? { id } : undefined; // sin id → no dispara la consulta
    },
    stream: ({ params }) => this.userService.getMemberId(params.id),
  });

  /** Etiqueta del rol para la leyenda: "Admin" o "Colaborador". */
  protected readonly collaboratorRoleLabel = computed(() => {
    const member = this.memberResource.value();
    if (!member) return 'Colaborador'; // fallback mientras carga
    return member.role === 'admin' ? 'Admin' : 'Colaborador';
  });
  //#endregion

  protected togglePopup(): void {
    const next = !this.popupVisible();
    this.popupVisible.set(next);
    if (!this.distancePopup) return;
    next ? this.distancePopup.open() : this.distancePopup.close();
  }

  constructor() {
    effect(() => {
      const data = this.auditData();
      if (!this.map || !data) return;
      this.renderMarkers(data);
    });
  }

  onMapReady(map: MapProvider): void {
    this.map = map;
    const data = this.auditData();
    if (data) {
      this.renderMarkers(data);
    }
  }

  private renderMarkers(data: AuditMap): void {
    const map = this.map;
    if (!map) return;

    this.clientMarker?.remove();
    this.collabMarker?.remove();
    this.radiusArea?.remove();
    this.line?.remove();
    this.distancePopupClosed?.();
    this.distancePopup?.remove();

    const client = {
      lat: data.geoData.clientOfficialLocation.lat,
      lng: data.geoData.clientOfficialLocation.lng,
    };
    const collab = {
      lat: data.geoData.collaboratorActualLocation.lat,
      lng: data.geoData.collaboratorActualLocation.lng,
    };
    const radius = data.geoData.tenantValidationRadiusMeters;

    const clientIcon: MarkerIcon = {
      size: [32, 32],
      anchor: [16, 16],
      html: `<div style="
        width:32px;height:32px;border-radius:50%;
        background:rgba(59,130,246,0.2);border:2px solid #3b82f6;
        display:flex;align-items:center;justify-content:center;
        box-shadow:0 2px 8px rgba(0,0,0,0.3);">
        <div style="width:10px;height:10px;border-radius:50%;background:#3b82f6;"></div>
      </div>`,
    };

    const collabColor = data.isWithinRadius ? '#22c55e' : '#ef4444';
    const collabIcon: MarkerIcon = {
      size: [28, 28],
      anchor: [14, 14],
      html: `<div style="
        width:28px;height:28px;border-radius:50%;
        background:rgba(${data.isWithinRadius ? '34,197,94' : '239,68,68'},0.2);
        border:2px solid ${collabColor};
        display:flex;align-items:center;justify-content:center;
        box-shadow:0 2px 8px rgba(0,0,0,0.3);">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="${collabColor}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>
        </svg>
      </div>`,
    };

    this.clientMarker = map.addMarker(client, { icon: clientIcon });
    this.clientMarker.attachPopup({
      html: `<b>Ubicación del cliente</b><br>${data.waypoint.name ?? ''}${data.waypoint.address ? '<br>' + data.waypoint.address : ''}`,
    });

    this.collabMarker = map.addMarker(collab, { icon: collabIcon });
    this.collabMarker.attachPopup({
      html: `<b>Ubicación del colaborador</b>${data.collaborator.name ? '<br>' + data.collaborator.name : ''}<br>Distancia: ${data.distanceCalculatedMeters.toFixed(1)} m`,
    });

    this.radiusArea = map.addRadiusArea(client, radius, {
      color: '#3b82f6',
      fillColor: '#3b82f6',
      fillOpacity: 0.08,
      weight: 2,
      dashArray: '6 4',
    });

    this.line = map.addLine([client, collab], {
      color: '#94a3b8',
      weight: 2,
      dashArray: '6 4',
    });

    const midpoint = {
      lat: (client.lat + collab.lat) / 2,
      lng: (client.lng + collab.lng) / 2,
    };

    this.distancePopup = map.openPopup(
      midpoint,
      {
        html: `<div style="text-align:center;font-size:12px;font-weight:600;padding:2px 6px;">${data.distanceCalculatedMeters.toFixed(1)} m</div>`,
      },
      { className: 'audit-distance-popup', closeOnClick: true },
    );
    this.distancePopupClosed = this.distancePopup.onClose(() => this.popupVisible.set(false));

    map.fitToPoints([client, collab], { expandRatio: 0.5 });
  }
}
