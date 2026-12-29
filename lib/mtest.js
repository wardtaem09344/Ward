// الاختبارات التلقائية للنماذج المخصصة (تُنفَّذ عند الفحص وبعد أي إضافة).
const K = require('./core.js');
const KB = require('./kb.js');
const db = require('./db.js');
const { askRt } = require('./ask.js');
const Mdl = require('./models.js');

async function run(id, report) {
  report = report || (() => {});
  const rt = await Mdl.runtime(id);
  const rec = (await Mdl.getCustom(id)) || (rt && rt.builtin ? { id, agent: rt.agent, instructions: '', kb: null, rev: 0 } : null);
  if (!rec || !rt) throw new Error('النموذج غير موجود');
  const results = [];
  const step = async (key, label, must, fn) => {
    report({ step: key, label, status: 'running' });
    const t0 = Date.now();
    let r;
    try { const out = await fn(); r = { key, label, must, ok: true, info: out || '', ms: Date.now() - t0 }; }
    catch (e) { r = { key, label, must, ok: false, info: String(e.message || e).slice(0, 220), ms: Date.now() - t0 }; }
    results.push(r); report({ step: key, label, status: r.ok ? 'ok' : 'fail', info: r.info, ms: r.ms, must });
    return r;
  };
  const c1 = await step('connect', 'الاتصال والاستجابة', true, async () => { const r = await askRt(rt, 'قل مرحبا بكلمة واحدة فقط.', { ms: 40000 }); if (String(r.raw || '').trim().length < 1) throw new Error('رد فارغ'); return `رد في ${(r.ms / 1000).toFixed(1)} ث: «${(r.text || r.raw).slice(0, 50)}»`; });
  if (c1.ok) {
    await step('arabic', 'اللغة العربية', false, async () => { const r = await askRt(rt, 'اكتب جملة عربية قصيرة واحدة عن البحر.', { ms: 40000 }); if (!/[؀-ۿ]/.test(r.text)) throw new Error('لم يرد بالعربية'); return r.text.slice(0, 60); });
    if (rec.instructions) await step('persona', 'الالتزام بالتعليمات الخاصة', false, async () => { const r = await askRt(rt, K.rules(false, false, { persona: rec.instructions }) + 'المستخدم: عرّف بنفسك في سطر واحد.\nالمساعد:', { ms: 40000 }); if (r.text.length < 3) throw new Error('رد قصير جدًا'); return r.text.slice(0, 80); });
    if (rec.agent) await step('agent', 'بروتوكول الـ Agent (إنشاء ملف)', false, async () => {
      const r = await askRt(rt, K.rules(false, false, { files: true }) + 'المستخدم: أنشئ ملفًا اسمه t.txt محتواه السطر الواحد: ok\nالمساعد:', { ms: 50000 });
      const seq = K.opSeq(r.raw);
      if (!seq.ops.some((o) => o.t === 'file' && /t\.txt/i.test(o.name))) throw new Error('لم يلتزم بوسم <file>؛ قد لا يصلح كـ Agent');
      return 'أنشأ الملف بالوسم الصحيح';
    });
    if (rec.kb && rec.kb.segs && rec.kb.segs.length) await step('kb', 'قاعدة المعرفة (استرجاع)', false, async () => {
      const seg = rec.kb.segs[0];
      const first = await db.cmd('HGET', 'kch:' + rec.id, seg + '.0');
      if (!first) throw new Error('الفهرس غير متسق (لا نص للمقطع الأول)');
      const q = KB.terms(String(first).split('\u0001').pop()).slice(0, 8).join(' ');
      const hits = await KB.retrieve(rec, q, 3);
      if (!hits.length) throw new Error('لم يسترجع أي مقطع');
      return `استرجع ${hits.length} مقاطع من ${rec.kb.sources.length} مصدرًا (${rec.kb.sources.reduce((n, s) => n + (s.chunks || 0), 0)} مقطعًا)`;
    });
  }
  const ok = results.every((r) => r.ok || !r.must);
  const t = { at: Date.now(), ok, rev: rec.rev || 0, results };
  const fresh = await Mdl.getCustom(id);
  if (fresh) { fresh.tests = t; await Mdl.saveCustom(fresh); }
  return t;
}
module.exports = { run };
