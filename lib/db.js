// طبقة قاعدة البيانات: Upstash Redis عبر REST (متغيرات البيئة تُضاف تلقائيًا عند ربط Upstash من Vercel Marketplace).
// إن لم تكن القاعدة مربوطة يعمل التطبيق بوضع محلي (المحادثات في المتصفح فقط).
const url = () => (process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '').replace(/\/$/, '');
const tok = () => process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '';
const enabled = () => !!(url() && tok());

async function http(path, body) {
  const r = await fetch(url() + path, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + tok(), 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const t = await r.text();
  let j; try { j = JSON.parse(t); } catch { j = null; }
  if (!r.ok) throw new Error('db ' + r.status + ': ' + String((j && j.error) || t).slice(0, 120));
  return j;
}

// أمر واحد: cmd('SET','k','v')
async function cmd(...args) {
  const j = await http('', args.map((x) => (typeof x === 'object' && x !== null ? JSON.stringify(x) : String(x))));
  if (j && j.error) throw new Error(j.error);
  return j ? j.result : null;
}

// عدة أوامر دفعة واحدة
async function pipe(cmds) {
  if (!cmds.length) return [];
  const j = await http('/pipeline', cmds.map((c) => c.map((x) => (typeof x === 'object' && x !== null ? JSON.stringify(x) : String(x)))));
  return (j || []).map((x) => { if (x.error) throw new Error(x.error); return x.result; });
}

// القيم الكبيرة تُضغط (gzip+base64) بشفافية حتى لا تتجاوز حد حجم الطلب
const zlib = require('zlib');
const pack = (v) => {
  const s = JSON.stringify(v);
  return s.length > 60000 ? 'gz:' + zlib.gzipSync(s).toString('base64') : s;
};
const parse = (v) => {
  if (v == null) return null;
  try { return JSON.parse(typeof v === 'string' && v.startsWith('gz:') ? zlib.gunzipSync(Buffer.from(v.slice(3), 'base64')).toString('utf8') : v); } catch { return null; }
};
const jget = async (k) => parse(await cmd('GET', k));
const jset = (k, v, ex) => (ex ? cmd('SET', k, pack(v), 'EX', ex) : cmd('SET', k, pack(v)));

// hash كامل → كائن
async function hgetall(k) {
  const r = await cmd('HGETALL', k);
  const o = {};
  if (Array.isArray(r)) for (let i = 0; i + 1 < r.length; i += 2) o[r[i]] = r[i + 1];
  return o;
}

module.exports = { enabled, cmd, pipe, jget, jset, parse, pack, hgetall };
