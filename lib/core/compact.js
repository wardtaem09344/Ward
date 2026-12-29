// ضغط السياق الذكي: يختصر نتائج الأدوات القديمة (بدل قصّ رأس السياق وفقدان ما حدث) ويُبقي الأحدث كاملًا
const TAG = '[نتيجة الأداة — ';
const HEAD = 320, TAIL = 220, KEEP = 4;

function segs(s) {
  const out = []; let i = s.indexOf(TAG);
  if (i < 0) return [{ t: s, tool: false }];
  if (i > 0) out.push({ t: s.slice(0, i), tool: false });
  while (i >= 0) { const j = s.indexOf(TAG, i + TAG.length); out.push({ t: s.slice(i, j < 0 ? s.length : j), tool: true }); i = j; }
  return out;
}

// نموذج طويل السياق (مليون توكن تقريبًا): يُحدَّد صراحة بحقل ctx في الاتصال أو من اسم النموذج
function longCtx(rt) {
  const c = (rt && rt.conn) || {};
  return +c.ctx >= 500000 || /deepseek[-\/._]*v4|[-_]1m\b/i.test(String((rt && rt.upstream) || '') + ' ' + String(c.model || ''));
}

/* ═══ خطة السياق: تلقائية حسب سعة النموذج ← ميزانيات بالحروف (≈3 أحرف للتوكن) ═══ */
const AUTO_MAX = 448000; // النماذج الطويلة تأخذ الميزانيات الكبيرة دون أن يختار المستخدم شيئًا
function capacity(rt) {
  const c = +((rt && rt.conn) || {}).ctx || 0;
  return c > 0 ? c : longCtx(rt) ? 1000000 : 128000;
}
// [رسائل، ذاكرة، الأحدث، الأقدم، سياق الوكيل، سياق الشات، مدخلات الملفات، سلّم مساحة العمل]
const PLANS = [
  [0, 10, 24000, 4000, 900, 130000, 70000, [110000, 50000, 20000, 7000], [1e9, 40000, 16000, 6000]],
  [192000, 16, 60000, 12000, 2500, 230000, 115000, [250000, 110000, 50000, 20000], [1e9, 60000, 20000, 8000]],
  [320000, 20, 90000, 18000, 4000, 300000, 150000, [380000, 110000, 50000, 20000], [1e9, 75000, 25000, 9000]],
  [448000, 24, 120000, 24000, 6000, 360000, 180000, [500000, 110000, 50000, 20000], [1e9, 90000, 30000, 10000]],
  [768000, 24, 240000, 40000, 10000, 700000, 350000, [1000000, 500000, 110000, 50000], [1e9, 180000, 60000, 20000]],
  [1500000, 24, 480000, 60000, 16000, 1200000, 600000, [2000000, 1000000, 500000, 110000], [1e9, 300000, 90000, 30000]],
];
function ctxPlan(tokens) {
  let p = PLANS[0];
  for (const x of PLANS) if (tokens >= x[0]) p = x;
  const [, hn, hist, near, older, sc, scChat, ctxb, ctxs] = p;
  return { tokens, hn, hist, near, older, sc, scChat, scMax: Math.max(760000, sc), ctxb, ctxs };
}

// cap: الحد الأقصى بالحروف. يُختصر الأقدم أولًا؛ آخر KEEP نتائج تبقى كاملة. إن لم يكفِ: قصّ الرأس كحل أخير.
function compactScratch(scratch, cap) {
  s0: {
    if (!scratch || scratch.length <= cap * 0.7) break s0;
    const sg = segs(scratch), toolIdx = sg.map((x, i) => (x.tool ? i : -1)).filter((i) => i >= 0);
    const old = toolIdx.slice(0, Math.max(0, toolIdx.length - KEEP));
    let changed = false;
    for (const i of old) {
      const t = sg[i].t;
      if (t.length <= HEAD + TAIL + 120 || /…\[اختُصر/.test(t)) continue;
      sg[i].t = t.slice(0, HEAD) + `\n…[اختُصر ${t.length - HEAD - TAIL} حرفًا من نتيجة قديمة؛ أعد قراءة الملف أو أعد الأمر إن احتجت تفاصيلها]…\n` + t.slice(-TAIL);
      changed = true;
      if (sg.map((x) => x.t).join('').length <= cap * 0.7) break;
    }
    if (changed) scratch = sg.map((x) => x.t).join('');
  }
  if (scratch.length > cap) scratch = '…[اختُصر الأقدم]…\n' + scratch.slice(scratch.length - cap);
  return scratch;
}

// نقطة الاستئناف: ما أنجزته المهمة السابقة (ملفات، خطة متبقية، آخر الأوامر، سبب التوقف)
const RESUMERE = /^\s*(?:[أإا]?كمّ?ل|تابع|استمر|واصل|كمّل|continue|resume|go on|keep going)(?:\s|$|[.!؟?،,])/i;
const isContinue = (um) => !!(um && (um.resume || (um.text && String(um.text).trim().length <= 60 && RESUMERE.test(String(um.text)))));
const TDIR = /^(?=[a-z]*\d)(?=\d*[a-z])[a-z0-9]{16}$/;
function makeTaskDir(seed) {
  const h = require('crypto').createHash('sha1').update(String(seed)).digest('hex'); // 40 hex
  const b = parseInt(h.slice(0, 8), 16).toString(36) + parseInt(h.slice(8, 16), 16).toString(36) + parseInt(h.slice(16, 24), 16).toString(36);
  let d = ('k' + b + h).replace(/[^a-z0-9]/g, '').slice(0, 16);
  if (!/\d/.test(d)) d = d.slice(0, 15) + '7';
  return d;
}
function resumeNote(pm) {
  if (!pm || pm.role !== 'assistant') return '';
  const L = [];
  if (pm.taskDir) L.push('مجلد المهمة: ' + pm.taskDir + ' (اعمل داخله ولا تنشئ مجلدًا آخر)');
  { const seen = new Map(); for (const f of pm.afiles || []) seen.set(f.name, f); const fl = [...seen.values()].slice(0, 40).map((f) => f.name + (f.content ? ' (' + String(f.content).split('\n').length + ' سطرًا)' : '')); if (fl.length) L.push('الملفات الموجودة الآن (محتواها كله أمامك في السياق فلا تعد قراءتها): ' + fl.join('، ')); }
  const td = (pm.items || []).find((x) => x.type === 'todo');
  if (td && Array.isArray(td.list)) {
    const done = td.list.filter((x) => x.s === 'done').map((x) => x.t), left = td.list.filter((x) => x.s !== 'done').map((x) => x.t);
    if (done.length) L.push('خطوات منجزة: ' + done.slice(0, 12).join('؛ '));
    if (left.length) L.push('خطوات متبقية (ابدأ من الأولى): ' + left.slice(0, 12).join('؛ '));
  }
  const cmds = (pm.items || []).filter((x) => x.type === 'cmd' && !x.browser).slice(-3);
  if (cmds.length) L.push('آخر الأوامر:\n' + cmds.map((c) => `$ ${String(c.cmd).split('\n').filter((l) => !/^\s*#/.test(l))[0] || c.cmd}  → ${c.ok ? 'نجح' : 'فشل (' + (c.code ?? '؟') + ')'}${c.ok ? '' : ' | ' + String(c.out || '').trim().slice(-260).replace(/\n/g, ' ')}`).join('\n'));
  if (pm.status === 'error' && pm.error) L.push('سبب التوقف: ' + String(pm.error).slice(0, 220));
  else if (pm.status === 'stopped') L.push('سبب التوقف: أوقفها المستخدم.');
  const ans = String(pm.answer || '').trim();
  if (ans) L.push('آخر ما كتبته للمستخدم: ' + ans.slice(0, 300).replace(/\n+/g, ' '));
  return L.length ? '[نقطة الاستئناف — ما أُنجز قبل التوقف]\n' + L.join('\n') + '\nالمطلوب الآن: أكمل من حيث توقفت فورًا. ممنوع إعادة فحص ما أنجزته أو قراءة الملفات التي كتبتها أو سرد ما فعلته؛ لا تكرر أمرًا نجح، ولا تعد البناء. ابدأ مباشرة بأول خطوة متبقية (أو بإصلاح آخر خطأ)، واقرأ فقط الجزء الذي ستعدّله.\n\n' : '';
}

module.exports = { AUTO_MAX, longCtx, capacity, ctxPlan, compactScratch, resumeNote, isContinue, makeTaskDir, TDIR };
