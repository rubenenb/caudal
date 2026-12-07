#!/usr/bin/env python3
"""Genera la versión instalable (PWA) de Caudal en web/: index.html, sw.js, manifest e iconos."""
import hashlib, json, re
from pathlib import Path

ROOT = Path(__file__).parent
DIST = ROOT / 'dist' / 'Caudal Finanzas.html'
WEB = ROOT   # GitHub Pages publica la raíz del repositorio
(WEB / 'icons').mkdir(parents=True, exist_ok=True)

html = DIST.read_text(encoding='utf-8')
head_extra = """<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Caudal">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
"""
html = html.replace('<link rel="icon"', head_extra + '<link rel="icon"', 1)
sw_reg = """<script>
if('serviceWorker' in navigator && /^https?:$/.test(location.protocol)){
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
</script>
"""
html = html.replace('</body>', sw_reg + '</body>', 1)
(WEB / 'index.html').write_text(html, encoding='utf-8')

version = hashlib.sha1(html.encode()).hexdigest()[:10]
sw = """// Caudal · service worker: red primero (3 s) y, si no hay conexión, lo guardado.
const CACHE = 'caudal-%s';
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
""" % version
(WEB / 'sw.js').write_text(sw, encoding='utf-8')

manifest = {
  "name": "Caudal · Finanzas personales", "short_name": "Caudal", "lang": "es",
  "description": "Gastos, presupuesto, deudas, ahorro e inversiones.",
  "start_url": "./", "scope": "./", "display": "standalone", "orientation": "portrait",
  "background_color": "#f5f7fb", "theme_color": "#0f1b2e",
  "icons": [
    {"src": "icons/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any"},
    {"src": "icons/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any"},
    {"src": "icons/icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"}
  ]
}
(WEB / 'manifest.webmanifest').write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding='utf-8')

# iconos (render del logo con Chrome)
LOGO = '<path d="M{a} {b}c{c} -{d} {e} -{d} {f} 0s{e} {d} {f} 0" fill="none" stroke="#f2a93b" stroke-width="{w}" stroke-linecap="round" opacity="{o}"/>'
def svg(size, pad, radius):
    s = size; inner = s - 2 * pad; x0 = pad + inner * .14; w = inner * .72
    y1, y2 = pad + inner * .64, pad + inner * .40
    def wave(y, o):
        h = inner * .2; return f'<path d="M{x0} {y} c{w*.19} -{h} {w*.31} -{h} {w*.5} 0 s{w*.31} {h} {w*.5} 0" fill="none" stroke="#f2a93b" stroke-width="{inner*.085}" stroke-linecap="round" opacity="{o}"/>'
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{s}" height="{s}" viewBox="0 0 {s} {s}"><rect width="{s}" height="{s}" rx="{radius}" fill="#0f1b2e"/>{wave(y2, .45)}{wave(y1, 1)}</svg>'
specs = [('icon-192.png', 192, 24, 40), ('icon-512.png', 512, 64, 108), ('icon-maskable-512.png', 512, 96, 0), ('apple-touch-icon.png', 180, 22, 0)]
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch()
    for name, size, pad, rad in specs:
        pg = b.new_page(viewport={'width': size, 'height': size})
        pg.set_content(f'<html><body style="margin:0;background:transparent">{svg(size, pad, rad)}</body></html>')
        pg.screenshot(path=str(WEB / 'icons' / name), omit_background=True, clip={'x': 0, 'y': 0, 'width': size, 'height': size})
        pg.close()
    b.close()
print('web/ listo · versión', version)
