/* Alif — works offline for what you have opened before.
   Network first: with a connection you get the latest files, exactly as without this.
   Only when the network fails, or hangs for 3.5 s, is the copy from your last visit used. Recitation audio (from other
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

// once one request has waited out its 3.5 s, the connection is hanging: for a while the next ones (the page's
// scripts, then the surah's text) take the stored copy at once instead of each waiting 3.5 s in turn
let hangingUntil = 0;
self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;   // audio and APIs: straight to the network
  // network first; but a connection that hangs (one bar, captive Wi-Fi) must not leave the app blank:
  // after 3.5 s the copy from the last visit answers, and the network's answer still updates it for next time
  let putting = null;
  const net = fetch(req).then(res => {
    if (res.ok && res.type === 'basic') {
      const copy = res.clone();
      putting = (async () => {
        const cache = await caches.open(CACHE);
        await cache.put(req, copy);
        // keep one copy per file: drop the same file from older versions (?v=…)
        const keys = await cache.keys();
        await Promise.all(keys.filter(k => { const u = new URL(k.url); return u.pathname === url.pathname && u.search !== url.search; }).map(k => cache.delete(k)));
      })();
    }
    hangingUntil = 0;   // an answer came: the connection works
    return res;
  });
  e.waitUntil(net.then(() => putting).catch(() => {}));
  const navigate = req.mode === 'navigate';
  const home = async cache => await cache.match(new URL('./', self.location).href, { ignoreSearch: true }) || await cache.match(new URL('index.html', self.location).href, { ignoreSearch: true });
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const slow = new Promise(r => setTimeout(r, Date.now() < hangingUntil ? 150 : 3500, 'slow'));
      const first = await Promise.race([net, slow]);
      if (first !== 'slow') return first;
      hangingUntil = Date.now() + 45000;
      // only the very same file (same ?v=): a page from the last visit never mixes with files of a newer version
      const same = await cache.match(req) || (navigate ? await home(cache) : null);
      return same || await net;
    } catch (err) {
      const hit = await cache.match(req) || await cache.match(req, { ignoreSearch: true }) || (navigate ? await home(cache) : null);
      if (hit) return hit;
      throw err;
    }
  })());
});
