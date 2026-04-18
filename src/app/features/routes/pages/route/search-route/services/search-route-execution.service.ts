import { inject, Injectable, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouteExecutionService } from '../../../../services/route-execution.service';

@Injectable()
export class SearchRouteExecutionService {
  private readonly routeExecutionService = inject(RouteExecutionService);

  public readonly currentPage = signal(1);
  public readonly pageSize = signal(20);

  public readonly routeExecutionResource = rxResource({
    params: () => ({
      page: this.currentPage(),
      limit: this.pageSize(),
    }),
    stream: ({ params }) =>
      this.routeExecutionService.findAllRouteExecutions({
        page: params.page,
        limit: params.limit,
      }),
  });
}
