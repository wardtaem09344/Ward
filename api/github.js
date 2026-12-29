// تسجيل الدخول عبر GitHub (OAuth Web flow)
//   GET /api/github            → يحوّل المستخدم إلى GitHub
//   GET /api/github?code&state → يتحقق، يجلب البريد الأساسي الموثّق، يفتح الجلسة ويعيد إلى الصفحة
// يتطلب متغيّرَي البيئة GITHUB_CLIENT_ID وGITHUB_CLIENT_SECRET (لا تُطبع ولا تُرسل للواجهة).
const crypto = require('crypto');
const A = require('../auth.js');
const RL = require('../lib/rl.js');
const L = require('../lib/login.js');

const origin = (req) => {
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  const proto = String(req.headers['x-forwarded-proto'] || (/^localhost|^127\./.test(host) ? 'http' : 'https')).split(',')[0].trim();
  return proto + '://' + host;
};
const back = (res, msg) => { res.statusCode = 302; res.setHeader('Location', '/' + (msg ? '?lgerr=' + encodeURIComponent(msg) : '')); res.end(); };
const stateCookie = (res, v, age) => res.setHeader('Set-Cookie', `gh_state=${v}; Path=/api/github; HttpOnly; Secure; SameSite=Lax; Max-Age=${age}`);
const cookieOf = (req, k) => { const m = new RegExp('(?:^|;\\s*)' + k + '=([^;]+)').exec(req.headers.cookie || ''); return m ? m[1] : ''; };
const J = async (url, opt) => { const r = await fetch(url, opt); const j = await r.json().catch(() => ({})); return { ok: r.ok, j }; };

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).json({ error: 'GET فقط' });
  const id = A.ghId(), secret = process.env.GITHUB_CLIENT_SECRET || '';
  if (!id) return back(res, 'تسجيل الدخول بـ GitHub غير مفعّل بعد');
  if (!secret) return back(res, 'GitHub: ينقص متغيّر GITHUB_CLIENT_SECRET في إعدادات Vercel (Production) ثم إعادة النشر');
  if (!(await RL.guard(req, res, 'ghauth:' + RL.ipOf(req), 30, 300))) return;
  const q = req.query || Object.fromEntries(new URL(req.url, 'http://x').searchParams);
  const redirect = origin(req) + '/api/github';

  if (!q.code) {
    const st = crypto.randomBytes(24).toString('base64url');
    stateCookie(res, st, 600);
    res.statusCode = 302;
    res.setHeader('Location', 'https://github.com/login/oauth/authorize?' + new URLSearchParams({ client_id: id, redirect_uri: redirect, scope: 'read:user user:email', state: st, allow_signup: 'true' }));
    return res.end();
  }

  const want = cookieOf(req, 'gh_state'), got = String(q.state || '');
  stateCookie(res, '', 0);
  if (!want || want.length !== got.length || !crypto.timingSafeEqual(Buffer.from(want), Buffer.from(got))) return back(res, 'انتهت صلاحية محاولة الدخول، أعد المحاولة');
  try {
    const t = await J('https://github.com/login/oauth/access_token', { method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/json' }, body: JSON.stringify({ client_id: id, client_secret: secret, code: String(q.code).slice(0, 200), redirect_uri: redirect }) });
    const tok = t.j && t.j.access_token;
    if (!tok) return back(res, 'رفض GitHub رمز الدخول');
    const H = { Authorization: 'Bearer ' + tok, Accept: 'application/vnd.github+json', 'User-Agent': 'aiseek' };
    const [u, em] = await Promise.all([J('https://api.github.com/user', { headers: H }), J('https://api.github.com/user/emails', { headers: H })]);
    const list = Array.isArray(em.j) ? em.j : [];
    const pick = list.find((x) => x.primary && x.verified) || list.find((x) => x.verified);
    if (!pick) return back(res, 'لا يوجد بريد موثّق في حساب GitHub');
    const r2 = await L.finish(res, { email: pick.email, name: (u.j && (u.j.name || u.j.login)) || '', picture: (u.j && u.j.avatar_url) || '' });
    if (r2.status !== 200) return back(res, (r2.body && r2.body.error) || 'تعذّر تسجيل الدخول');
    return back(res, '');
  } catch { return back(res, 'تعذّر الاتصال بـ GitHub'); }
};
