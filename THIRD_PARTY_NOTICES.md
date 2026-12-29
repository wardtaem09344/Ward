# إشعارات الأطراف الثالثة

## DeepSeek Harness (MIT)
https://github.com/deepseek-ai/deepseek-harness — Copyright (c) DeepSeek AI.
مأخوذ منه (بتكييف إلى JavaScript وإلى سياق هذا التطبيق):
- `lib/patch.js`: محلّل رقعة `apply_patch` ومطابقة الأسطر المتسامحة بأربع مراحل (من `packages/fs/fs-patch`).
- فكرة `todo_write` (خطة المهام المتتالية)، وحارس تكرار الاستدعاءات (`guard/repeat-tool-reminder`)، واقتطاع المخرجات الطويلة مع تلميح الاسترجاع (`spill`).

## OpenAI Codex (Apache-2.0)
محلّل صيغة الرقعة في DeepSeek Harness مبني على محلّل Codex (`parser.rs`, `seek_sequence.rs`) — Copyright 2025 OpenAI.
