'use strict';
/* التحديث الحيّ: دمج DOM، تمرير، زر الإرسال
   ملف عادي (ليس وحدة): تتشارك الملفات النطاق العام بترتيب التحميل في index.html. */
setInterval(()=>{document.querySelectorAll('.rot[data-rot],.vrb[data-rot]').forEach(e=>{try{const a=JSON.parse(e.dataset.rot);if(a&&a.length){const t=a[Math.floor(Date.now()/700)%a.length];if(e.textContent!==t){e.textContent=t;swp(e)}}}catch{}})},350);
function assistantHtml(m){
 const live=m.status==='running',n=m.sources.length,allI=m.items.slice(),items=allI.filter(x=>x.type!=='fop'&&x.type!=='todo');
 let h=`<div class="amsg" data-mid="${m.id}">`;
 if(m.agent&&m.web){h+=webBlocks(m,allI.filter(x=>x.type!=='todo'),live)}
 else if(m.agent){h+=agentBlocks(m,allI.filter(x=>x.type!=='todo'),live)}
 else if(items.length){ /* الشات العادي: كتلة واحدة موحّدة للتفكير والبحث */
  const thinking=live&&!m.answer,hasWeb=items.some(isWebIt),runI=items.some(x=>x.status==='running'),
   open=thinkOpen(m),win=thinking&&!m.ui.full,
   dur=fmtDur(m.thinkMs||1000),
   label=thinking?(items.some(x=>isWebIt(x)&&x.status==='running')?'يتصفح الويب':'التفكير'):(m.thinkMs>0&&m.status!=='stopped'?`تم التفكير لمدة ${dur}`:'التفكير');
  h+=`<button class="th ${thinking?'live':''} ${open?'open':''} ${thinking&&m.ui.full?'full':''}" data-act="toggle-think"><span><span class="tic ${label==='يتصفح الويب'?'ks':'kb'}">${ic(label==='يتصفح الويب'?'search':'bulb',16)}</span>${label}</span><span class="tl-ic">${ic(win?'updown':'chev',18)}</span></button>`;
  if(open)h+=`<div class="twin ${win?'win':''} ${hasWeb?'':'sm'}"><div class="tl">${timelineHtml(m,items)}${thinking&&!runI?'<div class="st"><span class="dot"></span></div>':''}</div></div>`}
 if(m.note)h+=`<div class="sd" style="margin:0 0 6px">${esc(m.note)}</div>`;
 if(m.answer&&m.byDiff&&m.by)h+=`<div class="by">كُتبت بواسطة ${esc((MB[m.by]||{}).label||m.by)}</div>`;
 const ops=m.agent?'':opsHtml(m,allI);if(ops)h+=ops;
 if(m.phase&&!m.agent)h+=`<div class="fop run sendf"><span class="fic2 kd">${ic('edit',18)}</span><span class="shim">${esc(m.phase)}</span></div>`;
 if(m.afiles&&m.afiles.length&&!m.web)h+=latestInMsg(m).filter(f=>f.sent).map(f=>fileCard({k:'mf',id:f.id},m)).join('');
 if(m.gen&&m.gen.length)h+=m.gen.map((g,gi)=>genCard(m,g,gi)).join('');
 if(m.answer&&!(m.agent&&live))h+=`<div class="ans">${md(m.answer,n,m)}</div>${live&&!m.agent?'<div class="dots sm" aria-label="يكتب"><i></i><i></i><i></i></div>':''}`;
 else if(live&&!m.agent&&!allI.length&&!ops&&!m.phase&&!m.liveThink&&!(m.liveOps&&m.liveOps.length))h+=`<div class="dots"><i></i><i></i><i></i></div>`;
 if(m.agent&&live&&!m.web)h+=MASCOT;
 if(m.status==='error')h+=`<div class="errbox">${esc(m.error||'حدث خطأ')}<br><button data-act="retry">إعادة المحاولة</button></div>`;
 if(m.status==='stopped'&&!m.answer&&!items.length)h+=`<div class="errbox">أُوقف قبل اكتمال الرد.</div>`;
 if(n&&m.answer)h+=`<button class="srcchip" data-act="sources"><span>${n} صفحة ويب</span>${favHtml(m.sources)}</button>`;
 if(!live)h+=`<div class="acts"><button class="ib" data-act="share" aria-label="مشاركة">${ic('share',22)}</button><button class="ib ${speaking===m.id?'on':''}" data-act="tts" aria-label="قراءة">${ic('spk',22)}</button><button class="ib ${m.fb===-1?'on':''}" data-act="fb-down" aria-label="غير مفيد">${ic('down',22)}</button><button class="ib ${m.fb===1?'on':''}" data-act="fb-up" aria-label="مفيد">${ic('up',22)}</button><button class="ib" data-act="regen" aria-label="إعادة التوليد">${ic('ref',22)}</button><button class="ib" data-act="copy" aria-label="نسخ" ${m.answer?'':'disabled'}>${ic('copy',22)}</button></div>`;
 return h+'</div>'}
/* شخصية الوكيل: رأس بعينين تتلفّت وتتحرك يمينًا ويسارًا أسفل آخر العمل؛ تظهر طوال التنفيذ وتختفي مع النتيجة النهائية */
const MASCOT='<div class="mascot" aria-hidden="true"><svg viewBox="0 0 40 40"><g class="hw"><path class="bd" d="M20 3.5a15.5 15.5 0 1 1-8.6 28.4L6.2 37l1.6-7.4A15.5 15.5 0 0 1 20 3.5z" transform="translate(2 -1) scale(.9)"/><g class="ey"><ellipse class="ew" cx="14.6" cy="18" rx="2.5" ry="3.3"/><ellipse class="ew" cx="25.4" cy="18" rx="2.5" ry="3.3"/></g></g></svg></div>';
const greetText=()=>webOn()?'ما الموقع الذي نبنيه اليوم؟':agentOn()?'ما الذي نبنيه اليوم؟':'كيف أساعدك اليوم؟';
/* مرساة الإرسال (الوكيل): رسالتك تصعد لأعلى الشاشة فيظهر الشريط الأول تحتها مباشرة، ولا تقفز الشاشة للأسفل مع نمو العمل */
let anchorMid=null,basePad=null,anchorLock=false;
function applyAnchor(scrollToo){if(!anchorMid)return false;const el=chat.querySelector(`[data-mid="${anchorMid}"]`);if(!el){clearAnchor();return false}
 if(basePad===null){const keep=chat.style.paddingBottom;chat.style.paddingBottom='';basePad=parseFloat(getComputedStyle(chat).paddingBottom)||0;chat.style.paddingBottom=keep}
 const curPad=chat.style.paddingBottom?parseFloat(chat.style.paddingBottom):basePad;/* لا نصفّر الحشوة قبل القياس: التصفير يقصّ التمرير ويضيّع المرساة */
 const cb=chat.getBoundingClientRect(),eb=el.getBoundingClientRect(),top=eb.top-cb.top;
 const below=chat.scrollHeight-(chat.scrollTop+top)-(curPad-basePad);/* ارتفاع المحتوى الحقيقي من رأس رسالتك حتى آخره */
 const np=basePad+Math.max(0,chat.clientHeight-below-12);
 if(Math.abs(np-curPad)>0.5)chat.style.paddingBottom=np+'px';
 if(scrollToo)chat.scrollTop=chat.scrollTop+top-12;return true}
function clearAnchor(){anchorMid=null;basePad=null;anchorLock=false;try{chat.style.paddingBottom=''}catch{}}
function renderChat(forceBottom){
 const near=forceBottom||chat.scrollHeight-chat.scrollTop-chat.clientHeight<140;
 chat.innerHTML=!cur||!cur.messages.length?`<div class="empty"><span class="gt">${esc(greetText())}</span><span class="logo">${logo(30)}</span></div>`:cur.messages.map(m=>m.role==='user'?userHtml(m):assistantHtml(m)).join('');
 $('#app').classList.toggle('home',!cur||!cur.messages.length);try{renderModeChip()}catch{}syncComposer();LS.set('aim.cur',cur?cur.id:'');
 $('#title').textContent=cur?.title||'دردشة جديدة';
 $('#shareBtn').classList.toggle('dim',!cur?.messages.some(m=>m.answer));
 renderNotice();
 cur?.messages.forEach(m=>{if(m.role==='assistant'&&m.status==='running')syncTw(m)});syncGlow();
 renderPtop();updMeter();
 if(anchorMid&&applyAnchor(true)){onScroll();return}
 if(near)chat.scrollTop=chat.scrollHeight;onScroll()}
function syncTw(m){const el=chat.querySelector(`[data-mid="${m.id}"]`);if(!el)return;
 el.querySelectorAll('.twin.win').forEach(w=>{
  if(!w._b){w._b=1;w.addEventListener('scroll',()=>{w._pin=w.scrollHeight-w.scrollTop-w.clientHeight<30},{passive:true});w.scrollTop=w.scrollHeight;return}
  if(w._pin!==false)w.scrollTop=w.scrollHeight})}
/* تحديث جزئي: يُبقي عقدة النافذة نفسها (فلا يضيع التمرير باللمس) ويستبدل الأجزاء المتغيرة فقط */
function patchMsg(el,html){const t=document.createElement('div');t.innerHTML=html;const nu=t.firstElementChild;if(!nu)return el;
 const a=[...el.children],b=[...nu.children],k=n=>n.tagName+'.'+(n.className||'').split(' ')[0];
 if(a.length!==b.length||a.some((x,i)=>k(x)!==k(b[i]))){el.replaceWith(nu);return nu}
 b.forEach((n,i)=>{const o=a[i];
  if(o.classList.contains('twin')){o.className=n.className;const ot=o.firstElementChild,nt=n.firstElementChild;if(ot&&nt&&ot.innerHTML!==nt.innerHTML)ot.innerHTML=nt.innerHTML}
  else if(o.outerHTML!==n.outerHTML){if(o.classList.contains('rblock'))morph(o,n);else o.replaceWith(n)}});
 return el}
/* دمج متداخل: يُبقي العقد الموجودة (فلا تُعاد أنيميشنات التوهج والدوران) ويحدّث ما تغيّر فقط، وتُنشأ العقد الجديدة فتظهر بحركتها */
function swp(p){if(p&&p.classList&&(p.classList.contains('rot')||p.classList.contains('rl'))){p.classList.remove('swp');void p.offsetWidth;p.classList.add('swp')}}
function morph(o,n){
 if(o.nodeType!==1||n.nodeType!==1||o.tagName!==n.tagName){o.replaceWith(n);return}
 if(o.outerHTML===n.outerHTML)return;
 for(const a of [...o.attributes])if(!n.hasAttribute(a.name))o.removeAttribute(a.name);
 for(const a of [...n.attributes])if(o.getAttribute(a.name)!==a.value)o.setAttribute(a.name,a.value);
 const oc=[...o.childNodes],nc=[...n.childNodes],k=Math.min(oc.length,nc.length);
 for(let i=0;i<k;i++){const x=oc[i],y=nc[i];
  if(x.nodeType===3&&y.nodeType===3){if(x.nodeValue!==y.nodeValue){x.nodeValue=y.nodeValue;swp(x.parentNode)}}
  else if(x.nodeType===1&&y.nodeType===1&&x.tagName===y.tagName)morph(x,y);
  else x.replaceWith(y)}
 for(let i=k;i<nc.length;i++)o.appendChild(nc[i]);
 for(let i=oc.length-1;i>=k;i--)oc[i].remove()}
function syncGlow(){const home=$('#app').classList.contains('home');cbox.classList.toggle('glow',!isRun()&&(home||(document.activeElement===ta&&!!ta.value.trim())))}
function updateLive(){const m=cur?.messages[cur.messages.length-1];if(!m||m.role!=='assistant')return;
 const el=chat.querySelector(`[data-mid="${m.id}"]`);if(!el)return renderChat();
 const near=chat.scrollHeight-chat.scrollTop-chat.clientHeight<140;
 patchMsg(el,assistantHtml(m));
 syncTw(m);syncGlow();renderPtop();updMeter();refreshSum();
 if(runs.size&&Date.now()-lastSave>20000){lastSave=Date.now();(window.requestIdleCallback||setTimeout)(()=>saveC(),{timeout:4000})}
 if(anchorMid&&applyAnchor(anchorLock)){onScroll();return}
 if(near)chat.scrollTop=chat.scrollHeight;onScroll()}
function rerender(m){const el=chat.querySelector(`[data-mid="${m.id}"]`);if(!el)return;if(m.role==='user'){const t=document.createElement('div');t.innerHTML=userHtml(m);el.replaceWith(t.firstElementChild);return}patchMsg(el,assistantHtml(m));syncTw(m);refreshSum();if(bpId)renderBp(false)}
function onScroll(){$('#scrollbtn').classList.toggle('show',chat.scrollHeight-chat.scrollTop-chat.clientHeight>240)}
chat.addEventListener('scroll',onScroll,{passive:true});
/* حين يمرّر المستخدم بنفسه نتوقف عن إعادة تثبيت رسالته لأعلى الشاشة */
['wheel','touchmove','keydown'].forEach(ev=>chat.addEventListener(ev,()=>{anchorLock=false},{passive:true}));
$('#scrollbtn').onclick=()=>{clearAnchor();chat.scrollTo({top:chat.scrollHeight,behavior:'smooth'})};
function updateSend(){const has=ta.value.trim()||files.length;
 const stp=isRun()&&!has;sendBtn.classList.toggle('stop',!!stp);
 if(stp){sendBtn.innerHTML=ic('stopo',24);sendBtn.classList.remove('dim')}
 else{sendBtn.innerHTML=ic('send',22);sendBtn.classList.toggle('dim',!has)}
 syncComposer();syncGlow();updMeter()}
