export interface AuditMap {
  visitId: string;
  validationStatus: string;
  failureReason: string | null;
  notes: string | null;
  createdOffline: boolean;
  timeline: {
    arrivalTimestamp: string;
    departureTimestamp: string | null;
  };
  distanceCalculatedMeters: number;
  isWithinRadius: boolean;
  waypoint: {
    name: string;
    address: string | null;
  };
  collaborator: {
    id: string | null;
    name: string | null;
  };
  geoData: {
    clientOfficialLocation: { lat: number; lng: number };
    collaboratorActualLocation: { lat: number; lng: number };
    tenantValidationRadiusMeters: number;
  };
}