import { HttpClient, HttpContext, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { map, Observable } from 'rxjs';
import {
  ApiPaginatedResponse,
  ApiSuccessResponse,
  PaginatedData,
} from '../../../models/api-response.model';
import { RouteExecutionGetById } from '../models/route-execution/dtos/response/get-by-id';
import { ExecuteSession } from '../models/route-execution/dtos/response/execute-session';
import { RouteStatus } from '../models/route-execution/enums/route-status.enum';
import { RouteExecution } from '../models/route-execution/dtos/response/find-all-route-executions';
import { RouteExecutionToday } from '../models/route-execution/dtos/response/route-execution-today';
import { RouteGeometry } from '../models/route-execution/dtos/response/route-geometry';
import { FindAllRouteExecutionsFilters } from '../models/route-execution/dtos/request/route-execution-filters.request';
import { SKIP_GLOBAL_ERROR, SKIP_OFFLINE_CACHE } from '../../../core/constants/http-context-tokens';

const baseUrl = `${environment.baseUrl}/route-executions`;

@Injectable({
  providedIn: 'root',
})
export class RouteExecutionService {
  private readonly http = inject(HttpClient);

  //#region READ

  public getExecuteSession(
    routeExecutionId: string,
  ): Observable<ApiSuccessResponse<ExecuteSession>> {
    return this.http.get<ApiSuccessResponse<ExecuteSession>>(
      `${baseUrl}/${routeExecutionId}/execute`,
    );
  }
  public findAllRouteExecutions(
    filters: FindAllRouteExecutionsFilters,
  ): Observable<PaginatedData<RouteExecution>> {
    let params = new HttpParams().set('page', filters.page ?? 1).set('limit', filters.limit ?? 20);

    if (filters.status) {
      params = params.set('status', filters.status);
    }
    if (filters.scheduledDate) {
      params = params.set('scheduledDate', filters.scheduledDate);
    }

    return this.http
      .get<ApiPaginatedResponse<RouteExecution>>(`${baseUrl}`, {
        params,
        context: new HttpContext().set(SKIP_GLOBAL_ERROR, true),
      })
      .pipe(map((response) => response.data));
  }

  public findRouteExecutionById(
    routeExecutionId: string,
  ): Observable<ApiSuccessResponse<RouteExecutionGetById>> {
    return this.http.get<ApiSuccessResponse<RouteExecutionGetById>>(
      `${baseUrl}/${routeExecutionId}`,
    );
  }

  public getRouteGeometry(routeId: string): Observable<ApiSuccessResponse<RouteGeometry>> {
    return this.http.get<ApiSuccessResponse<RouteGeometry>>(`${baseUrl}/${routeId}/geometry`);
  }

  public getRouteExecutionToday(): Observable<RouteExecutionToday | null> {
    return this.http
      .get<
        ApiSuccessResponse<RouteExecutionToday[]>
      >(`${baseUrl}/today`, {
        context: new HttpContext()
          .set(SKIP_GLOBAL_ERROR, true)
          // Tiene cache propio (RouteTodayCacheService) con caducidad por fecha.
          .set(SKIP_OFFLINE_CACHE, true),
      })
      .pipe(map((response) => response.data[0] ?? null));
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

  public createRouteExecution(
    templateId: string,
    scheduledDate: string,
    notes: string,
  ): Observable<ApiSuccessResponse<{ routeExecutionId: string }>> {
    return this.http.post<ApiSuccessResponse<{ routeExecutionId: string }>>(`${baseUrl}`, {
      templateId,
      scheduledDate,
      notes,
    });
  }

  public createCollaborators(routeExecutionId: string, collaboratorIds: string[]) {
    return this.http.patch(`${baseUrl}/${routeExecutionId}/collaborators`, {
      userTenantIds: collaboratorIds,
    });
  }

  public updateRouteExecutionNotes(
    routeExecutionId: string,
    notes: string,
  ): Observable<ApiSuccessResponse<{ routeExecutionId: string }>> {
    return this.http.patch<ApiSuccessResponse<{ routeExecutionId: string }>>(
      `${baseUrl}/${routeExecutionId}`,
      {
        notes,
      },
    );
  }

  //#endregion WRITE
}
