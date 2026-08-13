import { RouteStop } from "../../../../models/route/route.model";
import { ExecuteSessionStop } from "./dtos/response/execute-session";

export type PrimaryBtnAction =
  | 'start'
  | 'starting'
  | 'arrival-disabled'
  | 'arrival-enabled'
  | 'arrival-auto'
  | 'departure-waiting'
  | 'departure'
  | 'departure-auto'
  | 'finish';

export type Waypoint = RouteStop['waypoint'];

/** Adapta una parada de sesión al modelo que espera RouteMap (tipado explícito, sin any) */
export function sessionStopToRouteStop(
  stop: ExecuteSessionStop,
  status: 'pending' | 'visited' | 'skipped',
): RouteStop {
  const waypoint: Waypoint = {
    createdAt: new Date(),
    updatedAt: new Date(),
    createdBy: null,
    updatedBy: null,
    id: stop.waypointId,
    tenantId: '',
    name: stop.name,
    contactName: '',
    contactPhone: '',
    address: stop.address,
    zone: stop.zone,
    visitFrequency: '' as Waypoint['visitFrequency'],
    status: '',
    notes: '' as Waypoint['notes'],
    location: { type: 'Point', coordinates: [stop.longitude, stop.latitude] },
  };

  return {
    id: stop.id,
    routeId: '',
    waypointId: stop.waypointId,
    stopOrder: stop.stopOrder,
    status,
    waypoint,
  };
}