'use strict';
/* النوافذ: الإعدادات والمساعدة والأوراق
   ملف عادي (ليس وحدة): تتشارك الملفات النطاق العام بترتيب التحميل في index.html. */
/* ═══════════════ النوافذ ═══════════════ */
let sheetEl=null,pvEl=null;
function closePreview(){pvEl?.remove();pvEl=null}
function openPreview(code,lang){closePreview();
 if(/^(py|python)$/i.test(lang||''))code=pyPage(code);
 /* تشغيل جافاسكربت: نغلف الكود بصفحة تلتقط مخرجات console وتعرضها */
 if(/^(js|javascript|mjs|node)$/i.test(lang||'')){
  const safe=code.replace(/<\/script/gi,'<\\/script');
  code='<!DOCTYPE html><html dir="ltr"><head><meta charset="utf-8"><style>body{margin:0;padding:14px;font:13px/1.8 ui-monospace,Menlo,monospace;background:#fff;color:#111}div{white-space:pre-wrap;word-break:break-word}.err{color:#c0392b}.dim{color:#999}</style></head><body><script>(function(){var o=[];function esc(t){return String(t).replace(/[&<>]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;"}[c]})}function log(){o.push("<div>"+Array.prototype.slice.call(arguments).map(function(x){try{return (x&&typeof x==="object")?JSON.stringify(x,null,1):String(x)}catch(e){return String(x)}}).join(" ")+"</div>")}console.log=log;console.info=log;console.warn=log;console.error=log;window.onerror=function(m){o.push("<div class=err>⚠ "+esc(m)+"</div>")};try{'+safe+'\n}catch(e){o.push("<div class=err>⚠ "+esc(e.message)+"</div>")}document.body.innerHTML=o.length?o.join(""):"<div class=dim>تم التشغيل — لا مخرجات (استخدم console.log)</div>"})()<\/script></body></html>'}
 const tm=/<title[^>]*>([\s\S]*?)<\/title>/i.exec(code),title=(tm&&tm[1].replace(/\s+/g,' ').trim())||'معاينة';
 const d=document.createElement('div');d.className='pvback';
 d.innerHTML=`<div class="pv"><div class="pv-h"><span>${esc(title)}</span><button class="ib" data-pvclose aria-label="إغلاق">${ic('close',24)}</button></div><iframe sandbox="allow-scripts allow-forms allow-popups allow-modals" title="${esc(title)}"></iframe></div>`;
 d.addEventListener('click',e=>{if(e.target===d||e.target.closest('[data-pvclose]'))closePreview()});
 document.body.appendChild(d);d.querySelector('iframe').srcdoc=code;pvEl=d}
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(pvEl)closePreview();else closeSheet()}});
function openSheet(title,html,mount){closeSheet();const d=document.createElement('div');d.className='back';
 d.innerHTML=`<div class="sheet"><div class="sheet-h"><span>${esc(title)}</span><button class="ib" data-close aria-label="إغلاق">${ic('close',22)}</button></div><div class="sheet-b">${html}</div></div>`;
 d.addEventListener('click',e=>{if(e.target===d||e.target.closest('[data-close]'))closeSheet()});document.body.appendChild(d);sheetEl=d;mount?.(d);return d}
function closeSheet(){sheetEl?.remove();sheetEl=null}
function openSources(m,hl){openSheet('نتائج البحث',m.sources.map((s,i)=>`<a class="src ${hl===i+1?'hl':''}" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer"><div class="m"><span>${s.date?esc(s.date)+' | ':''}${esc(s.host)}</span>${favHtml([s])}<span class="sp"></span><span class="n">${i+1}</span></div><h4>${esc(s.title)}</h4>${s.snippet?`<p>${esc(s.snippet.slice(0,200))}</p>`:''}</a>`).join(''),d=>{const x=d.querySelector('.hl');x&&x.scrollIntoView({block:'center'})})}

function openPwChange(){
 openSheet('تغيير كلمة السر',`<form class="pwchg" novalidate>${[['cur','كلمة السر الحالية','current-password'],['new','كلمة السر الجديدة','new-password'],['rep','أعد كتابة الجديدة','new-password']].map(([n,l,a])=>`<div class="fld"><label for="pw-${n}">${l}</label><input type="password" id="pw-${n}" autocomplete="${a}" maxlength="128" style="direction:ltr"></div>`).join('')}<div class="pw-msg" role="alert"></div><button class="btn" type="submit" style="width:100%">حفظ</button></form>`,d=>{
  const f=d.querySelector('form.pwchg'),say=t=>{f.querySelector('.pw-msg').textContent=t};
  f.onsubmit=async e=>{e.preventDefault();const v=n=>f.querySelector('#pw-'+n).value;
   if(!v('cur')||!v('new'))return say('املأ الحقول');if(v('new')!==v('rep'))return say('كلمتا السر غير متطابقتين');
   try{const r=await fetch('/api/auth',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({changePassword:true,current:v('cur'),next:v('new')})});
    const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||'تعذّر التغيير');closeSheet();toast('تم تغيير كلمة السر')}catch(er){say(er.message)}}})}

function openSettings(){
 const avail=()=>MODELS.filter(m=>!(cfg.disabledModels||[]).includes(m.key));
 const draw=d=>{const lim=cfg.limit||0,used=cfg.used||0;d.querySelector('.sheet-b').innerHTML=`
 ${cfg.user&&!cfg.user.guest?`<div class="acct">${avatarHtml(((cfg.user.name||'م')[0]||'م').toUpperCase())}<div class="grow"><b>${esc(cfg.user.name||'')}</b><small>${esc((cfg.user.email||'').replace(/\.pw\.local$/,''))}</small></div>${cfg.user.admin?'<span class="badge">مشرف</span>':''}</div>`:`<div class="acct"><div><b>ضيف</b><small style="direction:rtl">المحادثات محفوظة على هذا المتصفح فقط</small></div></div>`}
 ${cfg.plan?`<button class="srow" data-sub>${ic('lock',20)}<span class="grow">الاشتراك<small>${cfg.plan.tier==='pro'?(cfg.user&&cfg.user.admin?'Pro (المالك)':'Pro'+(cfg.plan.until?' حتى '+new Date(cfg.plan.until).toLocaleDateString('ar'):'')):'Free — اضغط للاشتراك في Pro'}</small></span>${cfg.plan.tier==='pro'?'<span class="badge">Pro</span>':'<span class="badge">اشتراك</span>'}</button>`:''}
 ${cfg.user&&cfg.tokens?`<div class="srow">${ic('atom',20)}<span class="grow">رصيد التوكن الشهري<small>${tokText()}</small></span></div>`:''}
 ${cfg.credits&&cfg.user&&cfg.user.admin?`<div class="srow">${ic('term',20)}<span class="grow">رصيد المتصفح والأوامر<small>${cfg.credits.unlimited?'غير محدود (المالك)':`المتبقي ${crNum(cfg.credits.remaining)} · الشهري ${crNum(cfg.credits.monthly)} (المستهلك ${crNum(cfg.credits.used)})${cfg.credits.bonus?' · إضافي '+crNum(cfg.credits.bonus):''}<br>الأمر الحقيقي = ${crNum(cfg.credits.costRun)} · فتح المتصفح = ${crNum(cfg.credits.costBrowse)}`}</small></span></div>`:''}
 ${cfg.user&&cfg.user.admin?`<button class="srow" data-admin>${ic('gear',20)}<span class="grow">لوحة التحكم<small>المستخدمون والمهام والإعدادات العامة</small></span>${ic('chev',18)}</button>`:''}
 ${lim&&cfg.user&&cfg.user.admin?`<div class="meter"><div><span>استخدامك اليوم</span><b>${used} / ${lim} رسالة</b></div><u><i style="width:${Math.min(100,Math.round(used/lim*100))}%"></i></u></div>`:''}
 <div class="sec">عام</div>
 <div class="fld"><label>الاسم الظاهر</label><input type="text" id="s-name" maxlength="40" value="${esc(S.userName||(cfg.user&&!cfg.user.guest&&cfg.user.name)||'')}" style="direction:rtl;text-align:right"></div>
 <div class="fld"><label>النموذج الافتراضي</label><select id="s-model">${avail().map(m=>`<option value="${m.key}" ${S.model===m.key?'selected':''}>${esc(m.label)}${m.version?' '+esc(m.version):''}${m.draft?' (مسودة)':''} — ${esc((MINFO[m.key]||{}).skill||'')}</option>`).join('')}</select></div>
 <div class="fld"><label>نماذج فريق التفكير العميق</label><button class="btn ghost" data-team style="width:100%;text-align:right">اختيار النماذج (${teamKeys().length} من ${MODELS.length})</button></div>
 <div class="sec">سلوك المساعد</div>
 <div class="fld"><label>تعليمات مخصصة (تُطبَّق على كل محادثاتك)</label><textarea id="s-custom" maxlength="600" placeholder="مثال: أجبني بإيجاز، وأعطني الأكواد بلغة TypeScript">${esc(S.custom||'')}</textarea></div>
 <label class="chkrow"><input type="checkbox" id="s-ac" ${S.autoCodeOn===true?'checked':''}>توجيه طلبات البرمجة تلقائيًا إلى Qwen Coder (اختياري — الافتراضي: يجيب النموذج الذي اخترته دائمًا)</label>
 <div class="fld"><label>عدد الرسائل السابقة التي يتذكرها المساعد</label><input type="number" id="s-hn" min="0" max="24" value="${S.historyN===4?10:S.historyN}"></div>
 ${cfg.canPw?`<button class="srow" data-pw>${ic('lock',20)}<span class="grow">تغيير كلمة السر</span>${ic('chev',18)}</button>`:''}
 <div class="sec">بياناتي</div>
 <button class="srow" data-export>${ic('dl',20)}<span class="grow">تصدير محادثاتي<small>ملف JSON بكل محادثاتك وملفاتك</small></span></button>
 <button class="srow" data-import>${ic('up',20)}<span class="grow">استيراد محادثات<small>من ملف تصدير سابق</small></span></button>
 <button class="srow red" data-wipe>${ic('trash',20)}<span class="grow">حذف كل المحادثات<small>${cfg.user&&cfg.server?'من حسابك وكل أجهزتك':'من هذا المتصفح'}</small></span></button>
 ${cfg.user&&cfg.server?`<button class="srow red" data-delacct>${ic('close',20)}<span class="grow">حذف الحساب نهائيًا<small>يحذف محادثاتك وإعداداتك من الخادم</small></span></button>`:''}
 <div class="sec">حول</div>
 <button class="srow" data-doc="terms">${ic('doc',20)}<span class="grow">شروط الاستخدام</span>${ic('chev',18)}</button>
 <button class="srow" data-doc="privacy">${ic('doc',20)}<span class="grow">سياسة الخصوصية</span>${ic('chev',18)}</button>
 <button class="srow" data-help>${ic('help',20)}<span class="grow">المساعدة والملاحظات</span>${ic('chev',18)}</button>
 ${cfg.user?`<button class="srow" data-logout>${ic('logout',20)}<span class="grow">${cfg.user.guest?'تسجيل الدخول بحساب':'تسجيل الخروج'}</span></button>`:''}
 <div class="ver">aiseek · الإصدار 2.0</div>`};
 const d=openSettings.d=openSheet('الإعدادات','',draw);
 const grab=()=>{const g=id=>d.querySelector(id);if(g('#s-name'))S.userName=g('#s-name').value.trim().slice(0,40);if(g('#s-ac'))S.autoCodeOn=g('#s-ac').checked;if(g('#s-custom'))S.custom=g('#s-custom').value.slice(0,600);
  if(g('#s-model')&&g('#s-model').value)S.model=g('#s-model').value;if(g('#s-hn'))S.historyN=Math.max(0,Math.min(24,+g('#s-hn').value||0));saveS();prefsSoon()};
 d.addEventListener('input',grab);d.addEventListener('change',grab);
 d.addEventListener('click',async e=>{const t=e.target;
  if(t.closest('[data-sub]')){if(cfg.plan&&cfg.plan.tier==='pro')return toast('أنت مشترك في Pro');goTelegram();return}
  if(t.closest('[data-admin]')){location.href='/admin.html';return}
  if(t.closest('[data-team]')){grab();openTeam();return}
  if(t.closest('[data-doc]')){openDoc(t.closest('[data-doc]').dataset.doc);return}
  if(t.closest('[data-help]')){openHelp();return}
  if(t.closest('[data-pw]')){grab();openPwChange();return}
  if(t.closest('[data-logout]')){closeSheet();doLogout();return}
  if(t.closest('[data-export]')){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({app:'aiseek',v:2,exported:Date.now(),convos:slim()},null,1)],{type:'application/json'}));a.download='aiseek-conversations.json';a.click();return}
  if(t.closest('[data-import]')){const i=document.createElement('input');i.type='file';i.accept='.json,application/json';i.onchange=async()=>{try{const j=JSON.parse(await i.files[0].text());const arr=Array.isArray(j)?j:j.convos;if(!Array.isArray(arr))throw 0;let n=0;
    arr.forEach(c=>{if(c&&c.id&&Array.isArray(c.messages)&&!convos.some(x=>x.id===c.id)){c.messages.forEach(m=>{if(m.status==='running'){m.status='stopped';m.live=null}});c.upd=Date.now();convos.push(c);n++}});
    convos.sort((a,b)=>(b.created||0)-(a.created||0));saveC();renderChat();toast(n?`تم استيراد ${n} محادثة`:'لا جديد للاستيراد')}catch{toast('ملف غير صالح')}};i.click();return}
  if(t.closest('[data-wipe]')){if(!confirm('حذف كل المحادثات؟ لا يمكن التراجع.'))return;convos.forEach(c=>stopConvo(c));convos=[];cur=null;saveC();renderChat();
   if(srvMode()){try{await fetch('/api/sync',{method:'POST',headers:{'Content-Type':'application/json'},body:'{"action":"purge"}'})}catch{}}toast('تم حذف المحادثات');closeSheet();return}
  if(t.closest('[data-delacct]')){if(!confirm('سيُحذف حسابك وكل بياناتك نهائيًا. متأكد؟'))return;if(!confirm('تأكيد أخير: لا يمكن استرجاع الحساب.'))return;
   try{const r=await fetch('/api/sync',{method:'POST',headers:{'Content-Type':'application/json'},body:'{"action":"delete-account"}'});if(!r.ok)throw 0}catch{toast('تعذّر حذف الحساب، حاول لاحقًا');return}
   ['aim.settings','aim.health','aim.convos','aim.user','aim.cur','aim.terms','aim.guest'].forEach(k=>{try{localStorage.removeItem(k)}catch{}});location.reload()}})}

const groupOf=ts=>{const day=x=>new Date(x.getFullYear(),x.getMonth(),x.getDate()).getTime(),df=(day(new Date())-day(new Date(ts)))/864e5;return df<1?'اليوم':df<2?'أمس':df<8?'7 أيام':df<31?'30 يومًا':'أقدم'};
function openTeam(){
 const all=MODELS.map(m=>m.key);
 const draw=d=>{const on=new Set(teamKeys());d.querySelector('.sheet-b').innerHTML=`<div class="help" style="padding-top:2px">اختر النماذج التي يحق للمنسّق استخدامها عند التفكير العميق. كلما كانت المهمة أصعب (برمجة، مقارنة، بحث معمّق) زاد عدد النماذج التي تفكّر.</div><div class="row" style="gap:8px;margin:10px 0"><button class="btn ghost" data-all>تحديد الكل</button><button class="btn ghost" data-one>نموذج واحد فقط</button></div>`+MODELS.map(m=>{const h=health[m.key],bad=h&&h.ok===false;return`<button class="trow ${on.has(m.key)?'on':''}" data-k="${m.key}"><span class="grow"><b>${esc(m.label)}</b><small>${esc((MINFO[m.key]||{}).skill||'')}${bad?' — لا يعمل حاليًا':''}</small></span><span class="chk">${on.has(m.key)?ic('check',18):''}</span></button>`}).join('')};
 const t0=Date.now(),d=openSheet('نماذج فريق التفكير','',draw);
 d.addEventListener('click',e=>{if(Date.now()-t0<500&&e.target===d)e.stopImmediatePropagation()},true);
 d.addEventListener('click',e=>{
  if(e.target.closest('[data-all]'))S.team=null;
  else if(e.target.closest('[data-one]'))S.team=[all.includes(S.model)?S.model:all[0]];
  else{const r=e.target.closest('[data-k]');if(!r)return;let sel=teamKeys();const k=r.dataset.k;
   if(sel.includes(k)){if(sel.length===1){toast('يلزم نموذج واحد على الأقل');return}sel=sel.filter(x=>x!==k)}else sel.push(k);
   S.team=sel.length===all.length?null:sel}
  saveS();renderPills();draw(d)})}
function openHelp(){openSheet('المساعدة والملاحظات',`<div class="help"><ul><li><b>تفكير عميق</b>: يفكّر النموذج بعمق وبشكل طبيعي، وإن احتاجت المهمة يستعين بنموذج أو أكثر ثم يكمل؛ ومع «بحث ذكي» يبحث ويقرأ بعمق. اضغط مطولًا على الزر لاختيار النماذج المساعدة.</li><li><b>بحث ذكي</b>: يسمح للنموذج بالبحث وقراءة الصفحات عندما يحتاج.</li><li>زر <b>تشغيل</b> على أكواد HTML يفتح الصفحة كاملة فورًا.</li><li>اضغط مطولًا على أي محادثة في القائمة لتثبيتها أو حذفها.</li></ul></div>`)}
const avatarHtml=ini=>cfg.user&&cfg.user.picture?`<span class="avatar"><img src="${esc(cfg.user.picture)}" referrerpolicy="no-referrer" alt=""></span>`:`<span class="avatar">${esc(ini)}</span>`;
