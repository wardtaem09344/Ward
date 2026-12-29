'use strict';
/* الاتصال بالخادم والبث (SSE) وإرسال الرسائل
   ملف عادي (ليس وحدة): تتشارك الملفات النطاق العام بترتيب التحميل في index.html. */
/* ═══════════════ الاتصال والبث ═══════════════ */
function conn(){return{url:'/api/chat',headers:{'Content-Type':'application/json',Accept:'text/event-stream'}}}
function extractDelta(d){if(d==null)return'';if(typeof d==='string')return d;if(typeof d.content==='string')return d.content;
 const c=d.choices&&d.choices[0];if(c){const v=c.delta?.content??c.message?.content??c.text;if(typeof v==='string')return v}
 if(typeof d.text==='string')return d.text;if(typeof d.delta==='string')return d.delta;if(d.data&&typeof d.data==='object')return extractDelta(d.data);return''}
function httpErr(st,body){let b=body||'';try{const j=JSON.parse(b);b=j.error||j.message||b}catch{}
 const m={400:'طلب غير صالح',401:'انتهت جلستك، سجّل الدخول من جديد',403:'مرفوض (403): الرمز أو الصلاحيات غير كافية',404:'المسار أو النموذج غير موجود',413:'الطلب كبير جدًا',429:'تجاوزت حد الطلبات (429)',500:'خطأ داخلي في الخدمة',502:'تعذّر الوصول للخدمة الأصلية',503:'الخدمة غير متاحة مؤقتًا',504:'انتهت مهلة البوابة'}[st]||`خطأ HTTP ${st}`;
 return new Error(`${m}${b?` — ${String(b).slice(0,160)}`:''}`)}

/* يرسل نصًا إلى نموذج ويبثّ الرد. opts.stopWhen(textSoFar) توقف البث مبكرًا (عندما يطلب النموذج أداة). */
async function callModel(key,text,outer,onText,sid,opts={}){
 const M=MB[key]||MB.deepseek,c=conn();
 const body=JSON.stringify({sessionId:S.sessionOverride||sid,userMessageId:S.userMsgOverride||uuidv7(),aiMessageId:uuidv7(),model:M.builtin===false?'custom:'+key:M.id,text,restrictedType:'FREE_USER',sessionType:'NORMAL'});
 const k=new AbortController();let timedOut=false,user=false,idle,early=false;
 const onAbort=()=>{user=true;k.abort()};outer.aborted?onAbort():outer.addEventListener('abort',onAbort,{once:true});
 const arm=ms=>{clearTimeout(idle);idle=setTimeout(()=>{timedOut=true;k.abort()},ms||45000)};
 const mapErr=e=>{if(user){const x=new Error('أوقفه المستخدم');x.aborted=true;return x}
  if(timedOut)return new Error('انتهت المهلة: النموذج لا يرد');
  if(e instanceof TypeError)return new Error('تعذّر الاتصال بالخادم، تحقق من الشبكة وأعد المحاولة.');
  return e};
 arm(opts.first||25000);
 try{
  let res;try{res=await fetch(c.url,{method:'POST',headers:c.headers,body,signal:k.signal})}catch(e){throw mapErr(e)}
  if(!res.ok){if(res.status===401){cfg.user=null;LS.set('aim.user',null);if(cfg.google||cfg.github)showLogin(true)}let b='';try{b=(await res.text()).slice(0,300)}catch{}throw httpErr(res.status,b)}
  const ct=res.headers.get('content-type')||'';
  let full='',raw='',buf='',saw=false,srvErr='';
  const handle=line=>{if(!line.startsWith('data:'))return;saw=true;const p=line.slice(5).trim();if(!p||p==='[DONE]')return;
   let d;try{d=JSON.parse(p)}catch{return}
   const t=extractDelta(d);if(t){full+=t;onText(full)}else if(d&&typeof d==='object'){const e=d.error||d.errorMessage;if(typeof e==='string')srvErr=e;else if(e&&e.message)srvErr=e.message}};
  if(res.body&&res.body.getReader){
   const rd=res.body.getReader(),dec=new TextDecoder();
   try{for(;;){const{done,value}=await rd.read();if(done)break;arm(45000);const ch=dec.decode(value,{stream:true});if(raw.length<200000)raw+=ch;buf+=ch;
     let i;while((i=buf.indexOf('\n'))>=0){handle(buf.slice(0,i).replace(/\r$/,''));buf=buf.slice(i+1)}
     if(opts.stopWhen&&opts.stopWhen(full)){early=true;try{await rd.cancel()}catch{}break}}
    if(!early){buf+=dec.decode();if(buf)handle(buf.replace(/\r$/,''))}}catch(e){if(!early)throw mapErr(e)}
  }else{raw=await res.text();raw.split('\n').forEach(l=>handle(l.replace(/\r$/,'')))}
  if(!saw&&raw){try{const j=JSON.parse(raw),t=extractDelta(j);if(t){full=t;onText(full)}else srvErr=j.error||j.message||''}catch{if(/text\/plain/.test(ct)&&!/^\s*</.test(raw)){full=raw;onText(full)}}}
  if(!full.trim())throw new Error(srvErr?`رد فارغ — الخادم أعاد: ${String(srvErr).slice(0,160)}`:'رد فارغ من النموذج (قد يكون غير متاح أو الرمز/الجلسة غير صالحة)');
  return full;
 }finally{clearTimeout(idle);outer.removeEventListener('abort',onAbort)}}

async function checkModels(keys,onProgress){
 await Promise.all(keys.map(async k=>{const t0=Date.now();health[k]={checking:true};onProgress?.();
  const t=tmo(null,20000);
  try{const out=(await callModel(k,'قل مرحبا فقط',t.signal,()=>{},uuidv7(),{stopWhen:x=>x.trim().length>2,first:20000})).replace(/<think>[\s\S]*?<\/think>/g,'').trim();
   health[k]=out.length>2?{ok:true,ms:Date.now()-t0}:{ok:false,msg:'رد فارغ'}}
  catch(e){health[k]={ok:false,msg:e.aborted?'انتهت المهلة (20 ث)':e.message}}
  t.done();onProgress?.()}));
 saveH()}

let modelsSig='';
async function loadCfg(){
 if(S.mode!=='proxy'){cfg={reachable:false,hasSearch:false,hasRead:false};return}
 try{const h={};if(S.proxyKey)h['x-proxy-key']=S.proxyKey;
  const r=await fetch(S.proxyBase.replace(/\/$/,'')+'/api/config',{headers:h,signal:AbortSignal.timeout(5000)});
  if(!r.ok)throw 0;const j=await r.json();cfg={reachable:true,credits:j.credits||null,hasSearch:!!j.hasSearch,hasRead:!!j.hasRead,github:!!j.github,guest:!!j.guest,password:!!j.password,canPw:!!j.canChangePassword,google:j.google||'',user:j.user||null,server:!!j.server,announcement:j.announcement||null,maintenance:j.maintenance||'',disabledModels:j.disabledModels||[],picker:j.picker||null,defaultModel:j.defaultModel||'',popup:j.popup||null,plan:j.plan||null,telegram:j.telegram||'',logo:j.logo||null,term:j.term||'virtual',banned:!!j.banned,limit:j.limit||0,used:j.used||0,dbDown:!!j.dbDown,tokens:j.tokens||null,owner:!!j.owner};if(Array.isArray(j.models)&&j.models.length){const sig=JSON.stringify(j.models);if(sig!==modelsSig){modelsSig=sig;setModels(j.models)}}authGate();setTimeout(afterCfg,0)}catch{cfg={reachable:false,hasSearch:false,hasRead:false}}}
/* رصيد المتصفح والأوامر الحقيقية */
const crNum=n=>Number(n).toLocaleString('ar-EG');
function crText(){const c=cfg.credits;if(!c)return '';return c.unlimited?'∞':crNum(c.remaining)}
async function refreshCredits(){if(S.mode!=='proxy'||!cfg.user)return;try{const h={};if(S.proxyKey)h['x-proxy-key']=S.proxyKey;const r=await fetch(S.proxyBase.replace(/\/$/,'')+'/api/config',{headers:h,signal:AbortSignal.timeout(5000)});if(!r.ok)return;const j=await r.json();cfg.credits=j.credits||null;cfg.tokens=j.tokens||null;cfg.used=j.used||0;cfg.limit=j.limit||0;renderNotice()}catch{}}
function showAnnc(){try{if(typeof maintGuard==='function')maintGuard()}catch{}const el=$('#annc');if(!el)return;
 const m=cfg.maintenance?(cfg.user&&cfg.user.admin?{text:'وضع الصيانة مفعّل: المستخدمون يرون شاشة الصيانة وأنت مستثنى كمشرف. أوقفه من لوحة التحكم.',type:'warn',fixed:true}:{text:cfg.maintenance,type:'warn',fixed:true}):(cfg.announcement&&cfg.announcement.text?{text:cfg.announcement.text,type:cfg.announcement.type||'info'}:null);
 if(!m||(!m.fixed&&LS.get('aim.annc','')===m.text)){el.hidden=true;return}
 el.className=m.type;el.hidden=false;el.innerHTML=`<span>${esc(m.text)}</span>${m.fixed?'':`<button aria-label="إغلاق" data-annc-x>${ic('close',16)}</button>`}`;
 const x=el.querySelector('[data-annc-x]');if(x)x.onclick=()=>{LS.set('aim.annc',m.text);el.hidden=true}}
let cfgOnce=false;
/* شعار مخصص من لوحة التحكم: يستبدل رمز #aiLogo (فتتحدث كل مواضع الشعار) وأيقونة التبويب */
let logoOrig=null;
function applyLogo(l){const sym=document.getElementById('aiLogo');if(!sym)return;if(logoOrig===null)logoOrig=sym.innerHTML;
 const fav=document.querySelector('link[rel=icon]');
 if(!l||!l.data){sym.innerHTML=logoOrig;return}
 const img=l.bg==='tile'?`<rect width="64" height="64" rx="18" fill="${l.color||'#bc9970'}"/><image href="${l.data}" x="11" y="11" width="42" height="42" preserveAspectRatio="xMidYMid meet"/>`:`<image href="${l.data}" x="0" y="0" width="64" height="64" preserveAspectRatio="xMidYMid meet"/>`;
 sym.innerHTML=img;
 if(fav){const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${img}</svg>`;fav.type='image/svg+xml';fav.href='data:image/svg+xml,'+encodeURIComponent(svg)}}
/* الشعار المخصص يُحفظ محليًا ويُطبَّق فورًا عند التشغيل، فلا يظهر الشعار الافتراضي لثوانٍ قبل وصول الإعدادات */
try{const c=localStorage.getItem('aim.logo');if(c){const l=JSON.parse(c);if(l&&l.data)applyLogo(l)}}catch{}
function afterCfg(){
 try{if(cfg.reachable!==false){applyLogo(cfg.logo);try{if(cfg.logo&&cfg.logo.data)localStorage.setItem('aim.logo',JSON.stringify(cfg.logo));else localStorage.removeItem('aim.logo')}catch{try{localStorage.removeItem('aim.logo')}catch{}}}}catch{}
 showAnnc();
 if(!S.userName&&cfg.user&&!cfg.user.guest&&cfg.user.name){S.userName=cfg.user.name;saveS()}
 if(cfg.banned){showLogin(true);loginMsg('تم إيقاف هذا الحساب');return}
  if(S.wantModel&&cfg.reachable!==false){if(MB[S.wantModel]){S.model=S.wantModel;delete S.wantModel;saveS()}else if(MODELS.some(m=>m.prov)){delete S.wantModel;saveS();toast('النموذج المجاني الذي اخترته لم يعد متاحًا')}}
 if(/^[fg]_/.test(S.model)&&!MB[S.model]&&MODELS.some(m=>m.prov))toast('النموذج المجاني الذي اخترته لم يعد متاحًا');
 if(!MB[S.model]||(cfg.disabledModels||[]).includes(S.model)){const f=MODELS.find(m=>!m.draft&&!(cfg.disabledModels||[]).includes(m.key));if(f){S.model=f.key;saveS()}}
 fixLockedModel();renderPills();showPlan();maybePopup();
 if(!cfgOnce){cfgOnce=true;if(cfg.defaultModel&&MB[cfg.defaultModel]&&!LS.get('aim.settings',null)&&!(cfg.disabledModels||[]).includes(cfg.defaultModel)){S.model=cfg.defaultModel;saveS()}}
 if(srvMode()){resumeSrv();/* نربط المهام الجارية فورًا من النسخة المحلية دون انتظار تنزيل كل المحادثات */syncPull().then(resumeSrv)}else resumeSrv()}
