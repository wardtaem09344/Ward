// ثوابت وأدوات صغيرة مشتركة للوكيل: المهل، مفاتيح المهام، Stop، toolsDone
// جزء من agent.js (انظر agent.js لخريطة الأجزاء). لا حالة عامة مشتركة بين الأجزاء إلا عبر الاستيراد.
const K = require('../core.js');

const SOFT_MS = +process.env.JOB_SOFT_MS || 195000;   // بعدها لا نبدأ جولة جديدة في هذا الاستدعاء
const HARD_MS = +process.env.JOB_HARD_MS || 278000;   // بعدها نوقف النموذج ونحفظ نقطة استئناف
const STALE_MS = 45000;
const TTL = 7 * 86400;

const jk = (id) => 'job:' + id;
const nowMs = () => Date.now();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const S_hops = (job) => (job && job.S && job.S.effort === 'max' ? 600 : 400); // عمليًا بلا سقف: المهمة تكمل حتى تنتهي أو يوقفها المستخدم
class Stop extends Error { constructor(kind) { super(kind); this.kind = kind; } } // 'cancel' | 'deadline'

/* انتهت أدوات الرد: آخر أداة (run/browse/screenshot) اكتملت وتبعها نص طويل لا يبدأ بوسم؛ نقطع حتى لا يُكمل النموذج «نتيجة» من خياله، ونسمح بأكثر من أداة متتالية في الرد نفسه */
function toolsDone(t) { const e = K.toolEnd(t); if (e < 0) return false; const rest = t.slice(e).trim(); return rest.length >= 120 && rest[0] !== '<'; }

module.exports = { HARD_MS, SOFT_MS, STALE_MS, S_hops, Stop, TTL, jk, nowMs, sleep, toolsDone };
