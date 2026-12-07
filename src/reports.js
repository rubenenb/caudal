/* ============================================================
   Caudal · informes, salud financiera y calendario
   ============================================================ */

/* ---------- flujo del dinero (Sankey) ---------- */
function sankeyChart(o){ return chartBox('sankey', o); }
function drawSankey(c, W){
  const o = c.o, H = c.H, nodeW = 10, gap = 8;
  const narrow = W < 560, lw = narrow ? 92 : 150, rw = narrow ? 112 : 190;
  const xL = lw, xM = Math.round(lw + (W - lw - rw - nodeW) * .5), xR = W - rw - nodeW;
  const cols = [o.left, o.mid, o.right];
  const k = Math.min(...cols.map(col => (H - gap * (col.length - 1)) / Math.max(1, sum(col, n => n.v))));
  const pos = {};
  cols.forEach((col, ci) => { let y = 0; const x = [xL, xM, xR][ci]; for(const n of col){ const h = Math.max(1, n.v * k); pos[n.id] = {x, y, h, out: 0, in: 0, n}; y += h + gap; } });
  const rl = {}; let prevY = -1e9;
  for(const n of o.right){ const p = pos[n.id]; let y = p.y + p.h / 2 + 4; if(y < prevY + 15) y = prevY + 15; rl[n.id] = y; prevY = y; }
  let g = '';
  for(const l of o.links){
    const s = pos[l.s], t = pos[l.t]; if(!s || !t || l.v <= 0) continue;
    const h = l.v * k, x0 = s.x + nodeW, x1 = t.x, y0 = s.y + s.out, y1 = t.y + t.in, xm = (x0 + x1) / 2;
    s.out += h; t.in += h;
    g += `<path d="M${x0} ${y0}C${xm} ${y0} ${xm} ${y1} ${x1} ${y1}L${x1} ${y1 + h}C${xm} ${y1 + h} ${xm} ${y0 + h} ${x0} ${y0 + h}Z" fill="${l.col}" opacity=".28"><title>${esc(s.n.n)} → ${esc(t.n.n)}: ${fmt0(l.v)}</title></path>`;
  }
  const label = (p, side) => {
    const n = p.n, cy = p.y + p.h / 2, nm = narrow && n.n.length > 13 ? n.n.slice(0, 12) + '…' : n.n;
    if(side === 'l') return `<text x="${p.x - 8}" y="${cy - 2}" text-anchor="end" class="sk-t">${esc(nm)}</text><text x="${p.x - 8}" y="${cy + 12}" text-anchor="end" class="sk-v">${fmt0(n.v)}</text>`;
    if(side === 'r'){ const ly = rl[n.id], lead = Math.abs(ly - 4 - cy) > 3 ? `<path d="M${p.x + nodeW + 1} ${cy}L${p.x + nodeW + 5} ${ly - 4}" stroke="var(--text3)" fill="none"/>` : ''; return `${lead}<text x="${p.x + nodeW + 8}" y="${ly}" class="sk-t">${esc(nm)} <tspan class="sk-v">${fmt0(n.v)}</tspan></text>`; }
    return p.h > 26 && !narrow ? `<text x="${p.x + nodeW + 6}" y="${cy - 2}" class="sk-t sk-halo">${esc(nm)}</text><text x="${p.x + nodeW + 6}" y="${cy + 12}" class="sk-v sk-halo">${fmt0(n.v)}</text>` : '';
  };
  for(const [id, p] of Object.entries(pos)){
    const ci = cols.findIndex(col => col.some(n => n.id === id));
    g += `<rect x="${p.x}" y="${p.y}" width="${nodeW}" height="${p.h}" rx="2" fill="${p.n.col}"><title>${esc(p.n.n)}: ${fmt0(p.n.v)}</title></rect>` + label(p, ci === 0 ? 'l' : ci === 2 ? 'r' : 'm');
  }
  const totalH = Math.max(prevY + 6, ...cols.map(col => { const last = col[col.length - 1]; return last ? pos[last.id].y + pos[last.id].h : 0; }));
  return `<svg viewBox="0 0 ${W} ${Math.max(H, totalH)}" width="${W}" height="${Math.max(H, totalH)}">${g}</svg>`;
}
function flowData(cyc){
  const tx = txIn(cyc.s, cyc.e);
  const incBy = {}; for(const t of tx) if(isInc(t)){ const k = t.cat || '_'; incBy[k] = (incBy[k] || 0) + t.a; }
  const spBy = {}; for(const t of tx) if(isSp(t)){ const k = t.cat || '_'; spBy[k] = (spBy[k] || 0) + ea(t); }
  const inc = sum(Object.values(incBy)), nec = sum(Object.entries(spBy).filter(([k]) => catGroup(k) === 'nec'), ([, v]) => v);
  const des = sum(Object.entries(spBy).filter(([k]) => catGroup(k) !== 'nec'), ([, v]) => v);
  const sav = Math.max(0, inc - nec - des), deficit = Math.max(0, nec + des - inc);
  if(!inc && !nec && !des) return null;
  const left = Object.entries(incBy).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({id: 'i_' + k, n: k === '_' ? 'Sin categoría' : catName(k), v, col: 'var(--ing)'}));
  if(deficit > 0) left.push({id: 'i_def', n: 'Déficit (de tus ahorros)', v: deficit, col: 'var(--bad)'});
  const mid = [{id: 'm_nec', n: 'Necesidades', v: nec, col: 'var(--nec)'}, {id: 'm_des', n: 'Deseos', v: des, col: 'var(--des)'}, {id: 'm_aho', n: 'Ahorro', v: sav, col: 'var(--aho)'}].filter(n => n.v > 0);
  const right = [], links = [];
  const totMid = sum(mid, n => n.v) || 1;
  for(const l of left) for(const m of mid) links.push({s: l.id, t: m.id, v: l.v * m.v / totMid, col: m.col});
  for(const [g, mid_id, col, other] of [['nec', 'm_nec', 'var(--nec)', 'Otras necesidades'], ['des', 'm_des', 'var(--des)', 'Otros gastos']]){
    const rows = Object.entries(spBy).filter(([k]) => g === 'nec' ? catGroup(k) === 'nec' : catGroup(k) !== 'nec').sort((a, b) => b[1] - a[1]);
    const top = rows.slice(0, 5), rest = rows.slice(5);
    for(const [k, v] of top){ right.push({id: 'r_' + k, n: k === '_' ? 'Sin categoría' : catName(k), v, col}); links.push({s: mid_id, t: 'r_' + k, v, col}); }
    if(rest.length){ const v = sum(rest, r => r[1]); right.push({id: 'r_o' + g, n: other, v, col}); links.push({s: mid_id, t: 'r_o' + g, v, col}); }
  }
  if(sav > 0){ right.push({id: 'r_aho', n: 'Te lo quedas', v: sav, col: 'var(--aho)'}); links.push({s: 'm_aho', t: 'r_aho', v: sav, col: 'var(--aho)'}); }
  return {left, mid, right, links, inc, nec, des, sav, deficit};
}

/* ---------- informes ---------- */
function noSpendDays(cyc){
  const pr = cycleProgress(cyc), P = cyclePlan(cyc), days = pr.past ? cyc.days : pr.elapsed;
  const spentDays = new Set(P.tx.filter(t => isSp(t) && !P.used.has(t.id) && t.a > 0).map(t => t.d));
  let free = 0, streak = 0, best = 0, cur = 0;
  for(let i = 0; i < days; i++){ const d = addD(cyc.s, i); if(!spentDays.has(d)){ free++; cur++; best = Math.max(best, cur); } else cur = 0; }
  streak = cur;
  return {free, days, streak, best};
}
function pgInformes(){
  const cyc = pageCycle(), F = flowData(cyc);
  const cs = []; let c = cycleShift(curCycle(), -11); for(let i = 0; i < 12; i++){ cs.push(c); c = cycleShift(c, 1); }
  const tots = cs.map(x => cycleTotals(x));
  const inc12 = sum(tots, t => t.inc), sp12 = sum(tots, t => t.sp), n12 = tots.filter(t => t.n).length;
  let h = `<div class="page">` + pageHead(`Ciclo de ${cyc.name} · ${cyc.range}`, cycleNav(cyc));
  h += hero(`Ahorrado en ${n12 >= 12 ? 'los últimos 12 ciclos' : 'tus ' + n12 + ' ciclos con datos'}`, fmt0(inc12 - sp12), `Ingresaste <b>${fmt0(inc12)}</b> y gastaste <b>${fmt0(sp12)}</b>: te quedaste el <b>${inc12 ? fmtPct((inc12 - sp12) / inc12) : '—'}</b>.`, {bad: inc12 - sp12 < 0});
  const ns = noSpendDays(cyc), P = cyclePlan(cyc), prev = cycleTotals(cycleShift(cyc, -1)), now = cycleTotals(cyc);
  const tc = P.tx.filter(t => isSp(t) && t.a > 0);
  h += strip([
    {l: 'Días sin gastos variables', info: 'nospend', v: `${ns.free} de ${ns.days}`, d: ns.streak > 1 ? `racha actual: ${ns.streak} días` : `mejor racha: ${ns.best} ${ns.best === 1 ? 'día' : 'días'}`},
    {l: 'Compras en el ciclo', v: String(tc.length), d: tc.length ? 'ticket medio ' + fmt2(sum(tc, ea) / tc.length) : ''},
    {l: 'Frente al ciclo anterior', v: prev.sp ? fmtS(now.sp - prev.sp, 0) : '—', cls: now.sp > prev.sp ? 'neg' : 'pos', d: prev.sp ? 'en gasto (' + fmtPct(now.sp / prev.sp - 1) + ')' : ''},
    {l: 'Ahorro e inversión', v: fmt0(now.aho), d: 'aportado este ciclo'},
  ]);
  h += `<section class="sec"><h2><span class="h2l">A dónde fue tu dinero ${info('flow')}</span><span class="h2r">${esc(cyc.label)}</span></h2>${F ? sankeyChart(Object.assign({h: 340, label: 'Flujo del dinero del ciclo'}, F)) + `<div class="legend" style="margin-top:10px">${F.mid.map(m => `<span><i class="box" style="background:${m.col}"></i>${m.n} <b class="num" style="color:var(--text)">${fmt0(m.v)}</b> <span class="dim">${fmtPct(m.v / (F.inc + F.deficit || 1))}</span></span>`).join('')}</div>` : '<div class="empty">Sin movimientos en este ciclo.</div>'}</section>`;
  // ingresos vs gastos
  const bars = barChart({xs: cs.map(x => x.short), tips: cs.map(x => 'Ciclo de ' + x.name + ' ' + x.e.slice(0, 4)), h: 210, label: 'Ingresos y gastos por ciclo', hl: 11,
    series: [{n: 'Ingresos', v: tots.map(t => t.n ? r2(t.inc) : null), col: 'var(--s1)'}, {n: 'Gastos', v: tots.map(t => t.n ? r2(t.sp) : null), col: 'var(--s2)'}],
    tipExtra: i => tots[i].inc ? `<div class="tr"><span>Ahorro</span><b>${fmt0(tots[i].saved)} · ${fmtPct(tots[i].rate)}</b></div>` : ''});
  h += `<section class="sec"><h2><span class="h2l">Ingresos y gastos</span><span class="h2r">12 ciclos</span></h2>${bars}</section>`;
  // mapa de calor por categoría
  const last6 = cs.slice(6), t6 = last6.map(x => cycleTotals(x)), inProg = cycleProgress(last6[5]).current, ti = inProg ? 4 : 5;
  const cats = S.cats.filter(x => x.g === 'nec' || x.g === 'des').map(x => ({c: x, v: t6.map(t => t.byCat[x.id] || 0)})).filter(r => sum(r.v) > 0).sort((a, b) => sum(b.v) - sum(a.v));
  const cell = (v, mx, i) => { const a = mx ? .06 + .5 * v / mx : 0; return `<td style="background:rgba(51,140,237,${a.toFixed(3)})${i === 5 ? ';font-weight:600' : ''}">${v ? fmt0(v).replace(' €', '') : '·'}</td>`; };
  h += `<section class="sec"><h2><span class="h2l">Categorías por ciclo</span><span class="h2r">€ · cuanto más oscuro, más gasto en esa categoría</span></h2><div class="tbl-wrap" style="max-height:none"><table class="tbl heat"><thead><tr><th>Categoría</th>${last6.map((x, i) => `<th>${x.short}${i === 5 && inProg ? '<br><span class="dim" style="font-weight:400">en curso</span>' : ''}</th>`).join('')}<th>Media</th><th>Tendencia</th></tr></thead><tbody>
    ${cats.map(r => { const mx = Math.max(...r.v), base = r.v.slice(0, ti), avg = sum(base) / base.length, trend = avg ? r.v[ti] / avg - 1 : 0; return `<tr><td><span class="dot ${r.c.g}" style="display:inline-block;margin-right:8px"></span>${esc(r.c.n)}</td>${r.v.map((v, i) => cell(v, mx, i)).join('')}<td>${fmt0(avg)}</td><td class="${trend > .15 ? 'neg' : trend < -.15 ? 'pos' : 'dim'}">${avg ? (trend > 0 ? '▲ ' : trend < 0 ? '▼ ' : '') + fmtPct(Math.abs(trend)) : '—'}</td></tr>`; }).join('')}
    </tbody></table></div><div class="sec-note">La tendencia compara el último ciclo cerrado con la media de los anteriores.</div></section>`;
  // comercios
  const by = {}; for(const t of tc){ if(t.rec || t.debt || P.used.has(t.id)) continue; const k = merchantKey(t.c) || '—'; (by[k] ||= {n: 0, v: 0, cat: t.cat, raw: t.c}); by[k].n++; by[k].v += ea(t); }
  const top = Object.entries(by).sort((a, b) => b[1].v - a[1].v).slice(0, 10), mxv = top.length ? top[0][1].v : 1;
  h += `<section class="sec"><h2><span class="h2l">Dónde más gastas</span><span class="h2r">comercios del ciclo, sin fijos</span></h2>${top.length ? top.map(([k, x]) => `<div class="cat-row" style="--cv:150px"><div class="cn"><span class="dot ${catGroup(x.cat) || 'none'}"></span><span title="${esc(x.raw)}">${esc(prettyC(x.raw))}</span></div>${pbar(x.v / mxv)}<div class="cv">${fmt0(x.v)}<small>${x.n} ${x.n === 1 ? 'vez' : 'veces'} · ${fmt2(x.v / x.n)} de media</small></div></div>`).join('') : '<div class="empty">Sin compras en este ciclo.</div>'}</section>`;
  return h + '</div>';
}

/* ---------- salud financiera ---------- */
function healthScore(){
  return memo('health', () => {
    const f = [];
    const prev = pastCycles(3).filter(c => cycleTotals(c).inc > 0);
    const rate = prev.length ? sum(prev, c => cycleTotals(c).saved) / sum(prev, c => cycleTotals(c).inc) : cyclePlan(curCycle()).rate;
    const target = (+S.set.rate || 20) / 100;
    f.push({k: 'Ahorro', v: rate == null ? 0 : clamp(rate / target, 0, 1), d: rate == null ? 'sin datos' : fmtPct(rate) + ' de tus ingresos', tip: `Sube tu tasa de ahorro hacia el ${S.set.rate} %: programa la transferencia a tu cuenta de ahorro el día que cobras.`});
    const ef = emergencyFund();
    f.push({k: 'Colchón', v: ef.months == null ? 0 : clamp(ef.months / ef.target, 0, 1), d: ef.months == null ? 'sin datos' : ef.months.toFixed(1).replace('.', ',') + ' de ' + ef.target + ' meses', tip: 'Antes de invertir más, completa tu fondo de emergencia.'});
    const inc = avgIncome(3) || cyclePlan(curCycle()).inc, cuotas = sum(debtList(), d => d.pct ? Math.max(+d.pct.minv || 0, d.bal * (+d.pct.pctv || 0) / 100) : d.min);
    const dti = inc ? cuotas / inc : 0;
    f.push({k: 'Deudas', v: clamp(1 - (dti - .1) / .3, 0, 1), d: fmtPct(dti) + ' de tus ingresos en cuotas', tip: 'Ataca primero la deuda con el interés más alto (método avalancha, en Deudas).'});
    const cs = cards().filter(cardOn); let cv = 1, cd = 'sin tarjetas aplazadas';
    if(cs.length){ const lim = sum(cs, a => +a.lim || 0), debt = sum(cs, a => cardDebt(a)), apl = cs.some(a => a.modo !== 'total' && cardDebt(a) > 0); const util = lim ? debt / lim : 0; cv = clamp(1 - (util - .1) / .6, 0, 1) * (apl ? .5 : 1); cd = fmtPct(util) + ' del límite' + (apl ? ' · aplazada' : ''); }
    f.push({k: 'Tarjetas', v: cv, d: cd, tip: 'Pasa la tarjeta a pago total y deja de aplazar: es la deuda más cara que hay.'});
    const pc = cycleShift(curCycle(), -1), rows = budgetRows(pc).filter(r => r.b > 0);
    const bv = rows.length ? rows.filter(r => r.spent <= r.b * 1.05).length / rows.length : .5;
    f.push({k: 'Presupuesto', v: bv, d: rows.length ? `${rows.filter(r => r.spent <= r.b * 1.05).length} de ${rows.length} categorías cumplidas` : 'sin presupuesto', tip: rows.length ? 'Revisa las categorías en rojo de Presupuesto y ajusta lo que sea realista.' : 'Crea un presupuesto con «Sugerir» en Presupuesto.'});
    const score = Math.round(sum(f, x => x.v) / f.length * 100);
    const worst = [...f].sort((a, b) => a.v - b.v)[0];
    return {score, f, worst, label: score >= 80 ? 'Excelente' : score >= 60 ? 'Buena' : score >= 40 ? 'Mejorable' : 'Delicada'};
  });
}
function healthSection(){
  const H = healthScore();
  return `<section class="sec"><h2><span class="h2l">Salud financiera ${info('score')}</span><span class="h2r">${H.label}</span></h2>
    <div style="display:flex;align-items:baseline;gap:10px;margin-bottom:10px"><span class="num" style="font-size:40px;line-height:1">${H.score}</span><span class="dim">/ 100</span></div>
    ${H.f.map(x => `<div class="cat-row" style="--cv:200px;padding:7px 0"><div class="cn"><span>${x.k}</span></div>${pbar(x.v, x.v < .4 ? 'over' : x.v < .7 ? 'warn' : 'good')}<div class="cv" style="font-family:var(--sans);font-size:13px;color:var(--text2)">${x.d}</div></div>`).join('')}
    <div class="sec-note">Lo que más te sube la nota ahora: ${H.worst.tip[0].toLowerCase() + H.worst.tip.slice(1)}</div></section>`;
}

/* ---------- calendario de cargos ---------- */
function calendarHtml(offset = 0){
  const base = addM(today().slice(0, 8) + '01', offset), [y, m] = ymd(base), days = dim(y, m);
  const first = toDate(base).getDay() || 7;   // lunes = 1
  const s = base, e = mk(y, m, days), used = new Set();
  const ev = {};
  for(const o of occurrences(addD(s, -12), e)){ if(o.d < s) continue; const mt = matchOcc(o, used); let a = mt ? (o.k === 'g' ? ea(mt) : mt.a) : o.a; if(o.src === 'card'){ const c = accById(o.id); a = mt ? mt.a : c ? cardDueFor(c, o.d) : 0; } if(!(a > 0)) continue; (ev[o.d] ||= []).push({n: o.n, a, k: o.k, paid: !!mt}); }
  for(const c of cards()) if(c.modo === 'total' && cardOn(c)){ const ci = cardInfo(c); if(ci.charge >= s && ci.charge <= e && ci.due > 0) (ev[ci.charge] ||= []).push({n: c.n + ' (total)', a: ci.due, k: 't'}); }
  let cells = '';
  for(let i = 1; i < first; i++) cells += '<div class="cal-d empty"></div>';
  for(let d = 1; d <= days; d++){
    const ds = mk(y, m, d), list = ev[ds] || [], out = sum(list.filter(x => x.k !== 'i'), x => x.a), inn = sum(list.filter(x => x.k === 'i'), x => x.a);
    cells += `<div class="cal-d ${ds === today() ? 'today' : ''} ${ds < today() ? 'past' : ''}" title="${esc(list.map(x => x.n + ': ' + fmt(x.a) + (x.paid ? ' (hecho)' : '')).join('\n'))}"><span class="cal-n">${d}</span>${out ? `<span class="cal-a">−${fmt0(out).replace(' €', '')}</span>` : ''}${inn ? `<span class="cal-a pos">+${fmt0(inn).replace(' €', '')}</span>` : ''}${list.length ? `<span class="cal-dots">${list.slice(0, 4).map(x => `<i class="${x.k === 'i' ? 'ing' : x.paid ? 'paid' : ''}"></i>`).join('')}</span>` : ''}</div>`;
  }
  const tot = sum(Object.values(ev).flat().filter(x => x.k !== 'i'), x => x.a);
  return `<div class="cal-h"><span class="cyclenav"><button class="icon-btn" data-act="cal" data-n="-1" aria-label="Mes anterior">${ic('left')}</button><span class="lbl">${cap1(MES[m - 1])} ${y}</span><button class="icon-btn" data-act="cal" data-n="1" aria-label="Mes siguiente">${ic('right')}</button></span><span class="dim">${fmt0(tot)} en cargos</span></div>
    <div class="cal">${['L', 'M', 'X', 'J', 'V', 'S', 'D'].map(x => `<div class="cal-w">${x}</div>`).join('')}${cells}</div>`;
}

/* ---------- detecciones extra (subidas de precio, pagos no mensuales) ---------- */
function priceRises(){
  return memo('rises', () => {
    const out = [];
    for(const r of S.rec){
      if(r.k !== 'g' || r.on === false) continue;
      const kw = norm(r.kw || '');
      const list = S.tx.filter(t => t.t === 'g' && (t.rec === r.id || (kw && ruleText(t.c).includes(' ' + kw)))).sort((a, b) => a.d < b.d ? -1 : 1);
      if(list.length < 3) continue;
      const last = list[list.length - 1], prev = list[list.length - 2], prev2 = list[list.length - 3];
      if(Math.abs(prev.a - prev2.a) <= prev.a * .01 && last.a > prev.a * 1.03 && last.a - prev.a >= .5 && diffD(last.d, today()) < 70) out.push({r, from: prev.a, to: last.a, d: last.d, year: (last.a - prev.a) * 12 / (+r.f || 1)});
    }
    return out;
  });
}
function sinkingFunds(){
  return S.rec.filter(r => r.k === 'g' && r.on !== false && +r.f > 1).map(r => {
    const next = recDates(r, today(), addM(today(), +r.f + 1))[0];
    const prevD = next ? addM(next, -r.f) : null;
    const elapsed = prevD ? clamp(monthsBetween(prevD, today()) + (ymd(today())[2] >= ymd(prevD)[2] ? 0 : -1), 0, r.f) : 0;
    return {r, next, monthly: monthlyEq(r), should: r2(monthlyEq(r) * elapsed)};
  }).sort((a, b) => (a.next || '9') < (b.next || '9') ? -1 : 1);
}
