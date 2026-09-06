// Constants for the routes-offline-db database (route/session snapshot cache
// used by RouteCacheService), mirroring the routes-app-db.schema.ts pattern.
// This DB is intentionally kept separate from routes-app — different bounded
// context (cache-fallback route loading vs. sync queue + auth token mirror).

export const ROUTES_OFFLINE_DB_NAME = 'routes-offline-db';
export const ROUTES_OFFLINE_DB_VERSION = 5;

export const ROUTES_OFFLINE_STORES = {
  ROUTE_EXECUTIONS: 'route_executions',
  STOPS: 'stops',
  VISITS_LOG: 'visits_log',
  ROUTE_TODAY: 'route_today',
  WAYPOINTS: 'waypoints',
  NOTIFICATIONS: 'notifications',
  API_CACHE: 'api_cache',
} as const;

export type OfflineStoreName = (typeof ROUTES_OFFLINE_STORES)[keyof typeof ROUTES_OFFLINE_STORES];
