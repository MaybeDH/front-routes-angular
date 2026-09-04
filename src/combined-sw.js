importScripts('./ngsw-worker.js');
importScripts('./sw-additions/push-handler.js');

const DB_NAME = 'routes-app';
const DB_VERSION = 2;
const STORE_NAME = 'visit-queue';
const TOKEN_STORE = 'auth-store';
const TOKEN_KEY = 'access_token';
const API_BASE = 'https://backend-routes-production.up.railway.app/api/visit';
const ROUTE_EXECUTIONS_BASE = 'https://backend-routes-production.up.railway.app/api/route-executions';

self.addEventListener('sync', (event) => {
  if (event.tag !== 'flush-visit-queue') return;

  event.waitUntil(flushVisitQueue());
});

async function flushVisitQueue() {
  const db = await openDb();
  const pending = await getPending(db);

  if (pending.length === 0) return;

  let hasFailure = false;
  for (const item of pending) {
    try {
      // La salida depende de que la llegada exista; conservar FIFO evita 404
      // cuando una parada fallida se resuelve offline en un solo gesto.
      await sendItem(db, item);
    } catch {
      hasFailure = true;
    }
  }

  await notifyClients({ type: 'visit-queue-flushed', failed: hasFailure });

  if (hasFailure) {
    throw new Error('Background sync: algunos ítems fallaron');
  }
}

function openDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'queueId' });
        store.createIndex('status', 'status', { unique: false });
      }
      if (!db.objectStoreNames.contains(TOKEN_STORE)) {
        db.createObjectStore(TOKEN_STORE, { keyPath: 'key' });
      }
    };

    request.onsuccess = (event) => resolve(event.target.result);
    request.onerror = () => reject(request.error);
  });
}

function readToken() {
  return new Promise((resolve) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onsuccess = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains(TOKEN_STORE)) { resolve(null); return; }
      const tx = db.transaction(TOKEN_STORE, 'readonly');
      const store = tx.objectStore(TOKEN_STORE);
      const req = store.get(TOKEN_KEY);
      req.onsuccess = () => resolve(req.result?.value ?? null);
      req.onerror = () => resolve(null);
    };
    request.onerror = () => resolve(null);
  });
}

function readAuthValue(key) {
  return new Promise((resolve) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onsuccess = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains(TOKEN_STORE)) { resolve(null); return; }
      const tx = db.transaction(TOKEN_STORE, 'readonly');
      const req = tx.objectStore(TOKEN_STORE).get(key);
      req.onsuccess = () => resolve(req.result?.value ?? null);
      req.onerror = () => resolve(null);
    };
    request.onerror = () => resolve(null);
  });
}

function getPending(db) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const index = store.index('status');
    const req = index.getAll('pending');
    req.onsuccess = () =>
      resolve(req.result.sort((a, b) => a.createdAt.localeCompare(b.createdAt)));
    req.onerror = () => reject(req.error);
  });
}

async function sendItem(db, item) {
  await updateStatus(db, item.queueId, 'sending');

  const token = await readToken();
  const tenantId = await readAuthValue('active_tenant_id');
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  if (tenantId) headers['X-Tenant-Id'] = btoa(tenantId);

  try {
    let response;

    if (item.type === 'arrival') {
      response = await fetch(API_BASE, {
        method: 'POST',
        headers,
        body: JSON.stringify(item.payload),
      });
    } else if (item.type === 'departure') {
      response = await fetch(`${API_BASE}/${item.visitLocalId}/departure`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify(item.payload),
      });
    } else {
      response = await fetch(`${ROUTE_EXECUTIONS_BASE}/${item.routeExecutionId}/status`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify(item.payload),
      });
    }

    if (response.ok) {
      await updateStatus(db, item.queueId, 'done');
      return;
    }

    const nextRetry = item.retryCount + 1;
    const isClientError =
      response.status >= 400 &&
      response.status < 500 &&
      response.status !== 408 &&
      response.status !== 429;

    if (isClientError) {
      await updateStatus(db, item.queueId, 'error', nextRetry);
      return;
    }

    if (nextRetry >= 5) {
      await updateStatus(db, item.queueId, 'error', nextRetry);
      throw new Error(`HTTP ${response.status} — máximo de reintentos alcanzado`);
    }

    await updateStatus(db, item.queueId, 'pending', nextRetry);
    throw new Error(`HTTP ${response.status}`);
  } catch (error) {
    if (!(error instanceof TypeError)) throw error;
    const nextRetry = item.retryCount + 1;
    if (nextRetry >= 5) {
      await updateStatus(db, item.queueId, 'error', nextRetry);
    } else {
      await updateStatus(db, item.queueId, 'pending', nextRetry);
    }
    throw error;
  }
}

async function notifyClients(message) {
  const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  clients.forEach((client) => client.postMessage(message));
}

function updateStatus(db, queueId, status, retryCount) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const getReq = store.get(queueId);

    getReq.onsuccess = () => {
      const item = getReq.result;
      if (!item) {
        resolve();
        return;
      }
      item.status = status;
      if (retryCount !== undefined) item.retryCount = retryCount;
      const putReq = store.put(item);
      putReq.onsuccess = () => resolve();
      putReq.onerror = () => reject(putReq.error);
    };

    getReq.onerror = () => reject(getReq.error);
  });
}
