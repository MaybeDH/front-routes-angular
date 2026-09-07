import {
  deriveQueueCounts,
  deriveStopSyncStatuses,
  hasUnsyncedWorkFor,
  resolveDependency,
} from './visit-queue-derivation';
import type {
  ArrivalQueueItem,
  DepartureQueueItem,
  ItemStatus,
  QueueItem,
  RouteStatusQueueItem,
} from './visit-queue.types';

function arrival(
  localId: string,
  status: ItemStatus,
  overrides: { executionId?: string; executionStopId?: string } = {},
): ArrivalQueueItem {
  return {
    queueId: `q-${localId}`,
    type: 'arrival',
    status,
    retryCount: 0,
    createdAt: '2026-09-06T10:00:00.000Z',
    userId: 'user-a',
    tenantId: 'tenant-1',
    payload: {
      localId,
      status: 'completed',
      arrivalTimestamp: '2026-09-06T10:00:00.000Z',
      waypointId: 'w1',
      executionId: overrides.executionId ?? 'exec-1',
      executionStopId: overrides.executionStopId ?? 'stop-1',
    },
  };
}

function departure(visitLocalId: string, status: ItemStatus): DepartureQueueItem {
  return {
    queueId: `q-dep-${visitLocalId}`,
    type: 'departure',
    status,
    retryCount: 0,
    createdAt: '2026-09-06T10:05:00.000Z',
    userId: 'user-a',
    tenantId: 'tenant-1',
    visitLocalId,
    payload: { departureTimestamp: '2026-09-06T10:05:00.000Z' },
  };
}

function routeStatus(executionId: string, status: ItemStatus): RouteStatusQueueItem {
  return {
    queueId: `q-rs-${executionId}`,
    type: 'route-status',
    status,
    retryCount: 0,
    createdAt: '2026-09-06T11:00:00.000Z',
    userId: 'user-a',
    tenantId: 'tenant-1',
    routeExecutionId: executionId,
    payload: { status: 'completed' },
  };
}

describe('resolveDependency', () => {
  // EL CASO QUE MOTIVA TODO: FIFO decide el ORDEN, no que pasa con la segunda
  // cuando la primera falla. El bucle seguia igual, la salida salia contra una
  // visita que el servidor nunca habia creado, cobraba 404, y ese 404 quedaba
  // clasificado como error de cliente no reintentable: dos registros rotos en
  // vez de uno recuperable.
  it('bloquea la salida cuando su llegada fallo terminalmente', () => {
    const items: QueueItem[] = [arrival('v1', 'error'), departure('v1', 'pending')];
    expect(resolveDependency(items[1], items)).toBe('blocked');
  });

  it('hace esperar a la salida mientras su llegada sigue pendiente', () => {
    const items: QueueItem[] = [arrival('v1', 'pending'), departure('v1', 'pending')];
    expect(resolveDependency(items[1], items)).toBe('wait');
  });

  it('hace esperar a la salida mientras su llegada se esta enviando', () => {
    const items: QueueItem[] = [arrival('v1', 'sending'), departure('v1', 'pending')];
    expect(resolveDependency(items[1], items)).toBe('wait');
  });

  it('libera la salida en cuanto la llegada quedo confirmada', () => {
    const items: QueueItem[] = [arrival('v1', 'done'), departure('v1', 'pending')];
    expect(resolveDependency(items[1], items)).toBe('ready');
  });

  it('una salida sin llegada en la cola sale sola: la llegada se envio online', () => {
    const items: QueueItem[] = [departure('v-huerfana', 'pending')];
    expect(resolveDependency(items[0], items)).toBe('ready');
  });

  it('una llegada no depende de nadie', () => {
    const items: QueueItem[] = [arrival('v1', 'pending')];
    expect(resolveDependency(items[0], items)).toBe('ready');
  });

  it('la salida no se contagia de OTRA llegada fallida', () => {
    const items: QueueItem[] = [
      arrival('v-rota', 'error'),
      arrival('v1', 'done'),
      departure('v1', 'pending'),
    ];
    expect(resolveDependency(items[2], items)).toBe('ready');
  });
});

describe('deriveQueueCounts', () => {
  it('cuenta como pendiente todo lo que no es terminal', () => {
    const items: QueueItem[] = [
      arrival('v1', 'pending'),
      arrival('v2', 'sending'),
      arrival('v3', 'done'),
    ];
    expect(deriveQueueCounts(items).pendingCount).toBe(2);
  });

  it('un item bloqueado no infla el pendiente: ya no se va a mover solo', () => {
    const items: QueueItem[] = [arrival('v1', 'error'), departure('v1', 'blocked')];
    expect(deriveQueueCounts(items)).toEqual({ pendingCount: 0, failedCount: 2 });
  });
});

describe('deriveStopSyncStatuses', () => {
  it('una salida bloqueada marca su parada como fallida', () => {
    const items: QueueItem[] = [arrival('v1', 'error'), departure('v1', 'blocked')];
    expect(deriveStopSyncStatuses(items).get('stop-1')).toBe('error');
  });

  it('ignora las paradas ya sincronizadas', () => {
    const items: QueueItem[] = [arrival('v1', 'done')];
    expect(deriveStopSyncStatuses(items).size).toBe(0);
  });
});

describe('hasUnsyncedWorkFor', () => {
  // Sin esto, recargar al volver la señal pisaba el snapshot local con la
  // version del servidor, que todavia no conoce lo encolado.
  it('detecta una llegada sin confirmar de esa ejecucion', () => {
    expect(hasUnsyncedWorkFor([arrival('v1', 'pending')], 'exec-1')).toBe(true);
  });

  it('detecta una salida sin confirmar via la llegada de esa ejecucion', () => {
    const items: QueueItem[] = [arrival('v1', 'done'), departure('v1', 'pending')];
    expect(hasUnsyncedWorkFor(items, 'exec-1')).toBe(true);
  });

  it('detecta un cambio de estado de ruta sin confirmar', () => {
    expect(hasUnsyncedWorkFor([routeStatus('exec-1', 'pending')], 'exec-1')).toBe(true);
  });

  it('no ve trabajo pendiente cuando ya se sincronizo todo', () => {
    const items: QueueItem[] = [arrival('v1', 'done'), departure('v1', 'done')];
    expect(hasUnsyncedWorkFor(items, 'exec-1')).toBe(false);
  });

  it('no confunde el trabajo pendiente de OTRA ejecucion', () => {
    const items: QueueItem[] = [arrival('v9', 'pending', { executionId: 'exec-9' })];
    expect(hasUnsyncedWorkFor(items, 'exec-1')).toBe(false);
  });
});
