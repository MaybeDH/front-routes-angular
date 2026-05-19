import { NotificationType } from './notification-type.enum';

export interface Notification {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  data: Record<string, unknown> | null;
  readAt: string | null;
  createdAt: string;
}

export type NotificationStatus = 'all' | 'unread' | 'read';

export interface NotificationFilter {
  status?: NotificationStatus;
  page?: number;
  limit?: number;
}
