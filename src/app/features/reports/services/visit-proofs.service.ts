import { inject, Injectable } from '@angular/core';
import { VisitProofFilters } from '../models/request/visit-proof-filters';
import { map, Observable } from 'rxjs';
import { ApiPaginatedResponse, PaginatedData } from '../../../models/api-response.model';
import { HttpClient, HttpContext } from '@angular/common/http';
import { environment } from '../../../../environments/environment';
import { SKIP_GLOBAL_ERROR } from '../../../core/constants/http-context-tokens';
import { VisitProof } from '../models/response/visit-proof';
const baseUrl = `${environment.baseUrl}/visit-proofs`;

@Injectable({ providedIn: 'root' })
export class VisitProofService {
  private readonly http = inject(HttpClient);
  getVisitProofs(filters: VisitProofFilters = {}): Observable<PaginatedData<VisitProof>> {
    return this.http
      .get<ApiPaginatedResponse<VisitProof>>(`${baseUrl}`, {
        params: {
          page: filters.page ?? 1,
          limit: filters.limit ?? 10,
          ...(filters.status && { status: filters.status }),
          ...(filters.startDate && { startDate: filters.startDate }),
          ...(filters.endDate && { endDate: filters.endDate }),
          ...(filters.collaboratorId && { collaboratorId: filters.collaboratorId }),
        },
        context: new HttpContext().set(SKIP_GLOBAL_ERROR, true),
      })
      .pipe(map((response) => response.data));
  }
}
