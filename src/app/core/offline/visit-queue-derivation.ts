import {
  isTerminal,
  type ArrivalQueueItem,
  type QueueItem,
  type QueueStopSyncStatus,
} from './visit-queue.types';

/** Framework-free derivations from a raw queue-item snapshot. Extracted from the
 * old VisitQueueService.refreshCounts() so they're testable without IndexedDB. */

export interface QueueCounts {
  pendingCount: number;
  failedCount: number;
}

export function deriveQueueCounts(items: readonly QueueItem[]): QueueCounts {
  return {
    pendingCount: items.filter((item) => !isTerminal(item.status)).length,
    failedCount: items.filter((item) => item.status === 'error' || item.status === 'blocked')
      .length,
  };
}

export function deriveStopSyncStatuses(
  items: readonly QueueItem[],
): ReadonlyMap<string, QueueStopSyncStatus> {
  const arrivalStopByLocalId = new Map(
    items
      .filter((item): item is ArrivalQueueItem => item.type === 'arrival')
      .map((item) => [item.payload.localId, item.payload.executionStopId]),
  );

  const statuses = new Map<string, QueueStopSyncStatus>();
  for (const item of items) {
    if (item.status === 'done' || item.type === 'route-status') continue;
    const stopId =
      item.type === 'arrival'
        ? item.payload.executionStopId
        : arrivalStopByLocalId.get(item.visitLocalId);
    if (!stopId) continue;

    const current = statuses.get(stopId);
    // `blocked` reads as `error` to the user: either way that stop needs a hand.
    const next: QueueStopSyncStatus =
      item.status === 'error' || item.status === 'blocked' ? 'error' : item.status;
    if (!current || next === 'error' || (next === 'sending' && current === 'pending')) {
      statuses.set(stopId, next);
    }
  }
  return statuses;
}

/**
 * What a sender should do with `item` given everything else in the queue.
 *
 * - `ready`  — send it.
 * - `wait`   — its arrival has not landed yet. Skip it this cycle WITHOUT
 *              burning a retry; it becomes ready as soon as the arrival does.
 * - `blocked`— its arrival is terminally failed. Sending would PATCH a visit
 *              the server never created, collect a 404, and turn a recoverable
 *              problem into a second terminal record.
 *
 * FIFO ordering alone does not give this. Ordering only decides who goes
 * first; it says nothing about what happens to the second item when the first
 * one fails, and the loop that ignores that difference is what produced the
 * 404s this function exists to prevent.
 */
export type DependencyVerdict = 'ready' | 'wait' | 'blocked';

export function resolveDependency(item: QueueItem, items: readonly QueueItem[]): DependencyVerdict {
  if (item.type !== 'departure') return 'ready';

  const arrival = findArrivalFor(items, item.visitLocalId);
  // No arrival in the queue at all means it was sent online, the normal path.
  if (!arrival) return 'ready';

  if (arrival.status === 'done') return 'ready';
  if (arrival.status === 'error' || arrival.status === 'blocked') return 'blocked';
  return 'wait';
}

export function findArrivalFor(
  items: readonly QueueItem[],
  visitLocalId: string,
): ArrivalQueueItem | undefined {
  return items.find(
    (candidate): candidate is ArrivalQueueItem =>
      candidate.type === 'arrival' && candidate.payload.localId === visitLocalId,
  );
}

/** Queue items still owed to a given route execution, in any non-terminal state. */
export function hasUnsyncedWorkFor(items: readonly QueueItem[], executionId: string): boolean {
  const localIdsOfExecution = new Set(
    items
      .filter(
        (item): item is ArrivalQueueItem =>
          item.type === 'arrival' && item.payload.executionId === executionId,
      )
      .map((item) => item.payload.localId),
  );

  return items.some((item) => {
    if (isTerminal(item.status)) return false;
    if (item.type === 'arrival') return item.payload.executionId === executionId;
    if (item.type === 'departure') return localIdsOfExecution.has(item.visitLocalId);
    return item.routeExecutionId === executionId;
  });
}
