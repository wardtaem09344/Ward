'use strict';
/* الاشتراك: فري / Pro
   ملف عادي (ليس وحدة): تتشارك الملفات النطاق العام بترتيب التحميل في index.html. */
/* ═══════════════ الاشتراك: فري / Pro ═══════════════ */
const tgUrl=()=>cfg.telegram||'https://t.me/iioa99';
const isLocked=m=>!!(m&&m.locked);
const proOk=()=>!cfg.plan||cfg.plan.tier==='pro';
function goTelegram(){try{window.open(tgUrl(),'_blank','noopener')}catch{location.href=tgUrl()}}
async function planChoose(tier){try{await jpost('/api/sync',{action:'plan-choose',tier})}catch{}if(cfg.plan)cfg.plan.chose=true}
function showPlan(){const el=$('#plan');if(!el||!cfg.plan||cfg.plan.chose||!(cfg.user&&cfg.server))return;
 const li=(t,no)=>`<li class="${no?'no':''}">${ic(no?'close':'check',16)}<span>${t}</span></li>`;
 el.innerHTML=`<h2>اختر باقتك</h2><div class="sub">تختار مرة واحدة، ويمكنك الاشتراك لاحقًا من قائمة حسابك.</div><div class="pcards">
 <div class="pcard"><h3>Free</h3><div class="pr">مجانية</div><ul>${li('محادثة ذكية بنماذج عادية')}${li('تفكير وبحث في الإنترنت')}${li('محادثاتك محفوظة على حسابك')}${li('نماذج الوكيل (ملفات وأوامر وبرمجة)',1)}</ul><button class="pbtn g" data-pl="free">المتابعة مجانًا</button></div>
 <div class="pcard pro"><h3>Pro <span class="agb">AGENT</span></h3><div class="pr">الدفع عبر المالك على تيليغرام</div><ul>${li('كل ما في Free')}${li('نماذج الوكيل: تفكير وتخطيط وبحث وتنفيذ')}${li('إنشاء وتحرير ملفات ضخمة وبرمجة')}${li('طرفية لتنفيذ الأوامر ومهام متتالية')}</ul><button class="pbtn" data-pl="pro">اشتراك</button></div></div>`;
 el.hidden=false;document.documentElement.style.overflow='hidden';
 el.onclick=async e=>{const b=e.target.closest('[data-pl]');if(!b)return;const t=b.dataset.pl;el.hidden=true;document.documentElement.style.overflow='';if(t==='pro')goTelegram();await planChoose(t);if(t==='free')fixLockedModel()}}
function fixLockedModel(){if(proOk())return;if(MB[S.model]&&MB[S.model].locked){const f=MODELS.find(m=>!m.locked&&!m.draft);if(f){S.model=f.key;saveS();renderModelBtn()}}}
function askSubscribe(why){openSheet('الاشتراك',`<div style="padding:6px 4px 14px;line-height:1.9"><b>${esc(why||'هذه الميزة لمشتركي Pro')}</b><div class="help" style="margin:8px 0 14px">نماذج الوكيل (ملفات، أوامر، برمجة، مهام متتالية) متاحة في باقة Pro. الدفع عن طريق المالك؛ اضغط اشتراك وسننقلك إلى تيليغرام فورًا.</div><button class="pbtn" data-sub-go>اشتراك</button></div>`,d=>{d.querySelector('[data-sub-go]').onclick=()=>{goTelegram();d.remove&&0;document.querySelector('.back,.sheet-back')&&0}})}
