import { HttpClient, HttpHeaders } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Waypoints } from '../../../models/waypoint.model';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { CreateWaypointDto } from '../models/create-waypoint.dto';

const baseUrl = `${environment.baseUrl}/wayPoint`;

@Injectable({ providedIn: 'root' })
export class WaypointService {
  private http = inject(HttpClient);

  public getAll(): Observable<Waypoints[]> {
    return this.http.get<Waypoints[]>(`${baseUrl}`);
  }

  public getById(id: string): Observable<Waypoints> {
    return this.http.get<Waypoints>(`${baseUrl}/${id}`);
  }

  public save(dto: CreateWaypointDto): Observable<Waypoints> {
    return this.http.post<Waypoints>(`${baseUrl}`, dto);
  }

  public update(id: string, dto: CreateWaypointDto): Observable<Waypoints> {
    return this.http.put<Waypoints>(`${baseUrl}/${id}`, dto);
  }

  public delete(id: string): Observable<void> {
    return this.http.delete<void>(`${baseUrl}/${id}`);
  }
}
