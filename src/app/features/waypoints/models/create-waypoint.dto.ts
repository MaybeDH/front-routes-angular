import { VisitFrequency } from '../../../models/waypoint.model';

export interface CreateWaypointDto {
  name: string;
  latitude: number;
  longitude: number;
  address?: string;
  contactName?: string;
  contactPhone?: string;
  zone?: string;
  visitFrequency?: VisitFrequency;
  notes?: string;
}
