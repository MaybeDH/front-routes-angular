import { inject, Injectable } from '@angular/core';
import { OfflineDbService } from './offline-db.service';
import {
  ExecuteSession,
  ExecuteSessionStop,
  ExecuteSessionVisit,
} from '../../features/routes/models/route-execution/dtos/response/execute-session';

const EXECUTIONS_STORE = 'route_executions';
const STOPS_STORE = 'stops';

interface CachedExecution {
  id: string;
  /** Quien cacheó esto. Ver la nota de aislamiento en `getRouteSnapshot`. */
  ownerUserId: string;
  status: string;
  templateName: string | null;
  startTime: string | null;
  totalStops: number;
}

interface CachedStop extends ExecuteSessionStop {
  executionId: string;
}

/**
 * Snapshot local de una ejecución de ruta, para poder seguir trabajando cuando
 * la carga desde el servidor falla.
 *
 * ── Por qué el snapshot se actualiza con cada movimiento ──
 *
 * Guardarlo solo al cargar desde el servidor lo deja congelado en el instante
 * de la última carga con señal. El colaborador registra llegadas y salidas
 * durante toda la mañana, recarga sin señal, y el snapshot le devuelve la ruta
 * como estaba antes de empezar: las paradas ya resueltas reaparecen pendientes
 * y se vuelven a trabajar. Cada mutación local tiene que quedar acá, o el
 * snapshot no es una copia de la ruta sino un recuerdo de otro momento.
 */
@Injectable({ providedIn: 'root' })
export class RouteCacheService {
  private readonly db = inject(OfflineDbService);

  async saveRouteSnapshot(session: ExecuteSession, ownerUserId: string): Promise<void> {
    const execution: CachedExecution = {
      id: session.id,
      ownerUserId,
      status: session.status,
      templateName: session.templateName,
      startTime: session.startTime,
      totalStops: session.totalStops,
    };

    await this.db.put(EXECUTIONS_STORE, execution);

    for (const stop of session.stops) {
      const cachedStop: CachedStop = {
        ...stop,
        executionId: session.id,
      };
      await this.db.put(STOPS_STORE, cachedStop);
    }
  }

  /**
   * `ownerUserId` no es decorativo: estos registros están claveados por id de
   * ejecución, que no colisiona entre usuarios, así que sobreviven al cambio
   * de cuenta a propósito — borrarlos dejaría sin ruta a un colaborador a
   * mitad de camino sin señal (ver OfflineCachePurgeService). Lo que no puede
   * pasar es que OTRO usuario del mismo dispositivo los lea. Filtrar por dueño
   * conserva la razón por la que no se borran y cierra la lectura cruzada.
   */
  async getRouteSnapshot(
    executionId: string,
    ownerUserId: string,
  ): Promise<ExecuteSession | undefined> {
    const execution = await this.db.get<CachedExecution>(EXECUTIONS_STORE, executionId);
    if (!execution) return undefined;
    if (execution.ownerUserId !== ownerUserId) return undefined;

    const stops = await this.getStopsForExecution(executionId);

    return {
      id: execution.id,
      status: execution.status,
      templateName: execution.templateName,
      startTime: execution.startTime,
      totalStops: execution.totalStops,
      stops: stops.sort((a, b) => a.stopOrder - b.stopOrder).map(this.toSessionStop),
    };
  }

  async getStopsForExecution(executionId: string): Promise<CachedStop[]> {
    return this.db.getAllByIndex<CachedStop>(STOPS_STORE, 'executionId', executionId);
  }

  // Las tres mutaciones de abajo van por `mutate` y no por get + put. Un get
  // seguido de un put son DOS transacciones con un hueco en el medio, y
  // saveRouteSnapshot escribe parada por parada: una llegada guardada dentro de
  // ese hueco se pierde bajo la version del servidor que la reescribe encima.
  // Es el mismo motivo por el que la cola reclama sus items en una transaccion.

  /** Refleja en el snapshot una visita registrada localmente (llegada u omisión). */
  async applyVisit(stopId: string, visit: ExecuteSessionVisit): Promise<void> {
    await this.db.mutate<CachedStop, true>(STOPS_STORE, stopId, (stop) =>
      stop ? { next: { ...stop, visit }, result: true } : undefined,
    );
  }

  /** Refleja en el snapshot la salida de una parada ya registrada. */
  async applyDeparture(stopId: string, departureTimestamp: string): Promise<void> {
    await this.db.mutate<CachedStop, true>(STOPS_STORE, stopId, (stop) =>
      stop?.visit
        ? { next: { ...stop, visit: { ...stop.visit, departureTimestamp } }, result: true }
        : undefined,
    );
  }

  /** Refleja en el snapshot un cambio de estado de la ejecución. */
  async applyExecutionStatus(
    executionId: string,
    status: string,
    startTime?: string | null,
  ): Promise<void> {
    await this.db.mutate<CachedExecution, true>(EXECUTIONS_STORE, executionId, (execution) =>
      execution
        ? {
            next: {
              ...execution,
              status,
              startTime: startTime !== undefined ? startTime : execution.startTime,
            },
            result: true,
          }
        : undefined,
    );
  }

  async clearRoute(executionId: string): Promise<void> {
    const stops = await this.getStopsForExecution(executionId);
    for (const stop of stops) {
      await this.db.delete(STOPS_STORE, stop.id);
    }
    await this.db.delete(EXECUTIONS_STORE, executionId);
  }

  private toSessionStop(cached: CachedStop): ExecuteSessionStop {
    const { executionId: _, ...stop } = cached;
    return stop;
  }
}
