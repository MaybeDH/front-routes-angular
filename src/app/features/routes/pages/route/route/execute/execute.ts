import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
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
  LoaderCircle,
  LucideAngularModule,
} from 'lucide-angular';
import { RouterLink } from '@angular/router';
import { StopDisplayState, StopListItem } from '../components/stop-list-item/stop-list-item';
import { ExecutionStore } from './execution.store';
import { OsrmStore } from './osrm-store';
import { RouteStop } from '../../../../../../models/route/route.model';
import { VisitStatus } from '../../../../models/visit/visit.model';
import {
  RtBottomSheet,
  RtSheetSnap,
} from '../../../../../../shared/components/rt-bottom-sheet/rt-bottom-sheet';
import { RouteHeader } from '../../execute/components/route-header/route-header';
import { ActiveStopPanel } from '../../execute/components/active-stop-panel/active-stop-panel';
import { PrimaryActionPanel } from '../../execute/components/primary-action-panel/primary-action-panel';
import { ExecutionMapPanel } from '../../execute/components/execution-map-panel/execution-map-panel';
import {
  PRIMARY_BTN_ARIA,
  PRIMARY_BTN_CLASSES,
} from '../../../../models/route-execution/execute.presentation';
import { sessionStopToRouteStop } from '../../../../models/route-execution/execute.types';

// #endregion

@Component({
  selector: 'app-execute',
  imports: [
    RouterLink,
    LucideAngularModule,
    StopListItem,
    RtBottomSheet,
    RouteHeader,
    ActiveStopPanel,
    PrimaryActionPanel,
    ExecutionMapPanel,
  ],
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
  protected readonly loaderIcon = LoaderCircle;
  protected readonly circleAlertIcon = CircleAlert;
  protected readonly circleCheckIcon = CircleCheckBig;
  protected readonly arrowLeftIcon = ArrowLeft;

  // #endregion

  // #region Stores e inputs

  readonly routeId = input.required<string>();
  protected readonly store = inject(ExecutionStore);
  protected readonly osrm = inject(OsrmStore);
  private readonly injector = inject(Injector);
  
  protected reloadRoute(): void {
    this.store.load(this.routeId());
  }
  protected retrySync(): void {
    this.store.retryFailed();
  }
  // ── Conectividad ──────────────────────────────────────────────────────────

  // Delegada del servicio de cola (asumiendo que expone un signal de pendientes).
  // Si VisitQueueService aún no lo expone, hay que añadirlo ahí (ver nota abajo).
  @ViewChild('sheet') sheetRef?: RtBottomSheet;
  protected readonly sheetSnap = signal<RtSheetSnap>('peek');
  protected readonly hideCompletedStops = signal(false);

  protected onSheetSnapChange(snap: RtSheetSnap): void {
    this.sheetSnap.set(snap);
  }

  // #endregion

  // #region Computed — botón principal
  protected readonly isAutomatic = computed(() => this.store.detectionMode() === 'automatic');

  /** Determina qué acción y apariencia tiene el botón en cada momento */
  protected readonly primaryBtnAction = computed(() => {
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
  protected readonly isStarting = computed(() => this.store.uiState() === 'starting');
  protected readonly isActionPending = computed(
    () => this.store.operation() !== 'idle' || this.store.uiState() === 'starting',
  );

  protected readonly primaryBtnDisabled = computed(() => {
    const state = this.store.uiState();
    if (this.isActionPending() || state === 'loading') return true;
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
      (this.isMoving() || (this.isArrived() && this.store.departureReady())),
  );

  // #endregion

  // #region Computed — visibilidad de secciones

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

  // ── Computed — línea de estado inferior (para PrimaryActionPanel) ──────
  protected readonly showBottomStatus = computed(() => this.store.uiState() === 'active');
  protected readonly showCountdownStatus = computed(
    () => this.isArrived() && !this.store.departureReady(),
  );
  protected readonly hasGps = computed(() => !!this.store.currentPosition());
  protected readonly socketConnected = computed(() => this.store.socketStatus() === 'connected');
  protected readonly queueSyncing = computed(() => this.store.isSyncing());
  protected readonly queueFailedCount = computed(() => this.store.failedCount());

  // ── Computed — datos para el template ──────────────────────────────────
  protected readonly mapStops = computed<RouteStop[]>(() => {
    const session = this.store.session();
    if (!session) return [];
    const completed = this.store.completedStopIds();
    const skipped = this.store.skippedStopIds();
    return session.stops.map((s) => {
      if (skipped.has(s.id)) {
        return sessionStopToRouteStop(s, 'skipped');
      }
      return sessionStopToRouteStop(s, completed.has(s.id) ? 'visited' : 'pending');
    });
  });

  protected readonly filteredStops = computed(() => {
    const session = this.store.session();
    if (!session) return [];
    if (!this.hideCompletedStops()) return session.stops;
    const completed = this.store.completedStopIds();
    return session.stops.filter((s) => !completed.has(s.id));
  });
  /** ID de parada a la que el mapa debe enfocar (parada activa) */
  protected readonly focusStopId = computed<string | null>(() => {
    const s = this.store.activeStop();
    if (!s) return null;
    return s.id;
  });
  protected readonly distanceLabel = computed(() => {
    const d = this.store.distanceToStop();
    if (d === Infinity) return '—';
    return d >= 1000 ? `${(d / 1000).toFixed(1)} km` : `${Math.round(d)} m`;
  });

  // #endregion

  constructor() {
    // Cuando aparece el input de "otro motivo", enfocar/scrollear tras el render.
    effect(() => {
      if (this.store.statusSelectorState() !== 'failed_other_input') return;
      this.sheetRef?.expand('full');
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

  protected toggleHideCompleted(): void {
    this.hideCompletedStops.update((v: boolean) => !v);
  }

  /** Estado visual de una parada en la lista lateral */
  protected stopStatus(stopId: string): StopDisplayState {
    if (this.store.skippedStopIds().has(stopId)) return 'skipped';
    if (this.store.completedStopIds().has(stopId)) return 'completed';
    if (this.store.activeStop()?.id === stopId && this.store.uiState() === 'active')
      return 'active';
    return 'pending';
  }
  // #endregion
}
