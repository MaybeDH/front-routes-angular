import { HttpClient, HttpHeaders } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Waypoints } from '../../../models/waypoint.model';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../../environments/environment';

const baseUrl = `${environment.baseUrl}/way-point`;

@Injectable({ providedIn: 'root' })
export class WaypointService {
  private http = inject(HttpClient);
  getAll(): Observable<Waypoints[]> {
    const headers = new HttpHeaders({
      Authorization: `Bearer ${'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjFmMzEzNDc3LTRiNDUtNDdiMy1hNzQ0LTFmNTkzMzg0NTNlMCIsInJvbGVzIjpbImFkbWluIiwic3VwZXJBZG1pbiIsImRyaXZlciIsInVzZXIiXSwiaWF0IjoxNzcwMjIyNjY3LCJleHAiOjE3NzA4Mjc0Njd9.CaNxUIDohb6r79_4Wn7DtrlpJCZldx5KfojGqc2THqc'}`,
    });
    return this.http
      .get<Waypoints[]>(`${baseUrl}/wayPoint`, { headers })
      .pipe(tap((resp) => console.log(resp)));
  }
}
