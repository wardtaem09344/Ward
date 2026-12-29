'use strict';
/* وضع الصيانة: شاشة كاملة لا يمكن تخطيها (لغير المشرف). الحماية الحقيقية على الخادم (api/*: gate)،
   وهذه الشاشة تعرض الرسالة وتتحقق دوريًا؛ فور إيقاف الصيانة من لوحة التحكم يعود الموقع طبيعيًا تلقائيًا. */
const MT_DEFAULT='التطبيق قيد الصيانة مؤقتًا، عد بعد قليل.';
let mtEl=null,mtTimer=0,mtWatch=0;
const mtAdmin=()=>!!(cfg.user&&cfg.user.admin);
async function mtFetch(){try{const h={};if(S.proxyKey)h['x-proxy-key']=S.proxyKey;
 const r=await fetch((S.proxyBase||'').replace(/\/$/,'')+'/api/config',{headers:h,cache:'no-store',signal:AbortSignal.timeout(6000)});
 if(!r.ok)return null;return await r.json()}catch{return null}}
function maintGuard(){
 const on=!!cfg.maintenance&&!mtAdmin();
 if(!on){
  if(mtEl){mtEl.remove();mtEl=null;clearInterval(mtTimer);document.documentElement.classList.remove('maint');document.body.classList.remove('mt-login');const a=$('#app');if(a)a.inert=false}
  return}
 const msg=String(cfg.maintenance===true?MT_DEFAULT:cfg.maintenance||MT_DEFAULT);
 if(mtEl){const m=mtEl.querySelector('#mtM');if(m&&m.textContent!==msg)m.textContent=msg;return}
 document.documentElement.classList.add('maint');const a=$('#app');if(a)a.inert=true;
 mtEl=document.createElement('div');mtEl.id='maint';mtEl.setAttribute('role','alertdialog');mtEl.setAttribute('aria-modal','true');mtEl.setAttribute('aria-labelledby','mtT');mtEl.setAttribute('aria-describedby','mtM');
 mtEl.innerHTML=`<div class="lg-bg" aria-hidden="true"><i class="a1"></i><i class="a2"></i><i class="a3"></i><b class="grid"></b></div>
 <div class="mt-card">
  <div class="mt-gears" aria-hidden="true"><span class="g1">${ic('gear',62)}</span><span class="g2">${ic('gear',38)}</span></div>
  <h1 id="mtT">الموقع تحت الصيانة</h1>
  <p id="mtM"></p>
  <div class="mt-bar" aria-hidden="true"><i></i></div>
  <small>نعمل على تحسين التجربة. سيعود كل شيء تلقائيًا فور الانتهاء، ومحادثاتك محفوظة.</small>
  <button type="button" id="mtR">تحديث الآن</button>
 </div>
 <button type="button" id="mtA" class="mt-admin">دخول المشرف</button>`;
 mtEl.querySelector('#mtM').textContent=msg;
 document.body.appendChild(mtEl);
 mtEl.querySelector('#mtR').onclick=mtCheck;
 mtEl.querySelector('#mtA').onclick=()=>{document.body.classList.add('mt-login');showLogin(true)};
 clearInterval(mtTimer);mtTimer=setInterval(mtCheck,12000)}
/* فحص: إن انتهت الصيانة (أو صرتَ مشرفًا) نعيد تحميل الصفحة لحالة نظيفة */
async function mtCheck(){const j=await mtFetch();if(!j)return;
 if(!j.maintenance||(j.user&&j.user.admin)){location.reload();return}
 cfg.maintenance=j.maintenance;maintGuard()}
/* مراقبة هادئة أثناء الاستعمال العادي: إن فُعّلت الصيانة تظهر الشاشة خلال ثوانٍ */
async function mtWatchTick(){if(document.hidden||mtEl)return;const j=await mtFetch();if(!j)return;
 cfg.user=j.user||cfg.user;if(j.maintenance&&!(j.user&&j.user.admin)){cfg.maintenance=j.maintenance;maintGuard()}}
mtWatch=setInterval(mtWatchTick,45000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)mtWatchTick()});
/* أي رفض من الخادم برمز maintenance يُظهر الشاشة فورًا */
const mtFetchOrig=window.fetch.bind(window);
window.fetch=async function(...a){const r=await mtFetchOrig(...a);
 if(r.status===403){r.clone().json().then(j=>{if(j&&j.code==='maintenance'&&!mtAdmin()){cfg.maintenance=j.error||MT_DEFAULT;maintGuard()}}).catch(()=>{})}
 return r};
