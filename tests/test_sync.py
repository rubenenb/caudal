"""Prueba de sincronización con un GitHub simulado: varios dispositivos, conflictos, borrados y sin conexión.
También comprueba que la versión instalable funciona sin conexión (service worker)."""
import base64, gzip, hashlib, json, re, sys, threading, functools
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from urllib.parse import urlparse, unquote
from playwright.sync_api import sync_playwright

WEB = Path(__file__).resolve().parent.parent
PORT = 8765
TOKEN = 'github_pat_TEST'
STORE = {'files': {}, 'private': True, 'offline': set(), 'puts': 0}
errs = []

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Quiet, directory=str(WEB)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{PORT}/'

CORS = {'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Authorization, Content-Type, Accept, X-GitHub-Api-Version', 'Access-Control-Allow-Methods': 'GET, PUT, OPTIONS'}
def gh(dev):
    def handler(route, request):
        if dev in STORE['offline']:
            return route.abort('internetdisconnected')
        u = urlparse(request.url); path = unquote(u.path)
        if request.method == 'OPTIONS':
            return route.fulfill(status=204, headers=CORS)
        if request.headers.get('authorization') != 'Bearer ' + TOKEN:
            return route.fulfill(status=401, headers=CORS, body='{"message":"Bad credentials"}')
        if re.match(r'^/repos/[^/]+/[^/]+/comments$', path): return route.fulfill(status=200, headers=CORS, content_type='application/json', body='[]')   # bandeja de Apple Pay vacía
        if re.match(r'^/repos/[^/]+/[^/]+/commits$', path): return route.fulfill(status=200, headers=CORS, content_type='application/json', body='[{"sha": "0123456789abcdef0123456789abcdef01234567"}]')
        m = re.match(r'^/repos/([^/]+)/([^/]+)(?:/contents/(.*))?$', path)
        if not m: return route.fulfill(status=404, headers=CORS, body='{}')
        if m.group(2) not in ('caudal-datos', 'pulso-datos'): return route.fulfill(status=404, headers=CORS, body='{}')
        cp = m.group(3)
        if cp is None:
            return route.fulfill(status=200, headers=CORS, content_type='application/json', body=json.dumps({'full_name': 'u/caudal-datos', 'private': STORE['private']}))
        files = STORE['files']
        if request.method == 'GET':
            if cp in files:
                f = files[cp]
                if 'raw' in (request.headers.get('accept') or ''):
                    return route.fulfill(status=200, headers=CORS, body=f['b'], content_type='application/octet-stream')
                return route.fulfill(status=200, headers=CORS, content_type='application/json', body=json.dumps({'sha': f['sha'], 'content': base64.b64encode(f['b']).decode(), 'encoding': 'base64'}))
            kids = [k for k in files if k.startswith(cp + '/')]
            if kids:
                return route.fulfill(status=200, headers=CORS, content_type='application/json', body=json.dumps([{'name': k.split('/')[-1], 'path': k, 'sha': files[k]['sha'], 'type': 'file'} for k in kids]))
            return route.fulfill(status=404, headers=CORS, body='{"message":"Not Found"}')
        if request.method == 'PUT':
            body = json.loads(request.post_data)
            cur = files.get(cp)
            if cur and body.get('sha') != cur['sha']:
                return route.fulfill(status=409, headers=CORS, body='{"message":"conflict"}')
            if not cur and body.get('sha'):
                return route.fulfill(status=422, headers=CORS, body='{"message":"sha"}')
            b = base64.b64decode(body['content'])
            sha = hashlib.sha1(b).hexdigest()
            files[cp] = {'b': b, 'sha': sha}
            STORE['puts'] += 1
            return route.fulfill(status=200 if cur else 201, headers=CORS, content_type='application/json', body=json.dumps({'content': {'sha': sha, 'path': cp}}))
        return route.fulfill(status=405, headers=CORS, body='{}')
    return handler

def remote(name):
    f = STORE['files'].get('caudal/' + name)
    return json.loads(gzip.decompress(f['b'])) if f else None

def device(b, name, mobile=False):
    ctx = b.new_context(viewport={'width': 390, 'height': 844} if mobile else {'width': 1280, 'height': 860}, is_mobile=mobile, has_touch=mobile)
    ctx.route('https://api.github.com/**', gh(name))
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errs.append(f'{name}: {e}'))
    pg.on('console', lambda m: errs.append(f'{name} console: {m.text}') if m.type == 'error' else None)
    pg.goto(URL); pg.wait_for_timeout(400)
    return ctx, pg

def start_empty(pg):
    pg.click('.sh-f >> text=Empezar con mis datos'); pg.wait_for_timeout(150)

def connect(pg, choice=None):
    pg.evaluate("location.hash='ajustes'"); pg.wait_for_timeout(200)
    pg.fill('#gh-o', 'u'); pg.fill('#gh-r', 'caudal-datos'); pg.fill('#gh-t', TOKEN)
    pg.click('[data-act="gh-connect"]'); pg.wait_for_timeout(700)
    if choice:
        pg.click(f'[data-act="gh-mode"][data-v="{choice}"]')
    pg.wait_for_timeout(900)

sync = lambda pg: pg.evaluate("ghSync()")
txs = lambda pg: pg.evaluate("S.tx.map(t => t.c + ':' + t.a).sort()")
add_tx = lambda pg, c, a, d='2026-12-03': pg.evaluate(f"(() => {{ S.tx.push({{id: uid(), t: 'g', a: {a}, d: '{d}', c: '{c}', cat: 'sup', acc: S.acc[0].id, ts: Date.now()}}); sortTx(); save(); }})()")
def check(cond, msg):
    print(('OK  ' if cond else 'MAL ') + msg)
    if not cond: errs.append('FALLO: ' + msg)

with sync_playwright() as p:
    b = p.chromium.launch()
    # 1. A crea datos y conecta (repo vacío → sube)
    ca, A = device(b, 'A'); start_empty(A)
    A.evaluate("S.acc.push({id: 'acc1', n: 'Cuenta nómina', type: 'cc', open: 0, vals: [{d: '2026-12-01', v: 1000}]}); save()")
    add_tx(A, 'MERCADONA', 40); add_tx(A, 'LIDL', 25, '2025-11-03')
    connect(A)
    check(remote('base.json.gz') is not None and remote('mov-2026.json.gz') is not None and remote('mov-2025.json.gz') is not None, 'A sube base, mov-2026 y mov-2025')
    check(any(k.startswith('acc/') for k in remote('base.json.gz')['p']), 'la cuenta está en el repositorio')
    # 2. B vacío conecta → toma los del repositorio
    cb, B = device(b, 'B', mobile=True); start_empty(B); connect(B)
    check(txs(B) == txs(A) and B.evaluate("S.acc.length") == 1, 'B recibe cuentas y movimientos de A')
    check(B.evaluate("accBal('acc1')") == A.evaluate("accBal('acc1')"), 'mismo saldo en los dos')
    # 3. cambios distintos en cada uno
    add_tx(B, 'FROIZ', 12)
    A.evaluate("(() => { const t = S.tx.find(x => x.c === 'MERCADONA'); t.c = 'MERCADONA VIGO'; save(); })()")
    sync(A); sync(B); sync(A)
    check(txs(A) == txs(B) and 'MERCADONA VIGO:40' in txs(A) and 'FROIZ:12' in txs(A), 'cambios distintos: se juntan en los dos')
    # 4. borrado
    A.evaluate("S.tx = S.tx.filter(t => t.c !== 'FROIZ'); save()"); sync(A); sync(B)
    check('FROIZ:12' not in txs(B), 'un borrado en A desaparece en B')
    # 5. el mismo registro en los dos: gana el último
    A.evaluate("S.tx.find(t => t.c === 'LIDL').a = 10; save()"); A.wait_for_timeout(30)
    B.evaluate("S.tx.find(t => t.c === 'LIDL').a = 20; save()")
    sync(A); sync(B); sync(A)
    check(txs(A) == txs(B) and 'LIDL:20' in txs(A), 'mismo movimiento cambiado en los dos: gana el más reciente')
    # 6. sin conexión
    STORE['offline'].add('B'); B.evaluate("Object.defineProperty(navigator, 'onLine', {get: () => false, configurable: true})")
    add_tx(B, 'GADIS', 33); r = sync(B)
    check(r is False and B.evaluate("GSTAT.st") == 'offline', 'sin conexión: no falla y queda pendiente')
    STORE['offline'].discard('B'); B.evaluate("Object.defineProperty(navigator, 'onLine', {get: () => true, configurable: true})")
    sync(B); sync(A)
    check('GADIS:33' in txs(A), 'al volver la conexión se sube lo pendiente')
    # 7. ajustes, categorías, inversiones y fijos viajan
    A.evaluate("S.set.rate = 25; S.cats.find(c => c.id === 'res').b = 222; S.rec.push({id: 'r1', n: 'Alquiler', k: 'g', a: 450, f: 1, d0: '2026-12-01', cat: 'viv', acc: 'acc1', kw: 'alquiler', on: true}); S.inv.assets.push({id: 'a1', n: 'Bitcoin', sym: 'BTC', type: 'cri', cur: 'EUR', src: 'cg', cg: 'bitcoin', ph: [], price: 80000, pd: '2026-12-01'}); S.inv.ops.push({id: 'o1', as: 'a1', d: '2026-11-01', k: 'buy', q: .01, p: 70000, fee: 1, fx: 1, acc: ''}); S.set.theme = 'dark'; save()")
    sync(A); sync(B)
    check(B.evaluate("S.set.rate") == 25 and B.evaluate("catById('res').b") == 222 and B.evaluate("S.rec.length") == 1 and B.evaluate("Math.round(portfolio().value)") == 800, 'ajustes, presupuesto, fijos e inversiones llegan a B')
    check(B.evaluate("S.set.theme") != 'dark', 'el tema (claro/oscuro) es de cada dispositivo')
    check(B.evaluate("S.cats.map(c => c.id).join()") == A.evaluate("S.cats.map(c => c.id).join()"), 'mismo orden de categorías')
    # 8. C tiene datos propios → Juntar
    cc, C = device(b, 'C'); start_empty(C)
    C.evaluate("S.acc.push({id: 'accC', n: 'Efectivo', type: 'ef', open: 50}); save()"); add_tx(C, 'CAFE', 2)
    connect(C, 'merge')
    sync(A)
    check('CAFE:2' in txs(A) and A.evaluate("S.acc.length") == 2 and C.evaluate("S.rec.length") == 1, 'Juntar: lo de C llega a A y lo del repositorio a C')
    check(C.evaluate("S.set.rate") == 25, 'Juntar: en lo que coincide manda el repositorio')
    # 9. sin cambios no se sube nada
    n0 = STORE['puts']; sync(A); sync(B); sync(C)
    check(STORE['puts'] == n0, 'sin cambios no hay subidas')
    # 10. repo público → se niega
    STORE['private'] = False
    cd, D = device(b, 'D'); start_empty(D); connect(D)
    check('público' in D.inner_text('#gh-msg'), 'un repositorio público se rechaza')
    STORE['private'] = True
    # 11. clave mala
    D.fill('#gh-t', 'mala'); D.click('[data-act="gh-connect"]'); D.wait_for_timeout(600)
    check('clave' in D.inner_text('#gh-msg').lower() or 'acceso' in D.inner_text('#gh-msg'), 'clave inválida: mensaje claro')
    # 12. funciona sin conexión (service worker)
    ce = b.new_context(); E = ce.new_page(); E.goto(URL); E.wait_for_timeout(1500); E.reload(); E.wait_for_timeout(1200)
    ctrl = E.evaluate("!!navigator.serviceWorker.controller")
    ce.set_offline(True); E.reload(); E.wait_for_timeout(800)
    check(ctrl and 'Caudal' in E.inner_text('body'), 'sin conexión la app abre igual (service worker)')
    man = E.evaluate("fetch('manifest.webmanifest').then(r => r.json()).then(j => j.short_name)")
    check(man == 'Caudal', 'manifest disponible sin conexión')
    b.close()
srv.shutdown()
print('\n'.join(errs) if errs else 'TODO BIEN')
