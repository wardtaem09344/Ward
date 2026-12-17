(function () {
  var S = window.SITE, root = document.documentElement;
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var noMotion = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  var rotT = null;
  var store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };

  var lang = "en";
  var q = new URLSearchParams(location.search).get("lang");
  if (q) lang = q === "ar" ? "ar" : "en";

  var theme = store.get("theme") || (window.matchMedia && matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");

  function svg(d, extra) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + (extra || "") + "</svg>";
  }
  var I = {
    ai: svg('<path class="f st1" d="M12 3l1.8 4.7 4.7 1.8-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path class="st2" d="M18.5 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>'),
    code: svg('<rect class="f" x="3" y="4" width="18" height="16" rx="3.5"/><path class="bl" d="M10 9.5L7.5 12l2.5 2.5"/><path class="br" d="M14 9.5l2.5 2.5-2.5 2.5"/>'),
    web: svg('<rect class="f" x="3" y="4.5" width="18" height="15" rx="2.5"/><path d="M3 9h18"/><path class="d1" d="M6.5 6.8h.01"/><path class="d2" d="M9 6.8h.01"/><path class="d3" d="M11.5 6.8h.01"/><path class="wl" pathLength="1" d="M7 13h6M7 16h9"/>'),
    mobile: svg('<g class="ph"><rect class="f" x="7" y="3" width="10" height="18" rx="2.5"/><path d="M11 18h2"/></g>'),
    shield: svg('<path class="f" d="M12 3l7 3v5.5c0 4.3-2.9 7.6-7 9.5-4.1-1.9-7-5.2-7-9.5V6z"/><path class="ck" pathLength="1" d="M9 12l2 2 4-4"/>'),
    cloud: svg('<path class="f cl" d="M7 18.5a4 4 0 010-8 5.2 5.2 0 019.8-1.2A4.6 4.6 0 0117 18.5z"/>'),
    auto: svg('<g class="sp"><path d="M20 11a8 8 0 00-14-4M4 4v4h4M4 13a8 8 0 0014 4M20 20v-4h-4"/></g>'),
    chat: svg('<path class="f" d="M4 5h16v11H9.5L4 20z"/><path class="c1" pathLength="1" d="M8 9.5h8"/><path class="c2" pathLength="1" d="M8 12.5h5"/>'),
    scale: svg('<rect class="f b1" x="4" y="11" width="3" height="9" rx="1"/><rect class="f b2" x="10.5" y="4" width="3" height="16" rx="1"/><rect class="f b3" x="17" y="14" width="3" height="6" rx="1"/>'),
    bolt: svg('<path class="f" d="M13 3L5 14h6l-1 7 8-11h-6z"/>'),
    clean: svg('<circle class="f" cx="12" cy="12" r="9"/><path class="pk" d="M8.5 12.2l2.5 2.5 4.5-5"/>'),
    gauge: svg('<path class="f" d="M4 17a8 8 0 1116 0"/><path class="nd" d="M12 17l4-5"/>'),
    heart: svg('<path class="f hb" d="M12 20s-7-4.5-7-10a4 4 0 017-2.5A4 4 0 0119 10c0 5.5-7 10-7 10z"/>'),
    sun: svg('<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4"/>'),
    moon: svg('<path d="M20 14.5A8 8 0 019.5 4 8 8 0 1020 14.5z"/>'),
    menu: svg('<path d="M4 7h16M4 12h16M4 17h16"/>'),
    close: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
    arrow: svg('<path d="M5 12h14M13 6l6 6-6 6"/>'),
    up: svg('<path d="M7 17L17 7M9 7h8v8"/>'),
    telegram: svg('<path d="M21 4L3 11l5.2 2L10 19l3.2-3.8L18 19z"/>'),
    github: svg('<path d="M9 19c-4 1.5-4-2-6-2.5m12 5v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 00-1.3-3.2 4.2 4.2 0 00-.1-3.2s-1.1-.3-3.5 1.3a12 12 0 00-6.2 0C6.5 2.8 5.4 3.1 5.4 3.1a4.2 4.2 0 00-.1 3.2A4.6 4.6 0 004 9.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V21"/>'),
    instagram: svg('<rect x="4" y="4" width="16" height="16" rx="5"/><circle cx="12" cy="12" r="3.6"/><path d="M16.6 7.4h.01"/>'),
    tiktok: svg('<path d="M14 4v10.5a3.5 3.5 0 11-3.5-3.5M14 4c.3 2.2 1.8 3.7 4 4"/>'),
    mail: svg('<rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><path d="M4 7l8 6 8-6"/>')
  };
  Object.keys(I).forEach(function (k) { I[k] = I[k].replace('<svg ', '<svg class="i-' + k + '" '); });
  var svcIcons = ["ai", "code", "web", "mobile", "shield", "cloud", "auto", "chat"];
  var prIcons = ["shield", "scale", "bolt", "clean", "gauge", "heart"];

  function socials() {
    var L = S.links, out = "";
    [["telegram", L.telegram], ["github", L.github], ["instagram", L.instagram], ["tiktok", L.tiktok]].forEach(function (p) {
      if (p[1]) out += '<a class="ico" href="' + esc(p[1]) + '" target="_blank" rel="noopener" aria-label="' + p[0] + '">' + I[p[0]] + "</a>";
    });
    if (L.email) out += '<a class="ico" href="mailto:' + esc(L.email) + '" aria-label="email">' + I.mail + "</a>";
    return out;
  }
  function head(n, title, sub) {
    return '<div class="sh rv"><span class="n">' + n + "</span><h2>" + esc(title) + "</h2><p>" + esc(sub) + "</p></div>";
  }
  function pad(i) { return (i < 9 ? "0" : "") + (i + 1); }



  var KW = /^(const|let|var|await|async|function|return|if|else|export|default|import|from|new|class|def|for|in|not|and|or|None|True|False|throw)$/;
  function hl(line) {
    var out = "", re = /("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|([A-Za-z_@][A-Za-z0-9_]*)|(\d+)|([\s\S])/g, m;
    while ((m = re.exec(line))) {
      if (m[1]) out += '<b class="s">' + esc(m[1]) + "</b>";
      else if (m[2]) out += KW.test(m[2]) ? '<b class="k">' + m[2] + "</b>" : (m[2].charAt(0) === "@" ? '<b class="s">' + m[2] + "</b>" : m[2]);
      else if (m[3]) out += '<b class="s">' + m[3] + "</b>";
      else out += esc(m[4]);
    }
    return out;
  }
  var SNIPS = [
    { f: "studio.config.ts", t: 8000, l: [
      'import { defineStudio } from "@ward/core";',
      "",
      "export default defineStudio({",
      '  runtime: "edge",',
      '  stack: ["next", "postgres", "redis"],',
      '  regions: ["fra1", "dxb1"],',
      "  checks: { types: true, e2e: true },",
      '  release: { mode: "canary", rollback: "auto" },',
      "});"
    ].map(hl) },
    { f: "terminal", term: true, steps: [
      { cmd: "npm run build", w: 900 },
      { o: "✗ src/lib/payments.ts:42:18", c: "r", w: 120 },
      { o: "  TS2322: string | undefined is not", c: "d", w: 90 },
      { o: "  assignable to type string", c: "d", w: 120 },
      { o: "✗ build failed in 1.8s", c: "r", w: 900 },
      { cmd: 'git commit -am "fix: require key"', w: 600 },
      { cmd: "npm run build", w: 1100 },
      { o: "✓ compiled in 2.1s", c: "g", w: 200 },
      { o: "✓ 48 tests passed", c: "g", w: 500 },
      { cmd: "vercel deploy --prod", w: 1500 },
      { o: "✓ deployed to production", c: "g", w: 0 }
    ] },
    { f: "api/orders.ts", t: 9000, l: [
      "export async function POST(req: Request) {",
      "  const user = await requireUser(req);",
      "  const body = Order.parse(await req.json());",
      "  const order = await db.tx(async (tx) => {",
      "    await tx.stock.hold(body.sku, body.qty);",
      "    return tx.orders.add({ ...body, user });",
      "  });",
      '  await queue.publish("order.created", order);',
      "  return Response.json(order, { status: 201 });",
      "}"
    ].map(hl) },
    { f: "bot.py", t: 9000, l: [
      "@router.message(F.text)",
      "async def answer(msg: Message) -> None:",
      "    uid = msg.from_user.id",
      "    past = await memory.recent(uid, 12)",
      "    res = await llm.complete(",
      "        system=PROMPT,",
      "        messages=[*past, msg.text],",
      "        tools=[search, calendar, invoice],",
      "    )",
      "    await memory.add(uid, msg.text, res.text)",
      "    await msg.answer(res.text)"
    ].map(hl) }
  ];
  function snipHTML(s) {
    var rows = [], at = 450;
    if (s.term) {
      s.steps.forEach(function (st) {
        if (st.cmd) {
          var n = st.cmd.length;
          rows.push('<span class="l" style="--dl:' + at + 'ms"><b class="p">$</b> <span class="ty" style="--n:' + n + '">' + esc(st.cmd) + "</span></span>");
          at += n * 45 + 350;
        } else {
          rows.push('<span class="l ' + st.c + '" style="--dl:' + at + 'ms">' + esc(st.o) + "</span>");
          at += 160;
        }
        at += st.w;
      });
      s.t = at + 3600;
      rows.push('<span class="l" style="--dl:' + at + 'ms"><b class="p">$</b> <span class="cur"></span></span>');
    } else {
      s.l.forEach(function (x, i) { rows.push('<span class="l" style="--dl:' + (350 + i * 260) + 'ms">' + x + "</span>"); });
      rows.push('<span class="l" style="--dl:' + (350 + s.l.length * 260) + 'ms"><span class="cur"></span></span>');
    }
    return rows.join("\n");
  }
  var termT = null, termTok = 0, spyIO = null;

  function render() {
    clearInterval(rotT);
    clearTimeout(termT); termTok++;
    var t = S[lang], L = S.links, ar = lang === "ar";
    root.lang = lang; root.dir = ar ? "rtl" : "ltr"; root.dataset.theme = theme;
    document.title = t.title;
    document.querySelector('meta[name="description"]').content = t.desc;
    var tg = L.telegram || ("mailto:" + L.email);
    var bannerOn = store.get("banner") !== "off" && !!L.telegram;
    var hasWork = t.work && t.work.length;
    var n = 0, num = function () { n++; return pad(n - 1); };

    var navKeys = ["services"].concat(hasWork ? ["work"] : []).concat(["about", "process", "faq", "contact"]);
    var navLabel = Object.assign({ work: t.workTitle }, t.nav);

    var trow = '<button class="trow themebtn" role="switch" aria-checked="' + (theme === "dark") + '"><span class="ti">' + (theme === "dark" ? I.moon : I.sun) + '</span><span class="tl">' + esc(t.modeLabel) + '</span><span class="sw"><i></i></span></button>';
    var top = "";
    var bp = t.banner[0].split(" — ");
    if (bannerOn) top += '<div class="banner"><p><span>' + esc(bp[0]) + "</span>" + (bp[1] ? '<span class="b2"> — ' + esc(bp.slice(1).join(" — ")) + "</span>" : "") + '</p><a href="' + esc(tg) + '" target="_blank" rel="noopener">' + esc(t.banner[1]) + '</a><button id="bx" aria-label="close">' + I.close + "</button></div>";
    top += '<div class="bar"><a class="logo" href="#top"><b>' + esc(t.brand) + '<i class="ld"></i></b></a>' +
      '<nav id="nav">' + navKeys.map(function (k) { return '<a href="#' + k + '">' + esc(navLabel[k]) + "</a>"; }).join("") + trow + "</nav>" +
      '<div class="tools"><button class="pill" id="lang">' + esc(t.langSwitch) + '</button><button class="round menu" id="menu" aria-label="menu" aria-expanded="false">' + I.menu + "</button></div></div>" +
      '<div class="mpanel">' + trow + "</div>";
    document.getElementById("top").innerHTML = top;

    var h = t.hero;
    var html = '<section class="hero"><div class="hero-l"><p class="kick rv"><span class="dot"></span>' + esc(h.kicker) + "</p>" +
      '<h1 class="rv"><span class="pre">' + esc(h.pre) + '</span><em class="rot" id="rot">' + esc(h.words[0]) + '</em></h1><p class="lead rv">' + esc(h.p) + "</p>" +
      '<div class="btns rv"><a class="btn pri" href="' + esc(tg) + '" target="_blank" rel="noopener">' + esc(t.cta) + I.arrow + '</a><a class="btn" href="#process">' + esc(t.cta2) + "</a></div>" +
      '<ul class="facts rv">' + h.facts.map(function (f) { return "<li>" + I.clean + esc(f) + "</li>"; }).join("") + "</ul></div>" +
      '<div class="hero-r rv"><span class="fchip c1" aria-hidden="true"><i></i>' + esc(h.facts[1]) + '</span><span class="fchip c2" aria-hidden="true">' + I.clean + esc(h.facts[0]) + '</span><div class="term" dir="ltr"><div class="tb"><i></i><i></i><i></i><span id="tfile">' + SNIPS[0].f + '</span></div><pre><code id="tcode">' + snipHTML(SNIPS[0]) + '</code></pre></div></div>' + "</section>";

    html += '<div class="strip" aria-hidden="true"><div class="mq">' +
      [0, 1].map(function () { return "<div>" + t.marquee.map(function (m) { return "<span>" + esc(m) + "</span>"; }).join("") + "</div>"; }).join("") + "</div></div>";

    html += '<section id="services">' + head(num(), t.servicesTitle, t.subs.services) + '<div class="svc">' +
      t.svcGroups.map(function (g, gi) {
        return '<div class="sg' + (gi ? " alt" : "") + '"><div class="sgh"><b>' + (gi ? "B" : "A") + "</b><h4>" + esc(g[0]) + "</h4><span>" + esc(g[1]) + '</span></div><div class="grid4">' +
          t.services.slice(gi * 4, gi * 4 + 4).map(function (s, k) {
            var i = gi * 4 + k;
            return '<article class="card sc rv"><div class="sct"><span class="ic">' + I[svcIcons[i % 8]] + '</span><em>' + pad(i) + "</em></div><h3>" + esc(s[0]) + "</h3><p>" + esc(s[1]) + '</p><ul class="tg">' + t.svcTags[i].map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul></article>";
          }).join("") + "</div></div>";
      }).join("") + "</div></section>";

    if (hasWork) {
      html += '<section id="work">' + head(num(), t.workTitle, t.subs.work) + '<div class="works">' +
        t.work.map(function (w, i) { return '<a class="work rv" href="' + esc(w[3]) + '" target="_blank" rel="noopener"><div class="wt"><span class="tagc">' + esc(w[1]) + '</span><span class="go">' + I.up + "</span></div><h3>" + esc(w[0]) + "</h3><p>" + esc(w[2]) + '</p><span class="big">' + pad(i) + "</span></a>"; }).join("") + "</div></section>";
    }

    html += '<section id="about" class="about"><div class="ab-img rv"><video id="eyev" muted loop playsinline preload="none" poster="poster.jpg" width="800" height="800" aria-hidden="true"></video></div><div>' + head(num(), t.aboutTitle, t.subs.about) +
      t.about.map(function (p) { return '<p class="ab rv">' + esc(p) + "</p>"; }).join("") +
      '<div class="stats">' + t.stats.map(function (s) { return '<div class="stat rv"><b>' + esc(s[0]) + "</b><span>" + esc(s[1]) + "</span></div>"; }).join("") + "</div></div></section>";

    html += '<section id="process">' + head(num(), t.processTitle, t.subs.process) + '<ol class="steps">' +
      t.process.map(function (p, i) { return '<li class="rv"><span class="num">' + pad(i) + "</span><h3>" + esc(p[0]) + "</h3><p>" + esc(p[1]) + "</p></li>"; }).join("") + "</ol></section>";

    html += '<section id="principles">' + head(num(), t.principlesTitle, t.subs.principles) + '<div class="grid g3">' +
      t.principles.map(function (p, i) { return '<article class="card pl rv"><span class="ic">' + I[prIcons[i % 6]] + "</span><h3>" + esc(p[0]) + "</h3><p>" + esc(p[1]) + "</p></article>"; }).join("") + "</div></section>";

    html += '<section id="faq" class="split"><div class="fl">' + head(num(), t.faqTitle, t.subs.faq) +
      '<div class="faqh rv"><b>' + esc(t.faqMore) + '</b><a class="btn" href="' + esc(tg) + '" target="_blank" rel="noopener">' + (L.telegram ? I.telegram : I.mail) + esc(L.telegram ? t.tg.btn : L.email) + "</a></div></div><div class=\"faq\">" +
      t.faq.map(function (f) { return '<details class="rv" name="faq"><summary>' + esc(f[0]) + "<i></i></summary><p>" + esc(f[1]) + "</p></details>"; }).join("") + "</div></section>";

    html += '<section id="contact" class="cta"><div class="ctab rv"><div class="halo"></div><h2>' + esc(t.closing[0]) + "</h2><p>" + esc(t.closing[1]) + '</p><div class="btns"><a class="btn pri" href="' + esc(tg) + '" target="_blank" rel="noopener">' + esc(t.cta) + I.arrow + "</a>" +
      (L.email ? '<a class="btn" href="mailto:' + esc(L.email) + '">' + esc(L.email) + "</a>" : "") + "</div></div></section>";

    var user = (L.telegram || "").split("/").pop();
    if (L.telegram) {
      var ulink = '<a class="ulink" href="' + esc(L.telegram) + '" target="_blank" rel="noopener" dir="ltr">@' + esc(user) + "</a>";
      html += '<section class="tgs"><div class="tgc rv"><img class="tgav" src="eye-tg.jpg" alt="" width="360" height="360" loading="lazy"><div class="tgx"><h3>' + esc(t.tg.title) + "</h3><p>" + esc(t.tg.text).replace("{u}", ulink) +
        '</p></div><a class="btn pri" href="' + esc(L.telegram) + '" target="_blank" rel="noopener">' + I.telegram + esc(t.tg.btn) + "</a></div></section>";
    }
    var mainEl = document.getElementById("main");
    mainEl.innerHTML = html;
    (function () {
      var seq = ["a", "b", "a", "c", "b", "a", "c", "b", "a", "c"], edges = ["e2", "e3", "e1"], prev = "a";
      mainEl.querySelectorAll(":scope>section").forEach(function (s, i) {
        var wrap = document.createElement("div");
        wrap.className = "wrap " + s.className;
        while (s.firstChild) wrap.appendChild(s.firstChild);
        s.className = "band b-" + seq[i] + (i ? " p-" + prev + " " + edges[i % 3] : " hero-b");
        s.appendChild(wrap);
        prev = seq[i];
      });
    })();
    var fnav = navKeys.map(function (k) { return '<a href="#' + k + '">' + esc(navLabel[k]) + "</a>"; }).join("");
    document.getElementById("foot").innerHTML = '<div class="fwrap"><div class="fgrid">' +
      '<div class="fb"><a class="logo" href="#top"><b>' + esc(t.brand) + '<i class="ld"></i></b></a><p>' + esc(t.subs.about) + "</p></div>" +
      '<div class="fn">' + fnav + "</div>" +
      '<div class="fc">' + (L.email ? '<a class="fm" href="mailto:' + esc(L.email) + '" dir="ltr">' + esc(L.email) + "</a>" : "") + '<div class="soc">' + socials() + "</div></div></div>" +
      '<div class="fcopy">© ' + new Date().getFullYear() + " " + esc(t.brand) + ". " + esc(t.footer) + "</div></div>";

    if (spyIO) spyIO.disconnect();
    if ("IntersectionObserver" in window) {
      var spyLinks = document.querySelectorAll("#nav a[href^='#']");
      spyIO = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (!e.isIntersecting) return;
          spyLinks.forEach(function (a) {
            var on = a.getAttribute("href") === "#" + e.target.id;
            a.classList.toggle("on", on);
            if (on) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
          });
        });
      }, { rootMargin: "-40% 0px -55% 0px" });
      document.querySelectorAll("main>.band").forEach(function (el) { spyIO.observe(el); });
    }

    var hd = document.getElementById("top");
    document.getElementById("lang").onclick = function () { lang = lang === "en" ? "ar" : "en"; store.set("lang", lang); render(); };
    var themeFn = function () {
      theme = theme === "dark" ? "light" : "dark"; store.set("theme", theme);
      var b = this.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
      if (noMotion || !document.startViewTransition) { render(); return; }
      var rad = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      var root = document.documentElement;
      root.classList.add("swap");
      var vt = document.startViewTransition(function () { render(); });
      var done = function () { setTimeout(function () { root.classList.remove("swap"); }, 80); };
      vt.finished.then(done, done);
      vt.ready.then(function () {
        document.documentElement.animate(
          { clipPath: ["circle(0px at " + x + "px " + y + "px)", "circle(" + rad + "px at " + x + "px " + y + "px)"] },
          { duration: 700, easing: "cubic-bezier(.45,0,.2,1)", pseudoElement: "::view-transition-new(root)" }
        );
      }).catch(function () {});
    };
    document.querySelectorAll(".themebtn").forEach(function (bt) { bt.onclick = themeFn; });
    document.getElementById("menu").onclick = function () { var o = hd.classList.toggle("open"); this.setAttribute("aria-expanded", o); };
    document.querySelectorAll("#nav a").forEach(function (a) { a.onclick = function () { hd.classList.remove("open"); }; });
    var bx = document.getElementById("bx");
    if (bx) bx.onclick = function () { store.set("banner", "off"); render(); };

    document.querySelectorAll(".card,.work").forEach(function (c) {
      c.addEventListener("pointermove", function (e) {
        var r = c.getBoundingClientRect();
        c.style.setProperty("--mx", e.clientX - r.left + "px");
        c.style.setProperty("--my", e.clientY - r.top + "px");
      });
    });

    var ev = document.getElementById("eyev");
    if (ev) {
      ev.muted = true;
      var small = innerWidth <= 900 || (navigator.connection && (navigator.connection.saveData || /2g|3g/.test(navigator.connection.effectiveType || "")));
      var loaded = false;
      var play = function () { var pr = ev.play(); if (pr && pr.catch) pr.catch(function () {}); };
      if ("IntersectionObserver" in window && !noMotion) {
        new IntersectionObserver(function (es) {
          es.forEach(function (en) {
            if (en.isIntersecting) {
              if (!loaded) { loaded = true; ev.src = small ? "eye-m.mp4" : "eye.mp4"; ev.load(); }
              play();
            } else if (loaded) ev.pause();
          });
        }, { rootMargin: "200px 0px" }).observe(ev);
      }
    }
    var dets = document.querySelectorAll(".faq details");
    dets.forEach(function (d) {
      d.addEventListener("toggle", function () {
        if (d.open) dets.forEach(function (o) { if (o !== d) o.open = false; });
      });
    });

    var tcode = document.getElementById("tcode"), tfile = document.getElementById("tfile");
    if (tcode && !noMotion) {
      var si = 0, tok = ++termTok;
      var step = function () {
        termT = setTimeout(function () {
          if (tok !== termTok) return;
          if (document.hidden) { step(); return; }
          tcode.classList.add("fade");
          setTimeout(function () {
            if (tok !== termTok) return;
            si = (si + 1) % SNIPS.length;
            tfile.textContent = SNIPS[si].f;
            tcode.innerHTML = snipHTML(SNIPS[si]);
            tcode.classList.remove("fade");
            step();
          }, 350);
        }, SNIPS[si].t);
      };
      step();
    }

    var rot = document.getElementById("rot");
    if (rot && h.words.length > 1 && !noMotion) {
      var wi = 0;
      rotT = setInterval(function () {
        if (document.hidden) return;
        rot.classList.add("out");
        setTimeout(function () {
          wi = (wi + 1) % h.words.length;
          rot.textContent = h.words[wi];
          rot.classList.remove("out");
          rot.classList.add("in");
          setTimeout(function () { rot.classList.remove("in"); }, 420);
        }, 280);
      }, 2600);
    }

    if (!noMotion && "IntersectionObserver" in window) {
      document.querySelectorAll(".stat b").forEach(function (b) {
        var m = /^(\d+)(.*)$/.exec(b.textContent);
        if (!m || +m[1] < 10) return;
        var n = +m[1], suf = m[2];
        b.textContent = "0" + suf;
        var io2 = new IntersectionObserver(function (es) {
          if (!es[0].isIntersecting) return;
          io2.disconnect();
          var t0 = null;
          (function step(ts) {
            if (!t0) t0 = ts;
            var p = Math.min((ts - t0) / 1400, 1), e = 1 - Math.pow(1 - p, 3);
            b.textContent = Math.round(n * e) + suf;
            if (p < 1) requestAnimationFrame(step);
          })(performance.now());
        }, { threshold: 0.6 });
        io2.observe(b);
      });
    }

    var els = document.querySelectorAll(".rv");
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (e.isIntersecting) {
            var t = e.target;
            t.classList.add("in"); io.unobserve(t);
            setTimeout(function () { t.style.transitionDelay = ""; }, 1400);
          }
        });
      }, { rootMargin: "0px 0px -8% 0px" });
      els.forEach(function (el) {
        var idx = el.parentNode ? Array.prototype.indexOf.call(el.parentNode.children, el) : 0;
        el.style.transitionDelay = Math.min(idx, 6) * 75 + "ms";
        io.observe(el);
      });
    } else els.forEach(function (el) { el.classList.add("in"); });
  }

  /* cursor ring, magnetic buttons, click burst (desktop pointer only for ring/magnet) */
  (function () {
    var fine = window.matchMedia && matchMedia("(hover: hover) and (pointer: fine)").matches;
    if (fine && !noMotion) {
      var ring = document.createElement("div");
      ring.className = "cring";
      document.body.appendChild(ring);
      var tx = -100, ty = -100, cx = -100, cy = -100, shown = false, raf = 0, tick;
      document.addEventListener("pointermove", function (e) {
        tx = e.clientX; ty = e.clientY;
        if (!raf) raf = requestAnimationFrame(tick);
        if (!shown) { shown = true; cx = tx; cy = ty; ring.classList.add("on"); }
        var el = e.target.closest ? e.target.closest("a,button,summary,.card,.ico,.round,.pill") : null;
        ring.classList.toggle("big", !!el);
        var b = e.target.closest ? e.target.closest(".btn") : null;
        document.querySelectorAll(".btn.mag").forEach(function (x) { if (x !== b) { x.style.transform = ""; x.classList.remove("mag"); } });
        if (b) {
          var r = b.getBoundingClientRect();
          b.classList.add("mag");
          b.style.transform = "translate(" + ((e.clientX - r.left - r.width / 2) * 0.18).toFixed(1) + "px," + ((e.clientY - r.top - r.height / 2) * 0.28).toFixed(1) + "px)";
        }
      }, { passive: true });
      document.addEventListener("pointerleave", function () { ring.classList.remove("on"); shown = false; });
      tick = function () {
        cx += (tx - cx) * 0.22; cy += (ty - cy) * 0.22;
        ring.style.transform = "translate(" + cx.toFixed(1) + "px," + cy.toFixed(1) + "px)";
        raf = (Math.abs(tx - cx) > 0.3 || Math.abs(ty - cy) > 0.3) ? requestAnimationFrame(tick) : 0;
      };
    }

    document.addEventListener("click", function (e) {
      var hd = document.getElementById("top");
      if (hd && hd.classList.contains("open") && !(e.target.closest && e.target.closest("#top"))) hd.classList.remove("open");
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { var hd = document.getElementById("top"); if (hd) hd.classList.remove("open"); }
    });
  })();

  render();
})();
