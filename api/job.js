// المهام الدائمة على الخادم.
// POST {action:'start', convoId, aId, S}  → يبدأ المهمة ويبقى يعمل حتى تنتهي حتى لو أغلق المتصفح
// POST {action:'continue', id, token}      → استئناف داخلي (يستدعيه الخادم نفسه)
// POST {action:'cancel', id}               → إيقاف
// GET  ?id=&ver=&af=&ih=&sh=               → حالة المهمة (للمتابعة من أي جهاز)
const A = require('../auth.js');
const RLs = require('../lib/rl.js');
const db = require('../lib/db.js');
const U = require('../lib/users.js');
const G = require('../lib/agent.js');
const Mdl = require('../lib/models.js');
const { M: MEM } = require('../lib/agent/memchan.js');

const bodyOf = (req) => { let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = null; } } return b && typeof b === 'object' ? b : {}; };
const KEYS = ['deepseek', 'gemini', 'qwen', 'qwen-coder', 'grok', 'gpt-5', 'claude'];

function cleanS(s, cfg, keys) {
  s = s || {};
  const out = {
    model: keys.includes(s.model) ? s.model : (keys.includes('deepseek') ? 'deepseek' : keys[0]),
    historyN: (s.historyN === undefined || s.historyN === null || +s.historyN === 4) ? 10 : Math.max(0, Math.min(24, +s.historyN || 0)),
    smartSearch: s.smartSearch !== false && cfg.allowSearch !== false,
    deepThink: !!s.deepThink,
    autoCodeOn: s.autoCodeOn === true,
    amode: s.amode === 'ro' ? 'ro' : 'full',
    effort: ['off', 'low', 'mid', 'high', 'max'].includes(s.effort) ? s.effort : 'high',
    aplan: !!s.aplan,
    web: s.web === true,
    team: Array.isArray(s.team) ? s.team.filter((k) => keys.includes(k)) : null,
    custom: String(s.custom || '').slice(0, 600),
  };
  return out;
}

// عرض مخفّف لحالة المهمة (يرسل فقط ما لم يصل العميل بعد)
function view(job, q) {
  const a = job.a || {};
  const ih = Math.max(0, +q.ih || 0), af = Math.max(0, +q.af || 0), sh = Math.max(0, +q.sh || 0);
  const out = { ...a };
  out.items = (a.items || []).slice(ih); out.itemsFrom = ih;
  out.afiles = (a.afiles || []).slice(af); out.afilesFrom = af;
  out.sources = (a.sources || []).slice(sh).map(({ content, ...r }) => r); out.sourcesFrom = sh;
  return { ok: true, id: job.id, ver: job.ver || 0, status: job.status, hb: job.hb, a: out };
}

const handler = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!db.enabled()) return res.status(503).json({ error: 'no-db' });

  /* ── استئناف داخلي ── */
  if (req.method === 'POST') {
    const b0 = bodyOf(req);
    if (b0.action === 'continue') {
      const id = String(b0.id || '');
      if (!id || b0.token !== A.mac('job:' + id)) return res.status(403).json({ error: 'token' });
      res.writeHead(200, { 'Content-Type': 'application/x-ndjson', 'Cache-Control': 'no-store' });
      res.write(JSON.stringify({ ok: true }) + '\n');
      return drive(req, res, id);
    }
  }

  if (!A.check(req, res)) return;
  const u = A.userOf(req);
  if (req.method !== 'GET' && !RLs.sameOrigin(req, res)) return;
  if (!u) return res.status(503).json({ error: 'no-account' });
  const email = U.norm(u.email);
  if (U.isGuest(email)) return res.status(403).json({ error: 'سجّل الدخول بحساب لاستخدام الوكيل', code: 'guest' });

  if (req.method === 'GET') {
    const q = req.query || {};
    const id = String(q.id || '');
    // قناة الذاكرة: المهمة تعمل على نفس النسخة => ردّ فوري بلا أي أمر Redis
    const mm = id ? MEM.get(id) : null;
    if (mm && mm.email === email && Date.now() - mm.t < 12000 && mm.job.status === 'running') {
      mm.hit = Date.now();
      if (+q.ver === mm.ver) return res.status(200).json({ ok: true, same: true, m: 1 });
      const v = view(mm.job, q); v.ver = mm.ver; v.hb = Date.now(); v.m = 1;
      return res.status(200).json(v);
    }
    // استطلاع سريع: إن لم تتغير النسخة والمهمة حيّة نردّ «same» دون قراءة وثيقة المهمة (توفير كبير في عرض نطاق القاعدة)
    if (id && +q.ver >= 0) {
      const vs = await db.cmd('GET', G.jk(id) + ':v').catch(() => null);
      if (vs) { const [vv, st, hb, em] = String(vs).split('|'); if (+q.ver === +vv && st === 'running' && Date.now() - (+hb || 0) < G.STALE_MS && em === U.norm(email)) return res.status(200).json({ ok: true, same: true, ver: +vv, status: st }); }
    }
    const job = id ? await G.loadJob(id) : null;
    if (!job || (U.norm(job.email) !== email && !U.isAdmin(email))) return res.status(404).json({ error: 'not-found' });
    // مهمة جارية ميتة: أعد إطلاقها
    if (job.status === 'running' && Date.now() - (job.hb || 0) > G.STALE_MS) {
      const lock = await db.cmd('GET', G.jk(id) + ':lock');
      if (!lock) {
        if (await db.cmd('GET', G.jk(id) + ':cancel')) { await G.stopDead(job); return res.status(200).json(view(await G.loadJob(id), q)); }
        const k = await db.cmd('SET', G.jk(id) + ':kick', '1', 'NX', 'EX', 20);
        if (k) await G.kick(req, id);
      }
    }
    if (+q.ver === (job.ver || 0) && job.status === 'running') return res.status(200).json({ ok: true, same: true, ver: job.ver || 0, status: job.status });
    return res.status(200).json(view(job, q));
  }

  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  const b = bodyOf(req);

  if (b.action === 'cancel') {
    const id = String(b.id || '');
    const job = await G.loadJob(id);
    if (!job || (U.norm(job.email) !== email && !U.isAdmin(email))) return res.status(404).json({ error: 'not-found' });
    if (job.status !== 'running') return res.status(200).json({ ok: true, status: job.status });
    await db.cmd('SET', G.jk(id) + ':cancel', '1', 'EX', 600);
    { const mm = MEM.get(id); if (mm && mm.email === U.norm(job.email)) { try { mm.abort(); } catch { /* */ } } } // إيقاف فوري إن كانت المهمة على هذه النسخة
    // إن لم يكن لها استدعاء حي نختمها فورًا
    const lock = await db.cmd('GET', G.jk(id) + ':lock');
    if (!lock) { await G.stopDead(job); }
    await U.audit('job.cancel', email, { id, by: email });
    return res.status(200).json({ ok: true });
  }

  if (b.action === 'start') {
    const g = await U.gate(email, { count: true });
    if (!g.ok) return res.status(403).json({ error: g.error, code: g.code });
    const cfg = g.cfg || (await U.getCfg());
    { const tk = await U.tokenState(email, cfg); if (!tk.unlimited && tk.remaining <= 0) return res.status(403).json({ error: U.TOK_MSG, code: 'tokens' }); }
    const convoId = String(b.convoId || ''), aId = String(b.aId || '');
    if (!convoId || !aId) return res.status(400).json({ error: 'بيانات ناقصة' });
    const convo = await G.convoGet(email, convoId);
    const a = convo && convo.messages.find((m) => m.id === aId);
    const ai = convo ? convo.messages.indexOf(a) : -1;
    if (!a || ai < 1 || convo.messages[ai - 1].role !== 'user') return res.status(409).json({ error: 'sync' });
    // تحديد معدل بدء المهام: حماية من إغراق الوكيل (15 بداية في الدقيقة لكل مستخدم؛ المشرف مستثنى)
    { const rk = 'jrl:' + email + ':' + Math.floor(Date.now() / 60000), rc = Number(await db.cmd('INCR', rk).catch(() => 0)) || 0;
      if (rc === 1) db.cmd('EXPIRE', rk, 90).catch(() => {});
      if (rc > 15 && !U.isAdmin(email)) return res.status(429).json({ error: 'طلبات كثيرة خلال دقيقة؛ انتظر قليلًا ثم أعد المحاولة.', code: 'rate' }); }
    // حد المهام المتزامنة: نقفل البدء لثوانٍ حتى لا تتجاوز مهمتان متزامنتان الحد (فحص ثم بدء كان يسمح بسباق)
    const ulk = 'ustart:' + email; let ulGot = null;
    for (let i = 0; i < 8 && !ulGot; i++) { ulGot = await db.cmd('SET', ulk, '1', 'NX', 'EX', 8).catch(() => 'x'); if (!ulGot) await new Promise((r) => setTimeout(r, 150)); }
    if (!ulGot) return res.status(429).json({ error: 'طلب بدء مهمة آخر قيد المعالجة؛ أعد المحاولة بعد لحظة.', code: 'jobs' });
    const unlockStart = () => db.cmd('DEL', ulk).catch(() => {});
    const act = (await db.cmd('SMEMBERS', 'ujobs:' + email)) || [];
    let live = 0;
    if (act.length) {
      const js = (await db.pipe(act.map((x) => ['GET', G.jk(x)]))).map(db.parse);
      for (let i = 0; i < act.length; i++) { if (js[i] && js[i].status === 'running' && act[i] !== aId) live++; else if (!js[i] || js[i].status !== 'running') await db.cmd('SREM', 'ujobs:' + email, act[i]); }
    }
    if (live >= (cfg.maxJobs || 3) && !U.isAdmin(email)) { unlockStart(); return res.status(429).json({ error: `لديك ${live} مهام جارية؛ انتظر حتى تنتهي إحداها.`, code: 'jobs' }); }
    const list = await Mdl.publicList(cfg);
    if (U.isAdmin(email)) { const al = await Mdl.adminList(cfg); al.filter((m) => !m.builtin && m.status !== 'published').forEach((m) => list.push(m)); }
    const mb = {}; list.forEach((m) => { mb[m.key] = { key: m.key, id: m.key, label: m.name, agent: !!m.agent, skill: m.desc, builtin: !!m.builtin, ...(m.prov ? { prov: m.prov } : {}) }; });
    const pro = U.isPro(g.user, email);
    const webReq = !!(b.S && b.S.web === true), selK = String((b.S && b.S.model) || '');
    // وضع تطوير الويب (ملفات + تفكير + بحث، بلا طرفية ولا متصفح) متاح لكل المستخدمين على نموذج قادر على بروتوكول الملفات
    if (!pro && webReq && mb[selK] && mb[selK].agent) { /* مسموح: يبقى هذا النموذج وحده بقدرة الملفات */ }
    else if (!pro && mb[selK] && mb[selK].agent) { unlockStart(); return res.status(403).json({ error: 'نماذج الوكيل متاحة لمشتركي Pro فقط', code: 'pro' }); }
    if (!pro) Object.values(mb).forEach((m) => { if (!(webReq && m.key === selK)) m.agent = false; });   // نماذج الوكيل للمشتركين فقط (عدا وضع الويب)
    if (!Object.keys(mb).length) { unlockStart(); return res.status(503).json({ error: 'لا توجد نماذج متاحة حاليًا' }); }
    a.status = 'running'; a.jobId = aId; a.srv = 1;
    const job = { id: aId, email, convoId, aId, S: cleanS(b.S, cfg, Object.keys(mb)), mb, off: [], sid: convo.sid || convoId, clk: (() => { const d = (+b.now || 0) - Date.now(); return Math.abs(d) < 864e5 ? d : 0; })(), status: 'running', created: Date.now(), hb: Date.now(), ver: 0, hops: 0, a };
    await Promise.all([G.saveJob(job), G.saveSt(aId, {}), G.convoPut(email, convo), db.pipe([['SADD', 'jobs:active', aId], ['SADD', 'ujobs:' + email, aId], ['ZADD', 'jobs:all', Date.now(), aId], ['ZREMRANGEBYRANK', 'jobs:all', 0, -501]]), U.bumpUsage(email)]);
    unlockStart();
    await U.audit('job.start', email, { id: aId, model: job.S.model, deep: job.S.deepThink });
    res.writeHead(200, { 'Content-Type': 'application/x-ndjson', 'Cache-Control': 'no-store' });
    res.write(JSON.stringify({ ok: true, id: aId }) + '\n');
    return drive(req, res, aId);
  }

  return res.status(400).json({ error: 'action' });
};

// يشغّل المهمة في هذا الاستدعاء؛ إن لم تنتهِ يُطلق استدعاءً جديدًا يكمل
async function drive(req, res, id) {
  let r = 'done';
  try { r = await G.runJob(id); } catch (e) {
    try { const job = await G.loadJob(id); if (job && job.status === 'running') { job.a.status = 'error'; job.a.error = 'خطأ في الخادم: ' + (e && e.message); await G.finalizeJob(job, { messages: [] }, { text: '' }, job.a); } } catch { /* */ }
  }
  if (r === 'chain') { const ok = await G.kick(req, id); if (!ok) { /* سيعيد الاستعلام الدوري إطلاقه */ } }
  try { res.end(JSON.stringify({ end: r }) + '\n'); } catch { /* */ }
}

// أي خطأ قاعدة بيانات (حدّ خطة Upstash مثلًا) يصير 503 بعبارة واضحة بدل انهيار 500 صامت
const dbSafe = (h) => async (req, res) => {
  try { return await h(req, res); }
  catch (e) {
    const m = String((e && e.message) || e);
    if (/^db \d+|upstash|fetch failed|ECONN|ETIMEDOUT/i.test(m)) {
      console.error('db-unavailable:', m.slice(0, 160));
      if (!res.headersSent) return res.status(503).json({ error: 'قاعدة البيانات غير متاحة مؤقتًا (قد تكون بلغت حدّ خطتها). جرّب بعد قليل.', code: 'db' });
      try { res.end(); } catch { /* */ }
      return;
    }
    throw e;
  }
};
module.exports = dbSafe(handler);
