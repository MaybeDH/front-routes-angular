import {
  House,
  MapPin,
  Route,
  MapPinCheck,
  MessageSquareWarning,
  ChartNoAxesCombined,
  Palette,
} from 'lucide-angular';
export interface MenuItem {
  label: string;
  icon: typeof House;
  route: string;
}

export const MENU_ITEMS: MenuItem[] = [
  { label: 'Dashboard', icon: House, route: 'dashboard' },
  { label: 'Waypoints', icon: MapPin, route: 'waypoint/search-waypoint' },
  { label: 'Rutas', icon: Route, route: 'route/search-route' },
  { label: 'Visitas', icon: MapPinCheck, route: 'visits' },
  { label: 'Reclamos', icon: MessageSquareWarning, route: 'claims' },
  { label: 'Reportes', icon: ChartNoAxesCombined, route: 'reports' },
  { label: 'Showcase', icon: Palette, route: 'showcase' },
];
