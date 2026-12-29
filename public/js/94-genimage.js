/* إنشاء الصور (مجاني عبر /api/image): ورقة سفلية بوصف نصي ← معاينة ← إضافة للمحادثة */
let genBusy=false;
function genSave(g){if(!g||!g.img)return;const a=document.createElement('a');a.href=g.img;a.download=((g.prompt||'image').slice(0,40).replace(/[\\/:*?"<>|\s]+/g,'-')||'image')+'.jpg';document.body.appendChild(a);a.click();a.remove()}
function genView(g){if(!g||!g.img)return;const d=document.createElement('div');d.className='gview';d.innerHTML=`<img src="${esc(g.img)}" alt=""><button class="ib" aria-label="إغلاق">${ic('close',22)}</button>`;d.onclick=()=>d.remove();document.body.appendChild(d)}
async function genRequest(prompt){
 const r=await fetch('/api/image',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({prompt})});
 const j=await r.json().catch(()=>({}));if(!r.ok||!j.img)throw new Error(j.error||'تعذّر إنشاء الصورة');return j}
function openGenImage(pre){
 if(document.querySelector('.gsheet'))return;
 const d=document.createElement('div');d.className='gsheet';
 d.innerHTML=`<div class="gbox"><div class="ghd"><b>إنشاء صورة</b><button class="ib" data-x aria-label="إغلاق">${ic('close',20)}</button></div>
 <textarea class="gta" rows="3" placeholder="صِف الصورة التي تريدها… مثال: قطة برتقالية تقرأ كتابًا على شرفة عند الغروب" maxlength="600"></textarea>
 <div class="gst"></div><div class="gpv" hidden><img alt=""></div>
 <div class="gbt"><button class="gb pri" data-go>إنشاء</button><button class="gb" data-add hidden>إضافة للمحادثة</button></div></div>`;
 document.body.appendChild(d);
 const ta2=d.querySelector('.gta'),st=d.querySelector('.gst'),pv=d.querySelector('.gpv'),go=d.querySelector('[data-go]'),add=d.querySelector('[data-add]');let res=null,ptxt='';
 if(pre)ta2.value=pre;setTimeout(()=>ta2.focus(),50);
 d.addEventListener('click',async e=>{
  if(e.target===d||e.target.closest('[data-x]')){d.remove();return}
  if(e.target.closest('[data-go]')){const p=ta2.value.trim();if(!p||genBusy)return;genBusy=true;ptxt=p;go.disabled=true;add.hidden=true;pv.hidden=true;st.className='gst busy';st.textContent='جارٍ الإنشاء… قد يستغرق 10–20 ثانية';
   try{res=await genRequest(p);pv.querySelector('img').src=res.img;pv.hidden=false;st.className='gst';st.textContent='';add.hidden=false;go.textContent='إعادة الإنشاء'}
   catch(er){st.className='gst err';st.textContent=er.message}
   genBusy=false;go.disabled=false}
  if(e.target.closest('[data-add]')&&res){
   if(!cur){cur={id:uuidv7(),sid:uuidv7(),title:ptxt.slice(0,40),created:Date.now(),messages:[]};convos.unshift(cur)}
   cur.messages.push({role:'user',id:uuidv7(),text:'🎨 '+ptxt,files:[],ts:Date.now()});
   cur.messages.push({role:'assistant',id:uuidv7(),status:'done',answer:'',items:[],sources:[],ui:{},afiles:[],fb:0,gen:[{img:res.img,prompt:ptxt,orig:ptxt}],ts:Date.now()});
   saveC();renderChat(true);d.remove()}})}
