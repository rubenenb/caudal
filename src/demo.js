/* ============================================================
   Caudal · datos de ejemplo (inventados)
   ============================================================ */
function makeDemo(){
  const D = blank();
  D.demo = true; D.set.guide = true;
  let seed = 20261207;
  const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const pick = a => a[Math.floor(rnd() * a.length)];
  const between = (a, b) => r2(a + rnd() * (b - a));
  const T = today(), start = addM(cycleStartOf(T), -6);
  const acc = (id, n, type, extra = {}) => { const a = Object.assign({id, n, type, open: 0}, extra); D.acc.push(a); return a; };
  acc('cc', 'Cuenta nómina', 'cc', {bank: 'Banco'});
  acc('ah', 'Cuenta de ahorro', 'ah', {bank: 'Banco'});
  acc('ef', 'Efectivo', 'ef');
  acc('bro', 'Bróker', 'inv', {bank: 'Bróker'});
  acc('visa', 'Visa', 'tc', {bank: 'Banco', lim: 3000, corte: 20, cargo: 5, modo: 'fija', cuota: 90, tae: 21.99, from: 'cc', kw: 'liquidacion tarjeta'});
  D.rules.push({k: 'transferencia a broker', to: 'bro'}, {k: 'liquidacion tarjeta', to: 'visa'}, {k: 'traspaso a cuenta ahorro', to: 'ah'}, {k: 'reintegro cajero', to: 'ef'});
  // fijos
  const rec = (id, n, k, a, day, cat, kw, f = 1, month, accId = 'cc') => { const d0 = month ? mk(+start.slice(0, 4) - 1, month, day) : mk(+start.slice(0, 4), +start.slice(5, 7) - 1, day); D.rec.push({id, n, k, a, f, d0, cat, acc: accId, kw, on: true}); };
  rec('r-nom', 'Nómina', 'i', 1980, 28, 'nom', 'nomina');
  rec('r-alq', 'Alquiler', 'g', 450, 1, 'viv', 'alquiler');
  rec('r-luz', 'Luz', 'g', 48, 12, 'sum', 'iberdrola');
  rec('r-fib', 'Fibra y móvil', 'g', 35, 5, 'sum', 'digi');
  rec('r-gym', 'Gimnasio', 'g', 39.9, 3, 'dep', 'altafit');
  rec('r-spo', 'Spotify', 'g', 11.99, 15, 'sus', 'spotify', 1, 0, 'visa');
  rec('r-net', 'Netflix', 'g', 13.99, 18, 'sus', 'netflix', 1, 0, 'visa');
  rec('r-icl', 'iCloud', 'g', 2.99, 9, 'sus', 'apple.com/bill', 1, 0, 'visa');
  rec('r-tp', 'TrainingPeaks', 'g', 19.95, 22, 'sus', 'trainingpeaks', 1, 0, 'visa');
  rec('r-seg', 'Seguro del hogar', 'g', 96, 14, 'seg', 'mapfre', 12, 3);
  // deudas
  D.debts.push({id: 'd-pre', n: 'Préstamo personal', kind: 'prestamo', who: 'Banco', P: 6000, tin: 7.95, nm: 48, first: '2025-04-05', cuota: 0, pend: null, extra: [], acc: 'cc', kw: 'prestamo'});
  { let nx = '2025-10-10', k = 0; while(nx <= start){ nx = addM('2025-10-10', ++k); } D.debts.push({id: 'd-mov', mode: 'simple', n: 'Financiación del móvil', kind: 'financiacion', who: 'Tienda', cuota: 35, left: 24 - k, next: nx, d0: start, tin: 0, last: 0, extra: [], acc: 'cc', kw: 'financiacion'}); }
  // metas
  D.goals.push({id: 'g-ef', kind: 'ef', n: 'Fondo de emergencia', auto: true, target: 0, date: '', acc: 'ah', ap: []});
  D.goals.push({id: 'g-via', kind: 'otro', n: 'Viaje de verano', auto: false, target: 1200, date: mk(+T.slice(0, 4) + 1, 7, 1), acc: '', ap: [{d: addM(T, -3), a: 150}, {d: addM(T, -2), a: 100}, {d: addM(T, -1), a: 100}]});
  // presupuesto
  const bud = {viv: 450, sum: 90, sup: 280, tra: 100, sal: 30, seg: 10, deu: 185, res: 150, dom: 45, oci: 40, cmp: 110, dep: 80, sus: 50, cui: 25, otr: 30, via: 0, reg: 20};
  for(const c of D.cats) if(bud[c.id] != null) c.b = bud[c.id];

  const tx = [];
  const add = (d, t, a, c, accId, cat, x = {}) => { if(d > T) return; tx.push(Object.assign({id: uid(), d, t, a: r2(a), c, acc: accId, ts: 0, src: 'imp'}, t === 't' ? {} : {cat}, x)); };
  const card = n => 'COMPRA TARJ. 5402XXXXXXXX ' + n;
  const visa = n => 'VISA *' + n;
  let d = start;
  while(d <= T){
    const [y, m, dd] = ymd(d), dow = toDate(d).getDay(), wk = dow === 0 || dow === 6;
    const late = d >= cycleStartOf(T);
    // súper
    if(rnd() < (wk ? .3 : .12)) add(d, 'g', between(18, 68), card(pick(['MERCADONA', 'MERCADONA', 'FROIZ', 'GADIS', 'LIDL'])), 'cc', 'sup');
    // cafés y pequeños
    if(!wk && rnd() < .55) rnd() < .55 ? add(d, 'g', between(1.4, 3.2), 'Café', 'ef', 'res', {src: 'm'}) : add(d, 'g', between(1.5, 4.5), card(pick(['CAFETERIA EL PUERTO', 'CAFE CENTRAL', 'PANADERIA LA ESPIGA', 'STARBUCKS'])), 'cc', 'res');
    // restaurantes
    if(rnd() < (wk ? .4 : .09) * (late ? 1.2 : 1)) add(d, 'g', between(12, wk ? 46 : 22), card(pick(['RESTAURANTE LA TABERNA', 'PULPERIA EL MUELLE', 'GOIKO', 'TELEPIZZA', 'BAR EL RINCON', 'TABERNA LA PLAZA'])), 'cc', 'res');
    // a domicilio
    if(rnd() < (late ? .1 : .065)) add(d, 'g', between(16, 31), visa(pick(['GLOVO', 'JUST EAT', 'UBER EATS'])), 'visa', 'dom');
    // transporte
    if(!wk && rnd() < .22) add(d, 'g', 1.36, 'BUS URBANO BONO', 'cc', 'tra');
    if(rnd() < .065) add(d, 'g', between(38, 55), card(pick(['REPSOL E.S.', 'GALP', 'BALLENOIL'])), 'cc', 'tra');
    // compras
    if(rnd() < .07) add(d, 'g', between(9, 58), card('AMAZON.ES'), 'cc', 'cmp');
    if(rnd() < .02) add(d, 'g', between(19, 69), card(pick(['ZARA', 'PRIMARK', 'H&M'])), 'cc', 'cmp');
    if(rnd() < .022) add(d, 'g', between(14, 85), card('DECATHLON'), 'cc', 'dep');
    if(rnd() < .04) add(d, 'g', between(5, 19), card('FARMACIA LDO. PEREZ'), 'cc', 'sal');
    if(wk && rnd() < .08) add(d, 'g', between(8, 22), card(pick(['YELMO CINES', 'CINESA', 'MUSEO DE ARTE'])), 'cc', 'oci');
    if(rnd() < .012) add(d, 'g', between(12, 18), card('PELUQUERIA ESTILO'), 'cc', 'cui');
    // fijos y movimientos del día del mes
    if(dd === 28) add(d, 'i', m === 6 ? 1980 + 1650 : 1980, 'NOMINA EMPRESA S.L.', 'cc', 'nom', {rec: 'r-nom'});
    if(dd === 1) add(d, 'g', 450, 'TRANSFERENCIA ALQUILER ' + MES[m - 1].toUpperCase(), 'cc', 'viv', {rec: 'r-alq'});
    if(dd === 12) add(d, 'g', between(36, 63), 'RECIBO IBERDROLA CLIENTES', 'cc', 'sum', {rec: 'r-luz'});
    if(dd === 5) add(d, 'g', 35, 'RECIBO DIGI SPAIN TELECOM', 'cc', 'sum', {rec: 'r-fib'});
    if(dd === 3) add(d, 'g', 39.9, 'RECIBO ALTAFIT', 'cc', 'dep', {rec: 'r-gym'});
    if(dd === 15) add(d, 'g', 11.99, visa('SPOTIFY P2B4C'), 'visa', 'sus', {rec: 'r-spo'});
    if(dd === 18) add(d, 'g', d >= addM(cycleStartOf(T), -1) ? 13.99 : 12.99, visa('NETFLIX.COM'), 'visa', 'sus', {rec: 'r-net'});
    if(dd === 9) add(d, 'g', 2.99, visa('APPLE.COM/BILL'), 'visa', 'sus', {rec: 'r-icl'});
    if(dd === 22) add(d, 'g', 19.95, visa('TRAININGPEAKS'), 'visa', 'sus', {rec: 'r-tp'});
    if(dd === 14 && m === 3) add(d, 'g', 96, 'RECIBO MAPFRE HOGAR', 'cc', 'seg', {rec: 'r-seg'});
    if(dd === 5) add(d, 't', 90, 'LIQUIDACION TARJETA VISA', 'cc', null, {to: 'visa'});
    if(dd === 20) add(d, 'g', between(19, 23), 'INTERESES TARJETA VISA', 'visa', 'com');
    if(dd === 29) add(d, 't', m === 6 ? 1850 : 350, 'TRASPASO A CUENTA AHORRO', 'cc', null, {to: 'ah'});
    if(dd === 2) add(d, 't', 40, 'REINTEGRO CAJERO', 'cc', null, {to: 'ef'});
    if(dd === 2) add(d, 't', 150, 'TRANSFERENCIA A BROKER', 'cc', null, {to: 'bro'});
    if(rnd() < .07) add(d, 'g', between(3, 10), pick(['Mercadillo', 'Lotería', 'Kiosco', 'Varios']), 'ef', 'otr', {src: 'm'});
    d = addD(d, 1);
  }
  // cuotas de deudas
  for(const L of D.debts){ S = D; for(const r of loanSched(L).rows) if(r.c && r.d >= start && r.d <= T) add(r.d, 'g', r.c, L.kw === 'prestamo' ? 'CUOTA PRESTAMO 0182-4410' : 'FINANCIACION MOVIL CUOTA', 'cc', 'deu', {debt: L.id}); }
  // un par de extras y sin categoría en el ciclo actual
  const cs = cycleStartOf(T);
  add(addD(cs, 7), 'g', 59.99, visa('AMAZON.ES BLACK FRIDAY'), 'visa', 'cmp');
  add(addD(cs, 3), 'g', 85, 'ROCKTHESPORT INSCRIPCION', 'cc', 'dep');
  add(addD(cs, 9), 'g', 24, 'BIZUM ENVIADO A MARCOS', 'cc', '');
  add(addD(cs, 12), 'g', 17.5, card('TPV 4821 SERVICIOS'), 'cc', '');
  add(addD(cs, 14), 'i', 30, 'BIZUM RECIBIDO DE LAURA', 'cc', 'rcp');
  add(addM(cs, -2), 'g', 64.9, card('REGALOS Y DETALLES'), 'cc', 'reg');
  add(addM(cs, -4), 'g', 312, 'RYANAIR', 'cc', 'via');
  // gastos compartidos y movimientos por revisar
  tx.filter(t => t.cat === 'sup' && t.d >= cs).slice(0, 2).forEach(t => t.sh = .5);
  tx.filter(t => t.d >= addD(T, -3) && t.src === 'imp').forEach(t => t.nr = 1);
  for(const id of ['cui', 'reg']){ const c = D.cats.find(x => x.id === id); c.roll = true; c.rollFrom = addM(cs, -3); }
  D.tx = tx;
  D.tx.forEach((t, i) => t.ts = i);
  // inversiones
  S = D; CACHE = {};
  const walk = (p0, drift, vol, from) => { const ph = []; let p = p0, d = from; while(d <= T){ ph.push({d, p: r2(p)}); p *= 1 + drift + (rnd() - .5) * vol; d = addM(d, 1); } ph.push({d: T, p: r2(p)}); return ph; };
  const asset = (id, n, sym, type, cur, src, ph, cg) => { const a = {id, n, sym, type, cur, src, ph, price: ph[ph.length - 1].p, pd: T}; if(cg) a.cg = cg; D.inv.assets.push(a); return a; };
  const vw = asset('a-vw', 'Vanguard FTSE All-World', 'VWCE', 'etf', 'EUR', 'man', walk(118, .009, .05, '2025-06-03'));
  const ap = asset('a-ap', 'Apple', 'AAPL', 'acc', 'USD', 'fh', walk(201, .006, .1, '2025-03-14'));
  const bt = asset('a-bt', 'Bitcoin', 'BTC', 'cri', 'EUR', 'cg', walk(56000, .02, .2, '2025-01-20'), 'bitcoin');
  const et = asset('a-et', 'Ethereum', 'ETH', 'cri', 'EUR', 'cg', walk(2300, .015, .25, '2025-02-10'), 'ethereum');
  const pp = asset('a-pp', 'Plan de pensiones indexado', 'PP', 'pp', 'EUR', 'man', walk(14.2, .006, .03, '2025-01-15'));
  const op = (as, d, k, q, p, fee, acc, extra = {}) => D.inv.ops.push(Object.assign({id: uid(), as: as.id, d, k, q, p, fee, fx: 1, acc}, extra));
  const pAt = (a, d) => { let p = a.ph[0].p; for(const x of a.ph) if(x.d <= d) p = x.p; return p; };
  for(let d = '2025-06-03'; d <= T; d = addM(d, 1)){ const p = pAt(vw, d), dd = d >= start ? addD(d, 1) : d; op(vw, dd, 'buy', r2(140 / p * 1e4) / 1e4, p, 1, d >= start ? 'bro' : ''); }
  op(ap, '2025-03-14', 'buy', 3, pAt(ap, '2025-03-14'), 1, '', {fx: .92});
  for(const d of ['2025-05-15', '2025-08-14', '2025-11-13', '2026-02-12', '2026-05-14', '2026-08-13', '2026-11-12']) if(d <= T) D.inv.ops.push({id: uid(), as: ap.id, d, k: 'div', a: .58, acc: d >= start ? 'bro' : ''});
  op(bt, '2025-01-20', 'buy', .01, 56000, 2, ''); op(bt, '2025-11-03', 'buy', .005, pAt(bt, '2025-11-03'), 1.5, '');
  op(et, '2025-02-10', 'buy', .4, 2300, 2, ''); op(et, '2026-08-15', 'sell', .15, 3150, 2, '');
  op(pp, '2025-01-15', 'buy', r2(1500 / 14.2 * 1e4) / 1e4, 14.2, 0, ''); op(pp, '2026-01-15', 'buy', r2(1500 / pAt(pp, '2026-01-15') * 1e4) / 1e4, pAt(pp, '2026-01-15'), 0, '');
  D.inv.fx = {USD: .86, GBP: 1.16, CHF: 1.07}; D.inv.fxd = addD(T, -1);
  // saldos de hoy creíbles
  S = D; CACHE = {};
  const target = {cc: 1286.4, ah: 4420, ef: 112.5, visa: -1243.7, bro: 96.3};
  for(const a of D.acc){ CACHE = {}; const cur = accBal(a.id); a.open = r2(target[a.id] - cur); }
  CACHE = {};
  sortTx();
  return D;
}
