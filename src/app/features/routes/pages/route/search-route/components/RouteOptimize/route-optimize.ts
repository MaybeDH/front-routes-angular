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
  TrendingDown,
  X,
} from 'lucide-angular';

import { RtBadge } from '../../../../../../../shared/components/rt-badge/rt-badge';
import { RtButton } from '../../../../../../../shared/components/rt-button/rt-button';
import {
  OptimizeOrderResponse,
  OptimizeOrderStop,
} from '../../../../../models/route-template/dtos/response/optimize-order.response';
import { RouteTemplateService } from '../../../../../services/route-template.service';
import { OptimizeLoadingModal } from './optimize-loading-modal/optimize-loading-modal';
import { OptimizeMap } from './optimize-map/optimize-map';

// ─── Constants ───────────────────────────────────────────────────────────────

const METERS_TO_KM = 1_000;
const SECONDS_TO_MINUTES = 60;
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
  protected readonly TrendingDown = TrendingDown;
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

  private readonly loadingStarted = signal(false);
  protected readonly loadingDismissed = signal(false);

  // ── Remote data ───────────────────────────────────────────────────────────

  private readonly geometryResource = rxResource({
    params: () => ({ id: this.routeId() }),
    stream: ({ params }) => this.templateService.getRouteGeometry(params.id),
  });

  private readonly proposalResource = rxResource({
    params: () => ({ id: this.routeId() }),
    stream: ({ params }) => this.templateService.optimizeOrder(params.id),
  });

  // ── Derived / computed ────────────────────────────────────────────────────

  protected readonly loading = computed(
    () => this.geometryResource.isLoading() || this.proposalResource.isLoading(),
  );

  /** Normalised proposal: distance in km, duration in minutes. */
  protected readonly proposal = computed<OptimizeOrderResponse | null>(() => {
    const raw = this.proposalResource.value()?.data;
    if (!raw) return null;
    return {
      ...raw,
      distance: +(raw.distance / METERS_TO_KM).toFixed(1),
      duration: Math.round(raw.duration / SECONDS_TO_MINUTES),
    };
  });

  protected readonly currentDistance = computed(
    () => +((this.geometryResource.value()?.data?.distance ?? 0) / METERS_TO_KM).toFixed(1),
  );

  protected readonly currentDuration = computed(() =>
    Math.round((this.geometryResource.value()?.data?.duration ?? 0) / SECONDS_TO_MINUTES),
  );

  protected readonly savedDistance = computed(
    () => +(this.currentDistance() - (this.proposal()?.distance ?? 0)).toFixed(1),
  );

  protected readonly savedDuration = computed(() =>
    Math.round(this.currentDuration() - (this.proposal()?.duration ?? 0)),
  );

  protected readonly savingPercent = computed(() => {
    const cur = this.currentDistance();
    return cur > 0 ? Math.round((this.savedDistance() / cur) * 100) : 0;
  });

  /** Stops from the original route, sorted by their current order. */
  protected readonly originalStops = computed(() =>
    [...(this.proposal()?.stops ?? [])].sort((a, b) => a.currentOrder - b.currentOrder),
  );

  protected readonly currentGeometry = computed(
    () => this.geometryResource.value()?.data?.geometry ?? null,
  );

  protected readonly proposedGeometry = computed(() => this.proposal()?.geometry ?? null);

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
    effect(() => {
      const proposal = this.proposal();
      if (!proposal) return;
      const sorted = [...proposal.stops].sort((a, b) => a.newOrder - b.newOrder);
      this.proposedStops.set(sorted);
      this.optimizedOrder.set(sorted.map((s) => s.stopId));
    });

    // Track whether loading has ever started (so the modal logic is correct).
    effect(() => {
      if (this.loading()) this.loadingStarted.set(true);
    });

    // Hide the loading modal once loading finishes.
    effect(() => {
      if (this.loadingStarted() && !this.loading()) {
        this.showLoadingModal.set(false);
      }
    });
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
    this.router.navigate(['/route/search-route'], { relativeTo: this.route });
  }

  protected discard(): void {
    this.goBack();
  }

  protected resetToOptimized(): void {
    const proposal = this.proposal();
    if (!proposal) return;
    const sorted = [...proposal.stops].sort((a, b) => a.newOrder - b.newOrder);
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
