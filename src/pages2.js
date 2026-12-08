/* ============================================================
   Caudal · páginas: Tarjetas, Deudas, Ahorro, Cuentas, Ajustes
   ============================================================ */

/* ---------------- Tarjetas ---------------- */
const MODO = {total: 'Pago total a fin de mes', fija: 'Aplazado · cuota fija', pct: 'Aplazado · % del saldo'};
function pgTarjetas(){
  const cs = cards();
  let h = `<div class="page">` + pageHead('Tarjetas de crédito', `<button class="btn pri" data-act="acc-new" data-type="tc">${ic('plus')} Añadir tarjeta</button>`);
  if(!cs.length) return h + hero('Deuda en tarjetas', fmt0(0), 'No tienes tarjetas de crédito registradas. Las de débito no hace falta: sus compras salen de tu cuenta corriente.') + '</div>';
  const infos = cs.map(a => ({a, ci: cardInfo(a)})), onI = infos.filter(x => cardOn(x.a));
  const debt = sum(onI, x => x.ci.debt), lim = sum(onI, x => x.ci.lim), intM = sum(onI, x => x.ci.intMonth);
  const offI = infos.filter(x => !cardOn(x.a));
  const next = onI.filter(x => x.ci.due > 0).sort((p, q) => p.ci.charge < q.ci.charge ? -1 : 1)[0];
  h += hero('Deuda en tarjetas', fmt0(debt), (next ? `Próximo cargo: <b>${fmt(next.ci.due)}</b> el ${shortDate(next.ci.charge)} (${esc(next.a.n)}).` : 'Nada pendiente de cargo.') + (offI.length ? ` <span class="dim">${offI.length === 1 ? '1 tarjeta apagada' : offI.length + ' tarjetas apagadas'} (${fmt0(sum(offI, x => x.ci.debt))}) no ${offI.length === 1 ? 'cuenta' : 'cuentan'}.</span>` : ''), {info: 'cards'});
  h += strip([
    {l: 'Límite total', v: fmt0(lim)},
    {l: 'Disponible', v: fmt0(Math.max(0, lim - debt))},
    {l: 'Uso del límite', info: 'util', v: lim ? fmtPct(debt / lim) : '—', cls: lim && debt / lim > .3 ? 'warnc' : ''},
    {l: 'Intereses al mes', v: fmt2(intM), cls: intM > 0 ? 'neg' : '', d: intM > 0 ? fmt0(intM * 12) + ' al año' : 'sin intereses'},
  ]);
  h += '<section class="sec"><div>';
  for(const {a, ci} of infos){
    const utilCls = ci.util > .7 ? 'over' : ci.util > .3 ? 'warn' : '';
    let sim = '';
    if(a.modo !== 'total' && ci.debt > 0){
      const cur = a.modo === 'pct' ? Math.max(+a.minv || 0, ci.debt * (+a.pctv || 0) / 100) : (+a.cuota || 0);
      const v = UI.sim[a.id] ?? Math.max(cur, Math.round(ci.debt / 12 / 10) * 10);
      const po = payoff(ci.debt, ci.mr, () => v), base = ci.payoff;
      sim = `<div class="sim">Si pagas <b class="num" style="font-size:17px">${fmt0(v)}</b> al mes en vez de ${fmt0(cur)}: la liquidas en <b>${durMonths(po.months)}</b>${isFinite(base.months) && isFinite(po.interest) ? ` y te ahorras <b class="pos">${fmt0(base.interest - po.interest)}</b> de intereses` : ''}.
        <input type="range" min="${Math.max(10, Math.ceil(ci.debt * ci.mr / 10) * 10 + 10)}" max="${Math.max(100, Math.ceil(ci.debt / 10) * 10)}" step="10" value="${v}" data-on="sim" data-id="${a.id}" aria-label="Cuota simulada"></div>`;
    }
    h += `<div class="ent${cardOn(a) ? '' : ' off'}"><div class="ent-h"><div><div class="ent-t"><h3>${esc(a.n)}</h3>${dsw('card', a.id, cardOn(a), a.n)}</div><div class="s">${MODO[a.modo] || ''}${a.modo === 'fija' ? ' de ' + fmt0(+a.cuota || 0) : a.modo === 'pct' ? ' ' + (a.pctv || 0) + ' % (mín. ' + fmt0(+a.minv || 0) + ')' : ''}${a.tae ? ' · TAE ' + String(a.tae).replace('.', ',') + ' %' : ''}</div></div><div class="ent-v">${fmt(ci.debt)}<small>debes hoy</small></div></div>
      ${ci.lim ? pbar(ci.util, utilCls) + `<div class="sec-note">${fmtPct(ci.util)} de ${fmt0(ci.lim)} · disponible ${fmt0(ci.avail)}</div>` : ''}
      <div class="mini">
        <div><span class="l">Próximo cargo</span><span class="v">${fmt(ci.due)}<small>${shortDate(ci.charge)}</small></span></div>
        <div><span class="l">Gastado desde el corte</span><span class="v">${fmt0(ci.periodSpend)}<small>corte ${shortDate(ci.nextCut)}</small></span></div>
        ${a.modo !== 'total' ? `<div><span class="l">Intereses al mes</span><span class="v neg">${fmt2(ci.intMonth)}</span></div><div><span class="l">Si no la usas más</span><span class="v">${isFinite(ci.payoff.months) ? durMonths(ci.payoff.months) : 'no baja'}<small>${isFinite(ci.payoff.interest) ? fmt0(ci.payoff.interest) + ' intereses' : ''}</small></span></div>` : `<div><span class="l">Intereses</span><span class="v pos">0 €</span></div>`}
        <div><span class="l">Se paga desde</span><span class="v" style="font-family:var(--sans);font-size:14px">${esc(accName(a.from))}</span></div>
      </div>
      ${cardOn(a) ? '' : '<div class="sec-note">Apagada: no cuenta en la deuda total, el plan de deudas, el patrimonio ni los pagos previstos.</div>'}${ci.dueNote ? `<div class="sec-note">${ci.dueNote}.</div>` : ''}${sim}
      ${a.modo !== 'total' && ci.debt > 0 ? `<div class="sec-note">Cada euro que adelantes a esta tarjeta rinde un ${String(+a.tae || 0).replace('.', ',')} % TAE garantizado: ninguna cuenta de ahorro paga eso. En cuanto puedas, pásala a <b>pago total</b> y deja de aplazar.</div>` : ''}
      <div style="display:flex;gap:8px;margin-top:12px"><button class="btn sm" data-act="acc-edit" data-id="${a.id}">Editar</button><button class="btn sm ghost" data-act="see-acc" data-id="${a.id}">Ver movimientos</button><button class="btn sm ghost" data-act="card-pay" data-id="${a.id}">Registrar pago</button></div></div>`;
  }
  return h + '</div></section></div>';
}

/* ---------------- Deudas ---------------- */
/* Interruptor: apagada = sigue a la vista, pero no cuenta en totales, plan, patrimonio ni pagos previstos */
function dsw(k, id, on, n){
  return `<label class="tgl" title="${on ? 'Cuenta en los totales. Pulsa para apagarla.' : 'Apagada: no cuenta en los totales. Pulsa para encenderla.'}"><input type="checkbox" role="switch" data-on="dsw" data-k="${k}" data-id="${id}" ${on ? 'checked' : ''} aria-label="Contar ${esc(n)} en los totales"><span class="tgl-t" aria-hidden="true"></span><span class="tgl-l">${on ? 'Cuenta' : 'Apagada'}</span></label>`;
}
function offEnt(k, id, n, sub, bal){
  return `<div class="ent off"><div class="ent-h"><div><div class="ent-t"><h3>${esc(n)}</h3>${dsw(k, id, false, n)}</div><div class="s">${sub} · no cuenta en totales, plan ni patrimonio</div></div><div class="ent-v">${fmt(bal)}<small>apagada</small></div></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn sm ghost" data-act="${k === 'card' ? 'acc-edit' : 'debt-edit'}" data-id="${id}">Editar</button></div></div>`;
}
function loanEnt(L, li){
  const rate = +L.tin ? 'TIN ' + String(+L.tin).replace('.', ',') + ' %' : L.mode === 'simple' ? 'sin TIN' : 'sin intereses';
  if(!debtOn(L)) return offEnt('debt', L.id, L.n, (DEBT_KINDS[L.kind] || '') + ' · ' + rate, li.bal);
  return `<div class="ent"><div class="ent-h"><div><div class="ent-t"><h3>${esc(L.n)}</h3>${dsw('debt', L.id, true, L.n)}</div><div class="s">${DEBT_KINDS[L.kind] || ''}${L.who ? ' · ' + esc(L.who) : ''} · ${rate} · se paga ${pdayTxt(L.pday, L.next || L.first)}</div></div><div class="ent-v">${fmt(li.bal)}<small>${L.mode === 'simple' && !+L.tin ? 'por pagar' : 'pendiente'}</small></div></div>
    ${pbar(li.paidFrac, 'good')}<div class="sec-note">${fmtPct(li.paidFrac)} devuelto${L.mode === 'simple' ? ' desde que la apuntaste' : ''}${li.paidN ? ' · ' + li.paidN + ' cuotas pagadas' : ''}</div>
    <div class="mini"><div><span class="l">Cuota</span><span class="v">${fmt(li.cuota)}<small>${li.next ? shortDate(li.next) : ''}</small></span></div>
    <div><span class="l">Quedan</span><span class="v">${li.left}<small>cuotas</small></span></div>
    <div><span class="l">Termina</span><span class="v">${li.end ? monthY(li.end) : '—'}</span></div>
    <div><span class="l">Intereses pendientes</span><span class="v ${li.intLeft > 0 ? 'neg' : ''}">${fmt0(li.intLeft)}</span></div></div>
    ${li.stuck ? '<div class="sec-note neg">La cuota no cubre los intereses: revisa el TIN o la cuota.</div>' : ''}
    <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap"><button class="btn sm" data-act="debt-amort" data-id="${L.id}">Amortizar</button><button class="btn sm ghost" data-act="debt-sched" data-id="${L.id}">Cuadro de amortización</button><button class="btn sm ghost" data-act="debt-edit" data-id="${L.id}">Editar</button></div></div>`;
}
function cardEnt(a, ci){
  const total = a.modo === 'total';
  if(!cardOn(a)) return offEnt('card', a.id, a.n, (MODO[a.modo] || 'Tarjeta') + (a.tae ? ' · TAE ' + String(a.tae).replace('.', ',') + ' %' : ''), ci.debt);
  return `<div class="ent"><div class="ent-h"><div><div class="ent-t"><h3>${esc(a.n)}</h3>${dsw('card', a.id, true, a.n)}</div><div class="s">${MODO[a.modo] || ''}${a.modo === 'fija' ? ' de ' + fmt0(+a.cuota || 0) : ''}${a.tae ? ' · TAE ' + String(a.tae).replace('.', ',') + ' %' : ''} · cargo el día ${a.cargo || '—'}</div></div><div class="ent-v">${fmt(ci.debt)}<small>debes hoy</small></div></div>
    <div class="mini"><div><span class="l">Próximo cargo</span><span class="v">${fmt(ci.due)}<small>${shortDate(ci.charge)}</small></span></div>
    ${total ? '<div><span class="l">Intereses</span><span class="v pos">0 €</span></div><div><span class="l">Cómo se paga</span><span class="v" style="font-family:var(--sans);font-size:14px">entera cada mes</span></div>'
      : `<div><span class="l">Intereses al mes</span><span class="v neg">${fmt2(ci.intMonth)}</span></div><div><span class="l">Si no la usas más</span><span class="v">${isFinite(ci.payoff.months) ? durMonths(ci.payoff.months) : 'no baja'}<small>${isFinite(ci.payoff.interest) ? fmt0(ci.payoff.interest) + ' intereses' : ''}</small></span></div>`}
    ${ci.lim ? `<div><span class="l">Uso del límite</span><span class="v ${ci.util > .3 ? 'warnc' : ''}">${fmtPct(ci.util)}<small>de ${fmt0(ci.lim)}</small></span></div>` : ''}</div>
    <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap"><a class="btn sm" href="#tarjetas">Ver tarjeta</a><button class="btn sm ghost" data-act="card-pay" data-id="${a.id}">Registrar pago</button><button class="btn sm ghost" data-act="acc-edit" data-id="${a.id}">Editar</button></div></div>`;
}
function pgDeudas(){
  const ds = debtList(), loans = S.debts.map(L => ({L, li: loanInfo(L)}));
  const allP = loans.filter(x => !isFin(x.L)), allF = loans.filter(x => isFin(x.L));
  const allC = cards().map(a => ({a, ci: cardInfo(a)})).filter(x => x.ci.debt > .5 || x.a.modo !== 'total');
  const pres = allP.filter(x => debtOn(x.L)), fins = allF.filter(x => debtOn(x.L)), cardsD = allC.filter(x => cardOn(x.a));
  const offs = loans.filter(x => !debtOn(x.L) && x.li.bal > .5).map(x => x.li.bal).concat(allC.filter(x => !cardOn(x.a)).map(x => x.ci.debt));
  const offN = loans.filter(x => !debtOn(x.L)).length + allC.filter(x => !cardOn(x.a)).length;
  const offTxt = offN ? ` <span class="dim">${offN === 1 ? '1 deuda apagada' : offN + ' deudas apagadas'} (${fmt0(sum(offs))}) no ${offN === 1 ? 'cuenta' : 'cuentan'}.</span>` : '';
  const onFirst = (arr, f) => [...arr.filter(f), ...arr.filter(x => !f(x))];
  const noneTxt = (all, on, none) => { const k = all.length - on.length; return k ? (k === 1 ? '1 apagada' : k + ' apagadas') : none; };
  const btns = `<button class="btn" data-act="debt-new" data-kind="prestamo">${ic('plus')} Préstamo</button><button class="btn" data-act="debt-new" data-kind="financiacion">${ic('plus')} Financiación</button>`;
  let h = `<div class="page">` + pageHead('Préstamos, financiaciones y tarjetas de crédito', btns);
  const tP = sum(pres, x => x.li.bal), tF = sum(fins, x => x.li.bal), tC = sum(cardsD, x => x.ci.debt);
  const total = tP + tF + tC;
  if(!total && !loans.length && !allC.length) return h + hero('Deuda pendiente', fmt0(0), 'Sin préstamos, financiaciones ni tarjetas con deuda. Si financias algo (móvil, coche, una compra aplazada), añádelo para ver cuánto te cuesta de verdad.') + '</div>';
  const base = debtPlan(0, 'none');
  const cuotaOf = arr => sum(arr, x => x.li.cuota || 0);
  const cuotaCards = sum(cardsD, x => x.a.modo === 'total' ? 0 : x.ci.due);
  const cuotas = cuotaOf(pres) + cuotaOf(fins) + cuotaCards;
  const inc = avgIncome(3) || cyclePlan(curCycle()).inc;
  h += hero('Deuda pendiente', fmt0(total), !ds.length ? 'Ninguna deuda cuenta ahora mismo: enciende las que quieras sumar.' + offTxt : (base.end ? `Pagando solo las cuotas, quedas libre de deudas en <b>${monthLong(base.end)}</b> (${durMonths(base.months)})` : 'Con las cuotas actuales alguna deuda no termina de bajar') + (isFinite(base.interest) && base.interest > 0 ? ` y pagas <b class="neg">${fmt0(base.interest)}</b> de intereses.` : '.') + ` Cuotas: <b>${fmt0(cuotas)}</b> al mes${inc ? ', el ' + fmtPct(cuotas / inc) + ' de tus ingresos' : ''}.` + offTxt, {info: 'debts'});
  const n = (k, one, many) => k === 1 ? '1 ' + one : k + ' ' + many;
  h += strip([
    {l: 'Préstamos', v: fmt0(tP), d: pres.length ? n(pres.length, 'préstamo', 'préstamos') + ' · ' + fmt0(cuotaOf(pres)) + '/mes' : noneTxt(allP, pres, 'ninguno')},
    {l: 'Financiaciones', v: fmt0(tF), d: fins.length ? n(fins.length, 'financiación', 'financiaciones') + ' · ' + fmt0(cuotaOf(fins)) + '/mes' : noneTxt(allF, fins, 'ninguna')},
    {l: 'Tarjetas de crédito', v: fmt0(tC), cls: tC > 0 && cardsD.some(x => x.a.modo !== 'total' && x.ci.debt > .5) ? 'neg' : '', d: cardsD.length ? (cuotaCards ? fmt0(cuotaCards) + '/mes · ' + fmt2(sum(cardsD, x => x.ci.intMonth)) + ' de intereses' : 'se pagan enteras cada mes') : noneTxt(allC, cardsD, 'ninguna')},
    {l: 'Cuotas al mes', v: fmt0(cuotas), d: inc ? fmtPct(cuotas / inc) + ' de tus ingresos' : ''},
  ]);
  const sec = (title, list, total, kind, empty) => `<section class="sec"><h2><span class="h2l">${title}</span><span class="h2r">${total > .5 ? fmt0(total) : ''}${kind ? ` <button class="btn sm" data-act="debt-new" data-kind="${kind}">${ic('plus')} Añadir</button>` : ''}</span></h2><div>${list.length ? list.join('') : `<div class="empty">${empty}</div>`}</div></section>`;
  h += sec('Préstamos', onFirst(allP, x => debtOn(x.L)).map(x => loanEnt(x.L, x.li)), tP, 'prestamo', 'Sin préstamos: personal, coche, hipoteca…');
  h += sec('Financiaciones', onFirst(allF, x => debtOn(x.L)).map(x => loanEnt(x.L, x.li)), tF, 'financiacion', 'Sin financiaciones: móvil, electrodomésticos, compras aplazadas…');
  h += `<section class="sec"><h2><span class="h2l">Tarjetas de crédito</span><span class="h2r">${tC > .5 ? fmt0(tC) : ''} <button class="btn sm" data-act="acc-new" data-type="tc">${ic('plus')} Añadir</button></span></h2><div>${allC.length ? onFirst(allC, x => cardOn(x.a)).map(x => cardEnt(x.a, x.ci)).join('') : '<div class="empty">Sin tarjetas de crédito con deuda.</div>'}</div></section>`;
  // plan
  if(ds.length){
    const ex = +UI.extra || 0, av = debtPlan(ex, 'avalanche'), sn = debtPlan(ex, 'snowball');
    const pick = UI.method === 'snowball' ? sn : av;
    const best = !isFinite(av.interest) ? null : av.interest <= sn.interest ? 'avalanche' : 'snowball';
    const col = (p, k, l) => `<div class="${k === best && ex > 0 ? 'best' : ''}"><span class="l">${l}</span><span class="v">${p.end ? monthY(p.end) : 'nunca'}</span><span class="d">${isFinite(p.interest) ? fmt0(p.interest) + ' de intereses' : ''}${k !== 'none' && isFinite(p.interest) && isFinite(base.interest) && base.interest - p.interest > 1 ? ' · ahorras ' + fmt0(base.interest - p.interest) : ''}</span></div>`;
    const xs = [], tips = []; const L = Math.max(base.series.length, pick.series.length);
    for(let i = 0; i < Math.min(L, 241); i++){ const d = addM(today(), i); xs.push(monthY(d)); tips.push(cap1(monthLong(d))); }
    const nx = xs.length;
    const chart = lineChart({xs, tips, h: 200, label: 'Deuda pendiente proyectada', series: [
      {n: 'Solo cuotas', v: base.series.slice(0, nx).concat(Array(Math.max(0, nx - base.series.length)).fill(null)), col: 'var(--s2)', dash: true},
      {n: (UI.method === 'snowball' ? 'Bola de nieve' : 'Avalancha') + ' con ' + fmt0(ex) + ' extra', v: pick.series.slice(0, nx).concat(Array(Math.max(0, nx - pick.series.length)).fill(null)), col: 'var(--s1)', end: true}]});
    const kindLbl = {loan: 'Préstamo', fin: 'Financiación', card: 'Tarjeta'};
    h += `<section class="sec"><h2><span class="h2l">Plan para salir de deudas ${info('debts')}</span></h2>
      <div class="row" style="align-items:end;max-width:620px">
        <label class="field"><span>Dinero extra al mes para deudas</span><input class="inp num" style="font-size:18px" inputmode="decimal" data-on="extra" value="${ex}"></label>
        <div class="field"><span>Método</span><div class="seg wide"><button data-act="method" data-v="avalanche" class="${UI.method !== 'snowball' ? 'on' : ''}">Avalancha</button><button data-act="method" data-v="snowball" class="${UI.method === 'snowball' ? 'on' : ''}">Bola de nieve</button></div></div>
      </div>
      <div class="plan-res">${col(base, 'none', 'Solo cuotas')}${col(av, 'avalanche', 'Avalancha')}${col(sn, 'snowball', 'Bola de nieve')}</div>
      <div class="cols"><div>${chart}</div><div><div class="list">${pick.order.map((o, i) => { const d = ds.find(x => x.id === o.id) || {}; return `<div class="li"><span class="num dim" style="width:18px">${i + 1}</span><div class="main-t"><div class="t1">${esc(o.n)}<span class="tag">${kindLbl[d.kind] || ''}</span></div><div class="t2">${isFinite(o.m) ? 'liquidada en ' + monthLong(addM(today(), o.m)) : 'no se liquida'}</div></div><div class="amt">${fmt0(d.bal || 0)}<small>${String((d.apr || 0).toFixed(2)).replace('.', ',')} %</small></div></div>`; }).join('')}</div>
      <div class="sec-note">Orden de ataque: el dinero extra va siempre a la primera deuda viva de la lista. Las demás siguen con su cuota.</div></div></div></section>`;
  }
  return h + '</div>';
}

/* ---------------- Ahorro ---------------- */
function pgAhorro(){
  const cyc = curCycle(), prev = pastCycles(3).filter(c => cycleTotals(c).inc > 0);
  const avgRate = prev.length ? sum(prev, c => cycleTotals(c).saved) / sum(prev, c => cycleTotals(c).inc) : null;
  const avgSaved = prev.length ? sum(prev, c => cycleTotals(c).saved) / prev.length : 0;
  const F = forecast(cyc), ef = emergencyFund(), target = (+S.set.rate || 0) / 100;
  let h = `<div class="page">` + pageHead('Tasa de ahorro, colchón y metas', `<button class="btn pri" data-act="goal-new">${ic('plus')} Nueva meta</button>`);
  h += hero('Tasa de ahorro', avgRate == null ? '—' : fmtPct(avgRate),
    avgRate == null ? 'Cuando tengas un ciclo completo con ingresos, aquí verás qué parte de lo que ganas te quedas.' :
    `Media de tus últimos ${prev.length} ciclos: ahorras <b>${fmt0(avgSaved)}</b> por ciclo. Tu objetivo es el ${S.set.rate} %${(target - avgRate) * sum(prev, c => cycleTotals(c).inc) / prev.length > 10 ? `: te faltan unos <b>${fmt0((target - avgRate) * sum(prev, c => cycleTotals(c).inc) / prev.length)}</b> por ciclo.` : '. Lo estás cumpliendo.'}`,
    {info: 'rate', bad: avgRate != null && avgRate < 0});
  h += strip([
    {l: 'Este ciclo', v: fmt0(F.save), d: 'previsto · ' + (F.rate == null ? '—' : fmtPct(F.rate)), cls: F.save < 0 ? 'neg' : ''},
    {l: 'Ahorro e inversión', v: fmt0(savingsBal() + investBal() + portValueAt()), d: 'cuentas de ahorro y cartera'},
    {l: 'Colchón', info: 'ef', v: ef.months == null ? '—' : ef.months.toFixed(1).replace('.', ',') + ' meses', cls: ef.months != null && ef.months < 3 ? 'warnc' : '', d: 'de gastos básicos (' + fmt0(ef.ess) + '/mes)'},
    {l: 'Objetivo', v: S.set.rate + ' %', d: 'se cambia en Ajustes'},
  ]);
  // gráfica
  const cs = []; let c = cycleShift(cyc, -11); for(let i = 0; i < 12; i++){ cs.push(c); c = cycleShift(c, 1); }
  const vals = cs.map(x => { const t = cycleTotals(x); return t.n ? r2(t.saved) : null; });
  const chart = barChart({xs: cs.map(x => x.short), tips: cs.map(x => 'Ciclo de ' + x.name + ' ' + x.e.slice(0, 4) + (x.s === cyc.s ? ' (en curso)' : '')), label: 'Ahorro por ciclo',
    series: [{n: 'Ahorro', v: vals, col: 'var(--aho)', colFn: (i, v) => v < 0 ? 'var(--bad)' : i === 11 ? 'var(--s2)' : 'var(--aho)'}], hl: 11,
    tipExtra: i => { const t = cycleTotals(cs[i]); return t.inc ? `<div class="tr"><span>Tasa</span><b>${fmtPct(t.rate)}</b></div><div class="tr"><span>Ingresos</span><b>${fmt0(t.inc)}</b></div><div class="tr"><span>Gastos</span><b>${fmt0(t.sp)}</b></div>` : ''; }});
  h += `<section class="sec"><h2><span class="h2l">Ahorro por ciclo</span><span class="h2r">últimos 12 · el último está en curso</span></h2>${chart}</section>`;
  // metas
  const gl = S.goals.map(g => ({g, gi: goalInfo(g)}));
  let mh = gl.map(({g, gi}) => `<div class="ent"><div class="ent-h"><div><h3>${esc(g.n)}${gi.left <= 0 ? '<span class="tag ok">conseguida</span>' : gi.ok === true ? '<span class="tag ok">a buen ritmo</span>' : gi.ok === false ? '<span class="tag w">por detrás</span>' : ''}</h3><div class="s">${g.kind === 'ef' ? `Fondo de emergencia · ${S.set.efm} meses de gastos básicos` : g.date ? 'Para ' + monthLong(g.date) : 'Sin fecha'}${g.acc ? ' · ' + esc(accName(g.acc)) : ''}</div></div><div class="ent-v">${fmt0(gi.cur)}<small>de ${fmt0(gi.target)}</small></div></div>
    ${pbar(gi.frac, 'good')}
    <div class="mini"><div><span class="l">Te falta</span><span class="v">${fmt0(gi.left)}</span></div>
    ${gi.need != null ? `<div><span class="l">Necesitas</span><span class="v">${fmt0(gi.need)}<small>al mes</small></span></div>` : ''}
    <div><span class="l">Ritmo actual</span><span class="v">${fmt0(gi.pace)}<small>al mes</small></span></div>
    <div><span class="l">A este ritmo</span><span class="v">${gi.left <= 0 ? 'hecho' : gi.eta ? monthY(gi.eta) : 'sin fecha'}</span></div></div>
    <div style="display:flex;gap:8px;margin-top:12px">${g.acc ? '' : `<button class="btn sm" data-act="goal-contrib" data-id="${g.id}">Aportar</button>`}<button class="btn sm ghost" data-act="goal-edit" data-id="${g.id}">Editar</button></div></div>`).join('');
  if(!S.goals.some(g => g.kind === 'ef')) mh = `<div class="ent"><div class="ent-h"><div><h3>Fondo de emergencia</h3><div class="s">Lo primero antes que cualquier otra meta: ${S.set.efm} meses de gastos básicos, unos <b>${fmt0(Math.round(ef.ess * S.set.efm / 50) * 50)}</b>.</div></div><button class="btn sm" data-act="goal-new" data-kind="ef">Crearlo</button></div></div>` + mh;
  h += `<section class="sec"><h2>Metas</h2><div>${mh || '<div class="empty">Sin metas todavía.</div>'}</div></section>`;
  // págate primero
  const inc = avgIncome(3) || F.P.inc;
  if(inc) h += `<section class="sec"><h2>Págate primero</h2><div style="color:var(--text2);max-width:680px">El truco que más funciona para ahorrar: el día que cobras, programa en tu banco una <b style="color:var(--text)">transferencia automática de ${fmt0(Math.round(inc * target / 10) * 10)}</b> a tu cuenta de ahorro (el ${S.set.rate} % de tus ingresos). Lo que no ves en la cuenta corriente no lo gastas, y «Puedes gastar hoy» ya cuenta con ello.</div></section>`;
  return h + '</div>';
}

/* ---------------- Cuentas ---------------- */
function pgCuentas(){
  const first = dataStart(), ref = first && first > addM(today(), -12) ? first : addM(today(), -12);
  const nw = netWorthAt(today()), y1 = netWorthAt(ref), m1 = netWorthAt(addM(today(), -1));
  let h = `<div class="page">` + pageHead('Lo que tienes y lo que debes', `<button class="btn" data-act="acc-new" data-type="tc">${ic('plus')} Tarjeta</button><button class="btn pri" data-act="acc-new">${ic('plus')} Cuenta</button>`);
  h += hero('Patrimonio neto', fmt0(nw.nw), `${nw.nw - m1.nw >= 0 ? 'Ha subido' : 'Ha bajado'} <b>${fmt0(Math.abs(nw.nw - m1.nw))}</b> en el último mes.`, {info: 'nw', bad: nw.nw < 0});
  h += strip([
    {l: 'Liquidez', v: fmt0(liquid()), d: 'corriente y efectivo'},
    {l: 'Ahorro e inversión', v: fmt0(savingsBal() + investBal() + nw.port), d: nw.port ? 'cartera ' + fmt0(nw.port) : ''},
    {l: 'Deudas', v: fmt0(nw.debts), cls: nw.debts > 0 ? 'neg' : '', d: 'tarjetas ' + fmt0(nw.cards) + ' · préstamos ' + fmt0(nw.loans)},
    {l: ref > addM(today(), -12) ? 'Desde ' + monthY(ref) : 'En 12 meses', v: fmtS(nw.nw - y1.nw, 0), cls: nw.nw - y1.nw < 0 ? 'neg' : ''},
  ]);
  const pts = [], xs = [], tips = [];
  for(let i = 12; i >= 0; i--){ const d = i ? cycleShift(curCycle(), -i).e : today(); if(i && (!first || d < first)) continue; pts.push(netWorthAt(d).nw); xs.push(i ? monthY(d) : 'hoy'); tips.push(i ? 'Cierre del ciclo, ' + dateY(d) : 'Hoy'); }
  if(pts.length >= 2) h += `<section class="sec"><h2><span class="h2l">Evolución del patrimonio</span><span class="h2r">desde que hay datos</span></h2>${lineChart({xs, tips, h: 200, label: 'Patrimonio neto', zero: false, series: [{n: 'Patrimonio neto', v: pts, col: 'var(--s1)', area: true, end: true}], legend: false})}</section>`;
  for(const type of ['cc', 'ah', 'ef', 'inv', 'tc']){
    const as = S.acc.filter(a => a.type === type && !a.arch); if(!as.length) continue;
    h += `<section class="sec"><h2><span class="h2l">${{cc:'Cuentas corrientes', ah:'Cuentas de ahorro', ef:'Efectivo', inv:'Inversión', tc:'Tarjetas de crédito'}[type]}</span><span class="h2r">${fmt0(sum(as.filter(a => type !== 'tc' || cardOn(a)), a => accBal(a.id)))}</span></h2><div class="list">${as.map(a => {
      const b = accBal(a.id), lastV = (a.vals || []).slice().sort((p, q) => p.d < q.d ? 1 : -1)[0];
      return `<div class="li"><span class="dot ${type === 'tc' ? 'tr' : type === 'ah' || type === 'inv' ? 'aho' : 'nec'}"></span><div class="main-t"><div class="t1">${esc(a.n)}${type === 'tc' && !cardOn(a) ? '<span class="tag">no cuenta</span>' : ''}</div><div class="t2">${a.bank ? esc(a.bank) + ' · ' : ''}${S.tx.filter(t => t.acc === a.id || t.to === a.id).length} movimientos${lastV ? ' · saldo ajustado el ' + shortDate(lastV.d) : ''}</div></div><div class="amt ${b < 0 ? 'neg' : ''}">${fmt(b)}</div><button class="btn sm ghost" data-act="acc-adjust" data-id="${a.id}">Ajustar saldo</button><button class="icon-btn" data-act="acc-edit" data-id="${a.id}" aria-label="Editar">${ic('edit')}</button></div>`;
    }).join('')}</div></section>`;
  }
  if(S.inv.assets.length){ const P = portfolio(); h += `<section class="sec"><h2><span class="h2l">Cartera de inversión</span><a class="h2r" href="#inversiones">Inversiones ›</a></h2><div class="list"><a class="li" href="#inversiones"><span class="dot aho"></span><div class="main-t"><div class="t1">${P.items.filter(i => i.pos.q > 1e-12).length} posiciones</div><div class="t2">Valor de mercado · ganancia ${fmtS(P.gain, 0)}</div></div><div class="amt">${fmt(P.value)}</div></a></div></section>`; }
  const arch = S.acc.filter(a => a.arch);
  if(arch.length) h += `<section class="sec"><h2>Archivadas</h2><div class="list">${arch.map(a => `<div class="li click" data-act="acc-edit" data-id="${a.id}"><span class="dot none"></span><div class="main-t"><div class="t1">${esc(a.n)}</div></div><div class="amt">${fmt(accBal(a.id))}</div></div>`).join('')}</div></section>`;
  if(!S.acc.length) h += '<div class="empty">Crea tu primera cuenta: la nómina, con el saldo que tienes hoy.</div>';
  return h + '</div>';
}

/* ---------------- Ajustes ---------------- */
function pgAjustes(){
  const st = S.set;
  let h = `<div class="page">` + pageHead('Ciclo, objetivos, categorías y tus datos');
  const th = S.set.theme || 'light';
  h += `<section class="sec"><h2>Apariencia</h2><div class="seg">${[['light', 'Claro'], ['dark', 'Oscuro'], ['auto', 'Como el sistema']].map(([k, l]) => `<button data-act="theme" data-v="${k}" class="${th === k ? 'on' : ''}">${l}</button>`).join('')}</div></section>`;
  h += `<section class="sec"><h2>Ciclo y objetivos</h2><div class="row3" style="max-width:820px">
    <label class="field"><span>El ciclo empieza el día</span><input class="inp" type="number" min="1" max="28" value="${st.cycle}" data-on="set" data-k="cycle"><span class="hint">1 = meses naturales. Pon el día que cobras o el corte de tu tarjeta.</span></label>
    <label class="field"><span>Nombre del ciclo</span><select class="inp" data-on="set" data-k="nameBy"><option value="auto" ${st.nameBy === 'auto' ? 'selected' : ''}>Automático</option><option value="start" ${st.nameBy === 'start' ? 'selected' : ''}>Mes en que empieza</option><option value="end" ${st.nameBy === 'end' ? 'selected' : ''}>Mes en que termina</option></select><span class="hint">Ahora: ${esc(curCycle().label)} = ${esc(curCycle().range)}</span></label>
    <label class="field"><span>Objetivo de ahorro (%)</span><input class="inp" type="number" min="0" max="90" value="${st.rate}" data-on="set" data-k="rate"><span class="hint">Sobre tus ingresos de cada ciclo.</span></label>
    <label class="field"><span>Necesidades (%)</span><input class="inp" type="number" min="0" max="100" value="${st.split[0]}" data-on="set" data-k="split0"></label>
    <label class="field"><span>Deseos (%)</span><input class="inp" type="number" min="0" max="100" value="${st.split[1]}" data-on="set" data-k="split1"></label>
    <label class="field"><span>Fondo de emergencia (meses)</span><input class="inp" type="number" min="1" max="24" value="${st.efm}" data-on="set" data-k="efm"></label>
  </div></section>`;
  h += `<section class="sec"><h2><span class="h2l">Categorías</span><span class="h2r"><button class="btn sm" data-act="cat-new">${ic('plus')} Nueva</button></span></h2><div class="cols3" style="grid-template-columns:repeat(auto-fit,minmax(210px,1fr))">${Object.entries(GROUPS).map(([g, gn]) => `<div><div class="day-h"><span>${gn}</span></div><div class="list">${S.cats.filter(c => c.g === g).map(c => `<div class="li click" data-act="cat-edit" data-id="${c.id}" style="padding:8px 0"><span class="dot ${g}"></span><div class="main-t"><div class="t1" style="font-weight:400">${esc(c.n)}</div></div>${c.b ? `<span class="dim tab" style="font-size:12.5px">${fmt0(c.b)}</span>` : ''}</div>`).join('')}</div></div>`).join('')}</div></section>`;
  const rules = [...S.rules].sort((a, b) => a.k < b.k ? -1 : 1);
  h += `<section class="sec"><h2><span class="h2l">Reglas de categoría</span><span class="h2r">${rules.length} reglas <button class="btn sm" data-act="rules-apply">Aplicar a sin categoría</button></span></h2>
    <div style="color:var(--text2);font-size:14px;margin-bottom:10px">Si el concepto contiene la palabra, el movimiento va a esa categoría. Gana la regla más larga. Se crean solas cuando corriges una categoría y aceptas «Aplicar a todos».</div>
    <div class="row3" style="max-width:820px;align-items:end"><label class="field"><span>Si el concepto contiene</span><input class="inp" id="rule-k" placeholder="p. ej. froiz"></label><label class="field"><span>Categoría</span><select class="inp" id="rule-c">${catOptions('', true)}</select></label><div class="field"><button class="btn" data-act="rule-add">Añadir regla</button></div></div>
    <details class="more"><summary>Ver todas las reglas</summary><div class="tbl-wrap" style="max-height:340px"><table class="tbl"><thead><tr><th>Palabra</th><th style="text-align:left">Categoría</th><th></th></tr></thead><tbody>${rules.map(r => `<tr><td>${esc(r.k)}</td><td style="text-align:left">${r.to ? 'Traspaso a ' + esc(accName(r.to)) : esc(catName(r.cat))}</td><td><button class="icon-btn" data-act="rule-del" data-k="${esc(r.k)}" aria-label="Borrar regla">${ic('trash')}</button></td></tr>`).join('')}</tbody></table></div></details></section>`;
  h += `<section class="sec"><h2>Precios de inversiones</h2><div class="row" style="max-width:820px;align-items:end"><label class="field"><span>Clave de Finnhub (opcional)</span><input class="inp" type="password" autocomplete="off" value="${esc(S.inv.key || '')}" data-on="set" data-k="fhkey" placeholder="pégala aquí"><span class="hint">Gratis en finnhub.io. Sirve para acciones y ETF de EE. UU. Las cripto no la necesitan y el resto se actualiza a mano.</span></label>
    <div class="field"><span>Tipos de cambio</span><div class="dim" style="font-size:13.5px;padding:9px 0">1 USD = ${String(r2(fxRate('USD') * 1e4) / 1e4).replace('.', ',')} € · ${S.inv.fxd ? 'del ' + shortDate(S.inv.fxd) : 'aproximado'}</div></div></div></section>`;
  h += syncSection();
  h += autoSection();
  if(!IS_STANDALONE() && location.protocol.startsWith('http')) h += `<section class="sec"><h2>Instalar como app</h2>${INSTALL_EVT ? '<button class="btn pri" data-act="install">Instalar Caudal</button>' : ''}<div style="color:var(--text2);font-size:14px;margin-top:8px">En Android (Chrome): menú ⋮ → <b style="color:var(--text)">Instalar app</b>. En iPhone (Safari): Compartir → <b style="color:var(--text)">Añadir a pantalla de inicio</b>. En el ordenador: el icono de instalar de la barra de direcciones.</div></section>`;
  h += `<section class="sec"><h2>Tus datos</h2>
    <div style="color:var(--text2);font-size:14px;margin-bottom:12px;max-width:680px">${GH ? 'Tus datos se guardan en este dispositivo y en tu repositorio privado de GitHub.' : 'Todo se guarda solo en este navegador, en este dispositivo. Nadie más lo ve. Exporta una copia de vez en cuando o activa la sincronización: si borras los datos del navegador, se pierden.'}</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn pri" data-act="backup">${ic('download')} Exportar copia</button><button class="btn" data-act="restore">${ic('upload')} Importar copia</button><button class="btn" data-act="export-csv">Exportar movimientos (CSV)</button><button class="btn" data-act="import">Importar extracto</button></div>
    <div class="sec-note">${S.set.lastBackup ? 'Última copia exportada: ' + dateY(S.set.lastBackup) : 'Aún no has exportado ninguna copia.'} · ${S.tx.length} movimientos · ${S.acc.length} cuentas</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:18px"><button class="btn ghost" data-act="guide">Ver la guía rápida</button>${S.demo ? '<button class="btn ghost" data-act="clear-demo">Borrar datos de ejemplo</button>' : '<button class="btn ghost" data-act="load-demo">Cargar datos de ejemplo</button>'}<button class="btn ghost danger" data-act="wipe">Borrar todo</button></div></section>`;
  return h + '</div>';
}
