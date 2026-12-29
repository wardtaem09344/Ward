// متصفح سحابي حقيقي للوكيل عبر Browserbase (Chrome في السحابة يُقاد بـ CDP).
// المفتاح من متغير البيئة BROWSERBASE_API_KEY فقط — لا يُكتب في الكود ولا يُعاد في أي ناتج.
// كل استدعاء <browse> = جلسة جديدة تُعيد تنفيذ الخطوات السابقة (replay) ثم الجديدة، ثم تُغلق (لا تحتاج keepAlive ولا خطة مدفوعة).
'use strict';

const API = () => (process.env.BB_API_BASE || 'https://api.browserbase.com').replace(/\/+$/, '');
const KEY = () => process.env.BROWSERBASE_API_KEY || '';
const enabled = () => !!KEY() && (process.env.AGENT_BROWSER || 'on') !== 'off' && typeof WebSocket === 'function';

const redact = (s) => { let t = String(s == null ? '' : s); const k = KEY(); if (k) t = t.split(k).join('•••'); return t.replace(/bb_(?:live|test)_[A-Za-z0-9]+/g, '•••'); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function bb(path, body, method) {
  const r = await fetch(API() + path, { method: method || 'POST', headers: { 'Content-Type': 'application/json', 'X-BB-API-Key': KEY() }, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(25000) });
  const txt = await r.text(); let j = null; try { j = JSON.parse(txt); } catch { /* */ }
  if (!r.ok) {
    const m = (j && (j.message || j.error)) || txt.slice(0, 160);
    const e = new Error(r.status === 401 || r.status === 403 ? 'مفتاح Browserbase غير صالح أو بلا صلاحية' : r.status === 402 || r.status === 429 ? 'تجاوزت حصة Browserbase أو عدد الجلسات المتزامنة: ' + redact(m) : 'Browserbase ' + r.status + ': ' + redact(m));
    e.status = r.status; throw e;
  }
  return j;
}

// عميل CDP صغير فوق WebSocket العالمي (Node 22+)
class Cdp {
  constructor(url) { this.url = url; this.id = 0; this.pend = new Map(); this.ws = null; this.sid = ''; }
  open() {
    return new Promise((ok, no) => {
      const ws = new WebSocket(this.url); this.ws = ws; const t = setTimeout(() => no(new Error('انتهت مهلة الاتصال بالمتصفح')), 20000);
      ws.addEventListener('open', () => { clearTimeout(t); ok(); });
      ws.addEventListener('error', () => { clearTimeout(t); no(new Error('تعذّر الاتصال بالمتصفح السحابي')); });
      ws.addEventListener('close', () => { for (const [, p] of this.pend) p.no(new Error('أُغلق اتصال المتصفح')); this.pend.clear(); });
      ws.addEventListener('message', (ev) => {
        let m; try { m = JSON.parse(typeof ev.data === 'string' ? ev.data : String(ev.data)); } catch { return; }
        if (m.method && this.onEvent) { try { this.onEvent(m); } catch { /* */ } }
        if (m.id && this.pend.has(m.id)) { const p = this.pend.get(m.id); this.pend.delete(m.id); m.error ? p.no(new Error(m.error.message || 'CDP')) : p.ok(m.result || {}); }
      });
    });
  }
  send(method, params, useSid = true, ms = 30000) {
    return new Promise((ok, no) => {
      const id = ++this.id; const t = setTimeout(() => { this.pend.delete(id); no(new Error('انتهت مهلة ' + method)); }, ms);
      this.pend.set(id, { ok: (v) => { clearTimeout(t); ok(v); }, no: (e) => { clearTimeout(t); no(e); } });
      const msg = { id, method, params: params || {} }; if (useSid && this.sid) msg.sessionId = this.sid;
      try { this.ws.send(JSON.stringify(msg)); } catch (e) { clearTimeout(t); this.pend.delete(id); no(e); }
    });
  }
  async attach() {
    let { targetInfos } = await this.send('Target.getTargets', {}, false);
    let pg = (targetInfos || []).find((t) => t.type === 'page');
    if (!pg) { const r = await this.send('Target.createTarget', { url: 'about:blank' }, false); pg = { targetId: r.targetId }; }
    const r = await this.send('Target.attachToTarget', { targetId: pg.targetId, flatten: true }, false); this.sid = r.sessionId;
    await this.send('Page.enable'); await this.send('Runtime.enable');
    await this.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false }).catch(() => {});
  }
  close() { try { this.ws && this.ws.close(); } catch { /* */ } }
}

const ev = async (c, expr, retry = 1) => {
  try {
    const r = await c.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description || r.exceptionDetails.text || 'خطأ JS').slice(0, 200));
    return r.result ? r.result.value : undefined;
  } catch (e) { if (retry > 0 && /context|navigat|destroyed|Inspected target/i.test(e.message)) { await sleep(500); return ev(c, expr, retry - 1); } throw e; }
};

const waitLoad = async (c, ms = 20000) => {
  const t0 = Date.now(); await sleep(400);
  while (Date.now() - t0 < ms) { let s = ''; try { s = await ev(c, 'document.readyState', 0); } catch { s = ''; } if (s === 'complete') break; await sleep(250); }
  await sleep(700);
};

// تأشير العناصر التفاعلية المرئية برقم data-bbn
const INDEX_JS = `(()=>{const q='a[href],button,input:not([type=hidden]),select,textarea,summary,[role=button],[role=link],[role=tab],[role=checkbox],[role=menuitem],[role=option],[contenteditable=true],[onclick]';const out=[];let n=0;document.querySelectorAll('[data-bbn]').forEach(e=>e.removeAttribute('data-bbn'));
for(const e of document.querySelectorAll(q)){const r=e.getBoundingClientRect();if(r.width<2||r.height<2)continue;const cs=getComputedStyle(e);if(cs.visibility==='hidden'||cs.display==='none'||+cs.opacity===0)continue;if(e.disabled)continue;n++;e.setAttribute('data-bbn',n);
const tag=e.tagName.toLowerCase();const ty=(e.getAttribute('type')||'').toLowerCase();const lab=(e.getAttribute('aria-label')||e.innerText||e.value||e.placeholder||e.title||e.name||e.alt||'').replace(/\\s+/g,' ').trim().slice(0,70);
let k=tag==='a'?'رابط':tag==='button'||ty==='submit'||ty==='button'||e.getAttribute('role')==='button'?'زر':tag==='select'?'قائمة':tag==='textarea'?'حقل نص':tag==='input'?(ty==='checkbox'?'خانة':ty==='radio'?'اختيار':'حقل '+(ty||'text')):'عنصر';
let x='';if(tag==='a'){try{const u=new URL(e.href);x=' → '+u.host+u.pathname.slice(0,40)}catch{}}if(tag==='input'&&e.value&&ty!=='password')x+=' = '+String(e.value).slice(0,30);
out.push('['+n+'] '+k+(lab?' «'+lab+'»':'')+x);if(n>=70)break}
return out})()`;

const SNAP_JS = (lim) => `(()=>({url:location.href,title:document.title,text:(document.body?document.body.innerText:'').replace(/\\n{3,}/g,'\\n\\n').trim().slice(0,${lim}),h:document.documentElement.scrollHeight,y:Math.round(scrollY)}))()`;

const rectOf = (sel) => `(()=>{const e=${sel};if(!e)return null;e.scrollIntoView({block:'center',inline:'center'});const r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,tag:e.tagName.toLowerCase()}})()`;
const byText = (t) => `(()=>{const t=${JSON.stringify(String(t).toLowerCase())};const q='a,button,input:not([type=hidden]),textarea,select,[role=button],[role=link],[role=tab],[role=menuitem],label,summary,option,li,span,div,h1,h2,h3,h4,p';const vis=e=>{const r=e.getBoundingClientRect();return r.width>1&&r.height>1};const L=e=>(e.getAttribute('aria-label')||e.innerText||e.value||e.placeholder||e.title||'').replace(/\\s+/g,' ').trim().toLowerCase();
const all=[...document.querySelectorAll(q)].filter(vis);let m=all.find(e=>L(e)===t)||all.filter(e=>L(e).includes(t)&&e.children.length<4).sort((a,b)=>L(a).length-L(b).length)[0]||all.filter(e=>L(e).includes(t)).sort((a,b)=>L(a).length-L(b).length)[0];if(m&&m.tagName==='LABEL'&&m.control)m=m.control;return m||null})()`;

const targetExpr = (tg) => {
  if (/^\d+$/.test(tg)) return `document.querySelector('[data-bbn="${tg}"]')`;
  if (/^css=/i.test(tg)) return `document.querySelector(${JSON.stringify(tg.slice(4))})`;
  return byText(tg);
};

async function locate(c, tg) {
  if (/^\d+$/.test(tg) && !(await ev(c, `!!document.querySelector('[data-bbn="${tg}"]')`))) await ev(c, INDEX_JS);
  const r = await ev(c, rectOf(targetExpr(tg)));
  if (!r) throw new Error('لم أجد العنصر «' + tg + '» في الصفحة الحالية');
  return r;
}
const mouse = async (c, x, y) => { await c.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }); await c.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 }); await c.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 }); };

const KEYS = { enter: ['Enter', 'Enter', 13, '\r'], tab: ['Tab', 'Tab', 9], escape: ['Escape', 'Escape', 27], esc: ['Escape', 'Escape', 27], backspace: ['Backspace', 'Backspace', 8], arrowdown: ['ArrowDown', 'ArrowDown', 40], arrowup: ['ArrowUp', 'ArrowUp', 38], arrowleft: ['ArrowLeft', 'ArrowLeft', 37], arrowright: ['ArrowRight', 'ArrowRight', 39], space: [' ', 'Space', 32, ' '], pagedown: ['PageDown', 'PageDown', 34], end: ['End', 'End', 35], home: ['Home', 'Home', 36] };

function tokens(line) { const out = [], re = /"([^"]*)"|'([^']*)'|(\S+)/g; let m; while ((m = re.exec(line))) out.push({ s: m[1] !== undefined ? m[1] : m[2] !== undefined ? m[2] : m[3], q: m[3] === undefined }); return out; }
const normUrl = (u) => { u = String(u || '').trim(); if (!/^[a-z][a-z0-9+.-]*:/i.test(u)) u = 'https://' + u; if (!/^https?:\/\//i.test(u)) throw new Error('يُسمح بروابط http/https فقط'); return u; };

// ينفّذ خطوة واحدة؛ يعيد true إن كانت «تغيّر حالة الصفحة» (تُخزَّن لإعادة التشغيل)
async function step(c, line, ctx) {
  const tk = tokens(line); if (!tk.length) return false;
  const cmd = tk[0].s.toLowerCase(), a = tk.slice(1);
  switch (cmd) {
    case 'goto': case 'open': case 'go': {
      const r = await c.send('Page.navigate', { url: normUrl(a[0] && a[0].s) }); if (r.errorText) throw new Error('تعذّر فتح الرابط: ' + r.errorText); await waitLoad(c); return true;
    }
    case 'click': {
      if (!a.length) throw new Error('click يحتاج هدفًا'); const tg = a.length === 1 ? a[0].s : a.map((x) => x.s).join(' ');
      const r = await locate(c, tg); await mouse(c, r.x, r.y); await waitLoad(c, 12000); return true;
    }
    case 'type': case 'fill': {
      if (!a.length) throw new Error('type يحتاج نصًا'); let tg = '', val = '';
      if (a.length === 1) val = a[0].s; else { tg = a[0].s; val = a.slice(1).map((x) => x.s).join(' '); }
      if (tg) { const r = await locate(c, tg); await mouse(c, r.x, r.y); await ev(c, `(()=>{const e=document.activeElement;if(e&&(e.select))e.select();else if(e&&e.isContentEditable){document.execCommand('selectAll')}})()`); }
      await c.send('Input.insertText', { text: String(val).slice(0, 2000) }); await sleep(250); return true;
    }
    case 'press': case 'key': {
      const k = KEYS[String(a[0] && a[0].s || '').toLowerCase()]; if (!k) throw new Error('مفتاح غير معروف (Enter, Tab, Escape, Backspace, ArrowDown, ArrowUp, Space, PageDown)');
      const base = { key: k[0], code: k[1], windowsVirtualKeyCode: k[2], nativeVirtualKeyCode: k[2] };
      await c.send('Input.dispatchKeyEvent', { type: k[3] ? 'keyDown' : 'rawKeyDown', ...base, ...(k[3] ? { text: k[3] } : {}) }); await c.send('Input.dispatchKeyEvent', { type: 'keyUp', ...base }); await waitLoad(c, 8000); return true;
    }
    case 'scroll': {
      const w = String(a[0] && a[0].s || 'down').toLowerCase(); const px = /^-?\d+$/.test(w) ? +w : w === 'up' ? -700 : w === 'top' ? -1e6 : w === 'bottom' ? 1e6 : 700;
      await ev(c, `window.scrollBy(0,${px});1`); await sleep(400); return true;
    }
    case 'back': { const h = await c.send('Page.getNavigationHistory'); if (h.currentIndex > 0) { await c.send('Page.navigateToHistoryEntry', { entryId: h.entries[h.currentIndex - 1].id }); await waitLoad(c); } return true; }
    case 'wait': { const s = Math.min(15, Math.max(0.5, +(a[0] && a[0].s) || 2)); await sleep(s * 1000); return false; }
    case 'waitfor': { const t = a.map((x) => x.s).join(' '); const t0 = Date.now(); for (;;) { if (await ev(c, `document.body&&document.body.innerText.toLowerCase().includes(${JSON.stringify(t.toLowerCase())})`)) break; if (Date.now() - t0 > 15000) throw new Error('لم يظهر النص «' + t + '» خلال 15 ثانية'); await sleep(500); } return false; }
    case 'eval': { const code = line.replace(/^\s*eval\s+/i, '').slice(0, 3000); const v = await ev(c, `(async()=>{return (${code})})()`); ctx.evals.push(typeof v === 'string' ? v : JSON.stringify(v)); return false; }
    case 'text': case 'read': ctx.big = true; return false;
    case 'shot': return false;
    default: throw new Error('أمر غير معروف «' + cmd + '» — المتاح: goto, click, type, press, scroll, back, wait, waitfor, eval, text');
  }
}

const REPLAYABLE = /^\s*(goto|open|go|click|type|fill|press|key|scroll|back)\b/i;

// opts: { prior: [سطور سابقة], lines: [سطور جديدة] } → { out, ok, sessionId, url, done: [سطور ناجحة قابلة للإعادة] }
async function run(opts) {
  if (!enabled()) throw new Error('المتصفح السحابي غير مفعّل (BROWSERBASE_API_KEY)');
  const prior = (opts.prior || []).slice(-30), lines = (opts.lines || []).slice(0, 25);
  let sess = null, c = null, fin = false; const log = [], done = [], ctx = { evals: [], big: false }; let ok = true;
  try {
    sess = await bb('/v1/sessions', { timeout: 300, browserSettings: { viewport: { width: 1280, height: 800 }, blockAds: true } });
    if (!sess || !sess.connectUrl) throw new Error('لم تُنشأ جلسة المتصفح');
    c = new Cdp(sess.connectUrl); await c.open(); await c.attach();
    if (opts.onSession) { try { opts.onSession({ id: sess.id, live: '' }); liveUrl(sess.id).then((u) => { if (u && !fin) opts.onSession({ id: sess.id, live: u }); }); } catch { /* */ } }
    for (const l of prior) { try { await step(c, l, { evals: [], big: false }); } catch { /* إعادة التشغيل تتجاوز الأخطاء */ } }
    for (const l of lines) {
      try { const mut = await step(c, l, ctx); log.push('✓ ' + l.trim().slice(0, 110)); if (mut && REPLAYABLE.test(l)) done.push(l.trim()); }
      catch (e) { log.push('✗ ' + l.trim().slice(0, 110) + ' — ' + redact(e.message)); ok = false; break; }
    }
    let snap = null, els = [];
    try { await ev(c, 'window.scrollTo(window.scrollX,window.scrollY);1'); els = await ev(c, INDEX_JS) || []; snap = await ev(c, SNAP_JS(ctx.big ? 14000 : 5000)); } catch (e) { log.push('⚠ تعذّرت قراءة الصفحة: ' + redact(e.message)); }
    let shot = '';
    try { const r = await c.send('Page.captureScreenshot', { format: 'jpeg', quality: 45, clip: { x: 0, y: 0, width: 1280, height: 800, scale: 0.55 } }, true, 8000); if (r.data && r.data.length < 90000) shot = 'data:image/jpeg;base64,' + r.data; } catch { /* */ }
    const parts = [log.join('\n')];
    if (ctx.evals.length) parts.push('[نتيجة eval]\n' + ctx.evals.map((x) => String(x).slice(0, 3000)).join('\n---\n'));
    if (snap) {
      parts.push(`[الصفحة الحالية]\nالعنوان: ${snap.title || '(بلا عنوان)'}\nالرابط: ${snap.url}\nالتمرير: ${snap.y}/${snap.h}px`);
      parts.push('[نص الصفحة]\n' + (snap.text || '(فارغة)')); if (els.length) parts.push('[العناصر التفاعلية — استعمل رقمها في click/type]\n' + els.join('\n'));
    }
    return { out: redact(parts.join('\n\n')), ok, sessionId: sess.id, url: snap && snap.url || '', done, shot };
  } finally {
    fin = true;
    if (c) c.close();
    if (sess && sess.id) bb('/v1/sessions/' + encodeURIComponent(sess.id), { status: 'REQUEST_RELEASE' }).catch(() => {});
  }
}


// ───────── لقطة شاشة لصفحة/ملف + تقرير نصي عن التخطيط (للنماذج التي لا ترى الصور) ─────────
function LAYOUT_FN() {
  const vw = innerWidth, vh = innerHeight, de = document.documentElement, bd = document.body;
  const sw = Math.max(de.scrollWidth, bd ? bd.scrollWidth : 0), sh = Math.max(de.scrollHeight, bd ? bd.scrollHeight : 0);
  const lab = (e) => { let s = e.tagName.toLowerCase(); if (e.id) s += '#' + e.id; else if (e.classList && e.classList.length) s += '.' + [...e.classList].slice(0, 2).join('.'); return s; };
  const vis = (e) => { const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return null; const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) return null; return r; };
  const issues = [], add = (t) => { if (issues.length < 26 && !issues.includes(t)) issues.push(t); };
  const parse = (c) => { const m = /rgba?\(([^)]+)\)/.exec(c || ''); if (!m) return null; const v = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return { r: v[0], g: v[1], b: v[2], a: v.length > 3 ? v[3] : 1 }; };
  const lum = (c) => { const f = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const bgOf = (e) => { for (let n = e; n && n.nodeType === 1; n = n.parentElement) { const cs = getComputedStyle(n); if (cs.backgroundImage && cs.backgroundImage !== 'none') return null; const c = parse(cs.backgroundColor); if (c && c.a > 0.6) return c; } return { r: 255, g: 255, b: 255, a: 1 }; };
  const hex = (c) => c ? '#' + [c.r, c.g, c.b].map((x) => Math.round(x).toString(16).padStart(2, '0')).join('') : '?';
  if (!document.querySelector('meta[name=viewport]')) add('لا يوجد <meta name="viewport"> (سيظهر الموقع على الجوال بحجم سطح المكتب المصغّر)');
  if (sw > vw + 2) add('تمرير أفقي: عرض المحتوى ' + sw + 'px أكبر من عرض الشاشة ' + vw + 'px');
  const all = [...document.querySelectorAll('body *')].slice(0, 1600);
  let over = 0, clip = 0, lowc = 0, tiny = 0, small = 0, noalt = 0;
  const inter = [];
  for (const e of all) {
    const r = vis(e); if (!r) continue; const cs = getComputedStyle(e), tag = e.tagName;
    if (tag === 'SCRIPT' || tag === 'STYLE') continue;
    if (cs.position !== 'fixed' && r.right > vw + 4 && over < 5) { over++; add('عنصر يتجاوز الحافة اليمنى للشاشة: ' + lab(e) + ' (حتى ' + Math.round(r.right) + 'px)'); }
    if (cs.position !== 'fixed' && r.left < -4 && over < 7) { over++; add('عنصر يخرج من الحافة اليسرى: ' + lab(e)); }
    if ((cs.overflow === 'hidden' || cs.overflowX === 'hidden') && e.scrollWidth > e.clientWidth + 3 && e.clientWidth > 0 && /\S/.test(e.innerText || '') && clip < 4) { clip++; add('نص مقصوص أفقيًا داخل ' + lab(e)); }
    if (tag === 'IMG') { if (e.complete && !e.naturalWidth) add('صورة لم تُحمَّل: ' + String(e.getAttribute('src') || '').slice(0, 60)); if (!e.hasAttribute('alt')) noalt++; }
    const own = [...e.childNodes].filter((n) => n.nodeType === 3 && /\S/.test(n.textContent)).map((n) => n.textContent.trim()).join(' ');
    if (own.length >= 2) {
      const fs = parseFloat(cs.fontSize); if (fs < 11) tiny++;
      if (lowc < 8) { const fg = parse(cs.color), bg = bgOf(e); if (fg && bg && fg.a > 0.5) { const l1 = lum(fg), l2 = lum(bg), ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); const big = fs >= 24 || (fs >= 18.6 && +cs.fontWeight >= 700); if (ratio < (big ? 3 : 4.5)) { lowc++; add('تباين منخفض ' + ratio.toFixed(1) + ':1 في «' + own.slice(0, 28) + '» (' + hex(fg) + ' على ' + hex(bg) + ')'); } } }
    }
    if (/^(A|BUTTON|INPUT|SELECT|TEXTAREA)$/.test(tag) && inter.length < 90) { inter.push({ e, r }); if (vw <= 480 && (r.width < 28 || r.height < 28)) small++; }
  }
  for (let i = 0; i < inter.length; i++) for (let j = i + 1; j < inter.length; j++) {
    const a = inter[i], b = inter[j]; if (a.e.contains(b.e) || b.e.contains(a.e)) continue;
    const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
    if (w > 4 && h > 4 && w * h > 0.3 * Math.min(a.r.width * a.r.height, b.r.width * b.r.height)) add('تداخل بين ' + lab(a.e) + ' و' + lab(b.e));
  }
  if (small) add(small + ' من الأزرار/الروابط أصغر من 28px (صعبة اللمس على الجوال)');
  if (tiny) add(tiny + ' عنصرًا نصه أصغر من 11px');
  if (noalt) add(noalt + ' صورة بلا alt');
  const root = bd && bd.children.length === 1 && bd.children[0].children.length > 1 ? bd.children[0] : bd;
  const regions = [];
  for (const e of root ? [...root.children] : []) {
    if (regions.length >= 14) break; if (/^(SCRIPT|STYLE|LINK|META|NOSCRIPT|TEMPLATE)$/.test(e.tagName)) continue;
    const r = vis(e); if (!r) continue; const cs = getComputedStyle(e), bg = parse(cs.backgroundColor);
    regions.push(lab(e) + ' — x' + Math.round(r.left) + ' y' + Math.round(r.top + scrollY) + ' ' + Math.round(r.width) + '×' + Math.round(r.height) + (bg && bg.a > 0.2 ? ' خلفية ' + hex(bg) : '') + ((e.innerText || '').trim() ? ' «' + e.innerText.replace(/\s+/g, ' ').trim().slice(0, 46) + '»' : ''));
  }
  const heads = [...document.querySelectorAll('h1,h2,h3')].filter((e) => vis(e)).slice(0, 8).map((e) => e.tagName.toLowerCase() + ': ' + e.innerText.replace(/\s+/g, ' ').trim().slice(0, 50));
  const btns = [...document.querySelectorAll('button,a[href],input[type=submit]')].filter((e) => vis(e)).slice(0, 10).map((e) => (e.innerText || e.value || e.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 28)).filter(Boolean);
  const fold = []; for (const e of all) { if (fold.length >= 8) break; const r = vis(e); if (!r || r.top > vh || r.top < 0) continue; const own = [...e.childNodes].filter((n) => n.nodeType === 3 && /\S/.test(n.textContent)).map((n) => n.textContent.trim()).join(' '); if (own.length > 2) fold.push(own.slice(0, 40)); }
  const bcs = bd ? getComputedStyle(bd) : null;
  return { vw, vh, sw, sh, title: document.title || '', lang: de.lang || '', dir: de.dir || (bcs && bcs.direction) || '', font: bcs ? bcs.fontFamily.slice(0, 50) + ' ' + bcs.fontSize : '', bg: bcs ? hex(parse(bcs.backgroundColor)) : '', fg: bcs ? hex(parse(bcs.color)) : '', imgs: document.images.length, issues, regions, heads, btns, fold, text: bd ? (bd.innerText || '').length : 0 };
}

const clampN = (v, lo, hi, d) => { const n = parseInt(v, 10); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };

// opts: { html | url, width, height, full, onSession } → { ok, shot, report, w, h, docH, errors }
async function shoot(opts) {
  if (!enabled()) throw new Error('المتصفح السحابي غير مفعّل (BROWSERBASE_API_KEY)');
  const W = clampN(opts.width, 280, 1920, 1280), mobile = W <= 520, H = clampN(opts.height, 320, 2400, mobile ? 844 : 800);
  let sess = null, c = null, fin = false; const errs = [];
  try {
    sess = await bb('/v1/sessions', { timeout: 180, browserSettings: { viewport: { width: W, height: H }, blockAds: true } });
    if (!sess || !sess.connectUrl) throw new Error('لم تُنشأ جلسة المتصفح');
    c = new Cdp(sess.connectUrl);
    c.onEvent = (m) => {
      const p = m.params || {};
      if (m.method === 'Runtime.exceptionThrown') errs.push('خطأ JS: ' + String(p.exceptionDetails && (p.exceptionDetails.exception && p.exceptionDetails.exception.description || p.exceptionDetails.text) || '').split('\n')[0].slice(0, 160));
      else if (m.method === 'Runtime.consoleAPICalled' && p.type === 'error') errs.push('console.error: ' + (p.args || []).map((x) => x.value || x.description || '').join(' ').slice(0, 160));
      else if (m.method === 'Network.loadingFailed' && !p.canceled) errs.push('فشل تحميل مورد: ' + String(p.errorText || '').slice(0, 60) + (p.blockedReason ? ' (' + p.blockedReason + ')' : ''));
      else if (m.method === 'Log.entryAdded' && p.entry && p.entry.level === 'error') errs.push('سجل: ' + String(p.entry.text || '').slice(0, 140) + (p.entry.url ? ' ' + String(p.entry.url).slice(0, 80) : ''));
    };
    await c.open(); await c.attach();
    await c.send('Network.enable').catch(() => {}); await c.send('Log.enable').catch(() => {});
    await c.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile }).catch(() => {});
    if (opts.onSession) { try { opts.onSession({ id: sess.id }); } catch { /* */ } }
    if (opts.html != null) {
      await c.send('Page.navigate', { url: 'about:blank' }); await sleep(300);
      const ft = await c.send('Page.getFrameTree'); const fid = ft && ft.frameTree && ft.frameTree.frame && ft.frameTree.frame.id;
      await c.send('Page.setDocumentContent', { frameId: fid, html: String(opts.html) });
      await waitLoad(c, 12000);
    } else {
      const nv = await c.send('Page.navigate', { url: String(opts.url) });
      if (nv && nv.errorText) throw new Error('تعذّر فتح الرابط: ' + nv.errorText);
      await waitLoad(c, 20000);
    }
    await sleep(500);
    const L = (await ev(c, '(' + LAYOUT_FN.toString() + ')()')) || {};
    // لقطة موجّهة: ضغط عنصر → تمرير → عنصر محدد؛ يختار النموذج بنفسه ما يريد تصويره
    const note = []; let target = null, sy = 0;
    const esc = (x) => JSON.stringify(String(x)), evs = (e) => ev(c, e).catch(() => null);
    if (opts.click) {
      const ok = await evs(`(function(s){try{const e=document.querySelector(s);if(!e)return 0;e.scrollIntoView({block:'center'});e.click();return 1}catch(x){return 0}})(${esc(opts.click)})`);
      note.push(ok ? `بعد الضغط على «${opts.click}»` : `⚠ لم أجد عنصر الضغط «${opts.click}»`);
      await sleep(clampN(opts.wait, 0, 4000, 700));
    } else if (opts.wait) await sleep(clampN(opts.wait, 0, 4000, 0));
    if (opts.selector) {
      target = await evs(`(function(s){try{const e=document.querySelector(s);if(!e)return null;e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return{x:r.left+scrollX,y:r.top+scrollY,w:r.width,h:r.height}}catch(x){return null}})(${esc(opts.selector)})`);
      note.push(target ? `العنصر «${opts.selector}»` : `⚠ لم أجد العنصر «${opts.selector}» فصوّرت الشاشة الحالية`);
      await sleep(250);
    } else if (opts.scroll) {
      const sc = String(opts.scroll).toLowerCase();
      sy = await evs(`(function(v){const m=Math.max(0,document.documentElement.scrollHeight-innerHeight);let y=v==='bottom'||v==='end'?m:v==='middle'||v==='mid'?m/2:v==='top'?0:parseInt(v,10)||0;y=Math.min(m,Math.max(0,y));scrollTo(0,y);return Math.round(scrollY)})(${esc(sc)})`) || 0;
      note.push(`التمرير إلى ${sy}px`); await sleep(350);
    }
    if (!target && !opts.scroll) sy = 0;
    const docH = Math.max(L.sh || H, H), cap = Math.min(docH, 4200);
    const full = !!opts.full && docH > H + 40 && !target;

    let shot = '';
    for (const [sc, q] of (W > 700 ? [[0.75, 62], [0.6, 55], [0.5, 45], [0.4, 40]] : [[1, 62], [0.85, 55], [0.7, 45], [0.55, 40]])) {
      const pad = 12, cx = target ? Math.max(0, target.x - pad) : 0, cy = target ? Math.max(0, target.y - pad) : sy;
      const clip = target ? { x: cx, y: cy, width: Math.min(W - cx, Math.max(40, target.w + pad * 2)), height: Math.min(1600, Math.max(40, target.h + pad * 2)), scale: sc } : { x: 0, y: cy, width: W, height: full ? cap : H, scale: sc };
      const r = await c.send('Page.captureScreenshot', { format: 'jpeg', quality: q, clip, captureBeyondViewport: full || !!target || sy > 0 }, true, 15000);
      if (r.data) { shot = 'data:image/jpeg;base64,' + r.data; if (shot.length <= 150000) break; }
    }
    if (shot.length > 190000) shot = '';
    const uniq = [...new Set(errs)].slice(0, 8);
    const lines = [(note.length ? '[' + note.join(' ← ') + ']\n' : '') + `لقطة ${W}×${H}${full ? ' (الصفحة كاملة حتى ' + cap + 'px)' : ''}${mobile ? ' [جوال]' : ''} — العنوان: ${L.title || '(بلا عنوان)'} · الخط: ${L.font || '?'} · الخلفية ${L.bg || '?'} والنص ${L.fg || '?'} · lang=${L.lang || '-'} dir=${L.dir || '-'}`,
      `الأبعاد: محتوى الصفحة ${L.sw || W}×${docH}px مقابل نافذة ${W}×${H}px؛ صور: ${L.imgs || 0}؛ طول النص: ${L.text || 0} حرفًا`];
    if (!L.text && !(L.regions || []).length) lines.push('⚠ الصفحة تبدو فارغة (لا نص ولا أقسام مرئية).');
    if ((L.regions || []).length) lines.push('أقسام الصفحة (من الأعلى إلى الأسفل):\n- ' + L.regions.join('\n- '));
    if ((L.heads || []).length) lines.push('العناوين: ' + L.heads.join(' | '));
    if ((L.btns || []).length) lines.push('أزرار/روابط ظاهرة: ' + L.btns.join(' | '));
    if ((L.fold || []).length) lines.push('أول ما يظهر دون تمرير: ' + L.fold.join(' / '));
    lines.push((L.issues || []).length ? 'ملاحظات تخطيط (' + L.issues.length + '):\n- ' + L.issues.join('\n- ') : 'ملاحظات تخطيط: لا تمرير أفقي ولا تداخل ولا نص مقصوص ولا تباين ضعيف مكتشف آليًا.');
    lines.push(uniq.length ? 'أخطاء المتصفح:\n- ' + uniq.join('\n- ') : 'أخطاء المتصفح: لا شيء.');
    return { ok: true, shot, report: redact(lines.join('\n')), w: target ? Math.round(target.w + 24) : W, h: target ? Math.round(target.h + 24) : (full ? cap : H), docH, issues: (L.issues || []).length + uniq.length, errors: uniq, title: L.title || '' };
  } finally {
    fin = true; void fin;
    if (c) c.close();
    if (sess && sess.id) bb('/v1/sessions/' + encodeURIComponent(sess.id), { status: 'REQUEST_RELEASE' }).catch(() => {});
  }
}

// رابط العرض المباشر (للتضمين داخل التطبيق). يُقبل فقط إن كان على نطاق browserbase.com
async function liveUrl(id) {
  try { const j = await bb('/v1/sessions/' + encodeURIComponent(id) + '/debug', undefined, 'GET'); const u = j && (j.debuggerFullscreenUrl || j.debuggerUrl) || ''; return /^https:\/\/www\.browserbase\.com\//.test(u) ? u : ''; } catch { return ''; }
}
const sessionLink = (id) => 'https://www.browserbase.com/sessions/' + id;

module.exports = { enabled, run, shoot, sessionLink, liveUrl, tokens, redact };
