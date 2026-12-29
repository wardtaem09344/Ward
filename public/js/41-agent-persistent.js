'use strict';
/* الوضع الدائم: المهمة تعمل على الخادم وتُستأنف
   ملف عادي (ليس وحدة): تتشارك الملفات النطاق العام بترتيب التحميل في index.html. */
/* ═══════════════ الوضع الدائم: المهمة تعمل على الخادم وتكتمل حتى لو غادرت الموقع ═══════════════ */
const srvMode=()=>!!(cfg.server&&cfg.user&&cfg.reachable&&!S.localOnly);
const sleepMs=ms=>new Promise(r=>setTimeout(r,ms));
const jpost=(u,b,sig)=>fetch(u,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b),signal:sig});
const sigOf=c=>(c.title||'')+'|'+(c.pinned?1:0)+'|'+c.messages.length+'|'+c.messages.map(m=>m.status==='running'?'r':(m.answer||'').length+':'+(m.items||[]).length+':'+(m.text||'').length+':'+(m.afiles||[]).length).join(',');
const srvOwned=c=>c.messages.some(m=>m.role==='assistant'&&m.status==='running'&&m.srv);
const pushT=new Map();let pushBusy=false;
function queuePush(c,ms=1500){if(!srvMode())return;clearTimeout(pushT.get(c.id));pushT.set(c.id,setTimeout(()=>{pushT.delete(c.id);pushConvo(c)},ms))}
async function pushConvo(c){
 if(!srvMode())return false;
 try{const r=await jpost('/api/sync',{action:'put',convo:slimC(c)});if(r.status===401){cfg.user=null;return false}
  if(r.status===403){const j=await r.json().catch(()=>({}));if(j.error)toast(j.error);return false}
  if(r.ok){const j=await r.json().catch(()=>({}));if(j.deleted){convos=convos.filter(x=>x.id!==c.id);if(cur&&cur.id===c.id)cur=null;saveC();renderChat()}}return r.ok}catch{return false}}
/* يكتشف المحادثات التي تغيّرت منذ آخر مزامنة ويدفعها للحساب */
function syncScan(){
 for(const c of convos){const sg=sigOf(c);if(c._sig===sg)continue;c._sig=sg;c.upd=Date.now();if(srvMode()&&!srvOwned(c))queuePush(c)}}
let prefsT=0,prefsLoaded=false;
const PREFK=['model','historyN','smartSearch','autoCodeOn','userName','team','custom','projects','proj','amode','aplan','effort','effortChat'];
function prefsSoon(){if(!srvMode())return;clearTimeout(prefsT);prefsT=setTimeout(()=>{const p={};PREFK.forEach(k=>p[k]=S[k]);jpost('/api/sync',{action:'prefs',prefs:p}).catch(()=>{})},1200)}
function applyPrefs(p){if(!p||prefsLoaded)return;prefsLoaded=true;PREFK.forEach(k=>{if(p[k]!==undefined&&p[k]!==null)S[k]=p[k]});if(!MB[S.model]||(cfg.disabledModels||[]).includes(S.model))S.model=(MODELS.find(m=>!(cfg.disabledModels||[]).includes(m.key))||MODELS[0]).key;saveS();renderPills();if(cur)applyConvoMode(cur);else if(typeof enterChat==='function')enterChat()}
function wipeLocal(){convos=[];cur=null;['aim.convos','aim.cur','aim.settings'].forEach(k=>{try{localStorage.removeItem(k)}catch{}});S={...defaults};S.mode='proxy';prefsLoaded=false;renderPills();renderChat()}
async function syncPull(){
 if(!srvMode())return;
 try{
  const r=await fetch('/api/sync');
  if(r.status===403){const j=await r.json().catch(()=>({}));toast(j.error||'الحساب موقوف');return}
  if(!r.ok)return;
  const j=await r.json();applyPrefs(j.prefs);
  const del=new Set(j.deleted||[]);let changed=false;
  const n0=convos.length;convos=convos.filter(c=>!del.has(c.id));if(convos.length!==n0){changed=true;if(cur&&del.has(cur.id))cur=null}
  const need=[];
  for(const m of j.convos||[]){const l=convos.find(c=>c.id===m.id);
   if(!l)need.push(m.id);
   else if(m.upd>(l.upd||0)+800&&![...runs.values()].some(x=>x.convo===l))need.push(m.id)}
  /* تحميل تدريجي: المحادثة المفتوحة أولًا وتُعرض فور وصولها، ثم الباقي دفعات وكل واحدة تُطبَّق عند وصولها (بدل انتظار الجميع) */
  const apply=sc=>{sc._sig=sigOf(sc);const k=convos.findIndex(c=>c.id===sc.id);if(k>=0){if(cur===convos[k])cur=sc;convos[k]=sc}else convos.push(sc);changed=true;
   if(cur&&cur.id===sc.id){try{convos.sort((a,b)=>(b.created||0)-(a.created||0));packConvos();renderChat()}catch{}}};
  const one=async id=>{try{const rr=await fetch('/api/sync?id='+encodeURIComponent(id));if(rr.ok){const x=await rr.json();if(x.convo)apply(x.convo)}}catch{}};
  if(cur){const i=need.indexOf(cur.id);if(i>0){need.splice(i,1);need.unshift(cur.id)}if(need[0]===cur.id)await one(need.shift())}
  for(let i=0;i<need.length;i+=4)await Promise.all(need.slice(i,i+4).map(one));
  const sv=new Set((j.convos||[]).map(m=>m.id));
  convos.filter(c=>!sv.has(c.id)&&!del.has(c.id)&&c.messages.length&&!srvOwned(c)).forEach((c,i)=>queuePush(c,400+i*500));
  if(changed){convos.sort((a,b)=>(b.created||0)-(a.created||0));packConvos();if(cur&&!convos.includes(cur))cur=convos.find(c=>c.id===cur.id)||null;renderChat()}
 }catch{}}
/* يربط الواجهة بأي مهمة ما زالت جارية على الخادم (بعد إعادة تحميل الصفحة أو من جهاز آخر) */
function resumeSrv(){
 convos.forEach(c=>c.messages.forEach((m,i)=>{
  if(m.role!=='assistant'||m.status!=='running'||!(m.srv&&m.jobId))return;
  if(runs.has(m.id))return;
  if(!srvMode()){m.status='stopped';m.live=null;(m.items||[]).forEach(x=>{if(x.status==='running'||x.status==='wait')x.status='error'});return}
  attachJob(c,m)}));
 if(cur)renderChat()}
function attachJob(convo,a){
 const run={ctl:new AbortController(),hid:false,resume:false,convo,srv:true};runs.set(a.id,run);getWake();updateSend();
 const um=convo.messages[convo.messages.indexOf(a)-1];
 followJob(convo,a,run).then(()=>finishSrv(convo,a,um,run))}
const finalPrefix=a=>{let n=0;for(const x of a.items){if(x.status==='running'||x.status==='wait')break;n++}return Math.max(0,n-1)};
function applyJob(a,v){
 const {items,itemsFrom,afiles,afilesFrom,sources,sourcesFrom,ui,id,...rest}=v;
 Object.assign(a,rest);
 a.items=a.items.slice(0,itemsFrom).concat(items||[]);a.afiles=a.afiles.slice(0,afilesFrom).concat(afiles||[]);a.sources=a.sources.slice(0,sourcesFrom).concat(sources||[])}
async function followJob(convo,a,run){
 let ver=-1,fail=0,lastChg=Date.now(),memOk=false;
 run.ctl.signal.addEventListener('abort',()=>{if(!run.noCancel)jpost('/api/job',{action:'cancel',id:a.id}).catch(()=>{})},{once:true});
 for(;;){
  await sleepMs((document.hidden?3000:(memOk?(Date.now()-lastChg<4000?200:Date.now()-lastChg<20000?350:700):(Date.now()-lastChg<4000?420:Date.now()-lastChg<20000?650:1000)))+Math.min(fail,6)*600);
  if(!runs.has(a.id))return;
  let j;
  try{const r=await fetch(`/api/job?id=${encodeURIComponent(a.id)}&ver=${ver}&ih=${finalPrefix(a)}&af=${a.afiles.length}&sh=${a.sources.length}`);
   if(r.status===401){cfg.user=null;LS.set('aim.user',null);if(cfg.google||cfg.github)showLogin(true);fail++;continue}
   if(r.status===404){a.status='error';a.error='فُقدت المهمة على الخادم، أعد المحاولة';return}
   if(!r.ok){fail++;continue}
   j=await r.json();fail=0}catch{fail++;continue}
  lastProg=Date.now();memOk=!!j.m;
  if(j.same)continue;
  lastChg=Date.now();ver=j.ver;applyJob(a,j.a);a.status=j.status==='running'?'running':(j.a.status||j.status);schedule();
  if(j.status!=='running'){refreshCredits();return}}}
function finishSrv(convo,a,um,run,retry=0){
 runs.delete(a.id);setTimeout(refreshCredits,900);
 if(a.status==='running')a.status='error';
 a.items.forEach(i=>{if(i.status==='running'||i.status==='wait'){i.status=a.status==='stopped'?'stopped':'error'}});
 a.phase='';a.thinking=false;a.liveOps=null;a.liveThink='';a.live=null;(a.afiles||[]).forEach(f=>{f.sent=true});
 if(!a.dur)a.dur=Date.now()-a.t0;if(a.thinkEnd==null&&a.items.length)a.thinkEnd=Date.now();a.thinkMs=a.thinkEnd?a.thinkEnd-a.t0:0;
 a.ui=a.ui||{};if(!a.ui.touched)a.ui.think=a.status==='error'&&!a.answer;
 if(!convo.title&&um)convo.title=(um.text||'ملف مرفق').slice(0,40);
 saveC();updateSend();if(cur===convo)renderChat();if(!runs.size)dropWake();
 const q=convoQ.get(convo.id);if(q&&q.length&&a.status!=='stopped'){const nx=q.shift();if(convo.messages.includes(nx))setTimeout(()=>runTurn(convo,nx),100)}}
/* نموذج الدور يتبع المحادثة نفسها (لا الحالة الحيّة)، فلا تنقلب مهمة إلى شات لأن المستخدم بدّل محادثة قبل بدء الدور */
function turnModel(convo){try{const m=convo&&convo.model&&MB[convo.model];const k=convoKind(convo);if(m&&!m.draft&&k&&!!m.agent===(k!=='chat')&&!(m.agent&&!proOk()&&k!=='web'))return convo.model}catch{}return S.model}
async function runTurnSrv(convo,um,retry=0){
 const idx=convo.messages.indexOf(um)+1;
 const tm=turnModel(convo);
 const a={role:'assistant',id:uuidv7(),status:'running',t0:Date.now(),items:[],afiles:[],sources:[],answer:'',live:null,thinkEnd:null,ui:{think:true},fb:0,srv:1,agent:!!(MB[tm]&&MB[tm].agent&&(proOk()||convoKind(convo)==='web'))};a.web=a.agent&&convoKind(convo)==='web';a.jobId=a.id;
 convo.messages.splice(idx,0,a);convo.messages.length=idx+1;
 const run={ctl:new AbortController(),hid:false,resume:false,convo,srv:true};runs.set(a.id,run);getWake();updateSend();if(cur===convo)renderChat(true);lastProg=Date.now();
 let started=false;
 try{
  convo.upd=Date.now();clearTimeout(pushT.get(convo.id));
  if(!await pushConvo(convo))throw Object.assign(new Error('تعذّرت مزامنة المحادثة مع حسابك'),{fallback:true});
  const sp={model:tm,historyN:S.historyN,smartSearch:S.smartSearch,deepThink:S.deepThink,autoCodeOn:S.autoCodeOn===true,team:S.team,custom:S.custom||'',amode:S.amode==='ro'?'ro':'full',aplan:!!S.aplan,effort:effOf(),web:!!a.web};
  const go=()=>fetch('/api/job',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'start',convoId:convo.id,aId:a.id,S:sp,now:Date.now()})});
  let r=await go();
  if(r.status===409){await pushConvo(convo);r=await go()}
  if(!r.ok){let j={};try{j=await r.json()}catch{}
   if(r.status===401){cfg.user=null;LS.set('aim.user',null);if(cfg.google||cfg.github)showLogin(true);throw new Error('انتهت جلستك، سجّل الدخول من جديد')}
   if(r.status===503)throw Object.assign(new Error(j.error||'no'),{fallback:true});
   if(j.code==='pro'){setTimeout(()=>askSubscribe(j.error),300)}
   throw new Error(j.error||('خطأ '+r.status))}
  /* نُبقي الاتصال مفتوحًا ما دامت الصفحة مفتوحة؛ المهمة على الخادم تكمل حتى لو أُغلق */
  (async()=>{try{const rd=r.body.getReader();for(;;){const x=await rd.read();if(x.done)break}}catch{}})();
  started=true;
 }catch(e){
  if(e.fallback){runs.delete(a.id);const i=convo.messages.indexOf(a);if(i>=0)convo.messages.splice(i,1);return runTurnLocal(convo,um,retry)}
  a.status='error';a.error=e.message}
 if(started){await followJob(convo,a,run)}
 finishSrv(convo,a,um,run,retry)}
const runTurn=(convo,um,retry=0)=>srvMode()?runTurnSrv(convo,um,retry):runTurnLocal(convo,um,retry);
function enqueueTurn(convo,um){
 if(!convo||!um)return;
 if(convoRunning(convo)){const q=convoQ.get(convo.id)||[];if(!q.includes(um))q.push(um);convoQ.set(convo.id,q);return}
 runTurn(convo,um)}
const stopConvo=c=>{convoQ.delete(c.id);
 [...runs.entries()].forEach(([id,r])=>{if(r.convo!==c)return;try{r.ctl.abort()}catch{}
  if(r.srv){const a=c.messages.find(m=>m.id===id);if(a&&a.status==='running'){a.status='stopped';a.phase='';a.thinking=false;a.liveOps=null;a.liveThink='';a.live=null;(a.items||[]).forEach(x=>{if(x.status==='running'||x.status==='wait')x.status='stopped'});runs.delete(id)}}});
 updateSend();if(cur===c){renderChat();renderStrip()}};
