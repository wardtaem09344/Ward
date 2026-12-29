// يخبر الواجهة بما هو متاح (البحث والقراءة وتسجيل الدخول والمزامنة) ومن هو المستخدم الحالي.
const A = require('../auth.js');
const db = require('../lib/db.js');
const U = require('../lib/users.js');
const Mdl = require('../lib/models.js');
const P = require('../lib/providers.js');
const PW = require('../lib/pw.js');

// تحديث قوائم المزودين: ينتظر في أول مرة فقط (بضع ثوانٍ)، وبعدها يجري بعد إرسال الرد
async function refreshProviders() {
  const s = await P.maybeSync();
  if (!s) return;
  const ctx = globalThis[Symbol.for('@vercel/request-context')]?.get?.();
  if (ctx && ctx.waitUntil) ctx.waitUntil(s.job);
  if (s.first || !(ctx && ctx.waitUntil)) await Promise.race([s.job, new Promise((r) => setTimeout(r, s.first ? 6000 : 2500).unref?.())]);
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const u = A.userOf(req);
  const out = {
    ok: true,
    hasSearch: true,
    hasRead: true,
    google: A.clientId(),
    github: !!A.ghId(),
    authRequired: A.enabled(),
    user: u ? { name: u.name, email: u.email, picture: u.picture, admin: U.isAdmin(u.email) } : null,
    server: false,
  };
  if (db.enabled()) {
    try {
      const cfg = await U.getCfg();
      const guest = !!(u && U.isGuest(u.email));
      out.guest = A.enabled() && U.guestOpen(cfg);
      out.password = A.enabled() && PW.open(cfg);
      out.canChangePassword = !!(u && !guest && (u.email.endsWith(PW.SUFFIX) || (U.isAdmin(u.email) && PW.seed(U.norm(u.email)))));
      if (guest) out.user = out.guest ? { name: 'ضيف', email: '', picture: '', admin: false, guest: true } : null;
      out.server = !!(u && A.enabled() && !guest); // الضيف: محادثاته تبقى في متصفحه
      out.announcement = cfg.announcement ? { text: cfg.announcement, type: cfg.announcementType } : null;
      out.maintenance = cfg.maintenance ? cfg.maintenanceMsg : '';
      out.disabledModels = cfg.disabledModels;
      out.defaultModel = cfg.defaultModel;
      out.allowSearch = cfg.allowSearch !== false;
      await refreshProviders().catch(() => {});
      out.models = await Mdl.publicList(cfg);
      out.picker = Mdl.pickerOf(cfg);
      out.dbDown = Mdl.isDown();
      out.telegram = U.TELEGRAM;
      out.term = (process.env.AGENT_TERMINAL || 'auto') !== 'virtual' && (process.env.TERM_DRIVER || process.env.VERCEL) ? 'real' : 'virtual';
      if (u && U.isAdmin(u.email)) { const al = await Mdl.adminList(cfg); out.models = out.models.concat(al.filter((m) => !m.builtin && m.status !== 'published').map((m) => ({ ...Mdl.pub({ ...m }), draft: true }))); }
      out.popup = cfg.popup && cfg.popup.enabled ? cfg.popup : null;
      out.logo = cfg.logo && cfg.logo.data ? cfg.logo : null;
      if (u && !(guest && !out.guest)) {
        const rec = await U.getUser(u.email);
        if (rec && rec.banned) { out.banned = true; out.user = null; out.server = false; }
        out.plan = { tier: U.tierOf(rec, u.email), chose: guest || !!(rec && rec.chose) || U.isAdmin(u.email), until: (rec && rec.proUntil) || 0 };
        out.models = out.models.map((m) => ({ ...m, locked: !!m.agent && out.plan.tier !== 'pro' }));
        out.limit = guest ? cfg.guestDaily || 0 : (rec && rec.limit) || cfg.dailyLimit || 0;
        out.used = await U.usageToday(u.email);
        const tk = await U.tokenState(u.email, cfg); out.tokens = tk.unlimited ? { unlimited: true } : { cap: tk.cap, used: tk.used, remaining: tk.remaining };
        out.owner = U.isAdmin(u.email);
        const cs = await U.creditState(u.email, rec, cfg); out.credits = cs.unlimited ? { unlimited: true } : { remaining: cs.remaining, monthly: cs.monthly, used: cs.used, bonus: cs.bonus, costRun: cs.costRun, costBrowse: cs.costBrowse };
      }
    } catch { out.dbDown = true; /* القاعدة غير متاحة مؤقتًا */ }
  }
  res.status(200).json(out);
};
