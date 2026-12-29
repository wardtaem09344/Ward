'use strict';
/* منتقي النموذج
   ملف عادي (ليس وحدة): تتشارك الملفات النطاق العام بترتيب التحميل في index.html. */
/* ═══════════════ منتقي النموذج (أعلى اليمين) ═══════════════ */
const modelSub=m=>`نموذج ${m.version||'—'}${m.desc?' · '+m.desc:''}`;
const modelName=m=>m.label+(m.version&&!String(m.label).toLowerCase().includes(String(m.version).toLowerCase())?' '+m.version:'');
/* مجموعات المنتقي من إعداد الخادم (cfg.picker): 3 نماذج + «المزيد» للمحادثة العادية وللوكيل */
function pickGroups(){const pk=cfg.picker;const has=k=>MB[k]&&!MB[k].draft&&!(cfg.disabledModels||[]).includes(k);
 let G;
 if(!pk){const ch=MODELS.filter(m=>!m.agent&&!m.draft),ag=MODELS.filter(m=>m.agent&&!m.draft);G={chat:ch.slice(0,3),chatMore:ch.slice(3),agent:ag.slice(0,3),agentMore:ag.slice(3),fast:new Set()}}
 else{const g=a=>(a||[]).filter(has).map(k=>MB[k]);G={chat:g(pk.chat),chatMore:g(pk.chatMore),agent:g(pk.agent),agentMore:g(pk.agentMore),fast:new Set(pk.fast||[])}}
 const inG=new Set([...G.chat,...G.chatMore,...G.agent,...G.agentMore].map(m=>m.key));
 G.chatMore=G.chatMore.concat(MODELS.filter(m=>m.draft&&!inG.has(m.key)));           // مسودات المشرف
 MODELS.forEach(m=>{if(!m.draft&&has(m.key)&&!inG.has(m.key)){(m.agent?G.agentMore:G.chatMore).push(m);inG.add(m.key)}});  // أي نموذج جديد يضيفه المشرف يظهر تلقائيًا في «المزيد»
 const cur=MB[S.model];if(cur&&!inG.has(cur.key)&&!cur.draft)(cur.agent?G.agentMore:G.chatMore).push(cur);  // نموذج قديم محفوظ لدى المستخدم
 return G}
const FASTI='<svg class="mk-fi" viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d="M13.2 2.5 5 13.2h5.6l-1 8.3 8.4-11.2h-5.7z"/></svg>';
function renderModelBtn(){
 if(cfg.plan&&!proOk()&&!webOn()&&MB[S.model]&&MB[S.model].agent){const k=modelFor('chat');if(k){S.model=k;saveS()}}
 const m=MB[S.model]||MODELS[0];if(!m)return;rememberModel();renderTabs();
 const b=$('#mpick');if(b){b.innerHTML=`<span class="mpn">${esc(m.label)}</span>${m.version?`<span class="mpv">${esc(m.version)}</span>`:''}${ic('cdown',16)}`;b.title=modelSub(m)}
 const c=$('#mchip');if(c){const fast=pickGroups().fast.has(m.key);c.innerHTML=`<small>${EFFORT[thinkLvl()]}</small><b>${esc(modelName(m))}</b>${fast?FASTI:''}`;c.title=modelSub(m)}}
function closeModelMenu(){document.querySelectorAll('.mm-back,.mmenu').forEach(x=>x.remove());['#mpick','#mchip'].forEach(q=>{const b=$(q);if(b)b.setAttribute('aria-expanded','false')});setTimeout(()=>{try{syncComposer()}catch{}},80)}
function openModelMenu(anc){
 if(document.querySelector('.mmenu'))return closeModelMenu();
 const anchor=anc&&anc.getBoundingClientRect?anc:($('#mchip')&&$('#mchip').offsetParent?$('#mchip'):$('#mpick'));
 const G=pickGroups(),fastK=G.fast;
 const check=ic('check',19);
 const row=m=>{const on=m.key===S.model,fast=fastK.has(m.key);
  return`<button class="mk-row ${on?'on':''} ${m.locked?'lk':''}" role="option" aria-selected="${on}" data-k="${esc(m.key)}"><span class="mk-t"><b>${esc(modelName(m))}${fast?FASTI:''}${m.locked?`<span class="lkb">${ic('lock',11)}Pro</span>`:''}${m.draft?'<span class="drf">مسودة</span>':''}</b>${m.desc?`<small>${esc(m.desc)}</small>`:''}</span><span class="mk-c">${on?check:''}</span></button>`};
 /* قائمة النماذج تتبع الوضع، وفيها أقوى النماذج فقط؛ «كودكس» مقفل خارج وضع الوكيل */
 const mode=modeNow(),effRow=`<div class="mk-sep"></div><button class="mk-row mk-more" data-eff="1"><b>مستوى التفكير</b><span class="mk-v">${EFFORT[thinkLvl()]}</span>${ic('chev',16)}</button>`;
 const cdx=m=>`<button class="mk-row lk" role="option" data-cdx="${esc(m.key)}"><span class="mk-t"><b>${esc(modelName(m))}<span class="lkb">${ic('lock',11)}وضع الوكيل</span></b>${m.desc?`<small>${esc(m.desc)}</small>`:''}</span></button>`;
 const all=G.agent.concat(G.agentMore),codex=all.filter(isCodex),AG=G.agent.filter(m=>!isCodex(m)).length?G.agent:all.filter(m=>!isCodex(m)).slice(0,3);
 /* نماذج المزودين المجانيين: سطر واحد يفتح قائمة ببحث، والمختار منها يظهر أعلى القائمة */
 const FREE=MODELS.filter(m=>m.prov&&(mode==='chat'?!m.agent:m.agent)),picked=FREE.find(m=>m.key===S.model);
 const freeRow=(picked?row(picked):'')+(FREE.length?`<div class="mk-sep"></div><button class="mk-row mk-more" data-free="1"><b>نماذج مجانية</b><span class="mk-v">${FREE.length}</span>${ic('chev',16)}</button>`:'');
 let h;
 if(mode==='agent')h=(G.agent.length?G.agent:AG).map(row).join('')+freeRow+effRow;
 else if(mode==='web')h=AG.filter(m=>!isCodex(m)).map(m=>row({...m,locked:false})).join('')+codex.map(cdx).join('')+freeRow+effRow;
 else h=G.chat.map(row).join('')+G.chatMore.filter(m=>m.draft).map(row).join('')+codex.map(cdx).join('')+freeRow+effRow;
 const back=document.createElement('div');back.className='mm-back';
 const menu=document.createElement('div');menu.className='mmenu mk';menu.setAttribute('role','listbox');menu.innerHTML=h;
 document.body.append(back,menu);
 const place=(el,r,w,above)=>{el.style.width=w+'px';el.style.left=Math.max(10,Math.min(r.left+r.width/2-w/2,innerWidth-w-10))+'px';
  if(above){el.style.bottom=(innerHeight-r.top+8)+'px';el.style.top='auto'}else{el.style.top=(r.bottom+8)+'px';el.style.bottom='auto'}};
 const r=anchor.getBoundingClientRect(),above=r.top>innerHeight/2;
 place(menu,r,Math.min(innerWidth-20,336),above);menu.style.maxHeight=Math.max(220,(above?r.top:innerHeight-r.bottom)-24)+'px';
 anchor.setAttribute('aria-expanded','true');
 const pick=k=>{const m=MB[k];if(!m)return;if(m.locked&&modeNow()!=='web'){closeModelMenu();return askSubscribe('نموذج «'+m.label+'» من نماذج الوكيل (Pro)')}S.model=k;saveS();prefsSoon();renderModelBtn();closeModelMenu();renderStrip();renderModelBtn()};
 const sub=(rowEl,html)=>{menu.querySelectorAll('.mmenu.sub').forEach(x=>x.remove());const d=document.createElement('div');d.className='mmenu mk sub';d.innerHTML=html;document.body.appendChild(d);
  const rr=rowEl.getBoundingClientRect(),mr=menu.getBoundingClientRect(),w=Math.min(innerWidth-20,300);d.style.width=w+'px';
  d.style.left=Math.max(10,Math.min(mr.left+34,innerWidth-w-10))+'px';const top=Math.max(10,Math.min(rr.top-8,innerHeight-d.offsetHeight-10));d.style.top=top+'px';d.style.bottom='auto';
  d.onclick=e=>{const x=e.target.closest('[data-k]'),ef=e.target.closest('[data-e]');if(x)pick(x.dataset.k);else if(ef){setEffort(ef.dataset.e);saveS();prefsSoon();closeModelMenu();renderStrip();renderModelBtn()}}};
 back.onclick=closeModelMenu;
 menu.onclick=e=>{const x=e.target.closest('[data-k]');if(x)return pick(x.dataset.k);
  const cx=e.target.closest('[data-cdx]');if(cx){closeModelMenu();if(!proOk())return openTaskPanel();if(modeLocked())return toast('«كودكس» يعمل في وضع الوكيل فقط؛ افتح دردشة جديدة بوضع الوكيل');setModeSel('agent');if(MB[cx.dataset.cdx]){S.model=cx.dataset.cdx;saveS();prefsSoon();renderModelBtn();renderStrip()}return}
  const fr=e.target.closest('[data-free]');if(fr){
   const groups=q=>{const by={};FREE.filter(m=>!q||(m.label+' '+m.prov).toLowerCase().includes(q)).forEach(m=>(by[m.prov]=by[m.prov]||[]).push(m));return Object.keys(by).map(p=>`<div class="mk-prov">${esc(p)}</div>`+by[p].map(row).join('')).join('')||'<div class="mk-prov">لا نتائج</div>'};
   sub(fr,`<input class="mk-q" type="search" placeholder="ابحث عن نموذج" aria-label="ابحث عن نموذج"><div class="mk-free">${groups('')}</div>`);
   const d=document.querySelector('.mmenu.sub');d.classList.add('freepop');const top=Math.max(10,Math.round(innerHeight*.12));d.style.top=top+'px';d.style.maxHeight=(innerHeight-top-12)+'px';
   d.querySelector('.mk-q').oninput=ev=>{d.querySelector('.mk-free').innerHTML=groups(ev.target.value.trim().toLowerCase())};return}
  const ef=e.target.closest('[data-eff]');if(ef){const c=thinkLvl();return sub(ef,Object.keys(EFFORT).map(k=>`<button class="mk-row ${k===c?'on':''}" data-e="${k}"><span class="mk-t"><b>${EFFORT[k]}</b><small>${EFFDESC[k]}</small></span><span class="mk-c">${k===c?check:''}</span></button>`).join(''))}};
}
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeModelMenu()});
document.addEventListener('click',e=>{const b=e.target.closest('#mpick,#mchip');if(b){e.stopPropagation();openModelMenu(b)}});
