'use strict';
/* تشغيل بايثون داخل المتصفح (Pyodide): مجاني وبلا مفتاح ولا خادم. يعمل في Worker (وحدة من رابط data:، لأن Pyodide يشترط ذلك) داخل إطار معزول
   فلا يصل الكود إلى بيانات الموقع، وزر الإيقاف ينهي الحلقات اللانهائية. */
const PYBASE='https://cdn.jsdelivr.net/pyodide/v314.0.8/full/';
function pyPage(code){
 const lit=s=>JSON.stringify(s).replace(/</g,'\\u003c');
 const worker=`onmessage=async e=>{try{postMessage({t:'s',s:'تحميل بايثون…'});const {loadPyodide}=await import(${lit(PYBASE+'pyodide.mjs')});const py=await loadPyodide({indexURL:${lit(PYBASE)}});const L=e.data.stdin===''?[]:e.data.stdin.split('\\n');let i=0;
 py.setStdin({stdin:()=>i<L.length?L[i++]:undefined});py.setStdout({batched:s=>postMessage({t:'o',s})});py.setStderr({batched:s=>postMessage({t:'e',s})});
 postMessage({t:'s',s:'تحميل المكتبات…'});await py.loadPackagesFromImports(e.data.code);postMessage({t:'s',s:'يعمل…'});await py.runPythonAsync(e.data.code);postMessage({t:'done'})}
 catch(err){postMessage({t:'fail',s:String(err&&err.message||err)})}};`;
 const needIn=/\binput\s*\(|sys\.stdin/.test(code);
 return `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>تشغيل بايثون</title><style>
body{margin:0;padding:12px;font:14px/1.7 system-ui,sans-serif;background:#111214;color:#e8e8ea}
.bar{display:flex;gap:8px;align-items:center;margin-bottom:10px}button{font:inherit;border:0;border-radius:10px;padding:6px 16px;background:#d2b48a;color:#171717}
button.stop{background:#3a3a3d;color:#e8e8ea}button:disabled{opacity:.45}#st{color:#9a9aa0;font-size:13px}
textarea{width:100%;box-sizing:border-box;min-height:70px;background:#1b1c1f;color:#e8e8ea;border:1px solid #2e2f33;border-radius:10px;padding:8px;font:13px/1.7 ui-monospace,Menlo,monospace;margin-bottom:10px}
pre{margin:0;direction:ltr;text-align:left;white-space:pre-wrap;word-break:break-word;font:13px/1.7 ui-monospace,Menlo,monospace}.err{color:#ff8a80}</style></head><body>
<div class="bar"><button id="run">تشغيل</button><button id="stop" class="stop" disabled>إيقاف</button><span id="st"></span></div>
${needIn?'<textarea id="in" dir="auto" placeholder="مدخلات البرنامج: سطر لكل input()"></textarea>':''}<pre id="out"></pre>
<script>
const CODE=${lit(code)},W=${lit(worker)};let w=null,n=0;const $=id=>document.getElementById(id);
function out(s,c){if(n>2000)return;const d=document.createElement('div');d.textContent=++n>2000?'… (أُخفي الباقي)':s;if(c)d.className=c;$('out').appendChild(d)}
function end(t){if(w)w.terminate();w=null;$('run').disabled=false;$('stop').disabled=true;$('st').textContent=t}
function run(){$('out').textContent='';n=0;$('run').disabled=true;$('stop').disabled=false;$('st').textContent='تحميل بايثون… (أول مرة قد تأخذ ثوانيَ)';
 try{w=new Worker('data:text/javascript;charset=utf-8,'+encodeURIComponent(W),{type:'module'})}catch(e){out(String(e),'err');return end('تعذّر التشغيل')}
 w.onmessage=e=>{const m=e.data;if(m.t==='o')out(m.s);else if(m.t==='e')out(m.s,'err');else if(m.t==='s')$('st').textContent=m.s;else if(m.t==='done'){if(!n)out('(انتهى دون مخرجات)');end('انتهى')}else{out(m.s,'err');end('خطأ')}};
 w.onerror=e=>{out(e.message||'تعذّر تحميل بايثون، تحقق من الاتصال','err');end('خطأ')};
 w.postMessage({code:CODE,stdin:$('in')?$('in').value:''})}
$('run').onclick=run;$('stop').onclick=()=>end('أُوقف');
${needIn?'':'run();'}
</script></body></html>`}
