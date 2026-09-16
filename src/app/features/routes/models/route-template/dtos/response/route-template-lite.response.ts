import { WeekDay } from '../../../../../../models/enums/week-day.enum';

export interface RouteTemplateLiteResponse {
  id: string;
  name: string;
  scheduledDays: WeekDay[];
}
