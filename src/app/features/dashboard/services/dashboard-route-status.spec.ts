import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { DashboarService } from './dashboard.service';
import { DashboardApiService } from './dashboard-api.service';
import { RouteExecutionService } from '../../routes/services/route-execution.service';
import { VisitQueueService } from '../../../core/services/visit-queue.service';
import { RouteTodayCacheService } from '../../../core/services/route-today-cache.service';
import { AuthStore } from '../../../store/auth.store';

class FakeVisitQueue {
  readonly enqueued: Array<{ id: string; status: string }> = [];
  failPersistence = false;

  enqueueRouteStatus(routeExecutionId: string, status: string): Promise<void> {
    if (this.failPersistence) return Promise.reject(new Error('IndexedDB inaccesible'));
    this.enqueued.push({ id: routeExecutionId, status });
    return Promise.resolve();
  }
}

function setup(changeStatusResult: 'ok' | HttpErrorResponse) {
  const queue = new FakeVisitQueue();
  const routeService = {
    changeStatus: () =>
      changeStatusResult === 'ok' ? of({ data: {} }) : throwError(() => changeStatusResult),
  };

  TestBed.configureTestingModule({
    providers: [
      DashboarService,
      { provide: RouteExecutionService, useValue: routeService },
      { provide: DashboardApiService, useValue: {} },
      { provide: VisitQueueService, useValue: queue },
      { provide: RouteTodayCacheService, useValue: {} },
      {
        provide: AuthStore,
        useValue: { activeTenantId: () => 'tenant-1' } as unknown as AuthStore,
      },
    ],
  });

  return { service: TestBed.inject(DashboarService), queue };
}

describe('DashboarService.changeRouteStatus', () => {
  it('emite y no encola cuando el servidor acepta', async () => {
    const { service, queue } = setup('ok');

    await new Promise<void>((resolve, reject) => {
      service.changeRouteStatus('exec-1', 'in_progress').subscribe({
        next: () => resolve(),
        error: reject,
      });
    });

    expect(queue.enqueued).toEqual([]);
  });

  it('encola y emite cuando no se llego al servidor', async () => {
    const { service, queue } = setup(new HttpErrorResponse({ status: 0 }));

    await new Promise<void>((resolve, reject) => {
      service.changeRouteStatus('exec-1', 'in_progress').subscribe({
        next: () => resolve(),
        error: reject,
      });
    });

    expect(queue.enqueued).toEqual([{ id: 'exec-1', status: 'in_progress' }]);
  });

  // EL CASO QUE MOTIVA TODO: cualquier error caia en la cola y devolvia EMPTY.
  // Un 403 quedaba encolado como si fuera falta de señal —y despues archivado
  // como error terminal invisible— mientras el llamador no recibia ni valor ni
  // error, asi que su spinner no se apagaba nunca.
  it.each([400, 401, 403, 404, 409])('propaga el %i sin encolarlo', async (status) => {
    const { service, queue } = setup(new HttpErrorResponse({ status }));

    const outcome = await new Promise<string>((resolve) => {
      service.changeRouteStatus('exec-1', 'in_progress').subscribe({
        next: () => resolve('next'),
        error: () => resolve('error'),
        complete: () => resolve('complete-sin-emitir'),
      });
    });

    expect(outcome).toBe('error');
    expect(queue.enqueued).toEqual([]);
  });

  it('propaga el fallo si el guardado local tampoco funciona', async () => {
    const { service, queue } = setup(new HttpErrorResponse({ status: 0 }));
    queue.failPersistence = true;

    const outcome = await new Promise<string>((resolve) => {
      service.changeRouteStatus('exec-1', 'in_progress').subscribe({
        next: () => resolve('next'),
        error: () => resolve('error'),
      });
    });

    expect(outcome).toBe('error');
  });
});
