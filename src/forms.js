/* ============================================================
   Caudal · formularios
   ============================================================ */
let FORM = null;
const val = (sel, root) => { const el = $(sel, root || sheetEl()); return el ? el.value : ''; };
const numVal = sel => parseNum(val(sel));
const accOptions = (sel, filter = () => true, empty) => (empty ? `<option value="">${empty}</option>` : '') + S.acc.filter(a => !a.arch || a.id === sel).filter(filter).map(a => `<option value="${a.id}" ${a.id === sel ? 'selected' : ''}>${esc(a.n)}</option>`).join('');

/* ---------- movimiento ---------- */
function catUsage(){ return memo('cu', () => { const u = {}; for(const t of S.tx.slice(0, 400)) if(t.cat) u[t.cat] = (u[t.cat] || 0) + 1; return u; }); }
function txForm(t, preset = {}){
  const isNew = !t;
  const base = t ? Object.assign({}, t) : Object.assign({t: 'g', a: '', d: today(), c: '', cat: '', acc: (S.set.lastAcc && accById(S.set.lastAcc) ? S.set.lastAcc : (mainAcc() || {}).id) || '', note: ''}, preset);
  if(base.t === 'g' && base.a < 0){ base.refund = true; base.a = -base.a; }
  FORM = {kind: 'tx', isNew, t: base, catTouched: !isNew, origCat: t ? (t.cat || '') : null};
  openSheet({title: isNew ? 'Nuevo movimiento' : 'Editar movimiento', body: txBody(), foot: `${isNew ? '' : '<button class="btn ghost danger" data-act="tx-del">Borrar</button>'}<span class="sp"></span><button class="btn" data-act="close">Cancelar</button><button class="btn pri" data-act="tx-save">Guardar</button>`,
    onOpen: el => { const a = $('#f-a', el); if(a && matchMedia('(pointer:fine)').matches) a.focus(); }});
}
function txBody(){
  const t = FORM.t, ty = t.t;
  const u = catUsage();
  const cats = S.cats.filter(c => ty === 'i' ? c.g === 'ing' : c.g !== 'ing').sort((a, b) => (u[b.id] || 0) - (u[a.id] || 0));
  const recs = S.rec.filter(r => r.k === (ty === 'i' ? 'i' : 'g'));
  return `<div class="seg wide" style="margin-bottom:6px">${[['g', 'Gasto'], ['i', 'Ingreso'], ['t', 'Traspaso']].map(([k, l]) => `<button data-act="tx-type" data-v="${k}" class="${ty === k ? 'on' : ''}">${l}</button>`).join('')}</div>
  <div class="amt-in"><input id="f-a" inputmode="decimal" placeholder="0,00" value="${t.a === '' ? '' : String(t.a).replace('.', ',')}" autocomplete="off" aria-label="Importe"><span>€</span></div>
  <label class="field"><span>${ty === 't' ? 'Concepto (opcional)' : 'Concepto'}</span><input class="inp" id="f-c" value="${esc(t.c)}" placeholder="${ty === 'i' ? 'p. ej. Nómina' : ty === 't' ? 'p. ej. Ahorro del mes' : 'p. ej. Mercadona'}" data-on="f-c" autocomplete="off"></label>
  ${ty === 't' ? '' : `<div class="field"><span>Categoría</span><div class="catgrid" id="f-cats">${cats.map(c => `<button type="button" data-act="tx-cat" data-id="${c.id}" class="${t.cat === c.id ? 'on' : ''}"><span class="dot ${c.g}"></span>${esc(c.n)}</button>`).join('')}</div></div>`}
  <div class="row"><label class="field"><span>Fecha</span><input class="inp" type="date" id="f-d" value="${t.d}"></label>
  <label class="field"><span>${ty === 't' ? 'Desde' : 'Cuenta'}</span><select class="inp" id="f-acc">${accOptions(t.acc, () => true, S.acc.length ? null : 'Sin cuentas')}</select></label></div>
  ${ty === 't' ? `<label class="field"><span>Hacia</span><select class="inp" id="f-to">${accOptions(t.to || '', a => a.id !== t.acc, 'Elige cuenta')}</select><span class="hint">Pagar la tarjeta o mover dinero al ahorro es un traspaso: no cuenta como gasto.</span></label>` : ''}
  <details class="more" ${t.note || t.rec || t.debt || t.refund || t.apl ? 'open' : ''}><summary>Más opciones</summary>
    <label class="field" style="margin-top:8px"><span>Nota</span><input class="inp" id="f-note" value="${esc(t.note || '')}"></label>
    ${ty === 'g' ? `<label class="check"><input type="checkbox" id="f-ref" ${t.refund ? 'checked' : ''}> Es una devolución (resta del gasto de esa categoría)</label><label class="check"><input type="checkbox" id="f-apl" ${t.apl ? 'checked' : ''}> Compra aplazable / aplazada</label>
    <div class="check" style="gap:10px"><label class="check" style="margin:0"><input type="checkbox" id="f-sh" ${t.sh != null ? 'checked' : ''}> Gasto compartido: mi parte es</label><input class="inp sm" id="f-shp" style="width:70px" inputmode="decimal" value="${t.sh != null ? Math.round(t.sh * 100) : 50}"><span>%</span></div>
    <span class="hint" style="font-size:12px;color:var(--text3)">Solo cuenta tu parte en el presupuesto. El resto queda como «te deben» hasta que te lo devuelvan (categoría «Reembolso de gasto compartido»).</span>` : ''}
    ${ty !== 't' && recs.length ? `<label class="field"><span>Es el pago de un fijo</span><select class="inp" id="f-rec"><option value="">No</option>${recs.map(r => `<option value="${r.id}" ${t.rec === r.id ? 'selected' : ''}>${esc(r.n)}</option>`).join('')}</select></label>` : ''}
    ${ty === 'g' && S.debts.length ? `<label class="field"><span>Es la cuota de una deuda</span><select class="inp" id="f-debt"><option value="">No</option>${S.debts.map(L => `<option value="${L.id}" ${t.debt === L.id ? 'selected' : ''}>${esc(L.n)}</option>`).join('')}</select></label>` : ''}
  </details>`;
}
function readTxForm(){
  const t = FORM.t;
  t.a = numVal('#f-a'); t.c = val('#f-c').trim(); t.d = val('#f-d') || today(); t.acc = val('#f-acc');
  if(t.t === 't') t.to = val('#f-to');
  t.note = val('#f-note').trim();
  const ref = $('#f-ref', sheetEl()); t.refund = ref ? ref.checked : false;
  const apl = $('#f-apl', sheetEl()); t.apl = apl ? apl.checked : false;
  const sh = $('#f-sh', sheetEl()); t.sh = sh && sh.checked ? clamp((numVal('#f-shp') || 50) / 100, 0, 1) : null;
  const rec = $('#f-rec', sheetEl()); t.rec = rec ? rec.value : t.rec;
  const debt = $('#f-debt', sheetEl()); t.debt = debt ? debt.value : t.debt;
}
function saveTx(){
  readTxForm();
  const t = FORM.t;
  if(!(t.a > 0)) return formErr('Pon un importe mayor que cero.');
  if(!S.acc.length){ const a = {id: uid(), n: 'Cuenta principal', type: 'cc', open: 0}; S.acc.push(a); t.acc = a.id; }
  if(!t.acc) return formErr('Elige una cuenta.');
  if(t.t === 't' && (!t.to || t.to === t.acc)) return formErr('Elige la cuenta de destino.');
  if(t.t !== 't' && !t.cat && t.c){ const r = ruleFor(t.c); if(r && r.cat && ((t.t === 'i') === (catGroup(r.cat) === 'ing'))) t.cat = r.cat; }
  snapshot();
  const out = {id: t.id || uid(), t: t.t, a: r2(t.t === 'g' && t.refund ? -t.a : t.a), d: t.d, c: t.c, acc: t.acc, ts: t.ts || Date.now(), src: t.src || 'm'};
  if(t.t === 't') out.to = t.to; else out.cat = t.cat || '';
  for(const k of ['note', 'rec', 'debt', 'apl', 'auto', 'prov', 'wal']) if(t[k]) out[k] = t[k];
  if(t.t === 'g' && t.sh != null && !t.refund) out.sh = t.sh;
  const old = S.tx.find(x => x.id === out.id);
  if(old) Object.keys(old).forEach(k => delete old[k]), Object.assign(old, out); else S.tx.push(out);
  S.set.lastAcc = out.acc;
  sortTx(); save(); closeSheet(); render();
  toast(FORM.isNew ? 'Movimiento guardado.' : 'Cambios guardados.', {t: 'Deshacer', fn: undo});
  if(!FORM.isNew && out.cat && FORM.origCat !== out.cat && out.c) offerRule(out, FORM.origCat);
}
function formErr(msg){ toast(msg); return false; }

/* ---------- categoría rápida desde la lista ---------- */
function pickCat(id){
  const t = S.tx.find(x => x.id === id); if(!t) return;
  const g = t.t === 'i' ? 'ing' : null;
  const html = Object.entries(GROUPS).filter(([k]) => g ? k === 'ing' : k !== 'ing').map(([k, gn]) => `<div class="day-h"><span>${gn}</span></div><div class="catgrid" style="max-height:none;margin:8px 0 4px">${S.cats.filter(c => c.g === k).map(c => `<button data-act="set-cat" data-id="${t.id}" data-cat="${c.id}" class="${t.cat === c.id ? 'on' : ''}"><span class="dot ${c.g}"></span>${esc(c.n)}</button>`).join('')}</div>`).join('');
  openSheet({title: esc(prettyC(t.c) || 'Movimiento') + ' · ' + fmt(Math.abs(t.a)), body: html});
}
function setCat(id, cat){
  const t = S.tx.find(x => x.id === id); if(!t) return;
  const old = t.cat; snapshot(); t.cat = cat; delete t.nr; save(); closeSheet(); render();
  offerRule(t, old);
}
function offerRule(t, oldCat){
  const key = merchantKey(t.c); if(!key || key.length < 3) return;
  const same = S.tx.filter(x => x.id !== t.id && x.t === t.t && ruleText(x.c).includes(' ' + key) && (x.cat || '') !== t.cat && (!x.cat || x.cat === oldCat || !catById(x.cat)));
  const exists = S.rules.find(r => r.k === key && r.cat === t.cat);
  if(exists && !same.length) return;
  toast(`«${esc(key)}» → ${esc(catName(t.cat))}.${same.length ? ` Hay ${same.length} más iguales.` : ''}`, {t: same.length ? 'Aplicar a todos' : 'Recordar', fn: () => {
    snapshot();
    S.rules = S.rules.filter(r => r.k !== key); S.rules.push({k: key, cat: t.cat});
    for(const x of same) x.cat = t.cat;
    save(); render(); toast(same.length ? `${same.length} movimientos actualizados y regla creada.` : 'Regla creada para los próximos.');
  }}, 6000);
}

/* ---------- cuentas y tarjetas ---------- */
function accForm(a, type){
  const isNew = !a;
  a = a ? Object.assign({}, a) : {type: type || 'cc', n: '', bank: '', modo: 'total', corte: 20, cargo: 5, from: (mainAcc() || {}).id, kw: 'liquidacion tarjeta', tae: 0};
  FORM = {kind: 'acc', isNew, a};
  openSheet({title: isNew ? (a.type === 'tc' ? 'Nueva tarjeta de crédito' : 'Nueva cuenta') : 'Editar ' + esc(a.n), body: accBody(), foot: `${isNew ? '' : '<button class="btn ghost danger" data-act="acc-del">Borrar</button>'}<span class="sp"></span><button class="btn" data-act="close">Cancelar</button><button class="btn pri" data-act="acc-save">Guardar</button>`});
}
function accBody(){
  const a = FORM.a, tc = a.type === 'tc';
  return `<label class="field"><span>Nombre</span><input class="inp" id="a-n" value="${esc(a.n)}" placeholder="${tc ? 'p. ej. Visa del banco' : 'p. ej. Cuenta nómina'}" autofocus></label>
  <div class="row"><label class="field"><span>Tipo</span><select class="inp" id="a-type" data-on="acc-type">${Object.entries(ACC_TYPES).map(([k, n]) => `<option value="${k}" ${a.type === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
  <label class="field"><span>Entidad (opcional)</span><input class="inp" id="a-bank" value="${esc(a.bank || '')}"></label></div>
  ${FORM.isNew ? `<label class="field"><span>${tc ? 'Lo que debes hoy en la tarjeta' : 'Saldo de hoy'}</span><input class="inp num" style="font-size:18px" id="a-bal" inputmode="decimal" placeholder="0,00"><span class="hint">${tc ? 'Mira el «dispuesto» en la app de tu banco.' : 'El que ves en la app de tu banco. Si luego importas movimientos antiguos, el historial se calcula hacia atrás desde aquí.'}</span></label>` : `<div class="kv"><span>Saldo según Caudal</span><b>${fmt(accBal(a.id))}</b></div>`}
  ${tc ? `<div class="day-h"><span>Cómo funciona la tarjeta</span></div>
  <div class="row3" style="margin-top:10px"><label class="field"><span>Límite</span><input class="inp" id="a-lim" inputmode="decimal" value="${a.lim || ''}"></label>
  <label class="field"><span>Día de corte</span><input class="inp" type="number" min="1" max="31" id="a-corte" value="${a.corte || ''}"><span class="hint">Cierre del extracto</span></label>
  <label class="field"><span>Día de cargo</span><input class="inp" type="number" min="1" max="31" id="a-cargo" value="${a.cargo || ''}"><span class="hint">Cuando te lo cobran</span></label></div>
  <div class="field"><span>Forma de pago</span><div class="seg wide">${Object.entries({total: 'Pago total', fija: 'Cuota fija', pct: '% del saldo'}).map(([k, l]) => `<button data-act="acc-modo" data-v="${k}" class="${a.modo === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>
  <div class="row3">${a.modo === 'fija' ? `<label class="field"><span>Cuota al mes</span><input class="inp" id="a-cuota" inputmode="decimal" value="${a.cuota || ''}"></label>` : ''}${a.modo === 'pct' ? `<label class="field"><span>% del saldo</span><input class="inp" id="a-pctv" inputmode="decimal" value="${a.pctv || ''}"></label><label class="field"><span>Mínimo €</span><input class="inp" id="a-minv" inputmode="decimal" value="${a.minv || ''}"></label>` : ''}
  <label class="field"><span>TAE %</span><input class="inp" id="a-tae" inputmode="decimal" value="${a.tae || ''}" placeholder="${a.modo === 'total' ? 'solo si aplazas' : 'p. ej. 21,99'}"></label></div>
  <div class="row"><label class="field"><span>Se paga desde</span><select class="inp" id="a-from">${accOptions(a.from, x => x.type !== 'tc' && x.id !== a.id, 'Elige cuenta')}</select></label>
  <label class="field"><span>Concepto del cargo en tu banco</span><input class="inp" id="a-kw" value="${esc(a.kw || '')}"><span class="hint">Al importar, ese cargo se trata como traspaso a la tarjeta y no se cuenta dos veces.</span></label></div>` : ''}
  ${FORM.isNew ? '' : `<label class="check"><input type="checkbox" id="a-arch" ${a.arch ? 'checked' : ''}> Archivar (deja de salir en listas; conserva su historial)</label>`}`;
}
function readAccForm(){
  const a = FORM.a;
  a.n = val('#a-n').trim(); a.type = val('#a-type'); a.bank = val('#a-bank').trim();
  if(FORM.isNew) a._bal = numVal('#a-bal');
  if(a.type === 'tc'){
    a.lim = numVal('#a-lim') || 0; a.corte = clamp(+val('#a-corte') || 1, 1, 31); a.cargo = clamp(+val('#a-cargo') || 1, 1, 31);
    if($('#a-cuota', sheetEl())) a.cuota = numVal('#a-cuota') || 0;
    if($('#a-pctv', sheetEl())){ a.pctv = numVal('#a-pctv') || 0; a.minv = numVal('#a-minv') || 0; }
    a.tae = numVal('#a-tae') || 0; a.from = val('#a-from'); a.kw = norm(val('#a-kw'));
  }
  const ar = $('#a-arch', sheetEl()); if(ar) a.arch = ar.checked;
}
function saveAcc(){
  readAccForm();
  const a = FORM.a;
  if(!a.n) return formErr('Ponle un nombre.');
  snapshot();
  const bal = a._bal; delete a._bal;
  if(FORM.isNew){
    a.id = uid(); a.open = 0;
    if(isFinite(bal) && bal) a.vals = [{d: today(), v: a.type === 'tc' ? -Math.abs(bal) : bal}];
    S.acc.push(a);
  } else Object.assign(accById(a.id), a);
  if(a.type === 'tc' && a.kw){ S.rules = S.rules.filter(r => r.to !== a.id); S.rules.push({k: a.kw, to: a.id}); }
  save(); closeSheet(); render(); toast(FORM.isNew ? 'Cuenta creada.' : 'Guardado.');
}
function delAcc(){
  const a = FORM.a, n = S.tx.filter(t => t.acc === a.id || t.to === a.id).length;
  if(n && !confirmLike(`Tiene ${n} movimientos. Se borrarán también. Si solo quieres ocultarla, mejor archívala.`)) return;
  snapshot();
  S.tx = S.tx.filter(t => t.acc !== a.id && t.to !== a.id);
  S.acc = S.acc.filter(x => x.id !== a.id); S.rules = S.rules.filter(r => r.to !== a.id);
  save(); closeSheet(); render(); toast('Cuenta borrada.', {t: 'Deshacer', fn: undo});
}
let CONFIRM_ARMED = null;
function confirmLike(msg){
  // doble pulsación en lugar de diálogos del navegador
  const key = msg;
  if(CONFIRM_ARMED === key){ CONFIRM_ARMED = null; return true; }
  CONFIRM_ARMED = key; toast(msg + ' Pulsa otra vez para confirmar.'); setTimeout(() => { if(CONFIRM_ARMED === key) CONFIRM_ARMED = null; }, 5000);
  return false;
}
function adjustForm(a){
  FORM = {kind: 'adj', a};
  const tc = a.type === 'tc', cur = accBal(a.id);
  openSheet({title: 'Ajustar saldo · ' + esc(a.n), body: `<div style="color:var(--text2);font-size:14px;margin-bottom:12px">Pon el saldo real que ves en tu banco. Caudal lo toma como punto de referencia: no crea ningún movimiento.</div>
    <div class="kv"><span>Caudal calcula</span><b>${tc ? fmt(-cur) + ' de deuda' : fmt(cur)}</b></div>
    <div class="row" style="margin-top:12px"><label class="field"><span>${tc ? 'Deuda real' : 'Saldo real'}</span><input class="inp num" style="font-size:18px" id="j-v" inputmode="decimal" value="${String(tc ? -cur : cur).replace('.', ',')}" autofocus></label><label class="field"><span>A fecha de</span><input class="inp" type="date" id="j-d" value="${today()}"></label></div>
    ${(a.vals || []).length ? `<details class="more"><summary>Ajustes anteriores</summary>${a.vals.map((v, i) => `<div class="kv"><span>${dateY(v.d)}</span><b>${fmt(tc ? -v.v : v.v)}</b><button class="icon-btn" data-act="adj-del" data-i="${i}" aria-label="Borrar ajuste">${ic('trash')}</button></div>`).join('')}</details>` : ''}`,
    foot: '<span class="sp"></span><button class="btn" data-act="close">Cancelar</button><button class="btn pri" data-act="adj-save">Guardar</button>'});
}
function saveAdj(){
  const a = accById(FORM.a.id), v = numVal('#j-v'), d = val('#j-d') || today();
  if(!isFinite(v)) return formErr('Pon un importe.');
  snapshot();
  a.vals = (a.vals || []).filter(x => x.d !== d); a.vals.push({d, v: a.type === 'tc' ? -Math.abs(v) : v});
  save(); closeSheet(); render(); toast('Saldo ajustado.', {t: 'Deshacer', fn: undo});
}

/* ---------- deudas ---------- */
function debtForm(L, kind){
  const isNew = !L;
  if(L){
    L = JSON.parse(JSON.stringify(L)); L.mode ||= 'full';
    if(L.mode === 'simple'){ const li = loanInfo(debtById(L.id)); L.left = li.left || L.left; L.next = li.next || L.next; }
  } else L = {mode: 'simple', kind: kind || 'financiacion', n: '', who: '', cuota: '', left: '', next: addM(today(), 1), tin: '', last: '', P: '', nm: '', first: addM(today(), 1), acc: (mainAcc() || {}).id, kw: ''};
  FORM = {kind: 'debt', isNew, L};
  openSheet({title: isNew ? 'Nueva deuda' : 'Editar ' + esc(L.n), body: debtBody(), foot: `${isNew ? '' : '<button class="btn ghost danger" data-act="debt-del">Borrar</button>'}<span class="sp"></span><button class="btn" data-act="close">Cancelar</button><button class="btn pri" data-act="debt-save">Guardar</button>`});
}
function debtBody(){
  const L = FORM.L, simple = L.mode === 'simple';
  const common = `<div class="row"><label class="field"><span>Nombre</span><input class="inp" id="d-n" value="${esc(L.n)}" placeholder="p. ej. Financiación del móvil" autofocus data-on="debt-prev"></label>
    <label class="field"><span>Tipo</span><select class="inp" id="d-kind">${kindOptions(L.kind)}</select></label></div>`;
  const simpleF = `<div class="row3"><label class="field"><span>Cuota al mes</span><input class="inp num" style="font-size:18px" id="d-cuota" inputmode="decimal" value="${L.cuota ? String(L.cuota).replace('.', ',') : ''}" placeholder="0,00" data-on="debt-prev"></label>
    <label class="field"><span>Cuotas que te quedan</span><input class="inp num" style="font-size:18px" id="d-left" type="number" min="1" value="${L.left || ''}" placeholder="0" data-on="debt-prev"></label>
    <label class="field"><span>Próxima cuota</span><input class="inp" type="date" id="d-next" value="${L.next || ''}" data-on="debt-date"></label></div>
    <label class="field"><span>Se paga</span><select class="inp" id="d-pday" data-on="debt-pday">${pdayOptions(L.pday, L.next)}</select><span class="hint">Si es el último día del mes, la cuota cae el 31, el 30 o el 28 según el mes.</span></label>
    <details class="more" ${L.tin || L.last ? 'open' : ''}><summary>Más datos (opcional)</summary>
    <div class="row" style="margin-top:8px"><label class="field"><span>TIN %</span><input class="inp" id="d-tin" inputmode="decimal" value="${L.tin || ''}" placeholder="si lo sabes" data-on="debt-prev"><span class="hint">Con el TIN calculo cuánto es capital y cuánto intereses, y cuánto ahorras si adelantas.</span></label>
    <label class="field"><span>Última cuota distinta</span><input class="inp" id="d-last" inputmode="decimal" value="${L.last || ''}" placeholder="p. ej. cuota final del coche" data-on="debt-prev"><span class="hint">Para financiaciones con cuota final (valor futuro garantizado).</span></label></div></details>`;
  const fullF = `<div class="row3"><label class="field"><span>Importe financiado</span><input class="inp" id="d-P" inputmode="decimal" value="${L.P || ''}" data-on="debt-prev"></label>
    <label class="field"><span>TIN %</span><input class="inp" id="d-tin" inputmode="decimal" value="${L.tin ?? ''}" placeholder="0 si es sin intereses" data-on="debt-prev"></label>
    <label class="field"><span>Plazo (meses)</span><input class="inp" id="d-nm" type="number" min="1" value="${L.nm || ''}" data-on="debt-prev"></label></div>
    <div class="row3"><label class="field"><span>Fecha de la primera cuota</span><input class="inp" type="date" id="d-first" value="${L.first || ''}" data-on="debt-date"></label>
    <label class="field"><span>Se paga</span><select class="inp" id="d-pday" data-on="debt-pday">${pdayOptions(L.pday, L.first)}</select></label>
    <label class="field"><span>Cuota (si la sabes)</span><input class="inp" id="d-fcuota" inputmode="decimal" value="${L.cuota || ''}" placeholder="se calcula sola" data-on="debt-prev"></label></div>
    <details class="more" ${L.pend ? 'open' : ''}><summary>Sé el capital que me queda</summary>
    <div class="row" style="margin-top:8px"><label class="field"><span>Capital pendiente</span><input class="inp" id="d-pb" inputmode="decimal" value="${L.pend ? L.pend.b : ''}" data-on="debt-prev"></label><label class="field"><span>A fecha de</span><input class="inp" type="date" id="d-pd" value="${L.pend ? L.pend.d : today()}" data-on="debt-prev"></label></div></details>`;
  return `<div class="field"><span>¿Qué datos tienes?</span><div class="seg wide"><button data-act="debt-mode" data-v="simple" class="${simple ? 'on' : ''}">Las cuotas que me quedan</button><button data-act="debt-mode" data-v="full" class="${simple ? '' : 'on'}">Las condiciones del préstamo</button></div></div>
  ${common}${simple ? simpleF : fullF}
  <div class="row"><label class="field"><span>Entidad (opcional)</span><input class="inp" id="d-who" value="${esc(L.who || '')}"></label>
  <label class="field"><span>Se paga desde</span><select class="inp" id="d-acc">${accOptions(L.acc, a => a.type !== 'tc', 'Elige cuenta')}</select></label></div>
  <label class="field"><span>Concepto de la cuota en tu banco (opcional)</span><input class="inp" id="d-kw" value="${esc(L.kw || '')}" placeholder="p. ej. prestamo"><span class="hint">Para reconocer la cuota al importar y marcarla como pagada.</span></label>
  <div id="d-prev" class="sim" style="border-top-style:solid">${debtPreview()}</div>`;
}
function readDebtForm(){
  const L = FORM.L, el = sheetEl();
  if(!el || !$('#d-n', el)) return L;
  L.n = val('#d-n').trim(); L.kind = val('#d-kind'); L.who = val('#d-who').trim(); L.acc = val('#d-acc'); L.kw = norm(val('#d-kw'));
  L.tin = numVal('#d-tin') || 0;
  const pd = val('#d-pday'); L.pday = pd === 'last' ? 'last' : (+pd || null);
  if(L.mode === 'simple'){ L.cuota = numVal('#d-cuota') || 0; L.left = +val('#d-left') || 0; L.next = fitDay(val('#d-next') || addM(today(), 1), L.pday); L.last = numVal('#d-last') || 0; }
  else { L.P = numVal('#d-P') || 0; L.nm = +val('#d-nm') || 0; L.first = fitDay(val('#d-first') || addM(today(), 1), L.pday); L.cuota = numVal('#d-fcuota') || 0; const pb = numVal('#d-pb'); L.pend = pb > 0 ? {b: pb, d: val('#d-pd') || today()} : null; }
  return L;
}
function debtObj(F){
  const base = {id: F.id || uid(), n: F.n, kind: F.kind, who: F.who, tin: F.tin, extra: F.extra || [], acc: F.acc, kw: F.kw, mode: F.mode, pday: F.pday || null};
  return F.mode === 'simple' ? Object.assign(base, {cuota: F.cuota, left: F.left, next: F.next, last: F.last, d0: today()})
    : Object.assign(base, {P: F.P, nm: F.nm, first: F.first, cuota: F.cuota, pend: F.pend});
}
function debtPreview(){
  const el = sheetEl(); if(!el || !$('#d-n', el)) return 'Rellena los datos para ver el resumen.';
  const F = readDebtForm();
  if(F.mode === 'simple'){
    if(!(F.cuota > 0) || !(F.left > 0)) return 'Pon la cuota y cuántas te quedan.';
  } else {
    if(!(F.P > 0 || (F.pend && F.pend.b > 0))) return 'Rellena el importe, el TIN y el plazo, o el capital pendiente y la cuota.';
    if(!(F.nm > 0) && !(F.cuota > 0)) return 'Falta el plazo o la cuota.';
  }
  const L = debtObj(F); L.id = '_prev' + Math.random().toString(36).slice(2);
  const li = loanInfo(L), totalLeft = sum(li.rows.filter(r => r.c && r.d >= today()), r => r.c);
  for(const k of Object.keys(CACHE)) if(k.includes(L.id)) delete CACHE[k];
  if(li.stuck) return '<span class="neg">Con esa cuota los intereses no se cubren nunca.</span>';
  if(F.mode === 'simple') return `Te quedan <b>${li.left} cuotas</b>, que se pagan ${pdayTxt(L.pday, L.next)}: <b>${fmt(totalLeft)}</b> por pagar. La próxima, el <b>${li.next ? dateY(li.next) : '—'}</b>; terminas en <b>${li.end ? monthLong(li.end) : '—'}</b>.` +
    (F.tin ? ` De eso, <b>${fmt0(li.bal)}</b> es capital y <b class="neg">${fmt0(li.intLeft)}</b> intereses.` : ' Sin TIN, cuento como deuda todo lo que te queda por pagar.');
  return `Se paga ${pdayTxt(L.pday, L.first)}. Cuota <b>${fmt(li.cuota || loanSched(L).C)}</b> · pendiente hoy <b>${fmt(li.bal)}</b> · termina en <b>${li.end ? monthLong(li.end) : '—'}</b> · intereses por pagar <b>${fmt0(li.intLeft)}</b>`;
}
function saveDebt(){
  const F = readDebtForm();
  if(!F.n) return formErr('Ponle un nombre.');
  if(F.mode === 'simple'){ if(!(F.cuota > 0)) return formErr('Pon la cuota al mes.'); if(!(F.left > 0)) return formErr('Pon cuántas cuotas te quedan.'); }
  else { if(!(F.P > 0 || (F.pend && F.pend.b > 0))) return formErr('Falta el importe o el capital pendiente.'); if(!(F.nm > 0) && !(F.cuota > 0)) return formErr('Falta el plazo o la cuota.'); }
  snapshot();
  const L = debtObj(F);
  const i = S.debts.findIndex(x => x.id === L.id);
  if(i >= 0 && S.debts[i].off) L.off = true;   // editar no la enciende
  if(i >= 0) S.debts[i] = L; else S.debts.push(L);
  save(); closeSheet(); render(); toast('Deuda guardada.', {t: 'Deshacer', fn: undo});
}
function schedSheet(L){
  const li = loanInfo(L), t = today();
  let nowMarked = false;
  const rows = li.rows.map(r => { let cls = r.d <= t ? 'past' : ''; if(!nowMarked && r.d > t && r.c){ cls = 'now'; nowMarked = true; } if(r.x) cls = 'ex'; return r.x ? `<tr class="${cls}"><td>${dateY(r.d)}</td><td colspan="3">Amortización anticipada ${fmt(r.x)}</td><td>${fmt(r.b)}</td></tr>` : `<tr class="${cls}"><td>${dateY(r.d)}</td><td>${fmt2(r.c)}</td><td>${fmt2(r.i)}</td><td>${fmt2(r.k)}</td><td>${fmt2(r.b)}</td></tr>`; }).join('');
  openSheet({title: 'Cuadro de amortización · ' + esc(L.n), wide: true, body: `<div class="sum-line"><span>Cuotas restantes <b>${li.left}</b></span><span>Intereses por pagar <b>${fmt0(li.intLeft)}</b></span><span>Fin <b>${li.end ? dateY(li.end) : '—'}</b></span></div><div class="tbl-wrap" style="max-height:60vh"><table class="tbl"><thead><tr><th>Fecha</th><th>Cuota</th><th>Intereses</th><th>Capital</th><th>Pendiente</th></tr></thead><tbody>${rows}</tbody></table></div>`});
}
function amortForm(L){
  FORM = {kind: 'amort', L, m: 'plazo'};
  openSheet({title: 'Amortizar · ' + esc(L.n), body: `<div style="color:var(--text2);font-size:14px;margin-bottom:12px">Simula un pago extra al capital. Revisa antes la comisión por amortización anticipada de tu contrato (suele ser del 0,5 al 1 %).</div>
    <div class="amt-in"><input id="m-a" inputmode="decimal" placeholder="0" data-on="amort-prev" autofocus><span>€</span></div>
    <div class="row"><label class="field"><span>Fecha</span><input class="inp" type="date" id="m-d" value="${today()}" data-on="amort-prev"></label>
    <div class="field"><span>Qué quieres reducir</span><div class="seg wide"><button data-act="amort-m" data-v="plazo" class="on">Plazo</button><button data-act="amort-m" data-v="cuota">Cuota</button></div></div></div>
    <div id="m-prev" class="sim" style="border-top-style:solid">Pon un importe para ver cuánto ahorras.</div>`,
    foot: '<span class="sp"></span><button class="btn" data-act="close">Cerrar</button><button class="btn pri" data-act="amort-save">Registrar amortización</button>'});
}
function amortPreview(){
  const L = FORM.L, a = numVal('#m-a'), d = val('#m-d') || today();
  if(!(a > 0)) return $('#m-prev').innerHTML = 'Pon un importe para ver cuánto ahorras.';
  const before = loanInfo(L);
  const sim = Object.assign({}, L, {id: '_sim' + Math.random(), extra: [...(L.extra || []), {d, a, m: FORM.m}]});
  const after = loanInfo(sim);
  const saved = before.intLeft - after.intLeft;
  if(a >= before.bal - .005) return $('#m-prev').innerHTML = `Con eso la liquidas del todo${saved > .5 ? ` y te ahorras <b class="pos">${fmt0(saved)}</b> de intereses` : ''}. Solo necesitas <b>${fmt(before.bal)}</b>.`;
  $('#m-prev').innerHTML = FORM.m === 'plazo'
    ? `Terminas en <b>${after.end ? monthLong(after.end) : '—'}</b> en vez de ${before.end ? monthLong(before.end) : '—'} (<b>${before.left - after.left}</b> cuotas menos)${+L.tin ? ` y te ahorras <b class="pos">${fmt0(saved)}</b> de intereses` : '. Sin el TIN no puedo calcular cuánto ahorras en intereses'}.`
    : `Tu cuota baja de ${fmt(before.cuota)} a <b>${fmt(after.cuota)}</b> y te ahorras <b class="pos">${fmt0(saved)}</b> de intereses. Reducir plazo ahorra más; reducir cuota da más aire cada mes.`;
}
function saveAmort(){
  const L = debtById(FORM.L.id), a = numVal('#m-a'), d = val('#m-d') || today();
  if(!(a > 0)) return formErr('Pon un importe.');
  snapshot(); (L.extra ||= []).push({d, a, m: FORM.m}); save(); closeSheet(); render(); toast('Amortización registrada.', {t: 'Deshacer', fn: undo});
}

/* ---------- fijos ---------- */
function recForm(r, preset){
  const isNew = !r;
  r = r ? Object.assign({}, r) : Object.assign({k: 'g', n: '', a: '', f: 1, d0: today(), cat: '', acc: (mainAcc() || {}).id, kw: '', on: true}, preset || {});
  FORM = {kind: 'rec', isNew, r};
  openSheet({title: isNew ? 'Nuevo fijo' : 'Editar fijo', body: recBody(), foot: `${isNew ? '' : '<button class="btn ghost danger" data-act="rec-del">Borrar</button>'}<span class="sp"></span><button class="btn" data-act="close">Cancelar</button><button class="btn pri" data-act="rec-save">Guardar</button>`});
}
function recBody(){
  const r = FORM.r, next = isFinite(+r.f) ? recDates(r, today(), addM(today(), 13))[0] : null;
  return `<div class="seg wide" style="margin-bottom:12px"><button data-act="rec-k" data-v="g" class="${r.k === 'g' ? 'on' : ''}">Gasto fijo</button><button data-act="rec-k" data-v="i" class="${r.k === 'i' ? 'on' : ''}">Ingreso fijo</button></div>
  <label class="field"><span>Nombre</span><input class="inp" id="r-n" value="${esc(r.n)}" placeholder="${r.k === 'i' ? 'p. ej. Nómina' : 'p. ej. Alquiler, Spotify, seguro del coche'}" autofocus></label>
  <div class="row"><label class="field"><span>Importe</span><input class="inp num" style="font-size:18px" id="r-a" inputmode="decimal" value="${r.a ? String(r.a).replace('.', ',') : ''}"></label>
  <label class="field"><span>Frecuencia</span><select class="inp" id="r-f">${Object.entries(FREQ).map(([k, n]) => `<option value="${k}" ${+r.f === +k ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>
  <div class="row"><label class="field"><span>${r.k === 'i' ? 'Próximo cobro' : 'Próximo cargo'}</span><input class="inp" type="date" id="r-d" value="${next || r.d0}" data-on="rec-date"><span class="hint">${r.k === 'i' ? 'El día que cobras.' : 'Si ya se cobró este mes, pon el siguiente.'}</span></label>
  <label class="field"><span>${r.k === 'i' ? 'Se cobra' : 'Se paga'}</span><select class="inp" id="r-pday" data-on="rec-pday">${pdayOptions(r.pday, next || r.d0)}</select></label></div>
  <div class="row">
  <label class="field"><span>Categoría</span><select class="inp" id="r-cat"><option value="">Sin categoría</option>${catOptions(r.cat, r.k === 'i', r.k === 'i' ? 'ing' : null)}</select></label></div>
  <div class="row"><label class="field"><span>Cuenta</span><select class="inp" id="r-acc">${accOptions(r.acc, () => true, 'Sin cuenta')}</select></label>
  <label class="field"><span>Concepto en el banco</span><input class="inp" id="r-kw" value="${esc(r.kw || '')}" placeholder="se deduce del nombre"><span class="hint">Para marcarlo como pagado al importar.</span></label></div>
  ${FORM.isNew ? '' : `<label class="check"><input type="checkbox" id="r-on" ${r.on !== false ? 'checked' : ''}> Activo</label>`}`;
}
function saveRec(){
  const r = FORM.r;
  r.n = val('#r-n').trim(); r.a = numVal('#r-a'); r.f = +val('#r-f') || 1; r.cat = val('#r-cat'); r.acc = val('#r-acc');
  r.kw = norm(val('#r-kw')) || merchantKey(r.n); const on = $('#r-on', sheetEl()); r.on = on ? on.checked : true;
  const pd = val('#r-pday'); r.pday = pd === 'last' ? 'last' : (+pd || null);
  let d0 = fitDay(val('#r-d') || today(), r.pday);
  if(!r.n) return formErr('Ponle un nombre.');
  if(!(r.a > 0)) return formErr('Pon el importe.');
  if(!r.cat){ const rl = ruleFor(r.n + ' ' + r.kw); if(rl && rl.cat) r.cat = rl.cat; else if(r.k === 'i') r.cat = 'nom'; }
  // si el último cargo ya está en tus movimientos, ancla la serie para que cuente como pagado
  const lo = addD(d0, -(r.f * 31 + 12));
  const hit = S.tx.filter(t => t.t === r.k && t.d >= lo && t.d < d0 && ruleText(t.c).includes(' ' + r.kw) && Math.abs(t.a - r.a) <= Math.max(5, r.a * .35)).sort((a, b) => a.d < b.d ? 1 : -1)[0];
  if(hit){ let k = 0; while(payDate(d0, -(k + 1) * r.f, r.pday) >= addD(hit.d, -12) && k < 24) k++; if(k) d0 = payDate(d0, -k * r.f, r.pday); }
  r.d0 = d0;
  snapshot();
  if(FORM.isNew){ r.id = uid(); S.rec.push(r); } else Object.assign(recById(r.id), r);
  if(FORM.det){ for(const t of S.tx) if(t.t === r.k && !t.rec && merchantKey(t.c) === FORM.det) t.rec = r.id; }
  save(); closeSheet(); render(); toast('Fijo guardado.', {t: 'Deshacer', fn: undo});
}

/* ---------- metas ---------- */
function goalForm(g, kind){
  const isNew = !g;
  g = g ? Object.assign({}, g) : {kind: kind || 'otro', n: kind === 'ef' ? 'Fondo de emergencia' : '', target: '', date: '', acc: '', auto: kind === 'ef', ap: []};
  FORM = {kind: 'goal', isNew, g};
  const ess = essentialMonthly();
  openSheet({title: isNew ? 'Nueva meta' : 'Editar meta', body: `<label class="field"><span>Nombre</span><input class="inp" id="g-n" value="${esc(g.n)}" placeholder="p. ej. Viaje, entrada del piso, bici nueva" autofocus></label>
    <label class="check"><input type="checkbox" id="g-ef" ${g.kind === 'ef' ? 'checked' : ''}> Es mi fondo de emergencia</label>
    ${g.kind === 'ef' ? `<label class="check"><input type="checkbox" id="g-auto" ${g.auto ? 'checked' : ''}> Calcular el objetivo solo: ${S.set.efm} meses × ${fmt0(ess)} de gastos básicos = ${fmt0(Math.round(ess * S.set.efm / 50) * 50)}</label>` : ''}
    <div class="row"><label class="field"><span>Objetivo €</span><input class="inp" id="g-t" inputmode="decimal" value="${g.target || ''}"></label><label class="field"><span>Para cuándo (opcional)</span><input class="inp" type="date" id="g-d" value="${g.date || ''}"></label></div>
    <label class="field"><span>Vinculada a una cuenta (opcional)</span><select class="inp" id="g-acc">${accOptions(g.acc, a => a.type === 'ah' || a.type === 'inv' || a.type === 'cc', 'No: apunto las aportaciones a mano')}</select><span class="hint">Si la vinculas, el progreso es el saldo de esa cuenta.</span></label>
    ${isNew ? '<label class="field"><span>Ya tengo ahorrado (si no está vinculada)</span><input class="inp" id="g-have" inputmode="decimal" placeholder="0"></label>' : ''}`,
    foot: `${isNew ? '' : '<button class="btn ghost danger" data-act="goal-del">Borrar</button>'}<span class="sp"></span><button class="btn" data-act="close">Cancelar</button><button class="btn pri" data-act="goal-save">Guardar</button>`});
}
function saveGoal(){
  const g = FORM.g;
  g.n = val('#g-n').trim(); g.kind = $('#g-ef', sheetEl()).checked ? 'ef' : 'otro';
  const au = $('#g-auto', sheetEl()); g.auto = g.kind === 'ef' && (au ? au.checked : !(numVal('#g-t') > 0));
  g.target = numVal('#g-t') || 0; g.date = val('#g-d'); g.acc = val('#g-acc');
  if(!g.n) return formErr('Ponle un nombre.');
  if(!g.auto && !(g.target > 0)) return formErr('Pon el objetivo.');
  snapshot();
  if(g.kind === 'ef') S.goals.forEach(x => { if(x.id !== g.id && x.kind === 'ef') x.kind = 'otro'; });
  if(FORM.isNew){ g.id = uid(); const have = numVal('#g-have'); if(have > 0 && !g.acc) g.ap = [{d: today(), a: have}]; S.goals.push(g); }
  else Object.assign(S.goals.find(x => x.id === g.id), g);
  save(); closeSheet(); render(); toast('Meta guardada.');
}
function contribForm(g){
  FORM = {kind: 'contrib', g};
  openSheet({title: 'Aportar a ' + esc(g.n), body: `<div class="amt-in"><input id="c-a" inputmode="decimal" placeholder="0" autofocus><span>€</span></div><label class="field"><span>Fecha</span><input class="inp" type="date" id="c-d" value="${today()}"></label><div class="sec-note">Para retirar dinero de la meta, pon el importe en negativo.</div>`,
    foot: '<span class="sp"></span><button class="btn" data-act="close">Cancelar</button><button class="btn pri" data-act="contrib-save">Aportar</button>'});
}

/* ---------- categorías ---------- */
function catForm(c){
  const isNew = !c;
  c = c ? Object.assign({}, c) : {n: '', g: 'des', b: 0};
  FORM = {kind: 'cat', isNew, c};
  openSheet({title: isNew ? 'Nueva categoría' : 'Editar categoría', body: `<label class="field"><span>Nombre</span><input class="inp" id="k-n" value="${esc(c.n)}" autofocus></label>
    <div class="row"><label class="field"><span>Grupo</span><select class="inp" id="k-g">${Object.entries(GROUPS).map(([k, n]) => `<option value="${k}" ${c.g === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    <label class="field"><span>Presupuesto por ciclo</span><input class="inp" id="k-b" inputmode="decimal" value="${c.b || ''}" placeholder="opcional"></label></div>
    <label class="check"><input type="checkbox" id="k-roll" ${c.roll ? 'checked' : ''}> Arrastrar lo que sobre o falte al ciclo siguiente</label>
    ${isNew ? '' : `<div class="sec-note">${S.tx.filter(t => t.cat === c.id).length} movimientos en esta categoría.</div>`}`,
    foot: `${isNew ? '' : '<button class="btn ghost danger" data-act="cat-del">Borrar</button>'}<span class="sp"></span><button class="btn" data-act="close">Cancelar</button><button class="btn pri" data-act="cat-save">Guardar</button>`});
}
