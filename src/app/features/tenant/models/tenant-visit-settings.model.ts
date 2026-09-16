import { DetectionMode } from './detection-mode.enum';

export interface TenantVisitSettings {
  /** Radio de proximidad en metros para considerar al repartidor "dentro del radio" */
  validationRadiusMeters: number;
  /** 'manual': botón se habilita al entrar al radio | 'automatic': visita se crea sola */
  detectionMode: DetectionMode;
  /** Segundos mínimos entre pings de GPS enviados al WebSocket */
  gpsThrottleSeconds: number;
  /** Duración mínima, en segundos, que el repartidor debe permanecer en la parada */
  minimumVisitDurationSeconds: number;
}
