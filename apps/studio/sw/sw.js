/*
 * UI Studio's service worker: keeps the studio working offline.
 *
 * The build fills in VERSION, PRECACHE (the small files every visit needs) and
 * ASSETS (every file the build made). Big files (the code editor, the preview
 * bundler and the React runtimes) are kept the first time they are used, so
 * open a project once while online and it opens offline from then on.
 * Projects themselves never pass through here: they live in IndexedDB.
 */
const VERSION = '__VERSION__';
const PRECACHE = __PRECACHE__;
const ASSETS = __ASSETS__;
const SHELL = `ui-studio-shell-${VERSION}`;
const RUNTIME = 'ui-studio-runtime';
const FONTS = 'ui-studio-fonts';
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

const scope = self.registration.scope;
const abs = (p) => new URL(p, scope).href;
const INDEX = abs('index.html');
const ASSET_URLS = new Set(ASSETS.map(abs));

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL).then((c) => c.addAll(PRECACHE.map(abs))));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) if (key.startsWith('ui-studio-shell-') && key !== SHELL) await caches.delete(key);
      // Drop editor and bundler files that older builds made and this one no longer uses.
      const runtime = await caches.open(RUNTIME);
      for (const req of await runtime.keys()) if (req.url.startsWith(abs('assets/')) && !ASSET_URLS.has(req.url)) await runtime.delete(req);
      await self.clients.claim();
    })(),
  );
});

// The page asks for this when the person presses Reload on the update banner.
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

const timeout = (ms) => new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms));

/** Pages: the network first, so a new version shows when online; the saved copy when offline. */
async function page(req) {
  const shell = await caches.open(SHELL);
  try {
    const res = await Promise.race([fetch(req), timeout(4000)]);
    const path = new URL(req.url).pathname;
    if (res.ok && (path === new URL(INDEX).pathname || path === new URL(scope).pathname)) await shell.put(INDEX, res.clone());
    return res;
  } catch {
    const url = new URL(req.url);
    url.search = '';
    url.hash = '';
    const own = (await caches.match(url.href)) ?? (url.href === scope ? await shell.match(INDEX) : undefined);
    return own ?? (await shell.match(INDEX)) ?? Response.error();
  }
}

/** Files whose names change with each build never change in place: the saved copy is always right. */
async function cacheFirst(req, cacheName) {
  const hit = await caches.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) await (await caches.open(cacheName)).put(req, res.clone());
  return res;
}

/** Files that keep their name: answer from the saved copy at once and refresh it for next time. */
async function staleWhileRevalidate(req, cacheName) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(req);
  const fresh = fetch(req)
    .then((res) => {
      if (res.ok || res.type === 'opaque') cache.put(req, res.clone());
      return res;
    })
    .catch(() => hit ?? Response.error());
  return hit ?? fresh;
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.href.startsWith(scope)) {
    if (req.mode === 'navigate') return event.respondWith(page(req));
    if (url.search) return;
    if (url.href.startsWith(abs('assets/'))) return event.respondWith(cacheFirst(req, RUNTIME));
    return event.respondWith(caches.match(req).then((hit) => hit ?? staleWhileRevalidate(req, RUNTIME)));
  }
  if (FONT_HOSTS.includes(url.hostname)) event.respondWith(staleWhileRevalidate(req, FONTS));
});
