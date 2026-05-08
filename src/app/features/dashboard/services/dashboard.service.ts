import { inject, Injectable } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { HttpClient } from '@angular/common/http';
import { RouteExecutionService } from '../../routes/services/route-execution.service';
import { rxResource } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
const baseUrl = `${environment.baseUrl}/auth`;

@Injectable({ providedIn: 'root' })
export class DashboarService {
  private readonly http = inject(HttpClient);
  private readonly routeService = inject(RouteExecutionService);

  routeTodayResource = rxResource({
    stream: () =>
      this.routeService
        .getRouteExecutionToday()
        .pipe(map((response) => response.data[0]??null)),
  });
}