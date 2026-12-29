// لوحة التحكم: للمشرفين فقط (ADMINS_BUILTIN في lib/users.js + ADMIN_EMAILS). كل الطلبات POST {action,...}.
const A = require('../auth.js');
const RLs = require('../lib/rl.js');
const db = require('../lib/db.js');
const U = require('../lib/users.js');
const CV = require('../lib/convos.js');
const G = require('../lib/agent.js');
const Mdl = require('../lib/models.js');
const P = require('../lib/providers.js');
const CN = require('../lib/connect.js');
const PR = require('../lib/promote.js');
const KB = require('../lib/kb.js');
const MT = require('../lib/mtest.js');
const CP = require('../lib/codeparse.js');
const { ask, askRt, jsonOf } = require('../lib/ask.js');

const bodyOf = (req) => { let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = null; } } return b && typeof b === 'object' ? b : {}; };
const day = (off) => new Date(Date.now() - off * 864e5).toISOString().slice(0, 10).replace(/-/g, '');

async function jobRow(id) {
  const j = await G.loadJob(id);
  if (!j) return null;
  const a = j.a || {};
  return { id: j.id, email: j.email, convoId: j.convoId, status: j.status, created: j.created, hb: j.hb, end: j.end || 0, hops: j.hops || 0, model: j.S && j.S.model, deep: !!(j.S && j.S.deepThink),
    err: j.err || a.error || '', items: (a.items || []).length, files: (a.afiles || []).length, ans: (a.answer || '').length };
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!A.enabled()) return res.status(503).json({ error: 'فعّل تسجيل الدخول أولًا (GOOGLE_CLIENT_ID أو GITHUB_CLIENT_ID)' });
  const u = A.userOf(req);
  if (req.method !== 'GET' && !RLs.sameOrigin(req, res)) return;
  if (!u || !U.isAdmin(u.email)) return res.status(403).json({ error: 'غير مصرّح' });
  if (!db.enabled()) return res.status(503).json({ error: 'no-db', hint: 'اربط قاعدة Upstash Redis من Vercel → Storage' });
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST فقط' });
  const b = bodyOf(req), me = U.norm(u.email);
  const act = String(b.action || '');

  try {
    if (act === 'overview') {
      const users = await U.allUsers();
      const dayKeys = Array.from({ length: 14 }, (_, i) => day(13 - i));
      const [msgs, active, counts, log] = await Promise.all([
        db.pipe(dayKeys.map((d) => ['GET', 'stat:msgs:' + d])),
        db.cmd('SMEMBERS', 'jobs:active'),
        users.length ? db.pipe(users.map((x) => ['HLEN', CV.mk(x.email)])) : [],
        db.cmd('LRANGE', 'log', 0, 299),
      ]);
      const now = Date.now();
      const errs = (log || []).map(db.parse).filter((x) => x && /error/.test(x.type) && now - x.t < 864e5).length;
      return res.status(200).json({
        ok: true,
        users: users.length,
        banned: users.filter((x) => x.banned).length,
        new24: users.filter((x) => now - x.created < 864e5).length,
        active24: users.filter((x) => now - x.last < 864e5).length,
        active7: users.filter((x) => now - x.last < 7 * 864e5).length,
        convos: counts.reduce((s, x) => s + (+x || 0), 0),
        runningJobs: (active || []).length,
        errors24: errs,
        msgsToday: +msgs[msgs.length - 1] || 0,
        series: dayKeys.map((d, i) => ({ d, n: +msgs[i] || 0 })),
        admins: [...U.ADMINS_BUILTIN, ...(process.env.ADMIN_EMAILS || '').split(',').map((x) => x.trim()).filter(Boolean)],
      });
    }
    if (act === 'users') {
      const users = await U.allUsers();
      const k = day(0);
      const mk = new Date().toISOString().slice(0, 7).replace('-', '');
      const [cnt, use, cru] = users.length ? await Promise.all([db.pipe(users.map((x) => ['HLEN', CV.mk(x.email)])), db.pipe(users.map((x) => ['GET', 'use:' + x.email + ':' + k])), db.pipe(users.map((x) => ['GET', 'cr:' + x.email + ':' + mk]))]) : [[], [], []];
      return res.status(200).json({ ok: true, users: users.map((x, i) => ({ ...x, convos: +cnt[i] || 0, today: +use[i] || 0, crUsed: +cru[i] || 0, admin: U.isAdmin(x.email) })).sort((a, b) => b.last - a.last) });
    }
    if (act === 'grant') { // منح/سحب Pro بالبريد (حتى لمن لم يسجّل بعد)
      const email = U.norm(b.email);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'بريد غير صالح' });
      const u = await U.setPlan(email, b.plan === 'pro' ? 'pro' : 'free', b.days, b.minutes);
      await U.audit('admin.grant', me, { email, plan: u.plan, until: u.proUntil });
      return res.status(200).json({ ok: true, user: { email, plan: u.plan, proUntil: u.proUntil } });
    }
    if (act === 'user-update') {
      const email = U.norm(b.email);
      const x = await U.getUser(email);
      if (!x) return res.status(404).json({ error: 'المستخدم غير موجود' });
      if (U.isAdmin(email) && b.banned) return res.status(400).json({ error: 'لا يمكن حظر مشرف' });
      if ('banned' in b) x.banned = !!b.banned;
      if ('limit' in b) x.limit = Math.max(0, Math.min(100000, +b.limit || 0));
      if ('note' in b) x.note = String(b.note || '').slice(0, 200);
      if ('plan' in b) { const y = await U.setPlan(email, b.plan, b.days); x.plan = y.plan; x.proUntil = y.proUntil; }
      await U.saveUser(x);
      if (x.banned) { // أوقف مهامه الجارية
        const act2 = (await db.cmd('SMEMBERS', 'ujobs:' + email)) || [];
        for (const id of act2) await db.cmd('SET', G.jk(id) + ':cancel', '1', 'EX', 600);
      }
      await U.audit('admin.user-update', me, { email, banned: x.banned, limit: x.limit });
      return res.status(200).json({ ok: true, user: x });
    }
    if (act === 'user-credit') { // إضافة/خصم رصيد إضافي، أو ضبط رصيد شهري خاص بمستخدم (null = حسب خطته)
      const email = U.norm(b.email);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'بريد غير صالح' });
      let x = await U.getUser(email);
      if (!x) x = { email, name: '', picture: '', created: Date.now(), last: 0, logins: 0, banned: false, limit: 0, note: '', plan: 'free', chose: false };
      if ('add' in b) x.bonusCredits = Math.max(0, Math.min(1e7, Math.round((+x.bonusCredits || 0) + (+b.add || 0))));
      if ('monthly' in b) x.creditMonthly = b.monthly === null || b.monthly === '' ? null : Math.max(0, Math.min(1e7, Math.round(+b.monthly || 0)));
      await U.saveUser(x);
      await U.audit('admin.user-credit', me, { email, add: b.add, monthly: b.monthly });
      const st = await U.creditState(email, x);
      return res.status(200).json({ ok: true, bonus: x.bonusCredits || 0, monthly: st.monthly, used: st.used, remaining: st.remaining });
    }
    if (act === 'user-delete') {
      const email = U.norm(b.email);
      if (U.isAdmin(email)) return res.status(400).json({ error: 'لا يمكن حذف مشرف' });
      await CV.purge(email);
      await db.pipe([['DEL', 'p:' + email], ['DEL', 'u:' + email], ...(U.isAdmin(email) ? [] : [['DEL', 'pw:' + email]]), ['SREM', 'users', email]]);
      await U.audit('admin.user-delete', me, { email });
      return res.status(200).json({ ok: true });
    }
    if (act === 'user-convos') {
      const email = U.norm(b.email);
      const l = (await CV.list(email)).sort((a, c) => c.upd - a.upd);
      return res.status(200).json({ ok: true, convos: l });
    }
    if (act === 'convo-get') {
      const c = await CV.get(b.email, String(b.id || ''));
      if (!c) return res.status(404).json({ error: 'غير موجودة' });
      await U.audit('admin.view-convo', me, { email: U.norm(b.email), id: c.id });
      return res.status(200).json({ ok: true, convo: c });
    }
    if (act === 'convo-delete') {
      await CV.del(b.email, String(b.id || ''));
      await U.audit('admin.convo-delete', me, { email: U.norm(b.email), id: b.id });
      return res.status(200).json({ ok: true });
    }
    if (act === 'user-purge') {
      const n = await CV.purge(b.email);
      await U.audit('admin.user-purge', me, { email: U.norm(b.email), n });
      return res.status(200).json({ ok: true, n });
    }
    if (act === 'jobs') {
      const ids = (await db.cmd('ZREVRANGE', 'jobs:all', 0, 59)) || [];
      const rows = (await Promise.all(ids.map(jobRow))).filter(Boolean);
      return res.status(200).json({ ok: true, jobs: rows });
    }
    if (act === 'job-cancel') {
      const id = String(b.id || '');
      const j = await G.loadJob(id);
      if (!j) return res.status(404).json({ error: 'غير موجودة' });
      await db.cmd('SET', G.jk(id) + ':cancel', '1', 'EX', 600);
      if (j.status === 'running' && !(await db.cmd('GET', G.jk(id) + ':lock'))) await G.stopDead(j);
      await U.audit('admin.job-cancel', me, { id });
      return res.status(200).json({ ok: true });
    }

    /* ───────────── إدارة النماذج ───────────── */
    if (act === 'prov-list') return res.status(200).json({ ok: true, providers: await P.adminView() });
    if (act === 'prov-set') { await P.setProvider(String(b.id || ''), b); const r = await P.sync({ force: true, only: String(b.id || '') }); await U.audit('admin.prov-set', me, { id: b.id }); return res.status(200).json({ ok: true, ...r, providers: await P.adminView() }); }
    if (act === 'prov-sync') { const r = await P.sync({ force: true }); return res.status(200).json({ ok: true, ...r, providers: await P.adminView() }); }
    if (act === 'prov-add') { const id = await P.addCustom(b); await P.sync({ force: true, only: id }); await U.audit('admin.prov-add', me, { id }); return res.status(200).json({ ok: true, providers: await P.adminView() }); }
    if (act === 'prov-del') { await P.delCustom(String(b.id || '')); await U.audit('admin.prov-del', me, { id: b.id }); return res.status(200).json({ ok: true, providers: await P.adminView() }); }
    if (act === 'models') return res.status(200).json({ ok: true, models: await Mdl.adminList(await U.getCfg(true)) });

    if (act === 'model-save') { // إنشاء/تعديل نموذج مخصص
      const cfg = await U.getCfg(true);
      const f = b.model || {};
      const cl = (s, n) => String(s == null ? '' : s).trim().slice(0, n);
      const logo = /^(data:image\/(png|jpe?g|webp|svg\+xml);base64,|https:\/\/)/i.test(String(f.logo || '')) && String(f.logo).length < 140000 ? String(f.logo) : '';
      if (f.builtin) { // تخصيص نموذج مدمج
        const key = cl(f.key, 40);
        if (!Mdl.BUILTIN.some((x) => x.key === key)) return res.status(404).json({ error: 'نموذج غير معروف' });
        await Mdl.setOverride(key, { name: cl(f.name, 40) || undefined, version: cl(f.version, 20), desc: cl(f.desc, 200), agent: !!f.agent, logo: f.logo === '' ? '' : (logo || undefined), color: f.color });
        await U.audit('admin.model-builtin', me, { key });
        return res.status(200).json({ ok: true });
      }
      let rec = f.id ? await Mdl.getCustom(String(f.id)) : null;
      const isNew = !rec;
      if (isNew) rec = { id: Mdl.newId(), status: 'draft', created: Date.now(), rev: 0, kb: { sources: [], segs: [] }, conn: null };
      if (!cl(f.name, 40)) return res.status(400).json({ error: 'اسم النموذج مطلوب' });
      rec.name = cl(f.name, 40); rec.version = cl(f.version, 20); rec.desc = cl(f.desc, 200);
      rec.agent = !!f.agent; rec.color = /^#[0-9a-f]{6}$/i.test(f.color || '') ? f.color : (rec.color || '#7c5cff');
      if ('logo' in f) rec.logo = logo;
      if ('instructions' in f) rec.instructions = String(f.instructions || '').slice(0, 30000);
      const oldConn = rec.conn, oldAlts = rec.alts || [];
      if (f.conn) { try { rec.conn = CN.cleanConn(f.conn, Number.isInteger(f.connFromAlt) ? oldAlts[f.connFromAlt] : rec.conn); } catch (e) { return res.status(400).json({ error: e.message }); } }
      if (Array.isArray(f.alts)) {
        try { rec.alts = f.alts.slice(0, 12).map((c) => { const o = CN.cleanConn(c, c._p ? oldConn : (Number.isInteger(c._i) ? oldAlts[c._i] : null)); o.enabled = c.enabled !== false; return o; }); }
        catch (e) { return res.status(400).json({ error: 'اتصال احتياطي: ' + e.message }); }
      }
      if (!rec.conn) rec.conn = { type: 'aiseek', model: '' };
      if (rec.conn.type === 'aiseek') rec.conn.model = cl((f.conn && f.conn.model) || rec.conn.model, 200) || 'deepseek/deepseek-chat';
      if (rec.conn.type !== 'aiseek' && !rec.conn.model && rec.conn.type !== 'custom') return res.status(400).json({ error: 'اسم النموذج لدى المزوّد مطلوب (مثل gpt-4o)' });
      rec.rev = (rec.rev || 0) + 1;
      await Mdl.saveCustom(rec);
      await U.audit(isNew ? 'admin.model-create' : 'admin.model-edit', me, { id: rec.id, name: rec.name });
      // ترقية فورية: اتصال احتياطي جديد يعمل وأسرع وأقوى ومختلف عن الأساسي يصير الأساسي
      let promo = null;
      try {
        const before = PR.sigsOf([oldConn, ...oldAlts]), fresh = new Set((rec.alts || []).filter((c) => c.enabled !== false).map(PR.sig).filter((x) => x && !before.has(x)));
        if (fresh.size && (await U.getCfg()).autoPromote !== false) promo = await PR.maybePromote(rec.id, fresh);
      } catch { /* الحفظ نجح؛ الترقية اختيارية */ }
      return res.status(200).json({ ok: true, id: rec.id, needsTest: !(promo && promo.promoted), promo });
    }

    if (act === 'model-reset') { // استعادة هوية نموذج مدمج
      const key = String(b.key || '');
      if (!Mdl.BUILTIN.some((x) => x.key === key)) return res.status(404).json({ error: 'نموذج غير معروف' });
      await db.cmd('HDEL', 'mdlo', key); Mdl.invalidate();
      return res.status(200).json({ ok: true });
    }

    if (act === 'model-delete') {
      const rec = await Mdl.getCustom(String(b.id || ''));
      if (!rec) return res.status(404).json({ error: 'غير موجود' });
      await KB.wipe(rec).catch(() => {});
      await Mdl.delCustom(rec.id);
      await U.audit('admin.model-delete', me, { id: rec.id, name: rec.name });
      return res.status(200).json({ ok: true });
    }

    if (act === 'model-publish') {
      const id = String(b.id || '');
      if (!Mdl.BUILTIN.some((x) => x.key === id)) {
        const rec = await Mdl.getCustom(id);
        if (!rec) return res.status(404).json({ error: 'غير موجود' });
        if (b.publish) {
          const fine = rec.tests && rec.tests.ok && rec.tests.rev === (rec.rev || 0);
          if (!fine) return res.status(409).json({ error: 'يجب أن ينجح فحص النموذج بعد آخر تعديل قبل النشر', code: 'untested' });
          rec.status = 'published'; rec.pubAt = Date.now();
        } else rec.status = 'draft';
        await Mdl.saveCustom(rec);
      } else { // مدمج: النشر = إلغاء التعطيل
        const cfg = await U.getCfg(true);
        const off = new Set(cfg.disabledModels);
        if (b.publish) off.delete(id); else off.add(id);
        await U.saveCfg({ disabledModels: [...off] });
      }
      await U.audit(b.publish ? 'admin.model-publish' : 'admin.model-unpublish', me, { id });
      return res.status(200).json({ ok: true });
    }

    if (act === 'model-test') { // بث تقدّم الفحص
      const id = String(b.id || '');
      res.writeHead(200, { 'Content-Type': 'application/x-ndjson', 'Cache-Control': 'no-store' });
      const w = (o) => { try { res.write(JSON.stringify(o) + '\n'); } catch { /* */ } };
      try {
        const t = await MT.run(id, w);
        // نموذج منشور فشل فحصه بعد تعديل: يُرجَع إلى مسودة تلقائيًا
        const rec = await Mdl.getCustom(id);
        if (rec && rec.status === 'published' && !t.ok) { rec.status = 'draft'; await Mdl.saveCustom(rec); w({ unpublished: true }); }
        await U.audit('admin.model-test', me, { id, ok: t.ok });
        w({ end: true, tests: t });
      } catch (e) { w({ end: true, error: e.message }); }
      return res.end();
    }

    if (act === 'conn-test') { // اختبار اتصال قبل الحفظ
      let conn;
      const prevRec = b.id ? await Mdl.getCustom(String(b.id)) : null;
      const prevC = prevRec ? (Number.isInteger(b.alt) ? (prevRec.alts || [])[b.alt] : prevRec.conn) : null;
      try { conn = CN.cleanConn(b.conn, prevC); } catch (e) { return res.status(400).json({ error: e.message }); }
      if (conn.type === 'aiseek') conn.model = String((b.conn && b.conn.model) || 'deepseek/deepseek-chat');
      try {
        const r = await askRt({ key: 'x', upstream: conn.model, conn }, 'قل مرحبا بكلمة واحدة فقط.', { ms: 30000 });
        return res.status(200).json({ ok: true, ms: r.ms, sample: r.text.slice(0, 80) });
      } catch (e) { return res.status(200).json({ ok: false, error: e.message }); }
    }

    if (act === 'conn-assist') { // يحلّل أي كود اتصال (حتى عدة أكواد معًا) إلى اتصالات جاهزة
      const raw = String(b.text || '').slice(0, 60000);
      if (raw.trim().length < 8) return res.status(400).json({ error: 'الصق نص الاتصال أولًا' });
      const out = CP.parse(raw);
      if (!out.length) return res.status(200).json({ ok: false, error: 'لم أجد رابط اتصال (https) في النص. الصق أمر curl أو كود fetch/Python أو رابط الواجهة.' });
      const conns = out.map((x) => x.conn);
      // اقتراح الاسم والوصف: اختياري ولا يعطّل الإضافة
      let sg = { name: '', version: '', desc: '' };
      try {
        const r = await ask(`من نص اتصال بنموذج ذكاء اصطناعي، اقترح اسمًا قصيرًا مخترعًا بلا ذكر اسم الشركة، وإصدارًا (مثل 1.0)، ووصفًا من 6 كلمات بالعربية. JSON فقط: {"name":"","version":"","desc":""}\nالرابط: ${conns[0].url}\nالنموذج: ${conns[0].model}`, 'deepseek', { ms: 12000 });
        const j = jsonOf(r.text); if (j) sg = { name: String(j.name || '').slice(0, 40), version: String(j.version || '').slice(0, 20), desc: String(j.desc || '').slice(0, 120) };
      } catch { /* بدون اقتراح */ }
      return res.status(200).json({ ok: true, conns, conn: conns[0], notes: out.map((x) => x.notes), hosts: out.map((x) => x.host), suggest: sg });
    }

    if (act === 'model-chat') { // وكيل داخل لوحة النماذج: يستلم الاتصال/الطلب ويربطه بنموذج
      const text = String(b.text || '').slice(0, 60000);
      if (text.trim().length < 2) return res.status(400).json({ error: 'اكتب رسالة' });
      res.writeHead(200, { 'Content-Type': 'application/x-ndjson', 'Cache-Control': 'no-store' });
      const w = (o) => { try { res.write(JSON.stringify(o) + '\n'); } catch { /* */ } };
      try {
        const cfg = await U.getCfg(true);
        const list = await Mdl.adminList(cfg);
        const parsed = CP.parse(text);
        const textOnly = text.replace(/https?:\/\/\S+/g, ' ').slice(0, 1500);
        // 1) نفهم قصد المشرف
        let plan = null;
        try {
          const r = await ask(`أنت وكيل إدارة نماذج داخل لوحة تحكم. النماذج الحالية (key | الاسم | مدمج؟):\n${list.map((m) => `${m.key} | ${m.name} ${m.version || ''} | ${m.builtin ? 'مدمج' : 'مخصص'}`).join('\n')}\n\nرسالة المشرف:\n"""${textOnly}"""\nعدد الاتصالات الملصوقة: ${parsed.length}\n\nقرّر وأعد JSON فقط:\n{"intent":"add|attach|replace|chat","target":"key النموذج المخصص المقصود إن وُجد وإلا فارغ","name":"اسم مقترح إن كان جديدًا","version":"","desc":"","agent":false,"reply":"ردّ قصير بالعربية"}\nالقواعد: add = نموذج جديد، attach = إضافة الاتصال كاحتياطي لنموذج موجود (المدمج لا يُعدَّل)، replace = استبدال اتصاله الأساسي، chat = لا اتصال والرسالة سؤال/طلب عادي. إن لم يذكر اسم نموذج موجود فالأرجح add.`, 'deepseek', { ms: 25000 });
          plan = jsonOf(r.text);
        } catch { /* نكمل بالقواعد */ }
        plan = plan || {};
        let intent = ['add', 'attach', 'replace', 'chat'].includes(plan.intent) ? plan.intent : (parsed.length ? 'add' : 'chat');
        if (!['add', 'attach', 'replace', 'chat'].includes(plan.intent) && parsed.length) { // قواعد احتياطية إن تعذّر فهم الذكاء الاصطناعي
          const named = list.find((m) => !m.builtin && textOnly.toLowerCase().includes(String(m.name).toLowerCase()));
          if (named && /استبدل|بدّل|بدل|replace/i.test(textOnly)) { intent = 'replace'; plan.target = named.key; }
          else if (named && /اربط|ربط|احتياط|أضف.*(إلى|الى|ل)|backup|attach/i.test(textOnly)) { intent = 'attach'; plan.target = named.key; }
        }
        if (!parsed.length && intent !== 'chat') intent = 'chat';
        let target = null;
        const tq = String(plan.target || '').toLowerCase();
        if (tq) target = list.find((m) => !m.builtin && (m.key.toLowerCase() === tq || String(m.name).toLowerCase() === tq));
        if (!target && (intent === 'attach' || intent === 'replace')) target = list.find((m) => !m.builtin && text.toLowerCase().includes(String(m.name).toLowerCase()));
        if ((intent === 'attach' || intent === 'replace') && !target) intent = 'add';
        if (intent === 'chat') {
          const r = await ask(`أنت وكيل لوحة تحكم النماذج. أجب بإيجاز بالعربية. تستطيع: إضافة نموذج من أي كود اتصال (curl/fetch/Python)، ربط اتصال احتياطي بنموذج موجود (يُستبدل تلقائيًا عند الحجب)، فحص النماذج، تقويتها بالملفات والروابط من زر «تقوية». سؤال المشرف: ${textOnly}`, 'deepseek', { ms: 30000 }).catch(() => null);
          w({ end: true, reply: (r && r.text) || String(plan.reply || 'الصق كود الاتصال وسأضيفه.') });
          return res.end();
        }
        w({ say: `حلّلت ${parsed.length} اتصال${parsed.length > 1 ? 'ات' : ''}: ${parsed.map((x) => x.host).join('، ')}` });
        let id, name;
        if (intent === 'add') {
          name = String(plan.name || '').trim().slice(0, 40) || ('نموذج ' + (list.filter((m) => !m.builtin).length + 1));
          const rec = { id: Mdl.newId(), status: 'draft', created: Date.now(), rev: 1, kb: { sources: [], segs: [] }, name, version: String(plan.version || '1.0').slice(0, 20), desc: String(plan.desc || '').slice(0, 200), agent: !!plan.agent, color: '', instructions: '' };
          try { rec.conn = CN.cleanConn(parsed[0].conn, null); rec.alts = parsed.slice(1).map((x) => ({ ...CN.cleanConn(x.conn, null), enabled: true })); } catch (e) { w({ end: true, reply: 'تعذّر قبول الاتصال: ' + e.message }); return res.end(); }
          await Mdl.saveCustom(rec); id = rec.id;
          await U.audit('admin.model-create', me, { id, name, via: 'chat' });
          w({ say: `أنشأت المسودة «${name}» بـ ${1 + rec.alts.length} اتصال${rec.alts.length ? ' (الأول أساسي والبقية احتياطية)' : ''}` });
        } else {
          const rec = await Mdl.getCustom(target.key); id = rec.id; name = rec.name;
          try {
            const cs = parsed.map((x) => ({ ...CN.cleanConn(x.conn, null), enabled: true }));
            if (intent === 'replace') { rec.conn = cs[0]; rec.alts = (rec.alts || []).concat(cs.slice(1)); } else rec.alts = (rec.alts || []).concat(cs).slice(0, 12);
          } catch (e) { w({ end: true, reply: 'تعذّر قبول الاتصال: ' + e.message }); return res.end(); }
          rec.rev = (rec.rev || 0) + 1; await Mdl.saveCustom(rec);
          await U.audit('admin.model-attach', me, { id, name, intent });
          w({ say: intent === 'replace' ? `استبدلت الاتصال الأساسي لـ «${name}»` : `أضفت ${parsed.length} اتصال احتياطي إلى «${name}»` });
          if (intent !== 'replace') { try { if ((await U.getCfg()).autoPromote !== false) { w({ say: 'أقارن سرعة وقوة الاتصال الجديد بالأساسي…' }); const pr = await PR.maybePromote(id, PR.sigsOf(parsed.map((x) => CN.cleanConn(x.conn, null)))); w({ say: pr.promoted ? `رقّيت الاتصال الجديد ليكون الأساسي (أسرع وأقوى: ${pr.to.ms}ms، ${pr.to.score}/4)` : (pr.tested.length ? 'الاتصال الجديد بقي احتياطيًا (ليس أسرع وأقوى من الأساسي)' : 'لا اتصال جديد يستحق الترقية') }); } } catch { /* */ } }
        }
        // 2) فحص تلقائي
        w({ say: 'أفحص الاتصال…' });
        const t = await MT.run(id, (m) => { if (m.status && m.status !== 'running') w({ step: m }); });
        const bad = (t.results || []).filter((x) => !x.ok);
        const hard = bad.filter((x) => x.must);
        w({ end: true, id, name, tests: t, reply: hard.length ? `أضفته لكن الفحص فشل: ${hard.map((x) => x.label + ' — ' + x.info).join(' | ')}. راجع الاتصال أو الصق كودًا آخر.` : `تم. «${name}» يعمل${bad.length ? ' (مع ملاحظات غير مانعة)' : ''}. اضغط «نشر» ليظهر للمستخدمين، أو «تقوية» لإضافة ملفاته.` });
      } catch (e) { w({ end: true, reply: 'حدث خطأ: ' + String(e.message || e).slice(0, 200) }); }
      return res.end();
    }

    /* ───────────── التقوية (قاعدة المعرفة) ───────────── */
    if (act === 'kb-add' || act === 'kb-continue') {
      const rec = await Mdl.getCustom(String(b.id || ''));
      if (!rec) return res.status(404).json({ error: 'النموذج غير موجود' });
      rec.kb = rec.kb || { sources: [], segs: [] };
      if (act === 'kb-add' && b.type === 'docs') {
        const docs = Array.isArray(b.docs) ? b.docs.slice(0, 400) : [];
        const tot = docs.reduce((n, d) => n + String((d && d.text) || '').length, 0);
        if (tot > 3.5e6) return res.status(413).json({ error: 'الدفعة كبيرة (قسّمها)' });
        let src;
        try { src = await KB.addDocs(rec, 'file', String(b.name || 'ملفات'), docs, String(b.src || '')); } catch (e) { return res.status(400).json({ error: e.message }); }
        await Mdl.saveCustom(rec); await U.audit('admin.kb-add', me, { id: rec.id, type: 'docs', n: docs.length });
        return res.status(200).json({ ok: true, src: src.id, kb: Mdl.kbPublic(rec) });
      }
      if (act === 'kb-add' && (b.type === 'text' || b.type === 'file')) {
        const text = String(b.text || '');
        if (text.trim().length < 5) return res.status(400).json({ error: 'النص فارغ' });
        if (text.length > 3.5e6) return res.status(413).json({ error: 'الملف كبير (الحد 3.5 ميغابايت للملف الواحد؛ قسّمه)' });
        try { await KB.addDirect(rec, b.type, String(b.name || (b.type === 'text' ? 'نص تعليمات' : 'ملف')).slice(0, 120), text); } catch (e) { return res.status(400).json({ error: e.message }); }
        rec.rev = (rec.rev || 0) + 1; await Mdl.saveCustom(rec); await U.audit('admin.kb-add', me, { id: rec.id, type: b.type });
        return res.status(200).json({ ok: true, needsTest: true, kb: Mdl.kbPublic(rec) });
      }
      let srcId = String(b.src || '');
      if (act === 'kb-add') {
        const u2 = String(b.url || '').trim();
        if (!/^https?:\/\//i.test(u2)) return res.status(400).json({ error: 'أدخل رابطًا صحيحًا (https://…)' });
        try { srcId = KB.newUrlSource(rec, u2, b.name).id; } catch (e) { return res.status(400).json({ error: e.message }); }
        await Mdl.saveCustom(rec);
      }
      res.writeHead(200, { 'Content-Type': 'application/x-ndjson', 'Cache-Control': 'no-store' });
      const w = (o) => { try { res.write(JSON.stringify(o) + '\n'); } catch { /* */ } };
      w({ src: srcId });
      const st = await KB.ingest(rec.id, srcId, Date.now() + 255000, w);
      const fresh = await Mdl.getCustom(rec.id);
      if (fresh) { fresh.rev = (fresh.rev || 0) + 1; await Mdl.saveCustom(fresh); }
      await U.audit('admin.kb-ingest', me, { id: rec.id, src: srcId, status: st });
      w({ end: true, status: st, kb: Mdl.kbPublic(fresh), needsTest: true });
      return res.end();
    }
    if (act === 'kb-remove') {
      const rec = await Mdl.getCustom(String(b.id || ''));
      if (!rec) return res.status(404).json({ error: 'غير موجود' });
      await KB.removeSource(rec, String(b.src || '')); rec.rev = (rec.rev || 0) + 1; await Mdl.saveCustom(rec);
      return res.status(200).json({ ok: true, kb: Mdl.kbPublic(rec), needsTest: true });
    }
    if (act === 'kb-search') {
      const rec = await Mdl.getCustom(String(b.id || ''));
      if (!rec) return res.status(404).json({ error: 'غير موجود' });
      const hits = await KB.retrieve(rec, String(b.q || ''), 5);
      return res.status(200).json({ ok: true, hits: hits.map((h) => ({ doc: h.doc, score: Math.round(h.score * 100) / 100, text: h.text.slice(0, 500) })) });
    }

    /* ───────────── الإعلان المنبثق بالذكاء الاصطناعي ───────────── */
    if (act === 'popup-ai') {
      const idea = String(b.idea || '').trim().slice(0, 800);
      if (idea.length < 4) return res.status(400).json({ error: 'اكتب فكرة الإعلان أولًا' });
      const r = await ask(`أنت كاتب إعلانات داخل تطبيق دردشة ذكاء اصطناعي، تكتب نوافذ إطلاق قصيرة تظهر عند فتح الموقع (مثل نافذة «دردشة مؤقتة» في ChatGPT).
أسلوبك: عربية فصحى مبسطة، عنوان قصير جدًا من 2 إلى 5 كلمات، نص من جملتين أو ثلاث (حتى 220 حرفًا) يشرح الفائدة بوضوح وهدوء دون مبالغة ودون رموز تعبيرية ودون علامات تعجب، وزر من كلمة أو كلمتين.
أمثلة جيدة:
{"title":"دردشة مؤقتة","body":"لن تظهر هذه الدردشة في السجل. يمكنك اختيار ما إذا كان التطبيق سيستخدم الذاكرة والملفات لتخصيص الردود.","button":"المتابعة","art":"chat-check","c1":"#3a3d46"}
{"title":"نموذج جديد: زيفير 3.5","body":"أسرع في الردود وأخف في الاستهلاك، مناسب للأسئلة اليومية والبحث السريع والتفكير.","button":"جرّبه الآن","art":"spark","c1":"#2f4f6f"}
اختر art من: ${U.ART_IDS.join('، ')} بما يناسب الفكرة، ولونًا واحدًا صلبًا هادئًا داكنًا c1 (hex) بلا أي تدرّج ولا ألوان صارخة.
أعد JSON فقط بالمفاتيح: title, body, button, art, c1.
فكرة المشرف: ${idea}`, 'deepseek', { ms: 40000 });
      const j = jsonOf(r.text);
      if (!j || !j.title) return res.status(502).json({ error: 'تعذّر توليد الإعلان، أعد المحاولة' });
      return res.status(200).json({ ok: true, popup: { title: j.title, body: j.body, button: j.button, art: j.art, c1: j.c1, c2: j.c2 } });
    }

    // ربط الترمنال: يلصق المشرف رسالة بيانات البوابة فتُحلَّل وتُحفظ وتُختبر مباشرة (لا يُعاد التوكن ولا الـ PIN إلى المتصفح)
    if (act === 'gw-get' || act === 'gw-set' || act === 'gw-test') {
      const db = require('../lib/db.js'), gwCfg = require('../lib/gw-config.js');
      const mask = (t) => (t ? '••••' + String(t).slice(-4) : '');
      const state = async () => { const c = await db.jget('gw:cfg').catch(() => null); const live = c && c.url && Number(c.t || 0) > Number(gwCfg.since || 0); return { url: live ? c.url : gwCfg.url, token: mask(live ? c.token : gwCfg.token), pin: live ? '••••' : '', t: live ? c.t : gwCfg.since, source: live ? 'admin' : 'file' }; };
      const test = async (url, tok, pin) => {
        const t0 = Date.now();
        try {
          const r = await fetch(String(url).replace(/\/+$/, '') + '/api/v1/tools', { headers: { Authorization: 'Bearer ' + tok, 'X-PIN': pin }, signal: AbortSignal.timeout(12000) });
          const j = await r.json().catch(() => null); const n = j && (Array.isArray(j.tools) ? j.tools.length : Array.isArray(j) ? j.length : 0);
          return r.ok ? { ok: true, ms: Date.now() - t0, tools: n || 0 } : { ok: false, ms: Date.now() - t0, error: r.status === 401 ? 'رُفضت بيانات الدخول (Token/PIN غير صحيحين)' : 'ردّ السيرفر بحالة ' + r.status };
        } catch { return { ok: false, ms: Date.now() - t0, error: 'تعذّر الوصول للسيرفر: الرابط تغيّر أو السيرفر مطفأ' }; }
      };
      if (act === 'gw-get') return res.status(200).json({ ok: true, ...(await state()) });
      if (act === 'gw-test') { const c = await db.jget('gw:cfg').catch(() => null); const live = c && c.url && Number(c.t || 0) > Number(gwCfg.since || 0); return res.status(200).json({ ok: true, ...(await test(live ? c.url : (process.env.GW_URL || gwCfg.url), live ? c.token : (process.env.GW_TOKEN || gwCfg.token), live ? c.pin : (process.env.GW_PIN || gwCfg.pin))) }); }
      const text = String(b.text || '').slice(0, 6000);
      const um = /(?:Base URL|الرابط|🌐)\s*:?\s*(https?:\/\/[^\s"'<>]+)/i.exec(text) || /(https:\/\/[^\s"'<>]+)/i.exec(text);
      const tm = /Bearer\s+([A-Za-z0-9._\-]{16,})/i.exec(text) || /Token\s*:\s*([A-Za-z0-9._\-]{16,})/i.exec(text);
      const pm = /X-PIN\s*:\s*(\d{3,12})/i.exec(text) || /PIN\s*:\s*(\d{3,12})/i.exec(text);
      let url; try { url = new URL(um ? um[1] : ''); } catch { return res.status(400).json({ error: 'لم أجد رابط https في الرسالة' }); }
      if (url.protocol !== 'https:') return res.status(400).json({ error: 'الرابط يجب أن يكون https' });
      if (!tm) return res.status(400).json({ error: 'لم أجد Token في الرسالة (سطر Authorization: Bearer … أو Token: …)' });
      if (!pm) return res.status(400).json({ error: 'لم أجد PIN في الرسالة (سطر X-PIN: … أو PIN: …)' });
      const rec = { url: url.origin, token: tm[1], pin: pm[1], t: Date.now(), by: me };
      const tr = await test(rec.url, rec.token, rec.pin);
      await db.jset('gw:cfg', rec, 90 * 86400);
      await db.cmd('DEL', 'gw:url').catch(() => {});
      return res.status(200).json({ ok: true, saved: true, test: tr, ...(await state()) });
    }
    if (act === 'cfg') return res.status(200).json({ ok: true, cfg: await U.getCfg(true) });
    if (act === 'cfg-set') {
      const cfg = await U.saveCfg(b.cfg || {});
      await U.audit('admin.cfg', me, b.cfg || null);
      return res.status(200).json({ ok: true, cfg });
    }
    if (act === 'log') {
      const l = ((await db.cmd('LRANGE', 'log', 0, 249)) || []).map(db.parse).filter(Boolean);
      return res.status(200).json({ ok: true, log: l });
    }
    if (act === 'log-clear') { await db.cmd('DEL', 'log'); await U.audit('admin.log-clear', me, null); return res.status(200).json({ ok: true }); }
    if (act === 'export') {
      const users = await U.allUsers();
      return res.status(200).json({ ok: true, exportedAt: Date.now(), users, cfg: await U.getCfg(true) });
    }
  } catch (e) {
    return res.status(500).json({ error: 'خطأ: ' + (e && e.message) });
  }
  return res.status(400).json({ error: 'action' });
};
