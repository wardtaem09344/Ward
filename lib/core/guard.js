// حارس أوامر الطرفية: يرفض ما يكشف ملفات النظام أو الأسرار أو يضرّ بالآلة، ويقبل أوامر المشروع العادية.
// يُستدعى قبل تنفيذ أي <run>؛ يعيد '' إن كان الأمر مقبولًا أو رسالة رفض بالعربية.
const RULES = [
  [/(^|[;&|`(]\s*|\bsudo\s+|\bxargs\s+)(?:printenv|env|export\s+-p|declare\s+-x|set)\s*(?:$|[;&|)`>])/m, 'عرض متغيرات البيئة قد يكشف أسرارًا'],
  [/\/proc\/(?:self|\d+|\*)\/(?:environ|cmdline|maps|mem|fd)|\/proc\/(?:cpuinfo|meminfo|version|mounts|kallsyms)\b/, 'ملفات /proc ليست من عمل المشروع'],
  [/(?:^|[\s;&|<>"'=(])(?:\/etc|\/root|\/var\/(?:log|lib|run|spool)|\/sys|\/boot|\/dev\/(?:mem|kmem|sd|nvme)|\/usr\/(?:local\/)?(?:lib\/node_modules|share\/doc))\b/, 'مسارات النظام خارج مجلد المشروع ممنوعة'],
  [/(?:^|[\s;&|<>"'=(~])(?:~|\$HOME|\/home\/[^\s\/]+|\/Users\/[^\s\/]+)\/\.(?:ssh|aws|gnupg|kube|docker|netrc|npmrc|pypirc|config|git-credentials|bash_history|zsh_history|env)\b/, 'ملفات الاعتماد والإعدادات الشخصية ممنوعة'],
  [/\b(?:cat|less|more|head|tail|strings|xxd|base64|cp|mv|tar|zip|scp|rsync)\b[^\n;&|]*\s(?:\/etc\/|\/root\b|\/proc\/|\/sys\/)/, 'قراءة ملفات النظام ممنوعة'],
  [/\b(?:GW_TOKEN|GW_PIN|GW_URL|TERM_DRIVER|GH_DISPATCH_TOKEN|VERCEL_[A-Z_]*|KV_REST_API_[A-Z_]*|CF_API_TOKEN|BROWSERBASE_[A-Z_]*|AWS_SECRET[A-Z_]*|[A-Z_]*(?:SECRET|PRIVATE_KEY|API_KEY|ACCESS_TOKEN))\b/, 'أسماء متغيرات الأسرار محظورة'],
  [/\b(?:find|ls|tree|du|locate)\b[^\n;&|]*\s\/(?:\s|$|\*)|\bfind\s+\/\s/, 'استكشاف جذر النظام ممنوع؛ اعمل داخل مجلد المشروع'],
  [/\b(?:history|last|lastlog|lsof|ss\s+-[a-z]*p|netstat\s+-[a-z]*p|ifconfig|ip\s+(?:a|addr|route)|hostnamectl|uname\s+-a|lsblk|df\s+-h\s+\/|mount|dmesg|journalctl|systemctl|crontab)\b/, 'معلومات الجهاز والشبكة الداخلية ممنوعة'],
  [/169\.254\.169\.254|metadata\.google\.internal|\blocalhost:(?:22|2375|2376|6379|5432|3306|9200)\b/, 'عناوين البنية الداخلية ممنوعة'],
  [/\/dev\/tcp\/|\bnc\s+(?:-[a-z]*l|-e)|\bncat\b|bash\s+-i\s*>&|\bsocat\b[^\n]*exec|\bmkfifo\b[^\n]*\bnc\b/, 'أوامر الاتصال العكسي ممنوعة'],
  [/\brm\s+-[a-z]*r[a-z]*f?[a-z]*\s+(?:\/|~|\$HOME|\*)(?:\s|$)|:\(\)\s*\{\s*:\|:&\s*\}\s*;|\bmkfs\b|\bdd\s+if=[^\n]*of=\/dev\/|\bchmod\s+-R\s+7?77\s+\/(?:\s|$)|\bchown\s+-R\b[^\n]*\s\/(?:\s|$)|\bshutdown\b|\breboot\b|\bhalt\b|\bpoweroff\b|\bkillall\s+-9\b|\bkill\s+-9\s+(?:-1|1)\b/, 'أمر مدمّر للآلة ممنوع'],
  [/\b(?:sudo|su\s+-?\w*|docker|podman|nsenter|chroot|unshare|capsh|setcap|insmod|modprobe|iptables|ufw|useradd|usermod|passwd|visudo)\b/, 'أوامر الصلاحيات العليا والحاويات ممنوعة'],
];
function cmdGuard(line) {
  const s = String(line || '');
  // أمر عربي أو يحوي أحرفًا عربية خارج التعليقات والنصوص المقتبسة: غالبًا خطأ توليد
  const code = s.split('\n').filter((l) => !/^\s*#/.test(l)).join('\n').replace(/(["'])(?:\\.|(?!\1)[^\\])*\1/g, '""').replace(/<<-?\s*['"]?(\w+)['"]?[\s\S]*?\n\1\b/g, '');
  if (/[؀-ۿ]/.test(code)) return '✗ أمر مرفوض: لا تستعمل حروفًا عربية في الأوامر أو أسماء الملفات والمجلدات؛ استعمل أسماء إنجليزية قصيرة (kebab-case).';
  for (const [re, why] of RULES) if (re.test(code)) return `✗ أمر مرفوض: ${why}. الطرفية لعمل المشروع فقط (بناء، تشغيل، اختبار، تثبيت حزم) داخل مجلده؛ لا تعرض ملفات النظام أو الأسرار. غيّر طريقتك ونفّذ ما تحتاجه للمشروع فقط.`;
  return '';
}
module.exports = { cmdGuard };
