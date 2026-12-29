'use strict';
/* شريط التنبيه عند اقتراب الحد
   ملف عادي (ليس وحدة): تتشارك الملفات النطاق العام بترتيب التحميل في index.html. */
/* ═══ شريط التنبيه عند اقتراب الحد (80%+) ═══ */
function limState(){const out=[],lim=cfg.limit||0;
 if(lim)out.push({k:'day',p:Math.round((cfg.used||0)/lim*100),t:'حدّك اليومي للرسائل'});
 const c=cfg.credits;if(c&&!c.unlimited){const tot=(c.monthly||0)+(c.bonus||0);if(tot>0)out.push({k:'cr',p:Math.round((1-(c.remaining||0)/tot)*100),t:'حدّ رصيد المهام'})}
 const tk=cfg.tokens;if(tk&&!tk.unlimited&&tk.cap>0)out.push({k:'tk',p:Math.round((tk.used||0)/tk.cap*100),t:'حدّ رصيد التوكن'});
 out.sort((a,b)=>b.p-a.p);return out[0]||null}
function renderNotice(){const el=$('#notice');if(!el)return;const s=limState();let h='';
 if(cfg.dbDown){const adm=cfg.user&&cfg.user.admin;if(el._h!=='db'+adm){el._h='db'+adm;el.innerHTML=`<div class="limbar hi" role="alert"><span>${adm?'قاعدة البيانات بلغت حدّ خطتها في Upstash فلا تُحمَّل النماذج المخصّصة ولا تعمل المحادثات بثبات. فعّل الترقية التلقائية أو ارفع الخطة من لوحة Upstash.':'بعض النماذج غير متاحة مؤقتًا بسبب ضغط على الخادم. جرّب بعد قليل.'}</span></div>`}return}
 if(s&&s.p>=80){const lvl=s.p>=99?99:s.p>=90?90:80,key=s.k+':'+new Date().toISOString().slice(0,s.k==='day'?10:7)+':'+lvl;let dis='';try{dis=localStorage.getItem('aim.limdis')||''}catch{}
  if(dis!==key)h=`<div class="limbar ${lvl>=99?'hi':''}" role="status" data-lk="${key}"><span>${lvl>=99?'وصلتَ إلى':'اقتربتَ من'} ${s.t} — ${Math.min(100,s.p)}%${lvl>=99?'. قد تتوقف الإرسالات قريبًا.':''}</span><button data-limx aria-label="إغلاق">${ic('close',16)}</button></div>`}
 if(el._h!==h){el._h=h;el.innerHTML=h}}
document.addEventListener('click',e=>{const x=e.target.closest('[data-limx]');if(!x)return;const bar=x.closest('.limbar');try{localStorage.setItem('aim.limdis',bar.dataset.lk)}catch{}bar.remove();const n=$('#notice');if(n)n._h=''});
const tokText=()=>{const t=cfg.tokens;return !t?'':t.unlimited?'غير محدود':`المتبقي ${Number(t.remaining).toLocaleString('en-US')} من ${Number(t.cap).toLocaleString('en-US')}`};
const tokShort=()=>{const t=cfg.tokens;return !t?'':t.unlimited?'غير محدود':`<bdi dir="ltr">${kfmt(t.remaining)} / ${kfmt(t.cap)}</bdi> متبقٍ`};
function openModelPop(b){const m=MB[S.model]||{},tt=tokText();
 fmenu(b,`<button class="pr" data-v="model"><b class="t">النموذج</b><span class="v">${esc(m.label||'')}${ic('chev',14)}</span></button><button class="pr" data-v="effort"><b class="t">الجهد</b><span class="v">${EFFORT[effOf()]}${ic('chev',14)}</span></button>${tt?`<div class="pr" style="pointer-events:none"><b class="t">التوكن</b><span class="v">${tokShort()}</span></div>`:''}`,v=>{if(v==='model')setTimeout(()=>openModelMenu($('#mchip')||b),0);else setTimeout(()=>openEffortMenu($('#mchip')||b),0)})}
/* ورقة «إضافة»: ثلاث مربعات (ملفات/صور/كاميرا) وسطر واحد لتشغيل البحث */
function openAddSheet(){closeSheet();const d=document.createElement('div');d.className='back';
 d.innerHTML=`<div class="asheet" role="dialog" aria-label="إضافة إلى المحادثة"><div class="grab"></div><div class="ah"><button class="ib" data-close aria-label="إغلاق">${ic('close',22)}</button><b>إضافة إلى المحادثة</b><span class="ib"></span></div>
 <div class="atiles"><button class="atile" data-a="file"><span class="ci">${ic('fileup',26)}</span>ملفات</button><button class="atile" data-a="photo"><span class="ci">${ic('photo',26)}</span>صور</button><button class="atile" data-a="cam"><span class="ci">${ic('camera',26)}</span>الكاميرا</button></div>
 <button class="arow" data-a="search" role="switch" aria-checked="${!!S.smartSearch}">${ic('globe',22)}<span class="grow">البحث في الويب<small>يبحث المساعد في الإنترنت عند الحاجة</small></span><span class="tg ${S.smartSearch?'on':''}"></span></button></div>`;
 d.addEventListener('click',e=>{if(e.target===d||e.target.closest('[data-close]'))return closeSheet();
  const b=e.target.closest('[data-a]');if(!b)return;const a=b.dataset.a;
  if(a==='search'){S.smartSearch=!S.smartSearch;saveS();prefsSoon();renderPills();b.setAttribute('aria-checked',!!S.smartSearch);b.querySelector('.tg').classList.toggle('on',!!S.smartSearch);return}
  closeSheet();if(a==='file')$('#file').click();else if(a==='photo')$('#photo').click();else if(a==='cam')$('#cam').click()});
 document.body.appendChild(d);sheetEl=d}
function openAddMenu(b){
 const md=modeNow(),lk=modeLocked(),pro=proOk(),think=thinkLvl()!=='off';
 const row=(v,i,t,d,o)=>{o=o||{};return`<button class="pr mrow ${o.on?'on':''} ${o.dis?'dis':''}" data-v="${v}" role="${o.tg?'switch':'menuitem'}" ${o.tg?`aria-checked="${!!o.on}"`:''}>${ic(i,20)}<span class="mt"><b>${t}</b>${d?`<small>${d}</small>`:''}</span>${o.lock?`<span class="lkb">${ic('lock',11)}${o.lock}</span>`:''}${o.tg?`<span class="tg ${o.on?'on':''}"></span>`:''}${o.chk?`<span class="chk">${ic('check',16)}</span>`:''}</button>`};
 const dis=lk?{dis:true}:{};
 fmenu(b,row('file','clip','رفع مرفق','ملف أو صورة أو كاميرا')+'<hr>'
  +row('agent','flow','وضع الوكيل','يخطط للمهام وينجزها ذاتيًا',{...dis,on:md==='agent',chk:md==='agent',lock:pro?'':'Pro'})
  +row('web','code','تطوير الويب','يكتب الكود ويرسله ملفات جاهزة',{...dis,on:md==='web',chk:md==='web'})
  +row('img','imgplus','إنشاء صورة','صف الصورة وسأرسمها',{on:md==='img',chk:md==='img'})
  +'<hr>'
  +(!agentOn()&&cfg.hasSearch!==false?row('search','globe','بحث الويب','يبحث في الإنترنت عند الحاجة',{tg:true,on:!!S.smartSearch}):'')
  +row('think','atom','التفكير','يفكّر قبل الرد لنتائج أفضل',{tg:true,on:think}),v=>{
  if(v==='file')$('#file').click();
  else if(v==='agent'||v==='web'||v==='img')setModeSel(v);
  else if(v==='search'){S.smartSearch=!S.smartSearch;saveS();prefsSoon();renderPills();setTimeout(()=>openAddMenu($('#attach')||b),0)}
  else if(v==='think'){const on=thinkLvl()!=='off';if(on){S.effPrev=thinkLvl();setEffort('off')}else setEffort(S.effPrev&&S.effPrev!=='off'&&EFFORT[S.effPrev]?S.effPrev:'mid');saveS();prefsSoon();renderModelBtn();renderStrip();setTimeout(()=>openAddMenu($('#attach')||b),0)}},{wide:true})}
/* «المزيد»: كل ما لا يلزم ظهوره دائمًا في شريط الكتابة */
function openMoreMenu(b){const ag=agentOn();
 fmenu(b,(ag?`<div class="sec">التخطيط</div>${prow('goal','target','هدف','تحديد أو عرض هدف المهمة الطويلة')}${prow('plan','list',S.aplan?'إيقاف الخطة':'خطة','الدخول إلى وضع الخطة أو الخروج منه')}<div class="sec">العمل</div>${prow('proj','folder','المشروع',esc(projName(S.proj)||'بدون مشروع'))}${prow('perm','shield','الصلاحيات',S.amode==='ro'?'قراءة فقط':'صلاحيات كاملة')}`:'')+`<div class="sec">الوسائط</div>${prow('genimg','imgplus','إنشاء صور','اكتب الوصف فقط · 3 صور كل 5 ساعات')}<div class="sec">عام</div>${prow('think','bolt','مستوى التفكير',EFFORT[thinkLvl()])}${prow('export','dl','تصدير','تنزيل المحادثة وملفاتها')}`,v=>{
  if(v==='genimg')setImgMode(true);
  else if(v==='plan'){S.aplan=!S.aplan;saveS();prefsSoon();renderStrip();toast(S.aplan?'وضع الخطة مفعّل':'وضع الخطة متوقف')}
  else if(v==='goal')setGoal();
  else if(v==='proj')setTimeout(()=>openProjMenu($('#attach')||b),0);
  else if(v==='perm')setTimeout(()=>openPermMenu($('#attach')||b),0);
  else if(v==='think')setTimeout(()=>openEffortMenu($('#attach')||b),0);
  else if(v==='export')exportConvo()},{wide:true})}
function setGoal(){const g=prompt('هدف المهمة الطويلة (يبقى حاضرًا للوكيل في كل خطوة):',(cur&&cur.goal)||'');if(g===null||!cur)return;cur.goal=g.trim().slice(0,600);saveC();toast(cur.goal?'تم حفظ الهدف':'أُزيل الهدف')}
function exportConvo(){if(!cur||!cur.messages.length)return toast('لا شيء لتصديره');
 let md='# '+(cur.title||'محادثة')+'\n\n';cur.messages.forEach(m=>{if(m.role==='user')md+='## المستخدم\n\n'+(m.text||'')+'\n\n';else{md+='## المساعد\n\n'+(m.answer||'')+'\n\n';(m.afiles||[]).forEach(f=>{if(f.state==='done')md+='### ملف: '+f.name+'\n\n```\n'+f.content+'\n```\n\n'})}});
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([md],{type:'text/markdown;charset=utf-8'}));a.download=(cur.title||'chat').slice(0,40).replace(/[\\/:*?"<>|]/g,'_')+'.md';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)}
function openCtxMenu(b){const c=ctxInfo(),row=(col,t,n)=>`<div class="cr"><i style="background:${col}"></i>${t}<span>~${kfmt(n)}</span></div>`;
 fmenu(b,`<div class="cr" style="padding-top:10px"><b style="font-weight:600">${c.p}%</b> من السياق المستخدم<span>~${kfmt(c.t)} / ${kfmt(c.L)}</span></div><div class="cbar"><i style="width:${Math.max(c.p,1)}%"></i></div>${row('#b6b8c0','التعليمات',c.sys)}${row('#a78bfa','تعريفات الأدوات',c.tools)}${row('#5686fe','الرسائل',c.msg)}${row('#41c977','الملفات',c.fil)}<div class="cr" style="color:var(--muted);font-size:12.5px;padding-bottom:10px">تقدير تقريبي؛ يلخّص التطبيق الأقدم تلقائيًا عند الامتلاء.</div>`,null,{wide:true})}
function setProj(id){S.proj=id||'';if(cur)cur.proj=S.proj;saveS();prefsSoon();if(cur)saveC();renderStrip()}
function closePMenu(){const m=document.querySelector('.pmenu');if(m)m.remove();document.removeEventListener('pointerdown',pmOut,true)}
function pmOut(e){if(!e.target.closest('.pmenu')&&!e.target.closest('[data-act$=-menu],#attach'))closePMenu()}
function openProjMenu(btn){if(document.querySelector('.pmenu'))return closePMenu();
 const m=document.createElement('div');m.className='pmenu';
 const draw=()=>{m.innerHTML=`<button class="pr ${!S.proj?'on':''}" data-p="">${ic('folder',17)}بدون مشروع${!S.proj?`<span class="chk">${ic('check',16)}</span>`:''}</button>`+(S.projects||[]).map(x=>`<div class="pr ${S.proj===x.id?'on':''}" data-p="${x.id}" role="button">${ic('folder',17)}<span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis">${esc(x.name)}</span>${S.proj===x.id?`<span class="chk">${ic('check',16)}</span>`:`<button class="rm" data-rm="${x.id}" aria-label="حذف">${ic('trash',15)}</button>`}</div>`).join('')+`<hr><form class="pr" data-new style="gap:6px"><input placeholder="مشروع جديد…" maxlength="40" style="flex:1;min-width:0;background:#0003;border:1px solid var(--line);border-radius:9px;color:var(--text);padding:7px 10px;font:inherit;font-size:14.5px"><button class="rm" style="color:#d2b48a" aria-label="إضافة">${ic('plus',18)}</button></form>`};
 draw();document.body.appendChild(m);
 const r=btn.getBoundingClientRect();m.style.right=Math.max(8,innerWidth-r.right)+'px';m.style.bottom=(innerHeight-r.top+8)+'px';
 m.addEventListener('click',e=>{const rm=e.target.closest('[data-rm]');if(rm){e.stopPropagation();S.projects=(S.projects||[]).filter(x=>x.id!==rm.dataset.rm);convos.forEach(c=>{if(c.proj===rm.dataset.rm)c.proj=''});saveS();prefsSoon();draw();renderStrip();return}
  const pr=e.target.closest('[data-p]');if(pr&&!e.target.closest('form')){setProj(pr.dataset.p);closePMenu()}});
 m.addEventListener('submit',e=>{e.preventDefault();const i=m.querySelector('input'),n=i.value.trim();if(!n)return;S.projects=S.projects||[];if(S.projects.length>=30)return toast('حد المشاريع 30');const id=uuidv7().slice(-10);S.projects.push({id,name:n.slice(0,40)});setProj(id);closePMenu()});
 setTimeout(()=>document.addEventListener('pointerdown',pmOut,true),0)}
function renderPills(){renderModelBtn();renderStrip();try{syncComposer()}catch{}const p=$('#pills');
 if(!p.firstChild)p.innerHTML=`<button class="pill" data-pill="deep" title="تفكير طبيعي عميق، ويستعين بنموذج أو أكثر عند الحاجة (اضغط مطولًا لاختيار النماذج المساعدة)">${ic('atom',16)}تفكير عميق</button>`;
 p.querySelector('[data-pill=deep]').classList.toggle('on',thinkLvl()!=='off')}
