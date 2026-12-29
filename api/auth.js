// POST { credential }  → يتحقق من رمز Google ويفتح جلسة
// POST { logout:true } → يغلق الجلسة
// POST { guest:true }  → جلسة ضيف (بلا حساب) بحدود استخدام
// POST { register:true, email, password, name } → إنشاء حساب بالبريد وكلمة السر
// POST { login:true, email, password }          → دخول به (بريد المشرف يدخل حسابه الأصلي)
// POST { changePassword:true, current, next }   → تغيير كلمة السر
const A = require('../auth.js');
const RLs = require('../lib/rl.js');
const U = require('../lib/users.js');
const db = require('../lib/db.js');
const RL = require('../lib/rl.js');
const L = require('../lib/login.js');
const PW = require('../lib/pw.js');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST فقط' });
  if (!RLs.sameOrigin(req, res)) return;
  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = null; } }
  if (!b || typeof b !== 'object') return res.status(400).json({ error: 'جسم الطلب غير صالح' });

  if (b.logout) { A.setCookie(res, '', 0); return res.status(200).json({ ok: true }); }

  if (b.guest) {
    if (!A.enabled()) return res.status(200).json({ ok: true, local: true });
    const cur = A.userOf(req);
    const view = () => ({ name: 'ضيف', email: '', picture: '', admin: false, guest: true });
    if (cur && U.isGuest(cur.email)) return res.status(200).json({ ok: true, user: view() });
    const cfg = await U.getCfg();
    if (!U.guestOpen(cfg)) return res.status(403).json({ error: 'الدخول كضيف غير متاح حاليًا' });
    if (cfg.maintenance) return res.status(503).json({ error: cfg.maintenanceMsg });
    if (!(await RL.guard(req, res, 'guest:' + RL.ipOf(req), 10, 3600))) return;
    const email = U.newGuest(A.mac('guest-net:' + RL.ipOf(req)));
    A.issue(res, { name: 'ضيف', email, picture: '' });
    return res.status(200).json({ ok: true, user: view() });
  }

  if (b.register || b.login || b.changePassword) {
    try { return await (b.changePassword ? changePassword : withPassword)(req, res, b); }
    catch (e) { console.error('pw-auth', e && e.message); return res.status(503).json({ error: 'تعذّر الوصول لقاعدة البيانات، جرّب بعد قليل' }); }
  }

  const id = A.clientId();
  if (!id) return res.status(503).json({ error: 'تسجيل الدخول بجوجل غير مفعّل بعد' });
  if (!(await RL.guard(req, res, 'auth:' + RL.ipOf(req), 20, 300))) return;
  const cred = String(b.credential || '').slice(0, 4000);
  if (!cred) return res.status(400).json({ error: 'لا يوجد رمز' });

  try {
    const r = await fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(cred));
    if (!r.ok) return res.status(401).json({ error: 'رمز Google غير صالح' });
    const j = await r.json();
    const issOk = j.iss === 'accounts.google.com' || j.iss === 'https://accounts.google.com';
    if (j.aud !== id || !issOk || !(+j.exp * 1000 > Date.now()) || String(j.email_verified) !== 'true')
      return res.status(401).json({ error: 'تعذّر التحقق من الحساب' });
    const r2 = await L.finish(res, { email: j.email, name: j.name, picture: j.picture });
    return res.status(r2.status).json(r2.body);
  } catch (e) {
    return res.status(502).json({ error: 'تعذّر الاتصال بـ Google' });
  }
};

async function withPassword(req, res, b) {
  const fail = (code, error) => res.status(code).json({ error });
  const cfg = await U.getCfg();
  if (!A.enabled() || !PW.open(cfg)) return fail(403, 'الدخول بالبريد وكلمة السر غير متاح حاليًا');
  const ip = RL.ipOf(req);
  if (!(await RL.guard(req, res, 'pw-try:' + ip, 20, 300))) return;

  const email = PW.cleanEmail(b.email), password = String(b.password || '');
  if (!email) return fail(400, 'اكتب بريدًا إلكترونيًا صحيحًا');
  if (password.length > 128) return fail(400, 'كلمة السر أطول من اللازم');
  // بريد المشرف محجوز: لا يُسجَّل من الواجهة، ودخوله بكلمة السر يفتح حسابه الأصلي
  const owner = U.isAdmin(email);
  if (cfg.maintenance && !owner) return fail(503, cfg.maintenanceMsg);
  const id = owner ? email : PW.idOf(email);

  let name;
  if (b.register) {
    if (owner) return fail(409, 'هذا البريد محجوز؛ استخدم «تسجيل الدخول»');
    if (cfg.signupOpen === false) return fail(403, 'التسجيل الجديد متوقف حاليًا');
    if (password.length < 8) return fail(400, 'كلمة السر 8 أحرف على الأقل');
    if (password.toLowerCase() === email) return fail(400, 'لا تجعل كلمة السر هي البريد');
    const taken = 'يوجد حساب بهذا البريد؛ استخدم «تسجيل الدخول»';
    if ((await PW.get(id)) || (await U.getUser(id))) return fail(409, taken);
    // حد إنشاء الحسابات من الشبكة نفسها: يمنع تكرار الحسابات للحصول على رصيد جديد
    if (!(await RL.guard(req, res, 'pw-new-day:' + ip, 3, 86400)) || !(await RL.guard(req, res, 'pw-new-month:' + ip, 6, 30 * 86400))) return;
    name = String(b.name || '').replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, 40) || email.split('@')[0];
    if (!(await PW.create(id, password, name))) return fail(409, taken);
  } else {
    // حساب المشرف: محاولات أقل بكثير (5 كل ربع ساعة و20 يوميًا) لأنه يفتح لوحة التحكم
    if (owner) { if (!(await RL.guard(req, res, 'pw-adm:' + id, 5, 900)) || !(await RL.guard(req, res, 'pw-adm-day:' + id, 20, 86400))) return; }
    else if (!(await RL.guard(req, res, 'pw-acc:' + id, 10, 900))) return;
    const rec = owner ? await PW.adminRec(id) : await PW.get(id);
    if (!(await PW.verify(password, rec && rec.h))) {
      if (owner) await U.audit('admin.pw-fail', id, { ip });
      return fail(401, 'البريد أو كلمة السر غير صحيحة');
    }
    name = (owner && ((await U.getUser(id)) || {}).name) || rec.name;
  }
  const r = await L.finish(res, { email: id, name, picture: '' });
  return res.status(r.status).json(r.body);
}

async function changePassword(req, res, b) {
  const fail = (code, error) => res.status(code).json({ error });
  const me = A.userOf(req);
  if (!me) return fail(401, 'سجّل الدخول أولًا');
  const id = U.norm(me.email), owner = U.isAdmin(id);
  if (!owner && !id.endsWith(PW.SUFFIX)) return fail(400, 'هذا الحساب يدخل عبر Google أو GitHub');
  if (!(await RL.guard(req, res, 'pw-chg:' + id, 5, 900))) return;
  const rec = owner ? await PW.adminRec(id) : await PW.get(id);
  if (!rec) return fail(400, 'لا توجد كلمة سر لهذا الحساب');
  const current = String(b.current || '').slice(0, 128), next = String(b.next || '');
  if (!(await PW.verify(current, rec.h))) return fail(401, 'كلمة السر الحالية غير صحيحة');
  const min = owner ? 10 : 8;
  if (next.length < min || next.length > 128) return fail(400, `كلمة السر الجديدة ${min} أحرف على الأقل`);
  if (next === current) return fail(400, 'اختر كلمة سر مختلفة');
  await PW.set(id, next, rec.name);
  await U.audit('pw.change', id, null);
  return res.status(200).json({ ok: true });
}
