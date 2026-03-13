import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ApiPaginatedResponse, ApiSuccessResponse } from '../../../models/api-response.model';
import { Waypoint, ClientFilters } from '../../../models/waypoint/waypoint.model';
import { CreateWaypointDto } from '../../../models/waypoint/dtos/create-waypoint.dto';

const baseUrl = `${environment.baseUrl}/wayPoint`;

@Injectable({ providedIn: 'root' })
export class WaypointService {
  private readonly http = inject(HttpClient);

  public getAll(): Observable<ApiSuccessResponse<Waypoint[]>> {
    return this.http.get<ApiSuccessResponse<Waypoint[]>>(`${baseUrl}`);
  }

  public filter(filters: ClientFilters): Observable<ApiPaginatedResponse<Waypoint>> {
    return this.http.get<ApiPaginatedResponse<Waypoint>>(`${baseUrl}/filter`, {
      params: {
        page: filters.page ?? 1,
        limit: filters.limit ?? 10,
        ...(filters.search && { search: filters.search }),
        ...(filters.zone && { zone: filters.zone }),
        ...(filters.visitFrequency && { visitFrequency: filters.visitFrequency }),
      },
    });
  }

  public getById(id: string): Observable<ApiSuccessResponse<Waypoint>> {
    return this.http.get<ApiSuccessResponse<Waypoint>>(`${baseUrl}/${id}`);
  }

  public save(dto: CreateWaypointDto): Observable<ApiSuccessResponse<Waypoint>> {
    return this.http.post<ApiSuccessResponse<Waypoint>>(`${baseUrl}`, dto);
  }

  public update(id: string, dto: CreateWaypointDto): Observable<ApiSuccessResponse<Waypoint>> {
    return this.http.put<ApiSuccessResponse<Waypoint>>(`${baseUrl}/${id}`, dto);
  }

  public delete(id: string): Observable<ApiSuccessResponse<null>> {
    return this.http.delete<ApiSuccessResponse<null>>(`${baseUrl}/${id}`);
  }
}
