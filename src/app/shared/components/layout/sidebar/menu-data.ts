import {
  House,
  MapPinCheck,
  ChartNoAxesCombined,
  Settings,
  MapPinHouse,
  FileBox,
  FileText,
  TruckElectric,
  Hammer,
  DraftingCompass,
  LocateFixed,
  SquareDashedKanban,
  MapPinned,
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
  { label: 'Ejecucion rutas', icon: TruckElectric, route: 'route/search-route-execution' },
  { label: 'Planificacion rutas', icon: DraftingCompass, route: 'route/search-route-template' },
  { label: 'Puntos de venta', icon:MapPinHouse, route: 'waypoint/search-waypoint' },
  { label: 'Directorio geografico', icon:MapPinned, route: 'waypoint/geography-waypoint' },
  { label: 'Visitas', icon: MapPinCheck, route: 'visits' },
  { label: 'Analiticas', icon: ChartNoAxesCombined, route: 'analytics' },
  { label: 'Reportes', icon: FileText, route: 'reports' },
  // { label: 'Auditoría', icon: ShieldCheck, route: 'audit', roles: ['admin'] },
  // { label: 'Showcase', icon: Palette, route: 'showcase' },
];
export const MENU_ITEMS_FOOTER: MenuItem[] = [
  { label: 'Configuracion', icon: Settings, route: 'settings' },
];
