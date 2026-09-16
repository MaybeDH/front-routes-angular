import { TestBed } from '@angular/core/testing';
import { VisitQueueRepository } from './visit-queue.repository';
import { RoutesAppDbService } from './routes-app-db.service';
import { QUEUE_CLAIM_LEASE_MS } from './routes-app-db.schema';
import type { ArrivalQueueItem, QueueItem } from './visit-queue.types';

/**
 * Doble del gateway. `mutate` lee y escribe SIN ceder el turno en el medio,
 * que es exactamente la garantia que da una transaccion readwrite de IndexedDB
 * y la unica razon por la que un claim puede ser exclusivo.
 */
class FakeGateway {
  readonly rows = new Map<string, QueueItem>();

  put<T>(_store: string, item: T): Promise<T> {
    this.rows.set((item as unknown as QueueItem).queueId, item as unknown as QueueItem);
    return Promise.resolve(item);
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

function item(queueId: string, overrides: Partial<ArrivalQueueItem> = {}): ArrivalQueueItem {
  return {
    queueId,
    type: 'arrival',
    status: 'pending',
    retryCount: 0,
    createdAt: '2026-09-06T10:00:00.000Z',
    userId: 'user-a',
    tenantId: 'tenant-1',
    payload: {
      localId: `local-${queueId}`,
      status: 'completed',
      arrivalTimestamp: '2026-09-06T10:00:00.000Z',
      waypointId: 'w1',
      executionId: 'exec-1',
      executionStopId: `stop-${queueId}`,
    },
    ...overrides,
  };
}

function setup(): { repo: VisitQueueRepository; gateway: FakeGateway } {
  const gateway = new FakeGateway();
  TestBed.configureTestingModule({
    providers: [VisitQueueRepository, { provide: RoutesAppDbService, useValue: { gateway } }],
  });
  return { repo: TestBed.inject(VisitQueueRepository), gateway };
}

describe('VisitQueueRepository — claim', () => {
  // EL CASO QUE MOTIVA TODO: la app y el service worker se despiertan con la
  // MISMA conexion que vuelve y recorren la MISMA base. Sin exclusion los dos
  // leian 'pending', los dos escribian 'sending', y la visita se enviaba dos
  // veces.
  it('solo un tomador gana cuando dos compiten por el mismo item', async () => {
    const { repo, gateway } = setup();
    await gateway.put('visit-queue', item('q1'));

    const [app, worker] = await Promise.all([repo.claim('q1', 'app'), repo.claim('q1', 'sw')]);

    const winners = [app, worker].filter(Boolean);
    expect(winners).toHaveLength(1);
    expect(gateway.rows.get('q1')!.status).toBe('sending');
  });

  it('el claim deja marcada la vigencia y el tomador', async () => {
    const { repo, gateway } = setup();
    await gateway.put('visit-queue', item('q1'));
    const now = 1_000_000;

    await repo.claim('q1', 'app', now);

    const stored = gateway.rows.get('q1')!;
    expect(stored.leaseUntil).toBe(now + QUEUE_CLAIM_LEASE_MS);
    expect(stored.claimedBy).toBe('app');
  });

  it('no se puede tomar un item ya terminal', async () => {
    const { repo, gateway } = setup();
    await gateway.put('visit-queue', item('q1', { status: 'done' }));

    expect(await repo.claim('q1', 'app')).toBeUndefined();
  });

  it('no se puede robar un claim todavia vigente', async () => {
    const { repo, gateway } = setup();
    const now = 1_000_000;
    await gateway.put(
      'visit-queue',
      item('q1', { status: 'sending', leaseUntil: now + 30_000, claimedBy: 'sw' }),
    );

    expect(await repo.claim('q1', 'app', now)).toBeUndefined();
  });
});

describe('VisitQueueRepository — recuperacion de `sending`', () => {
  // EL CASO QUE MOTIVA TODO: si la pestaña o el worker morian durante el envio,
  // el registro quedaba en 'sending' para siempre. No lo devolvia la busqueda de
  // pendientes ni la de fallidos: no lo devolvia NADA, y encima seguia contando
  // en el badge que se supone que baja a cero.
  it('un claim vencido vuelve a estar disponible', async () => {
    const { repo, gateway } = setup();
    const now = 1_000_000;
    await gateway.put(
      'visit-queue',
      item('q1', { status: 'sending', leaseUntil: now - 1, claimedBy: 'sw' }),
    );

    const claimable = await repo.getClaimable(now);

    expect(claimable.map((i) => i.queueId)).toEqual(['q1']);
    expect(await repo.claim('q1', 'app', now)).toBeDefined();
  });

  it('un `sending` sin vigencia registrada se considera abandonado', async () => {
    const { repo, gateway } = setup();
    await gateway.put('visit-queue', item('q1', { status: 'sending' }));

    expect(await repo.getClaimable(1_000_000)).toHaveLength(1);
  });

  it('un claim vigente no aparece como disponible', async () => {
    const { repo, gateway } = setup();
    const now = 1_000_000;
    await gateway.put('visit-queue', item('q1', { status: 'sending', leaseUntil: now + 5_000 }));

    expect(await repo.getClaimable(now)).toHaveLength(0);
  });

  it('devuelve lo disponible en orden FIFO', async () => {
    const { repo, gateway } = setup();
    await gateway.put('visit-queue', item('nuevo', { createdAt: '2026-09-06T12:00:00.000Z' }));
    await gateway.put('visit-queue', item('viejo', { createdAt: '2026-09-06T08:00:00.000Z' }));

    const claimable = await repo.getClaimable();

    expect(claimable.map((i) => i.queueId)).toEqual(['viejo', 'nuevo']);
  });
});

describe('VisitQueueRepository — settle', () => {
  it('salir de `sending` borra la vigencia y el tomador', async () => {
    const { repo, gateway } = setup();
    await gateway.put(
      'visit-queue',
      item('q1', { status: 'sending', leaseUntil: Date.now() + 10_000, claimedBy: 'app' }),
    );

    await repo.settle('q1', 'done');

    const stored = gateway.rows.get('q1')!;
    expect(stored.status).toBe('done');
    expect(stored.leaseUntil).toBeUndefined();
    expect(stored.claimedBy).toBeUndefined();
  });

  it('settle sobre un item inexistente no rompe', async () => {
    const { repo } = setup();
    await expect(repo.settle('fantasma', 'done')).resolves.toBeUndefined();
  });
});
