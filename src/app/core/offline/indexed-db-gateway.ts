/**
 * `tx` is the versionchange transaction. It is the only way to touch DATA
 * (not just structure) during an upgrade — dropping records left by an older
 * schema, for instance.
 */
export type IndexedDbUpgradeCallback = (
  db: IDBDatabase,
  tx: IDBTransaction,
  oldVersion: number,
) => void;

/**
 * Generic, framework-free IndexedDB CRUD adapter. One instance = one open
 * connection to one database. Business code never calls `indexedDB.open`
 * directly — it depends on a repository built on top of this instead.
 */
export class IndexedDbGateway {
  private db: IDBDatabase | null = null;
  private readonly ready: Promise<void>;

  constructor(
    private readonly dbName: string,
    private readonly dbVersion: number,
    private readonly onUpgrade: IndexedDbUpgradeCallback,
  ) {
    this.ready = this.openDb();
  }

  async put<T>(store: string, item: T): Promise<T> {
    await this.ready;
    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction(store, 'readwrite');
      const req = tx.objectStore(store).put(item);
      req.onsuccess = () => resolve(item);
      req.onerror = () => reject(req.error);
    });
  }

  async get<T>(store: string, key: string): Promise<T | undefined> {
    await this.ready;
    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction(store, 'readonly');
      const req = tx.objectStore(store).get(key);
      req.onsuccess = () => resolve(req.result as T | undefined);
      req.onerror = () => reject(req.error);
    });
  }

  async getAll<T>(store: string): Promise<T[]> {
    await this.ready;
    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction(store, 'readonly');
      const req = tx.objectStore(store).getAll();
      req.onsuccess = () => resolve(req.result as T[]);
      req.onerror = () => reject(req.error);
    });
  }

  async getAllByIndex<T>(store: string, indexName: string, value: string): Promise<T[]> {
    await this.ready;
    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction(store, 'readonly');
      const index = tx.objectStore(store).index(indexName);
      const req = index.getAll(value);
      req.onsuccess = () => resolve(req.result as T[]);
      req.onerror = () => reject(req.error);
    });
  }

  /**
   * Read-modify-write inside a SINGLE readwrite transaction.
   *
   * A `get()` followed by a separate `put()` is two transactions with a gap in
   * between, and two writers (this tab and the service worker) racing through
   * that gap both read the same record and both believe they own it. Keeping
   * both operations on one transaction is what makes an ownership claim
   * actually exclusive.
   *
   * `mutate` returns whatever `apply` returns. Returning `undefined` from
   * `apply` skips the write and leaves the record untouched.
   */
  async mutate<T, R>(
    store: string,
    key: string,
    apply: (current: T | undefined) => { next: T; result: R } | undefined,
  ): Promise<R | undefined> {
    await this.ready;
    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction(store, 'readwrite');
      const objectStore = tx.objectStore(store);
      const readReq = objectStore.get(key);

      readReq.onerror = () => reject(readReq.error);
      readReq.onsuccess = () => {
        let decision: { next: T; result: R } | undefined;
        try {
          decision = apply(readReq.result as T | undefined);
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

  async delete(store: string, key: string): Promise<void> {
    await this.ready;
    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction(store, 'readwrite');
      const req = tx.objectStore(store).delete(key);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }

  async clear(store: string): Promise<void> {
    await this.ready;
    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction(store, 'readwrite');
      const req = tx.objectStore(store).clear();
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }

  private openDb(): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, this.dbVersion);

      request.onupgradeneeded = (event) => {
        const target = event.target as IDBOpenDBRequest;
        this.onUpgrade(target.result, target.transaction!, event.oldVersion);
      };

      // Another tab still holds a connection on the OLD version, so the upgrade
      // cannot start. Without this handler the open request never settles and
      // every awaiting caller hangs forever with no error to react to. The
      // `versionchange` handler below is the other half: it makes THIS tab let
      // go when some other tab is the one upgrading.
      request.onblocked = () => {
        reject(
          new Error(
            `IndexedDB upgrade of "${this.dbName}" to v${this.dbVersion} is blocked by another ` +
              'open tab. Close the other tabs of this app and reload.',
          ),
        );
      };

      request.onsuccess = (event) => {
        this.db = (event.target as IDBOpenDBRequest).result;
        this.db.onversionchange = () => {
          this.db?.close();
          this.db = null;
        };
        resolve();
      };

      request.onerror = () => reject(request.error);
    });
  }
}
