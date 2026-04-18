import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  OnInit,
} from '@angular/core';
import {
  CircleAlert,
  CircleCheckBig,
  ChevronRight,
  CircleDashed,
  Crosshair,
  Flag,
  LoaderCircle,
  LogOut,
  LucideAngularModule,
  MapPin,
  Navigation,
  Play,
  SkipForward,
  Wifi,
  WifiOff,
  ArrowLeft,
} from 'lucide-angular';
import { RouteMap } from '../../../../components/route-map/route-map';
import { RouteStop } from '../../../../../../models/route/route.model';
import { ExecutionStore, StopPhase, UiState } from './execution.store';
import { Stop } from '../../../../models/route-execution/dtos/response/get-by-id';
import { RouterLink } from '@angular/router';

// ── Adaptador de Stop → RouteStop para RouteMap ───────────────────────────────

function toRouteStop(stop: Stop, status: 'pending' | 'visited' | 'skipped' = 'pending'): RouteStop {
  return {
    id: stop.id,
    routeId: stop.executionId,
    waypointId: stop.waypointId,
    stopOrder: stop.stopOrder,
    status,
    notes: stop.notes,
    waypoint: stop.waypoint as unknown as RouteStop['waypoint'],
  };
}

@Component({
  selector: 'app-execute',
  imports: [RouterLink, LucideAngularModule, RouteMap],
  templateUrl: './execute.html',
  styles: `:host { display: block; }`,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-col flex-1 min-h-0 overflow-y-auto' },
  providers: [ExecutionStore],
})
export default class Execute implements OnInit {
  // ── Íconos ────────────────────────────────────────────────────────────────
  protected readonly Play = Play;
  protected readonly Flag = Flag;
  protected readonly MapPin = MapPin;
  protected readonly Navigation = Navigation;
  protected readonly Crosshair = Crosshair;
  protected readonly LogOut = LogOut;
  protected readonly SkipForward = SkipForward;
  protected readonly CircleCheckBig = CircleCheckBig;
  protected readonly CircleDashed = CircleDashed;
  protected readonly ChevronRight = ChevronRight;
  protected readonly LoaderCircle = LoaderCircle;
  protected readonly CircleAlert = CircleAlert;
  protected readonly Wifi = Wifi;
  protected readonly WifiOff = WifiOff;
  protected readonly ArrowLeft = ArrowLeft;

  // ── Inputs ────────────────────────────────────────────────────────────────
  readonly routeId = input.required<string>();

  // ── Store ─────────────────────────────────────────────────────────────────
  protected readonly store = inject(ExecutionStore);

  // ── Enums expuestos al template ───────────────────────────────────────────
  protected readonly UiState: Record<string, UiState> = {
    Loading: 'loading',
    Ready: 'ready',
    Starting: 'starting',
    Active: 'active',
    Finishing: 'finishing',
    Done: 'done',
    Error: 'error',
  };
  protected readonly StopPhase: Record<string, StopPhase> = {
    Moving: 'moving',
    Arrived: 'arrived',
  };

  // ── Computed para el template ─────────────────────────────────────────────

  /** Paradas adaptadas para el componente RouteMap */
  protected readonly mapStops = computed<RouteStop[]>(() => {
    const exec = this.store.execution();
    if (!exec || !exec.stops) return [];
    const completed = this.store.completedStopIds();
    return exec.stops.map((s) =>
      toRouteStop(s, completed.has(s.id) ? 'visited' : 'pending'),
    );
  });

  /** Distancia formateada para mostrar en UI */
  protected readonly distanceLabel = computed(() => {
    const d = this.store.distanceToStop();
    if (d === Infinity) return '—';
    if (d >= 1000) return `${(d / 1000).toFixed(1)} km`;
    return `${Math.round(d)} m`;
  });

  /** Clases del botón principal según estado */
  protected readonly primaryBtnClasses = computed(() => {
    const state = this.store.uiState();
    const phase = this.store.stopPhase();
    const inRadius = this.store.isWithinRadius();
    const mode = this.store.detectionMode();

    if (state === 'ready') {
      return 'border-rt-secondary-400 bg-(--rt-bg-surface) hover:bg-(--rt-bg-surface-secondary) hover:border-rt-secondary-300 shadow-[0_0_20px_rgba(106,164,230,0.15)] hover:shadow-[0_0_30px_rgba(106,164,230,0.3)]';
    }
    if (state === 'starting' || state === 'loading') {
      return 'border-rt-secondary-600 bg-rt-secondary-950 opacity-60 cursor-not-allowed';
    }
    if (state === 'finishing') {
      return 'border-rt-accent-400 bg-(--rt-bg-surface) hover:bg-(--rt-bg-surface-secondary) hover:border-rt-accent-300 shadow-[0_0_20px_rgba(250,204,21,0.15)] hover:shadow-[0_0_30px_rgba(250,204,21,0.3)]';
    }
    if (state === 'active') {
      if (phase === 'arrived') {
        return 'border-rt-danger-500 bg-(--rt-bg-surface) hover:bg-rt-danger-950 hover:border-rt-danger-400 shadow-[0_0_20px_rgba(248,113,113,0.2)] hover:shadow-[0_0_30px_rgba(248,113,113,0.35)]';
      }
      // moving
      const enabled = inRadius || mode === 'automatic';
      return enabled
        ? 'border-rt-success-500 bg-(--rt-bg-surface) hover:bg-rt-success-950 hover:border-rt-success-400 shadow-[0_0_20px_rgba(74,222,128,0.15)] hover:shadow-[0_0_30px_rgba(74,222,128,0.3)]'
        : 'border-rt-neutral-600 bg-(--rt-bg-surface) opacity-50 cursor-not-allowed';
    }
    return 'border-(--rt-border-default) bg-(--rt-bg-surface-secondary)';
  });

  /** true cuando el botón principal está deshabilitado */
  protected readonly primaryBtnDisabled = computed(() => {
    const state = this.store.uiState();
    const phase = this.store.stopPhase();
    if (state === 'loading' || state === 'starting') return true;
    if (state === 'active' && phase === 'moving') {
      return !this.store.isWithinRadius() && this.store.detectionMode() === 'manual';
    }
    return false;
  });

  // ── Ciclo de vida ─────────────────────────────────────────────────────────

  ngOnInit(): void {
    this.store.load(this.routeId());
  }

  // ── Acciones del template ─────────────────────────────────────────────────

  protected handlePrimaryAction(): void {
    const state = this.store.uiState();
    const phase = this.store.stopPhase();

    switch (state) {
      case 'ready':
        this.store.start();
        break;
      case 'active':
        if (phase === 'moving') {
          // Forzar marcado fuera del radio está permitido (RN-EX-07)
          const inRadius = this.store.isWithinRadius();
          this.store.markArrival(inRadius ? 'completed' : 'failed_out_of_radius');
        } else {
          this.store.markDeparture();
        }
        break;
      case 'finishing':
        this.store.complete();
        break;
    }
  }

  protected skipCurrentStop(): void {
    this.store.skipStop();
  }

  /** Determina el estado visual de una parada en la lista */
  protected stopStatus(stopId: string, index: number): 'completed' | 'active' | 'pending' {
    if (this.store.completedStopIds().has(stopId)) return 'completed';
    if (index === this.store.activeStopIndex() && this.store.uiState() === 'active') {
      return 'active';
    }
    return 'pending';
  }
}
