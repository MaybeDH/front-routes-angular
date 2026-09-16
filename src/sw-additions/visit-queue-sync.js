// Mirrors src/app/core/offline/{visit-item-sender.ts, visit-queue-retry-policy.ts,
// visit-queue-derivation.ts, visit-queue.repository.ts, visit-queue-sync.service.ts}
// in plain JS — the service worker can't import those TS files, so this is a
// hand-mirrored equivalent. Keep the retry classification, the claim protocol
// and the dependency rules in sync with the TS side by hand.

const MAX_RETRIES = 5;
const CLAIMED_BY = 'sw';

const schema = self.OFFLINE_DB_SCHEMA;
const gateway = self.createIndexedDbGateway(
  schema.dbName,
  schema.dbVersion,
  (db, tx, oldVersion) => {
    if (!db.objectStoreNames.contains(schema.stores.visitQueue)) {
      const store = db.createObjectStore(schema.stores.visitQueue, { keyPath: 'queueId' });
      store.createIndex(schema.visitQueueStatusIndex, schema.visitQueueStatusIndex, {
        unique: false,
      });
    }
    if (!db.objectStoreNames.contains(schema.stores.authStore)) {
      db.createObjectStore(schema.stores.authStore, { keyPath: 'key' });
    }
    if (oldVersion > 0 && oldVersion < 3) {
      const authStore = tx.objectStore(schema.stores.authStore);
      schema.legacyAuthKeys.forEach((key) => authStore.delete(key));
    }
  },
);

// ── Identidad ───────────────────────────────────────────────────────────────

/**
 * Un unico registro con token + tenant + usuario + baseUrl. Leerlos por
 * separado permitia combinar el token de una cuenta con el tenant de otra;
 * ademas la URL viaja aca porque este archivo se copia tal cual en el build y
 * no puede importar `environment` — hardcodearla mandaba la cola de cualquier
 * entorno contra produccion.
 */
async function readIdentity() {
  const record = await gateway.get(schema.stores.authStore, schema.activeIdentityKey);
  if (!record || !record.accessToken || !record.apiBaseUrl) return null;
  return record;
}

// ── Repositorio ─────────────────────────────────────────────────────────────

function isAbandoned(item, now) {
  return item.status === 'sending' && (item.leaseUntil || 0) <= now;
}

async function getClaimable(now) {
  const items = await gateway.getAll(schema.stores.visitQueue);
  return items
    .filter((item) => item.status === 'pending' || isAbandoned(item, now))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt)); // FIFO
}

/** Toma exclusiva y atomica de un item. `undefined` = lo gano el otro. */
function claim(queueId, now) {
  return gateway.mutate(schema.stores.visitQueue, queueId, (current) => {
    if (!current) return undefined;
    if (!(current.status === 'pending' || isAbandoned(current, now))) return undefined;
    const next = Object.assign({}, current, {
      status: 'sending',
      leaseUntil: now + schema.claimLeaseMs,
      claimedBy: CLAIMED_BY,
    });
    return { next: next, result: next };
  });
}

function updateStatus(queueId, status, retryCount) {
  return gateway.mutate(schema.stores.visitQueue, queueId, (current) => {
    if (!current) return undefined;
    const next = Object.assign({}, current, { status: status });
    if (retryCount !== undefined) next.retryCount = retryCount;
    if (status === 'sending') {
      next.leaseUntil = Date.now() + schema.claimLeaseMs;
    } else {
      delete next.leaseUntil;
      delete next.claimedBy;
    }
    return { next: next, result: true };
  });
}

// ── Causalidad (mirrors visit-queue-derivation.ts resolveDependency) ─────────

function findArrivalFor(items, visitLocalId) {
  return items.find(
    (candidate) => candidate.type === 'arrival' && candidate.payload.localId === visitLocalId,
  );
}

function resolveDependency(item, items) {
  if (item.type !== 'departure') return 'ready';
  const arrival = findArrivalFor(items, item.visitLocalId);
  if (!arrival) return 'ready';
  if (arrival.status === 'done') return 'ready';
  if (arrival.status === 'error' || arrival.status === 'blocked') return 'blocked';
  return 'wait';
}

// ── Envio ───────────────────────────────────────────────────────────────────

// Per-queue-item-type dispatch (mirrors visit-item-sender.ts's handler map) —
// adding a new item type means adding one entry here, no branch to edit.
const handlers = {
  arrival: (item, headers, base) =>
    fetch(base + '/visit', { method: 'POST', headers, body: JSON.stringify(item.payload) }),
  departure: (item, headers, base) =>
    fetch(base + '/visit/' + item.visitLocalId + '/departure', {
      method: 'PATCH',
      headers,
      body: JSON.stringify(item.payload),
    }),
  'route-status': (item, headers, base) =>
    fetch(base + '/route-executions/' + item.routeExecutionId + '/status', {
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

async function sendItem(item, identity) {
  const headers = {
    'Content-Type': 'application/json',
    Authorization: 'Bearer ' + identity.accessToken,
  };
  if (item.tenantId) headers['X-Tenant-Id'] = btoa(item.tenantId);

  let response;
  try {
    response = await handlers[item.type](item, headers, identity.apiBaseUrl);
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
  throw new Error('HTTP ' + response.status);
}

async function flushVisitQueue() {
  const identity = await readIdentity();
  // Sin identidad espejada no hay nada que el worker pueda enviar de forma
  // legitima. Dejar la cola quieta y esperar a que la app vuelva a abrirse.
  if (!identity) return;

  const now = Date.now();
  const claimable = await getClaimable(now);
  if (claimable.length === 0) return;

  let hasFailure = false;
  for (const candidate of claimable) {
    // La salida depende de que la llegada exista. FIFO decide el orden, pero
    // no lo que pasa con la segunda cuando la primera falla: sin esto la
    // salida sale igual, cobra 404 y queda terminalmente rota.
    const snapshot = await gateway.getAll(schema.stores.visitQueue);
    const verdict = resolveDependency(candidate, snapshot);
    if (verdict === 'wait') continue;
    if (verdict === 'blocked') {
      await updateStatus(candidate.queueId, 'blocked');
      continue;
    }

    // El trabajo pertenece a quien lo creo, no a la sesion espejada hoy.
    if (candidate.userId && candidate.userId !== identity.userId) continue;

    const claimed = await claim(candidate.queueId, Date.now());
    if (!claimed) continue; // la app lo tomo primero

    try {
      await sendItem(claimed, identity);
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
