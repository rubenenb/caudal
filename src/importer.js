/* ============================================================
   Caudal · importador de extractos (xlsx, csv, xls-html, pegar)
   ============================================================ */

/* ---------- lector xlsx propio (zip + DecompressionStream) ---------- */
async function inflateRaw(u8){
  const ds = new DecompressionStream('deflate-raw');
  const buf = await new Response(new Blob([u8]).stream().pipeThrough(ds)).arrayBuffer();
  return new Uint8Array(buf);
}
async function unzip(buf){
  const u8 = new Uint8Array(buf), dv = new DataView(buf), files = {};
  let eocd = -1;
  for(let i = u8.length - 22; i >= Math.max(0, u8.length - 70000); i--) if(dv.getUint32(i, true) === 0x06054b50){ eocd = i; break; }
  if(eocd < 0) throw new Error('el archivo no parece un Excel (.xlsx) válido');
  let p = dv.getUint32(eocd + 16, true);
  const n = dv.getUint16(eocd + 10, true), dec = new TextDecoder();
  for(let k = 0; k < n; k++){
    if(dv.getUint32(p, true) !== 0x02014b50) break;
    const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nlen = dv.getUint16(p + 28, true), elen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
    const name = dec.decode(u8.subarray(p + 46, p + 46 + nlen));
    files[name] = {method, csize, off};
    p += 46 + nlen + elen + clen;
  }
  return {
    has: name => !!files[name],
    names: () => Object.keys(files),
    async text(name){
      const f = files[name]; if(!f) return null;
      const lh = f.off, nl = dv.getUint16(lh + 26, true), el = dv.getUint16(lh + 28, true);
      const data = u8.subarray(lh + 30 + nl + el, lh + 30 + nl + el + f.csize);
      const raw = f.method === 0 ? data : await inflateRaw(data);
      return new TextDecoder().decode(raw);
    }
  };
}
const xmlDoc = s => new DOMParser().parseFromString(s, 'application/xml');
const tags = (node, name) => Array.from(node.getElementsByTagNameNS('*', name));
const colIdx = ref => { let n = 0; for(const ch of ref.replace(/\d+/g, '')) n = n * 26 + (ch.charCodeAt(0) - 64); return n - 1; };
function serialToIso(v){ const d = new Date(Date.UTC(1899, 11, 30) + Math.round(v * 864e5)); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); }
async function readXlsx(buf){
  const z = await unzip(buf);
  const wbXml = await z.text('xl/workbook.xml'); if(!wbXml) throw new Error('no encuentro las hojas del Excel');
  const wb = xmlDoc(wbXml), rels = xmlDoc(await z.text('xl/_rels/workbook.xml.rels') || '<r/>');
  const relMap = {}; for(const r of tags(rels, 'Relationship')) relMap[r.getAttribute('Id')] = r.getAttribute('Target');
  // textos compartidos
  const ss = [];
  const ssXml = await z.text('xl/sharedStrings.xml');
  if(ssXml) for(const si of tags(xmlDoc(ssXml), 'si')) ss.push(tags(si, 't').map(t => t.textContent).join(''));
  // estilos de fecha
  const dateXf = new Set();
  const stXml = await z.text('xl/styles.xml');
  if(stXml){
    const st = xmlDoc(stXml), custom = {};
    for(const nf of tags(st, 'numFmt')) custom[nf.getAttribute('numFmtId')] = nf.getAttribute('formatCode') || '';
    const cx = tags(st, 'cellXfs')[0];
    if(cx) tags(cx, 'xf').forEach((xf, i) => {
      const id = +xf.getAttribute('numFmtId');
      const code = custom[id] || '';
      if((id >= 14 && id <= 22) || (id >= 45 && id <= 47) || (id >= 27 && id <= 36) || (code && /[dmy]/i.test(code.replace(/\[[^\]]*\]|"[^"]*"/g, '')) && !/^[#0.,\s%€$]*$/.test(code))) dateXf.add(i);
    });
  }
  const sheets = [];
  for(const sh of tags(wb, 'sheet')){
    const name = sh.getAttribute('name'), rid = sh.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id') || sh.getAttribute('r:id');
    let target = relMap[rid] || ''; target = target.replace(/^\//, '');
    const path = target.startsWith('xl/') ? target : 'xl/' + target;
    const x = await z.text(path); if(!x) continue;
    const doc = xmlDoc(x), rows = [];
    for(const r of tags(doc, 'row')){
      const ri = (+r.getAttribute('r') || rows.length + 1) - 1, row = [];
      for(const c of tags(r, 'c')){
        const ref = c.getAttribute('r'), ci = ref ? colIdx(ref) : row.length, t = c.getAttribute('t'), s = +c.getAttribute('s');
        const vEl = tags(c, 'v')[0];
        let v = vEl ? vEl.textContent : '';
        if(t === 's') v = ss[+v] ?? '';
        else if(t === 'inlineStr') v = tags(c, 't').map(e => e.textContent).join('');
        else if(t === 'b') v = v === '1';
        else if(t === 'str' || t === 'e') v = v;
        else if(v !== ''){ v = +v; if(dateXf.has(s) && v > 0 && v < 200000) v = {date: serialToIso(v)}; }
        row[ci] = v;
      }
      rows[ri] = row;
    }
    sheets.push({name, rows: Array.from(rows, r => r || [])});
  }
  return sheets;
}

/* ---------- csv / html ---------- */
function decodeText(buf){
  let t = new TextDecoder('utf-8').decode(buf);
  if(t.includes('�')) try{ t = new TextDecoder('windows-1252').decode(buf); }catch(e){}
  return t.replace(/^﻿/, '');
}
function parseCSV(text){
  const first = text.split(/\r?\n/).slice(0, 10).join('\n');
  const cnt = ch => (first.match(new RegExp(ch === '|' ? '\\|' : ch, 'g')) || []).length;
  const delim = ['\t', ';', ',', '|'].map(d => [d, cnt(d)]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = []; let row = [], cur = '', q = false;
  for(let i = 0; i < text.length; i++){
    const c = text[i];
    if(q){ if(c === '"'){ if(text[i + 1] === '"'){ cur += '"'; i++; } else q = false; } else cur += c; }
    else if(c === '"' && cur === '') q = true;
    else if(c === delim){ row.push(cur); cur = ''; }
    else if(c === '\n' || c === '\r'){ if(c === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; }
    else cur += c;
  }
  if(cur !== '' || row.length){ row.push(cur); rows.push(row); }
  return rows.filter(r => r.some(x => String(x).trim() !== ''));
}
function parseHTMLTables(text){
  const doc = new DOMParser().parseFromString(text, 'text/html');
  return Array.from(doc.querySelectorAll('table')).map((t, i) => ({name: 'Tabla ' + (i + 1), rows: Array.from(t.querySelectorAll('tr')).map(tr => Array.from(tr.querySelectorAll('th,td')).map(td => td.textContent.replace(/\s+/g, ' ').trim()))})).filter(s => s.rows.length > 1);
}

/* ---------- fechas e importes ---------- */
const MES_ABR = {ene: 1, feb: 2, mar: 3, abr: 4, may: 5, jun: 6, jul: 7, ago: 8, sep: 9, set: 9, oct: 10, nov: 11, dic: 12, jan: 1, apr: 4, aug: 8, dec: 12};
function parseDate(v){
  if(v == null || v === '') return null;
  if(typeof v === 'object' && v.date) return v.date;
  if(typeof v === 'number'){ return v > 20000 && v < 80000 ? serialToIso(v) : null; }
  const s = String(v).trim().toLowerCase();
  let m = s.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/);
  if(m) return mk(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{2,4})/);
  if(m){ let y = +m[3]; if(y < 100) y += 2000; const d = +m[1], mo = +m[2]; if(mo > 12 && d <= 12) return mk(y, d, mo); if(mo < 1 || mo > 12 || d < 1 || d > 31) return null; return mk(y, mo, d); }
  m = s.match(/^(\d{1,2})[\s\-\/.]*([a-zñ]{3})[a-zñ.]*[\s\-\/.]*(\d{2,4})?/);
  if(m && MES_ABR[m[2]]){ let y = m[3] ? +m[3] : +today().slice(0, 4); if(y < 100) y += 2000; return mk(y, MES_ABR[m[2]], +m[1]); }
  if(/^\d{5}(\.\d+)?$/.test(s)) return serialToIso(+s);
  return null;
}
const cellNum = v => typeof v === 'number' ? v : typeof v === 'object' && v ? NaN : parseNum(v);
const cellStr = v => v == null ? '' : typeof v === 'object' ? (v.date || '') : String(v).trim();

/* ---------- detección de cabecera y columnas ---------- */
const HDR = {
  d: /^(fecha|f\.?\s*(oper|operaci|valor|contable|mov)|date|dia)/,
  c: /(concepto|descrip|detalle|movimiento|comercio|establecimiento|beneficiario|observaciones|texto|description|merchant)/,
  a: /(importe|cantidad|cargo\s*\/\s*abono|cargo\/abono|amount|euros|eur\b|\(€\)|^€$)/,
  out: /^(cargo|cargos|debe|gasto|salida|debito|débito)s?$/,
  in: /^(abono|abonos|haber|ingreso|entrada|credito|crédito)s?$/,
  acc: /(modo de pago|forma de pago|medio de pago|tarjeta|cuenta|metodo|método|payment)/,
  cat: /categor/,
  apl: /aplaz/,
  note: /^(nota|notas|comentario)/,
  bal: /^saldo/,
};
function headerRow(rows){
  let best = -1, bs = 0;
  for(let i = 0; i < Math.min(rows.length, 25); i++){
    const r = rows[i] || []; let s = 0;
    for(const c of r){ const n = norm(cellStr(c)); if(!n || n.length > 40) continue; for(const k of ['d', 'c', 'a', 'out', 'in', 'acc', 'cat', 'bal']) if(HDR[k].test(n)){ s++; break; } }
    if(s > bs){ bs = s; best = i; }
  }
  return bs >= 2 ? best : -1;
}
function guessCols(hdr, rows, hi){
  const names = hdr.map(h => norm(cellStr(h)));
  const find = (re, not) => names.findIndex((n, i) => re.test(n) && !(not || []).includes(i));
  const g = {};
  g.d = names.findIndex(n => /^fecha( de)? (operacion|oper)/.test(n)); if(g.d < 0) g.d = find(HDR.d);
  g.c = find(HDR.c);
  const dateCols = names.map((n, i) => HDR.d.test(n) ? i : -1).filter(i => i >= 0);
  g.a = names.findIndex(n => /^importe( \(?(eur|€)\)?)?$/.test(n)); if(g.a < 0) g.a = find(HDR.a, [g.d, g.c, ...dateCols]);
  g.out = find(HDR.out); g.in = find(HDR.in);
  if(g.a >= 0 && (g.out === g.a || g.in === g.a)){ g.out = -1; g.in = -1; }
  if(g.a < 0 && g.out < 0){ // columna numérica más probable
    const sample = rows.slice(hi + 1, hi + 30);
    let bi = -1, bc = 0; hdr.forEach((_, i) => { if(dateCols.includes(i) || HDR.bal.test(names[i])) return; const c = sample.filter(r => isFinite(cellNum(r[i])) && cellStr(r[i]) !== '').length; if(c > bc){ bc = c; bi = i; } }); g.a = bi;
  }
  g.acc = find(HDR.acc, [g.c]); g.cat = find(HDR.cat); g.apl = find(HDR.apl); g.note = find(HDR.note);
  if(g.d < 0) g.d = 0;
  if(g.c < 0) g.c = names.findIndex((n, i) => i !== g.d && i !== g.a && i !== g.out && i !== g.in);
  return g;
}

/* ---------- flujo de importación ---------- */
let IMP = null;
function importStart(){
  openSheet({title: 'Importar movimientos', body: `
    <div class="drop" id="drop">${ic('upload')}<div style="margin-top:6px"><b>Arrastra aquí tu extracto</b> o pulsa para elegirlo</div><div class="dim" style="font-size:12.5px;margin-top:4px">Excel (.xlsx), CSV o el .xls que exportan muchos bancos. También tu Excel de gastos con varias hojas.</div></div>
    <details class="more"><summary>O pega filas copiadas de Excel</summary><textarea class="inp" id="paste" rows="6" style="margin-top:8px;font-family:ui-monospace,monospace;font-size:12.5px" placeholder="Fecha	Concepto	Importe&#10;01/12/2026	MERCADONA	-42,30"></textarea><button class="btn sm" style="margin-top:8px" data-act="imp-paste">Usar lo pegado</button></details>
    <div class="sec-note">Nada sale de tu navegador. Los duplicados se detectan solos, así que puedes importar extractos que se solapen.</div>`,
    onOpen: el => {
      const d = $('#drop', el);
      d.onclick = () => pickFile('import');
      d.ondragover = e => { e.preventDefault(); d.classList.add('on'); };
      d.ondragleave = () => d.classList.remove('on');
      d.ondrop = e => { e.preventDefault(); e.stopPropagation(); d.classList.remove('on'); const f = e.dataTransfer.files[0]; if(f) importFile(f); };
    }});
}
ACT['imp-paste'] = () => { const t = $('#paste').value; if(!t.trim()) return toast('Pega primero las filas.'); importSheets([{name: 'Pegado', rows: parseCSV(t)}], 'pegado'); };
async function importFile(file){
  try{
    const buf = await file.arrayBuffer(), u8 = new Uint8Array(buf.slice(0, 8));
    let sheets;
    if(u8[0] === 0x50 && u8[1] === 0x4b){
      if(typeof DecompressionStream === 'undefined') throw new Error('este navegador no puede abrir .xlsx; guárdalo como CSV o actualiza el navegador');
      sheets = await readXlsx(buf);
    } else if(u8[0] === 0xD0 && u8[1] === 0xCF){
      throw new Error('es un .xls antiguo (formato binario). Ábrelo en Excel y guárdalo como .xlsx o CSV, y vuelve a importarlo');
    } else {
      const text = decodeText(buf);
      if(/^\s*\{/.test(text) && text.includes('"tx"')){ restoreFile(file); return; }
      sheets = /^\s*</.test(text) ? parseHTMLTables(text) : [{name: file.name, rows: parseCSV(text)}];
    }
    sheets = sheets.filter(s => s.rows.length);
    if(!sheets.length) throw new Error('no encuentro filas con datos');
    importSheets(sheets, file.name);
  }catch(e){ console.error(e); toast('No pude leer el archivo: ' + esc(e.message)); }
}
function importSheets(sheets, fileName){
  if(S.demo){ snapshot(); const keep = {cycle: S.set.cycle, theme: S.set.theme}; S = blank(); S.set.guide = true; Object.assign(S.set, keep); save(); render(); toast('He quitado los datos de ejemplo para importar los tuyos.', {t: 'Deshacer', fn: undo}); }
  const info = sheets.map(s => { const hi = headerRow(s.rows); return {name: s.name, rows: s.rows, hi, sig: hi >= 0 ? s.rows[hi].map(c => norm(cellStr(c))).filter(Boolean).join('|') : ''}; });
  let primary = info.find(s => s.hi >= 0 && !/general|resumen|consolid|total|dashboard|grafic|tabla din/i.test(s.name)) || info.find(s => s.hi >= 0) || info[0];
  if(primary.hi < 0) primary.hi = 0;
  const hdr = primary.rows[primary.hi] || [];
  const saved = S.imp[primary.sig];
  const cols = saved ? Object.assign({}, saved.cols) : guessCols(hdr, primary.rows, primary.hi);
  const sel = info.map(s => s === primary || (s.sig && s.sig === primary.sig && !/general|resumen|consolid|total|dashboard/i.test(s.name)));
  // signo
  const amts = [];
  for(const s of info.filter((_, i) => sel[i])) for(const r of s.rows.slice(s.hi + 1, s.hi + 200)){ const v = cellNum(r[cols.a]); if(isFinite(v) && v) amts.push(v); }
  const negShare = amts.length ? amts.filter(v => v < 0).length / amts.length : 0;
  const sign = saved ? saved.sign : (negShare > .4 ? 'neg' : 'pos');
  const base = fileName.replace(/\.[a-z0-9]+$/i, '');
  const accGuess = saved && accById(saved.acc) ? saved.acc : (S.acc.find(a => norm(base).includes(norm(a.n)) || (a.bank && norm(base).includes(norm(a.bank)))) || {}).id || (mainAcc() || {}).id || '_new';
  IMP = {info, sel, primaryIdx: info.indexOf(primary), cols, sign, acc: accGuess, accMap: saved ? Object.assign({}, saved.accMap) : {}, fileName, newName: cap1(base.slice(0, 40)), newType: /tarj|visa|master|credit/i.test(base) ? 'tc' : 'cc'};
  renderImport();
}
function impRows(){
  const out = [], c = IMP.cols;
  IMP.info.forEach((s, si) => {
    if(!IMP.sel[si]) return;
    const hi = s.hi >= 0 ? s.hi : IMP.info[IMP.primaryIdx].hi;
    for(const r of s.rows.slice(hi + 1)){
      if(!r || !r.length) continue;
      const d = parseDate(r[c.d]);
      let amt;
      if(c.a >= 0) amt = cellNum(r[c.a]);
      else { const o = cellNum(r[c.out]), i = cellNum(r[c.in]); amt = (isFinite(i) ? Math.abs(i) : 0) - (isFinite(o) ? Math.abs(o) : 0); if(!isFinite(o) && !isFinite(i)) amt = NaN; }
      const concept = cellStr(r[c.c]);
      if(!d && !isFinite(amt)) continue;
      if(!d || !isFinite(amt) || !amt){ out.push({bad: true, raw: r, sheet: s.name}); continue; }
      const outFlow = c.a >= 0 ? (IMP.sign === 'neg' ? amt < 0 : amt > 0) : amt < 0;
      out.push({d, c: concept, amt: Math.abs(amt), out: outFlow, accV: c.acc >= 0 ? cellStr(r[c.acc]) : '', catV: c.cat >= 0 ? cellStr(r[c.cat]) : '', apl: c.apl >= 0 ? /^(s|si|sí|x|yes|true|1|verdadero)$/i.test(cellStr(r[c.apl])) || r[c.apl] === true : false, note: c.note >= 0 ? cellStr(r[c.note]) : '', sheet: s.name});
    }
  });
  return out;
}
function accValues(rows){ const m = {}; for(const r of rows) if(!r.bad && r.accV) m[r.accV] = (m[r.accV] || 0) + 1; return Object.entries(m).sort((a, b) => b[1] - a[1]); }
function buildTx(rows){
  const accFor = r => { if(IMP.cols.acc >= 0 && r.accV){ const v = IMP.accMap[r.accV]; if(v && v !== '_def') return v; } return IMP.acc; };
  const catByName = {}; for(const c of S.cats) catByName[norm(c.n)] = c.id;
  const out = [];
  for(const r of rows){
    if(r.bad) continue;
    const acc = accFor(r), a = accById(acc) || {type: acc === '_new' ? IMP.newType : 'cc', id: acc};
    const rule = ruleFor(r.c);
    const t = {id: uid(), d: r.d, c: r.c, acc, ts: Date.now(), src: 'imp', nr: 1};
    let cat = rule && rule.cat ? rule.cat : '';
    if(r.catV && catByName[norm(r.catV)]) cat = catByName[norm(r.catV)];
    if(rule && rule.to && rule.to !== acc){ t.t = 't'; t.a = r.amt; if(r.out){ t.to = rule.to; } else { t.acc = rule.to; t.to = acc; } }
    else if(r.out){ t.t = 'g'; t.a = r.amt; t.cat = catGroup(cat) === 'ing' ? '' : cat; }
    else {
      if(catGroup(cat) === 'ing'){ t.t = 'i'; t.a = r.amt; t.cat = cat; }
      else if(a.type === 'tc' && !cat && /liquid|pago|recibo|amortiz|abono a cuenta|traspaso/.test(norm(r.c)) && a.from){ t.t = 't'; t.a = r.amt; t.acc = a.from; t.to = acc; }
      else if(cat || a.type === 'tc'){ t.t = 'g'; t.a = -r.amt; t.cat = cat; }
      else { t.t = 'i'; t.a = r.amt; t.cat = ''; }
    }
    if(r.apl) t.apl = true;
    if(r.note) t.note = r.note;
    if(t.t !== 't'){
      const n = ruleText(t.c);
      const rec = S.rec.find(x => x.kw && x.k === t.t && n.includes(' ' + norm(x.kw)) && Math.abs(Math.abs(t.a) - x.a) <= Math.max(5, x.a * .35));
      if(rec){ t.rec = rec.id; if(!t.cat) t.cat = rec.cat || ''; }
      const L = t.t === 'g' && S.debts.find(x => x.kw && n.includes(' ' + norm(x.kw)));
      if(L){ t.debt = L.id; if(!t.cat) t.cat = 'deu'; }
    }
    out.push(t);
  }
  // duplicados (multiconjunto: respeta compras idénticas el mismo día dentro del archivo)
  const key = t => t.d + '|' + Math.round(Math.abs(t.a) * 100) + '|' + norm(t.c).replace(/[^a-z0-9]/g, '').slice(0, 18) + '|' + t.acc;
  const have = {}; for(const t of S.tx) have[key(t)] = (have[key(t)] || 0) + 1;
  const seen = {};
  for(const t of out){
    const k = key(t); seen[k] = (seen[k] || 0) + 1;
    t._dup = seen[k] <= (have[k] || 0);
    if(!t._dup && t.t === 't') t._dup = S.tx.some(x => x.t === 't' && x.acc === t.acc && x.to === t.to && Math.abs(x.a - t.a) < .005 && Math.abs(diffD(x.d, t.d)) <= 3 && !x.prov);
  }
  // lo que ya se apuntó solo (Apple Pay, fijos automáticos) se junta con el movimiento del banco
  const taken = new Set();
  for(const t of out) if(!t._dup){ const m = provMatch(t, taken); if(m){ t._rec = m.id; t._recSrc = m.src; } }
  return out;
}
function renderImport(){
  const P = IMP.info[IMP.primaryIdx], hi = P.hi, hdr = (P.rows[hi] || []).map((h, i) => cellStr(h) || 'Columna ' + (i + 1));
  const rows = impRows(), txs = buildTx(rows), ok = txs.filter(t => !t._dup && !t._rec), joined = txs.filter(t => t._rec).length;
  const bad = rows.filter(r => r.bad).length, dup = txs.length - ok.length - joined, unc = ok.filter(t => t.t !== 't' && !t.cat).length;
  const colSel = (k, label, opt) => `<label class="field"><span>${label}</span><select class="inp sm" data-on="imp-col" data-k="${k}">${opt ? '<option value="-1">— ninguna —</option>' : ''}${hdr.map((h, i) => `<option value="${i}" ${IMP.cols[k] === i ? 'selected' : ''}>${esc(h)}</option>`).join('')}</select></label>`;
  const sheetsHtml = IMP.info.length > 1 ? `<div class="field"><span>Hojas a importar</span><div class="sheetlist">${IMP.info.map((s, i) => `<label class="check" style="margin:2px 0"><input type="checkbox" data-on="imp-sheet" data-i="${i}" ${IMP.sel[i] ? 'checked' : ''}> ${esc(s.name)} <span class="dim">(${Math.max(0, s.rows.length - (s.hi >= 0 ? s.hi + 1 : 1))})</span></label>`).join('')}</div></div>` : '';
  const twoCols = IMP.cols.a < 0;
  const accSel = `<select class="inp sm" data-on="imp-acc">${S.acc.filter(a => !a.arch).map(a => `<option value="${a.id}" ${IMP.acc === a.id ? 'selected' : ''}>${esc(a.n)}</option>`).join('')}<option value="_new" ${IMP.acc === '_new' ? 'selected' : ''}>+ Crear cuenta nueva</option></select>`;
  const avs = IMP.cols.acc >= 0 ? accValues(rows) : [];
  const accMapHtml = avs.length ? `<div class="field" style="margin-top:4px"><span>Cada valor de «${esc(hdr[IMP.cols.acc])}» va a la cuenta…</span>${avs.slice(0, 12).map(([v, n]) => `<div class="kv" style="align-items:center"><span>${esc(v)} <span class="dim">(${n})</span></span><select class="inp sm" style="max-width:230px" data-on="imp-accmap" data-v="${esc(v)}"><option value="_def">La de arriba</option>${S.acc.filter(a => !a.arch).map(a => `<option value="${a.id}" ${IMP.accMap[v] === a.id ? 'selected' : ''}>${esc(a.n)}</option>`).join('')}</select></div>`).join('')}</div>` : '';
  const prev = txs.slice(0, 12).map(t => `<tr style="${t._dup ? 'opacity:.45' : ''}"><td>${shortDate(t.d)} ${t.d.slice(0, 4)}</td><td style="text-align:left">${esc(t.c)}</td><td>${t.t === 'g' ? (t.a < 0 ? '+' + fmt2(-t.a) : '−' + fmt2(t.a)) : t.t === 'i' ? '+' + fmt2(t.a) : fmt2(t.a)}</td><td style="text-align:left">${t._dup ? 'duplicado' : t._rec ? (t._recSrc === 'ap' ? 'ya apuntado con Apple Pay' : 'ya apuntado solo') + ' · se junta' : t.t === 't' ? 'Traspaso → ' + esc(accName(t.to)) : t.t === 'g' && t.a < 0 ? 'Devolución · ' + esc(catName(t.cat)) : esc(catName(t.cat))}</td></tr>`).join('');
  const body = `${sheetsHtml}
    <div class="map-grid">${colSel('d', 'Fecha')}${colSel('c', 'Concepto')}${twoCols ? colSel('out', 'Cargos', true) + colSel('in', 'Abonos', true) : colSel('a', 'Importe')}${colSel('acc', 'Cuenta / modo de pago', true)}${colSel('cat', 'Categoría', true)}${colSel('apl', 'Aplazable', true)}</div>
    <div class="row" style="align-items:end">
      ${twoCols ? `<div class="field"><button class="btn sm" data-act="imp-onecol">Usar una sola columna de importe</button></div>` : `<div class="field"><span>Los gastos vienen…</span><div class="seg wide"><button data-act="imp-sign" data-v="neg" class="${IMP.sign === 'neg' ? 'on' : ''}">en negativo</button><button data-act="imp-sign" data-v="pos" class="${IMP.sign === 'pos' ? 'on' : ''}">en positivo</button></div></div>`}
      <label class="field"><span>Importar en la cuenta</span>${accSel}</label>
    </div>
    ${IMP.acc === '_new' ? `<div class="row"><label class="field"><span>Nombre de la cuenta nueva</span><input class="inp sm" data-on="imp-newname" value="${esc(IMP.newName)}"></label><label class="field"><span>Tipo</span><select class="inp sm" data-on="imp-newtype">${Object.entries(ACC_TYPES).map(([k, n]) => `<option value="${k}" ${IMP.newType === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>` : ''}
    ${accMapHtml}
    <div class="sum-line"><span><b>${ok.length}</b> nuevos</span><span><b>${dup}</b> ya estaban</span>${joined ? `<span><b>${joined}</b> se juntan con lo apuntado solo</span>` : ''}<span><b class="${unc ? 'warnc' : ''}">${unc}</b> sin categoría</span>${bad ? `<span><b>${bad}</b> filas ignoradas</span>` : ''}</div>
    <div class="tbl-wrap imp-prev" style="max-height:300px"><table class="tbl"><thead><tr><th>Fecha</th><th style="text-align:left">Concepto</th><th>Importe</th><th style="text-align:left">Queda como</th></tr></thead><tbody>${prev}</tbody></table></div>
    ${txs.length > 12 ? `<div class="sec-note">Vista previa de 12 de ${txs.length}.</div>` : ''}`;
  const el = sheetEl();
  if(el && el.dataset.imp){ $('.sh-b', el).innerHTML = body; $('.sh-f .btn.pri', el.parentElement).textContent = `Importar ${ok.length + joined}`; $('.sh-f .btn.pri', el.parentElement).disabled = !(ok.length + joined); return; }
  openSheet({title: 'Importar · ' + esc(IMP.fileName), wide: true, body, foot: `<span class="sp"></span><button class="btn" data-act="close">Cancelar</button><button class="btn pri" data-act="imp-go" ${ok.length + joined ? '' : 'disabled'}>Importar ${ok.length + joined}</button>`});
  sheetEl().dataset.imp = '1';
}
Object.assign(ON, {
  'imp-col': el => { IMP.cols[el.dataset.k] = +el.value; renderImport(); },
  'imp-sheet': el => { IMP.sel[+el.dataset.i] = el.checked; renderImport(); },
  'imp-acc': el => { IMP.acc = el.value; renderImport(); },
  'imp-accmap': el => { IMP.accMap[el.dataset.v] = el.value; renderImport(); },
  'imp-newname': el => { IMP.newName = el.value; },
  'imp-newtype': el => { IMP.newType = el.value; renderImport(); },
});
Object.assign(ACT, {
  'imp-sign': el => { IMP.sign = el.dataset.v; renderImport(); },
  'imp-onecol': () => { IMP.cols.a = IMP.cols.out >= 0 ? IMP.cols.out : 0; renderImport(); },
  'imp-go': () => {
    snapshot();
    if(IMP.acc === '_new'){ const a = {id: uid(), n: IMP.newName || 'Cuenta importada', type: IMP.newType, open: 0}; if(a.type === 'tc') Object.assign(a, {modo: 'total', corte: 20, cargo: 5, from: (mainAcc() || {}).id, kw: ''}); S.acc.push(a); IMP.acc = a.id; }
    const all = buildTx(impRows()).filter(t => !t._dup);
    let joined = 0;
    const txs = all.filter(t => {
      if(t._rec){ const x = S.tx.find(y => y.id === t._rec); if(x){ provMerge(x, t); joined++; return false; } }
      delete t._dup; delete t._rec; delete t._recSrc; S.tx.push(t); return true;
    });
    const P = IMP.info[IMP.primaryIdx];
    if(P.sig) S.imp[P.sig] = {cols: IMP.cols, sign: IMP.sign, acc: IMP.acc, accMap: IMP.accMap};
    if(S.demo){ S.demo = false; }
    sortTx(); save(); closeSheet();
    const unc = txs.filter(t => t.t !== 't' && !t.cat).length, last = txs.reduce((m, t) => t.d > m ? t.d : m, '');
    UI.cyc = last && cycleOf(last).s !== curCycle().s ? cycleOf(last).s : null; UI.fCat = ''; UI.q = '';
    go('movimientos');
    toast(`${txs.length} movimientos importados${joined ? `, ${joined} juntados con lo que ya estaba apuntado` : ''}${unc ? `, ${unc} sin categoría` : ''}.`, unc ? {t: 'Clasificar', fn: () => ACT['filter-uncat']()} : {t: 'Deshacer', fn: undo}, 7000);
  },
});
