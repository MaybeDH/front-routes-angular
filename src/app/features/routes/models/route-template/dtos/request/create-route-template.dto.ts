import { WeekDay } from '../../../../../../models/enums/week-day.enum';
import { StopWindowDto } from './stop-window.dto';

export interface CreateRouteTemplateDto {
  name: string;
  scheduledDays: WeekDay[];
  notes: string;
  isActive: boolean;
  waypointIds?: string[];
  stopWindows?: StopWindowDto[];
}
