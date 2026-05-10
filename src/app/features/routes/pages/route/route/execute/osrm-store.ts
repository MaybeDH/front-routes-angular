import { computed, inject, Injectable, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { EMPTY } from 'rxjs';
import { RouteExecutionService } from '../../../../services/route-execution.service';
import { GeolocationService } from '../../../../../../core/services/geolocation.service';

interface RouteStep {
  instruction: string;
  name: string;
  distance: number;
  duration: number;
  location: [number, number]; // [lng, lat]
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

@Injectable()
export class OsrmStore {
  // #region Dependencias
  private readonly executionService = inject(RouteExecutionService);
  private readonly geolocation = inject(GeolocationService);
  // #endregion

  // #region Estado
  private readonly executionId = signal<string | null>(null);
  readonly useOsrm = signal(true);
  // #endregion

  // #region Resource
  private readonly geometryResource = rxResource({
    params: () => (this.useOsrm() ? { id: this.executionId() } : null),
    stream: ({ params }) => {
      if (!params?.id) return EMPTY;
      return this.executionService.getRouteGeometry(params.id);
    },
  });
  // #endregion

  // #region Computed — geometría y steps
  readonly routeGeometry = computed(() =>
    this.useOsrm() ? (this.geometryResource.value()?.data?.geometry ?? null) : null,
  );

  readonly isLoading = computed(() => this.geometryResource.isLoading());
  readonly failed = computed(() => this.useOsrm() && !!this.geometryResource.error());

  readonly allSteps = computed<RouteStep[]>(() => {
    const legs = this.geometryResource.value()?.data?.legs;
    if (!legs) return [];
    return legs.flatMap((leg: any) =>
      leg.steps.map((s: any) => ({
        instruction: s.instruction,
        name: s.name,
        distance: s.distance,
        duration: s.duration,
        location: s.maneuver.location as [number, number],
      })),
    );
  });
  // #endregion

  // #region Computed — navegación turn-by-turn
  // currentPosition viene de GeolocationService — la misma instancia que usa ExecutionStore
  // porque ambos stores son provided en el mismo componente (scope compartido)

  readonly activeStepIndex = computed<number>(() => {
    const pos = this.geolocation.currentPosition();
    const steps = this.allSteps();
    if (!pos || !steps.length) return 0;

    const user: [number, number] = [pos.longitude, pos.latitude];
    let minDist = Infinity,
      closest = 0;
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

  toggle(): void {
    this.useOsrm.update((v) => !v);
  }
  // #endregion
}
