// المستخدمون والإعدادات العامة والسجل والاستهلاك اليومي (فوق Upstash).
const crypto = require('crypto');
const db = require('./db.js');

const ADMIN_DEFAULT = 'wardzxcvbn@gmail.com';
const ADMINS_BUILTIN = [ADMIN_DEFAULT, 'wardqwer99@gmail.com'];
const admins = () => [...ADMINS_BUILTIN, ...(process.env.ADMIN_EMAILS || '').split(',')].map((x) => x.trim().toLowerCase()).filter(Boolean);
const norm = (e) => String(e || '').trim().toLowerCase();
const isAdmin = (email) => admins().includes(norm(email));
// الضيف: هوية مؤقتة بلا سجل في القاعدة. بصمة الشبكة جزء من الهوية حتى تُحسب الحصص للشبكة لا للجلسة.
const GUEST_RE = /^g-([0-9a-f]{12})-[0-9a-f]{16}@guest\.local$/;
const isGuest = (e) => GUEST_RE.test(norm(e));
const quotaId = (e) => { const m = GUEST_RE.exec(norm(e)); return m ? 'guest-net:' + m[1] : norm(e); };
const newGuest = (netSecret) => `g-${crypto.createHash('sha256').update(String(netSecret)).digest('hex').slice(0, 12)}-${crypto.randomBytes(8).toString('hex')}@guest.local`;
// لا ضيوف إن أُغلق التسجيل أو حُصر الدخول بقائمة بريد، ولا بلا قاعدة (لا يمكن فرض الحدود)
const guestOpen = (cfg) => db.enabled() && !!cfg && cfg.guest !== false && cfg.signupOpen !== false && !String(process.env.ALLOWED_EMAILS || '').trim();
const TELEGRAM = 'https://t.me/iioa99';
// الاشتراك: المالك (المشرف) دائمًا Pro؛ غيره Pro فقط إذا منحه المالك (plan='pro' ولم ينتهِ proUntil)
const isPro = (rec, email) => isAdmin(email || (rec && rec.email)) || !!(rec && rec.plan === 'pro' && (!rec.proUntil || rec.proUntil > Date.now()));
const tierOf = (rec, email) => (isPro(rec, email) ? 'pro' : 'free');

const DEFAULT_CFG = {
  announcement: '',        // شريط إعلان يظهر لكل المستخدمين
  announcementType: 'info',
  maintenance: false,      // وضع الصيانة: يُمنع الجميع عدا المشرفين
  maintenanceMsg: 'التطبيق قيد الصيانة مؤقتًا، عد بعد قليل.',
  disabledModels: [],      // مفاتيح نماذج معطّلة
  defaultModel: '',        // نموذج افتراضي للمستخدمين الجدد
  dailyLimit: 0,           // حد الرسائل اليومي لكل مستخدم (0 = بلا حد)
  signupOpen: true,        // السماح بحسابات جديدة
  maxJobs: 3,              // أقصى عدد مهام جارية للمستخدم الواحد
  allowSearch: true,
  popup: null,             // إعلان منبثق عند فتح الموقع
  logo: null,              // شعار التطبيق: {data, bg:'none'|'tile', color}
  // رصيد استعمال المتصفح والطرفية الحقيقية للوكيل (يحمي تكلفتك): رصيد شهري لكل خطة + تكلفة كل عملية. المالك يعدّلها من لوحة الإدارة.
  credits: { pro: 500, free: 0, costRun: 1, costBrowse: 8 },
  tokCap: 1000000,         // حد التوكن الشهري لكل مستخدم (مدخل + مخرج)؛ المالك/المشرف بلا حد. 0 = بلا حد للجميع
  passwordAuth: true,      // إنشاء حساب ودخول بالبريد وكلمة السر
  guest: true,             // الدخول كضيف
  guestTokCap: 500000,     // حد التوكن الشهري للضيوف لكل شبكة (0 = بلا حد)
  guestDaily: 40,          // حد طلبات الدردشة اليومي للضيوف لكل شبكة (0 = بلا حد)
};
const cleanCredits = (c) => { const d = DEFAULT_CFG.credits, x = (c && typeof c === 'object') ? c : {}; const n = (v, def, mx) => { const q = Math.round(+v); return Number.isFinite(q) && q >= 0 ? Math.min(mx, q) : def; }; return { pro: n(x.pro, d.pro, 1e7), free: n(x.free, d.free, 1e7), costRun: n(x.costRun, d.costRun, 1000), costBrowse: n(x.costBrowse, d.costBrowse, 1000) }; };
const crCfg = (cfg) => cleanCredits(cfg && cfg.credits);
function cleanLogo(l) {
  if (!l || typeof l !== 'object') return null;
  const d = String(l.data || '');
  if (!/^data:image\/(png|jpe?g|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/i.test(d) || d.length > 190000) return null;
  return { data: d, bg: l.bg === 'tile' ? 'tile' : 'none', color: /^#[0-9a-f]{6}$/i.test(String(l.color || '')) ? l.color : '#4d6bfe', at: Date.now() };
}

let cfgCache = null, cfgAt = 0;
async function getCfg(force) {
  if (!db.enabled()) return { ...DEFAULT_CFG };
  if (!force && cfgCache && Date.now() - cfgAt < 4000) return cfgCache;
  let c = null;
  try { c = await db.jget('cfg'); } catch { c = null; }
  cfgCache = { ...DEFAULT_CFG, ...(c || {}) }; cfgAt = Date.now();
  return cfgCache;
}
const ART_IDS = ['chat-check', 'orb', 'cube', 'spark', 'shield', 'bolt', 'brain', 'rocket', 'book'];
const hex = (c, d) => (/^#[0-9a-f]{6}$/i.test(String(c || '')) ? c : d);
function cleanPopup(p) {
  if (!p || typeof p !== 'object') return null;
  const img = String(p.image || '');
  return {
    enabled: !!p.enabled, id: String(p.id || Date.now()).slice(0, 30),
    title: String(p.title || '').slice(0, 80), body: String(p.body || '').slice(0, 600), button: String(p.button || 'المتابعة').slice(0, 30),
    art: ART_IDS.includes(p.art) ? p.art : (img ? 'custom' : 'chat-check'),
    image: /^(data:image\/(png|jpe?g|webp|svg\+xml);base64,|https:\/\/)/i.test(img) && img.length < 150000 ? img : '',
    c1: hex(p.c1, '#3a3d46'), c2: hex(p.c1, '#3a3d46'), dismissible: p.dismissible !== false,
  };
}
async function saveCfg(patch) {
  const cur = await getCfg(true);
  const n = { ...cur };
  for (const k of Object.keys(DEFAULT_CFG)) if (patch && k in patch) n[k] = patch[k];
  n.dailyLimit = Math.max(0, Math.min(100000, +n.dailyLimit || 0));
  n.maxJobs = Math.max(1, Math.min(20, +n.maxJobs || 3));
  n.disabledModels = Array.isArray(n.disabledModels) ? n.disabledModels.map(String).slice(0, 30) : [];
  n.announcement = String(n.announcement || '').slice(0, 500);
  n.maintenanceMsg = String(n.maintenanceMsg || '').slice(0, 300);
  n.defaultModel = String(n.defaultModel || '').slice(0, 40);
  n.announcementType = ['info', 'warn', 'ok'].includes(n.announcementType) ? n.announcementType : 'info';
  if ('popup' in (patch || {})) n.popup = cleanPopup(patch.popup);
  if ('logo' in (patch || {})) n.logo = cleanLogo(patch.logo);
  n.credits = cleanCredits(n.credits);
  n.tokCap = Math.max(0, Math.min(1e10, Math.round(+n.tokCap || 0)));
  n.guest = n.guest !== false;
  n.passwordAuth = n.passwordAuth !== false;
  n.guestTokCap = Math.max(0, Math.min(1e10, Math.round(+n.guestTokCap || 0)));
  n.guestDaily = Math.max(0, Math.min(100000, Math.round(+n.guestDaily || 0)));
  n.maintenance = !!n.maintenance; n.signupOpen = n.signupOpen !== false; n.allowSearch = n.allowSearch !== false;
  await db.jset('cfg', n); cfgCache = n; cfgAt = Date.now();
  return n;
}

const getUser = async (email) => (db.enabled() && !isGuest(email) ? db.jget('u:' + norm(email)) : null);

// يسجّل المستخدم أو يحدّث آخر دخول. يعيد السجل (فيه banned).
async function touchUser(p) {
  const email = norm(p.email);
  if (!db.enabled() || !email) return { email, name: p.name || '', picture: p.picture || '', banned: false, role: isAdmin(email) ? 'admin' : 'user' };
  let u = await db.jget('u:' + email);
  const now = Date.now();
  if (!u) {
    u = { email, name: p.name || '', picture: p.picture || '', created: now, last: now, logins: 1, banned: false, limit: 0, note: '', plan: 'free', chose: false };
    await db.pipe([['SET', 'u:' + email, JSON.stringify(u)], ['SADD', 'users', email]]);
  } else {
    u.name = p.name || u.name; u.picture = p.picture || u.picture; u.last = now; u.logins = (u.logins || 0) + 1;
    await db.jset('u:' + email, u);
  }
  u.role = isAdmin(email) ? 'admin' : 'user';
  return u;
}
// يمنح/يسحب Pro بالبريد (ينشئ سجلًا مبدئيًا إن لم يسجّل بعد)
// المدة: minutes (الأولوية) أو days؛ 0 = بلا انتهاء. الحد الأدنى دقيقة والأقصى 5 سنوات
async function setPlan(email, plan, days, minutes) {
  email = norm(email);
  let u = await db.jget('u:' + email);
  if (!u) { u = { email, name: '', picture: '', created: Date.now(), last: 0, logins: 0, banned: false, limit: 0, note: '', chose: false }; }
  u.plan = plan === 'pro' ? 'pro' : 'free';
  const mins = +minutes > 0 ? +minutes : (+days > 0 ? +days * 1440 : 0);
  u.proUntil = u.plan === 'pro' && mins > 0 ? Date.now() + Math.min(5 * 525600, Math.max(1, mins)) * 60000 : 0;
  u.proAt = Date.now();
  await db.pipe([['SET', 'u:' + email, JSON.stringify(u)], ['SADD', 'users', email]]);
  return u;
}
async function saveUser(u) { await db.jset('u:' + norm(u.email), u); await db.cmd('SADD', 'users', norm(u.email)); }

async function allUsers() {
  if (!db.enabled()) return [];
  const emails = (await db.cmd('SMEMBERS', 'users')) || [];
  if (!emails.length) return [];
  const rs = await db.pipe(emails.map((e) => ['GET', 'u:' + e]));
  return rs.map(db.parse).filter(Boolean);
}

async function audit(type, who, data) {
  if (!db.enabled()) return;
  try {
    await db.pipe([['LPUSH', 'log', JSON.stringify({ t: Date.now(), type, who: who || '', d: data || null })], ['LTRIM', 'log', 0, 599]]);
  } catch { /* السجل لا يُفشل العملية */ }
}

const dayKey = () => new Date().toISOString().slice(0, 10).replace(/-/g, '');
async function usageToday(email) {
  if (!db.enabled()) return 0;
  return +(await db.cmd('GET', 'use:' + quotaId(email) + ':' + dayKey())) || 0;
}
async function bumpUsage(email) {
  if (!db.enabled()) return 0;
  const k = 'use:' + quotaId(email) + ':' + dayKey();
  const r = await db.pipe([['INCR', k], ['EXPIRE', k, 172800], ['INCR', 'stat:msgs:' + dayKey()], ['EXPIRE', 'stat:msgs:' + dayKey(), 60 * 86400]]);
  return +r[0] || 0;
}

// يتحقق من السماح للمستخدم بالعمل: حظر/صيانة/حد يومي. يعيد {ok, code, error}
async function gate(email, { count } = {}) {
  email = norm(email);
  if (!db.enabled()) return { ok: true };
  let cfg, u;
  try { [cfg, u] = await Promise.all([getCfg(), getUser(email)]); }
  catch (e) { // القاعدة معطّلة (حدّ الخطة/شبكة): لا نقطع الدردشة عن الجميع؛ نسمح ونعلّم الوضع المتدهور
    console.error('gate degraded:', e && e.message);
    return { ok: true, cfg: { ...DEFAULT_CFG }, user: null, degraded: true };
  }
  if (isAdmin(email)) return { ok: true, cfg, user: u };
  if (u && u.banned) return { ok: false, code: 'banned', error: 'تم إيقاف هذا الحساب' + (u.note ? ' — ' + u.note : '') };
  if (cfg.maintenance) return { ok: false, code: 'maintenance', error: cfg.maintenanceMsg };
  if (isGuest(email) && !guestOpen(cfg)) return { ok: false, code: 'guest', error: 'الدخول كضيف متوقف حاليًا؛ سجّل الدخول بحساب.' };
  if (count) {
    const lim = isGuest(email) ? cfg.guestDaily || 0 : (u && u.limit) || cfg.dailyLimit || 0;
    if (lim) { const used = await usageToday(email).catch(() => 0); if (used >= lim) return { ok: false, code: 'limit', error: `بلغت حدك اليومي (${lim} رسالة). يتجدد غدًا.` }; }
  }
  return { ok: true, cfg, user: u };
}

// ═══ الرصيد الشهري + الرصيد الإضافي الممنوح من المالك ═══
const monthKey = () => new Date().toISOString().slice(0, 7).replace('-', '');
async function creditState(email, u, cfg) {
  email = norm(email);
  if (isGuest(email)) { const c = crCfg(cfg); return { unlimited: false, monthly: 0, used: 0, bonus: 0, remaining: 0, costRun: c.costRun, costBrowse: c.costBrowse }; }
  if (!db.enabled() || isAdmin(email)) return { unlimited: true, remaining: Infinity, monthly: 0, used: 0, bonus: 0 };
  try { cfg = cfg || (await getCfg()); u = u === undefined ? await getUser(email) : u; } catch { return { unlimited: true, remaining: Infinity, monthly: 0, used: 0, bonus: 0 }; }
  const c = crCfg(cfg), ov = u && u.creditMonthly != null && u.creditMonthly !== '' && Number.isFinite(+u.creditMonthly) && +u.creditMonthly >= 0 ? Math.round(+u.creditMonthly) : null;
  const monthly = ov != null ? ov : (isPro(u, email) ? c.pro : c.free);
  let used = 0; try { used = +(await db.cmd('GET', 'cr:' + email + ':' + monthKey())) || 0; } catch { return { unlimited: true, remaining: Infinity, monthly: 0, used: 0, bonus: 0 }; }
  const bonus = Math.max(0, Math.round(+(u && u.bonusCredits) || 0));
  return { unlimited: false, monthly, used, bonus, remaining: Math.max(0, monthly - used) + bonus, costRun: c.costRun, costBrowse: c.costBrowse };
}
// يخصم رصيدًا (الشهري أولًا ثم الإضافي). يعيد { ok, remaining } ولا يخصم شيئًا إن لم يكفِ
async function chargeCredit(email, cost) {
  email = norm(email); cost = Math.max(0, Math.round(+cost || 0));
  const st = await creditState(email);
  if (st.unlimited || !cost) return { ok: true, remaining: st.remaining, unlimited: !!st.unlimited };
  if (st.remaining < cost) return { ok: false, remaining: st.remaining };
  const fromMonth = Math.min(cost, Math.max(0, st.monthly - st.used)), fromBonus = cost - fromMonth;
  // خصم ذرّي: نزيد العدّاد أولًا ثم نتحقق من السقف، فإن تجاوزناه (طلب متزامن) نتراجع بدل أن نتجاوز الرصيد
  if (fromMonth) {
    const k = 'cr:' + email + ':' + monthKey();
    const r = await db.pipe([['INCRBY', k, fromMonth], ['EXPIRE', k, 70 * 86400]]);
    if (Number(r && r[0]) > st.monthly) { await db.cmd('DECRBY', k, fromMonth).catch(() => {}); return { ok: false, remaining: Math.max(0, st.remaining) }; }
  }
  if (fromBonus) {
    // الرصيد الإضافي يُقرأ ويُكتب: نقفله لثوانٍ حتى لا يخصم طلبان معًا من الرصيد نفسه
    const lk = 'crlock:' + email; let got = null;
    for (let i = 0; i < 6 && !got; i++) { got = await db.cmd('SET', lk, '1', 'NX', 'EX', 5).catch(() => 'x'); if (!got) await new Promise((r) => setTimeout(r, 120)); }
    try {
      const u = await getUser(email);
      if (u) {
        if ((+u.bonusCredits || 0) < fromBonus) { if (fromMonth) await db.cmd('DECRBY', 'cr:' + email + ':' + monthKey(), fromMonth).catch(() => {}); return { ok: false, remaining: Math.max(0, st.remaining) }; }
        u.bonusCredits = Math.max(0, (+u.bonusCredits || 0) - fromBonus); await saveUser(u);
      }
    } finally { if (got) await db.cmd('DEL', lk).catch(() => {}); }
  }
  return { ok: true, remaining: st.remaining - cost };
}
// ═══ رصيد التوكن الشهري: مليون لكل مستخدم (يعدّله المالك)، والمالك بلا حد ═══
const tokKey = (email) => 'tk:' + quotaId(email) + ':' + monthKey();
const estTok = (chars) => Math.ceil(Math.max(0, +chars || 0) / 3); // تقدير عند غياب أرقام المزوّد (نص عربي/إنجليزي مختلط)
async function tokenState(email, cfg) {
  const free = { unlimited: true, cap: 0, used: 0, remaining: Infinity };
  if (!db.enabled() || !norm(email) || isAdmin(email)) return free;
  try {
    cfg = cfg || (await getCfg());
    const field = isGuest(email) ? 'guestTokCap' : 'tokCap';
    const cap = cfg[field] === undefined ? DEFAULT_CFG[field] : Math.max(0, Math.round(+cfg[field] || 0));
    if (!cap) return free;
    const used = +(await db.cmd('GET', tokKey(email))) || 0;
    return { unlimited: false, cap, used, remaining: Math.max(0, cap - used) };
  } catch { return free; } // القاعدة معطّلة: لا نقطع الخدمة
}
// يضيف الاستهلاك ويعيد المجموع الجديد (0 إن لم يُحسب)
async function addTokens(email, n) {
  n = Math.round(+n || 0);
  if (n <= 0 || !db.enabled() || !norm(email) || isAdmin(email)) return 0;
  try { const k = tokKey(email), r = await db.pipe([['INCRBY', k, n], ['EXPIRE', k, 70 * 86400]]); return +(r && r[0]) || 0; }
  catch { return 0; }
}
const TOK_MSG = 'انتهى رصيدك الشهري من التوكن. يتجدد أول الشهر، أو تواصل مع المالك.';

module.exports = { isGuest, quotaId, newGuest, guestOpen, tokenState, addTokens, estTok, TOK_MSG, creditState, chargeCredit, crCfg, cleanCredits, TELEGRAM, isPro, tierOf, setPlan, ART_IDS, ADMIN_DEFAULT, ADMINS_BUILTIN, isAdmin, norm, getCfg, saveCfg, DEFAULT_CFG, getUser, touchUser, saveUser, allUsers, audit, usageToday, bumpUsage, gate, dayKey };
