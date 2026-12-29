# واجهات الويب والتصميم (UI/UX) — عربي وRTL

## أساس صفحة سليمة
```html
<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>عنوان واضح</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>…<script src="app.js" defer></script></body>
</html>
```
- استخدم الخصائص المنطقية للـ RTL: `margin-inline-start`, `padding-inline-end`, `text-align: start`, `inset-inline-start` بدل left/right.
- خطوط عربية: `Cairo`, `Tajawal`, `IBM Plex Sans Arabic`, `Noto Sans Arabic` من Google Fonts، مع بدائل `system-ui, sans-serif`. ارتفاع السطر 1.7 للنص العربي.
- أرقام وروابط وكود داخل نص عربي: لفّها بـ `<bdi>` أو `dir="ltr"` عند الحاجة.

## CSS حديث
- متغيرات: `:root { --bg:#0f1115; --fg:#e8e8ea; --accent:#5b7cff; --r:14px; }`.
- تخطيط: `display:grid; grid-template-columns: repeat(auto-fit, minmax(240px,1fr)); gap:16px;` و`flex` لصفوف المحاذاة.
- تجاوب (Mobile-first): اكتب للهاتف أولًا ثم `@media (min-width: 768px)`. لا تمرير أفقي في الصفحة. حاويات `max-width` + `padding-inline`.
- أحجام لمس ≥ 44px للأزرار. `:focus-visible` واضح. تباين نص ≥ 4.5:1.
- وضع داكن: `@media (prefers-color-scheme: dark)` + متغيرات.
- الحركة: `transition: .15s` خفيفة، واحترم `prefers-reduced-motion`.
- `clamp()` للخطوط المتجاوبة: `font-size: clamp(16px, 2.5vw, 20px)`.
- مرتفع الشاشة على الهاتف: استخدم `100dvh` بدل `100vh`، و`env(safe-area-inset-bottom)`.

## جماليات تعطي مظهرًا احترافيًا
- قاعدة تباعد متّسقة (4/8/12/16/24/32). ظلال ناعمة، زوايا مستديرة متسقة، لوحة ألوان محدودة (لون أساسي + محايدات + لون تنبيه).
- هرمية بصرية: عنوان كبير، نص ثانوي رمادي أفتح، فراغ كافٍ. لا تزحم الشاشة.
- حالات الواجهة: تحميل (skeleton/مؤشر)، فارغة (رسالة + إجراء)، خطأ (رسالة مفهومة + إعادة محاولة)، نجاح.
- ردّ فعل فوري: تعطيل الزر أثناء الإرسال، `toast` للنتائج.

## إمكانية الوصول (a11y)
- عناصر دلالية: `<button>` للأزرار (لا `div` قابل للنقر)، `<nav>`, `<main>`, `<label for>` لكل حقل، `alt` للصور، `aria-label` للأزرار الأيقونية، `aria-live="polite"` للتنبيهات.
- التنقل بلوحة المفاتيح: Tab بترتيب منطقي، Esc يغلق النوافذ، وإدارة التركيز (focus) داخل النوافذ المنبثقة.

## أنماط واجهة شائعة (مختصرة)
- **نافذة منبثقة**: عنصر `<dialog>` مع `showModal()` يمنحك التركيز والإغلاق بـ Esc.
- **تبويبات**: أزرار `role="tab"` + لوحات `role="tabpanel"`.
- **قائمة بحث مفلترة**: حقل إدخال + debounce + تصفية مصفوفة + تمييز النتائج.
- **نموذج**: تحقق HTML5 (`required`, `type=email`, `pattern`) + رسائل أسفل الحقل + منع الإرسال المزدوج.
- **تخزين محلي**: JSON في `localStorage` بإصدار للمخطط وtry/catch.
- **رسوم بيانية**: Chart.js أو SVG يدوي؛ عنونة المحاور ووحدات القياس والألوان المتباينة.
- **ألعاب Canvas**: حلقة `requestAnimationFrame(loop)`، `dt` من `performance.now()`، حالة اللعبة في كائن واحد، تصادم AABB للمستطيلات، ودعم اللمس عبر `pointer events`.

## PWA وأداء الواجهة
- `manifest.json` + أيقونات + `service worker` للتخزين المؤقت (cache-first للأصول، network-first للـ API).
- صور `webp/avif`، `loading="lazy"`, وأبعاد `width/height` لمنع قفزات التخطيط.
- قلّل JavaScript؛ لا تستورد مكتبة ضخمة لأمر بسيط.

## تدقيق قبل التسليم
- افتح الصفحة بعرض 360px و1280px: هل كل شيء مقروء وقابل للنقر؟ هل يوجد تمرير أفقي؟ هل النص العربي بالاتجاه الصحيح؟
- تحقق من وحدة التحكم: لا أخطاء. جرّب حالة فارغة وحالة خطأ الشبكة.
