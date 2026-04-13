import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { Observable } from 'rxjs';
import { ApiPaginatedResponse, ApiSuccessResponse } from '../../../models/api-response.model';
import { RouteExecutionGetById } from '../models/route-execution/dtos/response/get-by-id';
import { RouteStatus } from '../models/route-execution/enums/route-status.enum';

const baseUrl = `${environment.baseUrl}/route-executions`;

@Injectable({
  providedIn: 'root',
})
export class RouteExecutionService {
  private readonly http = inject(HttpClient);

  //#region READ

  public getById(routeExecutionId: string): Observable<ApiSuccessResponse<RouteExecutionGetById>> {
    return this.http.get<ApiSuccessResponse<RouteExecutionGetById>>(
      `${baseUrl}/${routeExecutionId}`,
    );
  }

  //#endregion READ

  //#region WRITE

  public changeStatus(
    routeExecutionId: string,
    status: RouteStatus,
  ): Observable<ApiSuccessResponse<RouteExecutionGetById>> {
    return this.http.patch<ApiSuccessResponse<RouteExecutionGetById>>(
      `${baseUrl}/${routeExecutionId}/status`,
      {
        status,
      },
    );
  }
  //#endregion WRITE
}
