import {
  ChangeDetectionStrategy, Component, effect, input, signal,
} from '@angular/core';
import { MapContainer } from '../../../../shared/components/maps/map-container/map-container';
import {
  MapMarkerHandle,
  MapProvider,
  MapViewOptions,
  MarkerIcon,
} from '../../../../shared/components/maps/map-provider/map-provider';
import { MapLibreMapProvider } from '../../../../shared/components/maps/map-provider/maplibre-map-provider';
import { CollaboratorLive } from '../../../routes/models/route-execution/dtos/request/collaborators-live';
import { DEFAULT_MAP_OPTIONS } from '../../../../core/constants/map.constants';

@Component({
  selector: 'app-feed-map',
  imports: [MapContainer],
  templateUrl: './feed-map.html',
  styles: [`:host { display: block; height: 100%; }`],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Pantalla piloto de MapLibre. El resto de la app sigue en Leaflet: los dos
  // proveedores conviven porque cada pantalla resuelve el suyo.
  providers: [{ provide: MapProvider, useClass: MapLibreMapProvider }],
})
export class FeedMap {
  collaborators = input<CollaboratorLive[]>([]);
  mapOptions = input<MapViewOptions>(DEFAULT_MAP_OPTIONS);

  private readonly map = signal<MapProvider | null>(null);
  private markers: MapMarkerHandle[] = [];

  constructor() {
    effect(() => {
      const currentMap = this.map();
      if (!currentMap) return;
      this.clearMarkers();
      this.drawCollaborators(currentMap, this.collaborators());
    });
  }

  protected onMapReady(map: MapProvider): void {
    this.map.set(map);
  }

  private drawCollaborators(map: MapProvider, collaborators: CollaboratorLive[]): void {
    const valid = collaborators.filter((c) => c.lastLat !== null && c.lastLng !== null);

    valid.forEach((collaborator) => {
      const marker = map.addMarker(
        { lat: collaborator.lastLat!, lng: collaborator.lastLng! },
        { icon: this.buildCollaboratorIcon(collaborator) },
      );
      marker.attachPopup({ html: this.buildPopupContent(collaborator) });
      this.markers.push(marker);
    });

    if (valid.length > 0) {
      map.fitToPoints(
        valid.map((c) => ({ lat: c.lastLat!, lng: c.lastLng! })),
        { paddingPx: 40, animate: false },
      );
    }
  }

  private buildCollaboratorIcon(collaborator: CollaboratorLive): MarkerIcon {
    const colors: Record<CollaboratorLive['status'], { bg: string; border: string; text: string }> = {
      in_radius:     { bg: '#22c55e', border: '#16a34a', text: '#fff' },
      out_of_radius: { bg: '#ef4444', border: '#dc2626', text: '#fff' },
      idle:          { bg: '#6b7280', border: '#4b5563', text: '#fff' },
    };
    const { bg, border, text } = colors[collaborator.status];

    return {
      html: `
        <div style="
          width:32px;height:32px;
          background:${bg};border:2px solid ${border};
          border-radius:50%;display:flex;
          align-items:center;justify-content:center;
          font-size:10px;font-weight:700;color:${text};
          box-shadow:0 2px 6px rgba(0,0,0,0.3);
        ">${collaborator.initials}</div>`,
      size: [32, 32],
      anchor: [16, 16],
      popupAnchor: [0, -18],
    };
  }

  private buildPopupContent(collaborator: CollaboratorLive): string {
    const statusLabel: Record<CollaboratorLive['status'], string> = {
      in_radius:     'Dentro del radio',
      out_of_radius: 'Fuera de radio',
      idle:          'Sin actividad reciente',
    };
    return `
      <div style="font-size:13px;min-width:160px;">
        <strong style="font-size:14px;">${collaborator.fullName}</strong><br/>
        <span style="color:#6B7280;">${collaborator.currentWaypoint ?? 'Sin parada activa'}</span><br/>
        <span style="color:#6B7280;">${statusLabel[collaborator.status]}</span>
      </div>`;
  }

  private clearMarkers(): void {
    this.markers.forEach((marker) => marker.remove());
    this.markers = [];
  }
}
