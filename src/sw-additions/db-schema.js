// KEEP IN SYNC WITH src/app/core/offline/routes-app-db.schema.ts — the service
// worker can't import that TS file (combined-sw.js is copied verbatim by the
// build, never bundled), so this is a hand-mirrored copy of the same DB
// name/version/store/index/key values. Update both files together.

self.OFFLINE_DB_SCHEMA = {
  dbName: 'routes-app',
  // v3: single identity record replacing the old access_token/active_tenant_id pair.
  dbVersion: 3,
  stores: {
    visitQueue: 'visit-queue',
    authStore: 'auth-store',
  },
  visitQueueStatusIndex: 'status',
  activeIdentityKey: 'active-identity',
  legacyAuthKeys: ['access_token', 'active_tenant_id'],
  claimLeaseMs: 60000,
};
