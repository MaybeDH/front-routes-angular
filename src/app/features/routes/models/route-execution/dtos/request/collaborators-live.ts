export interface CollaboratorLive {
  collaboratorId: string;
  initials: string;
  fullName: string;
  lastLat: number | null;
  lastLng: number | null;
  lastSeenAt: string | null;
  status: 'in_radius' | 'out_of_radius' | 'idle';
  currentWaypoint: string | null;
  routeExecutionId: string;
}