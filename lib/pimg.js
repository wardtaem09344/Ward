// صور مولَّدة بمعرّف عام غير قابل للتخمين: تُخزَّن 30 يومًا وتُخدَّم من /i/<id> لتُضمَّن في مواقع الوكيل (<img src>) وتعمل في المعاينة وبعد التنزيل.
const crypto = require('crypto');
const db = require('./db.js');
const TTL = 30 * 86400, MAX = 600000;
const key = (id) => 'pimg:' + id;
const BASE = () => String(process.env.PUBLIC_URL || 'https://ward-aiseek.vercel.app').replace(/\/+$/, '');

async function put(dataUrl) {
  const m = /^data:(image\/(?:png|jpe?g|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ''));
  if (!m) throw new Error('صورة غير صالحة');
  if (dataUrl.length > MAX) throw new Error('الصورة كبيرة');
  const id = crypto.randomBytes(12).toString('hex');
  await db.cmd('SET', key(id), dataUrl, 'EX', String(TTL));
  return { id, url: BASE() + '/i/' + id };
}
async function get(id) {
  if (!/^[a-f0-9]{24}$/.test(String(id || ''))) return null;
  const v = await db.cmd('GET', key(id));
  const m = v && /^data:(image\/(?:png|jpe?g|webp));base64,(.+)$/.exec(v);
  return m ? { mime: m[1], buf: Buffer.from(m[2], 'base64') } : null;
}
module.exports = { put, get, BASE };
