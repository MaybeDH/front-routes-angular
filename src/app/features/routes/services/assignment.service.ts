import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { CreateAssignmentDto, dto } from '../../../models/assignment/assignment.model';
import { Observable } from 'rxjs';
import { ApiSuccessResponse } from '../../../models/api-response.model';

const baseUrl = `${environment.baseUrl}/assignments`;
@Injectable({ providedIn: 'root' })
export class AssignmentService {
  private readonly http = inject(HttpClient);

  public create(dto: CreateAssignmentDto):Observable<ApiSuccessResponse<any>> {
    return this.http.post<ApiSuccessResponse<any>>(`${baseUrl}`, dto);
  }

  public driverAvailability(dto: dto):Observable<ApiSuccessResponse<any>> {
    return this.http.get<ApiSuccessResponse<any>>(`${baseUrl}/driver-availability`,{
        params:{
            driverId: dto.driverId,
            date: dto.date
        }
    });
  }
}
