import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Activity, BarChart3, MapPin } from 'lucide-angular';
import { LucideAngularModule } from 'lucide-angular';
import { RtCard } from '../../../../shared/components/rt-card/rt-card';
import { ReportsAnalyticsStore } from '../../services/reports-analytics.store';

@Component({
  selector: 'app-reports-overview',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, LucideAngularModule, RtCard],
  templateUrl: './reports-overview.html',
})
export default class ReportsOverview {
  protected readonly store = inject(ReportsAnalyticsStore);
  protected readonly BarChart3 = BarChart3;
  protected readonly Activity = Activity;
  protected readonly MapPin = MapPin;
}
