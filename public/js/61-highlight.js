'use strict';
/* تلوين الأكواد محليًا
   ملف عادي (ليس وحدة): تتشارك الملفات النطاق العام بترتيب التحميل في index.html. */
/* ═══ تلوين الأكواد (محلي بلا مكتبات) ═══ */
const HLW=s=>new RegExp('\\b(?:'+s.split(' ').join('|')+')\\b');
const HLK={
 js:HLW('async await break case catch class const continue debugger default delete do else export extends finally for from function if import in instanceof let new of return static super switch this throw try typeof var void while with yield as get set interface type enum implements namespace declare readonly public private protected abstract'),
 py:HLW('and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield match case self cls'),
 c:HLW('auto break case catch char class const continue default delete do double else enum extern final float for goto if import inline int long namespace new null package private protected public register return short signed sizeof static struct super switch template this throw throws try typedef union unsigned using virtual void volatile while fn let mut impl trait pub use mod match loop where func go defer chan select range var val fun object when is in interface string bool boolean byte foreach function echo isset array abstract'),
 sh:HLW('if then else elif fi for while until do done case esac in function return exit local export source alias unset set cd echo read test select time sudo'),
 sql:/\b(?:select|from|where|and|or|not|insert|into|values|update|set|delete|create|alter|drop|table|index|view|join|left|right|inner|outer|full|cross|on|as|group|by|order|having|limit|offset|union|all|distinct|null|is|in|like|between|exists|case|when|then|else|end|primary|key|foreign|references|default|unique|constraint|if|begin|commit|rollback|asc|desc|count|sum|avg|min|max|int|integer|text|varchar|boolean|date|timestamp)\b/i
};
const HLB=/\b(?:true|false|null|undefined|NaN|Infinity|None|True|False|nil|NULL|nullptr)\b/;
const HLFAM={js:'js',javascript:'js',jsx:'js',mjs:'js',cjs:'js',ts:'js',tsx:'js',typescript:'js',node:'js',json:'json',jsonc:'json',py:'py',python:'py',sh:'sh',bash:'sh',shell:'sh',zsh:'sh',console:'sh',sql:'sql',css:'css',scss:'css',less:'css',html:'html',xml:'html',svg:'html',vue:'html',htm:'html',c:'c',cpp:'c',h:'c',java:'c',cs:'c',csharp:'c',go:'c',rust:'c',rs:'c',php:'c',kotlin:'c',swift:'c',dart:'c',ruby:'py',rb:'py',yaml:'yaml',yml:'yaml',toml:'yaml',ini:'yaml',md:'',markdown:'',text:'',txt:'',diff:'diff'};
function hlGuess(c){const t=c.trimStart();if(/^[{[]/.test(t)&&/"\s*:/.test(t))return'json';if(/^<[!a-z]/i.test(t))return'html';if(/^(?:\$ |#!\/|npm |git |cd |curl |pip |node |sudo )/.test(t))return'sh';if(/^\s*(?:def |import \w+$|from \w+ import|print\()/m.test(c))return'py';if(/\b(?:const|let|function|=>|console\.log|require\()/.test(c))return'js';return''}
function hl(code,lang){
 if(code.length>40000)return esc(code);
 let f=HLFAM[(lang||'').toLowerCase()];if(f===undefined)f=hlGuess(code);if(!f)return esc(code);
 const sp=(c,t)=>`<span class="tk-${c}">${esc(t)}</span>`;let re,tk;
 if(f==='diff')return code.split('\n').map(l=>/^\+/.test(l)?sp('add',l):/^-/.test(l)?sp('del',l):/^@@/.test(l)?sp('f',l):esc(l)).join('\n');
 if(f==='html')re=/(<!--[\s\S]*?(?:-->|$))|(<\/?[A-Za-z][\w:.-]*)|(\s[\w:@.-]+(?==))|("[^"\n]*"|'[^'\n]*')|(\/?>)/g,tk=['c','tag','attr','s','tag'];
 else if(f==='css')re=/(\/\*[\s\S]*?(?:\*\/|$))|("[^"\n]*"|'[^'\n]*')|(@[\w-]+)|(#[0-9a-fA-F]{3,8}\b)|(-?\d*\.?\d+(?:px|em|rem|%|vh|vw|s|ms|deg|fr)?\b)|([\w-]+(?=\s*:(?!:)))|([.#][\w-]+)/g,tk=['c','s','k','n','n','prop','t'];
 else if(f==='json')re=/("(?:[^"\\\n]|\\.)*"(?=\s*:))|("(?:[^"\\\n]|\\.)*")|(-?\b\d+\.?\d*(?:[eE][+-]?\d+)?\b)|(\b(?:true|false|null)\b)/g,tk=['prop','s','n','k'];
 else if(f==='yaml')re=/(#[^\n]*)|("(?:[^"\\\n]|\\.)*"|'[^'\n]*')|(^[ \t-]*[\w.-]+(?=\s*:))|(-?\b\d+\.?\d*\b)|(\b(?:true|false|null|yes|no)\b)/gm,tk=['c','s','prop','n','k'];
 else if(f==='sh')re=/((?:^|\s)#[^\n]*)|("(?:[^"\\]|\\[\s\S])*"|'[^']*')|(\$\{?[\w@#?*]+\}?)|((?:^|\s)--?[A-Za-z][\w-]*)|(\b\d+\b)|(\b[\w.-]+(?=\())/gm,tk=['c','s','v','prop','n','f'];
 else if(f==='py')re=/(#[^\n]*)|("""[\s\S]*?(?:"""|$)|'''[\s\S]*?(?:'''|$)|[fbr]?"(?:[^"\\\n]|\\.)*"|[fbr]?'(?:[^'\\\n]|\\.)*')|(@[\w.]+)|(\b\d+\.?\d*\b)|(\b[A-Za-z_]\w*(?=\())|(\b[A-Z]\w+\b)/g,tk=['c','s','f','n','f','t'];
 else if(f==='sql')re=/(--[^\n]*|\/\*[\s\S]*?(?:\*\/|$))|('(?:[^'\\]|\\.|'')*')|(\b\d+\.?\d*\b)|(\b[A-Za-z_]\w*(?=\())/g,tk=['c','s','n','f'];
 else re=/(\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$))|(`(?:[^`\\]|\\[\s\S])*(?:`|$)|"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')|(\b0x[0-9a-fA-F]+\b|\b\d+\.?\d*(?:e[+-]?\d+)?\b)|(\b[A-Za-z_$][\w$]*(?=\s*\())|(\b[A-Z][\w$]*\b)/g,tk=['c','s','n','f','t'];
 const kw=f==='sql'?HLK.sql:f==='json'||f==='css'||f==='html'||f==='yaml'?null:HLK[f]||HLK.c;
 let out='',last=0,m;re.lastIndex=0;
 while((m=re.exec(code))!==null){if(!m[0]){re.lastIndex++;continue}
  out+=esc(code.slice(last,m.index));
  let gi=1;while(gi<m.length&&m[gi]===undefined)gi++;let c=tk[gi-1]||'';const t=m[0];
  if((c==='f'||c==='t')&&kw&&kw.test(t)&&!/\(/.test(t)){c='k'}
  else if(c==='f'&&kw&&kw.test(t.trim()))c='k';
  if(c==='t'&&HLB.test(t))c='k';
  out+=c==='c'&&f==='sh'&&m[0][0]!=='#'?esc(t[0])+sp('c',t.slice(1)):(c==='prop'&&f==='sh'&&/^\s/.test(t)?esc(t[0])+sp('prop',t.slice(1)):sp(c,t));last=m.index+t.length}
 out+=esc(code.slice(last));
 /* كلمات مفتاحية وقيم ثابتة خارج الرموز المطابقة (نمرّ على النص العادي فقط) */
 if(kw){const kg=new RegExp(kw.source,kw.flags+'g'),bg=new RegExp(HLB.source,'g');out=out.replace(/(<span class="tk-[^"]*">[\s\S]*?<\/span>)|([^<]+)/g,(x,a,b)=>a?a:b.replace(kg,w=>`<span class="tk-k">${w}</span>`).replace(bg,w=>`<span class="tk-k">${w}</span>`))}
 return out}

/* بطاقة الكود: رأس بلون اللغة + أزرار، ومعاينة مقتطعة بتلاشٍ تُفتح بالنقر (HTML دائمًا بطاقة مختصرة) */
const CEXP=new Set(),LANGK={js:'js',javascript:'js',jsx:'jsx',ts:'ts',typescript:'ts',py:'py',python:'py',html:'html',htm:'html',css:'css',json:'json',sh:'sh',bash:'sh',shell:'sh',sql:'sql',md:'md',markdown:'md',php:'php',java:'java',go:'go',rs:'rs',rust:'rs',c:'c',cpp:'cpp',vue:'vue',yaml:'yml',yml:'yml',xml:'xml',svg:'svg'};
const cKey=(l,c)=>l+'|'+c.length+'|'+c.slice(0,80);
function codeBlock(b){const l=(b.l||'').trim().split(/\s/)[0];const lk=LANGK[l.toLowerCase()]||'',run=/^html?$|^js$|^javascript$|^mjs$|^node$|^py$|^python$/i.test(l);
 const code=b.c.replace(/\n$/,''),n=code.split('\n').length,isH=/^html?$/i.test(l),big=isH?n>3:n>12,k=cKey(l,code),open=CEXP.has(k)||(!big),col=(typeof fkColor==='function'?fkColor(lk||l):'#9aa0a6');
 const live=b.done===false;
 return`<div class="code cc${big?' big':''}${big&&open?' open':''}${isH?' html':''}" data-ck="${esc(k)}" style="--fk:${col}"><div class="code-h"><span class="lang"><i class="ldot"></i>${esc(isH?'HTML':(l||'text'))}${live?'<i class="spin"></i>':''}</span><button data-act="copy-code" aria-label="نسخ" title="نسخ">${ic('copy',18)}</button><button data-act="dl-code" data-name="${extOf(l)}" aria-label="تنزيل" title="تنزيل">${ic('dl',18)}</button><button data-act="run-code" data-lang="${esc(l)}" aria-label="تشغيل" title="تشغيل" style="${run?'':'display:none'}" ${live?'disabled':''}>${ic('play',18)}</button></div><pre><code>${hl(code,l)}</code></pre>${big?`<button class="cfade" data-act="code-more" aria-label="${open?'طيّ':'عرض الكل'}"><span><b class="cl">${open?'طيّ':'عرض الكل'}</b>${ic('cdown',16)}</span></button>`:''}</div>`}
/* نص التفكير: أي كود داخله يُعرض كصندوق كود داخل القائمة */
function thinkHtml(t){return `<div class="tmd">${md(String(t||'').replace(/^\n+|\n+$/g,''),0)}</div>`}
const MDC=new Map();
function md(src,n,msg){
 if(src.length>1500&&!msg&&src.indexOf('<file')<0&&src.indexOf('⟦F:')<0){const k=n+'|'+src,h=MDC.get(k);if(h!==undefined)return h;const o=md0(src,n,msg);MDC.set(k,o);if(MDC.size>30)MDC.delete(MDC.keys().next().value);return o}
 return md0(src,n,msg)}
function md0(src,n,msg){
 const fl=[];
 src=src.replace(/<(run|browse|think)>[\s\S]*?(?:<\/\1>|$)/g,'');
 src=src.replace(/<file\s+name="([^"]+)"[^>]*>([\s\S]*?)(<\/file>|$)/g,(x,name,c,end)=>{fl.push({k:'file',name,c,done:!!end});return`\n\u0002${fl.length-1}\u0002\n`});
 src=src.replace(/<edit\s+file="([^"]+)"[^>]*>([\s\S]*?)(<\/edit>|$)/g,(x,name,c,end)=>{fl.push({k:'edit',name});return`\n\u0002${fl.length-1}\u0002\n`});
 src=src.replace(/<append\s+file=[\s\S]*?(?:<\/append>|$)/g,'').replace(/<view\s+file=[^>]*>(?:\s*<\/view>)?/g,'');
 src=src.replace(/⟦F:([^⟧]+)⟧/g,(x,id)=>{fl.push({k:'mf',id});return`\n\u0002${fl.length-1}\u0002\n`});
 const bl=[];src=src.replace(/```([^\n`]*)\n([\s\S]*?)(?:```|$)/g,(m,l,c)=>{bl.push({l,c,done:m.endsWith('```')});return`\n\u0000${bl.length-1}\u0000\n`});
 const L=src.split('\n');let out='',i=0,para=[];const flush=()=>{if(para.length){out+=`<p>${para.map(x=>inline(x,n)).join('<br>')}</p>`;para=[]}};
 while(i<L.length){const ln=L[i];let m;
  if(m=ln.match(/^\u0002(\d+)\u0002$/)){flush();out+=fileCard(fl[+m[1]],msg);i++;continue}
  if(m=ln.match(/^\u0000(\d+)\u0000$/)){flush();out+=codeBlock(bl[+m[1]]);i++;continue}
  if(!ln.trim()){flush();i++;continue}
  if(m=ln.match(/^(#{1,4})\s+(.*)$/)){flush();out+=`<div class="h h${m[1].length}">${inline(m[2],n)}</div>`;i++;continue}
  if(/^\s*([-*_])\1{2,}\s*$/.test(ln)){flush();out+='<hr>';i++;continue}
  if(/^\s*([-*•]|\d+[.)])\s+/.test(ln)){flush();const items=[];
   while(i<L.length){const mm=L[i].match(/^(\s*)([-*•]|\d+[.)])\s+(.*)$/);
    if(mm){items.push({ind:mm[1].replace(/\t/g,'  ').length,ord:/\d/.test(mm[2]),num:parseInt(mm[2],10),t:mm[3]});i++;continue}
    /* سطر فارغ بين عناصر القائمة لا يقطعها إن تبعه عنصر آخر */
    if(!L[i].trim()&&i+1<L.length&&/^\s*([-*•]|\d+[.)])\s+/.test(L[i+1])){i++;continue}
    /* سطر تابع لعنصر (مسافة بادئة) */
    if(L[i].trim()&&/^\s{2,}\S/.test(L[i])&&items.length&&!/^\u0000|^\s*\u0000/.test(L[i])){items[items.length-1].t+=' '+L[i].trim();i++;continue}
    break}
   const rl=(k,ind)=>{let h='',first=items[k];const ord=first.ord,tag=ord?'ol':'ul';
    while(k<items.length&&items[k].ind>=ind){const it=items[k];if(it.ind>ind){const r=rl(k,it.ind);h+=r.h;k=r.k;continue}
     let sub='';k++;if(k<items.length&&items[k].ind>ind){const r=rl(k,items[k].ind);sub=r.h;k=r.k}
     h+=`<li>${inline(it.t,n)}${sub}</li>`;if(k<items.length&&items[k].ind===ind&&items[k].ord!==ord)break}
    return{h:`<${tag}${ord&&first.num>1?` start="${first.num}"`:''}>${h}</${tag}>`,k}};
   let k=0;while(k<items.length){const r=rl(k,items[k].ind);out+=r.h;k=r.k>k?r.k:k+1}
   continue}
  if(/^>\s?/.test(ln)){flush();let q=[];while(i<L.length&&/^>\s?/.test(L[i])){q.push(L[i].replace(/^>\s?/,''));i++}out+=`<blockquote>${q.map(x=>inline(x,n)).join('<br>')}</blockquote>`;continue}
  if(/^\s*\|.*\|\s*$/.test(ln)&&/^\s*\|?[\s:|-]+\|?\s*$/.test(L[i+1]||'')&&(L[i+1]||'').includes('-')){flush();
   const row=r=>r.trim().replace(/^\||\|$/g,'').split('|').map(c=>c.trim());const hd=row(ln);i+=2;let rows='';
   while(i<L.length&&/^\s*\|.*\|\s*$/.test(L[i])){rows+=`<tr>${row(L[i]).map(c=>`<td>${inline(c,n)}</td>`).join('')}</tr>`;i++}
   out+=`<table><thead><tr>${hd.map(c=>`<th>${inline(c,n)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table>`;continue}
  para.push(ln);i++}
 flush();return out}
