// Vite replaces this marker with a fingerprint of the built release.
const CACHE_NAME = 'beyondcampus-pwa-__RELEASE_CACHE_ID__';
const APP_SHELL = ['/', '/index.html', '/favicon.svg', '/manifest.webmanifest'];
const fresh = path => new Request(new URL(path, self.location.origin), { cache: 'reload' });
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    // Cache a complete matching release before replacing the previous worker.
    await cache.addAll(APP_SHELL.map(fresh));
    const html = await (await cache.match('/index.html')).text();
    const assets = [...html.matchAll(/(?:src|href)=["'](\/assets\/[^"']+)["']/g)].map(m => m[1]);
    await cache.addAll([...new Set(assets)].map(fresh));
    // Do not force reload or replace the worker of an open assessment.
    // It activates normally once the old clients close.
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith('beyondcampus-pwa-') && key !== CACHE_NAME) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  const navigation = request.mode === 'navigate';
  const asset = url.pathname.startsWith('/assets/');
  if (!navigation && !asset && !APP_SHELL.includes(url.pathname)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    try {
      // Always check the network for navigations. Keep the offline HTML tied to
      // its precached assets; never cache individual routes or auth query strings.
      const response = await fetch(request, navigation ? { cache: 'no-cache' } : undefined);
      if (asset && response.ok && !response.redirected) await cache.put(request, response.clone());
      return response;
    } catch {
      return (navigation ? await cache.match('/index.html') : await cache.match(request)) ||
        new Response('Offline resource unavailable', {status:503});
    }
  })());
});
