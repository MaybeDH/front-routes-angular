import { DestroyRef, effect, inject, Injectable, signal } from '@angular/core';
import { io, Socket } from 'socket.io-client';
import { environment } from '../../../environments/environment';
import { AuthStore } from '../../store/auth.store';
import { NotificationStore } from '../../store/notification.store';
import {
  NotificationConnectionStatus,
  NotificationNewPayload,
  NotificationReadPayload,
  NotificationUnreadCountPayload,
} from './notification-socket.types';

@Injectable({ providedIn: 'root' })
export class NotificationSocketService {
  private readonly authStore = inject(AuthStore);
  private readonly notificationStore = inject(NotificationStore);
  private readonly destroyRef = inject(DestroyRef);

  private socket: Socket | null = null;

  private readonly _status = signal<NotificationConnectionStatus>('offline');
  readonly status = this._status.asReadonly();

  constructor() {
    this.destroyRef.onDestroy(() => this.disconnect());

    effect(() => {
      const hasToken = !!this.authStore.accessToken();
      if (!hasToken) this.disconnect();
    });
  }

  connect(): void {
    if (this._status() === 'connecting' || this._status() === 'connected') return;

    const token = this.authStore.accessToken();
    const tenantId = this.authStore.activeTenantId();

    if (!token || !tenantId) {
      return;
    }

    this._status.set('connecting');

    this.socket = io(`${environment.wsUrl}/notifications`, {
      auth: {
        token: `Bearer ${token}`,
        tenantId,
      },
      transports: ['websocket'],
    });

    this.bindLifecycle();
    this.bindDomainEvents();
  }

  disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
    this._status.set('offline');
  }

  private bindLifecycle(): void {
    if (!this.socket) return;

    this.socket.on('connect', () => this._status.set('connected'));
    this.socket.on('disconnect', () => this._status.set('disconnected'));
    this.socket.on('connect_error', (err: Error) => {
      this._status.set('disconnected');
      console.warn('[NotificationSocket] connect_error', err.message);
    });
  }

  private bindDomainEvents(): void {
    if (!this.socket) return;

    this.socket.on('notification:new', (payload: NotificationNewPayload) => {
      this.notificationStore.prepend(payload);
    });

    this.socket.on('notification:read', (payload: NotificationReadPayload) => {
      this.notificationStore.applyReadEvent(payload.id, payload.readAt);
    });

    this.socket.on(
      'notification:unread-count',
      (payload: NotificationUnreadCountPayload) => {
        this.notificationStore.setUnreadCount(payload.count);
      },
    );
  }
}
