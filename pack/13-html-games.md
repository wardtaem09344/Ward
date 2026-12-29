# ألعاب HTML5 (Canvas)

## ألعاب HTML5 — الهيكل: الحلقة والحالات
لعبة game canvas html5 ملف واحد: حلقة بخطوة ثابتة، وآلة حالات، ولوحة رسم متجاوبة.
```js
const cv = document.getElementById('game'), ctx = cv.getContext('2d');
let W = 0, H = 0;
function fit() { const r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); cv.width = r.width * d; cv.height = r.height * d; ctx.setTransform(d, 0, 0, d, 0, 0); W = r.width; H = r.height; }
addEventListener('resize', fit); fit();
let state = 'menu', last = performance.now(), acc = 0; const STEP = 1 / 60;   // menu | playing | paused | over
function frame(t) { const dt = Math.min((t - last) / 1000, 0.1); last = t; acc += dt;
  if (state === 'playing') while (acc >= STEP) { update(STEP); acc -= STEP; } else acc = 0;
  render(); requestAnimationFrame(frame); }
requestAnimationFrame(frame);
```
قواعد: (1) CSS للـ canvas: `width:100%;height:100%;display:block;touch-action:none;user-select:none` وحاوية بنسبة مناسبة (`aspect-ratio`) أو ملء الشاشة. (2) اللعبة تبدأ بشاشة قائمة فيها اسم اللعبة وزر «ابدأ» وتلميح التحكم، لا تبدأ مباشرة. (3) كل الحركة × `dt` (لا ×إطار). (4) فصل `update` عن `render`. (5) `reset()` تعيد كل الحالة (لا متغيرات عامة منسية) ليعمل «إعادة اللعب» دون إعادة تحميل الصفحة. (6) توقّف تلقائي عند `visibilitychange`/`blur`. (7) كائنات اللعبة في مصفوفات وتُزال الميتة بـ filter أو swap-pop؛ للأعداد الكبيرة استخدم pooling.

## ألعاب HTML5 — الإدخال والجوال والتصادم
- إدخال موحّد: `const keys = {}; addEventListener('keydown', e => { keys[e.code] = true; if (['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)) e.preventDefault(); }); addEventListener('keyup', e => keys[e.code] = false);` ومعه `pointerdown/pointermove/pointerup` (يغطي الفأرة واللمس معًا).
- الجوال إلزامي: أزرار شاشة (يسار/يمين/قفز/إطلاق) كعناصر HTML كبيرة (≥56px) في أسفل الشاشة تُظهرها عند `matchMedia('(pointer:coarse)')`، أو مناطق لمس (نصف الشاشة يسار/يمين)، أو سحب. لكل زر `touch-action:manipulation` و`user-select:none`، واستخدم pointer events مع `setPointerCapture`.
- تصادم: دائرة–دائرة `dx*dx+dy*dy < (r1+r2)**2` (بلا جذر)، ومستطيل–مستطيل AABB `a.x<b.x+b.w && a.x+a.w>b.x && a.y<b.y+b.h && a.y+a.h>b.y`. الأجسام السريعة جدًا: قسّم الحركة إلى خطوات صغيرة (substeps) كي لا تخترق. شبكات كبيرة: خلايا (spatial hash) بدل مقارنة الكل بالكل.
- حركة ممتعة: تسارع واحتكاك بدل السرعة الثابتة (`vx += ax*dt; vx *= Math.pow(0.001, dt)`)، وقفز بـ coyote time (80ms بعد مغادرة الأرض) وjump buffer (100ms قبل الهبوط) فتبدو اللعبة عادلة.
- عشوائية: دالة seeded صغيرة (mulberry32) إن احتجت إعادة إنتاج المراحل؛ وإلا `Math.random` عادي. توليد المراحل لا ينتج مراحل مستحيلة.

## ألعاب HTML5 — الإحساس والإتقان وقائمة الفحص
- إحساس (juice): اهتزاز شاشة قصير عند الضرب، جسيمات عند الانفجار/الجمع، وميض عند الإصابة، أرقام نقاط تطفو، تدرّج صعوبة (سرعة/عدد الأعداء يزيد كل مرحلة)، وحركة سلسة بالتنعيم (easing).
- صوت: `AudioContext` يُنشأ/يُستأنف بعد أول لمسة/نقرة (`ctx.resume()`)؛ أصوات قصيرة مولّدة (oscillator: قفز، جمع، ضرب، خسارة) بلا ملفات؛ زر كتم يحفظ اختياره.
- حفظ: أعلى نتيجة في `localStorage` داخل try/catch، تُعرض في القائمة وشاشة النهاية.
- رسوميات: أشكال مرسومة بالكود (Path2D/تدرجات/ظلال) أو SVG مضمّن بلوحة ألوان متناسقة؛ لا إيموجي كشخصيات أو أيقونات؛ خلفية متحركة خفيفة (parallax) تعطي عمقًا.
- قائمة فحص قبل التسليم: ① شاشة بداية ✔ ② تحكم لوحة مفاتيح + لمس ✔ ③ نقاط/حياة ظاهرة ✔ ④ نهاية واضحة (فوز/خسارة) وزر إعادة ✔ ⑤ إيقاف مؤقت (P/Esc/زر) ✔ ⑥ canvas يتكيّف مع الشاشة والدوران ✔ ⑦ لا أخطاء في الـ console ✔ ⑧ يمكن الفوز فعلًا ولا حلقات عالقة ✔ ⑨ الأداء سلس (لا تخصيصات داخل الحلقة) ✔ ⑩ شرح التحكم مكتوب على الشاشة ✔. شغّل اللعبة افتراضيًا ذهنيًا: ماذا يحدث عند الضغط على كل مفتاح وفي كل حالة؟

## ألعاب شائعة — مخطّطات سريعة صحيحة
- ثعبان (Snake): شبكة، رأس + مصفوفة جسم، اتجاه مؤجَّل لمنع الانعكاس الفوري، تحديث كل 90–140ms بخطوة منفصلة عن الرسم، تصادم مع الجدار/الجسم، تسريع تدريجي.
- طيّار (Flappy): جاذبية وقفزة بسرعة رأسية، أنابيب بفجوة عشوائية معقولة، عدّاد عند تجاوز الأنبوب مرة واحدة فقط.
- منصّات: مستطيلات صلبة، حل التصادم محورًا محورًا (x ثم y)، كاميرا تتبع بـ lerp، عملات وأعداء ونقطة نهاية.
- رماية فضائية (Shooter): مصفوفات رصاص/أعداء مع cooldown للإطلاق، موجات بتصاعد، pooling للرصاص.
- سباق/جري لا نهائي: عالم يتحرك نحو اللاعب بدل تحريك اللاعب، حارات، عوائق عشوائية بمسافة عدالة دنيا.
- ألغاز (ذاكرة/2048/Tetris/ماين سويبر): الحالة في مصفوفة 2D، الرسم دالة خالصة من الحالة، اختبر الحالات الحدّية (امتلاء اللوحة، النقر المتكرر).
