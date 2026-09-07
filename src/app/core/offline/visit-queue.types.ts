import {
  CreateVisitDto,
  RegisterDepartureDto,
} from '../../features/routes/models/visit/visit.model';

// The service worker (src/sw-additions/visit-queue-sync.js) builds queue items with this
// exact same shape in plain JS, since it can't import this file. Keep both in sync by hand.

/**
 * `blocked` is terminal like `error`, but for a different reason: the item
 * itself was never rejected — the item it depends on was. Keeping the two
 * apart matters because a `blocked` departure becomes sendable again the
 * moment its arrival succeeds, while an `error` needs a human decision.
 */
export type ItemStatus = 'pending' | 'sending' | 'done' | 'error' | 'blocked';

export interface QueueItemOwner {
  /** Whose work this is. Set at enqueue time and never re-derived from the
   *  ambient session, so a queue drained after an account switch cannot be
   *  attributed to whoever happens to be logged in at flush time. */
  userId: string;
  tenantId: string | null;
}

export interface BaseQueueItem extends QueueItemOwner {
  queueId: string;
  status: ItemStatus;
  retryCount: number;
  createdAt: string;
  /** Epoch ms until which the current `sending` claim is valid. A claim past
   *  this instant is abandoned and may be taken over. Absent while not sending. */
  leaseUntil?: number;
  /** Which sender holds the claim ('app' | 'sw'). Diagnostic only — exclusion
   *  comes from the atomic claim transaction, not from this field. */
  claimedBy?: string;
}

export interface ArrivalQueueItem extends BaseQueueItem {
  type: 'arrival';
  payload: CreateVisitDto;
}

export interface DepartureQueueItem extends BaseQueueItem {
  type: 'departure';
  visitLocalId: string;
  payload: RegisterDepartureDto;
}

export interface RouteStatusQueueItem extends BaseQueueItem {
  type: 'route-status';
  routeExecutionId: string;
  payload: {
    status: string;
    clientStartTime?: string;
    clientEndTime?: string;
    clientDurationMinutes?: number;
    notes?: string;
  };
}

export type QueueItem = ArrivalQueueItem | DepartureQueueItem | RouteStatusQueueItem;

export type QueueStopSyncStatus = 'pending' | 'sending' | 'error';

export const TERMINAL_STATUSES: readonly ItemStatus[] = ['done', 'error', 'blocked'];

export function isTerminal(status: ItemStatus): boolean {
  return TERMINAL_STATUSES.includes(status);
}
