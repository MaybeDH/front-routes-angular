export type ActivityFeedType =
  | 'visit_registered'
  | 'visit_out_of_radius'
  | 'route_started'
  | 'route_completed';

export interface ActivityFeedItem {
  id: string;
  type: ActivityFeedType;
  collaboratorName: string;
  collaboratorInitials: string;
  locationLabel: string;
  occurredAt: string;
}