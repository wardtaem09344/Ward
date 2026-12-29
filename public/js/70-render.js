'use strict';
/* عرض الرسائل
   ملف عادي (ليس وحدة): تتشارك الملفات النطاق العام بترتيب التحميل في index.html. */
/* ═══════════════ العرض ═══════════════ */
const chat=$('#chat'),ta=$('#ta'),sendBtn=$('#send'),cbox=$('.cbox');
/* الشات الصغير: مدمج ودائري، يكبر عند اللمس أو الكتابة، وفي الشاشة الأولى يكون مفتوحًا دائمًا */
/* قفل الإرسال فقط لتشغيل حيّ فعلًا (له متتبّع في runs)؛ رسالة «تعمل» العالقة لا تقفل شيئًا */
const liveRun=c=>!!c&&[...runs.values()].some(r=>r.convo===c);
const lockOn=()=>!!cur&&!IMGMODE&&convoRunning(cur)&&liveRun(cur);
function syncComposer(){let ag=fileOn(),ph=lockOn()?(ag?'المهمة تعمل الآن… اضغط ■ للإيقاف':'جارٍ الرد… اضغط ■ للإيقاف'):(webOn()?'صف الموقع أو التطبيق الذي تريده…':ag?'صف ما تريد بناءه… أو اطلب أي مهمة':'اسأل أي شيء');if(IMGMODE)ph='صف الصورة التي تريدها…';{const lk=lockOn();if(ta.readOnly!==lk){ta.readOnly=lk;cbox.classList.toggle('runlock',lk);if(lk&&document.activeElement===ta)ta.blur()}}
 if(ta.placeholder!==ph)ta.placeholder=ph;const home=$('#app').classList.contains('home'),ae=document.activeElement,
 open=true; /* الصندوق دائمًا بصفّيه: الإدخال فوق وصف الأزرار والنموذج تحته، بلا طيّ يخفي الأزرار */
 /* المطوية كبسولة نحيفة: تلميح قصير يناسب عرضها */
 const p2=open||IMGMODE||lockOn()?ph:(webOn()?'صف موقعك…':ag?'صف مهمتك…':'اسأل أي شيء');if(ta.placeholder!==p2)ta.placeholder=p2;
 if(cbox.classList.contains('open')!==open){cbox.classList.toggle('open',open);grow()}}
cbox.addEventListener('focusin',()=>{syncComposer();syncGlow()});
cbox.addEventListener('focusout',e=>{if(e.relatedTarget&&cbox.contains(e.relatedTarget))return;setTimeout(()=>{syncComposer();syncGlow()},180)});
// الضغط على أزرار الصندوق لا يسحب التركيز من حقل الكتابة، فلا ينكمش الصندوق قبل وصول النقرة (سبب «الأزرار تقفز عند الفتح والتصغير»)
cbox.addEventListener('mousedown',e=>{if(document.activeElement===ta&&e.target.closest('button'))e.preventDefault()});
const favHtml=list=>`<span class="fav">${list.slice(0,4).map(s=>`<b style="--c:${hue(s.host||'?')}">${esc((s.host||'?')[0].toUpperCase())}<img src="https://www.google.com/s2/favicons?domain=${encodeURIComponent(s.host||'')}&sz=32" alt="" onerror="this.remove()"></b>`).join('')}</span>`;
const LANGX={js:'JavaScript',ts:'TypeScript',py:'Python',html:'HTML',css:'CSS',json:'JSON',sql:'SQL',java:'Java',sh:'Shell',c:'C',cpp:'C++',cs:'C#',go:'Go',rs:'Rust',php:'PHP',xml:'XML',yml:'YAML',md:'Markdown',txt:'نص'};
const ubody=t=>{const parts=String(t).split(/```([^\n`]*)\n([\s\S]*?)```/g);let h='';
 for(let i=0;i<parts.length;i+=3){if(parts[i])h+=esc(parts[i].replace(/^\n+|\n+$/g,''));
  if(i+2<parts.length){const l=(parts[i+1]||'').trim().split(/\s/)[0],code=parts[i+2].replace(/\n$/,'');h+=`<div class="ucb"><b><span>${esc(LANGX[l.toLowerCase()]||l||'كود')}</span><span>${code.split('\n').length} سطرًا</span></b><pre>${esc(code)}</pre></div>`}}
 return h};
function userHtml(m){const txt=m.text||'',long=txt.length>520||txt.split('\n').length>9,ex=!!m.uex,cod=m.ucode||{};
 const fl=m.files||[],chips=fl.map((f,i)=>f.img?`<img class="big" src="${esc(f.img)}" alt="${esc(f.name)}">`:f.kind==='code'?`<span class="ufile code" data-act="toggle-ucode" data-i="${i}">${ic('code',14)}${esc(f.name)}<small>${f.lines||''} سطر</small></span>`:`<span class="ufile">${esc(f.name)}</span>`).join('');
 const opened=fl.map((f,i)=>f.kind==='code'&&cod[i]?`<div class="ubub" style="padding:6px"><div class="ucb"><b><span>${esc(LANGX[f.lang]||f.lang||'كود')}</span><span>${f.lines||''} سطرًا</span></b><pre>${esc(f.content)}</pre></div></div>`:'').join('');
 return`<div class="umsg" data-mid="${m.id}">${fl.length?`<div class="ufiles">${chips}</div>`:''}${m.vis?`<div class="vstat" role="status"><span class="vg"><i></i>تحليل الصورة</span></div>`:''}${opened}${txt?`<div class="ubub ${long&&!ex?'clamp':''}">${ubody(txt)}${long?`<button class="uex ${ex?'o':''}" data-act="toggle-umsg" aria-label="${ex?'طيّ':'عرض الرسالة كاملة'}">${ic('cdown',15)}</button>`:''}</div>`:''}<div class="uacts"><button class="ib" data-act="edit" aria-label="تعديل">${ic('edit',20)}</button><button class="ib" data-act="copy-user" aria-label="نسخ">${ic('copy',20)}</button></div></div>`}
 function timelineHtml(m,items){
 return items.map((it,i)=>{
  if(it.type==='dsearch'){const run=it.status==='running',hs=new Set(m.sources.map(x=>x.host)).size;
   return`<div class="st row"><span class="ico">${ic('search',18)}</span>${run&&it.prep?'جارٍ تحضير عبارات البحث… <i class="spin"></i>':run?`بحث: ${it.done}/${it.total} عمليات بحث · ${m.sources.length} مصدرًا <i class="spin"></i>`:`بحث ${it.done}/${it.total}: ${m.sources.length} مصدرًا من ${hs} موقعًا`} ${favHtml(m.sources.slice(0,6))}${it.queries.length?`<div class="mchips">${it.queries.map(q=>`<span class="mchip">${esc(q)}</span>`).join('')}</div>`:''}</div>`}
  if(it.type==='fix')return`<div class="st row"><span class="ico">${ic('check',18)}</span>${it.status==='running'?'تم اكتشاف خطأ في الكود، جارٍ تصحيحه… <i class="spin"></i>':'تم تصحيح خطأ في الكود تلقائيًا'}</div>`;
  if(it.type==='mthink'){const run=it.status==='running',M=MB[it.key]||{label:it.key},
    st=run?'يفكّر… <i class="spin"></i>':it.status==='wait'?'بانتظار دوره':it.status==='done'?`انتهى · ${fmtMs(it.ms)}${it.cut?' (مقتطع بالمهلة)':''}`:it.status==='stopped'?'أُوقف':'تعذّر';
   return`<div class="st mod ${it.closed?'closed':''}"><span class="ico ml">${logoHtml(it.key,26)}</span><button class="mh" data-act="toggle-mt" data-i="${it.id}"><b>${esc(M.label)}</b><span class="mst">${st}</span><span class="chev">${ic('chev',14)}</span></button>${it.closed?'':`<div class="tx">${thinkHtml(it.text||'')}${run?'<span class="caret"></span>':''}${it.error?`<div class="sd" style="color:var(--red)">${esc(it.error)}</div>`:''}</div>`}</div>`}
  if(it.type==='think')return`<div class="st"><span class="dot"></span><div class="tx thk1">${it.text?esc(thkOne(it.text,it.status==='running')):it.status==='running'?'<span class="shim">جارٍ التفكير…</span>':''}${it.open&&it.text?'<span class="caret"></span>':''}</div></div>`;
  if(it.type==='search'){const src=it.idx.map(n=>m.sources[n-1]).filter(Boolean);
   const head=it.status==='running'?`جارٍ البحث… <i class="spin"></i>`:it.status==='error'?(it.error?`تعذّر البحث`:`لم يُعثر على نتائج`):`تم العثور على ${it.count} صفحات ${favHtml(src)}`;
   const rep=it.status==='error'?(it.report||[]).map(r=>r.ok?`${r.name} ✓ ${r.count}`:`${r.name} ✗`).join('، '):'';
   return`<div class="st row"><span class="ico">${ic('search',18)}</span>${head}<div class="sd">«${esc(it.query)}»${rep?' — '+esc(rep):''}${it.error?' — '+esc(it.error):''}</div></div>`}
  if(it.type==='read'){const srcs=it.nums.map(n=>m.sources[n-1]).filter(Boolean),nb=it.failed.length,
   head=it.status==='running'?`جارٍ قراءة ${it.nums.length} صفحات${it.done!=null?` (${it.done}/${it.nums.length})`:''}… <i class="spin"></i>`:`قراءة ${it.nums.length} صفحات`;
   return`<div class="st row"><span class="ico">${ic('doc',18)}</span>${head} ${favHtml(srcs)}${nb?`<div class="sd" style="color:var(--red)">تعذّرت قراءة ${nb} من الصفحات</div>`:''}</div>`}
  return''}).join('')}
const thinkOpen=m=>(m.status==='running'&&!m.answer)||(m.ui.touched?!!m.ui.think:(m.status==='error'&&!m.answer));
const isWebIt=x=>x.type==='search'||x.type==='read'||x.type==='dsearch';
const fmtDur=ms=>{const s=Math.max(1,Math.round(ms/1000));return s<60?`${s} ثانية`:`${Math.floor(s/60)} د ${s%60} ث`};
/* كتل منفصلة: «جارٍ التفكير…» ثم «فكّر لمدة N» — و«جارٍ البحث…» ثم «تم البحث» — بحسب ترتيب حدوثها */
function groupsOf(m,items){const gs=[];for(const it of items){const k=isWebIt(it)?'web':'think',L=gs[gs.length-1];if(L&&L.k===k)L.items.push(it);else gs.push({k,items:[it]})}
 const cnt={think:0,web:0};gs.forEach(g=>{g.key=g.k+(cnt[g.k]++)});return gs}
function groupBlock(m,g,gi,gs,live){
 m.ui.g=m.ui.g||{};const last=gi===gs.length-1,anyRun=g.items.some(x=>x.status==='running');
 const running=live&&!m.answer&&(anyRun||last);
 const t0=Math.min(...g.items.map(x=>x.t0||Infinity)),nx=gs[gi+1]?Math.min(...gs[gi+1].items.map(x=>x.t0||Infinity)):0;
 const endAt=nx&&isFinite(nx)?nx:(m.thinkEnd||(m.t0+(m.thinkMs||0))||Date.now());
 const dur=isFinite(t0)&&endAt>t0?endAt-t0:(m.thinkMs||0);
 let label;
 if(g.k==='think')label=running?'<span class="shim">جارٍ التفكير…</span>':(m.status==='stopped'&&!g.items.some(x=>x.text)?'التفكير':`فكّر لمدة ${fmtDur(dur||1000)}`);
 else{const ns=m.sources.length;label=running?'<span class="shim">جارٍ البحث…</span>':`تم البحث${ns?` · ${ns} مصدرًا`:''} ${ns?favHtml(m.sources.slice(0,4)):''}`}
 const ov=m.ui.g[g.key],open=ov!=null?ov:running;
 const win=running&&open&&!(m.ui.full&&last);
 let h=`<button class="th ${running?'live':''} ${open?'open':''} ${running&&m.ui.full?'full':''}" data-act="toggle-grp" data-g="${g.key}"><span class="thl"><span class="tic ${g.k==='think'?'kb':'ks'}">${ic(g.k==='think'?'bulb':'search',16)}</span>${label}</span><span class="tl-ic">${ic(running&&open?'updown':'chev',18)}</span></button>`;
 if(open)h+=`<div class="twin ${win?'win':''} ${g.k==='web'?'':'sm'}"><div class="tl">${timelineHtml(m,g.items)}${running&&!anyRun&&g.k==='think'?'<div class="st"><span class="dot"></span></div>':''}</div></div>`;
 return h}
const arN=(n,one,two,few,many)=>n===1?one:n===2?two:n<=10?`${n} ${few}`:`${n} ${many}`;
function workLabel(its){const c={cmd:0,edit:0,create:0,read:0};its.forEach(x=>{if(x.type==='cmd')c.cmd++;else if(x.type==='fop')c[x.op==='read'?'read':x.op==='create'?'create':'edit']++});
 const p=[];if(c.cmd)p.push('نفّذ '+arN(c.cmd,'أمرًا واحدًا','أمرين','أوامر','أمرًا'));if(c.edit)p.push('حرّر '+arN(c.edit,'ملفًا واحدًا','ملفين','ملفات','ملفًا'));if(c.create)p.push('أنشأ '+arN(c.create,'ملفًا واحدًا','ملفين','ملفات','ملفًا'));if(c.read)p.push('قرأ '+arN(c.read,'ملفًا واحدًا','ملفين','ملفات','ملفًا'));return p.join('، ')||'عمل'}
const wkK=its=>its.length&&its.every(x=>x.type==='cmd')?'kc':'kd';
