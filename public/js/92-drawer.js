'use strict';
/* القائمة الجانبية (تُزيح الصفحة)
   ملف عادي (ليس وحدة): تتشارك الملفات النطاق العام بترتيب التحميل في index.html. */
function openDrawer(){
 if(document.querySelector('.drawer-back'))return;
 const back=document.createElement('div');back.className='drawer-back';let q='',skip=false,lp=0,closing=0;
 const initial=()=>((S.userName||'').trim()[0]||'م').toUpperCase();
 const shut=()=>{if(closing)return;closing=1;document.body.classList.remove('dopen');back.classList.add('out');setTimeout(()=>back.remove(),400)};
 const row=c=>`<div class="convo ${cur&&c.id===cur.id?'cur':''}" data-row="${c.id}"><button class="c" data-open="${c.id}">${c.unread?'<i class="udot" aria-label="مهمة انتهت"></i>':''}${esc(c.title||'دردشة جديدة')}</button><button class="ib more" data-more="${c.id}" aria-label="خيارات">${ic('more',20)}</button></div>`;
 const draw=()=>{const list=convos.filter(c=>!q||(c.title||'').toLowerCase().includes(q)),pins=list.filter(c=>c.pinned);let h='';
  if(pins.length)h+=`<div class="grp"><span>مثبتة</span>${ic('list',20)}</div>`+pins.map(row).join('')+'<div class="pdiv"></div>';
  let last='';list.filter(c=>!c.pinned).forEach(c=>{const g=groupOf(c.created);if(g!==last){h+=`<div class="grp"><span>${g}</span></div>`;last=g}h+=row(c)});
  back.querySelector('.lst').innerHTML=h||`<p class="none">${q?'لا توجد نتائج':'لا توجد محادثات'}</p>`};
 const closeMenus=()=>{back.querySelectorAll('.pmenu,.umenu').forEach(x=>x.remove());back.querySelector('[data-uchip]')?.classList.remove('open')};
 const rowMenu=id=>{const c=convos.find(x=>x.id===id),r=back.querySelector(`[data-row="${id}"]`);if(!c||!r)return;
  const m=document.createElement('div');m.className='pmenu';m.dataset.id=id;
  m.innerHTML=`<button data-pin>${ic('pin',20)}${c.pinned?'إلغاء التثبيت':'تثبيت'}</button><button data-del class="red">${ic('trash',20)}حذف</button>`;
  m.style.top=(r.offsetTop+r.offsetHeight-4)+'px';back.querySelector('.lst').appendChild(m)};
 back.innerHTML=`<div class="drawer"><div class="dtop"><button class="dbrand" data-newc aria-label="دردشة جديدة">${logo(30)}<b>aiseek</b></button>${srvMode()?`<button class="libbtn" data-lib>${ic('lib',22)}<span>المكتبة</span></button>`:''}</div><div class="dsep"></div><div class="lst"></div><div class="dfoot"><button class="dfb" data-uchip aria-label="الإعدادات">${ic('gear',23)}</button><label class="dsrch">${ic('search',20)}<input type="search" data-dq placeholder="بحث" aria-label="بحث في المحادثات"></label><button class="dfb" data-newc aria-label="محادثة جديدة">${ic('chatplus',22)}</button></div></div>`;
 /* لمس خانة البحث يمدّدها على كامل صف الأسفل، وعند الخروج منها يعود الصف كما كان */
 back.addEventListener('focusin',e=>{if(e.target.matches('[data-dq]')){closeMenus();back.querySelector('.dfoot').classList.add('sch')}});
 back.addEventListener('focusout',e=>{if(e.target.matches('[data-dq]'))setTimeout(()=>{if(document.activeElement!==e.target)back.querySelector('.dfoot')?.classList.remove('sch')},60)});
 back.addEventListener('input',e=>{if(e.target.matches('[data-dq]')){q=e.target.value.trim().toLowerCase();draw()}});
 back.addEventListener('touchstart',e=>{const r=e.target.closest('[data-row]');if(!r)return;clearTimeout(lp);lp=setTimeout(()=>{lp=0;skip=true;closeMenus();rowMenu(r.dataset.row)},450)},{passive:true});
 ['touchend','touchmove','touchcancel'].forEach(ev=>back.addEventListener(ev,()=>clearTimeout(lp),{passive:true}));
 back.addEventListener('contextmenu',e=>{const r=e.target.closest('[data-row]');if(r){e.preventDefault();skip=true;closeMenus();rowMenu(r.dataset.row)}});
 /* سحب نحو اليمين يغلق القائمة (والصفحة المزاحة تعود) */
 let sx=0,sy=0,sw=0;back.addEventListener('touchstart',e=>{const t=e.touches[0];sx=t.clientX;sy=t.clientY;sw=1},{passive:true});
 back.addEventListener('touchend',e=>{if(!sw)return;sw=0;const t=e.changedTouches[0],dx=t.clientX-sx,dy=Math.abs(t.clientY-sy);if(dx>70&&dy<50&&!e.target.closest('.lst .pmenu'))shut()},{passive:true});
 back.addEventListener('click',e=>{const t=e.target;
  if(skip){skip=false;return}
  const um=t.closest('.umenu');
  if(um){const a=t.closest('[data-m]');if(a){const k=a.dataset.m;shut();({settings:openSettings,help:openHelp,admin:()=>{location.href='/admin.html'}})[k]()}return}
  const pm=t.closest('.pmenu');
  if(pm){const id=pm.dataset.id,c=convos.find(x=>x.id===id);
   if(t.closest('[data-pin]')&&c){c.pinned=!c.pinned;saveC();draw()}
   else if(t.closest('[data-del]')){const dc=convos.find(x=>x.id===id);if(dc)stopConvo(dc);convos=convos.filter(x=>x.id!==id);if(cur&&cur.id===id)cur=null;if(srvMode())jpost('/api/sync',{action:'del',id}).catch(()=>{});saveC();renderChat();draw()}
   return}
  const hadUser=!!back.querySelector('.umenu'),hadRow=back.querySelector('.pmenu')?.dataset.id;closeMenus();
  if(t===back||t.closest('[data-dclose]')){shut();return}
  if(t.closest('[data-newc]')){newChat();shut();return}
  if(t.closest('[data-lib]')){shut();openLibrary();return}
  if(t.closest('[data-uchip]')){if(!hadUser){const ch=back.querySelector('[data-uchip]'),m=document.createElement('div');m.className='umenu';
   m.innerHTML=`<button data-m="settings">${ic('gear',22)}الإعدادات</button>${cfg.user&&cfg.user.admin?`<button data-m="admin">${ic('flow',22)}لوحة التحكم</button>`:''}<button data-m="help">${ic('help',22)}المساعدة والملاحظات</button>`;
   ch.classList.add('open');back.querySelector('.dfoot').appendChild(m)}return}
  const mo=t.closest('[data-more]');if(mo){if(hadRow!==mo.dataset.more)rowMenu(mo.dataset.more);return}
  const o=t.closest('[data-open]');if(o){openConvo(o.dataset.open);shut()}});
 document.body.appendChild(back);draw();
 requestAnimationFrame(()=>requestAnimationFrame(()=>{if(!closing)document.body.classList.add('dopen')}))}
