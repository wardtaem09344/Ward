// جلسات تسجيل الدخول (خادم فقط، خارج مجلد public).
// الدخول عبر Google Identity Services؛ الخادم يتحقق من رمز Google ثم يصدر كوكي موقّعًا.
// لا يُفرض الدخول على الدوال إلا بعد ضبط GOOGLE_CLIENT_ID في متغيرات بيئة Vercel.
const crypto = require('crypto');
const C = require('./connection.js');

const SECRET = process.env.SESSION_SECRET || crypto.createHash('sha256').update('aiseek-session:' + C.token).digest('hex');
const DAYS = 30;

const sign = (p) => {
  const d = Buffer.from(JSON.stringify(p)).toString('base64url');
  return d + '.' + crypto.createHmac('sha256', SECRET).update(d).digest('base64url');
};

const verify = (t) => {
  if (!t || t.indexOf('.') < 0) return null;
  const [d, sig] = t.split('.');
  const ok = crypto.createHmac('sha256', SECRET).update(d).digest('base64url');
  if (sig.length !== ok.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(ok))) return null;
  try {
    const p = JSON.parse(Buffer.from(d, 'base64url').toString('utf8'));
    return p.exp > Date.now() ? p : null;
  } catch { return null; }
};

const clientId = () => process.env.GOOGLE_CLIENT_ID || '';
const ghId = () => (process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET) ? process.env.GITHUB_CLIENT_ID : '';
const enabled = () => !!(clientId() || ghId());
const cookieOf = (req) => { const m = /(?:^|;\s*)sid=([^;]+)/.exec(req.headers.cookie || ''); return m ? m[1] : ''; };
const userOf = (req) => verify(cookieOf(req));

const setCookie = (res, v, maxAge) =>
  res.setHeader('Set-Cookie', `sid=${v}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`);

const issue = (res, u) => {
  const p = { name: u.name || '', email: u.email || '', picture: u.picture || '', exp: Date.now() + DAYS * 864e5 };
  setCookie(res, sign(p), DAYS * 86400);
  return { name: p.name, email: p.email, picture: p.picture };
};

// يُستدعى في كل دالة: لا يفرض شيئًا حتى يُضبط GOOGLE_CLIENT_ID
const check = (req, res) => {
  if (!enabled()) return true;
  if (userOf(req)) return true;
  res.status(401).json({ error: 'login' });
  return false;
};

const mac = (s) => crypto.createHmac('sha256', SECRET).update('mac:' + s).digest('base64url');

module.exports = { clientId, ghId, enabled, userOf, issue, setCookie, check, mac };
