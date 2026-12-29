'use strict';
/* وضع الوكيل: الشريط المندمج والمشاريع
   ملف عادي (ليس وحدة): تتشارك الملفات النطاق العام بترتيب التحميل في index.html. */
/* ═══ وضع الوكيل: الشريط المندمج تحت الشات + المشاريع ═══ */
const agentOn=()=>{const m=MB[S.model];return !!(m&&m.agent&&!m.locked&&proOk())};
const projName=id=>((S.projects||[]).find(x=>x.id===id)||{}).name||'';
const EFFORT={off:'إيقاف',low:'خفيف',mid:'متوسط',high:'عالٍ',max:'أقصى'},
 EFFDESC={off:'يبدأ فورًا بلا أي تفكير',low:'تفكير خفيف جدًا: جملة أو اثنتان',mid:'تفكير قصير: فهم الطلب وخطة',high:'تفكير موسّع: بدائل وتوقّع الأخطاء وتقييم بعد كل أداة',max:'تفكير هائل: مقارنة مناهج وتحقق ذاتي وتدقيق بعد كل خطوة'},
 effOf=()=>EFFORT[S.effort]?S.effort:'mid';
/* مستوى التفكير الفعلي: للوكيل S.effort وللمحادثة العادية S.effortChat (الافتراضي إيقاف) — يتحكم فعليًا في طول التفكير وعدد الجولات */
const thinkLvl=()=>fileOn()?effOf():(EFFORT[S.effortChat]?S.effortChat:'off');
function setEffort(v){if(!EFFORT[v])return;if(fileOn())S.effort=v;else S.effortChat=v;S.deepThink=thinkLvl()!=='off'}
function ctxInfo(){const L=130000;let ch=0,fc=0;(cur?cur.messages:[]).forEach(m=>{ch+=(m.text||'').length+(m.answer||'').length;[...(m.afiles||[]),...(m.files||[])].forEach(f=>{if(!f.img)fc+=(f.content||f.text||'').length})});const msg=Math.round(ch/3.2),fil=Math.round(fc/3.2),sys=2600,tools=1800,t=msg+fil+sys+tools;return{t,L,msg,fil,sys,tools,p:Math.min(100,Math.round(t/L*100))}}
const kfmt=n=>n>=1e6?(n/1e6).toFixed(1)+'M':n>=1000?(n/1000).toFixed(1)+'K':String(n);
const meterSvg=p=>{const c=2*Math.PI*6;return`<svg viewBox="0 0 16 16"><circle class="tk" cx="8" cy="8" r="6"/><circle class="fl" cx="8" cy="8" r="6" stroke-dasharray="${(c*p/100).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 8 8)"/></svg>`};
function lastTodo(){const ms=cur?cur.messages:[];for(let i=ms.length-1;i>=0;i--){const it=(ms[i].items||[]).filter(x=>x.type==='todo').pop();if(it&&it.list&&it.list.length)return{list:it.list,mid:ms[i].id,run:ms[i].status==='running'}}return null}
function statTurns(){const ms=cur?cur.messages:[];let st=0;ms.forEach(m=>{if(m.role==='assistant')st+=(m.items||[]).filter(x=>x.type==='fop'||x.type==='cmd'||isWebIt(x)).length});return{turns:ms.filter(m=>m.role==='user').length,steps:st}}
function updMeter(){const m=$('#ameter');if(!m)return;const c=ctxInfo();m.classList.toggle('hi',c.p>=80);m.innerHTML=meterSvg(c.p)+c.p+'%';const t=$('#aturns');if(t){const k=statTurns();t.innerHTML=ic('gauge',16)+`${k.turns} ${k.turns===1?'دور':'أدوار'} · ${k.steps} ${k.steps===1?'خطوة':'خطوات'}`}}
function renderPtop(){const el=$('#ptop');if(!el)return;const td=agentOn()&&!webOn()?lastTodo():null;if(!td){el.hidden=true;el.innerHTML='';return}
 el.hidden=false;const L=td.list,d=L.filter(x=>x.s==='done').length,open=S.ptopMode?S.ptopMode==='open':!!td.run;el.classList.toggle('open',open);
 const html=`<button class="ph" data-act="ptop-toggle" aria-expanded="${open}">${ic('list',16)}<span>خطة العمل</span><span class="c" dir="ltr">${d} / ${L.length}</span>${ic('cdown',15).replace('<svg','<svg class="cv"')}</button><div class="pbar"><i style="width:${L.length?Math.round(d/L.length*100):0}%"></i></div>${open?`<div class="pl">${L.map(x=>`<div class="pti ${x.s}"><span class="ptc">${x.s==='done'?ic('check',11):x.s==='doing'?'<i class="spin"></i>':''}</span><span class="ptt">${esc(x.t)}</span></div>`).join('')}</div>`:''}`;
 if(el._h!==html){el._h=html;el.innerHTML=html;const pl=el.querySelector('.pl');if(pl){const dn=pl.querySelector('.pti.doing');if(dn)dn.scrollIntoView({block:'nearest'})}}}
function renderStrip(){const web=webOn(),on=agentOn()&&!web,app=$('#app'),st=$('#astrip'),ctl=$('#actl'),ch=$('#achips');if(!app||!st)return;app.classList.toggle('agent',on||web);app.classList.toggle('webm',web);st.hidden=!on;if(ctl)ctl.hidden=!on;if(!on){if(ch)ch.hidden=true;renderPtop();try{renderModeChip()}catch{}return}
 if(S.proj&&!projName(S.proj))S.proj='';const pn=projName(S.proj),ro=S.amode==='ro',m=MB[S.model]||{};
 const keep=document.querySelector('.pmenu');
 ctl.innerHTML=`<button class="asel ${ro?'ro':''}" data-act="perm-menu" aria-label="الصلاحيات" title="${ro?'قراءة فقط':'صلاحيات كاملة'}">${ic(ro?'eye':'shield',18)}${ic('cdown',13).replace('<svg','<svg class="cd"')}</button>`;
 /* شات الوكيل مبسّط: لا عدّادات ولا نقاط؛ شريحتان تظهران فقط عند وجود مشروع أو وضع الخطة (الباقي داخل زر +) */
 const chips=[];if(pn)chips.push(`<button class="achip" data-act="proj-menu" aria-label="مساحة العمل">${ic('folder',17)}<b>${esc(pn)}</b>${ic('cdown',13).replace('<svg','<svg class="cd"')}</button>`);
 if(S.aplan)chips.push(`<button class="achip" data-act="mode-menu" aria-label="الوضع">${ic('list',17)}<b>وضع الخطة</b>${ic('cdown',13).replace('<svg','<svg class="cd"')}</button>`);
 ch.innerHTML=chips.join('');ch.hidden=!chips.length;st.innerHTML='';st.hidden=true;
 renderPtop();try{renderModeChip()}catch{}}
function fmenu(btn,html,onclick,o){o=o||{};if(document.querySelector('.pmenu')){closePMenu();if(o.toggle!==false)return}const m=document.createElement('div');m.className='pmenu'+(o.wide?' wide':'');m.innerHTML=html;document.body.appendChild(m);
 const r=btn.getBoundingClientRect();
 if(o.wide){const cbr=(document.querySelector('.cbox')||btn).getBoundingClientRect();m.style.bottom=(innerHeight-cbr.top+8)+'px';m.style.maxHeight=Math.max(180,cbr.top-20)+'px';m.style.setProperty('right',Math.max(12,innerWidth-r.right-4)+'px','important');m.style.setProperty('left','auto','important')}
 else{if(o.below){m.style.top=(r.bottom+8)+'px';m.style.bottom='auto'}else m.style.bottom=(innerHeight-r.top+8)+'px';const w=m.offsetWidth,cx=r.left+r.width/2;m.style.left=Math.max(8,Math.min(innerWidth-w-8,cx-w/2))+'px';m.style.right='auto'}
 m.addEventListener('click',e=>{const x=e.target.closest('[data-v]');if(x&&onclick){const k=x.dataset.v;closePMenu();onclick(k)}});setTimeout(()=>document.addEventListener('pointerdown',pmOut,true),0);return m}
const prow=(v,i,t,d,on)=>`<button class="pr ${on?'on':''}" data-v="${v}">${ic(i,19)}<b class="t">${t}</b>${d?`<span class="d">${d}</span>`:''}${on?`<span class="chk">${ic('check',16)}</span>`:''}</button>`;
function openPermMenu(b){const c=S.amode==='ro'?'ro':'full';
 fmenu(b,prow('full','shield','صلاحيات كاملة','يكتب الملفات ويشغّل الأوامر',c==='full')+prow('ro','eye','قراءة فقط','يقرأ ويشرح دون تعديل',c==='ro'),v=>{S.amode=v;saveS();prefsSoon();renderStrip()})}
function openModeMenu(b){const big=(v,t,d,on)=>`<button class="pr big ${on?'on':''}" data-v="${v}"><span style="flex:1"><b class="t" style="display:block">${t}</b><small>${d}</small></span>${on?`<span class="chk">${ic('check',16)}</span>`:''}</button>`;
 fmenu(b,big('std','الوضع القياسي','للعمل مع الشيفرة والملفات والمعلومات: بحث وتحرير وأوامر طرفية وأدوات أخرى حسب الحاجة.',!S.aplan)+big('plan','وضع الخطة','يحلّل المهمة ويقرأ الملفات ويكتب خطة مرتبة في أعلى الشات دون تعديل أي شيء، ثم تنتظر موافقتك.',!!S.aplan),v=>{S.aplan=v==='plan';saveS();prefsSoon();renderStrip()},{wide:false})}
function openEffortMenu(b){const c=thinkLvl();fmenu(b,Object.keys(EFFORT).map(k=>prow(k,'bolt',EFFORT[k],EFFDESC[k],c===k)).join(''),v=>{setEffort(v);saveS();prefsSoon();renderStrip();renderModelBtn()})}
