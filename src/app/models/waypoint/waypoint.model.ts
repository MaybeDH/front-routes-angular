import { VisitFrequency } from '../enums/visit-frequency.enum';

export interface Waypoint {
  createdAt: Date;
  updatedAt: Date;
  createdBy: null;
  updatedBy: null;
  id: string;
  tenantId: string;
  name: string;
  contactName: string;
  contactPhone: string;
  address: string;
  locationConfirmed?: boolean;
  zone: string;
  location: Location;
  visitFrequency: VisitFrequency;
  status: string | 'active' | 'inactive';
  notes: string;
  visitCount?: number;
  lastVisitAt?: string | null;
  defaultDeliveryWindowStart?: string | null;
  defaultDeliveryWindowEnd?: string | null;
}

export interface Location {
  type: string;
  coordinates: number[];
}

export interface ClientFilters {
  zone?: string;
  isActive?: boolean;
  visitFrequency?: VisitFrequency;
  search?: string;
  page?: number;
  limit?: number;
}

export interface CreateClientDto {
  name: string;
  contacName?: string;
  phone?: string;
  address: string;
  addressReference?: string;
  zone?: string;
  latitude: number;
  longitude: number;
  visitFrequency?: VisitFrequency;
  preferredDays?: string[];
  preferredTimeStart?: string;
  preferredTimeEnd?: string;
  notes?: string;
}

export interface UpdateClientDto extends Partial<CreateClientDto> {}
