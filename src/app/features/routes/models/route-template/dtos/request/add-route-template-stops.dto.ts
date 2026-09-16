import { StopWindowDto } from './stop-window.dto';

export interface AddRouteTemplateStopsDto {
  waypointIds: string[];
  stopWindows?: StopWindowDto[];
}
