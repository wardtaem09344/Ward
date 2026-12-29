// حزمة المعرفة التأسيسية: أقسام مرجعية (برمجة/وكلاء/تفكير/بحث/أمن/واجهات…) تُسترجع حسب الطلب وتُحقن في تعليمات كل النماذج.
// لا تغيّر النموذج نفسه؛ تعطيه مرجعًا مركّزًا يرفع جودة الإجابة (البرمجة خصوصًا). تعطيل: PACK_OFF=1
const { terms } = require('./kb.js');
let DATA = { s: [] };
try { DATA = require('./pack-data.json'); } catch { /* غير مبني */ }

let IDX = null;
function build() {
  if (IDX) return IDX;
  const df = new Map();
  const secs = DATA.s.map((s, i) => {
    const tf = new Map();
    for (const t of terms(s.x)) tf.set(t, (tf.get(t) || 0) + 1);
    const tt = new Set(terms(s.t + ' ' + s.d));
    for (const k of new Set([...tf.keys(), ...tt])) df.set(k, (df.get(k) || 0) + 1);
    return { i, s, tf, tt };
  });
  IDX = { secs, df, N: Math.max(1, secs.length) };
  return IDX;
}

// الأقسام التي نضمّنها دائمًا لمهام الوكيل/البرمجة (مفاتيح عناوين)
const ALWAYS_AGENT = ['دورة العمل', 'الاستقلالية والمثابرة', 'فهم الطلب بدقة قبل التنفيذ', 'الإنهاء الكامل والتحقق قبل التسليم'];
const ALWAYS_CODE = ['مبادئ الكتابة الصحيحة من أول مرة', 'التنفيذ الدقيق'];

// مواقع/ألعاب ثلاثية الأبعاد وألعاب HTML: حين يطلبها المستخدم تُحقن أقسامها المتخصصة دائمًا (لا نعتمد على تطابق الكلمات)
const RE_3D = /(?:\b3d\b|three\.?js|webgl|babylon|ثلاثي[ةه]?\s*(?:ال)?أ?ا?بعاد|بعد ثالث|مجسّ?م|\bgltf\b|\bglb\b)/i;
const RE_GAME = /(?:لعب[ةه]|ألعاب|العاب|\bgames?\b|platformer|snake|tetris|flappy|\bpong\b|shooter|arcade|2048|minesweeper|ثعبان|تيتريس)/i;
const T_3D = ['الإبداع في الألعاب و3D — اصنع فكرة لا قالبًا', 'مشاهد Three.js مبتكرة بلا ملفات خارجية', 'قبل التسليم: اختبر اللعبة كمن يلعبها', 'مواقع ثلاثية الأبعاد — الهيكل الصحيح', 'مظهر المشهد: إضاءة وظلال ومواد', 'تفاعل وأداء وتراجع آمن لمواقع 3D', 'تصميم صفحة 3D كموقع كامل'];
const T_GAME = ['الإبداع في الألعاب و3D — اصنع فكرة لا قالبًا', 'إحساس اللعب: العصير (Juice) إجرائيًا', 'قبل التسليم: اختبر اللعبة كمن يلعبها', 'ألعاب HTML5 — الهيكل: الحلقة والحالات', 'ألعاب HTML5 — الإدخال والجوال والتصادم', 'ألعاب HTML5 — الإحساس والإتقان وقائمة الفحص', 'ألعاب شائعة — مخطّطات سريعة صحيحة'];
const T_3DGAME = ['الإبداع في الألعاب و3D — اصنع فكرة لا قالبًا', 'إحساس اللعب: العصير (Juice) إجرائيًا', 'مشاهد Three.js مبتكرة بلا ملفات خارجية', 'قبل التسليم: اختبر اللعبة كمن يلعبها', 'ألعاب ثلاثية الأبعاد بـ Three.js', 'ألعاب HTML5 — الهيكل: الحلقة والحالات', 'ألعاب HTML5 — الإدخال والجوال والتصادم', 'ألعاب HTML5 — الإحساس والإتقان وقائمة الفحص', 'مظهر المشهد: إضاءة وظلال ومواد', 'مواقع ثلاثية الأبعاد — الهيكل الصحيح'];
function kindTitles(q) {
  const d3 = RE_3D.test(q), g = RE_GAME.test(q);
  if (d3 && g) return T_3DGAME;
  if (d3) return T_3D;
  if (g) return T_GAME;
  return [];
}

function select(query, o) {
  o = o || {};
  if (process.env.PACK_OFF || !DATA.s.length) return { text: '', n: 0, titles: [] };
  const { secs, df, N } = build();
  const budget = o.budget || (o.agent ? 9000 : o.code ? 6500 : 3500);
  const qt = [...new Set(terms(query))].slice(0, 40);
  const picked = [], seen = new Set();
  let used = 0;
  const add = (sec, force) => {
    if (seen.has(sec.i)) return;
    const len = sec.s.x.length + sec.s.t.length + 20;
    if (!force && used + len > budget) return;
    if (force && used + len > budget * 1.25) return;
    seen.add(sec.i); picked.push(sec); used += len;
  };
  if (o.agent) for (const t of ALWAYS_AGENT) { const s = secs.find((x) => x.s.t === t); if (s) add(s, true); }
  if (o.code || o.agent) for (const t of kindTitles(String(query || ''))) { const s = secs.find((x) => x.s.t === t); if (s) add(s, true); }
  if (o.code || o.agent) for (const t of ALWAYS_CODE) { const s = secs.find((x) => x.s.t === t); if (s) add(s, true); }
  if (qt.length) {
    const scored = [];
    for (const sec of secs) {
      let sc = 0, hit = 0;
      for (const t of qt) {
        const n = sec.tf.get(t) || 0, inT = sec.tt.has(t);
        if (!n && !inT) continue;
        hit++;
        const idf = Math.log(1 + (N - (df.get(t) || 1) + 0.5) / ((df.get(t) || 1) + 0.5));
        sc += idf * ((n / (n + 1.5)) + (inT ? 1.5 : 0));
      }
      if (hit) { sc *= 1 + 0.2 * (hit - 1); scored.push([sec, sc, hit]); }
    }
    scored.sort((a, b) => b[1] - a[1]);
    const min = o.agent || o.code ? 1.2 : 2.6;
    for (const [sec, sc] of scored) { if (sc < min) break; add(sec, false); if (picked.length >= 8) break; }
  }
  if (!picked.length) return { text: '', n: 0, titles: [] };
  const text = picked.map((s) => `— ${s.s.d} ‹ ${s.s.t}:\n${s.s.x}`).join('\n\n');
  return { text, n: picked.length, titles: picked.map((s) => s.s.t) };
}
module.exports = { kindTitles, select, size: () => DATA.s.length };
