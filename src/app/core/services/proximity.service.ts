import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { Subject } from 'rxjs';
import { GeolocationService, haversineDistance } from './geolocation.service';

export interface ProximityTarget {
  latitude: number;
  longitude: number;
  radiusMeters: number;
}

/**
 * Detecta la proximidad del dispositivo a una parada objetivo.
 *
 * Usa `currentPosition` de `GeolocationService` como señal reactiva.
 * Emite `enteredRadius$` y `exitedRadius$` al cruzar el umbral.
 *
 * Uso:
 *   proximityService.setTarget({ latitude, longitude, radiusMeters });
 *   proximityService.isWithinRadius()  // computed, reactivo
 *   proximityService.enteredRadius$.subscribe(() => { ... });
 */
@Injectable({ providedIn: 'root' })
export class ProximityService {
  private readonly geolocation = inject(GeolocationService);

  private readonly _target = signal<ProximityTarget | null>(null);
  private readonly _wasInRadius = signal(false);

  /** Distancia en metros a la parada activa (Infinity si no hay target o GPS) */
  readonly distanceToStop = computed<number>(() => {
    const pos = this.geolocation.currentPosition();
    const target = this._target();
    if (!pos || !target) return Infinity;
    return haversineDistance(pos.latitude, pos.longitude, target.latitude, target.longitude);
  });

  /** true cuando el dispositivo está dentro del radio de la parada activa */
  readonly isWithinRadius = computed(() => {
    const target = this._target();
    if (!target) return false;
    return this.distanceToStop() <= target.radiusMeters;
  });

  /** Emite al entrar al radio de la parada activa */
  readonly enteredRadius$ = new Subject<void>();

  /** Emite al salir del radio de la parada activa */
  readonly exitedRadius$ = new Subject<void>();

  constructor() {
    // Detecta transiciones de radio — corre en contexto de inyección (root)
    effect(() => {
      const inRadius = this.isWithinRadius();
      const wasInRadius = untracked(() => this._wasInRadius());

      if (inRadius && !wasInRadius) {
        untracked(() => this._wasInRadius.set(true));
        this.enteredRadius$.next();
      } else if (!inRadius && wasInRadius) {
        untracked(() => this._wasInRadius.set(false));
        this.exitedRadius$.next();
      }
    });
  }

  /**
   * Establece la parada objetivo. Pasar `null` para desactivar la detección.
   * Resetea el estado de "wasInRadius" para evitar falsos negativos.
   */
  setTarget(target: ProximityTarget | null): void {
    this._target.set(target);
    this._wasInRadius.set(false);
  }
}
