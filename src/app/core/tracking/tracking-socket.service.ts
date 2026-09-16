import { DestroyRef, inject, Injectable, Signal } from '@angular/core';
import { SocketService } from '../socket/socket.service';
import {
  LocationUpdate,
  SocketConnectionStatus,
  TrackingLocationPayload,
  VisitArrivedEvent,
  VisitDepartedEvent,
} from '../socket/socket.types';
import { environment } from '../../../environments/environment';

/**
 * Domain service for real-time GPS tracking.
 *
 * Wraps SocketService with the specific events defined in TrackingWsGateway:
 *  - emit  → joinExecution | leaveExecution | trackingLocation
 *  - listen → locationUpdate
 *
 * Usage (e.g. in a route-execution component):
 *
 *   trackingService.connect();
 *   trackingService.joinExecution(executionId);
 *
 *   // In template (reactive, no subscription needed):
 *   {{ trackingService.locationUpdate()?.latitude }}
 *
 *   // On destroy / route change:
 *   trackingService.leaveExecution(executionId);
 *   trackingService.disconnect();
 */
@Injectable({ providedIn: 'root' })
export class TrackingSocketService {
  private readonly socketService = inject(SocketService);
  private readonly destroyRef = inject(DestroyRef);

  // ── Public state ──────────────────────────────────────────────────────────

  /** Mirrors the underlying socket connection status. */
  readonly status: Signal<SocketConnectionStatus> = this.socketService.status;

  /** True only when the socket handshake has completed successfully. */
  readonly isConnected = this.socketService.isConnected;

  /**
   * Latest location broadcast received from the server for the joined execution.
   * Null until the first locationUpdate event arrives.
   *
   * Declared here (before connect) — SocketService defers the socket.on()
   * registration until connect() is called, so ordering is safe.
   */
  readonly locationUpdate: Signal<LocationUpdate | null> =
    this.socketService.on<LocationUpdate>('locationUpdate');

  /** Latest visitArrived broadcast — emitted by the backend when a driver registers arrival. */
  readonly visitArrived: Signal<VisitArrivedEvent | null> =
    this.socketService.on<VisitArrivedEvent>('visitArrived');

  /** Latest visitDeparted broadcast — emitted by the backend when a driver registers departure. */
  readonly visitDeparted: Signal<VisitDepartedEvent | null> =
    this.socketService.on<VisitDepartedEvent>('visitDeparted');

  // ── Internal state ────────────────────────────────────────────────────────

  private currentExecutionId: string | null = null;

  constructor() {
    // Clean up the current room when the service is destroyed (e.g. app shutdown)
    this.destroyRef.onDestroy(() => this.leaveCurrentExecution());
  }

  // ── Public API ────────────────────────────────────────────────────────────

  /**
   * Connects to the Socket.io server using the configured ws URL.
   * Idempotent — safe to call multiple times.
   */
  connect(): void {
    this.socketService.connect(environment.wsUrl);
  }

  /** Closes the connection and clears the current execution room. */
  disconnect(): void {
    this.leaveCurrentExecution();
    this.socketService.disconnect();
  }

  /**
   * Subscribes to location updates for the given execution.
   * Automatically leaves the previous execution room if one is active.
   */
  joinExecution(executionId: string): void {
    if (this.currentExecutionId && this.currentExecutionId !== executionId) {
      this.leaveCurrentExecution();
    }
    this.currentExecutionId = executionId;
    this.socketService.emit('joinExecution', { executionId });
  }

  /** Unsubscribes from location updates for the given execution. */
  leaveExecution(executionId: string): void {
    this.socketService.emit('leaveExecution', { executionId });
    if (this.currentExecutionId === executionId) {
      this.currentExecutionId = null;
    }
  }

  /**
   * Broadcasts the current GPS position to all clients in the execution room.
   * Only meaningful when the device is the active driver for the execution.
   */
  sendLocation(payload: TrackingLocationPayload): void {
    this.socketService.emit('trackingLocation', payload);
  }

  // ── Private ───────────────────────────────────────────────────────────────

  private leaveCurrentExecution(): void {
    if (this.currentExecutionId) {
      this.leaveExecution(this.currentExecutionId);
    }
  }
}
