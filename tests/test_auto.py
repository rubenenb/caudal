"""Movimientos que se apuntan solos: fijos, cuotas y cargos de tarjeta al llegar su fecha, y pagos de Apple Pay
que un atajo del iPhone deja en caudal/inbox/ (GitHub simulado). También la conciliación con el extracto."""
import time, base64, gzip, hashlib, json, re, threading, functools, tempfile
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from urllib.parse import urlparse, unquote
from playwright.sync_api import sync_playwright

WEB = Path(__file__).resolve().parent.parent
PORT = 8766
TOKEN = 'github_pat_TEST'
STORE = {'files': {}, 'deletes': 0}
errs = []
NOTFOUND = []

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Quiet, directory=str(WEB)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{PORT}/'
CORS = {'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Authorization, Content-Type, Accept, X-GitHub-Api-Version', 'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS'}

def gh(route, request):
    u = urlparse(request.url); path = unquote(u.path)
    if request.method == 'OPTIONS': return route.fulfill(status=204, headers=CORS)
    if request.headers.get('authorization') != 'Bearer ' + TOKEN: return route.fulfill(status=401, headers=CORS, body='{}')
    mc = re.match(r'^/repos/[^/]+/caudal-datos/(commits|comments)(?:/([^/]+))?(/comments)?$', path)
    if mc:
        J = lambda st, o: route.fulfill(status=st, headers=CORS, content_type='application/json', body=json.dumps(o))
        coms = STORE.setdefault('comments', [])
        if mc.group(1) == 'commits' and not mc.group(2): return J(200, [{'sha': SHA}] if STORE['files'] else [])
        if mc.group(1) == 'commits' and mc.group(3) and request.method == 'POST':
            if mc.group(2) != SHA: return J(422, {})
            STORE['cid'] = STORE.get('cid', 1000) + 1
            c = {'id': STORE['cid'], 'body': json.loads(request.post_data)['body'], 'created_at': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())}
            coms.append(c); return J(201, c)
        if mc.group(1) == 'comments' and not mc.group(2): return J(200, coms)
        if mc.group(1) == 'comments' and request.method == 'DELETE':
            hit = [c for c in coms if str(c['id']) == mc.group(2)]
            if not hit: return J(404, {})
            coms.remove(hit[0]); STORE['deletes'] += 1; return route.fulfill(status=204, headers=CORS)
        return J(405, {})
    m = re.match(r'^/repos/([^/]+)/([^/]+)(?:/contents/(.*))?$', path)
    if not m or m.group(2) != 'caudal-datos': return route.fulfill(status=404, headers=CORS, body='{}')
    cp, files = m.group(3), STORE['files']
    if cp is None: return route.fulfill(status=200, headers=CORS, content_type='application/json', body=json.dumps({'private': True}))
    if request.method == 'GET':
        if cp in files:
            f = files[cp]
            if 'raw' in (request.headers.get('accept') or ''): return route.fulfill(status=200, headers=CORS, body=f['b'], content_type='application/octet-stream')
            return route.fulfill(status=200, headers=CORS, content_type='application/json', body=json.dumps({'sha': f['sha'], 'content': base64.encodebytes(f['b']).decode(), 'encoding': 'base64'}))
        kids = {}
        for k in files:
            if k.startswith(cp + '/'):
                rest = k[len(cp) + 1:]
                if '/' in rest: kids[rest.split('/')[0]] = {'name': rest.split('/')[0], 'type': 'dir', 'sha': 'd'}
                else: kids[rest] = {'name': rest, 'path': k, 'sha': files[k]['sha'], 'type': 'file'}
        if kids: return route.fulfill(status=200, headers=CORS, content_type='application/json', body=json.dumps(list(kids.values())))
        return route.fulfill(status=404, headers=CORS, body='{"message":"Not Found"}')
    if request.method == 'PUT':
        body = json.loads(request.post_data); cur = files.get(cp)
        if cur and body.get('sha') != cur['sha']: return route.fulfill(status=409, headers=CORS, body='{}')
        if not cur and body.get('sha'): return route.fulfill(status=422, headers=CORS, body='{}')
        b = base64.b64decode(body['content']); sha = hashlib.sha1(b).hexdigest(); files[cp] = {'b': b, 'sha': sha}
        return route.fulfill(status=200 if cur else 201, headers=CORS, content_type='application/json', body=json.dumps({'content': {'sha': sha}}))
    if request.method == 'DELETE':
        body = json.loads(request.post_data or '{}'); cur = files.get(cp)
        if not cur: return route.fulfill(status=404, headers=CORS, body='{}')
        if body.get('sha') != cur['sha']: return route.fulfill(status=409, headers=CORS, body='{}')
        del files[cp]; STORE['deletes'] += 1
        return route.fulfill(status=200, headers=CORS, content_type='application/json', body='{}')
    return route.fulfill(status=405, headers=CORS, body='{}')

SHA = '0123456789abcdef0123456789abcdef01234567'
def comment(text, when):
    """Lo que hace la automatización del iPhone: POST de un comentario de texto"""
    STORE['cid'] = STORE.get('cid', 1000) + 1
    STORE.setdefault('comments', []).append({'id': STORE['cid'], 'body': text, 'created_at': when})
def inbox(name, text):
    """Lo que hace el atajo del iPhone: PUT de un .txt en caudal/inbox/"""
    b = text.encode(); STORE['files']['caudal/inbox/' + name] = {'b': b, 'sha': hashlib.sha1(b).hexdigest()}
def check(cond, msg):
    print(('OK  ' if cond else 'MAL ') + msg)
    if not cond: errs.append('FALLO: ' + msg)

def device(b, name, mobile=False):
    ctx = b.new_context(viewport={'width': 390, 'height': 844} if mobile else {'width': 1280, 'height': 900}, is_mobile=mobile, has_touch=mobile)
    ctx.route('https://api.github.com/**', gh)
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errs.append(f'{name}: {e}'))
    pg.on('console', lambda m: errs.append(f'{name} console: {m.text}') if m.type == 'error' and '404' not in m.text else None)
    pg.on('response', lambda r: NOTFOUND.append(f'{name} {r.request.method} {unquote(urlparse(r.url).path)}') if r.status == 404 else None)
    pg.goto(URL); pg.wait_for_timeout(400)
    pg.click('.sh-f >> text=Empezar con mis datos'); pg.wait_for_timeout(150)
    return ctx, pg

def connect(pg):
    pg.evaluate("location.hash='ajustes'"); pg.wait_for_timeout(200)
    pg.fill('#gh-o', 'u'); pg.fill('#gh-r', 'caudal-datos'); pg.fill('#gh-t', TOKEN)
    pg.click('[data-act="gh-connect"]'); pg.wait_for_timeout(1200)

def sync(pg):
    pg.evaluate("ghSync()"); pg.wait_for_timeout(700)

def import_csv(pg, rows, acc_name):
    f = Path(tempfile.mkdtemp()) / 'extracto.csv'
    f.write_text('Fecha;Concepto;Importe\n' + '\n'.join(';'.join(r) for r in rows), encoding='utf-8')
    pg.set_input_files('#file-in', str(f)); pg.wait_for_timeout(500)
    sel = pg.query_selector('.sheet select[data-on="imp-acc"]')
    if sel: pg.select_option('.sheet select[data-on="imp-acc"]', label=acc_name); pg.wait_for_timeout(200)
    summary = pg.inner_text('.sum-line') if pg.query_selector('.sum-line') else ''
    pg.click('[data-act="imp-go"]'); pg.wait_for_timeout(400)
    return summary

with sync_playwright() as p:
    b = p.chromium.launch()
    # ---------- 1. fijos, cuotas y cargos que se apuntan solos ----------
    ca, A = device(b, 'A')
    A.evaluate("""(() => {
      const T = today();
      S.acc.push({id: 'cc', n: 'Cuenta nómina', type: 'cc', open: 2000}, {id: 'visa', n: 'Visa', type: 'tc', open: -600, lim: 2000, corte: 1, cargo: +T.slice(8) <= 28 ? +T.slice(8) : 28, modo: 'fija', cuota: 90, tae: 21, from: 'cc'});
      S.rec.push({id: 'alq', n: 'Alquiler', k: 'g', a: 700, f: 1, d0: addM(T, -3), cat: 'viv', acc: 'cc', kw: 'alquiler'},
                 {id: 'nom', n: 'Nómina', k: 'i', a: 1900, f: 1, d0: addM(T, -3), cat: 'nom', acc: 'cc', pday: 'last'},
                 {id: 'gym', n: 'Gimnasio', k: 'g', a: 35, f: 1, d0: addD(T, 5), cat: 'dep', acc: 'cc'});
      S.debts.push({id: 'movil', n: 'Financiación móvil', kind: 'financiacion', mode: 'simple', cuota: 30, left: 10, next: T, d0: addD(T, -40), acc: 'cc'});
      S.set.autoFrom = addD(T, -40); save();
    })()""")
    A.evaluate("autoRun()"); A.wait_for_timeout(300)
    auto = A.evaluate("S.tx.filter(t => t.src === 'auto').map(t => ({k: t.auto, t: t.t, a: t.a, d: t.d, nr: t.nr, prov: t.prov, rec: t.rec, debt: t.debt, to: t.to}))")
    T = A.evaluate("today()")
    keys = sorted(x['k'].split(':')[0] + ':' + x['k'].split(':')[1] for x in auto)
    check(any(k == 'rec:alq' for k in keys), 'el alquiler se apunta solo')
    check(any(k == 'debt:movil' and x['d'] == T for x in auto for k in [x['k'].split(':')[0] + ':' + x['k'].split(':')[1]]), 'la cuota de hoy de la financiación se apunta sola')
    check(any(x['t'] == 't' and x['to'] == 'visa' and x['a'] == 90 for x in auto), 'el cargo de la tarjeta aplazada se apunta como traspaso de 90 €')
    check(not any(x['k'].startswith('rec:gym') for x in auto), 'lo que aún no ha llegado no se apunta')
    check(all(x['d'] >= A.evaluate("S.set.autoFrom") and x['d'] <= T for x in auto), 'nada antes del día en que se activó ni en el futuro')
    check(all(x['nr'] and x['prov'] for x in auto), 'todos quedan «por revisar» y provisionales')
    n1 = len(auto)
    A.evaluate("autoRun()"); A.wait_for_timeout(200)
    check(A.evaluate("S.tx.filter(t => t.src === 'auto').length") == n1, 'al repetir no se duplica nada')
    # borrar uno: no vuelve
    alq = A.evaluate("S.tx.find(t => t.rec === 'alq' && t.src === 'auto').id")
    A.evaluate(f"txForm(S.tx.find(t => t.id === '{alq}'))"); A.wait_for_timeout(200); A.click('[data-act="tx-del"]'); A.wait_for_timeout(200)
    A.evaluate("autoRun()"); A.wait_for_timeout(200)
    check(not A.evaluate(f"S.tx.some(t => t.id === '{alq}')"), 'un automático borrado no se vuelve a crear')
    # editar uno conserva el vínculo y no se duplica
    deu = A.evaluate("S.tx.find(t => t.debt === 'movil').id")
    A.evaluate(f"txForm(S.tx.find(t => t.id === '{deu}'))"); A.wait_for_timeout(200); A.fill('#f-a', '31'); A.click('[data-act="tx-save"]'); A.wait_for_timeout(200)
    A.evaluate("autoRun()"); A.wait_for_timeout(200)
    check(A.evaluate("S.tx.filter(t => t.debt === 'movil').length") == 1 and A.evaluate(f"S.tx.find(t => t.id === '{deu}').auto") is not None, 'editar el importe conserva el automático sin duplicarlo')
    # el extracto del banco se junta con el automático
    d_bank = A.evaluate("addD(today(), 1) > today() ? today() : today()")
    nom = A.evaluate("S.tx.find(t => t.rec === 'nom')")
    rows = [[d_bank.split('-')[2] + '/' + d_bank.split('-')[1] + '/' + d_bank[:4], 'CUOTA FINANCIACION MOVIL', '-31,00'],
            [d_bank.split('-')[2] + '/' + d_bank.split('-')[1] + '/' + d_bank[:4], 'COMPRA SUPERMERCADO', '-23,10']]
    before = A.evaluate("S.tx.length")
    summary = import_csv(A, rows, 'Cuenta nómina')
    after = A.evaluate("S.tx.length")
    check('se juntan' in summary, f'la vista previa avisa de que se juntan ({summary.strip()})')
    check(after == before + 1, f'solo entra 1 movimiento nuevo; la cuota se junta con la automática ({before} → {after})')
    m = A.evaluate(f"S.tx.find(t => t.id === '{deu}')")
    check(m and not m.get('prov') and m['c'] == 'CUOTA FINANCIACION MOVIL' and m.get('debt') == 'movil', 'la automática pasa a ser el movimiento del banco y conserva el vínculo con la deuda')
    # desactivar en Ajustes
    A.evaluate("location.hash='ajustes'"); A.wait_for_timeout(250)
    check(A.is_visible('[data-on="auto-on"]'), 'Ajustes tiene el interruptor de movimientos automáticos')
    A.screenshot(path=str(WEB / 'shots-auto-ajustes.png'), full_page=True) if False else None

    # ---------- 2. Apple Pay ----------
    cb, P = device(b, 'P', mobile=True)
    P.evaluate("S.acc.push({id: 'cc', n: 'Cuenta nómina', type: 'cc', open: 500}, {id: 'bbva', n: 'Visa BBVA', type: 'tc', open: 0, lim: 1500, corte: 1, cargo: 5, modo: 'total', from: 'cc'}); S.set.auto = false; save()")
    connect(P)
    sync(P)   # la primera vez guarda la dirección para el iPhone y vuelve a sincronizar
    check(P.evaluate("!!GH && GSTAT.st") == 'ok', 'el móvil conecta')
    inbox('ap-20261208-101500.txt', 'importe=12,50 €\ncomercio=MERCADONA\ntarjeta=Visa BBVA')
    inbox('ap-20261208-131000.txt', 'importe=1.234,56 €\ncomercio=Tienda de muebles\ntarjeta=Otra tarjeta')
    inbox('ap-20261208-200000.txt', 'importe=$5.00\ncomercio=Coffee shop\ntarjeta=Visa BBVA')
    inbox('ap-20261208-200100.txt', 'comercio=sin importe')
    sync(P); P.wait_for_timeout(800)
    ap = P.evaluate("S.tx.filter(t => t.src === 'ap').map(t => ({c: t.c, a: t.a, acc: t.acc, cat: t.cat, nr: t.nr, d: t.d, note: t.note || ''}))")
    by = {x['c']: x for x in ap}
    check(len(ap) == 3, f'entran los 3 pagos válidos de la bandeja ({len(ap)})')
    check(by.get('MERCADONA', {}).get('a') == 12.5 and by['MERCADONA']['acc'] == 'bbva' and by['MERCADONA']['d'] == '2026-12-08', 'Mercadona: 12,50 €, en la Visa BBVA, con la fecha del pago')
    check(by['MERCADONA']['cat'] != '', f"Mercadona sale ya con categoría ({by['MERCADONA']['cat']})")
    check(by.get('Tienda de muebles', {}).get('a') == 1234.56 and by['Tienda de muebles']['acc'] == 'cc', '1.234,56 € bien leído y, con una tarjeta desconocida, a la cuenta por defecto')
    check('Importe original' in by.get('Coffee shop', {}).get('note', ''), 'un pago en otra moneda lo avisa en la nota')
    check(all(x['nr'] for x in ap), 'todos quedan «nuevo» para revisar')
    check(not any(k.startswith('caudal/inbox/') for k in STORE['files']), 'la bandeja queda vacía (también el archivo sin importe)')
    check('Otra tarjeta' in P.evaluate("S.set.apCards || []"), 'recuerda las tarjetas de Wallet para asignarlas')
    # el ordenador recibe lo mismo y no duplica aunque procese a la vez
    P.wait_for_timeout(300); sync(P)
    cc, C = device(b, 'C'); connect(C); sync(C)
    check(C.evaluate("S.tx.filter(t => t.src === 'ap').length") == 3, 'el ordenador recibe los pagos de Apple Pay')
    inbox('ap-20261208-210000.txt', 'importe=7,90\ncomercio=Farmacia\ntarjeta=Visa BBVA')
    P.evaluate("ghSync()"); C.evaluate("ghSync()"); P.wait_for_timeout(1500); sync(P); sync(C); sync(P)
    check(P.evaluate("S.tx.filter(t => t.c === 'Farmacia').length") == 1 and C.evaluate("S.tx.filter(t => t.c === 'Farmacia').length") == 1, 'si los dos recogen el mismo pago a la vez, queda uno solo')
    # ---------- Apple Pay por comentarios (una sola acción en el iPhone) ----------
    comment('8,40\u00a0€;Panadería;Visa BBVA', '2026-12-09T12:15:00Z')
    comment('Gasolinera | 45,00 € | Otra tarjeta', '2026-12-09T13:00:00Z')
    comment('3,20 € Quiosco', '2026-12-09T13:30:00Z')
    comment('solo texto sin importe', '2026-12-09T14:00:00Z')
    sync(P); P.wait_for_timeout(900)
    pan = P.evaluate("S.tx.find(t => t.c === 'Panadería')"); gas = P.evaluate("S.tx.find(t => t.c === 'Gasolinera')"); qui = P.evaluate("S.tx.find(t => t.c === 'Quiosco')")
    check(pan and pan['a'] == 8.4 and pan['acc'] == 'bbva' and pan['d'] == '2026-12-09' and pan['src'] == 'ap', 'comentario «importe;comercio;tarjeta»: 8,40 € en la Visa BBVA, con la fecha del pago')
    check(gas and gas['a'] == 45 and gas['acc'] == 'cc', 'también en otro orden y con barras: 45,00 € a la cuenta por defecto')
    check(qui and qui['a'] == 3.2, 'y sin separadores: «3,20 € Quiosco»')
    check(not STORE['comments'], 'los comentarios se borran al apuntarlos (también el ilegible)')
    check('sin importe' in (P.evaluate("(S.set.apBad || {}).t") or ''), 'el ilegible queda avisado en Ajustes')
    comment('7,00 €;Parking;Visa BBVA', '2026-12-09T15:00:00Z')
    P.evaluate("ghSync()"); C.evaluate("ghSync()"); P.wait_for_timeout(1500); sync(P); sync(C); sync(P)
    check(P.evaluate("S.tx.filter(t => t.c === 'Parking').length") == 1 and C.evaluate("S.tx.filter(t => t.c === 'Parking').length") == 1, 'si los dos recogen el mismo comentario a la vez, queda uno solo')
    # asignar una tarjeta a una cuenta
    P.evaluate("location.hash='ajustes'"); P.wait_for_timeout(300)
    check(P.is_visible('text=Configurar el iPhone'), 'Ajustes muestra la guía del iPhone')
    P.wait_for_timeout(400)
    check(P.evaluate("[...document.querySelectorAll('[data-act=copy]')].some(b => /\\/commits\\/[0-9a-f]{40}\\/comments$/.test(b.dataset.v))"), 'la guía da la dirección exacta para pegar')
    P.select_option('select[data-card="Otra tarjeta"]', 'cc'); P.wait_for_timeout(100)
    check(P.evaluate("S.set.apMap['Otra tarjeta']") == 'cc', 'se puede asignar cada tarjeta de Wallet a una cuenta')
    # botón de prueba
    P.click('[data-act="ap-test"]'); P.wait_for_timeout(2500)
    toasts = P.evaluate("[...document.querySelectorAll('.toast')].map(t => t.textContent).join(' | ')")
    check('Funciona' in toasts and not P.evaluate("S.tx.some(t => t.c === 'Prueba de Caudal')"), 'el botón «Probar ahora» funciona y no deja rastro')
    # el extracto de la tarjeta se junta con el pago de Apple Pay (2 días después, otro texto)
    before = P.evaluate("S.tx.length")
    summary = import_csv(P, [['10/12/2026', 'COMPRA TARJ. MERCADONA 1234', '-12,50'], ['10/12/2026', 'COMPRA OTRA COSA', '-3,00']], 'Visa BBVA')
    check(P.evaluate("S.tx.length") == before + 1, 'del extracto solo entra lo nuevo; el de Apple Pay se junta')
    mer = P.evaluate("S.tx.find(t => t.c.includes('MERCADONA'))")
    check(mer['d'] == '2026-12-10' and not mer.get('prov') and mer.get('note') == 'MERCADONA', 'queda con la fecha y el texto del banco, y el comercio en la nota')
    P.evaluate("location.hash='movimientos'"); P.wait_for_timeout(300)
    P.screenshot(path='/tmp/auto-mov.png', full_page=True)
    P.evaluate("location.hash='ajustes'"); P.wait_for_timeout(300)
    P.evaluate("document.querySelector('details.more:last-of-type')");
    P.screenshot(path='/tmp/auto-ajustes-m.png', full_page=True)
    b.close()
srv.shutdown()
print('404 esperados (borrados simultáneos y carpetas vacías):', NOTFOUND)
print('\n'.join(errs) if errs else 'Todo bien')
