import { RouteStatus } from '../../enums/route-status.enum';

export interface RouteExecution {
  id: string;
  scheduledDate: Date;
  status: RouteStatus;
  templateName: string;
  collaborators: Collaborator[];
  stopsCount: number;
}

export interface Collaborator {
  userTenantId: string;
  userId: string;
  fullName: string;
}
