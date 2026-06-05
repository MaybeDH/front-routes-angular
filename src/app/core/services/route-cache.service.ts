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
  status: string;
  templateName: string | null;
  startTime: string | null;
  totalStops: number;
}

interface CachedStop extends ExecuteSessionStop {
  executionId: string;
}

@Injectable({ providedIn: 'root' })
export class RouteCacheService {
  private readonly db = inject(OfflineDbService);

  async saveRouteSnapshot(session: ExecuteSession): Promise<void> {
    const execution: CachedExecution = {
      id: session.id,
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

  async getRouteSnapshot(executionId: string): Promise<ExecuteSession | undefined> {
    const execution = await this.db.get<CachedExecution>(EXECUTIONS_STORE, executionId);
    if (!execution) return undefined;

    const stops = await this.getStopsForExecution(executionId);

    return {
      id: execution.id,
      status: execution.status,
      templateName: execution.templateName,
      startTime: execution.startTime,
      totalStops: execution.totalStops,
      stops: stops.map(this.toSessionStop),
    };
  }

  async getStopsForExecution(executionId: string): Promise<CachedStop[]> {
    return this.db.getAllByIndex<CachedStop>(STOPS_STORE, 'executionId', executionId);
  }

  async updateStopStatus(stopId: string, status: string): Promise<void> {
    const stop = await this.db.get<CachedStop>(STOPS_STORE, stopId);
    if (!stop) return;

    if (stop.visit) {
      stop.visit = { ...stop.visit, status: status as ExecuteSessionVisit['status'] };
    }

    await this.db.put(STOPS_STORE, stop);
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
