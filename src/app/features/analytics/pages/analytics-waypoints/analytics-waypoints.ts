import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RtCard } from '../../../../shared/components/rt-card/rt-card';
import { AnalyticsStore } from '../../services/analytics.store';

@Component({
  selector: 'app-analytics-waypoints',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RtCard],
  templateUrl: './analytics-waypoints.html',
})
export default class AnalyticsWaypoints {
  protected readonly store = inject(AnalyticsStore);
  protected readonly selectedWaypoint = computed(
    () =>
      this.store.waypointOptions()?.find((item) => item.id === this.store.waypointId())
        ?.name ?? '',
  );
}
