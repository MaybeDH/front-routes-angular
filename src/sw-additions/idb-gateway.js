// Mirrors src/app/core/offline/indexed-db-gateway.ts's shape in plain JS
// (open/get/getAllByIndex/put/mutate) — the service worker can't import the TS
// class, so this is a hand-mirrored equivalent. One gateway instance = one
// cached open connection, reused by every read/write instead of opening a
// fresh `indexedDB.open` per call.

function createIndexedDbGateway(dbName, dbVersion, onUpgrade) {
  let dbPromise = null;

  function openDb() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(dbName, dbVersion);
      request.onupgradeneeded = (event) =>
        onUpgrade(event.target.result, event.target.transaction, event.oldVersion);
      // An open tab on the old version blocks the upgrade. Without this the
      // request never settles and every awaiting caller hangs forever.
      request.onblocked = () =>
        reject(new Error('IndexedDB upgrade of "' + dbName + '" blocked by another connection'));
      request.onsuccess = (event) => {
        const db = event.target.result;
        // Let go when some other context needs to upgrade, or we become the
        // blocker ourselves.
        db.onversionchange = () => {
          db.close();
          dbPromise = null;
        };
        resolve(db);
      };
      request.onerror = () => reject(request.error);
    });
    // A failed open must not be cached, or every later call inherits the failure.
    dbPromise.catch(() => {
      dbPromise = null;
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

  async function getAll(store) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const req = db.transaction(store, 'readonly').objectStore(store).getAll();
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

  /**
   * Read-modify-write inside a SINGLE readwrite transaction. This is what makes
   * a queue claim exclusive against the app tab flushing the same database at
   * the same instant — a separate get() then put() leaves a gap both writers
   * can walk through. `apply` returning undefined leaves the record untouched.
   */
  async function mutate(store, key, apply) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite');
      const objectStore = tx.objectStore(store);
      const readReq = objectStore.get(key);
      readReq.onerror = () => reject(readReq.error);
      readReq.onsuccess = () => {
        let decision;
        try {
          decision = apply(readReq.result);
        } catch (error) {
          tx.abort();
          reject(error);
          return;
        }
        if (!decision) {
          resolve(undefined);
          return;
        }
        const writeReq = objectStore.put(decision.next);
        writeReq.onerror = () => reject(writeReq.error);
        writeReq.onsuccess = () => resolve(decision.result);
      };
    });
  }

  return { get, getAll, getAllByIndex, put, mutate };
}

self.createIndexedDbGateway = createIndexedDbGateway;
