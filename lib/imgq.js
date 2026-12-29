// حصة إنشاء الصور لكل مستخدم: نافذة منزلقة 5 ساعات (مجاني 3، برو 10)، تُحسب معًا للشات العادي والوكيل.
const db = require('./db.js');
const U = require('./users.js');
const WIN = 5 * 3600 * 1000, FREE = 3, PRO = 10;
const mem = new Map();
async function limitOf(email) { try { const rec = await U.getUser(email); return U.isPro(rec, email) ? PRO : FREE; } catch { return FREE; } }
async function load(k) { if (db.enabled()) { try { const v = await db.jget(k); return Array.isArray(v) ? v : []; } catch { return []; } } return mem.get(k) || []; }
async function save(k, a) { if (db.enabled()) { try { await db.jset(k, a, Math.ceil(WIN / 1000) + 60); } catch { /* */ } } else mem.set(k, a); }
const key = (email) => 'imgq:' + U.quotaId(email);
function state(a, limit, now) { const live = a.filter((t) => now - t < WIN); const left = Math.max(0, limit - live.length); return { used: live.length, limit, left, resetMs: left ? 0 : Math.max(0, WIN - (now - Math.min(...live))), live }; }
// يستهلك صورة واحدة إن توفّرت: { ok, left, limit, resetMs }
async function take(email) {
  const now = Date.now(), k = key(email), limit = await limitOf(email), s = state(await load(k), limit, now);
  if (!s.left) return { ok: false, left: 0, limit, resetMs: s.resetMs };
  s.live.push(now); await save(k, s.live);
  return { ok: true, left: s.left - 1, limit, resetMs: 0 };
}
// يرد صورة (إن فشل التوليد بعد الاستهلاك)
async function refund(email) { const k = key(email), a = await load(k); a.pop(); await save(k, a); }
async function peek(email) { const now = Date.now(), limit = await limitOf(email), s = state(await load(key(email)), limit, now); return { left: s.left, limit, resetMs: s.resetMs }; }
const waitText = (ms) => { const m = Math.ceil(ms / 60000); return m >= 60 ? `${Math.floor(m / 60)} ساعة${m % 60 ? ' و' + (m % 60) + ' دقيقة' : ''}` : `${m} دقيقة`; };
const limitMsg = (r) => `بلغتَ حد إنشاء الصور: ${r.limit} صور كل 5 ساعات${r.limit < PRO ? ' (حساب برو يصل إلى ' + PRO + ')' : ''}. يمكنك المحاولة بعد ${waitText(r.resetMs)}.`;
module.exports = { take, refund, peek, limitMsg, FREE, PRO };
