import { DetectionMode } from "./enums/detection-mode.enum";

export interface VisitSettings {
  validationRadiusMeters: number;
  detectionMode: DetectionMode;
  gpsThrottleSeconds: number;
}
