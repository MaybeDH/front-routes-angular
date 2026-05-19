import { computed, effect, inject, Injectable, OnDestroy, signal, untracked } from '@angular/core';
import { TrackingSocketService } from '../../../../../../core/tracking/tracking-socket.service';
import { RouteExecutionService } from '../../../../services/route-execution.service';
import {
  ExecuteSession,
  ExecuteSessionStop,
  ExecuteSessionVisit,
} from '../../../../models/route-execution/dtos/response/execute-session';
import { RouteStatus } from '../../../../models/route-execution/enums/route-status.enum';
import { LocationUpdate } from '../../../../../../core/socket/socket.types';

export type WatchUiState = 'loading' | 'observing' | 'done' | 'error';

export interface DriverPosition {
  userId: string;
  latitude: number;
  longitude: number;
  accuracy?: number;
  timestamp: string;
}

/**
 * Read-only store for the admin/observer view.
 *
 * Loads the same session as the driver, joins the execution room over WS
 * and consumes broadcasts:
 *   - locationUpdate → tracks one position per userId (multi-driver support)
 *   - visitArrived   → marks a stop as having a registered arrival
 *   - visitDeparted  → marks a stop as fully completed
 *
 * Does NOT start GPS, emit trackingLocation, or mutate the execution.
 */
@Injectable()
export class WatchStore implements OnDestroy {
  private readonly executionService = inject(RouteExecutionService);
  private readonly trackingSocket = inject(TrackingSocketService);

  // ── Primary state ─────────────────────────────────────────────────────────

  readonly session = signal<ExecuteSession | null>(null);
  readonly uiState = signal<WatchUiState>('loading');
  readonly errorMessage = signal<string | null>(null);

  /** Latest location per userId. */
  readonly driverPositions = signal<ReadonlyMap<string, DriverPosition>>(new Map());

  // ── Delegated signals ─────────────────────────────────────────────────────

  readonly socketStatus = this.trackingSocket.status;

  // ── Computed ──────────────────────────────────────────────────────────────

  readonly totalStops = computed(() => this.session()?.totalStops ?? 0);

  readonly completedStopIds = computed<ReadonlySet<string>>(() => {
    const s = this.session();
    if (!s) return new Set();
    return new Set(
      s.stops.filter((stop) => stop.visit?.departureTimestamp != null).map((stop) => stop.id),
    );
  });

  readonly completedCount = computed(() => this.completedStopIds().size);

  readonly progressPercent = computed(() => {
    const total = this.totalStops();
    return total === 0 ? 0 : (this.completedCount() / total) * 100;
  });

  /** First stop with arrival but no departure (driver currently at the stop). */
  readonly inProgressStopId = computed<string | null>(() => {
    const s = this.session();
    if (!s) return null;
    const stop = s.stops.find((st) => st.visit != null && st.visit.departureTimestamp == null);
    return stop?.id ?? null;
  });

  /** Driver positions as a plain array for the map. */
  readonly driverPositionsList = computed<DriverPosition[]>(() =>
    Array.from(this.driverPositions().values()),
  );

  // ── Private ───────────────────────────────────────────────────────────────

  private executionId: string | null = null;

  constructor() {
    // Wire WS broadcasts → state mutations
    effect(() => {
      const loc = this.trackingSocket.locationUpdate();
      if (!loc || !this.executionId) return;
      untracked(() => this.applyLocationUpdate(loc));
    });

    effect(() => {
      const event = this.trackingSocket.visitArrived();
      if (!event || !this.executionId || event.executionId !== this.executionId) return;
      untracked(() => this.applyVisitArrived(event.executionStopId, event));
    });

    effect(() => {
      const event = this.trackingSocket.visitDeparted();
      if (!event || !this.executionId || event.executionId !== this.executionId) return;
      untracked(() => this.applyVisitDeparted(event.executionStopId, event.departureTimestamp));
    });
  }

  ngOnDestroy(): void {
    this.stopWs();
  }

  // ── Public API ────────────────────────────────────────────────────────────

  load(executionId: string): void {
    this.executionId = executionId;
    this.uiState.set('loading');

    this.executionService.getExecuteSession(executionId).subscribe({
      next: (res) => {
        this.session.set(res.data);
        this.uiState.set(res.data.status === RouteStatus.COMPLETED ? 'done' : 'observing');
        this.startWs();
      },
      error: () => {
        this.uiState.set('error');
        this.errorMessage.set('No se pudo cargar la ejecución de ruta.');
      },
    });
  }

  // ── Private helpers ───────────────────────────────────────────────────────

  private applyLocationUpdate(loc: LocationUpdate): void {
    this.driverPositions.update((prev) => {
      const next = new Map(prev);
      next.set(loc.userId, {
        userId: loc.userId,
        latitude: loc.latitude,
        longitude: loc.longitude,
        accuracy: loc.accuracy,
        timestamp: loc.timestamp,
      });
      return next;
    });
  }

  private applyVisitArrived(
    executionStopId: string,
    payload: { localId: string; status: string; arrivalTimestamp: string },
  ): void {
    this.session.update((prev) => {
      if (!prev) return prev;
      const stops = prev.stops.map((s) => {
        if (s.id !== executionStopId) return s;
        if (s.visit?.localId === payload.localId) return s;
        const visit: ExecuteSessionVisit = {
          localId: payload.localId,
          status: payload.status as ExecuteSessionVisit['status'],
          arrivalTimestamp: payload.arrivalTimestamp,
          departureTimestamp: null,
        };
        return { ...s, visit } as ExecuteSessionStop;
      });
      return { ...prev, stops };
    });
  }

  private applyVisitDeparted(executionStopId: string, departureTimestamp: string): void {
    this.session.update((prev) => {
      if (!prev) return prev;
      const stops = prev.stops.map((s) => {
        if (s.id !== executionStopId || !s.visit) return s;
        if (s.visit.departureTimestamp) return s;
        return {
          ...s,
          visit: { ...s.visit, departureTimestamp },
        } as ExecuteSessionStop;
      });
      return { ...prev, stops };
    });
  }

  private startWs(): void {
    if (!this.executionId) return;
    this.trackingSocket.connect();
    this.trackingSocket.joinExecution(this.executionId);
  }

  private stopWs(): void {
    if (this.executionId) this.trackingSocket.leaveExecution(this.executionId);
    this.trackingSocket.disconnect();
  }
}
