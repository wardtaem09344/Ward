// ميزانية المهمة وكشف الدوران: تمنع الوكيل من الحلقات الطويلة بلا فائدة
// الحالة كلها داخل st.bud (قابلة للحفظ والاستئناف بين الاستدعاءات).

// حجم الطلب يحدد كم يحق للوكيل أن يعمل قبل أن يُطلب منه التسليم
const BIG = /لعبة|ألعاب|العاب|ثلاثي[ةه]?\s*الأبعاد|ثلاثية|\b3d\b|\bgames?\b|متجر|لوحة (?:تحكم|إدارة)|dashboard|تطبيق|منصة|نظام (?:متكامل|كامل|إدارة)|موقع(?:ًا|ا)? (?:كامل|متكامل)|مشروع|full[\s-]?stack|\bfrom scratch\b|من الصفر|\bclone\b/i;
const MAKE = /اعمل|اعملي|سوي|سويلي|أنشئ|انشئ|أنشئي|ابني|ابنِ|صمم|صمّم|برمج|اكتب|طوّر|طور|\b(?:make|build|create|write|design|develop|implement)\b/i;
const FRESH = /من جديد|من الصفر|جديد كليًا|\bfrom scratch\b|\brebuild\b|\brewrite\b/i;

const BASE = {
  small: { rounds: 8, cmds: 6, ms: 4 * 60e3, idleWarn: 3, idleStop: 5 },
  normal: { rounds: 20, cmds: 18, ms: 12 * 60e3, idleWarn: 4, idleStop: 7 },
  large: { rounds: 60, cmds: 60, ms: 35 * 60e3, idleWarn: 6, idleStop: 10 },
};
const SCALE = { off: 0.8, low: 0.7, mid: 1, high: 1.5, max: 2.2 };

function sizeOf(text, o = {}) {
  const t = String(text || '').trim();
  if (o.contin) return o.prevSize === 'small' || !o.prevSize ? 'normal' : o.prevSize;
  const lines = t.split('\n').filter((x) => x.trim()).length;
  if (t.length > 900 || lines >= 7) return 'large';
  // متابعة على مشروع موجود بطلب قصير = تعديل صغير
  if (o.hasFiles && t.length < 320 && !FRESH.test(t)) return 'small';
  if (BIG.test(t) && MAKE.test(t)) return 'large';
  if (MAKE.test(t) || t.length > 220) return 'normal';
  return 'small';
}

function init(st, { text, effort, hasFiles, contin, prevSize, sig }) {
  if (st.bud) return st.bud;
  const size = sizeOf(text, { hasFiles, contin, prevSize });
  const b = BASE[size], k = SCALE[effort] || 1;
  st.bud = { size, rounds: Math.round(b.rounds * k), cmds: Math.round(b.cmds * k), ms: Math.round(b.ms * k), idleWarn: b.idleWarn, idleStop: b.idleStop,
    used: 0, last: Date.now(), idle: 0, round: -1, sig: sig || '', info: 0, cmdN: 0, ran: {}, lastCmd: '', termFails: 0, termDead: false };
  return st.bud;
}

// تُستدعى أول كل جولة: تقيس الزمن الفعلي والتقدم (تغيّر الملفات أو معلومة جديدة)
function tick(st, round, sig, info) {
  const b = st.bud, now = Date.now();
  b.used += Math.min(Math.max(0, now - b.last), 5 * 60e3); b.last = now; // فجوات الاستئناف الطويلة لا تُحسب
  if (round === b.round) return b; // إعادة محاولة لنفس الجولة (خطأ مزوّد)
  if (b.round >= 0) b.idle = sig !== b.sig || info > b.info ? 0 : b.idle + 1;
  b.round = round; b.sig = sig; b.info = Math.max(info, b.info);
  return b;
}

// ok = تابع، warn = أنهِ قريبًا، stop = سلّم الآن
function status(st, round) {
  const b = st.bud;
  if (round >= b.rounds) return { s: 'stop', why: 'steps' };
  if (b.used >= b.ms) return { s: 'stop', why: 'time' };
  if (b.idle >= b.idleStop) return { s: 'stop', why: 'idle' };
  if (b.idle >= b.idleWarn) return { s: 'warn', why: 'idle' };
  const left = b.rounds - round;
  if (left <= Math.max(2, Math.ceil(b.rounds * 0.2)) || b.used >= b.ms * 0.8) return { s: 'warn', why: 'near' };
  return { s: 'ok' };
}

const warnText = (why) => why === 'idle'
  ? '[تنبيه النظام] مرّت عدة خطوات دون أي تغيير في الملفات ولا معلومة جديدة: أنت تدور. لا تستكشف ولا تُعد القراءة. إمّا أن تنفّذ التعديل المطلوب الآن، أو تكتب الرد النهائي بصدق (ما تم وما لم يتم).'
  : '[تنبيه النظام] اقتربت من حد المهمة: أنجز الناقص الضروري فقط في هذه الخطوة ثم اكتب الرد النهائي. لا تبدأ تحسينات جديدة.';

const WHY = { steps: 'بلغتَ حد الخطوات لهذه المهمة', time: 'بلغتَ حد الوقت لهذه المهمة', idle: 'تكررت خطوات بلا أي تقدّم', repeat: 'تكرر الاستدعاء نفسه بلا تقدّم' };
const finalWhy = (why) => `${WHY[why] || WHY.steps}. توقف عن العمل الآن: لخّص للمستخدم بصدق ما أُنجز فعلًا في الملفات، وما لم يكتمل أو لم يُتحقق منه، دون أن تدّعي نجاح شيء لم تره.`;
const finalNote = (why) => `_توقفتُ هنا (${why === 'time' ? 'حد الوقت' : why === 'steps' ? 'حد الخطوات' : 'لا تقدّم جديد'}) حتى لا أدور في حلقة. ما أُنجز محفوظ؛ اكتب «كمل» لأتابع._`;

// أوامر المتابعة (انتظار خدمة، قراءة سجلها) مسموح تكرارها
const POLL = /^\s*(?:#[^\n]*\n\s*)?(?:waitbg|logs|ttyread|ttykey|tty|bg|stopbg)\b/;
const norm = (c) => String(c || '').replace(/^\s*#[^\n]*\n/, '').replace(/[ \t]+/g, ' ').trim();

// هل يُنفَّذ هذا الأمر؟ يُرجع نص السبب إن لا
function cmdBlock(st, line, sig) {
  const b = st.bud;
  if (b.termDead) return 'الطرفية متوقفة في هذه المهمة بعد فشلين؛ لم يُنفَّذ. أكمل بلا أوامر وأخبر المستخدم أنك لم تستطع تشغيل الفحص.';
  if (POLL.test(line)) return '';
  if (b.cmdN >= b.cmds) return `بلغتَ حد الأوامر لهذه المهمة (${b.cmds})؛ لم يُنفَّذ. اكتب الرد النهائي بما لديك.`;
  const c = norm(line), prev = b.ran[c];
  if (prev && prev.sig === sig && (b.lastCmd === c || prev.n >= 2)) return `نفّذتَ هذا الأمر قبل قليل ولم يتغير أي ملف (رمز الخروج ${prev.code})؛ لم يُعَد تنفيذه لأن النتيجة نفسها. غيّر شيئًا أو انتقل للخطوة التالية.`;
  return '';
}
function cmdRan(st, line, sig, code) {
  const b = st.bud;
  if (POLL.test(line)) return;
  const c = norm(line), prev = b.ran[c];
  b.cmdN++; b.lastCmd = c;
  b.ran[c] = { sig, code, n: prev && prev.sig === sig ? prev.n + 1 : 1 };
  const keys = Object.keys(b.ran); if (keys.length > 80) delete b.ran[keys[0]];
}
function termFail(st) { const b = st.bud; b.termFails++; if (b.termFails >= 2) b.termDead = true; return b.termDead; }

module.exports = { sizeOf, init, tick, status, warnText, finalWhy, finalNote, cmdBlock, cmdRan, termFail };
