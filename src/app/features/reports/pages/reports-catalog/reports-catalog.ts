import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { rxResource } from '@angular/core/rxjs-interop';
import {
  BarChart3,
  ClipboardList,
  FileText,
  LucideAngularModule,
  ListOrdered,
  MapPinHouse,
  Route,
  UserRound,
} from 'lucide-angular';
import type { LucideIconData } from 'lucide-angular/src/icons';
import { RtCard } from '../../../../shared/components/rt-card/rt-card';
import { resourceList } from '../../../../core/utils/resource';
import { ReportsApiService } from '../../services/reports-api.service';

/** Maps the icon name the catalog sends to a concrete lucide icon. */
const ICONS: Record<string, LucideIconData> = {
  chart: BarChart3,
  map: MapPinHouse,
  clipboard: ClipboardList,
  route: Route,
  user: UserRound,
  timeline: ListOrdered,
};

@Component({
  selector: 'app-reports-catalog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, LucideAngularModule, RtCard],
  host: { class: 'flex flex-col flex-1 min-h-0 overflow-y-auto' },
  templateUrl: './reports-catalog.html',
})
export default class ReportsCatalog {
  private readonly api = inject(ReportsApiService);

  protected readonly FileText = FileText;
  protected readonly catalogResource = rxResource({
    stream: () => this.api.getCatalog(),
  });
  /** Empty while loading or failed, never a throwing read. */
  protected readonly reports = resourceList(this.catalogResource);

  protected iconFor(name: string): LucideIconData {
    return ICONS[name] ?? FileText;
  }
}
