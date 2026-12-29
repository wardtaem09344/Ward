// ترقية تلقائية للاتصالات: اتصال احتياطي جديد يعمل وأسرع وأقوى ومختلف عن الأساسي يصير الأساسي فورًا
// «الأقوى» يُقاس باختبارات صغيرة قابلة للتحقق (حساب، منطق، التزام بالتعليمات، عربي)، و«الأسرع» بزمن الرد.
const { askRt } = require('./ask.js');
const Mdl = require('./models.js');

const TESTS = [
  { q: 'احسب 17 × 23 وأجب بالرقم وحده بلا أي كلام آخر.', ok: (t) => /\b391\b/.test(t) && t.length < 40 },
  { q: 'لدي 3 تفاحات، أعطيت واحدة لصديقي ثم اشتريت 4. كم تفاحة معي الآن؟ أجب بالرقم وحده.', ok: (t) => /\b6\b/.test(t) && t.length < 40 },
  { q: 'أجب بكلمة واحدة فقط بالأحرف الإنجليزية الكبيرة: READY', ok: (t) => /^\W*READY\W*$/.test(t.trim()) },
  { q: 'اذكر عاصمة سوريا في كلمة واحدة بالعربية فقط.', ok: (t) => /دمشق/.test(t) && t.length < 40 },
];
const sig = (c) => !c ? '' : [c.type || '', String(c.url || '').replace(/\/+$/, '').toLowerCase(), String(c.model || '').toLowerCase()].join('|');

async function probe(conn, ms = 30000) {
  const rt = { key: 'probe', upstream: (conn && conn.model) || '', conn: conn || { type: 'aiseek' } };
  const rs = await Promise.all(TESTS.map(async (t) => {
    try { const r = await askRt(rt, t.q, { ms }); return { ok: true, ms: r.ms, pass: !!t.ok(r.text) }; }
    catch (e) { return { ok: false, err: String(e.message || e).slice(0, 120) }; }
  }));
  const good = rs.filter((r) => r.ok);
  if (!good.length) return { works: false, err: (rs[0] && rs[0].err) || 'لا رد' };
  const lat = good.map((r) => r.ms).sort((a, b) => a - b);
  return { works: good.length >= Math.ceil(TESTS.length / 2), ms: lat[Math.floor(lat.length / 2)], score: good.filter((r) => r.pass).length, of: TESTS.length };
}

// يقرّر الترقية: مختلف + يعمل + (أسرع بـ15% بلا ضعف في القوة) أو (أقوى بلا بطء ملحوظ)، أو الأساسي نفسه لا يعمل
function better(c, p) {
  if (!c.works) return false;
  if (!p.works) return true;
  return (c.score >= p.score && c.ms <= p.ms * 0.85) || (c.score > p.score && c.ms <= p.ms * 1.1);
}

/* يفحص الاتصالات الاحتياطية المفعّلة (newSigs: توقيعات الجديدة فقط، أو فارغة = كلها) ويرقّي الأفضل. يعيد تقريرًا لا يرمي أخطاء. */
async function maybePromote(id, newSigs) {
  const rep = { id, promoted: false, tested: [] };
  try {
    const rec = await Mdl.getCustom(id);
    if (!rec || !rec.conn || !(rec.alts || []).length) return rep;
    const psig = sig(rec.conn);
    const cands = rec.alts.map((c, i) => ({ c, i })).filter((x) => x.c && x.c.enabled !== false && sig(x.c) && sig(x.c) !== psig && (!newSigs || !newSigs.size || newSigs.has(sig(x.c)))).slice(0, 3);
    if (!cands.length) return rep;
    const prim = await probe(rec.conn);
    rep.primary = { works: prim.works, ms: prim.ms, score: prim.score };
    const res = await Promise.all(cands.map(async (x) => ({ ...x, p: await probe(x.c) })));
    res.forEach((x) => rep.tested.push({ i: x.i, works: x.p.works, ms: x.p.ms, score: x.p.score, err: x.p.err }));
    const win = res.filter((x) => better(x.p, prim)).sort((a, b) => (b.p.score - a.p.score) || (a.p.ms - b.p.ms))[0];
    if (!win) return rep;
    const fresh = await Mdl.getCustom(id); // قد تتغير السجلات أثناء الفحص
    if (!fresh || sig(fresh.conn) !== psig) return rep;
    const k = (fresh.alts || []).findIndex((c) => sig(c) === sig(win.c));
    if (k < 0) return rep;
    const oldP = { ...fresh.conn, enabled: true }, nw = { ...fresh.alts[k] }; delete nw.enabled;
    fresh.alts[k] = oldP; fresh.conn = nw; fresh.rev = (fresh.rev || 0) + 1;
    await Mdl.saveCustom(fresh);
    rep.promoted = true; rep.to = { type: nw.type, model: nw.model || '', ms: win.p.ms, score: win.p.score };
    try { require('./connect.js').resetCool && require('./connect.js').resetCool(); } catch { /* */ }
  } catch (e) { rep.err = String(e.message || e).slice(0, 160); }
  return rep;
}

const sigsOf = (arr) => new Set((arr || []).map(sig).filter(Boolean));
module.exports = { probe, better, maybePromote, sig, sigsOf };
