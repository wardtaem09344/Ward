// إنهاء تسجيل الدخول (مشترك بين Google وGitHub): القائمة المسموحة، القاعدة، الحظر، ثم الكوكي.
const A = require('../auth.js');
const U = require('./users.js');
const db = require('./db.js');

// يعيد { status, body } — وعند النجاح يفتح الجلسة على res
async function finish(res, { email, name, picture }) {
  email = String(email || '').toLowerCase();
  if (!email) return { status: 401, body: { error: 'تعذّر التحقق من الحساب' } };
  const allow = (process.env.ALLOWED_EMAILS || '').toLowerCase().split(',').map((x) => x.trim()).filter(Boolean);
  if (allow.length && !allow.includes(email)) return { status: 403, body: { error: 'هذا الحساب غير مصرّح له' } };
  if (db.enabled()) {
    const cfg = await U.getCfg();
    const ex = await U.getUser(email);
    if (!ex && cfg.signupOpen === false && !U.isAdmin(email)) return { status: 403, body: { error: 'التسجيل الجديد متوقف حاليًا' } };
    if (cfg.maintenance && !U.isAdmin(email)) return { status: 503, body: { error: cfg.maintenanceMsg } };
    const rec = await U.touchUser({ email, name, picture });
    if (rec.banned) return { status: 403, body: { error: 'تم إيقاف هذا الحساب' + (rec.note ? ' — ' + rec.note : '') } };
    U.audit('login', email, null);
  }
  const user = A.issue(res, { email, name, picture });
  user.admin = U.isAdmin(email);
  return { status: 200, body: { ok: true, user } };
}
module.exports = { finish };
