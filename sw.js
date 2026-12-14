const CACHE = 'rotafirma-catalog-v71';
const CACHE_PREFIX = /^(?:rotafirma|bridgeturkey)-catalog-/;
const ASSETS = ['./manifest.webmanifest', './manifest.webmanifest?v=rotafirma', './rota-full.webp', './bridgeturkey-rota-192.png', './bridgeturkey-rota-512.png', './bridgeturkey-rota-splash-tr-en.webp', './bridgeturkey-rota-splash-pc.webp'];
const SHELL = './index.html';
const FIRMS = './firms.json';
const GALLERIES = './firm-galleries.json';
const CRITICAL = [SHELL, FIRMS, GALLERIES];

async function valid(response, key) {
  if (!response || !response.ok || response.headers.get('content-length') === '0') return false;
  try {
    if (key === SHELL) {
      const html = await response.clone().text();
      return html.includes('id="rf-catalog-main"') && /<\/html>\s*$/i.test(html);
    }
    const value = await response.clone().json();
    return key === FIRMS
      ? Array.isArray(value) && typeof value[0]?.name === 'string'
      : !!value && typeof value === 'object' && !Array.isArray(value) &&
        Array.isArray(Object.values(value)[0]?.photos);
  } catch (_) { return false; }
}

async function save(store, key, response) {
  try { await store.put(key, response.clone()); } catch (_) {}
}

async function latest(request, key) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const result = await fetch(request, {cache:'no-store', signal:controller.signal});
    return await valid(result, key) ? result : null;
  } catch (_) { return null; } finally { clearTimeout(timer); }
}

async function cached(store, key) {
  try {
    const current = await store.match(key);
    if (await valid(current, key)) return current;
    const keys = (await caches.keys()).filter(name => CACHE_PREFIX.test(name) && name !== CACHE).reverse();
    for (const name of keys) {
      const old = await (await caches.open(name)).match(key);
      if (await valid(old, key)) { await save(store, key, old); return old; }
    }
  } catch (_) {}
  return null;
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const store = await caches.open(CACHE);
    await Promise.allSettled(CRITICAL.map(async key => {
      // Migrate a known-good copy before attempting the network. An empty HTTP 200
      // must never overwrite that copy during a host or CDN incident.
      const restored = await cached(store, key);
      if (restored) return;
      const fresh = await latest(new URL(key, self.registration.scope), key);
      if (fresh) await save(store, key, fresh);
    }));
    await self.skipWaiting();
    // Optional assets are cached when requested, without blocking installation.
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const store = await caches.open(CACHE);
    const complete = await Promise.all(CRITICAL.map(key => cached(store, key)));
    if (complete.every(Boolean)) {
      const keys = await caches.keys();
      await Promise.all(keys.filter(key => CACHE_PREFIX.test(key) && key !== CACHE).map(key => caches.delete(key)));
    }
    await self.clients.claim();
  })());
});

async function criticalResponse(request, key) {
  const store = await caches.open(CACHE);
  const fresh = await latest(request, key);
  if (fresh) { await save(store, key, fresh); return fresh; }
  const previous = await cached(store, key);
  if (previous) {
    if (key === SHELL) return previous;
    // Label the served copy, not the stored response. A later successful
    // network fetch must never inherit the fallback marker.
    return new Response(previous.body, {headers:{
      'Content-Type':'application/json; charset=utf-8',
      'Cache-Control':'no-store',
      'X-RotaFirma-Fallback':'1'
    }});
  }
  if (key === SHELL) {
    const url = new URL(request.url);
    const alternate = new URL(url.pathname.endsWith('/index.html') ? './' : SHELL, self.registration.scope);
    alternate.search = url.search;
    const recovered = await latest(alternate, key);
    if (recovered) { await save(store, key, recovered); return recovered; }
  }
  return new Response('RotaFirma: katalog geçici olarak yüklenemedi. / Catalog temporarily unavailable.', {
    status:503, headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}
  });
}

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  const root = new URL(self.registration.scope).pathname;
  if (event.request.mode === 'navigate' && (url.pathname === root || url.pathname === new URL(SHELL, self.registration.scope).pathname)) {
    event.respondWith(criticalResponse(event.request, SHELL));
    return;
  }
  const dataKey = [FIRMS, GALLERIES].find(key => url.pathname === new URL(key, self.registration.scope).pathname);
  if (dataKey) { event.respondWith(criticalResponse(event.request, dataKey)); return; }
  const asset = ASSETS.find(key => url.href === new URL(key, self.registration.scope).href);
  if (asset) {
    event.respondWith((async () => {
      const store = await caches.open(CACHE);
      const saved = await store.match(asset);
      if (saved) return saved;
      const result = await fetch(event.request);
      if (result.ok && result.headers.get('content-length') !== '0') await save(store, asset, result);
      return result;
    })());
  }
});
