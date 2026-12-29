// منطق الوكيل المشترك (منقول من الواجهة): قواعد الرد، تحليل الوسوم، عمليات الملفات، الفروقات.
// لا يحتوي على أي حالة عامة: كل دالة تتلقى ما تحتاجه (إعدادات المهمة S).
// خريطة الأجزاء (lib/core/):
//   models.js  النماذج وتوحيد صيغ الأدوات وparseRound   | prompts.js  قواعد الرد والتعليمات
//   text.js    أدوات نصية وسجل المحادثة وكشف الشيفرة     | files.js    ملفات المحادثة وتطبيق التعديلات وفصل العمليات
//   diff.js    فرق الأسطر                                | ops.js      تسلسل العمليات الحية
//   tools.js   todo واقتطاع المخرجات ولقطات الشاشة        | exec.js     تنفيذ عملية ملف doOp وopsFeedback
// هذا الملف مجمّع فقط: يعيد تصدير نفس الواجهة القديمة، فلا يتغير أي require في بقية المشروع.
const { BROWSER_RULES, CODE_RULES, FILE_RULES, REMIND, SHELL_RULES, SHOT_RULES, IMG_RULES, rules } = require('./core/prompts.js');
const { IMGG, SHOTG, SHOTOPEN, bundleHtml, clipOut, parseTodo, shotAttrs, shotHtml, todoFeedback, toolEnd } = require('./core/tools.js');
const { applyEdits, checkFile, filesCtx, latestFile, splitOps, upFile } = require('./core/files.js');
const { VIEWMAX, defAns, doOp, opsFeedback } = require('./core/exec.js');
const { MB, MINFO, MODELS, NOTOOLRE, TOOLRE, normTools, parseRound, uuidv7 } = require('./core/models.js');
const { FENCE, STOPW, extLang, finalText, findBadCode, fixPrompt, fmtSrc, fsleep, histText, isCodeTask, isTrivial, kwOf, normQ, similarQ, userPrompt } = require('./core/text.js');
const { diffLines } = require('./core/diff.js');
const { FOPEN, compactRaw, extOf, fenceToFiles, hasCut, latestInMsg, liveOpsOf, opSeq, stripT } = require('./core/ops.js');

module.exports = { SHOT_RULES, IMG_RULES, IMGG, SHOTG, SHOTOPEN, shotAttrs, toolEnd, bundleHtml, shotHtml, upFile, VIEWMAX, REMIND, normTools, NOTOOLRE, BROWSER_RULES, SHELL_RULES,
  uuidv7, MODELS, MB, MINFO, TOOLRE, parseRound, FILE_RULES, CODE_RULES, rules, userPrompt, finalText, histText, fmtSrc,
  FENCE, STOPW, kwOf, isCodeTask, isTrivial, normQ, similarQ, fixPrompt, findBadCode,
  fsleep, extLang, checkFile, applyEdits, filesCtx, latestFile, splitOps, parseTodo, todoFeedback, clipOut, diffLines, latestInMsg, stripT, hasCut, FOPEN,
  fenceToFiles, opSeq, compactRaw, liveOpsOf, defAns, doOp, opsFeedback, extOf,
};
