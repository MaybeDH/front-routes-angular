import { computed, effect, inject, Injectable, OnDestroy, signal, untracked } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom, forkJoin, interval, Subscription } from 'rxjs';
import { GeolocationService } from '../../../../../../core/services/geolocation.service';
import { ProximityService } from '../../../../../../core/services/proximity.service';
import { TrackingSocketService } from '../../../../../../core/tracking/tracking-socket.service';
import { VisitQueueService } from '../../../../../../core/services/visit-queue.service';
import { ConnectivityService } from '../../../../../../core/offline/connectivity.service';
import { isOfflineFailure } from '../../../../../../core/offline/offline-failure';
import { AuthStore } from '../../../../../../store/auth.store';
import { RouteExecutionService } from '../../../../services/route-execution.service';
import { VisitService } from '../../../../services/visit.service';
import { VisitSettingsService } from '../../../../services/visit-settings.service';
import type { QueueStopSyncStatus } from '../../../../../../core/services/visit-queue.service';
import {
  ExecuteSession,
  ExecuteSessionStop,
  ExecuteSessionVisit,
} from '../../../../models/route-execution/dtos/response/execute-session';
import {
  RouteStatus,
  UiState,
  StatusSelectorState,
  StopPhase,
} from '../../../../models/route-execution/enums/route-status.enum';
import { CreateVisitDto, RegisterDepartureDto } from '../../../../models/visit/visit.model';
import type { ArrivalSource, VisitStatus } from '../../../../models/visit/visit.model';
import { ToastService } from '../../../../../../core/services/toast.service';
import { RouteCacheService } from '../../../../../../core/services/route-cache.service';
import { TenantVisitSettings } from '../../../../../tenant/models/tenant-visit-settings.model';

type ExecutionOperation = 'idle' | 'saving-arrival' | 'saving-departure' | 'skipping';

@Injectable()
export class ExecutionStore implements OnDestroy {
  // ── Dependencias ──────────────────────────────────────────────────────────

  private readonly executionService = inject(RouteExecutionService);
  private readonly settingsService = inject(VisitSettingsService);
  private readonly visitService = inject(VisitService);
  private readonly visitQueue = inject(VisitQueueService);
  private readonly connectivity = inject(ConnectivityService);
  private readonly geolocation = inject(GeolocationService);
  private readonly proximity = inject(ProximityService);
  private readonly trackingSocket = inject(TrackingSocketService);
  private readonly toast = inject(ToastService);
  private readonly routeCache = inject(RouteCacheService);
  private readonly auth = inject(AuthStore);

  // ── Estado primario ───────────────────────────────────────────────────────

  readonly session = signal<ExecuteSession | null>(null);
  readonly settings = signal<TenantVisitSettings | null>(null);
  readonly uiState = signal<UiState>('loading');
  readonly stopPhase = signal<StopPhase>('moving');
  readonly activeStopIndex = signal(0);
  readonly currentVisitLocalId = signal<string | null>(null);
  readonly completedStopIds = signal<ReadonlySet<string>>(new Set());
  readonly skippedStopIds = signal<ReadonlySet<string>>(new Set());
  readonly errorMessage = signal<string | null>(null);
  readonly loadedFromCache = signal(false);
  readonly operation = signal<ExecutionOperation>('idle');

  readonly statusSelectorState = signal<StatusSelectorState>('hidden');
  readonly failureReasonDraft = signal<string>('');
  readonly countdownSecondsLeft = signal<number>(0);
  readonly departureReady = signal<boolean>(false);

  // ── Conectividad ──────────────────────────────────────────────────────────
  readonly isOnline = this.connectivity.isOnline;
  readonly queuePendingCount = computed(() => {
    const session = this.session();
    if (!session) return 0;
    const statuses = this.visitQueue.stopSyncStatuses();
    return session.stops.filter((stop) => statuses.has(stop.id)).length;
  });
  readonly isSyncing = this.visitQueue.isSyncing;
  readonly failedCount = computed(() => {
    const session = this.session();
    if (!session) return 0;
    const statuses = this.visitQueue.stopSyncStatuses();
    return session.stops.filter((stop) => statuses.get(stop.id) === 'error').length;
  });
  readonly stopSyncStatuses = this.visitQueue.stopSyncStatuses;

  retryFailed(): void {
    void this.visitQueue.retryFailed();
  }

  queueStatusForStop(stopId: string): QueueStopSyncStatus | null {
    return this.stopSyncStatuses().get(stopId) ?? null;
  }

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
  readonly isProcessing = computed(
    () =>
      this.operation() !== 'idle' ||
      this.uiState() === 'starting' ||
      this.uiState() === 'finishing',
  );
  readonly operationLabel = computed(() => {
    if (this.uiState() === 'starting') return 'Iniciando ruta…';
    if (this.uiState() === 'finishing') return 'Finalizando ruta…';

    switch (this.operation()) {
      case 'saving-arrival':
        return 'Registrando llegada…';
      case 'saving-departure':
        return 'Registrando salida…';
      case 'skipping':
        return 'Omitiendo parada…';
      default:
        return '';
    }
  });

  readonly countdownLabel = computed(() => {
    const s = this.countdownSecondsLeft();
    if (s === 0) return '';
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return m > 0 ? `${m}:${sec.toString().padStart(2, '0')} min` : `${sec}s`;
  });

  // ── Privado ───────────────────────────────────────────────────────────────

  private executionId: string | null = null;
  private countdownEndTime: number | null = null;
  private countdownSubscription: Subscription | null = null;

  /** Timestamp de la llegada automática diferida (aún sin visita creada). */
  private _pendingArrivalTs: string | null = null;
  /** Guardas de reentrada para no duplicar POSTs. */
  private _resolving = false;
  private _finalizing = false;

  constructor() {
    // ── Detección automática de LLEGADA (por NIVEL, no por evento de borde) ──
    // Depende de isWithinRadius Y de activeStopIndex: así se re-evalúa al avanzar
    // a una parada en cuyo radio el usuario ya está (paradas cercanas entre sí).
    effect(() => {
      const inside = this.isWithinRadius();
      const _stop = this.activeStopIndex(); // dependencia: cambio de parada objetivo
      if (!inside) return;
      untracked(() => this._tryAutoArrival());
    });

    // ── Salida automática: tiempo cumplido (departureReady) Y fuera del radio ──
    effect(() => {
      const ready = this.departureReady();
      const inside = this.isWithinRadius();
      if (!ready || inside) return;
      untracked(() => this._tryAutoDeparture());
    });

    // ── Envío de ubicación al WS mientras la ruta está activa ──────────────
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
    this.countdownSubscription?.unsubscribe();
  }

  // ── API pública: carga ─────────────────────────────────────────────────────

  load(executionId: string): void {
    void this._load(executionId);
  }

  private async _load(executionId: string): Promise<void> {
    this.executionId = executionId;
    this.uiState.set('loading');
    this.loadedFromCache.set(false);
    this.operation.set('idle');

    // Recargar justo cuando vuelve la señal compite con el vaciado de la cola:
    // el GET puede contestar antes de que las llegadas encoladas lleguen al
    // servidor, reconstruir la ruta sin ellas, y ademas pisar el snapshot con
    // ese estado incompleto. Esperar al flush elimina la carrera de raiz.
    await this.visitQueue.settled();

    forkJoin({
      session: this.executionService.getExecuteSession(executionId),
      settings: this.settingsService.getSettings(),
    }).subscribe({
      next: ({ session, settings }) => {
        this.session.set(session.data);
        this.settings.set(settings.data);
        this.reconstructState(session.data);
        void this._cacheSnapshotIfAuthoritative(session.data);
      },
      error: (err: HttpErrorResponse) => void this._handleLoadError(executionId, err),
    });
  }

  /**
   * Solo cachea la respuesta del servidor cuando el servidor es realmente la
   * fuente de verdad. Si quedan envios sin confirmar de esta ejecucion, el
   * backend todavia no los conoce y guardar su version borraria trabajo que
   * solo existe en este dispositivo.
   */
  private async _cacheSnapshotIfAuthoritative(session: ExecuteSession): Promise<void> {
    const owner = this.auth.activeAccountId();
    if (!owner) return;
    if (await this.visitQueue.hasUnsyncedWorkFor(session.id)) return;
    await this.routeCache.saveRouteSnapshot(session, owner);
  }

  private async _handleLoadError(executionId: string, err: HttpErrorResponse): Promise<void> {
    const isClientError = err.status >= 400 && err.status < 500;
    if (isClientError) {
      this.uiState.set('error');
      this.errorMessage.set('No tienes acceso a esta ruta o ya no existe.');
      this.toast.error('No se pudo cargar la ejecución', 'Verifica que la ruta siga disponible.');
      return;
    }

    const owner = this.auth.activeAccountId();
    const cached = owner ? await this.routeCache.getRouteSnapshot(executionId, owner) : undefined;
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

  // ── API pública: control de ruta ────────────────────────────────────────────

  start(): void {
    void this._start();
  }

  /**
   * Arrancar una ruta ya no exige señal. La cola sabe encolar cambios de estado
   * de ejecucion desde que existe `enqueueRouteStatus`, pero solo la
   * finalizacion lo usaba: un colaborador sin cobertura podia terminar una ruta
   * y no podia empezarla, que es justamente el momento en que sale a la calle.
   */
  private async _start(): Promise<void> {
    if (this.uiState() !== 'ready' || this.isProcessing()) return;
    const s = this.session();
    if (!s) return;

    this.uiState.set('starting');
    const startedAt = new Date().toISOString();

    const goActive = () => {
      this.session.update((prev) =>
        prev
          ? { ...prev, status: RouteStatus.IN_PROGRESS, startTime: prev.startTime ?? startedAt }
          : prev,
      );
      this.uiState.set('active');
      this.startGps();
      this.startWs();
      this.updateProximityTarget();
    };

    if (this.connectivity.isOnline()) {
      try {
        await firstValueFrom(this.executionService.changeStatus(s.id, RouteStatus.IN_PROGRESS));
        goActive();
        await this.routeCache.applyExecutionStatus(s.id, RouteStatus.IN_PROGRESS, startedAt);
        return;
      } catch (error) {
        if (!isOfflineFailure(error)) {
          this.uiState.set('ready');
          this.toast.error('Error al iniciar la ruta', 'Intenta nuevamente.');
          return;
        }
      }
    }

    try {
      await this.visitQueue.enqueueRouteStatus(s.id, RouteStatus.IN_PROGRESS, startedAt);
      goActive();
      await this.routeCache.applyExecutionStatus(s.id, RouteStatus.IN_PROGRESS, startedAt);
      this.toast.info('Ruta iniciada offline', 'Se sincronizará cuando haya conexión.');
    } catch {
      this.uiState.set('ready');
      this.toast.error(
        'No se pudo iniciar la ruta',
        'El guardado local falló. Intenta nuevamente.',
      );
    }
  }

  complete(): void {
    void this._complete();
  }

  private async _complete(): Promise<void> {
    if (this.uiState() !== 'active' && this.uiState() !== 'finishing') return;
    if (this.operation() !== 'idle') return;
    const s = this.session();
    if (!s) return;

    const previousState = this.uiState();
    this.uiState.set('finishing');

    const goDone = () => {
      this.session.update((prev) => (prev ? { ...prev, status: RouteStatus.COMPLETED } : prev));
      this.stopGps();
      this.stopWs();
      this.uiState.set('done');
    };

    if (this.connectivity.isOnline()) {
      try {
        await firstValueFrom(this.executionService.changeStatus(s.id, RouteStatus.COMPLETED));
        goDone();
        await this.routeCache.applyExecutionStatus(s.id, RouteStatus.COMPLETED);
        return;
      } catch (error) {
        // Un 4xx es el servidor RECHAZANDO el cierre, no falta de señal.
        // Encolarlo anunciaba "finalizada offline" por algo ya rechazado, y la
        // cola despues archivaba ese mismo 4xx como error terminal invisible.
        if (!isOfflineFailure(error)) {
          this.uiState.set(previousState);
          this.toast.error('No se pudo finalizar la ruta', 'El servidor rechazó el cierre.');
          return;
        }
      }
    }

    try {
      await this.visitQueue.enqueueRouteStatus(
        s.id,
        RouteStatus.COMPLETED,
        s.startTime ?? undefined,
      );
      goDone();
      await this.routeCache.applyExecutionStatus(s.id, RouteStatus.COMPLETED);
      this.toast.info('Ruta finalizada offline', 'Se sincronizará cuando haya conexión.');
    } catch {
      this.uiState.set(previousState);
      this.toast.error('No se pudo finalizar la ruta', 'El guardado local falló.');
    }
  }

  // ── API pública: selector de estado ─────────────────────────────────────────

  /**
   * Abre el selector de estado. Permitido:
   *  - Manual, fase moving, dentro del radio (registro de llegada normal).
   *  - Automático, fase moving (intervención temprana: marcar fallida al acercarse).
   *  - Automático, fase arrived (override durante el countdown: la visita aún no
   *    existe, así que se puede resolver como fallida sin tocar backend).
   */
  showStatusSelector(): void {
    if (this.uiState() !== 'active' || this.isProcessing()) return;
    if (this.statusSelectorState() !== 'hidden') return;
    const auto = this.detectionMode() === 'automatic';
    const phase = this.stopPhase();

    if (phase === 'moving') {
      if (!this.isWithinRadius() && !auto) return; // manual necesita estar en el radio
      this.statusSelectorState.set('visible');
    } else if (phase === 'arrived') {
      // Mostrar el selector en arrived SOLO si ya se cumplió el tiempo mínimo
      if (!this.departureReady()) return;
      this.statusSelectorState.set('visible');
    }
  }

  dismissStatusSelector(): void {
    this.statusSelectorState.set('hidden');
    this.failureReasonDraft.set('');
  }

  confirmArrivalStatus(status: VisitStatus): void {
    if (this.isProcessing()) return;
    if (status === 'failed_other') {
      this.statusSelectorState.set('failed_other_input');
      return;
    }
    this._applyChosenStatus(status, undefined);
  }

  confirmFailedOther(): void {
    if (this.isProcessing()) return;
    const reason = this.failureReasonDraft().trim() || undefined;
    this._applyChosenStatus('failed_other', reason);
  }

  /** Enruta la elección de estado según la fase (manual vs automático diferido). */
  private _applyChosenStatus(status: VisitStatus, reason?: string): void {
    if (this.stopPhase() === 'arrived') {
      // Automático diferido: la visita aún no existe → resolver ahora.
      this._resolveArrival(status, reason, 'manual');
    } else {
      // Manual / intervención temprana en moving → creación inmediata.
      this._doMarkArrival(status, reason, 'manual');
    }
  }

  // ── API pública: salida / omitir ────────────────────────────────────────────

  /** Salida provocada por el usuario (botón). Enruta según modo. */
  confirmDeparture(notes?: string): void {
    if (this.isProcessing()) return;
    if (!this.departureReady()) {
      console.warn('[ExecutionStore] confirmDeparture con countdown activo — ignorado');
      return;
    }
    if (this.detectionMode() === 'automatic' && this.currentVisitLocalId() == null) {
      // Automático diferido: aún no hay visita → resolver como completada (override).
      this._resolveArrival('completed', notes, 'manual');
    } else {
      void this._finalizeCurrentVisit(notes);
    }
  }

  // ── Helpers de construcción de DTO ──────────────────────────────────────────

  private toArrivalLocation(pos: ReturnType<GeolocationService['currentPosition']>) {
    return pos ? { latitude: Number(pos.latitude), longitude: Number(pos.longitude) } : undefined;
  }

  /**
   * Arma un CreateVisitDto a partir de la parada/sesión activas.
   * localId y arrivalTimestamp son opcionales porque _resolveArrival ya los
   * tiene precalculados (localId generado antes, timestamp posiblemente diferido
   * desde _pendingArrivalTs); el resto de los flujos deja que se generen aquí.
   */
  private buildVisitDto(params: {
    stop: ExecuteSessionStop;
    session: ExecuteSession;
    status: VisitStatus | 'skipped';
    source: ArrivalSource;
    localId?: string;
    arrivalTimestamp?: string;
    failureReason?: string;
  }): CreateVisitDto {
    return {
      localId: params.localId ?? crypto.randomUUID(),
      status: params.status,
      arrivalTimestamp: params.arrivalTimestamp ?? new Date().toISOString(),
      arrivalLocation: this.toArrivalLocation(this.currentPosition()),
      waypointId: params.stop.waypointId,
      executionId: params.session.id,
      executionStopId: params.stop.id,
      createdOffline: !this.connectivity.isOnline(),
      failureReason: params.failureReason,
      source: params.source,
    };
  }
  skipStop(): void {
    void this._skipStop();
  }

  private async _skipStop(): Promise<void> {
    if (this.uiState() !== 'active' || this.isProcessing()) return;
    const stop = this.activeStop();
    const s = this.session();
    if (!stop || !s) return;

    const dto = this.buildVisitDto({
      stop,
      session: s,
      status: 'skipped',
      source: 'manual',
    });
    this.operation.set('skipping');

    // La parada se marca DESPUES de que el registro este guardado. Marcarla
    // antes y avanzar dejaba la omision anunciada en pantalla aunque el
    // guardado hubiese fallado, sin nada que la sostuviera al recargar.
    const persisted = await this._persistArrival(dto);
    if (!persisted) {
      this.operation.set('idle');
      return;
    }

    this.skippedStopIds.update((set) => new Set(set).add(stop.id));
    this.statusSelectorState.set('hidden');
    this.failureReasonDraft.set('');
    this.currentVisitLocalId.set(null);
    this.stopPhase.set('moving');
    this.advanceStop();
    this.operation.set('idle');
  }

  /**
   * Reordena visualmente las paradas pendientes — no persiste nada en el
   * backend. Las paradas ya resueltas (completadas u omitidas) conservan su
   * posición, y la parada activa se conserva por identidad (no salta de
   * objetivo solo porque cambió el orden de las que siguen).
   */
  reorderPendingStops(orderedWaypointIds: string[]): void {
    const s = this.session();
    if (!s) return;

    const done = (id: string) => this.completedStopIds().has(id) || this.skippedStopIds().has(id);
    const activeStopId = this.activeStop()?.id ?? null;

    const byWaypointId = new Map(s.stops.map((stop) => [stop.waypointId, stop]));
    const queue = orderedWaypointIds
      .map((waypointId) => byWaypointId.get(waypointId))
      .filter((stop): stop is ExecuteSessionStop => stop != null);
    let queueIndex = 0;

    const reordered = s.stops.map((stop) => (done(stop.id) ? stop : (queue[queueIndex++] ?? stop)));

    this.session.set({ ...s, stops: reordered });

    if (activeStopId) {
      const newIndex = reordered.findIndex((stop) => stop.id === activeStopId);
      if (newIndex >= 0) this.activeStopIndex.set(newIndex);
    }
  }

  /**
   * Salta la ejecución a una parada pendiente elegida manualmente desde la lista,
   * fuera del orden original. Requiere 'moving' (sin visita abierta en la parada
   * actual) para no dejar una llegada a medio resolver al cambiar de objetivo.
   */
  jumpToStop(stopId: string): void {
    if (this.uiState() !== 'active' || this.isProcessing()) return;
    if (this.stopPhase() !== 'moving') return;
    const s = this.session();
    if (!s) return;
    if (this.completedStopIds().has(stopId) || this.skippedStopIds().has(stopId)) return;

    const targetIndex = s.stops.findIndex((st) => st.id === stopId);
    if (targetIndex < 0 || targetIndex === this.activeStopIndex()) return;

    this.activeStopIndex.set(targetIndex);
    this.updateProximityTarget();
  }

  // ── Detección automática (diferida) ────────────────────────────────────────

  /** Entrada al radio en modo automático → llegada registrada SIN crear visita. */
  private _tryAutoArrival(): void {
    if (this.uiState() !== 'active') return;
    if (this.stopPhase() !== 'moving') return;
    if (this.detectionMode() !== 'automatic') return;
    if (this._resolving) return;
    const stop = this.activeStop();
    if (!stop) return;

    this._pendingArrivalTs = new Date().toISOString();
    this.stopPhase.set('arrived');
    this.currentVisitLocalId.set(null); // se creará al resolver
    this._startCountdown(this.settings()?.minimumVisitDurationSeconds ?? 120);
  }

  /** Countdown cumplido + salió del radio → resolver como completada. */
  private _tryAutoDeparture(): void {
    if (this.uiState() !== 'active') return;
    if (this.stopPhase() !== 'arrived') return;
    if (this.detectionMode() !== 'automatic') return;
    if (this.currentVisitLocalId() != null) return; // ya resuelta (p.ej. fallo)
    this._resolveArrival('completed', undefined, 'automatic');
  }

  /**
   * Resuelve una parada AUTOMÁTICA diferida: crea la visita con el estado final
   * y registra la salida en un solo flujo. Un único POST create con el status
   * correcto → no requiere endpoint de actualización de estado.
   */
  private _resolveArrival(
    status: VisitStatus,
    failureReason: string | undefined,
    source: ArrivalSource,
  ): void {
    void this._doResolveArrival(status, failureReason, source);
  }

  private async _doResolveArrival(
    status: VisitStatus,
    failureReason: string | undefined,
    source: ArrivalSource,
  ): Promise<void> {
    if (this._resolving) return;
    if (this.uiState() !== 'active' || this.stopPhase() !== 'arrived') return;
    const stop = this.activeStop();
    const s = this.session();
    if (!stop || !s) return;
    this._resolving = true;
    this.operation.set('saving-arrival');

    const localId = crypto.randomUUID();
    const arrivalTs = this._pendingArrivalTs ?? new Date().toISOString();

    const dto = this.buildVisitDto({
      stop,
      session: s,
      status,
      source,
      failureReason,
      localId,
      arrivalTimestamp: arrivalTs,
    });

    const persisted = await this._persistArrival(dto);
    if (!persisted) {
      this._resolving = false;
      this.operation.set('idle');
      return;
    }

    this.currentVisitLocalId.set(localId);
    this.statusSelectorState.set('hidden');
    this.failureReasonDraft.set('');
    this._pendingArrivalTs = null;

    if (status !== 'completed') {
      this.toast.info(
        'Parada marcada',
        status === 'failed_closed'
          ? 'Local cerrado — avanzando.'
          : 'Motivo registrado — avanzando.',
      );
    }

    this._resolving = false;
    await this._finalizeCurrentVisit();
  }

  // ── Marcado de llegada MANUAL (creación inmediata) ─────────────────────────

  private _doMarkArrival(
    status: VisitStatus,
    failureReason: string | undefined,
    source: ArrivalSource,
  ): void {
    void this._doMarkArrivalAsync(status, failureReason, source);
  }

  private async _doMarkArrivalAsync(
    status: VisitStatus,
    failureReason: string | undefined,
    source: ArrivalSource,
  ): Promise<void> {
    if (this.uiState() !== 'active' || this.stopPhase() !== 'moving') return;
    const stop = this.activeStop();
    const s = this.session();
    if (!stop || !s) return;

    this.operation.set('saving-arrival');

    const dto = this.buildVisitDto({ stop, session: s, status, source, failureReason });

    const persisted = await this._persistArrival(dto);
    if (!persisted) {
      this.operation.set('idle');
      return;
    }

    this.currentVisitLocalId.set(dto.localId);
    this.stopPhase.set('arrived');
    this.statusSelectorState.set('hidden');
    this.failureReasonDraft.set('');
    this.operation.set('idle');

    if (status === 'completed') {
      this._startCountdown(this.settings()?.minimumVisitDurationSeconds ?? 120);
    } else {
      this.departureReady.set(true);
      this.countdownSecondsLeft.set(0);
      await this._finalizeCurrentVisit();
    }
  }

  /**
   * Countdown de tiempo mínimo. Al terminar SOLO habilita la salida
   * (departureReady=true). NO finaliza por su cuenta:
   *  - Manual: el usuario debe tocar SALIDA.
   *  - Automático: la salida se dispara al abandonar el radio (effect).
   */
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
      } else {
        this.countdownSecondsLeft.set(remaining);
      }
    });
  }

  // ── Reconstrucción tras carga/recarga ──────────────────────────────────────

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

  private _reconstructInProgress(session: ExecuteSession): void {
    const completed = new Set(
      session.stops.filter((s) => s.visit?.departureTimestamp != null).map((s) => s.id),
    );
    this.completedStopIds.set(completed);

    const skipped = new Set(
      session.stops.filter((s) => s.visit?.status === 'skipped').map((s) => s.id),
    );
    this.skippedStopIds.set(skipped);

    // Parada con llegada registrada pero salida pendiente (solo ocurre en manual;
    // en automático create+departure van juntos, no queda visita a medias).
    const inProgressIdx = session.stops.findIndex(
      (s) => s.visit != null && s.visit.departureTimestamp == null && s.visit.status !== 'skipped',
    );
    const firstUnvisitedIdx = session.stops.findIndex((s) => s.visit == null);

    this.uiState.set('active');

    if (inProgressIdx >= 0) {
      this._resumeArrivedStop(session, inProgressIdx);
    } else if (firstUnvisitedIdx >= 0) {
      this.activeStopIndex.set(firstUnvisitedIdx);
      this.stopPhase.set('moving');
    } else {
      this.uiState.set('finishing');
    }

    if (this.uiState() === 'active') {
      this.startGps();
      this.startWs();
      this.updateProximityTarget();
    }
  }

  private _resumeArrivedStop(session: ExecuteSession, idx: number): void {
    const visit = session.stops[idx].visit!;
    this.activeStopIndex.set(idx);
    this.currentVisitLocalId.set(visit.localId);
    this.stopPhase.set('arrived');
    this.statusSelectorState.set('hidden');
    this.failureReasonDraft.set('');

    const isCompleted = visit.status === 'completed' && !!visit.arrivalTimestamp;
    if (!isCompleted) {
      this.departureReady.set(true);
      this.countdownSecondsLeft.set(0);
      return;
    }

    const minimumDurationMs = (this.settings()?.minimumVisitDurationSeconds ?? 120) * 1000;
    const elapsed = Date.now() - new Date(visit.arrivalTimestamp!).getTime();
    const remaining = Math.ceil((minimumDurationMs - elapsed) / 1000);

    if (remaining > 0) {
      this._startCountdown(remaining);
    } else {
      this.departureReady.set(true);
      this.countdownSecondsLeft.set(0);
    }
  }

  // ── Helpers de persistencia ────────────────────────────────────────────────

  /**
   * Deja la llegada guardada en algun lado durable y dice si lo logro.
   *
   * Devuelve `false` en los dos casos en que la UI NO puede avanzar: cuando el
   * servidor rechazo el registro (un 4xx es una respuesta, no falta de señal:
   * encolarlo anunciaba "guardado" por algo ya rechazado y despues lo archivaba
   * como error terminal invisible) y cuando falla el guardado local, que antes
   * se reportaba como exito y perdia el hecho sin dejar rastro.
   */
  private async _persistArrival(dto: CreateVisitDto): Promise<boolean> {
    if (this.connectivity.isOnline()) {
      try {
        await firstValueFrom(this.visitService.createVisit(dto));
        await this._cacheVisit(dto);
        return true;
      } catch (error) {
        if (!isOfflineFailure(error)) {
          this.toast.error(
            'No se pudo registrar la parada',
            'El servidor rechazó el registro. Revisa los datos e intenta otra vez.',
          );
          return false;
        }
      }
    }

    try {
      await this.visitQueue.enqueueArrival(dto);
      await this._cacheVisit(dto);
      return true;
    } catch {
      this.toast.error(
        'No se pudo guardar la parada',
        'Sin conexión y el guardado local falló. No avances hasta reintentar.',
      );
      return false;
    }
  }

  /** Refleja la visita en el snapshot local para que una recarga sin señal la vea. */
  private async _cacheVisit(dto: CreateVisitDto): Promise<void> {
    if (!dto.executionStopId) return;
    const visit: ExecuteSessionVisit = {
      localId: dto.localId,
      status: dto.status,
      arrivalTimestamp: dto.arrivalTimestamp,
      departureTimestamp: null,
    };
    await this.routeCache.applyVisit(dto.executionStopId, visit);
  }

  private async _finalizeCurrentVisit(notes?: string): Promise<void> {
    if (this.uiState() !== 'active' || this.stopPhase() !== 'arrived') return;
    if (this._finalizing) return;

    const localId = this.currentVisitLocalId();
    const stop = this.activeStop();
    if (!localId || !stop) return;
    this._finalizing = true;
    this.operation.set('saving-departure');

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

      // 'skipped' ya se marcó en skipStop(); aquí solo contamos como resueltas
      // las que no son omitidas (para completedCount / progreso).
      if (!this.skippedStopIds().has(stop.id)) {
        this.completedStopIds.update((set) => {
          const next = new Set(set);
          next.add(stop.id);
          return next;
        });
      }

      this.currentVisitLocalId.set(null);
      this._pendingArrivalTs = null;
      this.stopPhase.set('moving');
      this._finalizing = false;
      this.advanceStop();
      this.operation.set('idle');
    };

    // La salida se da por hecha DESPUES de que este guardada. Antes se llamaba
    // a finalizeLocally() sin esperar el encolado: si IndexedDB fallaba, la UI
    // ya habia avanzado de parada y el hecho se perdia en silencio.
    if (this.connectivity.isOnline()) {
      try {
        await firstValueFrom(this.visitService.registerDeparture(localId, dto));
        await this.routeCache.applyDeparture(stop.id, dto.departureTimestamp);
        finalizeLocally();
        return;
      } catch (error) {
        if (!isOfflineFailure(error)) {
          this._finalizing = false;
          this.operation.set('idle');
          this.toast.error(
            'No se pudo registrar la salida',
            'El servidor rechazó el registro. Intenta otra vez.',
          );
          return;
        }
      }
    }

    try {
      await this.visitQueue.enqueueDeparture(localId, dto);
      await this.routeCache.applyDeparture(stop.id, dto.departureTimestamp);
      finalizeLocally();
    } catch {
      this._finalizing = false;
      this.operation.set('idle');
      this.toast.error(
        'No se pudo guardar la salida',
        'Sin conexión y el guardado local falló. Intenta otra vez.',
      );
    }
  }

  /** Avanza a la siguiente parada PENDIENTE (no completada ni omitida). */
  private advanceStop(): void {
    const s = this.session();
    if (!s) return;

    const done = (id: string) => this.completedStopIds().has(id) || this.skippedStopIds().has(id);
    const forward = s.stops.findIndex((st, i) => i > this.activeStopIndex() && !done(st.id));
    const anyPending = s.stops.findIndex((st) => !done(st.id));
    const target = forward >= 0 ? forward : anyPending;

    if (target < 0) {
      this.uiState.set('finishing');
      this.proximity.setTarget(null);
    } else {
      this.activeStopIndex.set(target);
      this.updateProximityTarget();
    }
  }

  private updateProximityTarget(): void {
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

// TODO(notas): soportar agregar/editar notas en visitas ya realizadas (completed)
// requiere endpoint PATCH de visita. Hoy las notas se capturan solo por el diálogo
// de "otro motivo" (failureReason) al marcar una parada como fallida.
