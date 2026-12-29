// يحلّل أي كود/أمر اتصال (curl، fetch/axios، Python requests/httpx، HTTP خام، رابط فقط) إلى «اتصال» قابل للتشغيل.
// الفكرة: نعيد إنتاج الطلب نفسه حرفيًا، ونضع {{prompt}} مكان رسالة المستخدم و{{model}} مكان اسم النموذج.
// يدعم عدة أكواد في لصقة واحدة (كل واحد يصبح اتصالًا؛ الأول أساسي والبقية احتياطية).

const UUID = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/i;
const PROMPT_KEYS = /^(content|text|prompt|message|input|query|question|user_input|userinput|inputs|msg)$/i;

// يحوّل نص كائن بصيغة JS/Python إلى JSON إن أمكن
function looseJson(src) {
  let s = String(src).trim();
  try { return JSON.parse(s); } catch { /* نكمل */ }
  s = s.replace(/\bTrue\b/g, 'true').replace(/\bFalse\b/g, 'false').replace(/\bNone\b|\bundefined\b/g, 'null');
  // نصوص بعلامات ' أو ` → "
  let out = '', i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (ch === '"' || ch === "'" || ch === '`') {
      const q = ch; let j = i + 1, buf = '';
      while (j < s.length && s[j] !== q) { if (s[j] === '\\' && j + 1 < s.length) { buf += s[j] + s[j + 1]; j += 2; } else { buf += s[j]; j++; } }
      if (q === '"') out += '"' + buf + '"';
      else out += JSON.stringify(buf.replace(/\\(['`])/g, '$1').replace(/\\n/g, '\n').replace(/\\"/g, '"'));
      i = j + 1;
    } else { out += ch; i++; }
  }
  out = out.replace(/([{,]\s*)([A-Za-z_$][\w$-]*)\s*:/g, '$1"$2":').replace(/,\s*([}\]])/g, '$1');
  try { return JSON.parse(out); } catch { return null; }
}

// أول كائن/مصفوفة متوازنة تبدأ عند الموضع from
function balanced(s, from) {
  const open = s[from], close = open === '{' ? '}' : ']';
  let d = 0, q = '', esc = false;
  for (let i = from; i < s.length; i++) {
    const c = s[i];
    if (q) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === q) q = ''; continue; }
    if (c === '"' || c === "'" || c === '`') { q = c; continue; }
    if (c === open) d++; else if (c === close) { d--; if (d === 0) return s.slice(from, i + 1); }
  }
  return '';
}

function splitBlocks(raw) {
  raw = String(raw).replace(/\r/g, '');
  // فواصل صريحة
  let parts = raw.split(/\n\s*(?:-{3,}|={3,}|#{3,})\s*\n/);
  if (parts.length === 1) {
    // عدة أوامر curl
    const idx = [...raw.matchAll(/(^|\n)\s*curl\s/g)].map((m) => m.index + (m[1] ? m[1].length : 0));
    if (idx.length > 1) parts = idx.map((st, k) => raw.slice(st, idx[k + 1] || raw.length));
  }
  if (parts.length === 1) { // فقرات منفصلة بسطرين فارغين أو أكثر وكل منها فيه رابط
    const ps = raw.split(/\n\s*\n\s*\n+/).filter((x) => /https?:\/\//.test(x));
    if (ps.length > 1) parts = ps;
  }
  return parts.map((x) => x.trim()).filter((x) => /https?:\/\//i.test(x));
}

const HDR_NAMES = '(?:authorization|proxy-authorization|x-[\\w-]+|api-?key|apikey|ocp-apim-subscription-key|cookie|user-agent|origin|referer|content-type|accept|accept-language|anthropic-version|anthropic-beta|openai-organization|[\\w-]*token[\\w-]*|[\\w-]*key[\\w-]*)';

// يحلّ ثوابت السكربت (Python/JS) قبل التحليل: TOKEN="…" و f"Bearer {TOKEN}" و "model": MODEL و "messages": history
// بدونها تضيع ترويسة Authorization ولا يُعثر على جسم الطلب في سكربتات كاملة.
function normalizeScript(src) {
  let s = String(src);
  // نصوص متجاورة داخل أقواس (Python): ("a " "b") → "a b"
  s = s.replace(/\(\s*((?:"(?:[^"\\\n]|\\.)*"\s*){2,})\)/g, (m, g) => '"' + [...g.matchAll(/"((?:[^"\\\n]|\\.)*)"/g)].map((x) => x[1]).join('') + '"');
  const vars = new Map(), DEF = /^[ \t]*(?:export[ \t]+)?(?:(?:const|let|var)[ \t]+)?([A-Za-z_]\w*)[ \t]*=[ \t]*(?:(["'`])((?:(?!\2)[^\\\n]|\\.)*)\2|(\d+(?:\.\d+)?))[ \t]*;?[ \t]*(?:(?:#|\/\/)[^\n]*)?$/gm;
  for (const m of s.matchAll(DEF)) vars.set(m[1], m[4] !== undefined ? { num: m[4] } : { str: m[3] });
  const val = (n) => { const v = vars.get(n); return v ? (v.num !== undefined ? v.num : v.str) : null; };
  // f"… {NAME} …" و `… ${NAME} …` و "…" + NAME
  s = s.replace(/\bf(["'])((?:(?!\1)[^\\\n]|\\.)*)\1/g, (m, q, t) => q + t.replace(/\{([A-Za-z_][\w.]*)\}/g, (mm, n) => val(n.replace(/^self\./, '')) ?? mm) + q);
  s = s.replace(/`([^`]*)`/g, (m, t) => '`' + t.replace(/\$\{\s*([A-Za-z_]\w*)\s*\}/g, (mm, n) => val(n) ?? mm) + '`');
  s = s.replace(/(["'])((?:(?!\1)[^\\\n]|\\.)*)\1[ \t]*\+[ \t]*([A-Za-z_]\w*)\b(?![\w.(\[])/g, (m, q, t, n) => (val(n) === null ? m : q + t + val(n) + q));
  // قيمة مفتاح تشير إلى ثابت: "model": MODEL ، model: MODEL
  s = s.replace(/(["']?[\w-]+["']?[ \t]*:[ \t]*)([A-Za-z_]\w*)(?=[ \t]*(?:[,}\n]))/g, (m, k, n) => { const v = vars.get(n); return v ? k + (v.num !== undefined ? v.num : JSON.stringify(v.str)) : m; });
  // messages: متغيّر (history / self.history / messages) → رسالة مستخدم واحدة
  s = s.replace(/(["']?messages["']?[ \t]*:[ \t]*)(?:self\.|this\.)?[A-Za-z_][\w.]*(?=[ \t]*(?:[,}\n]))/g, '$1[{"role":"user","content":"{{prompt}}"}]');
  // أسطر تعريف الثوابت (غير الروابط) تُحذف كي لا تُحسب ترويسات مثل TOKEN=…
  return s.replace(DEF, (m) => (/https?:\/\//i.test(m) ? m : ''));
}

function parseBlock(input) {
  const b = normalizeScript(input);
  const url = ((/https?:\/\/[^\s'"`\\<>)]+/i.exec(b) || [])[0] || '').replace(/[,;]+$/, '');
  if (!url) return null;
  const headers = {};
  // curl -H
  for (const m of b.matchAll(/(?:-H|--header)\s+(['"])([\s\S]*?)\1/g)) { const i = m[2].indexOf(':'); if (i > 0) headers[m[2].slice(0, i).trim()] = m[2].slice(i + 1).trim(); }
  // curl -u / --user  → Basic
  const u = /(?:-u|--user)\s+(['"]?)([^\s'"]+)\1/.exec(b); if (u && !headers.Authorization) headers.Authorization = 'Basic ' + Buffer.from(u[2]).toString('base64');
  // سطور HTTP خام: Name: value
  for (const m of b.matchAll(new RegExp('^\\s*(' + HDR_NAMES + ')\\s*:\\s*([^\\n"\']{2,500})$', 'gim'))) if (!(m[1] in headers)) headers[m[1]] = m[2].trim().replace(/[,;]$/, '');
  // كائنات JS/Python: "Name": "value" أو Name: 'value' أو name='value'
  for (const m of b.matchAll(new RegExp('["\']?(' + HDR_NAMES + ')["\']?\\s*[:=]\\s*(["\'`])((?:(?!\\2)[^\\n\\\\]|\\\\.)*)\\2', 'gi'))) {
    const v = m[3]; if (!v || v.length > 800) continue; if (/^content-type$/i.test(m[1]) && !/\//.test(v)) continue;
    if (!(m[1] in headers)) headers[m[1]] = v;
  }
  // الترويسات المتغيّرة في JS: Bearer ${KEY} أو f"Bearer {key}" تبقى كما هي؛ نمسح أي متغيّرات غير حرفية
  for (const [k, v] of Object.entries(headers)) { if (/\$\{|\{[a-z_]+\}|\bprocess\.env|\bos\.environ|<[A-Za-z_ -]+>|YOUR_|your[_-]?api/i.test(v)) headers[k] = '__EMPTY__'; }
  for (const k of Object.keys(headers)) if (headers[k] === '__EMPTY__') delete headers[k];

  // الجسم
  let bodyObj = null, bodyRaw = '';
  const cm = /(?:--data-raw|--data-binary|--data|-d)\s+\$?(['"])([\s\S]*?)\1(?=\s|$|\\)/.exec(b);
  if (cm) { bodyRaw = cm[2]; bodyObj = looseJson(bodyRaw); }
  if (!bodyObj) {
    const hints = [/body\s*:\s*JSON\.stringify\s*\(\s*(?=[{[])/, /\bjson\s*=\s*(?=[{[])/, /\bdata\s*=\s*json\.dumps\s*\(\s*(?=[{[])/, /\bjson\s*:\s*(?=[{[])/, /\bdata\s*:\s*(?=[{[])/, /\bbody\s*:\s*(?=[{[])/, /\bpayload\s*=\s*(?=[{[])/, /\bdata\s*=\s*(?=[{[])/];
    for (const h of hints) { const m = h.exec(b); if (!m) continue; const st = m.index + m[0].length; const t = balanced(b, st); const o = t && looseJson(t); if (o && typeof o === 'object' && !Array.isArray(o)) { bodyObj = o; bodyRaw = t; break; } }
  }
  if (!bodyObj) { // أي كائن JSON كبير فيه مفاتيح معروفة
    for (const m of b.matchAll(/\{/g)) { const t = balanced(b, m.index); if (t.length < 20) continue; if (/["']?(messages|prompt|contents|input|text|query|model)["']?\s*:/.test(t)) { const o = looseJson(t); if (o && typeof o === 'object') { bodyObj = o; bodyRaw = t; break; } } }
  }
  let method = (/(?:-X|--request)\s+([A-Z]+)/.exec(b) || /\bmethod\s*[:=]\s*["']([A-Za-z]+)["']/.exec(b) || /\brequests\.(get|post|put)\b/i.exec(b) || [])[1];
  method = method ? method.toUpperCase() : (bodyObj ? 'POST' : 'GET');
  if (!['GET', 'POST', 'PUT', 'PATCH'].includes(method)) method = 'POST';

  // نحدد موضع رسالة المستخدم داخل الجسم ونحوّلها إلى {{prompt}}
  let model = '', placed = false, nuid = 0;
  const walkMsgs = (arr) => { // مصفوفة رسائل: آخر رسالة مستخدم
    for (let i = arr.length - 1; i >= 0; i--) {
      const x = arr[i]; if (!x || typeof x !== 'object') continue;
      const role = String(x.role || x.author || 'user').toLowerCase(); if (!/user|human/.test(role)) continue;
      if (typeof x.content === 'string') { x.content = '{{prompt}}'; return true; }
      if (typeof x.text === 'string') { x.text = '{{prompt}}'; return true; }
      if (Array.isArray(x.content)) { const p = x.content.find((y) => y && typeof y.text === 'string'); if (p) { p.text = '{{prompt}}'; return true; } }
      if (Array.isArray(x.parts)) { const p = x.parts.find((y) => y && typeof y.text === 'string'); if (p) { p.text = '{{prompt}}'; return true; } }
    }
    return false;
  };
  const walk = (o) => {
    if (!o || typeof o !== 'object') return;
    if (Array.isArray(o)) { if (!placed && o.length && o.every((x) => x && typeof x === 'object') && walkMsgs(o)) placed = true; for (const x of o) walk(x); return; }
    for (const k of Object.keys(o)) {
      const v = o[k];
      if (typeof v === 'string') {
        if (/^model(_?id|_?name)?$/i.test(k) && !model && !/\{\{/.test(v)) { model = v; o[k] = '{{model}}'; }
        else if (UUID.test(v) && v.length < 50 && !/\{\{/.test(v)) { o[k] = '{{uuid}}'; nuid++; }
        else if (!placed && PROMPT_KEYS.test(k) && v.length >= 1 && !/\{\{/.test(v)) { o[k] = '{{prompt}}'; placed = true; }
      } else if (typeof v === 'object') walk(v);
    }
  };
  walk(bodyObj);
  if (!placed && bodyObj && JSON.stringify(bodyObj).includes('{{prompt}}')) placed = true;
  // رسالة النظام تبقى كما هي (تفيد النموذج الأصلي)

  let finalUrl = url, key = '';
  const qk = /([?&])(key|api_key|apikey|access_token|token)=([^&\s'"`]+)/i.exec(finalUrl); // تبقى في الرابط كما هي (جزء من الطلب)
  if (!model) { const gm = /models\/([\w.\-]+?)(?::|\/|\?|$)/.exec(finalUrl); if (gm) model = gm[1]; else { const mm = /["']?model["']?\s*[:=]\s*["']([^"'\s]+)["']/i.exec(b); if (mm) model = mm[1]; } }
  // رابط GET فيه prompt؟
  if (method === 'GET') { const pm = /[?&](q|query|prompt|text|message|input)=([^&\s]*)/i.exec(finalUrl); if (pm) finalUrl = finalUrl.replace(pm[0], pm[0].replace(pm[2], '{{prompt}}')); }
  if (/\{\{prompt\}\}/.test(finalUrl) === false && method !== 'GET' && !bodyObj) method = 'POST';

  const conn = { type: 'custom', url: finalUrl.slice(0, 600), model: model || '', key, headers, bodyTemplate: bodyObj ? JSON.stringify(bodyObj) : '', deltaPath: '', textPath: '', method };
  const notes = [];
  if (bodyObj && !placed) notes.push('لم أجد مكان رسالة المستخدم في الجسم؛ ضع {{prompt}} يدويًا في القالب');
  if (!bodyObj && method !== 'GET') notes.push('لم أجد جسم الطلب');
  return { conn, notes, placed, host: (() => { try { return new URL(url.replace(/\{\{[^}]*\}\}/g, 'x')).host; } catch { return ''; } })() };
}

function parse(raw) {
  const blocks = splitBlocks(raw);
  const list = [];
  for (const b of blocks.slice(0, 12)) { try { const r = parseBlock(b); if (r) list.push(r); } catch { /* نتخطى الكتلة التالفة */ } }
  return list;
}

module.exports = { parse, parseBlock, looseJson, splitBlocks, normalizeScript };
