// الوكيل على الخادم: ينفّذ المهمة كاملة (تفكير، بحث، قراءة، ملفات) دون الحاجة لبقاء المتصفح،
// ويحفظ حالته في Redis ليكمل عبر عدة استدعاءات (checkpoint) حتى لو تجاوزت المهمة حد دالة واحدة.
//
// هذا الملف واجهة تجمع الأجزاء (التصدير كما كان تمامًا). الأجزاء في lib/agent/:
//   util.js     ثوابت المهل ومفاتيح المهام وفئة Stop
//   store.js    تخزين المهمة وحالتها (Redis) وقراءة/كتابة المحادثات
//   model.js    الاتصال بالنموذج وبث الرد
//   web.js      البحث والقراءة على الخادم
//   project.js  ملفات المشروع ونظام الملفات الافتراضي
//   loop.js     حلقة الوكيل agentRun (التفكير والأدوات والملفات والطرفية)  ← أكبر جزء
//   runner.js   تشغيل المهمة (استدعاء واحد)، ختمها، إيقافها، إطلاق استدعاء الاستئناف
const { finalizeJob, kick, runJob, stopDead } = require('./agent/runner.js');
const { convoGet, convoPut, loadJob, loadSt, saveJob, saveSt } = require('./agent/store.js');
const { STALE_MS, TTL, jk } = require('./agent/util.js');

module.exports = { runJob, stopDead, finalizeJob, loadJob, loadSt, saveJob, saveSt, kick, convoGet, convoPut, STALE_MS, jk, TTL };
