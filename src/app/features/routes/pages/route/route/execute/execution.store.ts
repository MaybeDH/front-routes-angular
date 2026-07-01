import { computed, effect, inject, Injectable, OnDestroy, signal, untracked } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { forkJoin, interval, Subscription } from 'rxjs';
import { GeolocationService } from '../../../../../../core/services/geolocation.service';
import { ProximityService } from '../../../../../../core/services/proximity.service';
import { TrackingSocketService } from '../../../../../../core/tracking/tracking-socket.service';
import { VisitQueueService } from '../../../../../../core/services/visit-queue.service';
import { RouteExecutionService } from '../../../../services/route-execution.service';
import { VisitService } from '../../../../services/visit.service';
import { VisitSettingsService } from '../../../../services/visit-settings.service';
import {
  ExecuteSession,
  ExecuteSessionStop,
} from '../../../../models/route-execution/dtos/response/execute-session';
import { TenantVisitSettings } from '../../../../models/tenant-settings/tenant-visit-settings.model';
import { RouteStatus } from '../../../../models/route-execution/enums/route-status.enum';
import { CreateVisitDto, RegisterDepartureDto } from '../../../../models/visit/visit.model';
import type { ArrivalSource } from '../../../../models/visit/visit.model';
import { ToastService } from '../../../../../../core/services/toast.service';
import { RouteCacheService } from '../../../../../../core/services/route-cache.service';

// ── Tipos públicos ─────────────────────────────────────────────────────────────

export type UiState = 'loading' | 'ready' | 'starting' | 'active' | 'finishing' | 'done' | 'error';
export type StopPhase = 'moving' | 'arrived';
export type ArrivalStatus = 'completed' | 'failed_closed' | 'failed_other';
export type StatusSelectorState = 'hidden' | 'visible' | 'failed_other_input';

// ── Store ──────────────────────────────────────────────────────────────────────

@Injectable()
export class ExecutionStore implements OnDestroy {
  // ── Dependencias ──────────────────────────────────────────────────────────

  private readonly executionService = inject(RouteExecutionService);
  private readonly settingsService = inject(VisitSettingsService);
  private readonly visitService = inject(VisitService);
  private readonly visitQueue = inject(VisitQueueService);
  private readonly geolocation = inject(GeolocationService);
  private readonly proximity = inject(ProximityService);
  private readonly trackingSocket = inject(TrackingSocketService);
  private readonly toast = inject(ToastService);
  private readonly routeCache = inject(RouteCacheService);

  // ── Estado primario ───────────────────────────────────────────────────────

  readonly session = signal<ExecuteSession | null>(null);
  readonly settings = signal<TenantVisitSettings | null>(null);
  readonly uiState = signal<UiState>('loading');
  readonly stopPhase = signal<StopPhase>('moving');
  readonly activeStopIndex = signal(0);
  readonly currentVisitLocalId = signal<string | null>(null);
  readonly completedStopIds = signal<ReadonlySet<string>>(new Set());
  readonly errorMessage = signal<string | null>(null);
  readonly loadedFromCache = signal(false);

  readonly statusSelectorState = signal<StatusSelectorState>('hidden');
  readonly failureReasonDraft = signal<string>('');
  readonly countdownSecondsLeft = signal<number>(0);
  readonly departureReady = signal<boolean>(false);

  // ── Signals delegadas ─────────────────────────────────────────────────────

  readonly currentPosition = this.geolocation.currentPosition;
  readonly isWithinRadius = this.proximity.isWithinRadius;
  readonly distanceToStop = this.proximity.distanceToStop;
  readonly socketStatus = this.trackingSocket.status;

  // ── Computed ──────────────────────────────────────────────────────────────

  readonly activeStop = computed<ExecuteSessionStop | null>(() => {
    const s = this.session();
    if (!s) return null;
    return s.stops[this.activeStopIndex()] ?? null;
  });

  readonly totalStops = computed(() => this.session()?.totalStops ?? 0);
  readonly completedCount = computed(() => this.completedStopIds().size);

  readonly progressPercent = computed(() => {
    const total = this.totalStops();
    return total === 0 ? 0 : (this.completedCount() / total) * 100;
  });

  readonly detectionMode = computed(() => this.settings()?.detectionMode ?? 'manual');

  readonly countdownLabel = computed(() => {
    const s = this.countdownSecondsLeft();
    if (s === 0) return '';
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return m > 0 ? `${m}:${sec.toString().padStart(2, '0')} min` : `${sec}s`;
  });

  // ── Privado ───────────────────────────────────────────────────────────────

  private proximitySubscription: Subscription | null = null;
  private executionId: string | null = null;
  private countdownEndTime: number | null = null;
  private countdownSubscription: Subscription | null = null;

  constructor() {
    this.proximitySubscription = this.proximity.enteredRadius$.subscribe(() => {
      if (
        untracked(() => this.uiState()) === 'active' &&
        untracked(() => this.stopPhase()) === 'moving' &&
        untracked(() => this.detectionMode()) === 'automatic'
      ) {
        this.markArrival('completed');
      }
    });

    effect(() => {
      const pos = this.currentPosition();
      const execId = this.executionId;
      if (!pos || !execId || untracked(() => this.uiState()) !== 'active') return;
      untracked(() => {
        this.trackingSocket.sendLocation({
          executionId: execId,
          latitude: pos.latitude,
          longitude: pos.longitude,
          accuracy: pos.accuracy ?? undefined,
          timestamp: new Date().toISOString(),
        });
      });
    });
  }

  ngOnDestroy(): void {
    this.stopGps();
    this.stopWs();
    this.proximitySubscription?.unsubscribe();
    this.countdownSubscription?.unsubscribe();
  }

  // ── API pública ───────────────────────────────────────────────────────────

  load(executionId: string): void {
    this.executionId = executionId;
    this.uiState.set('loading');
    this.loadedFromCache.set(false);

    forkJoin({
      session: this.executionService.getExecuteSession(executionId),
      settings: this.settingsService.getSettings(),
    }).subscribe({
      next: ({ session, settings }) => {
        this.session.set(session.data);
        this.settings.set(settings.data);
        this.reconstructState(session.data);
        this.routeCache.saveRouteSnapshot(session.data);
      },
      error: (err: HttpErrorResponse) => this._handleLoadError(executionId, err),
    });
  }

  /**
   * Ante un fallo de carga se distingue el tipo de error:
   * - 4xx (403/404): la ruta no existe o no pertenece al usuario → error real,
   *   NO se recurre al caché (evita mostrar datos de otra ruta con permisos rotos).
   * - Red / 5xx: probable falta de conexión → se intenta el snapshot local.
   */
  private async _handleLoadError(executionId: string, err: HttpErrorResponse): Promise<void> {
    const isClientError = err.status >= 400 && err.status < 500;

    if (isClientError) {
      this.uiState.set('error');
      this.errorMessage.set('No tienes acceso a esta ruta o ya no existe.');
      this.toast.error('No se pudo cargar la ejecución', 'Verifica que la ruta siga disponible.');
      return;
    }

    const cached = await this.routeCache.getRouteSnapshot(executionId);
    if (cached) {
      this.session.set(cached);
      this.loadedFromCache.set(true);
      this.settingsService.getSettings().subscribe({
        next: (settings) => this.settings.set(settings.data),
      });
      this.reconstructState(cached);
    } else {
      this.uiState.set('error');
      this.errorMessage.set('Sin conexión y sin datos guardados para esta ruta.');
      this.toast.error(
        'Sin conexión',
        'No se pudo cargar la ejecución y no hay datos guardados para esta ruta.',
      );
    }
  }

  start(): void {
    if (this.uiState() !== 'ready') return;
    const s = this.session();
    if (!s) return;

    this.uiState.set('starting');
    this.executionService.changeStatus(s.id, RouteStatus.IN_PROGRESS).subscribe({
      next: () => {
        this.session.update((prev) => (prev ? { ...prev, status: RouteStatus.IN_PROGRESS } : prev));
        this.uiState.set('active');
        this.startGps();
        this.startWs();
        this.updateProximityTarget();
      },
      error: () => {
        this.uiState.set('ready');
        this.toast.error('Error al iniciar la ruta', 'Intenta nuevamente.');
      },
    });
  }

  showStatusSelector(): void {
    if (this.uiState() !== 'active' || this.stopPhase() !== 'moving') return;
    if (!this.isWithinRadius() && this.detectionMode() === 'manual') return;
    if (this.statusSelectorState() !== 'hidden') return;
    this.statusSelectorState.set('visible');
  }

  dismissStatusSelector(): void {
    this.statusSelectorState.set('hidden');
    this.failureReasonDraft.set('');
  }

  confirmArrivalStatus(status: ArrivalStatus): void {
    if (status === 'failed_other') {
      this.statusSelectorState.set('failed_other_input');
      return;
    }
    this._doMarkArrival(status, undefined, 'manual');
  }

  confirmFailedOther(): void {
    const reason = this.failureReasonDraft().trim() || undefined;
    this._doMarkArrival('failed_other', reason, 'manual');
  }

  markArrival(status: ArrivalStatus): void {
    this._doMarkArrival(status, undefined, 'automatic');
  }

  markDeparture(notes?: string): void {
    if (!this.departureReady()) {
      console.warn('[ExecutionStore] markDeparture llamado con countdown activo — ignorado');
      return;
    }
    this._finalizeCurrentVisit(notes);
  }

  skipStop(): void {
    if (this.uiState() !== 'active') return;
    const stop = this.activeStop();
    const s = this.session();
    const pos = this.currentPosition();
    if (!stop || !s) return;

    const dto: CreateVisitDto = {
      localId: crypto.randomUUID(),
      status: 'skipped',
      arrivalTimestamp: new Date().toISOString(),
      arrivalLocation: pos
        ? { latitude: Number(pos.latitude), longitude: Number(pos.longitude) }
        : undefined,
      waypointId: stop.waypointId,
      executionId: s.id,
      executionStopId: stop.id,
      createdOffline: !navigator.onLine,
      source: 'manual',
    };

    this.currentVisitLocalId.set(dto.localId);
    this.stopPhase.set('arrived');
    this.statusSelectorState.set('hidden');
    this.failureReasonDraft.set('');
    this.departureReady.set(true);
    this.countdownSecondsLeft.set(0);
    this._persistArrival(dto, () => this._finalizeCurrentVisit());
  }

  complete(): void {
    if (this.uiState() !== 'active' && this.uiState() !== 'finishing') return;
    const s = this.session();
    if (!s) return;

    this.uiState.set('finishing');
    this.executionService.changeStatus(s.id, RouteStatus.COMPLETED).subscribe({
      next: () => {
        this.session.update((prev) => (prev ? { ...prev, status: RouteStatus.COMPLETED } : prev));
        this.stopGps();
        this.stopWs();
        this.uiState.set('done');
      },
      error: () => {
        this.visitQueue.enqueueRouteStatus(s.id, RouteStatus.COMPLETED, s.startTime ?? undefined);
        this.session.update((prev) => (prev ? { ...prev, status: RouteStatus.COMPLETED } : prev));
        this.stopGps();
        this.stopWs();
        this.uiState.set('done');
        this.toast.info('Ruta finalizada offline', 'Se sincronizará cuando haya conexión.');
      },
    });
  }

  // ── Marcado de llegada (manual + automático unificados) ────────────────────

  private _doMarkArrival(
    status: ArrivalStatus,
    failureReason: string | undefined,
    source: ArrivalSource,
  ): void {
    if (this.uiState() !== 'active' || this.stopPhase() !== 'moving') return;
    const stop = this.activeStop();
    const s = this.session();
    const pos = this.currentPosition();
    if (!stop || !s) return;

    const arrivalLocation = pos
      ? { latitude: Number(pos.latitude), longitude: Number(pos.longitude) }
      : undefined;

    const dto: CreateVisitDto = {
      localId: crypto.randomUUID(),
      status,
      arrivalTimestamp: new Date().toISOString(),
      arrivalLocation,
      waypointId: stop.waypointId,
      executionId: s.id,
      executionStopId: stop.id,
      createdOffline: !navigator.onLine,
      failureReason,
      source,
    };

    this.currentVisitLocalId.set(dto.localId);
    this.stopPhase.set('arrived');
    this.statusSelectorState.set('hidden');
    this.failureReasonDraft.set('');

    const continueFlow = () => {
      if (status === 'completed') {
        const minutes = this.settings()?.minimumVisitMinutes ?? 2;
        this._startCountdown(minutes * 60);
      } else {
        // Estados fallidos: no hay tiempo mínimo, se finaliza de inmediato.
        this.departureReady.set(true);
        this.countdownSecondsLeft.set(0);
        this._finalizeCurrentVisit();
      }
    };

    this._persistArrival(dto, continueFlow);
  }

  private _startCountdown(totalSeconds: number): void {
    this.departureReady.set(false);
    this.countdownSecondsLeft.set(totalSeconds);
    this.countdownEndTime = Date.now() + totalSeconds * 1000;
    this.countdownSubscription?.unsubscribe();

    this.countdownSubscription = interval(1000).subscribe(() => {
      const remaining = Math.ceil(((this.countdownEndTime ?? 0) - Date.now()) / 1000);
      if (remaining <= 0) {
        this.countdownSecondsLeft.set(0);
        this.departureReady.set(true);
        this.countdownSubscription?.unsubscribe();
        this.countdownSubscription = null;
        this.countdownEndTime = null;
        this._finalizeCurrentVisit();
      } else {
        this.countdownSecondsLeft.set(remaining);
      }
    });
  }

  // ── Reconstrucción de estado tras carga/recarga ───────────────────────────

  /**
   * Determina el estado inicial a partir de los datos del servidor,
   * permitiendo reanudar correctamente tras una recarga de página.
   */
  private reconstructState(session: ExecuteSession): void {
    switch (session.status) {
      case RouteStatus.PLANNED:
        this.uiState.set('ready');
        break;

      case RouteStatus.IN_PROGRESS:
        this._reconstructInProgress(session);
        break;

      case RouteStatus.COMPLETED:
        this.completedStopIds.set(new Set(session.stops.map((s) => s.id)));
        this.uiState.set('done');
        break;

      default:
        this.uiState.set('ready');
    }
  }

  /** Rama compleja de reconstrucción: ruta en progreso (con o sin visita pendiente). */
  private _reconstructInProgress(session: ExecuteSession): void {
    // Paradas completadas (llegada + salida registradas)
    const completed = new Set(
      session.stops.filter((s) => s.visit?.departureTimestamp != null).map((s) => s.id),
    );
    this.completedStopIds.set(completed);

    // Parada con llegada registrada pero salida pendiente
    const inProgressIdx = session.stops.findIndex(
      (s) => s.visit != null && s.visit.departureTimestamp == null,
    );
    // Primera parada sin visita
    const firstUnvisitedIdx = session.stops.findIndex((s) => s.visit == null);

    this.uiState.set('active');

    if (inProgressIdx >= 0) {
      this._resumeArrivedStop(session, inProgressIdx);
    } else if (firstUnvisitedIdx >= 0) {
      // Todas las anteriores están completas → ir a la primera sin visita
      this.activeStopIndex.set(firstUnvisitedIdx);
      this.stopPhase.set('moving');
    } else {
      // Todas las paradas tienen visita completa
      this.uiState.set('finishing');
    }

    if (this.uiState() === 'active') {
      this.startGps();
      this.startWs();
      this.updateProximityTarget();
    }
  }

  /** Reanuda una parada con llegada ya registrada, recalculando el countdown si aplica. */
  private _resumeArrivedStop(session: ExecuteSession, idx: number): void {
    const visit = session.stops[idx].visit!;
    this.activeStopIndex.set(idx);
    this.currentVisitLocalId.set(visit.localId);
    this.stopPhase.set('arrived');
    this.statusSelectorState.set('hidden');
    this.failureReasonDraft.set('');

    const isCompleted = visit.status === 'completed' && !!visit.arrivalTimestamp;
    if (!isCompleted) {
      // Fallidos/otros: la salida quedó pendiente, se habilita el botón manual.
      this.departureReady.set(true);
      this.countdownSecondsLeft.set(0);
      return;
    }

    const minutes = this.settings()?.minimumVisitMinutes ?? 2;
    const elapsed = Date.now() - new Date(visit.arrivalTimestamp!).getTime();
    const remaining = Math.ceil((minutes * 60 * 1000 - elapsed) / 1000);

    if (remaining > 0) {
      this._startCountdown(remaining);
    } else {
      this.departureReady.set(true);
      this.countdownSecondsLeft.set(0);
    }
  }

  // ── Helpers privados ──────────────────────────────────────────────────────

  private _persistArrival(dto: CreateVisitDto, onPersisted: () => void): void {
    if (navigator.onLine) {
      this.visitService.createVisit(dto).subscribe({
        next: () => onPersisted(),
        error: () => {
          this.visitQueue.enqueueArrival(dto);
          onPersisted();
        },
      });
      return;
    }

    this.visitQueue.enqueueArrival(dto);
    onPersisted();
  }

  private _finalizeCurrentVisit(notes?: string): void {
    if (this.uiState() !== 'active' || this.stopPhase() !== 'arrived') return;

    const localId = this.currentVisitLocalId();
    const stop = this.activeStop();
    if (!localId || !stop) return;

    const pos = this.currentPosition();
    const dto: RegisterDepartureDto = {
      departureTimestamp: new Date().toISOString(),
      departureLocation: pos
        ? { latitude: Number(pos.latitude), longitude: Number(pos.longitude) }
        : undefined,
      notes,
    };

    const finalizeLocally = () => {
      this.countdownSubscription?.unsubscribe();
      this.countdownSubscription = null;
      this.countdownEndTime = null;
      this.departureReady.set(false);
      this.countdownSecondsLeft.set(0);

      this.completedStopIds.update((set) => {
        const next = new Set(set);
        next.add(stop.id);
        return next;
      });

      this.currentVisitLocalId.set(null);
      this.stopPhase.set('moving');
      this.advanceStop();
    };

    if (navigator.onLine) {
      this.visitService.registerDeparture(localId, dto).subscribe({
        next: () => finalizeLocally(),
        error: () => {
          this.visitQueue.enqueueDeparture(localId, dto);
          finalizeLocally();
        },
      });
      return;
    }

    this.visitQueue.enqueueDeparture(localId, dto);
    finalizeLocally();
  }

  private advanceStop(): void {
    const s = this.session();
    if (!s) return;

    const nextIndex = this.activeStopIndex() + 1;
    if (nextIndex >= s.stops.length) {
      this.uiState.set('finishing');
      this.proximity.setTarget(null);
    } else {
      this.activeStopIndex.set(nextIndex);
      this.updateProximityTarget();
    }
  }

  private updateProximityTarget(): void {
    // Método imperativo normal (no reactivo): leer signals directamente.
    const stop = this.activeStop();
    const settings = this.settings();
    if (!stop || !settings) {
      this.proximity.setTarget(null);
      return;
    }

    this.proximity.setTarget({
      latitude: stop.latitude,
      longitude: stop.longitude,
      radiusMeters: settings.validationRadiusMeters,
    });
  }

  private startGps(): void {
    this.geolocation.start(this.settings()?.gpsThrottleSeconds ?? 10);
  }

  private stopGps(): void {
    this.geolocation.stop();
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