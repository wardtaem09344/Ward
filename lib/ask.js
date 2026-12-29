// استدعاء نموذج مرة واحدة وجمع النص (للاختبارات والمساعدات الذكية في لوحة التحكم).
const CN = require('./connect.js');
const Mdl = require('./models.js');

async function askRt(rt, prompt, o = {}) {
  const t0 = Date.now();
  const ac = new AbortController();
  const tm = setTimeout(() => ac.abort(), o.ms || 40000);
  let full = '';
  try {
    let res, P;
    try { ({ res, P } = await CN.open(rt, prompt, o.sid, ac.signal)); }
    catch (e) { throw new Error(ac.signal.aborted ? 'انتهت المهلة' : String(e.message || 'تعذّر الاتصال').slice(0, 300)); }
    const rd = res.body.getReader(), dec = new TextDecoder();
    try {
      for (;;) { const { done, value } = await rd.read(); if (done) break; full += P.push(dec.decode(value, { stream: true })).join(''); }
      full += P.push(dec.decode()).join('') + P.end().join('');
    } catch (e) { if (ac.signal.aborted && full.trim()) { /* نكتفي بما وصل */ } else throw new Error(ac.signal.aborted ? 'انتهت المهلة' : 'انقطع الاتصال'); }
    if (!full.trim()) throw new Error(P.err ? 'رد فارغ — ' + String(P.err).slice(0, 140) : 'رد فارغ');
    return { text: full.replace(/<think>[\s\S]*?<\/think>/g, '').trim(), raw: full, ms: Date.now() - t0 };
  } finally { clearTimeout(tm); }
}

// مساعد عام: يستخدم نموذجًا مدمجًا (الاتصال الافتراضي)
async function ask(prompt, key = 'deepseek', o = {}) {
  const rt = (await Mdl.runtime(key)) || (await Mdl.runtime('deepseek'));
  return askRt(rt, prompt, o);
}
const jsonOf = (t) => { const m = /\{[\s\S]*\}/.exec(String(t)); if (!m) return null; try { return JSON.parse(m[0]); } catch { return null; } };

module.exports = { askRt, ask, jsonOf };
