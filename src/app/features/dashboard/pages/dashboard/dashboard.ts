import { Component, signal, computed } from '@angular/core';
import {
  LucideAngularModule,
  LayoutDashboard, MapPin, List, Map, Play, RotateCw,
  CheckCircle, Clock, AlertTriangle, Users, TrendingUp,
  Wifi, WifiOff, ChevronRight, Circle, CircleCheck
} from 'lucide-angular';
import { RtCard } from '../../../../shared/components/rt-card/rt-card';
import { RtButton } from '../../../../shared/components/rt-button/rt-button';
import { RtBadge } from '../../../../shared/components/rt-badge/rt-badge';
import { RtAvatar } from "../../../../shared/components/rt-avatar/rt-avatar";
type RouteStatus = 'planned' | 'in_progress' | 'completed';
type VisitStatus = 'pending' | 'completed' | 'failed';

interface Stop {
  id: string;
  stopOrder: number;
  clientName: string;
  address: string;
  status: VisitStatus;
  isWithinRadius: boolean;
}

interface TodayRoute {
  id: string;
  name: string;
  status: RouteStatus;
  totalStops: number;
  completedStops: number;
  stops: Stop[];
}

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

// --- Mock data ---
const MOCK_TODAY_ROUTE: TodayRoute = {
  id: 'RTE-001',
  name: 'Ruta Norte — Zona A',
  status: 'in_progress',
  totalStops: 8,
  completedStops: 3,
  stops: [
    { id: 's1', stopOrder: 1, clientName: 'Distribuidora Central', address: 'Av. Norte 1234', status: 'completed', isWithinRadius: true },
    { id: 's2', stopOrder: 2, clientName: 'Tienda El Condor', address: 'Calle Bolívar 456', status: 'completed', isWithinRadius: true },
    { id: 's3', stopOrder: 3, clientName: 'Supermercado Don Pepe', address: 'Av. Heroínas 789', status: 'completed', isWithinRadius: false },
    { id: 's4', stopOrder: 4, clientName: 'Minimarket Luna', address: 'Calle Sucre 321', status: 'pending', isWithinRadius: true },
    { id: 's5', stopOrder: 5, clientName: 'Bodega Central', address: 'Av. Aroma 654', status: 'pending', isWithinRadius: true },
    { id: 's6', stopOrder: 6, clientName: 'Tienda Familiar', address: 'Calle Jordán 987', status: 'pending', isWithinRadius: true },
    { id: 's7', stopOrder: 7, clientName: 'Distribuidora Sur', address: 'Av. Oquendo 111', status: 'pending', isWithinRadius: true },
    { id: 's8', stopOrder: 8, clientName: 'Minimarket Sol', address: 'Calle Baptista 222', status: 'pending', isWithinRadius: true },
  ],
};

const MOCK_KPIS: KPI = {
  activeRoutes: 4,
  effectivenessPercent: 78,
  criticalAlerts: 2,
  totalCollaborators: 6,
};

const MOCK_ACTIVITY: ActivityItem[] = [
  { id: 'a1', collaboratorName: 'Ana Villanueva', action: 'Inició ruta', location: 'Ruta Norte — Zona A', time: 'Hace 12 min' },
  { id: 'a2', collaboratorName: 'Carlos Quispe', action: 'Registró visita', location: 'Tienda El Condor', time: 'Hace 18 min' },
  { id: 'a3', collaboratorName: 'Marcos Ticona', action: 'Fuera de radio', location: 'Supermercado Don Pepe', time: 'Hace 25 min' },
  { id: 'a4', collaboratorName: 'Miguel Rojas', action: 'Completó ruta', location: 'Ruta Sur — Zona B', time: 'Hace 41 min' },
  { id: 'a5', collaboratorName: 'Roberto Escobar', action: 'Inició ruta', location: 'Ruta Este — Zona C', time: 'Hace 55 min' },
];

@Component({
  selector: 'app-dashboard',
  imports: [RtCard, RtButton, RtBadge, LucideAngularModule, RtAvatar],
  templateUrl: './dashboard.html',
})
export class Dashboard { 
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

  // Estado tabs
  activeTab = signal<'collaborator' | 'admin'>('admin');

  // Estado vista colaborador
  collaboratorView = signal<'list' | 'map'>('list');
  isOnline = signal(true);
  pendingSync = signal(2);

  // Datos mock
  todayRoute = signal<TodayRoute>(MOCK_TODAY_ROUTE);
  kpis = signal<KPI>(MOCK_KPIS);
  activity = signal<ActivityItem[]>(MOCK_ACTIVITY);

  // Computeds
  progressPercent = computed(() => {
    const r = this.todayRoute();
    return Math.round((r.completedStops / r.totalStops) * 100);
  });

  pendingStops = computed(() =>
    this.todayRoute().stops.filter(s => s.status === 'pending')
  );

  onStartRoute(): void {
    this.todayRoute.update(r => ({ ...r, status: 'in_progress' }));
    console.log('Iniciar/Continuar ruta:', this.todayRoute().id);
  }

  onVisitStop(stopId: string): void {
    console.log('Visitar parada:', stopId);
  }

}
