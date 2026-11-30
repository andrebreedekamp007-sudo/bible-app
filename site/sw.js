// Service worker: makes the site installable and readable offline.
// - The app shell (page, script, styles, book list) is saved on install.
// - Pages and code are fetched fresh when online, with the saved copy as the offline fallback.
// - Every chapter and reflection you open is saved, so it can be read again offline.
// Bump VERSION when the list of SHELL files changes.
const VERSION = 'v1';
const SHELL_CACHE = `shell-${VERSION}`;
const DATA_CACHE = 'data';
const FONT_CACHE = 'fonts';
const SHELL = [
  './',
  'index.html',
  'app.js',
  'styles.css',
  'manifest.webmanifest',
  'data/books.json',
  'data/feelings.json',
  'icons/icon-192.png',
  'icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL_CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  const keep = [SHELL_CACHE, DATA_CACHE, FONT_CACHE];
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => !keep.includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Online: use the network and refresh the saved copy. Offline: use the saved copy.
async function networkFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  try {
    const response = await fetch(request);
    if (response.ok) cache.put(request, response.clone());
    return response;
  } catch (err) {
    const saved = await cache.match(request, { ignoreSearch: true });
    if (saved) return saved;
    if (request.mode === 'navigate') {
      const page = await caches.match('index.html');
      if (page) return page;
    }
    throw err;
  }
}

// Show the saved copy straight away and refresh it in the background.
async function staleWhileRevalidate(request, cacheName) {
  const cache = await caches.open(cacheName);
  const saved = await cache.match(request);
  const fresh = fetch(request)
    .then((response) => { if (response.ok || response.type === 'opaque') cache.put(request, response.clone()); return response; })
    .catch(() => saved);
  return saved || fresh;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(staleWhileRevalidate(request, FONT_CACHE));
    return;
  }
  if (url.origin !== self.location.origin) return;

  const path = url.pathname;
  if (path.includes('/data/') && path !== '/data/books.json' && path !== '/data/feelings.json') {
    event.respondWith(staleWhileRevalidate(request, DATA_CACHE));
    return;
  }
  event.respondWith(networkFirst(request, SHELL_CACHE));
});
