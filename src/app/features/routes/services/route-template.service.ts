import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { Observable } from 'rxjs';
import { ApiPaginatedResponse, ApiSuccessResponse } from '../../../models/api-response.model';
import { RouteTemplateResponse } from '../models/route-template/dtos/response/route-template.response';
import { RouteTemplateStopResponse } from '../models/route-template/dtos/response/route-template-stop.response';
import {
  RouteTemplateByIdResponse,
  Stop,
} from '../models/route-template/dtos/response/route-template-by-id.response';
import { CreateRouteTemplateDto } from '../models/route-template/dtos/request/create-route-template.dto';
import { StopWindowDto } from '../models/route-template/dtos/request/stop-window.dto';
import { AddRouteTemplateStopsDto } from '../models/route-template/dtos/request/add-route-template-stops.dto';
import { AvailableWaypoint } from '../models/dtos/available-waypoint.model';
import { RouteTemplateLiteResponse } from '../models/route-template/dtos/response/route-template-lite.response';
import { RouteGeometry } from '../models/route-execution/dtos/response/route-geometry';
import { OptimizeOrderResponse } from '../models/route-template/dtos/response/optimize-order.response';
import { ConfirmOptimizationResponse } from '../models/route-template/dtos/response/confirm-optimization.response';

const baseUrl = `${environment.baseUrl}/route-templates`;

@Injectable({
  providedIn: 'root',
})
export class RouteTemplateService {
  private readonly http = inject(HttpClient);

  //#region READ
  public findAllRouteTemplates(): Observable<ApiPaginatedResponse<RouteTemplateResponse>> {
    return this.http.get<ApiPaginatedResponse<RouteTemplateResponse>>(`${baseUrl}`);
  }

  public findAllRouteTemplatesLite(): Observable<ApiSuccessResponse<RouteTemplateLiteResponse[]>> {
    return this.http.get<ApiSuccessResponse<RouteTemplateLiteResponse[]>>(`${baseUrl}/lite`);
  }

  public findRouteTemplateById(
    routeTemplateId: string,
  ): Observable<ApiSuccessResponse<RouteTemplateByIdResponse>> {
    return this.http.get<ApiSuccessResponse<RouteTemplateByIdResponse>>(
      `${baseUrl}/${routeTemplateId}`,
    );
  }

  public findStopsByRouteTemplateId(
    routeTemplateId: string,
  ): Observable<ApiSuccessResponse<RouteTemplateStopResponse[]>> {
    return this.http.get<ApiSuccessResponse<RouteTemplateStopResponse[]>>(
      `${baseUrl}/${routeTemplateId}/stops`,
    );
  }

  public findAvailableWaypoints(
    routeTemplateId?: string,
  ): Observable<ApiSuccessResponse<AvailableWaypoint[]>> {
    return this.http.get<ApiSuccessResponse<AvailableWaypoint[]>>(
      `${baseUrl}/available-waypoints`,
      {
        params: {
          ...(routeTemplateId && { routeTemplateId }),
        },
      },
    );
  }

  public getRouteGeometry(routeTemplateId: string): Observable<ApiSuccessResponse<RouteGeometry>> {
    return this.http.get<ApiSuccessResponse<RouteGeometry>>(
      `${baseUrl}/${routeTemplateId}/geometry`,
    );
  }
  //#endregion READ

  //#region WRITE
  public createRouteTemplate(
    createRouteTemplateDto: CreateRouteTemplateDto,
  ): Observable<ApiSuccessResponse<{ id: string }>> {
    return this.http.post<ApiSuccessResponse<{ id: string }>>(`${baseUrl}`, createRouteTemplateDto);
  }

  public updateRouteTemplate(
    routeTemplateId: string,
    updateRouteTemplateDto: Partial<CreateRouteTemplateDto>,
  ): Observable<ApiSuccessResponse<{ id: string }>> {
    return this.http.patch<ApiSuccessResponse<{ id: string }>>(
      `${baseUrl}/${routeTemplateId}`,
      updateRouteTemplateDto,
    );
  }

  public replaceStopsRouteTemplate(
    routeTemplateId: string,
    waypointsId: { waypointIds: string[] },
  ): Observable<ApiSuccessResponse<Stop[]>> {
    console.log('se estan reemplazandoparadas');

    return this.http.put<ApiSuccessResponse<Stop[]>>(
      `${baseUrl}/${routeTemplateId}/stops`,
      waypointsId,
    );
  }

  public addRouteTemplateStops(
    routeTemplateId: string,
    waypointIds: string[],
    stopWindows?: StopWindowDto[],
  ): Observable<ApiSuccessResponse<{ id: string }>> {
    const body: AddRouteTemplateStopsDto = { waypointIds, ...(stopWindows && { stopWindows }) };
    return this.http.post<ApiSuccessResponse<{ id: string }>>(
      `${baseUrl}/${routeTemplateId}/stops`,
      body,
    );
  }

  public removeRouteTemplate(
    routeTemplateId: string,
  ): Observable<ApiSuccessResponse<{ id: string }>> {
    return this.http.delete<ApiSuccessResponse<{ id: string }>>(`${baseUrl}/${routeTemplateId}`);
  }

  public confirmOptimization(
    routeTemplateId: string,
    orderedWaypointIds: string[],
  ): Observable<ApiSuccessResponse<ConfirmOptimizationResponse>> {
    return this.http.patch<ApiSuccessResponse<ConfirmOptimizationResponse>>(
      `${baseUrl}/${routeTemplateId}/confirm-optimization`,
      { orderedWaypointIds },
    );
  }
  public optimizeOrder(
    routeTemplateId: string,
  ): Observable<ApiSuccessResponse<OptimizeOrderResponse>> {
    return this.http.post<ApiSuccessResponse<OptimizeOrderResponse>>(
      `${baseUrl}/${routeTemplateId}/optimize-order`,
      '',
    );
  }
  //#endregion WRITE
}
