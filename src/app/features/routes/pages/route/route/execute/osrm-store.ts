import { computed, inject, Injectable, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { EMPTY } from 'rxjs';
import { RouteExecutionService } from '../../../../services/route-execution.service';
import { GeolocationService } from '../../../../../../core/services/geolocation.service';
import { ExecutionStore } from './execution.store';
import { ExecuteSession } from '../../../../models/route-execution/dtos/response/execute-session';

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

function haversine([lng1, lat1]: [number, number], [lng2, lat2]: [number, number]): number {
  const R = 6_371_000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// #endregion

@Injectable()
export class OsrmStore {
  // #region Dependencias
  private readonly executionService = inject(RouteExecutionService);
  private readonly geolocation = inject(GeolocationService);
  // Injector dependency to read already-loaded session (if any)
  private readonly executionStore = inject(ExecutionStore);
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

    const user: [number, number] = [pos.longitude, pos.latitude];
    let minDist = Infinity;
    let closest = 0;
    steps.forEach((s, i) => {
      const d = haversine(user, s.location);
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
}