// KEEP IN SYNC WITH src/app/core/offline/routes-app-db.schema.ts — the service
// worker can't import that TS file (combined-sw.js is copied verbatim by the
// build, never bundled), so this is a hand-mirrored copy of the same DB
// name/version/store/index/key values. Update both files together.

self.OFFLINE_DB_SCHEMA = {
  dbName: 'routes-app',
  dbVersion: 2,
  stores: {
    visitQueue: 'visit-queue',
    authStore: 'auth-store',
  },
  visitQueueStatusIndex: 'status',
  authKeys: {
    accessToken: 'access_token',
    activeTenantId: 'active_tenant_id',
  },
};
