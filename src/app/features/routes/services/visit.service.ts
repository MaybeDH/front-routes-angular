import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ApiSuccessResponse } from '../../../models/api-response.model';
import { CreateVisitDto, RegisterDepartureDto, Visit } from '../models/visit/visit.model';

const baseUrl = `${environment.baseUrl}/visit`;

@Injectable({ providedIn: 'root' })
export class VisitService {
  private readonly http = inject(HttpClient);

  /**
   * POST /visit — DEBE ser idempotente por `localId`.
   * Todo el sistema offline-first (visitQueue) depende de que reintentar el mismo
   * `localId` NO cree una visita duplicada (el servidor devuelve 200 si ya existe).
   * ⚠️ Este contrato es el punto de falla más sensible: conviene un test de
   * integración que verifique que dos POST con el mismo localId no duplican.
   */
  createVisit(dto: CreateVisitDto): Observable<ApiSuccessResponse<Visit>> {
    return this.http.post<ApiSuccessResponse<Visit>>(baseUrl, dto);
  }

  /** PATCH /visit/:localId/departure — registra la salida del cliente */
  registerDeparture(
    localId: string,
    dto: RegisterDepartureDto,
  ): Observable<ApiSuccessResponse<Visit>> {
    return this.http.patch<ApiSuccessResponse<Visit>>(`${baseUrl}/${localId}/departure`, dto);
  }
}
