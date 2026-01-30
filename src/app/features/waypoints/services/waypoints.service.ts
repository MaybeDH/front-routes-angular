import { HttpClient, HttpHeaders } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Waypoints } from '../../../models/waypoint.model';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../../environments/environment';

const baseUrl = environment.baseurl

@Injectable({providedIn: 'root'})
export class WaypointService {

    private http = inject(HttpClient);
    getWaypoints():Observable<Waypoints[]>{
        const headers = new HttpHeaders({
          'Authorization':  `Bearer ${'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjFmMzEzNDc3LTRiNDUtNDdiMy1hNzQ0LTFmNTkzMzg0NTNlMCIsInJvbGVzIjpbImFkbWluIiwic3VwZXJBZG1pbiIsImRyaXZlciIsInVzZXIiXSwiaWF0IjoxNzY5NTUyNzI0LCJleHAiOjE3NzAxNTc1MjR9.hwUaXhzACHzStbdkQC-h0Y_okMdqCJmlUs3rYbMyn-U'}`
       });
        return this.http
        .get<Waypoints[]>(`${baseUrl}/way-point/wayPoint`,
            {headers}
        )
        .pipe(tap((resp)=>console.log(resp)));
    }
}