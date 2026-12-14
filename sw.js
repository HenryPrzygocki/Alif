/* Alif — works offline for what you have opened before.
   Network first, always: with a connection you get the latest files, exactly as without this.
   Only when the network fails is the copy from your last visit used. Recitation audio (from other
   sites) does not pass through here: a surah you choose to keep offline is stored by the page itself
   (js/quran.js, cache 'alif-audio') and played from there. */
const CACHE = 'alif-v1';

self.addEventListener('install', e => { self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(self.clients.claim()); });

// the page's own files from the first visit (fetched before this worker existed)
self.addEventListener('message', e => {
  const urls = e.data && e.data.cache;
  if (!Array.isArray(urls)) return;
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(urls.filter(u => new URL(u).origin === self.location.origin).map(async u => {
      if (await cache.match(u)) return;
      try { const res = await fetch(u); if (res.ok && res.status === 200) await cache.put(u, res); } catch (err) { /* offline already: skip */ }
    }));
  })());
});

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
