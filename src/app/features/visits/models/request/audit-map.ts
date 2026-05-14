export interface AuditMap {
  visitId: string;
  timestamp: string;
  validationStatus: string;
  distanceCalculatedMeters: number;
  isWithinRadius: boolean;
  collaborator: { id: string | null; name: string | null };
  geoData: {
    clientOfficialLocation: { lat: number; lng: number };
    collaboratorActualLocation: { lat: number; lng: number };
    tenantValidationRadiusMeters: number;
  };
}