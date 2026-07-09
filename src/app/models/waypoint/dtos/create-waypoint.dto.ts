import { VisitFrequency } from '../../enums/visit-frequency.enum';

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
  defaultDeliveryWindowStart?: string | null;
  defaultDeliveryWindowEnd?: string | null;
}
