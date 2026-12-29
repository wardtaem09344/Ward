'use strict';
/* حلقة الوكيل: يقرر النموذج ما يفعله
   ملف عادي (ليس وحدة): تتشارك الملفات النطاق العام بترتيب التحميل في index.html. */
/* ═══════════════ الوكيل: النموذج هو من يقرر التفكير والبحث والقراءة ═══════════════ */
const TOOLRE=/<\/(?:search|read|consult)>/;
/* النموذج ادّعى أنه لا يملك أداة (وهي متاحة) — نفس نمط الخادم */
const NOTOOLRE=/(?:لا\s*(?:أستطيع|يمكنني|أقدر|أملك|أمتلك)[^.\n؟!]{0,50}(?:تصفح|فتح\s*(?:موقع|متصفح|صفحة|رابط)|الوصول\s*(?:إلى|الى|ل)\s*(?:الإنترنت|الانترنت|الويب|الموقع|الملفات)|تنفيذ\s*(?:أوامر|الأوامر|كود|الكود)|البحث\s*(?:في|على)\s*(?:الإنترنت|الانترنت|الويب)|تشغيل)|(?:ليس|لا)\s*(?:لدي|عندي)\s*(?:أدوات|أداة|متصفح|وصول)|\b(?:I\s*(?:can['’]?t|cannot|don['’]?t have|am unable to|do not have)[^.\n]{0,60}(?:browse|access the (?:internet|web)|execute|run (?:commands|code)|search the web|open (?:a )?(?:website|url)))\b)/i;
function parseRound(t){
 const thinks=[];let rest=t;
 rest=rest.replace(/<think>([\s\S]*?)<\/think>/g,(m,x)=>{thinks.push({text:x.trim(),open:false});return''});
 const oi=rest.indexOf('<think>');if(oi>=0){thinks.push({text:rest.slice(oi+7).trim(),open:true});rest=rest.slice(0,oi)}
 let search=null,read=null,consult=null,m;
 if(m=rest.match(/<consult\s+model="([^"]+)"\s*>([\s\S]*?)<\/consult>/)){consult={key:m[1].trim(),q:m[2].trim()};rest=rest.replace(m[0],'')}
 if(m=rest.match(/<search>([\s\S]*?)<\/search>/)){search=m[1].trim();rest=rest.replace(m[0],'')}
 if(m=rest.match(/<read>([\s\S]*?)<\/read>/)){read=m[1].split(/[^\d]+/).map(Number).filter(n=>n>0);rest=rest.replace(m[0],'')}
 const pi=rest.search(/<(?:search|read)>|<consult[\s>]/);if(pi>=0)rest=rest.slice(0,pi);
 rest=rest.replace(/<\/?[a-z]*$/i,'').replace(/<\/?(?:search|read|think|consult)>/g,'');
 return{thinks,search,read,consult,answer:rest.trim()}}

const FILE_RULES="قواعد الملفات والعمل الوكيلي (يعرضها التطبيق كصفوف عمل وبطاقات ملفات): أنت تعمل كوكيل مهندس يخطط وينفّذ ويفحص ويصحح بنفسه، خطوة بخطوة، بأعلى جودة ودقة تتطلبها المهمة (المهام البسيطة تبقى بسيطة وسريعة؛ والمهام الكبيرة اكتبها كاملة غنية بالتفاصيل دون اختصار ولا نقاط ناقصة ولا «…»).\nقبل كل خطوة اكتب جملة قصيرة جدًا (سطر واحد) تصف ما ستفعله الآن (مثل: إضافة قوس علوي للسيارة)، ثم نفّذ العملية. وبعد أن تنتهي من قسم أو ملف اكتب سطرًا يقول ما أنجزته وما ستفعله بعده. لا تكتب أوامر شِل ولا تنفيذ أوامر؛ أدواتك هي الوسوم التالية فقط:\n• إنشاء ملف: <file name=\"اسم.امتداد\">المحتوى حرفيًا دون ``` <\/file> (صفحة الويب ملف HTML واحد فيه CSS وJS يعمل مباشرة).\n• ملف كبير جدًا (أكثر من نحو 300 سطر) أو مشروع من عدة ملفات: قسّمه على خطوات؛ أنشئ الجزء الأول بـ <file> ثم أكمل بقية الأجزاء بـ <append file=\"الاسم\">الجزء التالي حرفيًا<\/append> (كل جزء في خطوة)، أو أنشئ كل ملف منفصلًا. إن انقطع ردك في منتصف ملف فتابع فورًا من حيث توقفت بـ <append>.\n• تعديل: لا تعد كتابة الملف؛ اكتب <edit file=\"الاسم\"><old>مقطع منسوخ حرفيًا من الملف وفريد<\/old><new>البديل<\/new><\/edit> (ويمكن تكرار زوج old/new لعدة مواضع). لا تعد الملف كاملًا إلا إذا شمل التغيير معظمه.\n• قراءة جزء من ملف: <view file=\"الاسم\" from=\"1\" to=\"200\"/> (يصلك النص بأرقام الأسطر). اقرأ قبل أن تعدّل أي ملف طويل لم يصلك كاملًا.\nبعد كل خطوة يعيد لك النظام النتيجة (نجاح أو فشل، عدد الأسطر، فحص الصياغة الآلي، ومحتوى الملف أو المقطع المتغيّر) وعندها تقرر بنفسك: فحص وتصحيح، أو ملف إضافي، أو الانتهاء. افحص عملك فعليًا (أسماء المتغيرات، الأزرار والوظائف الناقصة، تطابق الطلب) ولا تنهِ قبل أن يكتمل. المقتطفات القصيرة (أقل من 15 سطرًا) تبقى داخل ```. عندما تنتهي اكتب ردًا نهائيًا من سطر إلى 3 أسطر دون إعادة الملف.';";
const CODE_RULES='قواعد البرمجة: اكتب كودًا كاملًا قابلًا للتشغيل مباشرة (لا مقتطفات ناقصة ولا «...»)؛ في طلبات المواقع والصفحات اكتب ملف HTML واحدًا فيه CSS وJavaScript. ضع الأجزاء القصيرة من الكود داخل ``` مع اسم اللغة، أما الملفات الكاملة فبوسم <file> كما في قواعد الملفات. تحقق ذهنيًا من الصياغة وأسماء المتغيرات والحالات الحدّية قبل الإرسال، ولا تستخدم مكتبات أو دوال غير موجودة. اشرح بإيجاز (3 إلى 5 أسطر) بعد الكود دون إطالة.';
/* مستوى التفكير: يحدد طول وعمق كتلة <think> فعليًا (إيقاف = بلا تفكير إطلاقًا، ثم خفيف جدًا ... أقصى = تفكير هائل) */
const THINK_LV={
 low:{n:'جملة أو جملتان قصيرتان فقط (أقل من 20 كلمة إجمالًا)',h:'تفكير خفيف جدًا جدًا: لا تحلل ولا تقارن، فقط ما ستفعله الآن.',after:'بعد كل نتيجة أداة: سطر واحد على الأكثر.'},
 mid:{n:'من 4 إلى 6 أسطر',h:'افهم الطلب بدقة ثم ضع خطة قصيرة وقرّر.',after:'بعد كل نتيجة أداة: سطران أو ثلاثة تقيّم فيها ما وصلك.'},
 high:{n:'من 12 إلى 20 سطرًا',h:'حلّل الطلب والمتطلبات الضمنية، فكّر في بديلين على الأقل واختر أحدهما مع السبب، وتوقّع ما قد يفشل قبل التنفيذ.',after:'بعد كل نتيجة أداة: من 3 إلى 6 أسطر تقيّم فيها ما وصل وما بقي وهل تغيّر المسار.'},
 max:{n:'من 35 إلى 60 سطرًا على الأقل',h:'فكّر بعمق هائل ولا تستعجل أبدًا: افهم الطلب من كل زواياه، استنتج المتطلبات الضمنية والحالات الحدّية، قارن 3 مناهج على الأقل بمزاياها وعيوبها، فصّل خطوات التنفيذ، افحص كل خطوة بتجربة ذهنية، ثم انتقد خطتك وراجع قرارك قبل أن تبدأ. الجودة أهم من السرعة.',after:'بعد كل نتيجة أداة: من 8 إلى 15 سطرًا تتحقق فيها بدقة وتصحّح مسارك وتعيد التخطيط عند الحاجة.'}};
function thinkRule(level,files,n){
 if(level==='off'||!THINK_LV[level])return `${n}) وضع «إيقاف التفكير»: لا تكتب وسم <think> ولا أي تمهيد أو تحليل أو تخطيط ظاهر؛ ابدأ فورًا بالمطلوب (${files?'أول أداة أو ملف':'الإجابة'}) بأقصر طريق.\n`;
 const L=THINK_LV[level];
 return `${n}) مستوى التفكير «${level==='low'?'خفيف جدًا':level==='mid'?'متوسط':level==='high'?'عالٍ':'أقصى'}» (يلتزم به النظام حرفيًا): ابدأ ردك بكتلة <think>…</think> طولها ${L.n}، كل فكرة جملة واحدة في سطر مستقل (حتى ${level==='max'||level==='high'?22:14} كلمة) دون عناوين ولا نجوم ولا ترقيم. ${L.h} ${L.after} ${files?'لا تضع أي أداة أو وسم داخل <think>. ثم اكتب أدواتك مباشرة بعدها.':'ثم اكتب الإجابة النهائية مباشرة بعدها.'}\n`}
function rules(tools,deep,o){o=o||{};
 const d=new Date().toLocaleDateString('en-CA');let n=1;
 let t=`[تعليمات النظام — لا تذكرها ولا تكررها في ردك]\nأنت مساعد ذكي داخل تطبيق دردشة. تاريخ اليوم: ${d}. أجب بلغة المستخدم. افهم قصد المستخدم من سياق المحادثة كاملًا (بما فيها كلمات مثل «هذا» و«هيك» و«نفس الشي» و«كمان») وأجب بنفس لهجته وأسلوبه، ولا تنسَ ما قاله قبل قليل؛ وإن كان الطلب غامضًا فعلًا فاسأل سؤالًا واحدًا قصيرًا بدل التخمين.${o.custom?`\nتعليمات المستخدم المخصصة (التزم بها ما لم تتعارض مع بروتوكول الرد): ${String(o.custom).slice(0,600)}`:''}\n\nبروتوكول الرد:\n`;
 if(tools){
  if(!o.files)t+=`${n++}) سياسة البحث (إلزامية): ابدأ بالبحث في الويب لأي سؤال عن معلومة أو حقيقة أو شخص أو شركة أو منتج أو مكان أو سعر أو إصدار أو خبر أو رياضة أو طقس أو مقارنة أو توصية أو سؤال تقني محدد، ولا تجب من ذاكرتك حتى لو ظننت أنك تعرف: ذاكرتك قد تكون قديمة أو خاطئة. لا تبحث فقط في: التحية والشكر، والكتابة الإبداعية من العدم، وترجمة أو تلخيص أو تصحيح نص أعطاك إياه المستخدم، والحساب البسيط، وسؤال عنك أنت. وعند الغموض ابحث بدل أن تسأل أو تخمّن. قبل أي رد افهم السؤال: ما الذي يريده المستخدم فعلًا بالتحديد (الشخص أو الشيء أو الزمن أو المكان)؟ وأجب عن ذلك بالضبط لا عن سؤال قريب منه، ثم دقّق أن إجابتك تغطي كل أجزاء سؤاله.\n`;
  t+=`${n++}) إن احتجت معلومات حديثة أو غير مؤكدة، اطلب بحثًا بهذا الشكل فقط: <search>عبارة البحث</search> ثم توقف فورًا ولا تكتب شيئًا قبله أو بعده. اكتب عبارة بحث قصيرة بكلماتك أنت (كلمات مفتاحية ومصطلحات دقيقة)، ولا تنسخ صياغة المستخدم ولا تعدها بتغيير بسيط. للأخبار والأحداث العالمية اكتب العبارة بالإنجليزية غالبًا.\n`;
  t+=`${n++}) ستصلك النتائج مرقّمة [1] [2]... وإن احتجت تفاصيل صفحة اطلب: <read>1,3</read> ثم توقف فورًا (حتى ${deep?5:3} صفحات). ويمكنك البحث مجددًا بعبارة مختلفة إن لم تكفِ النتائج.\n`;
  if(deep)t+=`${n++}) وضع التفكير العميق مع البحث (مفعّل الآن): فكّر وابحث واقرأ المواقع والمجلات والصفحات كما تراه مناسبًا للمهمة، بالقدر الذي تحتاجه أنت لا أكثر؛ لا يلزمك عدد معيّن من عمليات البحث أو القراءة، ولا تعد البحث إلا إذا نقصتك معلومة. عمّق الإجابة وقارن بين المصادر، وعندما تكتمل صورتك اكتب الإجابة المفصّلة.\n`;
 }
 if(!tools&&!o.canSearch)t+=`${n++}) ملاحظة عن قدراتك: هذا التطبيق يوفّر بحثًا حقيقيًا في الويب وقراءة للصفحات، لكنه مُطفأ الآن من إعدادات المستخدم. لا تقل أبدًا إنك لا تملك بحثًا أو وصولًا للإنترنت؛ إن احتاج الطلب معلومات حديثة فأجب بما تعرفه مع التنبيه إلى أنها قد تكون قديمة، واذكر بجملة قصيرة أن بإمكانه تفعيل «البحث في الويب» من زر (+).\n`;
 if(o.consult)t+=`${n++}) ${o.consult}\n`;
 if(o.inline)t+=thinkRule(o.level&&o.level!=='off'?o.level:'high',!!o.files,n++);
 else if(o.level==='off')t+=thinkRule('off',!!o.files,n++);
 t+=`${n}) عندما تكتمل معلوماتك اكتب الإجابة النهائية مباشرة بتنسيق ماركداون واضح${(tools||o.cite)?'، واستشهد بالمصادر بأرقامها مثل [1] بعد الجمل التي تعتمد عليها، ولا تذكر مصدرًا لم تستلمه':''}.${o.inline?'':' لا تكتب وسم <think> ولا أي تفكير ظاهر.'}\nلا تخترع نتائج بحث، ولا تكتب وسوم <search> أو <read> داخل الإجابة النهائية.${o.code?'\n'+CODE_RULES:''}${o.files?'\n'+FILE_RULES:''}\n[نهاية التعليمات]\n\n`;
 return t}
const userPrompt=m=>{let t=m.text||'';(m.files||[]).forEach(f=>{if(f.img){t+=f.desc?`\n\n[صورة مرفقة من المستخدم: ${f.name} — لا ترى الصورة مباشرة، لكن نظام رؤية حلّلها لك. هذا وصفها وما فيها من نصوص، فاعتمد عليه كأنك ترى الصورة وأجب عن سؤال المستخدم بناءً عليه:\n${String(f.desc).slice(0,4000)}]`:`\n\n[صورة مرفقة: ${f.name} — تعذّر تحليلها آليًا؛ اطلب من المستخدم وصف ما فيها نصًا]`;return}t+=`\n\n[ملف مرفق: ${f.name}]\n\`\`\`\n${f.content}\n\`\`\``});return t.trim()};
const finalText=m=>[(m&&m.pre)||'',(m&&m.answer)||'',...((m&&m.afiles)||[]).filter(f=>f.sent).map(f=>'[ملف: '+f.name+']')].filter(Boolean).join('\n\n').replace(/⟦F:([^⟧]+)⟧/g,(x,id)=>{const f=((m&&m.afiles)||[]).find(z=>z.id===id);return f?`[ملف: ${f.name}]`:''});
function histText(convo,upto){
 const hn=S.historyN===4?10:Math.max(0,Math.min(24,+S.historyN||0)),ms=convo.messages.slice(0,upto).filter(m=>m.role==='user'||finalText(m)).slice(-hn);let budget=24000;const out=[];
 for(let i=ms.length-1;i>=0;i--){const m=ms[i],near=ms.length-1-i<3,t=(m.role==='user'?(m.text||''):finalText(m)).slice(0,Math.min(budget,near?4000:900));budget-=t.length;if(t)out.unshift((m.role==='user'?'المستخدم':'المساعد')+': '+t);if(budget<=0)break}
 return out.join('\n')}
const fmtSrc=(s,n)=>`[${n}] ${s.title} — ${s.host}${s.date?' — '+s.date:''}${s.snippet?'\n'+s.snippet.slice(0,400):''}`;

let rafId=0,lastUp=0,lastProg=Date.now(),lastSave=0,lastDur=0;
/* تحديث الواجهة بحد أقصى ~7 مرات في الثانية (يمنع التعليق مع الردود الطويلة) */
function flushSoon(){if(rafId)return;rafId=setTimeout(()=>{rafId=0;lastUp=Date.now();const t0=performance.now();if(cur)updateLive();lastDur=performance.now()-t0},Math.max(0,Math.min(1100,Math.max(140,lastDur*3.5))-(Date.now()-lastUp)))}
function schedule(){lastProg=Date.now();flushSoon()}

const FENCE='`'.repeat(3);
const STOPW=new Set('ما ماذا هل من في على إلى الى عن مع هذا هذه ذلك التي الذي كيف لماذا أين متى هو هي أن ان كان يكون لي لك لنا اكتب اعمل سوي ابحث قل أريد اريد بدي ممكن يمكن اشرح لي the a an of to in on for and or is are was be how what why with about please can you me my'.split(' '));
const kwOf=t=>{const w=(String(t||'').toLowerCase().match(/[\p{L}\p{N}]+/gu)||[]).filter(x=>x.length>2&&!STOPW.has(x));return[...new Set(w)].slice(0,5).join(' ')};
const isCodeTask=um=>{const t=String((um&&um.text)||'');
 return /```|\b(code|function|class|api|bug|json|sql|python|javascript|typescript|html|css|react|node|regex|script|django|flask|java|kotlin|swift|android|git|docker|compile|syntax)\b|كود|برمج|سكربت|دالة|دوال|موقع|صفحة ويب|تطبيق|خطأ برمجي|أصلح|اصلح/i.test(t)||((um&&um.files)||[]).some(f=>/\.(js|ts|tsx|jsx|py|html|css|java|kt|c|cpp|cs|go|rs|php|sql|sh|json)$/i.test((f&&f.name)||''))};
const isTrivial=um=>{const t=String((um&&um.text)||'').trim();return t.length<18&&!/[?؟]/.test(t)&&!isCodeTask(um)};
const normQ=x=>String(x||'').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu,' ').replace(/\s+/g,' ').trim();
const similarQ=(a,b)=>{if(!a||!b)return false;if(a===b)return true;const A=new Set(a.split(' ')),B=new Set(b.split(' '));let c=0;A.forEach(w=>{if(B.has(w))c++});const jac=c/(A.size+B.size-c);
 return jac>=.7||((a.includes(b)||b.includes(a))&&Math.min(a.length,b.length)>=12&&Math.min(a.length,b.length)/Math.max(a.length,b.length)>=.7)};
const anglesOf=t=>{const m=/زوايا البحث\s*[:：]?\s*([\s\S]*)$/.exec(t||'');if(!m)return[];
 return m[1].split('\n').map(l=>l.replace(/^[\s\-*•\d.)\u0660-\u0669]+/,'').replace(/^["«“]|["»”]$/g,'').trim()).filter(l=>l.length>=4&&l.length<=140).slice(0,4)};
const rankForRead=(src,k)=>{const cnt={};return src.map((s,i)=>({n:i+1,s,sc:(s.snippet?2:0)+(/OpenAlex|Crossref|DOAJ|Europe/i.test(s.prov||'')?1.5:0)+(/wikipedia/.test(s.host||'')?1:0)+(s.content?1:0)-i*0.01}))
 .sort((x,y)=>y.sc-x.sc).filter(x=>{const h=x.s.host||'';cnt[h]=(cnt[h]||0)+1;return cnt[h]<=2}).slice(0,k).map(x=>x.n)};
function ctxFrom(src,reads){
 const hosts=new Set(src.map(s=>s.host)).size;
 const L=src.slice(0,70).map((s,i)=>`[${i+1}] ${s.title} — ${s.host}${s.date?' ('+s.date+')':''}${s.snippet&&i<24?'\n    '+s.snippet.slice(0,220):''}`).join('\n');
 const R=reads.map(r=>`[${r.n}] ${r.title}\n${r.text}`).join('\n\n');
 return`\n[نتيجة البحث المعمّق — ${src.length} مصدرًا من ${hosts} موقعًا. اعتمد عليها واستشهد بأرقامها [n]]\n${L}\n\n[نصوص قُرئت فعليًا]\n${R}\n`}
function planLocal(um,cands,cap){
 const t=String((um&&um.text)||''),len=t.length,code=isCodeTask(um),
  hard=len>350||/حلل|قارن|مقارنة|بالتفصيل|خطوة|خطة|استراتيجية|تصميم|architecture|optimi[sz]|compare|analy[sz]e/i.test(t);
 let want=1+(code?1:0)+(S.smartSearch&&!isTrivial(um)?1:0)+(hard?1:0)+(len>900?1:0);want=Math.max(1,Math.min(cap,want));
 const pref=[S.model];if(code)pref.push('deepseek','claude');if(S.smartSearch)pref.push('gemini','grok','deepseek');if(hard)pref.push('claude','gpt-5','qwen');
 pref.push(S.model,'deepseek','gemini','qwen','claude','gpt-5','grok','qwen-coder');
 const keys=[];for(const k of pref){if(keys.length>=want)break;if(cands.some(c=>c.key===k)&&!keys.includes(k))keys.push(k)}
 if(!keys.length)keys.push((cands[0]||MB.deepseek).key);
 const writer=okH(S.model)?S.model:keys[keys.length-1];
 return{keys,writer,code}}
const THINK_CAP=22000;
/* التفكير العميق: النموذج الكاتب يفكّر بشكل طبيعي وحده، ويستعين بنماذج أخرى (وسم <consult>) فقط إن رأى أن المهمة تحتاج ذلك */
async function deepPrep(convo,um,sig,a,hb,o){
 const cands=MODELS.filter(x=>teamKeys().includes(x.key)&&okH(x.key));
 const writer=okH(S.model)?S.model:(cands[0]||MB.deepseek).key;
 return{inline:true,writer,team:'',ctx:''}}
const consultText=cur=>{const L=MODELS.filter(x=>x.key!==cur&&teamKeys().includes(x.key)&&okH(x.key)).map(x=>`${x.key} (${(MINFO[x.key]||{}).skill||x.label})`);
 return L.length?`يمكنك الاستعانة بنموذج آخر كمساعد تفكير متى رأيت أن المهمة صعبة وتحتاج رأيًا ثانيًا أو مراجعة أو اختصاصًا آخر (لا تستعن بأحد إن كانت المهمة بسيطة؛ ويمكنك الاستعانة بنموذج أو اثنين أو أكثر على مراحل): <consult model="المفتاح">سؤالك أو المطلوب منه بدقة</consult> ثم توقف فورًا ليصلك رأيه فأكمل. النماذج المتاحة: ${L.join('، ')}.`:''};
const fixPrompt=b=>`[تعليمات النظام — لا تذكرها]\nالكود التالي (${b.lang}) فيه خطأ صياغة: ${b.msg}\nأعد كتابة الكود كاملًا مصححًا فقط داخل كتلة ${FENCE}${b.lang} دون أي شرح، وحافظ على كل وظائفه.\n[نهاية التعليمات]\n\n${FENCE}${b.lang}\n${b.code}\n${FENCE}\nالكود المصحح:`;
function findBadCode(text){
 const re=/```([^\n`]*)\n([\s\S]*?)```/g;let m;
 while((m=re.exec(text))){const lang=(m[1]||'').trim().split(/\s/)[0].toLowerCase(),code=m[2];let src=[];
  if(/^(js|javascript|mjs)$/.test(lang))src=[code];
  else if(/^html?$/.test(lang)){const r=/<script(?![^>]*\bsrc\s*=)(?![^>]*type\s*=\s*["']?(?:application\/json|module|text\/template|importmap|text\/babel))[^>]*>([\s\S]*?)<\/script>/gi;let x;while((x=r.exec(code)))src.push(x[1])}
  for(const c of src){if(/^\s*(import|export)\s/m.test(c))continue;
   try{new Function('return (async()=>{'+c+'\n})')}catch(e){return{start:m.index,end:m.index+m[0].length,lang:lang||'js',code,msg:e.message}}}}
 return null}
const keysOf=(t,n=6)=>{const w=String(t||'').match(/[A-Za-z][A-Za-z0-9+\-]{1,}|\d[\d.,]*\s?(?:GWh|MW|GW|%|[A-Za-z]{1,4})?|[\u0600-\u06FF]{4,}/g)||[],seen=new Set(),en=[],ar=[];
 for(const x of w){const k=x.toLowerCase();if(seen.has(k)||STOPW.has(k))continue;seen.add(k);(/^[\u0600-\u06FF]/.test(x)?ar:en).push(x)}
 ar.sort((a,b)=>b.length-a.length);return[...en.slice(0,3),...ar.slice(0,Math.max(1,n-Math.min(3,en.length)))].slice(0,n)};
async function runTurnLocal(convo,um,retry=0){
 const idx=convo.messages.indexOf(um)+1;
 const a={role:'assistant',id:uuidv7(),status:'running',t0:Date.now(),items:[],afiles:[],sources:[],answer:'',live:null,thinkEnd:null,ui:{think:true},fb:0,agent:!!(MB[S.model]&&MB[S.model].agent)};
 convo.messages.splice(idx,0,a);convo.messages.length=idx+1;
 const run={ctl:new AbortController(),hid:false,resume:false,convo};runs.set(a.id,run);getWake();const sig=run.ctl.signal;updateSend();if(cur===convo)renderChat(true);
 lastProg=Date.now();
 try{
  S.deepThink=thinkLvl()!=='off';let nudgeNT=0,srchNudged=false;let tools=S.smartSearch,max=tools?(S.deepThink?14:10):1;const deepS=!!(S.deepThink&&tools),code=isCodeTask(um),fileMode=code||convo.messages.some(x=>x.afiles&&x.afiles.length)||/ملف|مستند|وثيقة|تقرير|صمم|file|document|\.(html|css|js|json|txt|md|csv|svg)\b/i.test(um.text||'');const fctx=filesCtx(convo,a);let scratch='',team='',opRounds=0,afterOps=false,held='',nCons=0,nSearch=0,nRead=0,rejects=0,researched=false,cited=false,inlineThink=false;
  const normQ=x=>String(x||'').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu,' ').replace(/\s+/g,' ').trim(),userQ=normQ(um.text),doneQ=new Set();
  const similarQ=(a,b)=>{if(!a||!b)return false;if(a===b)return true;const A=new Set(a.split(' ')),B=new Set(b.split(' '));let c=0;A.forEach(w=>{if(B.has(w))c++});const jac=c/(A.size+B.size-c);
   return jac>=.7||((a.includes(b)||b.includes(a))&&Math.min(a.length,b.length)>=12&&Math.min(a.length,b.length)/Math.max(a.length,b.length)>=.7)};
  const h=histText(convo,idx-1),hb=h?'سياق المحادثة:\n'+h+'\n\n':'';
  let ansKey=(code&&S.autoCodeOn===true&&MB['qwen-coder']&&health['qwen-coder']?.ok!==false)?'qwen-coder':S.model;
  let inlineIt=null;const inlineUpd=t=>{const tk=/<think>([\s\S]*?)(<\/think>|$)/.exec(t);if(tk&&inlineIt){inlineIt.text=tk[1].trim();if(tk[2]&&inlineIt.status==='running'){inlineIt.status='done';inlineIt.open=false;inlineIt.ms=Date.now()-inlineIt.t0}}};
  if(S.deepThink){
   const R=await deepPrep(convo,um,sig,a,hb,{code,deepS,tools});
   if(R.team)team=`\n[تفكير فريق النماذج — اعتمد عليه ولا تنسخه حرفيًا ولا تذكر أنه موجود]\n${R.team}\n`;
   if(R.ctx)scratch=R.ctx;
   if(R.writer)ansKey=R.writer;
   if(R.researched){researched=true;tools=false;max=1}
   if(R.inline){inlineThink=true;inlineIt={type:'think',text:'',open:true,status:'running',t0:Date.now(),id:uuidv7()};a.items.push(inlineIt);schedule()}}
  if(S.deepThink)max=Math.max(max,10);if(fileMode)max=Math.max(max,26);
  /* البحث بقرار النموذج فقط: يطلب <search> و <read> عند الحاجة وبالعمق الذي يراه مناسبًا (بلا إجبار عدد معين) */
  const chain=[...new Set([ansKey,S.model,'deepseek',...MODELS.map(m=>m.key)])].filter(k=>MB[k]&&(k===ansKey||okH(k)));let ci=0;
  const forceFinal=async()=>{
   const cleanScratch=scratch.replace(/<think>[\s\S]*?(?:<\/think>|$)/g,'').slice(-50000);
   const finalPrompt=rules(false,false,{code,cite:researched||cited,custom:S.custom})+hb+"المستخدم: "+userPrompt(um)+"\n"+team+cleanScratch+
    "\n[مرحلة الإنهاء] لم تصل إجابة نهائية في المحاولة السابقة. أجب الآن عن طلب المستخدم مباشرة وبشكل مكتمل. لا تكتب تفكيرًا أو وسوم <think>، ولا تطلب أدوات أو بحثًا. أخرج الإجابة النهائية فقط.\nالمساعد:";
   const candidates=[...new Set([ansKey,S.model,'deepseek',...chain])].filter(k=>MB[k]).slice(0,4);
   let last='لم ينتج أي نموذج نصًا نهائيًا';
   for(const k of candidates){
    if(sig.aborted)throw Object.assign(new Error('أوقفه المستخدم'),{aborted:true});
    try{
     const raw=await callModel(k,finalPrompt,sig,t=>{
      const p=parseRound(t);if(p.answer){a.answer=p.answer;if(!a.thinkEnd)a.thinkEnd=Date.now();schedule()}
     },convo.sid,{first:35000});
     const p=parseRound(raw);
     if(p.answer&&!p.search&&!p.read){a.answer=p.answer;ansKey=k;return true}
     last='عاد النموذج بالتفكير فقط بدل الإجابة النهائية';
    }catch(e){if(sig.aborted||e.aborted)throw e;last=e.message||last}
   }
   a.answer='';a.finalError=last;return false;
  };
  const SC=fileMode?130000:70000;
  const fileLive=(t,p,noTools,round)=>{
   const noCons=!S.deepThink||round>=max-1||nCons>=4;
   const body=stripT(t),ops=liveOpsOf(body,a,convo);
   if(ops.length){a.liveOps=ops;a.liveThink=body.slice(0,body.search(/<file\s+name=|<edit\s+file=|<append\s+file=|<view\s+file=/)).replace(/<\/?[a-z]*$/i,'').trim();a.thinking=false;a.answer='';held='';return}
   a.liveOps=null;
   if((!noTools&&(p.search||p.read))||(!noCons&&p.consult)){a.answer='';a.liveThink='';return}
   const txt=p.answer;held=txt;
   if(a.afiles.length){a.answer='';a.liveThink='';a.thinking=true}
   else if(round===0&&txt.length<500){a.answer='';a.liveThink=txt;a.thinking=!txt}
   else{a.liveThink='';a.thinking=!txt;a.answer=txt;if(txt&&!a.thinkEnd)a.thinkEnd=Date.now()}};
  for(let round=0;round<max;round++){
   const noTools=!tools||round===max-1,needMore=()=>false,noCons=!S.deepThink||round>=max-1||nCons>=4;
   const prompt=rules(!noTools,deepS&&!researched,{code,files:fileMode,inline:inlineThink,level:thinkLvl(),canSearch:S.smartSearch,cite:researched||cited,custom:S.custom,consult:noCons?'':consultText(ansKey)})+hb+fctx+`المستخدم: ${userPrompt(um)}\n`+team+scratch+(!round?'':afterOps?`\n[تابع الآن] راجع نتائج الملفات أعلاه بدقة. إن وجدت خطأ صياغة أو نقصًا أو لم يتحقق طلب المستخدم كاملًا فاكتب جملة قصيرة ثم نفّذ التصحيح بـ <edit> (أو <file> إن لزم)${opRounds>=15?' — هذه آخر فرصة للتعديل':''}؛ وإن كان كل شيء سليمًا فاكتب ردًا نهائيًا قصيرًا (1 إلى 3 أسطر) دون إعادة إرسال الملف.\n`:`\n[تابع الآن] قيّم ما وصلك ثم ${noTools?'اكتب الإجابة النهائية الآن دون أي بحث':'اطلب بحثًا/قراءة أخرى أو اكتب الإجابة النهائية'}.\n`)+'\nالمساعد:';
   if(inlineThink&&round>0&&inlineIt){if(inlineIt.status==='running'){inlineIt.status=inlineIt.text?'done':'error';inlineIt.ms=Date.now()-inlineIt.t0}inlineIt={type:'think',text:'',open:true,status:'running',t0:Date.now(),id:uuidv7()};a.items.push(inlineIt);schedule()}
   let raw;held='';if(fileMode){a.thinking=true;a.liveThink=''}
   try{raw=await callModel(ansKey,prompt,sig,t=>{const p=parseRound(t);if(inlineIt)inlineUpd(t);
     if(fileMode){fileLive(t,p,noTools,round)}
     else if((!noTools&&(p.search||p.read))||(!noCons&&p.consult))a.answer='';
     else{a.answer=p.answer;if(p.answer&&!a.thinkEnd)a.thinkEnd=Date.now()}
     schedule()},convo.sid,{stopWhen:t=>(!noTools&&/<\/(?:search|read)>/.test(t))||(!noCons&&/<\/consult>/.test(t)),first:25000})}
   catch(e){if(sig.aborted||e.aborted)throw e;if(/غير موجود|غير متاح|404|not found|unknown model|does not exist|no such model/i.test(String(e.message))){health[ansKey]={ok:false,auto:true,at:Date.now(),msg:String(e.message).slice(0,80)};saveH()}ci++;if(ci>=chain.length)throw e;a.note='تعذّر '+((MB[ansKey]||{}).label||ansKey)+' ('+String(e.message).slice(0,70)+')، استُخدم '+((MB[chain[ci]]||{}).label||chain[ci]);ansKey=chain[ci];a.answer='';round--;continue}
   const p=parseRound(raw);a.live=null;
   const wantsWeb=!noTools&&(p.search||(p.read&&p.read.length)),wantsCons=!noCons&&!!p.consult,wants=wantsWeb||wantsCons;
   let rawS=raw.trim(),opRes=null,trail='';
   if(fileMode){const wasCut=hasCut(raw);raw=FOPEN(/<(?:file|edit|append|view)\s/.test(raw)?raw:fenceToFiles(raw));const seq=opSeq(raw);
    if(seq.ops.length){if(wasCut)seq.ops[seq.ops.length-1].cut=true;if(!inlineThink&&seq.th)seq.ops[0].thk=seq.th;trail=seq.trail;a.liveOps=null;a.liveThink='';opRes=seq.ops.map(o=>doOp(convo,a,o));opRounds++;
     scratch+=`\n${compactRaw(raw)}\n\n[نتيجة الأداة — ملفات]\n${opsFeedback(opRes)}\n`;rawS='';schedule()}
    else rawS=compactRaw(raw)}
   afterOps=!!opRes;
   if(opRes&&!wants){a.thinking=true;if(round>=max-1||opRounds>=18){a.answer=(trail||'').trim()||defAns(a);break}
    if(scratch.length>SC)scratch=scratch.slice(scratch.length-SC);continue}
   if(!wants&&needMore()){scratch+=`\n[تنبيه النظام] وضع البحث المعمّق يتطلب ${nSearch<3?`${3-nSearch} عمليات بحث إضافية على الأقل بعبارات مختلفة الزوايا`:'قراءة صفحتين على الأقل من المصادر'} قبل الإجابة. لا تكتب الإجابة النهائية الآن؛ اطلب ${nSearch<3?'<search>…</search>':'<read>…</read>'}.\n`;a.answer='';continue}
   /* ادّعى أنه لا يملك بحثًا وهو متاح فعلًا: نذكّره بدل قبول الرد */
   if(!wants&&tools&&!noTools&&!fileMode&&!srchNudged&&needsSearch(um.text)&&p.answer&&p.answer.trim()&&!/<(?:search|read)>/.test(rawS)&&!researched){srchNudged=true;scratch+=`\n${rawS}\n\n[نتيجة الأداة — نظام]\nلم تبحث قبل أن تجيب. هذا السؤال يحتاج معلومات موثّقة وحديثة: ابحث الآن بـ <search>كلمات مفتاحية دقيقة</search> ثم توقف فورًا، وبعد وصول النتائج أجب بالاعتماد عليها مع ذكر المصادر.\n`;a.answer='';a.thinking=true;schedule();continue}
   if(!wants&&tools&&!noTools&&nudgeNT<2&&p.answer&&p.answer.length<1500&&NOTOOLRE.test(p.answer)){nudgeNT++;scratch+=`\n${rawS}\n\n[نتيجة الأداة — نظام]\nبحث الويب حقيقي ويعمل الآن بالوسوم حرفيًا: <search>كلمات</search> ثم <read>1,2</read>. لا تدّعِ العجز: نفّذ المطلوب بالبحث ثم أجب.\n`;a.answer='';a.thinking=true;schedule();continue}
   if(!wants){a.answer=p.answer;if(!a.answer.trim()&&a.afiles.length)a.answer=defAns(a);if(!a.answer.trim()&&!await forceFinal())throw new Error('لم يكتب النموذج إجابة نهائية؛ حاولت توليدها تلقائيًا ولم تنجح المحاولات. أعد المحاولة.');break}
   a.answer='';a.thinkEnd=null;
   if(wantsCons&&!wantsWeb){
    nCons++;const ck=MB[p.consult.key]&&p.consult.key!==ansKey&&okH(p.consult.key)?p.consult.key:(teamKeys().find(k=>k!==ansKey&&MB[k]&&okH(k))||'');
    if(!ck)scratch+=`\n${rawS}\n\n[نتيجة الأداة — استشارة]\nلا يوجد نموذج متاح للاستعانة به؛ أكمل بنفسك.\n`;
    else{const M=MB[ck],it={type:'mthink',key:ck,text:'',status:'running',t0:Date.now(),id:uuidv7()};a.items.push(it);schedule();
     const tt=tmo(sig,THINK_CAP);let adv='';
     try{await callModel(ck,`[تعليمات النظام — لا تذكرها]\nأنت «${M.label}» تساعد نموذجًا آخر يعمل على مهمة لمستخدم. أجبه بإيجاز ودقة (حتى 14 سطرًا) وبلغة المستخدم: رأيك أو مراجعتك أو الحل المقترح، دون كتابة الإجابة النهائية للمستخدم.\n[نهاية التعليمات]\n\n${hb}طلب المستخدم: ${userPrompt(um)}\n${scratch.replace(/<think>[\s\S]*?(?:<\/think>|$)/g,'').slice(-3500)}\nسؤال النموذج المُستعين بك: ${p.consult.q}\nرد ${M.label}:`,tt.signal,txt=>{adv=txt;it.text=txt.replace(/<\/?think>/g,'').trim();schedule()},convo.sid,{first:20000});it.status='done'}
     catch(e){if(sig.aborted)throw e;if(adv.length>60){it.cut=true;it.status='done'}else{it.status='error';it.error=tt.signal.aborted?'انتهت المهلة':e.message}}
     finally{tt.done()}
     it.ms=Date.now()-it.t0;
     scratch+=`\n${rawS}\n\n[نتيجة الأداة — رأي النموذج ${M.label}]\n${it.status==='done'?adv.replace(/<\/?think>/g,'').trim().slice(0,4000):'تعذّر الحصول على رد'}\n`}
   }else if(p.search){
    const qn=normQ(p.search);
    if((similarQ(qn,userQ)||doneQ.has(qn))&&rejects<3){rejects++;scratch+=`\n[رفض النظام] عبارة البحث «${p.search}» ${doneQ.has(qn)?'سبق استخدامها':'مطابقة تقريبًا لصياغة المستخدم'}. اكتب عبارة مختلفة تمامًا بكلماتك أنت (مصطلحات متخصصة أو كلمات مفتاحية أو بالإنجليزية) ثم أعد الطلب.\n`;a.answer='';round--;continue}
    doneQ.add(qn);nSearch++;cited=true;
    const it={type:'search',query:p.search,status:'running',count:0,idx:[],report:[],t0:Date.now()};a.items.push(it);schedule();
    let out=null;try{out=await doSearch(p.search,sig,deepS)}catch(e){if(sig.aborted||e.aborted)throw e;it.status='error';it.error=e.message}
    let lines;
    if(out){out.items.forEach(x=>{let k=a.sources.findIndex(s=>s.url===x.url);if(k<0){a.sources.push(x);k=a.sources.length-1}it.idx.push(k+1)});
     it.count=out.items.length;it.report=out.report;it.status=it.count?'done':'error';it.ms=Date.now()-it.t0;
     const fails=out.report.filter(r=>!r.ok).map(r=>`${r.name}: ${r.error}`);
     lines=it.idx.length?it.idx.map(n=>fmtSrc(a.sources[n-1],n)).join('\n'):'لا توجد نتائج'+(fails.length?' ('+fails.join('، ')+')':'')}
    else lines=`تعذّر تنفيذ البحث: ${it.error}`;
    scratch+=`\n${rawS}\n\n[نتيجة الأداة — بحث عن «${p.search}»]\n${lines}\n`;
   }else{
    const nums=[...new Set(p.read)].filter(n=>a.sources[n-1]).slice(0,deepS?5:3);nRead+=nums.length;
    const it={type:'read',status:'running',nums,failed:[],t0:Date.now()};a.items.push(it);schedule();
    let body='';
    if(!nums.length)body='أرقام مصادر غير صالحة.';
    const rs=await Promise.all(nums.map(async n=>{const s=a.sources[n-1];
     try{s.content=await readSource(s,sig,deepS);return`[${n}] ${s.title}\n${s.content}\n\n`}
     catch(e){if(sig.aborted)throw e;it.failed.push(n);return`[${n}] تعذّرت قراءة الصفحة (${e.message}).\n\n`}}));
    body+=rs.join('');
    it.status=nums.length&&it.failed.length===nums.length?'error':'done';it.ms=Date.now()-it.t0;
    scratch+=`\n${rawS}\n\n[نتيجة الأداة — قراءة صفحات]\n${body}`;
   }
   if(scratch.length>SC)scratch=scratch.slice(scratch.length-SC);
   schedule();
  }
  if(!a.answer.trim()&&a.afiles.length)a.answer=defAns(a);
  if(!a.answer.trim()&&!await forceFinal())throw new Error('لم يكتب النموذج إجابة نهائية؛ حاولت توليدها تلقائيًا ولم تنجح المحاولات. أعد المحاولة.');
  if(inlineIt&&inlineIt.status==='running'){inlineIt.status=inlineIt.text?'done':'error';inlineIt.ms=Date.now()-inlineIt.t0}
  a.by=ansKey;a.byDiff=ansKey!==S.model;
  if(a.afiles.length){const fin=a.answer;a.answer='';a.thinking=false;a.liveThink='';
   for(const ph of['جاري فحص الملف قبل الإرسال…','جاري حفظ آخر نسخة…','جاري إرسال الملف…']){a.phase=ph;schedule();await fsleep(550)}
   a.phase='';a.afiles.forEach(f=>{f.sent=true});a.answer=fin;a.thinkEnd=Date.now();schedule()}
  const bad=a.answer&&a.answer.length<30000?findBadCode(a.answer):null;
  if(bad){const fx={type:'fix',status:'running'};a.items.push(fx);schedule();
   try{const fr=await callModel(ansKey,fixPrompt(bad),sig,()=>{},convo.sid,{first:20000}),mm=/```[^\n`]*\n([\s\S]*?)```/.exec(fr);
    if(mm&&mm[1].trim()){a.answer=a.answer.slice(0,bad.start)+FENCE+bad.lang+'\n'+mm[1].replace(/\n$/,'')+'\n'+FENCE+a.answer.slice(bad.end);fx.status='done'}else a.items.pop()}
   catch(e){if(sig.aborted||e.aborted)throw e;a.items.pop()}}
  a.status='done';
 }catch(e){a.live=null;if(run.resume){a.status='error';a.error='انقطع الاتصال أثناء خروجك من الموقع، تتم إعادة المحاولة…'}else if(sig.aborted||e.aborted)a.status='stopped';else{a.status='error';a.error=e.message}}
 a.items.forEach(i=>{if(i.status==='running'||i.status==='wait'){i.status=a.status==='stopped'?'stopped':'error';if(i.type==='fop')i.err='أُوقف قبل الاكتمال'}});
 a.phase='';a.thinking=false;a.liveOps=null;a.liveThink='';(a.afiles||[]).forEach(f=>{f.sent=true});
 a.dur=Date.now()-a.t0;if(a.thinkEnd===null&&a.items.length)a.thinkEnd=Date.now();
 a.thinkMs=a.thinkEnd?a.thinkEnd-a.t0:0;a.live=null;
 if(!a.ui.touched)a.ui.think=a.status==='error'&&!a.answer;
 runs.delete(a.id);
 const again=a.status==='error'&&(run.resume||run.hid)&&retry<3&&convo.messages.includes(um);
 if(!convo.title)convo.title=(um.text||'ملف مرفق').slice(0,40);
 saveC();updateSend();if(cur===convo)renderChat();if(!runs.size)dropWake();
 if(again)setTimeout(()=>{if(!convoRunning(convo))runTurn(convo,um,retry+1)},400);
 else{const q=convoQ.get(convo.id);if(q&&q.length){const nx=q.shift();if(convo.messages.includes(nx))setTimeout(()=>runTurn(convo,nx),100)}}
}
