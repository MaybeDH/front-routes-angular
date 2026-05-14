import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { Observable } from 'rxjs';
import { CreateRouteDto } from '../../../models/route/dtos/request/create-route.dto';
import { ApiPaginatedResponse, ApiSuccessResponse } from '../../../models/api-response.model';
import { RouteFilter, Route } from '../../../models/route/route.model';
import { AvailableWaypoint } from '../models/dtos/available-waypoint.model';

const baseUrl = `${environment.baseUrl}/route`;

@Injectable({
  providedIn: 'root',
})
//TODO servico deprecado
export class RouteService {
  private readonly http = inject(HttpClient);

  public getAll(): Observable<ApiSuccessResponse<Route[]>> {
    return this.http.get<ApiSuccessResponse<Route[]>>(`${baseUrl}`);
  }

  public filter(filters: RouteFilter): Observable<ApiPaginatedResponse<Route>> {
    return this.http.get<ApiPaginatedResponse<Route>>(`${baseUrl}/filter`, {
      params: {
        page: filters.page ?? 1,
        limit: filters.limit ?? 10,
        ...(filters.search && { search: filters.search }),
      },
    });
  }

  public getById(id: string): Observable<ApiSuccessResponse<Route>> {
    return this.http.get<ApiSuccessResponse<Route>>(`${baseUrl}/${id}`);
  }

  public save(dto: CreateRouteDto): Observable<any> {
    // todo: cambiar el any, ojo no es any, any esta mal, no ahi ayudaaaa
    return this.http.post<any>(`${baseUrl}`, dto);
  }

  public update(id: string, dto: CreateRouteDto): Observable<ApiSuccessResponse<Route>> {
    return this.http.put<ApiSuccessResponse<Route>>(`${baseUrl}/${id}`, dto);
  }

  public delete(id: string): Observable<void> {
    return this.http.delete<void>(`${baseUrl}/${id}`);
  }

  public getAvailableWaypoints(
    routeId: string,
  ): Observable<ApiSuccessResponse<AvailableWaypoint[]>> {
    return this.http.get<ApiSuccessResponse<AvailableWaypoint[]>>(
      `${baseUrl}/${routeId}/available-waypoints`,
    );
  }

  public addStop(
    routeId: string,
    waypointId: string,
  ): Observable<ApiSuccessResponse<{ id: string }>> {
    return this.http.post<ApiSuccessResponse<{ id: string }>>(
      `${baseUrl}/${routeId}/stops/${waypointId}`,
      {},
    );
  }

  public getStops(
    routeId: string,
  ): Observable<ApiSuccessResponse<any[]>> {
    console.log('el id', routeId)
    return this.http.get<ApiSuccessResponse<any[]>>(
      `${baseUrl}/${routeId}/stops`,
    );
  }
}
