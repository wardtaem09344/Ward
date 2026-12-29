// مزامنة الحساب: المحادثات والتفضيلات محفوظة على الخادم لتظهر من أي جهاز.
// GET            → {convos:[meta], deleted:[ids], prefs}
// GET ?id=X      → {convo}
// POST {action:'put', convo} | {action:'del', id} | {action:'prefs', prefs} | {action:'purge'} | {action:'delete-account'}
const A = require('../auth.js');
const RLs = require('../lib/rl.js');
const db = require('../lib/db.js');
const U = require('../lib/users.js');
const CV = require('../lib/convos.js');
const G = require('../lib/agent.js');
const LB = require('../lib/library.js');

const bodyOf = (req) => { let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = null; } } return b && typeof b === 'object' ? b : {}; };
const MAX_CONVOS = 300;

const handler = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!db.enabled()) return res.status(503).json({ error: 'no-db' });
  if (!A.check(req, res)) return;
  const u = A.userOf(req);
  if (req.method !== 'GET' && !RLs.sameOrigin(req, res)) return;
  if (!u) return res.status(503).json({ error: 'no-account' });
  const email = U.norm(u.email);
  if (U.isGuest(email)) return res.status(403).json({ error: 'سجّل الدخول بحساب لحفظ المحادثات', code: 'guest' });
  const g = await U.gate(email);
  if (!g.ok) return res.status(403).json({ error: g.error, code: g.code });

  if (req.method === 'GET') {
    const q = req.query || {};
    if (q.lib) {
      if (q.id) { const it = await LB.get(email, String(q.id)); return it ? res.status(200).json({ ok: true, item: it }) : res.status(404).json({ error: 'not-found' }); }
      return res.status(200).json({ ok: true, items: await LB.list(email) });
    }
    if (q.id) {
      const c = await CV.get(email, String(q.id));
      if (!c) return res.status(404).json({ error: 'not-found' });
      return res.status(200).json({ ok: true, convo: c });
    }
    const [metas, deleted, prefs] = await Promise.all([CV.list(email), CV.deleted(email), db.jget('p:' + email)]);
    return res.status(200).json({ ok: true, convos: metas, deleted, prefs: prefs || null });
  }
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  const b = bodyOf(req);

  if (b.action === 'put') {
    const c = b.convo;
    if (!c || typeof c !== 'object' || !c.id || !Array.isArray(c.messages)) return res.status(400).json({ error: 'محادثة غير صالحة' });
    if (JSON.stringify(c).length > 3.5e6) return res.status(413).json({ error: 'المحادثة كبيرة جدًا' });
    if (await CV.isDeleted(email, c.id)) return res.status(200).json({ ok: true, deleted: true });
    const old = await CV.get(email, c.id);
    if (!old) { const n = (await db.cmd('HLEN', CV.mk(email))) || 0; if (n >= MAX_CONVOS) return res.status(429).json({ error: 'بلغت الحد الأقصى للمحادثات المخزّنة' }); }
    // لا نسمح لنسخة قديمة بإرجاع رسالة مكتملة إلى «جارية»، ونأخذ حالة المهام الجارية من الخادم
    const prev = new Map(((old && old.messages) || []).map((m) => [m.id, m]));
    for (let i = 0; i < c.messages.length; i++) {
      const m = c.messages[i];
      if (m.role !== 'assistant' || m.status !== 'running' || !m.id) continue;
      const p = prev.get(m.id);
      if (p && p.status !== 'running') { c.messages[i] = p; continue; }
      if (m.jobId) { const j = await G.loadJob(m.jobId); if (j && j.a) c.messages[i] = { ...j.a, jobId: m.jobId, sources: (j.a.sources || []).map(({ content, ...r }) => r) }; }
    }
    c.upd = Math.min(+c.upd || Date.now(), Date.now() + 60000);
    await CV.put(email, c);
    return res.status(200).json({ ok: true, upd: c.upd });
  }
  if (b.action === 'lib-put') {
    const r = await LB.put(email, b.item || {});
    return res.status(r.error ? 400 : 200).json(r);
  }
  if (b.action === 'lib-del') { await LB.del(email, String(b.id || '')); return res.status(200).json({ ok: true }); }
  if (b.action === 'del') {
    const id = String(b.id || '');
    if (!id) return res.status(400).json({ error: 'id' });
    const old = await CV.get(email, id);
    if (old) for (const m of old.messages) if (m.jobId && m.status === 'running') await db.cmd('SET', G.jk(m.jobId) + ':cancel', '1', 'EX', 600);
    await CV.del(email, id);
    return res.status(200).json({ ok: true });
  }
  if (b.action === 'plan-choose') { // اختيار الباقة عند أول دخول (مرة واحدة)
    const rec = (await U.getUser(email)) || { email };
    rec.chose = true; if (b.tier === 'pro') rec.proAsked = Date.now();
    await U.saveUser(rec);
    return res.status(200).json({ ok: true });
  }
  if (b.action === 'prefs') {
    const p = b.prefs && typeof b.prefs === 'object' ? b.prefs : {};
    const clean = { ...p }; delete clean.proxyKey; delete clean.proxyBase;
    if (JSON.stringify(clean).length > 20000) return res.status(413).json({ error: 'كبير' });
    await db.jset('p:' + email, clean);
    return res.status(200).json({ ok: true });
  }
  if (b.action === 'purge') {
    const n = await CV.purge(email);
    await LB.purge(email);
    await U.audit('user.purge', email, { n });
    return res.status(200).json({ ok: true, n });
  }
  if (b.action === 'delete-account') {
    await CV.purge(email);
    await LB.purge(email);
    await db.pipe([['DEL', 'p:' + email], ['DEL', 'u:' + email], ...(U.isAdmin(email) ? [] : [['DEL', 'pw:' + email]]), ['SREM', 'users', email]]);
    await U.audit('user.delete', email, null);
    A.setCookie(res, '', 0);
    return res.status(200).json({ ok: true });
  }
  return res.status(400).json({ error: 'action' });
};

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
