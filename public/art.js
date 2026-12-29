/* مجسمات الإعلان المنبثق + مكوّن النافذة (مشترك بين التطبيق ولوحة التحكم) */
window.AISEEK_ART=(()=>{
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let uid=0;
/* كل مجسم: دالة تعيد SVG (120×120) بمعرّفات تدرّج فريدة */
const W='#fff';
const ART={
 'chat-check':{n:'دردشة',s:u=>`<g fill="none" stroke="${W}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"><path d="M96 60a36 36 0 1 1-12-27"/><path d="M24 86l-5 17 19-9"/><path d="M42 62l13 13 24-28"/></g>`},
 orb:{n:'كرة',s:u=>`<circle cx="60" cy="58" r="40" fill="${W}"/><circle cx="60" cy="58" r="40" fill="none" stroke="${W}" stroke-opacity=".35" stroke-width="8" transform="scale(1.12) translate(-7 -7)"/>`},
 cube:{n:'مكعب',s:u=>`<path d="M60 14l38 21-38 21-38-21z" fill="${W}"/><path d="M22 35l38 21v46L22 81z" fill="${W}" fill-opacity=".62"/><path d="M98 35L60 56v46l38-21z" fill="${W}" fill-opacity=".36"/>`},
 spark:{n:'نجمة',s:u=>`<path d="M60 8c4 28 14 38 42 44-28 6-38 16-42 44-4-28-14-38-42-44 28-6 38-16 42-44z" fill="${W}"/><circle cx="96" cy="22" r="6" fill="${W}" fill-opacity=".7"/><circle cx="24" cy="96" r="4" fill="${W}" fill-opacity=".5"/>`},
 shield:{n:'درع',s:u=>`<path d="M60 8l42 15v32c0 26-17 44-42 56C35 99 18 81 18 55V23z" fill="${W}"/><path d="M40 57l15 15 26-30" fill="none" stroke="#2b2c30" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>`},
 bolt:{n:'برق',s:u=>`<path d="M70 6L24 66h30l-8 48 52-66H66z" fill="${W}"/>`},
 brain:{n:'ذكاء',s:u=>`<path d="M60 16c-10-8-28-2-28 14-10 3-14 16-6 25-4 12 6 24 18 22 2 10 12 14 16 8z" fill="${W}"/><path d="M60 16c10-8 28-2 28 14 10 3 14 16 6 25 4 12-6 24-18 22-2 10-12 14-16 8z" fill="${W}" fill-opacity=".6"/>`},
 rocket:{n:'صاروخ',s:u=>`<path d="M60 8c20 14 28 40 22 66H38C32 48 40 22 60 8z" fill="${W}"/><circle cx="60" cy="42" r="9" fill="#2b2c30"/><path d="M38 74L22 96l22-6zM82 74l16 22-22-6z" fill="${W}" fill-opacity=".6"/><path d="M50 80h20l-10 28z" fill="${W}" fill-opacity=".45"/>`},
 book:{n:'كتاب',s:u=>`<path d="M60 30c-14-10-32-10-46-4v66c14-6 32-6 46 4z" fill="${W}"/><path d="M60 30c14-10 32-10 46-4v66c-14-6-32-6-46 4z" fill="${W}" fill-opacity=".6"/>`},
};
const ids=Object.keys(ART);
const art=(id,size=120,image)=>{
 if(id==='custom'&&image)return`<img src="${esc(image)}" alt="" style="width:${size}px;height:${size}px;object-fit:contain;border-radius:22px" referrerpolicy="no-referrer">`;
 const a=ART[id]||ART['chat-check'];const u=++uid;
 return`<svg viewBox="0 0 120 120" width="${size}" height="${size}" aria-hidden="true" style="overflow:visible">${a.s(u)}</svg>`};
const CSS=`.pu-back{position:fixed;inset:0;background:#000b;z-index:140;display:flex;align-items:flex-end;justify-content:center;animation:pufd .2s}
.pu{position:relative;width:min(100%,560px);background:#2b2c30;color:#fff;border-radius:30px 30px 0 0;overflow:hidden;animation:puup .3s cubic-bezier(.2,.8,.2,1);direction:rtl;font-family:inherit}
.pu.pv{border-radius:26px;animation:none;width:100%}
.pu-h{position:relative;height:230px;display:grid;place-items:center}
.pu-x{position:absolute;top:16px;left:16px;width:40px;height:40px;border-radius:50%;background:#0006;display:grid;place-items:center;color:#fff;cursor:pointer;border:0}
.pu-x svg{width:20px;height:20px;fill:none;stroke:#fff;stroke-width:2.2;stroke-linecap:round}
.pu-b{padding:6px 28px calc(24px + env(safe-area-inset-bottom,0px));text-align:center}
.pu-b h2{margin:0 0 14px;font-size:26px;font-weight:700;line-height:1.35}
.pu-b p{margin:0 0 26px;color:#c7c9d1;font-size:16.5px;line-height:1.95;white-space:pre-line}
.pu-btn{display:block;width:100%;height:56px;border-radius:30px;background:#fff;color:#111;font-size:17px;font-weight:700;border:0;cursor:pointer}
.pu-btn:active{transform:scale(.985)}
@keyframes pufd{from{opacity:0}}@keyframes puup{from{transform:translateY(40px);opacity:.4}}`;
function css(){if(document.getElementById('pu-css'))return;const s=document.createElement('style');s.id='pu-css';s.textContent=CSS;document.head.appendChild(s)}
const grad=(p)=>p.c1||'#3a3d46';
function inner(p){return`<div class="pu-h" style="background:${grad(p)}">${p.dismissible===false?'':'<button class="pu-x" data-pu-x aria-label="إغلاق"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>'}${art(p.art,130,p.image)}</div><div class="pu-b"><h2>${esc(p.title||'')}</h2><p>${esc(p.body||'')}</p><button class="pu-btn" data-pu-ok>${esc(p.button||'المتابعة')}</button></div>`}
function preview(p){css();return`<div class="pu pv">${inner(p)}</div>`}
function show(p,onClose){css();
 const back=document.createElement('div');back.className='pu-back';back.innerHTML=`<div class="pu" role="dialog" aria-modal="true">${inner(p)}</div>`;
 const close=()=>{back.remove();onClose&&onClose()};
 back.addEventListener('click',e=>{if(e.target.closest('[data-pu-x],[data-pu-ok]')||(e.target===back&&p.dismissible!==false))close()});
 document.body.appendChild(back);return back}
return{ids,names:Object.fromEntries(ids.map(i=>[i,ART[i].n])),art,preview,show,css}
})();
