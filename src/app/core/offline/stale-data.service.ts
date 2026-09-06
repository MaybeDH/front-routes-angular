import { computed, Injectable, signal } from '@angular/core';

/**
 * Estado global de "lo que estas viendo salio del disco".
 *
 * Existe para que un dato viejo nunca se presente como actual: el cartel con la
 * hora convierte un KPI desactualizado —que induciria a decidir mal— en
 * historia honesta. Es la razon por la que pantallas como reportes o el mapa de
 * colaboradores pueden cachearse sin mentir.
 */
@Injectable({ providedIn: 'root' })
export class StaleDataService {
  private readonly _servingStale = signal(false);
  private readonly _lastCachedAt = signal<string | null>(null);

  readonly servingStale = this._servingStale.asReadonly();
  readonly lastCachedAt = this._lastCachedAt.asReadonly();

  /** Hora legible del dato mostrado, para el cartel. */
  readonly cachedAtLabel = computed(() => {
    const at = this._lastCachedAt();
    if (!at) return '';
    const date = new Date(at);
    return Number.isNaN(date.getTime())
      ? ''
      : date.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' });
  });

  markStale(cachedAt: string): void {
    this._servingStale.set(true);
    this._lastCachedAt.set(cachedAt);
  }

  /** Una respuesta fresca significa que hay conexion: el aviso ya no aplica. */
  markFresh(): void {
    if (!this._servingStale()) return;
    this._servingStale.set(false);
    this._lastCachedAt.set(null);
  }
}
