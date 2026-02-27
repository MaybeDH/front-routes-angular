import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { Waypoint, ClientFilters } from '../../../models/waypoint/waypoint.model';
import { CreateWaypointDto } from '../../../models/waypoint/dtos/create-waypoint.dto';

const baseUrl = `${environment.baseUrl}/wayPoint`;

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    pages: number;
  };
}

@Injectable({ providedIn: 'root' })
export class WaypointService {
  private readonly http = inject(HttpClient);

  public getAll(): Observable<Waypoint[]> {
    return this.http.get<Waypoint[]>(`${baseUrl}`);
  }

  public filter(filters: ClientFilters): Observable<PaginatedResponse<Waypoint>> {
    let params = new HttpParams();
    if (filters.search) params = params.set('search', filters.search);
    if (filters.zone) params = params.set('zone', filters.zone);
    if (filters.visitFrequency) params = params.set('visitFrequency', filters.visitFrequency);
    if (filters.page) params = params.set('page', filters.page);
    if (filters.limit) params = params.set('limit', filters.limit);
    return this.http.get<PaginatedResponse<Waypoint>>(`${baseUrl}/filter`, { params });
  }

  public getById(id: string): Observable<Waypoint> {
    return this.http.get<Waypoint>(`${baseUrl}/${id}`);
  }

  public save(dto: CreateWaypointDto): Observable<Waypoint> {
    return this.http.post<Waypoint>(`${baseUrl}`, dto);
  }

  public update(id: string, dto: CreateWaypointDto): Observable<Waypoint> {
    return this.http.put<Waypoint>(`${baseUrl}/${id}`, dto);
  }

  public delete(id: string): Observable<void> {
    return this.http.delete<void>(`${baseUrl}/${id}`);
  }
}
