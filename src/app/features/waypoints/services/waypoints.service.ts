import { HttpClient, HttpHeaders } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { Waypoint } from '../../../models/waypoint/waypoint.model';
import { CreateWaypointDto } from '../../../models/waypoint/dtos/create-waypoint.dto';

const baseUrl = `${environment.baseUrl}/wayPoint`;

@Injectable({ providedIn: 'root' })
export class WaypointService {
  private readonly http = inject(HttpClient);

  public getAll(): Observable<Waypoint[]> {
    return this.http.get<Waypoint[]>(`${baseUrl}`);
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
