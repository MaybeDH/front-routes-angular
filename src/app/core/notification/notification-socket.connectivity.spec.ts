import { vi } from 'vitest';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

/** Socket falso: guarda los handlers para poder dispararlos a mano. */
const handlers = new Map<string, (arg?: unknown) => void>();
const fakeSocket = {
  on: (event: string, handler: (arg?: unknown) => void) => {
    handlers.set(event, handler);
  },
  disconnect: () => undefined,
};

vi.mock('socket.io-client', () => ({
  io: () => fakeSocket,
}));

import { NotificationSocketService } from './notification-socket.service';
import { ConnectivityService } from '../offline/connectivity.service';
import { AuthStore } from '../../store/auth.store';
import { NotificationStore } from '../../store/notification.store';

class FakeConnectivity {
  readonly calls: string[] = [];
  reportReachable(): void {
    this.calls.push('reachable');
  }
  reportUnreachable(): void {
    this.calls.push('unreachable');
  }
}

const authStub = {
  accessToken: signal<string | null>('token-abc'),
  activeTenantId: signal<string | null>('tenant-1'),
};

const notificationStub = {
  prepend: () => undefined,
  applyReadEvent: () => undefined,
  setUnreadCount: () => undefined,
};

function setup(): { service: NotificationSocketService; conn: FakeConnectivity } {
  handlers.clear();
  const conn = new FakeConnectivity();
  TestBed.configureTestingModule({
    providers: [
      NotificationSocketService,
      { provide: ConnectivityService, useValue: conn },
      { provide: AuthStore, useValue: authStub },
      { provide: NotificationStore, useValue: notificationStub },
    ],
  });
  const service = TestBed.inject(NotificationSocketService);
  service.connect();
  return { service, conn };
}

/**
 * Esta es la señal PROACTIVA. Sin ella la deteccion llegaba un click tarde: la
 * primera escritura salia, moria, y recien ese fallo bloqueaba el boton.
 */
describe('NotificationSocketService → ConnectivityService', () => {
  it('el socket conectado reporta que hay servidor', () => {
    const { conn } = setup();

    handlers.get('connect')?.();

    expect(conn.calls).toEqual(['reachable']);
  });

  it('la caida del socket reporta que NO hay servidor, sin esperar un click', () => {
    const { conn } = setup();

    handlers.get('connect')?.();
    handlers.get('disconnect')?.();

    expect(conn.calls).toEqual(['reachable', 'unreachable']);
  });

  it('un connect_error tambien reporta que no hay servidor', () => {
    const { conn } = setup();

    handlers.get('connect_error')?.(new Error('ECONNREFUSED'));

    expect(conn.calls).toEqual(['unreachable']);
  });

  it('la reconexion vuelve a habilitar sin esperar el vencimiento', () => {
    const { conn } = setup();

    handlers.get('disconnect')?.();
    handlers.get('connect')?.();

    expect(conn.calls).toEqual(['unreachable', 'reachable']);
  });
});
