// سجل النماذج: النماذج المدمجة (مع تخصيصات المشرف) + النماذج المخصصة التي ينشئها المشرف.
const crypto = require('crypto');
const db = require('./db.js');
const K = require('./core.js');
const CN = require('./connect.js');
const P = require('./providers.js'); // المزودون المجانيون (مفاتيح f_ للمحادثة وg_ للوكيل)

const VERS = { zephyr: '3.5', deepseek: '3', gemini: '2.5', qwen: '3', 'qwen-coder': '3', grok: '4', 'gpt-5': '5', claude: '3.5' };
const BUILTIN = K.MODELS.map((m) => ({
  key: m.key, upstream: m.id, name: m.label, version: VERS[m.key] || '',
  desc: (K.MINFO[m.key] || {}).skill || '', agent: m.key !== 'zephyr',
  dom: (K.MINFO[m.key] || {}).dom || '', color: (K.MINFO[m.key] || {}).c || '#4d6bfe', builtin: true,
})).sort((a, b) => (a.key === 'zephyr') - (b.key === 'zephyr'));

/* منتقي النماذج الظاهر للمستخدمين: 3 نماذج + «المزيد» (نموذج واحد) لكل من الوكيل والمحادثة العادية.
   ما ليس هنا لا يظهر للمستخدمين (يبقى في لوحة المشرف ويعمل في المحادثات القديمة). يمكن تغييره من cfg.picker. */
const PICKER = {
  chat: ['gemini', 'gpt-5', 'm_e2ff6094'],      // المحادثة العادية
  chatMore: ['m_dbba6a91'],                      // «المزيد من النماذج» للمحادثة
  fast: ['m_e2ff6094'],                          // النموذج «الفوري» (يظهر بجانبه رمز)
  agent: ['m_7dbf6cdf', 'm_2c094664', 'm_50d30b4e'], // الوكيل (Pro): الأقوى
  agentMore: ['deepseek'],                       // «المزيد» للوكيل
};
const arr = (v, d) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, 12) : d);
function pickerOf(cfg) {
  const c = (cfg && cfg.picker) || {};
  return { chat: arr(c.chat, PICKER.chat), chatMore: arr(c.chatMore, PICKER.chatMore), fast: arr(c.fast, PICKER.fast), agent: arr(c.agent, PICKER.agent), agentMore: arr(c.agentMore, PICKER.agentMore) };
}
const agentKeys = (pk) => new Set([...pk.agent, ...pk.agentMore]);

let cache = null, at = 0, failAt = 0;
const invalidate = () => { cache = null; };
const isDown = () => Date.now() - failAt < 90000;   // آخر محاولة تحميل من القاعدة فشلت قبل أقل من 90 ثانية
async function loadAll() {
  if (cache && Date.now() - at < (failAt > at ? 30000 : 5000)) return cache;
  let over = {}, custom = {};
  if (db.enabled()) {
    try {
      const [o, c] = await Promise.all([db.hgetall('mdlo'), db.hgetall('mdlc')]);
      for (const [k, v] of Object.entries(o)) over[k] = db.parse(v) || {};
      for (const [k, v] of Object.entries(c)) { const r = db.parse(v); if (r) custom[k] = r; }
      failAt = 0;
    } catch (e) { // القاعدة معطّلة: نُبقي آخر سجلّ سليم (حتى لو قديم) بدل إسقاط النماذج المخصصة وإظهار المدمجة فقط
      failAt = Date.now(); console.error('models degraded:', e && e.message);
      if (cache) { at = Date.now(); return cache; }
    }
  }
  cache = { over, custom }; at = Date.now();
  return cache;
}

const merged = (b, o) => ({ ...b, ...Object.fromEntries(['name', 'version', 'desc', 'agent', 'logo', 'color'].filter((k) => o && o[k] !== undefined).map((k) => [k, o[k]])) });
const pub = (m) => ({ key: m.key, name: m.name, version: m.version || '', desc: m.desc || '', agent: !!m.agent, logo: '', dom: '', color: '', builtin: !!m.builtin });
const fromCustom = (r) => ({ key: r.id, upstream: (r.conn && r.conn.model) || '', name: r.name, version: r.version, desc: r.desc, agent: !!r.agent, logo: r.logo || '', dom: '', color: r.color || '#7c5cff', builtin: false });

// قائمة النماذج للمستخدمين: المدمجة غير المعطّلة + المخصصة المنشورة
async function publicList(cfg) {
  const { over, custom } = await loadAll();
  const off = new Set((cfg && cfg.disabledModels) || []);
  const pk = pickerOf(cfg), ag = agentKeys(pk);
  const all = BUILTIN.filter((b) => !off.has(b.key)).map((b) => pub(merged(b, over[b.key])));
  Object.values(custom).filter((r) => r.status === 'published').sort((a, b) => (a.created || 0) - (b.created || 0)).forEach((r) => all.push(pub(fromCustom(r))));
  // المرتّب: المحادثة ثم «المزيد» ثم الوكيل ثم «المزيد»؛ ما خارج المنتقي لا يُعرض
  const order = [...pk.chat, ...pk.chatMore, ...pk.agent, ...pk.agentMore];
  const byKey = new Map(all.map((m) => [m.key, m]));
  const out = [];
  for (const k of order) { const m = byKey.get(k); if (m && !out.includes(m)) out.push({ ...m, agent: m.agent || ag.has(k) }); }
  // احتياط: إن لم يطابق شيء (قاعدة مختلفة) نعرض الكل. نماذج المزودين تُضاف دائمًا ولا تمر بالمنتقي
  let free = [];
  try { free = await P.publicModels(); } catch (e) { console.error('providers list:', e && e.message); }
  return (out.length ? out : all).concat(free.filter((m) => !off.has(m.key)));
}

// قائمة المشرف: الكل مع الحالة والبيانات الحساسة مقنّعة
async function adminList(cfg) {
  const { over, custom } = await loadAll();
  const off = new Set((cfg && cfg.disabledModels) || []);
  const out = BUILTIN.map((b) => ({ ...pub(merged(b, over[b.key])), status: off.has(b.key) ? 'off' : 'published', upstream: b.upstream, over: !!over[b.key] }));
  Object.values(custom).sort((a, b) => (a.created || 0) - (b.created || 0)).forEach((r) => {
    out.push({ ...pub(fromCustom(r)), status: r.status || 'draft', conn: CN.publicConn(r.conn), alts: (r.alts || []).map((c) => ({ ...CN.publicConn(c), enabled: c.enabled !== false })), instructions: r.instructions || '', kb: kbPublic(r), tests: r.tests || null, rev: r.rev || 0, upd: r.upd || 0, created: r.created || 0, tested: !!(r.tests && r.tests.rev === (r.rev || 0)), allow: r.allow || null });
  });
  return out;
}
const kbPublic = (r) => ({ sources: ((r.kb && r.kb.sources) || []).map((s) => ({ id: s.id, type: s.type, name: s.name, url: s.url || '', status: s.status, chunks: s.chunks || 0, bytes: s.bytes || 0, files: s.files || 0, done: s.done || 0, err: s.err || '', added: s.added || 0 })), total: ((r.kb && r.kb.sources) || []).reduce((n, s) => n + (s.chunks || 0), 0) });

async function getCustom(id) { const { custom } = await loadAll(); if (custom[id]) return custom[id]; const r = db.parse(await db.cmd('HGET', 'mdlc', id)); return r; }
async function saveCustom(r) { r.upd = Date.now(); await db.cmd('HSET', 'mdlc', r.id, db.pack(r)); invalidate(); return r; }
async function delCustom(id) { await db.cmd('HDEL', 'mdlc', id); invalidate(); }
async function setOverride(key, patch) {
  const { over } = await loadAll();
  const cur = { ...(over[key] || {}) };
  for (const k of ['name', 'version', 'desc', 'logo', 'color']) if (k in patch) cur[k] = String(patch[k] || '').slice(0, k === 'logo' ? 140000 : 200);
  if ('agent' in patch) cur.agent = !!patch.agent;
  await db.cmd('HSET', 'mdlo', key, JSON.stringify(cur)); invalidate(); return cur;
}
const newId = () => 'm_' + crypto.randomBytes(4).toString('hex');

// نموذج التشغيل: كل ما يلزم الوكيل/الوسيط لاستدعائه (يتضمن الأسرار؛ للخادم فقط)
async function runtime(key) {
  if (P.isKey(key)) return P.runtime(key);
  const { over, custom } = await loadAll();
  const b = BUILTIN.find((x) => x.key === key);
  const AG = agentKeys(pickerOf(await getCfgSafe()));
  if (b) { const m = merged(b, over[key]); return { key, upstream: b.upstream, conn: { type: 'aiseek' }, agent: !!m.agent || AG.has(key), name: m.name, label: m.name, desc: m.desc, builtin: true }; }
  let r = custom[key];
  if (!r && /^m_[0-9a-f]+$/.test(key) && db.enabled()) r = db.parse(await db.cmd('HGET', 'mdlc', key));
  if (!r) return null;
  return { key, upstream: (r.conn && r.conn.model) || '', conn: r.conn || { type: 'aiseek' }, alts: r.alts || [], agent: !!r.agent || AG.has(key), name: r.name, label: r.name, desc: r.desc, builtin: false, instructions: r.instructions || '', hasKb: !!(r.kb && r.kb.segs && r.kb.segs.length), status: r.status };
}

let cfgCache = null, cfgAt = 0;
async function getCfgSafe() { if (cfgCache && Date.now() - cfgAt < 5000) return cfgCache; try { cfgCache = await require('./users.js').getCfg(); cfgAt = Date.now(); } catch { cfgCache = cfgCache || {}; } return cfgCache; }

module.exports = { isDown, pickerOf, PICKER, BUILTIN, loadAll, invalidate, publicList, adminList, getCustom, saveCustom, delCustom, setOverride, runtime, newId, pub, fromCustom, kbPublic, merged };
