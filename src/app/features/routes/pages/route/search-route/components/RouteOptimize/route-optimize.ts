import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import {
  ArrowLeft,
  ArrowUpDown,
  Check,
  Clock,
  GripVertical,
  Info,
  LucideAngularModule,
  Map,
  Route,
  RouteIcon,
  Sparkles,
  X,
} from 'lucide-angular';

import { RtBadge } from '../../../../../../../shared/components/rt-badge/rt-badge';
import { RtButton } from '../../../../../../../shared/components/rt-button/rt-button';

import { RouteTemplateService } from '../../../../../services/route-template.service';
import { OptimizeLoadingModal } from './optimize-loading-modal/optimize-loading-modal';
import { OptimizeMap } from './optimize-map/optimize-map';
import { OptimizeOrderResponse, OptimizeOrderStop } from '../../../../../models/dtos/route-optimized-response.dto';


// ─── Constants ───────────────────────────────────────────────────────────────

const SUCCESS_REDIRECT_DELAY_MS = 800;

// ─── Component ───────────────────────────────────────────────────────────────

@Component({
  selector: 'app-route-optimize',
  imports: [LucideAngularModule, RtButton, RtBadge, OptimizeMap, OptimizeLoadingModal],
  templateUrl: './route-optimize.html',
  host: { class: 'flex flex-col flex-1 min-h-0 overflow-hidden' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RouteOptimize {
  // ── Inputs ────────────────────────────────────────────────────────────────

  readonly routeId = input.required<string>();

  // ── Icons ─────────────────────────────────────────────────────────────────

  protected readonly ArrowLeft = ArrowLeft;
  protected readonly ArrowUpDown = ArrowUpDown;
  protected readonly Check = Check;
  protected readonly Clock = Clock;
  protected readonly GripVertical = GripVertical;
  protected readonly Info = Info;
  protected readonly Map = Map;
  protected readonly Route = Route;
  protected readonly RouteIcon = RouteIcon;
  protected readonly Sparkles = Sparkles;
  protected readonly X = X;

  // ── Injections ────────────────────────────────────────────────────────────

  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly templateService = inject(RouteTemplateService);

  // ── UI State ──────────────────────────────────────────────────────────────

  protected readonly activeTab = signal<'proposed' | 'prev'>('proposed');
  protected readonly applying = signal(false);
  protected readonly applied = signal(false);
  protected readonly showLoadingModal = signal(true);

  /** Used only for debugging — logs the waypoint order sent on apply. */
  protected readonly debugOrder = signal<string[]>([]);

  // ── Loading orchestration ─────────────────────────────────────────────────

  protected readonly loadingStarted = signal(false);
  protected readonly loadingDismissed = signal(false);

  // ── Remote data (una sola llamada — trae proposed + previous) ─────────────

  private readonly proposalResource = rxResource({
    params: () => ({ id: this.routeId() }),
    stream: ({ params }) => this.templateService.optimizeOrder(params.id),
  });

  // ── Derived / computed ────────────────────────────────────────────────────

  protected readonly loading = computed(() => this.proposalResource.isLoading());

  private readonly data = computed<OptimizeOrderResponse | null>(
    () => this.proposalResource.value()?.data ?? null
  );

  /** Métricas descriptivas de cada ruta (ya normalizadas en el backend). */
  protected readonly proposed = computed(() => this.data()?.proposed ?? null);
  protected readonly previous = computed(() => this.data()?.previous ?? null);

  /** Stops from the original route, sorted by their current order. */
  protected readonly originalStops = computed(() =>
    [...(this.data()?.stops ?? [])].sort((a, b) => a.currentOrder - b.currentOrder),
  );

  protected readonly currentGeometry = computed(() => this.previous()?.geometry ?? null);
  protected readonly proposedGeometry = computed(() => this.proposed()?.geometry ?? null);

  // ── Proposed stops (mutable — user can drag-reorder) ──────────────────────

  protected readonly proposedStops = signal<OptimizeOrderStop[]>([]);

  /** Immutable snapshot of the OSRM-optimised order, used to detect manual reordering. */
  private readonly optimizedOrder = signal<string[]>([]);

  protected readonly hasManualChanges = computed(() => {
    const reference = this.optimizedOrder();
    if (!reference.length) return false;
    const current = this.proposedStops().map((s) => s.stopId);
    return current.some((id, i) => id !== reference[i]);
  });

  protected readonly movedCount = computed(
    () => this.proposedStops().filter((s) => s.moved).length,
  );

  // ── Constructor / effects ─────────────────────────────────────────────────

  constructor() {
    // Populate proposedStops once the proposal arrives.
    // `moved` ya viene calculado del backend; solo ordenamos por newOrder.
    effect(() => {
      const d = this.data();
      if (!d) return;
      const sorted = [...d.stops].sort((a, b) => a.newOrder - b.newOrder);
      this.proposedStops.set(sorted);
      this.optimizedOrder.set(sorted.map((s) => s.stopId));
    });

    // Track whether loading has ever started (so the modal logic is correct).
    effect(() => {
      if (this.loading()) this.loadingStarted.set(true);
    });

    // Hide the loading modal once loading finishes.
    
  }

  // ── Drag & Drop ───────────────────────────────────────────────────────────

  private dragIndex: number | null = null;

  protected onDragStart(index: number): void {
    this.dragIndex = index;
  }

  protected onDragOver(event: DragEvent, index: number): void {
    event.preventDefault();
    if (this.dragIndex === null || this.dragIndex === index) return;

    const stops = [...this.proposedStops()];
    const [dragged] = stops.splice(this.dragIndex, 1);
    stops.splice(index, 0, dragged);

    this.proposedStops.set(
      stops.map((s, i) => ({
        ...s,
        newOrder: i + 1,
        moved: s.currentOrder !== i + 1,
      })),
    );

    this.dragIndex = index;
  }

  protected onDragEnd(): void {
    this.dragIndex = null;
  }

  // ── Helpers ───────────────────────────────────────────────────────────────

  protected formatDuration(minutes: number): string {
    const h = Math.floor(minutes / 60);
    const m = Math.round(minutes % 60);
    return h > 0 ? `${h}h ${m}min` : `${m}min`;
  }

  protected trackByStopId(_: number, stop: OptimizeOrderStop): string {
    return stop.stopId;
  }

  // ── Actions ───────────────────────────────────────────────────────────────

  protected setTab(tab: 'proposed' | 'prev'): void {
    this.activeTab.set(tab);
  }

  protected dismissLoading(): void {
    this.loadingDismissed.set(true);
    this.showLoadingModal.set(false);
  }

  protected goBack(): void {
    this.router.navigate(['/route/search-route-template'], { relativeTo: this.route });
  }

  protected discard(): void {
    this.goBack();
  }

  protected resetToOptimized(): void {
    const d = this.data();
    if (!d) return;
    const sorted = [...d.stops].sort((a, b) => a.newOrder - b.newOrder);
    this.proposedStops.set(sorted);
  }

  protected recalculateRoute(): void {
    // TODO: implement once the service endpoint is ready.
    console.log('[Optimize] recalculateRoute — pendiente implementación');
  }

  protected apply(): void {
    if (this.applying() || this.applied()) return;

    this.applying.set(true);
    const orderedWaypointIds = this.proposedStops().map((s) => s.waypointId);
    this.debugOrder.set(orderedWaypointIds);

    this.templateService
      .confirmOptimization(this.routeId(), orderedWaypointIds)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.applied.set(true);
          setTimeout(() => this.goBack(), SUCCESS_REDIRECT_DELAY_MS);
        },
        error: (err) => {
          console.error('[Optimize] confirmOptimization error:', err);
          this.applying.set(false);
        },
      });
  }
}