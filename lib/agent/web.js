// البحث والقراءة على الخادم
// جزء من agent.js (انظر agent.js لخريطة الأجزاء). لا حالة عامة مشتركة بين الأجزاء إلا عبر الاستيراد.
const K = require('../core.js');
const { searchCore } = require('../../api/search.js');
const { readCore } = require('../../api/read.js');
const { Stop } = require('./util.js');

/* ───────── البحث والقراءة على الخادم ───────── */
const YEAR = new Date().getFullYear();
const normUrl = (u) => { try { const x = new URL(u); x.hash = ''; ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'fbclid', 'gclid', 'ref'].forEach((k) => x.searchParams.delete(k)); return x.host.replace(/^www\./, '') + x.pathname.replace(/\/+$/, '') + x.search; } catch { return String(u); } };
const GOOD = /(?:wikipedia|github|stackoverflow|developer\.mozilla|docs\.|\.gov|\.edu|reuters|apnews|bbc|nature\.com|arxiv|who\.int|npmjs|pypi|w3\.org)/i;
const WEAK = /(?:pinterest|quora|facebook|instagram|tiktok|aliexpress|temu)\./i;
const withTimeout = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(() => r(null), ms))]);
async function doSearch(q, env, deep) {
  const q0 = String(q).replace(/\s+/g, ' ').trim().slice(0, 160);
  const kws = K.kwOf(q0);
  const short = kws.split(' ').filter(Boolean).slice(0, 5).join(' ');
  const fresh = /\b(?:latest|new|price|2025|2026|news|today|current|release)\b|أحدث|جديد|سعر|اليوم|الآن|حاليا|حاليًا|أخبار/i.test(q0);
  // صيغ متعددة تُجرى بالتوازي: الأصل، الكلمات المفتاحية، نسخة بالسنة للحديث، ونسخة قصيرة
  let vars = [...new Set([q0, kws, fresh && kws ? kws + ' ' + YEAR : '', deep && short && short !== kws ? short : ''].filter((x) => x && x.length >= 3))].slice(0, deep ? 4 : 2);
  const report = [], items = [], seen = new Set(), seenT = new Set();
  const run = async (list) => Promise.all(list.map((v) => searchCore(v).catch((e) => ({ results: [], report: [{ name: 'بحث', ok: false, error: e.message }] }))));
  let outs = await run(vars);
  if (env.sig.aborted) throw new Stop(env.cancelled ? 'cancel' : 'deadline');
  // نتائج شحيحة: إعادة محاولة بصيغة مبسّطة جدًا
  if (outs.reduce((n, o) => n + ((o.results || []).length), 0) < 3 && short && !vars.includes(short)) { outs = outs.concat(await run([short])); if (env.sig.aborted) throw new Stop(env.cancelled ? 'cancel' : 'deadline'); }
  for (const o of outs) {
    for (const r of o.report || []) { const x = report.find((y) => y.name === r.name); if (x) x.count = (x.count || 0) + (r.count || 0); else report.push({ ...r }); }
    for (const x of o.results || []) {
      if (!x.url) continue; const nu = normUrl(x.url), tk = String(x.title || '').toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 70);
      if (seen.has(nu) || (tk.length > 15 && seenT.has(tk))) continue; seen.add(nu); if (tk) seenT.add(tk);
      let host = ''; try { host = new URL(x.url).host.replace(/^www\./, ''); } catch { /* */ }
      items.push({ title: x.title || x.url, url: x.url, host, date: x.date || '', snippet: String(x.content || '').slice(0, 500), content: x.content || '', prov: x.prov, hits: 1, ...(x.instant ? { instant: true } : {}) });
    }
  }
  const qk = new Set(kws.split(' ').filter((w) => w.length > 2));
  const ranked = items.map((x) => {
    const hay = (x.title + ' ' + (x.snippet || '')).toLowerCase(); let sc = 0;
    qk.forEach((w) => { if (hay.includes(w)) sc += 2; if ((x.title || '').toLowerCase().includes(w)) sc += 1; });
    if ((x.snippet || '').length > 60) sc += 1;
    if (new RegExp('(?:' + YEAR + '|' + (YEAR - 1) + ')').test(x.date || '')) sc += fresh ? 3 : 1.5;
    if (GOOD.test(x.host || '')) sc += 1.5;
    if (WEAK.test(x.host || '')) sc -= 2;
    if (x.instant) sc += 100;
    return { x, sc };
  }).sort((a, b) => b.sc - a.sc);
  const cnt = {}, out = [];
  for (const r of ranked) { const h = r.x.host || '?'; cnt[h] = (cnt[h] || 0) + 1; if (cnt[h] <= 2) { out.push(r.x); if (out.length >= (deep ? 26 : 14)) break; } }
  // قراءة تلقائية لأفضل صفحتين (مهلة قصيرة): مقتطف حقيقي من الصفحة يرفع جودة الحكم قبل أن يطلب النموذج <read>
  if (deep) try {
    const top = out.filter((x) => !x.instant).slice(0, 2);
    await withTimeout(Promise.all(top.map(async (x) => { try { const r = await withTimeout(readCore(x.url, 1800), 6500); if (r && r.text && r.text.length > 200) { x.snippet = r.text.replace(/\s+/g, ' ').slice(0, 650); x.auto = true; } } catch { /* اختياري */ } })), 7000);
  } catch { /* اختياري */ }
  return { items: out, report };
}

/* قارئ Jina (r.jina.ai) احتياطي: خدمة مجانية تحوّل الصفحة إلى نص؛ لا نرسل لها عناوين محلية أو خاصة */
async function jinaRead(url, L) {
  try {
    const u = new URL(String(url));
    if (!/^https?:$/.test(u.protocol) || !/\./.test(u.hostname) || /^(?:\d{1,3}\.){3}\d{1,3}$/.test(u.hostname) || /(?:^|\.)(?:localhost|local|internal|lan)$/i.test(u.hostname) || u.username || u.password) return '';
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 12000);
    const r = await fetch('https://r.jina.ai/' + u.href, { signal: ctl.signal, headers: { Accept: 'text/plain', 'X-Return-Format': 'markdown' } });
    clearTimeout(t);
    if (!r.ok) return '';
    const txt = (await r.text()).replace(/\n{3,}/g, '\n\n').trim();
    return txt.length >= 200 ? txt.slice(0, L) : '';
  } catch { return ''; }
}
async function readSource(s, env, deep) {
  const L = deep ? 5000 : 6000;
  if (s.instant && s.content) return s.content;
  if (s.content && s.content.length >= 1500) return s.content.slice(0, L);
  const r = await readCore(s.url, L);
  if (r && r.text) return r.text;
  const j = await jinaRead(s.url, L); // احتياطي مجاني للصفحات التي تُبنى بالجافاسكربت أو تحجب القراءة المباشرة
  if (j) return j;
  if (s.content) return s.content.slice(0, L);
  if ((s.snippet || '').length > 80) return '(تعذّر فتح الصفحة كاملة؛ هذا ملخصها) ' + s.snippet;
  throw new Error((r && r.error) || 'صفحة فارغة');
}

module.exports = { doSearch, readSource };
