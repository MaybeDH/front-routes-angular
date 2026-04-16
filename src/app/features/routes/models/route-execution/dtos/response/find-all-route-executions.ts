import { RouteStatus } from "../../enums/route-status.enum";

export interface RouteExecution {
  createdAt: Date;
  updatedAt: Date;
  createdBy: null | string;
  updatedBy: null;
  id: string;
  tenantId: string;
  templateId: string;
  scheduledDate: Date;
  status: RouteStatus;
  createdAutomatically: boolean;
  estimatedDistanceKm: null;
  estimatedDurationMinutes: null;
  actualDistanceKm: null;
  actualDurationMinutes: number | null;
  startLocation: null;
  startTime: Date | null;
  endTime: Date | null;
  notes: null | string;
  template: Template;
}

export interface Template {
  createdAt: Date;
  updatedAt: Date;
  createdBy: string;
  updatedBy: null;
  id: string;
  tenantId: string;
  name: string;
  scheduledDays: string[];
  notes: string;
  isActive: boolean;
}
