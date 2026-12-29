// تخزين محادثات المستخدم: hash لكل مستخدم + hash للبيانات الوصفية (للقوائم السريعة).
const db = require('./db.js');
const norm = (e) => String(e || '').trim().toLowerCase();
const ck = (e) => 'c:' + norm(e), mk = (e) => 'cm:' + norm(e), dk = (e) => 'd:' + norm(e);

const metaOf = (c) => ({ id: c.id, title: c.title || '', upd: c.upd || c.created || 0, created: c.created || 0, pinned: !!c.pinned, proj: c.proj || '',
  n: (c.messages || []).length, run: (c.messages || []).some((m) => m.role === 'assistant' && m.status === 'running') });

async function get(email, id) { return db.parse(await db.cmd('HGET', ck(email), id)); }
async function put(email, c) {
  await db.pipe([['HSET', ck(email), c.id, db.pack(c)], ['HSET', mk(email), c.id, JSON.stringify(metaOf(c))]]);
}
async function del(email, id) {
  await db.pipe([['HDEL', ck(email), id], ['HDEL', mk(email), id], ['SADD', dk(email), id]]);
}
async function list(email) {
  const h = await db.hgetall(mk(email));
  return Object.values(h).map(db.parse).filter(Boolean);
}
async function deleted(email) { return (await db.cmd('SMEMBERS', dk(email))) || []; }
async function isDeleted(email, id) { return !!(await db.cmd('SISMEMBER', dk(email), id)); }
async function purge(email) {
  const ids = Object.keys(await db.hgetall(mk(email)));
  const cmds = [['DEL', ck(email)], ['DEL', mk(email)]];
  if (ids.length) cmds.push(['SADD', dk(email), ...ids]);
  await db.pipe(cmds);
  return ids.length;
}
module.exports = { get, put, del, list, deleted, isDeleted, purge, metaOf, ck, mk, dk };
