/* ============================================================
   Caudal · cálculos
   ============================================================ */

/* ---------- saldos ---------- */
function accBal(id, D){
  D ||= today();
  const a = accById(id); if(!a) return 0;
  const vals = (a.vals || []).filter(v => v && v.d).sort((p, q) => p.d < q.d ? -1 : 1);
  let before = null, after = null;
  for(const v of vals){ if(v.d <= D) before = v; else if(!after) after = v; }
  let b;
  const evs = cashEvents(id);
  if(before){ b = +before.v; for(const e of evs) if(e.d > before.d && e.d <= D) b += e.x; }
  else if(after){ b = +after.v; for(const e of evs) if(e.d > D && e.d <= after.d) b -= e.x; }
  else { b = +a.open || 0; for(const e of evs) if(e.d <= D) b += e.x; }
  return r2(b);
}
function cashEvents(id){
  return memo('ce:' + id, () => {
    const out = [];
    for(const t of S.tx) if(t.acc === id || t.to === id) out.push({d: t.d, x: txDelta(t, id)});
    for(const o of (S.inv.ops || [])) if(o.acc === id){ const x = opCash(o); if(x) out.push({d: o.d, x}); }
    return out;
  });
}
const cardDebt = (a, D) => Math.max(0, -accBal(a.id, D));
const tinFromTae = tae => tae > 0 ? 12 * (Math.pow(1 + tae / 100, 1 / 12) - 1) : 0;   // anual, en tanto por uno
const monthlyRate = tae => tae > 0 ? Math.pow(1 + tae / 100, 1 / 12) - 1 : 0;

/* ---------- tarjetas ---------- */
function lastCut(a, D){ const [y, m, d] = ymd(D), c = +a.corte || 1; return d >= c ? mk(y, m, c) : mk(y, m - 1, c); }
function nextCargo(a, D){ const [y, m, d] = ymd(D), c = +a.cargo || 1; return d <= c ? mk(y, m, c) : mk(y, m + 1, c); }
function cardInfo(a){
  const D = today(), debt = cardDebt(a, D), lim = +a.lim || 0;
  const cut = lastCut(a, D), nextCut = addM(cut, 1, +a.corte || 1), charge = nextCargo(a, D);
  const stmtCut = (() => { let c = lastCut(a, addD(charge, -1)); return c; })();
  const periodSpend = sum(S.tx.filter(t => t.t === 'g' && t.acc === a.id && t.d > cut && t.d <= D), t => t.a);
  const paidSince = s => sum(S.tx.filter(t => t.t === 't' && t.to === a.id && t.d > s && t.d <= D), t => t.a);
  const mr = monthlyRate(+a.tae || 0);
  let due, dueNote = '';
  if(a.modo === 'total'){
    if(stmtCut <= D){ due = Math.max(0, cardDebt(a, stmtCut) - paidSince(stmtCut)); dueNote = 'Extracto cerrado el ' + shortDate(stmtCut); }
    else { due = debt; dueNote = 'Estimado: el extracto se cierra el ' + shortDate(stmtCut); }
  } else if(a.modo === 'pct'){ due = Math.min(debt, Math.max(+a.minv || 0, debt * (+a.pctv || 0) / 100)); }
  else { due = Math.min(debt, +a.cuota || 0); }
  const intMonth = a.modo === 'total' ? 0 : debt * mr;
  const pay = a.modo === 'pct' ? (b => Math.max(+a.minv || 0, b * (+a.pctv || 0) / 100)) : (() => +a.cuota || 0);
  const po = a.modo === 'total' ? {months: debt > 0 ? 1 : 0, interest: 0} : payoff(debt, mr, pay);
  return {debt, lim, util: lim ? debt / lim : 0, avail: Math.max(0, lim - debt), cut, nextCut, charge, stmtCut, periodSpend, due: r2(due), dueNote, intMonth, payoff: po, mr};
}
function payoff(bal, mr, payFn, maxM = 600){
  let m = 0, interest = 0, b = bal;
  while(b > 0.005 && m < maxM){
    const i = b * mr, p = Math.min(b + i, payFn(b));
    if(p <= i + 0.005) return {months: Infinity, interest: Infinity};
    interest += i; b = b + i - p; m++;
  }
  return {months: m, interest: r2(interest)};
}

/* ---------- préstamos (sistema francés) ---------- */
function annuity(P, r, n){ if(n <= 0) return P; return r > 0 ? P * r / (1 - Math.pow(1 + r, -n)) : P / n; }
function loanSched(L){
  return memo('ls:' + L.id, () => {
    const r = (+L.tin || 0) / 100 / 12, n = +L.nm || 0, first = L.first || addM(today(), 1);
    let bal, idx = 0, C, start;
    const base = +L.P > 0 && n > 0 ? annuity(+L.P, r, n) : 0;
    if(L.mode === 'simple'){
      const N = Math.max(1, +L.left || 1), Cs = +L.cuota || 0, last = +L.last || 0;
      const nReg = last ? N - 1 : N;
      const pv = r > 0 ? Cs * (1 - Math.pow(1 + r, -nReg)) / r + (last ? last / Math.pow(1 + r, N) : 0) : Cs * nReg + last;
      return simpleSched(L, r, N, Cs, last, r2(pv));
    }
    if(L.pend && +L.pend.b > 0 && L.pend.d){
      bal = +L.pend.b; start = L.pend.d;
      while(payDate(first, idx, L.pday) <= L.pend.d && idx < 1200) idx++;
      C = +L.cuota || (n ? annuity(bal, r, Math.max(1, n - idx)) : base);
    } else { bal = +L.P || 0; start = addM(first, -1); C = +L.cuota || base; }
    const init = bal;
    const ex = (L.extra || []).filter(e => e.d > start).sort((a, b) => a.d < b.d ? -1 : 1);
    let ei = 0; const rows = [];
    for(let k = 0; k < 600 && bal > 0.005; k++){
      const d = payDate(first, idx, L.pday);
      while(ei < ex.length && ex[ei].d < d){
        const e = ex[ei++], a = Math.min(bal, +e.a || 0); bal = r2(bal - a);
        rows.push({d: e.d, x: a, b: bal});
        if(e.m === 'cuota' && bal > 0){ const left = n ? Math.max(1, n - idx) : Math.max(1, Math.ceil(bal / C)); C = annuity(bal, r, left); }
      }
      if(bal <= 0.005) break;
      const it = bal * r; let cap = Math.min(bal, C - it);
      if(cap > 0 && (bal - cap < 1 || (n && !L.pend && !L.cuota && idx >= n - 1))) cap = bal;
      if(cap <= 0){ rows.push({d, c: C, i: it, k: 0, b: bal, stuck: true}); break; }
      bal = r2(bal - cap);
      rows.push({d, c: r2(cap + it), i: r2(it), k: r2(cap), b: bal});
      idx++;
    }
    return {rows, init, start, C: r2(C)};
  });
}
function simpleSched(L, r, N, C, last, pv){
  const start = L.d0 || today(), first = L.next || addM(today(), 1);
  let bal = pv; const rows = [];
  const ex = (L.extra || []).filter(e => e.d >= start).sort((a, b) => a.d < b.d ? -1 : 1);
  let ei = 0, Cc = C;
  for(let idx = 0; idx < N + 600 && bal > 0.005; idx++){
    const d = payDate(first, idx, L.pday);
    while(ei < ex.length && ex[ei].d < d){
      const e = ex[ei++], a = Math.min(bal, +e.a || 0); bal = r2(bal - a); rows.push({d: e.d, x: a, b: bal});
      if(e.m === 'cuota' && bal > 0){ const left = Math.max(1, N - idx - (last ? 1 : 0)); const pvLast = last ? last / Math.pow(1 + r, N - idx) : 0; Cc = annuity(Math.max(0, bal - pvLast), r, left); }
    }
    if(bal <= 0.005) break;
    const it = bal * r, pay = last && idx === N - 1 ? last : Cc;
    let cap = Math.min(bal, pay - it);
    if(cap <= 0){ rows.push({d, c: pay, i: it, k: 0, b: bal, stuck: true}); break; }
    if(bal - cap < 1 || idx >= N - 1) cap = bal;
    bal = r2(bal - cap);
    rows.push({d, c: r2(cap + it), i: r2(it), k: r2(cap), b: bal});
  }
  return {rows, init: pv, start, C: r2(C)};
}
function loanAt(L, D){
  D ||= today();
  const sc = loanSched(L);
  if(D < sc.start) return (L.pend && L.pend.d) || L.mode === 'simple' ? sc.init : 0;
  let b = sc.init; for(const r of sc.rows){ if(r.d <= D) b = r.b; else break; }
  return b;
}
function loanInfo(L){
  const D = today(), sc = loanSched(L), bal = loanAt(L, D);
  const fut = sc.rows.filter(r => r.d > D && r.c);
  const next = fut[0];
  const paidN = sc.rows.filter(r => r.d <= D && r.c).length;
  const origin = +L.P || sc.init;
  return {bal, cuota: next ? next.c : 0, next: next ? next.d : null, end: sc.rows.length ? sc.rows[sc.rows.length - 1].d : null,
    left: fut.length, intLeft: r2(sum(fut, r => r.i)), paidFrac: origin ? clamp(1 - bal / origin, 0, 1) : 0, paidN, rows: sc.rows, stuck: sc.rows.some(r => r.stuck)};
}
const DEBT_KINDS = {prestamo:'Préstamo personal', coche:'Préstamo de coche', hipoteca:'Hipoteca', otro:'Otro préstamo', financiacion:'Financiación de compra', aplazada:'Compra aplazada'};
const isFin = L => L.kind === 'financiacion' || L.kind === 'aplazada';
const kindOptions = sel => `<optgroup label="Préstamos">${['prestamo', 'coche', 'hipoteca', 'otro'].map(k => `<option value="${k}" ${sel === k ? 'selected' : ''}>${DEBT_KINDS[k]}</option>`).join('')}</optgroup><optgroup label="Financiaciones">${['financiacion', 'aplazada'].map(k => `<option value="${k}" ${sel === k ? 'selected' : ''}>${DEBT_KINDS[k]}</option>`).join('')}</optgroup>`;
const pdayOptions = (pday, date) => { const cur = pday === 'last' ? 'last' : String(+pday || (date ? ymd(date)[2] : 1)); let h = ''; for(let i = 1; i <= 31; i++) h += `<option value="${i}" ${cur === String(i) ? 'selected' : ''}>El día ${i} de cada mes</option>`; return h + `<option value="last" ${cur === 'last' ? 'selected' : ''}>El último día del mes</option>`; };

/* ---------- fijos (recurrentes) ---------- */
const FREQ = {1:'Mensual', 2:'Bimestral', 3:'Trimestral', 6:'Semestral', 12:'Anual'};
function recDates(r, s, e){
  const f = +r.f || 1, out = [];
  if(!r.d0) return out;
  let i = Math.max(0, Math.floor(monthsBetween(r.d0, s) / f) - 1);
  for(let k = 0; k < 400; k++, i++){
    const d = payDate(r.d0, i * f, r.pday);
    if(d > e) break;
    if(r.end && d > r.end) break;
    if(d >= s && d >= r.d0) out.push(d);
  }
  return out;
}
const monthlyEq = r => (+r.a || 0) / (+r.f || 1);
/* Ocurrencias previstas en [s, e]: fijos, cuotas de préstamos y cuotas de tarjetas aplazadas */
function occurrences(s, e){
  const out = [];
  for(const r of S.rec) if(r.on !== false) for(const d of recDates(r, s, e)) out.push({src: 'rec', id: r.id, n: r.n, k: r.k, a: +r.a, d, acc: r.acc, cat: r.cat, kw: r.kw ? norm(r.kw) : ''});
  for(const L of S.debts) if(!L.done && debtOn(L)) for(const row of loanSched(L).rows) if(row.c && row.d >= s && row.d <= e) out.push({src: 'debt', id: L.id, n: L.n, k: 'g', a: row.c, d: row.d, acc: L.acc, cat: 'deu', kw: L.kw ? norm(L.kw) : ''});
  for(const a of cards()) if(a.modo !== 'total' && cardOn(a)){
    let d = nextCargo(a, s);
    while(d <= e){ out.push({src: 'card', id: a.id, n: 'Cuota ' + a.n, k: 't', a: null, d, acc: a.from, cat: null, kw: a.kw ? norm(a.kw) : ''}); d = addM(d, 1, +a.cargo || 1); }
  }
  return out.sort((x, y) => x.d < y.d ? -1 : 1);
}
/* Empareja ocurrencias con movimientos reales */
function matchOcc(occ, used){
  const lo = addD(occ.d, -12), hi = addD(occ.d, 12);
  const cand = S.tx.filter(t => !used.has(t.id) && t.d >= lo && t.d <= hi && (
    occ.src === 'card' ? (t.t === 't' && t.to === occ.id) :
    occ.k === 'i' ? t.t === 'i' : t.t === 'g'));
  let m = cand.find(t => (occ.src === 'rec' && t.rec === occ.id) || (occ.src === 'debt' && t.debt === occ.id));
  if(!m && occ.kw) m = cand.find(t => ruleText(t.c).includes(' ' + occ.kw) && (!occ.a || Math.abs(t.a - occ.a) <= Math.max(5, occ.a * .35)));
  if(!m && occ.src === 'card') m = cand[0];
  if(m) used.add(m.id);
  return m || null;
}
function cardDueFor(a, d){
  const ci = cardInfo(a);
  if(a.modo === 'pct') return Math.min(ci.debt, Math.max(+a.minv || 0, ci.debt * (+a.pctv || 0) / 100));
  return Math.min(ci.debt, +a.cuota || 0);
}

/* ---------- plan del ciclo ---------- */
function cyclePlan(cyc){
  return memo('cp:' + cyc.s + ':' + today(), () => {
    const tx = txIn(cyc.s, cyc.e), used = new Set();
    const occ = occurrences(cyc.s, cyc.e).map(o => {
      const m = matchOcc(o, used);
      let a = o.a;
      if(o.src === 'card'){ const card = accById(o.id); a = m ? m.a : (card ? cardDueFor(card, o.d) : 0); }
      return Object.assign(o, {tx: m, paid: !!m, amt: m ? ea(m) : a});
    });
    const pr = cycleProgress(cyc);
    const incOcc = occ.filter(o => o.k === 'i'), gOcc = occ.filter(o => o.k === 'g'), cOcc = occ.filter(o => o.src === 'card');
    const incActual = sum(tx.filter(isInc), t => t.a);
    const incUnmatched = sum(tx.filter(t => isInc(t) && !used.has(t.id)), t => t.a);
    let inc = sum(incOcc, o => o.amt) + incUnmatched, incEst = false;
    if(!incOcc.length && (pr.current || !pr.past)){
      const avg = avgIncome(3, cyc);
      if(avg > incActual){ inc = avg; incEst = true; }
    }
    const spentAll = sum(tx.filter(isSp), ea);
    const fixed = sum(gOcc, o => o.amt), fixedPaid = sum(gOcc.filter(o => o.paid), o => o.amt);
    const cardC = sum(cOcc, o => o.amt);
    const varSpent = sum(tx.filter(t => isSp(t) && !used.has(t.id)), ea);
    const target = Math.max(0, inc * (+S.set.rate || 0) / 100);
    const avail = inc - fixed - cardC - target - varSpent;
    const perDay = pr.left > 0 ? avail / pr.left : avail;
    const varBudget = inc - fixed - cardC - target;
    return {cyc, tx, occ, used, inc, incActual, incEst, spentAll, fixed, fixedPaid, cardC, varSpent, target, avail, perDay, varBudget, pr,
      saved: incActual - spentAll, rate: incActual > 0 ? (incActual - spentAll) / incActual : null};
  });
}
function cycleTotals(cyc){
  return memo('ct:' + cyc.s, () => {
    const tx = txIn(cyc.s, cyc.e), inc = sum(tx.filter(isInc), t => t.a), sp = sum(tx.filter(isSp), ea);
    const byCat = {}; for(const t of tx) if(isSp(t)){ const k = t.cat || '_'; byCat[k] = (byCat[k] || 0) + ea(t); }
    const st = id => (accById(id) || {}).type, sav = x => x === 'ah' || x === 'inv';
    const aho = sum(tx.filter(t => isG(t) && catGroup(t.cat) === 'aho'), t => t.a) + sum(tx.filter(t => t.t === 't' && sav(st(t.to)) && !sav(st(t.acc))), t => t.a) - sum(tx.filter(t => t.t === 't' && sav(st(t.acc)) && !sav(st(t.to))), t => t.a);
    const nec = sum(Object.entries(byCat).filter(([k]) => catGroup(k) === 'nec'), ([, v]) => v);
    return {inc, sp, saved: inc - sp, rate: inc > 0 ? (inc - sp) / inc : null, byCat, nec, des: sp - nec, aho, n: tx.length};
  });
}
function avgIncome(n, from){ const cs = pastCycles(n, from).map(c => cycleTotals(c).inc).filter(v => v > 0); return cs.length ? sum(cs) / cs.length : 0; }
function hasHistory(n = 1){ const c = pastCycles(n); return c.every(x => cycleTotals(x).n > 0); }
function avgCat(cat, n = 3){ const cs = pastCycles(n).filter(c => cycleTotals(c).n > 0); if(!cs.length) return 0; return sum(cs, c => cycleTotals(c).byCat[cat] || 0) / cs.length; }

/* ---------- presupuesto por categoría ---------- */
function budgetRows(cyc){
  const P = cyclePlan(cyc), pr = P.pr, rows = [];
  const cats = S.cats.filter(c => c.g === 'nec' || c.g === 'des');
  const hasHist = pastCycles(3).some(c => cycleTotals(c).n > 0);
  for(const c of cats){
    const tx = P.tx.filter(t => isSp(t) && t.cat === c.id);
    const spent = sum(tx, ea);
    const fixOcc = P.occ.filter(o => o.k === 'g' && o.cat === c.id);
    const fixTotal = sum(fixOcc, o => o.amt), fixPaid = sum(fixOcc.filter(o => o.paid), o => o.amt);
    const varPart = spent - fixPaid;
    let proj;
    if(pr.past) proj = spent;
    else {
      const histRate = Math.max(0, avgCat(c.id) - fixTotal) / cyc.days, curRate = pr.elapsed ? varPart / pr.elapsed : 0;
      const w = hasHist ? clamp(pr.frac, .25, .85) : 1;
      proj = fixTotal + varPart + (w * curRate + (1 - w) * histRate) * Math.max(0, pr.left - 1);
    }
    proj = Math.max(spent, proj);
    if(!spent && !c.b && !fixTotal) continue;
    const av = catAvail(c, cyc);
    rows.push({c, spent, b: av.b, base: +c.b || 0, carry: av.carry, proj, fixTotal, avg: avgCat(c.id), n: tx.length});
  }
  return rows.sort((a, b) => (b.b || b.proj) - (a.b || a.proj));
}
function catAvail(c, cyc){
  const b = +c.b || 0;
  if(!c.roll || !b || !c.rollFrom || c.rollFrom >= cyc.s) return {b, carry: 0};
  let carry = 0, k = cycleFrom(cycleStartOf(c.rollFrom)), n = 0;
  while(k.s < cyc.s && n < 36){ carry += b - (cycleTotals(k).byCat[c.id] || 0); k = cycleShift(k, 1); n++; }
  return {b: r2(Math.max(0, b + carry)), carry: r2(carry)};
}
function forecast(cyc){
  const P = cyclePlan(cyc), rows = budgetRows(cyc);
  const uncat = sum(P.tx.filter(t => isSp(t) && !catById(t.cat)), ea);
  const pr = P.pr;
  const uncatProj = pr.past || !pr.elapsed ? uncat : uncat + uncat / pr.elapsed * Math.max(0, pr.left - 1) * clamp(pr.frac, .25, .85);
  const projSpend = sum(rows, r => r.proj) + uncatProj;
  const save = P.inc - projSpend;
  return {projSpend, save, rate: P.inc > 0 ? save / P.inc : null, rows, P};
}
function suggestBudget(){
  const cs = pastCycles(3).filter(c => cycleTotals(c).n > 0);
  const inc = avgIncome(3) || cyclePlan(curCycle()).inc;
  const out = {};
  for(const c of S.cats) if(c.g === 'nec' || c.g === 'des'){
    const v = median(cs.map(x => cycleTotals(x).byCat[c.id] || 0));
    out[c.id] = Math.round(v / 5) * 5;
  }
  const allow = inc * (1 - (+S.set.rate || 0) / 100);
  const tot = sum(Object.values(out)), desTot = sum(S.cats.filter(c => c.g === 'des'), c => out[c.id] || 0);
  let cut = 0;
  if(tot > allow && desTot > 0){
    const f = Math.max(.5, 1 - (tot - allow) / desTot);
    for(const c of S.cats) if(c.g === 'des' && out[c.id]){ const nv = Math.round(out[c.id] * f / 5) * 5; cut += out[c.id] - nv; out[c.id] = nv; }
  }
  return {b: out, inc, allow, tot: sum(Object.values(out)), cut, n: cs.length};
}

/* ---------- patrimonio ---------- */
function netWorthAt(D){
  let assets = 0, cardsD = 0, loans = 0;
  for(const a of S.acc){ if(a.type === 'tc'){ if(cardOn(a)) cardsD += Math.max(0, -accBal(a.id, D)); } else assets += accBal(a.id, D); }
  for(const L of S.debts) if(debtOn(L)) loans += loanAt(L, D);
  const port = portValueAt(D); assets += port;
  return {assets: r2(assets), port: r2(port), debts: r2(cardsD + loans), cards: r2(cardsD), loans: r2(loans), nw: r2(assets - cardsD - loans)};
}
function dataStart(){ return memo('ds', () => { let m = null; for(const t of S.tx) if(!m || t.d < m) m = t.d; for(const o of S.inv.ops) if(!m || o.d < m) m = o.d; for(const a of S.acc) for(const v of (a.vals || [])) if(!m || v.d < m) m = v.d; return m; }); }
const liquid = D => sum(liveAcc().filter(a => a.type === 'cc' || a.type === 'ef'), a => accBal(a.id, D));
const savingsBal = D => sum(liveAcc().filter(a => a.type === 'ah'), a => accBal(a.id, D));
const investBal = D => sum(liveAcc().filter(a => a.type === 'inv'), a => accBal(a.id, D));

/* ---------- deudas: total y plan ---------- */
/* Deudas apagadas: siguen en la lista, pero no cuentan en totales, plan, patrimonio ni pagos previstos */
const debtOn = L => !L.off;
const cardOn = a => !a.doff;
function debtList(){
  const out = [];
  for(const L of S.debts.filter(debtOn)){ const li = loanInfo(L); if(li.bal > 0.5) out.push({id: L.id, n: L.n, kind: isFin(L) ? 'fin' : 'loan', bal: li.bal, rate: (+L.tin || 0) / 100 / 12, apr: +L.tin || 0, min: li.cuota || loanSched(L).C}); }
  for(const a of cards().filter(cardOn)){ if(a.modo === 'total') continue; const ci = cardInfo(a); if(ci.debt > 0.5) out.push({id: a.id, n: a.n, kind: 'card', bal: ci.debt, rate: ci.mr, apr: +a.tae || 0, min: a.modo === 'pct' ? Math.max(+a.minv || 0, ci.debt * (+a.pctv || 0) / 100) : (+a.cuota || 0), pct: a.modo === 'pct' ? a : null}); }
  return out;
}
function debtPlan(extra, method){
  const ds = debtList().map(d => Object.assign({}, d));
  if(!ds.length) return {months: 0, interest: 0, order: [], end: today(), series: [sum(ds, d => d.bal)]};
  const order = [...ds].sort(method === 'snowball' ? (a, b) => a.bal - b.bal || b.rate - a.rate : method === 'avalanche' ? (a, b) => b.rate - a.rate || a.bal - b.bal : () => 0);
  let m = 0, interest = 0; const done = {}, series = [sum(ds, d => d.bal)];
  const budget = sum(ds, d => d.min) + (method === 'none' ? 0 : extra);
  while(ds.some(d => d.bal > 0.005) && m < 600){
    m++;
    let pool = budget;
    for(const d of ds){ if(d.bal <= 0.005) continue; const i = d.bal * d.rate; interest += i; d.bal += i; }
    for(const d of ds){ if(d.bal <= 0.005) continue; const minP = d.pct ? Math.max(+d.pct.minv || 0, d.bal * (+d.pct.pctv || 0) / 100) : d.min; const p = Math.min(d.bal, minP, method === 'none' ? minP : pool); d.bal -= p; pool -= p; }
    if(method !== 'none') for(const d of order){ const x = ds.find(y => y.id === d.id); if(pool <= 0.005) break; if(x.bal <= 0.005) continue; const p = Math.min(x.bal, pool); x.bal -= p; pool -= p; }
    for(const d of ds) if(d.bal <= 0.005 && !done[d.id]){ d.bal = 0; done[d.id] = m; }
    series.push(sum(ds, d => d.bal));
    if(budget <= 0) break;
  }
  const stuck = ds.some(d => d.bal > 0.005);
  return {months: stuck ? Infinity : m, interest: stuck ? Infinity : r2(interest), order: order.map(d => ({id: d.id, n: d.n, m: done[d.id] || Infinity, bal: d.bal})), end: stuck ? null : addM(today(), m), series, budget};
}

/* ---------- ahorro y metas ---------- */
function essentialMonthly(){
  const cs = pastCycles(3).filter(c => cycleTotals(c).n > 0);
  if(cs.length) return sum(cs, c => cycleTotals(c).nec) / cs.length;
  return sum(S.rec.filter(r => r.k === 'g' && catGroup(r.cat) === 'nec' && r.on !== false), monthlyEq) + sum(S.debts.filter(debtOn), L => loanInfo(L).cuota);
}
function goalCur(g){ return g.acc ? Math.max(0, accBal(g.acc)) : sum(g.ap || [], x => x.a); }
function goalTarget(g){ return g.kind === 'ef' && g.auto ? Math.round(essentialMonthly() * (+S.set.efm || 6) / 50) * 50 : +g.target || 0; }
function goalInfo(g){
  const cur = goalCur(g), target = goalTarget(g), left = Math.max(0, target - cur);
  const months = g.date ? Math.max(1, monthsBetween(today(), g.date)) : null;
  const need = months ? left / months : null;
  const since = addM(today(), -3);
  const pace = g.acc ? (accBal(g.acc) - accBal(g.acc, since)) / 3 : sum((g.ap || []).filter(x => x.d > since), x => x.a) / 3;
  const eta = left <= 0 ? today() : pace > 0 ? addM(today(), Math.ceil(left / pace)) : null;
  return {cur, target, left, frac: target ? clamp(cur / target, 0, 1) : 0, months, need, pace, eta, ok: left <= 0 ? true : need != null ? pace >= need * .95 : null};
}
function emergencyFund(){
  const g = S.goals.find(x => x.kind === 'ef');
  const amount = g ? goalCur(g) : savingsBal();
  const ess = essentialMonthly();
  return {amount, ess, months: ess > 0 ? amount / ess : null, target: +S.set.efm || 6};
}

/* ---------- fijos detectados ---------- */
function detectRecurring(){
  const cs = pastCycles(6, cycleShift(curCycle(), 1));
  const groups = {};
  for(const t of S.tx){ if(t.t === 't' || t.rec || t.debt || /interes|comision/.test(norm(t.c)) || (accById(t.acc) || {}).type === 'ef') continue; if(t.d < cs[cs.length - 1].s) continue; const k = t.t + '|' + merchantKey(t.c); (groups[k] ||= []).push(t); }
  const known = S.rec.map(r => norm(r.kw || r.n));
  const out = [];
  for(const [k, list] of Object.entries(groups)){
    const cyc = new Set(list.map(t => cycleOf(t.d).s));
    if(cyc.size < 3 || list.length > cyc.size * 1.25) continue;
    const amts = list.map(t => t.a), med = median(amts);
    if(med < 2) continue;
    const close = amts.filter(a => Math.abs(a - med) <= Math.max(.5, med * .06)).length;
    if(close < Math.max(3, list.length * .75)) continue;
    const days = list.map(t => ymd(t.d)[2]), md = median(days);
    if(median(days.map(d => Math.min(Math.abs(d - md), 31 - Math.abs(d - md)))) > 4) continue;
    const key = k.split('|')[1];
    if(known.some(x => x && (key.includes(x) || x.includes(key)))) continue;
    const last = list.reduce((a, b) => a.d > b.d ? a : b);
    out.push({key, t: list[0].t, n: cap1(key), a: r2(med), cat: last.cat, acc: last.acc, d: last.d, count: list.length, cycles: cyc.size});
  }
  return out.sort((a, b) => b.a - a.a).slice(0, 12);
}

/* ---------- próximos pagos ---------- */
function upcoming(days = 30){
  const t = today(), e = addD(t, days), used = new Set();
  // marca los ya pagados en la ventana pasada
  const occ = occurrences(addD(t, -12), e).filter(o => o.d >= t);
  const out = [];
  for(const o of occ){
    const m = matchOcc(o, used); if(m) continue;
    let a = o.a;
    if(o.src === 'card'){ const c = accById(o.id); a = c ? cardDueFor(c, o.d) : 0; }
    if(a > 0) out.push(Object.assign({}, o, {amt: a}));
  }
  for(const c of cards()) if(c.modo === 'total' && cardOn(c)){ const ci = cardInfo(c); if(ci.charge <= e && ci.due > 0) out.push({src: 'cardtotal', id: c.id, n: c.n + ' (pago total)', k: 't', amt: ci.due, d: ci.charge, acc: c.from, note: ci.dueNote}); }
  return out.sort((x, y) => x.d < y.d ? -1 : 1);
}
function cashRunway(){
  const a = mainAcc(); if(!a) return null;
  const bal = accBal(a.id), ups = upcoming(45);
  const nextInc = ups.find(o => o.k === 'i' && (!o.acc || o.acc === a.id));
  const until = nextInc ? nextInc.d : addD(today(), 30);
  const outs = ups.filter(o => o.k !== 'i' && o.d < until && (o.acc === a.id || (!o.acc && a)));
  const after = bal - sum(outs, o => o.amt);
  return {acc: a, bal, until, nextInc, outs, after};
}

function owedTotal(){
  return r2(sum(S.tx.filter(t => t.t === 'g' && t.sh != null), t => t.a * (1 - t.sh)) - sum(S.tx.filter(t => t.t === 'i' && (catById(t.cat) || {}).x), t => t.a) - sum(S.settle || [], x => x.a));
}
/* ---------- avisos ---------- */
function insights(){
  return memo('ins:' + today(), () => {
    const out = [], cyc = curCycle(), P = cyclePlan(cyc), pr = P.pr;
    const push = (lvl, html, act) => out.push({lvl, html, act});
    if(!S.acc.length) push('info', '<b>Crea tus cuentas</b> para que los saldos y el patrimonio cuadren.', ['go', 'cuentas', 'Ir a Cuentas']);
    // categorías por encima del presupuesto
    for(const r of budgetRows(cyc)){
      if(!r.b) continue;
      if(r.spent > r.b) push('bad', `<b>${esc(r.c.n)}</b>: llevas ${fmt0(r.spent)} de ${fmt0(r.b)} presupuestados (te has pasado ${fmt0(r.spent - r.b)}).`);
      else if(pr.current && r.proj > r.b * 1.1 && r.spent > r.b * .5) push('warn', `<b>${esc(r.c.n)}</b>: a este ritmo acabarás el ciclo en ${fmt0(r.proj)}, ${fmt0(r.proj - r.b)} por encima de tu presupuesto.`);
    }
    // ritmo frente a ciclos anteriores
    if(pr.current && pr.elapsed >= 5){
      const prev = pastCycles(3).filter(c => cycleTotals(c).n > 0);
      if(prev.length){
        const same = sum(prev, c => sum(txIn(c.s, addD(c.s, pr.elapsed - 1)).filter(isSp), ea)) / prev.length;
        const now = sum(P.tx.filter(t => isSp(t) && t.d <= today()), ea);
        if(same > 0 && now > same * 1.15) push('warn', `Llevas gastado <b>${fmtPct(now / same - 1)} más</b> que tu media de los últimos ciclos a estas alturas (${fmt0(now)} frente a ${fmt0(same)}).`);
        else if(same > 0 && now < same * .9) push('good', `Vas <b>${fmtPct(1 - now / same)} por debajo</b> de tu gasto habitual a estas alturas del ciclo.`);
      }
    }
    // gastos hormiga
    const small = P.tx.filter(t => isSp(t) && t.a > 0 && t.a < 10 && !t.rec);
    if(small.length >= 12) push('info', `<b>${small.length} compras de menos de 10 €</b> este ciclo suman ${fmt0(sum(small, t => t.a))}. Son las que más se escapan.`, ['filter-small', '', 'Verlas']);
    // tarjetas
    for(const c of cards().filter(cardOn)){
      const ci = cardInfo(c);
      if(c.modo !== 'total' && ci.debt > 0){
        const po = ci.payoff;
        push(ci.intMonth > 10 ? 'bad' : 'warn', `<b>${esc(c.n)}</b> te cuesta unos <b>${fmt2(ci.intMonth)} al mes</b> en intereses. ${isFinite(po.months) ? `Aunque no la uses más, con la cuota actual tardas ${durMonths(po.months)} en liquidarla y pagas ${fmt0(po.interest)} de intereses.` : 'Con la cuota actual la deuda no baja nunca.'}`, ['go', 'tarjetas', 'Ver plan']);
      }
      if(ci.lim && ci.util > .3) push(ci.util > .7 ? 'bad' : 'warn', `<b>${esc(c.n)}</b> está al ${fmtPct(ci.util)} de su límite. Por encima del 30 % los bancos lo ven como riesgo.`);
    }
    // subidas de precio en fijos
    for(const x of priceRises()) push('warn', `<b>${esc(x.r.n)}</b> ha subido de ${fmt2(x.from)} a ${fmt2(x.to)}: son ${fmt0(x.year)} más al año. ¿Te sigue compensando?`, ['go', 'fijos', 'Ver fijos']);
    // pagos no mensuales que se acercan
    for(const x of sinkingFunds()) if(x.next && diffD(today(), x.next) <= 30 && x.r.a >= 50) push('info', `El ${shortDate(x.next)} te cobran <b>${esc(x.r.n)}</b> (${fmt0(x.r.a)}). Tenlo apartado.`);
    // por revisar
    const nr = S.tx.filter(t => t.nr).length;
    if(nr) push('info', `<b>${nr} movimientos nuevos</b> por revisar desde la última importación.`, ['f-review', '', 'Revisarlos']);
    // sin categoría
    const unc = P.tx.filter(t => t.t !== 't' && !catById(t.cat)).length;
    if(unc) push('warn', `<b>${unc} movimientos sin categoría</b> en este ciclo. Sin eso el presupuesto no es fiable.`, ['filter-uncat', '', 'Clasificarlos']);
    // saldo insuficiente
    const rw = cashRunway();
    if(rw && rw.outs.length && rw.after < 0) push('bad', `En <b>${esc(rw.acc.n)}</b> faltarán unos ${fmt0(-rw.after)} para cubrir los cargos previstos antes del ${shortDate(rw.until)}.`);
    // tasa de ahorro del ciclo anterior
    const prev = cycleShift(cyc, -1), pt = cycleTotals(prev);
    if(pt.inc > 0 && pt.rate != null && pt.rate < (+S.set.rate || 0) / 100) push('warn', `El ciclo de ${prev.name} ahorraste el <b>${fmtPct(Math.max(pt.rate, -9.99))}</b> de tus ingresos; tu objetivo es el ${S.set.rate} %.`);
    else if(pt.inc > 0 && pt.rate != null) push('good', `El ciclo de ${prev.name} ahorraste el <b>${fmtPct(pt.rate)}</b> (${fmt0(pt.saved)}). Objetivo cumplido.`);
    // fondo de emergencia
    const ef = emergencyFund();
    if(ef.months != null && ef.months < 3) push('warn', `Tu colchón cubre <b>${ef.months.toFixed(1).replace('.', ',')} meses</b> de gastos básicos. Lo sano es llegar a ${ef.target}.`, ['go', 'ahorro', 'Ver ahorro']);
    // suscripciones
    const subs = S.rec.filter(r => r.on !== false && r.k === 'g' && r.cat === 'sus');
    if(subs.length >= 3) push('info', `Tienes <b>${subs.length} suscripciones</b> que suman ${fmt0(sum(subs, r => monthlyEq(r)) * 12)} al año. ¿Usas todas?`, ['go', 'fijos', 'Revisarlas']);
    // copia de seguridad
    if(!S.demo && S.tx.length && (!S.set.lastBackup || diffD(S.set.lastBackup, today()) > 7)) push('info', 'Hace más de una semana que no exportas una copia de tus datos.', ['backup', '', 'Exportar copia']);
    const ord = {bad: 0, warn: 1, info: 2, good: 3};
    return out.sort((a, b) => ord[a.lvl] - ord[b.lvl]);
  });
}
