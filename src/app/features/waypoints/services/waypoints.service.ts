import { HttpClient, HttpContext, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  ApiPaginatedResponse,
  ApiSuccessResponse,
  PaginatedData,
} from '../../../models/api-response.model';
import { Waypoint, ClientFilters } from '../../../models/waypoint/waypoint.model';
import { CreateWaypointDto } from '../../../models/waypoint/dtos/create-waypoint.dto';
import { SKIP_GLOBAL_ERROR } from '../../../core/constants/http-context-tokens';
import { HttpService } from '../../../core/services/http.service';

const baseUrl = `${environment.baseUrl}/wayPoint`;

@Injectable({ providedIn: 'root' })
export class WaypointService {
  private readonly http = inject(HttpClient);
  readonly https = inject(HttpService);

  public getAll(): Observable<ApiSuccessResponse<Waypoint[]>> {
    return this.http.get<ApiSuccessResponse<Waypoint[]>>(`${baseUrl}`);
  }

  public filter(filters: ClientFilters): Observable<PaginatedData<Waypoint>> {
    return this.http
      .get<ApiPaginatedResponse<Waypoint>>(`${baseUrl}/filter`, {
        params: {
          page: filters.page ?? 1,
          limit: filters.limit ?? 10,
          ...(filters.search && { search: filters.search }),
          ...(filters.zone && { zone: filters.zone }),
          ...(filters.visitFrequency && { visitFrequency: filters.visitFrequency }),
        },
        context: new HttpContext().set(SKIP_GLOBAL_ERROR, true),
      })
      .pipe(map((response) => response.data));
  }

  public getById(id: string): Observable<Waypoint> {
    return this.http
      .get<ApiSuccessResponse<Waypoint>>(`${baseUrl}/${id}`, {
        context: new HttpContext().set(SKIP_GLOBAL_ERROR, true),
      })
      .pipe(map((response) => response.data));
  }

  public save(dto: CreateWaypointDto): Observable<ApiSuccessResponse<Waypoint>> {
    return this.https.post<ApiSuccessResponse<Waypoint>>(`${baseUrl}`, dto);
  }

  public update(id: string, dto: CreateWaypointDto): Observable<ApiSuccessResponse<Waypoint>> {
    return this.https.put<ApiSuccessResponse<Waypoint>>(`${baseUrl}/${id}`, dto);
  }

  public delete(id: string): Observable<ApiSuccessResponse<null>> {
    return this.https.delete<ApiSuccessResponse<null>>(`${baseUrl}/${id}`);
  }
}
