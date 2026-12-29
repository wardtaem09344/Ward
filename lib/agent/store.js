// تخزين المهمة وحالتها في Redis وقراءة/كتابة المحادثات
// جزء من agent.js (انظر agent.js لخريطة الأجزاء). لا حالة عامة مشتركة بين الأجزاء إلا عبر الاستيراد.
const db = require('../db.js');
const CV = require('../convos.js');
const { TTL, jk } = require('./util.js');

/* ───────── تخزين المهمة ───────── */
const loadJob = (id) => db.jget(jk(id));
const loadSt = (id) => db.jget(jk(id) + ':st');
// مفتاح نسخة صغير بجانب المهمة: استطلاع العميل «لا جديد» يقرأه وحده (بايتات) بدل سحب وثيقة المهمة كاملة كل ~0.5 ثانية
const verStr = (job) => `${job.ver || 0}|${job.status || ''}|${job.hb || 0}|${String(job.email || '').trim().toLowerCase()}`;
const saveJob = (job) => db.pipe([['SET', jk(job.id), db.pack(job), 'EX', String(TTL)], ['SET', jk(job.id) + ':v', verStr(job), 'EX', String(TTL)]]);
const saveSt = (id, st) => db.jset(jk(id) + ':st', st, TTL);

const convoGet = (email, id) => CV.get(email, id);
const convoPut = (email, c) => CV.put(email, c);

module.exports = { convoGet, convoPut, loadJob, loadSt, saveJob, saveSt };
