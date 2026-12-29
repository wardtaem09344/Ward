// منفّذ الطرفية داخل GitHub Codespace — يستقبل أوامر الوكيل من الموقع عبر HTTP ويشغّلها في مجلد معزول لكل مهمة.
// التشغيل: يبدأ تلقائيًا عبر .devcontainer (postStartCommand) أو يدويًا: AGENT_EXEC_TOKEN=... node codespace/executor.js
// الأمان: كل طلب يحتاج Authorization: Bearer <AGENT_EXEC_TOKEN>؛ بيئة الأوامر مُنقّاة من أي توكنات (GitHub وغيرها)؛ لا تُشارك السر مع أحد.
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');

const TOKEN = process.env.AGENT_EXEC_TOKEN || '';
const PORT = +(process.env.AGENT_EXEC_PORT || 8787);
const BASE = process.env.AGENT_WORK || path.join(process.env.HOME || '/tmp', '.agent-work');
const GRACE_MS = +(process.env.AGENT_GRACE_MS || 20000), IDLE_MS = Math.max(1, +(process.env.AGENT_IDLE_MIN || 5)) * 60 * 1000; // إيقاف تلقائي: بعد انتهاء المهمة بـ20ث، أو بعد خمول 5 دقائق
const MAX_BODY = 4 * 1024 * 1024, MAX_OUT = 1024 * 1024, MAX_TIME = 120000, MAX_PAR = 3, TTL = 60 * 60 * 1000;
if (!TOKEN || TOKEN.length < 16) { console.error('AGENT_EXEC_TOKEN مطلوب (16 حرفًا على الأقل)'); process.exit(1); }

const tokBuf = Buffer.from(TOKEN);
const authed = (req) => { const h = String(req.headers.authorization || ''); const m = /^Bearer (.+)$/.exec(h); if (!m) return false; const b = Buffer.from(m[1]); return b.length === tokBuf.length && crypto.timingSafeEqual(b, tokBuf); };
const SID = /^[a-f0-9]{16}$/;
const safeRel = (n) => typeof n === 'string' && n && !n.startsWith('/') && !n.split('/').includes('..') && !/[\0\r\n]/.test(n) && n.length < 200;
const dirOf = (sid) => path.join(BASE, sid);

fs.mkdirSync(BASE, { recursive: true });
const touched = new Map(); // sid → آخر استخدام
let running = 0, lastAct = Date.now(), stopping = false, finished = false;

// بيئة نظيفة للأوامر: لا توكنات ولا إعدادات git عامة (حتى لا تُستعمل صلاحيات Codespace)
const cleanEnv = (sid) => {
  const keep = ['PATH', 'LANG', 'LC_ALL', 'TERM', 'NODE_VERSION', 'NVM_DIR', 'NVM_BIN', 'PYTHON_VERSION', 'JAVA_HOME', 'GOROOT', 'GOPATH', 'CARGO_HOME', 'RUSTUP_HOME', 'SDKMAN_DIR'];
  const e = {}; for (const k of keep) if (process.env[k]) e[k] = process.env[k];
  e.HOME = dirOf(sid); e.GIT_CONFIG_NOSYSTEM = '1'; e.GIT_CONFIG_GLOBAL = '/dev/null'; e.GIT_TERMINAL_PROMPT = '0'; e.CI = '1';
  return e;
};

const send = (res, code, obj) => { const b = JSON.stringify(obj); res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(b), 'Cache-Control': 'no-store' }); res.end(b); };
const body = (req) => new Promise((ok, no) => { let n = 0; const ch = []; req.on('data', (d) => { n += d.length; if (n > MAX_BODY) { no(new Error('الطلب كبير')); req.destroy(); } else ch.push(d); }); req.on('end', () => { try { ok(JSON.parse(Buffer.concat(ch).toString('utf8') || '{}')); } catch { no(new Error('JSON غير صالح')); } }); req.on('error', no); });

const fails = new Map(); // محاولات مصادقة فاشلة لكل عنوان
const failed = (ip) => { const f = fails.get(ip) || { n: 0, t: Date.now() }; if (Date.now() - f.t > 60000) { f.n = 0; f.t = Date.now(); } f.n++; fails.set(ip, f); return f.n > 20; };

const exec = (sid, cmd, args, ms) => new Promise((ok) => {
  const cwd = dirOf(sid); let so = '', se = '', done = false, timedOut = false;
  const c = spawn(String(cmd), (args || []).map(String), { cwd, env: cleanEnv(sid), detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
  const killAll = () => { try { process.kill(-c.pid, 'SIGKILL'); } catch { try { c.kill('SIGKILL'); } catch { /* */ } } };
  const t = setTimeout(() => { timedOut = true; killAll(); }, ms);
  const add = (cur, d) => (cur.length < MAX_OUT ? cur + d.toString('utf8') : cur);
  c.stdout.on('data', (d) => { so = add(so, d); }); c.stderr.on('data', (d) => { se = add(se, d); });
  const fin = (code, err) => { if (done) return; done = true; clearTimeout(t); ok({ exitCode: timedOut ? 124 : code == null ? 1 : code, stdout: so, stderr: err ? se + String(err.message || err) : se, timedOut }); };
  c.on('error', (e) => fin(127, e)); c.on('close', (code) => fin(code));
});

const server = http.createServer(async (req, res) => {
  try {
    const ip = req.socket.remoteAddress || '';
    if (req.url !== '/health') lastAct = Date.now();
    if (req.method === 'GET' && req.url === '/health') return send(res, 200, { ok: true });
    if (!authed(req)) { failed(ip); return send(res, 401, { error: 'unauthorized' }); }
    if (fails.get(ip) && fails.get(ip).n > 20) return send(res, 429, { error: 'too many' });
    const u = new URL(req.url, 'http://x');
    if (req.method === 'POST' && u.pathname === '/session') {
      const sid = crypto.randomBytes(8).toString('hex'); fs.mkdirSync(dirOf(sid), { recursive: true }); touched.set(sid, Date.now()); stopping = false; finished = false; return send(res, 200, { sid });
    }
    if (req.method === 'POST' && u.pathname === '/files') {
      const b = await body(req); if (!SID.test(b.sid || '') || !fs.existsSync(dirOf(b.sid))) return send(res, 404, { error: 'no session' });
      let n = 0; for (const f of (b.files || []).slice(0, 200)) { if (!safeRel(f.path)) continue; const p = path.join(dirOf(b.sid), f.path); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, Buffer.from(String(f.b64 || ''), 'base64')); n++; }
      touched.set(b.sid, Date.now()); return send(res, 200, { written: n });
    }
    if (req.method === 'POST' && u.pathname === '/exec') {
      const b = await body(req); if (!SID.test(b.sid || '') || !fs.existsSync(dirOf(b.sid))) return send(res, 404, { error: 'no session' });
      if (running >= MAX_PAR) return send(res, 429, { error: 'busy' });
      running++; touched.set(b.sid, Date.now());
      try { const r = await exec(b.sid, b.cmd, b.args, Math.min(MAX_TIME, Math.max(1000, +b.timeoutMs || 60000))); return send(res, 200, r); } finally { running--; }
    }
    if (req.method === 'DELETE' && u.pathname.startsWith('/session/')) {
      const sid = u.pathname.slice(9); if (SID.test(sid)) { fs.rmSync(dirOf(sid), { recursive: true, force: true }); touched.delete(sid); if (!touched.size) finished = true; } return send(res, 200, { ok: true });
    }
    send(res, 404, { error: 'not found' });
  } catch (e) { try { send(res, 400, { error: String(e.message || e).slice(0, 200) }); } catch { /* */ } }
});

setInterval(() => { const now = Date.now(); for (const [sid, t] of touched) if (now - t > TTL) { try { fs.rmSync(dirOf(sid), { recursive: true, force: true }); } catch { /* */ } touched.delete(sid); } }, 5 * 60 * 1000).unref();

// إيقاف الـ Codespace نفسه لتوفير ساعات حسابك. يحتاج سرًّا اختياريًا AGENT_STOP_TOKEN (توكن GitHub بصلاحية codespace) وإلا يجرّب GITHUB_TOKEN و gh.
async function stopCodespace(why) {
  if (stopping) return; stopping = true;
  // على مشغّل GitHub Actions: ننهي العملية فتنتهي المهمة (الـ job) ويتوقف احتساب الدقائق فورًا
  if (process.env.GITHUB_ACTIONS === 'true' || process.env.AGENT_STOP_MODE === 'exit') { console.log('إنهاء المنفّذ:', why); setTimeout(() => process.exit(0), 300); return; }
  const name = process.env.CODESPACE_NAME; const tok = process.env.AGENT_STOP_TOKEN || process.env.GITHUB_TOKEN || '';
  console.log('إيقاف الـ Codespace:', why);
  try {
    if (name && tok) {
      const r = await fetch((process.env.GITHUB_API_URL || 'https://api.github.com') + '/user/codespaces/' + encodeURIComponent(name) + '/stop', { method: 'POST', headers: { Authorization: 'Bearer ' + tok, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'agent-executor' }, signal: AbortSignal.timeout(15000) });
      if (r.ok) return;
      console.error('تعذّر الإيقاف عبر API:', r.status);
    }
    if (name) { const { spawnSync } = require('child_process'); const g = spawnSync('gh', ['codespace', 'stop', '-c', name], { env: { ...process.env, GH_TOKEN: tok }, timeout: 20000 }); if (g.status === 0) return; }
  } catch (e) { console.error('فشل الإيقاف:', String(e.message || e).slice(0, 120)); }
  stopping = false; // سنعيد المحاولة في الدورة التالية
}
setInterval(() => {
  const idle = Date.now() - lastAct;
  if (running > 0) return;
  if (finished && touched.size === 0 && idle > GRACE_MS) stopCodespace('انتهت المهمة'); // لا جلسات: المهمة انتهت
  else if (idle > IDLE_MS) stopCodespace('خمول ' + Math.round(idle / 60000) + ' دقيقة');
}, 10000).unref();
server.listen(PORT, '0.0.0.0', () => console.log('agent executor on :' + PORT));
