/* ============================================================
   Caudal · inversiones: acciones, ETF, fondos, cripto, planes
   ============================================================ */
const INV_TYPES = {etf: 'ETF', acc: 'Acciones', fon: 'Fondos indexados', cri: 'Cripto', pp: 'Plan de pensiones', bon: 'Renta fija', mat: 'Oro y materias primas', otr: 'Otros'};
const INV_COL = {etf: 'var(--nec)', acc: 'var(--des)', fon: 'var(--aho)', cri: '#d28e05', pp: '#e24d8b', bon: '#9887ef', mat: '#0aac23', otr: 'var(--s2)'};
const CG_IDS = {btc: 'bitcoin', eth: 'ethereum', sol: 'solana', ada: 'cardano', xrp: 'ripple', doge: 'dogecoin', bnb: 'binancecoin', usdt: 'tether', usdc: 'usd-coin', dot: 'polkadot', avax: 'avalanche-2', link: 'chainlink', ltc: 'litecoin', matic: 'matic-network', pol: 'polygon-ecosystem-token', trx: 'tron', atom: 'cosmos', xlm: 'stellar', near: 'near', shib: 'shiba-inu', ton: 'the-open-network', sui: 'sui', pepe: 'pepe'};
const assetById = id => S.inv.assets.find(a => a.id === id);
const fxRate = cur => !cur || cur === 'EUR' ? 1 : (+((S.inv.fx || {})[cur]) || 1);
const opsOf = id => S.inv.ops.filter(o => o.as === id).sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : (a.k === 'buy' ? -1 : 1));
/* efectivo que mueve una operación en su cuenta (EUR) */
function opCash(o){
  const gross = (+o.q || 0) * (+o.p || 0) * (+o.fx || 1);
  if(o.k === 'buy') return -r2(gross + (+o.fee || 0));
  if(o.k === 'sell') return r2(gross - (+o.fee || 0));
  if(o.k === 'div') return r2(+o.a || 0);
  return 0;
}
/* posición por FIFO (criterio de Hacienda en España) */
function position(id, D){
  return memo('pos:' + id + ':' + (D || ''), () => {
    const lots = [], realized = {}, divs = {}, flows = [];
    let fees = 0, bought = 0, sold = 0;
    for(const o of opsOf(id)){
      if(D && o.d > D) break;
      const y = o.d.slice(0, 4), gross = (+o.q || 0) * (+o.p || 0) * (+o.fx || 1);
      if(o.k === 'buy'){ const cost = gross + (+o.fee || 0); lots.push({q: +o.q, c: cost, d: o.d}); fees += +o.fee || 0; bought += cost; flows.push({d: o.d, a: -cost}); }
      else if(o.k === 'sell'){
        let q = +o.q, basis = 0;
        while(q > 1e-12 && lots.length){ const l = lots[0], take = Math.min(q, l.q), part = l.c * take / l.q; basis += part; l.q -= take; l.c -= part; q -= take; if(l.q <= 1e-12) lots.shift(); }
        const proceeds = gross - (+o.fee || 0); fees += +o.fee || 0; sold += proceeds;
        realized[y] = (realized[y] || 0) + proceeds - basis; flows.push({d: o.d, a: proceeds});
      } else if(o.k === 'div'){ divs[y] = (divs[y] || 0) + (+o.a || 0); flows.push({d: o.d, a: +o.a || 0}); }
    }
    const q = sum(lots, l => l.q), cost = sum(lots, l => l.c);
    return {q, cost, avg: q > 1e-12 ? cost / q : 0, realized, divs, fees, bought, sold, flows, lots};
  });
}
function priceAt(a, D){
  const ph = a.ph || [];
  if(!D || D >= (a.pd || '')) return +a.price || 0;
  let p = null; for(const x of ph){ if(x.d <= D) p = x.p; else break; }
  if(p != null) return p;
  const op = opsOf(a.id).filter(o => (o.k === 'buy' || o.k === 'sell') && o.d <= D).pop();
  return op ? +op.p : (ph[0] ? ph[0].p : +a.price || 0);
}
function assetInfo(a){
  const pos = position(a.id), price = +a.price || 0, fx = fxRate(a.cur);
  const value = pos.q * price * fx, pnl = value - pos.cost;
  return {a, pos, price, fx, value: r2(value), pnl: r2(pnl), pct: pos.cost > 0 ? pnl / pos.cost : null,
    realized: sum(Object.values(pos.realized)), divs: sum(Object.values(pos.divs)), stale: !a.pd || diffD(a.pd, today()) > 7};
}
function portValueAt(D){
  if(!S.inv || !S.inv.assets.length) return 0;
  D ||= today();
  return memo('pv:' + D, () => sum(S.inv.assets, a => { const p = position(a.id, D); return p.q > 1e-12 ? p.q * priceAt(a, D) * fxRate(a.cur) : 0; }));
}
function portfolio(){
  return memo('port', () => {
    const items = S.inv.assets.map(assetInfo);
    const value = sum(items, i => i.value), cost = sum(items, i => i.pos.cost);
    const y = today().slice(0, 4);
    const realized = sum(items, i => i.realized), divs = sum(items, i => i.divs);
    const realizedY = sum(items, i => i.pos.realized[y] || 0), divsY = sum(items, i => i.pos.divs[y] || 0);
    const bought = sum(items, i => i.pos.bought), sold = sum(items, i => i.pos.sold);
    const net = bought - sold - divs;     // dinero que has puesto y no has sacado
    const gain = value - cost + realized + divs;
    const flows = items.flatMap(i => i.pos.flows).sort((a, b) => a.d < b.d ? -1 : 1);
    if(value > 0) flows.push({d: today(), a: value});
    const irr = flows.length > 1 && diffD(flows[0].d, today()) >= 90 ? xirr(flows) : null;
    const byType = {}; for(const i of items) if(i.value > 0) byType[i.a.type] = (byType[i.a.type] || 0) + i.value;
    return {items, value, cost, realized, divs, realizedY, divsY, bought, sold, net, gain, gainPct: bought > 0 ? gain / bought : null, irr, byType, since: flows[0] ? flows[0].d : null};
  });
}
function xirr(flows){
  const t0 = flows[0].d, yr = f => diffD(t0, f.d) / 365.25;
  const npv = r => sum(flows, f => f.a / Math.pow(1 + r, yr(f)));
  let lo = -0.95, hi = 5, flo = npv(lo), fhi = npv(hi);
  if(!isFinite(flo) || !isFinite(fhi) || flo * fhi > 0) return null;
  for(let i = 0; i < 80; i++){ const mid = (lo + hi) / 2, f = npv(mid); if(Math.abs(f) < 1e-6) return mid; if(f * flo > 0){ lo = mid; flo = f; } else hi = mid; }
  return (lo + hi) / 2;
}
function taxYears(){
  const ys = {};
  for(const a of S.inv.assets){ const p = position(a.id); for(const [y, v] of Object.entries(p.realized)) (ys[y] ||= {g: 0, d: 0}).g += v; for(const [y, v] of Object.entries(p.divs)) (ys[y] ||= {g: 0, d: 0}).d += v; }
  return Object.entries(ys).sort((a, b) => b[0] - a[0]);
}

/* ---------- precios ---------- */
function setPrice(a, p, d){
  d ||= today(); p = +p; if(!(p > 0)) return;
  a.ph = (a.ph || []).filter(x => x.d !== d); a.ph.push({d, p: r2(p * 1e4) / 1e4}); a.ph.sort((x, y) => x.d < y.d ? -1 : 1);
  if(a.ph.length > 1500) a.ph = a.ph.slice(-1500);
  if(!a.pd || d >= a.pd){ a.price = p; a.pd = d; }
}
let REFRESHING = false;
async function refreshPrices(){
  if(REFRESHING) return; REFRESHING = true;
  const ok = [], fail = [];
  const getJSON = async url => { const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 12000); try{ const r = await fetch(url, {signal: ctl.signal}); if(!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); } finally { clearTimeout(t); } };
  toast('Actualizando precios…', null, 2000);
  try{ const j = await getJSON('https://api.frankfurter.app/latest?from=EUR'); for(const [k, v] of Object.entries(j.rates || {})) if(v > 0) S.inv.fx[k] = 1 / v; S.inv.fxd = j.date || today(); ok.push('divisas'); }catch(e){ fail.push('divisas'); }
  const cg = S.inv.assets.filter(a => a.src === 'cg' && a.cg);
  if(cg.length){
    try{
      const j = await getJSON('https://api.coingecko.com/api/v3/simple/price?ids=' + encodeURIComponent([...new Set(cg.map(a => a.cg))].join(',')) + '&vs_currencies=eur');
      for(const a of cg){ const p = j[a.cg] && j[a.cg].eur; if(p){ a.cur = 'EUR'; setPrice(a, p); ok.push(a.sym || a.n); } else fail.push(a.sym || a.n); }
    }catch(e){ fail.push('cripto'); }
  }
  const fh = S.inv.assets.filter(a => a.src === 'fh' && a.sym);
  if(fh.length && S.inv.key){
    for(const a of fh){
      try{ const j = await getJSON('https://finnhub.io/api/v1/quote?symbol=' + encodeURIComponent(a.sym) + '&token=' + encodeURIComponent(S.inv.key)); if(j && j.c > 0){ setPrice(a, j.c); ok.push(a.sym); } else fail.push(a.sym); }
      catch(e){ fail.push(a.sym); }
    }
  } else if(fh.length) fail.push('acciones (falta la clave de Finnhub)');
  REFRESHING = false;
  save(); render();
  const nOk = ok.filter(x => x !== 'divisas').length;
  toast(fail.length ? `Actualizados ${nOk} precios. No pude con: ${esc(fail.join(', '))}. Ponlos a mano si hace falta.` : `Precios actualizados (${nOk})${ok.includes('divisas') ? ' y tipos de cambio' : ''}.`, fail.length ? {t: 'Poner a mano', fn: pricesForm} : null, 6000);
}
function pricesForm(){
  const as = S.inv.assets.filter(a => position(a.id).q > 1e-12);
  openSheet({title: 'Precios a mano', body: `<div style="color:var(--text2);font-size:14px;margin-bottom:10px">Pon el precio actual de cada uno (lo ves en tu bróker). En planes y fondos sin cotización diaria, el valor liquidativo.</div>
    ${as.map(a => `<div class="kv" style="align-items:center"><span>${esc(a.n)} <span class="dim">${esc(a.sym || '')} · ${a.cur || 'EUR'}${a.pd ? ' · ' + shortDate(a.pd) : ''}</span></span><input class="inp sm num" style="max-width:130px;text-align:right" inputmode="decimal" data-price="${a.id}" value="${a.price ? String(a.price).replace('.', ',') : ''}"></div>`).join('') || '<div class="empty">No tienes posiciones abiertas.</div>'}`,
    foot: '<span class="sp"></span><button class="btn" data-act="close">Cancelar</button><button class="btn pri" data-act="prices-save">Guardar precios</button>'});
}

/* ---------- página ---------- */
function pgInversiones(){
  const P = portfolio(), has = S.inv.assets.length;
  const right = `${has ? `<button class="btn" data-act="inv-refresh">${ic('repeat')} Actualizar precios</button>` : ''}<button class="btn pri" data-act="op-new">${ic('plus')} Operación</button>`;
  let h = `<div class="page">` + pageHead('Acciones, ETF, fondos, cripto y planes', right);
  if(!has) return h + hero('Valor de tu cartera', fmt0(0), 'Apunta tus compras (o el valor que tienes hoy) y verás cuánto vale tu cartera, cuánto ganas, tu rentabilidad anual y lo que tendrás que declarar a Hacienda.') +
    `<section class="sec"><h2>Cómo empezar</h2><div class="guide">
      <div class="gs"><span class="gn">1</span><div><b>Añade cada compra</b><span>Activo, fecha, cantidad y precio. Si no recuerdas todas, pon una sola compra con la cantidad total y tu precio medio.</span></div></div>
      <div class="gs"><span class="gn">2</span><div><b>Precios</b><span>Las cripto se actualizan solas. Las acciones de EE. UU. también, con una clave gratuita de Finnhub (Ajustes). Lo demás, a mano en un momento.</span></div></div>
      <div class="gs"><span class="gn">3</span><div><b>Bróker como cuenta (opcional)</b><span>Crea una cuenta de tipo «Bróker (efectivo)»: las transferencias a ella no cuentan como gasto y las compras descuentan su saldo.</span></div></div></div>
      <div style="margin-top:12px"><button class="btn pri" data-act="op-new">${ic('plus')} Primera operación</button></div></section></div>`;
  const stale = P.items.filter(i => i.pos.q > 1e-12 && i.stale).length;
  h += hero('Valor de tu cartera', fmt0(P.value),
    `Ganancia total <b class="${P.gain < 0 ? 'neg' : 'pos'}">${fmtS(P.gain, 0)}</b>${P.gainPct != null ? ` (${fmtPct(P.gainPct, 1)})` : ''}${P.irr != null ? ` · rentabilidad anual (TIR) <b>${fmtPct(P.irr, 1)}</b>` : ''}${stale ? ` · <span class="warnc">${stale} ${stale === 1 ? 'precio tiene' : 'precios tienen'} más de una semana</span>` : ''}.`, {info: 'inv'});
  h += strip([
    {l: 'Dinero aportado', info: 'aport', v: fmt0(P.net), d: 'compras − ventas − dividendos'},
    {l: 'Plusvalía latente', v: fmtS(P.value - P.cost, 0), cls: P.value - P.cost < 0 ? 'neg' : 'pos', d: 'si vendieras hoy'},
    {l: 'Realizado ' + today().slice(0, 4), v: fmtS(P.realizedY, 0), cls: P.realizedY < 0 ? 'neg' : '', d: 'ventas (FIFO)'},
    {l: 'Dividendos ' + today().slice(0, 4), v: fmt0(P.divsY), d: fmt0(P.divs) + ' en total'},
  ]);
  // reparto
  const types = Object.entries(P.byType).sort((a, b) => b[1] - a[1]);
  const tot = P.value || 1;
  const segs = types.map(([k, v]) => { const pct = v / tot; return `<span style="flex:${v};background:${INV_COL[k]};display:flex;align-items:center;padding-left:8px;color:#fff;font-size:12px;font-weight:600;border-radius:4px;overflow:hidden;white-space:nowrap" title="${INV_TYPES[k]}: ${fmt0(v)} (${fmtPct(pct)})">${pct >= .09 ? fmtPct(pct) : ''}</span>`; }).join('');
  // evolución
  let evo = '';
  if(P.since && diffD(P.since, today()) > 40){
    const xs = [], tips = [], vals = [], cost = [];
    let d = P.since, n = 0; const step = Math.max(1, Math.ceil(monthsBetween(P.since, today()) / 24));
    while(d < today() && n < 60){ xs.push(monthY(d)); tips.push(dateY(d)); vals.push(r2(portValueAt(d))); cost.push(r2(sum(S.inv.assets, a => position(a.id, d).cost))); d = addM(d, step); n++; }
    xs.push('hoy'); tips.push('Hoy'); vals.push(r2(P.value)); cost.push(r2(P.cost));
    evo = `<section class="sec"><h2><span class="h2l">Evolución</span><span class="h2r">con los precios que hay guardados</span></h2>${lineChart({xs, tips, h: 210, label: 'Valor de la cartera', series: [{n: 'Coste de lo que tienes', v: cost, col: 'var(--s2)', dash: true}, {n: 'Valor', v: vals, col: 'var(--s1)', area: true, end: true}]})}</section>`;
  }
  h += `<div class="cols"><section class="sec"><h2><span class="h2l">Reparto</span><span class="h2r">${types.length} tipos</span></h2>
    <div class="split" style="height:28px;border-radius:6px">${segs}</div>
    <div class="legend" style="margin-top:12px">${types.map(([k, v]) => `<span><i class="box" style="background:${INV_COL[k]}"></i>${INV_TYPES[k]} <b class="num" style="color:var(--text)">${fmt0(v)}</b></span>`).join('')}</div>
    ${P.items.filter(i => i.value > 0).sort((a, b) => b.value - a.value).slice(0, 3).map(i => i.value / tot > .4 ? `<div class="sec-note warnc">${esc(i.a.n)} pesa el ${fmtPct(i.value / tot)} de tu cartera: mucha concentración en un solo activo.</div>` : '').join('')}
    </section>${evo ? evo.replace('<section class="sec">', '<section class="sec">') : '<section class="sec"><h2>Evolución</h2><div class="empty">Aparece cuando tu primera operación tenga más de un mes.</div></section>'}</div>`;
  // posiciones
  const open = P.items.filter(i => i.pos.q > 1e-12).sort((a, b) => b.value - a.value);
  const closed = P.items.filter(i => i.pos.q <= 1e-12);
  const row = i => `<div class="li click" data-act="asset-open" data-id="${i.a.id}"><span class="dot" style="background:${INV_COL[i.a.type]}"></span><div class="main-t"><div class="t1">${esc(i.a.n)} <span class="dim" style="font-weight:400">${esc(i.a.sym || '')}</span></div><div class="t2">${fmtQ(i.pos.q)} × ${fmtP(i.price, i.a.cur)} · coste medio ${fmtP(i.pos.avg / (i.fx || 1), i.a.cur)} · ${i.a.src === 'cg' ? 'precio automático' : i.a.src === 'fh' ? 'precio automático (Finnhub)' : 'precio a mano'}${i.a.pd ? ' del ' + shortDate(i.a.pd) : ''}${i.stale ? ' <span class="tag w">antiguo</span>' : ''}</div></div><div class="amt">${fmt0(i.value)}<small class="${i.pnl < 0 ? 'neg' : 'pos'}">${fmtS(i.pnl, 0)}${i.pct != null ? ' · ' + fmtPct(i.pct, 1) : ''}</small></div><div class="dim tab" style="width:46px;text-align:right;font-size:12.5px">${fmtPct(i.value / tot)}</div></div>`;
  h += `<section class="sec"><h2><span class="h2l">Posiciones</span><span class="h2r"><button class="btn sm" data-act="prices-form">Precios a mano</button></span></h2><div class="list">${open.map(row).join('') || '<div class="empty">Sin posiciones abiertas.</div>'}</div>
    ${closed.length ? `<details class="more"><summary>${closed.length} cerradas</summary><div class="list">${closed.map(i => `<div class="li click" data-act="asset-open" data-id="${i.a.id}"><span class="dot none"></span><div class="main-t"><div class="t1">${esc(i.a.n)}</div><div class="t2">Vendida · resultado ${fmtS(i.realized, 0)}${i.divs ? ' · dividendos ' + fmt0(i.divs) : ''}</div></div></div>`).join('')}</div></details>` : ''}</section>`;
  // operaciones recientes y renta
  const ops = [...S.inv.ops].sort((a, b) => a.d < b.d ? 1 : -1).slice(0, 12);
  const opRow = o => { const a = assetById(o.as) || {}; const lbl = {buy: 'Compra', sell: 'Venta', div: 'Dividendo'}[o.k]; return `<div class="li click" data-act="op-edit" data-id="${o.id}"><span class="dot ${o.k === 'buy' ? 'tr' : o.k === 'sell' ? 'nec' : 'ing'}"></span><div class="main-t"><div class="t1">${lbl} · ${esc(a.n || '?')}</div><div class="t2">${dateY(o.d)}${o.k !== 'div' ? ' · ' + fmtQ(+o.q) + ' × ' + fmtP(+o.p, a.cur) : ''}${o.fee ? ' · comisión ' + fmt2(+o.fee) : ''}${o.acc ? ' · ' + esc(accName(o.acc)) : ''}</div></div><div class="amt ${o.k === 'buy' ? '' : 'pos'}">${o.k === 'buy' ? '−' : '+'}${fmt(Math.abs(opCash(o)))}</div></div>`; };
  const ty = taxYears();
  h += `<div class="cols"><section class="sec"><h2><span class="h2l">Últimas operaciones</span><span class="h2r">${S.inv.ops.length} en total</span></h2><div class="list">${ops.map(opRow).join('')}</div></section>
    <section class="sec"><h2><span class="h2l">Para la declaración de la renta</span>${info('renta')}</h2>${ty.length ? ty.map(([y, v]) => `<div class="kv"><span>${y} · ganancias y pérdidas (FIFO)</span><b class="${v.g < 0 ? 'neg' : ''}">${fmtS(v.g)}</b></div><div class="kv"><span>${y} · dividendos</span><b>${fmt(v.d)}</b></div>`).join('') : '<div class="empty">Sin ventas ni dividendos todavía.</div>'}
    <div class="sec-note">Orientativo. Las ventas se calculan por FIFO (lo primero que compraste es lo primero que vendes), que es el criterio de Hacienda. Todo esto va a la base del ahorro de tu declaración.</div></section></div>`;
  return h + '</div>';
}
const fmtQ = q => { const a = Math.abs(q); const d = a >= 100 ? 2 : a >= 1 ? 4 : 6; return (+q.toFixed(d)).toString().replace('.', ','); };
const fmtP = (p, cur) => { const sym = {EUR: '€', USD: '$', GBP: '£', CHF: 'CHF'}[cur || 'EUR'] || cur; const dec = p >= 1000 ? 0 : p >= 1 ? 2 : 4; return group(Math.trunc(+p).toString()).replace(/^-?/, '') + (dec ? ',' + (+p).toFixed(dec).split('.')[1] : '') + ' ' + sym; };

/* ---------- formularios ---------- */
function opForm(o, preset){
  const isNew = !o;
  o = o ? Object.assign({}, o) : Object.assign({k: 'buy', d: today(), as: (S.inv.assets[0] || {}).id || '_new', q: '', p: '', fee: '', fx: '', acc: '', a: ''}, preset || {});
  if(!S.inv.assets.length) o.as = '_new';
  FORM = {kind: 'op', isNew, o, na: {n: '', sym: '', type: 'etf', cur: 'EUR', src: 'man'}};
  openSheet({title: isNew ? 'Nueva operación' : 'Editar operación', body: opBody(), foot: `${isNew ? '' : '<button class="btn ghost danger" data-act="op-del">Borrar</button>'}<span class="sp"></span><button class="btn" data-act="close">Cancelar</button><button class="btn pri" data-act="op-save">Guardar</button>`});
}
function opBody(){
  const o = FORM.o, na = FORM.na, isNewAsset = o.as === '_new', a = assetById(o.as) || na, cur = (isNewAsset ? na.cur : a.cur) || 'EUR';
  return `<div class="seg wide" style="margin-bottom:12px">${[['buy', 'Compra'], ['sell', 'Venta'], ['div', 'Dividendo']].map(([k, l]) => `<button data-act="op-k" data-v="${k}" class="${o.k === k ? 'on' : ''}">${l}</button>`).join('')}</div>
  <label class="field"><span>Activo</span><select class="inp" id="o-as" data-on="op-as">${S.inv.assets.map(x => `<option value="${x.id}" ${o.as === x.id ? 'selected' : ''}>${esc(x.n)}${x.sym ? ' (' + esc(x.sym) + ')' : ''}</option>`).join('')}<option value="_new" ${isNewAsset ? 'selected' : ''}>+ Nuevo activo</option></select></label>
  ${isNewAsset ? `<div class="row"><label class="field"><span>Nombre</span><input class="inp" id="na-n" value="${esc(na.n)}" placeholder="p. ej. Vanguard FTSE All-World" autofocus></label><label class="field"><span>Ticker o símbolo</span><input class="inp" id="na-sym" value="${esc(na.sym)}" placeholder="VWCE, AAPL, BTC…" data-on="na-sym"></label></div>
  <div class="row3"><label class="field"><span>Tipo</span><select class="inp" id="na-type" data-on="na-type">${Object.entries(INV_TYPES).map(([k, n]) => `<option value="${k}" ${na.type === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
  <label class="field"><span>Moneda</span><select class="inp" id="na-cur" data-on="na-cur">${['EUR', 'USD', 'GBP', 'CHF'].map(c => `<option ${na.cur === c ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
  <label class="field"><span>Precio</span><select class="inp" id="na-src">${[['man', 'A mano'], ['cg', 'Automático (cripto)'], ['fh', 'Automático (Finnhub)']].map(([k, l]) => `<option value="${k}" ${na.src === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>` : ''}
  <div class="row"><label class="field"><span>Fecha</span><input class="inp" type="date" id="o-d" value="${o.d}"></label>
  ${o.k === 'div' ? `<label class="field"><span>Importe neto cobrado (€)</span><input class="inp num" style="font-size:18px" id="o-a" inputmode="decimal" value="${o.a ? String(o.a).replace('.', ',') : ''}" data-on="op-prev"></label>` : `<label class="field"><span>Cantidad (participaciones, acciones, monedas)</span><input class="inp num" style="font-size:18px" id="o-q" inputmode="decimal" value="${o.q ? String(o.q).replace('.', ',') : ''}" data-on="op-prev"></label>`}</div>
  ${o.k === 'div' ? '' : `<div class="row3"><label class="field"><span>Precio por unidad (${cur})</span><input class="inp" id="o-p" inputmode="decimal" value="${o.p ? String(o.p).replace('.', ',') : ''}" data-on="op-prev"></label>
  <label class="field"><span>Comisión (€)</span><input class="inp" id="o-fee" inputmode="decimal" value="${o.fee ? String(o.fee).replace('.', ',') : ''}" placeholder="0" data-on="op-prev"></label>
  ${cur !== 'EUR' ? `<label class="field"><span>€ por 1 ${cur} ese día</span><input class="inp" id="o-fx" inputmode="decimal" value="${String(o.fx || r2(fxRate(cur) * 1e4) / 1e4).replace('.', ',')}" data-on="op-prev"></label>` : '<div></div>'}</div>`}
  <label class="field"><span>${o.k === 'buy' ? 'Pagado desde' : 'Cobrado en'} (opcional)</span><select class="inp" id="o-acc">${accOptions(o.acc, x => x.type !== 'tc', 'No mover dinero de ninguna cuenta')}</select><span class="hint">Si eliges tu cuenta del bróker, su saldo se ajusta solo.</span></label>
  <div id="o-prev" class="sim" style="border-top-style:solid">${opPreview()}</div>`;
}
function readOpForm(){
  const o = FORM.o, el = sheetEl(); if(!el || !$('#o-as', el)) return o;
  o.as = val('#o-as'); o.d = val('#o-d') || today(); o.acc = val('#o-acc');
  if(o.k === 'div') o.a = numVal('#o-a') || 0; else { o.q = numVal('#o-q') || 0; o.p = numVal('#o-p') || 0; o.fee = numVal('#o-fee') || 0; o.fx = $('#o-fx', el) ? numVal('#o-fx') || 1 : 1; }
  if(o.as === '_new'){ const na = FORM.na; na.n = val('#na-n').trim(); na.sym = val('#na-sym').trim().toUpperCase(); na.type = val('#na-type'); na.cur = val('#na-cur'); na.src = val('#na-src'); }
  return o;
}
function opPreview(){
  const el = sheetEl(); if(!el || !$('#o-as', el)) return '';
  const o = readOpForm();
  if(o.k === 'div') return o.a > 0 ? `Cobras <b>${fmt(o.a)}</b> de dividendo.` : 'Pon el importe neto (después de retenciones).';
  if(!(o.q > 0 && o.p > 0)) return 'Pon la cantidad y el precio.';
  const tot = Math.abs(opCash(o));
  if(o.k === 'sell' && o.as !== '_new'){ const pos = position(o.as, o.d), basis = pos.q ? pos.lots.reduce((s, l) => s, 0) : 0; const left = pos.q - o.q;
    if(left < -1e-9) return `<span class="neg">Solo tenías ${fmtQ(pos.q)} en esa fecha.</span>`;
    let q = o.q, cost = 0; for(const l of pos.lots){ const t = Math.min(q, l.q); cost += l.c * t / l.q; q -= t; if(q <= 1e-12) break; }
    return `Cobras <b>${fmt(tot)}</b>. Resultado (FIFO): <b class="${tot - cost < 0 ? 'neg' : 'pos'}">${fmtS(tot - cost)}</b>.`; }
  return `Total: <b>${fmt(tot)}</b>${o.fee ? ' con comisión' : ''}.`;
}
function saveOp(){
  const o = readOpForm();
  if(o.as === '_new'){
    const na = FORM.na; if(!na.n && !na.sym) return formErr('Ponle nombre o ticker al activo.');
    const a = {id: uid(), n: na.n || na.sym, sym: na.sym, type: na.type, cur: na.src === 'cg' ? 'EUR' : na.cur, src: na.src, ph: []};
    if(a.src === 'cg') a.cg = CG_IDS[norm(a.sym)] || norm(a.n).replace(/\s+/g, '-');
    S.inv.assets.push(a); o.as = a.id;
  }
  if(o.k === 'div' ? !(o.a > 0) : !(o.q > 0 && o.p > 0)) return formErr(o.k === 'div' ? 'Pon el importe.' : 'Pon la cantidad y el precio.');
  if(o.k === 'sell'){ const pos = position(o.as, o.d); const own = FORM.isNew ? pos.q : pos.q + (+(S.inv.ops.find(x => x.id === o.id) || {}).q || 0); if(o.q > own + 1e-9) return formErr(`Solo tenías ${fmtQ(own)} en esa fecha.`); }
  snapshot();
  const out = {id: o.id || uid(), d: o.d, as: o.as, k: o.k, acc: o.acc || ''};
  if(o.k === 'div') out.a = r2(o.a); else Object.assign(out, {q: o.q, p: o.p, fee: r2(o.fee || 0), fx: o.fx || 1});
  const i = S.inv.ops.findIndex(x => x.id === out.id); if(i >= 0) S.inv.ops[i] = out; else S.inv.ops.push(out);
  const a = assetById(out.as);
  if(a && out.k !== 'div' && (!a.price || out.d >= (a.pd || ''))){ setPrice(a, out.p, out.d); }
  save(); closeSheet(); render(); toast('Operación guardada.', {t: 'Deshacer', fn: undo});
}
function assetSheet(a){
  const i = assetInfo(a), ops = opsOf(a.id).slice().reverse();
  FORM = {kind: 'asset', a: Object.assign({}, a)};
  openSheet({title: esc(a.n), wide: true, body: `<div class="sum-line"><span>Valor <b>${fmt0(i.value)}</b></span><span>Coste <b>${fmt0(i.pos.cost)}</b></span><span>Resultado <b class="${i.pnl < 0 ? 'neg' : 'pos'}">${fmtS(i.pnl, 0)}</b></span><span>Realizado <b>${fmtS(i.realized, 0)}</b></span><span>Dividendos <b>${fmt0(i.divs)}</b></span></div>
    <div class="row3"><label class="field"><span>Nombre</span><input class="inp" id="as-n" value="${esc(a.n)}"></label><label class="field"><span>Ticker</span><input class="inp" id="as-sym" value="${esc(a.sym || '')}"></label><label class="field"><span>Tipo</span><select class="inp" id="as-type">${Object.entries(INV_TYPES).map(([k, n]) => `<option value="${k}" ${a.type === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>
    <div class="row3"><label class="field"><span>Precio</span><select class="inp" id="as-src">${[['man', 'A mano'], ['cg', 'Automático (cripto)'], ['fh', 'Automático (Finnhub)']].map(([k, l]) => `<option value="${k}" ${a.src === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <label class="field"><span>Precio actual (${a.cur || 'EUR'})</span><input class="inp" id="as-p" inputmode="decimal" value="${a.price ? String(a.price).replace('.', ',') : ''}"></label>
    <label class="field"><span>Id en CoinGecko</span><input class="inp" id="as-cg" value="${esc(a.cg || '')}" placeholder="solo cripto"></label></div>
    <div class="day-h"><span>Operaciones</span><button class="btn sm" data-act="op-new" data-as="${a.id}">${ic('plus')} Añadir</button></div>
    <div class="list">${ops.map(o => `<div class="li click" data-act="op-edit" data-id="${o.id}"><div class="main-t"><div class="t1">${{buy: 'Compra', sell: 'Venta', div: 'Dividendo'}[o.k]} · ${dateY(o.d)}</div><div class="t2">${o.k === 'div' ? 'neto' : fmtQ(+o.q) + ' × ' + fmtP(+o.p, a.cur)}${o.fee ? ' · comisión ' + fmt2(+o.fee) : ''}</div></div><div class="amt">${fmt(Math.abs(opCash(o)))}</div></div>`).join('')}</div>`,
    foot: '<button class="btn ghost danger" data-act="asset-del">Borrar activo</button><span class="sp"></span><button class="btn" data-act="close">Cerrar</button><button class="btn pri" data-act="asset-save">Guardar</button>'});
}

/* ---------- acciones ---------- */
Object.assign(ACT, {
  'op-new': el => opForm(null, el && el.dataset.as ? {as: el.dataset.as} : null),
  'op-edit': el => { const o = S.inv.ops.find(x => x.id === el.dataset.id); if(o) opForm(o); },
  'op-k': el => { readOpForm(); FORM.o.k = el.dataset.v; $('.sh-b', sheetEl()).innerHTML = opBody(); },
  'op-save': () => saveOp(),
  'op-del': () => { snapshot(); S.inv.ops = S.inv.ops.filter(x => x.id !== FORM.o.id); save(); closeSheet(); render(); toast('Operación borrada.', {t: 'Deshacer', fn: undo}); },
  'asset-open': el => { const a = assetById(el.dataset.id); if(a) assetSheet(a); },
  'asset-save': () => {
    const a = assetById(FORM.a.id); if(!a) return;
    snapshot(); a.n = val('#as-n').trim() || a.n; a.sym = val('#as-sym').trim().toUpperCase(); a.type = val('#as-type'); a.src = val('#as-src'); a.cg = norm(val('#as-cg')) || (a.src === 'cg' ? CG_IDS[norm(a.sym)] || '' : '');
    if(a.src === 'cg') a.cur = 'EUR';
    const p = numVal('#as-p'); if(p > 0 && p !== +a.price) setPrice(a, p);
    save(); closeSheet(); render(); toast('Activo guardado.');
  },
  'asset-del': () => { if(!confirmLike('Se borrará el activo con todas sus operaciones.')) return; snapshot(); const id = FORM.a.id; S.inv.assets = S.inv.assets.filter(a => a.id !== id); S.inv.ops = S.inv.ops.filter(o => o.as !== id); save(); closeSheet(); render(); toast('Activo borrado.', {t: 'Deshacer', fn: undo}); },
  'inv-refresh': () => refreshPrices(),
  'prices-form': () => pricesForm(),
  'prices-save': () => { snapshot(); let n = 0; $$('[data-price]', sheetEl()).forEach(inp => { const a = assetById(inp.dataset.price), p = parseNum(inp.value); if(a && p > 0 && (p !== +a.price || a.pd !== today())){ setPrice(a, p); n++; } }); save(); closeSheet(); render(); toast(`${n} precios actualizados.`, {t: 'Deshacer', fn: undo}); },
});
Object.assign(ON, {
  'op-as': () => { readOpForm(); $('.sh-b', sheetEl()).innerHTML = opBody(); },
  'op-prev': () => { const p = $('#o-prev'); if(p) p.innerHTML = opPreview(); },
  'na-type': () => { readOpForm(); const na = FORM.na; if(na.type === 'cri'){ na.src = 'cg'; na.cur = 'EUR'; } $('.sh-b', sheetEl()).innerHTML = opBody(); },
  'na-cur': () => { readOpForm(); $('.sh-b', sheetEl()).innerHTML = opBody(); },
  'na-sym': el => { const na = FORM.na; const k = norm(el.value); if(CG_IDS[k] && $('#na-type', sheetEl()).value !== 'cri'){ readOpForm(); na.type = 'cri'; na.src = 'cg'; na.cur = 'EUR'; if(!na.n) na.n = cap1(CG_IDS[k].replace(/-/g, ' ')); $('.sh-b', sheetEl()).innerHTML = opBody(); const s = $('#na-sym', sheetEl()); if(s){ s.focus(); s.setSelectionRange(s.value.length, s.value.length); } } },
});
