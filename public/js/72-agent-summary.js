'use strict';
/* ورقة «الملخص»: لكل جولة ملخصها وتفاصيل الأدوات
   ملف عادي (ليس وحدة): تتشارك الملفات النطاق العام بترتيب التحميل في index.html. */
/* ورقة «الملخص»: لكل جملة (جولة) ملخصها الخاص: تفكيرها وأدواتها بالترتيب، وتتحدّث حيّة، والضغط على أداة يفتح تفاصيلها */
let sumMid=null,sumRi=-1,sumView=null,sumLast=false;
const VERBS=['Thinking'];
function roundItemsOf(m,ri){const rs=splitRounds((m.items||[]).filter(x=>x.type!=='todo'));const r=rs[ri];return{its:r&&r.k==='round'?r.items:[],last:ri>=rs.length-1||!r}}
/* تعديلات الملف الواحد في الجولة الواحدة تُدمج في صف واحد: العدد + مجموع الأسطر المضافة والمحذوفة */
const isEd=x=>x&&x.type==='fop'&&x.op!=='read';
function editGroup(its,it){return its.filter(x=>isEd(x)&&x.op===it.op&&x.name===it.name)}
function groupEdits(its){const seen=new Set(),out=[];
 its.forEach(it=>{if(!isEd(it)){out.push(it);return}
  const k=it.op+'|'+it.name;if(seen.has(k))return;seen.add(k);
  const g=editGroup(its,it);if(g.length<2){out.push(it);return}
  out.push({...it,grp:g,n:g.length,add:g.reduce((a,x)=>a+(x.add||0),0),del:g.reduce((a,x)=>a+(x.del||0),0),status:g.some(x=>x.status==='running')?'running':g.every(x=>x.status==='error')?'error':'done',lines:g.flatMap(x=>x.lines||[])})});
 return out}
/* فكرة واحدة = سطر واحد في الملخص (عنوانها الجملة الأولى)، والنص الكامل في تفاصيلها: لا «فيضان نقاط» مهما طال التفكير */
const thkOne=(text,run)=>{const sc=thkSecs(text);if(!sc.length)return'';return(run?sc[sc.length-1]:sc[0]).t};
/* كل فكرة = سطر خفيف واحد يقول ما يفعله (ثابت أثناء التفكير وبعده)، والنص الكامل في تفاصيلها */
/* أسطر التفكير المكتملة فقط: السطر الأخير غير المكتمل (ما زال يُكتب) لا يظهر حتى لا يتغير أمام المستخدم */
const thkRows=(text,part)=>{let sc=thkSecs(text);if(part&&!/[\n.!؟?]\s*$/.test(String(text||'')))sc=sc.slice(0,-1);return(part?sc.slice(-1):sc.slice(0,1)).map(x=>x.t).filter(Boolean)};
const roundOfIt=(m,it)=>splitRounds((m.items||[]).filter(x=>x.type!=='todo')).find(r=>r.k==='round'&&r.items.includes(it));
/* الملخص يعرض كل خطوات الرد دفعة واحدة بالترتيب (كما في Claude)، لا جولة مقطّعة؛ ولمس سطر جولة يفتح الملخص عند بدايتها */
const sumOnly=(m,rs)=>{if(sumRi<0)return -1;const last=rs.map((r,i)=>r.k==='round'?i:-1).filter(i=>i>=0).pop();return sumLast||sumRi>last?(last==null?-1:last):sumRi};
function sumEntries(m){const rs=splitRounds((m.items||[]).filter(x=>x.type!=='todo')),out=[],live=m.status==='running'&&(!m.answer||m.agent),only=sumOnly(m,rs),lastR=rs.map((r,i)=>r.k==='round'?i:-1).filter(i=>i>=0).pop();
 const TI=(m.items||[]).find(x=>x.type==='todo'&&x.list&&x.list.length),TX=TI?(m.items||[]).indexOf(TI):-1;let tdone=!TI;
 const tRi=TI?rs.findIndex(r=>r.k==='round'&&r.items.length&&(m.items||[]).indexOf(r.items[r.items.length-1])>TX):-1,tAt=TI?(tRi>=0?tRi:lastR):-1;
 rs.forEach((r,ri)=>{if(r.k!=='round'||(only>=0&&ri!==only))return;const its=groupEdits(r.items),st=out.length;
  if(!tdone&&ri===tAt){tdone=true;out.push(taskEntry(TI))}
  its.forEach((it,ix)=>{
   if(ix>0&&it.pre&&sayLine(it.pre))out.push({t:sayLine(it.pre).slice(0,110),run:false,k:'kb',i:''});
   /* التفكير في الخلفية: سطر واحد لكل جولة، وأثناء التشغيل يتبدّل السطر نفسه */
   if(!noThk(m)&&(it.type==='think'||it.thk)){const run=it.type==='think'&&RUNS(it),t=thkRows(thkTxt(it),run)[0];
    if(t){const row={t,run:false,k:'kb',i:'',think:1};if(out.length>st&&out.slice(st).some(x=>x.think)){if(run){const j=out.map(x=>x.think?1:0).lastIndexOf(1);out.splice(j,1);out.push(row)}}else out.push(row)}}
   const w=itemWord(it,RUNS(it));if(w&&it.type!=='think')out.push({t:w+(it.n>1?` · ${pln(it.n,'edit')}`:''),run:RUNS(it),k:wKind(it),i:it.type==='mthink'?'bulb':wIcon(it),it,th:it.type==='shot'&&it.img?it.img:it.type==='cmd'&&it.browser&&it.shot?it.shot:'',cn:it.type==='fop'&&!RUNS(it)&&(it.add||it.del)?fopCnt(it.add,it.del):'',fc:it.type==='fop'&&it.op!=='read'&&!RUNS(it)&&it.status!=='error'?fcMeta(m,it):null})});
  if(out.length>st)out[st].rs=ri});
 if(!tdone&&tAt===lastR&&(only<0||only===lastR)){tdone=true;out.push(taskEntry(TI))}
 if(live&&(only<0||only===lastR||lastR==null)){if(!noThk(m)&&m.liveThink&&!(m.items||[]).some(x=>x.type==='think'&&RUNS(x)))thkRows(m.liveThink,true).forEach(t=>out.push({t,run:false,k:'kb',i:'',think:1}));
  (m.liveOps||[]).forEach(o=>out.push({t:itemWord({...o,type:'fop'},true),run:true,k:'kd',i:fIcon(o)}));

  out.push({live:true,run:true,k:'kb',i:'',w:noThk(m)})}
 return out}
function taskEntry(ti){const L=ti.list||[],d=L.filter(x=>x.s==='done').length,cur=L.find(x=>x.s==='doing');
 return{t:(d>=L.length?'Completed all tasks':'Tasks')+' · '+d+'/'+L.length,run:false,k:'kt',i:'list',it:ti,task:{d,n:L.length,cur:cur?cur.t:''}}}
function fcMeta(m,it){const f=(m.afiles||[]).slice().reverse().find(x=>x.name===it.name),ext=(String(it.name).split('.').pop()||'').toUpperCase().slice(0,5);return{name:fbase(it.name),ext,lines:f&&f.content!=null?String(f.content).split('\n').length:0,add:it.add||0,del:it.del||0,op:it.op}}
const fcMini=c=>{const cr=c.op==='create';return`<span class="fmini ${cr?'new':'ed'}" style="--fk:${typeof fkColor==='function'?fkColor(c.ext):''}"><span class="fx"><i class="fold"></i><em>${esc(c.ext||'FILE')}</em></span><span class="fmb"><b dir="ltr">${esc(dispName(c.name))}</b><small><span class="fst">${ic(cr?'plus':'edit',12)}${cr?'Created':'Edited'}</span>${c.lines?`<span class="fln">${c.lines} lines</span>`:''}</small></span>${c.add?`<span class="fpl">+${c.add}</span>`:''}${c.del?`<span class="fmi">−${c.del}</span>`:''}</span>`};
function sumRow(e,idx,nOld){
 const inn=idx>=nOld?'':' ';let body;
 if(e.live)body=e.w?`<span class="tt vrb shim">Working</span>`:`<span class="tt vrb shim" data-rot='${esc(JSON.stringify(VERBS))}'>${VERBS[Math.floor(Date.now()/1600)%VERBS.length]}</span>`;
 else if(e.think)body=`<span class="tt">${esc(e.t)}</span>`;
 else if(e.task)body=`<button class="srow tkrow" type="button" data-si="${esc(e.it.id)}"><span class="sw">${esc(e.t)}</span>${e.task.cur?`<span class="tkcur" dir="auto">${esc(e.task.cur).slice(0,90)}</span>`:''}<span class="tkp"><i style="width:${Math.round(100*e.task.d/Math.max(1,e.task.n))}%"></i></span></button>`;
 else if(e.it&&e.it.id)body=`<button class="srow" type="button" data-si="${esc(e.it.id)}"><span class="${e.run?'shim':'sw'}">${esc(e.t)}</span>${e.cn&&!e.fc?`<span class="fcn">${e.cn}</span>`:''}${e.th?`<span class="rthumb"><img src="${esc(e.th)}" alt=""></span>`:''}${e.fc?fcMini(e.fc):''}</button>`;
 else body=e.run?`<span class="shim">${esc(e.t)}</span>`:esc(e.t);
 let h=tn(e.k,e.i,e.run?'run':'done',body);if(e.rs!=null)h=h.replace('<div class="tn','<div data-rs="'+e.rs+'" class="tn');return inn?h:h.replace(' in ',' ')}
function sumHtml(m,nOld){const es=sumEntries(m);
 return{n:es.filter(e=>!e.live).length,h:`<div class="tl2${es.filter(e=>e.run).length>=2?' par':''}">${es.length?es.map((e,i)=>sumRow(e,i,nOld==null?0:nOld)).join(''):sumRow({live:true,run:true,k:'kb',i:''},0,0)}</div>`}}
function sumDetail(m,it){
 const row=(l,h)=>`<div class="sdl">${l}</div>${h}`,code=t=>`<pre class="sdc" dir="ltr">${esc(t)}</pre>`;let h='';
 if(it.type==='cmd'&&!it.browser){const ds=cmdDesc(it)||itemWord(it,false),cb=cmdBody(it).slice(0,4000),kv=(l,v,d)=>`<div class="skv"><span class="skl">${l}</span><span class="skvv" dir="${d}">${esc(v)}</span></div>`;
  h+=row('الطلب',code(cb))+`<div class="skvs">${kv('الأمر',cb.slice(0,400),'ltr')}${kv('الوصف',ds+(it.ok===false?' — انتهى بخطأ':''),'auto')}</div>`;
  if(it.out)h+=row('الاستجابة',code(String(it.out).slice(-3000)))}
 else if(it.type==='cmd'){h+=row('الخطوة',code(String(it.cmd||'').slice(0,4000)));
  h+=row('المتصفح',`<span class="bthumb ${it.status==='running'?'live':''}" data-act="open-browser" data-i="${it.id}" role="button" tabindex="0" aria-label="عرض المتصفح">${it.shot&&it.status!=='running'?`<img src="${esc(it.shot)}" alt="">`:`<span class="bi">${ic('globe',20)}</span>`}</span>`);
  if(it.out)h+=row('الاستجابة',code(String(it.out).slice(-3000)));
  h+=row('الوصف',`<div class="sdt">${esc(itemWord(it,false))}${it.ok===false?' — انتهى بخطأ':''}</div>`)}
 else if(it.type==='fop'){const g0=it.op==='read'?[it]:editGroup((roundOfIt(m,it)||{items:[]}).items,it),g=g0.length?g0:[it],add=g.reduce((a,x)=>a+(x.add||0),0),del=g.reduce((a,x)=>a+(x.del||0),0);
  h+=row('الملف',code(it.name||''));
  h+=row('العملية',`<div class="sdt">${esc(itemWord(it,false))}${g.length>1?` — ${pln(g.length,'edit')}`:''}${add||del?` <bdi class="sdd">+${add} −${del}</bdi>`:''}</div>`);
  g.forEach((x,k)=>{const L=(x.lines||[]).slice(0,60);if(L.length)h+=row(g.length>1?`التعديل ${k+1}${x.add||x.del?` (+${x.add||0} −${x.del||0})`:''}`:'التغيير',code(L.map(l=>(l.t==='+'?'+ ':l.t==='-'?'− ':'  ')+l.s).join('\n')))})}
 else if(it.type==='todo'){const L=it.list||[];h+=row('المهام',`<div class="tkl">${L.map(x=>`<div class="tki ${x.s}"><span class="tkc">${x.s==='done'?ic('check',13):''}</span><span class="tkt" dir="auto">${esc(x.t)}</span></div>`).join('')}</div>`)}
 else if(it.type==='think'){h+=row('التفكير',`<div class="sdt thk" dir="auto">${esc(thkOne(it.text,RUNS(it)))}</div>`)}
 else if(it.type==='img'){h+=row('الوصف',esc(String(it.prompt||'')));if(it.img)h+=`<div class="sdi"><img src="${esc(it.img)}" alt=""></div>`;if(it.ok===false&&it.out)h+=row('الخطأ',esc(it.out))}
 else if(it.type==='shot'){h+=row('الصفحة',code(String(it.file||'')));if(it.img)h+=`<div class="sdi"><img src="${esc(it.img)}" alt=""></div>`;
  if(it.issues!=null)h+=row('الملاحظات',`<div class="sdt">${it.issues?it.issues+' ملاحظة':'سليمة'}</div>`)}
 else if(isWebIt(it)){if(it.query)h+=row('الاستعلام',`<div class="sdt" dir="auto">${esc(it.query)}</div>`);
  const ss=(it.type==='read'?(it.nums||[]):(it.idx||[])).map(n=>m.sources[n-1]).filter(Boolean).slice(0,10);
  if(ss.length)h+=row('الصفحات',ss.map(x=>`<a class="sdlk" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer" dir="auto">${esc(x.title||x.host||x.url)}<small dir="ltr">${esc(x.host||'')}</small></a>`).join(''))}
 else h+=row('الوصف',`<div class="sdt">${esc(itemWord(it,false))}</div>`);
 return h}
const BACKI='<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
function sumTitle(m){try{const rs=splitRounds((m.items||[]).filter(x=>x.type!=='todo')),o=sumOnly(m,rs),r=rs[o>=0?o:rs.length-1];
 if(!m||!r||r.k!=='round')return m&&m.status==='running'?'Working':'Summary';
 const isLast=rs.map((x,i)=>x.k==='round'?i:-1).filter(i=>i>=0).pop()===rs.indexOf(r);
 if(m.status==='running'&&isLast){const lp=livePhrase(m,r,nowState(m,r.items));return String(lp.t).replace(/[\s.…،:؛]+$/,'')}
 return roundLabel(m,r.items)}catch{return'Summary'}}
function sumShell(back){const v=$('#sumv'),b=$('#sumb');if(!v||!b)return;const h=b.querySelector('.sumh');
 const m=findMsg(sumMid);const it=sumView&&m?(m.items||[]).find(x=>x.id===sumView):null;
 h.innerHTML=it?`<button class="ib" data-sback aria-label="رجوع">${BACKI}</button><b>${esc(itemWord(it,false)||(it.type==='think'?'التفكير':'')).slice(0,60)}</b>`:`<button class="ib" data-sx aria-label="إغلاق">${ic('close',22)}</button><b>${esc(sumTitle(m))}</b>`;
 v.classList.toggle('det',!!it);v._h='';v._n=back?1e9:0;
 if(it){v.innerHTML=sumDetail(m,it);v._ds=detSig(it);v.scrollTop=0}else{v.innerHTML='';v._ds='';refreshSum()}}
function closeSum(){sumMid=null;sumView=null;const e=$('#sumb');if(e){e.classList.add('out');setTimeout(()=>e.remove(),170)}}
function openSum(m,ri){const old=$('#sumb');if(old)old.remove();sumMid=m.id;sumView=null;
 if(ri==null||isNaN(ri)||ri<0){const rs=splitRounds((m.items||[]).filter(x=>x.type!=='todo'));ri=Math.max(0,rs.length-1)}
 {const rs0=splitRounds((m.items||[]).filter(x=>x.type!=='todo')),last0=rs0.map((r,i)=>r.k==='round'?i:-1).filter(i=>i>=0).pop();sumLast=ri==null||ri>=last0}sumRi=ri;const d=document.createElement('div');d.id='sumb';d.className='back sumb';
 d.innerHTML=`<div class="sump" role="dialog" aria-label="الملخص"><div class="sumg"></div><div class="sumh"></div><div class="sumv" id="sumv"></div></div>`;
 d.addEventListener('click',e=>{if(e.target===d||e.target.closest('[data-sx]'))return closeSum();
  if(e.target.closest('[data-sback]')){sumView=null;return sumShell(true)}
  const r=e.target.closest('[data-si]');if(r){sumView=r.dataset.si;sumShell()}});
 /* سحب المقبض أو العنوان للأسفل يغلق الورقة (مثل Claude) */
 const pn=d.querySelector('.sump');let y0=0,dy=0,dr=0;
 const hd=e=>e.target.closest('.sumg,.sumh');
 pn.addEventListener('touchstart',e=>{if(!hd(e))return;y0=e.touches[0].clientY;dy=0;dr=1;pn.style.transition='none'},{passive:true});
 pn.addEventListener('touchmove',e=>{if(!dr)return;dy=Math.max(0,e.touches[0].clientY-y0);pn.style.transform=`translateY(${dy}px)`},{passive:true});
 const end=()=>{if(!dr)return;dr=0;pn.style.transition='transform .2s ease-out';if(dy>90){pn.style.transform='translateY(100%)';closeSum()}else pn.style.transform=''};
 pn.addEventListener('touchend',end,{passive:true});pn.addEventListener('touchcancel',end,{passive:true});
 document.body.appendChild(d);sumShell();const v=$('#sumv');if(v){const rsN=splitRounds((m.items||[]).filter(x=>x.type!=='todo')),lastR=ri>=rsN.length-1,t=v.querySelector('[data-rs="'+ri+'"]');v.scrollTop=!lastR&&t?Math.max(0,t.offsetTop-10):v.scrollHeight}}
const detSig=it=>(it.list?it.list.map(x=>x.s[0]).join(''):'')+(it.status||'')+'|'+String(it.out||'').length+'|'+(it.code==null?'':it.code)+'|'+String(it.text||'').length+'|'+(it.ms||'');
function refreshSum(){if(!sumMid)return;
 /* داخل بطاقة أمر/عنصر: الناتج يتحدّث فورًا أثناء التشغيل بدل أن يبقى مجمّدًا على ما كان عند الفتح */
 if(sumView){const m=findMsg(sumMid),v=$('#sumv');if(!m||!v)return closeSum();const it=(m.items||[]).find(x=>x.id===sumView);if(!it)return;
  const sg=detSig(it);if(v._ds===sg)return;v._ds=sg;const nb=v.scrollHeight-v.scrollTop-v.clientHeight<48,st=v.scrollTop;v.innerHTML=sumDetail(m,it);v.scrollTop=nb?v.scrollHeight:st;return}
 const m=findMsg(sumMid),v=$('#sumv');if(!m||!v)return closeSum();
 {const hb=document.querySelector('#sumb .sumh b');if(hb){const t=sumTitle(m);if(hb.textContent!==t)hb.textContent=t}}
 const r=sumHtml(m,v._n),first=!v._h;
 if(v._h!==r.h){const nb=first||v.scrollHeight-v.scrollTop-v.clientHeight<48;v._h=r.h;v._n=r.n;
  const cur=v.querySelector('.tl2'),nu=document.createElement('div');nu.innerHTML=r.h;
  if(cur&&nu.firstElementChild)morphSum(cur,nu.firstElementChild);else v.innerHTML=r.h;
  if(nb)v.scrollTop=v.scrollHeight}}
/* دمج صفوف الملخص: تبقى العُقد القائمة (فلا تُعاد حركاتها)، وتُضاف الجديدة فتظهر بحركتها */
const cnOf=e=>[...e.classList].filter(c=>c!=='in').sort().join(' ');
function morphSum(o,n){if(o.className!==n.className)o.className=n.className;const a=[...o.children],b=[...n.children];
 b.forEach((x,i)=>{const y=a[i];if(!y){o.appendChild(x);return}
  if(y.outerHTML===x.outerHTML)return;
  const yn=y.querySelector('.nd'),xn=x.querySelector('.nd');
  if(cnOf(y)===cnOf(x)&&yn&&xn&&yn.innerHTML===xn.innerHTML){const t=y.querySelector('.tb'),u=x.querySelector('.tb');
   if(t&&u&&!(t.querySelector('.vrb')&&u.querySelector('.vrb')))t.innerHTML=u.innerHTML}
  else y.replaceWith(x)});
 while(o.children.length>b.length)o.lastElementChild.remove()}

/* ───── صورة خطوة في تفاصيل الملخص: لمسها يفتحها بملء الشاشة ───── */
document.addEventListener('click',e=>{const i=e.target.closest&&e.target.closest('.sdi img');if(!i)return;
 const d=document.createElement('div');d.className='lbx';d.setAttribute('role','dialog');d.setAttribute('aria-label','عرض الصورة');
 d.innerHTML=`<img src="${i.currentSrc||i.src}" alt=""><button type="button" aria-label="إغلاق">${ic('close',24)}</button>`;
 const x=()=>{d.remove();document.removeEventListener('keydown',k)},k=ev=>{if(ev.key==='Escape')x()};
 d.addEventListener('click',x);document.addEventListener('keydown',k);document.body.appendChild(d)});
