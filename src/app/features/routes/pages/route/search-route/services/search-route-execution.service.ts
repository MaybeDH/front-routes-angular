import { inject, Injectable } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouteExecutionService } from '../../../../services/route-execution.service';

@Injectable()
export class SearchRouteExecutionService {
  private readonly routeExecutionService = inject(RouteExecutionService);

  public readonly routeExecutionResource = rxResource({
    stream: () => this.routeExecutionService.findAllRouteExecutions(),
  });
}
