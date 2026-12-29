// هل يحتاج سؤال المستخدم إلى بحث ويب قبل الجواب؟ (الشات العادي يميل لأن يجيب من الذاكرة فنُلزمه بالبحث)
const SKIP = /^(?:\W*)(?:مرحبا|مرحبًا|اهلا|أهلا|هلا|سلام|السلام عليكم|شكرا|شكرًا|يسلمو|تسلم|تمام|ok|okay|hi|hello|hey|thanks|thank you|bye|مع السلامة)\b/i;
const NOSEARCH = /(?:ترجم|ترجمة|لخّص|لخص|تلخيص|أعد صياغة|اعد صياغة|صحّح|صحح|دقق|اكتب لي (?:قصة|قصيدة|شعر|رسالة|إيميل|ايميل|مقال)|ألّف|الف لي|قصيدة|نكتة|ما اسمك|من أنت|من انت|who are you|translate|summari[sz]e|rewrite|proofread|write (?:me )?a (?:poem|story|email))/i;
const CODE = /```|(?:^|\s)(?:function|const|let|def|class|import|SELECT|<div|<\/)\b|(?:(?:^|\s)برمج(?:\s|لي)|اكتب (?:لي )?(?:كود|برنامج|سكربت|دالة)|أصلح (?:الكود|الخطأ)|debug|refactor|اصلح الكود)/i;
const LIVE = /(?:^|\s)(?:ال)?طقس(?:\s|$)|سعر (?:ال)?(?:دولار|يورو|ليرة|ذهب)|سعر صرف|مواقيت الصلاة|أوقات الصلاة|اوقات الصلاة|^weather |exchange rate|prayer times/i;
const MATH = /^[\s\d+\-*/().=^%√x×÷؟?]+$/;
const Q = /[؟?]|(?:^|\s)(?:ما|ماذا|ماهو|ماهي|من|متى|أين|اين|كم|هل|كيف|لماذا|لما|شو|شوو|ليش|وين|مين|قديش|إيش|ايش|what|who|when|where|which|how|why|is|are|does|do|can)\b|(?:أخبرني|اخبرني|قلي|قولي|اشرح|وضح|قارن|ابحث|دور على|أفضل|افضل|اقترح|رشح|سعر|اسعار|أسعار|آخر|اخر|جديد|حالي|الان|الآن|اليوم|أخبار|اخبار|نتيجة|نتائج|مباراة|طقس|مراجعة|مقارنة|مواصفات|تحديث|إصدار|اصدار|رابط|موقع|عنوان|رقم|عدد|تاريخ|معنى|تعريف|الفرق بين|latest|price|news|review|compare|best|difference|version|release)/i;
function needsSearch(text) {
  const t = String(text || '').trim();
  if (LIVE.test(t) && t.length < 120 && !CODE.test(t) && !NOSEARCH.test(t)) return true; // بيانات لحظية: طقس، صرف، مواقيت
  if (t.length < 12 || SKIP.test(t) || NOSEARCH.test(t) || CODE.test(t) || MATH.test(t)) return false;
  return Q.test(t);
}
module.exports = { needsSearch };
