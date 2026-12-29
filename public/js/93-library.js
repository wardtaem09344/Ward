'use strict';
/* المكتبة: ملفات وصور محفوظة
   ملف عادي (ليس وحدة): تتشارك الملفات النطاق العام بترتيب التحميل في index.html. */
/* ═══════════════ المكتبة: ملفات وصور محفوظة لكل حساب ═══════════════ */
let libCache=null;
const libSize=n=>n>1048576?(n/1048576).toFixed(1)+'MB':Math.max(1,Math.round((n||0)/1024))+'KB';
async function libLoad(force){if(libCache&&!force)return libCache;try{const r=await fetch('/api/sync?lib=1',{cache:'no-store'});if(!r.ok)throw 0;libCache=(await r.json()).items||[]}catch{libCache=libCache||[]}return libCache}
function mkThumb(src){return new Promise(res=>{const i=new Image();i.onload=()=>{try{const c=document.createElement('canvas'),k=84/Math.min(i.width,i.height);c.width=Math.max(1,Math.round(i.width*k));c.height=Math.max(1,Math.round(i.height*k));if(c.width>168)c.width=168;if(c.height>168)c.height=168;c.getContext('2d').drawImage(i,0,0,c.width,c.height);res(c.toDataURL('image/jpeg',.6))}catch{res('')}};i.onerror=()=>res('');i.src=src})}
async function libPut(it){if(it.img&&!it.thumb)it.thumb=await mkThumb(it.img);
 try{const r=await jpost('/api/sync',{action:'lib-put',item:it}),j=await r.json().catch(()=>({}));if(r.ok&&j.ok){if(libCache&&j.meta&&!libCache.some(x=>x.id===j.meta.id))libCache.unshift(j.meta);return j}return{error:j.error||'تعذّر الحفظ'}}catch{return{error:'تعذّر الحفظ'}}}
function libAuto(fs){if(!srvMode()||!fs||!fs.length)return;fs.forEach(f=>{if(f.img?f.img.length>480000:(f.content||'').length>300000)return;libPut(f.img?{name:f.name,img:f.img,mime:f.mime,src:'upload'}:{name:f.name,content:f.content,src:'upload'})})}
async function libItem(id){try{const r=await fetch('/api/sync?lib=1&id='+encodeURIComponent(id),{cache:'no-store'});if(!r.ok)throw 0;return(await r.json()).item}catch{toast('تعذّر فتح العنصر');return null}}
function libImg(src,name){closeShot();const d=document.createElement('div');d.id='slb';d.className='back slb';d.innerHTML=`<div class="slbp" role="dialog" aria-label="صورة"><div class="slbh"><button class="ib" data-sx aria-label="إغلاق">${ic('close',22)}</button><b dir="ltr">${esc(name)}</b></div><div class="slbv"><img src="${esc(src)}" alt=""></div></div>`;d.addEventListener('click',e=>{if(e.target===d||e.target.closest('[data-sx]'))closeShot()});document.body.appendChild(d)}
async function openLibrary(){
 if(!srvMode()){toast('المكتبة تحتاج تسجيل الدخول بحسابك');return}
 let tab='all',q='';
 const d=openSheet('المكتبة',`<div class="libtabs"><button data-t="all" class="on">الكل</button><button data-t="file">ملفات</button><button data-t="image">صور</button></div><input class="libq" type="search" placeholder="ابحث في المكتبة"><div class="liblst"><p class="none">جارٍ التحميل…</p></div><p class="libnote">يُحفظ هنا تلقائيًا كل ملف أو صورة ترسلها في الدردشة، ويمكنك حفظ ملفات الوكيل واللقطات بيدك.</p>`);
 d.classList.add('full');
 const draw=()=>{const L=(libCache||[]).filter(x=>(tab==='all'||x.kind===tab)&&(!q||(x.name||'').toLowerCase().includes(q)));
  d.querySelector('.liblst').innerHTML=L.length?L.map(x=>`<div class="librow" data-id="${esc(x.id)}"><button class="libopen" data-o>${x.kind==='image'?`<span class="libth">${x.thumb?`<img src="${esc(x.thumb)}" alt="">`:ic('doc',22)}</span>`:`<span class="libth f">${esc((x.name.split('.').pop()||'').slice(0,4).toUpperCase())}</span>`}<span class="libm"><b dir="auto">${esc(x.name)}</b><small>${x.kind==='image'?'صورة':'ملف'} · <bdi>${libSize(x.size)}</bdi> · <bdi>${new Date(x.ts).toLocaleDateString('ar')}</bdi>${x.src==='agent'?' · من الوكيل':x.src==='shot'?' · لقطة':''}</small></span></button><button class="libb" data-a title="إرفاق بالرسالة">إرفاق</button><button class="libb red" data-x aria-label="حذف">${ic('trash',18)}</button></div>`).join(''):`<p class="none">${libCache&&libCache.length?'لا نتائج':'المكتبة فارغة'}</p>`};
 d.addEventListener('click',async e=>{const t=e.target,tb=t.closest('[data-t]');if(tb){tab=tb.dataset.t;d.querySelectorAll('[data-t]').forEach(b=>b.classList.toggle('on',b===tb));draw();return}
  const row=t.closest('.librow');if(!row)return;const id=row.dataset.id;
  if(t.closest('[data-x]')){await jpost('/api/sync',{action:'lib-del',id}).catch(()=>{});libCache=(libCache||[]).filter(x=>x.id!==id);draw();return}
  const it=await libItem(id);if(!it)return;
  if(t.closest('[data-a]')){if(it.img){if(files.filter(x=>x.img).length>=3)return toast('حتى 3 صور في الرسالة');files.push({name:it.name,img:it.img,mime:'image/jpeg'})}else{if(filesTotal()+(it.content||'').length>1300000)return toast('حجم الملفات المرفقة كبير جدًا');if(!files.some(x=>x.name===it.name&&x.content===it.content))files.push({name:it.name,content:it.content,lines:it.content.split('\n').length})}renderFiles();closeSheet();toast('أُرفق «'+it.name+'»');return}
  if(it.img)libImg(it.img,it.name);else openFile({name:it.name,content:it.content,ver:1,id:'lib'+id})});
 d.addEventListener('input',e=>{if(e.target.matches('.libq')){q=e.target.value.trim().toLowerCase();draw()}});
 await libLoad(true);if(sheetEl===d)draw()}
/* وضع كل محادثة (محادثة/مهمة) يخصّها وحدها: فتح محادثة قديمة يعيد وضعها، وتبديل الوضع في محادثة جديدة لا يمسّ القديمة */
const convoKind=c=>{if(!c)return'';if(c.kind==='task'||c.kind==='chat'||c.kind==='web')return c.kind;const a=[...(c.messages||[])].reverse().find(m=>m.role==='assistant');return a&&a.web?'web':a&&a.agent?'task':'chat'};
function applyMode(key){if(!key||!MB[key])return;S.model=key;S.deepThink=thinkLvl()!=='off';renderStrip();renderModelBtn();renderTabs();try{renderPills()}catch{}}
function applyConvoMode(c){if(!c||!c.messages||!c.messages.length)return;const k=convoKind(c),m=c.model&&MB[c.model];S.web=k==='web';
 const key=m&&!m.draft&&!!m.agent===(k!=='chat')?c.model:modelFor(k);if(key&&key!==S.model)applyMode(key);else{renderStrip();renderTabs()}}
/* أول فتح للموقع يكون وضع الشات دائمًا (لا آخر وضع وكيل/ويب محفوظ): يُستدعى بعد تحميل الإعدادات والتفضيلات في أول ثوانٍ فقط */
function enterChat(){if(cur||(typeof MODE_TOUCHED!=='undefined'&&MODE_TOUCHED)||performance.now()>12000||!MODELS.length)return;try{if(!(agentOn()||webOn()||S.web||(MB[S.model]&&MB[S.model].agent)))return;S.web=false;const h=S.homeModel,k=(h&&MB[h]&&!MB[h].agent&&!MB[h].draft)?h:modelFor('chat');if(k&&k!==S.model)applyMode(k);else S.web=false;saveS();renderStrip();renderPills();renderChat()}catch{}}
[300,1200,3000,6000].forEach(t=>setTimeout(enterChat,t));
function newChat(){cur=null;files=[];ta.value='';grow();renderFiles();try{if(IMGMODE)setImgMode(false)}catch{}S.web=false;const h=S.homeModel;if(h&&MB[h]&&!MB[h].agent&&!MB[h].draft){if(h!==S.model)applyMode(h)}else if(agentOn()){const k=modelFor('chat');if(k)applyMode(k)}renderStrip();renderTabs();renderChat()}
function openConvo(id){cur=convos.find(c=>c.id===id)||null;if(cur&&cur.proj!==undefined)S.proj=cur.proj||'';applyConvoMode(cur);renderChat(true);renderStrip()}
function shareConvo(){if(!cur?.messages.some(m=>m.answer))return;
 const t=cur.messages.map(m=>(m.role==='user'?'المستخدم: ':'المساعد: ')+(m.role==='user'?m.text:finalText(m))).join('\n\n');
 navigator.share?navigator.share({title:cur.title,text:t}).catch(()=>copyText(t)):copyText(t)}
document.querySelector('header').addEventListener('click',e=>{const b=e.target.closest('[data-top]');if(!b)return;({drawer:openDrawer,share:shareConvo,new:newChat})[b.dataset.top]()});
