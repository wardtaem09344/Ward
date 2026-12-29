// حسابات البريد وكلمة السر.
// الموقع لا يرسل رسائل تأكيد، فالبريد هنا غير مُثبت: لذلك هوية الحساب «البريد.pw.local»
// منفصلة عن حساب Google/GitHub لنفس البريد، ولا يمكنها أن تطابق مشرفًا أو تستولي على حساب موثّق.
const crypto = require('crypto');
const db = require('./db.js');

const SUFFIX = '.pw.local';
const idOf = (email) => email + SUFFIX;
const EMAIL = /^[a-z0-9._%+-]{1,64}@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/;
function cleanEmail(v) {
  const e = String(v || '').trim().toLowerCase();
  return e.length <= 100 && EMAIL.test(e) && !e.endsWith('.local') ? e : '';
}
// متاح ما لم يعطّله المالك أو يحصر الدخول بقائمة بريد (البريد غير المُثبت يلتف على القائمة)
const open = (cfg) => db.enabled() && !!cfg && cfg.passwordAuth !== false && !String(process.env.ALLOWED_EMAILS || '').trim();

const scrypt = (password, salt) => new Promise((ok, no) => crypto.scrypt(password, salt, 32, (e, k) => (e ? no(e) : ok(k))));
async function hash(password) {
  const salt = crypto.randomBytes(16);
  return 's1$' + salt.toString('base64url') + '$' + (await scrypt(password, salt)).toString('base64url');
}
async function verify(password, stored) {
  const [v, s, h] = String(stored || '').split('$');
  if (v !== 's1' || !s || !h) { await scrypt(password, 'x'.repeat(16)); return false; } // نفس الزمن تقريبًا لحساب غير موجود
  const want = Buffer.from(h, 'base64url'), got = await scrypt(password, Buffer.from(s, 'base64url'));
  return want.length === got.length && crypto.timingSafeEqual(want, got);
}

const get = (id) => db.jget('pw:' + id);
// يحجز الهوية ذرّيًا: لا يُكتب فوق حساب موجود. يعيد false إن سبقه أحد.
async function create(id, password, name) {
  return !!(await db.cmd('SET', 'pw:' + id, JSON.stringify({ h: await hash(password), name, at: Date.now() }), 'NX'));
}

// كلمات سر المشرفين يضبطها المالك لا التسجيل العام: بصمات scrypt في متغير البيئة ADMIN_PASSWORD_HASHES
// ({"بريد":"s1$..."}). بعد «تغيير كلمة السر» تُقدَّم النسخة المحفوظة في القاعدة.
function seed(email) {
  try { const h = JSON.parse(process.env.ADMIN_PASSWORD_HASHES || '{}')[email]; return typeof h === 'string' ? h : ''; } catch { return ''; }
}
async function adminRec(email) {
  const saved = await get(email);
  return saved || (seed(email) ? { h: seed(email), name: email.split('@')[0] } : null);
}
const set = async (id, password, name) => db.cmd('SET', 'pw:' + id, JSON.stringify({ h: await hash(password), name, at: Date.now() }));

module.exports = { seed, adminRec, set, SUFFIX, idOf, cleanEmail, open, hash, verify, get, create };
