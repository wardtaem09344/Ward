// الصور: توليد (OVHcloud AI Endpoints · SDXL، ثم Pollinations احتياطيًا) وتحليل المرفقات (نماذج رؤية OVHcloud).
// كلها واجهات رسمية موثّقة وتعمل بلا مفتاح: OVH طلبان في الدقيقة لكل نموذج ولكل IP، وPollinations طلب كل 45 ثانية تقريبًا.
// مفتاح OVH (متغير OVH_AI_KEY أو من تبويب المزودين) يرفع الحد. لا يصل المفتاح إلى المتصفح.
const db = require('./db.js');

const OVH = 'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1';
const POLL = 'https://image.pollinations.ai/prompt/';
const M_IMG = 'stable-diffusion-xl-base-v10';
const VIS = ['Mistral-Small-3.2-24B-Instruct-2506', 'Qwen2.5-VL-72B-Instruct', 'qwen3-vl-30b-a3b', 'Qwen3.5-9B'];
const TXT = ['Meta-Llama-3_3-70B-Instruct', 'Mistral-Small-3.2-24B-Instruct-2506', 'gpt-oss-20b'];
const MAX_URL = 560000; // أقل من حد التخزين العام للصورة (lib/pimg.js)

const hasAr = (s) => /[؀-ۿ]/.test(s);
async function ovhKey() {
  if (process.env.OVH_AI_KEY) return process.env.OVH_AI_KEY;
  if (!db.enabled()) return '';
  try { const st = await db.jget('prov'); return (st && st.keys && st.keys.ovh) || ''; } catch { return ''; }
}
const cfg = async () => ({ on: process.env.IMAGES_OFF !== '1' });

async function post(path, body, k, ms) {
  const send = (key) => fetch(OVH + path, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...(key ? { Authorization: 'Bearer ' + key } : {}) }, body: JSON.stringify(body), signal: AbortSignal.timeout(ms) });
  let r = await send(k);
  if (k && (r.status === 401 || r.status === 403)) r = await send(''); // مفتاح خاطئ: نعود للوصول المجهول
  const j = await r.json().catch(() => null);
  if (!r.ok || !j) { const e = new Error('OVH ' + r.status); e.status = r.status; throw e; }
  return j;
}
// يجرّب النماذج بالترتيب حتى يرد أحدها بنص (لكل نموذج حده المستقل)
async function chat(models, messages, maxTokens, ms) {
  const k = await ovhKey(); let last = null; const end = Date.now() + ms * 2;
  for (const model of models) {
    if (Date.now() > end) break;
    try {
      const j = await post('/chat/completions', { model, messages, max_tokens: maxTokens, temperature: 0.3 }, k, ms);
      const c = j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
      const t = String(c || '').replace(/<think>[\s\S]*?<\/think>/g, '').trim();
      if (t) return t;
    } catch (e) { last = e; }
  }
  throw last || new Error('لم يرد أي نموذج');
}

// يحوّل الوصف العربي أو القصير إلى وصف إنجليزي غني (مولّدات الصور لا تفهم العربية جيدًا)
async function enhance(prompt) {
  try {
    const t = (await chat(TXT, [{ role: 'system', content: 'You write image-generation prompts. Translate to English if needed. Output ONE English prompt only (max 60 words): concrete subject, style, lighting, composition, colors. No quotes, no explanations. Keep any requested text/words exactly.' }, { role: 'user', content: prompt }], 500, 12000)).replace(/^["'\s]+|["'\s]+$/g, '').trim();
    return t.length >= 8 && !hasAr(t.slice(0, 30)) ? t : prompt;
  } catch { return prompt; }
}

const mimeOf = (b) => (b[0] === 0x89 && b[1] === 0x50 ? 'image/png' : b[0] === 0xff && b[1] === 0xd8 ? 'image/jpeg' : b.slice(8, 12).toString() === 'WEBP' ? 'image/webp' : '');
// SDXL يعيد PNG كبيرًا: نحوّله إلى JPEG (ونصغّره للنصف عند الحاجة) كي يُحفظ ويُضمَّن في المواقع
function toDataUrl(buf) {
  const mime = mimeOf(buf);
  if (!mime) throw new Error('رد الخدمة ليس صورة');
  const as = (m, b) => 'data:' + m + ';base64,' + b.toString('base64');
  let out = as(mime, buf);
  if (mime !== 'image/png' || out.length <= MAX_URL) return out;
  try {
    const { PNG } = require('pngjs'), jpeg = require('jpeg-js');
    let { width, height, data } = PNG.sync.read(buf);
    const enc = (q) => as('image/jpeg', jpeg.encode({ data, width, height }, q).data);
    out = enc(86);
    if (out.length > MAX_URL) out = enc(72);
    if (out.length > MAX_URL) {
      const w = width >> 1, h = height >> 1, small = Buffer.alloc(w * h * 4);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 4; c++) {
        const i = (y * 2 * width + x * 2) * 4 + c;
        small[(y * w + x) * 4 + c] = (data[i] + data[i + 4] + data[i + width * 4] + data[i + width * 4 + 4]) >> 2;
      }
      data = small; width = w; height = h; out = enc(82);
    }
  } catch (e) { console.error('image convert:', e && e.message); }
  return out;
}

async function ovhImage(prompt) {
  const j = await post('/images/generations', { model: M_IMG, prompt: prompt.slice(0, 1200), size: '1024x1024' }, await ovhKey(), 60000);
  const b64 = j.data && j.data[0] && j.data[0].b64_json;
  if (!b64) throw new Error('لم يرجع الخادم صورة');
  return toDataUrl(Buffer.from(b64, 'base64'));
}
async function pollImage(prompt) {
  const url = POLL + encodeURIComponent(prompt.slice(0, 600)) + '?width=768&height=768&safe=true&seed=' + Math.floor(Math.random() * 1e6);
  const r = await fetch(url, { signal: AbortSignal.timeout(45000) });
  if (!r.ok) { const e = new Error('Pollinations ' + r.status); e.status = r.status; throw e; }
  return toDataUrl(Buffer.from(await r.arrayBuffer()));
}

async function gen(prompt, opts = {}) {
  if (!(await cfg()).on) { const e = new Error('خدمة الصور متوقفة من إعدادات الخادم'); e.code = 'off'; throw e; }
  const p0 = String(prompt || '').trim().slice(0, 800); if (!p0) throw new Error('اكتب وصف الصورة');
  const p = opts.enhance === false ? p0 : await enhance(p0);
  const errs = [];
  for (const f of [ovhImage, pollImage]) {
    try { return { img: await f(p), prompt: p }; } catch (e) { errs.push(e); console.error('image:', f.name, e && e.message); }
  }
  if (errs.some((e) => e.status === 429 || e.status === 402)) throw new Error('خدمة الصور المجانية مشغولة الآن (حد الطلبات)؛ أعد المحاولة بعد دقيقة');
  throw new Error('تعذّر توليد الصورة الآن، أعد المحاولة');
}

async function describe(images, question) {
  const imgs = (images || []).filter((x) => /^data:image\/(png|jpe?g|webp|gif);base64,/.test(x)).slice(0, 2);
  if (!imgs.length) throw new Error('لا توجد صورة صالحة');
  const q = String(question || '').trim() || 'صف هذه الصورة بدقة: العناصر والأشخاص والألوان والتخطيط، واكتب حرفيًا كل نص ظاهر فيها (OCR) وأي أرقام أو جداول أو مخططات، وإن كانت واجهة تطبيق أو كودًا فاذكر عناصرها وأخطاءها الظاهرة.';
  try {
    return await chat(VIS, [{ role: 'user', content: [{ type: 'text', text: q + '\nأجب بالعربية، وانقل أي نص إنجليزي ظاهر كما هو.' }, ...imgs.map((u) => ({ type: 'image_url', image_url: { url: u } }))] }], 900, 40000);
  } catch (e) {
    if (e.status === 429) throw new Error('خدمة تحليل الصور المجانية مشغولة الآن؛ أعد المحاولة بعد دقيقة');
    throw new Error('تعذّر تحليل الصورة الآن');
  }
}
module.exports = { cfg, gen, describe, hasAr, toDataUrl };
