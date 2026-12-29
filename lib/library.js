// مكتبة الحساب: ملفات نصية وصور يحفظها المستخدم (أو يحفظها الوكيل) لتبقى متاحة من أي محادثة وأي جهاز.
// hash للمحتوى (lib:<email>) + hash للبيانات الوصفية (libm:<email>) للقوائم السريعة.
const crypto = require('crypto');
const db = require('./db.js');
const norm = (e) => String(e || '').trim().toLowerCase();
const ck = (e) => 'lib:' + norm(e), mk = (e) => 'libm:' + norm(e);
const MAX_ITEMS = 150, MAX_TEXT = 300000, MAX_IMG = 480000, MAX_TOTAL = 12e6;

const kindOf = (name, mime, img) => (img || /^image\//.test(mime || '') || /\.(png|jpe?g|gif|webp|svg)$/i.test(name || '')) ? 'image' : 'file';
const clean = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);

async function list(email) {
  const h = await db.hgetall(mk(email));
  return Object.values(h).map(db.parse).filter(Boolean).sort((a, b) => (b.ts || 0) - (a.ts || 0));
}
async function get(email, id) { return db.parse(await db.cmd('HGET', ck(email), id)); }

async function put(email, it) {
  const name = clean(it.name, 120) || 'ملف';
  const img = typeof it.img === 'string' && /^data:image\/(png|jpe?g|webp|gif);base64,/.test(it.img) ? it.img : '';
  const text = typeof it.content === 'string' ? it.content : '';
  if (!img && !text) return { error: 'لا يوجد محتوى' };
  if (img && img.length > MAX_IMG) return { error: 'الصورة كبيرة (الحد 450KB)' };
  if (text.length > MAX_TEXT) return { error: 'الملف النصي كبير (الحد 300KB)' };
  const size = img ? img.length : Buffer.byteLength(text);
  const id = crypto.createHash('sha1').update(name + '|' + size + '|' + (img || text).slice(0, 4000)).digest('hex').slice(0, 16);
  const metas = await list(email);
  const old = metas.find((m) => m.id === id);
  if (old) return { ok: true, id, dup: true };
  if (metas.length >= MAX_ITEMS) return { error: 'المكتبة ممتلئة (الحد ' + MAX_ITEMS + ' عنصرًا): احذف عناصر قديمة' };
  if (metas.reduce((a, m) => a + (m.size || 0), 0) + size > MAX_TOTAL) return { error: 'مساحة المكتبة ممتلئة: احذف عناصر قديمة' };
  const meta = { id, name, kind: kindOf(name, it.mime, img), size, ts: Date.now(), src: ['upload', 'agent', 'shot'].includes(it.src) ? it.src : 'upload' };
  if (img && typeof it.thumb === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(it.thumb) && it.thumb.length <= 9000) meta.thumb = it.thumb;
  if (it.chat) meta.chat = clean(it.chat, 60);
  const full = { ...meta, ...(img ? { img } : { content: text }) };
  await db.pipe([['HSET', ck(email), id, db.pack(full)], ['HSET', mk(email), id, JSON.stringify(meta)]]);
  return { ok: true, id, meta };
}
async function del(email, id) { await db.pipe([['HDEL', ck(email), id], ['HDEL', mk(email), id]]); }
async function purge(email) { await db.pipe([['DEL', ck(email)], ['DEL', mk(email)]]); }
module.exports = { list, get, put, del, purge };
