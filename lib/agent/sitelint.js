// فحص ثابت لجودة المواقع قبل التسليم (بلا متصفح): روابط محلية مكسورة، إيموجي بدل أيقونات، علامة العرض، نصوص تجريبية…
// دالة نقية: lint({ names: () => string[], read: (n) => string }) → { issues: string[], files: number }
const PATH = require('path').posix;
const vm = require('vm');

const EMO = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F000}-\u{1F2FF}]/gu;
const isLocal = (u) => u && !/^(?:[a-z][a-z0-9+.-]*:|\/\/|#|\?)/i.test(u) && !/^\{\{|^<%|^\$\{/.test(u);


// فحص صياغة JavaScript (تجميع فقط بلا تنفيذ): يلتقط الأقواس الناقصة والفواصل والكلمات المحجوزة قبل أن يراها المستخدم
function jsSyntax(code, isModule) {
  let src = String(code || '');
  if (!src.trim() || /\{\{|<%/.test(src)) return null;
  if (isModule || /^\s*(?:import|export)\b/m.test(src)) {
    src = src.replace(/^\s*import\s+(?:[\w*{}\s,$]+?\s+from\s+)?['"][^'"]+['"]\s*(?:assert\s*\{[^}]*\})?;?/gm, '')
      .replace(/^\s*export\s+default\s+/gm, 'var __d=').replace(/^\s*export\s*\{[^}]*\}\s*(?:from\s*['"][^'"]+['"])?;?/gm, '')
      .replace(/^\s*export\s+(?=(?:const|let|var|function|class|async)\b)/gm, '');
  }
  try { new vm.Script('(async()=>{' + src + '\n})', { filename: 'x.js' }); return null; }
  catch (e) {
    const m = /x\.js:(\d+)/.exec(String(e.stack || '')), ln = m ? Math.max(1, +m[1]) : 0;
    return `${String(e.message || e).slice(0, 90)}${ln ? ` (السطر ${ln} من السكربت)` : ''}`;
  }
}
// دوال تُستدعى من onclick="..." ولا تعريف لها في أي سكربت: خطأ شائع يعطّل الأزرار بصمت
function undefinedHandlers(html, scripts) {
  const all = scripts.join('\n'), out = new Set();
  const re = /\bon(?:click|change|input|submit|keydown|keyup|pointerdown|touchstart|load)\s*=\s*"([^"]+)"/gi;
  let m;
  while ((m = re.exec(html)) && out.size < 4) {
    const f = /^\s*(?:return\s+)?([A-Za-z_$][\w$]*)\s*\(/.exec(m[1]);
    if (!f) continue;
    const n = f[1];
    if (/^(?:alert|confirm|prompt|open|close|print|setTimeout|history|location|document|window|event|this|if|return|console|navigator|Math|JSON|parseInt|parseFloat|fetch)$/.test(n)) continue;
    if (!new RegExp(`(?:function\\s+${n}\\b|\\b(?:const|let|var)\\s+${n}\\b|[\\s,;({]${n}\\s*=[^=]|window\\.${n}\\s*=|\\b${n}\\s*:\\s*(?:async\\s*)?(?:function|\\())`).test(all)) out.add(n);
  }
  return [...out];
}

function lint(vfs) {
  const names = vfs.names(), set = new Set(names.map((n) => n.replace(/^\.?\//, '').toLowerCase()));
  const pages = names.filter((n) => /\.html?$/i.test(n));
  const issues = [];
  const localJs = names.filter((x) => /\.m?js$/i.test(x)).slice(0, 12).map((x) => String(vfs.read(x) || '').slice(0, 300000)); // دوال onclick قد تكون معرّفة في ملف js منفصل
  for (const n of pages.slice(0, 12)) {
    const c = String(vfs.read(n) || ''), nm = n.replace(/^\.?\//, '');
    if (c.length < 200) continue;
    const body = c.replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, ' ');
    const add = (t) => { if (issues.length < 14) issues.push(`${nm}: ${t}`); };
    if (!/<meta[^>]+name=["']?viewport["']?/i.test(c)) add('ينقص <meta name="viewport" content="width=device-width, initial-scale=1"> فلا تتجاوب الصفحة على الجوال');
    if (!/<title>\s*\S/i.test(c)) add('ينقص <title> واضح');
    if (!/<html[^>]*\blang=/i.test(c)) add('ينقص lang على وسم <html> (مثل lang="ar" dir="rtl" للعربية)');
    // روابط الملفات المحلية (صور، أنماط، سكربتات، صفحات) يجب أن تشير إلى ملفات موجودة
    const dir = PATH.dirname(nm), missing = new Set();
    const re = /\b(?:src|href|poster)\s*=\s*["']([^"'#]+?)(?:[?#][^"']*)?["']/gi;
    let m;
    while ((m = re.exec(body.replace(/<a\b[^>]*\bhref\s*=\s*["']mailto:[^"']*["']/gi, ''))) && missing.size < 6) {
      const u = m[1].trim();
      if (!isLocal(u)) continue;
      const p = PATH.normalize(u.startsWith('/') ? u.slice(1) : PATH.join(dir, u)).replace(/^\.\//, '').toLowerCase();
      if (!set.has(p) && !names.some((x) => x.toLowerCase().endsWith('/' + p))) missing.add(u);
    }
    if (missing.size) add(`روابط لملفات غير موجودة في المشروع: ${[...missing].join('، ')} — أنشئها أو صحّح المسار أو استخدم رابطًا حقيقيًا`);
    const emo = (body.match(EMO) || []).length;
    if (emo >= 4) add(`يستخدم ${emo} إيموجي كأيقونات؛ استبدلها بأيقونات SVG مضمّنة (stroke بسيطة) وصور حقيقية`);
    if (/lorem ipsum|dolor sit amet|نص تجريبي|محتوى تجريبي|سيتم إضافة|coming soon/i.test(body)) add('فيه نص تجريبي/وهمي (Lorem ipsum أو ما شابه)؛ اكتب محتوى حقيقيًا مناسبًا للموضوع');
    if (/placehold\.co|via\.placeholder|placeholder\.com|dummyimage|picsum\.photos\/\d+\/\d+\?grayscale/i.test(c)) add('صور وهمية رمادية؛ استخدم صورًا حقيقية مناسبة (مثل Unsplash عبر رابط مباشر) أو SVG مصمَّم');
    const dead = (body.match(/<a\b[^>]*\bhref\s*=\s*["']#["']/gi) || []).length;
    if (dead >= 4) add(`${dead} روابط href="#" ميتة؛ اربطها بأقسام الصفحة (#id) أو صفحات حقيقية`);
    const imgs = body.match(/<img\b[^>]*>/gi) || [], noAlt = imgs.filter((t) => !/\balt\s*=/i.test(t)).length;
    if (imgs.length && noAlt) add(`${noAlt} صور بلا alt`);
    // ثلاثي الأبعاد (Three.js)
    if (/from\s+['"]three['"]|three(?:\.module)?(?:\.min)?\.js|\bTHREE\./.test(c)) {
      if (/from\s+['"]three(?:\/[^'"]*)?['"]/.test(c) && !/type\s*=\s*["']importmap["']/i.test(c)) add('استيراد three بلا <script type="importmap"> يربط "three" برابط CDN مثبّت؛ سيفشل في المتصفح');
      if (/\/npm\/three\/(?!@)|unpkg\.com\/three\/|three@(?:latest|\^|~|\*)/i.test(c)) add('رابط Three.js بلا إصدار مثبّت؛ استخدم three@0.160.0 صريحًا');
      if (!/resize/i.test(c)) add('مشهد 3D بلا معالجة resize (aspect/setSize) فيتشوّه على الجوال');
      if (!/setAnimationLoop|requestAnimationFrame/.test(c)) add('مشهد 3D بلا حلقة رسم (setAnimationLoop أو requestAnimationFrame)');
      if (!/setPixelRatio/.test(c)) add('ينقص renderer.setPixelRatio(Math.min(devicePixelRatio, 2)) لوضوح الشاشات الحادة بلا ثقل');
    }
    // لعبة HTML: حلقة رسم + حالة لعب
    if (/requestAnimationFrame|setAnimationLoop/.test(c) && /\bscore\b|\blives\b|game\s*_?over|gameover|النقاط|النتيجة|انتهت اللعبة|keydown|keyup/i.test(c)) {
      if (!/touchstart|touchmove|touchend|pointerdown|pointermove|pointerup|ontouch/i.test(c)) add('لعبة بلا تحكم باللمس؛ أضف أزرارًا على الشاشة أو مناطق لمس (pointer events) كي تُلعب على الجوال');
      if (!/restart|reset[A-Za-z]*\s*\(|play\s*again|إعادة|العب مجددًا|مرة أخرى/i.test(c)) add('لعبة بلا إعادة تشغيل بعد النهاية (reset/restart)');
      if (!/start|ابدأ|ابدا|play|menu|قائمة/i.test(body)) add('لعبة بلا شاشة بداية/قائمة وتلميح تحكم على الشاشة');
      if (!/\bdt\b|delta|elapsed|timestamp|performance\.now|getDelta|Clock\b/i.test(c)) add('حركة اللعبة غير مرتبطة بالزمن (dt)؛ ستختلف سرعتها بين الأجهزة');
    }
    // أخطاء برمجية فعلية: صياغة السكربتات المضمّنة، ودوال onclick غير المعرّفة، وعناصر يطلبها السكربت بمعرّف غير موجود
    const scripts = [];
    c.replace(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi, (mm, at, code) => {
      if (/\bsrc\s*=/i.test(at) || /type\s*=\s*["']?(?:importmap|application\/(?:ld\+)?json|text\/template|speculationrules)/i.test(at)) return mm;
      scripts.push(code);
      const bad = jsSyntax(code, /type\s*=\s*["']?module/i.test(at));
      if (bad) add(`خطأ صياغة في سكربت مضمّن: ${bad}؛ صحّحه (أقواس/فواصل/علامات اقتباس) قبل التسليم`);
      return mm;
    });
    const und = undefinedHandlers(body, scripts.concat(localJs));
    if (und.length) add(`أزرار تستدعي دوال غير معرّفة في أي سكربت: ${und.join('، ')}() — عرّفها أو غيّر الاسم (لن تعمل الأزرار)`);
    if (scripts.length) {
      const sj = scripts.join('\n'), ids = new Set(), miss = new Set();
      body.replace(/\bid\s*=\s*["']([^"']+)["']/gi, (mm, i) => (ids.add(i), mm));
      sj.replace(/(?:\.id\s*=\s*|setAttribute\(\s*['"]id['"]\s*,\s*|\bid\s*=\s*\\?["'])([\w-]+)/g, (mm, i) => (ids.add(i), mm));
      sj.replace(/getElementById\(\s*['"]([\w-]+)['"]\s*\)|querySelector\(\s*['"]#([\w-]+)['"]\s*\)/g, (mm, a, b) => { const i = a || b; if (i && !ids.has(i) && !new RegExp(`id\\s*[=:]\\s*['"\\\\]*${i}\\b`).test(sj)) miss.add(i); return mm; });
      if (miss.size) add(`السكربت يطلب عناصر بمعرّفات غير موجودة في الصفحة: ${[...miss].slice(0, 5).join('، ')} — أضفها أو صحّح الاسم (يسبب TypeError: null)`);
    }
    if (!/<(?:h1)\b/i.test(body)) add('ينقص عنوان رئيسي <h1>');
    if (!/<(?:main|section|header|nav|footer)\b/i.test(body)) add('بنية دلالية ناقصة (header/nav/main/section/footer)');
  }
  for (const n of names.filter((x) => /\.(?:m?js|json)$/i.test(x)).slice(0, 10)) {
    const c = String(vfs.read(n) || ''); if (!c.trim() || c.length > 400000 || issues.length >= 14) continue;
    const nm = n.replace(/^\.?\//, '');
    if (/\.json$/i.test(n)) { try { JSON.parse(c); } catch (e) { issues.push(`${nm}: JSON غير صالح (${String(e.message).slice(0, 70)})`); } continue; }
    if (/^\s*#!/.test(c) || /\brequire\(/.test(c) && /module\.exports/.test(c) === false && false) continue;
    const bad = jsSyntax(c.replace(/^#!.*$/m, ''), /\.mjs$/i.test(n));
    if (bad) issues.push(`${nm}: خطأ صياغة JavaScript: ${bad}`);
  }
  return { issues, files: pages.length };
}

module.exports = { lint };
