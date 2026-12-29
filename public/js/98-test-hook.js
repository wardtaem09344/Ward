'use strict';
/* خطّاف الاختبار: يعمل فقط عند aim.__test=1 (يكشف دوال للاختبارات الآلية). يُحمَّل أخيرًا لأنه يشير لدوال من ملفات لاحقة.
   ملف عادي (ليس وحدة): تتشارك الملفات النطاق العام بترتيب التحميل في index.html. */
try{if(localStorage.getItem('aim.__test')==='1'){window.__md=md;window.__ah=assistantHtml;window.__t={get cfg(){return cfg},renderNotice,renderTabs,setMode,openSum,renderChat,rerender,updateLive,newChat:()=>{try{return typeof newConvo==='function'?newConvo():null}catch{}},get cur(){return cur},set cur(v){cur=v},get convos(){return convos}}}}catch{}
