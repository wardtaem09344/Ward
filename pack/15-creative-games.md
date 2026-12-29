# الإبداع في الألعاب والمواقع ثلاثية الأبعاد

## الإبداع في الألعاب و3D — اصنع فكرة لا قالبًا
لعبة game 3D إبداع فكرة فريدة مبتكرة: لا تنسخ قالبًا جاهزًا؛ ابنِ هوية خاصة بالطلب في خمس خطوات قبل أول سطر كود.
1) **الفكرة بجملة واحدة**: «لاعب + فعل أساسي + ما يعيقه + ما يكسبه». مثال: «كرة مضيئة تقفز بين منصات تذوب كلما وقفت عليها». أضف **لفّة مميزة** واحدة (قلب الجاذبية، الزمن يتباطأ عند التصويب، الأرض تنهار، لون العدو يحدد سلاحك، صدى صوتك يكشف الخريطة).
2) **حلقة اللعب القصيرة** (5–10 ثوانٍ تُكرَّر وتمتع بحد ذاتها) ثم تصعيد: سرعة، كثافة، قاعدة جديدة كل 30–45 ثانية.
3) **هوية بصرية** بدل الألوان الافتراضية: اختر لوحة من 4–5 ألوان بنسب (خلفية داكنة عميقة 60% + لون ثانوي 25% + لون لهجة متوهج 10% + أبيض دافئ للنص). كل شيء يُرسم **إجرائيًا** (أشكال، تدرجات، جسيمات) فلا تحتاج ملفات صور.
4) **عالم يتولّد**: لا مستويات مكتوبة يدويًا؛ ولّد المنصات/الأعداء/المتاهة بعشوائية مبذورة (seed) وحدّ أدنى مضمون الحل: `const rnd = mulberry32(seed)`.
5) **التقدّم**: نقاط عليا محفوظة (localStorage داخل try/catch)، تحديات صغيرة، شاشة نهاية تعرض «ماذا تعلّمت/كيف تتحسن» لا نص «انتهت اللعبة» فقط.
قاعدة: إن كان الطلب «لعبة ثعبان» فاصنع ثعبانًا بلفّة وهوية (مثل ثعبان يضيء الظلام خلفه ويأكل ظلاله)، وإن كان «موقع 3D» فاصنع مشهدًا له قصة (لا مكعبًا يدور).

## إحساس اللعب: العصير (Juice) إجرائيًا
اهتزاز شاشة، توقف لحظي عند الضرب، جسيمات، أصوات مولّدة بلا ملفات.
```js
let shake = 0, hitStop = 0;
const hit = (p = 1) => { shake = Math.max(shake, 8 * p); hitStop = 0.05 * p; };
// في الرسم: ctx.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake); shake *= 0.88;
// في التحديث: if (hitStop > 0) { hitStop -= dt; return; }
const AC = new (window.AudioContext || window.webkitAudioContext)();   // أنشئه بعد أول لمسة/نقرة
function sfx(f = 440, d = .12, type = 'square', vol = .12, slide = 0) {
  if (AC.state === 'suspended') AC.resume();
  const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f, AC.currentTime);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), AC.currentTime + d);
  g.gain.setValueAtTime(vol, AC.currentTime); g.gain.exponentialRampToValueAtTime(.001, AC.currentTime + d);
  o.connect(g).connect(AC.destination); o.start(); o.stop(AC.currentTime + d);
}
// جسيمات: مصفوفة ثابتة الحجم تُعاد استعمالها بلا new في الحلقة
const P = Array.from({ length: 240 }, () => ({ on: 0, x: 0, y: 0, vx: 0, vy: 0, life: 0, c: '#fff' }));
function burst(x, y, n, color) { let k = 0; for (const p of P) { if (p.on) continue; p.on = 1; p.x = x; p.y = y; const a = Math.random() * 6.283, s = 60 + Math.random() * 220; p.vx = Math.cos(a) * s; p.vy = Math.sin(a) * s; p.life = .4 + Math.random() * .5; p.c = color; if (++k >= n) break; } }
```
وأضف: تحريك ناعم للأرقام (lerp)، تكبير/تصغير قصير للكائن عند الالتقاط (squash & stretch)، أثر خلف الحركة (ارسم بشفافية 0.15 بدل المسح الكامل)، وتوهج `ctx.shadowBlur` أو `globalCompositeOperation = 'lighter'` للجسيمات.

## مشاهد Three.js مبتكرة بلا ملفات خارجية
مواد وتدرجات وبيئة إجرائية تعطي هوية فريدة (three@0.160.0 عبر importmap).
```js
// سماء متدرجة بدل لون مسطح
const sky = new THREE.Mesh(new THREE.SphereGeometry(200, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { a: { value: new THREE.Color('#0b1030') }, b: { value: new THREE.Color('#ff7a59') } },
  vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: 'varying float h; uniform vec3 a; uniform vec3 b; void main(){ gl_FragColor = vec4(mix(b, a, smoothstep(-.1, .8, h)), 1.); }' }));
scene.add(sky); scene.fog = new THREE.FogExp2(0x0b1030, 0.018);
// آلاف الأجسام بنداء رسم واحد
const inst = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.3, 0), new THREE.MeshStandardMaterial({ color: 0xffc27a, emissive: 0x663300, roughness: .4, flatShading: true }), 2000);
const m4 = new THREE.Matrix4(); for (let i = 0; i < 2000; i++) { m4.setPosition((Math.random() - .5) * 80, Math.random() * 20, (Math.random() - .5) * 80); inst.setMatrixAt(i, m4); } scene.add(inst);
```
أفكار هوية جاهزة للدمج حسب الموضوع: تضاريس من ضجيج إجرائي (fbm على PlaneGeometry)، مدينة نيون من صناديق بحواف مضيئة (EdgesGeometry)، جسيمات نجوم (Points + AdditiveBlending)، ماء ببساطة (موجات sin على رؤوس المستوى + لون يعتمد الارتفاع)، كاميرا سينمائية (lerp إلى هدف + اهتزاز خفيف)، انتقال دخول: يبدأ المشهد بتكبير/ضباب ثم ينفتح خلال ثانيتين. اجعل مدخلات المستخدم (ماوس/لمس/دوران الجهاز) تغيّر المشهد فعليًا لا زخرفةً فقط، واحتفظ بتراجع آمن إن فشل WebGL (رسالة + صورة ثابتة).

## قبل التسليم: اختبر اللعبة كمن يلعبها
ثم أصلح أي خطأ تجده ذاتيًا بلا انتظار.
اقرأ ملفك مرة أخيرة كلاعب: هل تفهم التحكم بلا شرح؟ هل أول 10 ثوانٍ ممتعة؟ هل الصعوبة تتصاعد؟ هل زر البدء/إعادة التشغيل/الإيقاف يعمل؟ هل يعمل باللمس؟ هل لا توجد دالة onclick بلا تعريف ولا معرّف عنصر خاطئ ولا متغير غير معرّف؟ هل أغلقت كل قوس؟ فحص الجودة الآلي سيعيد إليك أخطاء الصياغة والدوال والمعرّفات المفقودة: صحّحها كلها في الجولة التالية ولا تسلّم قبل أن تختفي.
