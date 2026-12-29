# تصميم واجهات API والبوتات والنشر

## تصميم REST عملي
- موارد بأسماء جمع: `GET /api/users`, `POST /api/users`, `GET /api/users/:id`, `PATCH /api/users/:id`, `DELETE /api/users/:id`.
- حالات HTTP الصحيحة (200/201/204/400/401/403/404/409/422/429/500) وجسم خطأ موحّد `{ "error": "رسالة", "code": "..." }`.
- تحقق من المدخلات عند الحدود (النوع، الطول، النطاق)، وقيّد أحجام الجسم.
- Pagination: `?limit=20&cursor=...` والاستجابة تحوي `next`.
- الإصدارات: `/api/v1/...` عند التغييرات غير المتوافقة.
- التوثيق: مثال طلب/استجابة لكل نقطة في README.
- البث (Streaming): Server-Sent Events: `Content-Type: text/event-stream`, سطور `data: {...}\n\n`, وإنهاء بـ `[DONE]`. في العميل: `fetch` + `res.body.getReader()` + `TextDecoder`.

## بوتات تيليغرام
- أنشئ البوت عبر @BotFather واحصل على التوكن (سرّ في متغير بيئة).
- أسلوب Webhook على Vercel: نقطة `api/telegram.js` تستقبل `POST` بالتحديث `update.message.text` وترد بـ `fetch('https://api.telegram.org/bot<TOKEN>/sendMessage', {chat_id, text})`. اضبط الـ webhook بـ `setWebhook`، وتحقق من `secret_token` في الترويسة `X-Telegram-Bot-Api-Secret-Token`.
- أو Long polling محليًا بـ `getUpdates`. اعرف حدود الرسالة (4096 حرفًا) وقسّم الرسائل الطويلة. `parse_mode` مع هروب الأحرف الخاصة.
- لوحات أزرار: `reply_markup: { inline_keyboard: [[{ text, callback_data }]] }` ومعالجة `callback_query`.

## بوتات ديسكورد وغيرها
- `discord.js` أو `discord.py`: أوامر slash، نوايا (intents) الأدنى اللازم، وعدم كتابة التوكن في الكود.

## Docker (مختصر)
```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .
EXPOSE 3000
CMD ["node", "server.js"]
```
- لا تنسخ `.env` ولا `node_modules` (`.dockerignore`). استخدم مستخدمًا غير root عند الإمكان.

## CI/CD وجودة
- GitHub Actions: `on: [push]` ← `checkout` ← `setup-node` ← `npm ci` ← `npm test`.
- Linter/Formatter: ESLint + Prettier (JS)، `ruff`/`black` (Python).
- مراجعة قبل الدمج: فرع لكل ميزة، التزامات صغيرة، وصف واضح للتغيير.

## تطبيقات الجوال والمكتب (نظرة سريعة)
- PWA: أسرع طريق لتطبيق جوال من موقع. Capacitor يلفّ موقعك كتطبيق أصلي.
- React Native/Expo: مكوّنات أصلية بلغة JS؛ Flutter (Dart) بواجهة موحّدة؛ Android أصلي: Kotlin + Jetpack Compose.
- مكتبي: Electron (ويب داخل نافذة) أو Tauri (أخف).

## الذكاء الاصطناعي في التطبيقات
- استدعاء نماذج اللغة: أرسل سياقًا موجزًا، ثبّت تعليمات النظام، وحدّد المهلة، وعالج الأخطاء والتحديد بالمعدل.
- لا تثق بمخرجات النموذج في عمليات حساسة (أوامر/استعلامات) دون تحقق؛ عقّم المدخلات والمخرجات.
- التخزين المؤقت للردود المتكررة، وقياس التكلفة، وحدّ طول المحادثة بتلخيص الأقدم.
- RAG: قسّم المستندات لمقاطع (~800–1500 حرف)، فهرس بالكلمات أو التضمينات، واسترجع الأقرب، وأدرجه في التعليمات مع الإسناد.
