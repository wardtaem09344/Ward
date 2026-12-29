// تحديد معدّل الطلبات (نافذة ثابتة) فوق Redis. بلا قاعدة بيانات: يُسمح (وضع محلي).
const db = require('./db.js');
const ipOf = (req) => String((req.headers['x-forwarded-for'] || '').split(',')[0] || (req.socket && req.socket.remoteAddress) || 'x').trim().slice(0, 64);
// true إذا ما زال ضمن الحد
async function ok(key, limit, sec) {
  if (!db.enabled()) return true;
  try {
    const k = 'rl:' + key + ':' + Math.floor(Date.now() / 1000 / sec);
    const r = await db.pipe([['INCR', k], ['EXPIRE', k, sec + 5]]);
    return +r[0] <= limit;
  } catch { return true; } // لا نحجب المستخدمين إن تعطلت القاعدة
}
// يرسل 429 ويعيد false عند التجاوز
async function guard(req, res, key, limit, sec) {
  if (await ok(key, limit, sec)) return true;
  res.setHeader('Retry-After', String(sec));
  res.status(429).json({ error: 'طلبات كثيرة؛ انتظر قليلًا ثم حاول مجددًا.', code: 'rate' });
  return false;
}
// حماية CSRF إضافية: طلب يحمل Origin من موقع آخر يُرفض (الكوكي SameSite=Lax أصلًا لا يُرسل عبر المواقع)
function sameOrigin(req, res) {
  const o = req.headers.origin;
  if (!o) return true;
  let h = ''; try { h = new URL(o).host; } catch { /* */ }
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  if (h && host && h.toLowerCase() === host.toLowerCase()) return true;
  if (process.env.AISEEK_ALLOW_LOCAL === '1' || process.env.SAFENET_ALLOW_LOCAL === '1') return true;
  res.status(403).json({ error: 'مصدر الطلب غير مسموح' });
  return false;
}
module.exports = { ok, guard, ipOf, sameOrigin };
