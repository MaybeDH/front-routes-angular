import { WeekDay } from '../../../../../../models/enums/week-day.enum';

export interface RouteTemplateResponse {
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  updatedBy: string | null;
  id: string;
  tenantId: string;
  name: string;
  scheduledDays: WeekDay[];
  notes: string | null;
  isActive: boolean;
}
