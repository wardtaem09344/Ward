// حلقة الوكيل agentRun: التفكير والأدوات والملفات والطرفية
// جزء من agent.js (انظر agent.js لخريطة الأجزاء). لا حالة عامة مشتركة بين الأجزاء إلا عبر الاستيراد.
const crypto = require('crypto');
const U = require('../users.js');
const K = require('../core.js');
const TERM = require('../term.js');
const BR = require('../browser.js');
const MD = require('../media.js');
const IQ = require('../imgq.js');
const PI = require('../pimg.js');
// عبارة البحث الفوري: نص السؤال نفسه منظَّفًا؛ وإن كان قصيرًا (متابعة) يُضاف إليه آخر سؤال سابق للسياق
function preQuery(text, idx, convo) {
  let q = String(text || '').replace(/[\r\n]+/g, ' ').replace(/[<>]/g, ' ').replace(/\s+/g, ' ').trim();
  if (q.length < 30) { const prev = ((convo.messages || []).slice(0, Math.max(0, (idx || 1) - 1)).filter((m) => m.role === 'user').slice(-1)[0] || {}).text; if (prev) q = String(prev).replace(/\s+/g, ' ').trim().slice(0, 90) + ' ' + q; }
  return q.slice(0, 160);
}
const { needsSearch } = require('../core/needsearch.js');
const Mdl = require('../models.js');
const KB = require('../kb.js');
const PACK = require('../pack.js');
const SH = require('../shell.js');
const { errHint, errSig } = require('../core/hints.js');
const { cmdGuard } = require('../core/guard.js');
const { Stop, nowMs, sleep, toolsDone } = require('./util.js');
const { projFiles, shellFs } = require('./project.js');
const { callModel } = require('./model.js');
const SL = require('./sitelint.js');
const BG = require('./budget.js');
const { doSearch, readSource } = require('./web.js');
const { compactScratch, resumeNote, isContinue, makeTaskDir, capacity, ctxPlan, AUTO_MAX } = require('../core/compact.js');

/* ───────── حلقة الوكيل (منقولة من الواجهة) ───────── */
// env: { sig, cancelled, soft, hard, touch() }  — touch يُجدول حفظ الحالة المرئية
async function agentRun(job, convo, um, a, st, env) {
  const nowMs = () => Date.now() + (job.clk || 0); // ساعة المتصفح، لتتطابق الأزمنة المعروضة
  if (convo && convo.proj && !convo._pf) { try { Object.defineProperty(convo, '_pf', { value: await projFiles(job.email, convo), enumerable: false, writable: true }); } catch { /* المشروع اختياري */ } }
  const S = job.S, MB = job.mb || K.MB, MODELS = Object.values(MB);
  const off = new Set(job.off || []);
  const ok = (k) => MB[k] && !off.has(k);
  const selM = MB[S.model] || {};
  const selAgent = selM.agent !== false;       // النموذج المختار يملك قوة الـ Agent (ملفات وأوامر)
  a.agent = !!selAgent; a.web = !!(S.web && selAgent);
  // نماذج المزودين المجانيين لا تدخل فريق الاستشارة ولا سلسلة البدائل تلقائيًا: تعمل حين يختارها المستخدم
  const teamKeys = () => { const all = MODELS.filter((m) => !m.prov).map((m) => m.key).filter(ok), sel = Array.isArray(S.team) ? S.team.filter((k) => all.includes(k)) : all; return sel.length ? sel : all; };
  const consultText = (cur) => {
    const L = MODELS.filter((x) => x.key !== cur && teamKeys().includes(x.key)).map((x) => `${x.key} (${x.skill || (K.MINFO[x.key] || {}).skill || x.label})`);
    return L.length ? `يمكنك الاستعانة بنموذج آخر كمساعد تفكير متى رأيت أن المهمة صعبة وتحتاج رأيًا ثانيًا أو مراجعة أو اختصاصًا آخر (لا تستعن بأحد إن كانت المهمة بسيطة؛ ويمكنك الاستعانة بنموذج أو اثنين أو أكثر على مراحل): <consult model="المفتاح">سؤالك أو المطلوب منه بدقة</consult> ثم توقف فورًا ليصلك رأيه فأكمل. النماذج المتاحة: ${L.join('، ')}.` : '';
  };
  const schedule = () => env.touch();
  const idx = convo.messages.indexOf(um) + 1;
  const code = K.isCodeTask(um);
  const webMode = !!S.web && selAgent; // وضع تطوير الويب: ملفات (إنشاء وتعديل) وتفكير وبحث وصور (لا طرفية ولا متصفح)
  const fileMode = selAgent; // نموذج الوكيل يملك كل أدواته دائمًا (ملفات، طرفية، متصفح، بحث) ويقرر وحده ما يستعمل
  const deepS = !!(S.deepThink && S.smartSearch);
  const userQ = K.normQ(um.text);
  const prevA = convo.messages[idx - 2], contin = isContinue(um) && prevA && prevA.role === 'assistant';
  const taskDir = a.taskDir = (contin && prevA.taskDir) || a.taskDir || makeTaskDir(a.id || job.aId || job.id);
  // السياق تلقائي حسب سعة النموذج؛ وإن رفض المزوّد الحجم ينزل السلّم وحده
  const plan = ctxPlan(Math.min(AUTO_MAX, capacity(await Mdl.runtime(S.model).catch(() => null))));
  let hb; const h = K.histText(convo, idx - 1, S, !!selAgent, plan); hb = (contin ? resumeNote(prevA) : '') + (prevA && prevA.mem ? '[ذاكرة المهمة السابقة]\n' + String(prevA.mem).slice(0, 3200) + '\n\n' : '') + (h ? 'سياق المحادثة:\n' + h + '\n\n' : '');

  // تحقق آلي عند المتابعة: هل ما أنجزته المهمة السابقة ما زال موجودًا كما تركته؟ (بدل أن يعيد النموذج الفحص بنفسه)
  let hbChk = '';
  if (contin && prevA && Array.isArray(prevA.afiles) && prevA.afiles.length) {
    try {
      const vfs0 = shellFs(convo, a), names = [...new Set(prevA.afiles.map((f) => f.name))], miss = names.filter((n) => vfs0.read(n) == null);
      hbChk = `[تحقق آلي عند الاستئناف] ${names.length - miss.length} من ${names.length} ملفات موجودة كما تركتها${miss.length ? '؛ مفقودة: ' + miss.slice(0, 8).join('، ') : ' — لا حاجة لإعادة فحصها'}.\n\n`;
    } catch { /* */ }
    hb = hbChk + hb;
  }
  // حالة قابلة للاستئناف
  if (!st.init) {
    st.init = true; st.persona = ''; st.kb = '';
    try {
      const rts = await Mdl.runtime(S.model);
      if (rts && !rts.builtin) {
        st.persona = rts.instructions || '';
        if (rts.hasKb) { const rec = await Mdl.getCustom(S.model); const hits = await KB.retrieve(rec, String(um.text || '').slice(0, 600) + ' ' + (convo.messages.slice(0, idx - 1).filter((m) => m.role === 'user').slice(-1)[0] || {}).text, 6); st.kb = KB.render(hits); st.kbN = hits.length; }
      }
    } catch { /* المعرفة اختيارية */ }
    try { // حزمة المعرفة التأسيسية المدمجة (لكل النماذج)
      const q = String(um.text || '').slice(0, 800) + ' ' + ((convo.messages.slice(0, idx - 1).filter((m) => m.role === 'user').slice(-1)[0] || {}).text || '').slice(0, 300);
      const pk = PACK.select(q, { code: !!code, agent: !!(fileMode && selAgent) });
      st.pack = pk.text; st.packN = pk.n;
    } catch { st.pack = ''; }
    st.round = 0; st.scratch = ''; st.opRounds = 0; st.afterOps = false; st.nCons = 0; st.nSearch = 0; st.nRead = 0;
    st.rejects = 0; st.cited = false; st.inlineThink = !!S.deepThink; st.doneQ = []; st.ci = 0; st.stage = 'rounds'; st.inlineId = '';
    st.ansKey = ok(S.model) ? S.model : 'deepseek'; // وضع الوكيل: النموذج الذي اختاره المستخدم دائمًا، بلا استبدال تلقائي
    if (S.deepThink) {
      const cands = MODELS.filter((x) => teamKeys().includes(x.key));
      st.ansKey = ok(S.model) ? S.model : (cands[0] || MB.deepseek || {}).key;
      const it = { type: 'think', text: '', open: true, status: 'running', t0: nowMs(), id: crypto.randomUUID() };
      a.items.push(it); st.inlineId = it.id;
    }
  }
  // وضع الوكيل: البحث مفتوح دائمًا، و«الجهد» يحدد عمق التفكير وعدد الجولات
  const effort = selAgent ? (['off', 'low', 'mid', 'high', 'max'].includes(S.effort) ? S.effort : 'mid') : '';
  if (selAgent) S.deepThink = effort !== 'off';
  if (selAgent) a.effort = effort;
  let tools = !!S.smartSearch || selAgent;
  let max = tools ? (S.deepThink ? 14 : 10) : 1;
  if (S.deepThink) max = Math.max(max, 10);
  if (fileMode) max = Math.max(max, effort === 'low' ? 28 : effort === 'max' ? 140 : effort === 'high' ? 84 : 60);
  // وضع الوكيل: لا سقف للخطوات؛ يكمل حتى ينتهي عمله أو يوقفه المستخدم أو ينفد رصيده (يتسلسل عبر الاستدعاءات)
  if (fileMode) max = 1e6;
  const opCap = fileMode ? 1e6 : Math.max(18, max - 4);
  const doneQ = new Set(st.doneQ);
  let { scratch, opRounds, afterOps, nCons, nSearch, nRead, rejects, cited, inlineThink, ci, ansKey } = st;
  const roMode = fileMode && (S.amode === 'ro' || !!S.aplan);
  const guard = new Map(); let guardHits = 0, todoNudge = 0, termNote = '', noToolNudge = st.noToolNudge || 0, cutNudge = st.cutNudge || 0, codeNudge = st.codeNudge || 0;
  // رصيد المستخدم (الطرفية الحقيقية والمتصفح يكلّفان المالك): يُفحص هنا ويُخصم عند كل استعمال
  let crS = { unlimited: true, remaining: Infinity, costRun: 0, costBrowse: 0 };
  try { crS = await U.creditState(job.email); } catch { /* بلا قاعدة: بلا حد */ }
  const crCan = (cost) => crS.unlimited || crS.remaining >= cost;
  // رصيد التوكن: يُحسب كل استدعاء نموذج، وعند نفاده تتوقف المهمة مع حفظ ما أُنجز
  const tk = await U.tokenState(job.email).catch(() => ({ unlimited: true }));
  env.use = async (n) => { if (tk.unlimited) return; const t = await U.addTokens(job.email, n); tk.used = t || tk.used + n; };
  const tkOut = () => !tk.unlimited && tk.used >= tk.cap;
  const crTake = async (cost) => { const r = await U.chargeCredit(job.email, cost); if (r.ok) crS.remaining = r.remaining; else crS.remaining = r.remaining; return r; };
  let runFails = 0; const errSeen = new Map(), editFail = new Map();
  let termReal = !webMode && crCan(Math.max(1, crS.costRun || 1)) && TERM.Term.enabled() && fileMode && !!(process.env.TERM_DRIVER || process.env.CODESPACE_URL || process.env.GH_DISPATCH_TOKEN || process.env.GW_TOKEN || process.env.VERCEL || process.env.VERCEL_OIDC_TOKEN || process.env.VERCEL_TOKEN);
  const browserOn = fileMode && !roMode && !webMode && BR.enabled() && crCan(Math.max(1, crS.costBrowse || 1));
  let imgOn = false; if (fileMode && !roMode) { try { imgOn = (await MD.cfg()).on; } catch { /* */ } }
  if (!st.bb) st.bb = { steps: [], calls: 0 };
  // بصمة كل ملفات المحادثة: تكشف هل تغيّر شيء فعلًا
  const allSig = () => { try { const vfs = shellFs(convo, a); return crypto.createHash('md5').update(vfs.names().sort().map((n) => n + '\u0000' + String(vfs.read(n) || '')).join('\u0001')).digest('hex'); } catch { return ''; } };
  // ميزانية المهمة: حدّ للخطوات والأوامر والوقت بحسب حجم الطلب والجهد، مع كشف الدوران
  if (fileMode) {
    let had = false; try { had = shellFs(convo, a).names().length > 0; } catch { /* */ }
    BG.init(st, { text: um.text, effort, hasFiles: had, contin, prevSize: prevA && prevA.budSize, sig: allSig() });
    a.budSize = st.bud.size;
    if (st.bud.termDead) termReal = false;
  }
  if (!st.seen) st.seen = [];
  // الفحص التلقائي: صفحة ويب بُنيت أو عُدّلت في هذه المهمة تُلتقط وتُفحص دون انتظار طلب النموذج، وما يظهر فيه يعود إليه ليصلحه
  const htmlSig = () => { const vfs = shellFs(convo, a); return vfs.names().filter((n) => /\.html?$/i.test(n)).map((n) => { const c = String(vfs.read(n) || ''); return n + ':' + c.length + ':' + crypto.createHash('md5').update(c).digest('hex').slice(0, 8); }).join('|'); };
  const codeSig = () => { const vfs = shellFs(convo, a); return vfs.names().filter((n) => /\.(?:m?js|cjs|py|sh|ts)$/i.test(n)).map((n) => n + ':' + String(vfs.read(n) || '').length + ':' + crypto.createHash('md5').update(String(vfs.read(n) || '')).digest('hex').slice(0, 6)).join('|'); };
  const fenceLines = (t) => { let n = 0, m; const re = /```[^\n`]*\n([\s\S]*?)```/g; while ((m = re.exec(String(t || '')))) n += m[1].split('\n').length; return n; };
  const wantsCodeShown = /(?:اعرض|أرني|ارني|أظهر|اظهر|اطبع|show|display|print|paste).{0,40}(?:كود|الكود|الشيفرة|code|snippet|مقتطف)|(?:كود|الكود|code)\s*(?:فقط|only)/i.test(String(um.text || ''));
  const autoShoot = async () => {
    const vfs = shellFs(convo, a), names = vfs.names().filter((n) => /\.html?$/i.test(n));
    if (!names.length) return null;
    const nm = names.includes('index.html') ? 'index.html' : (a.afiles.map((f) => f.name).reverse().find((n) => /\.html?$/i.test(n)) || names[names.length - 1]);
    const html = K.shotHtml(nm, (n) => vfs.read(n)); if (html == null) return null;
    { const ch = await crTake(crS.costBrowse || 0); if (!ch.ok) return null; }
    st.shots = (st.shots || 0) + 1;
    const it = { type: 'shot', id: crypto.randomUUID(), file: nm, w: 0, h: 0, status: 'running', ok: true, img: '', report: '', pre: '', auto: true, t0: nowMs() };
    a.items.push(it); schedule();
    try {
      let tm; const r = await Promise.race([BR.shoot({ html, width: 390, height: 844 }), new Promise((_, no) => { tm = setTimeout(() => no(new Error('انتهت مهلة الفحص التلقائي')), 70000); })]).finally(() => clearTimeout(tm));
      it.w = r.w; it.h = r.h; it.img = r.shot || ''; it.report = r.report; it.issues = r.issues; it.title = r.title || '';
      a.items.filter((x) => x.type === 'shot' && x.img && x !== it).slice(0, -5).forEach((x) => { delete x.img; });
      it.status = 'done'; it.ms = nowMs() - it.t0; schedule();
      return { issues: r.issues || 0, fb: `✓ فحص تلقائي لـ «${nm}» بعرض الجوال (${r.w}×${r.h}) — عُرضت اللقطة للمستخدم. تقرير ما تُظهره:\n${K.clipOut(r.report, 4200, '')}\n` };
    } catch (e) { if (e instanceof Stop) throw e; it.ok = false; it.out = BR.redact(e.message); it.status = 'done'; it.ms = nowMs() - it.t0; schedule(); return null; }
  };
  const inlineIt = () => a.items.find((x) => x.id === st.inlineId) || null;
  const inlineUpd = (t) => {
    const it = inlineIt(); if (!it) return;
    const tk = /<think>([\s\S]*?)(<\/think>|$)/.exec(t);
    if (tk) { it.text = tk[1].trim(); if (tk[2] && it.status === 'running') { it.status = 'done'; it.open = false; it.ms = nowMs() - it.t0; } }
  };
  const chain = [...new Set([ansKey, S.model, 'deepseek', ...MODELS.filter((m) => !m.prov).map((m) => m.key)])].filter((k) => ok(k));
  // ذاكرة المهمة: تُبنى آليًا من أفعال الوكيل الفعلية (ملفات، خطة، أوامر، أخطاء) فتبقى بعد ضغط السياق وعبر الرسائل
  const buildMem = () => {
    const L = ['الطلب: ' + String(um.text || '').replace(/\s+/g, ' ').slice(0, 300)];
    const fl = new Map(); a.afiles.forEach((f) => fl.set(f.name, f));
    if (fl.size) L.push('الملفات: ' + [...fl.values()].slice(-40).map((f) => `${f.name} (${f.content ? f.content.split('\n').length + ' سطر، ' : ''}v${f.ver || 1})`).join('، '));
    const ti = a.items.find((x) => x.type === 'todo');
    if (ti && ti.list) L.push('الخطة: ' + ti.list.map((x) => (x.s === 'done' ? '✓ ' : '○ ') + x.t).join(' | ').slice(0, 900));
    const cm = a.items.filter((x) => x.type === 'cmd' && x.status === 'done').slice(-10);
    if (cm.length) L.push('آخر الأوامر: ' + cm.map((x) => (x.ok ? '✓ ' : '✗ ') + String(x.cmd || '').split('\n')[0].slice(0, 70)).join(' ؛ '));
    const er = [...errSeen.entries()].filter(([, c]) => c >= 2).slice(-4).map(([k, c]) => `«${k.slice(0, 50)}» ×${c}`);
    if (er.length) L.push('أخطاء تكررت: ' + er.join('، '));
    if (st.shots) L.push('لقطات شاشة مأخوذة: ' + st.shots);
    return L.join('\n').slice(0, 3200);
  };
  const snap = (round) => { try { st.mem = buildMem(); a.mem = st.mem; } catch { /* */ } Object.assign(st, { round, scratch, opRounds, afterOps, nCons, nSearch, nRead, rejects, cited, ci, ansKey, doneQ: [...doneQ] }); };
  let trCnt = 0, ctxLvl = st.ctxLvl || 0, freshSid = ctxLvl > 0, brCnt = 0; const CTXB = plan.ctxb, CTXS = plan.ctxs;
  const SC0 = fileMode ? plan.sc : plan.scChat; let scBig = 0, scBigRound = -9; // قراءة ملف ضخم: نوسّع حدّ السياق لجولة واحدة ليصل الملف كاملًا
  const SCcap = (rd) => (scBigRound >= rd ? Math.max(SC0, Math.min(plan.scMax, scBig + 100000)) : SC0);
  let held = '';
  const throwIfStop = () => { if (env.sig.aborted) throw new Stop(env.cancelled ? 'cancel' : 'deadline'); };
  // حارس التعليق: أي أداة لا ترد خلال المهلة تُقطع بدل أن تعلّق المهمة (تُرفض الوعدة بخطأ stall ويتابع الوكيل)
  // أوامر طويلة بطبيعتها (تثبيت/بناء/اختبارات…): تُشغَّل تلقائيًا خدمةً خلفية وتُنتظر بقراءة سجلها، فلا تُقتل عند مهلة الاستدعاء ويمكن أن تمتد 20 دقيقة وأكثر عبر عدة جولات
  const LONGRE = /\b(npm|pnpm|yarn|bun)\s+(i|install|ci|add|test|build|run\s+\S+)\b|\bpip3?\s+install\b|\bapt(-get)?\s+(install|update|upgrade)\b|\bcargo\s+(build|test|install|run)\b|\bgo\s+(build|test|install|run)\b|\b(mvn|gradle|gradlew)\b|\bdocker\s+(build|pull|compose)\b|\b(pytest|jest|vitest|playwright|webpack|vite|next\s+build|tsc)\b|\bmake\b|\bsleep\s+\d{3,}|\bffmpeg\b|\bgit\s+clone\b/i;
  const guardT = (p, ms) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(Object.assign(new Error('لم يرد خلال ' + Math.round(ms / 1000) + ' ثانية'), { stall: true })), ms); })]).finally(() => clearTimeout(t)); };
  const mark = async (kind, label, flush) => { st.cur = { k: kind, l: String(label).slice(0, 160), t: Date.now() }; if (flush) { try { await env.flush(); } catch { /* */ } } };
  const unmark = () => { st.cur = null; };

  const stripTools = (t) => String(t || '').replace(/<(file|append|edit|patch|run|browse|image|todo|think)\b[\s\S]*?(?:<\/\1>|$)/g, '').replace(/<(?:view|screenshot)\b[^>]*>(?:\s*<\/(?:view|screenshot)>)?/g, '').trim();
  // انتهت الميزانية: ردّ ختامي صادق بدل الاستمرار في الدوران
  const budgetStop = async (why) => {
    const carry = st.carry || ''; st.carry = ''; a.liveOps = null; a.liveThink = '';
    let got = false; try { got = await forceFinal(BG.finalWhy(why)); } catch (e) { if (e instanceof Stop) throw e; }
    const body = (got && stripTools(a.answer)) || (a.afiles.length ? K.defAns(a) : '');
    a.answer = [carry, body, BG.finalNote(why)].filter(Boolean).join('\n\n');
    a.finalError = ''; a.thinking = false; a.stoppedWhy = why;
  };

  const forceFinal = async (why) => {
    const cleanScratch = scratch.replace(/<think>[\s\S]*?(?:<\/think>|$)/g, '').slice(-50000);
    const finalPrompt = K.rules(false, false, { code, cite: cited, custom: S.custom, persona: st.persona, kb: st.kb, pack: st.pack }) + hb + 'المستخدم: ' + K.userPrompt(um) + '\n' + cleanScratch +
      '\n[مرحلة الإنهاء] ' + (why || 'لم تصل إجابة نهائية في المحاولة السابقة.') + ' أجب الآن عن طلب المستخدم مباشرة وبشكل مكتمل. لا تكتب تفكيرًا أو وسوم <think>، ولا تطلب أدوات أو بحثًا. أخرج الإجابة النهائية فقط.\nالمساعد:';
    const candidates = [...new Set([ansKey, S.model, 'deepseek', ...chain])].filter((k) => ok(k)).slice(0, 4);
    let last = 'لم ينتج أي نموذج نصًا نهائيًا';
    for (const k of candidates) {
      throwIfStop();
      try {
        const r = await callModel(k, finalPrompt, env, (t) => { const p = K.parseRound(t); if (p.answer) { a.answer = p.answer; if (!a.thinkEnd) a.thinkEnd = nowMs(); schedule(); } }, job.sid, { first: 35000, partial: true });
        const p = K.parseRound(r.text);
        if (p.answer && !p.search && !p.read) { a.answer = p.answer; ansKey = k; return true; }
        last = 'عاد النموذج بالتفكير فقط بدل الإجابة النهائية';
      } catch (e) { if (e instanceof Stop) throw e; last = e.message || last; }
    }
    a.answer = ''; a.finalError = last; return false;
  };
  const fileLive = (t, p, noTools, round) => {
    const noCons = !S.deepThink || round >= max - 1 || nCons >= 4;
    const body = K.stripT(t).replace(/<todo>[\s\S]*?(?:<\/todo>|$)/g, ''), ops = K.liveOpsOf(body, a, convo);
    if (ops.length) { a.liveOps = ops; a.liveThink = body.slice(0, body.search(/<file\s+name=|<edit\s+file=|<append\s+file=|<view\s+file=|<screenshot\b|<image>|<patch>|<todo>/)).replace(/<\/?[a-z]*$/i, '').trim(); a.thinking = false; a.answer = ''; held = ''; return; }
    a.liveOps = null;
    if ((!noTools && (p.search || p.read)) || (!noCons && p.consult)) { a.answer = ''; a.liveThink = ''; return; }
    const txt = p.answer.replace(/<(run|browse|image)>[\s\S]*?(<\/\1>|$)/g, '').replace(/<screenshot\b[^>]*?(?:\/>|>\s*<\/screenshot>|$)/g, ''); held = txt;
    if (a.afiles.length) { a.answer = ''; a.liveThink = ''; a.thinking = true; }
    else if (round === 0 && txt.length < 1500) { a.answer = ''; a.liveThink = txt; a.thinking = !txt; }
    else { a.liveThink = ''; a.thinking = !txt; a.answer = (st.cutPre || '') + txt; if (txt && !a.thinkEnd) a.thinkEnd = nowMs(); }
  };

  // الاستدعاء السابق انقطع أثناء أداة (علقت أو قُتلت الدالة): لا نعيد تشغيلها كما هي، ونعطي الوكيل علمًا بما حدث
  if (st.cur && fileMode) {
    const c = st.cur; st.cur = null; st.term = null;
    a.items.forEach((x) => { if (x.status === 'running' && (x.type === 'cmd' || x.type === 'shot' || x.type === 'browse' || x.type === 'img')) { x.status = 'done'; x.ok = false; x.out = (x.out ? x.out + '\n' : '') + '[أُوقف تلقائيًا: لم يستجب]'; } });
    scratch += `\n[نتيجة الأداة — نظام]\nانقطع الاتصال بالطرفية أثناء «${c.l}» وأُعيدت تهيئتها. إن كان أمرًا طويلًا فشغّله بـ bg اسم أمر ثم انتظره بـ waitbg اسم 150 (يجوز أن يمتد 20 دقيقة وأكثر)، وإلا أعد المحاولة بصيغة أخف.\n`;
  }
  if (st.stage === 'rounds') {
    let round = st.round;
    for (; round < max; round++) {
      // نقطة استئناف: لا نبدأ جولة جديدة بعد المهلة الناعمة
      if (nowMs() > env.soft && round > st.round0) { snap(round); throw new Stop('chain'); }
      throwIfStop();
      if (tkOut()) { a.answer = [st.carry || a.answer || (a.afiles.length ? K.defAns(a) : ''), U.TOK_MSG].filter(Boolean).join('\n\n'); st.carry = ''; a.thinking = false; break; }
      let warn = '';
      if (fileMode && st.bud) {
        const okCmds = a.afiles.length ? 0 : Object.values(st.bud.ran).filter((x) => x.code === 0).length; // مهمة طرفية بلا ملفات: الأمر الناجح الجديد تقدّم
        BG.tick(st, round, allSig(), doneQ.size + nRead + st.seen.length + okCmds);
        const bs = BG.status(st, round);
        if (bs.s === 'stop' && round > 0) { await budgetStop(bs.why); break; }
        if (bs.s === 'warn') warn = BG.warnText(bs.why);
      }
      const noTools = !tools || round === max - 1, noCons = !S.deepThink || round >= max - 1 || nCons >= 4;
      const prompt = K.rules(!noTools, deepS, { searchOff: !tools && !fileMode, code, files: fileMode, shell: fileMode && !webMode && !(st.bud && st.bud.termDead), web: webMode, term: termReal, browser: browserOn, img: imgOn, taskDir, contin, plan: !!S.aplan, ro: S.amode === 'ro', goal: convo.goal || '', effort, pack: st.pack, inline: inlineThink, cite: cited, custom: S.custom, persona: st.persona, kb: st.kb, consult: noCons ? '' : consultText(ansKey) }) + hb + (st.mem ? '[ذاكرة المهمة — يحدّثها النظام آليًا؛ تذكّر منها كل شيء]\n' + st.mem + '\n\n' : '') + K.filesCtx(convo, null, CTXB[ctxLvl]) + `المستخدم: ${K.userPrompt(um, fileMode)}\n` + (ctxLvl ? scratch.slice(-CTXS[ctxLvl]) : scratch) + (fileMode ? K.REMIND({ files: true, term: termReal, shell: !(st.bud && st.bud.termDead), browser: browserOn }) : '') +
        (!round ? '' : afterOps
          ? '\n[تابع الآن] إن تحقق طلب المستخدم فاكتب الرد النهائي القصير الآن (1 إلى 3 أسطر). لا تُعِد قراءة ما كتبته، ولا تحسّن ما لم يُطلب، ولا تلمس ملفات لا يخصها الطلب. تابع بأداة فقط إن أظهرت النتيجة خطأ فعليًا أو بقي جزء مطلوب لم يُنفَّذ.\n'
          : fileMode && !noTools ? '\n[تابع الآن] تابع المهمة بحسب حاجتك: أداة أخرى، أو متابعة ما انقطع، أو الإجابة النهائية إن اكتملت.\n' : `\n[تابع الآن] قيّم ما وصلك ثم ${noTools ? 'اكتب الإجابة النهائية الآن دون أي بحث' : 'اطلب بحثًا/قراءة أخرى أو اكتب الإجابة النهائية'}.\n`) + (warn ? '\n' + warn + '\n' : '') + '\nالمساعد:';
      if (inlineThink && round > 0) {
        const it = inlineIt();
        if (it && it.status === 'running') { it.status = it.text ? 'done' : 'error'; it.ms = nowMs() - it.t0; }
        const n = { type: 'think', text: '', open: true, status: 'running', t0: nowMs(), id: crypto.randomUUID() }; a.items.push(n); st.inlineId = n.id; schedule();
      }
      held = ''; if (fileMode) { a.thinking = true; a.liveThink = ''; }
      let raw, cut = false, trunc = false, lastP = 0, lastLen = 0;
      // الشات العادي: السؤال الذي يحتاج معلومات موثّقة يُبحث عنه فورًا (دون جولة توليد أولى للنموذج)، ثم يجيب النموذج من النتائج
      const preQ = (!fileMode && !noTools && round === 0 && !st.preSearched && !(um.images && um.images.length) && needsSearch(um.text)) ? preQuery(um.text, idx, convo) : '';
      if (preQ) { st.preSearched = 1; raw = `<search>${preQ}</search>`; a.answer = ''; }
      else try {
        const r = await callModel(ansKey, prompt, env, (t) => {
          const nw = nowMs(); if (nw - lastP < 180 && t.length - lastLen < 1800 && !/<\/(?:search|read|run|browse|file|append|edit|patch|todo|consult|think)>\s*$/.test(t.slice(-16))) return; lastP = nw; lastLen = t.length;
          const p = K.parseRound(t); inlineUpd(t);
          if (fileMode) fileLive(t, p, noTools, round);
          else if ((!noTools && (p.search || p.read)) || (!noCons && p.consult)) a.answer = '';
          else { a.answer = p.answer; if (p.answer && !a.thinkEnd) a.thinkEnd = nowMs(); }
          schedule();
        }, fileMode && freshSid ? crypto.randomUUID() : job.sid, { stopWhen: (t) => (!noTools && /<\/(?:search|read)>/.test(t)) || (!noCons && /<\/consult>/.test(t)) || (fileMode && !K.hasCut(t) && toolsDone(t)), first: 45000, idle: 60000, partial: true });
        raw = r.text; cut = r.cut; trunc = !!r.trunc; trCnt = 0; brCnt = 0; st.dead = 0; if (a.note && /أعيد المحاولة|متعثّر/.test(a.note)) a.note = '';
      } catch (e) {
        if (e instanceof Stop) throw e;
        if (e && e.transient && trCnt < 3) { trCnt++; if (trCnt >= 2) a.note = 'خادم النموذج متعثّر مؤقتًا، أعيد المحاولة…'; a.answer = ''; await sleep(2500 * trCnt); round--; schedule(); continue; }
        if (e && e.badreq && brCnt < 4) { brCnt++; freshSid = !freshSid; if (brCnt >= 2 && ctxLvl < 3) { ctxLvl++; st.ctxLvl = ctxLvl; } if (brCnt >= 3) a.note = 'أعيد المحاولة بصيغة أخف…'; a.answer = ''; await sleep(900); round--; schedule(); continue; }
        if (e && e.ctx && ctxLvl < 3) { freshSid = true; ctxLvl++; st.ctxLvl = ctxLvl; a.note = 'السياق طويل: أختصره وأعيد المحاولة تلقائيًا…'; a.answer = ''; round--; schedule(); continue; }
        ci++;
        if (ci >= chain.length) {
          // لا بطاقة خطأ للمستخدم: المزوّد لا يستجيب، فننتظر ونعيد على الترتيب كله، وإن طال الانقطاع نسلّم ما أُنجز بصدق
          if (fileMode && (st.dead = (st.dead || 0) + 1) <= 8) { a.note = 'المزوّد لا يستجيب الآن؛ أعيد المحاولة تلقائيًا…'; ci = 0; ansKey = chain[0]; a.answer = ''; schedule(); await sleep(Math.min(20000, 3500 * st.dead)); throwIfStop(); round--; continue; }
          if (fileMode) { a.note = ''; a.answer = 'تعذّر الوصول للنموذج مؤقتًا بعد محاولات متكررة. حُفظ كل ما أُنجز حتى الآن؛ اكتب «كمل» وأتابع من حيث توقفت.'; break; }
          throw e;
        }
        a.note = 'تعذّر ' + ((MB[ansKey] || {}).label || ansKey) + ' (' + String(e.message).slice(0, 70) + ')، استُخدم ' + ((MB[chain[ci]] || {}).label || chain[ci]);
        ansKey = chain[ci]; a.answer = ''; round--; continue;
      }
      let todoFb = '', todoAllDone = false;
      if (fileMode) {
        const td = K.parseTodo(K.stripT(raw));
        if (td.list || /<todo>/.test(raw)) {
          raw = raw.replace(/<todo>[\s\S]*?(?:<\/todo>|$)/g, '');
          if (td.list) {
            let ti = a.items.find((x) => x.type === 'todo');
            if (!ti) { ti = { type: 'todo', id: crypto.randomUUID(), list: td.list, t0: nowMs() }; a.items.push(ti); } else ti.list = td.list;
            todoFb = K.todoFeedback(td.list); todoAllDone = td.list.every((x) => x.s === 'done'); schedule();
          }
        }
      }
      const p = K.parseRound(raw);
      // <read>https://…</read>: فتح رابط مباشرة (يُضاف مصدرًا ثم يُقرأ كغيره)
      if (!noTools && p.urls.length) p.read = p.urls.map((url) => { let k = a.sources.findIndex((x) => x.url === url); if (k < 0) { let host = ''; try { host = new URL(url).host.replace(/^www\./, ''); } catch { /* */ } a.sources.push({ title: host || url, url, host, date: '', snippet: '', content: '' }); k = a.sources.length - 1; } return k + 1; });
      const wantsWeb = !noTools && (p.search || (p.read && p.read.length)), wantsCons = !noCons && !!p.consult, wants = wantsWeb || wantsCons;
      let rawS = raw.trim(), opRes = null, trail = '';
      if (fileMode) {
        const wasCut = K.hasCut(raw) || (cut && !trunc && /<(?:file|edit|append)\s|<patch>/.test(raw));
        { const te = K.toolEnd(raw); if (te > 0 && !/<(?:file|edit|append|view)\s|<patch>/.test(raw.slice(te))) raw = raw.slice(0, te); }
        raw = K.FOPEN(/<(?:file|edit|append|view)\s|<patch>/.test(raw) ? raw : K.fenceToFiles(raw));
        let cmds = [...K.stripT(raw).matchAll(/<run>([\s\S]*?)<\/run>/g)].map((m) => m[1].trim()).filter(Boolean);
        const cmdDrop = Math.max(0, cmds.length - 4); cmds = cmds.slice(0, 4);
        const brs = browserOn ? [...K.stripT(raw).matchAll(/<browse>([\s\S]*?)<\/browse>/g)].map((m) => m[1].trim()).filter(Boolean).slice(0, 2) : [];
        const shotReq = [...K.stripT(raw).matchAll(K.SHOTG())].map((m) => K.shotAttrs(m[1])).slice(0, 3);
        const imgReq = [...K.stripT(raw).matchAll(K.IMGG())].map((m) => String(m[1] || '').replace(/\s+/g, ' ').trim()).filter(Boolean).slice(0, 2);
        const seq = K.opSeq(raw.replace(/<run>[\s\S]*?<\/run>/g, '').replace(/<browse>[\s\S]*?<\/browse>/g, '').replace(K.SHOTG(), '').replace(K.IMGG(), ''));
        if (st.carry && seq.ops.length) { seq.ops[0].pre = (st.carry + '\n\n' + (seq.ops[0].pre || '')).trim(); st.carry = ''; }
        // وضع القراءة فقط / وضع الخطة (من شريط الوكيل): لا كتابة ولا أوامر
        let roFb = '';
        if (webMode && (cmds.length || brs.length || shotReq.length)) { // لا طرفية في وضع الويب (الصور مسموحة)
          cmds = []; brs.length = 0; shotReq.length = 0;
          roFb = 'وضع تطوير الويب: لا أوامر طرفية ولا متصفح ولا لقطات. أنشئ الملفات بـ <file> وعدّل الموجود بـ <edit>، وابحث في الويب وولّد الصور عند الحاجة، ثم تابع.';
        }
        if (roMode) {
          const blocked = seq.ops.filter((o) => o.t !== 'view').length + cmds.length;
          if (blocked) { seq.ops = seq.ops.filter((o) => o.t === 'view'); cmds = []; roFb = S.aplan ? 'وضع الخطة مفعّل: لا تعدّل الملفات ولا تشغّل أوامر. اكتب خطتك في <todo> ثم اشرحها للمستخدم ليوافق قبل التنفيذ.' : 'الصلاحية الحالية «قراءة فقط»: لا تكتب ملفات ولا تشغّل أوامر؛ يمكنك القراءة والشرح فقط. اشرح للمستخدم ما كنت ستغيّره.'; }
        }
        if (roFb && !seq.ops.length && !cmds.length) {
          opRes = []; opRounds++; scratch += `\n${K.compactRaw(raw) || '[حاولتُ التعديل]'}\n\n[نتيجة الأداة — صلاحيات]\n${roFb}\n`; rawS = ''; schedule();
        } else if (!seq.ops.length && !cmds.length && todoFb && !(todoAllDone && K.stripT(raw).trim())) {
          opRes = []; opRounds++; scratch += `\n${K.compactRaw(raw) || '[سجّلتُ خطة المهام]'}\n\n[نتيجة الأداة — خطة]\n${todoFb}\n`; rawS = ''; schedule();
        } else if (seq.ops.length || cmds.length || brs.length || shotReq.length || imgReq.length) {
          if (wasCut && seq.ops.length) seq.ops[seq.ops.length - 1].cut = true;
          if (!inlineThink && seq.th && seq.ops.length) seq.ops[0].thk = seq.th;
          trail = seq.trail; a.liveOps = null; a.liveThink = '';
          opRes = seq.ops.map((o) => K.doOp(convo, a, o)); opRounds++;
          for (const o of seq.ops) { if (o.t === 'view') { const k = o.name + ':' + o.from + ':' + o.to; if (!st.seen.includes(k) && st.seen.length < 200) st.seen.push(k); } }
          let cfb = cmdDrop ? `⚠ نُفّذت أول 4 أوامر فقط وتُركت ${cmdDrop}. اجمع الأوامر المترابطة في أمر واحد، ولا تشغّل إلا ما تحتاجه المهمة.\n` : '';
          // سلّم فشل التعديل: نفس الملف يفشل تعديله مرارًا → اقرأ المقطع الحرفي ثم أعد الكتابة بدل التخمين من الذاكرة
          for (const r of opRes) {
            if (!r || r.view) continue; const ek = String(r.name || '').toLowerCase();
            if (r.ok) { editFail.delete(ek); continue; }
            const c = (editFail.get(ek) || 0) + 1; editFail.set(ek, c);
            if (c === 2) cfb += `⚠ [سلّم التعديل 1/2] فشل تعديل «${r.name}» مرتين متتاليتين: لا تعدّل من الذاكرة. اقرأ المقطع المعني بـ <view file="${r.name}" from="N" to="M"/> ثم انسخ نصه الحرفي في <old> وأعد المحاولة.\n`;
            else if (c >= 3) cfb += `⚠ [سلّم التعديل 2/2] فشل تعديل «${r.name}» ${c} مرات: غيّر الأسلوب. اقرأ الجزء ثم أعد كتابة الملف (أو الجزء) بـ <file> أو <append> بدل <edit>، ولا تكرر النص القديم نفسه.\n`;
          }
          let preTxt = '';
          if (!seq.ops.length) { const ft = raw.search(/<(?:run|browse|screenshot)\b/); if (ft > 0) preTxt = K.stripT(raw.slice(0, ft)).replace(/<[^>]*$/, '').trim().slice(0, 600); if (st.carry) { preTxt = (st.carry + '\n\n' + preTxt).trim(); st.carry = ''; } }
          const takePre = () => { const t = preTxt; preTxt = ''; return t; };
          const runCmds = async () => { for (const line of cmds) {
            if (st.bud) { const no = BG.cmdBlock(st, line, allSig()); if (no) { cfb += `$ ${line.split('\n').filter((l) => !/^\s*#/.test(l))[0] || line}\n[لم يُنفَّذ] ${no}\n\n`; continue; } }
            const it = { type: 'cmd', id: crypto.randomUUID(), cmd: line, out: '', status: 'running', ok: true, pre: takePre(), t0: nowMs() }; a.items.push(it); schedule();
            const vfs = shellFs(convo, a);
            { const gd = cmdGuard(line); if (gd) { it.out = gd; it.code = 126; it.ok = false; it.status = 'done'; it.ms = nowMs() - it.t0; cfb += `$ ${line.split('\n').filter((l) => !/^\s*#/.test(l))[0] || line}\n${gd}\n\n`; schedule(); continue; } }
            let r = null;
            let noCr = '';
            if (termReal) { const ch = await crTake(crS.costRun || 0); if (!ch.ok) { termReal = false; noCr = 'نفد رصيد الأوامر الحقيقية؛ استُخدمت طرفية افتراضية محدودة (إدارة الملفات وقراءتها فقط). يمكنك إخبار المستخدم أن الرصيد انتهى إن احتجت تشغيلًا حقيقيًا.'; } }
            if (noCr) termNote = noCr;
            if (termReal) {
              try {
                await mark('cmd', line, true);
                const lim = Math.max(20000, Math.min(270000, env.hard - Date.now() - 9000));
                const tm = await guardT(TERM.forJob(job.id, st.term), 30000);
                const files0 = vfs.names().map((n) => ({ name: n, content: vfs.read(n) })), onOut = (txt) => { it.out = String(txt).slice(-6000); schedule(); };
                let rr = null;
                if (LONGRE.test(line) && !line.includes('\n') && !/^\s*(bg|waitbg|logs|stopbg|tty\w*)\b/.test(line)) {
                  const nm = 'a' + ((st.bgSeq = (st.bgSeq || 0) + 1) % 9000);
                  const r1 = await guardT(tm.run('bg ' + nm + ' ' + line, files0, 40000), 50000);
                  if (r1.code === 0) {
                    const w = await guardT(tm.run('waitbg ' + nm + ' ' + Math.max(8, Math.floor(lim / 1000) - 16), [], lim, onOut), lim + 8000);
                    rr = { out: w.out, code: w.code, changed: w.changed || [] };
                    if (/ما زالت «/.test(w.out || '')) { rr.code = 0; rr.out += `\n(الأمر يعمل في الخلفية بلا مهلة: تابع بـ waitbg ${nm} 150 أو اعمل غيره في أثناء ذلك؛ ولإيقافه stopbg ${nm})`; }
                  }
                }
                if (!rr) rr = await guardT(tm.run(line, files0, lim, onOut), lim + 8000);
                st.term = tm.state() || st.term;
                r = { out: rr.out, code: rr.code };
                for (const f of rr.changed) { if (vfs.read(f.name) !== f.content) vfs.write(f.name, f.content); }
                it.real = true; if (rr.changed.length) it.synced = rr.changed.map((f) => f.name);
              } catch (e) {
                if (e instanceof Stop) throw e;
                if (e && e.stall) {
                  st.term = null; TERM.closeJob(job.id).catch(() => {});
                  if (st.bud && BG.termFail(st)) termReal = false;
                  r = { out: `✗ الطرفية لم تستجب (${e.message}) فأُعيدت تهيئتها. الأوامر الطويلة مسموحة (20 دقيقة وأكثر) لكن شغّلها بـ bg اسم أمر ثم waitbg اسم 150؛ أعد المحاولة بهذه الطريقة أو بأمر أصغر.`, code: 124 };
                  it.real = true;
                } else {
                // لا نستبدلها بمحاكاة صامتة أبدًا: نُظهر للمستخدم وللنموذج أن الطرفية الحقيقية غير متصلة
                const msg = String(e.message || e).slice(0, 140);
                r = { out: `✗ الطرفية الحقيقية غير متصلة الآن (${msg}). لم يُنفَّذ الأمر. لا تفترض نجاحه؛ أخبر المستخدم أن سيرفر الطرفية لا يستجيب وأن عليه التأكد من تشغيله وتحديث رابطه، ثم أكمل ما لا يحتاج طرفية.`, code: 127 };
                it.real = false; it.termErr = true;
                if (st.bud && BG.termFail(st)) { termReal = false; cfb += '⚠ فشلت الطرفية مرتين: أُوقفت لبقية هذه المهمة. لا تطلب <run> مجددًا؛ أكمل بالملفات وأخبر المستخدم بصدق أنك لم تشغّل الفحص.\n'; }
                }
              }
              unmark();
            }
            if (!r) r = SH.run(line, vfs);
            if (st.bud) BG.cmdRan(st, line, allSig(), r.code);
            if (termNote) { cfb += termNote + '\n'; termNote = ''; }
            it.out = r.out; it.code = r.code; it.ok = r.code === 0; it.status = 'done'; it.ms = nowMs() - it.t0; try { await env.flush(); } catch { /* */ } // الناتج يصل للمستخدم فورًا
            cfb += `$ ${line}\n${K.clipOut(r.out || '(لا خرج)', 6000, 'قلّص الخرج بـ grep أو head أو sed -n "N,Mp"')}${r.code ? `[رمز الخروج ${r.code}]\n` : ''}\n`; schedule();
            // تشخيص آلي للخطأ + كشف الدوران حول نفس الخطأ أو توالي الإخفاقات
            if (!it.termErr) {
              const hn = errHint(r.out, r.code, line); if (hn) cfb += hn + '\n';
              if (r.code) {
                runFails++; const sg = errSig(r.out);
                if (sg) { const c = (errSeen.get(sg) || 0) + 1; errSeen.set(sg, c); if (c === 2) cfb += `⚠ [سلّم الاستراتيجية 1/3] ظهر الخطأ نفسه مرتين («${sg.slice(0, 60)}»): لا تكرر الأمر ولا تعدّل تعديلًا صغيرًا عليه. اقرأ الخطأ كاملًا ثم الملف المعني بـ <view>، وجرّب طريقة مختلفة جذريًا (أداة أو أمر أو صياغة أخرى).\n`;
                  else if (c === 3) cfb += `⚠ [سلّم الاستراتيجية 2/3] ثالث مرة للخطأ نفسه: النهج الحالي فاشل. في <think> اكتب فرضيتين مختلفتين للسبب، شغّل أصغر أمر تشخيص يثبت إحداهما، ثم بدّل التقنية أو المكتبة أو ابنِ الجزء المتعثر من الصفر بشكل أبسط.\n`;
                  else if (c >= 4) cfb += `⚠ [سلّم الاستراتيجية 3/3] ${c} مرات للخطأ نفسه: توقف عن المحاولة. سلّم ما يعمل فعلًا، واشرح للمستخدم بصدق ما الذي لا يعمل وسببه المرجّح وبدائل عملية، بدل الاستمرار في الدوران.\n`; }
                if (runFails >= 4) { cfb += '⚠ فشلت آخر ' + runFails + ' أوامر متتالية: أعد قراءة الملفات المعنيّة بـ <view> ولا تُعدّل من الذاكرة، وبسّط المشكلة (شغّل أصغر جزء يعيد الخطأ).\n'; runFails = 0; }
              } else runFails = 0;
            }
          } };
          let sfb = '';
          const runShots = async () => {
            if (!shotReq.length) return;
            if (!browserOn) { sfb += '⚠ لقطات الشاشة غير متاحة الآن (المتصفح السحابي غير مفعّل أو نفد رصيد المتصفح). أكمل بدونها وأخبر المستخدم إن لزم.\n'; return; }
            const gf = (n) => { const v = shellFs(convo, a).read(n); return v; };
            await Promise.all(shotReq.map(async (rq, i) => {
              const nm = (rq.file || '').trim(), url = (rq.url || '').trim();
              const it = { type: 'shot', id: crypto.randomUUID(), file: nm || url.replace(/^https?:\/\//, '').slice(0, 60), w: 0, h: 0, status: 'running', ok: true, img: '', report: '', pre: i === 0 ? takePre() : '', t0: nowMs() };
              a.items.push(it); schedule();
              const fail = (m) => { it.ok = false; it.status = 'done'; it.out = m; it.ms = nowMs() - it.t0; sfb += `✗ لقطة «${it.file || '؟'}»: ${m}\n`; schedule(); };
              if (!nm && !url) return fail('حدّد file="اسم.html" أو url="https://…"');
              if ((st.shots || 0) >= 12) return fail('بلغتَ حد 12 لقطة لهذه المهمة');
              let html = null;
              if (nm) { html = K.shotHtml(nm, gf); if (html == null) return fail(shellFs(convo, a).read(nm) == null ? 'الملف غير موجود في مساحة العمل' : 'اللقطات للملفات HTML أو SVG فقط (أو استعمل url)'); }
              else if (!/^https?:\/\/[^\s"'<>]+$/i.test(url)) return fail('رابط غير صالح (يلزم http/https)');
              { const ch = await crTake(crS.costBrowse || 0); if (!ch.ok) return fail('نفد رصيد المتصفح لدى المستخدم؛ لا يمكن أخذ لقطات الآن'); }
              st.shots = (st.shots || 0) + 1;
              try {
                const r = await guardT(BR.shoot({ html, url: html == null ? url : undefined, width: rq.width, height: rq.height, full: rq.full, selector: rq.selector, scroll: rq.scroll, click: rq.click, wait: rq.wait }), 100000);
                it.w = r.w; it.h = r.h; it.img = r.shot || ''; it.report = r.report; it.issues = r.issues; it.title = r.title || '';
                a.items.filter((x) => x.type === 'shot' && x.img && x !== it).slice(0, -5).forEach((x) => { delete x.img; });
                sfb += `✓ لقطة «${it.file}» (${r.w}×${r.h}) — عُرضت للمستخدم. تقرير ما تُظهره (أنت لا ترى الصور):\n${K.clipOut(r.report, 5200, '')}\n`;
              } catch (e) { if (e instanceof Stop) throw e; it.ok = false; it.out = BR.redact(e.message); sfb += `✗ تعذّرت لقطة «${it.file}»: ${it.out}\n`; }
              it.status = 'done'; it.ms = nowMs() - it.t0; schedule();
            }));
          };
          const runImgs = async () => {
            if (!imgReq.length) return;
            if (!imgOn) { sfb += '⚠ توليد الصور متوقف الآن من إعدادات الخادم. أخبر المستخدم بذلك بإيجاز وأكمل بدونه.\n'; return; }
            for (const pr of imgReq) {
              const it = { type: 'img', id: crypto.randomUUID(), file: pr.slice(0, 80), status: 'running', ok: true, img: '', prompt: pr, pre: takePre(), t0: nowMs() };
              a.items.push(it); schedule();
              if ((st.imgs || 0) >= 4) { it.ok = false; it.status = 'done'; it.out = 'بلغتَ حد 4 صور لهذه المهمة'; sfb += `✗ صورة: ${it.out}\n`; schedule(); continue; }
              const qq = await IQ.take(job.email);
              if (!qq.ok) { it.ok = false; it.status = 'done'; it.out = IQ.limitMsg(qq); sfb += `✗ صورة: ${it.out} أخبر المستخدم بذلك بإيجاز ولا تكرر الطلب.\n`; it.ms = nowMs() - it.t0; schedule(); continue; }
              st.imgs = (st.imgs || 0) + 1;
              try {
                const r = await MD.gen(pr, { enhance: true });
                it.img = r.img; it.eprompt = r.prompt || pr;
                a.items.filter((x) => x.type === 'img' && x.img && x !== it).slice(0, -3).forEach((x) => { delete x.img; });
                let pub = null; try { pub = await PI.put(r.img); } catch { /* التخزين العام اختياري */ }
                if (pub) { it.url = pub.url; sfb += `✓ صورة «${pr.slice(0, 60)}» وُلّدت (لا تستطيع رؤيتها) ورابطها الدائم: ${pub.url}\nاستعمل هذا الرابط حرفيًا في ملفات الموقع: <img src="${pub.url}" alt="وصف مناسب" loading="lazy"> أو background-image:url(${pub.url}). لا تكتب base64 ولا تخترع روابط صور أخرى. ${webMode || fileMode ? 'تابع إنشاء الملفات الآن مستعملًا الرابط، وبلا شرح طويل.' : ''}\n`; }
                else sfb += `✓ صورة «${pr.slice(0, 60)}» وُلّدت وعُرضت للمستخدم في المحادثة (لا تستطيع رؤيتها) لكن لا رابط لها لتضمينها في الملفات؛ استعمل SVG مضمّنًا للموقع. تابع بإيجاز.\n`;
              } catch (e) { try { await IQ.refund(job.email); } catch { /* */ } it.ok = false; it.out = String((e && e.message) || 'تعذّر التوليد').slice(0, 200); sfb += `✗ تعذّر توليد الصورة: ${it.out}\n`; }
              it.status = 'done'; it.ms = nowMs() - it.t0; schedule();
            }
          };
          await Promise.all([runCmds(), runShots(), runImgs()]);
          if (cmds.length) { try { st.ranSig = codeSig(); } catch { /* */ } }
          if (shotReq.length) { try { st.shotSig = htmlSig(); } catch { /* */ } }
          let bfb = '';
          for (const blk of brs) {
            const lines = blk.split('\n').map((x) => x.trim()).filter((x) => x && !/^(#|\/\/)/.test(x)).slice(0, 25);
            if (!lines.length) continue;
            const it = { type: 'cmd', id: crypto.randomUUID(), cmd: '🌐 ' + lines[0].slice(0, 90) + (lines.length > 1 ? ' (+' + (lines.length - 1) + ')' : ''), out: '', status: 'running', ok: true, browser: true, pre: takePre(), t0: nowMs() }; a.items.push(it); schedule();
            if (st.bb.calls >= 12) { it.out = 'بلغتَ حد 12 استدعاء متصفح لهذه المهمة'; it.ok = false; it.status = 'done'; bfb += '⚠ ' + it.out + '؛ أكمل بما لديك.\n'; continue; }
            { const ch = await crTake(crS.costBrowse || 0); if (!ch.ok) { it.out = 'نفد رصيد المتصفح لدى المستخدم؛ لا يمكن فتح المتصفح الآن. أكمل بالبحث والقراءة أو أخبر المستخدم.'; it.ok = false; it.status = 'done'; bfb += '⚠ ' + it.out + '\n'; continue; } }
            st.bb.calls++;
            try {
              const r = await guardT(BR.run({ prior: st.bb.steps, lines, onSession: (x) => { it.link = BR.sessionLink(x.id); if (x.live) it.live = x.live; schedule(); } }), Math.max(30000, Math.min(200000, env.hard - Date.now() - 6000)));
              st.bb.steps = st.bb.steps.concat(r.done).slice(-40); it.ok = r.ok; it.link = BR.sessionLink(r.sessionId); it.live = ''; it.url = r.url || ''; if (r.shot) { it.shot = r.shot; a.items.filter((x) => x.browser && x.shot && x !== it).slice(0, -5).forEach((x) => { delete x.shot; }); }
              it.out = K.clipOut(r.out, 1800, '') + '\n\nالجلسة: ' + it.link; bfb += K.clipOut(r.out, 9000, 'استعمل text أو eval لقراءة جزء محدد') + '\n';
            } catch (e) { if (e instanceof Stop) throw e; it.ok = false; it.out = BR.redact(e.message); bfb += '✗ تعذّر المتصفح: ' + it.out + '\n'; }
            it.status = 'done'; it.ms = nowMs() - it.t0; schedule();
          }
          if (todoFb) cfb += '\n' + todoFb + '\n';
          // حارس التكرار: نفس الاستدعاء دون أي تغيّر في الملفات
          const ver = a.afiles.length, sigs = [...cmds.map((c) => 'run:' + c), ...shotReq.map((q) => `shot:${q.file || q.url}:${q.width}:${q.full}:${q.selector}:${q.scroll}:${q.click}`), ...imgReq.map((q) => 'img:' + q.slice(0, 80)), ...seq.ops.filter((o) => o.t === 'view').map((o) => `view:${o.name}:${o.from}:${o.to}`)];
          for (const sg of sigs) { const prevV = guard.get(sg); if (prevV === ver) { guardHits++; cfb += `\n⚠ كرّرتَ الاستدعاء نفسه («${sg.slice(0, 70)}») دون أي تغيير في الملفات؛ النتيجة لن تختلف. غيّر الطريقة أو انتقل للخطوة التالية.\n`; } guard.set(sg, ver); }
          if (guardHits >= 6) { await budgetStop('repeat'); break; }
          { const bg = Math.max(0, ...opRes.map((x) => (x && x.view && x.big) || 0)); if (bg > 40000) { scBig = bg; scBigRound = round; } }
          scratch += `\n${K.compactRaw(raw)}\n\n${opRes.length ? `[نتيجة الأداة — ملفات]\n${K.opsFeedback(opRes)}\n` : ''}${cfb ? `[نتيجة الأداة — طرفية]\n${cfb}` : ''}${bfb ? `[نتيجة الأداة — متصفح]\n${bfb}` : ''}${sfb ? `[نتيجة الأداة — لقطة شاشة]\n${sfb}` : ''}`; rawS = ''; schedule();
        } else rawS = K.compactRaw(raw);
      }
      afterOps = !!opRes;
      if (opRes && !wants) {
        a.thinking = true;
        if (round >= max - 1 || opRounds >= opCap) { a.answer = ((st.carry ? st.carry + '\n\n' : '') + (trail || '')).trim() || K.defAns(a); st.carry = ''; break; }
        if ((trail || '').trim()) st.carry = ((st.carry ? st.carry + '\n\n' : '') + trail.trim()).slice(-1200);
        { const b4 = scratch.length; scratch = compactScratch(scratch, SCcap(round)); if (scratch.length < b4) a.vlog = {}; /* بعد الضغط ضاع نص القراءات القديمة من السياق: نسمح بإعادة قراءتها */ }
        snap(round + 1); await env.flush(); continue;
      }
      // الشات العادي أجاب من الذاكرة في سؤال يحتاج بحثًا: يُعاد إليه ليبحث أولًا (مرة واحدة)
      if (!wants && !opRes && !fileMode && !noTools && round === 0 && !st.srchNudge && needsSearch(um.text) && (p.answer || '').trim()) {
        st.srchNudge = 1;
        scratch += `\n[نتيجة الأداة — نظام]\nلم تبحث قبل أن تجيب. هذا السؤال يحتاج معلومات موثّقة وحديثة: ابحث الآن بـ <search>كلمات مفتاحية دقيقة</search> ثم توقف فورًا، وبعد وصول النتائج أجب بالاعتماد عليها مع ذكر المصادر.\n`;
        a.answer = ''; a.thinking = true; afterOps = false; snap(round + 1); await env.flush(); continue;
      }
      if (!wants && !opRes && fileMode && round < max - 2) {
        const ans0 = (p.answer || '').trim();
        // الرد انقطع (حد زمني) فلا يُعتبر نهائيًا: يتابع من حيث توقف
        if (cut && ans0 && cutNudge < (trunc ? 6 : 2)) {
          cutNudge++; st.cutNudge = cutNudge; st.cutPre = (st.cutPre || '') + p.answer;
          scratch += `\n${K.compactRaw(raw)}\n\n[نتيجة الأداة — نظام]\nانقطع ردك قبل أن يكتمل (حد زمني). تابع من حيث توقفت تمامًا دون إعادة ما كتبته، وأكمل المهمة.\n`;
          a.thinking = true; afterOps = false; snap(round + 1); await env.flush(); continue;
        }
        // ادّعى عدم امتلاك أداة وهي متاحة فعلًا: نذكّره مرة أو مرتين بدل قبول الرد
        if (ans0 && ans0.length < 1500 && K.NOTOOLRE.test(ans0) && noToolNudge < 2) {
          noToolNudge++; st.noToolNudge = noToolNudge;
          scratch += `\n${K.compactRaw(raw)}\n\n[نتيجة الأداة — نظام]\nأدواتك حقيقية وتعمل الآن بالوسوم حرفيًا: <search>كلمات</search> للبحث و<read>1,2</read> للقراءة، <run>أمر</run> للطرفية، <file>/<edit>/<view> للملفات${browserOn ? '، <browse>…</browse> للمتصفح' : ''}. لا تدّعِ العجز: نفّذ المطلوب الآن باستعمال الأداة المناسبة مباشرة.\n`;
          a.answer = ''; a.thinking = true; afterOps = false; snap(round + 1); await env.flush(); continue;
        }
      }
      const small = !!(st.bud && st.bud.size === 'small'), tight = !!warn;
      // كتب كودًا طويلًا في نص الرد بدل ملف: يُعاد إلى أدواته (مرتين على الأكثر)
      if (!wants && !opRes && fileMode && !roMode && round < max - 2 && codeNudge < 1 && !wantsCodeShown && fenceLines(p.answer) >= 10) {
        codeNudge++; st.codeNudge = codeNudge;
        scratch += `\n${K.compactRaw(raw)}\n\n[نتيجة الأداة — نظام]\nكتبتَ كودًا طويلًا في نص ردك، وهذا ممنوع: الكود لا يُعرض في الشات. أنشئه الآن في ملف بـ <file name="…"> (أو عدّل الموجود بـ <edit>)، ثم شغّله أو افحصه (<run> أو <screenshot> لصفحات الويب)، واكتب للمستخدم ردًا قصيرًا من 1 إلى 3 أسطر بلا أي كود.\n`;
        a.answer = ''; a.thinking = true; afterOps = false; snap(round + 1); await env.flush(); continue;
      }
      // بوابة التحقق: كود بُني أو عُدّل ولم يُشغَّل بعده أي فحص: يُطلب منه تشغيل فحص/اختبار قبل التسليم (مرتين على الأكثر)
      if (!wants && !opRes && fileMode && !roMode && termReal && !tight && round < max - 2 && (st.verNudge || 0) < 1 && a.afiles.some((f) => /\.(?:m?js|cjs|py|sh|ts)$/i.test(f.name || ''))) {
        let cs = ''; try { cs = codeSig(); } catch { /* */ }
        if (cs && cs !== st.ranSig) {
          st.verNudge = (st.verNudge || 0) + 1; st.ranSig = cs;
          scratch += `\n${K.compactRaw(raw) || '[أنهيتُ العمل]'}\n\n[نتيجة الأداة — تحقق قبل التسليم]\nبنيتَ أو عدّلتَ كودًا ولم تشغّل عليه أي فحص بعد آخر تعديل. لا تسلّم قبل التحقق: شغّل الآن في <run> واحد فحص الصياغة (node --check الملف أو python3 -m py_compile) وكتب اختبارًا صغيرًا (أو شغّل الأمر الأساسي للمشروع بمدخل تجريبي) وتأكد أن الخرج صحيح. إن فشل شيء فأصلحه ثم أعد الفحص؛ وإن نجح فاكتب الإجابة النهائية وبيّن ما تحققت منه فعلًا.\n`;
          a.answer = ''; a.thinking = true; afterOps = false; snap(round + 1); await env.flush(); continue;
        }
      }
      // فحص ثابت لجودة الموقع قبل التسليم (روابط مكسورة، إيموجي، علامة العرض، نص وهمي): تصحيح تلقائي مرتين على الأكثر
      if (!wants && !opRes && fileMode && !roMode && !tight && round < max - 2 && (st.siteNudge || 0) < 1 && a.afiles.some((f) => /\.html?$/i.test(f.name || ''))) {
        let lr = null; try { lr = SL.lint(shellFs(convo, a)); } catch { /* */ }
        const sg = lr && lr.issues.length ? lr.issues.join('|') : '';
        if (sg && sg !== st.siteSig) {
          st.siteNudge = (st.siteNudge || 0) + 1; st.siteSig = sg;
          scratch += `\n${K.compactRaw(raw) || '[أنهيتُ العمل]'}\n\n[نتيجة الأداة — فحص جودة الموقع]\nفحصتُ ملفات الموقع آليًا فوجدت:\n${lr.issues.map((x) => '- ' + x).join('\n')}\nأصلح الآن كل ما هو حقيقي منها بـ <edit> دون اعتذار أو شرح طويل. ما ليس ينطبق على موقعك فتجاهله، ثم سلّم.\n`;
          a.answer = ''; a.thinking = true; afterOps = true; snap(round + 1); await env.flush(); continue;
        }
      }
      // فحص بصري تلقائي لصفحة الويب التي بُنيت أو عُدّلت، وتصحيح ما يظهر فيه (مرتين على الأكثر)
      if (!wants && !opRes && fileMode && !roMode && browserOn && !small && !tight && round < max - 2 && (st.autoShots || 0) < 1 && a.afiles.some((f) => /\.html?$/i.test(f.name || ''))) {
        let sig = ''; try { sig = htmlSig(); } catch { /* */ }
        if (sig && sig !== st.shotSig) {
          const r0 = await autoShoot(); st.shotSig = sig;
          if (r0) {
            st.autoShots = (st.autoShots || 0) + 1;
            if (r0.issues > 0) {
              scratch += `\n${K.compactRaw(raw) || '[أنهيتُ العمل]'}\n\n[نتيجة الأداة — فحص تلقائي]\n${r0.fb}\nأصلح الآن كل خلل حقيقي يظهر في التقرير بـ <edit> (أو <file> إن لزم) دون الاعتذار أو الشرح الطويل؛ وبعدها يُعاد الفحص تلقائيًا. إن كانت الملاحظات لا تستحق التعديل (نصيحة تحسين فقط) فاكتب ردك النهائي القصير.\n`;
              a.answer = ''; a.thinking = true; afterOps = true; snap(round + 1); await env.flush(); continue;
            }
          }
        }
      }
      if (!wants && fileMode && !small && !tight && todoNudge < 1 && round < max - 2) {
        const ti = a.items.find((x) => x.type === 'todo'), left = ti ? ti.list.filter((x) => x.s !== 'done') : [];
        if (left.length && !/^\s*$/.test(p.answer || ' ')) {
          todoNudge++; scratch += `\n${K.compactRaw(raw)}\n\n[نتيجة الأداة — خطة]\nلم تكتمل خطتك بعد: ${left.map((x) => '«' + x.t + '»').join('، ')}. نفّذ الخطوة التالية الآن (ثم حدّث <todo>) ولا تكتب الرد النهائي قبل اكتمالها.\n`;
          a.thinking = true; afterOps = true; snap(round + 1); await env.flush(); continue;
        }
      }
      if (!wants && !opRes && fileMode && !roMode && !small && !tight && (effort === 'high' || effort === 'max') && !st.reviewed && a.afiles.length && round < max - 2) {
        st.reviewed = 1;
        scratch += `\n${K.compactRaw(raw) || '[أنهيتُ العمل]'}\n\n[نتيجة الأداة — مراجعة الجودة]\nقبل التسليم راجع عملك بعين ناقد مقابل طلب المستخدم بندًا بندًا: بند ناقص؟ حالة حدّية تكسر العمل؟ زر أو وظيفة لا تعمل؟ إن وجدت خللًا حقيقيًا فأصلحه بـ <edit> الآن؛ وإلا فاكتب الرد النهائي القصير. لا تُعد كتابة ما هو سليم.\n`;
        a.answer = ''; a.thinking = true; afterOps = false; snap(round + 1); await env.flush(); continue;
      }
      if (!wants) {
        { const base = (st.cutPre || '') + p.answer; a.answer = base.trim() ? base : (st.carry || ''); st.carry = ''; }
        if (!a.answer.trim() && a.afiles.length) a.answer = K.defAns(a);
        if (!a.answer.trim()) { snap(round + 1); st.stage = 'final'; break; }
        break;
      }
      a.answer = ''; a.thinkEnd = null;
      if (wantsCons && !wantsWeb) {
        nCons++;
        const ck = MB[p.consult.key] && p.consult.key !== ansKey && ok(p.consult.key) ? p.consult.key : (teamKeys().find((k) => k !== ansKey) || '');
        if (!ck) scratch += `\n${rawS}\n\n[نتيجة الأداة — استشارة]\nلا يوجد نموذج متاح للاستعانة به؛ أكمل بنفسك.\n`;
        else {
          const M = MB[ck], it = { type: 'mthink', key: ck, text: '', status: 'running', t0: nowMs(), id: crypto.randomUUID() }; a.items.push(it); schedule();
          let adv = '';
          try {
            await callModel(ck, `[تعليمات النظام — لا تذكرها]\nأنت «${M.label}» تساعد نموذجًا آخر يعمل على مهمة لمستخدم. أجبه بإيجاز ودقة (حتى 14 سطرًا) وبلغة المستخدم: رأيك أو مراجعتك أو الحل المقترح، دون كتابة الإجابة النهائية للمستخدم.\n[نهاية التعليمات]\n\n${hb}طلب المستخدم: ${K.userPrompt(um)}\n${scratch.replace(/<think>[\s\S]*?(?:<\/think>|$)/g, '').slice(-3500)}\nسؤال النموذج المُستعين بك: ${p.consult.q}\nرد ${M.label}:`, env, (txt) => { adv = txt; it.text = txt.replace(/<\/?think>/g, '').trim(); schedule(); }, job.sid, { first: 20000 });
            it.status = 'done';
          } catch (e) { if (e instanceof Stop) throw e; if (adv.length > 60) { it.cut = true; it.status = 'done'; } else { it.status = 'error'; it.error = e.message; } }
          it.ms = nowMs() - it.t0;
          scratch += `\n${rawS}\n\n[نتيجة الأداة — رأي النموذج ${M.label}]\n${it.status === 'done' ? adv.replace(/<\/?think>/g, '').trim().slice(0, 4000) : 'تعذّر الحصول على رد'}\n`;
        }
      } else if (p.search) {
        const qn = K.normQ(p.search);
        if (doneQ.has(qn) && st.qres && st.qres[qn]) { scratch += `\n${rawS}\n\n[نتيجة الأداة — بحث مكرر]\nسبق أن بحثتَ عن «${p.search}» ولا جديد؛ هذه نتائجه نفسها فاستعملها أو غيّر العبارة فعلًا:\n${st.qres[qn].map((n) => K.fmtSrc(a.sources[n - 1], n)).join('\n')}\n`; a.answer = ''; continue; }
        doneQ.add(qn); nSearch++; cited = true; if (!st.qres) st.qres = {};
        const it = { type: 'search', query: p.search, status: 'running', count: 0, idx: [], report: [], t0: nowMs() }; a.items.push(it); schedule();
        let out = null;
        try { out = await guardT(doSearch(p.search, env, deepS), 75000); } catch (e) { if (e instanceof Stop) throw e; it.status = 'error'; it.error = e.message; }
        let lines;
        if (out) {
          out.items.forEach((x) => { let k = a.sources.findIndex((s) => s.url === x.url); if (k < 0) { a.sources.push(x); k = a.sources.length - 1; } it.idx.push(k + 1); });
          st.qres[qn] = it.idx.slice(); it.count = out.items.length; it.report = out.report; it.status = it.count ? 'done' : 'error'; it.ms = nowMs() - it.t0;
          const fails = out.report.filter((r) => !r.ok).map((r) => `${r.name}: ${r.error}`);
          lines = it.idx.length ? it.idx.map((n) => K.fmtSrc(a.sources[n - 1], n)).join('\n') : 'لا توجد نتائج' + (fails.length ? ' (' + fails.join('، ') + ')' : '');
        } else lines = `تعذّر تنفيذ البحث: ${it.error}`;
        scratch += `\n${rawS}\n\n[نتيجة الأداة — بحث عن «${p.search}»]\n${lines}\n`;
      } else {
        const nums = [...new Set(p.read)].filter((n) => a.sources[n - 1]).slice(0, deepS ? 5 : 3); nRead += nums.length;
        const it = { type: 'read', status: 'running', nums, failed: [], t0: nowMs() }; a.items.push(it); schedule();
        let body = '';
        if (!nums.length) body = 'أرقام مصادر غير صالحة.';
        const rs = await Promise.all(nums.map(async (n) => {
          const s = a.sources[n - 1];
          try { if (s.content) return `[${n}] ${s.title}\n(سبق أن قرأتها؛ هذا نصها نفسه)\n${s.content}\n\n`; s.content = await guardT(readSource(s, env, deepS), 45000); return `[${n}] ${s.title}\n${s.content}\n\n`; }
          catch (e) { it.failed.push(n); return `[${n}] تعذّرت قراءة الصفحة (${e.message}).\n\n`; }
        }));
        throwIfStop();
        body += rs.join('');
        it.status = nums.length && it.failed.length === nums.length ? 'error' : 'done'; it.ms = nowMs() - it.t0;
        scratch += `\n${rawS}\n\n[نتيجة الأداة — قراءة صفحات]\n${body}`;
      }
      { const b4 = scratch.length; scratch = compactScratch(scratch, SCcap(round)); if (scratch.length < b4) a.vlog = {}; /* بعد الضغط ضاع نص القراءات القديمة من السياق: نسمح بإعادة قراءتها */ }
      snap(round + 1); schedule(); await env.flush();
    }
    snap(round); st.stage = 'final';
    await env.flush(true);
  }

  // مرحلة الإنهاء
  if (!a.answer.trim() && a.afiles.length) a.answer = K.defAns(a);
  if (!a.answer.trim() && tkOut()) a.answer = U.TOK_MSG;
  if (!a.answer.trim() && !(await forceFinal())) throw new Error('لم يكتب النموذج إجابة نهائية؛ حاولت توليدها تلقائيًا ولم تنجح المحاولات. أعد المحاولة.');
  const it = inlineIt();
  if (it && it.status === 'running') { it.status = it.text ? 'done' : 'error'; it.ms = nowMs() - it.t0; }
  a.by = ansKey; a.byDiff = ansKey !== S.model;
  if (a.afiles.length && !a.phaseDone) {
    const fin = a.answer; a.answer = ''; a.thinking = false; a.liveThink = '';
    a.phase = 'إرسال الملف'; schedule(); try { await env.flush(true); } catch { /* */ } await sleep(700); throwIfStop(); a.phase = '';
    a.afiles.forEach((f) => { f.sent = true; }); a.answer = fin; a.thinkEnd = nowMs(); a.phaseDone = true; schedule();
  }
  // ختام حتمي: إن جاء الشرح الأخير قصيرًا أو غائبًا نُلحق تقريرًا صادقًا مبنيًا على ما نُفّذ فعلًا (لا على ادّعاء النموذج)
  if (fileMode && !webMode && a.afiles.length && a.answer.trim().length < 220) {
    const names = [...new Set(a.afiles.map((f) => f.name))], cmds = a.items.filter((x) => x.type === 'cmd' && x.status === 'done');
    const okN = cmds.filter((x) => x.ok).length, lastBad = cmds.length && !cmds[cmds.length - 1].ok;
    const ti = a.items.find((x) => x.type === 'todo'), left = ti && ti.list ? ti.list.filter((x) => x.s !== 'done').length : 0;
    a.answer = [(a.answer.trim() || K.defAns(a)),
      `**الملفات (${names.length}):** ${names.slice(0, 8).join('، ')}${names.length > 8 ? ' …' : ''}`,
      cmds.length ? `**الفحوص:** ${okN} من ${cmds.length} أوامر نجحت${lastBad ? ' — وآخر أمر فشل، فراجع الخرج في بطاقته' : ''}` : '**الفحوص:** لم تُشغَّل أوامر فحص على هذه الملفات.',
      left ? `**متبقٍ من الخطة:** ${left} بنود؛ اكتب «كمل» لأتابعها.` : ''].filter(Boolean).join('\n\n');
  }
  const bad = !tkOut() && a.answer && a.answer.length < 30000 ? K.findBadCode(a.answer) : null;
  if (bad) {
    const fx = { type: 'fix', status: 'running' }; a.items.push(fx); schedule();
    try {
      const fr = await callModel(ansKey, K.fixPrompt(bad), env, () => {}, job.sid, { first: 20000 }), mm = /```[^\n`]*\n([\s\S]*?)```/.exec(fr.text);
      if (mm && mm[1].trim()) { a.answer = a.answer.slice(0, bad.start) + K.FENCE + bad.lang + '\n' + mm[1].replace(/\n$/, '') + '\n' + K.FENCE + a.answer.slice(bad.end); fx.status = 'done'; } else a.items.pop();
    } catch (e) { if (e instanceof Stop) throw e; a.items.pop(); }
  }
  a.status = 'done';
}

module.exports = { agentRun };
