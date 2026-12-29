'use strict';
/* v3.40 — بصريات: ألوان أنواع الملفات، انتقال المحادثات وهيكل التحميل، عارض صور بالإصبعين،
   معاينة HTML حية داخل بطاقة الملف، لوحة ترقية وضع المهمة، هزة الخطأ، اهتزاز الإنجاز، انتقال ورقة الملخص.
   ملف عادي (ليس وحدة): يُحمَّل بعد باقي الملفات ويعيد تعريف دوال قليلة بإحاطتها. */

/* ═══ ألوان موحّدة لأنواع الملفات ═══ */
const FKIND={html:'#e8793a',htm:'#e8793a',css:'#9a6af2',scss:'#c76494',js:'#e5c54d',mjs:'#e5c54d',cjs:'#e5c54d',jsx:'#5fc3e4',ts:'#4a8df0',tsx:'#4a8df0',json:'#c9a24a',py:'#4ea5d9',md:'#9aa0a6',txt:'#9aa0a6',pdf:'#e5584e',doc:'#4a8df0',docx:'#4a8df0',xls:'#3fb27f',xlsx:'#3fb27f',csv:'#3fb27f',zip:'#b08657',png:'#d86fb0',jpg:'#d86fb0',jpeg:'#d86fb0',gif:'#d86fb0',webp:'#d86fb0',svg:'#d86fb0',sh:'#7fcf8e',sql:'#5ec4c4',php:'#8892bf',java:'#e07b53',go:'#5bc0de',rs:'#e0875a',c:'#6a9fd8',cpp:'#6a9fd8',vue:'#41b883',yml:'#cb6b6b',yaml:'#cb6b6b',xml:'#e8a24a'};
const fkColor=ext=>FKIND[String(ext||'').toLowerCase().replace(/^\./,'')]||'#9aa0a6';
const fkExt=name=>String(name||'').split('.').length>1?String(name).split('.').pop():'';

/* ═══ هزة الخطأ + اهتزاز الإنجاز ═══ */
function haptic(p){try{if(navigator.vibrate&&matchMedia('(pointer:coarse)').matches)navigator.vibrate(p)}catch{}}
{const _f=finishSrv;finishSrv=function(convo,a,um,run,retry){const r=_f.apply(this,arguments);try{if(a&&a.status==='done')haptic([14,50,22]);else if(a&&a.status==='error')haptic([30,40,30])}catch{}return r}}
new MutationObserver(ms=>{for(const m of ms)for(const n of m.addedNodes){if(n.nodeType!==1)continue;const e=n.classList&&n.classList.contains('errbox')?n:n.querySelector&&n.querySelector('.errbox');if(e&&!e.dataset.shk){e.dataset.shk=1;e.classList.add('shk')}}}).observe(document.body,{childList:true,subtree:true});

/* ═══ انتقال المحادثات + هيكل التحميل ═══ */
const SKL='<div class="skl" aria-hidden="true"><i class="u"></i><i class="a w1"></i><i class="a w2"></i><i class="a w3"></i><i class="u s"></i><i class="a w1"></i><i class="a w2"></i></div>';
function chatIn(){const c=$('#chat');if(!c)return;c.classList.remove('cin');void c.offsetWidth;c.classList.add('cin');setTimeout(()=>c.classList.remove('cin'),320)}
let openTok=0;
{const _oc=openConvo;openConvo=function(id){const c=convos.find(x=>x.id===id),ch=$('#chat'),tok=++openTok,before=cur;
 const go=()=>{if(tok!==openTok)return;_oc(id);try{unstick(cur)}catch{}ch&&ch.querySelectorAll('.skl').forEach(x=>x.remove());chatIn()};
 if(c&&ch&&c.messages&&c.messages.length>=14&&!(cur&&cur.id===id)){ch.insertAdjacentHTML('beforeend',SKL);requestAnimationFrame(()=>requestAnimationFrame(()=>{if(tok!==openTok||cur!==before){ch.querySelectorAll('.skl').forEach(x=>x.remove());if(tok===openTok)go();return}go()}))}
 else go()}}

/* ═══ عارض صور: تكبير بالإصبعين، سحب، نقرتان، سحب للأسفل للإغلاق ═══ */
function imgViewer(src,cap){if(!src)return;const d=document.createElement('div');d.className='ivw';
 d.innerHTML=`<img src="${esc(src)}" alt="" draggable="false"><button class="ib ivx" aria-label="إغلاق">${ic('close',22)}</button>${cap?`<div class="ivc">${esc(cap)}</div>`:''}`;
 const im=d.querySelector('img');let sc=1,tx=0,ty=0,ps=new Map(),d0=0,s0=1,sx=0,sy=0,t0x=0,t0y=0,drag=0,lastTap=0;
 const ap=(anim)=>{im.style.transition=anim?'transform .22s cubic-bezier(.2,.8,.2,1)':'none';im.style.transform=`translate(${tx}px,${ty}px) scale(${sc})`};
 const close=()=>{document.removeEventListener('keydown',esc2);d.classList.add('out');setTimeout(()=>d.remove(),180)};
 const clamp=()=>{if(sc<=1){tx=0;if(!drag)ty=0;return}const r=im.getBoundingClientRect(),w=innerWidth,h=innerHeight,mx=Math.max(0,(r.width/sc*sc-w)/2),my=Math.max(0,(r.height-h)/2);tx=Math.max(-mx,Math.min(mx,tx));ty=Math.max(-my,Math.min(my,ty))};
 const dist=()=>{const [a,b]=[...ps.values()];return Math.hypot(a.x-b.x,a.y-b.y)};
 d.addEventListener('pointerdown',e=>{if(e.target.closest('.ivx'))return;d.setPointerCapture&&d.setPointerCapture(e.pointerId);ps.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(ps.size===2){d0=dist();s0=sc}else{sx=e.clientX;sy=e.clientY;t0x=tx;t0y=ty;drag=0;const n=Date.now();if(n-lastTap<280){sc=sc>1?1:2.6;tx=ty=0;ap(true);lastTap=0}else lastTap=n}});
 d.addEventListener('pointermove',e=>{if(!ps.has(e.pointerId))return;ps.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(ps.size===2){sc=Math.max(1,Math.min(6,s0*dist()/d0));clamp();ap(false)}
  else if(ps.size===1){const dx=e.clientX-sx,dy=e.clientY-sy;if(sc>1){tx=t0x+dx;ty=t0y+dy;clamp();ap(false)}else if(Math.abs(dy)>Math.abs(dx)||drag){drag=1;ty=dy;tx=0;im.style.transition='none';im.style.transform=`translate(0,${ty}px) scale(${1-Math.min(.25,Math.abs(ty)/1400)})`;d.style.background=`rgba(0,0,0,${Math.max(.25,.94-Math.abs(ty)/500)})`}}});
 const up=e=>{ps.delete(e.pointerId);if(ps.size<2)d0=0;
  if(!ps.size){if(drag&&sc<=1){if(Math.abs(ty)>110)return close();ty=0;d.style.background='';drag=0;ap(true)}else if(sc<=1.02){sc=1;tx=ty=0;ap(true)}else{clamp();ap(true)}}};
 d.addEventListener('pointerup',up);d.addEventListener('pointercancel',up);
 d.addEventListener('wheel',e=>{e.preventDefault();sc=Math.max(1,Math.min(6,sc*(e.deltaY<0?1.12:.9)));clamp();ap(false)},{passive:false});
 d.addEventListener('click',e=>{if(e.target.closest('.ivx'))close()});
 const esc2=e=>{if(e.key==='Escape'){document.removeEventListener('keydown',esc2);close()}};document.addEventListener('keydown',esc2);
 document.body.appendChild(d)}
genView=function(g){if(g&&g.img)imgViewer(g.img,g.prompt)};

/* ═══ لوحة وضع المهمة لغير المشتركين (كاروسيل) ═══ */
const TPAGES=[
 {t:'تعرّف على وضع المهمة',s:'أعطه مهمة وسيتولى العمل: يبني الملفات، يشغّل الأوامر، يبحث ويتحقق، خطوة بخطوة حتى التسليم.',v:()=>'<div class="tp-hero"><i></i><i></i><i></i><div class="tp-sat">'+['term','doc','globe','search'].map((n,k)=>`<b style="--a:${k*90}deg"><span>${ic(n,18)}</span></b>`).join('')+'</div><span class="core">'+ic('flow',46)+'</span></div>'},
 {t:'أنجز المزيد',s:'يخطط للمهمة وينفذ كل خطوة ويعرض لك التقدم لحظة بلحظة، وأنت تتابع من هاتفك.',v:()=>'<div class="tp-list"><div class="tp-pb"><i></i></div>'+['بناء الموقع كاملًا','تشغيل الاختبارات والفحوص','إصلاح الأخطاء تلقائيًا','تسليم الملفات جاهزة'].map((x,i)=>`<div class="tp-row" style="--d:${i*1.35}s"><span class="tp-st2"><i class="sp"></i><b>${ic('check',14)}</b></span><em>${x}</em></div>`).join('')+'</div>'},
 {t:'أدوات حقيقية في بيئة معزولة',s:'طرفية وملفات وبحث وتصفح ولقطات شاشة وتوليد صور، كلها في خدمة مهمتك.',v:()=>'<div class="tp-grid">'+[['term','طرفية'],['doc','ملفات'],['search','بحث'],['globe','تصفح'],['camera','لقطات'],['imgplus','صور'],['code','كود'],['bolt','سرعة']].map(([i,l],k)=>`<div class="tp-ic" data-k="${i}" style="--d:${k*0.12}s;--w:${k*0.32}s"><span>${ic(i,26)}${i==='camera'?'<i></i>':''}</span><small>${l}</small></div>`).join('')+'</div>'},
 {t:'يتحقق من عمله',s:'يشغّل الاختبارات ويقرأ الأخطاء ويصلحها بنفسه قبل أن يسلّمك النتيجة.',v:()=>'<div class="tp-term"><div class="tp-tb"><i></i><i></i><i></i><span>terminal</span></div><div class="tp-tbody" dir="ltr">'+[['','$ npm test'],['tb-bad','✕ 2 tests failed'],['tb-ed','✎ Editing 2 files…'],['','$ npm test'],['tb-ok','✓ All tests passed']].map(([c,l],k)=>`<div class="tq tq${k+1} ${c}">${l}</div>`).join('')+'<span class="tp-cur"></span></div></div>'}];
let tpEl=null;
function closeTaskPanel(){if(!tpEl)return;const e=tpEl;tpEl=null;e.classList.add('out');setTimeout(()=>e.remove(),220)}
function openTaskPanel(){if(tpEl)return;try{closeModelMenu()}catch{}
 const d=document.createElement('div');d.className='tpanel';let pg=0;
 d.innerHTML=`<div class="tp-bg"></div><button class="ib tp-x" aria-label="إغلاق">${ic('close',22)}</button><div class="tp-body"><div class="tp-ico">${ic('flow',22)}</div><div class="tp-pages">${TPAGES.map((p,i)=>`<section class="tp-pg" data-i="${i}"><h2>${p.t}</h2><p>${p.s}</p><div class="tp-vis">${p.v()}</div></section>`).join('')}</div><div class="tp-inc">مشمولة مع باقة Pro</div><div class="tp-nav"><button class="tp-ar" data-d="-1" aria-label="السابق">${ic('chev',20)}</button><div class="tp-dots">${TPAGES.map((_,i)=>'<i></i>').join('')}</div><button class="tp-ar nx" data-d="1" aria-label="التالي">${ic('chev',20)}</button></div><button class="tp-cta" type="button">ترقية</button></div>`;
 const ps=[...d.querySelectorAll('.tp-pg')],dots=[...d.querySelectorAll('.tp-dots i')],prev=d.querySelector('.tp-ar:not(.nx)'),nxt=d.querySelector('.tp-ar.nx');
 const show=i=>{pg=Math.max(0,Math.min(TPAGES.length-1,i));ps.forEach((p,k)=>{p.classList.toggle('on',k===pg);p.classList.toggle('pre',k<pg)});dots.forEach((x,k)=>x.classList.toggle('on',k===pg));prev.disabled=pg===0;nxt.disabled=pg===TPAGES.length-1};
 d.addEventListener('click',e=>{if(e.target.closest('.tp-x'))return closeTaskPanel();const a=e.target.closest('.tp-ar');if(a&&!a.disabled)return show(pg+(+a.dataset.d)*(document.dir==='rtl'||getComputedStyle(d).direction==='rtl'?1:1));
  if(e.target.closest('.tp-cta')){closeTaskPanel();const a2=document.createElement('a');a2.href=tgUrl();a2.target='_blank';a2.rel='noopener noreferrer';document.body.appendChild(a2);a2.click();a2.remove()}});
 let x0=0,y0=0;d.addEventListener('touchstart',e=>{x0=e.touches[0].clientX;y0=e.touches[0].clientY},{passive:true});
 d.addEventListener('touchend',e=>{const dx=e.changedTouches[0].clientX-x0,dy=e.changedTouches[0].clientY-y0;if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.4)show(pg+(dx>0?1:-1));else if(dy>110&&Math.abs(dy)>Math.abs(dx)*1.5)closeTaskPanel()},{passive:true});
 const kd=e=>{if(!tpEl){document.removeEventListener('keydown',kd);return}if(e.key==='Escape')closeTaskPanel();else if(e.key==='ArrowLeft')show(pg+1);else if(e.key==='ArrowRight')show(pg-1)};document.addEventListener('keydown',kd);
 document.body.appendChild(d);tpEl=d;show(0);
 let k=0;const auto=setInterval(()=>{if(!tpEl){clearInterval(auto);return}},1000)}
/* غير المشترك يضغط «مهمة» فتظهر اللوحة (لا اشتراك مفاجئ ولا حجب)؛ المشترك يدخل الوضع ويكتب مباشرة */
shakeTask=function(){openTaskPanel()};

/* ═══ أفعال: نسخ مع ✓ ، فتح/طيّ بطاقة الكود ، تكبير المعاينة ═══ */
H['copy-code']=b=>{const c=b.closest('.code');if(!c)return;copyText(c.querySelector('code').textContent);
 if(b.dataset.t)return;b.dataset.t=1;const o=b.innerHTML;b.innerHTML=ic('check',18);b.classList.add('ok');setTimeout(()=>{b.innerHTML=o;b.classList.remove('ok');delete b.dataset.t},1600)};
H['code-more']=b=>{const c=b.closest('.code');if(!c)return;const k=c.dataset.ck,on=!c.classList.contains('open');if(on)CEXP.add(k);else CEXP.delete(k);
 c.classList.toggle('open',on);const s=b.querySelector('.cl');if(s)s.textContent=on?'طيّ':'عرض الكل'};
