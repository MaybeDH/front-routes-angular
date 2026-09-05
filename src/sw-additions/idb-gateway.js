// Mirrors src/app/core/offline/indexed-db-gateway.ts's shape in plain JS
// (open/get/getAllByIndex/put) — the service worker can't import the TS
// class, so this is a hand-mirrored equivalent. One gateway instance = one
// cached open connection, reused by every read/write instead of opening a
// fresh `indexedDB.open` per call.

function createIndexedDbGateway(dbName, dbVersion, onUpgrade) {
  let dbPromise = null;

  function openDb() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(dbName, dbVersion);
      request.onupgradeneeded = (event) => onUpgrade(event.target.result);
      request.onsuccess = (event) => resolve(event.target.result);
      request.onerror = () => reject(request.error);
    });
    return dbPromise;
  }

  async function get(store, key) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const req = db.transaction(store, 'readonly').objectStore(store).get(key);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function getAllByIndex(store, indexName, value) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const index = db.transaction(store, 'readonly').objectStore(store).index(indexName);
      const req = index.getAll(value);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function put(store, item) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const req = db.transaction(store, 'readwrite').objectStore(store).put(item);
      req.onsuccess = () => resolve(item);
      req.onerror = () => reject(req.error);
    });
  }

  return { get, getAllByIndex, put };
}

self.createIndexedDbGateway = createIndexedDbGateway;
