// يبني lib/pack-data.json من ملفات pack/*.md (قسم لكل عنوان ##). شغّله بعد أي تعديل: node scripts/build-pack.js
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..', 'pack');
const out = [];
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.md')).sort()) {
  const raw = fs.readFileSync(path.join(dir, f), 'utf8').replace(/\r/g, '');
  const doc = (/^#\s+(.+)$/m.exec(raw) || [, f])[1].trim();
  const parts = raw.split(/^## /m).slice(1);
  for (const p of parts) {
    const nl = p.indexOf('\n');
    const title = p.slice(0, nl).trim(), text = p.slice(nl + 1).trim();
    if (text.length < 40) continue;
    out.push({ f: f.replace(/\.md$/, ''), d: doc, t: title, x: text });
  }
}
fs.writeFileSync(path.join(__dirname, '..', 'lib', 'pack-data.json'), JSON.stringify({ v: 1, n: out.length, s: out }));
console.log('sections:', out.length, 'chars:', out.reduce((n, s) => n + s.x.length, 0));
