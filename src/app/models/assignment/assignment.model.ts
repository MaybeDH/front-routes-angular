export interface CreateAssignmentDto {
  routeId: string;
  driverId: string;
  executionDate: string;
  stopIds: string[];
  notes?: string;
}

export interface dto {
  driverId: string;

  date: string;
}
