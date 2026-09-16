import {
  computed,
  DestroyRef,
  inject,
  Injectable,
  Signal,
  signal,
  untracked,
  WritableSignal,
} from '@angular/core';
import { io, Socket } from 'socket.io-client';
import { AuthStore } from '../../store/auth.store';
import { SocketConnectionStatus } from './socket.types';

/**
 * Generic Socket.io adapter.
 *
 * Responsibilities:
 *  - Manage the socket lifecycle (connect / disconnect / reconnect via socket.io internals)
 *  - Expose connection status as a Signal
 *  - Allow consumers to listen to server events as Signals via on<T>()
 *  - Allow consumers to emit events via emit()
 *
 * Design rules:
 *  - on<T>(event) is safe to call before connect() — the listener is registered lazily
 *    when the socket is created, so calling order does not matter
 *  - Each event maps to a single WritableSignal<T | null> that holds the latest value
 *    received for that event (no accumulation → no memory leak for high-frequency events)
 *  - Socket.io handles reconnection internally; we only track the visible status
 */
@Injectable({ providedIn: 'root' })
export class SocketService {
  private readonly destroyRef = inject(DestroyRef);
  private readonly authStore = inject(AuthStore);

  private socket: Socket | null = null;

  // One signal per event name — holds the latest payload (null until first message)
  private readonly _eventSignals = new Map<string, WritableSignal<unknown>>();
  // Guards against registering duplicate socket.on() listeners for the same event
  private readonly _registeredEvents = new Set<string>();

  // ── Public state ──────────────────────────────────────────────────────────
  private readonly _status = signal<SocketConnectionStatus>('offline');

  readonly status: Signal<SocketConnectionStatus> = this._status.asReadonly();
  readonly isConnected = computed(() => this._status() === 'connected');

  constructor() {
    this.destroyRef.onDestroy(() => this.disconnect());
  }

  // ── Public API ────────────────────────────────────────────────────────────

  /**
   * Opens the Socket.io connection authenticated with the current JWT.
   * Idempotent: ignored if already connecting or connected.
   */
  connect(url: string): void {
    const status = untracked(() => this._status());
    if (status === 'connecting' || status === 'connected') return;

    const token = untracked(() => this.authStore.accessToken());
    this._status.set('connecting');

    this.socket = io(url, {
      auth: { token: `Bearer ${token}` },
      transports: ['websocket'],
    });

    this.socket.on('connect', () => this._status.set('connected'));
    this.socket.on('disconnect', () => this._status.set('disconnected'));
    this.socket.on('connect_error', () => this._status.set('disconnected'));

    // Register listeners that were declared via on() before connect() was called
    this.registerPendingListeners();
  }

  /**
   * Returns a readonly Signal<T | null> that reflects the latest payload
   * received for the given event name.
   *
   * Safe to call before connect() — the socket.on() registration is deferred
   * until connect() is invoked.
   *
   * Usage:
   *   private readonly location = this.socketService.on<LocationUpdate>('locationUpdate');
   *   // In template: {{ location()?.latitude }}
   */
  on<T>(event: string): Signal<T | null> {
    if (!this._eventSignals.has(event)) {
      this._eventSignals.set(event, signal<T | null>(null));
    }

    const sig = this._eventSignals.get(event) as WritableSignal<T | null>;

    // If socket already exists and this event has not been registered yet, do it now
    if (this.socket && !this._registeredEvents.has(event)) {
      this._registeredEvents.add(event);
      this.socket.on(event, (data: T) => sig.set(data));
    }

    return sig.asReadonly();
  }

  /**
   * Emits an event to the server.
   * Logs a warning instead of throwing if the socket is not connected,
   * so call sites don't need try/catch for transient disconnections.
   */
  emit(event: string, data?: unknown): void {
    if (!this.socket || !untracked(() => this.isConnected())) {
      console.warn(`[SocketService] emit('${event}') ignored — not connected.`);
      return;
    }
    this.socket.emit(event, data);
  }

  /**
   * Closes the connection intentionally.
   * Status becomes 'offline' (socket.io will NOT attempt to reconnect).
   */
  disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
    this._registeredEvents.clear();
    this._status.set('offline');
  }

  // ── Private ───────────────────────────────────────────────────────────────

  /**
   * Iterates all signals declared via on() before connect() and registers
   * the corresponding socket.on() listeners now that the socket exists.
   */
  private registerPendingListeners(): void {
    if (!this.socket) return;

    this._eventSignals.forEach((sig, event) => {
      if (!this._registeredEvents.has(event)) {
        this._registeredEvents.add(event);
        this.socket!.on(event, (data: unknown) => {
          (sig as WritableSignal<unknown>).set(data);
        });
      }
    });
  }
}
