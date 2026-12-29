// ملفات المشروع ونظام الملفات الافتراضي فوق ملفات المحادثة
// جزء من agent.js (انظر agent.js لخريطة الأجزاء). لا حالة عامة مشتركة بين الأجزاء إلا عبر الاستيراد.
const K = require('../core.js');
const CV = require('../convos.js');
const { convoGet } = require('./store.js');

// ملفات المشروع: آخر نسخة من كل ملف في محادثات المشروع الأخرى (للقراءة والتعديل؛ التعديل ينشئ نسخة في المحادثة الحالية)
async function projFiles(email, convo) {
  const all = (await CV.list(email)).filter((c) => c && c.proj === convo.proj && c.id !== convo.id).sort((x, y) => (y.upd || y.created || 0) - (x.upd || x.created || 0)).slice(0, 15);
  const mp = new Map(); let total = 0;
  for (const meta of all) {
    const c = await convoGet(email, meta.id); if (!c) continue;
    for (let i = c.messages.length - 1; i >= 0; i--) for (const f of ((c.messages[i].afiles || []).slice().reverse())) {
      const k = f.name.toLowerCase(); if (f.state !== 'done' || mp.has(k) || total > 3e6) continue;
      mp.set(k, { name: f.name, content: f.content, ver: f.ver || 1, state: 'done', fromProject: true }); total += (f.content || '').length;
    }
  }
  return [...mp.values()];
}

// نظام ملفات افتراضي فوق ملفات المحادثة: القراءة من آخر نسخة، والكتابة تنشئ نسخة جديدة عبر doOp (فتظهر بطاقة وفرق في الواجهة)
function shellFs(convo, a) {
  const latest = () => { const mp = new Map(); (convo._pf || []).forEach((f) => mp.set(f.name.toLowerCase(), f)); convo.messages.forEach((m) => { if (m.role === 'user') (m.files || []).forEach((f, j) => { const w = K.upFile(f, j); if (w) mp.set(w.name.toLowerCase(), w); }); (m.afiles || []).forEach((f) => { if (f.state === 'done') mp.set(f.name.toLowerCase(), f); }); }); (a.afiles || []).forEach((f) => { if (f.state === 'done') mp.set(f.name.toLowerCase(), f); }); return mp; };
  return {
    names: () => [...latest().values()].map((f) => f.name),
    read: (n) => { const f = latest().get(String(n).toLowerCase()); return f ? f.content : null; },
    write: (n, content) => { const ex = latest().has(n.toLowerCase()); K.doOp(convo, a, { t: 'file', name: n, content, pre: ex ? 'تحديث عبر الطرفية' : 'إنشاء عبر الطرفية' }); },
  };
}

module.exports = { projFiles, shellFs };
