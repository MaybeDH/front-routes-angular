import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { rxResource } from '@angular/core/rxjs-interop';
import { of, tap } from 'rxjs';
import { WaypointService } from '../../../services/waypoints.service';
import { WaypointHistoryMap } from './waypoint-history-map/waypoint-history-map';
import { HistoryVisit, VisitRow, WaypointHistoryResponse } from './waypoint-history.model';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  LucideAngularModule,
  MapPin,
  SquarePen,
  Trash2,
} from 'lucide-angular';
import { visitStatusConfig } from '../../../../visits/models/visit-status';

@Component({
  selector: 'app-waypoint-history',
  imports: [WaypointHistoryMap, LucideAngularModule],
  templateUrl: './waypoint-history.html',
  host: { class: 'flex flex-col flex-1 min-h-0 overflow-y-auto' },
})
export default class WaypointHistory {
  private readonly waypointService = inject(WaypointService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly ChevronLeft = ChevronLeft;
  protected readonly ChevronRight = ChevronRight;
  protected readonly SquarePen = SquarePen;
  protected readonly Trash2 = Trash2;
  protected readonly MapPin = MapPin;
  protected readonly Camera = Camera;

  readonly waypointId = input.required<string>();
  protected readonly selectedVisitId = signal<string | null>(null);

  protected readonly history = rxResource({
    params: () => ({ id: this.waypointId() }),
    stream: ({ params }) => {
      if (!params.id || params.id === '0') {
        return of<WaypointHistoryResponse | null>(null);
      }
      return this.waypointService.getHistory(params.id).pipe(
        tap((res) => {
          if (!res) this.router.navigate(['/waypoint/search-waypoint']);
        }),
      );
    },
  });

  protected readonly data = computed(() => this.history.value() ?? null);

  /** Visitas crudas, mas recientes primero (para el mapa). */
  protected readonly visits = computed<HistoryVisit[]>(() => {
    const d = this.data();
    if (!d) return [];
    return [...d.visits].sort(
      (a, b) => +new Date(b.arrivalTimestamp) - +new Date(a.arrivalTimestamp),
    );
  });

  /** Filas formateadas para la lista. */
  protected readonly rows = computed<VisitRow[]>(() => this.visits().map((v) => this.toRow(v)));

  protected readonly selectedVisit = computed<HistoryVisit | null>(() => {
    const id = this.selectedVisitId();
    return this.visits().find((v) => v.id === id) ?? null;
  });

  protected readonly selectedRow = computed<VisitRow | null>(() => {
    const v = this.selectedVisit();
    return v ? this.toRow(v) : null;
  });

  protected readonly summary = computed(() => {
    const d = this.data();
    if (!d) return { total: 0, completed: 0, skipped: 0 };
    return {
      total: d.totalVisits,
      completed: d.completedVisits,
      skipped: d.visits.filter((v) => v.status === 'skipped').length,
    };
  });

  protected readonly dateRange = computed(() => {
    const dates = this.visits()
      .map((v) => new Date(v.arrivalTimestamp))
      .sort((a, b) => +a - +b);
    if (!dates.length) return '';
    const opt: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' };
    const a = dates[0].toLocaleDateString('es-BO', opt);
    const b = dates[dates.length - 1].toLocaleDateString('es-BO', opt);
    return a === b ? a : `${a} — ${b}`;
  });

  constructor() {
    // Selecciona la visita mas reciente cuando llegan los datos.
    effect(() => {
      const rows = this.rows();
      if (rows.length && !this.selectedVisitId()) {
        this.selectedVisitId.set(rows[0].id);
      }
    });
  }

  protected select(id: string): void {
    this.selectedVisitId.set(id);
  }

  protected goBack(): void {
    this.router.navigate(['/waypoint/search-waypoint']);
  }
  protected visitDetail(id: string):void{
    this.router.navigate(['/visits',id]);
  }

  // ---- helpers de formato ----

  private toRow(v: HistoryVisit): VisitRow {
    const dist = parseFloat(v.distanceToClientMeters);
    const radius = this.data()?.waypoint.radiusMeters ?? 100;
    return {
      id: v.id,
      status: v.status,
      statusLabel: visitStatusConfig(v.status).label,
      dateLabel: this.fmtDate(v.arrivalTimestamp),
      timeLabel: this.fmtTime(v.arrivalTimestamp),
      duration: this.duration(v.arrivalTimestamp, v.departureTimestamp),
      distanceLabel: this.fmtDist(dist),
      inside: dist <= radius,
      gpsValid: v.isGpsValid,
      proofs: v.visitProofCount,
    };
  }

  private fmtDate(iso: string): string {
    return new Date(iso).toLocaleDateString('es-BO', {
      day: 'numeric',
      month: 'short',
    });
  }

  private fmtTime(iso: string): string {
    return new Date(iso).toLocaleTimeString('es-BO', {
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  private fmtDist(meters: number): string {
    if (Number.isNaN(meters)) return '—';
    return meters >= 1000
      ? `${(meters / 1000).toFixed(1).replace('.0', '')} km`
      : `${Math.round(meters)} m`;
  }

  private duration(arrival: string, departure: string | null): string | null {
    if (!departure) return null;
    const s = Math.round((+new Date(departure) - +new Date(arrival)) / 1000);
    if (s < 60) return `${s} s`;
    return `${Math.floor(s / 60)} min`;
  }
}
