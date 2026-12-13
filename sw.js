/* Alif — works offline for what you have opened before.
   Network first, always: with a connection you get the latest files, exactly as without this.
   Only when the network fails is the copy from your last visit used. Recitation audio (from other
   sites) is not stored: it is far too big. */
const CACHE = 'alif-v1';

self.addEventListener('install', e => { self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(self.clients.claim()); });

self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;   // audio and APIs: straight to the network
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(req);
      if (res.ok && res.type === 'basic') {
        const copy = res.clone();
        e.waitUntil((async () => {
          await cache.put(req, copy);
          // keep one copy per file: drop the same file from older versions (?v=…)
          const keys = await cache.keys();
          await Promise.all(keys.filter(k => { const u = new URL(k.url); return u.pathname === url.pathname && u.search !== url.search; }).map(k => cache.delete(k)));
        })());
      }
      return res;
    } catch (err) {
      const hit = await cache.match(req) || await cache.match(req, { ignoreSearch: true })
        || (req.mode === 'navigate' ? await cache.match(new URL('./', self.location).href, { ignoreSearch: true }) || await cache.match(new URL('index.html', self.location).href, { ignoreSearch: true }) : null);
      if (hit) return hit;
      throw err;
    }
  })());
});
