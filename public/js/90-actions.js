'use strict';
/* الإجراءات: إرسال، إيقاف، إعادة، نسخ…
   ملف عادي (ليس وحدة): تتشارك الملفات النطاق العام بترتيب التحميل في index.html. */
/* ═══════════════ الإجراءات ═══════════════ */
const findMsg=id=>cur?.messages.find(m=>m.id===id);
const H={
 'open-file':(b,m)=>{const id=b.dataset.fid;if(!id)return;let f=(m.afiles||[]).find(x=>x.id===id);
  if(!f&&id.startsWith('live:')){const nm=id.slice(5),re=/<file\s+name="([^"]+)"[^>]*>([\s\S]*?)(<\/file>|$)/g;let x,last;while((x=re.exec(m.answer||'')))if(x[1]===nm)last=x;if(last)f={name:nm,content:unfence(trimNl(last[2])),ver:1}}
  if(f&&f.state!=='error')openFile(f);else if(f)toast(f.err||'تعذّر')},
 'open-browser':(b)=>{bpId=b.dataset.i;renderBp(true)},
 'open-shot':(b)=>openShot(b.dataset.i),
 'toggle-round':(b,m)=>{m.ui.g=m.ui.g||{};const k=b.dataset.g;m.ui.g[k]=!m.ui.g[k];rerender(m)},
 'open-sum':(b,m)=>openSum(m,b.dataset.r==null?-1:+b.dataset.r),
 'toggle-thk':(b,m)=>{const it=(m.items||[]).find(x=>x.id===b.dataset.i);if(it){it.thOpen=!it.thOpen;rerender(m)}},
 'toggle-fthk':(b,m)=>{const it=(m.items||[]).find(x=>x.id===b.dataset.i);if(it){it.thkOpen=!it.thkOpen;rerender(m)}},
 'toggle-fop':(b,m)=>{const it=(m.items||[]).find(x=>x.id===b.dataset.i);if(it){it.open=!it.open;rerender(m)}},
 'copy-diff':(b,m)=>{const it=(m.items||[]).find(x=>x.id===b.dataset.i);if(it)copyText((it.lines||[]).map(l=>(l.t==='+'?'+':l.t==='-'?'-':' ')+l.s).join('\n'))},
 'toggle-mt':(b,m)=>{const it=(m.items||[]).find(x=>x.id===b.dataset.i);if(it){it.closed=!it.closed;rerender(m)}},
 'toggle-grp':(b,m)=>{m.ui.g=m.ui.g||{};const k=b.dataset.g,btn=b.classList.contains('open'),run=b.classList.contains('live');if(run&&btn)m.ui.full=!m.ui.full;else m.ui.g[k]=!btn;rerender(m)},
 'wk-toggle':(b,m)=>{m.ui=m.ui||{};m.ui.wk=m.ui.wk||{};const k=b.dataset.wid;m.ui.wk[k]=!m.ui.wk[k];rerender(m)},
 'toggle-think':(b,m)=>{if(m.status==='running'&&!m.answer)m.ui.full=!m.ui.full;else{m.ui.think=!thinkOpen(m);m.ui.touched=true}rerender(m)},
 sources:(b,m)=>openSources(m),cite:(b,m)=>openSources(m,+b.dataset.n),
 copy:(b,m)=>copyText(finalText(m)),'copy-user':(b,m)=>copyText(m.text||''),
 'copy-code':b=>copyText(b.closest('.code').querySelector('code').textContent),
 'dl-card':b=>{const id=b.dataset.fid;let f=null;for(const m of(cur?cur.messages:[]))for(const x of(m.afiles||[]))if(x.id===id)f=x;if(!f)return;const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([f.content||''],{type:'text/plain;charset=utf-8'}));a.download=f.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)},
 'dl-code':b=>{const t=b.closest('.code').querySelector('code').textContent,a=document.createElement('a');a.href=URL.createObjectURL(new Blob([t],{type:'text/plain;charset=utf-8'}));a.download=b.dataset.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)},
 'run-code':b=>openPreview(b.closest('.code').querySelector('code').textContent,b.dataset.lang),
 share:async(b,m)=>{if(!m.answer)return;if(navigator.share){try{await navigator.share({text:finalText(m)});return}catch{}}copyText(finalText(m))},
 tts:(b,m)=>{if(!('speechSynthesis' in window))return toast('القراءة الصوتية غير مدعومة');
  if(speaking===m.id){speechSynthesis.cancel();speaking=null;return rerender(m)}
  speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(finalText(m).replace(/[`*#>|]/g,''));u.lang='ar';u.onend=u.onerror=()=>{speaking=null;rerender(m)};speaking=m.id;speechSynthesis.speak(u);rerender(m)},
 'fb-up':(b,m)=>{m.fb=m.fb===1?0:1;saveC();rerender(m)},'fb-down':(b,m)=>{m.fb=m.fb===-1?0:-1;saveC();rerender(m)},
 regen:(b,m)=>regenerate(m),retry:(b,m)=>regenerate(m),
 'gen-save':(b,m)=>genSave(m.gen[+b.dataset.g]),'gen-again':(b,m)=>genRetry(m,+b.dataset.g),'gen-open':(b,m)=>genView(m.gen[+b.dataset.g]),
 edit:(b,m)=>{if(isRun())return toast('أوقف التنفيذ أولًا');const i=cur.messages.indexOf(m);ta.value=m.text||'';files=(m.files||[]).slice();cur.messages.length=i;saveC();renderChat();renderFiles();grow();ta.focus()},
 'open-settings':()=>openSettings(),
 'rm-file':b=>{files.splice(+b.dataset.i,1);renderFiles()},
 'toggle-umsg':(b,m)=>{m.uex=!m.uex;rerender(m)},
 'toggle-ucode':(b,m)=>{m.ucode=m.ucode||{};const i=+b.dataset.i;m.ucode[i]=!m.ucode[i];rerender(m)},
 'proj-menu':b=>openProjMenu(b),'perm-menu':b=>openPermMenu(b),'mode-menu':b=>openModeMenu(b),'credit-info':()=>{const c=cfg.credits;if(!c)return;toast(c.unlimited?'رصيد غير محدود (المالك)':`المتبقي ${crNum(c.remaining)} — الأمر الحقيقي ${crNum(c.costRun)} · المتصفح ${crNum(c.costBrowse)}`)},'model-menu':b=>openModelPop(b),'ctx-menu':b=>openCtxMenu(b),'ptop-toggle':()=>{const el=$('#ptop');S.ptopMode=el.classList.contains('open')?'closed':'open';renderPtop()}};
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(!b)return;const me=b.closest('[data-mid]');H[b.dataset.act]?.(b,me&&findMsg(me.dataset.mid),e)});
function regenerate(m){const i=cur.messages.indexOf(m),um=cur.messages.slice(0,i).reverse().find(x=>x.role==='user');if(um)enqueueTurn(cur,um)}
async function send(){
 const text=ta.value.trim();
 unstick(cur);
 if(isRun()){if(!text&&!files.length)stopConvo(cur);else{toast('المهمة تعمل الآن — اضغط ■ للإيقاف أولًا ثم أرسل رسالتك');try{navigator.vibrate&&navigator.vibrate(18)}catch{}}return}
 if(!text&&!files.length)return;
 if(IMGMODE&&text){imgSend(text);return}
 if(files.some(f=>f.busy&&!f.p)){toast('انتظر اكتمال قراءة الملف');return}
 {const pend=files.filter(f=>f.p);if(pend.length){toast('جارٍ تحليل الصورة قبل الإرسال…');await Promise.race([Promise.all(pend.map(f=>f.p)),new Promise(r=>setTimeout(r,45000))])}}
 if(!cur){cur={id:uuidv7(),sid:uuidv7(),title:'',created:Date.now(),messages:[]};convos.unshift(cur)}
 if(cur.messages.length&&(cur.kind==='task'||cur.kind==='chat'||cur.kind==='web')&&cur.kind!==(webOn()?'web':agentOn()?'task':'chat')){try{applyConvoMode(cur)}catch{}} /* المحادثة تحتفظ بوضعها حتى لو تغيّر النموذج الحيّ أثناء التنقل */
 cur.kind=webOn()?'web':agentOn()?'task':'chat';cur.model=S.model;if(S.homeModel!==S.model){S.homeModel=S.model;saveS()}
 const um={role:'user',id:uuidv7(),text,files:files.map(({p,busy,err,...r})=>r),ts:Date.now()};if(files.some(f=>f.img))um.vis=1;cur.messages.push(um);if(fileOn()){anchorMid=um.id;basePad=null;anchorLock=true;[40,120,260,500,900].forEach(t=>setTimeout(()=>{try{if(anchorLock&&anchorMid===um.id)applyAnchor(true)}catch{}},t))}else clearAnchor();S.ptopMode=null;if(agentOn()&&S.proj)cur.proj=S.proj;
 /* على اللمس: ينزل الشريط مصغّرًا بعد الإرسال؛ على الحاسوب يبقى المؤشر في مكانه لمتابعة الكتابة */
 if(matchMedia('(pointer:coarse)').matches&&document.activeElement&&document.activeElement.blur)document.activeElement.blur();
 ta.value='';files=[];grow();renderFiles();saveC();libAuto(um.files);enqueueTurn(cur,um)}
sendBtn.onclick=send;
ta.addEventListener('input',()=>{grow();updateSend()});
ta.addEventListener('keydown',e=>{if(lockOn()){if(e.key==='Enter')e.preventDefault();return}if(e.key==='Enter'&&!e.shiftKey&&!matchMedia('(pointer:coarse)').matches){e.preventDefault();send()}});
function grow(){ta.style.height='auto';ta.style.height=Math.min(ta.scrollHeight,160)+'px'}
$('#attach').onclick=e=>{if(lockOn()){toast('انتظر انتهاء المهمة أو أوقفها بزر ■');return}openAddMenu(e.currentTarget)};
/* ملف نصي: حتى 150KB في المحادثة العادية، وحتى 900KB (نحو 20 ألف سطر) مع الوكيل ليقرأه ويعدّله كاملًا */
const maxFile=()=>fileOn()?900000:150000,filesTotal=()=>files.reduce((n,x)=>n+(x.content?x.content.length:0),0);
async function addTextFile(f){
 if(f.size>maxFile()){toast(`«${f.name}» أكبر من ${fileOn()?'900KB':'150KB'}`);return}
 let t;try{t=await f.text()}catch{toast('تعذّرت قراءة '+f.name);return}
 if(/\u0000/.test(t.slice(0,4000))||(t.slice(0,4000).match(/\ufffd/g)||[]).length>8){toast(`«${f.name}» ليس ملفًا نصيًا (الصيغ الثنائية غير مدعومة)`);return}
 if(filesTotal()+t.length>1300000){toast('حجم الملفات المرفقة في الرسالة كبير جدًا');return}
 if(files.some(x=>x.name===f.name&&x.content===t))return;
 files.push({name:f.name,content:t,lines:t.split('\n').length})}
const onPick=async e=>{for(const f of e.target.files){
 if(/^image\//.test(f.type)){await addImage(f);continue}
 if(/\.(pdf|docx|xlsx|xls)$/i.test(f.name)){await addDocFile(f);continue}
 await addTextFile(f)}e.target.value='';renderFiles()};
['#file','#photo','#cam'].forEach(id=>{$(id).onchange=onPick});
/* صورة: تُصغَّر إلى JPEG (حتى 1280px) لتبقى خفيفة */
async function addImage(f){if(!f)return;if(files.filter(x=>x.img).length>=3)return toast('حتى 3 صور في الرسالة');
 try{const url=URL.createObjectURL(f),im=await new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=url});
  const k=Math.min(1,1280/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);
  c.getContext('2d').drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(url);
  let q=.82,d=c.toDataURL('image/jpeg',q);while(d.length>330000&&q>.4){q-=.12;d=c.toDataURL('image/jpeg',q)}
  const ff={name:(f.name||'صورة').replace(/\.[^.]+$/,'')+'.jpg',img:d,mime:'image/jpeg',busy:true};files.push(ff);renderFiles();analyzeImg(ff)}catch{toast('تعذّرت قراءة الصورة')}}
/* تحليل الصورة فور إرفاقها (نماذج رؤية مجانية)، ويُنتظر اكتماله قبل الإرسال */
function analyzeImg(ff){ff.p=fetch('/api/vision',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({img:ff.img})}).then(r=>r.json().then(j=>({ok:r.ok,j}))).then(({ok,j})=>{if(ok&&j.desc)ff.desc=j.desc;else{ff.err=j.error||'تعذّر التحليل';if(j.code!=='off')toast(ff.err)}}).catch(()=>{ff.err='تعذّر الاتصال'}).finally(()=>{ff.busy=false;delete ff.p;renderFiles()})}
/* لصق كود أو نص طويل: يتحول إلى كتلة مرفقة بدل إغراق الخانة */
const guessLang=t=>/<html|<!doctype|<div|<\/\w+>/i.test(t)?'html':/^\s*(def |import \w+|from \w+ import|class \w+:)/m.test(t)&&!/[;{}]\s*$/m.test(t)?'py':/^\s*(SELECT|INSERT|UPDATE|CREATE TABLE)\b/im.test(t)?'sql':/^\s*[{[]/.test(t)&&/"\s*:/.test(t)?'json':/(function\s*\w*\(|=>|const |let |var |console\.|require\()/.test(t)?'js':/[{};]\s*$/m.test(t)&&/\b(public|private|static|void|int|string|#include|using)\b/.test(t)?'java':'txt';
const looksCode=t=>{const L=t.split('\n');if(L.length<5)return false;const sig=L.filter(l=>/[{};()=<>]|^\s{2,}\S|^\s*(def|class|import|from|return|if|for|while|function|const|let|var|#include)\b/.test(l)).length;return sig/L.length>.5};
let snipN=0;
ta.addEventListener('paste',e=>{const cd=e.clipboardData;if(!cd)return;
 const im=[...(cd.items||[])].find(x=>x.kind==='file'&&/^image\//.test(x.type));if(im){e.preventDefault();addImage(im.getAsFile());return}
 const t=cd.getData('text');if(!t)return;const n=t.split('\n').length,code=looksCode(t);
 if(code&&(n>=6||t.length>400)||t.length>4000){e.preventDefault();const lang=code?guessLang(t):'txt';snipN++;files.push({name:(code?'كود '+(LANGX[lang]||''):'نص ملصوق')+' '+snipN,content:t,kind:'code',lang,lines:n});renderFiles()}});
ta.addEventListener('dragover',e=>e.preventDefault());
ta.addEventListener('drop',async e=>{const fl=[...(e.dataTransfer?e.dataTransfer.files:[])];if(!fl.length)return;e.preventDefault();for(const f of fl){if(/^image\//.test(f.type))await addImage(f);else await addTextFile(f)}renderFiles()});
let pt=0,pskip=false;
$('#pills').addEventListener('pointerdown',e=>{if(!e.target.closest('[data-pill=deep]'))return;clearTimeout(pt);pt=setTimeout(()=>{pt=0;pskip=true;setTimeout(()=>{pskip=false},900);openTeam()},550)});
['pointerup','pointerleave','pointercancel'].forEach(ev=>$('#pills').addEventListener(ev,()=>clearTimeout(pt)));
$('#pills').addEventListener('contextmenu',e=>e.preventDefault());
$('#pills').addEventListener('click',e=>{if(pskip){pskip=false;return}const b=e.target.closest('[data-pill]');if(!b)return;
 if(b.dataset.pill==='deep')setEffort(thinkLvl()==='off'?'high':'off');else S.smartSearch=!S.smartSearch;saveS();renderPills()});
