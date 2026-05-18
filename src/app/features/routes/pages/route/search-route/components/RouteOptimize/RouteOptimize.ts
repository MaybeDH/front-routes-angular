import { ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  signal, } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, ActivatedRoute } from '@angular/router';
import {
  ArrowLeft,
  Check,
  X,
  ArrowUpDown,
  Sparkles,
  GripVertical,
  Map,
  List,
  TrendingDown,
  Clock,
  Route,
  LucideAngularModule,
} from 'lucide-angular';
import { RtButton } from '../../../../../../../shared/components/rt-button/rt-button';
import { RtBadge } from '../../../../../../../shared/components/rt-badge/rt-badge';
import { RtSkeleton } from '../../../../../../../shared/components/rt-skeleton/rt-skeleton';

 
//#region Interfaces
export interface OptimizeStop {
  waypointId: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  currentOrder: number;
  proposedOrder: number;
  moved: boolean;
}
 
export interface OptimizeProposal {
  executionId: string;
  distance: number;
  duration: number;
  orderedIndices: number[];
  geometry: string;
  hasChanges: boolean;
  stops: { latitude: number; longitude: number; newOrder: number }[];
}
//#endregion Interfaces
@Component({
  selector: 'app-route-optimize',
  imports: [LucideAngularModule, RtButton, RtBadge],
  templateUrl: './RouteOptimize.html',
  host: {
    class: 'flex flex-col flex-1 min-h-0 overflow-hidden',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})


export class RouteOptimize {

readonly executionId = input.required<string>();
 
  //#region Injections
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  //#endregion Injections
 
  //#region Icons
  protected readonly ArrowLeft = ArrowLeft;
  protected readonly Check = Check;
  protected readonly X = X;
  protected readonly ArrowUpDown = ArrowUpDown;
  protected readonly Sparkles = Sparkles;
  protected readonly GripVertical = GripVertical;
  protected readonly Map = Map;
  protected readonly List = List;
  protected readonly TrendingDown = TrendingDown;
  protected readonly Clock = Clock;
  protected readonly Route = Route;
  //#endregion Icons
 
  //#region State
  protected readonly activeTab = signal<'compare' | 'map'>('compare');
 
  // Datos actuales — vendrían del state/navigation extras del router
  protected readonly currentStops = signal<OptimizeStop[]>([
    { waypointId: '1', name: 'Distribuidora Las Brisas', address: 'Calle Bolívar #240, Quillacollo', latitude: -17.3711, longitude: -66.1573, currentOrder: 1, proposedOrder: 1, moved: false },
    { waypointId: '2', name: 'Despensa Familiar Quiroga', address: 'Av. América #567, Zona Oeste', latitude: -17.3672, longitude: -66.1612, currentOrder: 2, proposedOrder: 3, moved: true },
    { waypointId: '3', name: 'Market Express Quillacollo', address: 'Av. Blanco Galindo #1560', latitude: -17.3698, longitude: -66.1588, currentOrder: 3, proposedOrder: 2, moved: true },
    { waypointId: '4', name: 'Kiosco Central Plaza', address: 'Plaza Principal, Local 10', latitude: -17.3689, longitude: -66.1601, currentOrder: 4, proposedOrder: 4, moved: false },
    { waypointId: '5', name: 'Tienda San Miguel', address: 'Calle Junín #234, Zona Central', latitude: -17.3650, longitude: -66.1560, currentOrder: 5, proposedOrder: 5, moved: false },
  ]);
 
  // Propuesta — llega desde el servicio al navegar a esta pantalla
  protected readonly proposal = signal<OptimizeProposal>({
    executionId: '5934b1d8-86a2-440e-b171-a730434f8d2c',
    distance: 34.2,
    duration: 62,
    orderedIndices: [0, 2, 1, 3, 4],
    geometry: '',
    hasChanges: true,
    stops: [],
  });
 
  // Distancia/duración actuales (mock — vendrían del estado de ejecución)
  protected readonly currentDistance = signal<number>(42.0);
  protected readonly currentDuration = signal<number>(80);
 
  protected readonly applying = signal(false);
  protected readonly applied = signal(false);
  protected readonly discarded = signal(false);
 
  //#region Computed
  protected readonly proposedStops = computed<OptimizeStop[]>(() => {
    const stops = this.currentStops();
    const indices = this.proposal().orderedIndices;
    return indices.map((originalIndex, newOrder) => ({
      ...stops[originalIndex],
      proposedOrder: newOrder + 1,
      moved: stops[originalIndex].currentOrder !== newOrder + 1,
    }));
  });
 
  protected readonly savedDistance = computed(() =>
    +(this.currentDistance() - this.proposal().distance).toFixed(1),
  );
 
  protected readonly savedDuration = computed(() =>
    Math.round(this.currentDuration() - this.proposal().duration),
  );
 
  protected readonly savingPercent = computed(() =>
    Math.round((this.savedDistance() / this.currentDistance()) * 100),
  );
 
  protected readonly movedCount = computed(
    () => this.proposedStops().filter((s) => s.moved).length,
  );
 
  protected readonly formatDuration = (minutes: number): string => {
    const h = Math.floor(minutes / 60);
    const m = Math.round(minutes % 60);
    return h > 0 ? `${h}h ${m}min` : `${m}min`;
  };
  //#endregion Computed
 
  //#region Actions
  protected setTab(tab: 'compare' | 'map'): void {
    this.activeTab.set(tab);
  }
 
  protected goBack(): void {
    this.router.navigate(['..'], { relativeTo: this.route });
  }
 
  protected discard(): void {
    this.discarded.set(true);
    this.goBack();
  }
 
  protected apply(): void {
    if (this.applying()) return;
    this.applying.set(true);
 
    // TODO: llamar RouteExecutionService.confirmOptimization(executionId, { orderedIndices })
    // .pipe(takeUntilDestroyed(this.destroyRef))
    // .subscribe({ next: () => this.goBack(), error: ... })
 
    setTimeout(() => {
      this.applying.set(false);
      this.applied.set(true);
      setTimeout(() => this.goBack(), 800);
    }, 1000);
  }
  //#endregion Actions
}
