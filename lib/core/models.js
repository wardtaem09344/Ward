// قائمة النماذج، توحيد صيغ الأدوات بين النماذج، وتحليل جولة الرد parseRound
// جزء من core.js (انظر core.js لخريطة الأجزاء). لا حالة عامة مشتركة بين الأجزاء إلا عبر الاستيراد.
const crypto = require('crypto');

const uuidv7 = () => crypto.randomUUID();

const MODELS=[
 {key:'zephyr',id:'google/gemini-2.5-flash-lite',label:'Zephyr'},{key:'deepseek',id:'deepseek/deepseek-chat',label:'DeepSeek'},{key:'gemini',id:'google/gemini-2.5-flash-lite',label:'Gemini'},
 {key:'qwen',id:'qwen/qwen3-32b',label:'Qwen'},{key:'qwen-coder',id:'qwen/qwen-coder-32b',label:'Qwen Coder'},
 {key:'grok',id:'grok/grok-4-fast',label:'Grok'},{key:'gpt-5',id:'openai/gpt-5-mini',label:'GPT'},
 {key:'claude',id:'anthropic/claude-3.5-sonnet',label:'Claude'}];
const MB=Object.fromEntries(MODELS.map(m=>[m.key,m]));
const MINFO={zephyr:{dom:'',c:'#2dd4bf',skill:'سريع وخفيف · محادثة وبحث وتفكير'},deepseek:{dom:'deepseek.com',c:'#4d6bfe',skill:'استدلال وتحليل ومنطق عام'},gemini:{dom:'gemini.google.com',c:'#4285f4',skill:'سريع، تلخيص وفهم سياق طويل'},
 qwen:{dom:'qwen.ai',c:'#615ced',skill:'متعدد اللغات، تحليل وكتابة'},'qwen-coder':{dom:'qwen.ai',c:'#7c5cff',skill:'برمجة: كتابة الأكواد وتصحيحها'},
 grok:{dom:'grok.com',c:'#80858c',skill:'أحداث حديثة وأسلوب مباشر'},'gpt-5':{dom:'chatgpt.com',c:'#10a37f',skill:'عام قوي، تخطيط وكتابة'},claude:{dom:'claude.ai',c:'#d97757',skill:'كتابة وتحليل دقيق ومراجعة'}};
const TOOLRE=/<\/(?:search|read|consult)>/;
/* ═══ توحيد صيغ الأدوات: النماذج المختلفة تكتب الأدوات بصيغ مختلفة (وسوم بديلة أو JSON مثل tool_call)؛ نحوّلها كلها إلى الوسوم القياسية ═══ */
const TAGALIAS=[[/<(\/?)(?:bash|shell|terminal|execute|exec|cmd|sh|run_command|run-command|command)>/gi,'<$1run>'],[/<(\/?)(?:browser|navigate|web_browse|browse_web|open_browser|web-browse)>/gi,'<$1browse>'],[/<(\/?)(?:web_search|websearch|search_web|web-search|google)>/gi,'<$1search>'],[/<(\/?)(?:read_pages|read_results|open_results)>/gi,'<$1read>']];
const argOf=(a,...ks)=>{for(const k of ks)if(a&&a[k]!=null&&a[k]!=='')return a[k];return ''};
function toolToTag(name,a){name=String(name||'').toLowerCase().replace(/[^a-z]/g,'');a=a&&typeof a==='object'?a:{};
 if(/^(fetch|webfetch|fetchurl|httpget|geturl|readurl)$/.test(name)){const u=argOf(a,'url','link','uri');return /^https?:\/\//i.test(u)?`<read>${u}</read>`:''}
 if(/^(generateimage|genimage|image|createimage|imagegeneration|texttoimage)$/.test(name)){const q=argOf(a,'prompt','description','text');return q?`<image>${q}</image>`:''}
 if(/^(screenshot|takescreenshot|shot)$/.test(name)){const n=argOf(a,'file','path','name','url');return n?(/^https?:/i.test(n)?`<screenshot url="${n}"/>`:`<screenshot file="${n}"/>`):''}
 if(/^(websearch|search|searchweb|google|browsersearch|websearchtool)$/.test(name)){const q=argOf(a,'query','q','text','keywords','search');return q?`<search>${q}</search>`:''}
 if(/^(readpages|read|readurl|readresults|readweb)$/.test(name)){const n=argOf(a,'numbers','nums','ids','indexes','pages','results','n');const L=[].concat(n).join(',');return L?`<read>${L}</read>`:''}
 if(/^(run|bash|shell|terminal|execute|executecommand|exec|command|runcommand|runshell|runbash|runterminal)$/.test(name)){const c=argOf(a,'command','cmd','code','script','input');return c?`<run>${c}</run>`:''}
 if(/^(browse|browser|navigate|goto|openbrowser|openurl|webbrowse|browseweb)$/.test(name)){let st=argOf(a,'steps','actions');if(Array.isArray(st))st=st.join('\n');const u=argOf(a,'url','link');const body=st||(u?'goto '+u:'');return body?`<browse>\n${body}\n</browse>`:''}
 if(/^(createfile|writefile|write|file|savefile|newfile)$/.test(name)){const n=argOf(a,'path','name','file_path','filename','file');return n?`<file name="${n}">\n${argOf(a,'content','text','data')}\n</file>`:''}
 if(/^(editfile|strreplace|replace|edit|strreplaceeditor|updatefile)$/.test(name)){const n=argOf(a,'path','name','file_path','filename','file');const o=argOf(a,'old_str','old','old_string','search');const w=argOf(a,'new_str','new','new_string','replace');return n&&o?`<edit file="${n}"><old>${o}</old><new>${w}</new></edit>`:''}
 if(/^(view|readfile|cat|openfile|viewfile)$/.test(name)){const n=argOf(a,'path','name','file_path','filename','file');return n?`<view file="${n}"${a.from?` from="${a.from}"`:''}${a.to?` to="${a.to}"`:''}/>`:''}
 return ''}
/* ═══ صيغة DSML الأصلية لبعض النماذج (‎<｜DSML｜invoke name="file"> + ‎<｜DSML｜parameter name="…">): تُحوَّل إلى وسوم الوكيل القياسية، وتعمل أثناء البث (ملف ناقص يظهر كملف يُكتب لا كنص في الشات) ═══ */
const DSMLTAG=/<[\s｜|]*(\/?)[\s｜|]*DSML[\s｜|]*([A-Za-z_]+)([^<>]*?)[\s｜|]*>/g;
const attrOf=(s,k)=>{const m=new RegExp('\\b'+k+'\\s*=\\s*"([^"]*)"').exec(s||'');return m?m[1]:''};
function dslArgsToTag(name,args,done){
 const nm=String(name||'').toLowerCase().replace(/[^a-z]/g,'');
 if(nm==='append'){const n=argOf(args,'path','name','file_path','filename','file');return n?`<append file="${n}">\n${argOf(args,'content','text','data')}${done?'\n</append>':''}`:''}
 if(nm==='image'||nm==='generate_image'||nm==='gen_image'){const n=argOf(args,'prompt','description','text');if(!done)return'';return n?`<image>${n}</image>`:''}
 if(nm==='screenshot'||nm==='shot'){const n=argOf(args,'file','path','name');if(!done)return'';return n?`<screenshot file="${n}"${args.width?` width="${args.width}"`:''}${args.height?` height="${args.height}"`:''}/>`:''}
 if(!done&&/^(createfile|writefile|write|file|savefile|newfile)$/.test(nm)){const n=argOf(args,'path','name','file_path','filename','file');return n?`<file name="${n}">\n${argOf(args,'content','text','data')}`:''}
 return done?toolToTag(name,args):''}
function dsmlTools(t){
 if(!/DSML/.test(t))return t;
 let out='',last=0,m,inv=null,par=null;
 const clean=v=>String(v).replace(/^\r?\n/,'').replace(/\r?\n$/,'');
 const finish=done=>{if(!inv)return;if(par){inv.args[par.k]=par.v;par=null}
  if(inv.loose&&!Object.keys(inv.args).some(k=>/^(content|text|data|command|cmd|code|script)$/.test(k)))inv.args.content=clean(inv.loose);
  out+=dslArgsToTag(inv.name,inv.args,done);inv=null};
 DSMLTAG.lastIndex=0;
 while((m=DSMLTAG.exec(t))){
  const text=t.slice(last,m.index);last=m.index+m[0].length;
  const close=m[1]==='/',kind=m[2].toLowerCase(),attrs=m[3];
  if(inv){if(par)par.v+=text;else{const lm=/^\s*<?\s*(?:name|path|file)\s*=\s*"([^"]+)"\s*>?/.exec(text);if(lm&&!inv.args.name&&!inv.loose){inv.args.name=lm[1];inv.loose=text.slice(lm[0].length)}else inv.loose=(inv.loose||'')+text}}
  else out+=text;
  if(kind==='invoke'){if(close)finish(true);else{finish(true);inv={name:attrOf(attrs,'name'),args:{},loose:''}}}
  else if(kind==='parameter'){if(inv){if(close){if(par){inv.args[par.k]=clean(par.v);par=null}}else{if(par)inv.args[par.k]=clean(par.v);par={k:attrOf(attrs,'name'),v:''}}}}
  /* function_calls / tool_calls: غلاف يُحذف */
 }
 const tail=t.slice(last);
 if(inv){if(par)par.v+=tail;else{const lm=!inv.loose&&!inv.args.name?/^\s*<?\s*(?:name|path|file)\s*=\s*"([^"]+)"\s*>?/.exec(tail):null;if(lm){inv.args.name=lm[1];inv.loose=tail.slice(lm[0].length)}else inv.loose=(inv.loose||'')+tail}
  if(par){inv.args[par.k]=par.v;par=null}
  if(inv.loose&&!Object.keys(inv.args).some(k=>/^(content|text|data|command|cmd|code|script)$/.test(k)))inv.args.content=inv.loose.replace(/^\r?\n/,'');
  out+=dslArgsToTag(inv.name,inv.args,false);inv=null}
 else out+=tail;
 return out.replace(/<[\s｜|]*\/?[\s｜|]*DSML[^<>]*>?/g,'')}
const TOOLPROT=/<(file|append|edit|patch|think)\b[\s\S]*?(?:<\/\1>|$)|```[\s\S]*?(?:```|$)/g;
/* بقايا صيغة الرقعة خارج كتلة <patch> (علامات Begin/End أو <patch/> فارغة) تظهر للمستخدم نصًا مشوّهًا: تُحذف */
function stripStray(t){if(!t||(t.indexOf('Patch')<0&&t.indexOf('<patch')<0))return t;
 return t.replace(/(<patch>[\s\S]*?(?:<\/patch>|(?![\s\S])))|<patch\s*\/>|<patch>\s*<\/patch>|^[ \t]*\*{3}[ \t]*(?:Begin|End)[ \t]*Patch[ \t*]*$|^[ \t*]*(?:Begin|End)[ \t]*Patch[ \t]*\*{3}[ \t]*$/gm,(m,blk)=>blk||'')}
/* صيغ أصلية أخرى لاستدعاء الأدوات: رموز DeepSeek الخاصة، <invoke> بلا DSML، <function=اسم>، وكتل ```tool_call */
const KNOWN='run|bash|shell|terminal|execute_command|run_command|web_search|search|read|read_file|fetch|web_fetch|browse|browser|file|create_file|write_file|write|edit|edit_file|str_replace|append|view|view_file|image|generate_image|screenshot';
const jsonCall=(name,body)=>{try{const j=JSON.parse(String(body).trim());const o=Array.isArray(j)?j[0]:j;const nm=name||o.name||o.tool||o.tool_name||(o.function&&o.function.name);let ar=name?(o.arguments||o.parameters||o):(o.arguments||o.args||o.parameters||o.input||(o.function&&o.function.arguments)||{});if(typeof ar==='string')ar=JSON.parse(ar);return toolToTag(nm,ar)}catch{return ''}};
const outsideProt=(t,re)=>t.replace(TOOLPROT,'').search(re)>=0;
function nativeTools(t){
 if(t.indexOf('tool▁call')>=0){
  t=t.replace(/<[｜|]tool▁call▁begin[｜|]>\s*(?:function\s*<[｜|]tool▁sep[｜|]>)?\s*([\w.-]+)\s*(?:<[｜|]tool▁sep[｜|]>)?\s*(?:```(?:json)?)?\s*(\{[\s\S]*?\})\s*(?:```)?\s*<[｜|]tool▁call▁end[｜|]>/g,(m,n,b)=>jsonCall(n,b)||m)
   .replace(/<[｜|]tool▁(?:calls▁begin|calls▁end|outputs▁begin|outputs▁end)[｜|]>/g,'')}
 const inv=new RegExp('<invoke\\s+name="(?:'+KNOWN+')"\\s*>');
 if(t.indexOf('<invoke')>=0&&outsideProt(t,inv))t=dsmlTools(t.replace(/<(\/?)(invoke|parameter|function_calls|tool_calls)\b/g,'<$1｜DSML｜$2'));
 if(t.indexOf('<function')>=0&&outsideProt(t,new RegExp('<function(?:=|\\s+name=")(?:'+KNOWN+')\\b')))
  t=t.replace(new RegExp('<function(?:=|\\s+name=")('+KNOWN+')"?\\s*>\\s*(\\{[\\s\\S]*?\\})\\s*</function>','g'),(m,n,b)=>jsonCall(n,b)||m);
 if(t.indexOf('```tool')>=0||t.indexOf('```function_call')>=0)t=t.replace(/```(?:tool_call|tool_code|tool_use|tool|function_call)[ \t]*\r?\n(\s*[[{][\s\S]*?)\r?\n```/g,(m,b)=>jsonCall('',b)||m);
 return t}
function normTools(t){return stripStray(normTools0(t))}
function normTools0(t){if(!t||(t.indexOf('<')<0&&t.indexOf('```tool')<0&&t.indexOf('```function')<0))return t;
 t=nativeTools(t);
 if(t.indexOf('DSML')>=0)t=dsmlTools(t);
 const fix=seg=>{
  seg=seg.replace(/<(tool_call|function_call|tool_use|toolcall)>\s*([\s\S]*?)\s*<\/\1>/gi,(m,tag,body)=>{try{const j=JSON.parse(body);const o=Array.isArray(j)?j[0]:j;const nm=o.name||o.tool||o.function&&o.function.name||o.tool_name;let ar=o.arguments||o.args||o.parameters||o.input||(o.function&&o.function.arguments)||{};if(typeof ar==='string'){try{ar=JSON.parse(ar)}catch{ar={}}}const r=toolToTag(nm,ar);return r||m}catch{return m}});
  for(const [re,to] of TAGALIAS)seg=seg.replace(re,to);
  return seg};
 let out='',last=0,m;TOOLPROT.lastIndex=0;
 while((m=TOOLPROT.exec(t))){if(m[0]==='')break;out+=fix(t.slice(last,m.index))+m[0];last=m.index+m[0].length}
 return out+fix(t.slice(last))}
/* النموذج ادّعى أنه لا يملك أداة (وهي متاحة) */
const NOTOOLRE=/(?:لا\s*(?:أستطيع|يمكنني|أقدر|أملك|أمتلك)[^.\n؟!]{0,50}(?:تصفح|فتح\s*(?:موقع|متصفح|صفحة|رابط)|الوصول\s*(?:إلى|الى|ل)\s*(?:الإنترنت|الانترنت|الويب|الموقع|الملفات)|تنفيذ\s*(?:أوامر|الأوامر|كود|الكود)|البحث\s*(?:في|على)\s*(?:الإنترنت|الانترنت|الويب)|تشغيل)|(?:ليس|لا)\s*(?:لدي|عندي)\s*(?:أدوات|أداة|متصفح|وصول)|\b(?:I\s*(?:can['’]?t|cannot|don['’]?t have|am unable to|do not have)[^.\n]{0,60}(?:browse|access the (?:internet|web)|execute|run (?:commands|code)|search the web|open (?:a )?(?:website|url)))\b)/i;

function parseRound(t){
 const thinks=[];let rest=t;
 rest=rest.replace(/<think>([\s\S]*?)<\/think>/g,(m,x)=>{thinks.push({text:x.trim(),open:false});return''});
 const oi=rest.indexOf('<think>');if(oi>=0){thinks.push({text:rest.slice(oi+7).trim(),open:true});rest=rest.slice(0,oi)}
 let search=null,read=null,consult=null,m;
 if(m=rest.match(/<consult\s+model="([^"]+)"\s*>([\s\S]*?)<\/consult>/)){consult={key:m[1].trim(),q:m[2].trim()};rest=rest.replace(m[0],'')}
 if(m=rest.match(/<search>([\s\S]*?)<\/search>/)){search=m[1].trim();rest=rest.replace(m[0],'')}
 let urls=[];
 if(m=rest.match(/<read>([\s\S]*?)<\/read>/)){urls=m[1].match(/https?:\/\/[^\s<>"'،,]+/g)||[];read=urls.length?[]:m[1].split(/[^\d]+/).map(Number).filter(n=>n>0);rest=rest.replace(m[0],'')}
 const pi=rest.search(/<(?:search|read)>|<consult[\s>]/);if(pi>=0)rest=rest.slice(0,pi);
 rest=rest.replace(/<\/?[a-z]*$/i,'').replace(/<\/?(?:search|read|think|consult)>/g,'');
 return{thinks,search,read,urls:urls.slice(0,3),consult,answer:rest.trim()}}

module.exports = { MB, MINFO, MODELS, NOTOOLRE, TOOLRE, normTools, dsmlTools, parseRound, uuidv7 };
