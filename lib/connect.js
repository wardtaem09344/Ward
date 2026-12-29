// موصّلات النماذج: تحوّل «اتصالًا» (رابط + مفتاح + قالب) إلى طلب ومحلّل للبث.
// الأنواع: aiseek (الاتصال الافتراضي في connection.js)، openai (متوافق مع OpenAI)، anthropic، gemini، custom (قالب حر).
// الأسرار تبقى على الخادم فقط.
const crypto = require('crypto');
const C = require('../connection.js');

const BROWSER_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const TYPES = ['aiseek', 'openai', 'anthropic', 'gemini', 'custom'];

function extractDelta(d, depth = 0) {
  if (d == null || depth > 4) return '';
  if (typeof d === 'string') return d;
  if (typeof d !== 'object') return '';
  if (typeof d.content === 'string') return d.content;
  const c = d.choices && d.choices[0];
  if (c) { const v = (c.delta && c.delta.content) ?? (c.message && c.message.content) ?? c.text; if (typeof v === 'string') return v; }
  if (d.delta && typeof d.delta === 'object' && typeof d.delta.text === 'string') return d.delta.text;     // Anthropic
  if (d.type === 'content_block_delta' && d.delta && typeof d.delta.text === 'string') return d.delta.text;
  const gp = d.candidates && d.candidates[0] && d.candidates[0].content && d.candidates[0].content.parts;   // Gemini
  if (Array.isArray(gp)) { const t = gp.map((x) => (x && typeof x.text === 'string' ? x.text : '')).join(''); if (t) return t; }
  for (const k of ['text', 'delta', 'response', 'output_text', 'completion', 'answer', 'result', 'reply', 'output', 'generated_text', 'token']) if (typeof d[k] === 'string') return d[k];
  if (d.message && typeof d.message === 'object') { const v = extractDelta(d.message, depth + 1); if (v) return v; }
  if (typeof d.message === 'string' && !d.error && !d.errorMessage && !d.status) return d.message;
  for (const k of ['data', 'result', 'output', 'response']) if (d[k] && typeof d[k] === 'object') { const v = extractDelta(d[k], depth + 1); if (v) return v; }
  return '';
}

const getPath = (o, p) => String(p || '').split('.').filter(Boolean).reduce((x, k) => (x == null ? x : x[k]), o);
const fill = (s, vars) => String(s).replace(/\{\{(\w+)\}\}/g, (m, k) => (k in vars ? vars[k] : m));
const jsonStr = (v) => JSON.stringify(String(v)).slice(1, -1);   // قيمة آمنة داخل نص JSON

// يبني الطلب: { url, headers, body }
function build(rt, prompt, sid) {
  const cn = rt.conn || { type: 'aiseek' };
  const type = cn.type || 'aiseek';
  const model = rt.upstream || cn.model || '';
  if (type === 'aiseek') {
    const headers = { 'Content-Type': 'application/json', Accept: 'text/event-stream', 'x-app-id': C.appId, 'x-access-token': C.token };
    if (C.deviceInfo) headers['x-device-info'] = C.deviceInfo;
    return { url: C.url, headers, body: JSON.stringify({ sessionId: sid || crypto.randomUUID(), userMessageId: crypto.randomUUID(), aiMessageId: crypto.randomUUID(), model, text: prompt, restrictedType: 'FREE_USER', sessionType: 'NORMAL' }) };
  }
  const extra = cn.headers && typeof cn.headers === 'object' ? cn.headers : {};
  if (type === 'openai') {
    return { url: cn.url, headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream', ...(cn.key ? { Authorization: 'Bearer ' + cn.key } : {}), ...extra },
      body: JSON.stringify({ model, messages: [{ role: 'user', content: prompt }], stream: true, ...(cn.maxTokens ? { max_tokens: +cn.maxTokens } : {}) }) };
  }
  if (type === 'anthropic') {
    return { url: cn.url, headers: { 'Content-Type': 'application/json', 'x-api-key': cn.key || '', 'anthropic-version': cn.version || '2023-06-01', ...extra },
      body: JSON.stringify({ model, max_tokens: +cn.maxTokens || 8192, stream: true, messages: [{ role: 'user', content: prompt }] }) };
  }
  if (type === 'gemini') {
    const base = String(cn.url || 'https://generativelanguage.googleapis.com/v1beta').replace(/\/$/, '');
    const url = /:streamGenerateContent|:generateContent/.test(base) ? base : `${base}/models/${model}:streamGenerateContent?alt=sse`;
    return { url, headers: { 'Content-Type': 'application/json', ...(cn.key ? { 'x-goog-api-key': cn.key } : {}), ...extra }, body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }] }) };
  }
  // custom: قالب JSON فيه {{prompt}} {{model}} {{uuid}} {{key}}
  const vars = { prompt: jsonStr(prompt), model: jsonStr(model), uuid: crypto.randomUUID(), key: jsonStr(cn.key || ''), sid: jsonStr(sid || crypto.randomUUID()) };
  const h = {};
  const sv = { ...vars, prompt, model, key: cn.key || '', sid: sid || vars.uuid };
  for (const [k, v] of Object.entries(extra)) h[k] = fill(v, sv);
  const has = (n) => Object.keys(h).some((k) => k.toLowerCase() === n);
  if (!has('user-agent')) h['User-Agent'] = BROWSER_UA;
  const method = cn.method || 'POST';
  if (method !== 'GET' && !has('content-type')) h['Content-Type'] = 'application/json';
  if (!has('accept')) h.Accept = 'text/event-stream, application/json, text/plain, */*';
  const url = fill(cn.url, { ...sv, prompt: encodeURIComponent(prompt) });
  if (method === 'GET') return { url, headers: h, body: undefined, method };
  const body = fill(cn.bodyTemplate || '{"model":"{{model}}","messages":[{"role":"user","content":"{{prompt}}"}],"stream":true}', vars);
  const up = raiseMax(body, cn.maxTokens);
  return { url, headers: h, body: up || body, plain: up ? body : undefined, method };
}

/* سكربتات المزوّدين تضع غالبًا حدًا صغيرًا للرد (مثل 4096) فتنقطع الملفات؛ نرفعه، وإن رفضه المزوّد نعيد الطلب بقيمته الأصلية */
const MIN_MAX = 16000;
function raiseMax(body, want) {
  let j; try { j = JSON.parse(body); } catch { return ''; }
  if (!j || typeof j !== 'object') return '';
  const k = ['max_tokens', 'max_completion_tokens', 'max_output_tokens'].find((x) => typeof j[x] === 'number');
  const to = +want > 0 ? +want : MIN_MAX;
  if (!k || j[k] >= to) return '';
  j[k] = to; return JSON.stringify(j);
}

// محلّل بث: push(chunk) → قائمة مقاطع نصية جديدة، end() → ما تبقى؛ err فيه آخر خطأ أعاده الخادم
function parser(rt) {
  const cn = rt.conn || { type: 'aiseek' };
  const type = cn.type || 'aiseek';
  let buf = '', raw = '', saw = false;
  const P = { err: '', truncated: false, usage: { in: 0, out: 0, total: 0 } };
  // استهلاك التوكن كما يعلنه المزوّد (OpenAI وAnthropic وGemini وما يشبهها)
  const meter = (d) => {
    const c0 = (d.choices && d.choices[0]) || (d.candidates && d.candidates[0]) || {};
    const why = c0.finish_reason || c0.finishReason || (d.delta && d.delta.stop_reason) || d.stop_reason || d.finish_reason;
    if (typeof why === 'string' && /^(?:length|max_tokens|max_output_tokens)$/i.test(why)) P.truncated = true; // انتهى حد الرد قبل اكتماله
    const u = d.usage || d.usageMetadata || (d.message && d.message.usage) || (d.response && d.response.usage);
    if (!u || typeof u !== 'object') return;
    const n = (...ks) => { for (const k of ks) if (+u[k] > 0) return Math.floor(+u[k]); return 0; };
    P.usage.in = Math.max(P.usage.in, n('prompt_tokens', 'input_tokens', 'promptTokenCount'));
    P.usage.out = Math.max(P.usage.out, n('completion_tokens', 'output_tokens', 'candidatesTokenCount'));
    P.usage.total = Math.max(P.usage.total, n('total_tokens', 'totalTokenCount'));
  };
  // استدعاءات الأدوات الأصلية (tool_calls / tool_use / functionCall): تُجمَّع ثم تُحوَّل إلى <tool_call> يفهمه الوكيل
  const calls = new Map();
  const callAt = (i) => { let c = calls.get(i); if (!c) calls.set(i, (c = { name: '', args: '' })); return c; };
  const collect = (d) => {
    const c = d.choices && d.choices[0], tc = c && ((c.delta && c.delta.tool_calls) || (c.message && c.message.tool_calls));
    if (Array.isArray(tc)) tc.forEach((t, k) => { const f = t && t.function; if (!f) return; const x = callAt(t.index != null ? t.index : k); if (f.name) x.name = f.name; if (typeof f.arguments === 'string') x.args += f.arguments; else if (f.arguments) x.args = JSON.stringify(f.arguments); });
    if (d.type === 'content_block_start' && d.content_block && d.content_block.type === 'tool_use') callAt('a' + d.index).name = d.content_block.name || '';
    if (d.type === 'content_block_delta' && d.delta && d.delta.type === 'input_json_delta' && calls.has('a' + d.index)) calls.get('a' + d.index).args += d.delta.partial_json || '';
    if (type === 'gemini') { const p = getPath(d, 'candidates.0.content.parts'); if (Array.isArray(p)) p.forEach((x) => { const f = x && x.functionCall; if (f && f.name) { const y = callAt('g' + calls.size); y.name = f.name; y.args = JSON.stringify(f.args || {}); } }); }
  };
  const flushCalls = () => {
    const out = [];
    for (const c of calls.values()) { if (!c.name) continue; let a = {}; try { a = JSON.parse(c.args || '{}'); } catch { /* */ } out.push('\n<tool_call>' + JSON.stringify({ name: c.name, arguments: a }) + '</tool_call>\n'); }
    calls.clear(); return out;
  };
  const one = (d) => {
    if (d == null || typeof d !== 'object') return '';
    meter(d); collect(d);
    if (type === 'openai') { const c = d.choices && d.choices[0]; const v = c && ((c.delta && c.delta.content) ?? (c.message && c.message.content)); return typeof v === 'string' ? v : ''; }
    if (type === 'anthropic') return d.type === 'content_block_delta' && d.delta && typeof d.delta.text === 'string' ? d.delta.text : '';
    if (type === 'gemini') { const p = getPath(d, 'candidates.0.content.parts'); return Array.isArray(p) ? p.map((x) => (typeof x.text === 'string' ? x.text : '')).join('') : ''; }
    if (type === 'custom' && cn.deltaPath) { const v = getPath(d, cn.deltaPath); return typeof v === 'string' ? v : ''; }
    return extractDelta(d);
  };
  const line = (l) => {
    if (type === 'custom' && /^\s*\{/.test(l) && !l.startsWith('data:')) { // NDJSON بلا بادئة data:
      saw = true; let d; try { d = JSON.parse(l); } catch { return ''; }
      const t = one(d); if (!t && d && typeof d === 'object') { const e = d.error || d.errorMessage; if (typeof e === 'string') P.err = e; else if (e && e.message) P.err = e.message; }
      return t;
    }
    if (!l.startsWith('data:')) return '';
    saw = true;
    const p = l.slice(5).trim();
    if (!p || p === '[DONE]') return '';
    let d; try { d = JSON.parse(p); } catch { return ''; }
    const t = one(d);
    if (!t && d && typeof d === 'object') { const e = d.error || d.errorMessage; if (typeof e === 'string') P.err = e; else if (e && e.message) P.err = e.message; }
    return t;
  };
  P.push = (ch) => {
    if (raw.length < 400000) raw += ch;
    buf += ch;
    const out = []; let i;
    while ((i = buf.indexOf('\n')) >= 0) { const t = line(buf.slice(0, i).replace(/\r$/, '')); buf = buf.slice(i + 1); if (t) out.push(t); }
    return out;
  };
  P.end = () => {
    const out = [];
    if (buf) { const t = line(buf.replace(/\r$/, '')); if (t) out.push(t); buf = ''; }
    if (!saw && raw) { // رد JSON عادي غير مبثوث
      try {
        const j = JSON.parse(raw);
        let t = type === 'custom' && cn.textPath ? getPath(j, cn.textPath) : '';
        if (!t) t = type === 'openai' ? getPath(j, 'choices.0.message.content') : type === 'anthropic' ? (j.content || []).map((x) => x.text || '').join('') : type === 'gemini' ? (getPath(j, 'candidates.0.content.parts') || []).map((x) => x.text || '').join('') : extractDelta(j);
        if (t) out.push(String(t)); else P.err = (j.error && (j.error.message || j.error)) || j.message || P.err;
      } catch { if (!/^\s*</.test(raw) && raw.trim().length < 20000 && !/^\s*[{[]/.test(raw)) out.push(raw.trim()); }
      try { const j = JSON.parse(raw); if (j && typeof j === 'object') { meter(j); collect(j); } } catch { /* */ }
    }
    const tc = flushCalls(); if (tc.length) { out.push(...tc); P.err = ''; }
    return out;
  };
  return P;
}


/* ───────── فتح اتصال مع تبديل تلقائي عند الحجب ─────────
   يجرّب الاتصال الأساسي ثم الاحتياطيات بالترتيب؛ أي اتصال يفشل (حجب 403/429/5xx، صفحة تحدٍّ HTML، انقطاع) يدخل «راحة» مؤقتة ويُجرَّب التالي.
   يعيد { res, P, used, tried } حيث res استجابة ناجحة جاهزة للقراءة. */
const cool = new Map();
const coolMs = (st) => (st === 401 || st === 403 || st === 407 ? 300000 : st === 429 ? 120000 : 60000);
async function open(rt, prompt, sid, signal) {
  const list = [rt.conn || { type: 'aiseek' }, ...((rt.alts || []).filter((c) => c && c.enabled !== false))].map((c, i) => ({ c, i }));
  const now = Date.now(), ck = (i) => (rt.key || 'x') + ':' + i;
  const order = list.slice().sort((a, b) => ((cool.get(ck(a.i)) || 0) > now) - ((cool.get(ck(b.i)) || 0) > now) || a.i - b.i);
  const attempts = order.length === 1 ? [order[0], order[0]] : order;
  const errs = [];
  for (let n = 0; n < attempts.length; n++) {
    const { c, i } = attempts[n];
    if (n > 0 && attempts.length === 2 && attempts[0] === attempts[1]) await new Promise((r) => setTimeout(r, 900));
    const r2 = { ...rt, conn: c, upstream: c.type === 'aiseek' ? (c.model || rt.upstream) : (c.model || (i === 0 ? rt.upstream : '')) };
    let reqd; try { reqd = build(r2, prompt, sid); } catch (e) { errs.push(String(e.message || e)); continue; }
    let res;
    try {
      res = await fetch(reqd.url, { method: reqd.method || 'POST', headers: reqd.headers, body: reqd.body, signal });
      if (reqd.plain && (res.status === 400 || res.status === 422)) { try { res.body && res.body.cancel(); } catch { /* */ } res = await fetch(reqd.url, { method: reqd.method || 'POST', headers: reqd.headers, body: reqd.plain, signal }); }
    }
    catch (e) { if (signal && signal.aborted) throw e; cool.set(ck(i), Date.now() + 60000); errs.push('تعذّر الاتصال' + (e && e.message ? ': ' + String(e.message).slice(0, 60) : '')); continue; }
    const ct = String(res.headers.get('content-type') || '');
    if (!res.ok) { let b = ''; try { b = (await res.text()).replace(/\s+/g, ' '); } catch { /* */ } if (rt.onFail) await rt.onFail(res.status, b.slice(0, 600)); b = b.slice(0, 140); cool.set(ck(i), Date.now() + coolMs(res.status)); errs.push('خطأ ' + res.status + (b ? ' — ' + b : '')); continue; }
    if (c.type !== 'aiseek' && /text\/html/i.test(ct)) { cool.set(ck(i), Date.now() + 120000); try { res.body && res.body.cancel(); } catch { /* */ } errs.push('حجب: رجع صفحة HTML بدل الرد'); continue; }
    cool.delete(ck(i));
    return { res, P: parser(r2), used: i, tried: n + 1 };
  }
  const e = new Error(errs.length > 1 ? `فشلت كل الاتصالات (${errs.length}): ` + errs.join(' | ') : (errs[0] || 'تعذّر الاتصال'));
  e.blocked = true; throw e;
}

// يخفي الأسرار قبل إرسال الاتصال للوحة التحكم
const mask = (s) => { s = String(s || ''); return s.length <= 8 ? (s ? '••••' : '') : s.slice(0, 3) + '••••' + s.slice(-3); };
function publicConn(cn) {
  if (!cn) return null;
  const h = {};
  for (const [k, v] of Object.entries(cn.headers || {})) h[k] = /auth|key|token|secret|cookie/i.test(k) ? mask(v) : v;
  return { type: cn.type, url: cn.url || '', model: cn.model || '', key: mask(cn.key), hasKey: !!cn.key, headers: h, bodyTemplate: cn.bodyTemplate || '', deltaPath: cn.deltaPath || '', textPath: cn.textPath || '', version: cn.version || '', maxTokens: cn.maxTokens || '', method: cn.method || '' };
}

// تحقق وتنظيف اتصال قادم من اللوحة؛ prev يُستخدم للاحتفاظ بالأسرار عند إرسال قيمة مُقنَّعة
function cleanConn(c, prev) {
  c = c || {};
  const type = TYPES.includes(c.type) ? c.type : 'openai';
  const out = { type };
  if (type === 'aiseek') return out;
  const url = String(c.url || '').trim();
  const LOCAL_OK = process.env.AISEEK_ALLOW_LOCAL === '1';
  if (!(LOCAL_OK ? /^https?:\/\//i : /^https:\/\//i).test(url)) throw new Error('رابط الاتصال يجب أن يبدأ بـ https://');
  if (!LOCAL_OK && /^https:\/\/(localhost|127\.|10\.|192\.168\.|169\.254\.|\[?::1)/i.test(url)) throw new Error('رابط غير مسموح');
  out.url = url.slice(0, 600);
  out.model = String(c.model || '').slice(0, 200);
  const keep = (nv, ov) => (nv && !String(nv).includes('••••') ? String(nv) : (ov || ''));
  out.key = keep(c.key, prev && prev.key).slice(0, 600);
  const h = {};
  for (const [k, v] of Object.entries(c.headers || {}).slice(0, 30)) {
    if (!/^[\w-]{1,60}$/.test(k)) continue;
    h[k] = String(v).includes('••••') ? ((prev && prev.headers && prev.headers[k]) || '') : String(v).slice(0, 800);
  }
  out.headers = h;
  if (type === 'custom') { out.bodyTemplate = String(c.bodyTemplate || '').slice(0, 30000); out.deltaPath = String(c.deltaPath || '').slice(0, 100); out.textPath = String(c.textPath || '').slice(0, 100); out.method = ['GET', 'POST', 'PUT', 'PATCH'].includes(c.method) ? c.method : 'POST'; }
  if (type === 'anthropic') out.version = String(c.version || '').slice(0, 30);
  if (+c.ctx > 0) out.ctx = Math.min(2000000, Math.floor(+c.ctx)); // سعة سياق النموذج بالتوكن (اختياري)
  if (c.maxTokens) out.maxTokens = Math.max(256, Math.min(64000, +c.maxTokens || 8192));
  return out;
}

module.exports = { TYPES, build, parser, open, publicConn, cleanConn, extractDelta, mask };
