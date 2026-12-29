// تشخيص أخطاء الطرفية الشائعة: يحوّل الخرج الخام إلى «سبب محتمل + خطوة علاج» تُلحق بنتيجة الأمر،
// فيتوقف الوكيل عن التخمين ويعالج السبب الجذري مباشرة. دالة نقية بلا أي أثر جانبي.
const PIPMAP = { cv2: 'opencv-python', PIL: 'pillow', yaml: 'pyyaml', sklearn: 'scikit-learn', bs4: 'beautifulsoup4', dotenv: 'python-dotenv', jwt: 'pyjwt', dateutil: 'python-dateutil', Crypto: 'pycryptodome', serial: 'pyserial', telegram: 'python-telegram-bot', discord: 'discord.py', flask_cors: 'flask-cors', skimage: 'scikit-image' };
const RULES = [
  { re: /ModuleNotFoundError: No module named ['"]([\w.\-]+)['"]/, f: (m) => { const top = m[1].split('.')[0]; return `الوحدة «${top}» غير مثبّتة: شغّل pip install ${PIPMAP[top] || top} ثم أعد الأمر (وأضفها إلى requirements.txt).`; } },
  { re: /Cannot find module ['"](\.{1,2}\/[^'"]+)['"]/, f: (m) => `الاستيراد «${m[1]}» يشير إلى ملف غير موجود: تحقق بـ ls من الاسم والمسار والامتداد (وهل أنشأتَ الملف فعلًا؟).` },
  { re: /Cannot find module ['"]([@\w][^'"]*)['"]/, f: (m) => `حزمة Node «${m[1]}» غير مثبّتة: شغّل npm install ${m[1]} (وتأكد من وجود package.json).` },
  { re: /(?:IndentationError|TabError)/, f: () => 'خطأ إزاحة في بايثون: اعرض الأسطر حول رقم السطر المذكور بـ sed -n ولا تخلط التبويب بالمسافات.' },
  { re: /SyntaxError/, f: () => 'خطأ صياغة: اعرض السطر المذكور وما قبله (sed -n "N,Mp" أو <view>) وأصلح الصياغة هناك فقط، وراقب الأقواس والفواصل والتنصيص.' },
  { re: /EADDRINUSE|address already in use/i, f: () => 'المنفذ مشغول بعملية سابقة: أوقفها (stopbg أو pkill -f) أو استعمل منفذًا آخر عبر متغير PORT.' },
  { re: /ECONNREFUSED|Connection refused|Failed to connect/i, f: () => 'الخادم لا يعمل بعد على هذا العنوان: شغّله في الخلفية بـ bg وانتظر (waitbg) ثم أعد الطلب، وافحص logs إن لم يقم.' },
  { re: /(?:command not found|: not found$)/m, f: () => 'الأمر غير مثبّت: ثبّته (apt-get install / pip install / npm i -g) أو استعمل بديلًا موجودًا، وتحقق بـ which.' },
  { re: /Permission denied/i, f: () => 'صلاحية مرفوضة: شغّل الملف عبر المفسّر (python3 f.py / node f.js / bash f.sh) أو chmod +x، ولا تكتب خارج مجلد المشروع.' },
  { re: /No such file or directory|ENOENT|FileNotFoundError/, f: () => 'ملف أو مجلد غير موجود: نفّذ ls -la للمجلد الحالي وتحقق من المسار النسبي (المجلد الحالي قد يختلف عمّا تظن).' },
  { re: /(?:npm ERR!|npm error)[\s\S]*?(?:ERESOLVE|peer dep)/i, f: () => 'تعارض اعتماديات npm: جرّب npm install --legacy-peer-deps أو ثبّت الإصدار المتوافق صراحة.' },
  { re: /npm ERR!.*E404|npm error.*404/i, f: () => 'اسم الحزمة غير موجود في npm: راجع الاسم الصحيح قبل التثبيت ولا تخمّنه.' },
  { re: /(?:Killed|timed? ?out|Timeout|انتهت المهلة)/i, f: () => 'تجاوز المهلة أو أُنهيت العملية: شغّل المهمة الطويلة في الخلفية (bg ثم waitbg/logs) أو صغّر حجم العمل، ولا تعد نفس الأمر كما هو.' },
  { re: /(?:\d+ failed|FAILED |AssertionError|✕|● .* ›|Tests?:\s+\d+ failed)/, f: () => 'اختبارات فاشلة: عالج أول فشل فقط (اقرأ المتوقَّع مقابل الفعلي وافتح الدالة المعنيّة)، ثم أعد تشغيل ذلك الاختبار وحده قبل الكل.' },
  { re: /(?:TypeError|ReferenceError|NameError|AttributeError|KeyError|TypeError)/, f: () => 'خطأ تشغيلي: اقرأ آخر أسطر تتبّع الخطأ (traceback) لتحديد الملف والسطر، ثم اعرض ذلك الجزء وأصلح السبب الجذري بدل إضافة try/except يخفيه.' },
  { re: /Traceback \(most recent call last\)/, f: () => 'استثناء بايثون: السطر الأخير من التتبّع هو السبب، والذي قبله هو مكانه في الكود.' },
];
function errHint(out, code, cmd) {
  const o = String(out || '');
  if (!o || (!code && !/Traceback|Error:|ERR!|FAILED/.test(o))) return '';
  const tail = o.slice(-6000), hs = [];
  for (const r of RULES) {
    const m = r.re.exec(tail);
    if (m) { const h = r.f(m); if (h && !hs.includes(h)) hs.push(h); }
    if (hs.length >= 2) break;
  }
  if (!hs.length && code && code !== 0) hs.push('رمز الخروج غير صفري: اقرأ آخر أسطر الخرج لتجد السبب قبل أي تعديل، ولا تكرر الأمر نفسه دون تغيير.');
  return hs.length ? '💡 تشخيص آلي: ' + hs.join(' ← ') : '';
}
// دوران حول نفس الخطأ: توقيع الخطأ يتكرر عبر أوامر مختلفة → أنذر النموذج بتغيير النهج
function errSig(out) {
  const m = /(\w*(?:Error|Exception)[^\n]{0,80}|npm ERR![^\n]{0,60}|FAILED[^\n]{0,60})/.exec(String(out || ''));
  return m ? m[1].replace(/\d+/g, '#').trim() : '';
}
module.exports = { errHint, errSig };
