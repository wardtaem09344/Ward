# JavaScript / TypeScript / Node.js

## JavaScript الحديثة: الأنماط الصحيحة
- استخدم `const` افتراضيًا و`let` عند إعادة الإسناد؛ تجنّب `var`.
- `async/await` بدل سلاسل `.then`. تذكّر أن `await` داخل `forEach` لا ينتظر؛ استخدم `for...of` للتسلسل أو `Promise.all(arr.map(...))` للتوازي.
- `Promise.allSettled` عندما لا تريد أن يُسقط فشل واحد البقية.
- التفكيك والـ spread: `const {a, b=1, ...rest} = obj`, `[...arr, x]`, `{...obj, k: v}` (نسخ سطحي فقط). للنسخ العميق: `structuredClone(obj)`.
- Optional chaining وnullish: `a?.b?.c ?? 'default'`. انتبه: `||` يعامل `0` و`''` كقيمة خاطئة، أما `??` فلا.
- مصفوفات: `map/filter/reduce/find/some/every/flatMap/at(-1)`، والترتيب `arr.sort((a,b)=>a-b)` (الافتراضي نصّي!). `toSorted()` لا يعدّل الأصل.
- تواريخ: خزّن UTC/ISO (`toISOString`)، واعرض محليًا بـ `Intl.DateTimeFormat('ar', {...})`. للأعداد: `Intl.NumberFormat('ar-EG')`.
- `fetch`: تحقق من `res.ok` يدويًا (لا يرمي عند 404)، وحدّد مهلة بـ `AbortController`.
```js
async function getJSON(url, ms = 10000) {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), ms);
  try {
    const res = await fetch(url, { signal: ac.signal });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return await res.json();
  } finally { clearTimeout(t); }
}
```
- Debounce:
```js
const debounce = (fn, ms = 300) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
```
- أحداث DOM: استخدم event delegation على الحاوية بدل ربط مستمع لكل عنصر، و`passive: true` لمستمعات scroll/touch.
- لا تستخدم `innerHTML` بنص من المستخدم (ثغرة XSS). استخدم `textContent` أو دالة هروب HTML.
```js
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
```
- التخزين المحلي: غلّف `localStorage` بـ try/catch (قد يرمي في الوضع الخاص).

## وحدات ES
- `export`/`import` مع `type="module"`؛ المسارات النسبية تحتاج الامتداد `.js`. في Node: `"type": "module"` في package.json أو امتداد `.mjs`.
- في CommonJS: `require`/`module.exports`، و`__dirname` متاح؛ في ESM استخدم `import.meta.url` مع `fileURLToPath`.

## Node.js وExpress/HTTP
- خادم بسيط بدون إطار:
```js
import http from 'node:http';
http.createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/api/ping') {
    res.writeHead(200, {'Content-Type': 'application/json'});
    return res.end(JSON.stringify({ ok: true }));
  }
  res.writeHead(404); res.end();
}).listen(process.env.PORT || 3000);
```
- Express: `app.use(express.json({limit:'100kb'}))`، مسارات رفيعة، منطق في دوال منفصلة، ومعالج أخطاء أخير `app.use((err,req,res,next)=>...)`.
- اقرأ الإعدادات من `process.env` مع قيم افتراضية آمنة، وتحقق من وجود المتغيرات المطلوبة عند الإقلاع.
- ملفات: `fs/promises` (`readFile`, `writeFile`, `mkdir {recursive:true}`)؛ لا تبنِ المسارات بدمج نصوص المستخدم (path traversal) — استخدم `path.resolve` وتحقق أن الناتج داخل المجلد المسموح.
- العمليات الطويلة: stream بدل قراءة الملف كاملًا؛ `pipeline` من `node:stream/promises`.
- معالجة الإغلاق: `process.on('SIGTERM', ...)`، و`unhandledRejection` للتسجيل.

## TypeScript
- فعّل `"strict": true`. استخدم `unknown` بدل `any` وضيّق النوع بـ type guards.
- `interface` للأشكال الكائنية، `type` للاتحادات (`type A = 'x' | 'y'`).
- Generics: `function first<T>(a: T[]): T | undefined`. استخدم `Record<K,V>`, `Partial`, `Pick`, `Omit`, `ReturnType`.
- لا تستخدم `as` لإسكات المترجم إلا حين تعرف أكثر منه؛ فضّل التحقق وقت التشغيل (zod أو فحص يدوي) عند حدود النظام (JSON من الشبكة).

## React (مختصر قوي)
- المكوّن دالة نقية: نفس الـ props والحالة ← نفس الـ JSX. لا تعدّل الحالة مباشرة؛ استخدم `setX(prev => ...)`.
- `useEffect` للتزامن مع العالم الخارجي فقط، مع مصفوفة اعتماديات صحيحة ودالة تنظيف. لا تستخدمه لاشتقاق حالة من حالة (احسبها أثناء العرض).
- `key` ثابتة وفريدة في القوائم (ليس الفهرس إذا كانت القائمة تتغير).
- `useMemo/useCallback` فقط عند مشكلة أداء مقاسة.
- عند الحاجة لصفحة واحدة بلا بناء: React عبر CDN + Babel standalone للنماذج الأولية فقط.

## Vercel/Serverless (ملاحظات)
- كل ملف في `api/` هو دالة: `export default function handler(req, res)`. الدالة بلا حالة بين الاستدعاءات؛ خزّن الحالة في قاعدة بيانات/Redis.
- المهلة محدودة (انتبه للعمليات الطويلة)؛ قسّمها أو اجعل العميل يستطلع (poll) نتيجة مهمة جارية.
- المتغيرات السرية من إعدادات المشروع، لا من الكود. استعمل `vercel.json` للـ rewrites والـ headers.
