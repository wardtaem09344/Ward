// سائق الطرفية عبر «Server Agent Gateway» (سيرفر خارجي يديره بوت تيليغرام): نفس واجهة Sandbox التي يستعملها lib/term.js.
// البيانات الافتراضية في lib/gw-config.js (بإذن المالك)، ويمكن تجاوزها بالمتغيرات GW_TOKEN، GW_PIN، GW_URL (عنوان النفق؛ إن تغيّر بعد إعادة تشغيل السيرفر يُحدَّث بدون نشر عبر POST /api/exec-reg {kind:"gw",url}).
// كل مهمة = بيئة معزولة (task) داخل السيرفر؛ تُحذف عند الإغلاق، وتُنظَّف البيئات القديمة التي تركتها مهام انقطعت.
import cfg from './gw-config.js';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PREFIX = 'aiseek-';
const STALE = 80 * 60 * 1000; // البيئة تعيش عبر استدعاءات المهمة المتتابعة، فلا نحذف إلا ما تجاوز عمر أطول مهمة
let cachedUrl = '';

async function dbMod() { try { const m = await import('./db.js'); return m.default || m; } catch { return null; } }
// أولوية بيانات الاتصال: ما سجّلته لوحة الأدمن (gw:cfg) إن كان أحدث من الملف، ثم عنوان النفق المسجَّل آليًا (gw:url)، ثم المتغيرات، ثم الملف
async function creds() {
  let url = '', tok = '', pin = '';
  const db = await dbMod();
  if (db && db.enabled()) {
    try {
      const c = await db.jget('gw:cfg');
      if (c && c.url && Number(c.t || 0) > Number(cfg.since || 0)) { url = String(c.url); tok = String(c.token || ''); pin = String(c.pin || ''); }
      else { const r = await db.jget('gw:url'); if (r && r.url && Number(r.t || 0) > Number(cfg.since || 0)) url = String(r.url); }
    } catch { /* */ }
  }
  if (!url) url = process.env.GW_URL || cachedUrl || cfg.url || '';
  cachedUrl = url;
  return { url: String(url).replace(/\/+$/, ''), tok: tok || process.env.GW_TOKEN || cfg.token, pin: pin || process.env.GW_PIN || cfg.pin };
}
const baseUrl = async () => (await creds()).url;
const okUrl = (u) => { try { const x = new URL(u); return x.protocol === 'https:' || x.hostname === '127.0.0.1' || x.hostname === 'localhost'; } catch { return false; } };

async function api(method, path, body, ms = 30000) {
  const { url: u, tok, pin } = await creds();
  if (!tok || !pin) throw new Error('بيانات البوابة غير مضبوطة (GW_TOKEN / GW_PIN)');
  if (!u || !okUrl(u)) throw new Error('عنوان البوابة غير مضبوط (GW_URL)');
  const headers = { Authorization: 'Bearer ' + tok, 'X-PIN': pin, 'Content-Type': 'application/json' };
  const go = () => fetch(u + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(ms) });
  let r;
  try { r = await go(); } catch { await sleep(2500); try { r = await go(); } catch { throw new Error('تعذّر الوصول إلى سيرفر الطرفية (قد يكون الرابط تغيّر أو السيرفر مطفأ)'); } }
  if (r.status === 401) throw new Error('رفضت البوابة بيانات الدخول (Token/PIN)');
  if (r.status === 429) throw new Error('البوابة مشغولة أو محظورة مؤقتًا');
  const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch { /* */ }
  if (!r.ok) throw new Error('خطأ من البوابة ' + r.status + (j && j.error ? ': ' + String(j.error).slice(0, 80) : ''));
  return j || {};
}
const tool = async (name, input, ms) => { const j = await api('POST', '/api/v1/call', { tool: name, input }, ms); if (j && j.ok === false) throw new Error(String(j.error || 'فشل').slice(0, 120)); return j; };

// حذف بيئات «aiseek-» القديمة (مهام انقطعت قبل الإغلاق) حتى لا تمتلئ مساحة السيرفر الصغير
async function sweep() {
  try {
    const j = await tool('list_envs', {}, 15000); const now = Date.now();
    for (const e of (j.environments || j.tasks || j.envs || [])) {
      const m = new RegExp('^' + PREFIX + '(\\d+)-').exec(String(e.name || ''));
      if (m && now - Number(m[1]) > STALE) await tool('delete_env', { id: e.id }, 15000).catch(() => {});
    }
  } catch { /* */ }
}

export class Sandbox {
  static async create() {
    const s = new Sandbox();
    sweep();
    const r = await tool('create_env', { name: PREFIX + Date.now() + '-' + Math.random().toString(36).slice(2, 6) }, 40000);
    if (!r.id) throw new Error('لم تُنشأ بيئة');
    s.id = r.id; return s;
  }
  // استئناف بيئة مهمة سابقة: نتأكد أنها ما زالت موجودة، وإلا نعيد null فتُنشأ بيئة جديدة
  static async attach(id) {
    // نتحقق بأمر بسيط على البيئة نفسها (لا نعتمد على شكل قائمة البيئات)
    try {
      const r = await tool('run_command', { id, cmd: 'echo aiseek-alive', timeout: 10 }, 25000);
      if (!/aiseek-alive/.test(String(r.output || r.stdout || ''))) return null;
    } catch { return null; }
    const s = new Sandbox(); s.id = id; return s;
  }
  async writeFiles(files) {
    for (const f of files) await tool('write_file', { id: this.id, path: f.path, content: Buffer.from(f.content).toString('base64'), encoding: 'base64' }, 60000);
  }
  async runCommand(o) {
    const raw = o.args && o.args.length ? String(o.args[o.args.length - 1]) : String(o.cmd || '');
    const wrap = (r) => ({ exitCode: r.exit_code == null ? 0 : r.exit_code, stdout: async () => r.output || '', stderr: async () => '' });
    const racing = (p) => (o.signal ? Promise.race([p, new Promise((_, no) => o.signal.addEventListener('abort', () => no(Object.assign(new Error('aborted'), { name: 'AbortError' })), { once: true }))]) : p);
    // أوامر الخدمات الخلفية: bg اسم أمر | logs اسم [عدد] | stopbg اسم
    let m;
    if ((m = /^\s*bg\s+([A-Za-z0-9_-]{1,32})\s+([\s\S]+)$/.exec(raw))) {
      try {
        // نلفّ الأمر ليُكتب في سجله سطر انتهاء برمز الخروج، فيعرف waitbg متى انتهى
        const wrapped = "bash -lc '(" + m[2].trim().replace(/'/g, "'\\''") + "); echo \"[انتهت الخدمة برمز $?]\"'";
        const r = await racing(tool('start_service', { id: this.id, name: m[1], cmd: wrapped }, 30000));
        return wrap({ exit_code: 0, output: `✓ بدأت الخدمة «${m[1]}» في الخلفية (pid ${r.pid || '?'}). انتظر نتيجتها بـ waitbg ${m[1]} 150 (يعيد السجل حين تنتهي أو بعد المدة)، أو اقرأ سجلها بـ logs ${m[1]} 80، وأوقفها بـ stopbg ${m[1]}\n` });
      }
      catch (e) { return wrap({ exit_code: 1, output: 'تعذّر تشغيل الخدمة: ' + e.message + '\n' }); }
    }
    if ((m = /^\s*waitbg\s+([A-Za-z0-9_-]{1,32})(?:\s+(\d{1,3}))?\s*$/.exec(raw))) {
      const secs = Math.max(5, Math.min(Number(m[2]) || 120, Math.round((o.timeoutMs || 200000) / 1000) - 12));
      const end = Date.now() + secs * 1000; let log = '', done = false;
      try {
        for (;;) {
          const r = await racing(tool('service_logs', { id: this.id, name: m[1], tail: 120 }, 30000));
          log = r.log || ''; done = /\[انتهت الخدمة برمز -?\d+\]/.test(log);
          if (typeof o.onOut === 'function') { try { o.onOut(log); } catch { /* */ } } // خرج حيّ يظهر في بطاقة الأمر أثناء الانتظار
          if (done || Date.now() + 4500 > end) break;
          await racing(sleep(4000));
        }
      } catch (e) { return wrap({ exit_code: 1, output: 'تعذّر قراءة السجل: ' + e.message + '\n' }); }
      const cm = /\[انتهت الخدمة برمز (-?\d+)\]/.exec(log);
      return wrap({ exit_code: cm ? Number(cm[1]) : 0, output: (log || '(سجل فارغ)') + '\n' + (done ? '— انتهت الخدمة «' + m[1] + '».\n' : '— ما زالت «' + m[1] + '» تعمل؛ أعد waitbg ' + m[1] + ' بعد قليل أو تابع عملًا آخر.\n') });
    }
    if ((m = /^\s*logs\s+([A-Za-z0-9_-]{1,32})(?:\s+(\d{1,3}))?\s*$/.exec(raw))) {
      try { const r = await racing(tool('service_logs', { id: this.id, name: m[1], tail: Math.min(500, Number(m[2]) || 80) }, 30000)); return wrap({ exit_code: 0, output: (r.log || '(سجل فارغ)') + '\n' }); }
      catch (e) { return wrap({ exit_code: 1, output: 'تعذّر قراءة السجل: ' + e.message + '\n' }); }
    }
    if ((m = /^\s*stopbg\s+([A-Za-z0-9_-]{1,32})\s*$/.exec(raw))) {
      try { await racing(tool('stop_service', { id: this.id, name: m[1] }, 30000)); return wrap({ exit_code: 0, output: `✓ أُوقفت الخدمة «${m[1]}»\n` }); }
      catch (e) { return wrap({ exit_code: 1, output: 'تعذّر الإيقاف: ' + e.message + '\n' }); }
    }
    // طرفية تفاعلية دائمة (PTY حقيقي): tty أمر | ttyread [ثوانٍ] | ttykey مفتاح | ttyclose
    if ((m = /^\s*(tty|ttyread|ttykey|ttyclose)\b\s*([\s\S]*)$/.exec(raw))) {
      const kind = m[1], arg = m[2].trim();
      const wait = Math.max(3, Math.min(Number(kind === 'ttyread' ? arg : 0) || 30, Math.round((o.timeoutMs || 58000) / 1000) - 12, 55));
      try {
        if (kind === 'ttyclose') { await racing(tool('term_close', { id: this.id }, 20000)); return wrap({ exit_code: 0, output: '✓ أُغلقت الطرفية التفاعلية\n' }); }
        const body = { id: this.id, wait: kind === 'tty' ? Math.min(40, wait) : wait, idle: 1 };
        if (kind === 'tty') { if (!arg) return wrap({ exit_code: 1, output: 'اكتب الأمر بعد tty\n' }); body.input = arg; }
        else if (kind === 'ttykey') { if (!/^(ctrl-c|ctrl-d|ctrl-z|ctrl-l|tab|esc|enter|up|down|left|right)$/.test(arg)) return wrap({ exit_code: 1, output: 'مفتاح غير مدعوم. المتاح: ctrl-c ctrl-d ctrl-z ctrl-l tab esc enter up down left right\n' }); body.key = arg; }
        const r = await racing(tool('term_send', body, (body.wait + 20) * 1000));
        const out = String(r.output || '').slice(-12000);
        const st = r.running ? '— ما زال الأمر يعمل: اقرأ المزيد بـ ttyread 30 أو أوقفه بـ ttykey ctrl-c' : '— عاد المؤشر (الأمر انتهى)';
        return wrap({ exit_code: 0, output: (out || '(لا خرج جديد)') + '\n' + st + (r.cwd ? ' | المجلد: ' + r.cwd : '') + '\n' });
      } catch (e) { return wrap({ exit_code: 1, output: 'تعذّر استعمال الطرفية التفاعلية: ' + e.message + '\n' }); }
    }
    const line = o.args && o.args.length ? (o.cmd + ' ' + o.args.map((a) => "'" + String(a).replace(/'/g, "'\\''") + "'").join(' ')) : o.cmd;
    const tsec = Math.max(5, Math.min(290, Math.round((o.timeoutMs || 58000) / 1000) - 2));
    const r = await racing(tool('run_command', { id: this.id, cmd: line, timeout: tsec }, (tsec + 15) * 1000));
    return { exitCode: r.timed_out ? 124 : (r.exit_code == null ? 0 : r.exit_code), stdout: async () => r.output || '', stderr: async () => '' };
  }
  async stop() { try { await tool('delete_env', { id: this.id }, 15000); } catch { /* */ } }
}
export default { Sandbox };
