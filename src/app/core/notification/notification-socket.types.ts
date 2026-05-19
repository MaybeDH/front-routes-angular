import { Notification } from '../../models/notification/notification.model';

export interface NotificationNewPayload extends Notification {}

export interface NotificationReadPayload {
  id: string;
  readAt: string;
}

export interface NotificationUnreadCountPayload {
  count: number;
}

export type NotificationConnectionStatus =
  | 'offline'
  | 'connecting'
  | 'connected'
  | 'disconnected';
