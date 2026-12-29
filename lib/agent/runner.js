// تشغيل المهمة (استدعاء واحد) وختمها وإيقافها وإطلاق استدعاء الاستئناف
// جزء من agent.js (انظر agent.js لخريطة الأجزاء). لا حالة عامة مشتركة بين الأجزاء إلا عبر الاستيراد.
const crypto = require('crypto');
const db = require('../db.js');
const U = require('../users.js');
const TERM = require('../term.js');
const { convoGet, convoPut, loadJob, loadSt, saveJob, saveSt } = require('./store.js');
const { HARD_MS, SOFT_MS, S_hops, Stop, jk, nowMs, sleep } = require('./util.js');
const { agentRun } = require('./loop.js');
const { M: MEM, BASE: MBASE } = require('./memchan.js');

/* ───────── تشغيل المهمة (استدعاء واحد) ───────── */
// يعيد: 'done' | 'chain' (يحتاج استدعاء آخر) | 'busy'
async function runJob(id, opts = {}) {
  const job = await loadJob(id);
  if (!job) return 'gone';
  if (job.status !== 'running') return 'done';
  const lockTok = crypto.randomUUID();
  const got = await db.cmd('SET', jk(id) + ':lock', lockTok, 'NX', 'EX', 60);
  if (!got) return 'busy';
  const st = (await loadSt(id)) || {};
  const t0 = nowMs();
  const ac = new AbortController();
  let mem = null;
  const env = { sig: ac.signal, cancelled: false, soft: t0 + SOFT_MS, hard: t0 + HARD_MS, touch: () => { dirty = true; if (mem) mem.ver++; }, flush: null };
  st.round0 = st.round || 0;
  let dirty = true, saving = false, lastSave = 0, saveCost = 0, dead = false, lastSig = '';
  const convo = await convoGet(job.email, job.convoId);
  let um = null, a = null;
  if (convo) {
    a = convo.messages.find((m) => m.id === job.aId) || null;
    if (a) um = convo.messages[convo.messages.indexOf(a) - 1] || null;
  }
  // الحالة المرئية المحفوظة في المهمة هي الأحدث دائمًا
  if (job.a) { a = job.a; if (convo) { const i = convo.messages.findIndex((m) => m.id === job.aId); if (i >= 0) convo.messages[i] = a; } }
  if (!convo || !a || !um) { job.status = 'error'; job.err = 'المحادثة غير موجودة على الخادم'; await saveJob(job); await db.cmd('DEL', jk(id) + ':lock'); return 'done'; }
  job.a = a;
  mem = { job, ver: MBASE, t: Date.now(), email: U.norm(job.email), abort: () => { env.cancelled = true; ac.abort(); } };
  MEM.set(id, mem);

  const persist = async (force) => {
    if (dead) return; // بعد فكّ تعليق الاستدعاء لا يكتب أي ذيل متأخر فوق حالة الاستدعاء التالي
    if (saving && !force) return;
    if (!dirty && !force) return;
    // خطوة جديدة أو تغيّر حالة خطوة => حفظ سريع جدًا ليظهر في الملخص فورًا؛ أما تدفّق النص فيبقى مخنوقًا لحماية القاعدة
    const sg = (a.items || []).length + ':' + (a.items || []).map((i) => (i.status || '')[0] || '-').join('') + ':' + (a.afiles || []).length;
    const fast = sg !== lastSig;
    // إن كان المتصفح يقرأ من الذاكرة مباشرة فالقاعدة للاحتياط فقط (استئناف/جهاز آخر): نحفظ أبطأ بكثير ونوفّر أوامر Redis
    const memRead = mem && nowMs() - (mem.hit || 0) < 6000;
    const gap = memRead ? (fast ? 1500 : 3500) : (fast ? Math.min(700, Math.max(180, saveCost * 1.15)) : Math.min(1600, Math.max(700, saveCost * 1.8)));
    if (!force && nowMs() - lastSave < gap) return;
    lastSig = sg;
    saving = true; dirty = false; lastSave = nowMs();
    try { job.hb = nowMs(); job.ver = (job.ver || 0) + 1; await saveJob(job); } catch { dirty = true; } finally { saveCost = nowMs() - lastSave; saving = false; }
  };
  env.flush = async (force) => { if (dead) return; await persist(true); await saveSt(id, st); };
  const hbT = setInterval(async () => {
    try {
      const r = await db.pipe([['SET', jk(id) + ':lock', lockTok, 'XX', 'EX', 60], ['GET', jk(id) + ':cancel']]);
      if (r[1]) { env.cancelled = true; ac.abort(); }
    } catch { /* */ }
    mem.t = Date.now();
    persist(false);
  }, 3000);
  const hardT = setTimeout(() => { ac.abort(); }, Math.max(1000, env.hard - nowMs()));
  const pt = setInterval(() => { mem.t = Date.now(); persist(false); }, 120);

  let result = 'done';
  try {
    // مراقب التعليق: إن لم يعد agentRun قبل المهلة الصلبة (أداة علقت ولم تحترم الإلغاء) نفكّ الاستدعاء ونستأنف في استدعاء جديد بدل أن يبقى معلقًا
    let stallT; const stallP = new Promise((_, no) => { stallT = setTimeout(() => no(Object.assign(new Error('stall'), { stall: true })), Math.max(2000, env.hard - nowMs()) + 12000); });
    try { await Promise.race([agentRun(job, convo, um, a, st, env), stallP]); } finally { clearTimeout(stallT); }
    a.status = 'done';
  } catch (e) {
    a.live = null;
    if (e && e.stall) { result = 'chain'; ac.abort(); a.items.forEach((x) => { if (x && x.status === 'running' && x.type !== 'think') { x.status = 'error'; x.error = x.error || 'لم يستجب فأُوقف'; } }); }
    else if (e instanceof Stop && e.kind === 'chain') result = 'chain';
    else if (e instanceof Stop && e.kind === 'deadline') result = 'chain';
    else if (e instanceof Stop && e.kind === 'cancel') a.status = 'stopped';
    else if (a && a.agent && (job.errRetry || 0) < 6) { job.errRetry = (job.errRetry || 0) + 1; result = 'chain'; await sleep(2500 * job.errRetry); } // خطأ عابر (قاعدة بيانات، شبكة): نستأنف تلقائيًا بدل بطاقة خطأ
    else { a.status = 'error'; a.error = e.message || 'خطأ غير متوقع'; }
  } finally { clearInterval(hbT); clearInterval(pt); clearTimeout(hardT); }

  if (result === 'chain') {
    // نقطة استئناف: نحفظ ثم نُطلق استدعاءً جديدًا
    a.thinking = !!a.thinking;
    job.hops = (job.hops || 0) + 1;
    if (job.hops > (S_hops(job))) { a.status = 'error'; a.error = 'تجاوزت المهمة الحد الأقصى للمدة'; result = 'done'; }
    else { st.term = (await TERM.detachJob(id).catch(() => null)) || st.term || null; await persist(true); await saveSt(id, st); dead = true; MEM.delete(id); await db.cmd('DEL', jk(id) + ':lock'); return 'chain'; }
  }
  await finalizeJob(job, convo, um, a);
  MEM.delete(id);
  await db.cmd('DEL', jk(id) + ':lock');
  return 'done';
}

// ختام المهمة: تنظيف الرسالة وكتابتها في المحادثة المخزّنة
async function finalizeJob(job, convo, um, a) {
  try { const sv = await loadSt(job.id).catch(() => null); await TERM.closeJob(job.id, sv && sv.term); } catch { /* */ }
  const nowMs = () => Date.now() + (job.clk || 0);
  a.items.forEach((i) => { if (i.status === 'running' || i.status === 'wait') { i.status = a.status === 'stopped' ? 'stopped' : 'error'; if (i.type === 'fop') i.err = 'أُوقف قبل الاكتمال'; } });
  a.phase = ''; a.thinking = false; a.liveOps = null; a.liveThink = ''; a.live = null;
  (a.afiles || []).forEach((f) => { f.sent = true; });
  a.dur = nowMs() - a.t0;
  if (a.thinkEnd === null && a.items.length) a.thinkEnd = nowMs();
  a.thinkMs = a.thinkEnd ? a.thinkEnd - a.t0 : 0;
  a.ui = a.ui || {};
  if (!a.ui.touched) a.ui.think = a.status === 'error' && !a.answer;
  job.status = a.status; job.end = Date.now(); job.err = a.error || '';
  job.hb = Date.now(); job.ver = (job.ver || 0) + 1;
  await saveJob(job);
  // كتابة النسخة النهائية في المحادثة المخزّنة (دون محتوى المصادر الثقيل)
  try {
    const fresh = (await convoGet(job.email, job.convoId)) || convo;
    const i = fresh.messages.findIndex((m) => m.id === a.id);
    const clean = { ...a, jobId: job.id, sources: (a.sources || []).map(({ content, ...r }) => r) };
    if (i >= 0) fresh.messages[i] = clean; else fresh.messages.push(clean);
    if (!fresh.title) fresh.title = (um.text || 'ملف مرفق').slice(0, 40);
    fresh.upd = Date.now();
    await convoPut(job.email, fresh);
  } catch { /* */ }
  try {
    await db.pipe([['SREM', 'jobs:active', job.id], ['SREM', 'ujobs:' + U.norm(job.email), job.id]]);
    await U.audit('job.' + a.status, job.email, { id: job.id, dur: a.dur, err: a.error || '' });
  } catch { /* */ }
}

// إيقاف مهمة ميتة (لا يعمل لها استدعاء) وختمها
async function stopDead(job) {
  const convo = await convoGet(job.email, job.convoId);
  const a = job.a || (convo && convo.messages.find((m) => m.id === job.aId));
  if (!a) { job.status = 'stopped'; await saveJob(job); return; }
  const um = convo ? (convo.messages[convo.messages.indexOf(convo.messages.find((m) => m.id === a.id)) - 1] || { text: '' }) : { text: '' };
  a.status = 'stopped'; job.a = a;
  await finalizeJob(job, convo || { messages: [] }, um, a);
}

/* ───────── إطلاق استدعاء استئناف ───────── */
function selfOrigin(req) {
  if (process.env.JOB_SELF_URL) return process.env.JOB_SELF_URL.replace(/\/$/, '');
  const h = (req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  const proto = /^(localhost|127\.)/.test(h) ? 'http' : 'https';
  return proto + '://' + h;
}
async function kick(req, id) {
  const origin = selfOrigin(req);
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 15000);
  try {
    const r = await fetch(origin + '/api/job', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'continue', id, token: require('../../auth.js').mac('job:' + id) }), signal: ctl.signal });
    try { await r.body.cancel(); } catch { /* */ }
    return r.ok;
  } catch { return false; } finally { clearTimeout(t); }
}

module.exports = { finalizeJob, kick, runJob, stopDead };
