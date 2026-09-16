import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Activity, BarChart3, MapPin } from 'lucide-angular';
import { LucideAngularModule } from 'lucide-angular';
import { RtCard } from '../../../../shared/components/rt-card/rt-card';
import { AnalyticsStore } from '../../services/analytics.store';

@Component({
  selector: 'app-analytics-overview',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, LucideAngularModule, RtCard],
  templateUrl: './analytics-overview.html',
})
export default class AnalyticsOverview {
  protected readonly store = inject(AnalyticsStore);
  protected readonly BarChart3 = BarChart3;
  protected readonly Activity = Activity;
  protected readonly MapPin = MapPin;
}
