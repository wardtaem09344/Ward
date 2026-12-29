'use strict';
/* التهيئة وتسجيل الدخول (Google) وبدء التشغيل
   ملف عادي (ليس وحدة): تتشارك الملفات النطاق العام بترتيب التحميل في index.html. */
/* ═══════════════ تهيئة ═══════════════ */
document.querySelector('[data-top=drawer]').innerHTML=ic('menu',24);
document.querySelector('[data-top=share]').innerHTML=ic('share',24);
document.querySelector('[data-top=new]').innerHTML=ic('newc',24);
$('#scrollbtn').innerHTML=ic('arr',20);$('#attach').innerHTML=ic('plus',22);
/* ═══════════════ تسجيل الدخول (Google Identity Services؛ التحقق على الخادم) ═══════════════ */
const GSVG='<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';
const lgEl=$('#login');let gisReq=false;
function loginMsg(t){$('#lgmsg').textContent=t||''}
function showLogin(on){lgEl.hidden=!on;document.documentElement.style.overflow=on?'hidden':'';if(on)initGoogle()}
async function onCred(r){loginMsg('');
 try{const res=await fetch('/api/auth',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({credential:r.credential})});
  const j=await res.json().catch(()=>({}));if(!res.ok||!j.user)throw new Error(j.error||'تعذّر تسجيل الدخول');
  signedIn(j.user)}catch(e){loginMsg(e.message)}}
function signedIn(user){
 const prevU=LS.get('aim.user',null);if(prevU&&prevU.email&&prevU.email!==user.email)wipeLocal();
 cfg.user=user;LS.set('aim.user',user);if(!S.userName&&user.name){S.userName=user.name;saveS()}
 showLogin(false);toast('أهلًا '+(user.name||''));loadCfg()}
let termsOk=!!LS.get('aim.terms',false);
const DOCS={terms:['شروط الاستخدام',`<div class="doc"><h4>1. القبول</h4><p>باستخدامك aiseek فإنك توافق على هذه الشروط. إن لم توافق فلا تستخدم الخدمة.</p><h4>2. الاستخدام المسموح</h4><ul><li>الاستخدام الشخصي والمشروع للمحادثة والبحث والكتابة والبرمجة.</li><li>يُمنع استخدام الخدمة في أي نشاط غير قانوني أو مسيء أو لإيذاء الآخرين أو لمحاولة اختراق الخدمة أو إساءة استغلالها.</li></ul><h4>3. المحتوى</h4><p>الردود مولّدة بالذكاء الاصطناعي وقد تحتوي أخطاء؛ تحقق من المعلومات المهمة قبل الاعتماد عليها. أنت مسؤول عما تطلبه وعما تفعله بالنتائج.</p><h4>4. الحساب</h4><p>تسجيل الدخول يتم عبر Google أو GitHub. يحق للإدارة إيقاف أي حساب يخالف الشروط أو تحديد حدّ يومي للاستخدام أو إيقاف الخدمة للصيانة.</p><h4>5. التغييرات</h4><p>قد نحدّث هذه الشروط وستظهر النسخة الأحدث هنا.</p></div>`],
 privacy:['سياسة الخصوصية',`<div class="doc"><h4>ما نجمعه</h4><ul><li>اسمك وبريدك وصورتك من حساب Google أو GitHub عند تسجيل الدخول.</li><li>الحساب بالبريد وكلمة السر: نحفظ بريدك واسمك وبصمة مشفّرة لكلمة السر، لا كلمة السر نفسها. لا نرسل رسائل تأكيد أو استعادة.</li><li>الدخول كضيف: لا نحتاج اسمك ولا بريدك، ومحادثاتك تبقى في متصفحك ولا تُحفظ في حسابنا، لكن رسائلك تُرسل إلى مزود النموذج للرد عليها. نحفظ بصمة مختصرة لعنوان شبكتك لتطبيق حدود الاستخدام.</li><li>محادثاتك وملفاتك وتفضيلاتك لتظهر لك من أي جهاز وتكتمل المهام الطويلة أثناء غيابك.</li><li>سجلات تقنية مختصرة (أوقات الدخول وحالات المهام والأخطاء) لتشغيل الخدمة وحمايتها.</li></ul><h4>كيف نستخدمها</h4><p>لتشغيل الخدمة وتحسين جودتها ومنع إساءة الاستخدام. نرسل نص طلبك إلى نماذج الذكاء الاصطناعي ومحركات البحث اللازمة لتنفيذه.</p><h4>التحكم ببياناتك</h4><ul><li>من الإعدادات يمكنك تصدير بياناتك أو حذف كل محادثاتك أو حذف حسابك نهائيًا.</li><li>لا نبيع بياناتك.</li></ul></div>`]};
function openDoc(k){const d=DOCS[k];if(d)openSheet(d[0],d[1])}
function setTerms(v,keep){termsOk=!!v;if(!keep)LS.set('aim.terms',termsOk);const t=$('#lgt');t.classList.toggle('on',termsOk);t.setAttribute('aria-checked',termsOk);$('#lgg').classList.toggle('off',!termsOk||!cfg.google);$('#lgp').classList.toggle('off',!termsOk);$('#lgh').classList.toggle('off',!termsOk||!cfg.github);$('#lgh').hidden=!cfg.github}
function termsHint(){const t=$('#lgt');t.classList.remove('shake');void t.offsetWidth;t.classList.add('shake');loginMsg('وافق على الشروط وسياسة الخصوصية للمتابعة')}
$('#lggi').innerHTML=GSVG;
const GHSVG='<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.1.79-.25.79-.56v-2c-3.2.7-3.87-1.37-3.87-1.37-.52-1.33-1.28-1.69-1.28-1.69-1.04-.71.08-.7.08-.7 1.15.08 1.76 1.18 1.76 1.18 1.03 1.76 2.69 1.25 3.35.96.1-.74.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.28 1.18-3.09-.12-.29-.51-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.76 0c2.2-1.49 3.17-1.18 3.17-1.18.62 1.59.23 2.76.11 3.05.74.81 1.18 1.83 1.18 3.09 0 4.42-2.69 5.39-5.25 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5z"/></svg>';
$('#lghi').innerHTML=GHSVG;
const ghGo=()=>{if(!termsOk)return termsHint();if(!cfg.github)return loginMsg('تسجيل الدخول بـ GitHub غير مفعّل بعد');location.href='/api/github'};
$('#lgh').onclick=ghGo;$('#lgh').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();ghGo()}};
/* رسالة العودة من GitHub */
try{const u=new URL(location.href),er=u.searchParams.get('lgerr');if(er){u.searchParams.delete('lgerr');history.replaceState(null,'',u.pathname+(u.search||'')+u.hash);setTimeout(()=>{showLogin(true);loginMsg(er)},60)}}catch{}
$('#lgt').onclick=e=>{const a=e.target.closest('a[data-doc]');if(a){e.stopPropagation();openDoc(a.dataset.doc);return}setTerms(!termsOk);if(termsOk)loginMsg('')};
$('#lgt').onkeydown=e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();setTerms(!termsOk)}};
$('#lgg').onclick=e=>{if(!termsOk)termsHint();else if(!cfg.google)loginMsg('تسجيل الدخول بجوجل غير مفعّل بعد')};
function initGoogle(){
 const slot=$('#gbtn'),guest=$('#gguest'),note=$('#gnote');setTerms(termsOk,true);
 guest.hidden=!(cfg.guest||(!cfg.google&&!cfg.github));
 const lp=$('#lgp');lp.hidden=!cfg.password;lp.classList.toggle('off',!termsOk);
 if(!cfg.google){slot.innerHTML='';note.textContent=cfg.github?'':'تسجيل الدخول بجوجل غير مفعّل بعد';return}
 note.textContent='';
 const go=()=>{try{google.accounts.id.initialize({client_id:cfg.google,callback:onCred,auto_select:false,cancel_on_tap_outside:false,use_fedcm_for_prompt:true});
   slot.innerHTML='';const w=Math.max(200,Math.min(400,Math.round(slot.getBoundingClientRect().width)||320));google.accounts.id.renderButton(slot,{type:'standard',theme:'outline',size:'large',shape:'pill',text:'continue_with',locale:'ar',width:w})}catch{loginMsg('تعذّر تحميل تسجيل الدخول بجوجل')}};
 if(window.google&&google.accounts)return go();
 if(gisReq)return;gisReq=true;const sc=document.createElement('script');sc.src='https://accounts.google.com/gsi/client';sc.async=true;sc.onload=go;sc.onerror=()=>{gisReq=false;loginMsg('تعذّر الاتصال بخدمة Google، تحقق من الشبكة')};document.head.appendChild(sc)}
function authGate(){
 if(!cfg.reachable)return;
 if(cfg.user)LS.set('aim.user',cfg.user);else if(cfg.google||cfg.github)LS.set('aim.user',null);
 showLogin((cfg.google||cfg.github)?!cfg.user:!LS.get('aim.guest',false))}
/* الدخول كضيف: مع تفعيل الحسابات يفتح الخادم جلسة ضيف بحدود استخدام، وبدونها دخول محلي فقط */
let guestBusy=false;
/* الدخول بالبريد وكلمة السر: نموذج واحد بوضعين (دخول / حساب جديد) */
let pwNew=false,pwBusy=false;
function pwForm(open){const f=$('#lgf');f.hidden=!open;f.parentElement.classList.toggle('pw',open);lgEl.classList.toggle('pw',open);loginMsg('');if(!open){f.reset();pwMode(false)}}
function pwMode(isNew){pwNew=isNew;$('#lf-name').hidden=$('#lf-pass2').hidden=$('#lf-hint').hidden=!isNew;
 $('#lf-pass').autocomplete=isNew?'new-password':'current-password';$('#lf-go').textContent=isNew?'إنشاء الحساب':'تسجيل الدخول';$('#lf-mode').textContent=isNew?'عندي حساب':'إنشاء حساب جديد';loginMsg('')}
const pwOpen=()=>{if(!termsOk)return termsHint();pwForm(true);$('#lf-email').focus()};
$('#lgp').onclick=pwOpen;$('#lgp').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();pwOpen()}};
$('#lf-mode').onclick=()=>pwMode(!pwNew);
$('#lf-back').onclick=()=>pwForm(false);
$('#lgf').onsubmit=async e=>{e.preventDefault();
 if(!termsOk)return termsHint();
 const email=$('#lf-email').value.trim(),password=$('#lf-pass').value;
 if(!email||!password)return loginMsg('اكتب البريد وكلمة السر');
 if(pwNew&&password.length<8)return loginMsg('كلمة السر 8 أحرف على الأقل');
 if(pwNew&&password!==$('#lf-pass2').value)return loginMsg('كلمتا السر غير متطابقتين');
 if(pwBusy)return;pwBusy=true;$('#lf-go').disabled=true;loginMsg('');
 try{const res=await fetch('/api/auth',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(pwNew?{register:true,email,password,name:$('#lf-name').value.trim()}:{login:true,email,password})});
  const j=await res.json().catch(()=>({}));if(!res.ok||!j.user)throw new Error(j.error||'تعذّر تسجيل الدخول');
  pwForm(false);signedIn(j.user)}
 catch(err){loginMsg(err.message)}finally{pwBusy=false;$('#lf-go').disabled=false}};
$('#gguest').onclick=async()=>{
 if(!cfg.google&&!cfg.github){LS.set('aim.guest',true);showLogin(false);return}
 if(!termsOk)return termsHint();
 if(guestBusy)return;guestBusy=true;loginMsg('');
 try{const res=await fetch('/api/auth',{method:'POST',headers:{'Content-Type':'application/json'},body:'{"guest":true}'});
  const j=await res.json().catch(()=>({}));if(!res.ok||!j.user)throw new Error(j.error||'تعذّر الدخول كضيف');
  cfg.user=j.user;LS.set('aim.user',j.user);showLogin(false);toast('دخلت كضيف');loadCfg()}
 catch(e){loginMsg(e.message)}finally{guestBusy=false}};
async function doLogout(){try{await fetch('/api/auth',{method:'POST',headers:{'Content-Type':'application/json'},body:'{"logout":true}'})}catch{}
 runs.forEach(r=>{r.noCancel=true;r.ctl.abort();if(r.srv)runs.delete([...runs.entries()].find(e=>e[1]===r)[0])});if(cfg.server)wipeLocal();cfg.user=null;cfg.server=false;LS.set('aim.user',null);LS.set('aim.guest',false);try{google.accounts.id.disableAutoSelect()}catch{}showLogin(true);showAnnc()}
/* عرض أولي سريع قبل وصول الإعدادات: من دون حساب محفوظ ولا ضيف تظهر شاشة الدخول فورًا */
showLogin(!LS.get('aim.user',null)&&!LS.get('aim.guest',false));

document.addEventListener('visibilitychange',()=>{
 if(document.hidden){hiddenAt=Date.now();runs.forEach(r=>{r.hid=true});saveC()}
 else{hiddenAt=0;if(runs.size){getWake();
  /* عند العودة من الخلفية: إن كان البث قد مات أثناء الغياب (لا تقدّم منذ مدة) نُلغيه ونعيد المحاولة تلقائيًا */
  if(Date.now()-lastProg>25000){runs.forEach(r=>{if(r.srv)return;r.resume=true;r.ctl.abort()})}}}});
addEventListener('pagehide',()=>saveC());
if(cur)applyConvoMode(cur);
renderPills();renderFiles();renderChat();updateSend();loadCfg();
/* بعد العودة: استعادة أي مهمة كانت جارية، حتى لو كانت في محادثة غير معروضة */
(function resume(){
 const pending=[];
 convos.forEach(c=>{
  for(let i=c.messages.length-1;i>=0;i--){
   const l=c.messages[i];
   if(l&&l.role==='assistant'&&l._int){
    const u=c.messages[i-1];
    if(u&&u.role==='user'){delete l._int;pending.push({convo:c,user:u})}
    break;
   }
  }
 });
 if(pending.length)setTimeout(()=>pending.forEach(x=>enqueueTurn(x.convo,x.user)),500);
})();

/* إملاء صوتي حقيقي عبر Web Speech (يظهر الزر فقط إذا دعمه المتصفح) */
(function(){const SR=window.SpeechRecognition||window.webkitSpeechRecognition,b=$('#mic');if(!b||!SR)return;b.hidden=false;b.innerHTML=ic('mic',20);
 let rc=null,base='';
 b.onclick=()=>{if(rc){try{rc.stop()}catch{}return}
  rc=new SR();rc.lang='ar-SA';rc.interimResults=true;rc.continuous=true;base=ta.value?ta.value.replace(/\s*$/,' '):'';
  rc.onresult=e=>{let t='';for(let i=0;i<e.results.length;i++)t+=e.results[i][0].transcript;ta.value=base+t;ta.dispatchEvent(new Event('input',{bubbles:true}))};
  rc.onerror=e=>toast(e.error==='not-allowed'||e.error==='service-not-allowed'?'اسمح باستخدام الميكروفون من إعدادات المتصفح':'تعذّر الإملاء الصوتي');
  rc.onend=()=>{rc=null;b.classList.remove('rec')};
  try{rc.start();b.classList.add('rec')}catch{rc=null}};
})();
