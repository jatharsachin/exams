/* SPPU EMS service worker — offline shell support.
 *
 * Data lives in IndexedDB (already offline-capable), so the worker only
 * guarantees the APP SHELL is available when connectivity drops:
 *   - Navigations: network-first, fall back to the cached "/" shell.
 *   - Static assets (/_next/static, images): cache-first.
 * Bump CACHE_VERSION on every deploy that changes the shell.
 */
const BUILD_ID = new URL(self.location.href).searchParams.get("v") || "dev";
const CACHE_VERSION = `sppu-ems-${BUILD_ID}`;
const SHELL_CACHE = `${CACHE_VERSION}-shell`;
const STATIC_CACHE = `${CACHE_VERSION}-static`;
const OFFLINE_URL = "/";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.add(OFFLINE_URL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => !key.startsWith(CACHE_VERSION))
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // fonts/CDN untouched

  // Page navigations: network first, cached shell offline.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(SHELL_CACHE).then((cache) => cache.put(OFFLINE_URL, copy));
          return response;
        })
        .catch(() => caches.match(OFFLINE_URL))
    );
    return;
  }

  // Static assets: cache first, then network and cache.
  if (/^\/(_next\/static|.*\.(?:png|jpg|jpeg|svg|ico|woff2?))/.test(url.pathname)) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ??
          fetch(request).then((response) => {
            const copy = response.clone();
            caches.open(STATIC_CACHE).then((cache) => cache.put(request, copy));
            return response;
          })
      )
    );
  }
});
