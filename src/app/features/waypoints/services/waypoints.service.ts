import { HttpClient, HttpContext, HttpParams } from '@angular/common/http';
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
import { HistoryVisit, WaypointHistoryResponse } from '../pages/waypoint/waypoint-history/waypoint-history.model';

const baseUrl = `${environment.baseUrl}/wayPoint`;


export interface WaypointHistory {
  id: string;
  name: string;
  address: string;
}

export interface GetVisitHistoryParams {
  startDate?: string;
  endDate?: string;
  radiusMeters?: number;
}
@Injectable({ providedIn: 'root' })
export class WaypointService {
  private readonly http = inject(HttpClient);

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
    return this.http.post<ApiSuccessResponse<Waypoint>>(`${baseUrl}`, dto, {
      context: new HttpContext().set(SKIP_GLOBAL_ERROR, true),
    });
  }

  public update(id: string, dto: CreateWaypointDto): Observable<ApiSuccessResponse<Waypoint>> {
    return this.http.put<ApiSuccessResponse<Waypoint>>(`${baseUrl}/${id}`, dto, {
      context: new HttpContext().set(SKIP_GLOBAL_ERROR, true),
    });
  }

  public delete(id: string): Observable<ApiSuccessResponse<null>> {
    return this.http.delete<ApiSuccessResponse<null>>(`${baseUrl}/${id}`, {
      context: new HttpContext().set(SKIP_GLOBAL_ERROR, true),
    });
  }

  public getHistory(id: string, params?: GetVisitHistoryParams): Observable<WaypointHistoryResponse> {
    let httpParams = new HttpParams();

    if (params?.startDate) {
      httpParams = httpParams.set('startDate', params.startDate);
    }

    if (params?.endDate) {
      httpParams = httpParams.set('endDate', params.endDate);
    }

    if (params?.radiusMeters !== undefined) {
      httpParams = httpParams.set('radiusMeters', params.radiusMeters.toString());
    }

    return this.http
      .get<ApiSuccessResponse<WaypointHistoryResponse>>(`${baseUrl}/${id}/visit-history`, {
        params: httpParams,
        context: new HttpContext().set(SKIP_GLOBAL_ERROR, true),
      })
      .pipe(map((response) => response.data));
  }
}
