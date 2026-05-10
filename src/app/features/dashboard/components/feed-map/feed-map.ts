import {
  ChangeDetectionStrategy, Component, effect, input, signal,
} from '@angular/core';
import { MapContainer, MapOptions } from '../../../../shared/components/maps/map-container/map-container';
import { CollaboratorLive } from '../../../routes/models/route-execution/dtos/request/collaborators-live';
import { DEFAULT_MAP_OPTIONS } from '../../../../core/constants/map.constants';

@Component({
  selector: 'app-feed-map',
  imports: [MapContainer],
  templateUrl: './feed-map.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FeedMap {
  collaborators = input<CollaboratorLive[]>([]);
  mapOptions = input<MapOptions>(DEFAULT_MAP_OPTIONS);

  private map = signal<any | null>(null);
  private L = signal<any | null>(null); // instancia cacheada
  private markers: any[] = [];

  constructor() {
    effect(() => {
      const currentMap = this.map();
      const currentL = this.L();
      const currentCollaborators = this.collaborators();
      if (!currentMap || !currentL) return;
      this.clearMarkers();
      this.drawCollaborators(currentMap, currentL, currentCollaborators);
    });
  }

  protected async onMapReady(map: any): Promise<void> {
    const leaflet = await import('leaflet');
    const L = (leaflet.default ?? leaflet) as typeof import('leaflet');
    this.L.set(L);
    this.map.set(map);
  }

  private drawCollaborators(map: any, L: typeof import('leaflet'), collaborators: CollaboratorLive[]): void {
    const valid = collaborators.filter((c) => c.lastLat !== null && c.lastLng !== null);

    valid.forEach((collaborator) => {
      const marker = L.marker(
        [collaborator.lastLat!, collaborator.lastLng!],
        { icon: this.buildCollaboratorIcon(L, collaborator) }
      )
        .bindPopup(this.buildPopupContent(collaborator))
        .addTo(map);
      this.markers.push(marker);
    });

    if (valid.length > 0) {
      const bounds = L.latLngBounds(valid.map((c) => [c.lastLat!, c.lastLng!]));
      map.fitBounds(bounds, { padding: [40, 40], animate: false });
    }
  }

  private buildCollaboratorIcon(L: typeof import('leaflet'), collaborator: CollaboratorLive): any {
    const colors: Record<CollaboratorLive['status'], { bg: string; border: string; text: string }> = {
      in_radius:     { bg: '#22c55e', border: '#16a34a', text: '#fff' },
      out_of_radius: { bg: '#ef4444', border: '#dc2626', text: '#fff' },
      idle:          { bg: '#6b7280', border: '#4b5563', text: '#fff' },
    };
    const { bg, border, text } = colors[collaborator.status];

    return L.divIcon({
      className: '',
      html: `
        <div style="
          width:32px;height:32px;
          background:${bg};border:2px solid ${border};
          border-radius:50%;display:flex;
          align-items:center;justify-content:center;
          font-size:10px;font-weight:700;color:${text};
          box-shadow:0 2px 6px rgba(0,0,0,0.3);
        ">${collaborator.initials}</div>
      `,
      iconSize: [32, 32],
      iconAnchor: [16, 16],
      popupAnchor: [0, -18],
    });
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
      </div>
    `;
  }

  private clearMarkers(): void {
    const currentMap = this.map();
    if (!currentMap) return;
    this.markers.forEach((m) => currentMap.removeLayer(m));
    this.markers = [];
  }
}