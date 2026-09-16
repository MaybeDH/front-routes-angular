import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  ArrowLeft,
  CircleAlert,
  CircleCheckBig,
  CircleDashed,
  Eye,
  LoaderCircle,
  LucideAngularModule,
  Wifi,
  WifiOff,
} from 'lucide-angular';
import { RouteMap } from '../../../../components/route-map/route-map';
import { RouteStop } from '../../../../../../models/route/route.model';
import { ExecuteSessionStop } from '../../../../models/route-execution/dtos/response/execute-session';
import { WatchStore } from './watch.store';

function sessionStopToRouteStop(
  stop: ExecuteSessionStop,
  status: 'pending' | 'visited' | 'skipped',
): RouteStop {
  return {
    id: stop.id,
    routeId: '',
    waypointId: stop.waypointId,
    stopOrder: stop.stopOrder,
    status,
    waypoint: {
      id: stop.waypointId,
      name: stop.name,
      address: stop.address,
      zone: stop.zone,
      visitFrequency: '' as any,
      notes: null,
      location: { type: 'Point', coordinates: [stop.longitude, stop.latitude] },
    } as unknown as RouteStop['waypoint'],
  };
}

@Component({
  selector: 'app-watch',
  imports: [RouterLink, LucideAngularModule, RouteMap],
  templateUrl: './watch.html',
  styles: `:host { display: block; }`,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-col flex-1 min-h-0 overflow-y-auto' },
  providers: [WatchStore],
})
export default class Watch implements OnInit {
  // ── Iconos ────────────────────────────────────────────────────────────────
  protected readonly LoaderCircle = LoaderCircle;
  protected readonly CircleAlert = CircleAlert;
  protected readonly CircleCheckBig = CircleCheckBig;
  protected readonly CircleDashed = CircleDashed;
  protected readonly ArrowLeft = ArrowLeft;
  protected readonly Wifi = Wifi;
  protected readonly WifiOff = WifiOff;
  protected readonly Eye = Eye;

  // ── Input ─────────────────────────────────────────────────────────────────
  readonly routeId = input.required<string>();

  // ── Store ─────────────────────────────────────────────────────────────────
  protected readonly store = inject(WatchStore);

  // ── Computed ──────────────────────────────────────────────────────────────

  protected readonly mapStops = computed<RouteStop[]>(() => {
    const session = this.store.session();
    if (!session) return [];
    const completed = this.store.completedStopIds();
    return session.stops.map((s) =>
      sessionStopToRouteStop(s, completed.has(s.id) ? 'visited' : 'pending'),
    );
  });

  protected readonly driverMarkers = computed(() =>
    this.store.driverPositionsList().map((d) => ({
      userId: d.userId,
      latitude: d.latitude,
      longitude: d.longitude,
      accuracy: d.accuracy,
    })),
  );

  ngOnInit(): void {
    this.store.load(this.routeId());
  }

  protected stopStatus(stopId: string): 'completed' | 'in_progress' | 'pending' {
    if (this.store.completedStopIds().has(stopId)) return 'completed';
    if (this.store.inProgressStopId() === stopId) return 'in_progress';
    return 'pending';
  }
}
