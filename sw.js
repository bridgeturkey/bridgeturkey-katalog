const CACHE = 'rotafirma-catalog-v65';
const ASSETS = ['./', './index.html', './firms.json', './firm-galleries.json', './manifest.webmanifest', './manifest.webmanifest?v=rotafirma', './rota-full.webp', './bridgeturkey-rota-192.png', './bridgeturkey-rota-512.png', './bridgeturkey-rota-splash-tr-en.webp', './bridgeturkey-rota-splash-pc.webp'];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(ASSETS.map(path=>new Request(path,{cache:'reload'}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(key => (key.startsWith('bridgeturkey-catalog-') || key.startsWith('rotafirma-catalog-')) && key !== CACHE)
          .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // Navigation must not serve an older search UI while a connection is available.
  const canonicalPage = new URL('index.html', self.registration.scope);
  const rootPath = new URL(self.registration.scope).pathname;
  if (event.request.mode === 'navigate' && (url.pathname === rootPath || url.pathname === canonicalPage.pathname)) {
    event.respondWith((async () => {
      const store = await caches.open(CACHE);
      try {
        const response = await fetch(event.request, { cache: 'no-store' });
        if (response.ok) {
          const copy = response.clone();
          try { await store.put(canonicalPage, copy); } catch (_) {}
          return response;
        }
      } catch (_) {}
      return (await store.match(canonicalPage)) || (await store.match(event.request)) ||
        new Response('RotaFirma: çevrimdışı / offline', {status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
    })());
    return;
  }

  const freshPath = ['./firms.json','./firm-galleries.json'].find(path => url.pathname.endsWith(path.slice(1)));
  if (freshPath) {
    event.respondWith(
      fetch(event.request, { cache: 'no-store' })
        .then(response => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then(cache => cache.put(freshPath, copy));
          }
          return response;
        })
        .catch(() => caches.match(freshPath))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then(cached => cached || fetch(event.request))
  );
});
