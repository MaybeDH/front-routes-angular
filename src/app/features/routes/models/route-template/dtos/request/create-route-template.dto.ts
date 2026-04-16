import { WeekDay } from '../../../../../../models/enums/week-day.enum';

export interface CreateRouteTemplateDto {
  name: string;
  scheduledDays: WeekDay[];
  notes: string;
  isActive: boolean;
  waypointIds?: string[];
}
