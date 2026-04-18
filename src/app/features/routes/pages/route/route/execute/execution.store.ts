import { computed, effect, inject, Injectable, OnDestroy, signal, untracked } from '@angular/core';
import { forkJoin, Subscription } from 'rxjs';
import { GeolocationService } from '../../../../../../core/services/geolocation.service';
import { ProximityService } from '../../../../../../core/services/proximity.service';
import { TrackingSocketService } from '../../../../../../core/tracking/tracking-socket.service';
import { VisitQueueService } from '../../../../../../core/services/visit-queue.service';
import { RouteExecutionService } from '../../../../services/route-execution.service';
import { VisitSettingsService } from '../../../../services/visit-settings.service';
import { RouteExecutionGetById, Stop } from '../../../../models/route-execution/dtos/response/get-by-id';
import { TenantVisitSettings } from '../../../../models/tenant-settings/tenant-visit-settings.model';
import { RouteStatus } from '../../../../models/route-execution/enums/route-status.enum';
import { CreateVisitDto, RegisterDepartureDto } from '../../../../models/visit/visit.model';

// ── Tipos públicos ─────────────────────────────────────────────────────────────

/**
 * Estados del ciclo de vida de la pantalla de ejecución.
 *
 * loading   → cargando datos del servidor
 * ready     → execution en 'planned', esperando que el usuario pulse "Iniciar"
 * starting  → llamada PATCH en vuelo para pasar a in_progress
 * active    → execution en 'in_progress', GPS y WS corriendo
 * finishing → todas las paradas completadas, esperando "Finalizar Ruta"
 * done      → execution en 'completed'
 * error     → fallo en la carga inicial
 */
export type UiState = 'loading' | 'ready' | 'starting' | 'active' | 'finishing' | 'done' | 'error';

/**
 * Sub-fase dentro del estado 'active' para la parada actual.
 *
 * moving  → moviéndose hacia la parada (sin visita registrada aún)
 * arrived → llegada registrada, esperando registrar la salida
 */
export type StopPhase = 'moving' | 'arrived';

// ── Store ──────────────────────────────────────────────────────────────────────

/**
 * Orquesta todo el ciclo de vida de la ejecución de ruta.
 *
 * Provisto a nivel de componente (no root) → se destruye con Execute.
 *
 * Responsabilidades:
 *  - Carga execution + tenant settings en paralelo
 *  - Gestiona transiciones de estado (planned → in_progress → completed)
 *  - Controla GPS (GeolocationService) y WS (TrackingSocketService)
 *  - Encola visitas offline vía VisitQueueService
 *  - Actualiza ProximityService con la parada activa
 */
@Injectable()
export class ExecutionStore implements OnDestroy {
  // ── Dependencias ──────────────────────────────────────────────────────────

  private readonly executionService = inject(RouteExecutionService);
  private readonly settingsService = inject(VisitSettingsService);
  private readonly visitQueue = inject(VisitQueueService);
  private readonly geolocation = inject(GeolocationService);
  private readonly proximity = inject(ProximityService);
  private readonly trackingSocket = inject(TrackingSocketService);

  // ── Estado primario ───────────────────────────────────────────────────────

  readonly execution = signal<RouteExecutionGetById | null>(null);
  readonly settings = signal<TenantVisitSettings | null>(null);
  readonly uiState = signal<UiState>('loading');
  readonly stopPhase = signal<StopPhase>('moving');
  readonly activeStopIndex = signal(0);

  /**
   * localId de la visita en curso (llegada registrada, salida pendiente).
   * null mientras se está en fase 'moving'.
   */
  readonly currentVisitLocalId = signal<string | null>(null);

  /** IDs de execution stops completados (llegada + salida registradas) */
  readonly completedStopIds = signal<ReadonlySet<string>>(new Set());

  readonly errorMessage = signal<string | null>(null);

  // ── Signals delegadas (re-exportadas para el componente) ──────────────────

  readonly currentPosition = this.geolocation.currentPosition;
  readonly isWithinRadius = this.proximity.isWithinRadius;
  readonly distanceToStop = this.proximity.distanceToStop;
  readonly socketStatus = this.trackingSocket.status;

  // ── Computed ──────────────────────────────────────────────────────────────

  readonly activeStop = computed<Stop | null>(() => {
    const exec = this.execution();
    if (!exec || !exec.stops) return null;
    return exec.stops[this.activeStopIndex()] ?? null;
  });

  readonly totalStops = computed(() => this.execution()?.stops?.length ?? 0);

  readonly completedCount = computed(() => this.completedStopIds().size);

  readonly progressPercent = computed(() => {
    const total = this.totalStops();
    return total === 0 ? 0 : (this.completedCount() / total) * 100;
  });

  readonly isLastStop = computed(() => {
    const exec = this.execution();
    if (!exec || !exec.stops) return false;
    return this.activeStopIndex() >= exec.stops.length - 1;
  });

  /** Modo de detección configurado por el tenant */
  readonly detectionMode = computed(() => this.settings()?.detectionMode ?? 'manual');

  // ── Suscripciones internas ────────────────────────────────────────────────

  private proximitySubscription: Subscription | null = null;
  private executionId: string | null = null;

  constructor() {
    // En modo 'automatic': crear visita al entrar al radio
    this.proximitySubscription = this.proximity.enteredRadius$.subscribe(() => {
      if (
        untracked(() => this.uiState()) === 'active' &&
        untracked(() => this.stopPhase()) === 'moving' &&
        untracked(() => this.detectionMode()) === 'automatic'
      ) {
        this.markArrival('completed');
      }
    });

    // GPS → emitir al WS cuando hay nueva posición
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

  // ── Ciclo de vida ─────────────────────────────────────────────────────────

  ngOnDestroy(): void {
    this.stopGps();
    this.stopWs();
    this.proximitySubscription?.unsubscribe();
  }

  // ── API pública ───────────────────────────────────────────────────────────

  /**
   * Carga la ejecución y la configuración del tenant en paralelo.
   * Determina el estado inicial según `execution.status`.
   */
  load(executionId: string): void {
    this.executionId = executionId;
    this.uiState.set('loading');

    forkJoin({
      execution: this.executionService.findRouteExecutionById(executionId),
      settings: this.settingsService.getSettings(),
    }).subscribe({
      next: ({ execution, settings }) => {
        this.execution.set(execution.data);
        this.settings.set(settings.data);
        this.applyInitialState(execution.data);
      },
      error: () => {
        this.uiState.set('error');
        this.errorMessage.set('No se pudo cargar la ejecución de ruta.');
      },
    });
  }

  /**
   * Inicia la ruta: PATCH status → in_progress, arranca GPS y WS.
   * Solo válido desde el estado 'ready'.
   */
  start(): void {
    if (this.uiState() !== 'ready') return;
    const exec = this.execution();
    if (!exec) return;

    this.uiState.set('starting');

    this.executionService.changeStatus(exec.id, RouteStatus.IN_PROGRESS).subscribe({
      next: (res) => {
        this.execution.set(res.data);
        this.uiState.set('active');
        this.startGps();
        this.startWs();
        this.updateProximityTarget();
      },
      error: () => {
        this.uiState.set('ready');
        this.errorMessage.set('Error al iniciar la ruta. Intenta nuevamente.');
      },
    });
  }

  /**
   * Registra la llegada a la parada activa.
   * Encola el POST /visit para envío inmediato o diferido (offline).
   *
   * @param visitStatus 'completed' si está en radio, 'failed_out_of_radius' si se forzó
   */
  markArrival(visitStatus: CreateVisitDto['visitStatus']): void {
    if (this.uiState() !== 'active' || this.stopPhase() !== 'moving') return;
    const stop = this.activeStop();
    const exec = this.execution();
    if (!stop || !exec) return;

    const localId = crypto.randomUUID();
    const pos = this.currentPosition();

    const dto: CreateVisitDto = {
      localId,
      executionId: exec.id,
      executionStopId: stop.id,
      waypointId: stop.waypointId,
      arrivalTimestamp: new Date().toISOString(),
      arrivalLocation: pos ? { latitude: pos.latitude, longitude: pos.longitude } : undefined,
      visitStatus,
    };

    this.currentVisitLocalId.set(localId);
    this.stopPhase.set('arrived');
    this.visitQueue.enqueueArrival(dto);
  }

  /**
   * Registra la salida del cliente actual.
   * Encola el PATCH /visit/:localId/departure y avanza a la siguiente parada.
   */
  markDeparture(notes?: string): void {
    if (this.uiState() !== 'active' || this.stopPhase() !== 'arrived') return;
    const localId = this.currentVisitLocalId();
    const stop = this.activeStop();
    if (!localId || !stop) return;

    const pos = this.currentPosition();

    const dto: RegisterDepartureDto = {
      departureTimestamp: new Date().toISOString(),
      departureLocation: pos ? { latitude: pos.latitude, longitude: pos.longitude } : undefined,
      notes,
    };

    this.visitQueue.enqueueDeparture(localId, dto);

    // Marcar parada como completada y avanzar
    this.completedStopIds.update((set) => {
      const next = new Set(set);
      next.add(stop.id);
      return next;
    });

    this.currentVisitLocalId.set(null);
    this.stopPhase.set('moving');
    this.advanceStop();
  }

  /**
   * Omite la parada activa sin registrar visita.
   * Permitido según RN-EX-12.
   */
  skipStop(): void {
    if (this.uiState() !== 'active') return;
    const stop = this.activeStop();
    if (!stop) return;

    // Marcar como completada (skip) para el conteo de progreso
    this.completedStopIds.update((set) => {
      const next = new Set(set);
      next.add(stop.id);
      return next;
    });

    this.currentVisitLocalId.set(null);
    this.stopPhase.set('moving');
    this.advanceStop();
  }

  /**
   * Finaliza la ruta: PATCH status → completed, detiene GPS y WS.
   * Válido desde 'active' (aunque no todas las paradas estén completadas) o 'finishing'.
   */
  complete(): void {
    if (this.uiState() !== 'active' && this.uiState() !== 'finishing') return;
    const exec = this.execution();
    if (!exec) return;

    this.uiState.set('finishing');

    this.executionService.changeStatus(exec.id, RouteStatus.COMPLETED).subscribe({
      next: (res) => {
        this.execution.set(res.data);
        this.stopGps();
        this.stopWs();
        this.uiState.set('done');
      },
      error: () => {
        // Volver al estado anterior
        const prevState =
          this.completedCount() >= this.totalStops() ? 'finishing' : 'active';
        this.uiState.set(prevState);
        this.errorMessage.set('Error al finalizar la ruta. Intenta nuevamente.');
      },
    });
  }

  // ── Privado ───────────────────────────────────────────────────────────────

  /** Determina el estado inicial basándose en el status de la ejecución cargada */
  private applyInitialState(exec: RouteExecutionGetById): void {
    switch (exec.status) {
      case RouteStatus.PLANNED:
        this.uiState.set('ready');
        break;

      case RouteStatus.IN_PROGRESS:
        this.uiState.set('active');
        this.startGps();
        this.startWs();
        this.updateProximityTarget();
        break;

      case RouteStatus.COMPLETED:
        this.uiState.set('done');
        break;

      default:
        this.uiState.set('ready');
    }
  }

  /** Avanza al siguiente stop. Si ya no hay más, transiciona a 'finishing'. */
  private advanceStop(): void {
    const exec = this.execution();
    if (!exec || !exec.stops) return;

    const nextIndex = this.activeStopIndex() + 1;

    if (nextIndex >= exec.stops.length) {
      this.uiState.set('finishing');
      this.proximity.setTarget(null);
    } else {
      this.activeStopIndex.set(nextIndex);
      this.updateProximityTarget();
    }
  }

  /** Actualiza ProximityService con las coordenadas de la parada activa */
  private updateProximityTarget(): void {
    const stop = untracked(() => this.activeStop());
    const settings = untracked(() => this.settings());
    if (!stop || !settings) {
      this.proximity.setTarget(null);
      return;
    }

    // GeoJSON: coordinates[0] = lng, coordinates[1] = lat
    const [lng, lat] = stop.waypoint.location.coordinates;
    this.proximity.setTarget({
      latitude: lat,
      longitude: lng,
      radiusMeters: settings.validationRadiusMeters,
    });
  }

  private startGps(): void {
    const throttle = untracked(() => this.settings()?.gpsThrottleSeconds ?? 10);
    this.geolocation.start(throttle);
  }

  private stopGps(): void {
    this.geolocation.stop();
  }

  private startWs(): void {
    const execId = this.executionId;
    if (!execId) return;
    this.trackingSocket.connect();
    this.trackingSocket.joinExecution(execId);
  }

  private stopWs(): void {
    const execId = this.executionId;
    if (execId) this.trackingSocket.leaveExecution(execId);
    this.trackingSocket.disconnect();
  }
}
