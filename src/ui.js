/* ============================================================
   Caudal · interfaz común: iconos, navegación, hojas, gráficas
   ============================================================ */
const ICONS = {
  home:'<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/>',
  list:'<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.5" cy="6" r="1"/><circle cx="3.5" cy="12" r="1"/><circle cx="3.5" cy="18" r="1"/>',
  pie:'<path d="M12 3a9 9 0 1 0 9 9h-9z"/><path d="M15 3.5A9 9 0 0 1 20.5 9H15z"/>',
  repeat:'<path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>',
  card:'<rect x="2.5" y="5" width="19" height="14" rx="2"/><path d="M2.5 10h19M6 15h4"/>',
  debt:'<path d="M3 21h18M5 21V10M10 21V10M14 21V10M19 21V10M2 10l10-6 10 6"/>',
  piggy:'<path d="M19 9.5c1 .7 1.5 1.6 1.5 2.5v2h-2l-1.2 2.6a1.5 1.5 0 0 1-1.4.9H14l-.5-1.5h-4L9 17.5H7.1a1.5 1.5 0 0 1-1.4-.9L4.5 14A5.5 5.5 0 0 1 10 6.5h4a5.6 5.6 0 0 1 3.6 1.3L20 6.5v3"/><circle cx="15.5" cy="10.5" r=".6"/>',
  wallet:'<path d="M3 7a2 2 0 0 1 2-2h13v4"/><path d="M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2z"/><circle cx="16" cy="14.5" r="1"/>',
  set:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  more:'<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
  left:'<path d="m15 18-6-6 6-6"/>', right:'<path d="m9 18 6-6-6-6"/>',
  x:'<path d="M18 6 6 18M6 6l12 12"/>',
  up:'<path d="M12 19V5M5 12l7-7 7 7"/>',
  upload:'<path d="M12 15V3M7 8l5-5 5 5"/><path d="M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
  download:'<path d="M12 3v12M7 10l5 5 5-5"/><path d="M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
  alert:'<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17h.01"/>',
  check:'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  dot:'<circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/>',
  trend:'<path d="m3 17 6-6 4 4 8-8"/><path d="M14 7h7v7"/>',
  bars:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon:'<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  edit:'<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  logo:'<path d="M4 18c3-6 5-6 8 0s5 6 8 0" /><path d="M4 11c3-6 5-6 8 0s5 6 8 0" opacity=".45"/>',
};
const ic = (n, cls = '') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;

const PAGES = {
  inicio:     {t:'Inicio', ic:'home'},
  movimientos:{t:'Movimientos', ic:'list'},
  presupuesto:{t:'Presupuesto', ic:'pie'},
  fijos:      {t:'Fijos', ic:'repeat'},
  tarjetas:   {t:'Tarjetas', ic:'card'},
  deudas:     {t:'Deudas', ic:'debt'},
  ahorro:     {t:'Ahorro', ic:'piggy'},
  inversiones:{t:'Inversiones', ic:'trend'},
  cuentas:    {t:'Cuentas', ic:'wallet'},
  informes:   {t:'Informes', ic:'bars'},
  ajustes:    {t:'Ajustes', ic:'set'},
};
const UI = {page: 'inicio', cyc: null, q: '', fAcc: '', fCat: '', fType: '', small: false, uncat: false, review: false, extra: 100, method: 'avalanche', sim: {}, cal: 0};
const pageCycle = () => UI.cyc ? cycleFrom(UI.cyc) : curCycle();

/* ---------- maquetación ---------- */
function shell(){
  document.body.innerHTML = `
  <aside class="side">
    <div class="brand">${ic('logo')}<span>Caudal</span></div>
    <button class="btn pri add" data-act="tx-new">${ic('plus')} Añadir movimiento</button>
    <nav class="nav" id="nav"></nav>
    <div class="side-foot" id="side-foot"></div>
  </aside>
  <div class="main">
    <header class="top"><span class="tt" id="top-t"></span><span id="top-r"></span></header>
    <div id="page"></div>
  </div>
  <nav class="bot" id="bot"></nav>
  <button class="fab" data-act="tx-new" aria-label="Añadir movimiento">${ic('plus')}</button>
  <div id="tip"></div><div id="toast"></div><div id="sheets"></div>
  <input type="file" id="file-in" class="hidden" accept=".xlsx,.xlsm,.xls,.csv,.txt,.tsv,.json,.htm,.html">`;
}
function renderNav(){
  const unc = S.tx.filter(t => t.nr || (t.t !== 't' && !catById(t.cat) && t.d >= curCycle().s)).length;
  $('#nav').innerHTML = Object.entries(PAGES).map(([k, p]) => `<a href="#${k}" class="${UI.page === k ? 'on' : ''}">${ic(p.ic)}<span>${p.t}</span>${k === 'movimientos' && unc ? `<span class="cnt" title="Por revisar">${unc}</span>` : ''}</a>`).join('');
  const dark = themeNow() === 'dark';
  $('#side-foot').innerHTML = `<div>${S.demo ? 'Datos de ejemplo' : GH ? '' : (S.set.lastBackup ? 'Última copia: ' + shortDate(S.set.lastBackup) : 'Sin copia exportada')}</div>${GH ? `<a href="#ajustes" id="sync-st" class="sync-st ${GSTAT.st}">${esc(syncLabel())}</a>` : ''}<button class="theme-btn" data-act="theme-toggle">${ic(dark ? 'sun' : 'moon')} ${dark ? 'Modo claro' : 'Modo oscuro'}</button>${INSTALL_EVT ? `<button class="theme-btn" data-act="install">${ic('download')} Instalar app</button>` : ''}`;
  const b = (k) => `<a href="#${k}" class="${UI.page === k ? 'on' : ''}">${ic(PAGES[k].ic)}<span>${PAGES[k].t}</span></a>`;
  const inMore = !['inicio', 'movimientos', 'presupuesto'].includes(UI.page);
  $('#bot').innerHTML = b('inicio') + b('movimientos') + '<span class="gap"></span>' + b('presupuesto') + `<button data-act="more" class="${inMore ? 'on' : ''}">${ic('more')}<span>${inMore ? PAGES[UI.page].t : 'Más'}</span></button>`;
  $('#top-t').textContent = PAGES[UI.page].t;
}
let LAST_PAGE = null, RENDERING = false, INSTALL_EVT = null;
const IS_STANDALONE = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); INSTALL_EVT = e; if(S) render(); });
addEventListener('appinstalled', () => { INSTALL_EVT = null; if(S) render(); });
function render(){
  if(!S) return;
  const h = (location.hash || '#inicio').slice(1);
  UI.page = PAGES[h] ? h : 'inicio';
  const fn = {inicio: pgInicio, movimientos: pgMov, presupuesto: pgPres, fijos: pgFijos, tarjetas: pgTarjetas, deudas: pgDeudas, ahorro: pgAhorro, inversiones: pgInversiones, cuentas: pgCuentas, informes: pgInformes, ajustes: pgAjustes}[UI.page];
  const y = window.scrollY, same = LAST_PAGE === UI.page;
  if(RENDERING) return;
  RENDERING = true;
  try{ renderNav();
  let html;
  try{ html = fn(); }catch(e){ console.error(e); html = `<div class="page"><div class="empty">Algo ha fallado al dibujar esta página: ${esc(e.message)}</div></div>`; }
  $('#page').innerHTML = html;
  $('#top-r').innerHTML = topRight();
  mountCharts();
  if(same) window.scrollTo(0, y); else window.scrollTo(0, 0);
  LAST_PAGE = UI.page;
  } finally { RENDERING = false; }
}
function topRight(){
  const dark = themeNow() === 'dark';
  return (UI.page === 'movimientos' ? `<button class="icon-btn" data-act="import" aria-label="Importar extracto">${ic('upload')}</button>` : '') + `<button class="icon-btn" data-act="theme-toggle" aria-label="${dark ? 'Modo claro' : 'Modo oscuro'}">${ic(dark ? 'sun' : 'moon')}</button>`;
}
const THEME_MQ = matchMedia('(prefers-color-scheme: dark)');
function themeNow(){ const t = (S && S.set.theme) || 'light'; return t === 'auto' ? (THEME_MQ.matches ? 'dark' : 'light') : t; }
function applyTheme(){
  const t = themeNow();
  document.documentElement.dataset.theme = t;
  let m = document.querySelector('meta[name="theme-color"]'); if(m) m.setAttribute('content', t === 'dark' ? '#0a1322' : '#f5f7fb');
  try{ localStorage.setItem(KEY + '.theme', t); }catch(e){}
}
THEME_MQ.addEventListener && THEME_MQ.addEventListener('change', () => { if(S && S.set.theme === 'auto'){ applyTheme(); render(); } });
function pageHead(sub, right = ''){
  return `<div class="ph"><div><h1>${PAGES[UI.page].t}</h1><div class="sub">${sub}</div></div><div class="ph-r">${right}</div></div>` + demoBanner();
}
function demoBanner(){
  if(GH && GSTAT.st === 'error') return `<div class="banner"><span><b>No se pudo sincronizar.</b> ${esc(GSTAT.msg)}</span><a class="btn sm" href="#ajustes">Revisar</a></div>`;
  if(!S.demo) return '';
  return `<div class="banner"><span>Estás viendo <b>datos de ejemplo</b>.<span class="long"> Explora todo lo que quieras; cuando estés listo, empieza con los tuyos.</span></span><button class="btn sm" data-act="clear-demo">Borrar ejemplo y empezar</button></div>`;
}
function cycleNav(cyc){
  const isCur = cyc.s === curCycle().s;
  return `<span class="cyclenav"><button class="icon-btn" data-act="cyc" data-n="-1" aria-label="Ciclo anterior">${ic('left')}</button><span class="lbl">${esc(cap1(cyc.name))} ${cyc.s.slice(0, 4) !== today().slice(0, 4) || cyc.e.slice(0, 4) !== today().slice(0, 4) ? cyc.e.slice(0, 4) : ''}</span><button class="icon-btn" data-act="cyc" data-n="1" aria-label="Ciclo siguiente" ${isCur ? 'disabled style="opacity:.3"' : ''}>${ic('right')}</button>${isCur ? '' : '<button class="btn sm ghost" data-act="cyc-now">Actual</button>'}</span>`;
}
const info = (key) => `<button class="info" data-act="info" data-k="${key}" aria-label="Qué es esto">i</button>`;
function hero(label, value, sub, opts = {}){
  return `<section class="hero"><div class="hero-l">${label}${opts.info ? info(opts.info) : ''}</div><div class="hero-v ${opts.bad ? 'bad' : ''}">${value}</div>${sub ? `<div class="hero-s">${sub}</div>` : ''}</section>`;
}
function strip(items){
  return `<div class="strip">${items.map(i => `<div><span class="l">${i.l}${i.info ? info(i.info) : ''}</span><span class="v ${i.cls || ''}">${i.v}</span>${i.d ? `<span class="d">${i.d}</span>` : ''}</div>`).join('')}</div>`;
}
function pbar(frac, cls = '', mark){
  const w = clamp(frac * 100, 0, 100);
  return `<div class="pbar"><i class="${cls}" style="width:${w}%"></i>${mark != null ? `<b style="left:calc(${clamp(mark * 100, 0, 100)}% - 1px)"></b>` : ''}</div>`;
}
const dotFor = (cat, t) => { if(t && t.t === 't') return '<span class="dot tr"></span>'; const g = catGroup(cat); return `<span class="dot ${g || 'none'}"></span>`; };

/* ---------- ayuda ---------- */
const HELP = {
  disp: 'Lo que puedes gastar hoy en cosas variables (comida fuera, compras, ocio…) sin romper tu objetivo de ahorro.<br><br><b>Cómo se calcula:</b> ingresos previstos del ciclo − gastos fijos (pagados o pendientes) − cuotas de deudas − ahorro objetivo − lo que ya has gastado en variables. El resultado se reparte entre los días que quedan.<br><br>Las compras con tarjeta cuentan el día que las haces, aunque el banco las cobre después.',
  inc: 'Ingresos del ciclo. Si tienes la nómina como fijo, cuenta lo previsto aunque aún no haya llegado. Si no tienes fijos de ingreso, uso la media de tus últimos ciclos.',
  rate: 'Tasa de ahorro = (ingresos − gastos) ÷ ingresos. Los traspasos a tu cuenta de ahorro no son gasto: cuentan como ahorro. Lo recomendable es 20 % o más.',
  nw: 'Patrimonio neto = lo que tienes (cuentas, efectivo, ahorro, inversión) − lo que debes (tarjetas y préstamos). Es el número que de verdad mide si avanzas.',
  pres: 'Ahorro previsto al cierre del ciclo, proyectando el ritmo de gasto de cada categoría hasta el último día. Los gastos fijos no se proyectan: cuentan por su importe.',
  fijos: 'Todo lo que pagas sí o sí: alquiler, suministros, seguros, suscripciones y cuotas de deudas. El total está pasado a equivalente mensual (un seguro anual de 240 € cuenta 20 €/mes).',
  cards: 'Lo que debes ahora en tus tarjetas de crédito: compras hechas menos pagos recibidos.<br><br><b>Pago total</b> (fin de mes): pagas todo lo del extracto, sin intereses.<br><b>Aplazado</b> (cuota fija o % del saldo): pagas una parte y el resto genera intereses a la TAE de la tarjeta, que suele estar entre el 18 y el 26 %.',
  debts: 'Lo que te queda por devolver de préstamos, financiaciones y tarjetas aplazadas.<br><br><b>Avalancha</b>: el dinero extra va a la deuda con el interés más alto. Es la que menos intereses paga.<br><b>Bola de nieve</b>: va a la deuda más pequeña primero. Liquidas deudas antes, lo que motiva.<br><br>En las dos, cuando acabas una deuda su cuota pasa a la siguiente.',
  ef: 'Meses de gastos básicos (vivienda, súper, suministros, transporte, seguros, cuotas…) que podrías cubrir con tu ahorro si dejaras de cobrar. Lo recomendable es entre 3 y 6 meses.',
  util: 'Porcentaje del límite de la tarjeta que estás usando. Por encima del 30 % empieza a pesar en tu perfil de riesgo.',
  split: 'La regla 50/30/20 reparte tus ingresos: 50 % necesidades, 30 % deseos y 20 % ahorro. Puedes cambiar el reparto en Ajustes.',
  inv: 'Valor de mercado de todo lo que tienes invertido, con los últimos precios guardados.<br><br><b>Ganancia total</b> = plusvalía latente + ventas realizadas + dividendos.<br><b>Rentabilidad anual (TIR)</b>: tiene en cuenta cuándo metiste y sacaste cada euro, como hacen los brókers. Aparece cuando tu primera operación tiene más de 3 meses.',
  aport: 'Lo que has metido en inversiones y sigue dentro: compras − ventas − dividendos cobrados.',
  renta: 'Las ganancias y pérdidas de ventas y los dividendos se declaran en la base del ahorro. Hacienda aplica FIFO: al vender, se consideran vendidas primero las participaciones más antiguas. Para fondos traspasados entre gestoras no hay que declarar nada hasta que vendas. Es orientativo: revisa siempre los datos fiscales que te envía tu bróker.',
  score: 'Nota de 0 a 100 con cinco factores que pesan lo mismo: tasa de ahorro frente a tu objetivo, meses de colchón, peso de las cuotas de deuda en tus ingresos, uso de tarjetas (y si aplazas) y cuántas categorías de presupuesto cumpliste el ciclo pasado.',
  flow: 'Cómo se reparte lo que ingresas en el ciclo: a la izquierda, de dónde viene; en medio, necesidades, deseos y lo que ahorras; a la derecha, en qué categorías. Pasa el ratón por cada franja para ver el importe.',
  nospend: 'Días del ciclo en los que no tuviste ningún gasto variable (sin contar fijos ni cuotas). Encadenar días sin gastar es de lo que más ayuda a ahorrar.',
  roll: 'Con el arrastre activado, lo que te sobre de esta categoría se suma al presupuesto del ciclo siguiente, y lo que te pases se resta. Va bien para gastos irregulares como ropa o regalos.',
  sink: 'Los recibos que no son mensuales (seguros anuales, ITV, IBI…) se pagan de golpe. Si apartas cada mes su parte, no te pillan por sorpresa.',
  cum: 'Gasto acumulado del ciclo, día a día. La línea horizontal es lo máximo que puedes gastar en el ciclo para cumplir tu objetivo de ahorro. Si tu línea la cruza, ese ciclo no ahorras lo previsto.',
};
function showInfo(k){ openSheet({title: 'Qué significa', body: `<div style="color:var(--text2);font-size:14.5px;line-height:1.6">${HELP[k] || ''}</div>`, foot: '<button class="btn" data-act="close">Entendido</button>'}); }

/* ---------- hojas (modales) ---------- */
function openSheet({title, body, foot, wide, onOpen, onClose}){
  closeSheet(true);
  const el = document.createElement('div');
  el.className = 'scrim';
  el.innerHTML = `<div class="sheet ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="sh-h"><h3>${title}</h3><button class="icon-btn" data-act="close" aria-label="Cerrar">${ic('x')}</button></div><div class="sh-b">${body}</div>${foot ? `<div class="sh-f">${foot}</div>` : ''}</div>`;
  el.addEventListener('mousedown', e => { if(e.target === el) closeSheet(); });
  el._onClose = onClose;
  $('#sheets').appendChild(el);
  document.body.style.overflow = 'hidden';
  if(onOpen) onOpen(el);
  const f = el.querySelector('[autofocus]'); if(f && matchMedia('(pointer:fine)').matches) setTimeout(() => f.focus(), 30);
  return el;
}
function closeSheet(silent){
  const el = $('#sheets .scrim'); if(!el) return;
  el.remove(); document.body.style.overflow = '';
  if(!silent && el._onClose) el._onClose();
}
const sheetEl = () => $('#sheets .sheet');

/* ---------- avisos flotantes ---------- */
function toast(msg, action, ms = 4200){
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = `<span>${msg}</span>`;
  if(action){ const b = document.createElement('button'); b.textContent = action.t; b.onclick = () => { action.fn(); el.remove(); }; el.appendChild(b); }
  $('#toast').appendChild(el);
  setTimeout(() => el.remove(), action ? ms + 2500 : ms);
}
let UNDO = null;
function snapshot(){ UNDO = JSON.stringify(S); }
function undo(){ if(!UNDO) return; S = migrate(JSON.parse(UNDO)); UNDO = null; save(); render(); toast('Deshecho.'); }

/* ---------- gráficas SVG ---------- */
const CH = {};
let CHN = 0;
function niceStep(range, n = 4){ const raw = range / n, mag = Math.pow(10, Math.floor(Math.log10(raw || 1))), f = raw / mag; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * mag; }
function yScale(vals, opt = {}){
  let mn = Math.min(...vals, opt.zero === false ? Infinity : 0), mx = Math.max(...vals, opt.zero === false ? -Infinity : 0);
  if(!isFinite(mn) || !isFinite(mx)){ mn = 0; mx = 1; }
  if(mx === mn){ mx += 1; mn -= opt.zero === false ? 1 : 0; }
  const st = niceStep(mx - mn, opt.ticks || 4);
  mn = Math.floor(mn / st) * st; mx = Math.ceil(mx / st) * st;
  const ticks = []; for(let v = mn; v <= mx + st / 2; v += st) ticks.push(Math.round(v * 100) / 100);
  return {mn, mx, ticks};
}
const axFmt = v => { const a = Math.abs(v); return (v < 0 ? '−' : '') + (a >= 10000 ? Math.round(a / 1000) + 'k' : group(Math.round(a) + '')); };
/* Línea: xs etiquetas, series [{n, v:[], col, w, dash, area, end}], hl índice resaltado, hlines [{v, n}] */
function lineChart(o){ return chartBox('line', o); }
/* Barras: xs, series [{n, v:[], col, colFn(i,v)}], hlines */
function barChart(o){ return chartBox('bar', o); }
function chartBox(type, o){
  const id = 'ch' + (++CHN), H = o.h || 210;
  CH[id] = {type, o, H};
  let leg = '';
  if(type === 'line' && (o.series.length > 1) && o.legend !== false) leg = `<div class="legend">${o.series.filter(s => s.n).map(s => `<span><i class="${s.dash ? 'dash' : ''}" style="${s.dash ? '' : 'background:' + s.col}"></i>${esc(s.n)}</span>`).join('')}</div>`;
  if(type === 'bar' && o.series.length > 1) leg = `<div class="legend">${o.series.map(s => `<span><i class="box" style="background:${s.col}"></i>${esc(s.n)}</span>`).join('')}</div>`;
  return `<div class="chart" data-ch="${id}" style="height:${H}px" role="img" aria-label="${esc(o.label || '')}"></div>${leg}`;
}
function drawLine(c, W){
  const o = c.o, H = c.H, L = 44, R = 10, T = 14, B = 22;
  const all = o.series.flatMap(s => s.v.filter(v => v != null)).concat((o.hlines || []).map(h => h.v));
  const ys = yScale(all, o);
  const n = o.xs.length, x = i => L + (n <= 1 ? (W - L - R) / 2 : i * (W - L - R) / (n - 1)), y = v => T + (ys.mx - v) / (ys.mx - ys.mn) * (H - T - B);
  let g = '';
  for(const t of ys.ticks) g += `<line class="${t === 0 ? 'base' : 'grid'}" x1="${L}" x2="${W - R}" y1="${y(t)}" y2="${y(t)}"/><text class="ax" x="${L - 8}" y="${y(t) + 4}" text-anchor="end">${axFmt(t)}</text>`;
  const maxLab = Math.max(2, Math.floor((W - L - R) / 62)), every = Math.max(1, Math.ceil(n / maxLab));
  o.xs.forEach((l, i) => { if(i % every === 0 && (n - 1 - i >= every * .6 || i === 0)) g += `<text class="ax" x="${x(i)}" y="${H - 5}" text-anchor="${i === 0 ? 'start' : 'middle'}">${esc(l)}</text>`; });
  if(n > 1) g += `<text class="ax" x="${x(n - 1)}" y="${H - 5}" text-anchor="end">${esc(o.xs[n - 1])}</text>`;
  for(const h of (o.hlines || [])) g += `<line x1="${L}" x2="${W - R}" y1="${y(h.v)}" y2="${y(h.v)}" stroke="${h.col || 'var(--text3)'}" stroke-width="1"/><text class="ax" x="${L + 6}" y="${y(h.v) - 6}" style="fill:var(--text2)">${esc(h.n)}</text>`;
  for(const s of o.series){
    const pts = s.v.map((v, i) => v == null ? null : [x(i), y(v)]);
    let d = '', started = false;
    pts.forEach(p => { if(!p){ started = false; return; } d += (started ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); started = true; });
    if(!d) continue;
    if(s.area){ const valid = pts.filter(Boolean), b = y(clamp(0, ys.mn, ys.mx)); if(valid.length > 1) g += `<path d="${d}L${valid[valid.length - 1][0]} ${b}L${valid[0][0]} ${b}Z" fill="${s.col}" opacity=".1"/>`; }
    g += `<path d="${d}" fill="none" stroke="${s.col}" stroke-width="${s.w || 2}" stroke-linejoin="round" stroke-linecap="round" ${s.dash ? 'stroke-dasharray="4 4"' : ''}/>`;
    if(s.end){ const last = pts.filter(Boolean).pop(); if(last) g += `<circle cx="${last[0]}" cy="${last[1]}" r="4.5" fill="${s.col}" stroke="var(--bg)" stroke-width="2"/>`; }
  }
  if(o.hl != null && o.hl >= 0 && o.hl < n) g += `<line x1="${x(o.hl)}" x2="${x(o.hl)}" y1="${T}" y2="${H - B}" stroke="var(--line2)" stroke-dasharray="2 3"/>`;
  g += `<line class="hair" x1="0" x2="0" y1="${T}" y2="${H - B}"/>`;
  Object.assign(c, {W, L, R, x, n});
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${g}</svg>`;
}
function drawBar(c, W){
  const o = c.o, H = c.H, L = 44, R = 10, T = 14, B = 22;
  const all = o.series.flatMap(s => s.v.filter(v => v != null)).concat((o.hlines || []).map(h => h.v));
  const ys = yScale(all, o), n = o.xs.length, ns = o.series.length;
  const band = (W - L - R) / n, gap = 2, bw = Math.max(4, Math.min(24, (band * .62 - (ns - 1) * gap) / ns));
  const y = v => T + (ys.mx - v) / (ys.mx - ys.mn) * (H - T - B);
  let g = '';
  for(const t of ys.ticks) g += `<line class="${t === 0 ? 'base' : 'grid'}" x1="${L}" x2="${W - R}" y1="${y(t)}" y2="${y(t)}"/><text class="ax" x="${L - 8}" y="${y(t) + 4}" text-anchor="end">${axFmt(t)}</text>`;
  const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor((W - L - R) / 46))));
  o.xs.forEach((l, i) => { if((n - 1 - i) % every === 0) g += `<text class="ax" x="${L + band * (i + .5)}" y="${H - 5}" text-anchor="middle" ${o.hl === i ? 'style="fill:var(--text)"' : ''}>${esc(l)}</text>`; });
  o.series.forEach((s, si) => s.v.forEach((v, i) => {
    if(v == null || Math.abs(v) < 1e-9) return;
    const cx = L + band * (i + .5) - (ns * bw + (ns - 1) * gap) / 2 + si * (bw + gap);
    const y0 = y(0), y1 = y(v), top = Math.min(y0, y1), h = Math.max(1, Math.abs(y1 - y0)), rr = Math.min(4, h, bw / 2);
    const col = s.colFn ? s.colFn(i, v) : s.col;
    const d = v >= 0
      ? `M${cx} ${y0}V${top + rr}Q${cx} ${top} ${cx + rr} ${top}H${cx + bw - rr}Q${cx + bw} ${top} ${cx + bw} ${top + rr}V${y0}Z`
      : `M${cx} ${y0}V${y0 + h - rr}Q${cx} ${y0 + h} ${cx + rr} ${y0 + h}H${cx + bw - rr}Q${cx + bw} ${y0 + h} ${cx + bw} ${y0 + h - rr}V${y0}Z`;
    g += `<path d="${d}" fill="${col}"/>`;
  }));
  for(const h of (o.hlines || [])) g += `<line x1="${L}" x2="${W - R}" y1="${y(h.v)}" y2="${y(h.v)}" stroke="${h.col || 'var(--text3)'}" stroke-width="1"/><text class="ax" x="${L + 6}" y="${y(h.v) - 6}" style="fill:var(--text2)">${esc(h.n)}</text>`;
  g += `<rect class="hl-band" x="0" y="${T}" width="0" height="${H - T - B}" fill="var(--text)" opacity="0"/>`;
  Object.assign(c, {W, L, R, band, n});
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${g}</svg>`;
}
function mountCharts(){
  $$('.chart[data-ch]').forEach(el => {
    const c = CH[el.dataset.ch]; if(!c) return;
    const W = Math.max(260, Math.floor(el.clientWidth || 600));
    el.innerHTML = c.type === 'line' ? drawLine(c, W) : c.type === 'bar' ? drawBar(c, W) : drawSankey(c, W);
    if(c.type === 'sankey'){ el.style.height = 'auto'; return; }
    const svg = el.querySelector('svg');
    const move = e => {
      const r = svg.getBoundingClientRect(), sx = (e.clientX - r.left) / r.width * c.W;
      let i;
      if(c.type === 'line') i = clamp(Math.round((sx - c.L) / ((c.W - c.L - c.R) / Math.max(1, c.n - 1))), 0, c.n - 1);
      else i = clamp(Math.floor((sx - c.L) / c.band), 0, c.n - 1);
      const tipT = (c.o.tips || c.o.xs)[i];
      const rows = c.o.series.map(s => s.v[i] == null ? '' : `<div class="tr"><b>${(c.o.fmt || fmt0)(s.v[i])}</b><span>${s.n ? esc(s.n) : ''}<i style="background:${s.colFn ? s.colFn(i, s.v[i]) : s.col}"></i></span></div>`).join('');
      if(!rows){ leave(); return; }
      if(c.type === 'line'){ const hx = c.x(i); const hl = svg.querySelector('.hair'); hl.setAttribute('x1', hx); hl.setAttribute('x2', hx); el.classList.add('hover'); }
      else { const b = svg.querySelector('.hl-band'); b.setAttribute('x', c.L + c.band * i); b.setAttribute('width', c.band); b.setAttribute('opacity', .05); }
      showTip(`<div class="tt">${esc(tipT)}</div>${rows}${c.o.tipExtra ? c.o.tipExtra(i) : ''}`, e.clientX, e.clientY);
    };
    const leave = () => { el.classList.remove('hover'); const b = svg.querySelector('.hl-band'); if(b) b.setAttribute('opacity', 0); hideTip(); };
    svg.addEventListener('pointermove', move); svg.addEventListener('pointerdown', move); svg.addEventListener('pointerleave', leave);
  });
}
let RZT = null;
window.addEventListener('resize', () => { clearTimeout(RZT); RZT = setTimeout(mountCharts, 150); });
function showTip(html, x, y){
  const t = $('#tip'); t.innerHTML = html; t.classList.add('on');
  const w = t.offsetWidth, h = t.offsetHeight;
  let lx = x + 14, ly = y - h - 10;
  if(lx + w > innerWidth - 8) lx = x - w - 14;
  if(ly < 8) ly = y + 16;
  t.style.left = lx + 'px'; t.style.top = ly + 'px';
}
const hideTip = () => $('#tip').classList.remove('on');
document.addEventListener('scroll', hideTip, {passive: true});
