import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { LoaderCircle, LucideAngularModule } from 'lucide-angular';
import { GeolocationService } from '../../../../../../../core/services/geolocation.service';
import { RouteMap } from '../../../../../components/route-map/route-map';
import { RouteStop } from '../../../../../../../models/route/route.model';

type CurrentPosition = ReturnType<GeolocationService['currentPosition']>;

@Component({
  selector: 'app-execution-map-panel',
  imports: [LucideAngularModule, RouteMap],
  templateUrl: './execution-map-panel.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExecutionMapPanel {
  protected readonly loaderIcon = LoaderCircle;

  readonly stops = input.required<RouteStop[]>();
  readonly geometry = input<any>(null);
  readonly currentPosition = input<CurrentPosition>();
  readonly completedStopIds = input.required<ReadonlySet<string>>();
  readonly focusStopId = input<string | null>(null);
  readonly useOsrm = input.required<boolean>();
  readonly isLoading = input.required<boolean>();
  readonly failed = input.required<boolean>();

  readonly toggleOsrm = output<void>();
}
