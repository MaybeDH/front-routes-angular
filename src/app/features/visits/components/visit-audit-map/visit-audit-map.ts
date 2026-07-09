import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import * as L from 'leaflet';
import { MapContainer } from '../../../../shared/components/maps/map-container/map-container';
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

  private map: L.Map | null = null;
  private clientMarker: L.Marker | null = null;
  private collabMarker: L.Marker | null = null;
  private radiusCircle: L.Circle | null = null;
  private polyline: L.Polyline | null = null;
  private distancePopup: L.Popup | null = null;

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
    if (!this.map || !this.distancePopup) return;
    next ? this.distancePopup.openOn(this.map) : this.distancePopup.close();
  }

  constructor() {
    effect(() => {
      const data = this.auditData();
      if (!this.map || !data) return;
      this.renderMarkers(data);
    });
  }

  onMapReady(map: L.Map): void {
    this.map = map;
    const data = this.auditData();
    if (data) {
      this.renderMarkers(data);
    }
  }

  private renderMarkers(data: AuditMap): void {
    if (!this.map) return;

    this.clientMarker?.remove();
    this.collabMarker?.remove();
    this.radiusCircle?.remove();
    this.polyline?.remove();
    this.distancePopup?.remove();

    const clientLat = data.geoData.clientOfficialLocation.lat;
    const clientLng = data.geoData.clientOfficialLocation.lng;
    const collabLat = data.geoData.collaboratorActualLocation.lat;
    const collabLng = data.geoData.collaboratorActualLocation.lng;
    const radius = data.geoData.tenantValidationRadiusMeters;

    const clientIcon = L.divIcon({
      className: '',
      iconSize: [32, 32],
      iconAnchor: [16, 16],
      html: `<div style="
        width:32px;height:32px;border-radius:50%;
        background:rgba(59,130,246,0.2);border:2px solid #3b82f6;
        display:flex;align-items:center;justify-content:center;
        box-shadow:0 2px 8px rgba(0,0,0,0.3);">
        <div style="width:10px;height:10px;border-radius:50%;background:#3b82f6;"></div>
      </div>`,
    });

    const collabColor = data.isWithinRadius ? '#22c55e' : '#ef4444';
    const collabIcon = L.divIcon({
      className: '',
      iconSize: [28, 28],
      iconAnchor: [14, 14],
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
    });

    this.clientMarker = L.marker([clientLat, clientLng], { icon: clientIcon })
      .addTo(this.map)
      .bindPopup(
        `<b>Ubicación del cliente</b><br>${data.waypoint.name ?? ''}${data.waypoint.address ? '<br>' + data.waypoint.address : ''}`,
      );

    this.collabMarker = L.marker([collabLat, collabLng], { icon: collabIcon })
      .addTo(this.map)
      .bindPopup(
        `<b>Ubicación del colaborador</b>${data.collaborator.name ? '<br>' + data.collaborator.name : ''}<br>Distancia: ${data.distanceCalculatedMeters.toFixed(1)} m`,
      );

    this.radiusCircle = L.circle([clientLat, clientLng], {
      radius,
      color: '#3b82f6',
      fillColor: '#3b82f6',
      fillOpacity: 0.08,
      weight: 2,
      dashArray: '6 4',
    }).addTo(this.map);

    this.polyline = L.polyline(
      [
        [clientLat, clientLng],
        [collabLat, collabLng],
      ],
      {
        color: '#94a3b8',
        weight: 2,
        dashArray: '6 4',
      },
    ).addTo(this.map);

    const midLat = (clientLat + collabLat) / 2;
    const midLng = (clientLng + collabLng) / 2;

    this.distancePopup = L.popup({
      className: 'audit-distance-popup',
      closeOnClick: true,
    })
      .setLatLng([midLat, midLng])
      .setContent(
        `<div style="text-align:center;font-size:12px;font-weight:600;padding:2px 6px;">${data.distanceCalculatedMeters.toFixed(1)} m</div>`,
      )
      .openOn(this.map);
    this.map.on('popupclose', (e) => {
      if (e.popup === this.distancePopup) {
        this.popupVisible.set(false);
      }
    });

    const bounds = L.latLngBounds([
      [clientLat, clientLng],
      [collabLat, collabLng],
    ]);
    this.map.fitBounds(bounds.pad(0.5));
  }
}
