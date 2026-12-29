// توليد صورة (OVHcloud SDXL ثم Pollinations، مجانيان: lib/media.js). POST { prompt } → { img: dataURL, prompt }
const A = require('../auth.js');
const RLs = require('../lib/rl.js');
const U = require('../lib/users.js');
const MD = require('../lib/media.js');
const Q = require('../lib/imgq.js');

const PI = require('../lib/pimg.js');

module.exports = async (req, res) => {
  // خدمة عامة للصور المولَّدة داخل مواقع الوكيل: /i/<id> ← /api/image?i=<id> (المعرّف سرّي وغير قابل للتخمين)
  if (req.method === 'GET' && req.url && /[?&]i=/.test(req.url)) {
    try {
      const id = new URL(req.url, 'http://x').searchParams.get('i');
      const r = await PI.get(id);
      if (!r) return res.status(404).end('not found');
      res.setHeader('Content-Type', r.mime); res.setHeader('Cache-Control', 'public, max-age=2592000, immutable');
      res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      return res.status(200).end(r.buf);
    } catch { return res.status(500).end('error'); }
  }
  if (req.method === 'GET') { if (!A.check(req, res)) return; const u0 = A.userOf(req); if (!u0) return res.status(200).json({ left: null, limit: null }); const p = await Q.peek(u0.email); return res.status(200).json({ left: p.left, limit: p.limit, resetMs: p.resetMs }); }
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST فقط' });
  if (!RLs.sameOrigin(req, res)) return;
  if (!A.check(req, res)) return;
  const usr = A.userOf(req);
  if (usr) {
    const g = await U.gate(usr.email, { count: false });
    if (!g.ok) return res.status(403).json({ error: g.error, code: g.code });
    if (!(await RLs.guard(req, res, 'img:' + U.quotaId(usr.email), 12, 3600))) return;
  } else if (!(await RLs.guard(req, res, 'img-ip:' + RLs.ipOf(req), 6, 3600))) return;
  let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = null; } }
  const prompt = String((b && b.prompt) || '').trim();
  if (!prompt) return res.status(400).json({ error: 'اكتب وصف الصورة' });
  let q = null;
  if (usr) { q = await Q.take(usr.email); if (!q.ok) return res.status(429).json({ error: Q.limitMsg(q), code: 'imgq', left: 0, limit: q.limit, resetMs: q.resetMs }); }
  try {
    const r = await MD.gen(prompt, { enhance: !(b && b.raw) });
    return res.status(200).json({ ok: true, img: r.img, prompt: r.prompt, left: q ? q.left : null, limit: q ? q.limit : null });
  } catch (e) {
    if (usr) { try { await Q.refund(usr.email); } catch { /* */ } }
    return res.status(e.code === 'off' ? 503 : 502).json({ error: String(e.message || 'تعذّر إنشاء الصورة').slice(0, 220), code: e.code || '' });
  }
};
