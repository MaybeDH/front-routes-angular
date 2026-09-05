// KEEP IN SYNC WITH src/sw-additions/db-schema.js — the service worker can't
// import this file (see combined-sw.js build notes), so it hand-mirrors these
// same DB name/version/store/index values.

export const ROUTES_APP_DB_NAME = 'routes-app';
export const ROUTES_APP_DB_VERSION = 2;

export const ROUTES_APP_STORES = {
  VISIT_QUEUE: 'visit-queue',
  AUTH_STORE: 'auth-store',
} as const;

export const VISIT_QUEUE_STATUS_INDEX = 'status';

export const AUTH_STORE_KEYS = {
  ACCESS_TOKEN: 'access_token',
  ACTIVE_TENANT_ID: 'active_tenant_id',
} as const;
