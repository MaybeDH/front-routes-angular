importScripts('./ngsw-worker.js');
importScripts('./sw-additions/push-handler.js');
importScripts('./sw-additions/db-schema.js');
importScripts('./sw-additions/idb-gateway.js');
importScripts('./sw-additions/visit-queue-sync.js');

self.addEventListener('sync', (event) => {
  if (event.tag !== 'flush-visit-queue') return;

  event.waitUntil(self.flushVisitQueue());
});
