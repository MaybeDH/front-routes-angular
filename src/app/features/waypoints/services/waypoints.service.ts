import { HttpClient, HttpHeaders } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Waypoints } from '../../../models/waypoint.model';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../../environments/environment';

const baseUrl = `${environment.baseUrl}/wayPoint`;

@Injectable({ providedIn: 'root' })
export class WaypointService {
  private http = inject(HttpClient);
  getAll(): Observable<Waypoints[]> {
    return this.http
      .get<Waypoints[]>(`${baseUrl}`)
      .pipe(tap((resp) => console.log(resp)));
  }
}
