/* تحليل الملفات الثنائية: PDF وWord (docx) وExcel (xlsx/xls) → نص يقرؤه النموذج. المكتبات تُحمَّل عند الحاجة فقط */
const DOCLIB={pdf:'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',pdfw:'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js',mammoth:'https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js',xlsx:'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'};
const _dl={};
function loadLib(k){return _dl[k]||(_dl[k]=new Promise((ok,no)=>{const s=document.createElement('script');s.src=DOCLIB[k];s.onload=ok;s.onerror=()=>{delete _dl[k];no(new Error('تعذّر تحميل مكتبة القراءة'))};document.head.appendChild(s)}))}
async function pdfText(buf){
 await loadLib('pdf');
 if(!pdfjsLib.GlobalWorkerOptions.workerSrc){const w=await (await fetch(DOCLIB.pdfw)).text();pdfjsLib.GlobalWorkerOptions.workerSrc=URL.createObjectURL(new Blob([w],{type:'text/javascript'}))}
 const doc=await pdfjsLib.getDocument({data:buf}).promise,n=Math.min(doc.numPages,80);let out='';
 for(let i=1;i<=n;i++){const pg=await doc.getPage(i),tc=await pg.getTextContent();let line='',last=null;
  for(const it of tc.items){const y=it.transform[5];if(last!==null&&Math.abs(y-last)>3)line+='\n';line+=it.str+(it.hasEOL?'\n':' ');last=y}
  out+=`\n--- صفحة ${i} ---\n`+line.replace(/[ \t]+\n/g,'\n').trim();if(out.length>600000)break}
 return {text:out.trim(),pages:doc.numPages,cut:doc.numPages>n}}
async function docxText(buf){await loadLib('mammoth');const r=await mammoth.extractRawText({arrayBuffer:buf});return {text:String(r.value||'').trim()}}
async function xlsxText(buf){await loadLib('xlsx');const wb=XLSX.read(buf,{type:'array'});let out='';
 for(const nm of wb.SheetNames.slice(0,12)){const ws=wb.Sheets[nm];out+=`\n--- ورقة: ${nm} ---\n`+XLSX.utils.sheet_to_csv(ws).trim();if(out.length>600000)break}
 return {text:out.trim()}}
async function addDocFile(f){
 if(f.size>12e6){toast(`«${f.name}» أكبر من 12MB`);return}
 const ff={name:f.name,content:'',lines:0,kind:'doc',busy:true};files.push(ff);renderFiles();
 try{const buf=await f.arrayBuffer(),ext=(f.name.split('.').pop()||'').toLowerCase();
  const r=ext==='pdf'?await pdfText(buf):ext==='docx'?await docxText(buf):await xlsxText(buf);
  if(!r.text||r.text.length<10)throw new Error('لم أجد نصًا قابلًا للقراءة (قد يكون مسحًا ضوئيًا/صورة؛ ارفع صفحاته كصور)');
  let t=r.text;if(t.length>maxFile()){t=t.slice(0,maxFile());toast(`قُصّ «${f.name}» إلى أول ${Math.round(maxFile()/1000)}KB من النص`)}
  else if(r.cut)toast('قُرئت أول 80 صفحة فقط');
  ff.content=t;ff.lines=t.split('\n').length;ff.busy=false}
 catch(e){files.splice(files.indexOf(ff),1);toast(String(e.message||'تعذّرت قراءة الملف').slice(0,120))}
 renderFiles()}
