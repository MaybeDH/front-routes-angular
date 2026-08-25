import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RtCard } from '../../../../shared/components/rt-card/rt-card';
import { ReportsAnalyticsStore } from '../../services/reports-analytics.store';

@Component({
  selector: 'app-reports-waypoints',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RtCard],
  templateUrl: './reports-waypoints.html',
})
export default class ReportsWaypoints {
  protected readonly store = inject(ReportsAnalyticsStore);
  protected readonly selectedWaypoint = computed(
    () =>
      this.store.waypointsResource.value()?.find((item) => item.id === this.store.waypointId())
        ?.name ?? '',
  );
}
