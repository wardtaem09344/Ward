// أدوات نصية مشتركة: سجل المحادثة، المصادر، كشف الشيفرة المعطوبة، تحليل أزواج old/new
// جزء من core.js (انظر core.js لخريطة الأجزاء). لا حالة عامة مشتركة بين الأجزاء إلا عبر الاستيراد.

const userPrompt=(m,ag)=>{let t=m.text||'';(m.files||[]).forEach(f=>{if(ag&&f&&!f.img&&typeof f.content==='string'&&f.content.length>6000){const ls=f.content.split('\n');t+=`\n\n[ملف مرفق من المستخدم: ${f.name} — ${ls.length} سطرًا، ${f.content.length} حرفًا. هو في مساحة عملك كأي ملف: اقرأه كاملًا بـ <view file="${f.name}"/> وعدّله بـ <edit>/<patch> أو استعمله في <run>. أول 25 سطرًا للاطلاع:]\n\`\`\`\n${ls.slice(0,25).join('\n')}\n\`\`\``;return}if(f&&f.img&&f.desc){t+=`\n\n[صورة مرفقة من المستخدم: ${f.name} — لا ترى الصورة مباشرة، لكن نظام رؤية حلّلها لك. هذا وصفها وما فيها من نصوص، فاعتمد عليه كأنك ترى الصورة وأجب عن سؤال المستخدم بناءً عليه:\n${String(f.desc).slice(0,4000)}]`;return}if(ag&&f&&f.img){t+=`\n\n[صورة مرفقة من المستخدم: ${f.name} — لا يمكنك رؤية الصور؛ اطلب من المستخدم وصفها نصًا إن لزم]`;return}if(f.img){t+=`\n\n[صورة مرفقة: ${f.name} — ${(f.img.length/1024|0)}KB؛ لا يمكن لهذا النموذج رؤيتها إلا إن كان يدعم الصور]`;return}t+=`\n\n[${f.kind==='code'?'كود مرفق':'ملف مرفق'}: ${f.name}]\n\`\`\`${f.lang&&f.lang!=='txt'?f.lang:''}\n${f.content}\n\`\`\``});return t.trim()};
const finalText=m=>[(m&&m.pre)||'',(m&&m.answer)||'',...((m&&m.afiles)||[]).filter(f=>f.sent).map(f=>'[ملف: '+f.name+']')].filter(Boolean).join('\n\n').replace(/⟦F:([^⟧]+)⟧/g,(x,id)=>{const f=((m&&m.afiles)||[]).find(z=>z.id===id);return f?`[ملف: ${f.name}]`:''});
function histText(convo,upto,S,agentMode,plan){
 const P=plan||{hn:10,hist:24000,near:4000,older:900};
 /* ذاكرة المحادثة: آخر N رسالة بميزانية حروف؛ الأحدث كاملة تقريبًا والأقدم مختصرة، فلا ينسى المساعد ما قيل قبل قليل */
 const hn=(S.historyN===undefined||S.historyN===null||+S.historyN===4||+S.historyN===10)?P.hn:Math.max(0,Math.min(24,+S.historyN||0));
 /* فصل كامل: مهام الوكيل لا ترى كلام الشات العادي والعكس (الرسالة تتبع نمط ردّها التالي) */
 const all=convo.messages.slice(0,upto).filter((m,j)=>{if(agentMode===undefined)return true;const as=m.role==='user'?convo.messages[j+1]:m;return !!(as&&as.agent)===!!agentMode});
 const ms=all.filter(m=>m.role==='user'||finalText(m)).slice(-hn);let budget=P.hist;const out=[];
 for(let i=ms.length-1;i>=0;i--){const m=ms[i],near=ms.length-1-i<3,cap=Math.min(budget,near?P.near:P.older),t=(m.role==='user'?(m.text||''):finalText(m)).slice(0,cap);budget-=t.length;if(t)out.unshift((m.role==='user'?'المستخدم':'المساعد')+': '+t);if(budget<=0)break}
 return out.join('\n')}
const fmtSrc=(s,n)=>`[${n}] ${s.title} — ${s.host}${s.date?' — '+s.date:''}${s.snippet?'\n'+(s.auto?'(مقتطف من الصفحة) ':'')+s.snippet.slice(0,s.auto?650:400):''}`;
const FENCE='`'.repeat(3);
const STOPW=new Set('ما ماذا هل من في على إلى الى عن مع هذا هذه ذلك التي الذي كيف لماذا أين متى هو هي أن ان كان يكون لي لك لنا اكتب اعمل سوي ابحث قل أريد اريد بدي ممكن يمكن اشرح لي the a an of to in on for and or is are was be how what why with about please can you me my'.split(' '));
const kwOf=t=>{const w=(String(t||'').toLowerCase().match(/[\p{L}\p{N}]+/gu)||[]).filter(x=>x.length>2&&!STOPW.has(x));return[...new Set(w)].slice(0,5).join(' ')};
const isCodeTask=um=>{const t=String((um&&um.text)||'');
 return /```|\b(code|function|class|api|bug|json|sql|python|javascript|typescript|html|css|react|node|regex|script|django|flask|java|kotlin|swift|android|git|docker|compile|syntax)\b|كود|برمج|سكربت|دالة|دوال|موقع|صفحة ويب|تطبيق|خطأ برمجي|أصلح|اصلح/i.test(t)||((um&&um.files)||[]).some(f=>/\.(js|ts|tsx|jsx|py|html|css|java|kt|c|cpp|cs|go|rs|php|sql|sh|json)$/i.test((f&&f.name)||''))};
const isTrivial=um=>{const t=String((um&&um.text)||'').trim();return t.length<18&&!/[?؟]/.test(t)&&!isCodeTask(um)};
const normQ=x=>String(x||'').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu,' ').replace(/\s+/g,' ').trim();
const similarQ=(a,b)=>{if(!a||!b)return false;if(a===b)return true;const A=new Set(a.split(' ')),B=new Set(b.split(' '));let c=0;A.forEach(w=>{if(B.has(w))c++});const jac=c/(A.size+B.size-c);
 return jac>=.7||((a.includes(b)||b.includes(a))&&Math.min(a.length,b.length)>=12&&Math.min(a.length,b.length)/Math.max(a.length,b.length)>=.7)};
const fixPrompt=b=>`[تعليمات النظام — لا تذكرها]\nالكود التالي (${b.lang}) فيه خطأ صياغة: ${b.msg}\nأعد كتابة الكود كاملًا مصححًا فقط داخل كتلة ${FENCE}${b.lang} دون أي شرح، وحافظ على كل وظائفه.\n[نهاية التعليمات]\n\n${FENCE}${b.lang}\n${b.code}\n${FENCE}\nالكود المصحح:`;
function findBadCode(text){
 const re=/```([^\n`]*)\n([\s\S]*?)```/g;let m;
 while((m=re.exec(text))){const lang=(m[1]||'').trim().split(/\s/)[0].toLowerCase(),code=m[2];let src=[];
  if(/^(js|javascript|mjs)$/.test(lang))src=[code];
  else if(/^html?$/.test(lang)){const r=/<script(?![^>]*\bsrc\s*=)(?![^>]*type\s*=\s*["']?(?:application\/json|module|text\/template|importmap|text\/babel))[^>]*>([\s\S]*?)<\/script>/gi;let x;while((x=r.exec(code)))src.push(x[1])}
  for(const c of src){if(/^\s*(import|export)\s/m.test(c))continue;
   try{new Function('return (async()=>{'+c+'\n})')}catch(e){return{start:m.index,end:m.index+m[0].length,lang:lang||'js',code,msg:e.message}}}}
 return null}
const fsleep=ms=>new Promise(r=>setTimeout(r,ms));
const FILE_TAG=/<file\s+name="([^"]+)"[^>]*>([\s\S]*?)<\/file>|<edit\s+file="([^"]+)"[^>]*>([\s\S]*?)<\/edit>/g;
const trimNl=s=>String(s).replace(/^[ \t]*\r?\n/,'').replace(/\r?\n[ \t]*$/,'');
const unfence=s=>{const m=/^\s*```[^\n]*\n([\s\S]*?)\n?```\s*$/.exec(s);return m?m[1]:s};
const extLang=n=>((/\.([A-Za-z0-9]+)$/.exec(n)||[])[1]||'txt').toLowerCase();
const LANGN={html:'HTML',htm:'HTML',css:'CSS',js:'JavaScript',mjs:'JavaScript',ts:'TypeScript',py:'Python',json:'JSON',md:'Markdown',txt:'نص',svg:'SVG',csv:'CSV',sql:'SQL',java:'Java',sh:'Shell',xml:'XML',c:'C',cpp:'C++'};
const FSTATE={creating:'جارٍ إنشاء ملف…',editing:'جارٍ تعديل الملف…',locating:'جارٍ فحص موضع التعديل…',applying:'جارٍ تطبيق التعديل…',checking:'جارٍ فحص الملف…'};
const parsePairs=b=>{const out=[],re=/<old>([\s\S]*?)<\/old>\s*<new>([\s\S]*?)<\/new>/g;let m;while((m=re.exec(b)))out.push([trimNl(m[1]),trimNl(m[2])]);return out};
/* ملفات نصية أرفقها المستخدم في رسائله: تُعامل كملفات في مساحة عمل الوكيل (يقرؤها ويعدّلها ويرسلها للطرفية) */

module.exports = { FENCE, STOPW, extLang, finalText, findBadCode, fixPrompt, fmtSrc, fsleep, histText, isCodeTask, isTrivial, kwOf, normQ, parsePairs, similarQ, trimNl, unfence, userPrompt };
