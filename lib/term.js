// آلة طرفية حقيقية لكل مهمة وكيل، بالترتيب: بوابة السيرفر الخارجي (GW_TOKEN)، ثم GitHub Codespace (إن ضُبط CODESPACE_URL)، ثم Vercel Sandbox
// المجانية (microVM معزولة، لا تصل لمفاتيح التطبيق ولا لملف الاتصال). إن تعطّلت واحدة يُنتقل تلقائيًا إلى التالية.
// ملفات المحادثة تُرفع إلى الآلة قبل كل أمر، وما تغيّر أو أُنشئ بعد الأمر يعود إلى المحادثة كنسخة جديدة.
// إن لم تتوفر الآلة (لا مصادقة/لا حزمة/خطأ) تبقى الطرفية الافتراضية (lib/shell.js) تعمل كما كانت.
'use strict';
const crypto = require('crypto');

const ROOT = '/vercel/sandbox';
const CMD_TIMEOUT = Math.max(20, Math.min(270, Number(process.env.TERM_CMD_SEC) || 200)) * 1000; // سقف مهلة الأمر الواحد؛ الأطول يُشغَّل بـ bg ويُنتظر بـ waitbg عبر عدة استدعاءات (حتى ~20 دقيقة وأكثر)
const LIFE = 10 * 60 * 1000;            // عمر الآلة
const MAX_FILE = 512 * 1024;            // أكبر ملف نص يُعاد للمحادثة
const MAX_BACK = 40;                    // أقصى عدد ملفات تُعاد بعد أمر واحد
const MAX_OUT = 20000;
const sha = (b) => crypto.createHash('sha1').update(b).digest('hex');
const SAFE = (n) => n && !n.startsWith('/') && !n.split('/').includes('..') && !/[\0\r\n]/.test(n) && n.length < 200;
const q = (s) => "'" + String(s).replace(/'/g, "'\\''") + "'";

const pool = new Map(); // jobId → Term

// معرّف البيئة يختلف بين السائقين: البوابة id، وCodespace sid، وVercel Sandbox name
const idOf = (sb) => sb && (sb.id || sb.sid || sb.name);
const kill = (sb) => (sb && sb.stop ? Promise.resolve().then(() => sb.stop()).catch(() => {}) : Promise.resolve());

let testDrivers = null; // للاختبارات فقط
function drivers() {
  if (testDrivers) return testDrivers;
  if (process.env.TERM_DRIVER) return [['custom', () => import(process.env.TERM_DRIVER)]];
  const out = [];
  if ((process.env.TERM_GATEWAY || 'on') !== 'off') out.push(['gateway', () => import('./term-gateway.mjs')]);
  if (process.env.CODESPACE_URL || process.env.GH_DISPATCH_TOKEN) out.push(['codespace', () => import('./term-codespace.mjs')]);
  out.push(['vercel', () => import('@vercel/sandbox')]);
  return out;
}
const downUntil = new Map(); // سائق فشل مؤخرًا يُتخطّى بضع دقائق
const markDown = (name, e) => { downUntil.set(name, Date.now() + 5 * 60000); console.error('terminal driver failed:', name, String((e && e.message) || e).slice(0, 160)); };
const sandboxOf = (mod) => { const S = mod.Sandbox || (mod.default && mod.default.Sandbox); if (!S) throw new Error('حزمة Sandbox غير صالحة'); return S; };
const within = (p, ms) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error('لم تستجب خلال ' + Math.round(ms / 1000) + ' ث')), ms); })]).finally(() => clearTimeout(t)); };

/* Vercel Sandbox لا تعرف أوامر الخدمات الخلفية التي توفرها البوابة (bg / waitbg / logs / stopbg): نترجمها إلى صدفة عادية */
function bgShim(raw) {
  let m;
  const log = (n) => `/tmp/bg/${n}.log`, END = 'انتهت الخدمة برمز';
  if ((m = /^\s*bg\s+([A-Za-z0-9_-]{1,32})\s+([\s\S]+)$/.exec(raw))) return `mkdir -p /tmp/bg; nohup bash -lc ${q(`( ${m[2].trim()} ); echo "[${END} $?]"`)} > ${log(m[1])} 2>&1 & echo $! > /tmp/bg/${m[1]}.pid; echo "✓ بدأت الخدمة «${m[1]}» في الخلفية. انتظرها بـ waitbg ${m[1]} 150"`;
  if ((m = /^\s*waitbg\s+([A-Za-z0-9_-]{1,32})(?:\s+(\d{1,3}))?\s*$/.exec(raw))) return `i=0; while [ $i -lt ${Math.ceil((+m[2] || 120) / 3)} ] && ! grep -q '${END}' ${log(m[1])}; do sleep 3; i=$((i+1)); done; tail -n 120 ${log(m[1])}; grep -q '${END}' ${log(m[1])} || echo '— ما زالت «${m[1]}» تعمل'`;
  if ((m = /^\s*logs\s+([A-Za-z0-9_-]{1,32})(?:\s+(\d{1,3}))?\s*$/.exec(raw))) return `tail -n ${Math.min(500, +m[2] || 80)} ${log(m[1])}`;
  if ((m = /^\s*stopbg\s+([A-Za-z0-9_-]{1,32})\s*$/.exec(raw))) return `pkill -P "$(cat /tmp/bg/${m[1]}.pid)" 2>/dev/null; kill "$(cat /tmp/bg/${m[1]}.pid)" 2>/dev/null; echo '✓ أُوقفت الخدمة «${m[1]}»'`;
  if (/^\s*(tty|ttyread|ttykey|ttyclose)\b/.test(raw)) return `echo 'الطرفية التفاعلية غير متاحة على هذه الآلة؛ استعمل أمرًا عاديًا أو bg' >&2; exit 1`;
  return raw;
}

class Term {
  constructor(id, saved) {
    this.id = id; this.sb = null; this.drv = ''; this.synced = new Map(); this.runs = 0; this.created = 0;
    this.saved = saved && saved.envId ? saved : null; // بيئة محفوظة من استدعاء سابق لنفس المهمة
    if (this.saved && this.saved.synced) for (const k of Object.keys(this.saved.synced)) this.synced.set(k, this.saved.synced[k]);
  }
  // حالة تُحفظ مع المهمة ليُستأنف العمل على البيئة نفسها (الخدمات الخلفية والحزم تبقى بين الاستدعاءات)
  state() {
    if (!idOf(this.sb)) return null;
    const synced = {}; let n = 0;
    for (const [k, v] of this.synced) { if (n++ >= 800) break; synced[k] = v; }
    return { envId: idOf(this.sb), drv: this.drv, synced, at: Date.now() };
  }

  static enabled() { return (process.env.AGENT_TERMINAL || 'auto') !== 'virtual'; }

  // attachOnly: للإغلاق فقط — لا ننشئ آلة جديدة لمجرد حذف القديمة
  async open({ attachOnly } = {}) {
    if (this.sb) return;
    const list = drivers();
    if (this.saved) {
      const d = list.find(([n]) => n === this.saved.drv) || list[0];
      try {
        const S = sandboxOf(await d[1]());
        if (typeof S.attach === 'function') this.sb = await within(S.attach(this.saved.envId), 25000);
        else if (typeof S.get === 'function') { // Vercel Sandbox: نستعيد الآلة باسمها إن كانت ما تزال تعمل
          const sb = await within(S.get({ name: this.saved.envId, resume: false }), 25000);
          this.sb = sb && (!sb.status || sb.status === 'running') ? sb : null;
        }
        if (this.sb) this.drv = d[0];
      } catch { this.sb = null; }
      if (!this.sb) this.synced.clear(); // البيئة اختفت: نبدأ من جديد وتُرفع الملفات كلها
      this.saved = null;
    }
    if (!this.sb && !attachOnly) {
      let usable = list.filter(([n]) => !((downUntil.get(n) || 0) > Date.now()));
      if (!usable.length) usable = list;
      const errs = [];
      for (let i = 0; i < usable.length; i++) {
        const [name, load] = usable[i];
        let made = null, sb = null;
        try {
          const S = sandboxOf(await load()); made = S.create({ timeout: LIFE, persistent: false });
          sb = await (i < usable.length - 1 ? within(made, 20000) : made);
          // صورة Vercel الافتراضية لم تعد تحوي مجلد العمل: ننشئه قبل أي أمر
          if (name === 'vercel') {
            const r = await within(sb.runCommand({ cmd: 'mkdir', args: ['-p', ROOT], cwd: '/' }), 20000);
            if (r && r.exitCode) throw new Error('تعذّر تجهيز مجلد العمل');
          }
          this.sb = sb; this.drv = name; break;
        } catch (e) {
          if (sb) kill(sb); else if (made) made.then(kill, () => {}); // لا نترك آلة يتيمة تحجز من الحصة
          markDown(name, e); errs.push(/Concurrency limit/i.test(String(e && e.message)) ? 'الطرفية المجانية ممتلئة (10 آلات معًا)، أعد المحاولة بعد دقائق' : String((e && e.message) || e).slice(0, 100));
        }
      }
      if (!this.sb) throw new Error(errs.join(' | ') || 'لا توجد طرفية متاحة');
    }
    this.created = Date.now();
  }

  // يرفع الملفات التي تغيّرت منذ آخر مزامنة
  async pushFiles(files) {
    const batch = [];
    for (const f of files) {
      if (!SAFE(f.name)) continue;
      const buf = Buffer.from(String(f.content == null ? '' : f.content), 'utf8'), h = sha(buf);
      if (this.synced.get(f.name) === h) continue;
      batch.push({ path: f.name, content: buf, h });
    }
    for (let i = 0; i < batch.length; i += 60) {
      const part = batch.slice(i, i + 60);
      await this.sb.writeFiles(part.map((x) => ({ path: x.path, content: x.content })));
      part.forEach((x) => this.synced.set(x.path, x.h));
    }
  }

  // يقرأ ملفًا نصيًا من الآلة على دفعات صغيرة (بعض البوابات تقصّ الخرج الطويل فيصل الملف مقطوعًا) ويتحقق من بصمته
  async pull(name, h) {
    const t = await this.sh(`grep -Iq . ${q(name)} 2>/dev/null && wc -c < ${q(name)}`, 15000).catch(() => null);
    if (!t || t.code !== 0) return null; // ثنائي أو فارغ
    const size = parseInt(String(t.out).trim(), 10); if (!size) return null;
    const CH = 12000;
    for (let tryN = 0; tryN < 2; tryN++) {
      const parts = [];
      for (let off = 0; off < size; off += CH) {
        const b = await this.sh(`tail -c +${off + 1} ${q(name)} | head -c ${CH} | base64 -w0`, 20000);
        if (b.code !== 0) break;
        parts.push(Buffer.from(String(b.out).trim(), 'base64'));
      }
      const buf = Buffer.concat(parts);
      if (sha(buf) === h || (!h && buf.length === size)) return { buf, ok: true };
      if (tryN === 1) return { buf, ok: false };
    }
    return null;
  }

  async sh(cmd, ms, onOut) {
    const ac = new AbortController(); const t = setTimeout(() => ac.abort(), ms || CMD_TIMEOUT);
    try {
      const r = await this.sb.runCommand({ cmd: 'bash', args: ['-lc', this.drv === 'vercel' ? bgShim(cmd) : cmd], cwd: ROOT, signal: ac.signal, timeoutMs: ms || CMD_TIMEOUT, onOut });
      const out = (await r.stdout()) || '', err = (await r.stderr()) || '';
      return { code: r.exitCode == null ? 0 : r.exitCode, out, err, timeout: false };
    } catch (e) {
      if (ac.signal.aborted) return { code: 124, out: '', err: '', timeout: true };
      throw e;
    } finally { clearTimeout(t); }
  }

  // يشغّل أمرًا ويعيد {out, code, changed:[{name,content}]}
  async run(cmd, files, ms, onOut) {
    await this.open();
    const lim = Math.max(15000, Math.min(CMD_TIMEOUT, ms || CMD_TIMEOUT));
    let r;
    try { await this.pushFiles(files); r = await this.sh(cmd, lim, onOut); }
    catch (e) { // تعطّلت الآلة نفسها (لا الأمر): ننتقل إلى السائق التالي مرة واحدة
      if (drivers().length < 2) throw e;
      markDown(this.drv, e); kill(this.sb); this.sb = null; this.synced.clear();
      await this.open(); await this.pushFiles(files); r = await this.sh(cmd, lim, onOut);
    }
    let out = r.out + (r.err ? (r.out && !r.out.endsWith('\n') ? '\n' : '') + r.err : '');
    if (r.timeout) out += `\n[انتهت مهلة الأمر (${Math.round(lim / 1000)} ث) وأُوقف؛ للأعمال الطويلة (حتى 20 دقيقة) شغّلها بـ bg اسم أمر ثم انتظرها بـ waitbg اسم 150]`;
    if (out.length > MAX_OUT) out = out.slice(0, MAX_OUT * .6) + `\n… [حُذف ${out.length - MAX_OUT} حرفًا] …\n` + out.slice(-MAX_OUT * .4);
    // المتغيّر: نقارن بصمات الملفات النصية الصغيرة
    const ls = await this.sh(`find . -type f -size -${Math.round(MAX_FILE / 1024)}k -not -path './node_modules/*' -not -path './.git/*' -not -path './.cache/*' -not -path './.npm/*' -not -path './.config/*' -not -path './.local/*' -not -name '.bash*' -not -name '.profile' -exec sha1sum {} + 2>/dev/null | head -3000`, 30000).catch(() => ({ out: '' }));
    const changed = [];
    for (const line of String(ls.out).split('\n')) {
      const m = /^([0-9a-f]{40})\s+\*?\.\/(.+)$/.exec(line); if (!m) continue;
      const name = m[2]; if (!SAFE(name) || this.synced.get(name) === m[1]) continue;
      if (changed.length >= MAX_BACK) break;
      const g = await this.pull(name, m[1]).catch(() => undefined);
      if (g === null) { this.synced.set(name, m[1]); continue; } // ثنائي أو فارغ: نتجاهله
      if (!g || !g.ok) { out += `\n⚠ لم يُنقل الملف «${name}» كاملًا من الطرفية إلى المحادثة (تعذّرت القراءة أو انقطعت)؛ تحقق منه بـ wc -c ${name} && tail -n 5 ${name} وأعد المحاولة بأمر آخر، ولا تعد إنشاءه من الصفر.`; continue; }
      this.synced.set(name, m[1]); changed.push({ name, content: g.buf.toString('utf8') });
    }
    this.runs++;
    return { out, code: r.code, changed };
  }

  async close() { const s = this.sb; this.sb = null; if (s) { try { await s.stop(); } catch { /* */ } } }
}

async function forJob(id, saved) { let t = pool.get(id); if (!t) { t = new Term(id, saved); pool.set(id, t); } return t; }
// يفصل البيئة دون حذفها (عند الاستئناف في استدعاء جديد) ويعيد حالتها لحفظها مع المهمة
async function detachJob(id) { const t = pool.get(id); pool.delete(id); return t ? t.state() : null; }
// إغلاق نهائي؛ saved = حالة محفوظة من استدعاء سابق إن لم تكن البيئة في ذاكرة هذا الاستدعاء
async function closeJob(id, saved) {
  const t = pool.get(id); pool.delete(id);
  if (t) return t.close();
  if (saved && saved.envId) { const x = new Term(id, saved); try { await x.open({ attachOnly: true }); } catch { return; } await x.close(); }
}
const useDrivers = (list) => { testDrivers = list; downUntil.clear(); };
module.exports = { Term, forJob, detachJob, closeJob, SAFE, useDrivers, bgShim };
