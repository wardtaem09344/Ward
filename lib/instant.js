// بيانات لحظية من خدمات مجانية بلا مفتاح: الطقس، أسعار الصرف، مواقيت الصلاة، إصدارات الحزم.
// lookup(query) يعيد نتيجة بحث جاهزة { title, url, content, date, prov, instant:true } أو null إن لم يكن السؤال من هذه الأنواع.
// لا يُرسل للخدمات الخارجية إلا اسم المكان أو اسم الحزمة.
const UA = 'ward-aiseek/3.57 (+https://ward-aiseek.vercel.app)';

async function getJSON(url, ms = 4000) {
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms);
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json', 'Accept-Language': 'ar,en' }, signal: ac.signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}

const AR_DIGITS = (s) => String(s).replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
const norm = (q) => AR_DIGITS(q).replace(/[؟?!.,،:]+(?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim();

// ───── تمييز نوع السؤال ─────
const WEATHER = /(?:^|\s)(?:ال|حالة ال)?(?:طقس)(?=\s|$)|درجة الحرارة|درجات الحرارة|\bweather\b/i;
const PRAYER = /مواقيت الصلاة|أوقات الصلاة|اوقات الصلاة|مواعيد الصلاة|أذان|اذان|\bprayer times?\b/i;
const STOP = new Set(('في ب بـ بمدينة مدينة محافظة عن على من الى إلى اليوم غدا غدًا بكرا بكرة الآن الان هلق هلأ حاليا حاليًا هذا هذه الاسبوع الأسبوع كم شو ما هو هي كيف ماهو ماهي ايش إيش قديش لو سمحت اعطني أعطني بدي اريد أريد ' +
  'طقس الطقس حالة درجة درجات الحرارة حرارة مواقيت أوقات اوقات مواعيد الصلاة صلاة أذان اذان المغرب الفجر الظهر العصر العشاء ' +
  'weather forecast temperature in at for the of today tomorrow now current this week what is whats prayer time times please').split(' '));

function placeOf(q) {
  const words = q.split(' ').filter((w) => w && !STOP.has(w.toLowerCase()) && !/^\d+$/.test(w));
  const place = words.join(' ').replace(/^بـ?(?=ال)/, '').trim();
  return place && words.length <= 4 && place.length <= 60 ? place : '';
}

const geoCache = new Map();
async function geocode(place) {
  if (geoCache.has(place)) return geoCache.get(place);
  const j = await getJSON('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=' + encodeURIComponent(place), 3500);
  const x = j && j[0];
  const g = x ? { lat: (+x.lat).toFixed(4), lon: (+x.lon).toFixed(4), name: String(x.display_name || place).split(/[,،]/).map((s) => s.trim()).filter(Boolean).filter((s, i, a) => i === 0 || i === a.length - 1).join('، ') } : null;
  if (geoCache.size > 200) geoCache.clear();
  geoCache.set(place, g);
  return g;
}

// ───── الطقس (MET Norway) ─────
const SKY = [[/thunder/, 'عواصف رعدية'], [/sleet/, 'مطر مع ثلج'], [/snow/, 'ثلج'], [/heavyrain/, 'مطر غزير'], [/lightrain/, 'مطر خفيف'], [/rain/, 'مطر'], [/fog/, 'ضباب'], [/partlycloudy/, 'غائم جزئيًا'], [/cloudy/, 'غائم'], [/fair/, 'صحو غالبًا'], [/clearsky/, 'صحو']];
const sky = (code) => { const s = SKY.find(([re]) => re.test(code || '')); return s ? s[1] : ''; };

async function weather(q) {
  const place = placeOf(q); if (!place) return null;
  const g = await geocode(place); if (!g) return null;
  const j = await getJSON(`https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${g.lat}&lon=${g.lon}`, 4500);
  const ts = j && j.properties && j.properties.timeseries;
  if (!ts || !ts.length) return null;
  const shift = Math.round(+g.lon / 15) * 3600000; // تقريب للتوقيت المحلي من خط الطول
  const now = ts[0], d0 = now.data.instant.details;
  const nowSky = sky(((now.data.next_1_hours || now.data.next_6_hours || {}).summary || {}).symbol_code);
  const days = new Map();
  for (const p of ts) {
    const day = new Date(Date.parse(p.time) + shift).toISOString().slice(0, 10);
    const d = days.get(day) || { min: Infinity, max: -Infinity, rain: 0, until: 0, n: 0 };
    const t = p.data.instant.details.air_temperature;
    d.min = Math.min(d.min, t); d.max = Math.max(d.max, t); d.n++;
    const span = p.data.next_1_hours ? [1, p.data.next_1_hours] : p.data.next_6_hours ? [6, p.data.next_6_hours] : null;
    const at = Date.parse(p.time);
    if (span && at >= d.until) { d.rain += (span[1].details || {}).precipitation_amount || 0; d.until = at + span[0] * 3600000; }
    days.set(day, d);
  }
  const lines = [...days].slice(0, 4).map(([day, d]) => `${day}: من ${Math.round(d.min)}° إلى ${Math.round(d.max)}°${d.rain >= 0.5 ? `، أمطار نحو ${d.rain.toFixed(1)} مم` : ''}`);
  return {
    title: `الطقس في ${g.name} (MET Norway)`,
    url: `https://www.openstreetmap.org/#map=10/${g.lat}/${g.lon}`,
    content: `الآن: ${Math.round(d0.air_temperature)}° مئوية${nowSky ? '، ' + nowSky : ''}، الرطوبة ${Math.round(d0.relative_humidity)}%، الرياح ${Math.round(d0.wind_speed * 3.6)} كم/س.\nالأيام القادمة (اليوم من الساعة الحالية فقط):\n${lines.join('\n')}\nالمصدر: MET Norway (CC BY 4.0).`,
  };
}

// ───── مواقيت الصلاة (AlAdhan) ─────
async function prayer(q) {
  const place = placeOf(q); if (!place) return null;
  const g = await geocode(place); if (!g) return null;
  const j = await getJSON(`https://api.aladhan.com/v1/timings?latitude=${g.lat}&longitude=${g.lon}`, 4500);
  const t = j && j.data && j.data.timings; if (!t) return null;
  const m = j.data.meta || {}, date = (j.data.date && j.data.date.readable) || '';
  return {
    title: `مواقيت الصلاة في ${g.name}${date ? ' — ' + date : ''}`,
    url: 'https://aladhan.com/',
    content: `الفجر ${t.Fajr}، الشروق ${t.Sunrise}، الظهر ${t.Dhuhr}، العصر ${t.Asr}، المغرب ${t.Maghrib}، العشاء ${t.Isha}.\nالتوقيت: ${m.timezone || 'المحلي'}${m.method && m.method.name ? '، طريقة الحساب: ' + m.method.name : ''}. قد تختلف دقائق عن التقويم المعتمد في بلدك.\nالمصدر: AlAdhan.`,
  };
}

// ───── أسعار الصرف (ExchangeRate-API المفتوحة) ─────
const CUR = [
  [/ليرة (?:ال)?سوري|ليرة بسوريا|\bSYP\b/i, 'SYP', 'الليرة السورية'], [/ليرة (?:ال)?تركي|\bTRY\b/, 'TRY', 'الليرة التركية'], [/ليرة (?:ال)?لبناني|\bLBP\b/i, 'LBP', 'الليرة اللبنانية'],
  [/دينار (?:ال)?[أا]ردني|\bJOD\b/i, 'JOD', 'الدينار الأردني'], [/دينار (?:ال)?عراقي|\bIQD\b/i, 'IQD', 'الدينار العراقي'], [/دينار (?:ال)?كويتي|\bKWD\b/i, 'KWD', 'الدينار الكويتي'],
  [/دينار (?:ال)?جزا[ئي]ري|\bDZD\b/i, 'DZD', 'الدينار الجزائري'], [/دينار (?:ال)?تونسي|\bTND\b/i, 'TND', 'الدينار التونسي'], [/دينار (?:ال)?ليبي|\bLYD\b/i, 'LYD', 'الدينار الليبي'],
  [/ريال (?:ال)?سعودي|\bSAR\b/i, 'SAR', 'الريال السعودي'], [/ريال (?:ال)?قطري|\bQAR\b/i, 'QAR', 'الريال القطري'], [/ريال (?:ال)?عماني|\bOMR\b/i, 'OMR', 'الريال العماني'], [/ريال (?:ال)?يمني|\bYER\b/i, 'YER', 'الريال اليمني'],
  [/درهم (?:ال)?مغربي|\bMAD\b/, 'MAD', 'الدرهم المغربي'], [/درهم|\bAED\b/i, 'AED', 'الدرهم الإماراتي'], [/جنيه (?:ال)?[إا]سترليني|استرليني|إسترليني|\bGBP\b|\bpound sterling\b/i, 'GBP', 'الجنيه الإسترليني'],
  [/جنيه (?:ال)?سوداني|\bSDG\b/i, 'SDG', 'الجنيه السوداني'], [/جنيه|\bEGP\b|\begyptian pound\b/i, 'EGP', 'الجنيه المصري'], [/يورو|\bEUR\b|\beuro\b/i, 'EUR', 'اليورو'],
  [/(?:^|\s)(?:ال)?ين(?:\s|$)|\bJPY\b|\byen\b/i, 'JPY', 'الين الياباني'], [/يوان|\bCNY\b|\byuan\b/i, 'CNY', 'اليوان الصيني'], [/روبل|\bRUB\b|\bruble\b/i, 'RUB', 'الروبل الروسي'],
  [/دولار|\bUSD\b|\bdollar\b/i, 'USD', 'الدولار الأمريكي'],
];
// عملة البلد إن ذُكر البلد فقط: «سعر الدولار في سوريا»
const LAND = [[/سوري|دمشق|حلب|\bsyria/i, 'SYP'], [/تركي|\bturkey/i, 'TRY'], [/لبنان|\blebanon/i, 'LBP'], [/مصر|\begypt/i, 'EGP'], [/العراق|بغداد|\biraq/i, 'IQD'], [/الأردن|الاردن|\bjordan/i, 'JOD'], [/السعودي|\bsaudi/i, 'SAR'], [/المغرب|\bmorocco/i, 'MAD'], [/الجزائر|\balgeria/i, 'DZD']];
const ASK = /سعر|صرف|كم يساوي|كم تساوي|يساوي|تساوي|تحويل|حول |حوّل |exchange|\brate\b|\bprice\b|convert| to /i;

function currenciesOf(q) {
  let rest = q; const found = [];
  for (const [re, code, name] of CUR) {
    const m = re.exec(rest);
    if (m) { found.push({ code, name, at: q.indexOf(m[0].trim()) }); rest = rest.replace(m[0], ' '); }
  }
  return found.sort((a, b) => a.at - b.at);
}

async function currency(q) {
  const list = currenciesOf(q);
  if (!list.length || !(ASK.test(q) || list.length > 1)) return null;
  if (list.length === 1) {
    const land = LAND.find(([re]) => re.test(q));
    const code = land ? land[1] : list[0].code === 'USD' ? '' : 'USD';
    if (!code || code === list[0].code) return null;
    list.push({ code, name: (CUR.find((c) => c[1] === code) || [])[2] || code });
  }
  const [a, b] = list;
  const j = await getJSON('https://open.er-api.com/v6/latest/' + a.code, 4500);
  const rate = j && j.result === 'success' && j.rates && j.rates[b.code];
  if (!rate) return null;
  const am = /(\d+(?:\.\d+)?)/.exec(q.replace(/(\d),(?=\d{3})/g, '$1'));
  const n = am ? +am[1] : 1;
  const fmt = (v) => (v >= 100 ? v.toFixed(0) : v >= 1 ? v.toFixed(2) : v.toPrecision(3));
  const date = String(j.time_last_update_utc || '').replace(/ \d\d:\d\d:\d\d.*$/, '');
  return {
    title: `${a.name} مقابل ${b.name}`,
    url: 'https://www.exchangerate-api.com',
    content: `${n} ${a.code} = ${fmt(n * rate)} ${b.code} (سعر مرجعي، آخر تحديث ${date}).\n${a.code === 'SYP' || b.code === 'SYP' ? 'تنبيه: سعر السوق في سوريا قد يختلف كثيرًا عن المرجعي، وتأكد هل الرقم بالليرة القديمة أم الجديدة.\n' : ''}Rates By Exchange Rate API (https://www.exchangerate-api.com).`,
    date,
  };
}

// ───── إصدارات الحزم (npm / PyPI) ─────
const PKG_STOP = new Set('npm pypi pip install i latest version of the package release newest current what is whats python node js library'.split(' '));
async function pkg(q) {
  const eco = /\bnpm\b/i.test(q) ? 'npm' : /\b(?:pypi|pip)\b/i.test(q) ? 'pypi' : '';
  if (!eco || !/version|latest|release|install|إصدار|اصدار|نسخة/i.test(q)) return null;
  const names = q.split(' ').filter((w) => /^(?:@[a-z0-9][\w.-]*\/)?[a-z0-9][\w.-]*$/i.test(w) && !PKG_STOP.has(w.toLowerCase()) && !/^[\d.]+$/.test(w));
  if (names.length !== 1) return null;
  const name = names[0].toLowerCase();
  if (eco === 'npm') {
    const j = await getJSON('https://registry.npmjs.org/' + name.replace('/', '%2F') + '/latest');
    if (!j || !j.version) return null;
    return { title: `${name} على npm: الإصدار ${j.version}`, url: 'https://www.npmjs.com/package/' + name, content: `أحدث إصدار: ${j.version}. ${String(j.description || '').slice(0, 300)}\nالتثبيت: npm install ${name}` };
  }
  const j = await getJSON(`https://pypi.org/pypi/${encodeURIComponent(name)}/json`);
  const i = j && j.info; if (!i || !i.version) return null;
  return { title: `${name} على PyPI: الإصدار ${i.version}`, url: `https://pypi.org/project/${encodeURIComponent(name)}/`, content: `أحدث إصدار: ${i.version}${i.requires_python ? '، يتطلب Python ' + i.requires_python : ''}. ${String(i.summary || '').slice(0, 300)}\nالتثبيت: pip install ${name}` };
}

function kindOf(query) {
  const q = norm(query);
  if (!q || q.length > 120) return null;
  if (PRAYER.test(q)) return ['prayer', prayer, q];
  if (WEATHER.test(q)) return ['weather', weather, q];
  if (/\b(?:npm|pypi|pip)\b/i.test(q)) return ['package', pkg, q];
  if (currenciesOf(q).length) return ['currency', currency, q];
  return null;
}

const cache = new Map();
async function lookup(query) {
  const k = kindOf(query);
  if (!k) return null;
  const [kind, fn, q] = k, ck = kind + '|' + q.toLowerCase();
  const hit = cache.get(ck);
  if (hit && Date.now() - hit.t < 5 * 60000) return hit.v;
  let v = null;
  try { const r = await fn(q); if (r) v = { date: new Date().toISOString().slice(0, 10), ...r, prov: 'بيانات حية', instant: true }; }
  catch (e) { console.warn('instant', kind, String((e && e.message) || e).slice(0, 80)); return null; }
  if (v) { if (cache.size > 300) cache.clear(); cache.set(ck, { t: Date.now(), v }); }
  return v;
}

module.exports = { lookup, kindOf, placeOf, currenciesOf };
