// فرق أسطر سريع ودقيق (LIS) للملفات الكبيرة
// جزء من core.js (انظر core.js لخريطة الأجزاء). لا حالة عامة مشتركة بين الأجزاء إلا عبر الاستيراد.

/* فرق أسطر سريع ودقيق حتى للملفات الكبيرة: نقاط ارتكاز فريدة (patience) ثم LCS للفجوات الصغيرة */
function lisIdx(arr){ // أطول تتابع متزايد؛ arr عناصر {x,y} مرتبة حسب x
 const n=arr.length,tails=[],prev=new Array(n).fill(-1);
 for(let i=0;i<n;i++){let lo=0,hi=tails.length;while(lo<hi){const m=(lo+hi)>>1;if(arr[tails[m]].y<arr[i].y)lo=m+1;else hi=m}
  if(lo>0)prev[i]=tails[lo-1];tails[lo]=i}
 const out=[];let k=tails.length?tails[tails.length-1]:-1;while(k>=0){out.push(arr[k]);k=prev[k]}return out.reverse()}
function diffRange(X,Y,out,depth){
 let i=0;while(i<X.length&&i<Y.length&&X[i]===Y[i]){out.push({t:' ',s:X[i]});i++}
 let ex=X.length,ey=Y.length;const tail=[];while(ex>i&&ey>i&&X[ex-1]===Y[ey-1]){tail.push({t:' ',s:X[ex-1]});ex--;ey--}
 const x=X.slice(i,ex),y=Y.slice(i,ey);
 if(!x.length||!y.length){x.forEach(t=>out.push({t:'-',s:t}));y.forEach(t=>out.push({t:'+',s:t}))}
 else if(x.length*y.length<=250000){const n=x.length,m=y.length,W=m+1,dp=new Uint32Array((n+1)*W);
  for(let r=n-1;r>=0;r--)for(let c=m-1;c>=0;c--)dp[r*W+c]=x[r]===y[c]?dp[(r+1)*W+c+1]+1:Math.max(dp[(r+1)*W+c],dp[r*W+c+1]);
  let r=0,c=0;while(r<n&&c<m){if(x[r]===y[c]){out.push({t:' ',s:x[r]});r++;c++}else if(dp[(r+1)*W+c]>=dp[r*W+c+1]){out.push({t:'-',s:x[r]});r++}else{out.push({t:'+',s:y[c]});c++}}
  while(r<n)out.push({t:'-',s:x[r++]});while(c<m)out.push({t:'+',s:y[c++]})}
 else{ // كبير: نقاط ارتكاز فريدة في الطرفين
  const cx=new Map(),cy=new Map(),py=new Map();
  x.forEach(l=>cx.set(l,(cx.get(l)||0)+1));y.forEach((l,j)=>{cy.set(l,(cy.get(l)||0)+1);py.set(l,j)});
  const cand=[];x.forEach((l,k)=>{if(cx.get(l)===1&&cy.get(l)===1)cand.push({x:k,y:py.get(l)})});
  const anc=depth>40?[]:lisIdx(cand);
  if(!anc.length){x.forEach(t=>out.push({t:'-',s:t}));y.forEach(t=>out.push({t:'+',s:t}))}
  else{let px=0,pyy=0;for(const a of anc){diffRange(x.slice(px,a.x),y.slice(pyy,a.y),out,depth+1);out.push({t:' ',s:x[a.x]});px=a.x+1;pyy=a.y+1}diffRange(x.slice(px),y.slice(pyy),out,depth+1)}}
 for(let k=tail.length-1;k>=0;k--)out.push(tail[k])}
function diffLines(a,b){const A=a==null?[]:a.split('\n'),B=b.split('\n');
 const all=[];diffRange(A,B,all,0);
 let first=-1,last=0,add=0,del=0,bi=0,inRun=false;const hunks=[];all.forEach(l=>{if(l.t==='+'||l.t==='-'){if(!inRun){inRun=true;if(hunks.length<400)hunks.push(bi+1)}}else inRun=false;if(l.t==='+'){add++;if(first<0)first=bi;last=bi+1;bi++}else if(l.t==='-'){del++;if(first<0)first=bi;last=Math.max(last,bi)}else bi++});
 if(first<0)first=0;
 // نعرض المناطق المتغيّرة مع سياق سطرين، ونطوي الأجزاء غير المتغيّرة الطويلة
 const lines=[];const ctx=2;let k=0;
 while(k<all.length){if(all[k].t!==' '){lines.push(all[k]);k++;continue}
  let e=k;while(e<all.length&&all[e].t===' ')e++;const run=e-k;
  if(a==null||run<=ctx*2+1){for(let q=k;q<e;q++)lines.push(all[q])}
  else{if(k>0)for(let q=k;q<k+ctx;q++)lines.push(all[q]);lines.push({t:'…',s:`… ${k>0&&e<all.length?run-ctx*2:run-ctx} سطرًا دون تغيير`});if(e<all.length)for(let q=e-ctx;q<e;q++)lines.push(all[q])}
  k=e}
 const tot=lines.length;let out=lines;if(tot>220){out=lines.slice(0,220);out.push({t:'…',s:`… و${tot-220} سطرًا إضافيًا`})}
 return{add,del,lines:out,first,last,hunks}}

module.exports = { diffLines };
