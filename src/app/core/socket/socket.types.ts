export type SocketConnectionStatus = 'offline' | 'connecting' | 'connected' | 'disconnected';

export interface LocationUpdate {
  userId: string;
  latitude: number;
  longitude: number;
  accuracy?: number;
  timestamp: string;
}

export interface TrackingLocationPayload {
  executionId: string;
  latitude: number;
  longitude: number;
  accuracy?: number;
  timestamp: string;
}

export interface VisitArrivedEvent {
  executionId: string;
  executionStopId: string;
  waypointId: string;
  localId: string;
  status: string;
  arrivalTimestamp: string;
  userId: string;
}

export interface VisitDepartedEvent {
  executionId: string;
  executionStopId: string;
  localId: string;
  departureTimestamp: string;
  userId: string;
}
