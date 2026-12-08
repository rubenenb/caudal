// Caudal · service worker: red primero (3 s) y, si no hay conexión, lo guardado.
const CACHE = 'caudal-97dd235af8';
const CORE = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if(req.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const net = fetch(req).then(r => { if(r && r.ok) cache.put(req, r.clone()); return r; });
    const timeout = new Promise(res => setTimeout(() => res(null), 3000));
    try{
      const r = await Promise.race([net, timeout]);
      if(r) return r;
    }catch(err){}
    const hit = await cache.match(req, {ignoreSearch: true}) || (req.mode === 'navigate' ? await cache.match('./index.html') : null);
    if(hit) return hit;
    return net;
  })());
});
