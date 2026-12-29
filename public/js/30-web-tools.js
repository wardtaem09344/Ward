'use strict';
/* أدوات البحث والقراءة من الويب (يُنفَّذ بعضها على الخادم)
   ملف عادي (ليس وحدة): تتشارك الملفات النطاق العام بترتيب التحميل في index.html. */
/* ═══════════════ أدوات البحث والقراءة (ينفّذها التطبيق عندما يطلبها النموذج) ═══════════════ */
const gdDate=s=>{const m=/^(\d{4})(\d{2})(\d{2})/.exec(s||'');return m?`${m[1]}/${m[2]}/${m[3]}`:''};
async function pGdelt(q,sig){const t=tmo(sig,7000);
 try{const go=async span=>{const r=await fetch(`https://api.gdeltproject.org/api/v2/doc/doc?query=${encodeURIComponent(q)}&mode=ArtList&maxrecords=8&format=json&sort=DateDesc${span?'&timespan='+span:''}`,{signal:t.signal});
   if(!r.ok)throw new Error('HTTP '+r.status);const txt=await r.text();let j;try{j=JSON.parse(txt)}catch{throw new Error((txt||'رد غير صالح').slice(0,70))}return j.articles||[]};
  let arts=await go('7d');if(!arts.length)arts=await go('');
  return arts.map(x=>({title:x.title,url:x.url,host:x.domain,date:gdDate(x.seendate),snippet:''}))}
 finally{t.done()}}
async function pWiki(q,sig){const t=tmo(sig,7000);
 try{const langs=/[؀-ۿ]/.test(q)?['ar','en']:['en','ar'];
  const parts=await Promise.all(langs.map(async l=>{try{
   const r=await fetch(`https://${l}.wikipedia.org/w/api.php?action=query&format=json&origin=*&formatversion=2&generator=search&gsrsearch=${encodeURIComponent(q)}&gsrlimit=3&prop=extracts|info&exintro=1&explaintext=1&exchars=500&exlimit=max&inprop=url`,{signal:t.signal});
   if(!r.ok)return[];const j=await r.json();
   return(j.query?.pages||[]).sort((a,b)=>a.index-b.index).map(p=>({title:p.title,url:p.fullurl,host:l+'.wikipedia.org',date:'',snippet:(p.extract||'').trim()}))}catch(e){if(t.signal.aborted)throw e;return[]}}));
  return parts.flat().filter(x=>x.title)}
 finally{t.done()}}
async function pTavily(q,sig){const t=tmo(sig,9000);
 try{const h={'Content-Type':'application/json'};if(S.proxyKey)h['x-proxy-key']=S.proxyKey;
  const r=await fetch(S.proxyBase.replace(/\/$/,'')+'/api/search',{method:'POST',headers:h,body:JSON.stringify({query:q}),signal:t.signal});
  if(!r.ok)throw new Error('HTTP '+r.status);const j=await r.json();
  return(j.results||[]).map(x=>({title:x.title||x.url,url:x.url,host:(()=>{try{return new URL(x.url).host}catch{return''}})(),date:(x.date||'').slice(0,10).replace(/-/g,'/'),snippet:(x.content||'').slice(0,500),content:x.content||''}))}
 finally{t.done()}}
/* بيانات لحظية من الخادم (طقس، صرف، مواقيت، إصدارات الحزم): يعيد [] فورًا إن لم يكن السؤال منها */
async function pLive(q,sig){const t=tmo(sig,8000);
 try{const h={'Content-Type':'application/json'};if(S.proxyKey)h['x-proxy-key']=S.proxyKey;
  const r=await fetch(S.proxyBase.replace(/\/$/,'')+'/api/search',{method:'POST',headers:h,body:JSON.stringify({query:q,live:true}),signal:t.signal});
  if(!r.ok)return[];const j=await r.json();
  return(j.results||[]).filter(x=>x.instant).map(x=>({title:x.title,url:x.url,host:(()=>{try{return new URL(x.url).host}catch{return''}})(),date:x.date||'',snippet:x.content,content:x.content,instant:true,prov:'بيانات حية'}))}
 catch{return[]}finally{t.done()}}
const absOf=ii=>{if(!ii)return'';const a=[];for(const[w,ps]of Object.entries(ii))ps.forEach(p=>{a[p]=w});return a.join(' ')};
async function pOpenAlex(q,sig){const t=tmo(sig,7000);
 try{const r=await fetch(`https://api.openalex.org/works?search=${encodeURIComponent(q)}&per-page=8&select=title,doi,id,publication_year,primary_location,abstract_inverted_index`,{signal:t.signal});
  if(!r.ok)throw new Error('HTTP '+r.status);const j=await r.json();
  return(j.results||[]).filter(w=>w.title).map(w=>({title:w.title,url:w.doi||w.primary_location?.landing_page_url||w.id,host:w.primary_location?.source?.display_name||'OpenAlex',date:String(w.publication_year||''),snippet:absOf(w.abstract_inverted_index).slice(0,500)}))}
 finally{t.done()}}
async function pCrossref(q,sig){const t=tmo(sig,7000);
 try{const r=await fetch(`https://api.crossref.org/works?query=${encodeURIComponent(q)}&rows=8&select=title,URL,container-title,issued,abstract`,{signal:t.signal});
  if(!r.ok)throw new Error('HTTP '+r.status);const j=await r.json();
  return((j.message&&j.message.items)||[]).filter(w=>w.title&&w.title[0]).map(w=>({title:w.title[0],url:w.URL,host:(w['container-title']&&w['container-title'][0])||'Crossref',date:String((w.issued&&w.issued['date-parts']&&w.issued['date-parts'][0]&&w.issued['date-parts'][0][0])||''),snippet:(w.abstract||'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim().slice(0,500)}))}
 finally{t.done()}}
async function pHN(q,sig){const t=tmo(sig,7000);
 try{const r=await fetch(`https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(q)}&tags=story&hitsPerPage=5`,{signal:t.signal});
  if(!r.ok)throw new Error('HTTP '+r.status);const j=await r.json();
  return(j.hits||[]).filter(x=>x.url&&x.title).map(x=>({title:x.title,url:x.url,host:(()=>{try{return new URL(x.url).host}catch{return''}})(),date:(x.created_at||'').slice(0,10).replace(/-/g,'/'),snippet:''}))}
 finally{t.done()}}
async function pEPMC(q,sig){const t=tmo(sig,7000);
 try{const r=await fetch(`https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=${encodeURIComponent(q)}&format=json&pageSize=8&resultType=lite`,{signal:t.signal});
  if(!r.ok)throw new Error('HTTP '+r.status);const j=await r.json();
  return((j.resultList&&j.resultList.result)||[]).filter(x=>x.title).map(x=>({title:x.title.replace(/<[^>]+>/g,''),url:x.doi?'https://doi.org/'+x.doi:`https://europepmc.org/article/${x.source}/${x.id}`,host:x.journalTitle||'Europe PMC',date:String(x.pubYear||''),snippet:''}))}
 finally{t.done()}}
async function pDOAJ(q,sig){const t=tmo(sig,7000);
 try{const r=await fetch(`https://doaj.org/api/search/articles/${encodeURIComponent(q)}?pageSize=8`,{signal:t.signal});
  if(!r.ok)throw new Error('HTTP '+r.status);const j=await r.json();
  return(j.results||[]).map(x=>x.bibjson).filter(b=>b&&b.title).map(b=>({title:b.title,url:(b.link&&b.link[0]&&b.link[0].url)||'',host:(b.journal&&b.journal.title)||'DOAJ',date:String(b.year||''),snippet:(b.abstract||'').slice(0,500)})).filter(x=>x.url)}
 finally{t.done()}}
const unesc=x=>String(x||'').replace(/&#39;/g,"'").replace(/&quot;/g,'"').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>');
async function pSE(q,sig){const t=tmo(sig,7000);
 try{const r=await fetch(`https://api.stackexchange.com/2.3/search/advanced?order=desc&sort=relevance&q=${encodeURIComponent(q)}&site=stackoverflow&pagesize=6`,{signal:t.signal});
  if(!r.ok)throw new Error('HTTP '+r.status);const j=await r.json();
  return(j.items||[]).map(x=>({title:unesc(x.title),url:x.link,host:'stackoverflow.com',date:x.creation_date?new Date(x.creation_date*1000).toISOString().slice(0,10).replace(/-/g,'/'):'',snippet:''}))}
 finally{t.done()}}
async function pGH(q,sig){const t=tmo(sig,7000);
 try{const r=await fetch(`https://api.github.com/search/repositories?q=${encodeURIComponent(q)}&per_page=5`,{signal:t.signal});
  if(!r.ok)throw new Error('HTTP '+r.status);const j=await r.json();
  return(j.items||[]).map(x=>({title:x.full_name,url:x.html_url,host:'github.com',date:(x.pushed_at||'').slice(0,10).replace(/-/g,'/'),snippet:(x.description||'').slice(0,300)}))}
 finally{t.done()}}
async function doSearch(q,sig,deep,code){
 const q0=String(q).replace(/\s+/g,' ').trim().slice(0,160);
 /* عبارات متعددة تلقائيًا: الأصلية + الكلمات المفتاحية المستخرجة + نسخة «أحدث» للاستعلامات الخبرية */
 const kws=kwOf(q0);
 const newsy=/أخبار|اليوم|الآن|جديد|حدث|انتخاب|نتائج|latest|news|today|now|update|202[5-6]/i.test(q0);
 const academic=/بحث|دراس|علم|مجل|طب|ورقة|جامع|إحصاء|research|study|paper|journal|doi|clinical|meta|statistic/i.test(q0);
 const vars=[...new Set([q0,kws,newsy?kws+' 2026':''].filter(x=>x&&x.length>=3))].slice(0,3);
 const provs=[];if(S.mode==='proxy'&&cfg.hasSearch)provs.push(['الإنترنت',pTavily]);
 provs.push(['GDELT',pGdelt],['ويكيبيديا',pWiki]);
 if(deep||academic)provs.push(['OpenAlex',pOpenAlex],['Crossref',pCrossref],['DOAJ',pDOAJ],['EuropePMC',pEPMC]);
 if(deep||newsy)provs.push(['HN',pHN]);
 if(code)provs.push(['StackOverflow',pSE],['GitHub',pGH]);
 const jobs=[];vars.forEach(v=>provs.forEach(p=>jobs.push([p[0],p[1],v])));
 const report=[],items=[],seen=new Set();let fin=false;
 const liveP=S.mode==='proxy'&&cfg.hasSearch?pLive(q0,sig):Promise.resolve([]);
 /* لا ننتظر أبطأ مصدر: نُنهي بعد مهلة قصيرة من أول نتائج، أو عند السقف الزمني */
 await new Promise(resolve=>{let pend=jobs.length,tm=0,cap=0;const end=()=>{if(fin)return;fin=true;clearTimeout(tm);clearTimeout(cap);resolve()};
  cap=setTimeout(end,deep?9000:7000);
  jobs.forEach(([name,f,v])=>{
   f(v,sig).then(res=>{if(fin)return;const r=report.find(x=>x.name===name);if(r){r.count=(r.count||0)+res.length}else report.push({name,ok:true,count:res.length});
    res.forEach(x=>{if(x.url&&!seen.has(x.url)){seen.add(x.url);x.prov=name;items.push(x)}});
    if(items.length&&!tm)tm=setTimeout(end,deep?2500:1500)})
    .catch(e=>{if(fin)return;const msg=(e&&e.name==='AbortError')?'انتهت المهلة':(e&&e.message)||'فشل';const r=report.find(x=>x.name===name);
     if(r){if(r.ok!==false){r.ok=false;r.error=msg}}else report.push({name,ok:false,error:msg})})
    .finally(()=>{if(--pend===0)end()})})});
 if(sig.aborted){const e=new Error('أوقفه المستخدم');e.aborted=true;throw e}
 /* ترتيب متقدم: تطابق الكلمات المفتاحية + وجود ملخص + الحداثة + حد أدنى من التنوع بين المواقع */
 const qk=new Set(kws.split(' ').filter(w=>w.length>2));
 const ranked=items.map(x=>{const hay=(x.title+' '+(x.snippet||'')).toLowerCase();let sc=0;
  qk.forEach(w=>{if(hay.includes(w))sc+=2});if((x.snippet||'').length>60)sc+=1;if(/202[4-6]/.test(x.date||''))sc+=1.5;
  if(/wikipedia\.org/.test(x.host||''))sc+=1;return{x,sc}}).sort((a,b)=>b.sc-a.sc);
 const cnt={},out=[];for(const r of ranked){const h=r.x.host||'?';cnt[h]=(cnt[h]||0)+1;
  if(cnt[h]<=2){out.push(r.x);if(out.length>=(deep?26:12))break}}
 const live=await liveP;if(live.length){report.push({name:'بيانات حية',ok:true,count:live.length});const lu=new Set(live.map(x=>x.url));return{items:[...live,...out.filter(x=>!lu.has(x.url))],report}}
 return{items:out,report}}
async function readServer(s,sig,L){
 const t=tmo(sig,9000);
 try{const h={'Content-Type':'application/json'};if(S.proxyKey)h['x-proxy-key']=S.proxyKey;
  const r=await fetch(S.proxyBase.replace(/\/$/,'')+'/api/read',{method:'POST',headers:h,body:JSON.stringify({url:s.url,max:L}),signal:t.signal});
  if(!r.ok)throw new Error('HTTP '+r.status);const j=await r.json();
  if(j.error||!j.text)throw new Error(j.error||'صفحة فارغة');return j.text}
 finally{t.done()}}
async function readSource(s,sig,deep){
 const L=deep?5000:6000;
 if(s.instant&&s.content)return s.content;
 if(s.content&&s.content.length>=1500)return s.content.slice(0,L);
 if(S.mode==='proxy'&&cfg.hasRead&&!/\.wikipedia\.org$/.test(s.host||'')){try{return await readServer(s,sig,L)}catch(e){if(sig.aborted)throw e}}
 if(s.content)return s.content.slice(0,L);
 try{return await readSource0(s,sig,L)}catch(e){if(sig.aborted)throw e;if((s.snippet||'').length>80)return '(تعذّر فتح الصفحة كاملة؛ هذا ملخصها) '+s.snippet;throw e}}
async function readSource0(s,sig,L){
 const t=tmo(sig,7000);
 try{
  if(/\.wikipedia\.org$/.test(s.host)){const l=s.host.split('.')[0];
   const r=await fetch(`https://${l}.wikipedia.org/w/api.php?action=query&format=json&origin=*&formatversion=2&prop=extracts&explaintext=1&exchars=4000&redirects=1&titles=${encodeURIComponent(s.title)}`,{signal:t.signal});
   if(!r.ok)throw new Error('HTTP '+r.status);const j=await r.json();const x=(j.query?.pages?.[0]?.extract||'').trim();if(!x)throw new Error('صفحة فارغة');return x}
  const r=await fetch('https://r.jina.ai/'+s.url,{signal:t.signal,headers:{Accept:'text/plain'}});
  if(!r.ok)throw new Error('HTTP '+r.status);const x=(await r.text()).trim();if(!x)throw new Error('صفحة فارغة');return x.slice(0,L)}
 finally{t.done()}}
