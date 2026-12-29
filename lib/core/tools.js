// أدوات مساعدة: قائمة المهام todo، اقتطاع المخرجات، لقطات الشاشة، دمج HTML
// جزء من core.js (انظر core.js لخريطة الأجزاء). لا حالة عامة مشتركة بين الأجزاء إلا عبر الاستيراد.
const { extLang } = require('./text.js');

/* قائمة مهام متتالية (فكرة todo_write من DeepSeek Harness): <todo>[x]/[~]/[ ] نص</todo> */
const TODORE=/<todo>([\s\S]*?)(<\/todo>|$)/g;
function parseTodo(raw){let list=null;
 const clean=raw.replace(TODORE,(m,b,end)=>{if(!end)return'';const L=[];for(const ln of b.split('\n')){const x=/^\s*(?:[-*]\s*)?\[([ xX~>\-]?)\]\s*(.+?)\s*$/.exec(ln);if(!x)continue;const c=x[1].toLowerCase();L.push({t:x[2].slice(0,160),s:c==='x'?'done':(c==='~'||c==='>')?'doing':'todo'})}
  if(L.length)list=L;return''});
 if(list){let seen=false;list.forEach(x=>{if(x.s==='doing'){if(seen)x.s='todo';seen=true}});if(!seen){const f=list.find(x=>x.s==='todo');if(f&&list.some(x=>x.s==='done')||f)if(f)f.s='doing'}}
 return{list,clean}}
function todoFeedback(list){const d=list.filter(x=>x.s==='done').length,cur=list.find(x=>x.s==='doing');
 return `✓ قائمة المهام: ${d} من ${list.length} مكتملة.${cur?` الخطوة الحالية: «${cur.t}» — نفّذها الآن ثم حدّث القائمة.`:d===list.length?' اكتملت كل الخطوات: افحص النتيجة النهائية ثم اكتب الرد.':''}`}
/* اقتطاع المخرجات الطويلة مع تلميح للاسترجاع (فكرة spill من DeepSeek Harness) */
function clipOut(t,lim,hint){t=String(t);lim=lim||6000;if(t.length<=lim)return t;const h=Math.round(lim*.62),e=lim-h;
 return t.slice(0,h)+`\n… [حُذف ${t.length-lim} حرفًا من الوسط${hint?'؛ '+hint:''}] …\n`+t.slice(-e)}
/* ───── لقطة الشاشة: وسم <screenshot file="index.html" width="390" height="844" full="yes"/> ───── */
const SHOTG=()=>/<screenshot\b([^>]*?)(?:\/>|>\s*<\/screenshot>)/g;
const SHOTOPEN=/<screenshot\b[^>]*$/;
/* توليد صورة: <image>وصف الصورة</image> */
const IMGG=()=>/<image\b[^>]*>([\s\S]*?)<\/image>/g;
function shotAttrs(a){const o={};String(a||'').replace(/(\w+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>\/]+))/g,(m,k,v1,v2,v3)=>{o[k.toLowerCase()]=(v1??v2??v3??'').trim()});
 return{file:o.file||o.name||o.path||'',url:o.url||o.href||'',width:o.width||o.w||'',height:o.height||o.h||'',full:/^(yes|true|1|full|نعم)$/i.test(o.full||o.fullpage||''),selector:(o.selector||o.sel||o.element||'').slice(0,160),scroll:(o.scroll||o.y||'').slice(0,20),click:(o.click||'').slice(0,160),wait:o.wait||''}}
/* آخر موضع تنتهي فيه أداة (run/browse/screenshot) خارج <think> */
function toolEnd(t){const z=String(t).replace(/<think>[\s\S]*?(?:<\/think>|$)/g,m=>' '.repeat(m.length));let e=-1,m;const re=/<\/(?:run|browse|image)>|<screenshot\b[^>]*?(?:\/>|>\s*<\/screenshot>)/g;while((m=re.exec(z)))e=m.index+m[0].length;return e}
/* يدمج ملفات CSS/JS/SVG المرتبطة من ملفات المحادثة داخل صفحة HTML واحدة لتُعرض في المتصفح */
function bundleHtml(name,get){const html=get(name);if(html==null)return null;
 const base=n=>String(n||'').split(/[?#]/)[0].replace(/^\.?\//,'').replace(/^\//,'');
 const find=n=>{const b=base(n);if(!b||/^(?:[a-z]+:)?\/\//i.test(n)||/^data:/i.test(n))return null;let c=get(b);if(c==null)c=get(b.split('/').pop());return c};
 const noEnd=c=>String(c).replace(/<\/(script|style)/gi,'<\\/$1');
 let h=html.replace(/<link\b[^>]*>/gi,m=>{if(!/rel\s*=\s*["']?stylesheet/i.test(m))return m;const hr=/href\s*=\s*["']([^"']+)["']/i.exec(m);const c=hr&&find(hr[1]);return c!=null?`<style>${noEnd(c)}</style>`:m})
  .replace(/<script\b([^>]*)\bsrc\s*=\s*["']([^"']+)["']([^>]*)>\s*<\/script>/gi,(m,a,src,b)=>{const c=find(src);return c!=null?`<script${(a+b).replace(/\s*\b(?:defer|async)\b/gi,'')}>${noEnd(c)}</script>`:m})
  .replace(/(<img\b[^>]*\bsrc\s*=\s*["'])([^"']+\.svg)(["'])/gi,(m,a,src,z)=>{const c=find(src);return c!=null?a+'data:image/svg+xml;base64,'+Buffer.from(c).toString('base64')+z:m});
 return h}
function shotHtml(name,get){const e=extLang(name);
 if(e==='svg'){const c=get(name);return c==null?null:`<!doctype html><meta charset="utf-8"><body style="margin:0;background:#fff;display:grid;place-items:center;min-height:100vh">${c}</body>`}
 if(e==='html'||e==='htm')return bundleHtml(name,get);
 if(e==='md'||e==='txt'||e==='css'||e==='js'){return null}
 return null}

module.exports = { IMGG, SHOTG, SHOTOPEN, bundleHtml, clipOut, parseTodo, shotAttrs, shotHtml, todoFeedback, toolEnd };
