# فهرس الأخطاء الشائعة وحلولها

## JavaScript / المتصفح
- `Cannot read properties of undefined (reading 'x')`: كائن غير موجود. تحقق من مصدره (استجابة API فارغة؟ عنصر DOM لم يُعثر عليه؟ السكربت يعمل قبل تحميل DOM ← ضع `defer` أو داخل `DOMContentLoaded`). استخدم `?.` وتحقق مبكرًا.
- `X is not a function`: اسم دالة مخطوء، أو الاستيراد/التصدير غير مطابق (default مقابل named)، أو `this` ضاع (استخدم arrow function أو `.bind`).
- `Unexpected token < in JSON`: الخادم أعاد HTML (404/500) لا JSON. اطبع `await res.text()` وتحقق من المسار والحالة.
- `Failed to fetch` / CORS: الخادم لا يسمح بالمصدر؛ أضف ترويسات CORS على الخادم أو استخدم وسيطًا. لا يُحلّ من العميل. تحقق أيضًا من `https` مقابل `http` (mixed content).
- `Uncaught (in promise)`: وعد مرفوض بلا `catch`. أضف `try/catch` حول `await`.
- `Maximum call stack size exceeded`: تكرار ذاتي بلا شرط توقف.
- `Assignment to constant variable`: إعادة إسناد `const`.
- `Cannot access 'x' before initialization`: استخدام `let/const` قبل تعريفه (TDZ).
- لا يتحدّث العرض بعد تغيير الحالة (React): تعديل مباشر للكائن/المصفوفة؛ أنشئ نسخة جديدة. مفتاح `key` مكرر. `useEffect` بدون اعتماديات صحيحة.
- زر لا يستجيب على الهاتف: عنصر آخر فوقه (z-index/overlay)، أو حدث `click` على عنصر غير قابل للنقر، أو إعادة رسم DOM أثناء الضغط.

## Node.js / npm
- `Cannot find module 'x'`: نفّذ `npm install`، أو المسار النسبي خاطئ، أو الامتداد `.js` ناقص في ESM.
- `ERR_REQUIRE_ESM` / `Cannot use import statement outside a module`: اختلاط CJS/ESM؛ اضبط `"type"` أو الامتداد.
- `EADDRINUSE`: المنفذ مستخدم؛ أوقف العملية القديمة أو غيّر المنفذ.
- `ENOENT`: ملف/مجلد غير موجود؛ تحقق من المسار الحالي `process.cwd()` واستخدم `path.join(__dirname, ...)`.
- `EACCES`: صلاحيات؛ لا تستخدم `sudo` مع npm؛ غيّر مجلد الإخراج.
- `npm ERR! peer dep`: `npm install --legacy-peer-deps` مؤقتًا، أو وحّد الإصدارات.
- تعليق/تأخر: وعد لم يُحلّ أبدًا، أو اتصال مفتوح بلا مهلة.

## Python
- `ModuleNotFoundError`: `pip install` في البيئة الصحيحة (تحقق من `which python`/venv).
- `IndentationError`: خلط tabs/spaces. `SyntaxError` غالبًا قوس/نقطتان ناقصة في السطر السابق.
- `UnicodeDecodeError`: حدّد `encoding='utf-8'` أو `errors='replace'`.
- `KeyError/IndexError/TypeError: NoneType`: استخدم `.get()`، تحقق من الطول، وراجع الدالة التي أعادت `None`.
- `RecursionError`: أضف شرط توقف أو حوّل لحلقة.

## Git
- `fatal: not a git repository`: لست في مجلد المستودع أو لم تُشغّل `git init`.
- `rejected (non-fast-forward)`: اسحب أولًا `git pull --rebase` ثم ادفع. لا تستخدم `--force` إلا عن علم.
- تعارضات الدمج: افتح الملف، ابحث عن `<<<<<<<`، اختر المحتوى الصحيح، احذف العلامات، ثم `git add` و`git commit`.
- ملف تم الالتزام به بالخطأ (سرّ): احذفه من التاريخ، وبدّل المفتاح فورًا.

## الشبكة وواجهات API
- 401: مصادقة مفقودة/منتهية. 403: لا صلاحية. 404: مسار/مورد غير موجود. 409: تعارض. 413: جسم كبير. 422: بيانات غير صالحة. 429: كثرة طلبات ← backoff. 5xx: خطأ خادم ← أعد المحاولة بحذر.
- مهلة (timeout): حدّدها دائمًا؛ أعد المحاولة للعمليات الآمنة (GET) فقط.
- JSON كبير: قسّمه أو استخدم stream.

## Vercel / نشر
- `404` على مسار API: الملف ليس داخل `api/` أو الاسم/الامتداد خاطئ.
- `FUNCTION_INVOCATION_TIMEOUT`: العملية أطول من المهلة؛ قسّمها أو استخدم مهمة خلفية بحالة محفوظة.
- متغير بيئة غير متاح: أُضيف بعد آخر نشر؛ أعد النشر. الأسماء حساسة لحالة الأحرف.
- فشل البناء: اقرأ سجل البناء من أول خطأ (لا آخر سطر)؛ غالبًا إصدار Node أو اعتمادية ناقصة.

## قواعد البيانات
- `duplicate key`: انتهاك UNIQUE؛ استخدم `ON CONFLICT`/upsert أو تحقق قبل الإدراج.
- بطء استعلام: أضف فهرسًا، أزل `SELECT *`، استخدم pagination، وتجنب N+1 (استعلام في حلقة).
- deadlock: رتّب القفل بنفس الترتيب واجعل المعاملات قصيرة.
