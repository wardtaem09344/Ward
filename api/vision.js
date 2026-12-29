// تحليل صورة مرفقة (نماذج رؤية OVHcloud المجانية: lib/media.js). POST { img: dataURL, q? } → { desc }
const A = require('../auth.js');
const RLs = require('../lib/rl.js');
const U = require('../lib/users.js');
const MD = require('../lib/media.js');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST فقط' });
  if (!RLs.sameOrigin(req, res)) return;
  if (!A.check(req, res)) return;
  const usr = A.userOf(req);
  if (usr) {
    const g = await U.gate(usr.email, { count: false });
    if (!g.ok) return res.status(403).json({ error: g.error, code: g.code });
    if (!(await RLs.guard(req, res, 'vis:' + U.quotaId(usr.email), 40, 3600))) return;
  } else if (!(await RLs.guard(req, res, 'vis-ip:' + RLs.ipOf(req), 12, 3600))) return;
  let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = null; } }
  const img = String((b && b.img) || '');
  if (!/^data:image\/(png|jpe?g|webp|gif);base64,/.test(img) || img.length > 900000) return res.status(400).json({ error: 'صورة غير صالحة أو كبيرة' });
  try {
    const desc = await MD.describe([img], b && b.q ? String(b.q).slice(0, 500) : '');
    if (!desc) return res.status(502).json({ error: 'لم يُرجع النموذج وصفًا' });
    return res.status(200).json({ ok: true, desc: desc.slice(0, 4000) });
  } catch (e) {
    return res.status(e.code === 'off' ? 503 : 502).json({ error: String(e.message || 'تعذّر تحليل الصورة').slice(0, 220), code: e.code || '' });
  }
};
