'use strict';
/* الإعلان المنبثق
   ملف عادي (ليس وحدة): تتشارك الملفات النطاق العام بترتيب التحميل في index.html. */
/* ═══════════════ الإعلان المنبثق عند دخول الموقع ═══════════════ */
let popupShown=false;
function maybePopup(){const p=cfg.popup;if(popupShown||!p||!p.enabled||!window.AISEEK_ART)return;
 if(!lgEl.hidden)return;                       // بعد إغلاق شاشة الدخول
 if(LS.get('aim.popup','')===p.id)return;
 popupShown=true;setTimeout(()=>AISEEK_ART.show(p,()=>LS.set('aim.popup',p.id)),500)}
function renderFiles(){$('#files').innerHTML=files.map((f,i)=>f.img?`<span class="fchip img"><img src="${esc(f.img)}" alt="">${'<span>'+esc(f.name)+'</span>'}${f.busy?'<i class="fbz">تحليل…</i>':f.desc?'<i class="fok">✓ حُلّلت</i>':''}<button data-act="rm-file" data-i="${i}">${ic('close',14)}</button></span>`:`<span class="fchip ${f.kind==='code'?'code':''}" style="--fk:${typeof fkColor==='function'?fkColor(String(f.name||'').split('.').pop()):''}">${f.kind==='code'?ic('code',14):''}${esc(f.name)}${f.busy?'<i class="fbz">قراءة…</i>':f.lines&&(f.kind==='code'||f.kind==='doc'||f.lines>=100)?`<small>${f.lines} سطر</small>`:''}<button data-act="rm-file" data-i="${i}">${ic('close',14)}</button></span>`).join('');updateSend()}
