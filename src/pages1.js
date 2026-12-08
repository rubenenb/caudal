/* ============================================================
   Caudal · páginas: Inicio, Movimientos, Presupuesto, Fijos
   ============================================================ */

/* ---------------- Inicio ---------------- */
function welcome(){
  const done = (ok, txt) => ok ? `<span class="tag ok">${txt}</span>` : '';
  const nAcc = S.acc.filter(a => a.type !== 'tc').length, nCard = cards().length;
  return `<div class="page">${pageHead('Pon tus finanzas al día')}
  ${hero('Empecemos', 'Bienvenido', 'Caudal te dice cada día cuánto puedes gastar sin romper tu ahorro, dónde se va tu dinero y cómo salir antes de las deudas. Todo se queda en este navegador.')}
  <section class="sec"><h2>Cuatro pasos</h2>
    <div class="guide">
      <div class="gs"><span class="gn">1</span><div><b>Tus cuentas y tarjetas ${done(nAcc, nAcc + (nAcc === 1 ? ' cuenta' : ' cuentas'))} ${done(nCard, nCard + (nCard === 1 ? ' tarjeta' : ' tarjetas'))}</b><span>Cuenta nómina, ahorro, efectivo y tarjetas de crédito con su saldo de hoy.</span><div style="margin-top:8px"><button class="btn sm" data-act="acc-new">Añadir cuenta</button> <button class="btn sm" data-act="acc-new" data-type="tc">Añadir tarjeta</button></div></div></div>
      <div class="gs"><span class="gn">2</span><div><b>Tus movimientos</b><span>Importa el extracto de tu banco o tu Excel de gastos (xlsx o csv), o apúntalos a mano con el botón +.</span><div style="margin-top:8px"><button class="btn sm pri" data-act="import">Importar extracto</button> <button class="btn sm" data-act="tx-new">Apuntar uno</button></div></div></div>
      <div class="gs"><span class="gn">3</span><div><b>Fijos y deudas ${done(S.rec.length, S.rec.length + ' fijos')} ${done(S.debts.length, S.debts.length + ' deudas')}</b><span>Nómina, alquiler, suscripciones, préstamos y financiaciones. Con eso la app sabe qué está comprometido.</span><div style="margin-top:8px"><button class="btn sm" data-act="rec-new">Añadir fijo</button> <button class="btn sm" data-act="debt-new">Añadir deuda</button></div></div></div>
      <div class="gs"><span class="gn">4</span><div><b>Tu objetivo de ahorro</b><span>Ahora: el ${S.set.rate} % de lo que ingresas, con ciclos del ${esc(curCycle().range)}. Se cambia en Ajustes.</span><div style="margin-top:8px"><a class="btn sm" href="#ajustes">Ir a Ajustes</a></div></div></div>
    </div>
  </section>
  ${S.acc.length || S.rec.length ? '' : '<section class="sec"><h2>¿Prefieres verla funcionando antes?</h2><button class="btn" data-act="load-demo">Ver con datos de ejemplo</button></section>'}</div>`;
}
function pgInicio(){
  if(!S.tx.length) return welcome();
  const cyc = curCycle(), P = cyclePlan(cyc), pr = P.pr, F = forecast(cyc), nw = netWorthAt(today()), nwPrev = netWorthAt(addM(today(), -1));
  const bad = P.avail < 0;
  let h = `<div class="page">` + pageHead(`Ciclo de ${cyc.name} · ${cyc.range} · quedan ${pr.left} ${pr.left === 1 ? 'día' : 'días'}`, `<button class="btn hide-m" data-act="import">${ic('upload')} Importar</button>`);
  h += hero('Puedes gastar hoy', bad ? fmt0(0) : fmt0(Math.max(0, Math.floor(P.perDay))),
    bad ? `Te has pasado <b>${fmt0(-P.avail)}</b> del margen para gastos variables de este ciclo. Para cumplir tu ahorro, lo ideal es no gastar en variables hasta el ${shortDate(cyc.e)}.`
        : `Te quedan <b>${fmt0(P.avail)}</b> para gastos variables hasta el ${shortDate(cyc.e)}, ya apartados tus fijos y tu ahorro de <b>${fmt0(P.target)}</b>.`,
    {info: 'disp', bad});
  const dNw = nw.nw - nwPrev.nw;
  h += strip([
    {l: 'Ingresos del ciclo', info: 'inc', v: fmt0(P.inc), d: P.incEst ? 'estimado con tu media' : (P.incActual + .5 < P.inc ? fmt0(P.incActual) + ' recibido' : 'todo recibido')},
    {l: 'Gastado', v: fmt0(P.spentAll), d: fmt0(P.fixedPaid) + ' en fijos'},
    {l: 'Ahorro previsto', info: 'pres', v: fmt0(F.save), cls: F.save < 0 ? 'neg' : '', d: F.rate == null ? '' : fmtPct(F.rate) + ' de tus ingresos'},
    {l: 'Patrimonio neto', info: 'nw', v: fmt0(nw.nw), d: (dNw >= 0 ? '+' : '') + fmt0(dNw) + ' en un mes'},
  ]);
  // gasto acumulado
  const days = [], cum = [], avg = [], tips = [];
  const prev = pastCycles(3).filter(c => cycleTotals(c).n > 0);
  let acc = 0;
  for(let i = 0; i < cyc.days; i++){
    const d = addD(cyc.s, i); days.push(shortDate(d)); tips.push(dayLabel(d));
    acc += sum(P.tx.filter(t => isSp(t) && t.d === d), ea);
    cum.push(d <= today() ? r2(acc) : null);
    avg.push(prev.length ? r2(sum(prev, c => sum(txIn(c.s, addD(c.s, i)).filter(isSp), ea)) / prev.length) : null);
  }
  const lim = Math.max(0, P.inc - P.target);
  const chart = lineChart({xs: days, tips, label: 'Gasto acumulado del ciclo', series: [
    ...(prev.length ? [{n: 'Media de tus 3 ciclos anteriores', v: avg, col: 'var(--s2)', dash: true}] : []),
    {n: 'Este ciclo', v: cum, col: 'var(--s1)', end: true, area: true}],
    hlines: lim ? [{v: lim, n: `Límite para ahorrar el ${S.set.rate} %`}] : [], hl: pr.current ? pr.elapsed - 1 : null, h: 230});
  // próximos pagos
  const ups = upcoming(30).filter(o => o.k !== 'i').slice(0, 7), rw = cashRunway();
  const upHtml = ups.length ? `<div class="list">${ups.map(o => `<div class="li"><span class="dot ${o.src === 'card' || o.src === 'cardtotal' ? 'tr' : catGroup(o.cat) || 'none'}"></span><div class="main-t"><div class="t1">${esc(o.n)}</div><div class="t2">${shortDate(o.d)} · ${inDays(o.d)}${o.acc ? ' · ' + esc(accName(o.acc)) : ''}</div></div><div class="amt">${fmt(o.amt)}</div></div>`).join('')}</div>` +
    (rw && rw.outs.length ? `<div class="sec-note">${esc(rw.acc.n)}: ${fmt0(rw.bal)} hoy → <span class="${rw.after < 0 ? 'neg' : ''}">${fmt0(rw.after)}</span> tras los cargos hasta el ${shortDate(rw.until)}${rw.nextInc ? ' (' + esc(rw.nextInc.n.toLowerCase()) + ')' : ''}.</div>` : '')
    : `<div class="empty">Nada en los próximos 30 días. Añade tus <a href="#fijos"><b>fijos</b></a> y <a href="#deudas"><b>deudas</b></a> para verlos aquí.</div>`;
  const calc = `<div style="margin-top:14px"><div class="kv"><span>Ingresos previstos</span><b>${fmt0(P.inc)}</b></div><div class="kv"><span>Fijos y cuotas del ciclo</span><b>−${fmt0(P.fixed + P.cardC)}</b></div><div class="kv"><span>Ahorro objetivo (${S.set.rate} %)</span><b>−${fmt0(P.target)}</b></div><div class="kv"><span>Gastado en variables</span><b>−${fmt0(P.varSpent)}</b></div><div class="kv"><span>Te queda para ${pr.left} ${pr.left === 1 ? 'día' : 'días'}</span><b class="${P.avail < 0 ? 'neg' : ''}">${fmt0(P.avail)}</b></div></div>`;
  h += `<div class="cols"><section class="sec"><h2><span class="h2l">Gasto del ciclo ${info('cum')}</span></h2>${chart}${calc}</section>
    <section class="sec"><h2><span class="h2l">Próximos pagos</span><span class="h2r">30 días · ${fmt0(sum(ups, o => o.amt))}</span></h2>${upHtml}</section></div>`;
  // dónde se va
  const rows = budgetRows(cyc).filter(r => r.spent > 0).sort((a, b) => b.spent - a.spent).slice(0, 6);
  const tot = P.spentAll || 1;
  const catHtml = rows.length ? rows.map(r => {
    const ref = r.b || Math.max(r.avg, r.spent);
    const cls = r.b && r.spent > r.b ? 'over' : r.b && r.proj > r.b ? 'warn' : '';
    return `<div class="cat-row"><div class="cn"><span class="dot ${r.c.g}"></span><span>${esc(r.c.n)}</span></div>${pbar(r.spent / (ref || 1), cls, r.b ? pr.frac : null)}<div class="cv">${fmt0(r.spent)}<small>${r.b ? 'de ' + fmt0(r.b) : fmtPct(r.spent / tot) + ' del total'}</small></div></div>`;
  }).join('') : '<div class="empty">Aún no hay gastos en este ciclo.</div>';
  const al = insights().slice(0, 8);
  const alHtml = al.length ? `<div class="alerts">${al.map(alertRow).join('')}</div>` : '<div class="empty">Todo en orden. Sin avisos.</div>';
  h += `<div class="cols"><section class="sec"><h2><span class="h2l">Dónde se va tu dinero</span><a class="h2r" href="#presupuesto">Presupuesto ›</a></h2>${catHtml}</section>${healthSection()}</div>
    <section class="sec"><h2><span class="h2l">Avisos</span><span class="h2r">${al.length}</span></h2>${alHtml}</section>`;
  return h + '</div>';
}
function alertRow(a){
  const icn = a.lvl === 'good' ? 'check' : a.lvl === 'info' ? 'dot' : 'alert';
  const act = a.act ? `<div><button class="btn sm" data-act="${a.act[0]}" data-to="${a.act[1]}">${a.act[2]}</button></div>` : '';
  return `<div class="al ${a.lvl}">${ic(icn, 'ai')}<div class="at">${a.html}${act}</div></div>`;
}

/* ---------------- Movimientos ---------------- */
function movFiltered(){
  const cyc = pageCycle(), q = norm(UI.q);
  let list = q ? S.tx.filter(t => (norm(t.c) + ' ' + norm(t.note) + ' ' + norm(catName(t.cat)) + ' ' + String(t.a).replace('.', ',')).includes(q)) : txIn(cyc.s, cyc.e);
  if(UI.fAcc) list = list.filter(t => t.acc === UI.fAcc || t.to === UI.fAcc);
  if(UI.fCat) list = list.filter(t => UI.fCat === '_none' ? (t.t !== 't' && !catById(t.cat)) : t.cat === UI.fCat);
  if(UI.fType) list = list.filter(t => t.t === UI.fType);
  if(UI.small) list = list.filter(t => isG(t) && t.a > 0 && t.a < 10);
  if(UI.review) list = list.filter(t => t.nr);
  return list;
}
function pgMov(){
  const cyc = pageCycle(), list = movFiltered(), searching = !!UI.q.trim();
  const filtered0 = UI.fAcc || UI.fCat || UI.fType || UI.small || UI.review;
  const g = sum(list.filter(filtered0 ? isG : isSp), ea), inc = sum(list.filter(isI), t => t.a);
  const nr = S.tx.filter(t => t.nr).length, owed = owedTotal();
  const pr = cycleProgress(cyc), days = searching ? null : Math.max(1, pr.elapsed || cyc.days);
  const unc = (searching ? S.tx : txIn(cyc.s, cyc.e)).filter(t => t.t !== 't' && !catById(t.cat)).length;
  const filtered = filtered0;
  let h = `<div class="page">` + pageHead(searching ? `Buscando «${esc(UI.q)}» en todos los ciclos` : `Ciclo de ${cyc.name} · ${cyc.range}`, (searching ? '' : cycleNav(cyc)) + `<button class="btn" data-act="import">${ic('upload')} Importar extracto</button>`);
  h += hero(UI.fType === 'i' ? 'Ingresado' : filtered ? 'Gastado con estos filtros' : 'Gastado en el ciclo', fmt0(UI.fType === 'i' ? inc : g), '', {});
  h += strip([
    {l: 'Ingresos', v: fmt0(inc), d: list.filter(isI).length + ' movimientos'},
    {l: 'Movimientos', v: String(list.length), d: list.filter(isT).length + ' traspasos'},
    {l: 'Por revisar', v: String(nr), cls: nr ? 'warnc' : '', d: nr ? '<a data-act="f-review" style="cursor:pointer;text-decoration:underline">Revisar</a>' + (unc ? ' · ' + unc + ' sin categoría' : '') : unc ? '<a data-act="filter-uncat" style="cursor:pointer;text-decoration:underline">' + unc + ' sin categoría</a>' : 'Todo al día'},
    {l: 'Gasto medio al día', v: days ? fmt0(g / days) : '—', d: days ? 'en ' + days + ' días' : ''},
    ...(Math.abs(owed) > .5 ? [{l: 'Te deben', v: fmt0(owed), d: '<a data-act="settle" style="cursor:pointer;text-decoration:underline">Saldar</a> · gastos compartidos'}] : []),
  ]);
  const accOpts = liveAcc().map(a => `<option value="${a.id}" ${UI.fAcc === a.id ? 'selected' : ''}>${esc(a.n)}</option>`).join('');
  const catOpts = `<option value="_none" ${UI.fCat === '_none' ? 'selected' : ''}>Sin categoría</option>` + catOptions(UI.fCat, true);
  h += `<div class="filters">
    <input class="inp search" type="search" placeholder="Buscar concepto, nota, categoría o importe" value="${esc(UI.q)}" data-on="q">
    <select class="inp" data-on="fAcc"><option value="">Todas las cuentas</option>${accOpts}</select>
    <select class="inp" data-on="fCat"><option value="">Todas las categorías</option>${catOpts}</select>
    <div class="seg">${[['', 'Todo'], ['g', 'Gastos'], ['i', 'Ingresos'], ['t', 'Traspasos']].map(([k, l]) => `<button data-act="f-type" data-v="${k}" class="${UI.fType === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    ${nr ? `<button class="btn sm ${UI.review ? 'pri' : ''}" data-act="f-review">Por revisar · ${nr}</button>` : ''}
    ${UI.review && nr ? '<button class="btn sm" data-act="review-all">Marcar todo como revisado</button>' : ''}
    ${filtered ? `<button class="btn sm ghost" data-act="clear-filters">${UI.small ? 'Compras < 10 € · ' : ''}Quitar filtros</button>` : ''}
  </div>`;
  if(!list.length) return h + `<div class="empty">${searching || filtered ? 'Nada coincide con la búsqueda.' : 'No hay movimientos en este ciclo. Importa tu extracto o añade uno con el botón <b>+</b>.'}</div></div>`;
  const byDay = {}; for(const t of list.slice(0, 600)) (byDay[t.d] ||= []).push(t);
  h += '<div class="list">';
  for(const d of Object.keys(byDay).sort().reverse()){
    const items = byDay[d], net = sum(items, t => t.t === 'g' ? -t.a : t.t === 'i' ? t.a : 0);
    h += `<div class="day-h"><span>${dayLabel(d)}</span><span class="tab">${net ? fmtS(net) : ''}</span></div>`;
    h += items.map(txRow).join('');
  }
  if(list.length > 600) h += `<div class="empty">Mostrando los 600 más recientes. Afina la búsqueda para ver el resto.</div>`;
  return h + '</div></div>';
}
function txRow(t){
  const c = catById(t.cat);
  let sub, amt;
  if(t.t === 't'){ sub = `Traspaso · ${esc(accName(t.acc))} → ${esc(accName(t.to))}`; amt = `<div class="amt">${fmt(t.a)}</div>`; }
  else {
    const chip = `<span class="chip ${c ? '' : 'none'}" data-act="pick-cat" data-id="${t.id}">${c ? esc(c.n) : 'Sin categoría'}</span>`;
    sub = `${chip} · ${esc(accName(t.acc))}${t.note ? ' · ' + esc(t.note) : ''}${t.apl ? '<span class="tag">aplazable</span>' : ''}`;
    amt = t.t === 'i' ? `<div class="amt pos">+${fmt(t.a)}</div>` : `<div class="amt">${t.a < 0 ? '+' + fmt(-t.a) + '<small>devolución</small>' : '−' + fmt(t.a) + (t.sh != null ? `<small>tu parte ${fmt(ea(t))}</small>` : '')}</div>`;
  }
  return `<div class="li click" data-act="tx-edit" data-id="${t.id}">${dotFor(t.cat, t)}<div class="main-t"><div class="t1" title="${esc(t.c)}">${esc(prettyC(t.c) || '(sin concepto)')}${t.src === 'ap' || t.wal ? '<span class="tag">Apple Pay</span>' : t.src === 'auto' ? '<span class="tag">automático</span>' : t.rec || t.debt ? '<span class="tag">fijo</span>' : ''}${t.sh != null ? '<span class="tag">compartido</span>' : ''}${t.nr ? '<span class="tag nr">nuevo</span>' : ''}</div><div class="t2">${sub}</div></div>${amt}</div>`;
}
function catOptions(sel, withIncome = true, only){
  let h = '';
  for(const [g, gn] of Object.entries(GROUPS)){
    if(!withIncome && g === 'ing') continue;
    if(only && only !== g) continue;
    const cs = S.cats.filter(c => c.g === g);
    if(cs.length) h += `<optgroup label="${gn}">${cs.map(c => `<option value="${c.id}" ${sel === c.id ? 'selected' : ''}>${esc(c.n)}</option>`).join('')}</optgroup>`;
  }
  return h;
}

/* ---------------- Presupuesto ---------------- */
function pgPres(){
  const cyc = pageCycle(), F = forecast(cyc), P = F.P, pr = P.pr, rate = (+S.set.rate || 0) / 100;
  const past = pr.past, save = past ? cycleTotals(cyc).saved : F.save;
  const rr = P.inc > 0 ? save / P.inc : null;
  let h = `<div class="page">` + pageHead(`Ciclo de ${cyc.name} · ${cyc.range}${pr.current ? ' · día ' + pr.elapsed + ' de ' + cyc.days : ''}`, cycleNav(cyc));
  const gap = P.target - save;
  h += hero(past ? 'Ahorro del ciclo' : 'Ahorro previsto del ciclo', fmt0(save) + (rr != null ? `<small>${fmtPct(rr)}</small>` : ''),
    past ? (save >= P.target ? `Cumpliste tu objetivo del ${S.set.rate} %.` : `Tu objetivo era ahorrar ${fmt0(P.target)} (${S.set.rate} %). Te faltaron ${fmt0(gap)}.`)
    : (gap <= 0 ? `A este ritmo cumples tu objetivo del ${S.set.rate} % (${fmt0(P.target)}) y te sobran ${fmt0(-gap)}.` : `Tu objetivo es ${fmt0(P.target)} (${S.set.rate} %). Para llegar, recorta unos <b>${fmt0(gap)}</b> en lo que queda de ciclo: ${fmt0(gap / Math.max(1, pr.left))} al día.`),
    {info: 'pres', bad: save < 0});
  const budTot = sum(S.cats.filter(c => c.g !== 'ing'), c => +c.b || 0);
  h += strip([
    {l: 'Ingresos', v: fmt0(P.inc), d: P.incEst ? 'estimado' : ''},
    {l: 'Presupuestado', v: budTot ? fmt0(budTot) : '—', d: budTot && P.inc ? fmtPct(budTot / P.inc) + ' de tus ingresos' : 'sin presupuesto'},
    {l: 'Gastado', v: fmt0(P.spentAll), d: pr.current ? fmtPct(pr.frac) + ' del ciclo transcurrido' : ''},
    {l: past ? 'Gasto final' : 'Gasto previsto', v: fmt0(past ? P.spentAll : F.projSpend), d: past ? '' : 'al ritmo actual'},
  ]);
  // reparto 50/30/20
  const nec = sum(F.rows.filter(r => r.c.g === 'nec'), r => past ? r.spent : r.proj), des = sum(F.rows.filter(r => r.c.g === 'des'), r => past ? r.spent : r.proj);
  const inc = P.inc || 1, sv = Math.max(0, inc - nec - des);
  const [tn, td, ta] = S.set.split;
  const seg = (v, col) => v > 0 ? `<span style="flex:${v};background:${col}"></span>` : '';
  h += `<section class="sec"><h2><span class="h2l">Reparto de tus ingresos ${info('split')}</span><span class="h2r">objetivo ${tn}/${td}/${ta}</span></h2>
    <div class="split" style="height:12px;border-radius:6px">${seg(nec, 'var(--nec)')}${seg(des, 'var(--des)')}${seg(sv, 'var(--aho)')}${nec + des > inc ? '' : ''}</div>
    <div class="legend" style="margin-top:12px;gap:22px">
      <span><i class="box" style="background:var(--nec)"></i>Necesidades <b class="num" style="color:var(--text);font-size:15px">${fmtPct(nec / inc)}</b> <span class="dim">· ${fmt0(nec)} · objetivo ${tn} %</span></span>
      <span><i class="box" style="background:var(--des)"></i>Deseos <b class="num" style="color:var(--text);font-size:15px">${fmtPct(des / inc)}</b> <span class="dim">· ${fmt0(des)} · objetivo ${td} %</span></span>
      <span><i class="box" style="background:var(--aho)"></i>Ahorro <b class="num" style="color:var(--text);font-size:15px">${fmtPct(sv / inc)}</b> <span class="dim">· ${fmt0(sv)} · objetivo ${ta} %</span></span>
    </div>${nec + des > inc ? `<div class="sec-note neg">Tus gastos superan tus ingresos en ${fmt0(nec + des - inc)}.</div>` : ''}</section>`;
  // categorías
  const edit = UI.budEdit;
  const rows = edit ? S.cats.filter(c => c.g === 'nec' || c.g === 'des').map(c => F.rows.find(r => r.c.id === c.id) || {c, spent: 0, b: +c.b || 0, base: +c.b || 0, carry: 0, proj: 0, avg: avgCat(c.id)}) : F.rows;
  const right = edit ? `<button class="btn sm" data-act="bud-suggest">Sugerir</button><button class="btn sm pri" data-act="bud-done">Hecho</button>`
    : `<button class="btn sm" data-act="bud-edit">${budTot ? 'Editar presupuesto' : 'Crear presupuesto'}</button>`;
  let list = '';
  for(const g of ['nec', 'des']){
    const rs = rows.filter(r => r.c.g === g); if(!rs.length) continue;
    list += `<div class="day-h"><span>${GROUPS[g]}</span><span class="tab">${fmt0(sum(rs, r => r.spent))}${sum(rs, r => r.b) ? ' de ' + fmt0(sum(rs, r => r.b)) : ''}</span></div>`;
    list += rs.map(r => {
      const cls = r.b && r.spent > r.b ? 'over' : r.b && !past && r.proj > r.b * 1.02 ? 'warn' : '';
      const ref = r.b || Math.max(r.avg, r.proj, r.spent) || 1;
      const carry = r.carry ? ` <span class="${r.carry < 0 ? 'neg' : 'pos'}">(${fmtS(r.carry, 0)} arrastrado)</span>` : '';
      const sub = r.b ? (r.spent > r.b ? `<span class="neg">+${fmt0(r.spent - r.b)}</span>${carry}` : past ? 'de ' + fmt0(r.b) + carry : `de ${fmt0(r.b)}${carry} · previsto ${fmt0(r.proj)}`) : (r.avg ? 'media ' + fmt0(r.avg) : '');
      const bud = edit ? `<button class="rollbtn ${r.c.roll ? 'on' : ''}" data-act="bud-roll" data-id="${r.c.id}" title="Arrastrar lo que sobre o falte al ciclo siguiente" aria-label="Arrastre">↻</button><input class="inp sm bud num" inputmode="decimal" data-on="bud" data-id="${r.c.id}" value="${r.base || ''}" placeholder="${r.avg ? Math.round(r.avg) : '0'}" aria-label="Presupuesto de ${esc(r.c.n)}">` : '';
      return `<div class="cat-row"><div class="cn"><span class="dot ${r.c.g}"></span><span>${esc(r.c.n)}</span></div>${pbar(r.spent / ref, cls, r.b && pr.current ? pr.frac : null)}<div style="display:flex;gap:12px;align-items:center;justify-content:flex-end"><div class="cv">${fmt0(r.spent)}<small>${sub}</small></div>${bud}</div></div>`;
    }).join('');
  }
  h += `<section class="sec"><h2><span class="h2l">Por categoría</span><span class="h2r">${right}</span></h2><div class="budlist ${edit ? 'editing' : ''}">${list || '<div class="empty">Sin gastos en este ciclo.</div>'}</div>
    ${edit ? `<div class="sec-note">El presupuesto es por ciclo y se repite cada ciclo. «Sugerir» usa la mediana de tus últimos 3 ciclos y recorta los deseos lo justo para llegar a tu objetivo de ahorro. Con ↻ lo que sobre (o falte) pasa al ciclo siguiente ${info('roll')}</div>` : '<div class="sec-note">La marca vertical en cada barra es lo que llevas de ciclo: si la barra la supera, vas por delante de tu presupuesto.</div>'}</section>`;
  // ingresos
  const incRows = S.cats.filter(c => c.g === 'ing').map(c => ({c, v: sum(P.tx.filter(t => isI(t) && t.cat === c.id), t => t.a)})).filter(x => x.v);
  const incUnc = sum(P.tx.filter(t => isI(t) && !catById(t.cat)), t => t.a);
  if(incRows.length || incUnc) h += `<section class="sec"><h2>Ingresos del ciclo</h2>${incRows.map(x => `<div class="kv"><span>${esc(x.c.n)}</span><b>${fmt0(x.v)}</b></div>`).join('')}${incUnc ? `<div class="kv"><span>Sin categoría</span><b>${fmt0(incUnc)}</b></div>` : ''}</section>`;
  return h + '</div>';
}

/* ---------------- Fijos ---------------- */
function pgFijos(){
  const cyc = curCycle(), P = cyclePlan(cyc);
  const gs = S.rec.filter(r => r.k === 'g'), is = S.rec.filter(r => r.k === 'i');
  const on = r => r.on !== false;
  const loans = S.debts.filter(debtOn).map(L => ({L, li: loanInfo(L)})).filter(x => x.li.cuota > 0);
  const cardQ = cards().filter(a => a.modo !== 'total' && cardOn(a)).map(a => ({a, ci: cardInfo(a)})).filter(x => x.ci.debt > 0);
  const fixM = sum(gs.filter(on), monthlyEq) + sum(loans, x => x.li.cuota) + sum(cardQ, x => x.ci.due);
  const incM = sum(is.filter(on), monthlyEq);
  const subsY = sum(gs.filter(r => on(r) && r.cat === 'sus'), monthlyEq) * 12;
  const ups = upcoming(40).filter(o => o.k !== 'i');
  const pend = sum(P.occ.filter(o => o.k !== 'i' && !o.paid && o.d >= today()), o => o.amt);
  let h = `<div class="page">` + pageHead('Lo que entra y sale todos los meses', `<button class="btn pri" data-act="rec-new">${ic('plus')} Añadir fijo</button>`);
  h += hero('Gastos fijos al mes', fmt0(fixM), incM ? `Se lleva el <b>${fmtPct(fixM / incM)}</b> de tus ingresos fijos (${fmt0(incM)}/mes) antes de que empieces a gastar.` : 'Añade tu nómina como ingreso fijo para ver qué parte se llevan.', {info: 'fijos'});
  h += strip([
    {l: 'Ingresos fijos', v: fmt0(incM), d: 'al mes'},
    {l: 'Suscripciones', v: fmt0(subsY), d: 'al año'},
    {l: 'Próximo cargo', v: ups[0] ? fmt(ups[0].amt) : '—', d: ups[0] ? esc(ups[0].n) + ' · ' + shortDate(ups[0].d) : ''},
    {l: 'Pendiente este ciclo', v: fmt0(pend), d: 'hasta el ' + shortDate(cyc.e)},
  ]);
  const rises = priceRises();
  h += `<section class="sec"><h2><span class="h2l">Calendario de cargos</span><span class="h2r">pasa el ratón por un día para ver el detalle</span></h2>${calendarHtml(UI.cal)}</section>`;
  const status = r => { const o = P.occ.find(x => x.src === 'rec' && x.id === r.id); if(!o) return '<span class="tag">no toca este ciclo</span>'; return o.paid ? `<span class="tag ok">${r.k === 'i' ? 'cobrado' : 'pagado'} ${shortDate(o.tx.d)}</span>` : `<span class="tag ${o.d < today() ? 'w' : ''}">${o.d < today() ? 'sin ver' : shortDate(o.d)}</span>`; };
  const recRow = r => { const rise = rises.find(x => x.r.id === r.id); return `<div class="li click" data-act="rec-edit" data-id="${r.id}" style="${on(r) ? '' : 'opacity:.5'}"><span class="dot ${r.k === 'i' ? 'ing' : catGroup(r.cat) || 'none'}"></span><div class="main-t"><div class="t1">${esc(r.n)}${status(r)}${rise ? `<span class="tag b">subió ${fmt2(rise.to - rise.from)}</span>` : ''}</div><div class="t2">${FREQ[r.f] || 'Mensual'} · ${r.pday === 'last' ? 'último día del mes' : 'día ' + (+r.pday || ymd(r.d0)[2])} · ${esc(catName(r.cat))}${r.acc ? ' · ' + esc(accName(r.acc)) : ''}${on(r) ? '' : ' · pausado'}</div></div><div class="amt ${r.k === 'i' ? 'pos' : ''}">${fmt(+r.a)}${+r.f > 1 ? `<small>${fmt(monthlyEq(r))}/mes</small>` : ''}</div></div>`; };
  if(is.length) h += `<section class="sec"><h2><span class="h2l">Ingresos fijos</span><span class="h2r">${fmt0(incM)}/mes</span></h2><div class="list">${is.map(recRow).join('')}</div></section>`;
  const grp = [['Vivienda y suministros', r => ['viv', 'sum'].includes(r.cat)], ['Suscripciones', r => r.cat === 'sus'], ['Seguros', r => r.cat === 'seg'], ['Otros fijos', r => !['viv', 'sum', 'sus', 'seg'].includes(r.cat)]];
  for(const [n, f] of grp){ const rs = gs.filter(f).sort((a, b) => monthlyEq(b) - monthlyEq(a)); if(rs.length) h += `<section class="sec"><h2><span class="h2l">${n}</span><span class="h2r">${fmt0(sum(rs.filter(on), monthlyEq))}/mes</span></h2><div class="list">${rs.map(recRow).join('')}</div></section>`; }
  if(loans.length || cardQ.length) h += `<section class="sec"><h2><span class="h2l">Cuotas de deudas</span><span class="h2r">${fmt0(sum(loans, x => x.li.cuota) + sum(cardQ, x => x.ci.due))}/mes · <a href="#deudas">Deudas ›</a></span></h2><div class="list">
    ${loans.map(x => `<a class="li" href="#deudas"><span class="dot nec"></span><div class="main-t"><div class="t1">${esc(x.L.n)}</div><div class="t2">Mensual · ${x.li.next ? 'próxima ' + shortDate(x.li.next) : ''} · quedan ${x.li.left} cuotas</div></div><div class="amt">${fmt(x.li.cuota)}</div></a>`).join('')}
    ${cardQ.map(x => `<a class="li" href="#tarjetas"><span class="dot tr"></span><div class="main-t"><div class="t1">${esc(x.a.n)}</div><div class="t2">Cuota de la tarjeta · ${shortDate(x.ci.charge)}</div></div><div class="amt">${fmt(x.ci.due)}</div></a>`).join('')}</div></section>`;
  const sf = sinkingFunds();
  if(sf.length) h += `<section class="sec"><h2><span class="h2l">Hucha para pagos no mensuales ${info('sink')}</span><span class="h2r">aparta ${fmt0(sum(sf, x => x.monthly))}/mes</span></h2><div class="list">${sf.map(x => `<div class="li"><span class="dot ${catGroup(x.r.cat) || 'none'}"></span><div class="main-t"><div class="t1">${esc(x.r.n)}</div><div class="t2">${fmt(+x.r.a)} ${FREQ[x.r.f].toLowerCase()} · próximo ${x.next ? shortDate(x.next) + ' (' + inDays(x.next) + ')' : '—'} · deberías tener apartados ${fmt0(x.should)}</div></div><div class="amt">${fmt(x.monthly)}<small>al mes</small></div></div>`).join('')}</div></section>`;
  if(!S.rec.length && !loans.length) h += `<div class="empty">Aún no tienes fijos. Empieza por la <b>nómina</b>, el <b>alquiler</b> y las <b>suscripciones</b>: con eso, «Puedes gastar hoy» ya es fiable.</div>`;
  const det = detectRecurring();
  if(det.length) h += `<section class="sec"><h2><span class="h2l">Parecen fijos</span><span class="h2r">detectados en tus movimientos</span></h2><div class="list">${det.map((d, i) => `<div class="li"><span class="dot ${d.t === 'i' ? 'ing' : catGroup(d.cat) || 'none'}"></span><div class="main-t"><div class="t1">${esc(d.n)}</div><div class="t2">${d.count} veces en ${d.cycles} ciclos · último ${shortDate(d.d)} · ${esc(catName(d.cat))}</div></div><div class="amt">${fmt(d.a)}</div><button class="btn sm" data-act="rec-add-detected" data-i="${i}">Añadir</button></div>`).join('')}</div></section>`;
  return h + '</div>';
}
