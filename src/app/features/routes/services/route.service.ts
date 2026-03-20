import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { Observable } from 'rxjs';
import { CreateRouteDto } from '../../../models/route/dtos/request/create-route.dto';
import { ApiPaginatedResponse, ApiSuccessResponse } from '../../../models/api-response.model';
import { RouteFilter, Route, RoutesPaginatedResponse } from '../../../models/route/route.model';

const baseUrl = `${environment.baseUrl}/route`;

@Injectable({
  providedIn: 'root',
})
export class RouteService {
  private readonly http = inject(HttpClient);

  // TODO: Cambiar RoutesPaginatedResponse por ApiPaginatedResponse<Route>
  //       cuando el backend estandarice el campo 'routes' → 'items'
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

  // public getById(id: string): Observable<Waypoint> {
  //   return this.http.get<Waypoint>(`${baseUrl}/${id}`);
  // }

  public save(dto: CreateRouteDto): Observable<any> {
    // todo: cambiar el any, ojo no es any, any esta mal, no ahi ayudaaaa
    return this.http.post<any>(`${baseUrl}`, dto);
  }

  // public update(id: string, dto: CreateWaypointDto): Observable<Waypoint> {
  //   return this.http.put<Waypoint>(`${baseUrl}/${id}`, dto);
  // }

  public delete(id: string): Observable<void> {
    return this.http.delete<void>(`${baseUrl}/${id}`);
  }
}
