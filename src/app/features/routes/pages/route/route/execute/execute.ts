import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  Injector,
  input,
  OnInit,
  signal,
  ViewChild,
} from '@angular/core';
import {
  ArrowLeft,
  CircleAlert,
  CircleCheckBig,
  CircleDashed,
  Crosshair,
  DoorClosed,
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
  RefreshCw,
  TriangleAlert,
  Triangle,
  RefreshCcw,
} from 'lucide-angular';
import { RouterLink } from '@angular/router';
import { RouteMap } from '../../../../components/route-map/route-map';
import { StopDisplayState, StopListItem } from '../components/stop-list-item/stop-list-item';
import { ExecutionStore } from './execution.store';
import { OsrmStore } from './osrm-store';
import { RouteStop } from '../../../../../../models/route/route.model';
import { ExecuteSessionStop } from '../../../../models/route-execution/dtos/response/execute-session';
import { VisitStatus } from '../../../../models/visit/visit.model';
import { RtButton } from "../../../../../../shared/components/rt-button/rt-button";
import {
  RtBottomSheet,
  RtSheetSnap,
} from '../../../../../../shared/components/rt-bottom-sheet/rt-bottom-sheet';

// #region Tipos y utilidades del módulo

type PrimaryBtnAction =
  | 'start'
  | 'starting'
  | 'arrival-disabled' // manual, moving, aún no se puede
  | 'arrival-enabled' // manual, moving, en radio → tocar para llegar
  | 'arrival-auto' // automático, moving → detección pasiva
  | 'departure-waiting' // arrived, countdown corriendo
  | 'departure' // manual, arrived, listo → tocar SALIDA
  | 'departure-auto' // automático, arrived, listo → aléjate para registrar
  | 'finish';

type Waypoint = RouteStop['waypoint'];

/** Adapta una parada de sesión al modelo que espera RouteMap (tipado explícito, sin any) */
function sessionStopToRouteStop(
  stop: ExecuteSessionStop,
  status: 'pending' | 'visited' | 'skipped',
): RouteStop {
  const waypoint: Waypoint = {
    createdAt: new Date(),
    updatedAt: new Date(),
    createdBy: null,
    updatedBy: null,
    id: stop.waypointId,
    tenantId: '',
    name: stop.name,
    contactName: '',
    contactPhone: '',
    address: stop.address,
    zone: stop.zone,
    visitFrequency: '' as Waypoint['visitFrequency'],
    status: '',
    notes: '' as Waypoint['notes'],
    location: { type: 'Point', coordinates: [stop.longitude, stop.latitude] },
  };

  return {
    id: stop.id,
    routeId: '',
    waypointId: stop.waypointId,
    stopOrder: stop.stopOrder,
    status,
    waypoint,
  };
}

// Tablas de presentación del botón principal — única fuente de verdad por acción.
const PRIMARY_BTN_ARIA: Record<PrimaryBtnAction, string> = {
  start: 'Iniciar ruta',
  starting: 'Iniciando ruta',
  'arrival-disabled': 'Llegada no disponible, fuera del radio',
  'arrival-enabled': 'Registrar llegada',
  'arrival-auto': 'Detección automática activa',
  'departure-waiting': 'Esperando tiempo mínimo de visita',
  departure: 'Registrar salida',
  'departure-auto': 'Aléjate del radio para registrar la salida',
  finish: 'Finalizar ruta',
};

const PRIMARY_BTN_CLASSES: Record<PrimaryBtnAction, string> = {
  start:
    'border-rt-secondary-400 bg-(--rt-bg-surface) hover:bg-(--rt-bg-surface-secondary) hover:border-rt-secondary-300 shadow-[0_0_20px_rgba(106,164,230,0.15)] hover:shadow-[0_0_30px_rgba(106,164,230,0.3)]',
  starting: 'border-rt-secondary-600 bg-rt-secondary-950 opacity-60 cursor-not-allowed',
  'arrival-disabled': 'border-rt-neutral-600 bg-(--rt-bg-surface) opacity-50 cursor-not-allowed',
  'arrival-enabled':
    'border-rt-success-500 bg-(--rt-bg-surface) hover:bg-rt-success-950 hover:border-rt-success-400 shadow-[0_0_20px_rgba(74,222,128,0.15)] hover:shadow-[0_0_30px_rgba(74,222,128,0.3)]',
  'arrival-auto':
    'border-rt-secondary-500 bg-(--rt-bg-surface) shadow-[0_0_20px_rgba(106,164,230,0.15)]',
  'departure-waiting': 'border-rt-neutral-600 bg-(--rt-bg-surface) opacity-60 cursor-not-allowed',
  departure:
    'border-rt-danger-500 bg-(--rt-bg-surface) hover:bg-rt-danger-950 hover:border-rt-danger-400 shadow-[0_0_20px_rgba(248,113,113,0.2)] hover:shadow-[0_0_30px_rgba(248,113,113,0.35)]',
  'departure-auto':
    'border-rt-accent-500 bg-(--rt-bg-surface) shadow-[0_0_20px_rgba(250,204,21,0.15)]',
  finish:
    'border-rt-accent-400 bg-(--rt-bg-surface) hover:bg-(--rt-bg-surface-secondary) hover:border-rt-accent-300 shadow-[0_0_20px_rgba(250,204,21,0.15)] hover:shadow-[0_0_30px_rgba(250,204,21,0.3)]',
};

// #endregion

@Component({
  selector: 'app-execute',
  imports: [RouterLink, LucideAngularModule, RouteMap, StopListItem, RtButton, RtBottomSheet],
  templateUrl: './execute.html',
  styles: `
    :host {
      display: block;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-col flex-1 min-h-0 relative overflow-hidden' },
  // host: { class: 'flex flex-col flex-1 min-h-0 overflow-y-auto' },
  providers: [ExecutionStore, OsrmStore],
})
export default class Execute implements OnInit {
  // #region Íconos
  protected readonly Play = Play;
  protected readonly Flag = Flag;
  protected readonly MapPin = MapPin;
  protected readonly Navigation = Navigation;
  protected readonly Crosshair = Crosshair;
  protected readonly LogOut = LogOut;
  protected readonly SkipForward = SkipForward;
  protected readonly CircleCheckBig = CircleCheckBig;
  protected readonly CircleDashed = CircleDashed;
  protected readonly LoaderCircle = LoaderCircle;
  protected readonly CircleAlert = CircleAlert;
  protected readonly Wifi = Wifi;
  protected readonly WifiOff = WifiOff;
  protected readonly ArrowLeft = ArrowLeft;
  protected readonly DoorClosed = DoorClosed;
  protected readonly RefreshCw = RefreshCcw;
  protected readonly TriangleAlert = Triangle;

  // #endregion

  // #region Stores e inputs

  readonly routeId = input.required<string>();
  protected readonly store = inject(ExecutionStore);
  protected readonly osrm = inject(OsrmStore);
  private readonly injector = inject(Injector);
  protected reloadRoute(): void {
    this.store.load(this.routeId());
  }
  // ── Conectividad ──────────────────────────────────────────────────────────

  // Delegada del servicio de cola (asumiendo que expone un signal de pendientes).
  // Si VisitQueueService aún no lo expone, hay que añadirlo ahí (ver nota abajo).
  @ViewChild('failedOtherTextarea') failedOtherTextarea?: ElementRef<HTMLTextAreaElement>;
  @ViewChild('sheet') sheetRef?: RtBottomSheet;

  protected readonly sheetSnap = signal<RtSheetSnap>('peek');

  protected onSheetSnapChange(snap: RtSheetSnap): void {
    this.sheetSnap.set(snap);
  }

  // #endregion

  // #region Computed — botón principal
  protected readonly isAutomatic = computed(() => this.store.detectionMode() === 'automatic');

  /** Determina qué acción y apariencia tiene el botón en cada momento */
  protected readonly primaryBtnAction = computed<PrimaryBtnAction>(() => {
    const state = this.store.uiState();
    const phase = this.store.stopPhase();
    const auto = this.isAutomatic();

    if (state === 'ready') return 'start';
    if (state === 'starting') return 'starting';
    if (state === 'finishing') return 'finish';

    if (state === 'active') {
      if (phase === 'arrived') {
        if (!this.store.departureReady()) return 'departure-waiting';
        return auto ? 'departure-auto' : 'departure';
      }
      // moving
      if (auto) return 'arrival-auto';
      return this.store.isWithinRadius() ? 'arrival-enabled' : 'arrival-disabled';
    }
    return 'start';
  });

  // Aria y clases derivan DIRECTAMENTE de la acción → imposible desincronizarlas.
  protected readonly primaryBtnAriaLabel = computed(
    () => PRIMARY_BTN_ARIA[this.primaryBtnAction()],
  );
  protected readonly primaryBtnClasses = computed(
    () => PRIMARY_BTN_CLASSES[this.primaryBtnAction()],
  );

  protected readonly primaryBtnDisabled = computed(() => {
    const state = this.store.uiState();
    if (state === 'loading' || state === 'starting') return true;
    if (state !== 'active') return false;

    const phase = this.store.stopPhase();
    if (phase === 'arrived') return !this.store.departureReady();

    // moving
    if (this.isAutomatic()) return false; // siempre tocable (override / marcar fallida)
    const noGps = !this.store.currentPosition();
    const outside = !this.store.isWithinRadius();
    return noGps || outside;
  });
  /** El panel selector aparece en moving (manual/auto) o en arrived automático (override). */
  protected readonly showSelectorPanel = computed(
    () =>
      this.store.statusSelectorState() !== 'hidden' &&
      (this.isMoving() || (this.isArrived() && this.isAutomatic())),
  );

  // #endregion

  // #region Computed — visibilidad de secciones del template

  protected readonly showActiveStopPanel = computed(
    () => this.store.uiState() === 'active' && !!this.store.activeStop(),
  );
  protected readonly isMoving = computed(
    () => this.store.uiState() === 'active' && this.store.stopPhase() === 'moving',
  );
  protected readonly isArrived = computed(
    () => this.store.uiState() === 'active' && this.store.stopPhase() === 'arrived',
  );
  protected readonly showButtonPulse = computed(
    () => this.store.uiState() === 'active' || this.store.uiState() === 'finishing',
  );

  // #endregion

  // #region Computed — datos para el template

  protected readonly mapStops = computed<RouteStop[]>(() => {
    const session = this.store.session();
    if (!session) return [];
    const completed = this.store.completedStopIds();
    return session.stops.map((s) =>
      sessionStopToRouteStop(s, completed.has(s.id) ? 'visited' : 'pending'),
    );
  });

  protected readonly distanceLabel = computed(() => {
    const d = this.store.distanceToStop();
    if (d === Infinity) return '—';
    return d >= 1000 ? `${(d / 1000).toFixed(1)} km` : `${Math.round(d)} m`;
  });

  // #endregion

  // #region Ciclo de vida

  constructor() {
    // Cuando aparece el input de "otro motivo", enfocar/scrollear tras el render.
    effect(() => {
      if (this.store.statusSelectorState() !== 'failed_other_input') return;
      this.sheetRef?.expand('full');
      afterNextRender(
        () => {
          this.failedOtherTextarea?.nativeElement?.scrollIntoView({
            behavior: 'smooth',
            block: 'center',
          });
        },
        { injector: this.injector },
      );
    });

    effect(() => {
      const session = this.store.session();
      if (session) this.osrm.initWithSession(this.routeId(), session);
    });
  }

  ngOnInit(): void {
    this.store.load(this.routeId());
  }

  // #endregion

  // #region Acciones del template

  protected handlePrimaryAction(): void {
    const state = this.store.uiState();
    const phase = this.store.stopPhase();

    switch (state) {
      case 'ready':
        this.store.start();
        break;
      case 'finishing':
        this.store.complete();
        break;
      case 'active':
        phase === 'moving' ? this.store.showStatusSelector() : this.store.confirmDeparture();
        break;
    }
  }

  protected skipCurrentStop(): void {
    this.store.skipStop();
  }

  protected jumpToStop(stopId: string): void {
    this.store.jumpToStop(stopId);
  }

  protected confirmStatus(status: VisitStatus): void {
    // El scroll al textarea ya lo maneja el effect del constructor.
    this.store.confirmArrivalStatus(status);
  }

  protected confirmFailedOther(): void {
    this.store.confirmFailedOther();
  }

  protected dismissSelector(): void {
    this.store.dismissStatusSelector();
  }

  protected updateFailureReason(value: string): void {
    this.store.failureReasonDraft.set(value);
  }

  /** Estado visual de una parada en la lista lateral */
  protected stopStatus(stopId: string, index: number): StopDisplayState {
    // 'skipped' requiere distinguir omitidas de completadas en el estado del store.
    if (this.store.skippedStopIds().has(stopId)) return 'skipped';
    if (this.store.completedStopIds().has(stopId)) return 'completed';
    if (index === this.store.activeStopIndex() && this.store.uiState() === 'active')
      return 'active';
    return 'pending';
  }

  protected formatDuration(seconds: number): string {
    return seconds < 60 ? `${Math.round(seconds)}s` : `${Math.round(seconds / 60)} min`;
  }

  protected formatDistance(meters: number): string {
    return meters >= 1000 ? `${(meters / 1000).toFixed(1)} km` : `${Math.round(meters)} m`;
  }

  // #endregion
}
