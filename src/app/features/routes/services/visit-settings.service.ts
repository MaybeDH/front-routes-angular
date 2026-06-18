import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable, of, tap } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../../environments/environment';
import { ApiSuccessResponse } from '../../../models/api-response.model';
import { TenantVisitSettings } from '../models/tenant-settings/tenant-visit-settings.model';

const baseUrl = `${environment.baseUrl}/tenant-settings`;

const DEFAULT_SETTINGS: TenantVisitSettings = {
  validationRadiusMeters: 100,
  detectionMode: 'manual',
  gpsThrottleSeconds: 10,
  minimumVisitMinutes: 2,
};

@Injectable({ providedIn: 'root' })
export class VisitSettingsService {
  private readonly http = inject(HttpClient);

  /** Cacheado en memoria durante la sesión — solo se llama una vez por tenant */
  private cached: TenantVisitSettings | null = null;

  /** GET /tenant-settings/visit — devuelve defaults si no existe configuración */
  getSettings(): Observable<ApiSuccessResponse<TenantVisitSettings>> {
    if (this.cached) {
      return of({ success: true as const, data: this.cached });
    }

    return this.http
      .get<ApiSuccessResponse<TenantVisitSettings>>(`${baseUrl}/visit`)
      .pipe(
        tap((res) => (this.cached = res.data)),
        catchError(() => of({ success: true as const, data: DEFAULT_SETTINGS })),
      );
  }

  /** Limpia el cache cuando el usuario cambia de tenant */
  clearCache(): void {
    this.cached = null;
  }
}
