export interface TenantVisitSettings {
  /** Radio de proximidad en metros para considerar al repartidor "dentro del radio" */
  validationRadiusMeters: number;
  /** 'manual': botón se habilita al entrar al radio | 'automatic': visita se crea sola */
  detectionMode: 'manual' | 'automatic';
  /** Segundos mínimos entre pings de GPS enviados al WebSocket */
  gpsThrottleSeconds: number;
}
