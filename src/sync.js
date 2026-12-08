/* ============================================================
   Caudal · sincronización con un repositorio privado de GitHub
   Datos en caudal/*.json.gz (carpeta propia: el repositorio puede compartirse con otras apps) = gzip de {v:1, p:{ruta: valor}, mt:{ruta: ms}}
   Gana la marca de tiempo más reciente; un borrado viaja como mt sin valor.
   ============================================================ */
const GHK = {cfg: KEY + '.gh', st: KEY + '.ghs'};
const GH_API = 'https://api.github.com', GH_DIR = 'caudal';
const LOCAL_SET = ['theme', 'lastAcc', 'guide', 'lastBackup'];
const GZ_OK = typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined';
let GH = null, GHS = null, GH_BUSY = false, GH_AGAIN = false, GH_T = null, GH_APPLYING = false;
let GSTAT = {st: 'off', msg: '', at: 0}, GH_INBOX = false;

function lsGet(k, d){ try{ const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; }catch(e){ return d; } }
function lsSet(k, v){ try{ if(v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); }catch(e){} }
const ghBlank = () => ({mt: {}, hash: {}, rsha: {}, dirty: {}, last: null});
function ghLoad(){ GH = lsGet(GHK.cfg, null); GHS = Object.assign(ghBlank(), lsGet(GHK.st, {})); if(GH) GSTAT = {st: 'idle', msg: '', at: GHS.last || 0}; }
function ghPersist(){ lsSet(GHK.st, GHS); }

/* ---------- registros ---------- */
function stableStr(v){
  if(v === null || typeof v !== 'object') return JSON.stringify(v);
  if(Array.isArray(v)) return '[' + v.map(stableStr).join(',') + ']';
  return '{' + Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + stableStr(v[k])).join(',') + '}';
}
function hashStr(s){ let h = 0x811c9dc5; for(let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(36) + s.length.toString(36); }
const encK = s => encodeURIComponent(String(s));
function toRecords(st){
  const r = {};
  const set = Object.assign({}, st.set); LOCAL_SET.forEach(k => delete set[k]); r['set'] = set;
  r['meta'] = {created: st.created || null};
  const each = (arr, pre, withOrder) => (arr || []).forEach((x, i) => { r[pre + encK(x.id)] = withOrder ? Object.assign({}, x, {o: i}) : x; });
  each(st.acc, 'acc/', true); each(st.cats, 'cat/', true); each(st.rec, 'rec/', true); each(st.debts, 'debt/', true); each(st.goals, 'goal/', true);
  for(const x of st.rules || []) r['rule/' + encK(x.k)] = x;
  for(const [k, v] of Object.entries(st.imp || {})) r['imp/' + encK(k)] = v;
  (st.settle || []).forEach((x, i) => { r['settle/' + encK(x.id || (x.d + '-' + i))] = x; });
  for(const t of st.tx || []) r['tx/' + (t.d || '0000').slice(0, 4) + '/' + encK(t.id)] = t;
  const inv = st.inv || {};
  (inv.assets || []).forEach((a, i) => { r['inva/' + encK(a.id)] = Object.assign({}, a, {o: i}); });
  for(const o of inv.ops || []) r['invo/' + encK(o.id)] = o;
  r['invm'] = {fx: inv.fx || {}, fxd: inv.fxd || '', key: inv.key || ''};
  return r;
}
function fromRecords(r, keepSet){
  const n = blank(); n.cats = []; n.rules = []; n.demo = false;
  const strip = x => { const y = Object.assign({}, x); delete y.o; return y; };
  const byO = (a, b) => (a.o ?? 0) - (b.o ?? 0);
  const acc = [], cats = [], rec = [], debts = [], goals = [], assets = [];
  for(const [p, v] of Object.entries(r)){
    const i = p.indexOf('/'), pre = i < 0 ? p : p.slice(0, i);
    if(p === 'set') n.set = Object.assign({}, n.set, v);
    else if(p === 'meta'){ if(v && v.created) n.created = v.created; }
    else if(pre === 'acc') acc.push(v); else if(pre === 'cat') cats.push(v); else if(pre === 'rec') rec.push(v);
    else if(pre === 'debt') debts.push(v); else if(pre === 'goal') goals.push(v); else if(pre === 'inva') assets.push(v);
    else if(pre === 'rule') n.rules.push(v);
    else if(pre === 'imp') n.imp[decodeURIComponent(p.slice(4))] = v;
    else if(pre === 'settle') n.settle.push(v);
    else if(pre === 'tx') n.tx.push(v);
    else if(pre === 'invo') n.inv.ops.push(v);
    else if(p === 'invm'){ n.inv.fx = Object.assign({}, n.inv.fx, v.fx || {}); n.inv.fxd = v.fxd || ''; n.inv.key = v.key || ''; }
  }
  n.acc = acc.sort(byO).map(strip); n.cats = cats.sort(byO).map(strip); n.rec = rec.sort(byO).map(strip);
  n.debts = debts.sort(byO).map(strip); n.goals = goals.sort(byO).map(strip); n.inv.assets = assets.sort(byO).map(strip);
  if(keepSet) for(const k of LOCAL_SET) if(keepSet[k] !== undefined) n.set[k] = keepSet[k];
  if(!n.cats.length) n.cats = defaultCats();
  return n;
}
const fileOf = p => p.startsWith('tx/') ? 'mov-' + p.slice(3, 7) + '.json.gz' : (p.startsWith('inv') ? 'inv.json.gz' : 'base.json.gz');
function hashes(recs){ const h = {}; for(const [p, v] of Object.entries(recs)) h[p] = hashStr(stableStr(v)); return h; }
/* Marca lo que ha cambiado en este dispositivo desde la última vez */
function ghDiff(){
  const recs = toRecords(S), now = Date.now(), h = hashes(recs);
  let n = 0;
  for(const [p, x] of Object.entries(h)) if(GHS.hash[p] !== x){ GHS.mt[p] = Math.max(now, (GHS.mt[p] || 0) + 1); GHS.dirty[fileOf(p)] = 1; n++; }
  for(const p of Object.keys(GHS.hash)) if(!(p in h)){ GHS.mt[p] = Math.max(now, (GHS.mt[p] || 0) + 1); GHS.dirty[fileOf(p)] = 1; n++; }
  GHS.hash = h;
  return {recs, n};
}

/* ---------- API de GitHub ---------- */
function ghErr(kind, msg){ const e = new Error(msg); e.kind = kind; return e; }
async function ghFetch(method, path, o = {}){
  const cfg = o.cfg || GH;
  const url = GH_API + '/repos/' + encK(cfg.owner) + '/' + encK(cfg.repo) + (o.api != null ? o.api : path ? '/contents/' + path.split('/').map(encK).join('/') : '');
  const headers = {Authorization: 'Bearer ' + cfg.token, 'X-GitHub-Api-Version': '2022-11-28', Accept: o.raw ? 'application/vnd.github.raw' : 'application/vnd.github+json'};
  if(o.body) headers['Content-Type'] = 'application/json';
  let r;
  try{ r = await fetch(url, {method, headers, body: o.body ? JSON.stringify(o.body) : undefined, cache: 'no-store'}); }
  catch(e){ throw ghErr('net', 'Sin conexión con GitHub.'); }
  if(r.status === 401) throw ghErr('auth', 'La clave no es válida o ha caducado.');
  if(r.status === 403 && !o.allow403) throw ghErr('perm', 'La clave no tiene permiso para escribir en ese repositorio (Contents: Read and write).');
  return r;
}
async function gz(str){ const s = new Blob([str]).stream().pipeThrough(new CompressionStream('gzip')); return new Uint8Array(await new Response(s).arrayBuffer()); }
async function gunzip(buf){ const s = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip')); return await new Response(s).text(); }
function b64(u8){ let s = ''; for(let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); }
async function ghList(dir){
  const r = await ghFetch('GET', dir);
  if(r.status === 404) return [];
  if(!r.ok) throw ghErr('http', 'GitHub respondió ' + r.status + ' al leer los datos.');
  const j = await r.json(); return Array.isArray(j) ? j : [];
}
async function ghGetFile(path){
  const r = await ghFetch('GET', path, {raw: true});
  if(r.status === 404) return null;
  if(!r.ok) throw ghErr('http', 'GitHub respondió ' + r.status + ' al descargar ' + path + '.');
  const o = JSON.parse(await gunzip(await r.arrayBuffer()));
  if(o.app && o.app !== 'caudal') throw ghErr('repo', 'Esa carpeta del repositorio tiene datos de otra app.');
  return {p: o.p || {}, mt: o.mt || {}};
}
async function ghPut(path, bytes, sha){
  const body = {message: 'Caudal: ' + path.replace(GH_DIR + '/', ''), content: b64(bytes)};
  if(sha) body.sha = sha;
  const r = await ghFetch('PUT', path, {body});
  if(r.status === 409 || r.status === 422) return {conflict: true};
  if(!r.ok) throw ghErr('http', 'GitHub respondió ' + r.status + ' al subir ' + path + '.');
  const j = await r.json(); return {sha: j.content && j.content.sha};
}

/* ---------- sincronizar ---------- */
function setStat(st, msg){ GSTAT = {st, msg: msg || '', at: st === 'ok' ? Date.now() : GSTAT.at}; paintSync(); }
function ghSchedule(ms = 4000){
  if(!GH || GH_APPLYING) return;
  GSTAT.st = GSTAT.st === 'error' ? 'error' : 'pending'; paintSync();
  clearTimeout(GH_T); GH_T = setTimeout(() => ghSync(), ms);
}
async function ghSync(opts = {}){
  if(!GH || !GZ_OK) return false;
  if(S.demo){ setStat('demo', 'Los datos de ejemplo no se sincronizan.'); return false; }
  if(GH_BUSY){ GH_AGAIN = true; return false; }
  if(navigator.onLine === false){ setStat('offline', 'Sin conexión: se subirá al volver.'); return false; }
  GH_BUSY = true; clearTimeout(GH_T); setStat('busy');
  let ok = false;
  try{
    for(let attempt = 0; attempt < 4; attempt++){
      let local, mt;
      if(opts.take){ local = {}; mt = {}; GHS = ghBlank(); }
      else { const d = ghDiff(); local = Object.assign({}, d.recs); mt = GHS.mt; }
      if(opts.merge && attempt === 0){ for(const p of Object.keys(local)) mt[p] = 1; GHS.dirty = {}; }
      const list = await ghList(GH_DIR);
      GH_INBOX = list.some(e => e.type === 'dir' && e.name === 'inbox');
      const remote = {}; for(const e of list) if(e.type === 'file' && /\.json\.gz$/.test(e.name)) remote[e.name] = e.sha;
      let changed = false;
      for(const [name, sha] of Object.entries(remote)){
        if(!opts.take && !opts.merge && GHS.rsha[name] === sha) continue;
        const f = await ghGetFile(GH_DIR + '/' + name); if(!f) continue;
        for(const [p, m] of Object.entries(f.mt)){
          if(m > (mt[p] || 0)){ mt[p] = m; if(p in f.p) local[p] = f.p[p]; else delete local[p]; changed = true; }
        }
        for(const p of Object.keys(local)) if(fileOf(p) === name && (mt[p] || 0) > (f.mt[p] || 0)) GHS.dirty[name] = 1;
        for(const p of Object.keys(mt)) if(fileOf(p) === name && !(p in local) && (mt[p] || 0) > (f.mt[p] || 0)) GHS.dirty[name] = 1;
        GHS.rsha[name] = sha;
      }
      // archivos que solo existen aquí
      for(const p of Object.keys(mt)){ const f = fileOf(p); if(!(f in remote)) GHS.dirty[f] = 1; }
      for(const f of Object.keys(GHS.rsha)) if(!(f in remote)){ delete GHS.rsha[f]; }
      GHS.mt = mt;
      if(changed || opts.take){ ghApply(fromRecords(local, S.set)); }
      // subir lo pendiente
      let conflict = false;
      for(const name of Object.keys(GHS.dirty)){
        const p = {}, m = {};
        for(const [k, v] of Object.entries(GHS.mt)) if(fileOf(k) === name){ m[k] = v; if(k in local) p[k] = local[k]; }
        if(!Object.keys(m).length){ delete GHS.dirty[name]; continue; }
        const res = await ghPut(GH_DIR + '/' + name, await gz(JSON.stringify({v: 1, app: 'caudal', p, mt: m})), GHS.rsha[name]);
        if(res.conflict){ conflict = true; break; }
        GHS.rsha[name] = res.sha; delete GHS.dirty[name];
      }
      ghPersist();
      opts = {};
      if(!conflict){ ok = true; break; }
    }
    GHS.last = Date.now(); ghPersist();
    setStat(ok ? 'ok' : 'error', ok ? '' : 'Otro dispositivo estaba guardando a la vez. Se reintentará.');
    if(ok && typeof apInbox === 'function') setTimeout(apInbox, 0);
  }catch(e){
    console.warn('sync', e);
    setStat(e.kind === 'net' ? 'offline' : 'error', e.message);
  }finally{
    GH_BUSY = false;
    if(GH_AGAIN){ GH_AGAIN = false; ghSchedule(800); }
  }
  return ok;
}
/* guarda lo recibido sin marcarlo como cambio propio */
function ghApply(nS){
  GH_APPLYING = true;
  try{
    S = migrate(nS); sortTx();
    VER++; CACHE = {};
    try{ localStorage.setItem(KEY, JSON.stringify(S)); }catch(e){}
    GHS.hash = hashes(toRecords(S));
    applyTheme(); render();
  } finally { GH_APPLYING = false; }
}

/* ---------- conectar ---------- */
async function ghConnect(){
  const msg = t => { const el = $('#gh-msg'); if(el){ el.className = 'sec-note neg'; el.textContent = t; } };
  if(!GZ_OK) return msg('Este navegador es demasiado antiguo para sincronizar. Actualízalo.');
  const owner = (val('#gh-o', document) || '').trim().replace(/^@/, '').replace(/^https?:\/\/github\.com\//i, '').split('/')[0];
  const repo = ((val('#gh-r', document) || '').trim().split('/').pop()) || 'caudal-datos';
  const token = (val('#gh-t', document) || '').trim();
  if(!owner || !token) return msg('Falta tu usuario de GitHub o la clave.');
  const cfg = {owner, repo, token}, btn = $('[data-act="gh-connect"]');
  if(btn){ btn.disabled = true; btn.textContent = 'Comprobando…'; }
  try{
    const r = await ghFetch('GET', '', {cfg});
    if(r.status === 404) throw ghErr('repo', `No encuentro «${owner}/${repo}», o la clave no tiene acceso a ese repositorio.`);
    if(!r.ok) throw ghErr('http', 'GitHub respondió ' + r.status + '.');
    if(!(await r.json()).private) throw ghErr('public', 'Ese repositorio es público: cualquiera podría ver tus finanzas. Hazlo privado (Settings → Danger Zone → Change visibility) y vuelve a conectar.');
    GH = cfg;
    const remoteHas = (await ghList(GH_DIR)).some(e => /\.json\.gz$/.test(e.name));
    const localHas = !S.demo && (S.tx.length || S.acc.length || S.inv.assets.length);
    const start = mode => { lsSet(GHK.cfg, GH); lsSet(GHK.cfg + '.last', {owner, repo}); GHS = ghBlank(); ghPersist(); closeSheet(true);
      if(S.demo && mode !== 'take'){ const keep = {cycle: S.set.cycle, theme: S.set.theme}; S = blank(); Object.assign(S.set, keep, {guide: true}); save(); }
      ghSync(mode === 'take' ? {take: true} : mode === 'merge' ? {merge: true} : {}).then(ok => { toast(ok ? 'Sincronización activada.' : 'Conectado. ' + (GSTAT.msg || '')); render(); }); render(); };
    if(remoteHas && localHas){
      openSheet({title: 'Ya hay datos en los dos sitios', body: `<div style="color:var(--text2);font-size:14.5px;line-height:1.6">El repositorio ya tiene datos de Caudal y este dispositivo también.<br><br><b style="color:var(--text)">Juntar</b>: se queda todo; si algo está en los dos sitios, manda lo del repositorio.<br><b style="color:var(--text)">Usar los del repositorio</b>: este dispositivo pasa a tener exactamente lo mismo que el repositorio (exporta antes una copia si quieres guardar lo de aquí).</div>`,
        foot: '<button class="btn" data-act="gh-mode" data-v="merge">Juntar</button><span class="sp"></span><button class="btn pri" data-act="gh-mode" data-v="take">Usar los del repositorio</button>'});
      FORM = {kind: 'gh', start};
    } else start(remoteHas ? 'take' : 'push');
  }catch(e){ GH = lsGet(GHK.cfg, null); msg(e.message); }
  finally{ if(btn){ btn.disabled = false; btn.textContent = 'Conectar'; } }
}
function ghDisconnect(){ if(!confirmLike('Este dispositivo dejará de sincronizar. Tus datos se quedan aquí y en el repositorio.')) return; lsSet(GHK.cfg, null); lsSet(GHK.st, null); GH = null; GHS = ghBlank(); GSTAT = {st: 'off', msg: '', at: 0}; render(); toast('Sincronización desactivada en este dispositivo.'); }

/* ---------- estado en pantalla ---------- */
function syncLabel(){
  if(!GH) return '';
  const ago = GSTAT.at ? (() => { const s = Math.round((Date.now() - GSTAT.at) / 1000); return s < 60 ? 'ahora' : s < 3600 ? 'hace ' + Math.round(s / 60) + ' min' : s < 86400 ? 'hace ' + Math.round(s / 3600) + ' h' : 'hace ' + Math.round(s / 86400) + ' d'; })() : '';
  return {busy: 'Sincronizando…', pending: 'Cambios por subir', ok: 'Sincronizado ' + ago, idle: GSTAT.at ? 'Sincronizado ' + ago : 'Conectado', offline: 'Sin conexión · pendiente', error: 'Error al sincronizar', demo: 'Ejemplo: no se sincroniza'}[GSTAT.st] || '';
}
function paintSync(){
  const el = $('#sync-st'); if(el){ el.textContent = syncLabel(); el.className = 'sync-st ' + GSTAT.st; el.title = GSTAT.msg || ''; }
  const el2 = $('#sync-st2'); if(el2) el2.innerHTML = esc(syncLabel()) + (GSTAT.msg && GSTAT.st !== 'ok' ? `<br><span class="${GSTAT.st === 'error' ? 'neg' : 'dim'}">${esc(GSTAT.msg)}</span>` : '');
}
function syncSection(){
  if(GH) return `<section class="sec"><h2>Sincronizar móvil y ordenador</h2>
    <div class="kv"><span>Repositorio</span><b style="font-family:var(--sans);font-size:14px">${esc(GH.owner)}/${esc(GH.repo)}</b></div>
    <div class="kv"><span>Estado</span><span id="sync-st2" style="text-align:right">${esc(syncLabel())}</span></div>
    <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap"><button class="btn" data-act="gh-sync">Sincronizar ahora</button><button class="btn ghost" data-act="gh-off">Desconectar este dispositivo</button></div>
    <div class="sec-note">Se sincroniza sola al abrir la app, al guardar y cada pocos minutos. Si dos dispositivos cambian lo mismo, gana el cambio más reciente.</div></section>`;
  return `<section class="sec"><h2>Sincronizar móvil y ordenador</h2>
    <div style="color:var(--text2);font-size:14px;margin-bottom:12px;max-width:680px">Guarda tus datos en un repositorio <b style="color:var(--text)">privado</b> de tu GitHub para tenerlos iguales en el móvil y en el ordenador. Necesitas una clave (fine-grained token) con acceso solo a ese repositorio y permiso <b style="color:var(--text)">Contents: Read and write</b>.</div>
    <div class="row3" style="max-width:820px;align-items:end"><label class="field"><span>Usuario de GitHub</span><input class="inp" id="gh-o" autocomplete="username" value="${esc((lsGet(GHK.cfg + '.last', {}) || {}).owner || '')}"></label>
    <label class="field"><span>Repositorio privado</span><input class="inp" id="gh-r" value="${esc((lsGet(GHK.cfg + '.last', {}) || {}).repo || 'caudal-datos')}"></label>
    <label class="field"><span>Clave</span><input class="inp" id="gh-t" type="password" autocomplete="off" placeholder="github_pat_…"></label></div>
    <button class="btn pri" data-act="gh-connect">Conectar</button><div id="gh-msg" class="sec-note"></div></section>`;
}

Object.assign(ACT, {
  'gh-connect': () => ghConnect(),
  'gh-mode': el => { const f = FORM && FORM.start; if(f) f(el.dataset.v); },
  'gh-sync': () => ghSync().then(ok => toast(ok ? 'Sincronizado.' : esc(GSTAT.msg || 'No se pudo sincronizar.'))),
  'gh-off': () => ghDisconnect(),
});
function ghBoot(){
  ghLoad();
  if(GH){ lsSet(GHK.cfg + '.last', {owner: GH.owner, repo: GH.repo}); ghSync(); }
  document.addEventListener('visibilitychange', () => { if(document.visibilityState === 'visible') ghSync(); });
  addEventListener('online', () => ghSync());
  setInterval(() => { if(document.visibilityState === 'visible') ghSync(); else paintSync(); }, 240000);
  setInterval(paintSync, 30000);
}
