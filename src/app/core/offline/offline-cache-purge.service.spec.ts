import { TestBed } from '@angular/core/testing';
import { OfflineCachePurgeService } from './offline-cache-purge.service';
import { OfflineDbService } from '../services/offline-db.service';
import { ROUTES_OFFLINE_STORES } from './routes-offline-db.schema';

/** Doble del facade de IndexedDB: registra que stores se limpiaron. */
class FakeOfflineDb {
  readonly cleared: string[] = [];
  failOn: string | null = null;
  /** Con held=true ningun clear resuelve hasta llamar a release(). */
  held = false;
  private readonly pending: Array<() => void> = [];

  clear(store: string): Promise<void> {
    if (this.failOn === store) return Promise.reject(new Error('IndexedDB inaccesible'));
    this.cleared.push(store);
    // Cada clear necesita SU propio resolver: la purga los espera a todos, asi
    // que guardar uno solo dejaria a los demas colgados para siempre.
    if (this.held) return new Promise<void>((resolve) => this.pending.push(resolve));
    return Promise.resolve();
  }

  release(): void {
    this.pending.splice(0).forEach((resolve) => resolve());
  }
}

function setup(): { service: OfflineCachePurgeService; db: FakeOfflineDb } {
  const db = new FakeOfflineDb();
  TestBed.configureTestingModule({
    providers: [OfflineCachePurgeService, { provide: OfflineDbService, useValue: db }],
  });
  return { service: TestBed.inject(OfflineCachePurgeService), db };
}

describe('OfflineCachePurgeService', () => {
  it('limpia los tres stores atados al usuario', async () => {
    const { service, db } = setup();

    await service.purgeUserScoped();

    expect(db.cleared.sort()).toEqual(
      [
        ROUTES_OFFLINE_STORES.API_CACHE,
        ROUTES_OFFLINE_STORES.NOTIFICATIONS,
        ROUTES_OFFLINE_STORES.ROUTE_TODAY,
      ].sort(),
    );
  });

  // Exclusion deliberada, no olvido. Borrar el snapshot de ejecucion dejaria sin
  // ruta a un colaborador que este a mitad de camino sin señal, y los waypoints
  // son del tenant, no de la persona. Si alguien los agrega, este test avisa.
  it('NO toca el snapshot de ejecucion ni los waypoints', async () => {
    const { service, db } = setup();

    await service.purgeUserScoped();

    expect(db.cleared).not.toContain(ROUTES_OFFLINE_STORES.ROUTE_EXECUTIONS);
    expect(db.cleared).not.toContain(ROUTES_OFFLINE_STORES.STOPS);
    expect(db.cleared).not.toContain(ROUTES_OFFLINE_STORES.VISITS_LOG);
    expect(db.cleared).not.toContain(ROUTES_OFFLINE_STORES.WAYPOINTS);
  });

  // La garantia que sostiene el arreglo entero: quien recarga la pagina espera
  // esto. Si settled() resolviera antes de tiempo, window.location cortaria la
  // transaccion y el cache del usuario anterior sobreviviria al logout.
  it('settled() no resuelve hasta que la purga termina', async () => {
    const { service, db } = setup();
    db.held = true;

    let done = false;
    void service.purgeUserScoped();
    const waiting = service.settled().then(() => (done = true));

    // Varios turnos de microtareas: si settled() estuviera mal atado, para aca
    // ya habria resuelto.
    await Promise.resolve();
    await Promise.resolve();
    expect(done).toBe(false);

    db.release();
    await waiting;
    expect(done).toBe(true);
  });

  it('settled() sin purga previa resuelve de inmediato', async () => {
    const { service } = setup();

    await expect(service.settled()).resolves.toBeUndefined();
  });

  // Un cache que no se deja borrar no puede bloquear un cierre de sesion: la
  // sesion tiene que terminar igual.
  it('un store que falla no rechaza la purga ni frena a los demas', async () => {
    const { service, db } = setup();
    db.failOn = ROUTES_OFFLINE_STORES.API_CACHE;

    await expect(service.purgeUserScoped()).resolves.toBeUndefined();
    expect(db.cleared).toContain(ROUTES_OFFLINE_STORES.NOTIFICATIONS);
    expect(db.cleared).toContain(ROUTES_OFFLINE_STORES.ROUTE_TODAY);
  });
});
