import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { VisitQueueSyncService } from './visit-queue-sync.service';
import { VisitQueueRepository } from './visit-queue.repository';
import { RoutesAppDbService } from './routes-app-db.service';
import { VisitItemSender } from './visit-item-sender';
import { BackgroundSyncRegistrar } from './background-sync-registrar';
import { ConnectivityService } from './connectivity.service';
import { AuthStore } from '../../store/auth.store';
import type { ArrivalQueueItem, DepartureQueueItem, QueueItem } from './visit-queue.types';

class FakeGateway {
  readonly rows = new Map<string, QueueItem>();

  put<T>(_store: string, row: T): Promise<T> {
    this.rows.set((row as unknown as QueueItem).queueId, row as unknown as QueueItem);
    return Promise.resolve(row);
  }

  getAll<T>(): Promise<T[]> {
    return Promise.resolve([...this.rows.values()] as unknown as T[]);
  }

  mutate<T, R>(
    _store: string,
    key: string,
    apply: (current: T | undefined) => { next: T; result: R } | undefined,
  ): Promise<R | undefined> {
    const decision = apply(this.rows.get(key) as T | undefined);
    if (!decision) return Promise.resolve(undefined);
    this.rows.set(key, decision.next as unknown as QueueItem);
    return Promise.resolve(decision.result);
  }
}

class FakeSender {
  readonly sent: string[] = [];
  failWith = new Map<string, unknown>();

  send(item: QueueItem): Promise<void> {
    this.sent.push(item.queueId);
    const failure = this.failWith.get(item.queueId);
    if (failure) return Promise.reject(failure);
    return Promise.resolve();
  }
}

function arrival(queueId: string, localId: string, userId = 'user-a'): ArrivalQueueItem {
  return {
    queueId,
    type: 'arrival',
    status: 'pending',
    retryCount: 0,
    createdAt: '2026-09-06T10:00:00.000Z',
    userId,
    tenantId: 'tenant-1',
    payload: {
      localId,
      status: 'completed',
      arrivalTimestamp: '2026-09-06T10:00:00.000Z',
      waypointId: 'w1',
      executionId: 'exec-1',
      executionStopId: `stop-${localId}`,
    },
  };
}

function departure(queueId: string, visitLocalId: string, userId = 'user-a'): DepartureQueueItem {
  return {
    queueId,
    type: 'departure',
    status: 'pending',
    retryCount: 0,
    createdAt: '2026-09-06T10:05:00.000Z',
    userId,
    tenantId: 'tenant-1',
    visitLocalId,
    payload: { departureTimestamp: '2026-09-06T10:05:00.000Z' },
  };
}

function setup(activeUserId: string | null = 'user-a') {
  const gateway = new FakeGateway();
  const sender = new FakeSender();
  const online = signal(false); // arranca offline: el flush del constructor no hace nada

  TestBed.configureTestingModule({
    providers: [
      VisitQueueSyncService,
      VisitQueueRepository,
      { provide: RoutesAppDbService, useValue: { gateway } },
      { provide: VisitItemSender, useValue: sender },
      { provide: BackgroundSyncRegistrar, useValue: { register: () => Promise.resolve() } },
      { provide: ConnectivityService, useValue: { isOnline: online } },
      {
        provide: AuthStore,
        useValue: {
          activeAccountId: () => activeUserId,
          activeTenantId: () => 'tenant-1',
        } as unknown as AuthStore,
      },
    ],
  });

  const service = TestBed.inject(VisitQueueSyncService);
  return { service, gateway, sender, online };
}

describe('VisitQueueSyncService — causalidad llegada → salida', () => {
  // EL CASO QUE MOTIVA TODO: el bucle FIFO seguia despues de un fallo. La
  // salida salia contra una visita inexistente, cobraba 404, y ese 404 la
  // dejaba terminalmente rota. Un problema recuperable se convertia en dos.
  it('no envia la salida cuando su llegada acaba de fallar con 4xx', async () => {
    const { service, gateway, sender, online } = setup();
    await gateway.put('visit-queue', arrival('q-arr', 'v1'));
    await gateway.put('visit-queue', departure('q-dep', 'v1'));
    sender.failWith.set('q-arr', new HttpErrorResponse({ status: 422 }));
    online.set(true);

    await service.flush();

    expect(sender.sent).toEqual(['q-arr']);
    expect(gateway.rows.get('q-arr')!.status).toBe('error');
    expect(gateway.rows.get('q-dep')!.status).toBe('blocked');
  });

  it('envia la salida despues de que la llegada quedo confirmada', async () => {
    const { service, gateway, sender, online } = setup();
    await gateway.put('visit-queue', arrival('q-arr', 'v1'));
    await gateway.put('visit-queue', departure('q-dep', 'v1'));
    online.set(true);

    await service.flush();

    expect(sender.sent).toEqual(['q-arr', 'q-dep']);
    expect(gateway.rows.get('q-dep')!.status).toBe('done');
  });

  it('la salida espera sin gastar reintentos si su llegada sigue pendiente', async () => {
    const { service, gateway, sender, online } = setup();
    // La llegada falla por red: vuelve a 'pending' con un reintento consumido.
    await gateway.put('visit-queue', arrival('q-arr', 'v1'));
    await gateway.put('visit-queue', departure('q-dep', 'v1'));
    sender.failWith.set('q-arr', new HttpErrorResponse({ status: 0 }));
    online.set(true);

    await service.flush();

    expect(sender.sent).toEqual(['q-arr']);
    const dep = gateway.rows.get('q-dep')!;
    expect(dep.status).toBe('pending');
    expect(dep.retryCount).toBe(0);
  });
});

describe('VisitQueueSyncService — propiedad de la cola', () => {
  // EL CASO QUE MOTIVA TODO: los items no guardaban de quien eran, asi que se
  // enviaban con la identidad que estuviera activa al volver la señal. En un
  // equipo compartido de campo eso le adjudica las visitas de un colaborador a
  // la cuenta del siguiente.
  it('no envia trabajo de otro usuario', async () => {
    const { service, gateway, sender, online } = setup('user-b');
    await gateway.put('visit-queue', arrival('q-de-a', 'v1', 'user-a'));
    online.set(true);

    await service.flush();

    expect(sender.sent).toEqual([]);
    expect(gateway.rows.get('q-de-a')!.status).toBe('pending');
  });

  it('lo envia en cuanto su dueño vuelve a estar activo', async () => {
    const { service, gateway, sender, online } = setup('user-a');
    await gateway.put('visit-queue', arrival('q-de-a', 'v1', 'user-a'));
    online.set(true);

    await service.flush();

    expect(sender.sent).toEqual(['q-de-a']);
  });
});

describe('VisitQueueSyncService — conectividad', () => {
  // La UI ya usaba alcance real al servidor, pero el flush seguia preguntandole
  // a navigator.onLine, que dice "hay interfaz de red", no "llego al servidor".
  it('no intenta enviar cuando el servidor no es alcanzable', async () => {
    const { service, gateway, sender, online } = setup();
    await gateway.put('visit-queue', arrival('q1', 'v1'));
    online.set(false);

    await service.flush();

    expect(sender.sent).toEqual([]);
  });
});

describe('VisitQueueSyncService — reintento manual', () => {
  it('reintentar devuelve al ruedo tanto lo fallido como lo bloqueado', async () => {
    const { service, gateway, sender, online } = setup();
    await gateway.put('visit-queue', { ...arrival('q-arr', 'v1'), status: 'error', retryCount: 3 });
    await gateway.put('visit-queue', { ...departure('q-dep', 'v1'), status: 'blocked' });
    online.set(true);

    await service.retryFailed();

    expect(sender.sent).toEqual(['q-arr', 'q-dep']);
    expect(gateway.rows.get('q-arr')!.status).toBe('done');
    expect(gateway.rows.get('q-dep')!.status).toBe('done');
  });
});

describe('VisitQueueSyncService — trabajo sin sincronizar', () => {
  it('reporta trabajo pendiente de la ejecucion', async () => {
    const { service, gateway } = setup();
    await gateway.put('visit-queue', arrival('q1', 'v1'));

    expect(await service.hasUnsyncedWorkFor('exec-1')).toBe(true);
    expect(await service.hasUnsyncedWorkFor('exec-otra')).toBe(false);
  });

  it('deja de reportarlo una vez enviado', async () => {
    const { service, gateway, online } = setup();
    await gateway.put('visit-queue', arrival('q1', 'v1'));
    online.set(true);

    await service.flush();

    expect(await service.hasUnsyncedWorkFor('exec-1')).toBe(false);
  });
});
