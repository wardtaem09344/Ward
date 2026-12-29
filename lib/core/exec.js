// تنفيذ عملية ملف واحدة doOp وبناء تغذية راجعة opsFeedback
// جزء من core.js (انظر core.js لخريطة الأجزاء). لا حالة عامة مشتركة بين الأجزاء إلا عبر الاستيراد.
const PATCH=require('../patch.js');
const { uuidv7 } = require('./models.js');
const { applyEdits, checkFile, latestFile } = require('./files.js');
const { diffLines } = require('./diff.js');

const VIEWMAX=20000,VIEWCH=650000;
const defAns=a=>a.items.some(x=>x.type==='fop'&&x.op==='edit'&&x.status==='done')&&!a.items.some(x=>x.type==='fop'&&x.op==='create')?'تم تعديل الملف.':'تم إنشاء الملف.';
function doOp(convo,a,p){
 const nm=p.name,k=nm.toLowerCase();
 if(p.t==='patcherr'){const it={type:'fop',id:uuidv7(),op:'edit',name:nm,status:'error',err:p.err,add:0,del:0,lines:[],open:false,pre:p.pre||'',thk:p.thk||'',t0:Date.now()};a.items.push(it);return{name:nm,ok:false,err:'الرقعة: '+p.err}}
 const prev=a.afiles.slice().reverse().find(x=>x.name.toLowerCase()===k)||latestFile(convo,nm,a);
 const it={type:'fop',id:uuidv7(),op:p.t==='view'?'read':((p.t==='file'||p.t==='append')&&!prev)?'create':'edit',name:nm,status:'done',add:0,del:0,lines:[],open:false,pre:p.pre||'',thk:p.thk||'',t0:Date.now()};
 a.items.push(it);
 if(p.t==='view'){
  if(!prev){it.status='error';it.err='الملف غير موجود';return{name:nm,ok:false,err:'الملف غير موجود في المحادثة',view:true}}
  { const vk=k+':'+(p.from||1)+'-'+(p.to||''),sg=(prev.ver||1)+':'+prev.content.length;a.vlog=a.vlog||{};const vv=a.vlog[vk];
   if(vv&&vv.sg===sg&&a.items.length-vv.n<=30){a.items.pop();return{name:nm,ok:false,view:true,err:`قرأتَ هذا الجزء من «${nm}» قبل قليل ولم يتغيّر الملف منذ ذلك الحين؛ ما قرأته ما زال في سياقك فلا تعد قراءته. تابع العمل مباشرة: عدّل أو شغّل أو انتقل للخطوة التالية، وإن كنت تحتاج جزءًا آخر فاطلب مدى أسطر مختلفًا.`}}
   a.vlog[vk]={sg,n:a.items.length}}
  const ls=prev.content.split('\n'),L=ls.length,f=Math.max(1,p.from||1);let t=Math.min(L,Math.max(f,p.to||Math.min(L,f+VIEWMAX-1)));
  if(t-f+1>VIEWMAX)t=f+VIEWMAX-1;
  let seg=ls.slice(f-1,t),tx=[],n=0;for(let i=0;i<seg.length;i++){const row=`${f+i}: ${seg[i]}`;if(n+row.length+1>VIEWCH&&i>0)break;tx.push(row);n+=row.length+1}
  if(tx.length<seg.length){seg=seg.slice(0,tx.length);t=f+tx.length-1}
  it.req=JSON.stringify(p.from||p.to?{file_path:nm,from:f,to:t}:{file_path:nm},null,1);
  it.rs=f;it.rl=seg.slice(0,160);it.rn=seg.length;
  return{name:nm,ok:true,view:true,from:f,to:t,total:L,text:tx.join('\n'),big:n}}
 const base=prev?prev.content:null;let content=null,err='',miss=null;
 if(p.t==='file'&&prev&&!p.overwrite){const pl=prev.content.split('\n').length,nl=p.content.split('\n').length;
  if(pl>=120&&nl<pl*0.65){it.status='error';it.err=`رُفض الاستبدال: الملف الحالي ${pl} سطرًا والنسخة الجديدة ${nl} فقط (فقدان ${pl-nl} سطرًا)`;
   return{name:nm,ok:false,err:`رفض النظام استبدال «${nm}» (${pl} سطرًا) بنسخة من ${nl} سطرًا فقط لأن هذا يعني فقدان أجزاء من الملف. اقرأ الملف كاملًا بـ <view file="${nm}"/> ثم عدّل بـ <edit> أو <patch>، أو أعد كتابته كاملًا بكل أجزائه، أو أضف overwrite="yes" في وسم <file> إن كنت تريد الاختصار فعلًا. الملف الحالي لم يتغيّر.`}}}
 if(p.t==='file')content=p.content;
 else if(p.t==='append')content=base==null?p.content:base+(base.endsWith('\n')?'':'\n')+p.content;
 else if(base==null)err='الملف غير موجود لتعديله';
 else if(p.t==='patchupd'){
  if(p.moveTo)err='نقل الملفات غير مدعوم في الرقعة';
  else{const r=PATCH.applyHunks(base.replace(/\r/g,''),p.hunks);if(!r.ok)err='تعذّر تطبيق الرقعة: '+PATCH.failText(r.failure);else content=base.endsWith('\n')?r.after:r.after.replace(/\n$/,'')}}
 else{const r=applyEdits(base,p.pairs);if(!r.applied)err='تعذّر تطبيق التعديل: '+r.errs.join('؛ ');else{content=r.content;if(r.errs.length)miss=r.errs}}
 if(err){it.status='error';it.err=err;return{name:nm,ok:false,err,cur:base}}
 const bad=checkFile(nm,content),d=diffLines(base,content);
 it.add=d.add;it.del=d.del;it.lines=d.lines;
 a.afiles.push({id:uuidv7(),name:nm,content,op:it.op,ver:prev?(prev.ver||1)+1:1,state:'done',warn:bad||'',edits:p.pairs?p.pairs.length-(miss?miss.length:0):(p.hunks?p.hunks.length:0),sent:false});
 for(const f of a.afiles)if(f.name===nm&&f.content&&f.content.length>20000&&f!==a.afiles[a.afiles.length-1])f.content='';
 if(miss)it.warn=miss.length+' من '+p.pairs.length+' تعديلات لم تُطبَّق';
 return{name:nm,ok:true,content,bad,add:d.add,del:d.del,first:d.first,last:d.last,hunks:d.hunks,miss,total:p.pairs?p.pairs.length:0,created:it.op==='create',cut:!!p.cut,append:p.t==='append'}}
function opsFeedback(res){return res.map(r=>{
 if(r.view)return r.ok?`✓ قراءة «${r.name}» الأسطر ${r.from}–${r.to} من ${r.total}:\n${r.text}\n--- نهاية المقطع ---${r.to<r.total?`\n(بقي ${r.total-r.to} سطرًا: اقرأه بـ <view file="${r.name}" from="${r.to+1}"/>)`:''}`:`✗ «${r.name}»: ${r.err}`;
 if(!r.ok)return`✗ «${r.name}»: ${r.err}${r.cur!=null?`\nمحتوى الملف الحالي دون تغيير:\n${r.cur.slice(0,24000)}\n--- نهاية الملف ---`:''}`;
 const ls=r.content.split('\n'),L=ls.length;let t=`✓ «${r.name}» ${r.created?'أُنشئ':r.append?'أُضيف إليه جزء':'عُدّل'}: +${r.add} −${r.del} (${L} سطر). فحص الصياغة الآلي: ${r.bad?'خطأ — '+r.bad:'سليم'}.`;
 if(r.miss&&r.miss.length)t+=`\n⚠ طُبّق ${r.total-r.miss.length} من ${r.total} تعديلات، والتالي لم يُطبَّق (أعد إرساله بعد تصحيح <old> بنص حرفي فريد):\n- ${r.miss.slice(0,12).join('\n- ')}`;
 if(r.hunks&&r.hunks.length>1)t+=`\nمواضع التغيير (رقم السطر): ${r.hunks.slice(0,40).join('، ')}${r.hunks.length>40?` … و${r.hunks.length-40} أخرى`:''}`;
 if(r.cut)t+=` ⚠ انقطع ردك قبل أن يكتمل هذا الجزء (حد زمني)؛ الملف ناقص حتمًا، فتابع الآن بـ <append file="${r.name}"> من السطر التالي لآخر سطر وصل.`;
 if(!r.add&&!r.del)t+=' (لم يتغير شيء)';
 if(r.created||(r.append&&r.cut))t+=`\nالمحتوى الحالي (محفوظ كاملًا في ملفات المحادثة؛ لا تقرأه ثانية)${L>240?`: أول 50 وآخر 50 سطرًا من ${L}`:''}:\n${L>240?ls.slice(0,50).join('\n')+'\n… ['+(L-100)+' سطرًا] …\n'+ls.slice(-50).join('\n'):r.content.slice(0,24000)}\n--- نهاية الملف ---`;
 else{const s0=Math.max(0,r.first-6),e=Math.min(L,Math.min(r.last+7,s0+90));t+=`\nالمقطع المتغيّر (الأسطر ${s0+1}–${e}):\n${ls.slice(s0,e).join('\n')}\n--- نهاية المقطع ---`}
 return t}).join('\n\n')}

module.exports = { VIEWMAX, defAns, doOp, opsFeedback };
