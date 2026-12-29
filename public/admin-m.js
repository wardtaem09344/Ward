/* لوحة التحكم: تبويبا «النماذج» و«الإعلان» */
window.ADM_EXT=function(C){
'use strict';
const {api,$,esc,toast,main,fmtD,VIEWS}=C;
const ART=window.AISEEK_ART;
const CSS=`
.mlist{display:grid;gap:12px;grid-template-columns:repeat(auto-fill,minmax(310px,1fr))}
.mc{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:14px;display:flex;flex-direction:column;gap:10px}
.mc .top{display:flex;gap:12px;align-items:center}
.lgo{width:46px;height:46px;border-radius:14px;flex:none;display:grid;place-items:center;font-weight:700;font-size:19px;color:var(--text);overflow:hidden;background:#262831;border:1px solid var(--line)}
.lgo img{width:100%;height:100%;object-fit:cover;display:block}
.mc h4{margin:0;font-size:16px;display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.mc .ds{color:var(--mut);font-size:13px;line-height:1.7}
.agb{display:inline-block;padding:1px 8px;border-radius:999px;background:#ffffff1c;color:#d9dbe1;font:700 10px/1.7 var(--font);letter-spacing:.9px}
.chips{display:flex;gap:6px;flex-wrap:wrap}
.hero{background:var(--card)}
.hero textarea{direction:ltr;text-align:left;font-family:ui-monospace,Menlo,monospace;font-size:13px;min-height:90px}
.modal.big>div{max-width:880px;max-height:94vh;padding:0;display:flex;flex-direction:column}
.mhd{display:flex;gap:10px;align-items:center;padding:14px 16px;border-bottom:1px solid var(--line)}
.mhd b{flex:1;font-size:16px}
.mbd{padding:6px 16px 16px;overflow:auto;flex:1}
.mft{display:flex;gap:8px;flex-wrap:wrap;padding:12px 16px;border-top:1px solid var(--line);background:var(--bg2);border-radius:0 0 18px 18px}
.sec{margin:16px 0 4px;padding-top:6px;font-weight:700;font-size:15px;display:flex;gap:8px;align-items:center}
.sec small{font-weight:400;color:var(--mut);font-size:12.5px}
.g2{display:grid;grid-template-columns:1fr 1fr;gap:10px}@media(max-width:560px){.g2{grid-template-columns:1fr}}
.tgl{display:flex;gap:12px;align-items:flex-start;background:var(--bg2);border:1px solid var(--line);border-radius:14px;padding:12px;cursor:pointer}
.tgl input{width:auto;margin-top:4px}
.tgl b{display:block;margin-bottom:2px}.tgl small{color:var(--mut);font-size:12.5px;line-height:1.7}
.src{display:flex;gap:10px;align-items:flex-start;padding:10px 0;border-bottom:1px solid var(--line)}
.src:last-child{border:0}.src .ic{width:34px;height:34px;border-radius:10px;background:#262831;display:grid;place-items:center;flex:none;font-size:16px}
.prog{height:6px;border-radius:4px;background:#262831;overflow:hidden;margin-top:6px}.prog i{display:block;height:100%;background:var(--blue);width:0;transition:width .2s}
.tst{display:flex;gap:8px;align-items:baseline;padding:6px 0;font-size:13.5px}.tst .d{width:18px;flex:none;text-align:center}
.hit{background:var(--bg2);border:1px solid var(--line);border-radius:12px;padding:10px;margin:8px 0;font-size:13px;line-height:1.8;white-space:pre-wrap}
.hit small{color:var(--blue2)}
.pug{display:grid;grid-template-columns:repeat(auto-fill,minmax(64px,1fr));gap:8px}
.pug button{border:2px solid transparent;border-radius:14px;background:#262831;padding:6px 2px;display:flex;flex-direction:column;align-items:center;gap:2px;font-size:11px;color:var(--mut)}
.pug button.on{border-color:var(--blue);color:#fff}
.pugrid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,380px);gap:16px;align-items:start}@media(max-width:820px){.pugrid{grid-template-columns:1fr}}
.pvw{position:sticky;top:70px;background:#0b0b0d;border-radius:20px;padding:14px;border:1px solid var(--line)}
.sw{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}.sw button{width:30px;height:30px;border-radius:50%;border:2px solid #ffffff30}
input[type=color]{padding:2px;height:40px;width:60px;flex:none}
.inl{display:flex;gap:8px;align-items:center}.inl input{flex:1}
.chl{max-height:340px;overflow:auto;display:flex;flex-direction:column;gap:8px;margin:8px 0}
.cb{padding:9px 12px;border-radius:14px;font-size:14px;line-height:1.8;white-space:pre-wrap;word-break:break-word;max-width:92%}
.cb.u{background:#222a52;align-self:flex-start}.cb.a{background:var(--bg2);border:1px solid var(--line);align-self:flex-end}
.cb small{display:block;color:var(--mut)}
.alt{display:flex;gap:8px;align-items:center;padding:8px 0;border-bottom:1px solid var(--line);flex-wrap:wrap}.alt:last-child{border:0}
.alt .em{direction:ltr;text-align:right;overflow:hidden;text-overflow:ellipsis;flex:1;min-width:140px;font-size:13px}
code.k{direction:ltr;display:inline-block;color:var(--blue2)}
`;
const st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);
const KNOWN_UP=['deepseek/deepseek-chat','google/gemini-2.5-flash-lite','qwen/qwen3-32b','qwen/qwen-coder-32b','grok/grok-4-fast','openai/gpt-5-mini','anthropic/claude-3.5-sonnet'];
const TYPES=[['aiseek','الاتصال الأساسي (نفس اتصال النماذج الحالية)'],['openai','متوافق مع OpenAI (chat/completions)'],['anthropic','Anthropic (messages)'],['gemini','Google Gemini'],['custom','مخصص بقالب JSON']];
const ICONS={text:'📝',file:'📄',url:'🔗',github:'🐙'};
const initial=n=>esc((n||'?').trim()[0]||'?').toUpperCase();
const lgo=m=>`<span class="lgo">${initial(m.name)}</span>`;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

/* قراءة بث NDJSON من الخادم */
async function stream(action,body,onMsg){
 const r=await fetch('/api/admin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...body})});
 if(!r.ok||!/ndjson/.test(r.headers.get('content-type')||'')){const j=await r.json().catch(()=>({}));throw new Error(j.error||('خطأ '+r.status))}
 const rd=r.body.getReader(),dec=new TextDecoder();let buf='',last=null;
 for(;;){const{done,value}=await rd.read();if(done)break;buf+=dec.decode(value,{stream:true});let i;
  while((i=buf.indexOf('\n'))>=0){const l=buf.slice(0,i).trim();buf=buf.slice(i+1);if(!l)continue;let m;try{m=JSON.parse(l)}catch{continue}last=m;onMsg&&onMsg(m)}}
 return last}

/* صورة → data URL صغير */
function imgData(file,size,maxLen){return new Promise((ok,no)=>{
 const fr=new FileReader();fr.onerror=()=>no(new Error('تعذّرت قراءة الصورة'));
 fr.onload=()=>{const im=new Image();im.onerror=()=>no(new Error('ملف الصورة غير صالح'));
  im.onload=()=>{let s=size,q=.88;for(let k=0;k<8;k++){const c=document.createElement('canvas');const sc=Math.min(1,s/Math.max(im.width,im.height));c.width=Math.max(1,Math.round(im.width*sc));c.height=Math.max(1,Math.round(im.height*sc));
    c.getContext('2d').drawImage(im,0,0,c.width,c.height);let u=c.toDataURL('image/webp',q);if(!/webp/.test(u.slice(0,20)))u=c.toDataURL('image/jpeg',q);
    if(u.length<maxLen)return ok(u);s=Math.round(s*.8);q=Math.max(.5,q-.08)}no(new Error('الصورة كبيرة جدًا'))};
  im.src=fr.result};fr.readAsDataURL(file)})}

/* ───────── لوحة تقدّم الفحص ───────── */
async function runTests(id,box){
 box.innerHTML='<div class="sm">جارٍ الفحص التلقائي…</div>';const rows={};
 const draw=()=>{box.innerHTML=Object.values(rows).map(r=>`<div class="tst"><span class="d">${r.status==='running'?'⏳':r.status==='ok'?'✅':(r.must===false?'⚠️':'❌')}</span><b>${esc(r.label)}</b><span class="sm grow">${esc(r.info||'')}${r.ms?' · '+Math.round(r.ms/100)/10+' ث':''}</span></div>`).join('')};
 let res=null,unpub=false;
 try{await stream('model-test',{id},m=>{if(m.step){rows[m.step]={...rows[m.step],...m};draw()}if(m.unpublished)unpub=true;if(m.end)res=m})}catch(e){box.innerHTML=`<div class="warn">${esc(e.message)}</div>`;return null}
 if(!res||res.error){box.insertAdjacentHTML('beforeend',`<div class="warn">${esc((res&&res.error)||'انقطع الفحص')}</div>`);return null}
 const ok=res.tests&&res.tests.ok;
 box.insertAdjacentHTML('beforeend',`<div class="${ok?'':'warn'}" style="margin-top:8px;font-weight:700;color:${ok?'var(--green)':'var(--amber)'}">${ok?'اجتاز النموذج الفحص — جاهز للنشر':'لم يجتز الفحص: لا يمكن نشره قبل إصلاح الفشل'}${unpub?'<br><small>أُعيد إلى مسودة تلقائيًا لأنه فشل بعد التعديل.</small>':''}</div>`);
 return res.tests}

/* ───────── قائمة النماذج ───────── */
const chatLog=[];
VIEWS.md=async()=>{
 const d=await api('models');const L=d.models;
 const testChip=m=>m.builtin?'':!m.tests?'<span class="chip">لم يُفحص</span>':!m.tested?'<span class="chip warn">يحتاج إعادة فحص</span>':m.tests.ok?'<span class="chip ok">اجتاز الفحص</span>':'<span class="chip bad">فشل الفحص</span>';
 const stChip=m=>m.status==='published'?'<span class="chip ok">منشور</span>':m.status==='off'?'<span class="chip bad">معطّل</span>':'<span class="chip warn">مسودة</span>';
main.innerHTML=`<div class="card"><h3>إضافة سريعة بالكود</h3>
  <div class="sm" style="margin-bottom:8px">اختر الفئة، الصق كود الاتصال (curl أو fetch أو Python…)، فيُضاف النموذج إلى الموقع كاملًا: تحليل ← حفظ ← فحص ← نشر. فئة «ديب سيك وكيل» تُنشئ وكيلًا بواجهة DeepSeek Harness (ملفات وأوامر وخطط) وهو لمشتركي Pro فقط.</div>
  <div class="g2"><div class="fld"><label>الفئة</label><select id="qa-c"><option value="dsh">ديب سيك وكيل (Agent · Pro)</option><option value="agent">وكيل عام (Agent · Pro)</option><option value="plain">نموذج محادثة عادي (للجميع)</option></select></div><div class="fld"><label>الاسم (اختياري)</label><input id="qa-n" maxlength="40" placeholder="DeepSeek Agent"></div></div>
  <div class="fld"><label>كود الاتصال</label><textarea id="qa-t" style="direction:ltr;text-align:left;min-height:96px" placeholder="curl https://… -H 'Authorization: …' -d '{…}'"></textarea></div>
  <div class="row"><button class="btn" id="qa-go">إضافة للموقع بالكامل</button><span class="sm grow" id="qa-s"></span></div><div id="qa-tp"></div></div>
  <div class="card hero"><h3>وكيل النماذج</h3>
  <div class="sm">اكتب له أو الصق أي كود اتصال (curl أو fetch أو Python، ويقبل عدة أكواد معًا). يفهم طلبك، فيضيفه كنموذج جديد أو يربطه بنموذج موجود كاتصال احتياطي يُستبدل تلقائيًا عند الحجب، ثم يفحصه ويخبرك بالنتيجة.<br>أمثلة: «أضف هذا الاتصال» — «اربط هذا بنموذج العالم الشرير» — «استبدل اتصال زيفير بهذا».</div>
  <div class="chl" id="chl"></div>
  <textarea id="ch-t" style="min-height:84px" placeholder="الصق الكود أو اكتب طلبك…"></textarea>
  <div class="row" style="margin-top:8px"><button class="btn" id="ch-go">إرسال للوكيل</button><button class="btn g" id="nw">إضافة يدوية</button><span class="sm" id="ch-s"></span></div></div>
  <div class="row" style="margin:14px 0 4px"><h3 style="margin:0" class="grow">النماذج (${L.length})</h3><span class="sm">المنشورة فقط تظهر للمستخدمين</span></div>
  <div class="mlist">${L.map(m=>`<div class="mc" data-k="${esc(m.key)}"><div class="top">${lgo(m)}<div class="grow"><h4>${esc(m.name)} ${m.version?`<small class="sm" style="display:inline">${esc(m.version)}</small>`:''}${m.agent?'<span class="agb">AGENT</span>':''}</h4><div class="ds">${esc(m.desc||'—')}</div></div></div>
  <div class="chips">${stChip(m)}${testChip(m)}${m.builtin?'<span class="chip">مدمج</span>':''}${!m.agent?'<span class="chip">محادثة فقط</span>':''}${m.kb&&m.kb.total?`<span class="chip run">معرفة ${m.kb.total} مقطع</span>`:''}</div>
  <div class="acts" style="margin:0"><button class="btn s" data-a="str">تقوية</button><button class="btn g s" data-a="test">فحص</button><button class="btn g s" data-a="edit">تعديل</button>
  <button class="btn ${m.status==='published'?'g':'s'} s" data-a="pub" ${m.status==='published'?'':'style="background:#0f8a63"'}>${m.status==='published'?'إلغاء النشر':'نشر'}</button><button class="btn r s" data-a="del">حذف</button></div></div>`).join('')}</div>`;
 $('#qa-go').onclick=async()=>{const code=$('#qa-t').value.trim();if(code.length<8)return toast('الصق كود الاتصال أولًا');const cat=$('#qa-c').value,st=$('#qa-s'),b=$('#qa-go');b.disabled=true;
  try{st.textContent='أحلل الكود…';const r=await api('conn-assist',{text:code});if(!r.ok)throw new Error(r.error||'تعذّر تحليل الكود');
   const cs=r.conns||[r.conn],sg=r.suggest||{};
   const model={name:($('#qa-n').value.trim()||(cat==='dsh'?'DeepSeek Agent':sg.name)||'نموذج جديد').slice(0,40),version:sg.version||'1.0',desc:cat==='dsh'?'وكيل برمجي: ملفات وأوامر وخطط متتالية':(sg.desc||''),agent:cat!=='plain',instructions:'',conn:cs[0],alts:cs.slice(1).map(c=>({...c,enabled:true}))};
   st.textContent='أحفظ النموذج…';const sv=await api('model-save',{model});
   st.textContent='أفحص الاتصال والبروتوكول…';const t=await runTests(sv.id,$('#qa-tp'));
   if(t&&t.ok){await api('model-publish',{id:sv.id,publish:true});toast('أُضيف «'+model.name+'» ونُشر على الموقع');C.show()}
   else{st.innerHTML='<span style="color:var(--amber)">حُفظ كمسودة ولم يجتز الفحص — افتح «تعديل» لمراجعة الاتصال</span>';b.disabled=false}
  }catch(e){st.innerHTML='<span style="color:var(--red)">'+esc(e.message)+'</span>';b.disabled=false}};
 $('#nw').onclick=()=>editor({isNew:true,name:'',version:'1.0',desc:'',agent:false,conn:{type:'aiseek',model:'deepseek/deepseek-chat'},instructions:''});
const drawChat=()=>{$('#chl').innerHTML=chatLog.map(x=>`<div class="cb ${x.r}">${esc(x.t.length>600?x.t.slice(0,600)+'…':x.t)}</div>`).join('');const e=$('#chl');e.scrollTop=e.scrollHeight};
 drawChat();
 $('#ch-go').onclick=async()=>{const t=$('#ch-t').value.trim();if(t.length<2)return toast('اكتب رسالة أو الصق الكود');const b=$('#ch-go');b.disabled=true;$('#ch-t').value='';
  chatLog.push({r:'u',t});const live={r:'a',t:'…'};chatLog.push(live);drawChat();let end=null;const steps=[];
  try{await stream('model-chat',{text:t},m=>{if(m.say){steps.push(m.say);live.t=steps.join('\n')}if(m.step){steps.push((m.step.status==='ok'?'✅ ':m.step.must===false?'⚠️ ':'❌ ')+m.step.label+(m.step.info?' — '+String(m.step.info).slice(0,80):''));live.t=steps.join('\n')}if(m.end)end=m;drawChat()})}
  catch(e){end={reply:e.message}}
  live.t=(steps.length?steps.join('\n')+'\n\n':'')+((end&&end.reply)||'انتهى');b.disabled=false;
  if(end&&end.id){C.show()}else drawChat()};
 $('#ch-t').onkeydown=e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey))$('#ch-go').click()};
 main.onclick=async e=>{const b=e.target.closest('[data-a]');if(!b)return;const k=b.closest('[data-k]').dataset.k,m=L.find(x=>x.key===k);
  try{
   if(b.dataset.a==='edit')editor(m);
   else if(b.dataset.a==='test')await testModal(m);
   else if(b.dataset.a==='str'){
    if(m.builtin){if(!confirm('«'+m.name+'» نموذج مدمج وثابت.\nسأنشئ منه نسخة جديدة «'+m.name+' (مقوّى)» بنفس الاتصال لتضيف إليها معرفتك، ويبقى الأصلي كما هو. متابعة؟'))return;
     const up=(await api('models')).models.find(x=>x.key===k)||m;
     const r=await api('model-save',{model:{name:m.name+' (مقوّى)',version:m.version,desc:m.desc,agent:m.agent,conn:{type:'aiseek',model:up.upstream||''},instructions:''}});C.show();strengthen(r.id)}
    else strengthen(k)}
   else if(b.dataset.a==='pub'){
    if(m.status==='published'){if(!confirm('إلغاء نشر '+m.name+'؟ سيختفي من قائمة المستخدمين.'))return;await api('model-publish',{id:k,publish:false});toast('أُلغي النشر');C.show()}
    else{
     if(!m.builtin&&(!m.tested||!m.tests||!m.tests.ok)){const t=await testModal(m);if(!t||!t.ok)return}
     await api('model-publish',{id:k,publish:true});toast('تم النشر');C.show()}}
   else if(b.dataset.a==='del'){
    if(m.builtin){if(!confirm('«'+m.name+'» مدمج في الكود فلا يمكن حذفه نهائيًا، لكن سأخفيه عن كل المستخدمين (ويمكنك إظهاره بزر نشر). متابعة؟'))return;await api('model-publish',{id:k,publish:false});toast('أُخفي النموذج');C.show()}
    else{if(!confirm('حذف «'+m.name+'» نهائيًا مع كل معرفته وملفاته؟ لا يمكن التراجع.'))return;await api('model-delete',{id:k});toast('حُذف النموذج');C.show()}}
  }catch(er){toast(er.message)}};
};

function modal(title){const m=document.createElement('div');m.className='modal big';
 m.innerHTML=`<div><div class="mhd"><b>${esc(title)}</b><button class="btn g s" data-x>إغلاق</button></div><div class="mbd"></div><div class="mft"></div></div>`;
 document.body.appendChild(m);const close=()=>{m.remove()};
 m.addEventListener('mousedown',e=>{m._dn=e.target===m});
 m.addEventListener('click',e=>{if(e.target.closest('[data-x]')||(e.target===m&&m._dn))close()});
 return{el:m,bd:m.querySelector('.mbd'),ft:m.querySelector('.mft'),close}}

async function testModal(m){
 const M=modal('فحص '+m.name);M.bd.innerHTML='<div id="tp"></div>';M.ft.innerHTML='<span class="sm">يفحص الاتصال واللغة العربية والتعليمات'+(m.agent?' وبروتوكول الـ Agent':'')+' وقاعدة المعرفة.</span>';
 const t=await runTests(m.key,M.bd.querySelector('#tp'));C.show();return t}

/* ───────── المحرّر ───────── */
function editor(m0){
 let m=JSON.parse(JSON.stringify(m0));
 const bi=!!m.builtin,isNew=!!m.isNew;
 m.alts=(m.alts||[]).map((a,i)=>({...a,_i:a._i!==undefined?a._i:(isNew?undefined:i)}));
 const M=modal(isNew?'نموذج جديد':(bi?'تعديل هوية '+m.name:'تعديل '+m.name));
 const cn=m.conn||{type:'aiseek'};
 const draw=()=>{
  M.bd.innerHTML=`
  <div class="sec">الهوية <small>الاسم والوصف والإصدار كما تظهر في قائمة النماذج</small></div>
  <div class="g2"><div class="fld"><label>اسم النموذج</label><input id="f-n" maxlength="40" value="${esc(m.name)}" placeholder="مثال: Zephyr"></div><div class="fld"><label>الإصدار</label><input id="f-v" maxlength="20" value="${esc(m.version||'')}" placeholder="3.5"></div></div>
  <div class="fld"><label>الوصف المختصر (يظهر تحت الاسم)</label><input id="f-d" maxlength="200" value="${esc(m.desc||'')}" placeholder="سريع وخفيف للمحادثة اليومية"></div>
  <div class="sec">النوع</div>
  <label class="tgl"><input type="checkbox" id="f-a" ${m.agent?'checked':''}><span><b>Agent <span class="agb">AGENT</span></b><small>عند التفعيل تظهر شارة AGENT بجانب اسمه، ويستطيع إنشاء الملفات وتحريرها وقراءتها وتنفيذ الأوامر والبرمجة وكل ما يقدّمه الوكيل. عند الإيقاف يكون نموذج محادثة وتفكير وبحث فقط، بلا ملفات ولا أوامر ولا شارة.</small></span></label>
  ${bi?`<div class="sm" style="margin-top:10px">هذا نموذج مدمج: اتصاله ثابت، ويمكنك تعديل هويته ونوعه فقط. ${m.over?'<a href="#" id="rs">استعادة الإعدادات الأصلية</a>':''}</div>`:`
  <div class="sec">الاتصال <small>الاتصال الأساسي نفسه، أو مزوّد آخر</small></div>
  <div class="fld"><label>نوع الاتصال</label><select id="c-t">${TYPES.map(([k,l])=>`<option value="${k}" ${cn.type===k?'selected':''}>${l}</option>`).join('')}</select></div>
  <div id="cf"></div>
  <div class="sec">اتصالات احتياطية <small>تُجرَّب تلقائيًا بالترتيب عند حجب الاتصال الأساسي أو فشله</small></div>
  <div id="alts"></div>
  <div class="fld"><label>أو الصق نص اتصال ليحلله المساعد ويملأ الحقول</label><textarea id="as2" style="direction:ltr;text-align:left;min-height:56px" placeholder="curl … أو كود …"></textarea><div class="row" style="margin-top:6px"><button class="btn g s" id="as2g">تحليل بالمساعد</button><button class="btn g s" id="ct">اختبار الاتصال</button><span class="sm" id="cts"></span></div></div>
  <div class="sec">شخصية النموذج <small>تعليمات تميّزه عن غيره</small></div>
  <div class="fld"><textarea id="f-i" maxlength="30000" style="min-height:120px" placeholder="مثال: أنت زيفير، مساعد خفيف وسريع. تجيب باختصار وبلغة بسيطة…">${esc(m.instructions||'')}</textarea></div>
  <div class="sec">التقوية <small>معرفة مساعدة تُسترجع عند الحاجة؛ لا يعتمد عليها النموذج كليًا</small></div>
  <div class="row"><span class="sm grow">${isNew?'احفظ المسودة أولًا ثم اضغط تقوية.':`المعرفة الحالية: <b>${(m.kb&&m.kb.total)||0}</b> مقطع من ${((m.kb&&m.kb.sources)||[]).length} مصدرًا`}</span><button class="btn s" id="stg" ${isNew?'disabled':''}>فتح التقوية</button></div>`}
  <div class="sec">الفحص التلقائي</div><div id="tp"><div class="sm">${m.tests?'':'لم يُفحص بعد. '}سيُفحص تلقائيًا بعد كل حفظ أو إضافة معرفة.</div></div>`;
  const rs=M.bd.querySelector('#rs');if(rs)rs.onclick=async e=>{e.preventDefault();if(!confirm('استعادة الاسم والوصف الأصليين؟'))return;try{await api('model-reset',{key:m.key})}catch{}toast('أعد فتح النافذة بعد التحديث');M.close();C.show()};
  if(!bi){drawConn();drawAlts();M.bd.querySelector('#c-t').onchange=()=>{keepForm();m.conn={...(m.conn||{}),type:M.bd.querySelector('#c-t').value};drawConn()};
   M.bd.querySelector('#as2g').onclick=assist;M.bd.querySelector('#ct').onclick=ctest;
   M.bd.querySelector('#stg').onclick=()=>{M.close();strengthen(m.id||m.key)}}
  drawFt();
  if(m.tests&&!isNew)showTests(m.tests)};
 const showTests=t=>{const b=M.bd.querySelector('#tp');if(!b)return;b.innerHTML=(t.results||[]).map(r=>`<div class="tst"><span class="d">${r.ok?'✅':(r.must?'❌':'⚠️')}</span><b>${esc(r.label)}</b><span class="sm grow">${esc(r.info||'')}</span></div>`).join('')+`<div class="sm">${fmtD(t.at)}${m.rev&&t.rev!==m.rev?' · قديم: تغيّر النموذج بعده':''}</div>`};
 const keepForm=()=>{const g=s=>M.bd.querySelector(s);if(!g('#f-n'))return;m.name=g('#f-n').value;m.version=g('#f-v').value;m.desc=g('#f-d').value;m.agent=g('#f-a').checked;
  if(!bi){m.instructions=g('#f-i').value;readConn()}};
 function drawConn(){const c=m.conn||{type:'aiseek'},t=c.type||'aiseek',h=M.bd.querySelector('#cf');
  const hd=Object.keys(c.headers||{}).length?JSON.stringify(c.headers,null,1):'';
  h.innerHTML=t==='aiseek'?`<div class="fld"><label>معرّف النموذج لدى القناة الأساسية</label><input id="c-m" list="kn" style="direction:ltr" value="${esc(c.model||'deepseek/deepseek-chat')}"><datalist id="kn">${KNOWN_UP.map(x=>`<option value="${x}">`).join('')}</datalist></div><div class="sm">يستخدم الاتصال نفسه الذي تعمل به النماذج الحالية؛ تضيف أنت الاسم والوصف والتعليمات فقط.</div>`
  :`<div class="fld"><label>رابط الواجهة (https)</label><input id="c-u" style="direction:ltr" value="${esc(c.url||'')}" placeholder="https://api.openai.com/v1/chat/completions"></div>
  <div class="g2"><div class="fld"><label>اسم النموذج لدى المزوّد</label><input id="c-m" style="direction:ltr" value="${esc(c.model||'')}" placeholder="gpt-4o-mini"></div><div class="fld"><label>المفتاح ${c.hasKey?'<span class="chip ok">محفوظ</span>':''}</label><input id="c-k" style="direction:ltr" type="text" autocomplete="off" value="${esc(c.key||'')}" placeholder="sk-…"></div></div>
  <div class="fld"><label>ترويسات إضافية (JSON، اختياري)</label><textarea id="c-h" style="direction:ltr;text-align:left;min-height:50px">${esc(hd)}</textarea></div>
  <div class="g2"><div class="fld"><label>أقصى رموز للرد (اختياري)</label><input id="c-x" type="number" value="${esc(c.maxTokens||'')}"></div>${t==='anthropic'?`<div class="fld"><label>إصدار الواجهة</label><input id="c-v" style="direction:ltr" value="${esc(c.version||'')}" placeholder="2023-06-01"></div>`:'<div></div>'}</div>
  ${t==='custom'?`<div class="fld"><label>قالب الطلب (JSON) — استخدم <code class="k">{{prompt}}</code> و<code class="k">{{model}}</code> و<code class="k">{{key}}</code></label><textarea id="c-b" style="direction:ltr;text-align:left;min-height:110px">${esc(c.bodyTemplate||'')}</textarea></div><div class="g2"><div class="fld"><label>مسار النص في كل جزء مبثوث</label><input id="c-dp" style="direction:ltr" value="${esc(c.deltaPath||'')}" placeholder="choices.0.delta.content"></div><div class="fld"><label>مسار النص في الرد الكامل</label><input id="c-tp" style="direction:ltr" value="${esc(c.textPath||'')}" placeholder="choices.0.message.content"></div></div>`:''}`}
 function readConn(){const g=s=>M.bd.querySelector(s),t=g('#c-t')?g('#c-t').value:'aiseek',c={type:t};if(t==='aiseek'){c.model=g('#c-m')?g('#c-m').value.trim():'';m.conn=c;return}
  if(!g('#c-u'))return;c.url=g('#c-u').value.trim();c.model=g('#c-m').value.trim();c.key=g('#c-k').value.trim();c.maxTokens=g('#c-x').value;
  const hs=g('#c-h').value.trim();if(hs){try{c.headers=JSON.parse(hs)}catch{throw new Error('الترويسات ليست JSON صالحًا')}}else c.headers={};
  if(t==='anthropic')c.version=g('#c-v')?g('#c-v').value.trim():'';
  if(t==='custom'){c.bodyTemplate=g('#c-b').value;c.deltaPath=g('#c-dp').value.trim();c.textPath=g('#c-tp').value.trim()}
  m.conn={...c,hasKey:m.conn&&m.conn.hasKey}}
 async function assist(){const t=M.bd.querySelector('#as2').value.trim();if(t.length<8)return toast('الصق النص أولًا');const s=M.bd.querySelector('#cts');s.textContent='يحلل…';
  try{const r=await api('conn-assist',{text:t});if(!r.ok){s.textContent=r.error;return}keepForm();
   const cs=r.conns||[r.conn];const prim=!m.conn||m.conn.type==='aiseek'||!m.conn.url;
   if(prim){m.conn=cs[0];cs.slice(1).forEach(c=>m.alts.push({...c,enabled:true}))}else cs.forEach(c=>m.alts.push({...c,enabled:true}));
   if(!m.name&&r.suggest.name)m.name=r.suggest.name;if(!m.desc&&r.suggest.desc)m.desc=r.suggest.desc;if((!m.version||m.version==='1.0')&&r.suggest.version)m.version=r.suggest.version;
   draw();toast(cs.length>1?`أُضيف ${cs.length} اتصالات`:'تمت إضافة الاتصال')}catch(e){s.textContent=e.message}}
 function drawAlts(){const box=M.bd.querySelector('#alts');if(!box)return;const host=c=>{try{return new URL(String(c.url||'').replace(/\{\{[^}]*\}\}/g,'x')).host}catch{return c.url||''}};
  box.innerHTML=m.alts.length?m.alts.map((c,i)=>`<div class="alt" data-i="${i}"><input type="checkbox" class="a-en" ${c.enabled!==false?'checked':''} style="width:auto"><span class="em">${esc(host(c))}${c.model?' · '+esc(c.model):''} <span class="chip">${esc(c.type)}</span></span><button class="btn g s" data-a="t">اختبار</button><button class="btn g s" data-a="p">اجعله الأساسي</button><button class="btn r s" data-a="x">حذف</button><span class="sm a-s" style="flex-basis:100%"></span></div>`).join(''):'<div class="sm">لا توجد اتصالات احتياطية. الصق كودًا إضافيًا أعلاه (يمكن لصق عدة أكواد معًا).</div>';
  box.onchange=e=>{const r=e.target.closest('[data-i]');if(r&&e.target.classList.contains('a-en'))m.alts[+r.dataset.i].enabled=e.target.checked};
  box.onclick=async e=>{const bt=e.target.closest('[data-a]');if(!bt)return;const r=bt.closest('[data-i]'),i=+r.dataset.i,c=m.alts[i],st=r.querySelector('.a-s');
   if(bt.dataset.a==='x'){m.alts.splice(i,1);drawAlts()}
   else if(bt.dataset.a==='p'){try{keepForm()}catch(er){return toast(er.message)}const old=m.conn;m.conn=c;m.connFromAlt=c._i;m.alts.splice(i,1);if(old&&old.url)m.alts.unshift({...old,enabled:true,_p:true,_i:undefined});draw()}
   else{st.textContent='يتصل…';try{const x=await api('conn-test',{id:isNew?undefined:(m.id||m.key),alt:c._i,conn:c});st.innerHTML=x.ok?`<span style="color:var(--green)">يعمل ✓ (${Math.round(x.ms/100)/10} ث)</span>`:`<span style="color:var(--red)">${esc(x.error)}</span>`}catch(er){st.innerHTML=`<span style="color:var(--red)">${esc(er.message)}</span>`}}}}
 async function ctest(){const s=M.bd.querySelector('#cts');try{keepForm()}catch(e){return toast(e.message)}s.textContent='يتصل…';
  try{const r=await api('conn-test',{id:isNew?undefined:(m.id||m.key),conn:m.conn});s.innerHTML=r.ok?`<span style="color:var(--green)">يعمل ✓ (${Math.round(r.ms/100)/10} ث) — «${esc(r.sample)}»</span>`:`<span style="color:var(--red)">${esc(r.error)}</span>`}catch(e){s.innerHTML=`<span style="color:var(--red)">${esc(e.message)}</span>`}}
 const drawFt=()=>{const pub=m.status==='published';
  M.ft.innerHTML=`<button class="btn" id="sv">${bi?'حفظ':'حفظ كمسودة وفحص'}</button>${bi||isNew?'':`<button class="btn g" id="ts">فحص الآن</button><button class="btn ${pub?'g':''}" id="pb" style="${pub?'':'background:#0f8a63'}">${pub?'إلغاء النشر':'نشر للمستخدمين'}</button>`}<span class="grow"></span>${bi||isNew?'':'<button class="btn r s" id="dl">حذف النموذج</button>'}`;
  M.ft.querySelector('#sv').onclick=save;
  const ts=M.ft.querySelector('#ts');if(ts)ts.onclick=()=>doTest();
  const pb=M.ft.querySelector('#pb');if(pb)pb.onclick=publish;
  const dl=M.ft.querySelector('#dl');if(dl)dl.onclick=async()=>{if(!confirm('حذف «'+m.name+'» وكل معرفته نهائيًا؟'))return;try{await api('model-delete',{id:(m.id||m.key)});toast('حُذف');M.close();C.show()}catch(e){toast(e.message)}}};
 async function save(){
  try{keepForm()}catch(e){return toast(e.message)}
  if(!m.name.trim())return toast('اكتب اسم النموذج');
  const body={name:m.name,version:m.version,desc:m.desc,agent:m.agent};
  if(bi){body.builtin=true;body.key=m.key}else{body.id=(m.id||m.key);body.instructions=m.instructions;body.conn=m.conn;if(Number.isInteger(m.connFromAlt))body.connFromAlt=m.connFromAlt;body.alts=m.alts.map(a=>({...a}))}
  M.ft.querySelector('#sv').disabled=true;
  try{const r=await api('model-save',{model:body});toast(r.promo&&r.promo.promoted?'تم الحفظ — رُقّي الاتصال الجديد ليكون الأساسي (أسرع وأقوى: '+r.promo.to.ms+'ms)':r.promo&&r.promo.tested&&r.promo.tested.length?'تم الحفظ — الاتصال الجديد بقي احتياطيًا (ليس أسرع وأقوى من الأساسي)':'تم الحفظ');
   if(bi){M.close();C.show();return}
   if(isNew){const d=await api('models');const fresh=d.models.find(x=>x.key===r.id);M.close();C.show();if(fresh){editor(fresh);}return}
   const d=await api('models');m=d.models.find(x=>x.key===(m.id||m.key))||m;m.tests=m.tests;drawFt();await doTest(true)
  }catch(e){toast(e.message)}finally{const b=M.ft.querySelector('#sv');if(b)b.disabled=false}}
 async function doTest(quiet){const box=M.bd.querySelector('#tp');box.scrollIntoView({block:'nearest'});const t=await runTests((m.id||m.key),box);const d=await api('models');m=d.models.find(x=>x.key===(m.id||m.key))||m;drawFt();return t}
 async function publish(){try{
   if(m.status==='published'){await api('model-publish',{id:(m.id||m.key),publish:false});toast('أُلغي النشر')}
   else{let ok=m.tested&&m.tests&&m.tests.ok;if(!ok){const t=await doTest();ok=t&&t.ok}if(!ok)return toast('لم يجتز الفحص');await api('model-publish',{id:(m.id||m.key),publish:true});toast('نُشر للمستخدمين')}
   const d=await api('models');m=d.models.find(x=>x.key===(m.id||m.key))||m;drawFt()}catch(e){toast(e.message)}}

 draw();
}


/* ───────── نافذة التقوية: ملفات / مجلد / رابط / نص ───────── */
const SKIP_EXT=/\.(png|jpe?g|gif|webp|bmp|ico|svgz|zip|gz|tar|rar|7z|pdf|docx?|xlsx?|pptx?|exe|dll|so|bin|mp3|mp4|mov|avi|wav|woff2?|ttf|otf|eot|class|jar|pyc|lock|map)$/i;
const SKIP_DIR=/(^|\/)(\.git|node_modules|dist|build|__pycache__|\.next|vendor)\//;
const MAXB=1100000;
function splitText(t,n){const out=[];let cur='';for(const ln of t.split('\n')){if(cur.length+ln.length+1>n&&cur){out.push(cur);cur=''}if(ln.length>n){for(let i=0;i<ln.length;i+=n)out.push(ln.slice(i,i+n));continue}cur+=ln+'\n'}if(cur)out.push(cur);return out}

async function strengthen(key){
 let d=await api('models');let m=d.models.find(x=>x.key===key);if(!m||m.builtin)return toast('النموذج غير موجود');
 const M=modal('تقوية «'+m.name+'»');
 const reload=async()=>{d=await api('models');m=d.models.find(x=>x.key===key)||m};
 const g=sel=>M.bd.querySelector(sel);
 const draw=()=>{const kb=m.kb||{sources:[],total:0};
  M.bd.innerHTML=`<div class="sm" style="margin:10px 0">المعرفة <b>تساعد</b> النموذج بأجوبة أدق من مصادرك، ولا يعتمد عليها وحدها. ارفع ما تشاء مهما كبر حجمه؛ يُقسَّم ويُفهرس ويُسترجع منه ما يناسب كل سؤال فقط. الآن: <b>${kb.total}</b> مقطع من ${kb.sources.length} مصدرًا.</div>
  <div class="card" style="margin:0 0 10px"><h3>1) ملفات أو مجلد كامل</h3>
   <div id="dz" style="border:2px dashed var(--line);border-radius:14px;padding:22px;text-align:center;color:var(--mut)">اسحب الملفات أو المجلدات إلى هنا<br><small>نصوص وأكواد وmd وjson وcsv وhtml… (لا يُدعم PDF/Word/الصور)</small></div>
   <div class="row" style="margin-top:8px"><button class="btn s" id="b-f">اختيار ملفات</button><button class="btn s" id="b-d">اختيار مجلد كامل</button></div>
   <input type="file" id="i-f" multiple hidden><input type="file" id="i-d" webkitdirectory directory multiple hidden>
   <div class="prog" id="up-b" hidden><i></i></div><div class="sm" id="up-s"></div></div>
  <div class="card" style="margin:0 0 10px"><h3>2) رابط (GitHub أو أي رابط)</h3><div class="sm" style="margin-bottom:6px">مستودع كامل أو مجلد أو ملف على GitHub، أو مجموعة بيانات/نموذج على Hugging Face، أو أي ملف نصي ضخم (يُقرأ بأجزاء ويُستأنف تلقائيًا)، أو أي صفحة ويب. لا يوجد حد لحجم الرابط سوى سعة قاعدة البيانات لديك، والسحب الكبير يتابع نفسه تلقائيًا ما دامت هذه النافذة مفتوحة (ويمكنك الضغط «متابعة» لاحقًا).</div>
   <div class="inl"><input id="k-u" style="direction:ltr" placeholder="https://github.com/user/repo"><button class="btn s" id="k-ua">سحب وتخزين</button></div><div class="prog" id="lk-b" hidden><i></i></div><div class="sm" id="k-pg" style="margin-top:6px"></div></div>
  <div class="card" style="margin:0 0 10px"><h3>3) نص أو تعليمات</h3><input id="k-tn" placeholder="اسم (اختياري)" style="margin-bottom:6px"><textarea id="k-tt" placeholder="اكتب أو الصق معلومات يجب أن يعرفها هذا النموذج…"></textarea><button class="btn s" id="k-ta" style="margin-top:6px">إضافة النص</button></div>
  <div class="sec">المصادر (${kb.sources.length})</div>
  <div id="sl">${kb.sources.length?kb.sources.map(s=>{const pr=s.files>1?Math.round(s.done/s.files*100):(s.status==='ready'?100:0);
   return`<div class="src" data-s="${esc(s.id)}"><span class="ic">${ICONS[s.type]||'📄'}</span><div class="grow"><b>${esc(s.name)}</b>${s.url?`<small class="em" style="direction:ltr;text-align:right">${esc(s.url)}</small>`:''}<small>${s.chunks} مقطع · ${Math.round(s.bytes/1024)} ك.ب${s.files>1?' · ملفات '+s.done+'/'+s.files:''}</small>
   ${s.status==='processing'||s.status==='partial'?`<div class="prog"><i style="width:${pr}%"></i></div>`:''}${s.err?`<small style="color:var(--red)">${esc(s.err)}</small>`:''}</div>
   <span class="chip ${s.status==='ready'?'ok':s.status==='error'?'bad':'run'}">${{ready:'جاهز',processing:'قيد المعالجة',partial:'جزئي',error:'خطأ'}[s.status]||s.status}</span>
   ${s.type==='url'&&s.status!=='ready'?'<button class="btn g s" data-a="cont">متابعة</button>':''}<button class="btn r s" data-a="rm">حذف</button></div>`}).join(''):'<div class="sm">لا توجد مصادر بعد.</div>'}</div>
  <div class="sec">تجربة البحث في المعرفة</div><div class="inl"><input id="k-q" placeholder="اكتب سؤالًا لترى ما سيسترجعه النموذج"><button class="btn g s" id="k-qa">بحث</button></div><div id="k-hits"></div>
  <div class="sec">الفحص التلقائي</div><div id="tp"><div class="sm">يعمل تلقائيًا بعد كل إضافة.</div></div>`;
  M.ft.innerHTML=`<button class="btn" id="ft-t">فحص الآن</button><button class="btn g" id="ft-e">تعديل الهوية والاتصال</button><span class="grow"></span><button class="btn g" data-x>تم</button>`;
  g('#b-f').onclick=()=>g('#i-f').click();g('#b-d').onclick=()=>g('#i-d').click();
  g('#i-f').onchange=e=>upload([...e.target.files]);g('#i-d').onchange=e=>upload([...e.target.files]);
  const dz=g('#dz');dz.ondragover=e=>{e.preventDefault();dz.style.borderColor='var(--blue)'};dz.ondragleave=()=>dz.style.borderColor='';
  dz.ondrop=async e=>{e.preventDefault();dz.style.borderColor='';upload(await dropped(e.dataTransfer))};
  g('#k-ua').onclick=()=>link(g('#k-u').value.trim());
  g('#k-ta').onclick=async()=>{const t=g('#k-tt').value;if(t.trim().length<5)return toast('اكتب النص');try{await api('kb-add',{id:key,type:'text',name:g('#k-tn').value||'نص',text:t});await after('أُضيف النص')}catch(e){toast(e.message)}};
  g('#k-qa').onclick=async()=>{const q=g('#k-q').value.trim();if(!q)return;try{const r=await api('kb-search',{id:key,q});g('#k-hits').innerHTML=r.hits.length?r.hits.map(h=>`<div class="hit"><small>${esc(h.doc)} · ${h.score}</small>\n${esc(h.text)}</div>`).join(''):'<div class="sm" style="margin-top:6px">لا نتائج</div>'}catch(e){toast(e.message)}};
  g('#sl').onclick=async e=>{const b=e.target.closest('[data-a]');if(!b)return;const sid=b.closest('[data-s]').dataset.s;
   try{if(b.dataset.a==='rm'){if(!confirm('حذف هذا المصدر ومقاطعه؟'))return;await api('kb-remove',{id:key,src:sid});await after('حُذف المصدر')}else await link(null,sid)}catch(er){toast(er.message)}};
  M.ft.querySelector('#ft-t').onclick=()=>runTest();
  M.ft.querySelector('#ft-e').onclick=()=>{M.close();editor(m)}};
 const runTest=async()=>{const box=g('#tp');if(!box)return;await runTests(key,box);await reload()};
 const after=async msg=>{await reload();draw();if(msg)toast(msg);await runTest()};
 /* السحب والإفلات (يدعم المجلدات) */
 async function dropped(dt){const out=[];const walk=async(en,path)=>{if(en.isFile){await new Promise(r=>en.file(f=>{try{Object.defineProperty(f,'webkitRelativePath',{value:path+f.name})}catch{}out.push(f);r()},r))}
   else if(en.isDirectory){const rd=en.createReader();for(;;){const ents=await new Promise(r=>rd.readEntries(r,()=>r([])));if(!ents.length)break;for(const x of ents)await walk(x,path+en.name+'/')}}};
  const items=[...(dt.items||[])].map(i=>i.webkitGetAsEntry&&i.webkitGetAsEntry()).filter(Boolean);
  if(items.length){for(const en of items)await walk(en,'')}else out.push(...dt.files);return out}
 async function upload(files){if(!files.length)return;const bar=g('#up-b'),st=g('#up-s'),fill=bar.firstChild;bar.hidden=false;
  const ok=files.filter(f=>!SKIP_EXT.test(f.name)&&!SKIP_DIR.test(f.webkitRelativePath||''));const skipped=files.length-ok.length;
  const label=files.length===1?files[0].name:(((files[0].webkitRelativePath||'').split('/')[0])||'ملفات')+' ('+ok.length+' ملف)';
  let batch=[],size=0,src='',n=0,added=0;const bad=[];
  const flush=async()=>{if(!batch.length)return;const r=await api('kb-add',{id:key,type:'docs',name:label,src,docs:batch});src=r.src||src;added+=batch.length;batch=[];size=0};
  try{for(const f of ok){n++;fill.style.width=Math.round(n/ok.length*100)+'%';st.textContent=`قراءة ${n}/${ok.length}: ${f.name}`;
    let t;try{t=await f.text()}catch{bad.push(f.name);continue}
    if(/\u0000/.test(t.slice(0,4000))||t.trim().length<3){bad.push(f.name);continue}
    const nm=f.webkitRelativePath||f.name;const parts=t.length>MAXB?splitText(t,MAXB):[t];
    for(let i=0;i<parts.length;i++){const doc={name:parts.length>1?`${nm} (جزء ${i+1})`:nm,text:parts[i]};if(size+doc.text.length>MAXB)await flush();batch.push(doc);size+=doc.text.length}}
   st.textContent='جارٍ الفهرسة…';await flush();
  }catch(e){st.textContent=e.message;toast(e.message);await reload();draw();return}
  await reload();draw();g('#up-s').textContent=`أُضيف ${added} ملف${skipped?` · تخطّيت ${skipped} (ثنائي/غير نصي)`:''}${bad.length?` · تعذّر ${bad.length}`:''}`;await runTest()}
 async function link(url,srcId){const pg=g('#k-pg'),bar=g('#lk-b');if(!srcId&&!/^https?:\/\//i.test(url||''))return toast('أدخل رابطًا صحيحًا');
  let action=srcId?'kb-continue':'kb-add',body=srcId?{id:key,src:srcId}:{id:key,type:'url',url},cur=srcId||'';bar.hidden=false;
  try{for(let i=0;i<120;i++){
    const end=await stream(action,body,x=>{if(x.src)cur=x.src;if(x.msg)pg.textContent=x.msg;if(x.total){pg.textContent=`قراءة الملفات ${x.done}/${x.total}…`;bar.firstChild.style.width=Math.round(x.done/x.total*100)+'%'}});
    if(!end||end.error){pg.textContent=(end&&end.error)||'انقطع الاتصال';break}
    if(end.status==='partial'){pg.textContent='تتابع المعالجة تلقائيًا…';action='kb-continue';body={id:key,src:cur};await sleep(300);continue}
    pg.textContent=end.status==='error'?'فشل السحب — راجع رسالة الخطأ في المصدر أدناه':'اكتمل السحب والتخزين';break}
  }catch(e){pg.textContent=e.message}
  await after()}
 draw();if(m.tests)showTests();
 function showTests(){const t=m.tests,b=g('#tp');if(!t||!b)return;b.innerHTML=(t.results||[]).map(r=>`<div class="tst"><span class="d">${r.ok?'✅':(r.must?'❌':'⚠️')}</span><b>${esc(r.label)}</b><span class="sm grow">${esc(r.info||'')}</span></div>`).join('')+`<div class="sm">${fmtD(t.at)}</div>`}
}

/* ───────── الإعلان المنبثق ───────── */
VIEWS.pu=async()=>{
 const {cfg}=await api('cfg');
 const P0=cfg.popup||{enabled:false,id:'',title:'',body:'',button:'المتابعة',art:'chat-check',image:'',c1:'#3a3d46',c2:'#3a3d46',dismissible:true};
 const P={...P0};
 const SW=[['#3a3d46'],['#2f4f6f'],['#3d5a4a'],['#5a4a3a'],['#4a3d5a'],['#5a3d3d'],['#1f2024']];
 main.innerHTML=`<div class="pugrid"><div>
  <div class="card"><label class="tgl"><input type="checkbox" id="p-en" ${P.enabled?'checked':''}><span><b>تفعيل الإعلان المنبثق</b><small>يظهر عند دخول أي مستخدم للموقع مرة واحدة (حتى تغيّر الإعلان أو تطلب إظهاره مجددًا).</small></span></label></div>
  <div class="card"><h3>اكتبه بالذكاء الاصطناعي</h3><div class="sm" style="margin-bottom:6px">اشرح الفكرة بجملة، ونموذج مدرَّب على صياغة نوافذ الإطلاق يكتب العنوان والوصف بترتيب وهدوء ويختار المجسم والألوان.</div>
   <textarea id="p-idea" placeholder="مثال: إطلاق النموذج الخفيف Zephyr 3.5 للمحادثة السريعة">${''}</textarea><div class="row" style="margin-top:8px"><button class="btn" id="p-ai">توليد الإعلان</button><span class="sm" id="p-s"></span></div></div>
  <div class="card"><h3>المحتوى</h3><div class="fld"><label>العنوان</label><input id="p-t" maxlength="80" value="${esc(P.title)}"></div><div class="fld"><label>النص</label><textarea id="p-b" maxlength="600" style="min-height:110px">${esc(P.body)}</textarea></div>
   <div class="fld"><label>نص الزر</label><input id="p-bt" maxlength="30" value="${esc(P.button)}"></div></div>
  <div class="card"><h3>المجسّم في المنتصف</h3><div class="pug" id="p-art"></div>
   <div class="row" style="margin-top:10px"><button class="btn g s" id="p-img">رفع صورة بدلًا من المجسم</button><button class="btn g s" id="p-imgx" ${P.image?'':'hidden'}>إزالة الصورة</button><input type="file" id="p-if" accept="image/*" hidden></div>
   <h3 style="margin-top:14px">الألوان</h3><div class="row"><label class="sm">لون الخلفية (صلب بلا تدرّج)</label><input type="color" id="p-c1" value="${esc(P.c1)}"></div><div class="sw" id="p-sw">${SW.map(([a],i)=>`<button data-i="${i}" style="background:${a}" aria-label="لون ${i+1}"></button>`).join('')}</div></div>
  <div class="card"><label class="tgl"><input type="checkbox" id="p-dm" ${P.dismissible!==false?'checked':''}><span><b>زر إغلاق ×</b><small>أوقفه لإجبار المستخدم على الضغط على الزر الرئيسي.</small></span></label>
   <label class="tgl" style="margin-top:8px"><input type="checkbox" id="p-new"><span><b>إظهاره مجددًا لمن رآه</b><small>يُعدّ إعلانًا جديدًا فيظهر للجميع مرة أخرى.</small></span></label></div>
  <div class="row"><button class="btn" id="p-sv">حفظ الإعلان</button><span class="sm" id="p-ss"></span></div></div>
  <div class="pvw"><div class="sm" style="margin-bottom:8px">معاينة مباشرة</div><div id="p-pv"></div></div></div>`;
 const g=s=>main.querySelector(s);
 const read=()=>{P.title=g('#p-t').value;P.body=g('#p-b').value;P.button=g('#p-bt').value||'المتابعة';P.c1=g('#p-c1').value;P.c2=P.c1;P.dismissible=g('#p-dm').checked;P.enabled=g('#p-en').checked};
 const prev=()=>{read();g('#p-pv').innerHTML=ART.preview({...P,art:P.image?'custom':P.art})};
 const artGrid=()=>{g('#p-art').innerHTML=ART.ids.map(id=>`<button data-id="${id}" class="${!P.image&&P.art===id?'on':''}">${ART.art(id,40)}${ART.names[id]}</button>`).join('')};
 g('#p-art').onclick=e=>{const b=e.target.closest('[data-id]');if(!b)return;P.art=b.dataset.id;P.image='';g('#p-imgx').hidden=true;artGrid();prev()};
 g('#p-img').onclick=()=>g('#p-if').click();
 g('#p-if').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{P.image=await imgData(f,420,140000);P.art='custom';g('#p-imgx').hidden=false;artGrid();prev()}catch(er){toast(er.message)}};
 g('#p-imgx').onclick=()=>{P.image='';P.art='chat-check';g('#p-imgx').hidden=true;artGrid();prev()};
 g('#p-sw').onclick=e=>{const b=e.target.closest('[data-i]');if(!b)return;g('#p-c1').value=SW[+b.dataset.i][0];prev()};
 main.querySelectorAll('input,textarea').forEach(x=>{if(x.id!=='p-idea')x.addEventListener('input',prev)});
 g('#p-ai').onclick=async()=>{const idea=g('#p-idea').value.trim();if(idea.length<4)return toast('اكتب الفكرة أولًا');const b=g('#p-ai'),s=g('#p-s');b.disabled=true;s.textContent='يكتب…';
  try{const r=await api('popup-ai',{idea});const x=r.popup;g('#p-t').value=x.title||'';g('#p-b').value=x.body||'';g('#p-bt').value=x.button||'المتابعة';if(/^#[0-9a-f]{6}$/i.test(x.c1||''))g('#p-c1').value=x.c1;
   if(ART.ids.includes(x.art)){P.art=x.art;P.image='';g('#p-imgx').hidden=true}artGrid();prev();s.textContent='تم — راجع المعاينة وعدّل ما تشاء'}catch(e){s.textContent=e.message}b.disabled=false};
 g('#p-sv').onclick=async()=>{read();if(P.enabled&&(!P.title.trim()||!P.body.trim()))return toast('اكتب العنوان والنص');
  const changed=['title','body','button','art','image','c1','c2'].some(k=>String(P[k]||'')!==String(P0[k]||''));
  const id=(!P0.id||changed||g('#p-new').checked)?String(Date.now()):P0.id;
  try{const r=await api('cfg-set',{cfg:{popup:{...P,id,art:P.image?'custom':P.art}}});Object.assign(P0,r.cfg.popup||{});g('#p-new').checked=false;g('#p-ss').textContent=P.enabled?'محفوظ ومفعّل — سيظهر للمستخدمين عند الدخول':'محفوظ (غير مفعّل)';toast('تم الحفظ')}catch(e){toast(e.message)}};
 artGrid();prev();
};
/* ───────── الشعار ───────── */
/* حذف الخلفية: يكتشف لون الخلفية من الحواف ويمسحه بالتعبئة من الأطراف (فلا تتأثر ألوان داخل الشعار)، مع تنعيم الحواف وقصّ الفراغ */
function removeBg(src,tol,holes){
 const w=src.width,h=src.height,c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(src,0,0);
 const im=x.getImageData(0,0,w,h),d=im.data,N=w*h,bd=[];
 for(let i=0;i<w;i++){bd.push(i,(h-1)*w+i)}for(let j=0;j<h;j++){bd.push(j*w,j*w+w-1)}
 let tr=0;for(const k of bd)if(d[k*4+3]<16)tr++;
 const hasAlpha=tr>bd.length*.5;
 if(!hasAlpha){
  const cnt={};for(const k of bd){const o=k*4;if(d[o+3]<200)continue;const q=(d[o]>>4)<<8|(d[o+1]>>4)<<4|(d[o+2]>>4);(cnt[q]=cnt[q]||[0,0,0,0]);const a=cnt[q];a[0]++;a[1]+=d[o];a[2]+=d[o+1];a[3]+=d[o+2]}
  let best=null;for(const q in cnt)if(!best||cnt[q][0]>best[0])best=cnt[q];
  if(best){const br=best[1]/best[0],bg=best[2]/best[0],bb=best[3]/best[0];
   const dist=o=>Math.hypot(d[o]-br,d[o+1]-bg,d[o+2]-bb);
   const bgm=new Uint8Array(N),q=[];
   for(const k of bd){if(!bgm[k]&&(d[k*4+3]<16||dist(k*4)<=tol)){bgm[k]=1;q.push(k)}}
   for(let qi=0;qi<q.length;qi++){const k=q[qi],px=k%w,py=(k-px)/w;
    for(const [nx,ny] of [[px-1,py],[px+1,py],[px,py-1],[px,py+1]]){if(nx<0||ny<0||nx>=w||ny>=h)continue;const n=ny*w+nx;if(!bgm[n]&&(d[n*4+3]<16||dist(n*4)<=tol)){bgm[n]=1;q.push(n)}}}
   if(holes)for(let k=0;k<N;k++)if(!bgm[k]&&d[k*4+3]>=16&&dist(k*4)<=tol)bgm[k]=1;
   /* حافة ناعمة: بكسلات مجاورة للخلفية تُمرَّر شفافيتها حسب بُعدها عن لون الخلفية، مع إزالة تلوّن الحافة */
   const edge=new Uint8Array(N);
   for(let k=0;k<N;k++){if(bgm[k])continue;const px=k%w,py=(k-px)/w;let nb=false;
    for(let dy=-2;dy<=2&&!nb;dy++)for(let dx=-2;dx<=2;dx++){const nx=px+dx,ny=py+dy;if(nx<0||ny<0||nx>=w||ny>=h){continue}if(bgm[ny*w+nx]){nb=true;break}}
    if(nb)edge[k]=1}
   for(let k=0;k<N;k++){const o=k*4;
    if(bgm[k]){d[o+3]=0;continue}
    if(edge[k]){const dd=dist(o),a=Math.max(0,Math.min(1,(dd-tol*.5)/(tol*1.5)));
     if(a<1){d[o+3]=Math.round(d[o+3]*a);if(a>.05){d[o]=Math.max(0,Math.min(255,(d[o]-br*(1-a))/a));d[o+1]=Math.max(0,Math.min(255,(d[o+1]-bg*(1-a))/a));d[o+2]=Math.max(0,Math.min(255,(d[o+2]-bb*(1-a))/a))}}}}
  }
 }
 x.putImageData(im,0,0);
 /* قصّ الفراغ حول الشعار */
 let x0=w,y0=h,x1=-1,y1=-1;for(let k=0;k<N;k++)if(d[k*4+3]>12){const px=k%w,py=(k-px)/w;if(px<x0)x0=px;if(px>x1)x1=px;if(py<y0)y0=py;if(py>y1)y1=py}
 if(x1<0)return c;
 const pad=Math.round(Math.max(x1-x0,y1-y0)*.04)+1;x0=Math.max(0,x0-pad);y0=Math.max(0,y0-pad);x1=Math.min(w-1,x1+pad);y1=Math.min(h-1,y1+pad);
 const o=document.createElement('canvas');o.width=x1-x0+1;o.height=y1-y0+1;o.getContext('2d').drawImage(c,x0,y0,o.width,o.height,0,0,o.width,o.height);return o}
VIEWS.lo=async()=>{
 const {cfg}=await api('cfg');const L0=cfg.logo||{data:'',bg:'none',color:'#bc9970'};const L={...L0};
 main.innerHTML=`<div class="card"><h3>شعار التطبيق</h3><div class="sm" style="margin-bottom:10px">يظهر في الشاشة الرئيسية وشاشة الدخول وأيقونة التبويب. ارفع صورة PNG أو SVG أو JPG أو WebP (تُصغَّر تلقائيًا)، واختر عرضها بخلفية ملوّنة أو بدونها.</div>
  <div class="row" style="gap:16px;align-items:center;flex-wrap:wrap"><div id="lo-pv" style="width:120px;height:120px;border-radius:26px;background:#151517;border:1px solid var(--line);display:grid;place-items:center"></div>
  <div class="grow"><div class="fld"><label>الصورة</label><input type="file" id="lo-f" accept="image/png,image/jpeg,image/webp,image/svg+xml"></div>
  <div class="row" style="gap:8px;margin:8px 0;flex-wrap:wrap;align-items:center"><label class="tgl" style="margin:0"><input type="radio" name="lb" value="none"> <span><b>بدون خلفية</b></span></label><label class="tgl" style="margin:0"><input type="radio" name="lb" value="tile"> <span><b>بخلفية ملوّنة</b></span></label><input type="color" id="lo-c" style="width:44px;height:34px;padding:0;border:0;background:none;border-radius:8px"></div>
  <div class="row" style="gap:8px;margin:8px 0;flex-wrap:wrap;align-items:center"><label class="tgl" style="margin:0"><input type="checkbox" id="lo-rm" checked> <span><b>حذف خلفية الصورة تلقائيًا</b></span></label><label class="tgl" style="margin:0"><input type="checkbox" id="lo-h"> <span>حتى الفراغات الداخلية</span></label></div>
  <div class="row" style="gap:10px;margin:8px 0;align-items:center"><span class="sm">الحساسية</span><input type="range" id="lo-t" min="8" max="110" value="42" style="flex:1;min-width:0"></div>
  <div class="sm">يكتشف لون الخلفية من حواف الصورة ويمسحه ويقصّ الفراغ، ويبقى الشعار فقط. إن بقيت بقايا زِد الحساسية، وإن قُضمت أطراف الشعار قلّلها.</div></div></div>
  <div class="row" style="margin-top:12px"><button class="btn" id="lo-s">حفظ الشعار</button><button class="btn g" id="lo-r">استعادة الشعار الأصلي</button><span class="sm grow" id="lo-m"></span></div></div>`;
 const pv=()=>{const e=$('#lo-pv');if(!L.data){e.innerHTML='<span class="sm">الشعار الأصلي</span>';return}
  e.style.backgroundImage='conic-gradient(#2a2a2e 25%,#1b1b1e 0 50%,#2a2a2e 0 75%,#1b1b1e 0)';e.style.backgroundSize='14px 14px';
  e.innerHTML=L.bg==='tile'?`<div style="width:100px;height:100px;border-radius:26px;background:${L.color};display:grid;place-items:center"><img src="${L.data}" style="width:66px;height:66px;object-fit:contain" alt=""></div>`:`<img src="${L.data}" style="width:100px;height:100px;object-fit:contain" alt="">`};
 const sync=()=>{document.querySelectorAll('input[name=lb]').forEach(r=>r.checked=r.value===L.bg);$('#lo-c').value=L.color||'#bc9970';$('#lo-c').style.opacity=L.bg==='tile'?1:.35;pv()};sync();
 document.querySelectorAll('input[name=lb]').forEach(r=>r.onchange=()=>{L.bg=r.value;sync()});
 $('#lo-c').oninput=e=>{L.color=e.target.value;pv()};
 let SRC=null;
 const load=f=>new Promise((ok,no)=>{const u=URL.createObjectURL(f),i=new Image();i.onload=()=>{URL.revokeObjectURL(u);ok(i)};i.onerror=no;i.src=u});
 const render=()=>{if(!SRC)return;const k=Math.min(1,256/Math.max(SRC.width,SRC.height)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(SRC.width*k));c.height=Math.max(1,Math.round(SRC.height*k));c.getContext('2d').drawImage(SRC,0,0,c.width,c.height);
  const out=$('#lo-rm').checked?removeBg(c,+$('#lo-t').value,$('#lo-h').checked):c;const d=out.toDataURL('image/png');
  if(d.length>180000)return toast('الصورة كبيرة؛ استخدم صورة أصغر');L.data=d;sync()};
 $('#lo-rm').onchange=render;$('#lo-h').onchange=render;$('#lo-t').oninput=render;
 $('#lo-f').onchange=async e=>{const f=e.target.files[0];if(!f)return;
  try{if(f.type==='image/svg+xml'){L.data=await new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=no;r.readAsDataURL(f)});SRC=null;if(L.data.length>180000)return toast('الصورة كبيرة؛ استخدم صورة أصغر');sync()}
   else{SRC=await load(f);render()}}catch{toast('تعذّرت قراءة الصورة')}};
 $('#lo-s').onclick=async()=>{if(!L.data)return toast('ارفع صورة أولًا');try{await api('cfg-set',{cfg:{logo:{data:L.data,bg:L.bg,color:L.color}}});$('#lo-m').textContent='تم الحفظ — يظهر للمستخدمين عند التحديث';toast('حُفظ الشعار')}catch(e){toast(e.message)}};
 $('#lo-r').onclick=async()=>{if(!confirm('استعادة الشعار الأصلي؟'))return;try{await api('cfg-set',{cfg:{logo:null}});L.data='';sync();toast('استُعيد الشعار الأصلي')}catch(e){toast(e.message)}};
};
};
