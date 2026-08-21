import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable, of, tap } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../../environments/environment';
import { ApiSuccessResponse } from '../../../models/api-response.model';
import { TenantVisitSettings } from '../../tenant/models/tenant-visit-settings.model';
import { DetectionMode } from '../../tenant/models/detection-mode.enum';

const baseUrl = `${environment.baseUrl}/tenant-settings`;

const DEFAULT_SETTINGS: TenantVisitSettings = {
  validationRadiusMeters: 100,
  detectionMode: DetectionMode.MANUAL,
  gpsThrottleSeconds: 10,
  minimumVisitDurationSeconds: 120,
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

    return this.http.get<ApiSuccessResponse<TenantVisitSettings>>(`${baseUrl}/visit`).pipe(
      tap((res) => (this.cached = res.data)),
      catchError((err: HttpErrorResponse) => {
        // 404 = el tenant no tiene config guardada → usar defaults es lo esperado.
        // Cualquier otro error (5xx, red, timeout) también cae a defaults para no
        // bloquear la operación, pero se advierte porque el usuario estaría
        // trabajando con radio/tiempo genéricos sin saber que su config no cargó.
        if (err.status !== 404) {
          console.warn(
            '[VisitSettings] No se pudo cargar la configuración del tenant, usando defaults.',
            err.status,
          );
        }
        return of({ success: true as const, data: DEFAULT_SETTINGS });
      }),
    );
  }

  /** Limpia el cache cuando el usuario cambia de tenant */
  clearCache(): void {
    this.cached = null;
  }
}
