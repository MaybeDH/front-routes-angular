import {
  HttpErrorResponse,
  HttpHandlerFn,
  HttpRequest,
  HttpResponse,
} from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of, throwError } from 'rxjs';
import { connectivityInterceptor } from './connectivity.interceptor';
import { ConnectivityService } from '../offline/connectivity.service';

class FakeConnectivity {
  readonly calls: string[] = [];
  reportReachable(): void {
    this.calls.push('reachable');
  }
  reportUnreachable(): void {
    this.calls.push('unreachable');
  }
}

const REQ = new HttpRequest('GET', '/api/routes');

function run(next: HttpHandlerFn): { result: Promise<unknown>; conn: FakeConnectivity } {
  const conn = new FakeConnectivity();
  TestBed.configureTestingModule({
    providers: [{ provide: ConnectivityService, useValue: conn }],
  });
  const result = TestBed.runInInjectionContext(() =>
    firstValueFrom(connectivityInterceptor(REQ, next)),
  );
  return { result, conn };
}

describe('connectivityInterceptor', () => {
  it('una respuesta del servidor reporta que se llega', async () => {
    const { result, conn } = run(() => of(new HttpResponse({ status: 200, body: {} })));

    await result;

    expect(conn.calls).toEqual(['reachable']);
  });

  // status 0 es el unico que prueba que no hubo servidor del otro lado.
  it('status 0 reporta que NO se llega', async () => {
    const { result, conn } = run(() =>
      throwError(() => new HttpErrorResponse({ status: 0, url: '/api/routes' })),
    );

    await expect(result).rejects.toBeInstanceOf(HttpErrorResponse);
    expect(conn.calls).toEqual(['unreachable']);
  });

  // Un 500 significa que el servidor contesto: la red anda, el backend no. Si
  // lo tratasemos como falta de conexion, bloquearíamos escrituras que en
  // realidad podrian salir.
  it('un 500 reporta que SI se llega', async () => {
    const { result, conn } = run(() =>
      throwError(() => new HttpErrorResponse({ status: 500, url: '/api/routes' })),
    );

    await expect(result).rejects.toBeInstanceOf(HttpErrorResponse);
    expect(conn.calls).toEqual(['reachable']);
  });

  it('un 401 tambien prueba que se llega', async () => {
    const { result, conn } = run(() =>
      throwError(() => new HttpErrorResponse({ status: 401, url: '/api/routes' })),
    );

    await expect(result).rejects.toBeInstanceOf(HttpErrorResponse);
    expect(conn.calls).toEqual(['reachable']);
  });

  it('no altera el error: lo vuelve a lanzar tal cual', async () => {
    const original = new HttpErrorResponse({ status: 0 });
    const { result } = run(() => throwError(() => original));

    await expect(result).rejects.toBe(original);
  });
});
