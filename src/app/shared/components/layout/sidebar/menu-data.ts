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
  MapPinHouse,
} from 'lucide-angular';
import type { LucideIconData } from 'lucide-angular/src/icons';
import { TenantRole } from '../../../../models/user.model';

export interface MenuItem {
  label: string;
  icon: LucideIconData;
  route: string;
  roles?: TenantRole[];
}

export const MENU_ITEMS: MenuItem[] = [
  { label: 'Dashboard', icon: House, route: 'dashboard' },
  { label: 'Rutas', icon: Route, route: 'route/search-route' },
  { label: 'Puntos de venta', icon:MapPinHouse, route: 'waypoint/search-waypoint' },
  { label: 'Visitas', icon: MapPinCheck, route: 'visits' },
  { label: 'Reportes', icon: ChartNoAxesCombined, route: 'reports' },
  // { label: 'Auditoría', icon: ShieldCheck, route: 'audit', roles: ['admin'] },
  // { label: 'Showcase', icon: Palette, route: 'showcase' },
];
export const MENU_ITEMS_FOOTER: MenuItem[] = [
  { label: 'Configuracion', icon: Settings, route: 'settings' },
];
