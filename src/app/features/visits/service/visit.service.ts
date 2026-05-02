import { inject, Injectable } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ApiSuccessResponse } from '../../../models/api-response.model';
import { HistoryVisits } from '../../../models/visits/history-visit.response';

const baseUrl = `${environment.baseUrl}/visit`;

@Injectable({providedIn: 'root'})
export class VisitService {
    private readonly http = inject(HttpClient);

    public getVisits():Observable<ApiSuccessResponse<HistoryVisits[]>>{
        return this.http.get<ApiSuccessResponse<HistoryVisits[]>>(`${baseUrl}`);
    }
}