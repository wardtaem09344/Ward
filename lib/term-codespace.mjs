// سائق الطرفية عبر GitHub Codespace: نفس واجهة Sandbox التي يستعملها lib/term.js، لكن الأوامر تُنفَّذ في المنفّذ codespace/executor.js.
// (v3.14: أو منفّذ على GitHub Actions يُسجَّل عنوانه تلقائيًا؛ راجع README)
// المتغيرات (في Vercel): CODESPACE_URL = https://<اسم-الـCodespace>-8787.app.github.dev   CODESPACE_TOKEN = نفس قيمة AGENT_EXEC_TOKEN
// اختياري: CODESPACE_GH_TOKEN إن بقي المنفذ 8787 خاصًا (Private) بدل Public.
const TOKEN = () => process.env.CODESPACE_TOKEN || process.env.AGENT_EXEC_TOKEN || '';
const okUrl = (u) => { try { const x = new URL(u); return x.protocol === 'https:' || x.hostname === '127.0.0.1' || x.hostname === 'localhost'; } catch { return false; } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let cachedUrl = '';

// عنوان المنفّذ: إما ثابت (CODESPACE_URL) أو مُسجَّل في Redis من مشغّل GitHub Actions (exec:url)
async function dbMod() { try { const m = await import('./db.js'); return m.default || m; } catch { return null; } }
async function execUrl() {
  if (process.env.CODESPACE_URL) return String(process.env.CODESPACE_URL).replace(/\/+$/, '');
  const db = await dbMod(); if (!db || !db.enabled()) return cachedUrl;
  try { const r = await db.jget('exec:url'); if (r && r.url) cachedUrl = String(r.url).replace(/\/+$/, ''); else cachedUrl = ''; } catch { /* */ }
  return cachedUrl;
}
async function healthy(u) { try { const r = await fetch(u + '/health', { signal: AbortSignal.timeout(4000) }); return r.ok; } catch { return false; } }

// ───── تشغيل المنفّذ على GitHub Actions (مجاني: 2000 دقيقة/شهر لمستودع خاص) ─────
// Vercel: GH_DISPATCH_TOKEN (توكن fine-grained بصلاحية Actions: Read and write على المستودع)، اختياري GH_REPO (الافتراضي wardtaem09344/jj) و GH_WORKFLOW (agent-exec.yml)
async function dispatchActions() {
  const tok = process.env.GH_DISPATCH_TOKEN; if (!tok) return false;
  const db = await dbMod(); const lock = db && db.enabled() ? await db.cmd('SET', 'exec:starting', String(Date.now()), 'EX', '150', 'NX').catch(() => 'OK') : 'OK';
  const api = process.env.GITHUB_API_URL || 'https://api.github.com';
  if (lock) {
    const r = await fetch(api + '/repos/' + (process.env.GH_REPO || 'wardtaem09344/jj') + '/actions/workflows/' + (process.env.GH_WORKFLOW || 'agent-exec.yml') + '/dispatches', { method: 'POST', headers: { Authorization: 'Bearer ' + tok, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'Content-Type': 'application/json' }, body: JSON.stringify({ ref: process.env.GH_REF || 'main' }), signal: AbortSignal.timeout(15000) }).catch(() => null);
    if (!r || r.status !== 204) { if (db) await db.cmd('DEL', 'exec:starting').catch(() => {}); throw new Error('تعذّر تشغيل المنفّذ على GitHub Actions' + (r ? ' (' + r.status + ')' : '')); }
  }
  return true;
}

// إيقاظ الـ Codespace تلقائيًا بعد أن يوقف نفسه (يحتاج CODESPACE_NAME و CODESPACE_API_TOKEN: توكن GitHub بصلاحية codespace)
let waking = null;
async function wake() {
  if (!process.env.CODESPACE_URL && process.env.GH_DISPATCH_TOKEN) {
    if (!waking) waking = (async () => {
      try {
        await dispatchActions();
        const end = Date.now() + 110000;
        while (Date.now() < end) { await sleep(3000); const u = await execUrl(); if (u && await healthy(u)) return true; }
      } catch (e) { if (/تعذّر تشغيل/.test(String(e.message))) throw e; }
      return false;
    })().finally(() => { setTimeout(() => { waking = null; }, 5000); });
    return waking;
  }
  const name = process.env.CODESPACE_NAME, tok = process.env.CODESPACE_API_TOKEN;
  if (!name || !tok) return false;
  if (!waking) waking = (async () => {
    try {
      await fetch('https://api.github.com/user/codespaces/' + encodeURIComponent(name) + '/start', { method: 'POST', headers: { Authorization: 'Bearer ' + tok, Accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(15000) });
      const end = Date.now() + 50000;
      while (Date.now() < end) { await sleep(2500); try { const h = await fetch((process.env.CODESPACE_URL || '').replace(/\/+$/, '') + '/health', { signal: AbortSignal.timeout(4000) }); if (h.ok) return true; } catch { /* */ } }
    } catch { /* */ }
    return false;
  })().finally(() => { setTimeout(() => { waking = null; }, 5000); });
  return waking;
}

async function call(method, path, body, ms = 30000) {
  let u = await execUrl();
  const headers = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + TOKEN() };
  if (process.env.CODESPACE_GH_TOKEN) headers['X-Github-Token'] = process.env.CODESPACE_GH_TOKEN;
  const go = () => fetch(u + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(ms) });
  let r;
  const startNew = async () => { if (path !== '/session' || !(await wake())) throw new Error('المنفّذ متوقف (يبدأ تلقائيًا عند توفر GH_DISPATCH_TOKEN، أو شغّله من GitHub)'); u = await execUrl(); };
  if (!u || !okUrl(u)) await startNew();
  if (!okUrl(u)) throw new Error('عنوان المنفّذ غير صالح (يلزم https)');
  try { r = await go(); }
  catch (e) {
    await startNew();
    try { r = await go(); } catch { throw new Error('تعذّر الوصول إلى المنفّذ بعد تشغيله'); }
  }
  const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch { /* */ }
  if (r.status === 401 || r.status === 403) throw new Error('رفض المنفّذ المصادقة (راجع CODESPACE_TOKEN / AGENT_EXEC_TOKEN)');
  if (r.status === 429) throw new Error('المنفّذ مشغول');
  if (!r.ok) throw new Error('خطأ من المنفّذ ' + r.status + (j && j.error ? ': ' + String(j.error).slice(0, 80) : ''));
  return j || {};
}

export class Sandbox {
  static async create() { const s = new Sandbox(); const r = await call('POST', '/session', {}, 20000); if (!r.sid) throw new Error('لم تُنشأ جلسة'); s.sid = r.sid; return s; }
  static async attach(sid) { const s = new Sandbox(); s.sid = sid; await call('POST', '/exec', { sid, cmd: 'true', args: [], timeoutMs: 5000 }, 10000); return s; }
  async writeFiles(files) {
    await call('POST', '/files', { sid: this.sid, files: files.map((f) => ({ path: f.path, b64: Buffer.from(f.content).toString('base64') })) }, 60000);
  }
  async runCommand(o) {
    const ms = 70000;
    const p = call('POST', '/exec', { sid: this.sid, cmd: o.cmd, args: o.args || [], timeoutMs: 58000 }, ms);
    const r = await (o.signal ? Promise.race([p, new Promise((_, no) => o.signal.addEventListener('abort', () => no(Object.assign(new Error('aborted'), { name: 'AbortError' })), { once: true }))]) : p);
    return { exitCode: r.exitCode, stdout: async () => r.stdout || '', stderr: async () => r.stderr || '' };
  }
  async stop() { try { await call('DELETE', '/session/' + this.sid, undefined, 10000); } catch { /* */ } }
}
export default { Sandbox };
