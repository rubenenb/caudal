/* ============================================================
   Caudal · movimientos que se apuntan solos
   1) Fijos, cuotas de deudas y cargos de tarjeta, al llegar su fecha (quedan «por revisar»).
   2) Pagos con Apple Pay: un atajo del iPhone deja cada pago en caudal/inbox/ del repositorio privado
      y Caudal lo apunta al sincronizar.
   Los dos son provisionales (prov): si luego importas el extracto del banco, se juntan con su movimiento.
   ============================================================ */

/* ---------- 1. Fijos, cuotas y cargos de tarjeta ---------- */
function autoHas(key){ return (S.set.autoSkip || {})[key] || S.tx.some(t => t.auto === key); }
function autoPost(){
  if(!S || S.demo || S.set.auto === false) return 0;
  const t0 = today();
  if(!S.set.autoFrom){ S.set.autoFrom = t0; save(); }   // nunca apunta hacia atrás: empieza el día que se activa
  const from = S.set.autoFrom; if(from > t0) return 0;
  const main = (mainAcc() || {}).id, add = [], used = new Set();
  for(const o of occurrences(addD(from, -12), t0)){
    const m = matchOcc(o, used);
    if(m || o.d < from) continue;
    const key = o.src + ':' + o.id + ':' + o.d;
    if(autoHas(key)) continue;
    const base = {id: 'au' + hashStr(key), d: o.d, c: o.n, ts: Date.now(), src: 'auto', prov: 1, nr: 1, auto: key};
    if(o.src === 'card'){
      const card = accById(o.id), a = card ? r2(cardDueFor(card, o.d)) : 0, acc = o.acc || main;
      if(a > .005 && acc) add.push(Object.assign(base, {t: 't', a, acc, to: o.id}));
    } else {
      const acc = o.acc || main;
      if(!(o.a > .005) || !acc) continue;
      const t = Object.assign(base, {t: o.k === 'i' ? 'i' : 'g', a: r2(o.a), acc, cat: o.cat || ''});
      if(o.src === 'rec') t.rec = o.id; else if(o.src === 'debt') t.debt = o.id;
      add.push(t);
    }
  }
  // tarjetas de pago total: el cargo del extracto cerrado
  for(const c of cards()) if(c.modo === 'total' && cardOn(c)){
    const acc = c.from || main; if(!acc) continue;
    for(let d = nextCargo(c, from), k = 0; d <= t0 && k < 24; d = addM(d, 1, +c.cargo || 1), k++){
      const key = 'cardtotal:' + c.id + ':' + d;
      if(autoHas(key)) continue;
      if(S.tx.some(t => t.t === 't' && t.to === c.id && Math.abs(diffD(t.d, d)) <= 5)) continue;   // ya pagado o importado
      const cut = lastCut(c, addD(d, -1));
      const paid = sum(S.tx.filter(t => t.t === 't' && t.to === c.id && t.d > cut && t.d < d), t => t.a);
      const a = r2(Math.max(0, cardDebt(c, cut) - paid));
      if(a > .005) add.push({id: 'au' + hashStr(key), d, t: 't', a, acc, to: c.id, c: 'Pago ' + c.n, ts: Date.now(), src: 'auto', prov: 1, nr: 1, auto: key});
    }
  }
  if(!add.length) return 0;
  S.tx.push(...add.filter(t => !S.tx.some(x => x.id === t.id)));
  sortTx(); save();
  return add.length;
}
/* al borrar un movimiento automático, no se vuelve a crear */
function autoForget(t){
  if(!t || !t.auto) return;
  const sk = Object.assign({}, S.set.autoSkip || {}), lim = addD(today(), -400);
  for(const k of Object.keys(sk)) if((k.split(':').pop() || '') < lim) delete sk[k];   // poda lo de hace más de un año
  sk[t.auto] = 1; S.set.autoSkip = sk;
}
function autoRun(){
  if(!S || S.demo) return;
  const n = autoPost();
  if(n){ render(); toast(`${n === 1 ? 'Se apuntó solo 1 pago fijo' : 'Se apuntaron solos ' + n + ' pagos fijos'}. Revísalos cuando puedas.`, {t: 'Revisar', fn: () => ACT['f-review']()}, 7000); }
}

/* ---------- 2. Apple Pay (bandeja en el repositorio) ---------- */
const AP_DIR = GH_DIR + '/inbox';
function b64text(s){ const bin = atob(String(s || '').replace(/\s/g, '')); const u8 = new Uint8Array(bin.length); for(let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); return new TextDecoder().decode(u8); }
/* Lee lo que deja el atajo: «importe=12,50 €», «comercio=…», «tarjeta=…», «fecha=…» (o tres líneas sueltas) */
function apParse(text, name){
  const o = {}, loose = [];
  for(const raw of String(text || '').replace(/\r/g, '').split('\n')){
    const line = raw.trim(); if(!line) continue;
    const m = line.match(/^([a-záéíóúñ ]{2,20})\s*[=:]\s*(.*)$/i);
    if(m){ const k = norm(m[1]).trim(); o[/^(importe|amount|cantidad|total|a)$/.test(k) ? 'a' : /^(comercio|merchant|tienda|m)$/.test(k) ? 'm' : /^(tarjeta|card|tarjeta o pase|pase|c)$/.test(k) ? 'card' : /^(fecha|date|d)$/.test(k) ? 'd' : /^(nombre|name)$/.test(k) ? 'name' : k] = m[2].trim(); }
    else loose.push(line);
  }
  if(o.a == null && loose[0]) o.a = loose[0];
  if(o.m == null && loose[1]) o.m = loose[1];
  if(o.card == null && loose[2]) o.card = loose[2];
  const amtTxt = String(o.a || '');
  const a = Math.abs(parseNum(amtTxt.replace(/[^\d,.\-−]/g, '')));
  // fecha: la del texto si se entiende; si no, la del nombre del archivo (ap-AAAAMMDD-HHMMSS); si no, hoy
  let d = '';
  const ds = String(o.d || '');
  let mm = ds.match(/(\d{4})-(\d{2})-(\d{2})/); if(mm) d = mm[1] + '-' + mm[2] + '-' + mm[3];
  if(!d && (mm = ds.match(/(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})/))){ const y = mm[3].length === 2 ? '20' + mm[3] : mm[3]; d = y + '-' + String(mm[2]).padStart(2, '0') + '-' + String(mm[1]).padStart(2, '0'); }
  if(!d && (mm = String(name || '').match(/(\d{4})(\d{2})(\d{2})/))) d = mm[1] + '-' + mm[2] + '-' + mm[3];
  if(!d || isNaN(toDate(d))) d = today();
  const foreign = /[$£¥]|USD|GBP|CHF|JPY|MXN|COP|VES|ARS/i.test(amtTxt) && !/€|EUR/i.test(amtTxt);
  return {a: isFinite(a) ? r2(a) : NaN, m: (o.m || o.name || '').trim(), card: (o.card || '').trim(), d, foreign, raw: amtTxt};
}
function apAccFor(card){
  const map = S.set.apMap || {}, live = liveAcc();
  if(card && map[card] && accById(map[card])) return map[card];
  if(card){ const n = norm(card); const hit = live.find(a => n.includes(norm(a.n)) || norm(a.n).includes(n)); if(hit) return hit.id; }
  if(S.set.apAcc && accById(S.set.apAcc)) return S.set.apAcc;
  return (mainAcc() || {}).id;
}
function apTx(p, stem){
  const t = {id: 'ap' + hashStr(stem), d: p.d, t: 'g', a: p.a, c: p.m || 'Pago con Apple Pay', acc: apAccFor(p.card), ts: Date.now(), src: 'ap', prov: 1, nr: 1};
  const r = ruleFor(t.c); if(r && r.cat && catGroup(r.cat) !== 'ing') t.cat = r.cat; else t.cat = '';
  if(p.foreign) t.note = 'Importe original: ' + p.raw;
  if(p.card) t.wal = p.card;
  return t;
}
let AP_BUSY = false;
async function apInbox(){
  if(!GH || S.demo || AP_BUSY || !GH_INBOX) return 0;   // sin carpeta inbox no hay nada que leer (evita un 404 en cada sincronización)
  AP_BUSY = true;
  let n = 0;
  try{
    const list = (await ghList(AP_DIR)).filter(e => e.type === 'file' && /\.(txt|json)$/i.test(e.name)).slice(0, 40);
    if(!list.length) return 0;
    const added = [], seenCards = new Set(S.set.apCards || []);
    for(const f of list){
      const stem = f.name.replace(/\.[^.]+$/, '');
      const id = 'ap' + hashStr(stem);
      if(!S.tx.some(t => t.id === id)){
        const r = await ghFetch('GET', AP_DIR + '/' + f.name);
        if(!r.ok) continue;
        const j = await r.json();
        const p = apParse(b64text(j.content), f.name);
        if(isFinite(p.a) && p.a > 0){ added.push(apTx(p, stem)); if(p.card) seenCards.add(p.card); }
      }
      // fuera de la bandeja (si otro dispositivo ya lo hizo, GitHub responde 404/409 y no pasa nada)
      try{ await ghFetch('DELETE', AP_DIR + '/' + f.name, {body: {message: 'Caudal: Apple Pay apuntado', sha: f.sha}}); }catch(e){}
    }
    if(added.length){
      S.tx.push(...added.filter(t => !S.tx.some(x => x.id === t.id)));
      S.set.apCards = [...seenCards].slice(-12); S.set.apLast = Date.now();
      sortTx(); save(); render(); n = added.length;
      toast(n === 1 ? `Apple Pay: ${prettyC(added[0].c)} · ${fmt2(added[0].a)} apuntado.` : `Apple Pay: ${n} pagos apuntados.`, {t: 'Revisar', fn: () => ACT['f-review']()}, 7000);
    }
  }catch(e){ console.warn('apple pay', e); }
  finally{ AP_BUSY = false; }
  return n;
}

/* ---------- conciliar con el extracto del banco ---------- */
/* Devuelve el provisional (Apple Pay o automático) que corresponde a un movimiento del banco, o null */
function provMatch(t, taken){
  const cand = S.tx.filter(x => x.prov && !taken.has(x.id) && x.t === t.t);
  if(!cand.length) return null;
  const amt = Math.abs(t.a);
  const near = (x, lo, hi) => { const dd = diffD(x.d, t.d); return dd >= lo && dd <= hi; };
  // Apple Pay: mismo importe exacto, el banco lo apunta el mismo día o hasta 5 días después
  let m = cand.find(x => x.src === 'ap' && x.acc === t.acc && Math.abs(x.a - amt) < .005 && near(x, -2, 5))
       || cand.find(x => x.src === 'ap' && Math.abs(x.a - amt) < .005 && near(x, -2, 5));
  // automáticos: el mismo fijo, deuda o tarjeta en ±12 días; si no, misma cuenta e importe parecido en ±7 días
  if(!m) m = cand.find(x => x.src === 'auto' && ((t.rec && x.rec === t.rec) || (t.debt && x.debt === t.debt) || (t.t === 't' && x.to === t.to && x.acc === t.acc)) && near(x, -12, 12));
  if(!m) m = cand.find(x => x.src === 'auto' && x.acc === t.acc && (t.t !== 't' || x.to === t.to) && Math.abs(x.a - amt) <= Math.max(1, x.a * .05) && near(x, -7, 7));
  if(m) taken.add(m.id);
  return m || null;
}
/* Sustituye el provisional por los datos del banco, conservando categoría, vínculos y lo que hayas corregido */
function provMerge(x, t){
  x.d = t.d; x.a = t.t === 'g' && t.a < 0 ? t.a : Math.abs(t.a); x.acc = t.acc;
  if(t.t === 't') x.to = t.to;
  if(x.src === 'ap' && x.c && norm(x.c) !== norm(t.c)) x.note = x.note || x.c;
  x.c = t.c;
  if(!x.cat && t.cat) x.cat = t.cat;
  if(t.rec && !x.rec) x.rec = t.rec;
  if(t.debt && !x.debt) x.debt = t.debt;
  delete x.prov; x.src = 'imp';
}

/* ---------- Ajustes ---------- */
function autoSection(){
  const on = S.set.auto !== false;
  let h = `<section class="sec"><h2>Movimientos que se apuntan solos</h2>
    <label class="check" style="max-width:720px"><input type="checkbox" data-on="auto-on" ${on ? 'checked' : ''}> Apuntar solos los fijos, las cuotas de tus deudas y los cargos de tarjeta al llegar su fecha</label>
    <div class="sec-note" style="max-width:720px">Quedan marcados «nuevo» para que los revises. Si el importe real fue otro, lo corriges. Si borras uno, no se vuelve a crear. Cuando importes el extracto del banco, se juntan con su movimiento en vez de duplicarse.</div>`;
  h += `<h3 class="sub-h" style="margin-top:22px">Pagos con Apple Pay ${info('applepay')}</h3>`;
  if(!GH){
    h += `<div class="sec-note" style="max-width:720px">Primero activa <b>Sincronizar móvil y ordenador</b> (arriba): el iPhone deja cada pago en tu repositorio privado y Caudal lo recoge desde ahí.</div></section>`;
    return h;
  }
  const accs = liveAcc(), cardsSeen = S.set.apCards || [];
  const nAp = S.tx.filter(t => t.src === 'ap' || t.wal).length;
  h += `<div class="sec-note" style="max-width:720px;margin-top:0">${S.set.apLast ? `Último pago recibido: ${dateY(new Date(S.set.apLast).toISOString().slice(0, 10))} · ${nAp} apuntados con Apple Pay.` : 'Todavía no ha llegado ningún pago. Configura el atajo del iPhone (abajo) y paga algo con Apple Pay.'}</div>
    <div class="row" style="max-width:720px;align-items:end;margin-top:12px">
      <label class="field"><span>Cuenta por defecto</span><select class="inp" data-on="ap-acc">${accs.map(a => `<option value="${a.id}" ${(S.set.apAcc || (mainAcc() || {}).id) === a.id ? 'selected' : ''}>${esc(a.n)}</option>`).join('')}</select><span class="hint">Para las tarjetas de Wallet que no tengas asignadas.</span></label>
      <div class="field"><button class="btn" data-act="ap-test">Probar ahora</button><span class="hint">Deja un pago de prueba en la bandeja y lo recoge.</span></div>
    </div>`;
  if(cardsSeen.length) h += `<div class="list" style="max-width:720px;margin-top:10px">${cardsSeen.map(c => `<div class="li" style="gap:12px"><div class="main-t"><div class="t1">${esc(c)}</div><div class="t2">Tarjeta de Wallet</div></div><select class="inp" style="max-width:230px" data-on="ap-map" data-card="${esc(c)}"><option value="">Cuenta por defecto</option>${accs.map(a => `<option value="${a.id}" ${(S.set.apMap || {})[c] === a.id ? 'selected' : ''}>${esc(a.n)}</option>`).join('')}</select></div>`).join('')}</div>`;
  const url = `${GH_API}/repos/${GH.owner}/${GH.repo}/contents/${AP_DIR}/ap-`;
  const cp = (v, l) => `<button class="btn sm" data-act="copy" data-v="${esc(v)}">${l || 'Copiar'}</button>`;
  h += `<details class="more" style="max-width:720px;margin-top:14px"><summary>Configurar el atajo del iPhone (una vez, unos 5 minutos)</summary>
    <div class="steps">
      <p class="dim" style="margin:0 0 12px">Hazlo desde el iPhone con esta pantalla abierta: los botones «Copiar» te dejan cada dato listo para pegar en Atajos.</p>
      <ol>
        <li>Abre <b>Atajos</b> → pestaña <b>Automatización</b> → <b>+</b> (Nueva automatización) → <b>Transacción</b>. Elige tus tarjetas (o todas), deja todas las categorías, marca <b>Ejecutar inmediatamente</b> y pulsa <b>Siguiente</b> → <b>Nuevo atajo en blanco</b>.</li>
        <li>Añade la acción <b>Texto</b> y escribe estas tres líneas. Donde pone [ ] toca <b>Entrada del atajo</b> y elige el campo: el importe, el comercio y la tarjeta.
          <pre class="code">importe=[Importe]\ncomercio=[Comercio]\ntarjeta=[Tarjeta o pase]</pre></li>
        <li>Añade <b>Codificar con base64</b> (busca «base64»): que codifique el <b>Texto</b> y, en <b>Saltos de línea</b>, elige <b>Ninguno</b>.</li>
        <li>Añade <b>Formatear fecha</b> con <b>Fecha actual</b>, formato <b>Personalizado</b> y esta cadena: <code>yyyyMMdd-HHmmss</code> ${cp('yyyyMMdd-HHmmss')}</li>
        <li>Añade <b>Obtener contenido de URL</b>. En la URL pega esto ${cp(url, 'Copiar URL')} y, justo detrás, inserta la variable <b>Fecha formateada</b> y escribe <code>.txt</code>.
          <div class="dim" style="margin-top:6px">Abre las opciones (▸) y pon:</div>
          <ul>
            <li><b>Método:</b> PUT</li>
            <li><b>Encabezados:</b> clave <code>Authorization</code> ${cp('Authorization')} y valor <code>Bearer</code> + tu clave ${GH.token ? cp('Bearer ' + GH.token, 'Copiar valor con tu clave') : ''}</li>
            <li><b>Cuerpo de la solicitud:</b> JSON, con dos campos de texto: <code>message</code> = <code>Apple Pay</code> y <code>content</code> = la variable <b>Texto codificado</b> (el resultado del paso 3).</li>
          </ul></li>
        <li>Pulsa <b>Listo</b>. Paga algo con Apple Pay: la próxima vez que abras Caudal (en el móvil o en el ordenador) lo verás apuntado, con su categoría y marcado «nuevo».</li>
      </ol>
      <div class="sec-note">La clave solo da acceso a tu repositorio de datos de Caudal. Si Wallet tarda en avisar, el atajo puede fallar alguna vez: ese pago entrará igualmente cuando importes el extracto.</div>
    </div></details>`;
  return h + '</section>';
}

Object.assign(ON, {
  'auto-on': el => { S.set.auto = !!el.checked; if(el.checked) S.set.autoFrom = today(); save(); render(); if(el.checked) autoRun(); },
  'ap-acc': el => { S.set.apAcc = el.value; save(); },
  'ap-map': el => { const m = Object.assign({}, S.set.apMap || {}); if(el.value) m[el.dataset.card] = el.value; else delete m[el.dataset.card]; S.set.apMap = m; save(); },
});
Object.assign(ACT, {
  copy: async el => {
    const v = el.dataset.v || '';
    try{ await navigator.clipboard.writeText(v); toast('Copiado.'); }
    catch(e){ const ta = document.createElement('textarea'); ta.value = v; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); try{ document.execCommand('copy'); toast('Copiado.'); }catch(_){ toast('No se pudo copiar.'); } ta.remove(); }
  },
  'ap-test': async () => {
    if(!GH) return;
    const now = new Date(), p2 = n => String(n).padStart(2, '0');
    const name = `ap-${now.getFullYear()}${p2(now.getMonth() + 1)}${p2(now.getDate())}-${p2(now.getHours())}${p2(now.getMinutes())}${p2(now.getSeconds())}-prueba.txt`;
    const body = {message: 'Caudal: prueba de Apple Pay', content: b64(new TextEncoder().encode('importe=0,01 €\ncomercio=Prueba de Caudal\ntarjeta=Prueba'))};
    toast('Probando…');
    try{
      const r = await ghFetch('PUT', AP_DIR + '/' + name, {body});
      if(!r.ok) throw new Error('GitHub respondió ' + r.status);
      GH_INBOX = true;
      const n = await apInbox();
      const id = 'ap' + hashStr(name.replace(/\.txt$/, ''));
      const t = S.tx.find(x => x.id === id);
      if(t){ S.tx = S.tx.filter(x => x.id !== id); S.set.apCards = (S.set.apCards || []).filter(c => c !== 'Prueba'); save(); render(); }
      toast(n || t ? 'Funciona: la bandeja de Apple Pay recibe y apunta pagos. (He borrado el de prueba).' : 'La prueba llegó al repositorio, pero no se pudo leer. Inténtalo de nuevo.', null, 7000);
    }catch(e){ toast('No funcionó: ' + (e.message || e) + '. Revisa la sincronización.', null, 7000); }
  },
});
HELP.applepay = 'Una automatización de Atajos se ejecuta cada vez que pagas con el iPhone y deja el importe, el comercio y la tarjeta en tu repositorio privado de GitHub. Caudal lo recoge al sincronizar, le pone categoría con tus reglas y lo marca «nuevo» para que lo revises. No necesita ni ve tus claves del banco.';

/* arranque: después de cargar, al volver a la app y cada hora */
document.addEventListener('DOMContentLoaded', () => setTimeout(autoRun, 1200));
document.addEventListener('visibilitychange', () => { if(document.visibilityState === 'visible') setTimeout(autoRun, 600); });
setInterval(() => { if(document.visibilityState === 'visible') autoRun(); }, 3600000);
