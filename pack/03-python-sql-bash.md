# Python / SQL / Bash / لغات أخرى

## Python
- استخدم f-strings، `pathlib.Path`، `with open(...) as f`، وفهم القوائم `[x for x in xs if cond]`.
- بيئة معزولة: `python -m venv .venv && source .venv/bin/activate && pip install -r requirements.txt`.
- معالجة الأخطاء: التقط الاستثناء المحدد (`except ValueError`) لا `except:` العامة.
- `dataclass` للبيانات، `typing` للتلميحات، `argparse` لواجهة سطر الأوامر، `logging` بدل `print` في البرامج الحقيقية.
- الطلبات: `requests.get(url, timeout=10)` دائمًا مع timeout؛ `r.raise_for_status()`.
- ملفات CSV/JSON: `csv.DictReader`, `json.load`; للبيانات الكبيرة `pandas.read_csv(chunksize=...)`.
- التزامن: `asyncio` مع `aiohttp/httpx` للـ I/O، و`concurrent.futures.ThreadPoolExecutor` للمهام المتوازية البسيطة.
- أخطاء شائعة: معامل افتراضي قابل للتغيير (`def f(x=[])`)، تعديل قائمة أثناء التكرار، مقارنة float بالمساواة، نسيان `encoding='utf-8'`.
- Flask/FastAPI: مسارات رفيعة + Pydantic للتحقق + معالجة أخطاء موحدة. لا تُشغّل `debug=True` في الإنتاج.
```python
from pathlib import Path
import json

def load_config(path: str) -> dict:
    p = Path(path)
    if not p.exists():
        return {}
    with p.open(encoding="utf-8") as f:
        return json.load(f)
```

## SQL
- اكتب الاستعلامات بمعاملات (parameterized) دائمًا: `WHERE id = $1` لا دمج النصوص (حقن SQL).
- فهارس (Index) على الأعمدة المستخدمة في `WHERE/JOIN/ORDER BY` بكثرة. `EXPLAIN ANALYZE` لفحص الخطة.
- `JOIN` الصحيح: `INNER` للمطابقة، `LEFT` عند السماح بغياب المقابل. انتبه لتكرار الصفوف عند join علاقة واحد-لمتعدد.
- التجميع: `GROUP BY` مع `COUNT/SUM/AVG`, و`HAVING` للتصفية بعد التجميع. دوال النافذة: `ROW_NUMBER() OVER (PARTITION BY ... ORDER BY ...)`.
- المعاملات (Transactions) للعمليات المتعددة المتلازمة؛ `BEGIN ... COMMIT/ROLLBACK`.
- التصميم: مفتاح أساسي لكل جدول، مفاتيح أجنبية، `NOT NULL` وقيود `UNIQUE/CHECK`، وتطبيع معقول (لا تكرر البيانات بلا سبب).
- Pagination: `LIMIT n OFFSET m` للصغير، و«keyset» (`WHERE id > last ORDER BY id LIMIT n`) للكبير.
```sql
SELECT u.id, u.name, COUNT(o.id) AS orders
FROM users u LEFT JOIN orders o ON o.user_id = u.id
WHERE u.created_at >= $1
GROUP BY u.id, u.name
HAVING COUNT(o.id) > 0
ORDER BY orders DESC
LIMIT 20;
```

## Redis (نمط الاستخدام)
- مفاتيح ذات بادئة: `user:42`, `job:abc:lock`. أضف `EX` (انتهاء) للمؤقتات.
- `SET key val NX EX 30` لقفل بسيط. `HSET/HGETALL` للسجلات، `SADD/SISMEMBER` للمجموعات، `INCR` للعدّادات، وpipeline لتقليل الرحلات.

## Bash / سطر الأوامر
- ابدأ السكربت بـ `#!/usr/bin/env bash` و`set -euo pipefail`. ضع المتغيرات بين علامتي اقتباس `"$var"`.
- أوامر مفيدة: `grep -rn "نص" .`, `find . -name "*.js" -not -path "./node_modules/*"`, `sed -i 's/a/b/g' f`, `jq '.a.b' f.json`, `curl -sS -o /dev/null -w "%{http_code}" URL`, `xargs`, `sort | uniq -c | sort -rn`, `tar -czf`, `diff -u a b`.
- لا تستخدم `rm -rf` بمتغير قد يكون فارغًا. تحقق قبل الحذف.
- Git: `git status`, `git diff`, `git add -p`, `git commit -m`, `git log --oneline -n 10`, `git stash`, `git restore <file>`.

## HTML/CSS (انظر أيضًا ملف الواجهات)
- ابدأ دائمًا بـ `<!doctype html>`, `<meta charset="utf-8">`, `<meta name="viewport" content="width=device-width,initial-scale=1">`, و`lang`/`dir` المناسبين (`lang="ar" dir="rtl"`).

## Java / C# / Go / Rust / PHP / Kotlin / Swift (قواعد عامة)
- التزم بتقاليد اللغة (التسمية، التنسيق، هيكل المشروع) وأدوات البناء القياسية: Maven/Gradle، `dotnet`، `go mod`، `cargo`، Composer، SwiftPM.
- Go: أرجع `error` صراحةً وتحقق منه فورًا؛ `defer` للتنظيف؛ goroutines مع `context` للإلغاء و`sync.WaitGroup`.
- Rust: الملكية والاستعارة؛ استخدم `Result/Option` و`?`؛ تجنّب `unwrap()` في الشيفرة الحقيقية.
- Java/Kotlin: استخدم try-with-resources / `use`، وStreams بحذر، وnull-safety في Kotlin.
- C/C++: تحقق من حدود المصفوفات، حرّر الذاكرة، وفضّل `std::vector/string/unique_ptr` على المؤشرات الخام.
- PHP: PDO مع prepared statements، `htmlspecialchars` عند العرض، و`password_hash/password_verify` لكلمات المرور.
