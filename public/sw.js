/* Shows /offline.html when a page cannot be reached. Nothing else is stored: pages, lessons,
 * audio, accounts and progress always come from the network. Bump CACHE when offline.html changes. */
const CACHE = 'leselaut-offline-v1';
const OFFLINE = '/offline.html';

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.add(new Request(OFFLINE, { cache: 'reload' }))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) if (name.startsWith('leselaut-offline-') && name !== CACHE) await caches.delete(name);
    // Lets the page request start while the worker wakes up, so the worker adds no delay.
    if (self.registration.navigationPreload) await self.registration.navigationPreload.enable();
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  if (event.request.mode !== 'navigate' || event.request.method !== 'GET') return;
  event.respondWith((async () => {
    try { return await event.preloadResponse || await fetch(event.request); }
    catch { return await caches.match(OFFLINE) || Response.error(); }
  })());
});
