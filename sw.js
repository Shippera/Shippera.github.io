/* Shippera PWA Service Worker v1 */
const CACHE_NAME = 'shippera-shell-v5';

const APP_SHELL = [
  './',
  './index.html',
  './config.js',
  './manifest.json',
  './images/shippera.png',
  './images/icon-192.png',
  './images/icon-512.png',
  './images/FIB-logo.png',
  './images/fastpay-logo.png',
  './images/nasswallet-logo.png',
  './supplier.html'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(APP_SHELL).catch(function () {});
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (k) { return k !== CACHE_NAME; })
            .map(function (k) { return caches.delete(k); })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (event) {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Airtable API: always network
  if (url.hostname.indexOf('api.airtable.com') !== -1) {
    event.respondWith(
      fetch(req).catch(function () {
        return new Response(JSON.stringify({ records: [] }), {
          headers: { 'Content-Type': 'application/json' }
        });
      })
    );
    return;
  }

  // Page navigation: network first, offline fallback to cached page
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then(function (res) {
        const copy = res.clone();
        caches.open(CACHE_NAME).then(function (cache) { cache.put(req, copy); });
        return res;
      }).catch(function () {
        return caches.match(req).then(function (cached) {
          return cached || caches.match('./index.html');
        });
      })
    );
    return;
  }

  // Same-origin static files: cache-first + background update
  if (url.origin === self.location.origin) {
    const isManifest = url.pathname.indexOf('manifest.json') !== -1;
    if (isManifest) {
      event.respondWith(fetch(req).catch(function () { return caches.match(req); }));
      return;
    }
    event.respondWith(
      caches.match(req).then(function (cached) {
        const networkFetch = fetch(req).then(function (res) {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then(function (cache) { cache.put(req, copy); });
          }
          return res;
        }).catch(function () { return cached; });

        return cached || networkFetch;
      })
    );
    return;
  }

  // Fonts / external: try network, fallback cache
  event.respondWith(
    fetch(req).catch(function () { return caches.match(req); })
  );
});
