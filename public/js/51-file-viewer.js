'use strict';
/* عارض الملفات ومعاينتها
   ملف عادي (ليس وحدة): تتشارك الملفات النطاق العام بترتيب التحميل في index.html. */
/* ═══ عارض الملفات ═══ */
let fvEl=null;
function closeFile(){fvEl?.remove();fvEl=null}
function openFile(f){closeFile();const ext=extLang(f.name),web=/^(html?|svg)$/.test(ext),isMd=ext==='md';
 const d=document.createElement('div');d.className='fvback';
 d.innerHTML=`<div class="fv"><div class="fv-h"><button class="ib" data-fvclose aria-label="إغلاق">${ic('close',24)}</button><div class="fv-t"><b>${esc(f.name)}</b><small>${esc(LANGN[ext]||ext.toUpperCase())}${f.ver>1?' · الإصدار '+f.ver:''}</small></div><button class="ib" data-fvmenu aria-label="المزيد">${ic('more',24)}</button></div>
 <div class="fv-menu" hidden><button data-fv="preview">${ic('eye',20)}معاينة</button><button data-fv="code">${ic('code',20)}كود</button>${ext==='py'?`<button data-fv="run">${ic('eye',20)}تشغيل</button>`:''}<button data-fv="dl">${ic('dl',20)}تنزيل</button><button data-fv="share">${ic('share',20)}مشاركة</button>${srvMode()?`<button data-fv="lib">${ic('lib',20)}حفظ في المكتبة</button>`:''}<button></div><div class="fv-b"></div></div>`;
 const body=d.querySelector('.fv-b'),menu=d.querySelector('.fv-menu');let mode='preview';
 const draw=()=>{menu.querySelectorAll('[data-fv=preview],[data-fv=code]').forEach(b=>b.classList.toggle('on',b.dataset.fv===mode));
  if(mode==='preview'&&web){body.innerHTML='<iframe sandbox="allow-scripts allow-forms allow-popups allow-modals" title="معاينة"></iframe>';body.querySelector('iframe').srcdoc=ext==='svg'?`<body style="margin:0;display:grid;place-items:center;min-height:100vh;background:#fff">${f.content}</body>`:f.content}
  else if(mode==='preview'&&isMd)body.innerHTML=`<div class="fv-md ans">${md(f.content,0)}</div>`;
  else{const src=String(f.content||''),n=src.split('\n').length;body.innerHTML=`<pre class="fv-code"><span class="fv-gut" aria-hidden="true">${Array.from({length:n},(_,i)=>i+1).join('\n')}</span><code>${typeof hl==='function'?hl(src,ext):esc(src)}</code></pre>`}};
 draw();
 const blob=()=>new Blob([f.content],{type:(web?'text/html':'text/plain')+';charset=utf-8'});
 d.addEventListener('click',async e=>{
  if(e.target.closest('[data-fvclose]'))return closeFile();
  if(e.target.closest('[data-fvmenu]')){menu.hidden=!menu.hidden;return}
  const b=e.target.closest('[data-fv]');
  if(!b){if(!menu.hidden&&!e.target.closest('.fv-menu'))menu.hidden=true;return}
  menu.hidden=true;const k=b.dataset.fv;
  if(k==='preview'||k==='code'){mode=k;draw()}
  else if(k==='run'){closeFile();openPreview(String(f.content||''),'py')}
  else if(k==='lib'){libPut({name:f.name,content:f.content,src:'agent'}).then(r=>toast(r.error||(r.dup?'موجود في المكتبة':'حُفظ في المكتبة')))}
  else if(k==='dl'){const a=document.createElement('a');a.href=URL.createObjectURL(blob());a.download=f.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)}
  else if(k==='share'){try{const file=new File([f.content],f.name,{type:web?'text/html':'text/plain'});
    if(navigator.canShare&&navigator.canShare({files:[file]})){await navigator.share({files:[file],title:f.name});return}
    if(navigator.share){await navigator.share({title:f.name,text:f.content});return}}catch(er){if(er&&er.name==='AbortError')return}
   copyText(f.content)}});
 document.body.appendChild(d);fvEl=d}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&fvEl)closeFile()});
const fopCnt=(add,del)=>`${del>0?`<b class="mi" dir="ltr">−${del}</b>`:''}${add>0?`<b class="pl" dir="ltr">+${add}</b>`:''}`;
const fopCnt2=(it)=>`<span class="fcn">${it.err||it.status==='running'?'':it.op==='read'?(it.rn?`<b class="rdn">${it.rn} سطر</b>`:''):fopCnt(it.add,it.del)}</span>`;
function fopRow(m,it){const run=it.status==='running',err=it.status==='error',rd=it.op==='read',dn=it.status==='done'&&!rd&&!!(it.lines&&it.lines.length);
 const word=rd?'قراءة':it.op==='create'?(run?'جارٍ إنشاء ملف':'إنشاء ملف'):(run?'جارٍ التحرير':'تحرير');
 const inner=`<span class="fic2 kd">${ic('doc',18)}</span><span class="${run?'shim':'fw'}">${word}</span><span class="fnm" dir="ltr">${esc(typeof dispName==='function'?dispName(it.name):it.name)}</span>${err?`<span class="mi fer">${esc(it.err||'تعذّر')}</span>`:fopCnt2(it)}`;
 if(!dn)return`<div class="fop ${run?'run':err?'error':'done'}">${inner}</div>`;
 let dp='';
 if(it.open&&rd)dp=`<div class="fview" dir="ltr"><div class="fvb"><b dir="rtl">الطلب</b><pre>${esc(it.req||'')}</pre></div><div class="fvb"><b dir="rtl">الاستجابة</b><pre>${(it.rl||[]).map((l,i)=>`<i>${(it.rs||1)+i}</i>${esc(l)}`).join('\n')}${(it.rn||0)>(it.rl||[]).length?`\n<i>…</i>و${it.rn-it.rl.length} سطرًا إضافيًا`:''}</pre></div></div>`;
 else if(it.open)dp=`<div class="fdiff" dir="ltr"><div class="fdh"><button data-act="copy-diff" data-i="${it.id}" aria-label="نسخ">${ic('copy',16)}</button><span class="fdc">${it.add?`<b class="pl">+${it.add}</b>`:''}${it.del?`<b class="mi">−${it.del}</b>`:''}</span><span class="fdn">${esc(it.name)}</span></div><div class="fdb">${it.lines.map(l=>`<div class="dl ${l.t==='+'?'ad':l.t==='-'?'dd':l.t==='…'?'mm':''}"><i>${l.t==='+'?'+':l.t==='-'?'−':' '}</i>${esc(l.s)||' '}</div>`).join('')}</div></div>`;
 return`<button class="fop done fbtn" data-act="toggle-fop" data-i="${it.id}">${inner}<span class="fchev ${it.open?'o':''}">${ic('chev',14)}</span></button>${dp}`}
const fopThink=t=>`<div class="fthk"><span class="fdot"></span><div class="ftx">${esc(t)}</div></div>`;
const fopThk=it=>`<button class="fop done fbtn fthb" data-act="toggle-fthk" data-i="${it.id}"><span class="fic2 kb">${ic('bulb',18)}</span><span class="fw">اكتمل التفكير</span><span class="fchev ${it.thkOpen?'o':''}">${ic('chev',14)}</span></button>${it.thkOpen?`<div class="fthx">${thinkHtml(it.thk)}</div>`:''}`;
const bHost=it=>{const u=it.url||((/https?:\/\/[^\s"']+/.exec(it.cmd||''))||[''])[0];try{const x=new URL(u);return x.host+(x.pathname.length>1?x.pathname.slice(0,26):'')}catch{return ''}};
function browseRow(it){const run=it.status==='running',err=!run&&(it.ok===false||it.status==='error'),h=bHost(it);
 const th=`<span class="bthumb ${run?'live':''}" data-act="open-browser" data-i="${it.id}" role="button" tabindex="0" aria-label="عرض المتصفح">${it.shot&&!run?`<img src="${it.shot}" alt="">`:`<span class="bi">${ic('globe',20)}</span>`}${run?'<i class="bdot"></i>':''}</span>`;
 return`<div class="fop browse ${run?'run':err?'error':'done'}"><span class="fic2 kg">${ic('globe',18)}</span><span class="${run?'shim':'fw'}">${run?'يتصفح':err?'تعذّر التصفح':'تصفّح'}</span><span class="fnm" dir="ltr">${esc(h||'…')}</span>${th}</div>`}
const shotLbl=it=>`${esc(it.file||'')}${it.w?` · ${it.w}×${it.h}`:''}`;
function shotRow(it){const run=it.status==='running',err=!run&&(it.ok===false);
 const body=run?`<div class="shotph"><span class="shotsh"></span><span class="shotflash"></span></div>`:err?`<div class="shoterr">${esc(it.out||'تعذّرت اللقطة')}</div>`:it.img?`<img class="shotimg" src="${esc(it.img)}" alt="لقطة شاشة" data-act="open-shot" data-i="${it.id}" loading="lazy">`:`<div class="shoterr">(حُذفت الصورة لتوفير المساحة)</div>`;
 const note=!run&&!err&&it.issues!=null?`<span class="shotn ${it.issues?'w':'g'}">${it.issues?it.issues+' ملاحظة':'سليمة'}</span>`:'';
 return`<div class="fop shot ${run?'run':err?'error':'done'}"><div class="shoth"><span class="fic2 kp">${ic('camera',18)}</span><span class="${run?'shim':'fw'}">${run?'يلتقط لقطة شاشة':err?'تعذّرت اللقطة':'لقطة شاشة'}</span><span class="fnm" dir="ltr">${shotLbl(it)}</span>${note}</div>${body}</div>`}
function closeShot(){const e=$('#slb');if(e)e.remove()}
function openShot(id){const it=findItemById(id);if(!it||!it.img)return;closeShot();const d=document.createElement('div');d.id='slb';d.className='back slb';
 d.innerHTML=`<div class="slbp" role="dialog" aria-label="لقطة الشاشة"><div class="slbh"><button class="ib" data-sx aria-label="إغلاق">${ic('close',22)}</button><b dir="ltr">${shotLbl(it)}</b>${srvMode()?`<button class="ib" data-sv aria-label="حفظ في المكتبة">${ic('lib',22)}</button>`:''}</div><div class="slbv"><img src="${esc(it.img)}" alt="لقطة شاشة"></div></div>`;
 d.addEventListener('click',e=>{if(e.target===d||e.target.closest('[data-sx]'))closeShot();else if(e.target.closest('[data-sv]'))libPut({name:'لقطة-'+shotLbl(it).replace(/[^\w.-]+/g,'_')+'.jpg',img:it.img,src:'shot'}).then(r=>toast(r.error||(r.dup?'موجودة في المكتبة':'حُفظت في المكتبة')))});document.body.appendChild(d)}
function findItemById(id){for(const c of convos)for(const m of (c.messages||[]))for(const it of (m.items||[]))if(it.id===id)return it;return null}
let bpId=null;
function closeBrowser(){bpId=null;const e=$('#bp');if(e)e.remove()}
function renderBp(fresh){const it=bpId&&findItemById(bpId);if(!it)return closeBrowser();
 let d=$('#bp');if(!d){d=document.createElement('div');d.id='bp';d.className='back bpback';document.body.appendChild(d);d.addEventListener('click',e=>{if(e.target===d||e.target.closest('[data-bpx]'))closeBrowser()})}
 const run=it.status==='running',live=run&&it.live&&/^https:\/\/www\.browserbase\.com\//.test(it.live);
 const key=(live?'L':'S')+(it.shot?1:0)+(run?1:0);if(!fresh&&d.dataset.k===key)return;d.dataset.k=key;
 d.innerHTML=`<div class="bpanel" role="dialog" aria-label="المتصفح"><div class="bph"><button class="ib" data-bpx aria-label="إغلاق">${ic('close',22)}</button><div class="bpt"><b dir="ltr">${esc(bHost(it)||'المتصفح')}</b><span class="bps ${run?'on':''}">${run?'<i class="bdot"></i> مباشر':'انتهى'}</span></div></div><div class="bpv">${live?`<iframe src="${esc(it.live)}" sandbox="allow-same-origin allow-scripts" referrerpolicy="no-referrer" title="المتصفح المباشر"></iframe>`:it.shot?`<img src="${it.shot}" alt="لقطة المتصفح">`:`<div class="bpe">${run?'جارٍ فتح المتصفح…':'لا توجد لقطة لهذه الجلسة'}</div>`}</div></div>`}
function cmdRow(it){if(it.browser)return browseRow(it);const run=it.status==='running';
 const inner=`<span class="fic2 kc">${ic('code',18)}</span><span class="${run?'shim':'fw'}">${it.browser?(run?'المتصفح يعمل':'تصفّح'):run?'جارٍ تنفيذ أمر':'تنفيذ أمر'}</span><span class="fnm" dir="ltr">${esc((it.cmd||'').slice(0,70))}</span>${!run&&it.ok===false?`<span class="mi fer">رمز ${it.code||1}</span>`:''}`;
 if(run||it.status==='error'||it.status==='stopped')return`<div class="fop ${run?'run':'error'}">${inner}</div>`;
 const dp=it.open?`<div class="fview" dir="ltr"><div class="fvb"><b dir="rtl">الأمر</b><pre>$ ${esc(typeof cmdBody==='function'?cmdBody(it):(it.cmd||''))}</pre></div><div class="fvb"><b dir="rtl">الخرج</b><pre>${esc(it.out||'(لا خرج)')}</pre></div></div>`:'';
 return`<button class="fop done fbtn" data-act="toggle-fop" data-i="${it.id}">${inner}<span class="fchev ${it.open?'o':''}">${ic('chev',14)}</span></button>${dp}`}
function todoCard(it){const L=it.list||[],d=L.filter(x=>x.s==='done').length;
 return`<div class="todo"><div class="todo-h"><b>خطة العمل</b><span>${d} / ${L.length}</span></div><div class="todo-bar"><i style="width:${L.length?Math.round(d/L.length*100):0}%"></i></div>${L.map(x=>`<div class="pti ${x.s}"><span class="ptc">${x.s==='done'?ic('check',14):x.s==='doing'?'<i class="spin"></i>':''}</span><span class="tdt">${esc(x.t)}</span></div>`).join('')}</div>`}
function opsHtml(m,items){let h='';
 items.forEach(it=>{if(it.type==='cmd'){h+=cmdRow(it);return}if(it.type==='todo'){h+=todoCard(it);return}if(it.type!=='fop')return;if(it.thk)h+=fopThk(it);if(it.pre)h+=fopThink(it.pre);h+=fopRow(m,it)});
 if(m.liveThink)h+=fopThink(m.liveThink);
 (m.liveOps||[]).forEach(o=>{h+=fopRow(m,o)});
 if(m.thinking&&m.status==='running'&&!m.liveThink&&!(m.liveOps&&m.liveOps.length)&&!m.phase)h+=`<div class="fop run"><span class="fic2 kb">${ic('bulb',18)}</span><span class="shim">جارٍ التفكير…</span></div>`;
 return h?`<div class="fops">${h}</div>`:''}
const fopHtml=(op,state,add,del,err)=>`<div class="fop ${state}"><span class="fic2 kd">${ic('doc',18)}</span><span class="${state==='run'?'shim':'fw'}">${op==='create'?'إنشاء ملف':'تحرير ملف'}</span>${state==='done'?fopCnt(add,del):''}${state==='error'?`<span class="mi">${esc(err||'تعذّر')}</span>`:''}</div>`;
function fileCard(e,msg){
 if(e.k==='file')return fopHtml('create',e.done?'done':'run',e.c.split('\n').length,0);
 if(e.k==='edit')return fopHtml('edit',e.done?'done':'run',0,0);
 const szf=n=>n<1024?n+'B':(n/1024).toFixed(n<10240?1:0)+'KB';
 const mk=(name,state,f,lines,fid)=>{const busy=!!FSTATE[state],ext=extLang(name),sent=!!(f&&f.sent&&state==='done');const isCode=!!LANGN[ext]&&!/^(md|txt|csv)$/i.test(ext);
  const bytes=f&&f.content?new Blob([f.content]).size:0;
  const sub=busy?FSTATE[state]:state==='error'?(f&&f.err)||'تعذّر':[`${isCode?'كود':'ملف'} · ${ext.toUpperCase()}`,f&&f.ver>1?'الإصدار '+f.ver:'',f&&f.op==='edit'?'عُدّل'+(f.edits>1?' في '+f.edits+' مواضع':''):'',f&&f.warn?'⚠ تحذير صياغة':''].filter(Boolean).join(' · ');
  const fk=typeof fkColor==='function'?fkColor(ext):'';
  return`<button class="fcard ${busy?'busy':''} ${state==='error'?'bad':''}" style="--fk:${fk}" data-act="open-file" data-fid="${esc(fid)}"${fid?'':' disabled'}><span class="fic ${sent?'ok':''}">${ic(isCode?'code':'doc',22)}${sent?`<i class="fbadge">${ic('check',10)}</i>`:''}</span><span class="fmeta"><b>${esc(typeof dispName==='function'?dispName(name):name)}</b><small class="fsub"><span>${esc(sub)}${busy?' <i class="spin"></i>':''}</span>${sent?'<span class="fsent">✓ أُرسل</span>':''}</small></span>${sent?`<span class="fdl" role="button" data-act="dl-card" data-fid="${esc(fid)}" aria-label="تنزيل الملف">${ic('dl',20)}</span>`:`<span class="farw">${ic('chev',18)}</span>`}</button>`};
 if(e.k==='mf'){const f=(msg&&msg.afiles||[]).find(x=>x.id===e.id);return f?mk(f.name,f.state,f,(f.content||'').split('\n').length,f.id):''}
 if(e.k==='file')return mk(e.name,e.done?'checking':'creating',null,e.c.split('\n').length,'live:'+e.name);
 return mk(e.name,'editing',null,0,'')}
