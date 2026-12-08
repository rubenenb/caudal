/* ============================================================
   Caudal · acciones e inicio
   ============================================================ */
const go = p => { if(location.hash === '#' + p) render(); else location.hash = p; };
const ACT = {
  close: () => closeSheet(),
  info: el => showInfo(el.dataset.k),
  more: () => openSheet({title: 'Más', body: `<div class="list">${['fijos', 'tarjetas', 'deudas', 'ahorro', 'inversiones', 'cuentas', 'informes', 'ajustes'].map(k => `<a class="li click" href="#${k}" data-act="close">${ic(PAGES[k].ic)}<div class="main-t"><div class="t1">${PAGES[k].t}</div></div>${ic('right')}</a>`).join('')}</div>`}),
  go: el => { closeSheet(); go(el.dataset.to); },
  cyc: el => { if(el.disabled) return; UI.cyc = cycleShift(pageCycle(), +el.dataset.n).s; if(UI.cyc === curCycle().s) UI.cyc = null; render(); },
  'cyc-now': () => { UI.cyc = null; render(); },
  'f-type': el => { UI.fType = el.dataset.v; render(); },
  'f-review': () => { UI.review = !UI.review; UI.cyc = null; if(UI.review){ UI.fCat = ''; UI.fType = ''; } if(UI.page !== 'movimientos') go('movimientos'); else render(); },
  'review-all': () => { snapshot(); let n = 0; for(const t of S.tx) if(t.nr){ delete t.nr; n++; } UI.review = false; save(); render(); toast(n + ' movimientos revisados.', {t: 'Deshacer', fn: undo}); },
  settle: () => { const o = owedTotal(); if(!o) return; snapshot(); S.settle.push({id: uid(), d: today(), a: r2(o)}); save(); render(); toast('Cuentas saldadas: ya no te deben nada.', {t: 'Deshacer', fn: undo}); },
  cal: el => { UI.cal = clamp((UI.cal || 0) + +el.dataset.n, -12, 12); render(); },
  'bud-roll': el => { const c = catById(el.dataset.id); if(!c) return; c.roll = !c.roll; if(c.roll) c.rollFrom = pageCycle().s; save(); render(); toast(c.roll ? `${c.n}: lo que sobre o falte pasará al ciclo siguiente.` : `${c.n}: sin arrastre.`); },
  'clear-filters': () => { UI.fAcc = UI.fCat = UI.fType = ''; UI.small = false; UI.review = false; UI.q = ''; render(); },
  'filter-uncat': () => { UI.fCat = '_none'; UI.cyc = null; go('movimientos'); },
  'filter-small': () => { UI.small = true; UI.fType = ''; UI.cyc = null; go('movimientos'); },
  'see-acc': el => { UI.fAcc = el.dataset.id; UI.cyc = null; go('movimientos'); },
  // movimientos
  'tx-new': () => txForm(),
  'tx-edit': (el, e) => { if(e.target.closest('[data-act="pick-cat"]')) return; const t = S.tx.find(x => x.id === el.dataset.id); if(t) txForm(t); },
  'tx-type': el => { readTxForm(); FORM.t.t = el.dataset.v; if(FORM.t.t === 'i' ? catGroup(FORM.t.cat) !== 'ing' : catGroup(FORM.t.cat) === 'ing') FORM.t.cat = ''; $('.sh-b', sheetEl()).innerHTML = txBody(); },
  'tx-cat': el => { FORM.t.cat = FORM.t.cat === el.dataset.id ? '' : el.dataset.id; FORM.catTouched = true; $$('#f-cats button', sheetEl()).forEach(b => b.classList.toggle('on', b.dataset.id === FORM.t.cat)); },
  'tx-save': () => saveTx(),
  'tx-del': () => { snapshot(); autoForget(S.tx.find(x => x.id === FORM.t.id)); S.tx = S.tx.filter(x => x.id !== FORM.t.id); save(); closeSheet(); render(); toast('Movimiento borrado.', {t: 'Deshacer', fn: undo}); },
  'pick-cat': (el, e) => { e.stopPropagation(); pickCat(el.dataset.id); },
  'set-cat': el => setCat(el.dataset.id, el.dataset.cat),
  'card-pay': el => { const a = accById(el.dataset.id), ci = cardInfo(a); txForm(null, {t: 't', a: ci.due || '', acc: a.from || (mainAcc() || {}).id, to: a.id, c: 'Pago ' + a.n}); },
  // cuentas
  'acc-new': el => accForm(null, el.dataset.type),
  'acc-edit': el => accForm(accById(el.dataset.id)),
  'acc-modo': el => { readAccForm(); FORM.a.modo = el.dataset.v; $('.sh-b', sheetEl()).innerHTML = accBody(); },
  'acc-save': () => saveAcc(),
  'acc-del': () => delAcc(),
  'acc-adjust': el => adjustForm(accById(el.dataset.id)),
  'adj-save': () => saveAdj(),
  'adj-del': el => { const a = accById(FORM.a.id); snapshot(); a.vals.splice(+el.dataset.i, 1); save(); closeSheet(); render(); toast('Ajuste borrado.', {t: 'Deshacer', fn: undo}); },
  // deudas
  'debt-new': el => debtForm(null, el && el.dataset.kind),
  'debt-edit': el => debtForm(debtById(el.dataset.id)),
  'debt-save': () => saveDebt(),
  'debt-del': () => { if(!confirmLike('Se borrará la deuda y su historial de amortizaciones.')) return; snapshot(); S.debts = S.debts.filter(x => x.id !== FORM.L.id); save(); closeSheet(); render(); toast('Deuda borrada.', {t: 'Deshacer', fn: undo}); },
  'debt-mode': el => { readDebtForm(); FORM.L.mode = el.dataset.v; $('.sh-b', sheetEl()).innerHTML = debtBody(); },
  'debt-sched': el => schedSheet(debtById(el.dataset.id)),
  'debt-amort': el => amortForm(debtById(el.dataset.id)),
  'amort-m': el => { FORM.m = el.dataset.v; $$('[data-act="amort-m"]', sheetEl()).forEach(b => b.classList.toggle('on', b === el)); amortPreview(); },
  'amort-save': () => saveAmort(),
  method: el => { UI.method = el.dataset.v; render(); },
  // fijos
  'rec-new': () => recForm(),
  'rec-edit': el => recForm(recById(el.dataset.id)),
  'rec-k': el => { FORM.r.k = el.dataset.v; FORM.r.n = val('#r-n'); FORM.r.a = numVal('#r-a') || ''; FORM.r.cat = ''; $('.sh-b', sheetEl()).innerHTML = recBody(); },
  'rec-save': () => saveRec(),
  'rec-del': () => { snapshot(); S.rec = S.rec.filter(x => x.id !== FORM.r.id); S.tx.forEach(t => { if(t.rec === FORM.r.id) delete t.rec; }); save(); closeSheet(); render(); toast('Fijo borrado.', {t: 'Deshacer', fn: undo}); },
  'rec-add-detected': el => { const d = detectRecurring()[+el.dataset.i]; if(!d) return; recForm(null, {k: d.t === 'i' ? 'i' : 'g', n: d.n, a: d.a, f: 1, d0: addM(d.d, 1), cat: d.cat, acc: d.acc, kw: d.key}); FORM.det = d.key; },
  // metas
  'goal-new': el => goalForm(null, el.dataset.kind),
  'goal-edit': el => goalForm(S.goals.find(g => g.id === el.dataset.id)),
  'goal-save': () => saveGoal(),
  'goal-del': () => { snapshot(); S.goals = S.goals.filter(x => x.id !== FORM.g.id); save(); closeSheet(); render(); toast('Meta borrada.', {t: 'Deshacer', fn: undo}); },
  'goal-contrib': el => contribForm(S.goals.find(g => g.id === el.dataset.id)),
  'contrib-save': () => { const a = numVal('#c-a'); if(!a) return formErr('Pon un importe.'); const g = S.goals.find(x => x.id === FORM.g.id); snapshot(); (g.ap ||= []).push({d: val('#c-d') || today(), a}); save(); closeSheet(); render(); toast('Aportación guardada.', {t: 'Deshacer', fn: undo}); },
  // presupuesto
  'bud-edit': () => { UI.budEdit = true; render(); },
  'bud-done': () => { UI.budEdit = false; render(); toast('Presupuesto guardado.'); },
  'bud-suggest': () => {
    const sg = suggestBudget();
    if(!sg.n){ toast('Necesito al menos un ciclo completo de movimientos para sugerir.'); return; }
    snapshot(); for(const c of S.cats) if(c.g !== 'ing') c.b = sg.b[c.id] || 0; save(); render();
    toast(`Presupuesto de ${fmt0(sg.tot)} por ciclo${sg.cut ? `, con ${fmt0(sg.cut)} menos en deseos para llegar a tu ahorro` : ''}.`, {t: 'Deshacer', fn: undo}, 7000);
  },
  // categorías y reglas
  'cat-new': () => catForm(),
  'cat-edit': el => catForm(catById(el.dataset.id)),
  'cat-save': () => {
    const c = FORM.c; c.n = val('#k-n').trim(); c.g = val('#k-g'); c.b = numVal('#k-b') || 0; const rl = $('#k-roll', sheetEl()).checked; if(rl && !c.roll) c.rollFrom = curCycle().s; c.roll = rl;
    if(!c.n) return formErr('Ponle un nombre.');
    snapshot(); if(FORM.isNew){ c.id = uid(); S.cats.push(c); } else Object.assign(catById(c.id), c);
    save(); closeSheet(); render(); toast('Categoría guardada.');
  },
  'cat-del': () => { const id = FORM.c.id; snapshot(); S.cats = S.cats.filter(c => c.id !== id); S.tx.forEach(t => { if(t.cat === id) t.cat = ''; }); S.rules = S.rules.filter(r => r.cat !== id); save(); closeSheet(); render(); toast('Categoría borrada. Sus movimientos quedan sin categoría.', {t: 'Deshacer', fn: undo}); },
  'rule-add': () => { const k = norm($('#rule-k').value), cat = $('#rule-c').value; if(k.length < 2) return toast('Escribe al menos 2 letras.'); snapshot(); S.rules = S.rules.filter(r => r.k !== k); S.rules.push({k, cat}); const n = applyRules(true); save(); render(); toast(`Regla añadida${n ? ` y ${n} movimientos clasificados` : ''}.`, {t: 'Deshacer', fn: undo}); },
  'rule-del': el => { snapshot(); S.rules = S.rules.filter(r => r.k !== el.dataset.k); save(); render(); toast('Regla borrada.', {t: 'Deshacer', fn: undo}); },
  'rules-apply': () => { snapshot(); const n = applyRules(true); save(); render(); toast(n ? `${n} movimientos clasificados.` : 'No había nada que clasificar con las reglas actuales.', n ? {t: 'Deshacer', fn: undo} : null); },
  // datos
  backup: () => exportBackup(),
  restore: () => pickFile('restore'),
  'export-csv': () => exportCSV(),
  import: () => importStart(),
  wipe: () => { if(!confirmLike('Se borrarán todos tus datos de este navegador.')) return; snapshot(); const th = S.set.theme; S = blank(); S.set.theme = th; S.set.guide = true; save(); render(); toast('Todo borrado.', {t: 'Deshacer', fn: undo}); },
  'load-demo': () => { if(S.tx.length && !S.demo && !confirmLike('Esto sustituye tus datos actuales por los de ejemplo. Exporta antes una copia.')) return; closeSheet(); const th = S.set.theme; S = makeDemo(); S.set.theme = th; save(); go('inicio'); toast('Datos de ejemplo cargados. Bórralos cuando quieras desde el aviso de arriba.'); },
  'clear-demo': () => { const keep = {cycle: S.set.cycle, theme: S.set.theme}; S = blank(); S.set.guide = true; Object.assign(S.set, keep); save(); closeSheet(); go('inicio'); toast('Listo. Empieza creando tus cuentas.'); },
  guide: () => showGuide(),
  install: async () => { if(!INSTALL_EVT) return; INSTALL_EVT.prompt(); try{ await INSTALL_EVT.userChoice; }catch(e){} INSTALL_EVT = null; render(); },
  'theme-toggle': () => { S.set.theme = themeNow() === 'dark' ? 'light' : 'dark'; save(); applyTheme(); render(); },
  theme: el => { S.set.theme = el.dataset.v; save(); applyTheme(); render(); },
  'start-empty': () => { S.set.guide = true; save(); closeSheet(); render(); },
};
function applyRules(onlyEmpty){
  let n = 0;
  for(const t of S.tx){ if(t.t === 't' || (onlyEmpty && catById(t.cat))) continue; const r = ruleFor(t.c); if(r && r.cat && ((t.t === 'i') === (catGroup(r.cat) === 'ing')) && t.cat !== r.cat){ t.cat = r.cat; n++; } }
  return n;
}
const ON = {
  q: el => { UI.q = el.value; clearTimeout(ON._qt); ON._qt = setTimeout(() => { const pos = el.selectionStart; render(); const n = $('.filters .search'); if(n){ n.focus(); n.setSelectionRange(pos, pos); } }, 220); },
  fAcc: el => { UI.fAcc = el.value; render(); },
  fCat: el => { UI.fCat = el.value; render(); },
  'f-c': el => { if(FORM.catTouched || FORM.t.t === 't') return; const r = ruleFor(el.value); const want = r && r.cat && ((FORM.t.t === 'i') === (catGroup(r.cat) === 'ing')) ? r.cat : ''; FORM.t.cat = want; $$('#f-cats button', sheetEl()).forEach(b => b.classList.toggle('on', b.dataset.id === want)); },
  'acc-type': () => { readAccForm(); $('.sh-b', sheetEl()).innerHTML = accBody(); },
  'debt-prev': () => { const p = $('#d-prev'); if(p) p.innerHTML = debtPreview(); },
  'debt-date': el => { const L = FORM.L, d = el.value; if(d && L.pday !== 'last') { const s = $('#d-pday', sheetEl()); if(s) s.value = String(ymd(d)[2]); } readDebtForm(); const open = $$('details[open]', sheetEl()).length; $('.sh-b', sheetEl()).innerHTML = debtBody(); if(open) $$('details', sheetEl()).forEach(x => x.open = true); },
  'debt-pday': () => { readDebtForm(); const open = $$('details[open]', sheetEl()).length; $('.sh-b', sheetEl()).innerHTML = debtBody(); if(open) $$('details', sheetEl()).forEach(x => x.open = true); },
  'rec-date': el => { const s = $('#r-pday', sheetEl()); if(el.value && s && s.value !== 'last') s.value = String(ymd(el.value)[2]); },
  'rec-pday': el => { const d = $('#r-d', sheetEl()); if(d && d.value) d.value = fitDay(d.value, el.value === 'last' ? 'last' : +el.value); },
  'amort-prev': () => amortPreview(),
  bud: el => { const c = catById(el.dataset.id); if(!c) return; c.b = parseNum(el.value) || 0; save(); },
  extra: el => { UI.extra = Math.max(0, parseNum(el.value) || 0); clearTimeout(ON._et); ON._et = setTimeout(() => { render(); const n = $('[data-on="extra"]'); if(n){ n.focus(); const l = n.value.length; n.setSelectionRange(l, l); } }, 350); },
  sim: el => { UI.sim[el.dataset.id] = +el.value; render(); },
  dsw: el => {
    const card = el.dataset.k === 'card', x = card ? accById(el.dataset.id) : debtById(el.dataset.id); if(!x) return;
    const key = card ? 'doff' : 'off', on = el.checked;
    snapshot(); if(on) delete x[key]; else x[key] = true; save(); render();
    toast(`${on ? 'Vuelve a contar en los totales' : 'Ya no cuenta en los totales'}: ${esc(x.n)}.`, {t: 'Deshacer', fn: undo});
  },
  set: el => {
    const k = el.dataset.k, v = el.value;
    if(k === 'cycle') S.set.cycle = clamp(parseInt(v) || 1, 1, 28);
    else if(k === 'rate'){ S.set.rate = clamp(parseNum(v) || 0, 0, 90); S.set.split[2] = S.set.rate; S.set.split[1] = Math.max(0, 100 - S.set.split[0] - S.set.rate); }
    else if(k === 'efm') S.set.efm = clamp(parseNum(v) || 6, 1, 24);
    else if(k === 'nameBy') S.set.nameBy = v;
    else if(k === 'fhkey'){ S.inv.key = v.trim(); save(); toast('Clave guardada.'); return; }
    else if(k === 'split0' || k === 'split1'){ const i = +k.slice(-1); S.set.split[i] = clamp(parseNum(v) || 0, 0, 100); S.set.split[2] = Math.max(0, 100 - S.set.split[0] - S.set.split[1]); S.set.rate = S.set.split[2]; }
    UI.cyc = null; save(); render(); toast('Ajuste guardado.');
  },
};

/* ---------- guía ---------- */
function showGuide(){
  openSheet({title: 'Caudal en 4 pasos', body: `<div class="guide">
    <div class="gs"><span class="gn">1</span><div><b>Mira «Puedes gastar hoy»</b><span>Es tu número. Lo que puedes gastar hoy en variables sin tocar tus fijos ni tu ahorro. Si te pasas, mañana baja.</span></div></div>
    <div class="gs"><span class="gn">2</span><div><b>Apunta o importa</b><span>El + añade un gasto en segundos. O importa el extracto del banco: las categorías se ponen solas y aprenden de tus correcciones.</span></div></div>
    <div class="gs"><span class="gn">3</span><div><b>Fijos, tarjetas y deudas</b><span>Diles a la app tu nómina, alquiler, suscripciones, préstamos y cómo pagas la tarjeta. Así sabe qué está comprometido y cuánto te cuestan los intereses.</span></div></div>
    <div class="gs"><span class="gn">4</span><div><b>Revisa al cerrar el ciclo</b><span>Presupuesto te dice si ahorraste lo que querías; Ahorro, cómo va tu colchón; Deudas, cuándo quedas libre.</span></div></div></div>`,
    foot: S.tx.length ? '<span class="sp"></span><button class="btn pri" data-act="start-empty">Entendido</button>' : '<button class="btn" data-act="start-empty">Empezar con mis datos</button><span class="sp"></span><button class="btn pri" data-act="load-demo">Ver con datos de ejemplo</button>'});
}

/* ---------- copias y exportación ---------- */
function download(name, text, type){
  const b = new Blob([text], {type}), u = URL.createObjectURL(b), a = document.createElement('a');
  a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 2000);
}
function exportBackup(){
  S.set.lastBackup = today(); save();
  download(`caudal-copia-${today()}.json`, JSON.stringify(Object.assign({source: 'caudal'}, S)), 'application/json');
  render(); toast('Copia exportada. Guárdala en un sitio seguro (contiene tus datos financieros).');
}
function exportCSV(){
  const q = v => { const s = String(v ?? ''); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const rows = [['Fecha', 'Tipo', 'Concepto', 'Categoría', 'Grupo', 'Cuenta', 'Cuenta destino', 'Importe', 'Nota']];
  for(const t of [...S.tx].sort((a, b) => a.d < b.d ? -1 : 1)) rows.push([t.d, {g: 'Gasto', i: 'Ingreso', t: 'Traspaso'}[t.t], t.c, t.t === 't' ? '' : catName(t.cat), t.t === 't' ? '' : (GROUPS[catGroup(t.cat)] || ''), accName(t.acc), t.to ? accName(t.to) : '', String(t.t === 'g' ? -t.a : t.a).replace('.', ','), t.note || '']);
  download(`caudal-movimientos-${today()}.csv`, '﻿' + rows.map(r => r.map(q).join(';')).join('\r\n'), 'text/csv');
}
let FILE_MODE = 'import';
function pickFile(mode){ FILE_MODE = mode; const f = $('#file-in'); f.value = ''; f.click(); }
async function restoreFile(file){
  try{
    const o = JSON.parse(await file.text());
    if(!o || !Array.isArray(o.tx) || !o.set) throw new Error('no es una copia de Caudal');
    snapshot(); S = migrate(o); delete S.source; save(); UI.cyc = null; render();
    toast(`Copia importada: ${S.tx.length} movimientos.`, {t: 'Deshacer', fn: undo});
  }catch(e){ toast('No pude leer la copia: ' + esc(e.message)); }
}

/* ---------- arranque ---------- */
function bind(){
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-act]'); if(!el) return;
    const f = ACT[el.dataset.act]; if(!f) return;
    if(el.tagName === 'A' && el.getAttribute('href') && el.dataset.act === 'close'){ closeSheet(); return; }
    e.preventDefault(); f(el, e);
  });
  const onIn = e => { if(RENDERING) return; const el = e.target.closest('[data-on]'); if(!el) return; const f = ON[el.dataset.on]; if(!f) return;
    const changeOnly = el.tagName === 'SELECT' || el.type === 'checkbox' || el.type === 'range' || el.type === 'date' || el.dataset.on === 'set';
    if(changeOnly ? e.type !== 'change' : e.type !== 'input') return;
    f(el, e); };
  document.addEventListener('input', onIn); document.addEventListener('change', onIn);
  document.addEventListener('keydown', e => {
    if(e.key === 'Escape'){ closeSheet(); hideTip(); }
    if(e.key === 'Enter' && sheetEl() && e.target.tagName === 'INPUT' && e.target.type !== 'checkbox'){ const b = $('.sh-f .btn.pri', sheetEl().parentElement); if(b){ e.preventDefault(); b.click(); } }
    if(!sheetEl() && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName) && (e.key === 'n' || e.key === '+') && !e.metaKey && !e.ctrlKey){ e.preventDefault(); txForm(); }
  });
  window.addEventListener('hashchange', () => { closeSheet(true); hideTip(); if(UI.page !== (location.hash || '#inicio').slice(1)) { UI.budEdit = false; } render(); });
  $('#file-in').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if(!f) return; if(FILE_MODE === 'restore' || /\.json$/i.test(f.name)) restoreFile(f); else importFile(f); });
  // arrastrar archivos a cualquier parte
  document.addEventListener('dragover', e => { if([...(e.dataTransfer.items || [])].some(i => i.kind === 'file')){ e.preventDefault(); } });
  document.addEventListener('drop', e => { const f = e.dataTransfer.files[0]; if(!f) return; e.preventDefault(); if(/\.json$/i.test(f.name)) restoreFile(f); else importFile(f); });
  let lastDay = today();
  setInterval(() => { if(today() !== lastDay){ lastDay = today(); CACHE = {}; render(); } }, 60000);
}
function init(){
  shell(); bind();
  S = load();
  const first = !S;
  if(!S){ S = blank(); }
  applyTheme();
  render();
  if(first || !S.set.guide) showGuide();
  ghBoot();
}
document.addEventListener('DOMContentLoaded', init);
