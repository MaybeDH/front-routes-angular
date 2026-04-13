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
