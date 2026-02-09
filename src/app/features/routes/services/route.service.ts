import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { Observable } from 'rxjs';
import { CreateRouteDto } from '../../../models/route/dtos/request/create-route.dto';

const baseUrl = `${environment.baseUrl}/route`;

@Injectable({
  providedIn: 'root',
})
export class RouteService {
  private readonly http = inject(HttpClient);

  // public getAll(): Observable<Waypoint[]> {
  //   return this.http.get<Waypoint[]>(`${baseUrl}`);
  // }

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
