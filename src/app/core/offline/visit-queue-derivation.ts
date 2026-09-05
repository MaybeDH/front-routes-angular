import type { ArrivalQueueItem, QueueItem, QueueStopSyncStatus } from './visit-queue.types';

/** Framework-free derivations from a raw queue-item snapshot. Extracted from the
 * old VisitQueueService.refreshCounts() so they're testable without IndexedDB. */

export interface QueueCounts {
  pendingCount: number;
  failedCount: number;
}

export function deriveQueueCounts(items: readonly QueueItem[]): QueueCounts {
  return {
    pendingCount: items.filter((item) => item.status !== 'done').length,
    failedCount: items.filter((item) => item.status === 'error').length,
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
    const next = item.status === 'error' ? 'error' : item.status;
    if (!current || next === 'error' || (next === 'sending' && current === 'pending')) {
      statuses.set(stopId, next);
    }
  }
  return statuses;
}
