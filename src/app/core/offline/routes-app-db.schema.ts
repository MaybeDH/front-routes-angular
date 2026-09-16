// KEEP IN SYNC WITH src/sw-additions/db-schema.js — the service worker can't
// import this file (see combined-sw.js build notes), so it hand-mirrors these
// same DB name/version/store/index/key values.

export const ROUTES_APP_DB_NAME = 'routes-app';
// v3: the auth mirror collapsed from two independent records (access_token +
// active_tenant_id, writable out of step with each other) into ONE identity
// record, so a token can never be paired with another account's tenant.
export const ROUTES_APP_DB_VERSION = 3;

export const ROUTES_APP_STORES = {
  VISIT_QUEUE: 'visit-queue',
  AUTH_STORE: 'auth-store',
} as const;

export const VISIT_QUEUE_STATUS_INDEX = 'status';

/** Single key of the one-and-only identity record in `auth-store`. */
export const ACTIVE_IDENTITY_KEY = 'active-identity';

/** Legacy split-identity keys, dropped by the v3 upgrade. */
export const LEGACY_AUTH_KEYS = ['access_token', 'active_tenant_id'] as const;

/**
 * How long a claim on a queue item stays valid. A claim older than this is
 * treated as abandoned (the tab or the worker died mid-send) and can be taken
 * over. Comfortably longer than any single request, short enough that a
 * genuinely dead sender does not strand an item for a whole shift.
 */
export const QUEUE_CLAIM_LEASE_MS = 60_000;
