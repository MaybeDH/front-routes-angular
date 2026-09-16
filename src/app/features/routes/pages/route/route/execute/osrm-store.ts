import { computed, inject, Injectable, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { EMPTY } from 'rxjs';
import { RouteExecutionService } from '../../../../services/route-execution.service';
import { GeolocationService, haversineDistance } from '../../../../../../core/services/geolocation.service';
import { ExecutionStore } from './execution.store';
import { ExecuteSession } from '../../../../models/route-execution/dtos/response/execute-session';
import { WaypointOrderingStrategy } from './ordering/waypoint-ordering.strategy';
import { ProximityOrderingStrategy } from './ordering/proximity-ordering.strategy';
import { RouteOrderingStrategy } from './ordering/route-ordering.strategy';

// #region Tipos OSRM

interface RouteStep {
  instruction: string;
  name: string;
  distance: number;
  duration: number;
  location: [number, number]; // [lng, lat]
}

/** Forma parcial de la respuesta OSRM que consumimos (steps por leg) */
interface OsrmManeuver {
  location: [number, number];
}
interface OsrmStep {
  instruction: string;
  name: string;
  distance: number;
  duration: number;
  maneuver: OsrmManeuver;
}
interface OsrmLeg {
  steps: OsrmStep[];
}

// #endregion

@Injectable()
export class OsrmStore {
  // #region Dependencias
  private readonly executionService = inject(RouteExecutionService);
  private readonly geolocation = inject(GeolocationService);
  // Injector dependency to read already-loaded session (if any)
  private readonly executionStore = inject(ExecutionStore);
  private readonly proximityStrategy = inject(ProximityOrderingStrategy);
  private readonly routeStrategy = inject(RouteOrderingStrategy);
  // #endregion

  // #region Estado
  private readonly executionId = signal<string | null>(null);
  /** Solo controla la VISIBILIDAD del trazado, no dispara red */
  readonly useOsrm = signal(true);
  /** Override local con la geometría ya presente o pedida manualmente */
  private readonly geometryOverride = signal<any | null>(null);
  // #endregion

  // #region Resource
  // La geometría es estática durante la ejecución: se pide UNA vez cuando hay id.
  // El toggle de `useOsrm` NO forma parte de los params, así que alternarlo
  // no provoca refetch — solo cambia si se expone o no.
  private readonly geometryResource = rxResource({
    params: () => {
      const id = this.executionId();
      if (!id) return null;
      // Si la sesión ya contiene geometry, no disparamos la petición automática.
      const session = this.executionStore?.session?.();
      if (session?.geometry) return null;
      // Si tenemos un override manual, tampoco hace falta refetch automático.
      if (this.geometryOverride()) return null;
      return { id };
    },
    stream: ({ params }) => {
      if (!params?.id) return EMPTY;
      return this.executionService.getRouteGeometry(params.id);
    },
  });
  // #endregion

  // #region Computed — geometría y steps
  readonly routeGeometry = computed(() =>
    this.useOsrm()
      ? // Preferir override manual > geometry en sesión > resource
        (this.geometryOverride()?.data?.geometry ?? this.executionStore.session()?.geometry ?? this.geometryResource.value()?.data?.geometry ?? null)
      : null,
  );

  readonly isLoading = computed(() => this.geometryResource.isLoading());
  readonly failed = computed(() => this.useOsrm() && !!this.geometryResource.error());

  readonly allSteps = computed<RouteStep[]>(() => {
    const legs = this.geometryResource.value()?.data?.legs as OsrmLeg[] | undefined;
    if (!legs) return [];
    return legs.flatMap((leg) =>
      leg.steps.map((s) => ({
        instruction: s.instruction,
        name: s.name,
        distance: s.distance,
        duration: s.duration,
        location: s.maneuver.location,
      })),
    );
  });
  // #endregion

  // #region Computed — navegación turn-by-turn
  // currentPosition viene de GeolocationService — la misma instancia que usa
  // ExecutionStore, porque ambos stores se proveen en el mismo componente.

  readonly activeStepIndex = computed<number>(() => {
    const pos = this.geolocation.currentPosition();
    const steps = this.allSteps();
    if (!pos || !steps.length) return 0;

    let minDist = Infinity;
    let closest = 0;
    steps.forEach((s, i) => {
      const [lng, lat] = s.location;
      const d = haversineDistance(pos.latitude, pos.longitude, lat, lng);
      if (d < minDist) {
        minDist = d;
        closest = i;
      }
    });
    return closest;
  });

  readonly activeStep = computed(() => this.allSteps()[this.activeStepIndex()] ?? null);
  // #endregion

  // #region Acciones
  init(executionId: string): void {
    this.executionId.set(executionId);
  }

  /** Inicializa con sesión ya cargada (evita fetch si la sesión trae geometry) */
  initWithSession(executionId: string, session: ExecuteSession | null): void {
    this.executionId.set(executionId);
    if (session?.geometry) {
      this.geometryOverride.set({ data: { geometry: session.geometry } });
    }
  }

  /** Solicita la geometría manualmente (por acción del usuario). */
  requestGeometry(): void {
    const id = this.executionId();
    if (!id) return;
    this.executionService.getRouteGeometry(id).subscribe({
      next: (res) => this.geometryOverride.set(res),
      error: () => {},
    });
  }

  toggle(): void {
    this.useOsrm.update((v) => !v);
  }
  // #endregion

  // #region Reordenamiento manual de paradas pendientes
  private readonly reordering = signal(false);
  readonly isReordering = this.reordering.asReadonly();

  /** Señal barata para deshabilitar el botón "ordenar por ruta" sin conexión. */
  readonly isRouteReorderAvailable = computed(() => this.routeStrategy.isAvailable());

  reorderByProximity(): void {
    this.runReorder(this.proximityStrategy);
  }

  reorderByRoute(): void {
    this.runReorder(this.routeStrategy);
  }

  /** Facade: el llamador no sabe si el orden salió de OSRM o de Haversine. */
  private runReorder(strategy: WaypointOrderingStrategy): void {
    if (this.reordering()) return;

    const position = this.geolocation.currentPosition();
    const pendingStops = this.executionStore.session()?.stops.filter((s) => s.visit == null) ?? [];

    if (!position || pendingStops.length < 2 || !strategy.isAvailable()) return;

    this.reordering.set(true);
    strategy
      .reorder(pendingStops, { latitude: position.latitude, longitude: position.longitude })
      .subscribe({
        // Puramente visual: no hay nada que recargar del servidor, solo
        // reacomodar las paradas pendientes en el estado local.
        next: (orderedWaypointIds) => {
          this.reordering.set(false);
          this.executionStore.reorderPendingStops(orderedWaypointIds);
        },
        error: () => this.reordering.set(false),
      });
  }
  // #endregion
}