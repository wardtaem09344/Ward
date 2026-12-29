// جلب آمن للروابط التي يتحكم بها المستخدم: يمنع SSRF (عناوين داخلية/خاصة) حتى لو كان النطاق يشير إليها،
// ويتحقق من عنوان IP لحظة الاتصال (لا يمكن تجاوزه بـ DNS rebinding) ويعيد الفحص بعد كل تحويل.
const dns = require('dns'), net = require('net'), http = require('http'), https = require('https');

function v4n(ip) { const p = ip.split('.').map(Number); return p.length === 4 && p.every((x) => x >= 0 && x <= 255) ? ((p[0] << 24) >>> 0) + (p[1] << 16) + (p[2] << 8) + p[3] : null; }
const inV4 = (n, base, bits) => { const b = v4n(base); const m = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0; return ((n & m) >>> 0) === ((b & m) >>> 0); };
const V4_BLOCK = [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4]];

// true إذا كان العنوان خاصًا/داخليًا/محجوزًا
function isPrivateIp(ip) {
  ip = String(ip || '').trim().replace(/^\[|\]$/g, '').split('%')[0];
  if (net.isIPv4(ip)) { const n = v4n(ip); return n === null || V4_BLOCK.some(([b, bits]) => inV4(n, b, bits)); }
  if (net.isIPv6(ip)) {
    const l = ip.toLowerCase();
    const m = /^(?:::ffff:|::)(\d+\.\d+\.\d+\.\d+)$/.exec(l); if (m) return isPrivateIp(m[1]);       // IPv4 مضمّن
    const h = /^(?:::ffff:|64:ff9b::)([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(l);                      // مضمّن بصيغة سداسية
    if (h) { const a = parseInt(h[1], 16), b = parseInt(h[2], 16); return isPrivateIp(`${a >> 8}.${a & 255}.${b >> 8}.${b & 255}`); }
    if (l === '::' || l === '::1') return true;
    const first = parseInt(l.split(':')[0] || '0', 16);
    if ((first & 0xfe00) === 0xfc00 || (first & 0xffc0) === 0xfe80 || (first & 0xff00) === 0xff00) return true; // ULA, link-local, multicast
    return false;
  }
  return true; // ليس عنوان IP صالحًا
}

const ALLOW_LOCAL = () => process.env.SAFENET_ALLOW_LOCAL === '1'; // للاختبارات المحلية فقط
const PORTS = new Set(['', '80', '443', '8080', '8443']);

function safeLookup(host, opts, cb) {
  if (typeof opts === 'function') { cb = opts; opts = {}; }
  dns.lookup(host, { ...opts, all: true }, (err, addrs) => {
    if (err) return cb(err);
    if (!addrs || !addrs.length) return cb(new Error('تعذّر حل النطاق'));
    if (!ALLOW_LOCAL() && addrs.some((a) => isPrivateIp(a.address))) { const e = new Error('عنوان داخلي غير مسموح'); e.code = 'ESSRF'; return cb(e); }
    if (opts && opts.all) return cb(null, addrs);
    cb(null, addrs[0].address, addrs[0].family);
  });
}

function check(u) {
  let x; try { x = new URL(u); } catch { const e = new Error('رابط غير صالح'); e.code = 'ESSRF'; throw e; }
  if (!/^https?:$/.test(x.protocol) || x.username || x.password) { const e = new Error('رابط غير مسموح'); e.code = 'ESSRF'; throw e; }
  if (!ALLOW_LOCAL() && !PORTS.has(x.port)) { const e = new Error('منفذ غير مسموح'); e.code = 'ESSRF'; throw e; }
  const h = x.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!ALLOW_LOCAL() && (h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') || h.endsWith('.internal') || (net.isIP(h) && isPrivateIp(h)))) { const e = new Error('عنوان داخلي غير مسموح'); e.code = 'ESSRF'; throw e; }
  return x;
}

// GET آمن: {status, headers, buf, url}. opts: ms, max (بايت)، headers، redirects
async function get(url, opts) {
  opts = opts || {};
  const ms = opts.ms || 8000, max = opts.max || 2500000, deadline = Date.now() + ms;
  let cur = url;
  for (let hop = 0; hop <= (opts.redirects == null ? 4 : opts.redirects); hop++) {
    const x = check(cur);
    const res = await new Promise((resolve, reject) => {
      const mod = x.protocol === 'https:' ? https : http;
      const left = Math.max(500, deadline - Date.now());
      const req = mod.request({ protocol: x.protocol, hostname: x.hostname.replace(/^\[|\]$/g, ''), port: x.port || undefined, path: x.pathname + x.search, method: 'GET', lookup: safeLookup, timeout: left,
        headers: { ...(opts.headers || {}), 'Accept-Encoding': 'identity', Host: x.host } }, (r) => {
        const parts = []; let n = 0;
        r.on('data', (c) => { n += c.length; if (n > max) { parts.push(c.subarray(0, c.length - (n - max))); r.destroy(); } else parts.push(c); });
        const fin = () => resolve({ status: r.statusCode, headers: r.headers, buf: Buffer.concat(parts) });
        r.on('end', fin); r.on('close', fin); r.on('error', () => fin());
      });
      req.on('timeout', () => req.destroy(Object.assign(new Error('انتهت المهلة'), { code: 'ETIMEDOUT' })));
      req.on('error', reject);
      req.end();
    });
    if ([301, 302, 303, 307, 308].includes(res.status) && res.headers.location) { cur = new URL(res.headers.location, x).toString(); continue; }
    return { ...res, url: cur };
  }
  throw new Error('تحويلات كثيرة');
}

// فحص مسبق بسيط (لاستعماله قبل fetch عادي موثوق نسبيًا): يحل النطاق ويرفض الداخلي
async function assertPublic(url) {
  const x = check(url);
  const h = x.hostname.replace(/^\[|\]$/g, '');
  if (net.isIP(h)) return;
  const addrs = await dns.promises.lookup(h, { all: true });
  if (!ALLOW_LOCAL() && addrs.some((a) => isPrivateIp(a.address))) { const e = new Error('عنوان داخلي غير مسموح'); e.code = 'ESSRF'; throw e; }
}

module.exports = { get, isPrivateIp, assertPublic, check, safeLookup };
