/* وضع «إنشاء صور»: من + ← المزيد ← إنشاء صور؛ تظهر شريحة زرقاء في الصندوق، تكتب الوصف فقط وترسل، فيظهر مربع متوهج ثم الصورة */
let IMGMODE=false;const genInflight=new Set();
function imgQuota(){fetch('/api/image').then(r=>r.json()).then(j=>{const q=$('#imq');if(q&&j&&j.left!=null)q.textContent=`متبقي لك ${j.left} من ${j.limit} صور (كل 5 ساعات)`}).catch(()=>{})}
function setImgMode(on){IMGMODE=!!on;const box=$('#imode');if(!box)return;box.hidden=!IMGMODE;cbox.classList.toggle('imgm',IMGMODE);
 if(IMGMODE){box.innerHTML=`<small id="imq"></small>`;imgQuota();setTimeout(()=>ta.focus(),30)}
 else box.innerHTML='';
 try{renderModeChip()}catch{}try{syncComposer()}catch{}try{updateSend()}catch{}}
document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('[data-imgx]'))setImgMode(false)});
function genApply(m,gi,p){return genRequest(p).then(r=>{m.gen[gi]={img:r.img,prompt:p,orig:p,left:r.left,limit:r.limit}}).catch(er=>{m.gen[gi]={err:er.message||'تعذّر إنشاء الصورة',prompt:p,orig:p}})}
async function genRun(m,gi,p){genInflight.add(m.id);try{await genApply(m,gi,p)}finally{genInflight.delete(m.id)}saveC();renderChat(true)}
function imgSend(text){
 if(isRun()){toast('انتظر انتهاء الرد الحالي');return}
 if(!cur){cur={id:uuidv7(),sid:uuidv7(),title:'',created:Date.now(),messages:[]};convos.unshift(cur)}
 if(!cur.title)cur.title=text.slice(0,40);
 const am={role:'assistant',id:uuidv7(),status:'done',answer:'',items:[],sources:[],ui:{},afiles:[],fb:0,gen:[{pending:true,prompt:text,orig:text}],ts:Date.now()};
 cur.messages.push({role:'user',id:uuidv7(),text,files:[],ts:Date.now()},am);
 genInflight.add(am.id);ta.value='';grow();setImgMode(false);saveC();renderChat(true);genRun(am,0,text)}
function genRetry(m,gi){const g=m.gen&&m.gen[gi];if(!g||genInflight.has(m.id))return;const p=g.orig||g.prompt;m.gen[gi]={pending:true,prompt:p,orig:p};genInflight.add(m.id);renderChat(true);genRun(m,gi,p)}
/* بطاقة الصورة: مربع شفاف متوهج أثناء الإنشاء، أو خطأ مع إعادة، أو الصورة نفسها */
function genCard(m,g,gi){
 if(g.pending&&genInflight.has(m.id))return`<div class="gpend" role="status" aria-label="جارٍ إنشاء الصورة"><i class="gpo"></i><span>جارٍ إنشاء الصورة…</span></div>`;
 if(g.pending||g.err)return`<div class="gerr"><span>${esc(g.err||'انقطع الإنشاء قبل أن يكتمل')}</span><button class="gb" data-act="gen-again" data-g="${gi}">${ic('refresh',16)}<span>إعادة</span></button></div>`;
 return`<figure class="gimg"><img src="${esc(g.img)}" alt="${esc(g.prompt||'')}" data-act="gen-open" data-g="${gi}"><figcaption>${esc(g.prompt||'')}${g.left!=null?` · متبقي ${g.left}/${g.limit}`:''}</figcaption><div class="gact"><button class="gb" data-act="gen-save" data-g="${gi}">${ic('download',16)}<span>حفظ</span></button><button class="gb" data-act="gen-again" data-g="${gi}">${ic('refresh',16)}<span>إعادة</span></button></div></figure>`}
