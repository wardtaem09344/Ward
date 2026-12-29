// المزودون المجانيون: كتالوج + مزامنة قائمة نماذج كل مزود + حذف تلقائي لما ينتهي.
// لكل مزود مفتاحه (يضعه المالك من لوحة التحكم أو من متغيرات البيئة)، وبعضهم يعمل بلا مفتاح.
// النماذج لا تُخزَّن كسجلات مستقلة: تُشتق من آخر قائمة أعلنها المزود، فما يختفي منها يختفي من الموقع.
const crypto = require('crypto');
const db = require('./db.js');

const SYNC_EVERY = 6 * 3600000;   // تحديث قوائم النماذج
const RETRY_EVERY = 1800000;      // إعادة المحاولة بعد تحديث فاشل
const DEAD_FOR = 3 * 86400000;    // نموذج فشل بـ«غير موجود» يبقى محذوفًا ولو ظل في قائمة المزود
const PER_PROVIDER = 60;
const AGENT_PER_PROVIDER = 8;

const NOT_CHAT = /embed|whisper|tts|speech|transcri|moderation|rerank|\bocr\b|guard|safety|stable-diffusion|sdxl|flux|imagen|image-gen|-image\b|veo|lyria|\bclip\b|parakeet|solaria|orpheus|playai|audio|realtime|\blive\b|video|bge-|-translate\b|-summari[sz]e\b|nemoretriever|retriev|reward|parse|deplot|kosmos|vila|neva|fuyu/i;
// «مجاني» كما يعلنه المزود نفسه: لاحقة :free أو سعر صفر أو isFree
const zero = (v) => v !== undefined && v !== null && v !== '' && Number(v) === 0;
const freeMarked = (m) => /:free$/i.test(m.id) || m.isFree === true || m.is_free === true || !!(m.pricing && zero(m.pricing.prompt ?? m.pricing.input) && zero(m.pricing.completion ?? m.pricing.output));
const all = () => true;

/* keyless: يعمل بلا مفتاح · free: أي النماذج مجانية · env: متغير بيئة بديل عن اللوحة */
const CATALOG = [
  { id: 'kilo', name: 'Kilo Gateway', base: 'https://api.kilo.ai/api/gateway', alt: ['https://ai-gateway.kilo.ai/api/v1'], keyless: true, env: 'KILO_API_KEY', site: 'https://app.kilo.ai', note: 'بلا مفتاح: نماذج ‎:free‎ فقط، بحد لكل عنوان IP. قد يسجّل المزود المحادثات للتدريب.', free: (m) => /:free$/i.test(m.id) || m.id === 'kilo-auto/free' },
  { id: 'ovh', name: 'OVHcloud AI', base: 'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1', keyless: true, env: 'OVH_AI_KEY', site: 'https://endpoints.ai.cloud.ovh.net', note: 'بلا مفتاح: طلبان في الدقيقة لكل نموذج ولكل IP.', free: all },
  { id: 'openrouter', name: 'OpenRouter', base: 'https://openrouter.ai/api/v1', env: 'OPENROUTER_API_KEY', site: 'https://openrouter.ai/keys', note: 'نماذج ‎:free‎ (حوالي 50 طلبًا يوميًا).', free: (m) => /:free$/i.test(m.id) },
  { id: 'groq', name: 'Groq', base: 'https://api.groq.com/openai/v1', env: 'GROQ_API_KEY', site: 'https://console.groq.com/keys', note: 'خطة مجانية سريعة جدًا بحدود يومية.', free: all },
  { id: 'gemini', name: 'Google Gemini', base: 'https://generativelanguage.googleapis.com/v1beta/openai', env: 'GEMINI_API_KEY', site: 'https://aistudio.google.com/apikey', note: 'الطبقة المجانية: نماذج Flash وGemma.', free: (m) => /flash|gemma/i.test(m.id) },
  { id: 'mistral', name: 'Mistral', base: 'https://api.mistral.ai/v1', env: 'MISTRAL_API_KEY', site: 'https://console.mistral.ai/api-keys', note: 'خطة التجربة المجانية (Experiment).', free: all },
  { id: 'cohere', name: 'Cohere', base: 'https://api.cohere.ai/compatibility/v1', models: 'https://api.cohere.com/v1/models?endpoint=chat&page_size=100', env: 'COHERE_API_KEY', site: 'https://dashboard.cohere.com/api-keys', note: 'مفتاح تجريبي مجاني، لغير الاستعمال التجاري.', free: all },
  { id: 'nvidia', name: 'NVIDIA NIM', base: 'https://integrate.api.nvidia.com/v1', env: 'NVIDIA_API_KEY', site: 'https://build.nvidia.com/settings/api-keys', note: 'وصول مجاني للمطورين بحد طلبات في الدقيقة.', free: all, maxTokens: 8192 },
  { id: 'sambanova', name: 'SambaNova', base: 'https://api.sambanova.ai/v1', env: 'SAMBANOVA_API_KEY', site: 'https://cloud.sambanova.ai/apis', note: 'طبقة مجانية محدودة.', free: all },
  { id: 'zai', name: 'Z.ai (GLM)', base: 'https://api.z.ai/api/paas/v4', env: 'ZAI_API_KEY', site: 'https://z.ai/manage-apikey/apikey-list', note: 'نماذج GLM Flash مجانية.', fixed: [['glm-4.7-flash', 'GLM 4.7 Flash', 200000], ['glm-4.5-flash', 'GLM 4.5 Flash', 128000]] },
  { id: 'opencode', name: 'OpenCode Zen', base: 'https://opencode.ai/zen/v1', env: 'OPENCODE_API_KEY', site: 'https://opencode.ai/auth', note: 'النماذج المنتهية بـ ‎-free‎ (مجانية لفترات).', free: (m) => /-free$|^big-pickle$/i.test(m.id) },
  { id: 'llm7', name: 'LLM7.io', base: 'https://api.llm7.io/v1', env: 'LLM7_API_KEY', site: 'https://token.llm7.io', note: 'رمز مجاني؛ نماذج turbo.', free: (m) => m.tier === 'turbo' },
  { id: 'modelscope', name: 'ModelScope', base: 'https://api-inference.modelscope.cn/v1', env: 'MODELSCOPE_API_KEY', site: 'https://modelscope.cn/my/myaccesstoken', note: 'حصة يومية مجانية، يحتاج توثيق حساب صيني.', free: all },
  { id: 'freellmapi', name: 'FreeLLMAPI (سيرفرك)', base: '', needsBase: true, env: 'FREELLMAPI_KEY', site: 'https://github.com/tashfeenahmed/freellmapi', note: 'مجمّع مفتوح المصدر تشغّله على سيرفرك؛ ضع رابطه (‎…/v1) ومفتاحه.', free: all },
];

/* ───── الحالة ───── */
const EMPTY = () => ({ keys: {}, base: {}, off: {}, list: {}, at: {}, err: {}, dead: {}, custom: [] });
let mem = null, memAt = 0;
const reset = () => { mem = null; memAt = 0; };
async function load(force) {
  if (mem && (!db.enabled() || (!force && Date.now() - memAt < 30000))) return mem;
  if (db.enabled()) {
    try { mem = { ...EMPTY(), ...((await db.jget('prov')) || {}) }; memAt = Date.now(); }
    catch (e) { console.error('providers degraded:', e && e.message); if (!mem) mem = EMPTY(); memAt = Date.now(); }
  } else if (!mem) mem = EMPTY();
  return mem;
}
async function save(st) { mem = st; memAt = Date.now(); if (db.enabled()) await db.jset('prov', st); }

/* المزودون الذين أضافهم المالك بنفسه: أي واجهة متوافقة مع OpenAI */
const defs = (st) => CATALOG.concat((st.custom || []).map((c) => ({ id: c.id, name: c.name, base: c.base, custom: true, site: '', note: c.all ? 'مزود أضفته: كل نماذجه.' : 'مزود أضفته: ما يعلنه مجانيًا فقط.', free: c.all ? all : freeMarked })));

async function creds(def, st) {
  const key = st.keys[def.id] || (def.env && process.env[def.env]) || '';
  const base = String(st.base[def.id] || def.base || '').replace(/\/+$/, '');
  return { key, base };
}
const ready = (def, st, c) => !st.off[def.id] && !!(def.keyless || c.key) && !!c.base;

/* ───── قراءة قائمة النماذج ───── */
const num = (...v) => { for (const x of v) if (+x > 0) return Math.floor(+x); return 0; };
const expired = (m, now) => [m.expiration_date, m.retires_on, m.deprecation_date].some((d) => d && Date.parse(d) < now);
function parseModels(def, json) {
  const arr = Array.isArray(json) ? json : (json && (json.data || json.models || json.result)) || [];
  if (!Array.isArray(arr)) return null;
  const out = [], seen = new Set(), now = Date.now();
  for (const m0 of arr) {
    if (!m0 || typeof m0 !== 'object') continue;
    let id = String(def.id === 'cohere' ? m0.name || m0.id || '' : m0.id || m0.name || '');
    if (def.id === 'gemini') id = id.replace(/^models\//, '');
    if (!id || id.length > 160 || seen.has(id)) continue;
    const m = { ...m0, id };
    if (NOT_CHAT.test(id) || m.active === false || expired(m, now)) continue;
    if (m.model_type && m.model_type !== 'chat') continue;
    if (m.type && /embed|image|audio|rerank|moderation/i.test(String(m.type))) continue;
    const om = m.architecture && m.architecture.output_modalities;
    if (Array.isArray(om) && om.length && !om.includes('text')) continue;
    if (!(def.free || all)(m)) continue;
    seen.add(id);
    const ctx = num(m.context_length, m.context_window && m.context_window.tokens, m.context_window, m.max_context_length, m.inputTokenLimit);
    const title = typeof m0.name === 'string' && m0.name !== id && !/^models\//.test(m0.name) ? m0.name : '';
    out.push([id, title.slice(0, 80), ctx]);
    if (out.length >= PER_PROVIDER) break;
  }
  return out;
}

async function fetchList(def, c) {
  if (def.fixed) return { list: def.fixed };
  const url = def.models || c.base + '/models';
  let r;
  try { r = await fetch(url, { headers: { Accept: 'application/json', ...(c.key ? { Authorization: 'Bearer ' + c.key } : {}) }, signal: AbortSignal.timeout(8000) }); }
  catch (e) { return { err: 'تعذّر الوصول: ' + String((e && e.message) || e).slice(0, 80) }; }
  if (r.status === 401 || r.status === 403) return { err: 'المزود رفض المفتاح (' + r.status + ')', rejected: true };
  if (!r.ok) return { err: 'خطأ ' + r.status + ' من المزود' };
  let j; try { j = await r.json(); } catch { return { err: 'رد غير مفهوم من المزود' }; }
  const list = parseModels(def, j);
  if (!list) return { err: 'صيغة قائمة غير معروفة' };
  return { list };
}

const deadKey = (p, m) => p + '|' + m;
const isDead = (st, p, m) => Date.now() - (st.dead[deadKey(p, m)] || 0) < DEAD_FOR;

/* مزودون حُذفوا من الكتالوج: تُمسح مفاتيحهم وقوائمهم المخزّنة، ومعها مفتاح Cloudflare القديم */
const REMOVED = ['cloudflare', 'aion', 'anyapi', 'unorouter', 'axforge', 'runcrate', 'gonka'];
async function purge(st) {
  if (st.purged === 1) return;
  for (const id of REMOVED) for (const k of ['keys', 'base', 'off', 'list', 'at', 'err']) delete st[k][id];
  delete st.account; st.purged = 1;
  if (db.enabled()) { try { await db.cmd('DEL', 'cfai:cfg'); } catch { st.purged = 0; } }
}

/* ───── المزامنة ───── */
const due = (st, id, now) => now - (st.at[id] || 0) > (st.err[id] ? RETRY_EVERY : SYNC_EVERY);
let running = null;
// force: حدّث الآن · only: مزود واحد
async function sync({ force, only } = {}) {
  const st = await load(true), now = Date.now();
  const jobs = [];
  for (const def of defs(st)) {
    if (only && def.id !== only) continue;
    const c = await creds(def, st);
    if (!ready(def, st, c)) continue;
    if (!force && !due(st, def.id, now)) continue;
    jobs.push(fetchList(def, c).then((r) => ({ def, r })));
  }
  if (!jobs.length) return { synced: 0 };
  const res = await Promise.all(jobs);
  const cur = await load(true); // قد يكون المالك غيّر شيئًا أثناء الجلب
  let removed = 0;
  for (const { def, r } of res) {
    cur.at[def.id] = Date.now();
    if (r.list) {
      const before = (cur.list[def.id] || []).map((x) => x[0]);
      cur.list[def.id] = r.list.filter((x) => !isDead(cur, def.id, x[0]));
      removed += before.filter((id) => !cur.list[def.id].some((x) => x[0] === id)).length;
      delete cur.err[def.id];
    } else { // خطأ عابر: نبقي القائمة السابقة؛ مفتاح مرفوض: نزيلها لأن نماذجها لن تعمل
      cur.err[def.id] = r.err;
      if (r.rejected) cur.list[def.id] = [];
    }
  }
  await purge(cur);
  for (const k of Object.keys(cur.dead)) if (Date.now() - cur.dead[k] > DEAD_FOR) delete cur.dead[k];
  await save(cur);
  return { synced: res.length, removed };
}
// مزامنة في الخلفية إن حان وقتها (قفل حتى لا تتكرر من عدة طلبات). يعيد {job, first} أو null
async function maybeSync() {
  const st = await load(), now = Date.now();
  let stale = false, first = false;
  for (const def of defs(st)) {
    if (st.off[def.id] || !due(st, def.id, now)) continue;
    const c = await creds(def, st);
    if (!ready(def, st, c)) continue;
    stale = true; if (!st.at[def.id]) first = true;
  }
  if (!stale || running) return running ? { job: running, first } : null;
  if (db.enabled()) { try { if (!(await db.cmd('SET', 'provlock', '1', 'NX', 'EX', 60))) return null; } catch { return null; } }
  running = sync().catch((e) => console.error('providers sync:', e && e.message)).finally(() => { running = null; });
  return { job: running, first };
}

/* ───── النماذج الافتراضية للموقع ───── */
const hash = (p, m) => crypto.createHash('sha1').update(p + '|' + m).digest('hex').slice(0, 10);
const isKey = (k) => /^[fg]_[0-9a-f]{10}$/.test(String(k || ''));
// الأقوى للبرمجة: تُعرض أيضًا في وضع الوكيل
const STRONG = /coder|codestral|devstral|gpt-oss-120b|qwen-?3\.\d|qwen-?3[^a-z]*(235b|397b|max|plus)|deepseek|kimi|glm-?(4\.[5-9]|5)|nemotron.*(ultra|super)|llama-?3[._-]3-70b|llama-?4|gemini-.*flash(?!-lite)|mistral-(large|medium)|command-a|intellect|minimax|big-pickle/i;
function pretty(id, title) {
  let s = title || id.split('/').pop().replace(/:free$/i, '').replace(/-free$/i, '');
  return s.replace(/\s*\((free)\)\s*$/i, '').replace(/^[^:]{2,24}:\s+/, '').slice(0, 60);
}
async function entries() {
  const st = await load(), out = [];
  for (const def of defs(st)) {
    const c = await creds(def, st);
    if (!ready(def, st, c)) continue;
    for (const [id, title, ctx] of st.list[def.id] || def.fixed || []) if (!isDead(st, def.id, id)) out.push({ def, c, id, title, ctx });
  }
  return out;
}
async function publicModels() {
  const list = await entries(), out = [], agents = {};
  for (const e of list) out.push({ key: 'f_' + hash(e.def.id, e.id), name: pretty(e.id, e.title), version: '', desc: e.def.name + ' · مجاني', agent: false, logo: '', dom: '', color: '', builtin: false, prov: e.def.name });
  for (const e of list) {
    if (!STRONG.test(e.id) || (e.ctx && e.ctx < 32000) || (agents[e.def.id] = (agents[e.def.id] || 0) + 1) > AGENT_PER_PROVIDER) continue;
    out.push({ key: 'g_' + hash(e.def.id, e.id), name: pretty(e.id, e.title), version: '', desc: e.def.name + ' · مجاني', agent: true, logo: '', dom: '', color: '', builtin: false, prov: e.def.name });
  }
  return out;
}
// رسائل المزود التي تعني أن النموذج انتهى (لا خطأ عابر)
const GONE = /model[^\n]{0,100}?(not found|does not exist|doesn't exist|not exist|decommissioned|deprecated|no longer (available|supported|served)|unavailable for free|has been (removed|retired))|no endpoints found|unknown model|invalid model( id| name)?\b|no such model|model_not_found|model_decommissioned/i;
const isGone = (status, body) => status === 402 || status === 410 || ((status === 400 || status === 404) && GONE.test(String(body || '')));
async function markDead(provId, model) {
  const st = await load(true);
  st.dead[deadKey(provId, model)] = Date.now();
  if (st.list[provId]) st.list[provId] = st.list[provId].filter((x) => x[0] !== model);
  await save(st).catch(() => {});
}
async function runtime(key) {
  if (!isKey(key)) return null;
  const h = key.slice(2);
  const e = (await entries()).find((x) => hash(x.def.id, x.id) === h);
  if (!e) return null;
  const conn = (base) => ({ type: 'openai', url: base + '/chat/completions', model: e.id, key: e.c.key, headers: {}, ...(e.ctx ? { ctx: e.ctx } : {}), ...(e.def.maxTokens ? { maxTokens: e.def.maxTokens } : {}) });
  const name = pretty(e.id, e.title);
  return {
    key, upstream: e.id, conn: conn(e.c.base), alts: (e.def.alt || []).map(conn), agent: key[0] === 'g', name, label: name, desc: e.def.name, builtin: false, instructions: '', hasKb: false, status: 'published', prov: e.def.id,
    onFail: async (status, body) => { if (isGone(status, body)) await markDead(e.def.id, e.id); },
  };
}

/* ───── لوحة المالك ───── */
const mask = (s) => { s = String(s || ''); return !s ? '' : s.length <= 8 ? '••••' : s.slice(0, 3) + '••••' + s.slice(-3); };
async function adminView() {
  const st = await load(true), out = [];
  for (const def of defs(st)) {
    const c = await creds(def, st);
    out.push({
      id: def.id, name: def.name, note: def.note, site: def.site || '', keyless: !!def.keyless, custom: !!def.custom, needsBase: !!def.needsBase,
      base: st.base[def.id] || '', key: mask(c.key), fromEnv: !st.keys[def.id] && !!c.key, off: !!st.off[def.id], on: ready(def, st, c),
      models: (st.list[def.id] || def.fixed || []).filter((x) => !isDead(st, def.id, x[0])).map((x) => x[0]), err: st.err[def.id] || '', at: st.at[def.id] || 0,
    });
  }
  return out;
}
const cleanBase = (u) => {
  u = String(u || '').trim().replace(/\/+$/, '').replace(/\/chat\/completions$/, '');
  if (!u) return '';
  const local = process.env.AISEEK_ALLOW_LOCAL === '1';
  if (!(local ? /^https?:\/\//i : /^https:\/\//i).test(u)) throw new Error('رابط المزود يجب أن يبدأ بـ https://');
  if (!local && /^https:\/\/(localhost|127\.|10\.|192\.168\.|169\.254\.|\[?::1)/i.test(u)) throw new Error('رابط غير مسموح');
  return u.slice(0, 300);
};
// حفظ إعداد مزود: مفتاح/رابط/تفعيل. قيمة فارغة تمسح، وقيمة مقنّعة تُبقي المحفوظ
async function setProvider(id, patch) {
  const st = await load(true);
  if (!defs(st).some((d) => d.id === id)) throw new Error('مزود غير معروف');
  if (typeof patch.key === 'string' && !patch.key.includes('••••')) { const k = patch.key.trim().slice(0, 600); if (k) st.keys[id] = k; else delete st.keys[id]; }
  if (typeof patch.base === 'string') { const b = cleanBase(patch.base); if (b) st.base[id] = b; else delete st.base[id]; }
  if (patch.off !== undefined) { if (patch.off) st.off[id] = 1; else delete st.off[id]; }
  delete st.at[id]; delete st.err[id];
  if (!st.keys[id]) { const d = defs(st).find((x) => x.id === id); if (!d.keyless && !(d.env && process.env[d.env])) delete st.list[id]; }
  await save(st);
}
async function addCustom({ name, base, key, all: every }) {
  const st = await load(true);
  if (st.custom.length >= 20) throw new Error('الحد 20 مزودًا مضافًا');
  const b = cleanBase(base); if (!b) throw new Error('ضع رابط المزود');
  const id = 'c_' + crypto.randomBytes(3).toString('hex');
  st.custom.push({ id, name: String(name || '').trim().slice(0, 40) || new URL(b).hostname, base: b, all: !!every });
  if (key) st.keys[id] = String(key).trim().slice(0, 600);
  await save(st);
  return id;
}
async function delCustom(id) {
  const st = await load(true);
  st.custom = st.custom.filter((c) => c.id !== id);
  for (const k of ['keys', 'base', 'off', 'list', 'at', 'err']) delete st[k][id];
  await save(st);
}

module.exports = { CATALOG, isKey, sync, maybeSync, publicModels, runtime, adminView, setProvider, addCustom, delCustom, markDead, parseModels, isGone, reset };
