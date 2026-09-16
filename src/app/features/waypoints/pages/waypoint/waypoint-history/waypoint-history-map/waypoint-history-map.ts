import { Component, computed, effect, inject, input, signal } from '@angular/core';
import {
  GeoPoint as GeoJsonPoint,
  HistoryVisit,
  HistoryWaypoint,
} from '../waypoint-history.model';
import { MapContainer } from '../../../../../../shared/components/maps/map-container/map-container';
import {
  GeoPoint,
  MapProvider,
  MarkerIcon,
} from '../../../../../../shared/components/maps/map-provider/map-provider';
import { destinationPoint } from '../../../../../../core/services/geolocation.service';
import { UserService } from '../../../../../tenant/service/user.service';
import { rxResource } from '@angular/core/rxjs-interop';
import { catchError, of } from 'rxjs';

/** Cualquier capa dibujada por este componente: se limpian todas igual. */
interface DrawnLayer {
  remove(): void;
}

// Colores de overlay del mapa: van sobre los tiles, no sobre la UI, así que
// se leen bien tanto en tema claro como oscuro. Son semánticos (estado).
const C_PDV = '#3b82f6'; // Punto de venta (marcador)
const C_DIST = '#10b981'; // Distribuidor (marcador, color FIJO)
const C_OUT = '#ef4444'; // Línea: distribuidor fuera del radio

@Component({
  selector: 'app-waypoint-history-map',
  imports: [MapContainer],
  templateUrl: './waypoint-history-map.html',
})
export class WaypointHistoryMap {
  private readonly userService = inject(UserService);
  readonly waypoint = input.required<HistoryWaypoint | null>();
  readonly visits = input.required<HistoryVisit[]>();
  readonly selected = input.required<HistoryVisit | null>();

  private readonly map = signal<MapProvider | null>(null);

  private layers: DrawnLayer[] = [];

  protected readonly radiusState = computed<'inside' | 'outside' | null>(() => {
    const wp = this.waypoint();
    const visit = this.selected();
    if (!wp || !visit) return null;
    const radius = wp.radiusMeters ?? 100;
    const meters = parseFloat(visit.distanceToClientMeters);
    if (!Number.isFinite(meters)) return null;
    return meters <= radius ? 'inside' : 'outside';
  });

  constructor() {
    // Redibuja cuando cambie el mapa, el waypoint o la visita elegida.
    effect(() => this.draw());
  }

  protected onMapReady(map: MapProvider): void {
    this.map.set(map);
  }

  private readonly memberResource = rxResource({
    params: () => {
      const id = this.selected()?.collaboratorId;
      return id ? { id } : undefined; // sin visita/id → no dispara
    },
    stream: ({ params }) =>
      this.userService.getMemberId(params.id).pipe(catchError(() => of(null))),
  });

  protected readonly collaboratorLabel = computed(() => {
    if (this.memberResource.isLoading()) return 'Colaborador…';
    const member = this.memberResource.value();
    if (!member) return 'Colaborador';
    const role = member.role === 'admin' ? 'Admin' : 'Colaborador';
    return `${role} · ${member.fullName}`;
  });

  protected readonly legend = computed(() => {
    const items: Array<{ color: string; label: string; type: 'dot' | 'line' | 'ring' }> = [
      { color: C_PDV, label: 'Punto de venta', type: 'dot' },
      { color: C_DIST, label: this.collaboratorLabel(), type: 'dot' },
    ];

    switch (this.radiusState()) {
      case 'outside':
        items.push({ color: C_OUT, label: 'Fuera del radio', type: 'line' });
        break;
      case 'inside':
        items.push({ color: C_PDV, label: 'Dentro del radio', type: 'ring' });
        break;
    }
    return items;
  });

  private draw(): void {
    const map = this.map();
    const wp = this.waypoint();
    const visit = this.selected();
    if (!map) return;

    // Limpia lo anterior.
    this.layers.forEach((layer) => layer.remove());
    this.layers = [];

    const pdv = this.coord(wp?.location);
    if (!pdv) return; // sin ubicación del punto de venta no hay nada que anclar

    const radiusMeters = wp?.radiusMeters ?? 100;

    // Punto de venta + radio válido.
    const pdvMarker = map.addMarker(pdv, { icon: this.dot(C_PDV) });
    pdvMarker.attachTooltip(wp!.name, { direction: 'top', offsetPx: [0, -12] });
    this.layers.push(pdvMarker);

    this.layers.push(
      map.addRadiusArea(pdv, radiusMeters, {
        color: C_PDV,
        weight: 1.5,
        dashArray: '6 6',
        fillColor: C_PDV,
        fillOpacity: 0.08,
      }),
    );

    // Colaborador de la visita seleccionada.
    const collab = this.collabLatLng(pdv, visit);
    if (collab && visit) {
      const collabMarker = map.addMarker(collab, { icon: this.dot(C_DIST) });
      collabMarker.attachTooltip('Colaborador', { direction: 'top', offsetPx: [0, -12] });
      this.layers.push(collabMarker);

      const inside = parseFloat(visit.distanceToClientMeters) <= radiusMeters;
      if (!inside) {
        this.layers.push(
          map.addLine([pdv, collab], { color: C_OUT, weight: 2, dashArray: '5 7', opacity: 0.85 }),
        );
      }

      map.fitToPoints([pdv, collab], { expandRatio: 0.4 });
    } else {
      map.moveTo(pdv, { zoom: 15 });
    }

    // El contenedor puede haber cambiado de tamaño; asegura tiles/markers.
    setTimeout(() => map.resize(), 0);
  }

  // ── helpers ────────────────────────────────────────────────────────────────

  /** GeoJSON [lng, lat] → punto del mapa, validando que sea un punto real. */
  private coord(point?: GeoJsonPoint): GeoPoint | null {
    const c = point?.coordinates;
    if (!c) return null;
    const [lng, lat] = c;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    if (lat === 0 && lng === 0) return null;
    return { lat, lng };
  }

  /**
   * Punto del colaborador. Prioriza el GPS real de la visita; si el backend aún
   * no lo envía, lo aproxima a partir de la distancia registrada (rumbo estable
   * por id) para que el mapa siempre muestre la relación con el punto de venta.
   */
  private collabLatLng(pdv: GeoPoint, visit: HistoryVisit | null): GeoPoint | null {
    if (!visit) return null;
    const real = this.coord(visit.location);
    if (real) return real;

    const meters = parseFloat(visit.distanceToClientMeters);
    if (!Number.isFinite(meters) || meters <= 0) return null;
    return destinationPoint(pdv.lat, pdv.lng, meters, this.bearingFromId(visit.id));
  }

  /** Rumbo 0..359 determinístico a partir del id (solo para el fallback). */
  private bearingFromId(id: string): number {
    let h = 0;
    for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
    return h % 360;
  }

  private dot(fill: string): MarkerIcon {
    return {
      html: `<span style="display:block;width:18px;height:18px;border-radius:9999px;background:${fill};border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.45)"></span>`,
      size: [22, 22],
      anchor: [11, 11],
    };
  }
}
