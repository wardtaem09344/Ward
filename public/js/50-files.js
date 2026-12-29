'use strict';
/* الملفات: إنشاء وتعديل وفحص
   ملف عادي (ليس وحدة): تتشارك الملفات النطاق العام بترتيب التحميل في index.html. */
/* ═══════════════ الملفات: إنشاء وتعديل وفحص ═══════════════ */
const fsleep=ms=>new Promise(r=>setTimeout(r,ms));
const FILE_TAG=/<file\s+name="([^"]+)"[^>]*>([\s\S]*?)<\/file>|<edit\s+file="([^"]+)"[^>]*>([\s\S]*?)<\/edit>/g;
const trimNl=s=>String(s).replace(/^[ \t]*\r?\n/,'').replace(/\r?\n[ \t]*$/,'');
const unfence=s=>{const m=/^\s*```[^\n]*\n([\s\S]*?)\n?```\s*$/.exec(s);return m?m[1]:s};
const extLang=n=>((/\.([A-Za-z0-9]+)$/.exec(n)||[])[1]||'txt').toLowerCase();
const LANGN={html:'HTML',htm:'HTML',css:'CSS',js:'JavaScript',mjs:'JavaScript',ts:'TypeScript',py:'Python',json:'JSON',md:'Markdown',txt:'نص',svg:'SVG',csv:'CSV',sql:'SQL',java:'Java',sh:'Shell',xml:'XML',c:'C',cpp:'C++'};
const FSTATE={creating:'جارٍ إنشاء ملف…',editing:'جارٍ تعديل الملف…',locating:'جارٍ فحص موضع التعديل…',applying:'جارٍ تطبيق التعديل…',checking:'جارٍ فحص الملف…'};
const parsePairs=b=>{const out=[],re=/<old>([\s\S]*?)<\/old>\s*<new>([\s\S]*?)<\/new>/g;let m;while((m=re.exec(b)))out.push([trimNl(m[1]),trimNl(m[2])]);return out};
function latestFile(convo,name,skip){const k=name.toLowerCase();
 for(let i=convo.messages.length-1;i>=0;i--){const m=convo.messages[i];if(m===skip||!m.afiles)continue;
  for(let j=m.afiles.length-1;j>=0;j--){const f=m.afiles[j];if(f.name.toLowerCase()===k&&f.state==='done')return f}}
 return null}
function baseFor(convo,a,f){const k=f.name.toLowerCase(),i=a.afiles.indexOf(f);
 for(let j=i-1;j>=0;j--){const g=a.afiles[j];if(g.name.toLowerCase()===k&&g.state==='done')return g}
 return latestFile(convo,f.name,a)}
function filesCtx(convo,skip){const seen=new Map();
 for(let i=convo.messages.length-1;i>=0;i--){const m=convo.messages[i];if(m===skip||!m.afiles)continue;
  for(let j=m.afiles.length-1;j>=0;j--){const f=m.afiles[j];const k=f.name.toLowerCase();if(f.state==='done'&&!seen.has(k))seen.set(k,f)}}
 if(!seen.size)return'';let t='[ملفات المحادثة الحالية — آخر نسخة من كل ملف]\n',left=80000;
 for(const f of seen.values()){const L=f.content.split('\n').length;let c,note='';
  if(f.content.length>14000){c=f.content.split('\n').slice(0,80).join('\n');note=`\n[الملف طويل (${L} سطرًا) وعُرضت أول 80 سطرًا فقط؛ اقرأ ما تحتاجه بـ <view file="${f.name}" from="1" to="200"/> قبل التعديل]`}
  else c=f.content.slice(0,Math.max(2000,left));left-=c.length;t+=`--- ملف: ${f.name} (الإصدار ${f.ver}، ${L} سطرًا) ---\n${c}${note}\n--- نهاية الملف ---\n`}
 return t+'\n'}
function checkFile(name,c){const e=extLang(name);let src=[];
 if(e==='json'){try{JSON.parse(c)}catch(x){return x.message}return null}
 if(e==='js'||e==='mjs')src=[c];
 else if(e==='html'||e==='htm'){const r=/<script(?![^>]*\bsrc\s*=)(?![^>]*type\s*=\s*["']?(?:application\/json|module|text\/template|importmap|text\/babel))[^>]*>([\s\S]*?)<\/script>/gi;let x;while((x=r.exec(c)))src.push(x[1])}
 for(const x of src){if(/^\s*(import|export)\s/m.test(x))continue;try{new Function('return (async()=>{'+x+'\n})')}catch(er){return er.message}}
 return null}
function applyEdits(base,pairs){let c=base;const errs=[];
 if(!pairs.length)errs.push('لم يُكتب أي زوج <old>/<new> صالح');
 const norm=x=>x.replace(/\r/g,'').split('\n').map(l=>l.replace(/\s+$/,'')).join('\n');
 for(const[p,n]of pairs){if(!p){errs.push('مقطع <old> فارغ');continue}
  const cnt=c.split(p).length-1;
  if(cnt===1){c=c.replace(p,()=>n);continue}
  if(cnt>1){errs.push(`المقطع «${p.slice(0,60)}» يتكرر ${cnt} مرات؛ اجعله فريدًا بإضافة ما حوله`);continue}
  const nb=norm(c),np=norm(p).trim(),k=np?nb.split(np).length-1:0;
  if(k===1){c=nb.replace(np,()=>n.replace(/\r/g,''));continue}
  errs.push(`المقطع «${p.slice(0,60)}» غير موجود حرفيًا في الملف`)}
 return{content:c,errs}}
const FTAGS=/<file\s+name="([^"]+)"[^>]*>([\s\S]*?)<\/file>|<edit\s+file="([^"]+)"[^>]*>([\s\S]*?)<\/edit>|<append\s+file="([^"]+)"[^>]*>([\s\S]*?)<\/append>|<view\s+file="([^"]+)"([^>]*?)\/?>(?:\s*<\/view>)?/g;
function splitOps(txt){const out=[];let last=0,m;FTAGS.lastIndex=0;
 while((m=FTAGS.exec(txt))){if(m.index>last)out.push({t:'text',v:txt.slice(last,m.index)});
  if(m[1])out.push({t:'file',name:m[1].trim(),content:unfence(trimNl(m[2]))});
  else if(m[3])out.push({t:'edit',name:m[3].trim(),pairs:parsePairs(m[4])});
  else if(m[5])out.push({t:'append',name:m[5].trim(),content:unfence(trimNl(m[6]))});
  else{const fr=/from="(\d+)"/.exec(m[8]||''),to=/to="(\d+)"/.exec(m[8]||'');out.push({t:'view',name:m[7].trim(),from:fr?+fr[1]:0,to:to?+to[1]:0})}
  last=m.index+m[0].length}
 if(last<txt.length)out.push({t:'text',v:txt.slice(last)});return out}
/* فرق أسطر سريع ودقيق حتى للملفات الكبيرة: نقاط ارتكاز فريدة (patience) ثم LCS للفجوات الصغيرة */
function lisIdx(arr){ // أطول تتابع متزايد؛ arr عناصر {x,y} مرتبة حسب x
 const n=arr.length,tails=[],prev=new Array(n).fill(-1);
 for(let i=0;i<n;i++){let lo=0,hi=tails.length;while(lo<hi){const m=(lo+hi)>>1;if(arr[tails[m]].y<arr[i].y)lo=m+1;else hi=m}
  if(lo>0)prev[i]=tails[lo-1];tails[lo]=i}
 const out=[];let k=tails.length?tails[tails.length-1]:-1;while(k>=0){out.push(arr[k]);k=prev[k]}return out.reverse()}
function diffRange(X,Y,out,depth){
 let i=0;while(i<X.length&&i<Y.length&&X[i]===Y[i]){out.push({t:' ',s:X[i]});i++}
 let ex=X.length,ey=Y.length;const tail=[];while(ex>i&&ey>i&&X[ex-1]===Y[ey-1]){tail.push({t:' ',s:X[ex-1]});ex--;ey--}
 const x=X.slice(i,ex),y=Y.slice(i,ey);
 if(!x.length||!y.length){x.forEach(t=>out.push({t:'-',s:t}));y.forEach(t=>out.push({t:'+',s:t}))}
 else if(x.length*y.length<=250000){const n=x.length,m=y.length,W=m+1,dp=new Uint32Array((n+1)*W);
  for(let r=n-1;r>=0;r--)for(let c=m-1;c>=0;c--)dp[r*W+c]=x[r]===y[c]?dp[(r+1)*W+c+1]+1:Math.max(dp[(r+1)*W+c],dp[r*W+c+1]);
  let r=0,c=0;while(r<n&&c<m){if(x[r]===y[c]){out.push({t:' ',s:x[r]});r++;c++}else if(dp[(r+1)*W+c]>=dp[r*W+c+1]){out.push({t:'-',s:x[r]});r++}else{out.push({t:'+',s:y[c]});c++}}
  while(r<n)out.push({t:'-',s:x[r++]});while(c<m)out.push({t:'+',s:y[c++]})}
 else{ // كبير: نقاط ارتكاز فريدة في الطرفين
  const cx=new Map(),cy=new Map(),py=new Map();
  x.forEach(l=>cx.set(l,(cx.get(l)||0)+1));y.forEach((l,j)=>{cy.set(l,(cy.get(l)||0)+1);py.set(l,j)});
  const cand=[];x.forEach((l,k)=>{if(cx.get(l)===1&&cy.get(l)===1)cand.push({x:k,y:py.get(l)})});
  const anc=depth>40?[]:lisIdx(cand);
  if(!anc.length){x.forEach(t=>out.push({t:'-',s:t}));y.forEach(t=>out.push({t:'+',s:t}))}
  else{let px=0,pyy=0;for(const a of anc){diffRange(x.slice(px,a.x),y.slice(pyy,a.y),out,depth+1);out.push({t:' ',s:x[a.x]});px=a.x+1;pyy=a.y+1}diffRange(x.slice(px),y.slice(pyy),out,depth+1)}}
 for(let k=tail.length-1;k>=0;k--)out.push(tail[k])}
function diffLines(a,b){const A=a==null?[]:a.split('\n'),B=b.split('\n');
 const all=[];diffRange(A,B,all,0);
 let first=-1,last=0,add=0,del=0,bi=0;all.forEach(l=>{if(l.t==='+'){add++;if(first<0)first=bi;last=bi+1;bi++}else if(l.t==='-'){del++;if(first<0)first=bi;last=Math.max(last,bi)}else bi++});
 if(first<0)first=0;
 // نعرض المناطق المتغيّرة مع سياق سطرين، ونطوي الأجزاء غير المتغيّرة الطويلة
 const lines=[];const ctx=2;let k=0;
 while(k<all.length){if(all[k].t!==' '){lines.push(all[k]);k++;continue}
  let e=k;while(e<all.length&&all[e].t===' ')e++;const run=e-k;
  if(a==null||run<=ctx*2+1){for(let q=k;q<e;q++)lines.push(all[q])}
  else{if(k>0)for(let q=k;q<k+ctx;q++)lines.push(all[q]);lines.push({t:'…',s:`… ${k>0&&e<all.length?run-ctx*2:run-ctx} سطرًا دون تغيير`});if(e<all.length)for(let q=e-ctx;q<e;q++)lines.push(all[q])}
  k=e}
 const tot=lines.length;let out=lines;if(tot>220){out=lines.slice(0,220);out.push({t:'…',s:`… و${tot-220} سطرًا إضافيًا`})}
 return{add,del,lines:out,first,last}}
const latestInMsg=a=>{const mp=new Map();(a.afiles||[]).forEach(f=>mp.set(f.name.toLowerCase(),f));return[...mp.values()]};
const stripT=t=>String(t).replace(/<think>[\s\S]*?(?:<\/think>|$)/g,'');
const hasCut=t=>{const c=re=>(t.match(re)||[]).length;return c(/<file\s+name=/g)>c(/<\/file>/g)||c(/<edit\s+file=/g)>c(/<\/edit>/g)||c(/<append\s+file=/g)>c(/<\/append>/g)};
const FOPEN=t=>{const c=(re)=>(t.match(re)||[]).length;if(c(/<file\s+name=/g)>c(/<\/file>/g))t+='\n</file>';if(c(/<edit\s+file=/g)>c(/<\/edit>/g))t+='\n</edit>';if(c(/<append\s+file=/g)>c(/<\/append>/g))t+='\n</append>';return t};
const fenceToFiles=ans=>{let k=0;return ans.replace(/```([^\n`]*)\n([\s\S]*?)```/g,(m,l,c)=>{const lang=(l||'').trim().split(/\s/)[0].toLowerCase();
 if(c.split('\n').length<30||!/^(html?|css|js|javascript|ts|py|python|json|md|svg|sql|java|c|cpp|sh|bash)$/.test(lang))return m;
 k++;const nm=extOf(lang);return`<file name="${k>1?nm.replace(/(\.\w+)$/,k+'$1'):nm}">${c}</file>`})};
/* يفصل رد النموذج إلى عمليات ملفات مرتبة (مع جملة الوصف التي سبقت كل عملية) والنص الختامي */
function opSeq(raw){const ops=[];let pre='',trail='';
 const th=(/<think>([\s\S]*?)<\/think>/.exec(raw)||[])[1]||'';
 for(const p of splitOps(stripT(raw))){if(p.t==='text'){pre+=p.v;trail=p.v;continue}
  ops.push({...p,pre:pre.replace(/<\/?[a-z]*$/i,'').trim()});pre='';trail=''}
 return{ops,trail:trail.trim(),th:th.trim()}}
const compactRaw=raw=>stripT(raw).replace(FTAGS,(m,fa,fb,ea,eb,aa,ab,va)=>fa?`[أنشأتُ الملف «${fa.trim()}»]`:ea?`[عدّلتُ الملف «${ea.trim()}»]`:aa?`[أضفتُ جزءًا إلى «${aa.trim()}»]`:`[قرأتُ الملف «${(va||'').trim()}»]`).trim();
function liveOpsOf(t,a,convo){const out=[],seen=new Set(),re=/<file\s+name="([^"]+)"[^>]*>([\s\S]*?)(<\/file>|$)|<edit\s+file="([^"]+)"[^>]*>([\s\S]*?)(<\/edit>|$)|<append\s+file="([^"]+)"[^>]*>([\s\S]*?)(<\/append>|$)/g;let m,i=0;
 const nl=x=>{x=trimNl(x);return x.trim()?x.split('\n').length:0};
 while((m=re.exec(t))){const kind=m[1]?'f':m[4]?'e':'a',nm=(m[1]||m[4]||m[7]).trim(),k=nm.toLowerCase(),done=kind==='f'?!!m[3]:kind==='e'?!!m[6]:!!m[9];
  const ex=seen.has(k)||a.afiles.some(x=>x.name.toLowerCase()===k)||!!latestFile(convo,nm,a);seen.add(k);
  let add=0,del=0;
  if(kind==='f')add=nl(unfence(m[2]));
  else if(kind==='a')add=nl(m[8]);
  else{let x;const ro=/<old>([\s\S]*?)(?:<\/old>|$)/g,rn=/<new>([\s\S]*?)(?:<\/new>|$)/g;while((x=ro.exec(m[5])))del+=nl(x[1]);while((x=rn.exec(m[5])))add+=nl(x[1])}
  out.push({type:'fop',id:'live'+(i++),op:(kind!=='e'&&!ex)?'create':'edit',name:nm,status:done?'done':'running',add,del,lines:[]})}
 return out}
const defAns=a=>a.items.some(x=>x.type==='fop'&&x.op==='edit'&&x.status==='done')&&!a.items.some(x=>x.type==='fop'&&x.op==='create')?'تم تعديل الملف.':'تم إنشاء الملف.';
function doOp(convo,a,p){
 const nm=p.name,k=nm.toLowerCase();
 const prev=a.afiles.slice().reverse().find(x=>x.name.toLowerCase()===k)||latestFile(convo,nm,a);
 const it={type:'fop',id:uuidv7(),op:p.t==='view'?'read':((p.t==='file'||p.t==='append')&&!prev)?'create':'edit',name:nm,status:'done',add:0,del:0,lines:[],open:false,pre:p.pre||'',thk:p.thk||'',t0:Date.now()};
 a.items.push(it);
 if(p.t==='view'){
  if(!prev){it.status='error';it.err='الملف غير موجود';return{name:nm,ok:false,err:'الملف غير موجود في المحادثة',view:true}}
  const ls=prev.content.split('\n'),L=ls.length,f=Math.max(1,p.from||1),t=Math.min(L,Math.max(f,p.to||Math.min(L,f+399)));
  const seg=ls.slice(f-1,t);it.req=JSON.stringify(p.from||p.to?{file_path:nm,from:f,to:t}:{file_path:nm},null,1);
  it.rs=f;it.rl=seg.slice(0,160);it.rn=seg.length;
  return{name:nm,ok:true,view:true,from:f,to:t,total:L,text:seg.map((x,i)=>`${f+i}: ${x}`).join('\n').slice(0,24000)}}
 const base=prev?prev.content:null;let content=null,err='';
 if(p.t==='file')content=p.content;
 else if(p.t==='append')content=base==null?p.content:base+(base.endsWith('\n')?'':'\n')+p.content;
 else if(base==null)err='الملف غير موجود لتعديله';
 else{const r=applyEdits(base,p.pairs);if(r.errs.length)err='تعذّر تطبيق التعديل: '+r.errs.join('؛ ');else content=r.content}
 if(err){it.status='error';it.err=err;return{name:nm,ok:false,err,cur:base}}
 const bad=checkFile(nm,content),d=diffLines(base,content);
 it.add=d.add;it.del=d.del;it.lines=d.lines;
 a.afiles.push({id:uuidv7(),name:nm,content,op:it.op,ver:prev?(prev.ver||1)+1:1,state:'done',warn:bad||'',edits:p.pairs?p.pairs.length:0,sent:false});
 return{name:nm,ok:true,content,bad,add:d.add,del:d.del,first:d.first,last:d.last,created:it.op==='create',cut:!!p.cut,append:p.t==='append'}}
function opsFeedback(res){return res.map(r=>{
 if(r.view)return r.ok?`✓ قراءة «${r.name}» الأسطر ${r.from}–${r.to} من ${r.total}:\n${r.text}\n--- نهاية المقطع ---`:`✗ «${r.name}»: ${r.err}`;
 if(!r.ok)return`✗ «${r.name}»: ${r.err}${r.cur!=null?`\nمحتوى الملف الحالي دون تغيير:\n${r.cur.slice(0,24000)}\n--- نهاية الملف ---`:''}`;
 const ls=r.content.split('\n'),L=ls.length;let t=`✓ «${r.name}» ${r.created?'أُنشئ':r.append?'أُضيف إليه جزء':'عُدّل'}: +${r.add} −${r.del} (${L} سطر). فحص الصياغة الآلي: ${r.bad?'خطأ — '+r.bad:'سليم'}.`;
 if(r.cut)t+=` ⚠ انقطع ردك قبل أن يكتمل هذا الجزء (حد زمني)؛ الملف ناقص حتمًا، فتابع الآن بـ <append file="${r.name}"> من السطر التالي لآخر سطر وصل.`;
 if(!r.add&&!r.del)t+=' (لم يتغير شيء)';
 if(r.created||(r.append&&r.cut))t+=`\nالمحتوى الحالي${L>700?` (آخر 120 سطرًا من ${L})`:''}:\n${L>700?ls.slice(-120).join('\n'):r.content.slice(0,24000)}\n--- نهاية الملف ---`;
 else{const s0=Math.max(0,r.first-6),e=Math.min(L,Math.min(r.last+7,s0+90));t+=`\nالمقطع المتغيّر (الأسطر ${s0+1}–${e}):\n${ls.slice(s0,e).join('\n')}\n--- نهاية المقطع ---`}
 return t}).join('\n\n')}
