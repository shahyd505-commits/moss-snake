// Offline support.
// The game's own files: always fetched fresh when online (so every update reaches players right away),
// with the stored copy used only when the network is unavailable or very slow.
// Fonts: stored the first time they load, then served from storage.
const CACHE = 'moss-snake-v5';
const ASSETS = [
  './',
  './index.html',
  './online.js',
  './sound.js',
  './icons/qr.svg',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', event => {
  // cache: 'reload' skips the browser's HTTP cache, so a stale copy can never be stored.
  event.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function networkFirst(req, cacheKey) {
  const fresh = fetch(req, { cache: 'no-cache' }).then(res => {
    if (res.ok) {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(cacheKey || req, copy));
    }
    return res;
  });
  // Fall back to the stored copy if offline, or if the network takes longer than 4 seconds.
  const fallback = new Promise(resolve => setTimeout(resolve, 4000)).then(() => caches.match(cacheKey || req));
  return Promise.race([
    fresh.catch(() => caches.match(cacheKey || req)),
    fallback.then(hit => hit || fresh)
  ]);
}

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  const isFont = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';

  // Leaderboard and other outside requests always go straight to the network.
  if (url.origin !== self.location.origin && !isFont) return;

  if (isFont) {
    event.respondWith(
      caches.match(req).then(hit => hit || fetch(req).then(res => {
        if (res.ok || res.type === 'opaque') {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(req, copy));
        }
        return res;
      }))
    );
    return;
  }

  if (req.mode === 'navigate') {
    event.respondWith(networkFirst(req, './index.html'));
    return;
  }
  event.respondWith(networkFirst(req));
});
