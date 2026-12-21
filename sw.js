/* Alif — works offline for what you have opened before.
   Network first: with a connection you get the latest files, exactly as without this. The scripts, the stylesheet and
   the data are the exception: their URLs carry a hash of their own content (tools/stamp.py; a data file: its folder's),
   so a copy kept here is the very same file and answers at once, and a release fetches only what it changed.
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

// a file's copy for next time: one per file, the same file from older versions (?v=…) dropped
async function keep(req, url, res) {
  const cache = await caches.open(CACHE);
  await cache.put(req, res);
  const keys = await cache.keys();
  await Promise.all(keys.filter(k => { const u = new URL(k.url); return u.pathname === url.pathname && u.search !== url.search; }).map(k => cache.delete(k)));
}

// once one request has waited out its 3.5 s, the connection is hanging: for a while the next ones (the page's
// scripts, then the surah's text) take the stored copy at once instead of each waiting 3.5 s in turn
let hangingUntil = 0;
self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;   // audio and APIs: straight to the network
  // a hash of the content in ?v= (code and data; a release's time, 14 digits, is not one): the same URL is the same file,
  // so a copy kept here answers at once, with no download on mobile data and no wait on one bar; a change, a new URL
  if (url.searchParams.get('v') && !/^\d{14}$/.test(url.searchParams.get('v'))) {
    e.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(req);
      if (hit) return hit;
      try {
        const res = await fetch(req);
        if (res.ok && res.type === 'basic') e.waitUntil(keep(req, url, res.clone()));
        return res;
      } catch (err) {   // no connection and never fetched in this version: the copy of an older one, if any
        const old = await cache.match(req, { ignoreSearch: true });
        if (old) return old;
        throw err;
      }
    })());
    return;
  }
  // network first; but a connection that hangs (one bar, captive Wi-Fi) must not leave the app blank:
  // after 3.5 s the copy from the last visit answers, and the network's answer still updates it for next time
  let putting = null;
  const net = fetch(req).then(res => {
    if (res.ok && res.type === 'basic') putting = keep(req, url, res.clone());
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
