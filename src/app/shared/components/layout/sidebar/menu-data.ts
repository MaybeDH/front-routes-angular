import {
  House,
  MapPin,
  Route,
  MapPinCheck,
  MessageSquareWarning,
  ChartNoAxesCombined,
  Palette,
  Settings,
  ShieldCheck,
} from 'lucide-angular';
import type { LucideIconData } from 'lucide-angular/src/icons';

export interface MenuItem {
  label: string;
  icon: LucideIconData;
  route: string;
}

export const MENU_ITEMS: MenuItem[] = [
  { label: 'Dashboard', icon: House, route: 'dashboard' },
  { label: 'Rutas', icon: Route, route: 'route/search-route' },
  { label: 'Waypoints', icon: MapPin, route: 'waypoint/search-waypoint' },
  { label: 'Visitas', icon: MapPinCheck, route: 'visits' },
  { label: 'Reportes', icon: ChartNoAxesCombined, route: 'reports' },
  { label: 'Auditoría', icon: ShieldCheck, route: 'audit' },
  { label: 'Showcase', icon: Palette, route: 'showcase' },
];
export const MENU_ITEMS_FOOTER: MenuItem[] = [
  { label: 'Configuracion', icon: Settings, route: 'settings' },
];
