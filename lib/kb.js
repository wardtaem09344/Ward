// قاعدة معرفة النموذج («التقوية»): ملفات ونصوص وروابط/مستودعات GitHub تُقطَّع وتُفهرس في Redis
// ويُسترجع منها مقاطع قليلة ذات صلة لتساعد النموذج (مرجع مساعد، لا اعتماد كامل).
const crypto = require('crypto');
const db = require('./db.js');
const M = require('./models.js');
const { readCore } = require('../api/read.js');

const MAX_CHUNKS = 60000000;   // عمليًا الحد هو سعة قاعدة Redis في خطتك
const MAX_SEGS = 40000;
const MAX_SRC = 500;
const SEG_BYTES = 2500000;     // حجم النص المستهدف للمقطع الواحد من الفهرس
const STEP = 3000000;          // أكبر جزء يُقرأ من ملف في المرة (Range)
const CHUNK = 1100;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const UA = 'aiseek-kb/1.0';

/* ───────── التقطيع والفهرسة ───────── */
const AR_DIAC = /[ً-ٰٟـ]/g;
const STOP = new Set('في من على إلى الى عن مع هذا هذه ذلك التي الذي هو هي ان أن كان كانت لا ما لم لن قد او أو ثم كل بعد قبل the a an of to in on for and or is are was be it as at by with from that this'.split(' '));
function terms(text) {
  const s = String(text || '').toLowerCase().replace(AR_DIAC, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه');
  const out = [];
  for (let w of s.match(/[\p{L}\p{N}_]+/gu) || []) {
    if (/^[؀-ۿ]/.test(w)) w = w.replace(/^(وال|بال|كال|فال|لل|ال|و)(?=.{3,})/, '');
    if (w.length < 2 || w.length > 40 || STOP.has(w)) continue;
    out.push(w);
  }
  return out;
}
function chunk(text) {
  const out = [];
  const parts = String(text).replace(/\r/g, '').split(/\n{2,}/);
  let cur = '';
  const flush = () => { if (cur.trim()) out.push(cur.trim()); cur = ''; };
  for (let p of parts) {
    while (p.length > CHUNK * 1.6) { // فقرة طويلة جدًا: نقطعها عند آخر سطر/جملة
      let cut = p.lastIndexOf('\n', CHUNK); if (cut < CHUNK * 0.5) cut = p.lastIndexOf('. ', CHUNK); if (cut < CHUNK * 0.5) cut = CHUNK;
      if (cur) flush();
      out.push(p.slice(0, cut + 1).trim()); p = p.slice(cut + 1);
    }
    if ((cur + '\n\n' + p).length > CHUNK) flush();
    cur += (cur ? '\n\n' : '') + p;
  }
  flush();
  return out.filter((x) => x.length > 12);
}

// يفهرس مجموعة مستندات في «مقطع فهرس» جديد؛ items: [{doc,text}] → {id,n}
async function indexSegment(mid, items) {
  const segId = 's' + crypto.randomBytes(3).toString('hex');
  const chunks = [], post = new Map();
  for (const it of items) for (const c of chunk(it.text)) chunks.push({ doc: it.doc, text: c });
  chunks.forEach((c, i) => {
    const tf = new Map();
    for (const t of terms(c.doc + ' ' + c.text)) tf.set(t, (tf.get(t) || 0) + 1);
    [...tf.entries()].sort((a, b) => b[1] - a[1]).slice(0, 70).forEach(([t, n]) => {
      let a = post.get(t); if (!a) post.set(t, (a = []));
      a.push(i + ':' + n);
    });
  });
  // كتابة النصوص
  const fields = chunks.map((c, i) => [segId + '.' + i, c.doc + '\u0001' + c.text]);
  const cmds = [];
  for (let i = 0; i < fields.length; i += 80) cmds.push(['HSET', 'kch:' + mid, ...fields.slice(i, i + 80).flat()]);
  const pf = [...post.entries()].map(([t, a]) => [t, a.join(',')]);
  for (let i = 0; i < pf.length; i += 300) cmds.push(['HSET', 'kinv:' + mid + ':' + segId, ...pf.slice(i, i + 300).flat()]);
  // نرسل على دفعات صغيرة حتى لا نتجاوز حد حجم الطلب
  let batch = [], size = 0;
  for (const c of cmds) {
    const sz = c.reduce((n, x) => n + String(x).length, 0);
    if (size + sz > 700000 && batch.length) { await db.pipe(batch); batch = []; size = 0; }
    batch.push(c); size += sz;
  }
  if (batch.length) await db.pipe(batch);
  return { id: segId, n: chunks.length };
}

async function dropSegments(mid, segs) {
  for (const s of segs || []) {
    const cmds = [['DEL', 'kinv:' + mid + ':' + s.id]];
    const f = Array.from({ length: s.n }, (_, i) => s.id + '.' + i);
    for (let i = 0; i < f.length; i += 500) cmds.push(['HDEL', 'kch:' + mid, ...f.slice(i, i + 500)]);
    await db.pipe(cmds);
  }
}

/* ───────── الاسترجاع ───────── */
async function retrieve(rec, query, k = 6) {
  const segs = (rec.kb && rec.kb.segs) || [];
  if (!segs.length) return [];
  const qt = [...new Set(terms(query))].slice(0, 24);
  if (!qt.length) return [];
  const cmds = segs.map((s) => ['HMGET', 'kinv:' + rec.id + ':' + s, ...qt]);
  const res = [];
  if (cmds.length <= 400) res.push(...(await db.pipe(cmds)));
  else { // قاعدة كبيرة: دفعات متوازية
    const parts = []; for (let i = 0; i < cmds.length; i += 400) parts.push(cmds.slice(i, i + 400));
    for (let i = 0; i < parts.length; i += 5) (await Promise.all(parts.slice(i, i + 5).map((c) => db.pipe(c)))).forEach((r) => res.push(...r));
  }
  const N = Math.max(1, (rec.kb.sources || []).reduce((n, s) => n + (s.chunks || 0), 0));
  const df = new Map(), hits = new Map();
  res.forEach((row, si) => (row || []).forEach((v, ti) => { if (!v) return; const L = v.split(','); df.set(ti, (df.get(ti) || 0) + L.length); L.forEach((e) => { const [i, n] = e.split(':'); const id = segs[si] + '.' + i; const a = hits.get(id) || []; a.push([ti, +n]); hits.set(id, a); }); }));
  const scored = [];
  hits.forEach((a, id) => { let sc = 0; for (const [ti, n] of a) { const d = df.get(ti) || 1; sc += Math.log(1 + (N - d + 0.5) / (d + 0.5)) * (n / (n + 1.2)); } sc *= 1 + 0.25 * (a.length - 1); scored.push([id, sc]); });
  scored.sort((x, y) => y[1] - x[1]);
  const top = scored.slice(0, k);
  if (!top.length) return [];
  const rows = await db.cmd('HMGET', 'kch:' + rec.id, ...top.map((x) => x[0]));
  return top.map(([id, sc], i) => { const v = rows[i] || ''; const j = v.indexOf('\u0001'); return { id, score: sc, doc: j >= 0 ? v.slice(0, j) : '', text: j >= 0 ? v.slice(j + 1) : v }; }).filter((x) => x.text);
}

// نص جاهز للحقن في التعليمات
function render(hits, max = 6500) {
  let t = '', n = 0;
  for (const h of hits) { const piece = `— من «${h.doc}»:\n${h.text}\n`; if (t.length + piece.length > max) break; t += piece + '\n'; n++; }
  return n ? t.trim() : '';
}

/* ───────── جلب المصادر ───────── */
const OK_EXT = /\.(md|mdx|txt|rst|js|mjs|cjs|jsx|ts|tsx|py|json|html?|css|scss|java|kt|c|h|cpp|hpp|cs|go|rs|php|rb|swift|sql|sh|bash|ya?ml|toml|xml|csv|tsv|jsonl|ndjson|log|ini|cfg|env\.example|vue|svelte|dart|lua|r|tex|adoc|org|bib|ipynb)$/i;
const SKIP = /(^|\/)(node_modules|dist|build|vendor|\.git|\.next|coverage|__pycache__|\.venv)\/|(\.min\.|package-lock\.json|yarn\.lock|pnpm-lock|\.map$)/i;
const SN = require('./safenet.js');
const hostOf = (u) => { try { return new URL(u).hostname.toLowerCase(); } catch { return ''; } };
const isGhHost = (h) => h === 'github.com' || h === 'api.github.com' || h === 'raw.githubusercontent.com' || h.endsWith('.githubusercontent.com');
const isHfHost = (h) => h === 'huggingface.co' || h.endsWith('.huggingface.co') || h.endsWith('.hf.co');
const ghHeaders = () => ({ 'User-Agent': UA, Accept: 'application/vnd.github+json', ...(process.env.GITHUB_TOKEN ? { Authorization: 'Bearer ' + process.env.GITHUB_TOKEN } : {}) });
async function getJ(u, ms = 15000) {
  const ac = new AbortController(); const t = setTimeout(() => ac.abort(), ms);
  try { const r = await fetch(u, { headers: ghHeaders(), signal: ac.signal }); if (!r.ok) throw new Error('GitHub ' + r.status + (r.status === 403 ? ' (تجاوز حد الطلبات؛ أضف GITHUB_TOKEN)' : r.status === 404 ? ' (المستودع غير موجود أو خاص)' : '')); return await r.json(); } finally { clearTimeout(t); }
}
async function getT(u, ms = 20000, max = 400000) {
  const ac = new AbortController(); const t = setTimeout(() => ac.abort(), ms);
  try { const r = await fetch(u, { headers: { 'User-Agent': UA, ...(process.env.GITHUB_TOKEN && isGhHost(hostOf(u)) ? { Authorization: 'Bearer ' + process.env.GITHUB_TOKEN } : {}) }, signal: ac.signal, redirect: 'follow' }); if (!r.ok) throw new Error('HTTP ' + r.status); const b = Buffer.from(await r.arrayBuffer()); if (b.length > max) throw new Error('ملف كبير'); if (b.includes(0)) throw new Error('ملف ثنائي'); return b.toString('utf8'); } finally { clearTimeout(t); }
}

function parseGithub(u) {
  const m = /^https?:\/\/(?:www\.)?github\.com\/([\w.-]+)\/([\w.-]+?)(?:\.git)?(?:\/(tree|blob)\/([^/]+)(?:\/(.*))?)?\/?$/i.exec(String(u).trim());
  if (!m) return null;
  return { o: m[1], r: m[2], kind: m[3] || 'repo', ref: m[4] || '', path: (m[5] || '').replace(/\/$/, '') };
}

async function listRepo(g) {
  let ref = g.ref;
  if (!ref) ref = (await getJ(`https://api.github.com/repos/${g.o}/${g.r}`)).default_branch || 'main';
  const keep = (x) => x.type === 'blob' && (OK_EXT.test(x.path) || /(^|\/)(readme|license|dockerfile|makefile)[^/]*$/i.test(x.path)) && !SKIP.test(x.path);
  const tr = await getJ(`https://api.github.com/repos/${g.o}/${g.r}/git/trees/${encodeURIComponent(ref)}?recursive=1`, 40000);
  let all = (tr.tree || []).filter(keep);
  if (tr.truncated) { // مستودع ضخم: نمشي على المجلدات واحدًا واحدًا
    all = []; const q = [{ sha: tr.sha, base: '' }]; let dirs = 0;
    while (q.length && dirs < 30000) {
      const batch = q.splice(0, 8); dirs += batch.length;
      const rs = await Promise.all(batch.map((d) => getJ(`https://api.github.com/repos/${g.o}/${g.r}/git/trees/${d.sha}`, 30000).catch(() => ({ tree: [] }))));
      rs.forEach((r, i) => (r.tree || []).forEach((x) => { const path = batch[i].base + x.path; if (x.type === 'tree' && !SKIP.test(path + '/')) q.push({ sha: x.sha, base: path + '/' }); else if (keep({ ...x, path })) all.push({ ...x, path }); }));
    }
  }
  if (g.path) all = all.filter((x) => x.path === g.path || x.path.startsWith(g.path + '/'));
  all.sort((a, b) => (/readme|docs?\//i.test(a.path) ? 0 : 1) - (/readme|docs?\//i.test(b.path) ? 0 : 1) || a.path.localeCompare(b.path));
  const base = `https://raw.githubusercontent.com/${g.o}/${g.r}/${ref}/`;
  return { ref, items: all.map((x) => ({ u: base + x.path.split('/').map(encodeURIComponent).join('/'), d: x.path, s: x.size || 0 })) };
}

// Hugging Face: مجموعات بيانات ونماذج ومساحات
function parseHF(u) {
  const m = /^https?:\/\/(?:www\.)?huggingface\.co\/(?:(datasets|spaces)\/)?([\w.-]+\/[\w.-]+)(?:\/(?:tree|blob|resolve)\/([^/]+)(?:\/(.*))?)?\/?$/i.exec(String(u).trim());
  if (!m) return null;
  return { kind: (m[1] || 'models').toLowerCase(), id: m[2], ref: m[3] || 'main', path: (m[4] || '').replace(/\/$/, '') };
}
async function listHF(h) {
  const pre = h.kind === 'models' ? '' : h.kind + '/';
  const items = [];
  let url = `https://huggingface.co/api/${h.kind}/${h.id}/tree/${encodeURIComponent(h.ref)}${h.path ? '/' + h.path : ''}?recursive=true&expand=false`;
  for (let i = 0; url && i < 400; i++) {
    const ac = new AbortController(); const t = setTimeout(() => ac.abort(), 30000);
    let r; try { r = await fetch(url, { headers: { 'User-Agent': UA, ...(process.env.HF_TOKEN ? { Authorization: 'Bearer ' + process.env.HF_TOKEN } : {}) }, signal: ac.signal }); } finally { clearTimeout(t); }
    if (!r.ok) throw new Error('Hugging Face ' + r.status + (r.status === 401 || r.status === 403 ? ' (مستودع خاص؛ أضف HF_TOKEN)' : ''));
    (await r.json()).forEach((x) => { if (x.type === 'file' && (OK_EXT.test(x.path) || /(^|\/)readme/i.test(x.path)) && !SKIP.test(x.path)) items.push({ u: `https://huggingface.co/${pre}${h.id}/resolve/${encodeURIComponent(h.ref)}/${x.path.split('/').map(encodeURIComponent).join('/')}`, d: x.path, s: x.size || 0 }); });
    const lk = /<([^>]+)>;\s*rel="next"/.exec(r.headers.get('link') || ''); url = lk ? lk[1] : '';
  }
  return { ref: h.ref, items };
}

// يقرأ جزءًا (حتى STEP بايت) من ملف نصي بدءًا من off؛ يعيد {text,next} (next=null عند الانتهاء)
async function pull(item) {
  const off = item.o || 0;
  const ac = new AbortController(); const t = setTimeout(() => ac.abort(), 40000);
  try {
    const hdr = { 'User-Agent': UA, Range: `bytes=${off}-${off + STEP - 1}` };
    if (process.env.GITHUB_TOKEN && isGhHost(hostOf(item.u))) hdr.Authorization = 'Bearer ' + process.env.GITHUB_TOKEN;
    if (process.env.HF_TOKEN && isHfHost(hostOf(item.u))) hdr.Authorization = 'Bearer ' + process.env.HF_TOKEN;
    if (!isGhHost(hostOf(item.u)) && !isHfHost(hostOf(item.u))) await SN.assertPublic(item.u);
    const r = await fetch(item.u, { headers: hdr, signal: ac.signal, redirect: 'follow' });
    if (r.status === 416) return { text: '', next: null };
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const ranged = r.status === 206;
    const rd = r.body.getReader(); const parts = []; let n = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; if (n >= STEP) { try { await rd.cancel(); } catch { /* */ } break; } }
    let buf = Buffer.concat(parts.map((x) => Buffer.from(x))).subarray(0, STEP);
    const total = (() => { const m = /\/(\d+)$/.exec(r.headers.get('content-range') || ''); return m ? +m[1] : (ranged ? 0 : 0); })();
    let more = ranged ? (total ? off + buf.length < total : buf.length >= STEP) : n > STEP; // بلا دعم Range: نكتفي بأول جزء
    if (!ranged && off > 0) return { text: '', next: null };
    if (more) { const nl = buf.lastIndexOf(10); if (nl > buf.length * 0.5) buf = buf.subarray(0, nl + 1); }
    const text = buf.toString('utf8');
    if (text.slice(0, 4000).includes('\u0000')) return { text: '', next: null, binary: true };
    return { text, next: more && ranged ? off + buf.length : null };
  } finally { clearTimeout(t); }
}

/* ───────── تشغيل مصدر ───────── */
async function saveSrc(mid, srcId, patch, addSeg) {
  const rec = await M.getCustom(mid);
  if (!rec) throw new Error('النموذج غير موجود');
  const s = rec.kb.sources.find((x) => x.id === srcId);
  if (!s) throw new Error('المصدر غير موجود');
  Object.assign(s, patch);
  if (addSeg) { s.segs = (s.segs || []).concat(addSeg); rec.kb.segs = (rec.kb.segs || []).concat(addSeg.id); s.chunks = (s.chunks || 0) + addSeg.n; }
  rec.rev = (rec.rev || 0) + (addSeg ? 1 : 0);
  await M.saveCustom(rec);
  return rec;
}

// يعالج المصدر حتى المهلة ثم يتوقف بحالة partial ويُكمَل لاحقًا من حيث توقف (لا حد لحجم الرابط سوى سعة قاعدة البيانات).
const todoKey = (mid, src) => 'ktodo:' + mid + ':' + src;
async function ingest(mid, srcId, deadline, report) {
  report = report || (() => {});
  let rec = await M.getCustom(mid);
  const src = rec && rec.kb.sources.find((x) => x.id === srcId);
  if (!src) throw new Error('المصدر غير موجود');
  try {
    if (src.type === 'text' || src.type === 'file') return src.status;
    if (src.type !== 'url') throw new Error('نوع مصدر غير معروف');
    const tk = todoKey(mid, srcId);
    if (!src.started) { // أول مرة: نبني قائمة العمل
      const g = parseGithub(src.url), h = parseHF(src.url);
      let items = null, ref = '';
      if (g && g.kind !== 'blob') { report({ msg: 'جارٍ قراءة قائمة ملفات المستودع…' }); const L = await listRepo(g); items = L.items; ref = L.ref; }
      else if (h && !/\.[\w]{1,6}$/.test(h.path || '')) { report({ msg: 'جارٍ قراءة قائمة ملفات Hugging Face…' }); const L = await listHF(h); items = L.items; ref = L.ref; }
      else if (g && g.kind === 'blob') items = [{ u: `https://raw.githubusercontent.com/${g.o}/${g.r}/${g.ref}/${g.path}`, d: g.path, s: 0 }];
      else if (h) items = [{ u: src.url.replace('/blob/', '/resolve/'), d: h.path, s: 0 }];
      else if (/\.(txt|md|json|jsonl|ndjson|csv|tsv|log|js|py|html?|css|xml|ya?ml|rst|tex)(\?|#|$)/i.test(src.url) || /raw\.githubusercontent/.test(src.url)) items = [{ u: src.url, d: src.name, s: 0 }];
      if (!items) { // صفحة ويب عادية
        const r = await readCore(src.url, 60000); if (!r.text) throw new Error(r.error || 'صفحة فارغة');
        if (rec.kb.segs.length >= MAX_SEGS) throw new Error('بلغت الحد الأقصى لمقاطع الفهرس');
        const seg = await indexSegment(mid, [{ doc: r.title || src.name, text: r.text }]);
        await saveSrc(mid, srcId, { status: 'ready', bytes: r.text.length, files: 1, done: 1, name: r.title || src.name }, seg);
        report({ done: 1, total: 1 }); return 'ready';
      }
      if (!items.length) throw new Error('لا توجد ملفات نصية مناسبة في هذا الرابط');
      await db.cmd('DEL', tk);
      for (let i = 0; i < items.length; i += 400) await db.cmd('RPUSH', tk, ...items.slice(i, i + 400).map((x) => JSON.stringify(x)));
      rec = await saveSrc(mid, srcId, { started: true, ref, files: items.length, done: 0, status: 'processing', bytesTotal: items.reduce((n, x) => n + (x.s || 0), 0) });
    }
    let done = rec.kb.sources.find((x) => x.id === srcId).done || 0, bytes = rec.kb.sources.find((x) => x.id === srcId).bytes || 0;
    const total = rec.kb.sources.find((x) => x.id === srcId).files || 0;
    let pend = [], pendB = 0;
    const flush = async () => {
      if (!pend.length) return;
      const cur = await M.getCustom(mid);
      if (cur.kb.segs.length >= MAX_SEGS) throw new Error('بلغت الحد الأقصى لمقاطع الفهرس');
      const seg = await indexSegment(mid, pend);
      rec = await saveSrc(mid, srcId, { done, bytes }, seg);
      pend = []; pendB = 0;
    };
    let left = +(await db.cmd('LLEN', tk)) || 0;
    while (left > 0 && Date.now() < deadline - 14000) {
      const raw = (await db.cmd('LRANGE', tk, 0, 11)) || [];
      if (!raw.length) break;
      const batch = raw.map((x) => { try { return JSON.parse(x); } catch { return null; } });
      const outs = await Promise.all(batch.map(async (it) => { if (!it) return null; try { return { it, r: await pull(it) }; } catch (e) { return { it, err: String(e.message || e) }; } }));
      const requeue = [];
      for (const o of outs) {
        if (!o) continue;
        if (o.r && o.r.text && o.r.text.trim().length > 2) { pend.push({ doc: o.it.d + (o.it.o ? ` (@${Math.round(o.it.o / 1048576)}MB)` : ''), text: o.r.text }); pendB += o.r.text.length; bytes += o.r.text.length; }
        if (o.r && o.r.next) requeue.push({ ...o.it, o: o.r.next }); else done++;
      }
      await db.pipe([['LTRIM', tk, raw.length, -1], ...requeue.reverse().map((x) => ['LPUSH', tk, JSON.stringify(x)])]);
      left = +(await db.cmd('LLEN', tk)) || 0;
      if (pendB >= SEG_BYTES || !left) await flush();
      report({ done: Math.min(done, total), total });
    }
    await flush();
    left = +(await db.cmd('LLEN', tk)) || 0;
    const fin = left > 0 ? 'partial' : 'ready';
    await saveSrc(mid, srcId, { status: fin, done: Math.min(done, total), bytes });
    if (!left) await db.cmd('DEL', tk);
    return fin;
  } catch (e) {
    await saveSrc(mid, srcId, { status: 'error', err: String(e.message || e).slice(0, 200) }).catch(() => {});
    return 'error';
  }
}

// إضافة نص/ملف مباشرة (يُفهرس فورًا)
async function addDirect(rec, type, name, text) {
  if (rec.kb.segs.length >= MAX_SEGS) throw new Error('بلغت الحد الأقصى لعدد مصادر المعرفة');
  const id = 'k' + crypto.randomBytes(3).toString('hex');
  const seg = await indexSegment(rec.id, [{ doc: name, text }]);
  const src = { id, type, name, status: 'ready', chunks: seg.n, bytes: text.length, files: 1, done: 1, added: Date.now(), segs: [seg] };
  rec.kb.sources.push(src); rec.kb.segs.push(seg.id); rec.rev = (rec.rev || 0) + 1;
  return src;
}
// إضافة دفعة وثائق (ملفات كثيرة) في مقطع واحد؛ تُلحق بمصدر قائم إن مُرّر srcId
async function addDocs(rec, type, name, docs, srcId) {
  if (rec.kb.segs.length >= MAX_SEGS) throw new Error('بلغت الحد الأقصى لدفعات المعرفة');
  const clean = docs.map((d) => ({ doc: String(d.name || 'ملف').slice(0, 200), text: String(d.text || '') })).filter((d) => d.text.trim().length >= 3);
  if (!clean.length) throw new Error('لا نص صالح في الدفعة');
  let src = srcId && rec.kb.sources.find((x) => x.id === srcId);
  if (!src) {
    if (rec.kb.sources.length >= MAX_SRC) throw new Error('بلغت الحد الأقصى لعدد المصادر');
    src = { id: 'k' + crypto.randomBytes(3).toString('hex'), type, name: String(name || 'ملفات').slice(0, 120), status: 'ready', chunks: 0, bytes: 0, files: 0, done: 0, added: Date.now(), segs: [] };
    rec.kb.sources.push(src);
  }
  const seg = await indexSegment(rec.id, clean);
  src.segs.push(seg); src.chunks += seg.n; src.bytes += clean.reduce((n, d) => n + d.text.length, 0); src.files += clean.length; src.done = src.files;
  rec.kb.segs.push(seg.id); rec.rev = (rec.rev || 0) + 1;
  return src;
}
function newUrlSource(rec, url, name) {
  if (rec.kb.sources.length >= MAX_SRC) throw new Error('بلغت الحد الأقصى لعدد المصادر');
  const id = 'k' + crypto.randomBytes(3).toString('hex');
  const src = { id, type: 'url', url, name: name || url.replace(/^https?:\/\//, '').slice(0, 80), status: 'processing', chunks: 0, bytes: 0, files: 0, done: 0, added: Date.now(), segs: [] };
  rec.kb.sources.push(src);
  return src;
}
async function removeSource(rec, srcId) {
  const s = rec.kb.sources.find((x) => x.id === srcId);
  if (!s) return;
  await dropSegments(rec.id, s.segs);
  await db.cmd('DEL', todoKey(rec.id, srcId)).catch(() => {});
  const gone = new Set((s.segs || []).map((x) => x.id));
  rec.kb.segs = rec.kb.segs.filter((x) => !gone.has(x));
  rec.kb.sources = rec.kb.sources.filter((x) => x.id !== srcId);
  rec.rev = (rec.rev || 0) + 1;
}
async function wipe(rec) { await dropSegments(rec.id, rec.kb.sources.flatMap((s) => s.segs || [])); await db.pipe([['DEL', 'kch:' + rec.id], ...rec.kb.sources.map((s) => ['DEL', todoKey(rec.id, s.id)])]); }

module.exports = { terms, chunk, indexSegment, retrieve, render, ingest, addDirect, addDocs, newUrlSource, removeSource, wipe, parseGithub, listRepo };
