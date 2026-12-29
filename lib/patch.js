// apply_patch: تعديل عدّة ملفات وأجزاء دفعة واحدة بصيغة Codex.
// منقول (مع تكييف إلى JavaScript) من مشروع DeepSeek Harness — packages/fs/fs-patch
// (https://github.com/deepseek-ai/deepseek-harness، رخصة MIT) الذي يتبع محلّل OpenAI Codex (Apache-2.0).
// الصيغة:
//   *** Begin Patch
//   *** Add File: path          (كل سطر يبدأ بـ +)
//   *** Update File: path       ثم مقاطع @@ [سياق] بأسطر ' ' سياق و '-' حذف و '+' إضافة
//   *** End Patch
'use strict';
const BEGIN = '*** Begin Patch', END = '*** End Patch', EOFM = '*** End of File', MOVE = '*** Move to: ', ADD = '*** Add File: ', DELETE = '*** Delete File: ', UPDATE = '*** Update File: ';
const WS = /\s/;
const trimEnd = (v) => v.replace(/\s+$/u, '');
const trim = (v) => v.replace(/^\s+/u, '').replace(/\s+$/u, '');
class PatchParseError extends Error { constructor(n, reason) { super(`رقعة غير صالحة عند السطر ${n}: ${reason}`); this.lineNumber = n; } }

function patchLines(patch) {
  const lead = patch.length - patch.replace(/^\s+/u, '').length;
  const offset = patch.slice(0, lead).split('\n').length - 1;
  let lines = trim(patch).split(/\r?\n/u).map((text, i) => ({ text, number: offset + i + 1 }));
  const first = lines[0], last = lines[lines.length - 1];
  if (['<<EOF', "<<'EOF'", '<<"EOF"'].includes(first.text) && last.text.endsWith('EOF') && lines.length >= 4) lines = lines.slice(1, -1);
  if (trim(lines[0].text) !== BEGIN) throw new PatchParseError(lines[0].number, `يجب أن تبدأ الرقعة بـ '${BEGIN}'`);
  if (trim(lines[lines.length - 1].text) !== END) throw new PatchParseError(lines[lines.length - 1].number, `يجب أن تنتهي الرقعة بـ '${END}'`);
  return lines.map((l, i) => (i < lines.length - 1 ? { ...l, text: l.text.replace(/\r$/u, '') } : l));
}
const emptyHunk = (h) => !h.oldLines.length && !h.newLines.length;
const newHunk = (n) => ({ lineNumber: n, oldLines: [], newLines: [], newCtx: [], isEndOfFile: false });
function ensureUpdate(op, n) {
  if (!op || op.kind !== 'update') return;
  const last = op.hunks[op.hunks.length - 1];
  if (!last) throw new PatchParseError(op.lineNumber, `تحديث «${op.path}» يحتاج مقطعًا واحدًا على الأقل`);
  if (emptyHunk(last)) throw new PatchParseError(n, 'يجب أن يحوي المقطع سطر سياق أو إضافة أو حذف');
}
function readUpdate(op, line) {
  const text = trimEnd(line.text), prev = op.hunks[op.hunks.length - 1];
  const marker = text === '@@' || text.startsWith('@@ ');
  if (prev && prev.isEndOfFile) { if (text === '') return; if (!marker) throw new PatchParseError(line.number, "المتوقع '@@' بعد '*** End of File'"); }
  if (!prev && op.moveTo === undefined && text.startsWith(MOVE)) { op.moveTo = text.slice(MOVE.length); return; }
  if (marker) {
    if (prev && emptyHunk(prev)) throw new PatchParseError(line.number, 'يجب أن يحوي المقطع سطر سياق أو إضافة أو حذف');
    const h = newHunk(line.number); if (text.startsWith('@@ ')) h.context = text.slice(3); op.hunks.push(h); return;
  }
  if (text === EOFM) { if (prev) { if (emptyHunk(prev)) throw new PatchParseError(line.number, 'مقطع فارغ'); prev.isEndOfFile = true; } return; }
  const pre = line.text[0];
  if (line.text !== '' && pre !== ' ' && pre !== '+' && pre !== '-') throw new PatchParseError(line.number, "المتوقع سطر سياق (' ') أو إضافة ('+') أو حذف ('-') أو '@@'");
  const h = prev || newHunk(line.number); if (!prev) op.hunks.push(h);
  const content = line.text.slice(1);
  if (pre === '+') { h.newLines.push(content); h.newCtx.push(-1); } else if (pre === '-') h.oldLines.push(content); else { h.newCtx.push(h.oldLines.length); h.oldLines.push(content); h.newLines.push(content); }
}
/** يحلّل رقعة كاملة إلى عمليات مرتبة */
function parsePatch(patch) {
  const lines = patchLines(patch), ops = [];
  let ended = false;
  for (const line of lines.slice(1)) {
    const op = ops[ops.length - 1], isLast = line === lines[lines.length - 1];
    const header = op && op.kind === 'update' && !isLast ? trimEnd(line.text) : trim(line.text);
    if (ended && !isLast) { if (trim(line.text) !== '') throw new PatchParseError(line.number, `محتوى بعد '${END}'`); continue; }
    if (header === END) { ensureUpdate(op, line.number); ended = true; }
    else if (header.startsWith(ADD)) { ensureUpdate(op, line.number); ops.push({ kind: 'add', path: header.slice(ADD.length).trim(), lineNumber: line.number, content: '' }); }
    else if (header.startsWith(DELETE)) { ensureUpdate(op, line.number); ops.push({ kind: 'delete', path: header.slice(DELETE.length).trim(), lineNumber: line.number }); }
    else if (header.startsWith(UPDATE)) { ensureUpdate(op, line.number); ops.push({ kind: 'update', path: header.slice(UPDATE.length).trim(), lineNumber: line.number, hunks: [] }); }
    else if (op && op.kind === 'add' && line.text.startsWith('+')) op.content += line.text.slice(1) + '\n';
    else if (op && op.kind === 'update') readUpdate(op, line);
    else throw new PatchParseError(line.number, "المتوقع ترويسة Add File أو Update File؛ ويجب أن يبدأ محتوى الإضافة بـ +");
  }
  return ops;
}

// مطابقة بأربع مراحل: حرفية ← تجاهل مسافات النهاية ← تجاهل مسافات الطرفين ← توحيد علامات الترقيم الذكية
const trimBoth = (v) => v.trim();
const normPunct = (v) => v.trim().replace(/[‐-―−]/g, '-').replace(/[‘-‛]/g, "'").replace(/[“-‟]/g, '"').replace(/[  -   　]/g, ' ');
const PASSES = [(v) => v, trimEnd, trimBoth, normPunct];
function seekSequence(lines, pattern, start, eof) {
  if (!pattern.length) return start;
  if (pattern.length > lines.length) return undefined;
  const last = lines.length - pattern.length, first = eof ? last : start;
  for (const norm of PASSES) {
    const exp = pattern.map(norm);
    for (let i = first; i <= last; i++) {
      let ok = true;
      for (let k = 0; k < exp.length; k++) if (norm(lines[i + k]) !== exp[k]) { ok = false; break; }
      if (ok) return i;
    }
  }
  return undefined;
}
/** يطبّق المقاطع على نص (LF). يعيد {ok,after} أو {ok:false,failure} دون تعديل جزئي */
function applyHunks(before, hunks) {
  const original = before.split('\n'); if (original[original.length - 1] === '') original.pop();
  const reps = []; let li = 0;
  for (const h of hunks) {
    if (h.context !== undefined) {
      const f = seekSequence(original, [h.context], li, false);
      if (f === undefined) return { ok: false, failure: { hunkLineNumber: h.lineNumber, stage: 'context', pattern: [h.context] } };
      li = f + 1;
    }
    if (!h.oldLines.length) { reps.push({ start: original.length, oldLength: 0, newLines: h.newLines }); continue; }
    let pat = h.oldLines, nl = h.newLines;
    let f = seekSequence(original, pat, li, h.isEndOfFile);
    if (f === undefined && pat[pat.length - 1] === '') { pat = pat.slice(0, -1); if (nl[nl.length - 1] === '') nl = nl.slice(0, -1); f = seekSequence(original, pat, li, h.isEndOfFile); }
    // الخطأ الشائع: تكرار سطر المرساة @@ نفسه كأول سطر سياق
    if (f === undefined && h.context !== undefined && li > 0) f = seekSequence(original, pat, li - 1, h.isEndOfFile);
    if (f === undefined) return { ok: false, failure: { hunkLineNumber: h.lineNumber, stage: 'oldLines', pattern: h.oldLines.slice() } };
    // أسطر السياق تبقى بنصها الأصلي (فتُحفظ إزاحتها) حتى لو طابقت بتسامح
    if (h.newCtx && nl.length === h.newCtx.length) nl = nl.map((t, i) => (h.newCtx[i] >= 0 && h.newCtx[i] < pat.length ? original[f + h.newCtx[i]] : t));
    reps.push({ start: f, oldLength: pat.length, newLines: nl }); li = f + pat.length;
  }
  reps.sort((a, b) => a.start - b.start);
  // تطبيق من الأخير إلى الأول دون نسخ المصفوفة كاملة في كل مرة
  for (let i = reps.length - 1; i >= 0; i--) original.splice(reps[i].start, reps[i].oldLength, ...reps[i].newLines);
  original.push('');
  return { ok: true, after: original.join('\n') };
}
const failText = (f) => f.stage === 'context'
  ? `لم أجد سطر السياق «${(f.pattern[0] || '').slice(0, 80)}» (المقطع عند السطر ${f.hunkLineNumber} من الرقعة)`
  : `لم أجد الأسطر المراد استبدالها في المقطع عند السطر ${f.hunkLineNumber} من الرقعة (أولها: «${(f.pattern[0] || '').slice(0, 80)}»)؛ اقرأ الملف بـ <view> وانسخ الأسطر حرفيًا`;
module.exports = { parsePatch, applyHunks, PatchParseError, failText };
