'use strict';
/* تحويل Markdown
   ملف عادي (ليس وحدة): تتشارك الملفات النطاق العام بترتيب التحميل في index.html. */
/* ═══════════════ Markdown ═══════════════ */
function inline(s,n){s=esc(s);const cd=[];s=s.replace(/`([^`]+)`/g,(m,c)=>{cd.push(c);return`\u0001${cd.length-1}\u0001`});
 s=s.replace(/\*\*(?=\S)(.+?)(?<=\S)\*\*/g,'<strong>$1</strong>').replace(/~~(?=\S)(.+?)(?<=\S)~~/g,'<del>$1</del>');
 s=s.replace(/(^|[\s(،:])\*(?=[^\s*])([^*\n]*?[^\s*])\*(?![*\w])/g,'$1<em>$2</em>');
 s=s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)"]+)\)/g,'<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
 if(n)s=s.replace(/\[(\d{1,2})\]/g,(m,d)=>+d>=1&&+d<=n?`<button class="cite" data-act="cite" data-n="${d}">${d}</button>`:m);
 return s.replace(/\u0001(\d+)\u0001/g,(m,i)=>`<code>${cd[i]}</code>`)}
const extOf=l=>({html:'index.html',js:'script.js',javascript:'script.js',ts:'script.ts',py:'script.py',python:'script.py',css:'style.css',json:'data.json',sh:'script.sh',bash:'script.sh',sql:'query.sql',java:'Main.java',c:'main.c',cpp:'main.cpp',md:'notes.md'}[(l||'').toLowerCase()]||'code.txt');
