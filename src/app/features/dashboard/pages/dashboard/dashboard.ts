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
import { RtAvatar } from '../../../../shared/components/rt-avatar/rt-avatar';
import { DashboarService } from '../../services/dashboard.service';

interface KPI {
  activeRoutes: number;
  effectivenessPercent: number;
  criticalAlerts: number;
  totalCollaborators: number;
}

interface ActivityItem {
  id: string;
  collaboratorName: string;
  action: string;
  location: string;
  time: string;
}

const MOCK_KPIS: KPI = {
  activeRoutes: 4,
  effectivenessPercent: 78,
  criticalAlerts: 2,
  totalCollaborators: 6,
};

const MOCK_ACTIVITY: ActivityItem[] = [
  {
    id: 'a1',
    collaboratorName: 'Ana Villanueva',
    action: 'Inició ruta',
    location: 'Ruta Norte — Zona A',
    time: 'Hace 12 min',
  },
  {
    id: 'a2',
    collaboratorName: 'Carlos Quispe',
    action: 'Registró visita',
    location: 'Tienda El Condor',
    time: 'Hace 18 min',
  },
  {
    id: 'a3',
    collaboratorName: 'Marcos Ticona',
    action: 'Fuera de radio',
    location: 'Supermercado Don Pepe',
    time: 'Hace 25 min',
  },
  {
    id: 'a4',
    collaboratorName: 'Miguel Rojas',
    action: 'Completó ruta',
    location: 'Ruta Sur — Zona B',
    time: 'Hace 41 min',
  },
  {
    id: 'a5',
    collaboratorName: 'Roberto Escobar',
    action: 'Inició ruta',
    location: 'Ruta Este — Zona C',
    time: 'Hace 55 min',
  },
];

@Component({
  selector: 'app-dashboard',
  imports: [RtCard, RtButton, RtBadge, LucideAngularModule, RtAvatar],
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

  kpis = signal<KPI>(MOCK_KPIS);
  activity = signal<ActivityItem[]>(MOCK_ACTIVITY);

  onStartRoute(): void {
    const id = this.routeToday()?.id;
    if (!id) return;
    console.log('Iniciar/Continuar ruta:', id);
  }

  onVisitStop(stopId: string): void {
    console.log('Visitar parada:', stopId);
  }
}
