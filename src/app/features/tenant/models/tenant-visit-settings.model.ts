import { DetectionMode } from "./detection-mode.enum";

export interface TenantVisitSettings {
  /** Radio de proximidad en metros para considerar al repartidor "dentro del radio" */
  validationRadiusMeters: number;
  /** 'manual': botón se habilita al entrar al radio | 'automatic': visita se crea sola */
  detectionMode: DetectionMode;
  /** Segundos mínimos entre pings de GPS enviados al WebSocket */
  gpsThrottleSeconds: number;
  /** Minutos mínimos que el repartidor debe permanecer en la parada antes de poder registrar salida */
  minimumVisitMinutes: number;
}
