// تسجيل عنوان منفّذ الأوامر (الذي يعمل على GitHub Actions خلف نفق Cloudflare) ليجده الوكيل.
// POST { url } برأس Authorization: Bearer <AGENT_EXEC_TOKEN> → يُحفظ في Redis (exec:url) | DELETE → يُمسح.
const crypto = require('crypto');
const db = require('../lib/db.js');

const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const readBody = (req) => new Promise((ok) => { if (req.body && typeof req.body === 'object') return ok(req.body); let s = ''; req.on('data', (d) => { s += d; if (s.length > 4000) req.destroy(); }); req.on('end', () => { try { ok(JSON.parse(s || '{}')); } catch { ok({}); } }); req.on('error', () => ok({})); });

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const tok = process.env.CODESPACE_TOKEN || process.env.AGENT_EXEC_TOKEN || '';
  const got = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!tok || !got || !same(got, tok)) return res.status(401).json({ error: 'unauthorized' });
  if (!db.enabled()) return res.status(503).json({ error: 'db' });
  try {
    if (req.method === 'DELETE') { await db.cmd('DEL', 'exec:url'); await db.cmd('DEL', 'exec:starting'); return res.status(200).json({ ok: true }); }
    if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
    const b = await readBody(req); let u;
    try { u = new URL(String(b.url || '')); } catch { return res.status(400).json({ error: 'url' }); }
    if (u.protocol !== 'https:' || !/\.trycloudflare\.com$/i.test(u.hostname)) return res.status(400).json({ error: 'host' });
    if (b.kind === 'gw') { await db.jset('gw:url', { url: u.origin, t: Date.now() }, 30 * 86400); return res.status(200).json({ ok: true }); }
    await db.jset('exec:url', { url: u.origin, t: Date.now() }, 6 * 3600);
    await db.cmd('DEL', 'exec:starting');
    return res.status(200).json({ ok: true });
  } catch (e) { return res.status(500).json({ error: 'fail' }); }
};
