// الاتصال بالنموذج من الخادم (بث، إيقاف، استخراج الفروق)
// جزء من agent.js (انظر agent.js لخريطة الأجزاء). لا حالة عامة مشتركة بين الأجزاء إلا عبر الاستيراد.
const K = require('../core.js');
const CN = require('../connect.js');
const Mdl = require('../models.js');
const U = require('../users.js');
const { Stop } = require('./util.js');

/* ───────── الاتصال بالنموذج من الخادم ───────── */
function extractDelta(d) {
  if (d == null) return '';
  if (typeof d === 'string') return d;
  if (typeof d.content === 'string') return d.content;
  const c = d.choices && d.choices[0];
  if (c) { const v = (c.delta && c.delta.content) ?? (c.message && c.message.content) ?? c.text; if (typeof v === 'string') return v; }
  if (typeof d.text === 'string') return d.text;
  if (typeof d.delta === 'string') return d.delta;
  if (d.data && typeof d.data === 'object') return extractDelta(d.data);
  return '';
}

async function callModel(key, text, env, onText, sid, opts = {}) {
  const rt = (await Mdl.runtime(key)) || { key, upstream: (K.MB[key] || K.MB.deepseek).id, conn: { type: 'aiseek' } };
  const k = new AbortController();
  let timedOut = false, idle, early = false, outer = false;
  const onAbort = () => { outer = true; k.abort(); };
  env.sig.aborted ? onAbort() : env.sig.addEventListener('abort', onAbort, { once: true });
  const arm = (ms) => { clearTimeout(idle); idle = setTimeout(() => { timedOut = true; k.abort(); }, ms || 45000); };
  let full = '';
  const add = (ds) => { if (ds.length) { full += ds.join(''); onText(K.normTools(full)); } };
  const stopped = () => (env.cancelled ? new Stop('cancel') : new Stop('deadline'));
  arm(opts.first || 25000);
  let usage = null; // يُضبط بعد نجاح فتح الاتصال فقط: لا يُحسب طلب لم يصل للنموذج
  try {
    let res, P;
    try { ({ res, P } = await CN.open(rt, text, sid, k.signal)); }
    catch (e) { if (outer) throw stopped(); if (timedOut) throw Object.assign(new Error('انتهت المهلة: النموذج لا يرد'), { transient: true }); throw new Error(String(e.message || 'تعذّر الاتصال بالنموذج').slice(0, 300)); }
    usage = P.usage || { in: 0, out: 0, total: 0 };
    const rd = res.body.getReader(), dec = new TextDecoder();
    try {
      for (;;) {
        const { done, value } = await rd.read();
        if (done) break;
        arm(opts.idle || 45000);
        add(P.push(dec.decode(value, { stream: true })));
        if (opts.stopWhen && opts.stopWhen(K.normTools(full))) { early = true; try { await rd.cancel(); } catch { /* */ } break; }
      }
      if (!early) { add(P.push(dec.decode())); add(P.end()); }
    } catch (e) {
      if (!early) {
        if (outer) { if (env.cancelled) throw stopped(); if (full.trim() && opts.partial) return { text: K.normTools(full), cut: true }; throw stopped(); }
        if (timedOut) { if (full.trim().length > 40) return { text: K.normTools(full), cut: true }; throw Object.assign(new Error('انتهت المهلة: النموذج لا يرد'), { transient: true }); }
        throw Object.assign(new Error('انقطع الاتصال بالنموذج'), { transient: true });
      }
    }
    if (!full.trim()) throw Object.assign(new Error(P.err ? 'رد فارغ — ' + String(P.err).slice(0, 160) : 'رد فارغ من النموذج'), { transient: true });
    { const t0 = full.trim(); if (t0.length < 1800 && !/<(?:run|file|edit|append|think|search|read)\b/.test(t0) && (/^\s*<(?:!doctype|html|head|body|center)\b/i.test(t0) || /\bnginx\b|Bad Gateway|Gateway Time-?out|Service Unavailable|Too Many Requests|error code:? ?\d{3}|upstream (?:connect|timed)|Application error|Internal Server Error/i.test(t0))) { const e = new Error('خادم النموذج غير متاح مؤقتًا (' + t0.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) + ')'); e.transient = true; throw e; } }
    { const t0 = full.trim(); if (t0.length < 200 && /^\W{0,3}(?:bad request|invalid request|request (?:entity )?too large|payload too large|invalid (?:session|session_?id))\b/i.test(t0)) { const e = new Error('رفض مزوّد النموذج الطلب (' + t0.slice(0, 50) + ')'); e.badreq = true; throw e; } }
    { const t0 = full.trim(); if (t0.length < 700 && /context length exceeded|context_length_exceeded|maximum context length|prompt is too long|too many tokens|exceeds? the (?:model'?s )?(?:context|token)/i.test(t0)) { const e = new Error('تجاوز سياق النموذج'); e.ctx = true; throw e; } }
    const trunc = !early && !!P.truncated;
    return { text: K.normTools(full), cut: trunc, trunc };
  } finally {
    clearTimeout(idle); env.sig.removeEventListener('abort', onAbort);
    if (usage && env.use) await env.use(usage.total || (usage.in || U.estTok(text.length)) + (usage.out || U.estTok(full.length)));
  }
}

module.exports = { callModel };
