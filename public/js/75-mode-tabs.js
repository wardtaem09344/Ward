'use strict';
/* أوضاع الدردشة: عادي | وكيل | تطوير ويب | إنشاء صورة — تُختار من قائمة «+» وتظهر كشريحة تحت صندوق الكتابة
   ملف عادي (ليس وحدة): تتشارك الملفات النطاق العام بترتيب التحميل في index.html. */
const lastModels=()=>{try{return JSON.parse(localStorage.getItem('aim.lastm')||'{}')||{}}catch{return{}}};
const webOn=()=>!!(S.web&&MB[S.model]&&MB[S.model].agent&&!MB[S.model].draft);
const fileOn=()=>agentOn()||webOn();          // محادثة ملفات على الخادم (وكيل أو تطوير ويب)
const modeNow=()=>IMGMODE?'img':webOn()?'web':agentOn()?'agent':'chat';
const modeLocked=()=>!!(cur&&cur.messages&&cur.messages.length);   // المحادثة تبقى بوضعها: لا تحويل بين العادي والوكيل والويب
const isCodex=m=>/codex|كودكس/i.test(String((m&&m.label)||''));
function rememberModel(){try{const m=MB[S.model];if(!m)return;const j=lastModels();j[m.agent?(webOn()?'web':'task'):'chat']=m.key;localStorage.setItem('aim.lastm',JSON.stringify(j))}catch{}}
/* kind: chat | task | web */
function modelFor(kind){const ok=k=>{const m=MB[k];if(!m||m.draft||(cfg.disabledModels||[]).includes(k))return false;
  if(kind==='chat')return!m.agent;if(kind==='web')return!!m.agent&&!isCodex(m);return!!m.agent&&!m.locked};
 const j=lastModels();if(ok(j[kind]))return j[kind];const G=pickGroups(),arr=kind==='chat'?G.chat.concat(G.chatMore):G.agent.concat(G.agentMore);const f=arr.find(m=>ok(m.key));return f?f.key:''}
/* يضبط وضع الواجهة (نموذج + علم الويب) دون أي رسالة أو حفظ للمحادثة */
function applyKind(kind){const k=modelFor(kind==='agent'?'task':kind);if(!k)return false;S.web=kind==='web';S.model=k;S.deepThink=thinkLvl()!=='off';if(!modeLocked())S.homeModel=kind==='chat'?k:(S.homeModel&&MB[S.homeModel]&&!MB[S.homeModel].agent?S.homeModel:'');return true}
let MODE_TOUCHED=false;
function setModeSel(m){MODE_TOUCHED=true;
 if(m==='img'){if(IMGMODE){setImgMode(false);return}
  if(!modeLocked()&&(webOn()||agentOn())){applyKind('chat');saveS();prefsSoon();renderStrip();renderModelBtn()}
  setImgMode(true);renderModeChip();return}
 if(IMGMODE)setImgMode(false);
 if(modeLocked())return toast('هذه المحادثة تبقى بوضعها الحالي؛ افتح دردشة جديدة لتغيير الوضع');
 if(m==='agent'&&!proOk())return openTaskPanel();
 if(m==='web'&&!srvMode())return toast('وضع تطوير الويب يحتاج حسابًا متصلًا بالإنترنت');
 const target=modeNow()===m?'chat':m;
 if(!applyKind(target))return toast('لا توجد نماذج متاحة لهذا الوضع الآن');
 saveS();prefsSoon();closeModelMenu();renderStrip();renderModelBtn();renderPills();renderModeChip();try{syncComposer()}catch{}}
const MODE_CHIP={agent:['flow','وضع الوكيل','a'],web:['code','تطوير الويب','w'],img:['imgplus','إنشاء صورة','i']};
function renderModeChip(){const c=$('#mdchip');if(!c)return;const m=modeNow(),d=MODE_CHIP[m];
 if(!d||(m!=='img'&&modeLocked())){c.hidden=true;c.innerHTML='';c._h='';c.dataset.m='';return}
 const lk=m!=='img'&&modeLocked(),h=`${ic(d[0],15)}<b>${d[1]}</b>${lk?'':`<span class="mx" data-mdx role="button" aria-label="إلغاء الوضع">${ic('close',12)}</span>`}`;
 if(c._h!==h||!c.firstChild){c._h=h;c.innerHTML=h}c.dataset.m=d[2];c.classList.toggle('lk',lk);c.hidden=false}
document.addEventListener('click',e=>{const x=e.target.closest&&e.target.closest('[data-mdx]');
 if(x){e.stopPropagation();const m=modeNow();if(m==='img')setImgMode(false);else setModeSel(m);return}
 const c=e.target.closest&&e.target.closest('#mdchip');if(c&&modeNow()==='agent')openMoreMenu(c)});
function renderTabs(){const g=document.querySelector('.empty .gt');if(g){const x=greetText();if(g.textContent!==x)g.textContent=x}try{renderModeChip()}catch{}}
/* توافق مع الاستدعاءات القديمة */
function setMode(kind){setModeSel(kind==='task'?'agent':kind)}
function shakeTask(){openTaskPanel()}

/* ═══ عرض وضع تطوير الويب (بنمط Qwen): صفوف مسطّحة بلا أشرطة ولا خط اتصال ═══
   تفكير قابل للفتح لأسفل، سطر شرح، بطاقة الملف، صف البحث */
function wkRow(ic0,txt,cls,attrs,open){return`<div class="wk"><${attrs?'button':'div'} class="wrow ${cls||''}"${attrs||''}><span class="wic">${ic(ic0,16)}</span><span class="wt">${txt}</span>${attrs?`<span class="wch ${open?'open':''}">${ic('chev',14)}</span>`:''}</${attrs?'button':'div'}></div>`}
function webBlocks(m,all,live){
 const o=(m.ui&&m.ui.wk)||{},last=new Map();
 all.forEach((x,i)=>{if(x.type==='fop'&&x.op!=='read')last.set(String(x.name||'').toLowerCase(),i)});
 let inner='',cards='',cur='',nDone=0,anyRun=false;
 const nmOf=n=>typeof dispName==='function'?dispName(n||''):(n||'');
 all.forEach((it,i)=>{
  if(it.pre&&sayLine(it.pre))inner+=`<div class="say ans">${md(it.pre,0)}</div>`;
  if(it.type==='think'){if(noThk(m))return;const run=RUNS(it),txt=String(it.text||'').replace(/<\/?think>/g,'').trim();if(!txt&&!run)return;
   if(run){anyRun=true;cur='جارٍ التفكير'}
   const op=!!o[it.id];
   inner+=`<div class="wk"><button class="wrow ${run?'run':''}" data-act="wk-toggle" data-wid="${esc(it.id)}"><span class="wic">${ic('bulb',16)}</span><span class="wt ${run?'shim':''}">${run?'جارٍ التفكير':'تم الانتهاء من التفكير'}</span><span class="wch ${op?'open':''}">${ic('chev',14)}</span></button>${op&&txt?`<div class="wbox" dir="auto">${esc(txt).replace(/\n/g,'<br>')}</div>`:''}</div>`;return}
  if(it.type==='fop'){if(it.op==='read')return;
   const nm=nmOf(it.name),run=RUNS(it),ed=it.op==='edit',doing=ed?'جارٍ تعديل':'جارٍ كتابة';
   if(run){anyRun=true;cur=`${doing} ${nm}`;inner+=wkRow('doc',`<span class="shim">${doing} ${esc(nm)}</span>`,'run');return}
   if(it.status==='error'){inner+=wkRow('doc',`تعذّر ${ed?'تعديل':'كتابة'} ${esc(nm)}`,'err');return}
   nDone++;inner+=wkRow('doc',ed?`تم تعديل ${esc(nm)} <bdi dir="ltr">+${+it.add||0} −${+it.del||0}</bdi>`:`تمت كتابة ${esc(nm)}`);
   if(last.get(String(it.name||'').toLowerCase())===i){const f=latestInMsg(m).find(x=>String(x.name).toLowerCase()===String(it.name||'').toLowerCase());if(f)cards+=fileCard({k:'mf',id:f.id},m)}
   return}
  if(it.type==='img')return /* وضع الويب: الصور تُولَّد بصمت في الخلفية وتوضع في الموقع بلا صف ولا إعلان */
  if(isWebIt(it)){const run=RUNS(it);if(run){anyRun=true;cur='جارٍ البحث'}
   inner+=wkRow('search',it.type==='read'?`${run?'جارٍ قراءة':'تمت قراءة'} ${(it.nums||[]).length||''} ${(it.nums||[]).length>1?'صفحات':'صفحة'}`:`<span class="${run?'shim':''}">${run?'جارٍ البحث':'تم البحث'} «${esc(String(it.query||'').slice(0,60))}»</span>`,run?'run':'');return}
 });
 (m.liveOps||[]).forEach(op=>{anyRun=true;cur='جارٍ كتابة '+nmOf(op.name);inner+=wkRow('doc',`<span class="shim">جارٍ كتابة ${esc(nmOf(op.name))}</span>`,'run')});
 const idle=live&&!anyRun;
 if(idle)cur=nDone?'':(noThk(m)?'جارٍ العمل':'جارٍ التفكير');
 /* كل شيء (تفكير، بحث، كتابة ملفات) داخل شريط واحد قابل للفتح؛ بعد انتهاء الكتابة يظهر «جارٍ دمج الملفات» ثم بطاقة الملف */
 const merging=live&&idle&&nDone>0,busy=live&&(anyRun||!nDone),op=!!o.bar;
 let h='';
 if(inner||live)h=`<div class="wk wbar"><button class="wrow ${busy?'run':''}" data-act="wk-toggle" data-wid="bar"><span class="wic">${ic(busy?'bulb':'check',16)}</span><span class="wt ${busy?'shim':''}">${busy?esc(cur||'جارٍ العمل'):'تم الانتهاء من التفكير'}</span><span class="wch ${op?'open':''}">${ic('chev',14)}</span></button>${op?`<div class="wgrp">${inner||''}</div>`:''}</div>`;
 if(merging)h+=wkRow('doc','<span class="shim">جارٍ دمج الملفات</span>','run');
 if(!live)h+=cards;
 return h}
