'use strict';
/* v3.40 (عملي) — حالة «تحليل الصورة» */

/* حالة تحليل الصورة تظهر مع رسالة المستخدم حتى يبدأ الرد أو تنتهي المهمة */
convos.forEach(c=>c.messages.forEach(m=>{if(m.vis)delete m.vis}));
setInterval(()=>{if(!cur)return;let ch=false;
 cur.messages.forEach((m,i)=>{if(!m.vis)return;const a=cur.messages[i+1],started=a&&a.role==='assistant'&&((a.items&&a.items.length)||(a.answer&&a.answer.trim())||a.status!=='running'||a.afiles&&a.afiles.length);
  if(started||!a||Date.now()-(m.ts||0)>45000){delete m.vis;ch=true;try{rerender(m)}catch{}}});
 if(ch)try{saveC()}catch{}},350);

/* ═══ رسالة «تعمل» عالقة بلا تشغيل حيّ (مقاطعة/تحديث/انقطاع): تُصحَّح بدل أن تقفل المحادثة ═══ */
function unstick(c){if(!c)return false;let ch=false;
 c.messages.forEach(m=>{if(m.role!=='assistant'||m.status!=='running'||runs.has(m.id))return;
  if(Date.now()-(m.t0||m.ts||0)<20000)return; /* تشغيل بدأ للتو */
  if(m.srv&&m.jobId&&srvMode()){try{attachJob(c,m)}catch{}ch=true;return}
  m.status='stopped';m.phase='';m.thinking=false;m.live=null;m.liveOps=null;m.liveThink='';(m.items||[]).forEach(x=>{if(x.status==='running'||x.status==='wait')x.status='stopped'});ch=true});
 if(ch){try{saveC()}catch{}if(c===cur){try{renderChat();renderStrip();syncComposer();updateSend()}catch{}}}return ch}
setInterval(()=>{if(document.hidden)return;try{unstick(cur)}catch{}},4000);

/* ═══ نقطة زرقاء بجانب اسم المحادثة في القائمة الجانبية: انتهت مهمة/رد وأنت في محادثة أخرى أو خارج الصفحة ═══ */
const hasUnread=()=>convos.some(c=>c.unread);
const syncUnread=()=>{try{document.body.classList.toggle('hasunread',hasUnread())}catch{}};
{const _fs=finishSrv;finishSrv=function(convo,a,um,run,retry){const r=_fs.apply(this,arguments);
 try{if(a&&(a.status==='done'||a.status==='error')&&(convo!==cur||document.hidden)){convo.unread=1;saveC();syncUnread();const d=document.querySelector('.drawer-back');if(d){const row=d.querySelector('[data-open="'+convo.id+'"]');if(row&&!row.querySelector('.udot'))row.insertAdjacentHTML('afterbegin','<i class="udot" aria-label="مهمة انتهت"></i>')}}}catch{}return r}}
{const _oc2=openConvo;openConvo=function(id){const r=_oc2.apply(this,arguments);try{const c=convos.find(x=>x.id===id);if(c&&c.unread){delete c.unread;saveC();syncUnread()}}catch{}return r}}
document.addEventListener('visibilitychange',()=>{try{if(!document.hidden&&cur&&cur.unread){delete cur.unread;saveC();syncUnread()}}catch{}});
syncUnread();

/* المرساة تخصّ الإرسال الحالي فقط: فتح محادثة أخرى أو جديدة يلغيها */
{const _oc3=openConvo;openConvo=function(id){clearAnchor();return _oc3.apply(this,arguments)}}
{const _nc3=newChat;newChat=function(){clearAnchor();return _nc3.apply(this,arguments)}}
