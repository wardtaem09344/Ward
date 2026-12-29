// طرفية افتراضية آمنة: تنفّذ أوامر شبيهة بـ bash على ملفات المحادثة فقط (بلا شبكة ولا تشغيل برامج ولا وصول لنظام الخادم).
// fs: { names():string[], read(name):string|null, write(name, content):void }
const K = require('./core.js');

const MAXOUT = 8000;
const HELP = 'ls, tree, pwd, cat, head, tail, wc, grep, find, stat, sed -n, nl, sort, uniq, echo, printf, touch, cp, diff, check';

function tokenize(s) {
  const out = []; let cur = '', q = '', has = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === q) q = ''; else if (c === '\\' && q === '"' && i + 1 < s.length) cur += s[++i]; else cur += c; continue; }
    if (c === '"' || c === "'") { q = c; has = true; continue; }
    if (c === '\\' && i + 1 < s.length) { cur += s[++i]; has = true; continue; }
    if (/\s/.test(c)) { if (cur || has) { out.push(cur); cur = ''; has = false; } continue; }
    if (c === '>' ) { if (cur || has) { out.push(cur); cur = ''; has = false; } if (s[i + 1] === '>') { out.push('>>'); i++; } else out.push('>'); continue; }
    cur += c;
  }
  if (cur || has) out.push(cur);
  return out;
}
// يقسم على | و && و ; خارج علامات الاقتباس
function splitTop(s) {
  const parts = []; let cur = '', q = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { cur += c; if (c === q) q = ''; continue; }
    if (c === '"' || c === "'") { q = c; cur += c; continue; }
    if (c === '&' && s[i + 1] === '&') { parts.push([cur, '&&']); cur = ''; i++; continue; }
    if (c === ';') { parts.push([cur, ';']); cur = ''; continue; }
    cur += c;
  }
  parts.push([cur, '']);
  return parts.filter((p) => p[0].trim());
}
function splitPipe(s) {
  const parts = []; let cur = '', q = '';
  for (let i = 0; i < s.length; i++) { const c = s[i]; if (q) { cur += c; if (c === q) q = ''; continue; } if (c === '"' || c === "'") { q = c; cur += c; continue; } if (c === '|') { parts.push(cur); cur = ''; continue; } cur += c; }
  parts.push(cur); return parts;
}
const norm = (p) => String(p || '').replace(/^\.\//, '').replace(/^\/?workspace\//, '').replace(/^\//, '');
const lines = (t) => { const a = String(t).split('\n'); if (a.length && a[a.length - 1] === '') a.pop(); return a; };
const reOf = (p, ci) => { try { return new RegExp(p, ci ? 'i' : ''); } catch { return new RegExp(p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), ci ? 'i' : ''); } };
const glob = (p) => new RegExp('^' + p.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$');

function exec1(argv, stdin, fs, ctx) {
  const cmd = argv[0], a = argv.slice(1);
  const flags = a.filter((x) => /^-[A-Za-z]+$/.test(x)).join('').replace(/-/g, '');
  const args = a.filter((x) => !/^-[A-Za-z]+$/.test(x));
  const rd = (n) => { const c = fs.read(norm(n)); if (c == null) throw new Error(`${cmd}: ${n}: لا يوجد ملف بهذا الاسم`); return c; };
  const numOpt = (names, d) => { for (let i = 0; i < a.length; i++) { if (names.includes(a[i]) && /^\d+$/.test(a[i + 1] || '')) return { n: +a[i + 1], skip: i }; const m = /^-(\d+)$/.exec(a[i]); if (m && names.includes('-n')) return { n: +m[1], skip: i, inline: true }; } return { n: d, skip: -1 }; };
  switch (cmd) {
    case 'pwd': return '/workspace\n';
    case 'cd': case 'mkdir': case 'true': case 'clear': return '';
    case 'date': return new Date().toISOString() + '\n';
    case 'echo': return a.filter((x) => x !== '-n' && x !== '-e').join(' ') + (a[0] === '-n' ? '' : '\n');
    case 'printf': { const f = (a[0] || '').replace(/\\n/g, '\n').replace(/\\t/g, '\t'); let i = 1; return f.replace(/%s|%d/g, () => a[i++] ?? ''); }
    case 'ls': {
      const names = fs.names().sort(); const dir = norm(args[0] || '').replace(/\/$/, '');
      const inDir = names.filter((n) => !dir || n === dir || n.startsWith(dir + '/'));
      if (dir && inDir.length === 1 && inDir[0] === dir) return flags.includes('l') ? `${rd(dir).length}\t${dir}\n` : dir + '\n';
      const set = new Set(inDir.map((n) => { const rest = dir ? n.slice(dir.length + 1) : n; const i = rest.indexOf('/'); return i < 0 ? rest : rest.slice(0, i) + '/'; }));
      if (!set.size) throw new Error(`ls: ${args[0] || '.'}: لا يوجد ملف أو مجلد بهذا الاسم`);
      return [...set].map((n) => (flags.includes('l') && !n.endsWith('/') ? `${String((fs.read(dir ? dir + '/' + n : n) || '').length).padStart(8)}  ${n}` : n)).join('\n') + '\n';
    }
    case 'tree': { const names = fs.names().sort(); return (names.length ? '.\n' + names.map((n) => '├── ' + n).join('\n') + `\n\n${names.length} ملفات` : '(فارغ)') + '\n'; }
    case 'cat': { if (!args.length) return stdin; return args.map((n) => rd(n)).join(''); }
    case 'nl': { const t = args.length ? rd(args[0]) : stdin; return lines(t).map((l, i) => `${String(i + 1).padStart(6)}\t${l}`).join('\n') + '\n'; }
    case 'head': case 'tail': { const { n, skip } = numOpt(['-n'], 10); const files = args.filter((x, i) => !(skip >= 0 && /^\d+$/.test(x))); const t = files.length ? rd(files[0]) : stdin; const L = lines(t); return (cmd === 'head' ? L.slice(0, n) : L.slice(-n)).join('\n') + '\n'; }
    case 'wc': { const t = args.length ? rd(args[0]) : stdin; const l = lines(t).length, w = (t.match(/\S+/g) || []).length, c = t.length; const nm = args[0] ? ' ' + args[0] : ''; if (flags === 'l') return l + nm + '\n'; if (flags === 'w') return w + nm + '\n'; if (flags === 'c' || flags === 'm') return c + nm + '\n'; return `${l} ${w} ${c}${nm}\n`; }
    case 'grep': case 'egrep': {
      const pat = args[0]; if (pat == null) throw new Error('grep: النمط مفقود');
      const re = reOf(pat, flags.includes('i')), inv = flags.includes('v'), cnt = flags.includes('c'), lo = flags.includes('l'), ln = flags.includes('n');
      let files = args.slice(1).map(norm);
      if (!files.length && !stdin && (flags.includes('r') || flags.includes('R') || true)) files = stdin ? [] : fs.names();
      const src = files.length ? files.map((f) => [f, rd(f)]) : [['', stdin]];
      const multi = src.length > 1; const out = []; let any = false;
      for (const [f, t] of src) { let n = 0; lines(t).forEach((l, i) => { if (re.test(l) !== inv) { n++; any = true; if (!cnt && !lo) out.push((multi && f ? f + ':' : '') + (ln ? (i + 1) + ':' : '') + l); } }); if (cnt) out.push((multi ? f + ':' : '') + n); if (lo && n) out.push(f); }
      ctx.code = any || cnt ? 0 : 1; return out.length ? out.join('\n') + '\n' : '';
    }
    case 'find': { const ni = a.indexOf('-name'); const pat = ni >= 0 ? glob(a[ni + 1] || '*') : null; const base = norm(args[0] && args[0] !== '.' && !a[ni + 1]?.startsWith(args[0]) ? args[0] : ''); return fs.names().filter((n) => (!base || n.startsWith(base)) && (!pat || pat.test(n.split('/').pop()))).sort().map((n) => './' + n).join('\n') + '\n'; }
    case 'stat': { const t = rd(args[0]); return `  File: ${args[0]}\n  Size: ${t.length} bytes\n Lines: ${lines(t).length}\n`; }
    case 'sed': { const i = a.indexOf('-n'); const sp = a.find((x) => /^\d+(,\d+)?p$/.test(x)); if (i < 0 || !sp) throw new Error("sed: المدعوم فقط: sed -n 'N,Mp' ملف"); const [s, e] = sp.slice(0, -1).split(',').map(Number); const f = a.filter((x) => x !== '-n' && x !== sp)[0]; const t = f ? rd(f) : stdin; return lines(t).slice(s - 1, (e || s)).join('\n') + '\n'; }
    case 'sort': { const t = args.length ? rd(args[0]) : stdin; let L = lines(t).sort(); if (flags.includes('r')) L.reverse(); if (flags.includes('u')) L = [...new Set(L)]; return L.join('\n') + '\n'; }
    case 'uniq': { const L = lines(args.length ? rd(args[0]) : stdin); const o = []; L.forEach((l, i) => { if (i === 0 || l !== L[i - 1]) o.push(l); }); return o.join('\n') + '\n'; }
    case 'touch': { args.forEach((n) => { if (fs.read(norm(n)) == null) fs.write(norm(n), ''); }); return ''; }
    case 'cp': { if (args.length < 2) throw new Error('cp: المصدر والهدف مطلوبان'); fs.write(norm(args[1]), rd(args[0])); return ''; }
    case 'diff': { const x = rd(args[0]), y = rd(args[1]); const d = K.diffLines(x, y); if (!d.add && !d.del) return ''; ctx.code = 1; return d.lines.filter((l) => l.t === '+' || l.t === '-').map((l) => l.t + ' ' + l.s).join('\n') + '\n'; }
    case 'check': case 'lint': { const n = norm(args[0]); const t = rd(n); const e = K.checkFile(n, t); if (e) { ctx.code = 1; return `${n}: خطأ صياغة — ${e}\n`; } return `${n}: سليم (لا أخطاء صياغة)\n`; }
    default: { ctx.code = 127; return `bash: ${cmd}: الأمر غير مدعوم في الطرفية الافتراضية. المتاح: ${HELP}\n`; }
  }
}

// ينفّذ سطر أوامر كاملًا. يعيد { out, code }
function run(line, fs) {
  let out = '', code = 0;
  const segs = splitTop(String(line).slice(0, 2000));
  for (const [seg, sep] of segs) {
    const ctx = { code: 0 };
    try {
      let data = '';
      const pipes = splitPipe(seg);
      for (let pi = 0; pi < pipes.length; pi++) {
        let argv = tokenize(pipes[pi].trim()); if (!argv.length) continue;
        let redir = null;
        const ri = argv.findIndex((x) => x === '>' || x === '>>');
        if (ri >= 0) { redir = { app: argv[ri] === '>>', to: norm(argv[ri + 1] || '') }; argv = argv.slice(0, ri); if (!redir.to) throw new Error('bash: وجهة التحويل مفقودة'); }
        if (!argv.length && !redir) continue;
        if (argv.length && argv[0] !== 'find') {
          const nm = fs.names(); let seenPat = false;
          argv = argv.flatMap((x, i) => {
            if (i === 0 || /^-/.test(x)) return [x];
            if (argv[0] === 'grep' && !seenPat) { seenPat = true; return [x]; }
            if (!/[*?]/.test(x)) return [x];
            const re = glob(norm(x)); const m = nm.filter((n) => re.test(n)).sort();
            return m.length ? m : [x];
          });
        }
        let res = argv.length ? exec1(argv, data, fs, ctx) : '';
        if (redir) { const prev = redir.app ? (fs.read(redir.to) || '') : ''; fs.write(redir.to, prev + res); res = ''; }
        data = res;
      }
      out += data; code = ctx.code;
    } catch (e) { out += (String(e.message).includes(':') ? e.message : 'bash: ' + e.message) + '\n'; code = ctx.code || 1; }
    if (sep === '&&' && code !== 0) break;
  }
  if (out.length > MAXOUT) out = out.slice(0, MAXOUT) + `\n… (اقتُطع الخرج: ${out.length} حرفًا)`;
  return { out, code };
}
module.exports = { run, HELP };
