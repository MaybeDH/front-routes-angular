export interface Waypoints {
    createdAt:      Date;
    updatedAt:      Date;
    createdBy:      null;
    updatedBy:      null;
    id:             string;
    tenantId:       string;
    name:           string;
    contactName:    string;
    contactPhone:   string;
    address:        string;
    zone:           string;
    location:       Location;
    visitFrequency: VisitFrequency;
    status:         string;
    notes:          string;
}

export type VisitFrequency = 'daily'|'weekly'|'biweekly'|'monthly'


export interface Location {
    type:        string;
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
