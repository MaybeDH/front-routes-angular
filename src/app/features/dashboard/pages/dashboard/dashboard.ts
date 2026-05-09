import { Component, signal, computed, inject } from '@angular/core';
import {
  LucideAngularModule,
  LayoutDashboard,
  MapPin,
  List,
  Map,
  Play,
  RotateCw,
  CheckCircle,
  Clock,
  AlertTriangle,
  Users,
  TrendingUp,
  Wifi,
  WifiOff,
  ChevronRight,
  Circle,
  CircleCheck,
} from 'lucide-angular';
import { RtCard } from '../../../../shared/components/rt-card/rt-card';
import { RtButton } from '../../../../shared/components/rt-button/rt-button';
import { RtBadge } from '../../../../shared/components/rt-badge/rt-badge';
import { DashboarService } from '../../services/dashboard.service';

@Component({
  selector: 'app-dashboard',
  imports: [RtCard, RtButton, RtBadge, LucideAngularModule],
  host: { class: 'flex flex-col flex-1 min-h-0 overflow-y-auto' },
  templateUrl: './dashboard.html',
})
export class Dashboard {
  //#region Icons
  protected readonly LayoutDashboard = LayoutDashboard;
  protected readonly MapPin = MapPin;
  protected readonly List = List;
  protected readonly Map = Map;
  protected readonly Play = Play;
  protected readonly RotateCw = RotateCw;
  protected readonly CheckCircle = CheckCircle;
  protected readonly Clock = Clock;
  protected readonly AlertTriangle = AlertTriangle;
  protected readonly Users = Users;
  protected readonly TrendingUp = TrendingUp;
  protected readonly Wifi = Wifi;
  protected readonly WifiOff = WifiOff;
  protected readonly ChevronRight = ChevronRight;
  protected readonly Circle = Circle;
  protected readonly CircleCheck = CircleCheck;
  //#endregion Icons

  private readonly dashboardService = inject(DashboarService);

  protected readonly routeResource = this.dashboardService.routeTodayResource;

  protected readonly routeToday = computed(() => this.routeResource.value());

  // Computeds
  protected readonly progressPercent = computed(() => this.routeToday()?.progress.percentage ?? 0);

  protected readonly pendingStops = computed(
    () => this.routeToday()?.stops.filter((s) => s.status === 'pending') ?? [],
  );

  // Estado tabs
  activeTab = signal<'collaborator' | 'admin'>('admin');

  // Estado vista colaborador
  collaboratorView = signal<'list' | 'map'>('list');
  isOnline = signal(true);
  pendingSync = signal(2);

  protected readonly summary = this.dashboardService.dashboardSummaryResource;
  protected readonly collaboratorsLive = this.dashboardService.collaboratorsLiveResource;
  protected readonly feedVisits = this.dashboardService.feedVisitResource;
  protected readonly activeRoutes = computed(
    () => this.summary.value()?.activeRoutes ?? 0
  );
  protected readonly effectivenessPercent = computed(
    () => this.summary.value()?.effectiveness ?? 0,
  );
  protected readonly criticalAlerts = computed(
    () => this.summary.value()?.alerts.outOfRadius ?? 0
  );
  protected readonly totalCollaborators = computed(
    () => this.summary.value()?.collaborators.activeToday ?? 0,
  );
  protected readonly summaryLoading = computed(
    () => this.summary.isLoading()
  );
  onStartRoute(): void {
    const id = this.routeToday()?.id;
    if (!id) return;
    console.log('Iniciar/Continuar ruta:', id);
  }

  onVisitStop(stopId: string): void {
    console.log('Visitar parada:', stopId);
  }
}
