// Mirrors src/app/core/offline/{visit-item-sender.ts, visit-queue-retry-policy.ts,
// visit-queue-sync.service.ts} in plain JS — the service worker can't import
// those TS files, so this is a hand-mirrored equivalent. Keep the retry
// classification and the FIFO flush loop in sync with the TS side by hand.

const MAX_RETRIES = 5;
const API_BASE = 'https://backend-routes-production.up.railway.app/api/visit';
const ROUTE_EXECUTIONS_BASE = 'https://backend-routes-production.up.railway.app/api/route-executions';

const schema = self.OFFLINE_DB_SCHEMA;
const gateway = self.createIndexedDbGateway(schema.dbName, schema.dbVersion, (db) => {
  if (!db.objectStoreNames.contains(schema.stores.visitQueue)) {
    const store = db.createObjectStore(schema.stores.visitQueue, { keyPath: 'queueId' });
    store.createIndex(schema.visitQueueStatusIndex, schema.visitQueueStatusIndex, { unique: false });
  }
  if (!db.objectStoreNames.contains(schema.stores.authStore)) {
    db.createObjectStore(schema.stores.authStore, { keyPath: 'key' });
  }
});

async function readAuthValue(key) {
  const record = await gateway.get(schema.stores.authStore, key);
  return record ? record.value : null;
}

async function getPending() {
  const items = await gateway.getAllByIndex(
    schema.stores.visitQueue,
    schema.visitQueueStatusIndex,
    'pending',
  );
  return items.sort((a, b) => a.createdAt.localeCompare(b.createdAt)); // FIFO
}

async function updateStatus(queueId, status, retryCount) {
  const item = await gateway.get(schema.stores.visitQueue, queueId);
  if (!item) return;
  item.status = status;
  if (retryCount !== undefined) item.retryCount = retryCount;
  await gateway.put(schema.stores.visitQueue, item);
}

// Per-queue-item-type dispatch (mirrors visit-item-sender.ts's handler map) —
// adding a new item type means adding one entry here, no branch to edit.
const handlers = {
  arrival: (item, headers) =>
    fetch(API_BASE, { method: 'POST', headers, body: JSON.stringify(item.payload) }),
  departure: (item, headers) =>
    fetch(`${API_BASE}/${item.visitLocalId}/departure`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify(item.payload),
    }),
  'route-status': (item, headers) =>
    fetch(`${ROUTE_EXECUTIONS_BASE}/${item.routeExecutionId}/status`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify(item.payload),
    }),
};

// Mirrors visit-queue-retry-policy.ts's classifyOutcome — SAME decision logic.
// The one deliberate divergence from the TS side is what the caller does with
// a 'pending' decision: the TS orchestrator schedules a setTimeout, but here
// sendItem() throws instead, because a service worker event's lifetime is too
// short to hold a pending timer — throwing lets the native Background Sync
// API reschedule the whole `sync` event. Do not "fix" this to match the TS
// side; do not "fix" the TS side to throw either.
function classifyOutcome(failure, retryCount, maxRetries) {
  const nextRetry = retryCount + 1;
  const isClientError =
    failure.kind === 'http-error' &&
    failure.status >= 400 &&
    failure.status < 500 &&
    failure.status !== 408 &&
    failure.status !== 429;

  if (isClientError) return { nextStatus: 'error', retryCount: nextRetry };
  if (nextRetry >= maxRetries) return { nextStatus: 'error', retryCount: nextRetry };
  return { nextStatus: 'pending', retryCount: nextRetry };
}

async function sendItem(item) {
  await updateStatus(item.queueId, 'sending');

  const token = await readAuthValue(schema.authKeys.accessToken);
  const tenantId = await readAuthValue(schema.authKeys.activeTenantId);
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  if (tenantId) headers['X-Tenant-Id'] = btoa(tenantId);

  let response;
  try {
    response = await handlers[item.type](item, headers);
  } catch (error) {
    // fetch() rejects with a network-level failure (offline, DNS, CORS) — always retryable.
    const decision = classifyOutcome({ kind: 'network-error' }, item.retryCount, MAX_RETRIES);
    await updateStatus(item.queueId, decision.nextStatus, decision.retryCount);
    throw error;
  }

  if (response.ok) {
    await updateStatus(item.queueId, 'done');
    return;
  }

  const decision = classifyOutcome(
    { kind: 'http-error', status: response.status },
    item.retryCount,
    MAX_RETRIES,
  );
  await updateStatus(item.queueId, decision.nextStatus, decision.retryCount);
  throw new Error(`HTTP ${response.status}`);
}

async function flushVisitQueue() {
  const pending = await getPending();
  if (pending.length === 0) return;

  let hasFailure = false;
  for (const item of pending) {
    try {
      // La salida depende de que la llegada exista; conservar FIFO evita 404
      // cuando una parada fallida se resuelve offline en un solo gesto.
      await sendItem(item);
    } catch {
      hasFailure = true;
    }
  }

  await notifyClients({ type: 'visit-queue-flushed', failed: hasFailure });

  if (hasFailure) {
    throw new Error('Background sync: algunos ítems fallaron');
  }
}

async function notifyClients(message) {
  const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  clients.forEach((client) => client.postMessage(message));
}

self.flushVisitQueue = flushVisitQueue;
