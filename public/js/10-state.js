'use strict';
/* الإعدادات والحالة العامة (S, cfg, cur, convos)
   ملف عادي (ليس وحدة): تتشارك الملفات النطاق العام بترتيب التحميل في index.html. */
/* ═══════════════ الإعدادات والحالة ═══════════════ */
const BASE=[
 {key:'deepseek',id:'deepseek/deepseek-chat',label:'DeepSeek',version:'3',dom:'deepseek.com',c:'#4d6bfe',desc:'استدلال وتحليل ومنطق عام',agent:true},
 {key:'gemini',id:'google/gemini-2.5-flash-lite',label:'Gemini',version:'2.5',dom:'gemini.google.com',c:'#4285f4',desc:'سريع، تلخيص وفهم سياق طويل',agent:true},
 {key:'qwen',id:'qwen/qwen3-32b',label:'Qwen',version:'3',dom:'qwen.ai',c:'#615ced',desc:'متعدد اللغات، تحليل وكتابة',agent:true},
 {key:'qwen-coder',id:'qwen/qwen-coder-32b',label:'Qwen Coder',version:'3',dom:'qwen.ai',c:'#7c5cff',desc:'برمجة: كتابة الأكواد وتصحيحها',agent:true},
 {key:'grok',id:'grok/grok-4-fast',label:'Grok',version:'4',dom:'grok.com',c:'#80858c',desc:'أحداث حديثة وأسلوب مباشر',agent:true},
 {key:'gpt-5',id:'openai/gpt-5-mini',label:'GPT',version:'5',dom:'chatgpt.com',c:'#10a37f',desc:'عام قوي، تخطيط وكتابة',agent:true},
 {key:'claude',id:'anthropic/claude-3.5-sonnet',label:'Claude',version:'3.5',dom:'claude.ai',c:'#d97757',desc:'كتابة وتحليل دقيق ومراجعة',agent:true},
 {key:'zephyr',id:'google/gemini-2.5-flash-lite',label:'Zephyr',version:'3.5',dom:'',c:'#2dd4bf',desc:'سريع وخفيف · محادثة وبحث وتفكير',agent:false}];
const BASEID=Object.fromEntries(BASE.map(m=>[m.key,m.id]));
const MODELS=[],MB={},MINFO={};
/* القائمة تأتي من الخادم (نماذج مدمجة + نماذج أضافها المشرف)؛ هذه نسخة احتياطية عند عدم توفره */
function setModels(list){
 MODELS.length=0;Object.keys(MB).forEach(k=>delete MB[k]);Object.keys(MINFO).forEach(k=>delete MINFO[k]);
 for(const m of list){const o={key:m.key,id:m.builtin===false?'custom:'+m.key:(BASEID[m.key]||m.id||m.key),label:m.label||m.name||m.key,version:m.version||'',desc:m.desc||'',agent:!!m.agent,logo:'',draft:!!m.draft,locked:!!m.locked,builtin:m.builtin!==false,prov:m.prov||''};
  MODELS.push(o);MB[o.key]=o;MINFO[o.key]={dom:m.dom||'',c:m.c||m.color||'#7c5cff',skill:o.desc}}}
setModels(BASE);
const teamKeys=()=>{const all=MODELS.filter(m=>!m.draft).map(m=>m.key),sel=Array.isArray(S.team)?S.team.filter(k=>all.includes(k)):all;return sel.length?sel:all};
/* بلا صور ولا ألوان: دائرة محايدة بالحرف الأول (تُستخدم فقط كعقدة في خط التفكير) */
const logoHtml=(k,sz=22)=>{const M=MB[k]||{label:'?'};
 return`<span class="lg" style="width:${sz}px;height:${sz}px;font-size:${Math.round(sz*.5)}px"><b>${esc((M.label||'?')[0].toUpperCase())}</b></span>`};
const defaults={mode:'proxy',proxyBase:'',proxyKey:'',
 model:'deepseek',historyN:10,sessionOverride:'',userMsgOverride:'',smartSearch:true,deepThink:false,userName:'',team:null,autoCodeOn:false,custom:''};
let S={...defaults,...LS.get('aim.settings',{})};S.deepThink=false;
/* على الاستضافة: الاتصال دائمًا عبر الخادم نفسه (يتجاوز حظر CORS ويخبّئ الرمز) */
/* الاتصال دائمًا عبر الخادم نفسه (/api/chat): الرابط والرمز والترويسات محفوظة هناك ولا تظهر للمستخدم */
S.mode='proxy';S.proxyBase='';S.proxyKey='';S.sessionOverride='';S.userMsgOverride='';delete S.directUrl;delete S.deviceInfo;
/* نموذج مزود مجاني لا يُعرف إلا بعد وصول القائمة من الخادم: نتذكره لنعيده بعدها */
if(!MB[S.model]){if(/^[fg]_/.test(S.model))S.wantModel=S.model;S.model='deepseek'}
try{localStorage.removeItem('aim.token')}catch{}
let health=LS.get('aim.health',{});
const okH=k=>{const h=health[k];return!(h&&h.ok===false&&!(h.auto&&Date.now()-(h.at||0)>72e5))};
let convos=LS.get('aim.convos',[]);
let cfg={reachable:false,hasSearch:false,hasRead:false,google:'',user:LS.get('aim.user',null)};
let cur=null,files=[],speaking=null;const runs=new Map(),convoQ=new Map();
const convoRunning=c=>!!c&&c.messages.some(m=>m.role==='assistant'&&m.status==='running');
const isRun=()=>convoRunning(cur);
convos.forEach(c=>c.messages.forEach(m=>{if(m.status==='running'&&!(m.srv&&m.jobId)){m.status='stopped';m.live=null;m._int=1;(m.items||[]).forEach(i=>{if(i.status==='running'||i.status==='wait')i.status='error'})}}));
/* عند الدخول: نفتح شاشة جديدة (يظهر فيها شريط محادثة/مهمة)، ولا نستعيد المحادثة السابقة إلا إن كانت مهمتها ما زالت تعمل */
try{const lc=LS.get('aim.cur','');const c0=lc?convos.find(c=>c.id===lc):null;cur=c0&&convoRunning(c0)?c0:null}catch{}
let hiddenAt=0,wake=null;
async function getWake(){try{if(navigator.wakeLock&&!wake){wake=await navigator.wakeLock.request('screen');wake.addEventListener('release',()=>{wake=null})}}catch{}}
function dropWake(){try{wake&&wake.release()}catch{}wake=null}
const slimC=c=>{const {_sig,...r}=c;return{...r,messages:c.messages.map(m=>m.sources&&m.sources.length?{...m,sources:m.sources.map(({content,...r})=>r)}:m)}};
/* حفظ تدريجي: إن امتلأ التخزين نخفّف المحادثات القديمة (الصور، الإصدارات القديمة للملفات، المخرجات الطويلة) ثم نقلّل عددها، ولا يُحذف شيء من المحادثة الحالية */
let storeLvl=0,fullWarned=false;
const LVL=[[60,999],[60,3],[40,2],[25,1],[14,1],[8,1],[4,1]];
const liteC=c=>{const r=slimC(c);r.messages=r.messages.map(m=>{
 if(m.role==='user'&&m.files&&m.files.length)return{...m,files:m.files.map(f=>f.img?{name:f.name,content:'(حُذفت الصورة لتوفير المساحة)'}:(f.content&&f.content.length>4000?{...f,content:f.content.slice(0,4000)+'\n…(قُصّ لتوفير المساحة)'}:f))};
 if(m.role!=='assistant')return m;
 const seen=new Set(),af=[];for(const f of [...(m.afiles||[])].reverse()){if(!seen.has(f.name)){seen.add(f.name);af.push(f)}}
 return{...m,afiles:af.reverse(),items:(m.items||[]).map(i=>{if(!i)return i;if(i.shot||i.img){i={...i};delete i.shot;delete i.img}return i.out&&i.out.length>600?{...i,out:i.out.slice(0,600)+'…'}:i})}});return r};
const cSig=c=>{if(c.messages.some(m=>m.status==='running'))return null;return (c.title||'')+'|'+(c.pinned?1:0)+'|'+(c.upd||0)+'|'+c.messages.map(m=>(m.role==='user'?'u'+(m.text||'').length+':'+(m.files||[]).length:'a'+m.status+(m.answer||'').length+':'+(m.items||[]).length+':'+(m.afiles||[]).length+':'+(m.fb||0)+':'+(m.items||[]).map(i=>(i.status||'')[0]||'').join(''))).join(',')};
const jsC=(c,lite)=>{const g=cSig(c),sg=g===null?null:g+(lite?'L':'S');if(sg&&c._js&&c._js.k===sg)return c._js.s;const s=JSON.stringify(lite?liteC(c):slimC(c));if(sg)Object.defineProperty(c,'_js',{value:{k:sg,s},enumerable:false,writable:true,configurable:true});return s};
function packConvos(){for(let l=storeLvl;l<LVL.length;l++){const [n,keep]=LVL[l];
  let str;try{str='['+convos.slice(0,n).map((c,i)=>jsC(c,!((i<keep)||c===cur))).join(',')+']'}catch{str=null}
  if(str!==null&&LS.setRaw(str,'aim.convos')){storeLvl=l;return true}
  const out=convos.slice(0,n).map((c,i)=>(i<keep||c===cur)?slimC(c):liteC(c));
  if(LS.set('aim.convos',out)){storeLvl=l;return true}}return false}
const saveS=()=>LS.set('aim.settings',S),slim=()=>convos.slice(0,60).map(slimC),
 saveC=()=>{if(!packConvos()&&!fullWarned){fullWarned=true;toast('مساحة التخزين المحلية ممتلئة — محادثتك محفوظة على حسابك')}syncScan()},saveH=()=>LS.set('aim.health',health);
