# مواقع وألعاب ثلاثية الأبعاد (Three.js)

## مواقع ثلاثية الأبعاد — الهيكل الصحيح
مواقع 3D three.js webgl ثلاثي الأبعاد: ملف HTML واحد، Three.js من CDN بإصدار مثبّت عبر importmap، والمشهد في canvas يملأ حاويته، والنص والأزرار HTML فوقه (لا نص داخل المشهد).
```html
<canvas id="c"></canvas>  <!-- CSS: #c{position:fixed;inset:0;width:100%;height:100%;display:block;z-index:0} -->
<script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/"}}</script>
<script type="module">
let THREE; try { THREE = await import('three'); } catch { document.body.classList.add('no3d'); }   // CDN تعطّل: تبقى الصفحة سليمة
if (THREE) {
  const canvas = document.getElementById('c');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, 0.1, 200);
  camera.position.set(0, 1.2, 6);
  const resize = () => { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
  addEventListener('resize', resize); resize();
  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => { const dt = Math.min(clock.getDelta(), 0.05); /* حدّث الكائنات بـ dt */ renderer.render(scene, camera); });
}
</script>
```
قواعد: (1) `setSize(w,h,false)` كي لا يغيّر CSS الـ canvas. (2) سقف DPR = 2. (3) كل الحركة مضروبة في `dt` لا بعدد الإطارات. (4) اضبط `<meta name="viewport">` وخلفية الصفحة بلون قريب من المشهد حتى لا يومض الأبيض قبل التحميل. (5) لا تستورد ملفات نماذج (glb/hdr) من روابط تخمّنها؛ ابنِ المجسمات من هندسات جاهزة (`BoxGeometry, SphereGeometry, TorusKnotGeometry, IcosahedronGeometry, CylinderGeometry, ExtrudeGeometry`) أو من `BufferGeometry` مخصّصة، ولا تحمّل glTF إلا إن قدّم المستخدم الملف.

## مظهر المشهد: إضاءة وظلال ومواد
ثلاثي الأبعاد lighting shadows material PBR: المشهد الجميل يُصنع بالإضاءة والمواد لا بعدد الكائنات.
- بيئة انعكاسية بلا ملفات: `import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'; const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;` ← يعطي انعكاسات واقعية للمواد المعدنية والزجاجية فورًا.
- إضاءة ثلاثية: `DirectionalLight` رئيسية (ظلال) + `HemisphereLight` خافتة + ضوء حافة ملوّن `PointLight` خلف الكائن. لا تكتفِ بـ AmbientLight فقط (تبدو مسطّحة).
- ظلال: `renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; light.castShadow = true; light.shadow.mapSize.set(2048,2048); light.shadow.camera` اضبط حدودها حول المشهد فقط؛ وفعّل `mesh.castShadow/receiveShadow` للكائنات المعنيّة.
- مواد: `MeshStandardMaterial({ color, roughness: .35, metalness: .6 })` للعام، و`MeshPhysicalMaterial({ transmission: 1, thickness: 1, roughness: .1, ior: 1.4 })` للزجاج، و`MeshBasicMaterial` للأشياء المتوهجة. تباين الخشونة/المعدنية بين الأجزاء أهم من تعدد الألوان.
- ضباب لعمق الصورة: `scene.fog = new THREE.FogExp2(0x0a0a12, 0.06)` وألوان خلفية متدرجة (`scene.background = new THREE.Color(...)`).
- جسيمات: `Points` مع `BufferGeometry` و`PointsMaterial({ size: .03, sizeAttenuation: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })`.
- لوحة ألوان محدودة (لونان أساسيان + لون تمييز) تتناسب مع هوية الموقع، لا ألوان قوس قزح.

## تفاعل وأداء وتراجع آمن لمواقع 3D
- تمرير يحرّك الكاميرا: `const p = scrollY / (document.documentElement.scrollHeight - innerHeight);` ثم داخل الحلقة `camera.position.z = THREE.MathUtils.damp(camera.position.z, 6 - p * 4, 4, dt)` (التنعيم بـ damp لا قفزات).
- المؤشر: طبّع الإحداثيات `mx = e.clientX / innerWidth * 2 - 1; my = -(e.clientY / innerHeight * 2 - 1)` وحرّك الكاميرا/الكائن قليلًا (parallax) مع تنعيم. استخدم `pointermove` (يعمل باللمس أيضًا).
- اختيار الكائنات: `Raycaster` + `setFromCamera({x:mx,y:my}, camera)` + `intersectObjects(list)`، وغيّر المؤشر `cursor:pointer` عند المرور.
- `OrbitControls` (من three/addons/controls/OrbitControls.js) للعارض/المنتج: `enableDamping = true`، `controls.update()` داخل الحلقة، وقيّد `minDistance/maxDistance/maxPolarAngle`.
- أداء: كائنات كثيرة متشابهة ← `InstancedMesh`؛ لا تنشئ `Vector3/Color` داخل الحلقة؛ ظلال بحجم 1024–2048؛ أوقف الرسم عند `document.hidden`؛ استدعِ `geometry.dispose()/material.dispose()` عند الحذف؛ على الجوال (`matchMedia('(pointer:coarse)')`) خفّض الجسيمات للنصف وعطّل الظلال الثقيلة.
- إمكانية الوصول: احترم `matchMedia('(prefers-reduced-motion: reduce)')` بتخفيف الحركة، وأبقِ المحتوى النصي كله HTML حقيقيًا قابلًا للقراءة.
- التراجع الآمن: صفحة تعمل وتبدو جيدة بلا WebGL (خلفية تدرّجية CSS عند `.no3d`) ولا تتعطل إن فشل تحميل Three.js؛ غلّف إنشاء `WebGLRenderer` بـ try/catch.

## تصميم صفحة 3D كموقع كامل
موقع 3D ليس مشهدًا فقط: لازم محتوى وبنية. الهيكل: شريط تنقل ثابت شفاف، قسم رئيسي (hero) فيه عنوان قوي وزر دعوة وفوقه المشهد، ثم 3–5 أقسام (مزايا، عرض/معرض، تفاصيل، آراء/أرقام، اتصال) بنص حقيقي مناسب للموضوع، ثم تذييل. اجعل المشهد يتغيّر مع القسم الظاهر (IntersectionObserver يضبط هدف الكاميرا/اللون). النصوص فوق المشهد بتباين كافٍ (طبقة `backdrop-filter: blur` أو خلفية شبه شفافة). أيقونات SVG لا إيموجي. اختبر بعرض 390px وبـ 1440px.

## ألعاب ثلاثية الأبعاد بـ Three.js
لعبة 3D three.js (سباق، منصّات، جري لا نهائي، رماية): الحلقة بخطوة زمنية ثابتة للفيزياء (`accumulator`) والرسم بمعدل الشاشة. كاميرا متابعة تتنعّم (`lerp`) خلف اللاعب. الأرض والعوائق من `BoxGeometry` مع تدوير/إعادة تدوير (pooling) للعوائق بدل إنشاء وحذف. التصادم بـ `Box3.intersectsBox` أو مسافات كرات للأشياء البسيطة، ولا تُدخل محرك فيزياء إلا عند الحاجة الحقيقية (cannon-es من CDN مثبّت). تحكّم: لوحة مفاتيح + لمس (أزرار/سحب). HUD بـ HTML فوق canvas (نقاط، حياة، سرعة). شاشة بداية وشاشة نهاية وإعادة. صعوبة تتصاعد تدريجيًا. أصوات WebAudio قصيرة بعد أول لمسة.
