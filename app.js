(function () {
  var S = window.SITE, root = document.documentElement;
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var noMotion = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  var rotT = null;
  var store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };

  var lang = store.get("lang") === "ar" ? "ar" : "en";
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


  var LOGO = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M5 13l9.5 23L24 19l9.5 17L43 13" fill="none" stroke="var(--acc-t)" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  function cube(a, b, c) {
    return '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 6L90 28L50 50L10 28Z" fill="' + a + '"/><path d="M10 28L50 50V94L10 72Z" fill="' + b + '"/><path d="M90 28L50 50V94L90 72Z" fill="' + c + '"/></svg>';
  }
  function phone(h, ar) {
    var d = ar ? "rtl" : "ltr";
    return '<div class="ph" id="ph" data-s="0" dir="ltr" aria-hidden="true"><i class="notch"></i>' +
      '<div class="scr s0"><div class="bub u" dir="' + d + '">' + esc(h.mock[0]) + '</div><div class="bub b" dir="' + d + '">' + esc(h.mock[1]) + '</div><div class="typing"><i></i><i></i><i></i></div></div>' +
      '<div class="scr s1"><div class="kpi" dir="' + d + '"><small>' + esc(h.mockLabel) + '</small><b>+24%</b></div><div class="bars">' +
      [38, 52, 44, 66, 58, 82, 96].map(function (v, i) { return '<i style="--h:' + v + '%;--i:' + i + '"></i>'; }).join("") +
      '</div><div class="rl"></div><div class="rl sh2"></div></div><span class="inp"></span></div>';
  }
  function cK(x) { return '<b class="k">' + x + "</b>"; }
  function cS(x) { return '<b class="s">' + x + "</b>"; }
  function cC(x) { return '<b class="c">' + x + "</b>"; }
  var SNIPS = [
    { f: "ward.config.js", l: [
      cK("const") + " project = {",
      "  idea: " + cS('"yours"') + ",",
      "  design: " + cS('"clean"') + ",",
      "  code: " + cS('"yours to keep"') + ",",
      "};",
      "",
      cK("await") + " build(project);",
      cC("// ✓ shipped. no surprises.")
    ] },
    { f: "api/orders.ts", l: [
      cK("export async function") + " POST(req) {",
      "  " + cK("const") + " user = " + cK("await") + " auth(req);",
      "  " + cK("if") + " (!user) " + cK("return") + " deny(401);",
      "  " + cK("const") + " data = parse(" + cK("await") + " req.json());",
      "  " + cK("const") + " o = " + cK("await") + " db.orders.add(data);",
      "  " + cK("await") + " queue.emit(" + cS('"order.new"') + ", o.id);",
      "  " + cK("return") + " Response.json(o, {status:201});",
      "}"
    ] },
    { f: "bot.py", l: [
      "@bot.on_message",
      cK("async def") + " reply(msg):",
      "    ctx = " + cK("await") + " memory.load(msg.user)",
      "    ans = " + cK("await") + " ai.ask(msg.text, ctx)",
      "    " + cK("await") + " msg.reply(ans)",
      "    " + cK("await") + " memory.save(msg.user, ans)",
      "",
      cC("# answers in seconds, 24/7")
    ] },
    { f: "terminal", l: [
      cC("$") + " npm run build",
      "✓ build ok",
      "✓ tests passed",
      "✓ security checks passed",
      cC("$") + " vercel deploy --prod",
      "✓ deployed",
      "",
      cC("# ship it.")
    ] }
  ];
  function snipHTML(s) {
    return s.l.map(function (x, i) { return '<span class="l" style="--i:' + i + '">' + x + "</span>"; }).join("\n") +
      '\n<span class="l" style="--i:' + s.l.length + '"><span class="cur"></span></span>';
  }
  var termT = null;

  function render() {
    clearInterval(rotT);
    clearInterval(termT);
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

    var top = "";
    if (bannerOn) top += '<div class="banner"><p>' + esc(t.banner[0]) + '</p><a href="' + esc(tg) + '" target="_blank" rel="noopener">' + esc(t.banner[1]) + '</a><button id="bx" aria-label="close">' + I.close + "</button></div>";
    top += '<div class="bar"><a class="logo" href="#top"><span class="mark">' + LOGO + "</span><b>" + esc(t.brand) + "</b></a>" +
      '<nav id="nav">' + navKeys.map(function (k) { return '<a href="#' + k + '">' + esc(navLabel[k]) + "</a>"; }).join("") + "</nav>" +
      '<div class="tools"><button class="pill" id="lang">' + esc(t.langSwitch) + '</button><button class="round" id="theme" aria-label="theme">' + (theme === "dark" ? I.sun : I.moon) + '</button><button class="round menu" id="menu" aria-label="menu">' + I.menu + "</button></div></div>";
    document.getElementById("top").innerHTML = top;

    var h = t.hero;
    var html = '<section class="hero"><div class="hero-l"><p class="kick rv"><span class="dot"></span>' + esc(h.kicker) + "</p>" +
      '<h1 class="rv"><span class="pre">' + esc(h.pre) + '</span><em class="rot" id="rot">' + esc(h.words[0]) + '</em></h1><p class="lead rv">' + esc(h.p) + "</p>" +
      '<div class="btns rv"><a class="btn pri" href="' + esc(tg) + '" target="_blank" rel="noopener">' + esc(t.cta) + I.arrow + '</a><a class="btn" href="#process">' + esc(t.cta2) + "</a></div>" +
      '<ul class="facts rv">' + h.facts.map(function (f) { return "<li>" + I.clean + esc(f) + "</li>"; }).join("") + "</ul></div>" +
      '<div class="hero-r rv"><span class="fchip c1" aria-hidden="true"><i></i>' + esc(h.facts[1]) + '</span><span class="fchip c2" aria-hidden="true">' + I.clean + esc(h.facts[0]) + '</span><div class="term" dir="ltr"><div class="tb"><i></i><i></i><i></i><span id="tfile">' + SNIPS[0].f + '</span></div><pre><code id="tcode">' + snipHTML(SNIPS[0]) + '</code></pre></div>' + phone(h, ar) + '</div>' + "</section>";

    html += '<div class="strip" aria-hidden="true"><div class="mq">' +
      [0, 1].map(function () { return "<div>" + t.marquee.map(function (m) { return "<span>" + esc(m) + "</span>"; }).join("") + "</div>"; }).join("") + "</div></div>";

    html += '<section id="services">' + head(num(), t.servicesTitle, t.subs.services) + '<div class="grid bento">' +
      t.services.map(function (s, i) { return '<article class="card rv' + (i === 0 ? " big1" : "") + '"><span class="ic">' + I[svcIcons[i % 8]] + "</span><h3>" + esc(s[0]) + "</h3><p>" + esc(s[1]) + "</p></article>"; }).join("") + "</div></section>";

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
      t.principles.map(function (p, i) { return '<article class="card rv"><span class="ic">' + I[prIcons[i % 6]] + "</span><h3>" + esc(p[0]) + "</h3><p>" + esc(p[1]) + "</p></article>"; }).join("") + "</div></section>";

    html += '<section id="faq" class="split"><div>' + head(num(), t.faqTitle, t.subs.faq) + '</div><div class="faq">' +
      t.faq.map(function (f) { return '<details class="rv" name="faq"><summary>' + esc(f[0]) + "<i></i></summary><p>" + esc(f[1]) + "</p></details>"; }).join("") + "</div></section>";

    html += '<section id="contact" class="cta"><div class="ctab rv"><div class="halo"></div><h2>' + esc(t.closing[0]) + "</h2><p>" + esc(t.closing[1]) + '</p><div class="btns"><a class="btn pri" href="' + esc(tg) + '" target="_blank" rel="noopener">' + esc(t.cta) + I.arrow + "</a>" +
      (L.email ? '<a class="btn" href="mailto:' + esc(L.email) + '">' + esc(L.email) + "</a>" : "") + "</div></div></section>";

    var user = (L.telegram || "").split("/").pop();
    if (L.telegram) {
      var ulink = '<a class="ulink" href="' + esc(L.telegram) + '" target="_blank" rel="noopener" dir="ltr">@' + esc(user) + "</a>";
      html += '<section class="tgs"><div class="tgc rv"><img class="tgav" src="eye-tg.jpg" alt="" width="360" height="360" loading="lazy"><h3>' + esc(t.tg.title) + "</h3><p>" + esc(t.tg.text).replace("{u}", ulink) +
        '</p><a class="btn" href="' + esc(L.telegram) + '" target="_blank" rel="noopener">' + I.telegram + esc(t.tg.btn) + "</a></div></section>";
    }
    if (L.telegram) html += '<a class="fab" href="' + esc(L.telegram) + '" target="_blank" rel="noopener" aria-label="Telegram">' + I.telegram + "</a>";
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
        if (s.classList.contains("hero-b")) s.insertAdjacentHTML("beforeend", '<span class="cube k1">' + cube("#ff5468", "#e8283c", "#a8132a") + '</span><span class="cube k2">' + cube("#f6dcc2", "#e6bd98", "#c99a72") + "</span>");
        if (s.id === "contact") s.insertAdjacentHTML("beforeend", '<span class="cube k3">' + cube("#ffffff", "#ffd5da", "#f0a2ac") + '</span><span class="cube k4">' + cube("#3a3238", "#231e22", "#0b0a0c") + "</span>");
      });
    })();
    document.getElementById("foot").innerHTML = '<div class="bar"><span>© ' + new Date().getFullYear() + " " + esc(t.brand) + ". " + esc(t.footer) + '</span><div class="soc">' + socials() + "</div></div>";

    var hd = document.getElementById("top");
    document.getElementById("lang").onclick = function () { lang = lang === "en" ? "ar" : "en"; store.set("lang", lang); render(); };
    document.getElementById("theme").onclick = function (e) {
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
    document.getElementById("menu").onclick = function () { hd.classList.toggle("open"); };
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
      var si = 0;
      termT = setInterval(function () {
        if (document.hidden) return;
        tcode.classList.add("fade");
        setTimeout(function () {
          si = (si + 1) % SNIPS.length;
          tfile.textContent = SNIPS[si].f;
          var phe = document.getElementById("ph"); if (phe) phe.dataset.s = si % 2;
          tcode.innerHTML = snipHTML(SNIPS[si]);
          tcode.classList.remove("fade");
        }, 350);
      }, 7500);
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
      var t = e.target.closest ? e.target.closest(".ic,.ico,.round,.mark,.tgav") : null;
      if (!t) return;
      var r = t.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      if (!noMotion && t.animate) {
        t.animate([{ transform: "scale(1)" }, { transform: "scale(1.28) rotate(-6deg)" }, { transform: "scale(.94)" }, { transform: "scale(1)" }], { duration: 480, easing: "cubic-bezier(.2,.9,.3,1.2)" });
        var cols = ["#ff5468", "#e8283c", "#f0d3b6", "#ffffff"];
        for (var i = 0; i < 12; i++) {
          var p = document.createElement("i");
          p.className = "burst";
          p.style.left = x + "px"; p.style.top = y + "px";
          p.style.background = cols[i % cols.length];
          document.body.appendChild(p);
          var ang = (Math.PI * 2 * i) / 12 + Math.random() * 0.5, dist = 34 + Math.random() * 34;
          p.animate([{ transform: "translate(-50%,-50%) scale(1)", opacity: 1 }, { transform: "translate(calc(-50% + " + Math.cos(ang) * dist + "px),calc(-50% + " + Math.sin(ang) * dist + "px)) scale(.2)", opacity: 0 }], { duration: 620 + Math.random() * 200, easing: "cubic-bezier(.1,.7,.3,1)" }).onfinish = (function (n) { return function () { n.remove(); }; })(p);
        }
      }
    });
  })();

  render();
})();
