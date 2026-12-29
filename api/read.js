// فتح صفحة ويب فعليًا وقراءة نصها (مقالات، مجلات، صفحات كاملة).
// POST { url, max? }  →  { title, url, text }
const A = require('../auth.js');
const RLs = require('../lib/rl.js');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

const SN = require('../lib/safenet.js');
function blocked(u) { try { SN.check(u); return false; } catch { return true; } }

const ent = (s) =>
  s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/&#0?39;|&#x27;|&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/&laquo;/g, '«').replace(/&raquo;/g, '»')
    .replace(/&#(\d+);/g, (m, n) => { try { return String.fromCodePoint(+n); } catch { return ' '; } });

function extract(html) {
  const title = ent(((/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html) || [])[1] || '').replace(/\s+/g, ' ').trim());
  const h = html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|svg|iframe|template|form|nav|footer|aside|button|select)\b[\s\S]*?<\/\1>/gi, ' ');
  const pick = (tag) => { const m = new RegExp('<' + tag + '\\b[^>]*>([\\s\\S]*?)</' + tag + '>', 'i').exec(h); return m ? m[1] : ''; };
  let body = pick('article');
  if (body.length < 800) body = pick('main');
  if (body.length < 800) { const m = /<body[^>]*>([\s\S]*)<\/body>/i.exec(h); body = m ? m[1] : h; }
  const text = body
    .replace(/<\/(p|div|li|h[1-6]|tr|section|blockquote|pre|table|ul|ol)>|<br\s*\/?>/gi, '\n')
    .replace(/<(?:[^>"']|"[^"]*"|'[^']*')*>/g, ' ') // يتجاوز > داخل قيم الخصائص
    .split('\n')
    .map((l) => ent(l).replace(/\s+/g, ' ').trim())
    .filter((l) => l.length >= 25 && (l.match(/[{}\[\]\\"|]/g) || []).length / l.length < 0.06)
    .join('\n');
  return { title, text };
}

async function fetchText(url, ms) {
  const r = await SN.get(url, { ms, max: 2500000, redirects: 4, headers: { 'User-Agent': UA, Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5', 'Accept-Language': 'ar,en;q=0.8' } });
  if (r.status < 200 || r.status >= 300) throw new Error('HTTP ' + r.status);
  const ct = String(r.headers['content-type'] || '');
  if (/pdf|image\/|video\/|audio\/|zip|octet-stream/i.test(ct)) throw new Error('نوع غير نصي: ' + ct.split(';')[0]);
  const cut = r.buf;
  let cs = (/charset=([\w-]+)/i.exec(ct) || [])[1];
  let html;
  try { html = new TextDecoder(cs || 'utf-8').decode(cut); } catch { html = new TextDecoder('utf-8').decode(cut); }
  if (!cs) {
    const m = /<meta[^>]+charset=["']?([\w-]+)/i.exec(html.slice(0, 3000));
    if (m && !/utf-?8/i.test(m[1])) { try { html = new TextDecoder(m[1]).decode(cut); } catch {} }
  }
  return { html, plain: /text\/plain/i.test(ct) };
}

async function readCore(url, max) {
  max = Math.max(500, Math.min(20000, +max || 6000));
  if (!url || blocked(url)) return { error: 'رابط غير صالح' };
  let title = '', text = '', err = '';
  try {
    const { html, plain } = await fetchText(url, 7000);
    if (plain) text = html.trim();
    else ({ title, text } = extract(html));
  } catch (e) { err = (e && e.message) || 'فشل'; }
  if (text.length < 300) {
    try {
      const { html } = await fetchText('https://r.jina.ai/' + url, 8000);
      if (html.trim().length > text.length) { text = html.trim(); err = ''; }
    } catch (e) { err = err || (e && e.message) || 'فشل'; }
  }
  if (/Just a moment|Performing security verification|Attention Required|Enable JavaScript and cookies|Verify you are human|CAPTCHA/i.test(text.slice(0, 700)) && text.length < 2500) {
    text = ''; err = 'الموقع يحجب الزوار الآليين (صفحة تحقق)';
  }
  if (!text) return { url, error: err || 'صفحة فارغة' };
  return { url, title, text: text.slice(0, max) };
}

module.exports = async (req, res) => {
  if (!A.check(req, res)) return;
  const usr = A.userOf(req);
  if (usr) { const g = await require('../lib/users.js').gate(usr.email); if (!g.ok) return res.status(403).json({ error: g.error, code: g.code }); }

  if (req.method !== 'GET' && !RLs.sameOrigin(req, res)) return;  { const RL = require('../lib/rl.js'); const u = A.userOf(req); if (!(await RL.guard(req, res, 'read:' + (u ? require('../lib/users.js').quotaId(u.email) : RL.ipOf(req)), 40, 60))) return; }
  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = null; } }
  const url = String((b && b.url) || (req.query && req.query.url) || '').trim();
  const max = (b && b.max) || 6000;
  if (!url || blocked(url)) return res.status(400).json({ error: 'رابط غير صالح' });
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json(await readCore(url, max));
};
module.exports.readCore = readCore;
