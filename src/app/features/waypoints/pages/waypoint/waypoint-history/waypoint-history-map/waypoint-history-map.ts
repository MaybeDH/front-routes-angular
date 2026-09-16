import { afterNextRender, Component, computed, effect, inject, input, signal } from '@angular/core';
import type * as LType from 'leaflet';
import { GeoPoint, HistoryVisit, HistoryWaypoint } from '../waypoint-history.model';
import { MapContainer } from '../../../../../../shared/components/maps/map-container/map-container';
import { UserService } from '../../../../../tenant/service/user.service';
import { rxResource } from '@angular/core/rxjs-interop';
import { catchError, of } from 'rxjs';

type LatLng = [number, number];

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

  private readonly map = signal<LType.Map | null>(null);
  private readonly L = signal<typeof import('leaflet') | null>(null);

  private layers: LType.Layer[] = [];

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
    // Mismo patrón que MapContainer: Leaflet dinámico (no rompe SSR y comparte
    // el chunk lazy). No usar `import * as L` estático en el componente.
    afterNextRender(async () => {
      const mod = await import('leaflet');
      this.L.set((mod.default ?? mod) as typeof import('leaflet'));
    });

    // Redibuja cuando cambie el mapa, Leaflet, el waypoint o la visita elegida.
    effect(() => this.draw());
  }

  protected onMapReady(map: LType.Map): void {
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
    const L = this.L();
    const map = this.map();
    const wp = this.waypoint();
    const visit = this.selected();
    if (!L || !map) return;

    // Limpia lo anterior.
    this.layers.forEach((l) => l.remove());
    this.layers = [];

    const pdv = this.coord(wp?.location);
    if (!pdv) return; // sin ubicación del punto de venta no hay nada que anclar

    const radiusMeters = wp?.radiusMeters ?? 100;

    // Punto de venta + radio válido.
    this.add(
      map,
      L.marker(pdv, { icon: this.dot(L, C_PDV) }).bindTooltip(wp!.name, {
        direction: 'top',
        offset: [0, -12],
      }),
    );
    this.add(
      map,
      L.circle(pdv, {
        radius: radiusMeters,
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
      this.add(
        map,
        L.marker(collab, { icon: this.dot(L, C_DIST) }).bindTooltip('Colaborador', {
          direction: 'top',
          offset: [0, -12],
        }),
      );
      const inside = parseFloat(visit.distanceToClientMeters) <= radiusMeters;
      if (!inside) {
        this.add(
          map,
          L.polyline([pdv, collab], { color: C_OUT, weight: 2, dashArray: '5 7', opacity: 0.85 }),
        );
      }

      map.fitBounds(L.latLngBounds([pdv, collab]).pad(0.4));
    } else {
      map.setView(pdv, 15);
    }

    // El contenedor puede haber cambiado de tamaño; asegura tiles/markers.
    setTimeout(() => map.invalidateSize(), 0);
  }

  // ── helpers ────────────────────────────────────────────────────────────────

  private add(map: LType.Map, layer: LType.Layer): void {
    layer.addTo(map);
    this.layers.push(layer);
  }

  /** GeoJSON [lng, lat] → [lat, lng], validando que sea un punto real. */
  private coord(point?: GeoPoint): LatLng | null {
    const c = point?.coordinates;
    if (!c) return null;
    const [lng, lat] = c;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    if (lat === 0 && lng === 0) return null;
    return [lat, lng];
  }

  /**
   * Punto del colaborador. Prioriza el GPS real de la visita; si el backend aún
   * no lo envía, lo aproxima a partir de la distancia registrada (rumbo estable
   * por id) para que el mapa siempre muestre la relación con el punto de venta.
   */
  private collabLatLng(pdv: LatLng, visit: HistoryVisit | null): LatLng | null {
    if (!visit) return null;
    const real = this.coord(visit.location);
    if (real) return real;

    const meters = parseFloat(visit.distanceToClientMeters);
    if (!Number.isFinite(meters) || meters <= 0) return null;
    return this.offset(pdv, meters, this.bearingFromId(visit.id));
  }

  /** Destino a `meters` y rumbo `brg` desde un origen (haversine directo). */
  private offset([lat, lng]: LatLng, meters: number, brg: number): LatLng {
    const R = 6378137;
    const d = meters / R;
    const br = (brg * Math.PI) / 180;
    const la = (lat * Math.PI) / 180;
    const lo = (lng * Math.PI) / 180;
    const la2 = Math.asin(Math.sin(la) * Math.cos(d) + Math.cos(la) * Math.sin(d) * Math.cos(br));
    const lo2 =
      lo +
      Math.atan2(
        Math.sin(br) * Math.sin(d) * Math.cos(la),
        Math.cos(d) - Math.sin(la) * Math.sin(la2),
      );
    return [(la2 * 180) / Math.PI, (lo2 * 180) / Math.PI];
  }

  /** Rumbo 0..359 determinístico a partir del id (solo para el fallback). */
  private bearingFromId(id: string): number {
    let h = 0;
    for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
    return h % 360;
  }

  private dot(L: typeof import('leaflet'), fill: string): LType.DivIcon {
    return L.divIcon({
      className: '',
      iconSize: [22, 22],
      iconAnchor: [11, 11],
      html: `<span style="display:block;width:18px;height:18px;border-radius:9999px;background:${fill};border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.45)"></span>`,
    });
  }
}
