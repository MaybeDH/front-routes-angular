import { Injectable, signal } from '@angular/core';

/** Distancia mínima de movimiento (metros) para emitir una actualización de posición */
const MIN_MOVEMENT_METERS = 20;
const EARTH_RADIUS_METERS = 6_371_000;

export function haversineDistance(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return EARTH_RADIUS_METERS * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Punto que queda a `meters` de distancia y `bearingDegrees` de rumbo desde el
 * origen, siguiendo la curvatura de la Tierra.
 *
 * Es la operación inversa de `haversineDistance`. Se usa para aproximar
 * posiciones y para dibujar áreas circulares con radio en metros reales.
 */
export function destinationPoint(
  lat: number,
  lng: number,
  meters: number,
  bearingDegrees: number,
): { lat: number; lng: number } {
  const angularDistance = meters / EARTH_RADIUS_METERS;
  const bearing = (bearingDegrees * Math.PI) / 180;
  const latRad = (lat * Math.PI) / 180;
  const lngRad = (lng * Math.PI) / 180;

  const destLat = Math.asin(
    Math.sin(latRad) * Math.cos(angularDistance) +
      Math.cos(latRad) * Math.sin(angularDistance) * Math.cos(bearing),
  );
  const destLng =
    lngRad +
    Math.atan2(
      Math.sin(bearing) * Math.sin(angularDistance) * Math.cos(latRad),
      Math.cos(angularDistance) - Math.sin(latRad) * Math.sin(destLat),
    );

  return { lat: (destLat * 180) / Math.PI, lng: (destLng * 180) / Math.PI };
}

/**
 * Wrappea `navigator.geolocation.watchPosition()` con throttling signal-based.
 *
 * Solo actualiza `currentPosition` si el dispositivo se movió más de 20m
 * O si pasaron más de `throttleSeconds` desde la última actualización.
 *
 * Ciclo de vida:
 *   - `start(throttleSeconds)` → inicia el watch (idempotente)
 *   - `stop()`                 → limpia el watch
 */
@Injectable({ providedIn: 'root' })
export class GeolocationService {
  private watchId: number | null = null;
  private lastUpdateTime = 0;
  private lastCoords: { latitude: number; longitude: number } | null = null;
  private throttleSeconds = 10;

  /** Última posición emitida (null hasta el primer fix) */
  readonly currentPosition = signal<GeolocationCoordinates | null>(null);

  /** true = permiso concedido, false = denegado, null = desconocido */
  readonly hasPermission = signal<boolean | null>(null);

  /** Si la API no está disponible en este dispositivo/browser */
  readonly isAvailable = 'geolocation' in navigator;

  /**
   * Inicia el watch de GPS.
   * @param throttleSeconds Mínimo de segundos entre actualizaciones (por tiempo).
   */
  start(throttleSeconds = 10): void {
    if (this.watchId !== null) return; // ya en marcha
    if (!this.isAvailable) {
      this.hasPermission.set(false);
      return;
    }

    this.throttleSeconds = throttleSeconds;

    this.watchId = navigator.geolocation.watchPosition(
      (position) => {
        this.hasPermission.set(true);
        this.processPosition(position.coords);
      },
      (error) => {
        if (error.code === GeolocationPositionError.PERMISSION_DENIED) {
          this.hasPermission.set(false);
        }
      },
      { enableHighAccuracy: true, maximumAge: 5000 },
    );
  }

  /** Detiene el watch y resetea el estado interno */
  stop(): void {
    if (this.watchId !== null) {
      navigator.geolocation.clearWatch(this.watchId);
      this.watchId = null;
    }
    this.lastUpdateTime = 0;
    this.lastCoords = null;
  }

  // ── Privado ───────────────────────────────────────────────────────────────

  private processPosition(coords: GeolocationCoordinates): void {
    const now = Date.now();
    const timeDeltaSec = (now - this.lastUpdateTime) / 1000;

    if (this.lastCoords) {
      const distance = haversineDistance(
        this.lastCoords.latitude,
        this.lastCoords.longitude,
        coords.latitude,
        coords.longitude,
      );
      // Suprimir si no se movió suficiente Y no pasó suficiente tiempo
      if (distance < MIN_MOVEMENT_METERS && timeDeltaSec < this.throttleSeconds) return;
    }

    this.lastUpdateTime = now;
    this.lastCoords = { latitude: coords.latitude, longitude: coords.longitude };
    this.currentPosition.set(coords);
  }
}
