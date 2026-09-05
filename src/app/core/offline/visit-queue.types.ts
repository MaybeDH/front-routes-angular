import {
  CreateVisitDto,
  RegisterDepartureDto,
} from '../../features/routes/models/visit/visit.model';

// The service worker (src/sw-additions/visit-queue-sync.js) builds queue items with this
// exact same shape in plain JS, since it can't import this file. Keep both in sync by hand.

export type ItemStatus = 'pending' | 'sending' | 'done' | 'error';

export interface BaseQueueItem {
  queueId: string;
  status: ItemStatus;
  retryCount: number;
  createdAt: string;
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
    clientEndTime?: string;
    clientDurationMinutes?: number;
    notes?: string;
  };
}

export type QueueItem = ArrivalQueueItem | DepartureQueueItem | RouteStatusQueueItem;

export type QueueStopSyncStatus = 'pending' | 'sending' | 'error';
