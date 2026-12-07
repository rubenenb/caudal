'use strict';
/* ============================================================
   Caudal · núcleo: utilidades, estado, ciclos y formato
   ============================================================ */
const KEY = 'caudal.v1';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sum = (arr, f = x => x) => arr.reduce((s, x) => s + (+f(x) || 0), 0);
const r2 = v => Math.round(v * 100) / 100;
const median = a => { if(!a.length) return 0; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m-1] + s[m]) / 2; };

/* ---------- fechas (cadenas AAAA-MM-DD) ---------- */
const pad = n => String(n).padStart(2, '0');
const iso = dt => dt.getFullYear() + '-' + pad(dt.getMonth() + 1) + '-' + pad(dt.getDate());
const ymd = s => s.split('-').map(Number);
const toDate = s => { const [y, m, d] = ymd(s); return new Date(y, m - 1, d, 12); };
let TODAY_OVERRIDE = null;
const today = () => TODAY_OVERRIDE || iso(new Date());
const addD = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return iso(d); };
const dim = (y, m) => new Date(y, m, 0).getDate();               // m 1-12
const mk = (y, m, d) => { while(m < 1){ m += 12; y--; } while(m > 12){ m -= 12; y++; } return y + '-' + pad(m) + '-' + pad(Math.min(d, dim(y, m))); };
const addM = (s, n, day) => { const [y, m, d] = ymd(s); return mk(y, m + n, day || d); };
/* fecha del cobro número idx desde first: el mismo día de cada mes, un día fijo o el último ('last') */
function payDate(first, idx, pday){
  const [y, m, d] = ymd(first), base = mk(y, m + idx, 1), [Y, M] = ymd(base);
  const day = pday === 'last' ? dim(Y, M) : Math.min(+pday || d, dim(Y, M));
  return mk(Y, M, day);
}
const fitDay = (date, pday) => date ? payDate(date, 0, pday) : date;
const pdayTxt = (pday, date) => pday === 'last' ? 'el último día del mes' : 'el día ' + (+pday || (date ? ymd(date)[2] : 1));
const diffD = (a, b) => Math.round((toDate(b) - toDate(a)) / 864e5);   // b - a en días
const monthsBetween = (a, b) => { const [y1, m1] = ymd(a), [y2, m2] = ymd(b); return (y2 - y1) * 12 + (m2 - m1); };
const MES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const MESC = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
const DOW = ['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
const cap1 = s => s ? s[0].toUpperCase() + s.slice(1) : s;
const shortDate = s => { const [, m, d] = ymd(s); return d + ' ' + MESC[m - 1]; };
const dateY = s => { const [y, m, d] = ymd(s); return d + ' ' + MESC[m - 1] + ' ' + y; };
const monthY = s => { const [y, m] = ymd(s); return MESC[m - 1] + ' ' + String(y).slice(2); };
const monthLong = s => { const [y, m] = ymd(s); return MES[m - 1] + ' de ' + y; };
function prettyC(c){
  let s = String(c || '').replace(/^(compra|pago|cargo)\s+(con\s+)?(tarj(eta)?\.?)\s*/i, '').replace(/\b\d{4}[x*\d]{4,}\b\s*/gi, '').replace(/^visa\s*\*\s*/i, '').trim();
  if(s && s === s.toUpperCase() && /[A-ZÑ]/.test(s)) s = s.toLowerCase().replace(/(^|[\s.\-\/(])([a-zñáéíóú])/g, (m, a, b) => a + b.toUpperCase()).replace(/\b(De|Del|La|El|Y|En|A|Los|Las)\b/g, w => w.toLowerCase()).replace(/^./, x => x.toUpperCase());
  return s || String(c || '');
}
const dayLabel = s => { const t = today(); if(s === t) return 'Hoy'; if(s === addD(t, -1)) return 'Ayer'; if(s === addD(t, 1)) return 'Mañana'; const d = toDate(s); return cap1(DOW[d.getDay()]) + ' ' + shortDate(s) + (s.slice(0, 4) !== t.slice(0, 4) ? ' ' + s.slice(0, 4) : ''); };
const inDays = s => { const n = diffD(today(), s); return n === 0 ? 'hoy' : n === 1 ? 'mañana' : n < 0 ? 'hace ' + (-n) + ' d' : 'en ' + n + ' días'; };
const durMonths = n => { if(!isFinite(n)) return 'nunca'; const y = Math.floor(n / 12), m = n % 12; return (y ? y + (y === 1 ? ' año' : ' años') : '') + (y && m ? ' y ' : '') + (m || !y ? m + (m === 1 ? ' mes' : ' meses') : ''); };

/* ---------- dinero ---------- */
function group(intStr){ return intStr.replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
function fmt(v, dec){
  if(v == null || !isFinite(v)) return '—';
  const neg = v < 0 - 1e-9; v = Math.abs(v);
  if(dec == null) dec = v >= 1000 ? 0 : 2;
  let [i, d] = v.toFixed(dec).split('.');
  return (neg ? '−' : '') + group(i) + (dec ? ',' + d : '') + ' €';
}
const fmt0 = v => fmt(v, 0);
const fmt2 = v => fmt(v, 2);
const fmtS = (v, dec) => (v > 0.004 ? '+' : '') + fmt(v, dec);
const fmtK = v => { const a = Math.abs(v); if(a >= 1e6) return (v / 1e6).toFixed(1).replace('.', ',') + ' M€'; if(a >= 1e4) return Math.round(v / 1000) + 'k €'; if(a >= 1000) return group(Math.round(v) + '') + ' €'; return Math.round(v) + ' €'; };
const fmtPct = (v, dec = 0) => (v == null || !isFinite(v)) ? '—' : (v * 100).toFixed(dec).replace('.', ',').replace('-', '−') + ' %';
function parseNum(x){
  if(typeof x === 'number') return x;
  let s = String(x ?? '').trim().replace(/\s|€|eur/gi, '').replace(/[−–]/g, '-');
  if(!s) return NaN;
  let neg = false;
  if(/^\(.*\)$/.test(s)){ neg = true; s = s.slice(1, -1); }
  if(s.endsWith('-')){ neg = true; s = s.slice(0, -1); }
  if(s.startsWith('+')) s = s.slice(1);
  const lc = s.lastIndexOf(','), ld = s.lastIndexOf('.');
  if(lc >= 0 && ld >= 0){ if(lc > ld) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/,/g, ''); }
  else if(lc >= 0){ s = /^-?\d{1,3}(,\d{3})+$/.test(s) && !/,\d{1,2}$/.test(s) ? s.replace(/,/g, '') : s.replace(',', '.'); }
  else if(ld >= 0 && /^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const v = parseFloat(s);
  return isNaN(v) ? NaN : (neg ? -Math.abs(v) : v);
}

/* ---------- categorías y reglas por defecto ---------- */
const GROUPS = {nec:'Necesidades', des:'Deseos', aho:'Ahorro e inversión', ing:'Ingresos'};
function defaultCats(){
  const c = (id, n, g, b = 0) => ({id, n, g, b});
  return [
    c('viv','Vivienda','nec'), c('sum','Suministros','nec'), c('sup','Supermercado','nec'), c('tra','Transporte','nec'),
    c('sal','Salud','nec'), c('seg','Seguros','nec'), c('edu','Formación','nec'), c('deu','Préstamos y financiación','nec'),
    c('com','Comisiones e impuestos','nec'), c('mas','Mascotas','nec'),
    c('res','Restaurantes y bares','des'), c('dom','Comida a domicilio','des'), c('oci','Ocio','des'), c('cmp','Compras','des'),
    c('dep','Deporte','des'), c('sus','Suscripciones','des'), c('via','Viajes','des'), c('reg','Regalos','des'),
    c('cui','Cuidado personal','des'), c('otr','Otros gastos','des'),
    c('ain','Aportación a inversión','aho'), c('aah','Traspaso a ahorro','aho'),
    c('nom','Nómina','ing'), c('ext','Ingresos extra','ing'), c('dev','Devoluciones y reembolsos','ing'), c('oin','Otros ingresos','ing'),
    Object.assign(c('rcp','Reembolso de gasto compartido','ing'), {x: true}),
  ];
}
const RULES_TXT = {
  sup:'mercadona,carrefour,lidl,eroski,gadis,froiz,alcampo,supermercado,dia retail,supermercados dia,aldi,hiperdino,consum,ahorramas,el corte ingles super,familia,vegalsa,claudio,mas y mas,bm supermercados,spar,coviran,cash fresh',
  res:'restaurante,rest.,bar ,cafeteria,cafe ,mcdonald,burger king,telepizza,dominos,domino s,kfc,vips,foster,goiko,tasca,taberna,pulperia,cerveceria,pizzeria,sushi,starbucks,100 montaditos,tagliatella,ginos,five guys,taco bell,pans company,rodilla',
  dom:'glovo,just eat,justeat,uber eats,ubereats,deliveroo,telepizza online',
  tra:'repsol,cepsa,galp,shell,bp ,ballenoil,petroprix,plenoil,gasolinera,estacion de servicio,carburante,vitrasa,renfe,alsa,monbus,uber,cabify,bolt,taxi,parking,aparcamiento,autopista,audasa,peaje,itv,taller,neumatico,emt ,metro de,blablacar',
  sum:'endesa,iberdrola,naturgy,fenosa,holaluz,repsol luz,totalenergies,aqualia,agua,movistar,vodafone,orange,digi,lowi,simyo,yoigo,masmovil,pepephone,jazztel,finetwork,o2 ',
  sus:'netflix,spotify,hbo,max.com,disney,prime video,amazon prime,apple.com/bill,itunes,google storage,google one,youtube premium,dazn,movistar plus,icloud,chatgpt,openai,claude,anthropic,adobe,microsoft 365,patreon,filmin,crunchyroll,twitch,strava,trainingpeaks,zwift,garmin connect',
  cmp:'amazon,amzn,zara,primark,pull&bear,pull and bear,bershka,h&m,mango,el corte ingles,aliexpress,shein,ikea,mediamarkt,media markt,fnac,pccomponentes,leroy merlin,bricomart,springfield,massimo dutti,stradivarius,uniqlo,temu,miravia,carrefour online',
  dep:'decathlon,gimnasio,gym,basic fit,mcfit,anytime fitness,altafit,viva gym,sprinter,forum sport,wiggle,bike,ciclos,canyon,triatlon,federacion,inscripcion,ironman,rockthesport,running,piscina,natacion',
  sal:'farmacia,dentista,clinica,hospital,optica,fisioterapia,fisio,medico,sanitas,adeslas,laboratorio,podologo,psicolog,veterinari',
  seg:'mapfre,mutua,linea directa,axa,allianz,generali,zurich,reale,seguro,liberty,verti,genesis,santalucia,ocaso,caser',
  oci:'cine,yelmo,cinesa,teatro,concierto,ticketmaster,entradas,museo,bolera,escape room,steam,playstation,nintendo,xbox,discoteca,pub ',
  via:'ryanair,vueling,iberia,air europa,easyjet,booking,airbnb,hotel,hostal,renfe viajeros,edreams,expedia,binter,volotea,parador',
  cui:'peluqueria,barberia,estetica,perfumeria,druni,primor,sephora,douglas,kiko',
  edu:'universidad,uvigo,matricula,datacamp,udemy,coursera,academia,libreria,casa del libro,autoescuela,dgt,tasa examen',
  com:'comision,intereses deudores,cuota mantenimiento,cuota tarjeta,agencia tributaria,aeat,hacienda,ayuntamiento,impuesto,ibi,tasa,multa',
  viv:'alquiler,arrendamiento,comunidad de propietarios,hipoteca,inmobiliaria',
  mas:'tiendanimal,kiwoko,zooplus,mascota,clinica veterinaria,veterinaria',
  reg:'regalo,floristeria,interflora',
  nom:'nomina,nómina,salario,haberes,payroll,paga extra',
  dev:'devolucion,reembolso,abono compra,retrocesion',
  ain:'trade republic,degiro,myinvestor,indexa,interactive brokers,binance,coinbase,etoro,bit2me,kraken,scalable capital,finizens,inbestme,renta 4,self bank,broker',
};
function defaultRules(){
  const out = [], seen = new Set();
  for(const [cat, txt] of Object.entries(RULES_TXT)) for(const raw of txt.split(',')){ const k = norm(raw); if(k && !seen.has(k)){ seen.add(k); out.push({k, cat}); } }
  return out;
}

/* ---------- estado ---------- */
function blank(){
  return {v: 1, demo: false, created: today(),
    set: {cycle: 21, rate: 20, split: [50, 30, 20], efm: 6, guide: false, lastBackup: null, nameBy: 'auto', theme: 'light', cv: 2},
    acc: [], cats: defaultCats(), rules: defaultRules(), tx: [], rec: [], debts: [], goals: [], imp: {}, settle: [],
    inv: {assets: [], ops: [], fx: {USD: .86, GBP: 1.16, CHF: 1.07}, fxd: '', key: ''}};
}
let S = null, VER = 0;
function load(){
  try{ const raw = localStorage.getItem(KEY); if(raw){ const o = JSON.parse(raw); return migrate(o); } }catch(e){ console.warn('No pude leer los datos guardados', e); }
  return null;
}
function migrate(o){
  const b = blank();
  o.set = Object.assign({}, b.set, o.set || {});
  for(const k of ['acc','tx','rec','debts','goals']) if(!Array.isArray(o[k])) o[k] = [];
  if(!Array.isArray(o.cats) || !o.cats.length) o.cats = b.cats;
  if(!Array.isArray(o.rules)) o.rules = b.rules;
  o.imp ||= {}; o.settle ||= [];
  o.inv = Object.assign({}, b.inv, o.inv || {}); o.inv.assets ||= []; o.inv.ops ||= []; o.inv.fx = Object.assign({}, b.inv.fx, o.inv.fx || {});
  if(!(o.set.cv >= 2)){
    for(const c of b.cats) if(['ain', 'aah', 'rcp'].includes(c.id) && !o.cats.some(x => x.id === c.id)) o.cats.push(c);
    for(const r of b.rules) if(r.cat === 'ain' && !o.rules.some(x => x.k === r.k)) o.rules.push(r);
    o.set.cv = 2;
  }
  return o;
}
function save(){ VER++; CACHE = {}; try{ localStorage.setItem(KEY, JSON.stringify(S)); }catch(e){ toast('No se pudo guardar: el navegador no tiene espacio.'); } if(typeof ghSchedule === 'function') ghSchedule(); }
let CACHE = {};
const memo = (k, f) => (k in CACHE) ? CACHE[k] : (CACHE[k] = f());

/* ---------- búsquedas ---------- */
const accById = id => S.acc.find(a => a.id === id);
const catById = id => S.cats.find(c => c.id === id);
const debtById = id => S.debts.find(d => d.id === id);
const recById = id => S.rec.find(r => r.id === id);
const catName = id => (catById(id) || {}).n || 'Sin categoría';
const catGroup = id => (catById(id) || {}).g || '';
const accName = id => (accById(id) || {}).n || '—';
const ACC_TYPES = {cc:'Cuenta corriente', ah:'Cuenta de ahorro', ef:'Efectivo', inv:'Bróker (efectivo)', tc:'Tarjeta de crédito'};
const liveAcc = () => S.acc.filter(a => !a.arch);
const cards = () => S.acc.filter(a => a.type === 'tc' && !a.arch);
const mainAcc = () => liveAcc().find(a => a.type === 'cc') || liveAcc().find(a => a.type !== 'tc');

/* ---------- ciclos ---------- */
function cycleStartOf(d){
  const c = clamp(+S.set.cycle || 1, 1, 28), [y, m, dd] = ymd(d);
  if(c <= 1) return mk(y, m, 1);
  return dd >= c ? mk(y, m, c) : mk(y, m - 1, c);
}
function cycleFrom(s){
  const e = addD(addM(s, 1), -1), c = +S.set.cycle || 1;
  const byEnd = S.set.nameBy === 'end' || (S.set.nameBy !== 'start' && c > 16);
  const ref = c <= 1 ? s : (byEnd ? e : s);
  const [y, m] = ymd(ref);
  return {s, e, key: s, name: MES[m - 1], label: cap1(MES[m - 1]) + ' ' + y, short: MESC[m - 1] + ' ' + String(y).slice(2),
    range: c <= 1 ? cap1(MES[m - 1]) + ' ' + y : shortDate(s) + ' – ' + shortDate(e), days: diffD(s, e) + 1};
}
const cycleOf = d => cycleFrom(cycleStartOf(d));
const cycleShift = (cyc, n) => cycleFrom(addM(cyc.s, n));
const curCycle = () => cycleOf(today());
function cycleProgress(cyc){
  const t = today();
  if(t < cyc.s) return {elapsed: 0, left: cyc.days, frac: 0, current: false, past: false};
  if(t > cyc.e) return {elapsed: cyc.days, left: 0, frac: 1, current: false, past: true};
  const el = diffD(cyc.s, t) + 1;
  return {elapsed: el, left: cyc.days - el + 1, frac: el / cyc.days, current: true, past: false};
}
function pastCycles(n, from){ const out = []; let c = cycleShift(from || curCycle(), -1); for(let i = 0; i < n; i++){ out.push(c); c = cycleShift(c, -1); } return out; }

/* ---------- movimientos ---------- */
const isG = t => t.t === 'g', isI = t => t.t === 'i', isT = t => t.t === 't';
/* gasto real (sin aportaciones a ahorro/inversión), ingreso real (sin reembolsos de compartidos) y tu parte de un gasto compartido */
const isSp = t => t.t === 'g' && catGroup(t.cat) !== 'aho';
const isInc = t => t.t === 'i' && !(catById(t.cat) || {}).x;
const ea = t => t.t === 'g' && t.sh != null ? r2(t.a * t.sh) : t.a;
const txIn = (s, e) => S.tx.filter(t => t.d >= s && t.d <= e);
function txDelta(t, id){
  if(t.t === 'g') return t.acc === id ? -t.a : 0;
  if(t.t === 'i') return t.acc === id ? t.a : 0;
  return (t.acc === id ? -t.a : 0) + (t.to === id ? t.a : 0);
}
function sortTx(){ S.tx.sort((a, b) => a.d < b.d ? 1 : a.d > b.d ? -1 : (b.ts || 0) - (a.ts || 0)); }

/* ---------- reglas ---------- */
function merchantKey(c){
  let s = norm(c)
    .replace(/^(compra|pago|cargo|adeudo|recibo|transaccion|operacion)( con)?( tarj(eta)?\.?| tarj\.?| en| contactless| internet| apple pay| google pay)*/g, '')
    .replace(/\b(tarj(eta)?|card|visa|mastercard|debito|credito|contactless|apple pay|google pay|pos)\b\.?/g, '')
    .replace(/\d{4,}|x{3,}\d*|\*+\d*/g, ' ')
    .replace(/\b\d{1,2}[\/.-]\d{1,2}([\/.-]\d{2,4})?\b/g, ' ')
    .replace(/[^a-z0-9ñ&.' ]/g, ' ').replace(/\s+/g, ' ').trim();
  const w = s.split(' ').filter(x => x.length > 1 && !/^\d+$/.test(x) && !['es','sl','s.l','sa','s.a','slu','esp','spain','de','la','el','los','las','y'].includes(x));
  return w.slice(0, 2).join(' ') || norm(c).slice(0, 20);
}
const ruleText = c => ' ' + norm(c).replace(/[^a-z0-9ñ&.@\/' ]/g, ' ').replace(/\s+/g, ' ') + ' ';
function ruleFor(concept){
  const n = ruleText(concept);
  let best = null;
  for(const r of S.rules){ const k = r.k; if(k && n.includes(' ' + k) && (!best || k.length > best.k.length)) best = r; }
  return best;
}
