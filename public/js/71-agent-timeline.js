'use strict';
/* الخط الزمني للوكيل (جمل الجولات، العُقد، الأدوات)
   ملف عادي (ليس وحدة): تتشارك الملفات النطاق العام بترتيب التحميل في index.html. */
/* ═══════════════ الوكيل: خط زمني على طراز Claude ═══════════════
   كل «جولة» = كل ما فعله الوكيل بين رسالتين نصيتين منه. أثناء العمل سطر حي واحد (عبارة متموجة + سهم) يفتح ورقة «الملخص»؛
   وبعد انتهاء الجولة يتحول إلى سطر ملخص («أنشأ ملفين، نفّذ 40 أمرًا ›») يفتح قائمة للأسفل. إذا عملت عدة مهام معًا تنزل قائمة ذهبية متوهجة. */
const hostOf=u=>{try{return new URL(u).host.replace(/^www\./,'')}catch{return ''}};
const RUNS=x=>x&&x.status==='running';
const fbase=n=>String(n||'').split('/').pop();
/* اسم المجلد الخاص بالمهمة (16 حرفًا) لا يُعرض للمستخدم */
const dispName=n=>String(n||'').replace(/^(?=[a-z]*\d)(?=\d*[a-z])[a-z0-9]{16}\//,'');
const codeLike=s=>{s=String(s||'').trim();if(!s)return true;if(/^[<{\[(}\]\/#$@]|^(?:const|let|var|function|import|export|def|class|return|if|for|while|await|async|<\?|\*\*\*)\b|=>|\);?$|<\/?[a-z][^>]*>|\*\*\* ?(?:begin|end)/i.test(s))return true;return((s.match(/[{}()<>=;\[\]\\|$]/g)||[]).length/s.length)>.1};
function thkSecs(text){const t=String(text||'').replace(/<\/?think>/g,'').trim();if(!t)return[];
 let ps;
 if(/(^|\n)\s*(?:#{1,4}\s*)?\*\*[^*\n]{2,90}\*\*/.test(t)){ps=t.split(/\n{2,}/).map(x=>x.trim()).filter(Boolean)}   // صيغة العناوين القديمة
 else ps=t.split(/\n+/).map(x=>x.replace(/^\s*(?:[-•*▪]|\d+[.)])\s+/,'').trim()).filter(Boolean);
 if(ps.length===1&&ps[0].length>450){const ss=ps[0].split(/(?<=[.!؟?])\s+/);ps=[];let c='';ss.forEach(x=>{if(c&&(c+' '+x).length>260){ps.push(c);c=x}else c=c?c+' '+x:x});if(c)ps.push(c)}
 ps=ps.filter(p=>!codeLike(p));
 return ps.slice(-40).map(p=>{let ti='',body=p;const b=/^(?:#{1,4}\s*)?\*\*([^*\n]{2,90})\*\*[:：.]?\s*\n?([\s\S]*)$/.exec(p);
  if(b){ti=b[1].trim().replace(/[.:،]$/,'');body=b[2].trim()}
  else{const s1=/^[^\n]{4,}?(?=[.!؟?](?:\s|$)|\n|$)/.exec(p);ti=(s1?s1[0]:p).trim()}
  ti=ti.replace(/`[^`]*`/g,'').replace(/\b[\w.$]+\([^)]*\)/g,'').replace(/\S*[=;{}<>]\S*/g,'').replace(/[*_`#]/g,'');ti=ti.replace(/`[^`]*`/g,'').replace(/\s{2,}/g,' ').trim();if(ti.length>72)ti=ti.slice(0,70).replace(/\s+\S*$/,'')+'…';
  return{t:ti||'تفكير',b:body}})}
const thkTxt=it=>it.type==='think'?(it.text||''):(it.thk||'');
/* عنوان الخطوة يكتبه الوكيل نفسه: أول سطر تعليق «# …» داخل <run>؛ إن غاب نرجع للعنوان المولّد من الأمر */
const cmdDesc=it=>{const m=/^\s*#(?!!)[ \t]*([^\n]{2,80})(?:\n|$)/.exec(String(it.cmd||''));return m?m[1].trim():''};
const cmdBody=it=>{const s=String(it.cmd||'');return cmdDesc(it)?s.replace(/^\s*#[^\n]*\n?/,'').trim():s};
const isSrch=it=>it&&it.type==='cmd'&&!it.browser&&/^\s*(?:cd [^;&|]+(?:&&|;)\s*)?(?:grep|rg|egrep|fgrep|find|ag|ack)\b/.test(String(it.cmd||'').replace(/^\s*#[^\n]*\n/,''));
const durEn=ms=>{const s=Math.max(1,Math.round(ms/1000));return s<60?s+'s':Math.floor(s/60)+'m '+s%60+'s'};
const pln=(n,w)=>n+' '+w+(n===1?'':'s');
function itemWord(it,run){
 if(it.type==='fop'){const n=fbase(it.name);return it.op==='read'?(run?'Reading ':'Read ')+n:it.op==='create'?(run?'Creating ':'Created ')+n:(run?'Editing ':'Edited ')+n}
 if(it.type==='cmd'&&!it.browser&&cmdDesc(it))return cmdDesc(it);
 if(isSrch(it))return run?'Searching files':'Searched files';
 if(it.type==='cmd')return it.browser?(run?'Browsing ':'Browsed ')+(bHost(it)||''):(run?'Running ':'Ran ')+String(it.cmd||'').slice(0,60);
 if(it.type==='img')return run?'Generating an image':it.ok===false?'Image failed':'Generated an image';
 if(it.type==='shot')return it.auto?(run?'Checking the page':'Checked the page · '+fbase(it.file)):run?'Taking a screenshot':'Screenshot '+fbase(it.file);
 if(it.type==='search')return(run?'Searching “':'Searched “')+String(it.query||'').slice(0,50)+'”';
 if(it.type==='dsearch')return run?'Searching the web':'Deep search';
 if(it.type==='read')return(run?'Reading ':'Read ')+pln((it.nums||[]).length,'page');

 if(it.type==='todo')return'Tasks';
 if(it.type==='mthink')return(MB[it.key]||{label:'Model'}).label+(run?' is thinking':' thought');
 return''}
const fIcon=it=>it.op==='create'?'fnew':it.op==='read'?'bookr':'fedit';
const wIcon=it=>it.type==='fop'?fIcon(it):it.type==='cmd'?(it.browser?'globe':isSrch(it)?'search':'term'):it.type==='shot'?'camera':it.type==='img'?'imgplus':isWebIt(it)?'search':'bulb';
const wKind=it=>it.type==='fop'?'kd':it.type==='cmd'?(it.browser?'kg':isSrch(it)?'ks':'kc'):it.type==='shot'||it.type==='img'?'kp':isWebIt(it)?'ks':'kb';
function webHosts(m,its){const hs=new Set();its.forEach(it=>{if(it.type==='search'||it.type==='dsearch')(it.idx||[]).forEach(n=>{const s=m.sources[n-1];if(s)hs.add(s.host||hostOf(s.url))});if(it.type==='read')(it.nums||[]).forEach(n=>{const s=m.sources[n-1];if(s)hs.add(s.host||hostOf(s.url))})});hs.delete('');return[...hs]}
function roundLabel(m,its){const P=[],w=its.filter(isWebIt),sh=its.filter(x=>x.type==='shot'),br=its.filter(x=>x.type==='cmd'&&x.browser),cm=its.filter(x=>x.type==='cmd'&&!x.browser),fo=its.filter(x=>x.type==='fop'),
  uq=a=>[...new Map(a.map(x=>[x.name,x])).values()],cr=uq(fo.filter(x=>x.op==='create')),ed=uq(fo.filter(x=>x.op!=='create'&&x.op!=='read')),rd=uq(fo.filter(x=>x.op==='read'));
 if(cr.length)P.push('Created '+pln(cr.length,'file'));
 if(ed.length)P.push('Edited '+pln(ed.length,'file'));
 const sc=cm.filter(isSrch),oc=cm.length-sc.length;
 if(oc)P.push('Ran '+pln(oc,'command'));
 if(sc.length)P.push('Searched files');
 const ig=its.filter(x=>x.type==='img'&&x.ok!==false);if(ig.length)P.push(ig.length===1?'Generated an image':'Generated '+pln(ig.length,'image'));
 if(sh.length)P.push(sh.length===1?'Took a screenshot':'Took '+pln(sh.length,'screenshot'));
 if(br.length)P.push('Browsed '+pln(br.length,'page'));
 if(w.length){const n=webHosts(m,w).length||new Set(m.sources.map(x=>x.host)).size;P.push(n?`Searched ${pln(n,'site')}`:'Searched the web')}
 if(rd.length)P.push('Read '+pln(rd.length,'file'));
 if(!P.length){const ms=its.filter(x=>x.type==='think').reduce((a,x)=>a+(x.ms||0),0);P.push(its.some(x=>x.type==='mthink')?'Consulted a model':(ms>1500?`Thought for ${durEn(ms)}`:'Thought'))}
 return P.slice(0,4).map((x,i)=>i?x.charAt(0).toLowerCase()+x.slice(1):x).join(', ')}
function roundIcon(its){const k=its.find(x=>x.type!=='think'&&x.type!=='mthink');return k?wIcon(k):'bulb'}
/* ما يعمله الوكيل الآن: مهام تعمل فعلًا + عمليات تُكتب + حالة التفكير */
function nowState(m,its){const run=its.filter(RUNS).filter(x=>x.type!=='think'&&x.type!=='mthink'),lops=(m.liveOps||[]).map(o=>({...o,type:'fop',status:'running'}));
 const rows=run.concat(lops),thk=its.filter(x=>x.type==='think'&&RUNS(x)),tx=m.liveThink||(thk.length?thk[thk.length-1].text:'')||'';
 return{rows,thinking:!rows.length,thText:tx,thRun:thk.length>0}}
const noThk=m=>!!(m&&m.effort==='off');
const SAYAT=new Map();
const sayLine=t=>String(t||'').replace(/```[\s\S]*?```/g,' ').split('\n').map(x=>x.replace(/[*_`#>\[\]]/g,'').trim()).find(Boolean)||'';
function livePhrase(m,r,st,say){
 const now=Math.floor(Date.now()/700);
 if(m.phase)return{t:m.phase,rot:null,kind:'kd',icon:'edit'};
 if(st.rows.length>=2)return{t:`Running ${pln(st.rows.length,'task')} together`,rot:null,kind:'kd',icon:'term'};
 if(st.rows.length===1){const it=st.rows[0];
  if(it.type==='search'||it.type==='dsearch'||it.type==='read'){const qs=r.items.filter(x=>x.type==='search').map(x=>'«'+String(x.query||'').slice(0,48)+'»'),hs=m.sources.slice(-12).map(x=>x.host||hostOf(x.url)).filter(Boolean),pool=['Searching the web',...qs,...hs];
   return{t:pool[now%pool.length],rot:pool,kind:'ks',icon:'search'}}
  return{t:itemWord(it,true),rot:null,kind:wKind(it),icon:wIcon(it)}}
  if(!noThk(m)&&(st.thRun||m.liveThink))return{t:'Thinking',rot:null,kind:'kb',icon:'bulb'};
  /* سطر الشرح الذي كتبه النموذج يظهر على الشريط ويتبدّل مع كل سطر جديد؛ ثم «Working» قبل بدء الأدوات بثوانٍ */
  const sl=sayLine(say).slice(0,110);
  if(sl){const k=m.id+'|'+sl;let t0=SAYAT.get(k);if(!t0){t0=Date.now();SAYAT.set(k,t0)}
   const left=3200-(Date.now()-t0);
   if(left>0){if(!SAYAT.get(k+'#')){SAYAT.set(k+'#',1);setTimeout(()=>{try{const mm=findMsg(m.id);if(mm&&mm.status==='running')rerender(mm)}catch{}},left+80)}
    return{t:sl,rot:null,kind:'kb',icon:'bulb',say:true}}}
  return{t:'Working',rot:null,kind:'kb',icon:'bulb'}} /* «Thinking» فقط عند تفكير فعلي؛ غير ذلك «Working» */
const shotThumb=it=>it.img?`<span class="rthumb" data-act="open-shot" data-i="${it.id}" role="button" tabindex="0" aria-label="عرض اللقطة"><img src="${esc(it.img)}" alt=""></span>`:'';
function webRow(m,it){const run=RUNS(it),err=it.status==='error';
 const w=it.type==='read'?`${run?'Reading':'Read'} ${pln((it.nums||[]).length,'page')}`:`${run?'Searching':'Searched'} “${esc(String(it.query||'').slice(0,60))}”`;
 const hs=it.type==='search'&&!run&&it.count?`<span class="fcn"><b class="rdn">${pln(it.count,'result')}</b></span>`:'';
 return`<div class="fop ${run?'run':err?'error':'done'}"><span class="fic2 ks">${ic('search',18)}</span><span class="${run?'shim':'fw'}">${w}</span>${hs}</div>`}
function imgMini(it){const run=RUNS(it),err=!run&&it.ok===false;
 return`<div class="fop shot ${run?'run':err?'error':'done'}"><span class="fic2 kp">${ic('imgplus',18)}</span><span class="${run?'shim':'fw'}">${run?'Generating an image':err?'Image failed':'Image'}</span><span class="fnm">${esc(String(it.prompt||'').slice(0,60))}</span>${run?'<span class="rthumb ph"></span>':err?'':shotThumb(it)||'<span class="rthumb ph off"></span>'}</div>${err&&it.out?`<div class="shoterr">${esc(it.out)}</div>`:''}`}
function shotMini(it){const run=RUNS(it),err=!run&&it.ok===false;
 return`<div class="fop shot ${run?'run':err?'error':'done'}"><span class="fic2 kp">${ic('camera',18)}</span><span class="${run?'shim':'fw'}">${run?'Taking a screenshot':err?'Screenshot failed':'Screenshot'}</span><span class="fnm" dir="ltr">${shotLbl(it)}</span>${!run&&!err&&it.issues!=null?`<span class="shotn ${it.issues?'w':'g'}">${it.issues?it.issues+' ملاحظة':'سليمة'}</span>`:''}${run?'<span class="rthumb ph"></span>':err?'':shotThumb(it)||'<span class="rthumb ph off"></span>'}</div>${err&&it.out?`<div class="shoterr">${esc(it.out)}</div>`:''}`}
/* كل عنصر = «عقدة» على الخط: دائرة بأيقونة للأدوات (ملونة حسب النوع) ونقطة صغيرة للتفكير */
const tnState=it=>RUNS(it)?'run':(it.status==='error'||it.ok===false||it.err)?'err':'done';
const tn=(k,icn,st,body,i)=>`<div class="tn in ${k} ${icn?'':'dot'} ${st}"${i?` style="--i:${i}"`:''}><span class="nd">${icn?ic(st==='run'&&icn==='term'?'termrun':icn,13):''}</span><div class="tb">${body}</div></div>`;
function thinkNodes(m,it){
 if(it.type!=='mthink'&&noThk(m))return'';
 if(it.type==='mthink')return tn('kb','bulb',tnState(it),`<div class="fop ${RUNS(it)?'run':'done'}"><span class="${RUNS(it)?'shim':'fw'}">${esc(itemWord(it,RUNS(it)))}</span></div>`);
 const run=RUNS(it),all=thkSecs(thkTxt(it)),sec=run?all.slice(-1):all.slice(0,1);if(!sec.length)return'';
 return sec.map((x,k)=>tn('kb','',run&&k===sec.length-1?'run':'done',`<span class="tt ${run&&k===sec.length-1?'shim':''}">${esc(x.t)}</span>`)).join('')}
function actRows(m,it){
 if(it.type==='think'||it.type==='mthink')return thinkNodes(m,it);
 if(it.type==='cmd')return tn(it.browser?'kg':'kc',it.browser?'globe':'term',tnState(it),cmdRow(it));
 if(it.type==='fop')return(it.thk?thinkNodes(m,it):'')+tn('kd',fIcon(it),tnState(it),fopRow(m,it));
 if(it.type==='img')return tn('kp','imgplus',tnState(it),imgMini(it));
 if(it.type==='shot')return tn('kp','camera',tnState(it),shotMini(it));
 if(isWebIt(it))return tn('ks','search',tnState(it),webRow(m,it));
 return''}
/* المهام المتزامنة: تنزل كخط ملوّن متوهج تحت السطر الحي ثم تصعد تدريجيًا عند انتهائها جميعًا */
const dropS=new Map();
const rowKey=x=>x.id||('op:'+(x.op||'')+':'+(x.name||x.cmd||''));
function dropBlock(m,r,st){
 return'';
 let S=dropS.get(m.id);const now=Date.now();
 if(st.rows.length>=2&&(!S||S.ret)){S={rows:new Map(),ret:0};dropS.set(m.id,S)}
 if(!S)return'';
 st.rows.forEach(x=>S.rows.set(rowKey(x),x));
 const list=[...S.rows.entries()].map(([k,x])=>{const c=(x.id&&r.items.find(y=>y.id===x.id))||(!x.id&&r.items.find(y=>y.type==='fop'&&y.name===x.name&&y.op===x.op))||x;S.rows.set(k,c);return c});
 if(!st.rows.length&&!S.ret){S.ret=now;setTimeout(()=>{if(dropS.get(m.id)===S){dropS.delete(m.id);const mm=findMsg(m.id);if(mm)rerender(mm)}},1100+list.length*70)}
 if(S.ret&&now-S.ret>1100+list.length*70){dropS.delete(m.id);return''}
 const n=list.length;
 const rows=list.map((x,j)=>actRows(m,x.type?x:{...x,type:'fop'}).split('class="tn in').join('style="--r:'+(n-1-j)+';--i:'+j+'" class="tn in'));
 const par=(rows.join('').match(/class="tn in [^"]*\brun\b/g)||[]).length>=2;
 return`<div class="tl2 drop${S.ret?' retract':''}${par?' par':''}" style="--n:${n}">${rows.join('')}</div>`}
function roundBlock(m,r,i,isLast,going,say){
 const its=r.items,st=nowState(m,its),live=going&&isLast;
 if(live){const lpre=[...its].reverse().find(x=>x.pre),lp=livePhrase(m,r,st,lpre?lpre.pre:say);
  const ln=`<button class="rline live" data-act="open-sum" data-r="${i}" aria-label="ملخص ما يفعله الوكيل"><span class="rchev">${ic('chev',14)}</span><span class="rot${lp.say?' saying':''}" ${lp.rot?`data-rot='${esc(JSON.stringify(lp.rot))}'`:''}>${esc(String(lp.t).replace(/[\s.…،:؛]+$/,''))}</span><span class="ldots"><i></i><i></i><i></i></span></button>`;
  return`<div class="rblock live">${ln}${dropBlock(m,r,st)}</div>`}
 dropS.delete(m.id);
 const shots=its.filter(x=>x.type==='shot'&&x.img).slice(-3);
 const lab=roundLabel(m,its);
 const fo=its.filter(x=>x.type==='fop'&&x.op!=='read'&&x.status!=='error'),pa=fo.reduce((a,x)=>a+(x.add||0),0),pd=fo.reduce((a,x)=>a+(x.del||0),0),plus=pa||pd?`<span class="rplus" dir="ltr">${pa?`<b class="pa">+${pa}</b>`:''}${pd?`<b class="pd">-${pd}</b>`:''}</span>`:'';
 const head=`<button class="rline" data-act="open-sum" data-r="${i}" aria-label="ملخص هذه الخطوات"><span class="rchev">${ic('chev',14)}</span>${plus}<span class="ric">${ic(roundIcon(its),17)}</span><span class="rl">${esc(lab)}</span><span class="rsp"></span>${shots.map(shotThumb).join('')}</button>`;
 return`<div class="rblock">${head}</div>`}
function splitRounds(all){const rounds=[];let cu=null;
 /* الشريط = قسم كامل: سطر الشرح لا يفتح شريطًا جديدًا إلا بعد ≥24 أداة في الشريط الحالي */
 for(const it of all){if(it.pre&&(!cu||cu.items.length>=24)){rounds.push({k:'say',text:it.pre});cu=null}
  if(!cu){cu={k:'round',items:[]};rounds.push(cu)}cu.items.push(it)}
 return rounds}
function agentBlocks(m,all,live){const rounds=splitRounds(all);
 const going=live; /* أثناء التشغيل لا يُعرض نص الرد المتدفق (يسبب قفزات)، فقط سطر الحالة */
 if(going&&(!rounds.length||rounds[rounds.length-1].k==='say'))rounds.push({k:'round',items:[]});
 let h='',lastSay='';rounds.forEach((r,i)=>{const isLast=i===rounds.length-1;
  if(r.k==='say'){lastSay=r.text;if(going){const sl=sayLine(r.text).slice(0,110),k=m.id+'|'+sl;if(sl&&!SAYAT.has(k)){SAYAT.set(k,Date.now());if(SAYAT.size>120)SAYAT.clear()}}h+=`<div class="say ans">${md(r.text,0)}</div>`}
  else h+=roundBlock(m,r,i,isLast,going,lastSay)});
 return h}
