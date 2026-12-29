// تسلسل العمليات الحية: fenceToFiles وopSeq وliveOpsOf وextOf
// جزء من core.js (انظر core.js لخريطة الأجزاء). لا حالة عامة مشتركة بين الأجزاء إلا عبر الاستيراد.
const { FTAGS, PATCHRE, latestFile, splitOps } = require('./files.js');
const { trimNl, unfence } = require('./text.js');

const latestInMsg=a=>{const mp=new Map();(a.afiles||[]).forEach(f=>mp.set(f.name.toLowerCase(),f));return[...mp.values()]};
const stripT=t=>String(t).replace(/<think>[\s\S]*?(?:<\/think>|$)/g,'');
const hasCut=t=>{const c=re=>(t.match(re)||[]).length;return c(/<file\s+name=/g)>c(/<\/file>/g)||c(/<edit\s+file=/g)>c(/<\/edit>/g)||c(/<append\s+file=/g)>c(/<\/append>/g)||c(/<patch>/g)>c(/<\/patch>/g)};
const FOPEN=t=>{const c=(re)=>(t.match(re)||[]).length;if(c(/<file\s+name=/g)>c(/<\/file>/g))t+='\n</file>';if(c(/<edit\s+file=/g)>c(/<\/edit>/g))t+='\n</edit>';if(c(/<append\s+file=/g)>c(/<\/append>/g))t+='\n</append>';if(c(/<patch>/g)>c(/<\/patch>/g))t+='\n*** End Patch\n</patch>';return t};
const fenceToFiles=ans=>{let k=0;return ans.replace(/```([^\n`]*)\n([\s\S]*?)```/g,(m,l,c)=>{const lang=(l||'').trim().split(/\s/)[0].toLowerCase();
 if(c.split('\n').length<30||!/^(html?|css|js|javascript|ts|py|python|json|md|svg|sql|java|c|cpp|sh|bash)$/.test(lang))return m;
 k++;const nm=extOf(lang);return`<file name="${k>1?nm.replace(/(\.\w+)$/,k+'$1'):nm}">${c}</file>`})};
/* يفصل رد النموذج إلى عمليات ملفات مرتبة (مع جملة الوصف التي سبقت كل عملية) والنص الختامي */
function opSeq(raw){const ops=[];let pre='',trail='';
 const th=(/<think>([\s\S]*?)<\/think>/.exec(raw)||[])[1]||'';
 for(const p of splitOps(stripT(raw))){if(p.t==='text'){pre+=p.v;trail=p.v;continue}
  ops.push({...p,pre:pre.replace(/<\/?[a-z]*$/i,'').trim()});pre='';trail=''}
 return{ops,trail:trail.trim(),th:th.trim()}}
const compactRaw=raw=>stripT(raw).replace(PATCHRE,m=>'[طبّقتُ رقعة على: '+[...m.matchAll(/\*\*\* (?:Add|Update) File: (.+)/g)].map(x=>x[1].trim()).join('، ')+']').replace(/<browse>[\s\S]*?<\/browse>/g,m=>'[قدتُ المتصفح: '+m.slice(8,-9).trim().split('\n').slice(0,3).join(' ؛ ').slice(0,160)+']').replace(/<run>[\s\S]*?<\/run>/g,m=>'[نفّذتُ أمرًا: '+m.slice(5,-6).trim().slice(0,80)+']').replace(FTAGS,(m,fa,fb,ea,eb,aa,ab,va)=>fa?`[أنشأتُ الملف «${fa.trim()}»]`:ea?`[عدّلتُ الملف «${ea.trim()}»]`:aa?`[أضفتُ جزءًا إلى «${aa.trim()}»]`:`[قرأتُ الملف «${(va||'').trim()}»]`).trim();
function liveOpsOf(t,a,convo){const out=[],seen=new Set(),re=/<file\s+name="([^"]+)"[^>]*>([\s\S]*?)(<\/file>|$)|<edit\s+file="([^"]+)"[^>]*>([\s\S]*?)(<\/edit>|$)|<append\s+file="([^"]+)"[^>]*>([\s\S]*?)(<\/append>|$)/g;let m,i=0;
 const nl=x=>{x=trimNl(x);return x.trim()?x.split('\n').length:0};
 while((m=re.exec(t))){const kind=m[1]?'f':m[4]?'e':'a',nm=(m[1]||m[4]||m[7]).trim(),k=nm.toLowerCase(),done=kind==='f'?!!m[3]:kind==='e'?!!m[6]:!!m[9];
  const ex=seen.has(k)||a.afiles.some(x=>x.name.toLowerCase()===k)||!!latestFile(convo,nm,a);seen.add(k);
  let add=0,del=0;
  if(kind==='f')add=nl(unfence(m[2]));
  else if(kind==='a')add=nl(m[8]);
  else{let x;const ro=/<old>([\s\S]*?)(?:<\/old>|$)/g,rn=/<new>([\s\S]*?)(?:<\/new>|$)/g;while((x=ro.exec(m[5])))del+=nl(x[1]);while((x=rn.exec(m[5])))add+=nl(x[1])}
  out.push({type:'fop',id:'live'+(i++),op:(kind!=='e'&&!ex)?'create':'edit',name:nm,status:done?'done':'running',add,del,lines:[]})}
 // رقعة قيد الكتابة: صف لكل ملف
 const pr=/<patch>([\s\S]*?)(<\/patch>|$)/g;let pm;
 while((pm=pr.exec(t))){const pdone=!!pm[2];let cur=null;
  for(const ln of pm[1].split('\n')){const h=/^\*\*\* (Add|Update) File: (.+)$/.exec(ln.trim());
   if(h){const nm=h[2].trim(),k=nm.toLowerCase(),ex=seen.has(k)||a.afiles.some(x=>x.name.toLowerCase()===k)||!!latestFile(convo,nm,a);seen.add(k);cur={type:'fop',id:'live'+(i++),op:h[1]==='Add'&&!ex?'create':'edit',name:nm,status:'running',add:0,del:0,lines:[]};out.push(cur);continue}
   if(!cur)continue;if(ln[0]==='+')cur.add++;else if(ln[0]==='-')cur.del++}
  if(pdone)out.forEach(o=>{if(o.id.startsWith('live'))o.status='done'})}
 return out}
const extOf=l=>({html:'index.html',js:'script.js',javascript:'script.js',ts:'script.ts',py:'script.py',python:'script.py',css:'style.css',json:'data.json',sh:'script.sh',bash:'script.sh',sql:'query.sql',java:'Main.java',c:'main.c',cpp:'main.cpp',md:'notes.md'}[(l||'').toLowerCase()]||'code.txt');

module.exports = { FOPEN, compactRaw, extOf, fenceToFiles, hasCut, latestInMsg, liveOpsOf, opSeq, stripT };
