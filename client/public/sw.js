// Minimal service worker: makes the app installable and keeps the last-loaded
// meal plan / grocery list viewable offline (e.g. at the supermarket with no
// signal). Offline mutations (check/uncheck) are NOT queued — refresh online.
const CACHE = 'mealprep-v1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Plan data: network-first, fall back to the cached copy when offline so the
  // grocery list is still readable.
  if (url.pathname.startsWith('/api/meal-plans')) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
          return res;
        })
        .catch(() => caches.match(req).then((hit) => hit || new Response('[]', { status: 200 })))
    );
    return;
  }

  // App shell / static assets: cache-first, then cache the fresh response.
  event.respondWith(
    caches.match(req).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
          return res;
        })
    )
  );
});
