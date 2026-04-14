import {
  House,
  MapPin,
  Route,
  MapPinCheck,
  MessageSquareWarning,
  ChartNoAxesCombined,
  Palette,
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
  { label: 'Reclamos', icon: MessageSquareWarning, route: 'claims' },
  { label: 'Reportes', icon: ChartNoAxesCombined, route: 'reports' },
  { label: 'Showcase', icon: Palette, route: 'showcase' },
];
