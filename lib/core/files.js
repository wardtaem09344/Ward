// ملفات المحادثة: آخر نسخة، سياق الملفات، فحص الصياغة، تطبيق التعديلات، فصل العمليات
// جزء من core.js (انظر core.js لخريطة الأجزاء). لا حالة عامة مشتركة بين الأجزاء إلا عبر الاستيراد.
const PATCH=require('../patch.js');
const { extLang, parsePairs, trimNl, unfence } = require('./text.js');

const upFile=(f,i)=>f&&!f.img&&typeof f.content==='string'&&f.name?(f._w||(Object.defineProperty(f,'_w',{value:{name:f.name,content:f.content,ver:1,state:'done',op:'upload',up:true,id:'u'+i},enumerable:false,writable:true}),f._w)):null;
function latestFile(convo,name,skip){const k=name.toLowerCase();
 for(let i=convo.messages.length-1;i>=0;i--){const m=convo.messages[i];if(m===skip)continue;
  if(m.role==='user'&&m.files){for(let j=m.files.length-1;j>=0;j--){const f=m.files[j];if(f&&f.name&&f.name.toLowerCase()===k){const w=upFile(f,j);if(w)return w}}continue}
  if(!m.afiles)continue;
  for(let j=m.afiles.length-1;j>=0;j--){const f=m.afiles[j];if(f.name.toLowerCase()===k&&f.state==='done')return f}}
 return(convo._pf||[]).find(f=>f.name.toLowerCase()===k)||null}
function baseFor(convo,a,f){const k=f.name.toLowerCase(),i=a.afiles.indexOf(f);
 for(let j=i-1;j>=0;j--){const g=a.afiles[j];if(g.name.toLowerCase()===k&&g.state==='done')return g}
 return latestFile(convo,f.name,a)}
function fileOutline(c){const out=[];c.split('\n').forEach((l,i)=>{if(out.length<45&&/^\s*(?:export\s+)?(?:async\s+)?(?:function\b|class\b|def\s|const\s+[A-Za-z_$][\w$]*\s*=\s*(?:async\s*)?(?:\(|function)|<(?:section|header|main|footer|nav|script|style)\b|#{1,3}\s|\/\*\s*[═=─-]{2,}|\/\/\s*[═=─-]{3,})/.test(l))out.push(`${i+1}: ${l.trim().slice(0,80)}`)});return out}
function filesCtx(convo,skip,budget){const seen=new Map();
 for(let i=convo.messages.length-1;i>=0;i--){const m=convo.messages[i];if(m===skip)continue;
  if(m.role==='user'&&m.files){for(let j=m.files.length-1;j>=0;j--){const w=upFile(m.files[j],j);if(w){const k=w.name.toLowerCase();if(!seen.has(k))seen.set(k,w)}}continue}
  if(!m.afiles)continue;
  for(let j=m.afiles.length-1;j>=0;j--){const f=m.afiles[j];const k=f.name.toLowerCase();if(f.state==='done'&&!seen.has(k))seen.set(k,f)}}
 (convo._pf||[]).forEach(f=>{const k=f.name.toLowerCase();if(!seen.has(k))seen.set(k,f)});
 if(!seen.size)return'';let t='[ملفات المحادثة الحالية والمشروع — آخر نسخة كاملة من كل ملف، بما فيها ما كتبته أنت للتو؛ محتواها أمامك فلا تقرأها بـ <view> ولا تُكتب من الصفر: عدّلها بـ <edit>/<patch> فقط]\n',left=budget||110000;
 for(const f of seen.values()){const L=f.content.split('\n').length;let c,note='';
  if(f.content.length<=45000&&f.content.length<=left)c=f.content;
  else{const ol=fileOutline(f.content);c=f.content.split('\n').slice(0,60).join('\n');
   note=`\n[الملف طويل (${L} سطرًا، ${f.content.length} حرفًا) وعُرضت أول 60 سطرًا فقط. فهرس أهم مواضعه:\n${ol.join('\n')}\nاقرأه كاملًا بـ <view file="${f.name}"/> قبل أن تعدّله، ولا تعد كتابته من الصفر]`}
  left-=c.length;t+=`--- ملف: ${f.name} (${f.up?'مرفوع من المستخدم':'الإصدار '+f.ver}، ${L} سطرًا) ---\n${c}${note}\n--- نهاية الملف ---\n`}
 return t+'\n'}
/* فحوص إضافية خفيفة بلا تبعيات: توازن أقواس CSS، وسوم HTML الأساسية، وصياغة بايثون الشائعة (نقطتان ناقصتان، أقواس، سلاسل، مسافات) */
function cssBal(t){let d=0,line=1,q='',i=0;const n=t.length;
 for(;i<n;i++){const ch=t[i];
  if(ch==='\n')line++;
  if(q){if(ch==='\\'){i++;continue}if(ch===q)q='';else if(ch==='\n')q='';continue}
  if(ch==='/'&&t[i+1]==='*'){const j=t.indexOf('*/',i+2);if(j<0)return'تعليق /* غير مغلق';for(let k=i;k<j;k++)if(t[k]==='\n')line++;i=j+1;continue}
  if(ch==='"'||ch==="'"){q=ch;continue}
  if(ch==='{')d++;else if(ch==='}'){d--;if(d<0)return`قوس } زائد قرب السطر ${line}`}}
 return d>0?`ينقص ${d} قوس } في CSS`:null}
const HSTRICT=['div','span','section','article','header','footer','nav','main','aside','ul','ol','table','thead','tbody','form','button','a','h1','h2','h3','h4','h5','h6','label','select','textarea','script','style','head','body','html','svg','details','dialog'];
function htmlBal(c){const t=c.replace(/<!--[\s\S]*?-->/g,'').replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,m=>{const g=/^<(script|style)/i.exec(m)[1].toLowerCase();return`<${g}></${g}>`});
 const o={},k={},re=/<(\/?)([a-zA-Z][\w:-]*)((?:"[^"]*"|'[^']*'|[^'">])*?)(\/?)>/g;let m;
 while((m=re.exec(t))){const tg=m[2].toLowerCase();if(!HSTRICT.includes(tg)||m[4]==='/')continue;if(m[1])k[tg]=(k[tg]||0)+1;else o[tg]=(o[tg]||0)+1}
 for(const tg of HSTRICT){const a=o[tg]||0,b=k[tg]||0;if(a!==b)return`وسوم <${tg}> غير متوازنة: ${a} فتح مقابل ${b} إغلاق`}
 return null}
function pyCheck(c){const L=c.replace(/\r/g,'').split('\n'),st=[],pair={')':'(',']':'[','}':'{'};let tri='',triLine=0,ln=0,cq='',contPrev=false;
 const KW=/^(def|class|if|elif|else|for|while|try|except|finally|with|async\s+def|async\s+for|async\s+with)\b/;
 for(let li=0;li<L.length;li++){ln=li+1;const s=L[li];let i=0,depth0=st.length===0&&!tri&&!cq,lead=/^[ \t]*/.exec(s)[0],stmtStart=depth0&&!contPrev;
  if(!tri&&/^[ \t]*$/.test(s))continue;
  if(!tri&&lead.includes(' ')&&lead.includes('\t')&&st.length===0&&!/^\s*#/.test(s))return`سطر ${ln}: خلط بين Tab والمسافات في الإزاحة`;
  let colon=false,sawCode=false,endsColon=false,cont=false,cpos=s.length;
  if(cq){let j=0;while(j<s.length&&s[j]!==cq){if(s[j]==='\\')j++;j++}if(j>=s.length){cq=s.endsWith('\\')?cq:'';if(cq)continue;return`سطر ${ln}: نص (string) غير مغلق`}i=j+1;cq='';sawCode=true}
  while(i<s.length){
   if(tri){let j=i,f=-1;while(j<s.length){if(s[j]==='\\'){j+=2;continue}if(s.startsWith(tri,j)){f=j;break}j++}if(f<0){i=s.length;break}i=f+3;tri='';continue}
   const ch=s[i];
   if(ch==='#'){cpos=i;break}
   if(ch==='"'||ch==="'"){const tq=s.startsWith(ch+ch+ch,i);if(tq){tri=ch+ch+ch;triLine=ln;i+=3;sawCode=true;continue}
    let j=i+1;while(j<s.length&&s[j]!==ch){if(s[j]==='\\')j++;j++}
    if(j>=s.length){if(s.endsWith('\\')&&j===s.length+1){cq=ch;i=s.length;break}return`سطر ${ln}: نص (string) غير مغلق`}
    i=j+1;sawCode=true;continue}
   if('([{'.includes(ch)){st.push([ch,ln])}
   else if(')]}'.includes(ch)){const t=st.pop();if(!t||t[0]!==pair[ch])return`سطر ${ln}: قوس ${ch} لا يطابق ما فتحه${t?` (فُتح ${t[0]} في السطر ${t[1]})`:''}`}
   else if(ch===':'&&st.length===0)colon=true;
   if(!/\s/.test(ch))sawCode=true;i++}
  if(stmtStart&&sawCode){const body=s.slice(0,cpos).trimEnd();endsColon=body.endsWith(':');cont=body.endsWith('\\');
   const kw=KW.exec(s.trim());
   if(kw&&st.length===0&&!tri&&!cont&&!colon)return`سطر ${ln}: ينقص النقطتان «:» بعد «${kw[1].replace(/\s+/g,' ')}»`}
  contPrev=!tri&&!cq&&/\\\s*$/.test(s.slice(0,cpos))}
 if(tri)return`نص ثلاثي الاقتباس مفتوح منذ السطر ${triLine} ولم يُغلق`;
 if(st.length){const t=st[st.length-1];return`قوس ${t[0]} فُتح في السطر ${t[1]} ولم يُغلق`}
 return null}
function checkExtra(name,c){const e=extLang(name);
 if(e==='css')return cssBal(c);
 if(e==='py')return pyCheck(c);
 if(e==='html'||e==='htm'){const st=/<style\b[^>]*>([\s\S]*?)<\/style>/gi;let m,r;while((m=st.exec(c)))if((r=cssBal(m[1])))return'CSS داخل الصفحة: '+r;return htmlBal(c)}
 return null}
function checkFile(name,c){const e=extLang(name);let src=[];
 if(e==='json'){try{JSON.parse(c)}catch(x){return x.message}return null}
 if(e==='js'||e==='mjs')src=[c];
 else if(e==='html'||e==='htm'){const r=/<script(?![^>]*\bsrc\s*=)(?![^>]*type\s*=\s*["']?(?:application\/json|module|text\/template|importmap|text\/babel))[^>]*>([\s\S]*?)<\/script>/gi;let x;while((x=r.exec(c)))src.push(x[1])}
 for(const x of src){if(/^\s*(import|export)\s/m.test(x))continue;try{new Function('return (async()=>{'+x+'\n})')}catch(er){return er.message}}
 try{return checkExtra(name,c)}catch{return null}}
/* يطبّق أزواج <old>/<new> بالتتابع على الملف؛ يطبّق الصالح منها ويُبلغ عن الفاشل (لا يُلغي الدفعة كلها) */
function applyEdits(base,pairs){let c=base;const errs=[];let applied=0;
 if(!pairs.length)errs.push('لم يُكتب أي زوج <old>/<new> صالح');
 const trimR=l=>l.replace(/[ \t\r]+$/,'');
 for(const[p,n]of pairs){if(!p){errs.push('مقطع <old> فارغ');continue}
  const i=c.indexOf(p);
  if(i>=0){const j=c.indexOf(p,i+p.length);
   if(j>=0){let cnt=2,q=j;while(cnt<50&&(q=c.indexOf(p,q+p.length))>=0)cnt++;errs.push(`المقطع «${p.slice(0,60)}» يتكرر ${cnt>=50?'أكثر من 50':cnt} مرة؛ اجعله فريدًا بإضافة سطر قبله أو بعده`);continue}
   c=c.slice(0,i)+n+c.slice(i+p.length);applied++;continue}
  // مطابقة متسامحة: نفس الأسطر مع تجاهل المسافات الزائدة في نهاية كل سطر وفروق \r
  const pl=p.replace(/\r/g,'').split('\n').map(trimR);while(pl.length&&pl[pl.length-1]==='')pl.pop();while(pl.length&&pl[0]==='')pl.shift();
  if(!pl.length){errs.push('مقطع <old> فارغ');continue}
  const cl=c.split('\n'),hits=[];
  for(let k=0;k+pl.length<=cl.length;k++){if(trimR(cl[k])!==pl[0])continue;let ok=true;for(let q=1;q<pl.length;q++)if(trimR(cl[k+q])!==pl[q]){ok=false;break}if(ok){hits.push(k);if(hits.length>1)break}}
  if(hits.length===1){cl.splice(hits[0],pl.length,...n.replace(/\r/g,'').split('\n'));c=cl.join('\n');applied++;continue}
  if(hits.length>1){errs.push(`المقطع «${p.slice(0,60)}» يتكرر؛ اجعله فريدًا`);continue}
  // طبقة ثالثة: مطابقة تتجاهل فروق المسافات والإزاحة كليًا (نص واحد فريد بعد تطبيع الفراغات)
  { const ws=/\s+/g, norm=[]; let nc='';
    for(let k=0;k<c.length;k++){ if(/\s/.test(c[k])){ if(nc&&nc[nc.length-1]!==' '){nc+=' ';norm.push(k)} } else {nc+=c[k];norm.push(k)} }
    const np=p.replace(ws,' ').trim();
    if(np.length>=12){ const a=nc.indexOf(np); if(a>=0&&nc.indexOf(np,a+1)<0){ const s0=norm[a], e0=norm[a+np.length-1]+1; c=c.slice(0,s0)+n.replace(/^\s+/,m=>c.slice(Math.max(0,s0-m.length),s0)===m?'':m)+c.slice(e0); applied++; continue } } }
  // أقرب موضع في الملف لإرشاد النموذج بدل أن يعيد إنشاء الملف
  { const first=(pl.find(l=>l.trim())||'').trim().slice(0,100), bg=t=>{const m=new Map();t=t.replace(/\s+/g,' ');for(let k=0;k<t.length-1;k++){const g=t.slice(k,k+2);m.set(g,(m.get(g)||0)+1)}return m};
    const fb=bg(first), fn=[...fb.values()].reduce((x,y)=>x+y,0); let best=-1,bs=0; const cl2=c.split('\n');
    if(fn>2)for(let k=0;k<cl2.length;k++){const t=cl2[k].trim();if(t.length<3)continue;const lb=bg(t.slice(0,100));let hit=0,ln=0;for(const[g,v]of lb){ln+=v;if(fb.has(g))hit+=Math.min(v,fb.get(g))}const sc=2*hit/(fn+ln);if(sc>bs){bs=sc;best=k}}
    const near=best>=0&&bs>=0.55?`؛ أقرب موضع السطر ${best+1}:\n${cl2.slice(Math.max(0,best-1),best+4).map((l,i)=>`${Math.max(0,best-1)+i+1}: ${l}`).join('\n')}\nانسخ <old> حرفيًا من هذا المقطع (أو اقرأ المنطقة بـ <view>) وأعد <edit>؛ لا تعد إنشاء الملف كاملًا`:'؛ اقرأ المنطقة بـ <view> وانسخ <old> حرفيًا منها؛ لا تعد إنشاء الملف كاملًا';
    errs.push(`المقطع «${p.slice(0,60)}» غير موجود حرفيًا في الملف${near}`)} }
 return{content:c,errs,applied}}
const FTAGS=/<file\s+name="([^"]+)"[^>]*>([\s\S]*?)<\/file>|<edit\s+file="([^"]+)"[^>]*>([\s\S]*?)<\/edit>|<append\s+file="([^"]+)"[^>]*>([\s\S]*?)<\/append>|<view\s+file="([^"]+)"([^>]*?)\/?>(?:\s*<\/view>)?/g;
const PATCHRE=/<patch>([\s\S]*?)<\/patch>/g;
/* يفصل رد النموذج إلى عمليات؛ كتلة <patch> تُحلَّل بصيغة apply_patch وتتحول إلى عمليات ملفات متتابعة */
function splitOps(txt){const out=[];let at=0,m;PATCHRE.lastIndex=0;
 while((m=PATCHRE.exec(txt))){if(m.index>at)out.push(...splitPlain(txt.slice(at,m.index)));out.push(...patchOps(m[1]));at=m.index+m[0].length}
 if(at<txt.length)out.push(...splitPlain(txt.slice(at)));
 // دمج نصوص متجاورة
 return out.reduce((r,x)=>{const l=r[r.length-1];if(l&&l.t==='text'&&x.t==='text')l.v+=x.v;else r.push(x);return r},[])}
function patchOps(body){let ops;
 try{ops=PATCH.parsePatch(body)}catch(e){return[{t:'patcherr',name:'(رقعة)',err:e.message}]}
 if(!ops.length)return[{t:'patcherr',name:'(رقعة)',err:'الرقعة فارغة'}];
 return ops.map(o=>o.kind==='add'?{t:'file',name:o.path,content:o.content.replace(/\n$/,'')}
  :o.kind==='update'?{t:'patchupd',name:o.path,hunks:o.hunks,moveTo:o.moveTo}
  :{t:'patcherr',name:o.path,err:'حذف الملفات ونقلها غير مدعوم؛ اكتب ملفًا جديدًا بدل المحذوف'})}
function splitPlain(txt){const out=[];let last=0,m;FTAGS.lastIndex=0;
 while((m=FTAGS.exec(txt))){if(m.index>last)out.push({t:'text',v:txt.slice(last,m.index)});
  if(m[1])out.push({t:'file',name:m[1].trim(),content:unfence(trimNl(m[2])),overwrite:/^<file\b[^>]*\boverwrite\s*=\s*["']?(?:yes|true|1)/i.test(m[0])});
  else if(m[3])out.push({t:'edit',name:m[3].trim(),pairs:parsePairs(m[4])});
  else if(m[5])out.push({t:'append',name:m[5].trim(),content:unfence(trimNl(m[6]))});
  else{const fr=/from="(\d+)"/.exec(m[8]||''),to=/to="(\d+)"/.exec(m[8]||'');out.push({t:'view',name:m[7].trim(),from:fr?+fr[1]:0,to:to?+to[1]:0})}
  last=m.index+m[0].length}
 if(last<txt.length)out.push({t:'text',v:txt.slice(last)});return out}

module.exports = { FTAGS, PATCHRE, applyEdits, checkFile, filesCtx, latestFile, splitOps, upFile };
