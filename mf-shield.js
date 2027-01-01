/*
  Mind Forge Shield helper for lesson decks.
  Add this one line inside the <head> of every deck:
    <script src="https://tenrenti01.github.io/MF-Portal/mf-shield.js"></script>

  When the deck is opened inside Mind Forge, the student's clicks put the keyboard
  inside the deck, so Mind Forge itself cannot see the keys. This helper watches for
  screenshot / screen-recording keys, print, developer tools and the 3-finger
  screenshot swipe, and tells Mind Forge to black out the lesson right away.
  Opened anywhere else (for example your own Deck Vault), it does nothing.
*/
/*
  Deck helper (version 4, Jan 1, 2027). Runs wherever this file is loaded, inside Mind Forge or not.
  The same code sits in the lesson artifacts as <script id="mfKit">; when both are in a page, the newer one runs.

  NO WHITE BETWEEN SLIDES (new in version 4). A slow phone or tablet needs a moment to build the next slide. The old
  slide stays on screen until the next one has really been drawn, and only then does the deck's own fade run
  (data-mfo = the old slide held, data-mfn = the next one being drawn unseen, data-mfl = the leaving slide keeps the
  look of its content). A 3D picture that moves on to the next slide leaves a still of itself behind. A deck that
  opens many 3D pictures keeps only the last few open (3 on phones and tablets, 8 on computers; browsers allow 16
  and then blank the oldest for good): the others rest behind a still and wake when their slide is shown.
  Flipping on quickly: slides that were passed before they were drawn are never shown half-built; the slide on screen
  stays until the newest one is ready (half a second at most). On phones and tablets, cards that would come in one
  after the other are in place at once.

  SLEEP (since version 2). A deck keeps all of its slides in the page and only shows one. Two things made that slow:
  1. The CSS and SVG animations of the slides you are NOT looking at kept running, and the browser
     had to work them out on every frame (Manufacturing Pharmacy: 675 CSS + 1,240 SVG animations,
     about 40 ms of every frame on a fast computer). They are paused now (attribute data-mfz) and
     resume the moment a slide is shown.
  2. Whenever anything moved on the slide in view, the browser still walked through every other
     slide to prepare the frame (about 8 ms of every frame in the same deck). Slides that cannot
     be seen are now left out of that work (attribute data-mfh, CSS content-visibility) and come
     back the moment they are shown. This step runs in Chrome, Edge and Android browsers; other
     browsers only get step 1 until it has been tried there (Mind Forge: ?cv=1 tries it, ?cv=0
     switches it off, ?cv=auto goes back to normal; the choice is kept on that device).
  The slide on screen is the one with the class "on" or "active".
  Decks that mark their slide another way are left alone.
*/
(function () {
  var V = 4, W = window, D = document;
  /* a helper of this version or newer already runs in this window (the lock card loads this file first, then
     writes the lesson into the same window): it only has to look at the new page */
  if ((W.__mfSleepV | 0) >= V && typeof W.__mfSleepKick === "function") { try { if (W.__mfSleepKick()) return; } catch (e) {} }
  if (typeof W.__mfSleepOff === "function") { try { W.__mfSleepOff(); } catch (e) {} }
  W.__mfSleep = 1; W.__mfSleepV = V;
  var FADE = 900, first = true, st = null, mo = null, root = null, dead = false, iv = 0, CV = false;
  var H = null, lastOn = null, olds = null, after = [];          /* the change in progress, the slide last shown, class names before the change, work to do once it shows */
  var NOFADE = false;                                            /* this deck takes hidden slides out of the page (display:none): they have no resting place */
  try {
    var pref = null;
    try { pref = W.localStorage.getItem("mf_cv"); } catch (e) {}
    CV = !!(W.CSS && CSS.supports && CSS.supports("content-visibility", "hidden")) && pref !== "0" &&
         (pref === "1" || !!navigator.userAgentData || /\bChrome\/\d/.test(navigator.userAgent || ""));
  } catch (e) {}
  function isOn(s) { var c = s.classList; return c.contains("on") || c.contains("active"); }
  function svgs(s, pause) {
    var l = s.getElementsByTagName("svg"), i, g;
    for (i = 0; i < l.length; i++) {
      g = l[i];
      try {
        if (pause) { if (!g.__mfz && g.animationsPaused && !g.animationsPaused()) { g.pauseAnimations(); g.__mfz = 1; } }
        else if (g.__mfz && !(g.closest && g.closest(".slide[data-mfz]"))) { g.__mfz = 0; g.unpauseAnimations(); }
      } catch (e) {}
    }
  }
  /* true only when nothing of the slide can be seen: fully transparent (some view of a deck may show several
     slides at once, and a hidden slide can still show a part that asks to stay visible) */
  function unseen(s) {
    try { var c = getComputedStyle(s); return c.display !== "none" && parseFloat(c.opacity) < 0.01; } catch (e) { return false; }
  }
  /* parts one slide borrows from another by id: fill="url(#shade)", filter, clip-path, mask, markers, <use href="#icon">.
     A slide that is left out cannot lend them, so the slide that owns such a part stays drawn (data-mfh never set). */
  var REF = '[fill^="url("],[stroke^="url("],[filter^="url("],[clip-path^="url("],[mask^="url("],[marker-start],[marker-mid],[marker-end],[style*="url("],use,textPath,mpath,feImage,linearGradient,radialGradient,pattern';
  var AT = ["fill", "stroke", "filter", "clip-path", "mask", "marker-start", "marker-mid", "marker-end", "style"];
  var HR = ["use", "textPath", "mpath", "feImage", "linearGradient", "radialGradient", "pattern"];
  var RE = /url\(\s*["']?#([^"')\s]+)/g, XL = "http://www.w3.org/1999/xlink", lastCnt = -1;
  function slideOf(e) { return e && e.closest ? e.closest(".slide") : null; }
  function lend(id, from) {
    var t = null, o;
    try { t = D.getElementById(id); } catch (e) {}
    o = slideOf(t);
    if (o && o !== t && o !== from && !o.__mfKeep) { o.__mfKeep = 1; if (o.hasAttribute("data-mfh")) o.removeAttribute("data-mfh"); }
  }
  function refs(rootEl, from) {            /* from: the slide the borrowers sit in; undefined = look it up for each */
    var l, i, j, e, v, m, f;
    try { l = rootEl.querySelectorAll(REF); } catch (e2) { return; }
    for (i = 0; i < l.length; i++) {
      e = l[i]; f = from === undefined ? slideOf(e) : from;
      for (j = 0; j < AT.length; j++) {
        v = e.getAttribute(AT[j]);
        if (v && v.indexOf("#") >= 0) { RE.lastIndex = 0; while ((m = RE.exec(v))) lend(m[1], f); }
      }
      if (HR.indexOf(e.localName) >= 0) {
        v = e.getAttribute("href") || e.getAttributeNS(XL, "href");
        if (v && v.charAt(0) === "#") lend(v.slice(1), f);
      }
    }
  }
  function refsAll() {
    var l, i, t, m;
    refs(D, undefined);
    try {
      l = D.querySelectorAll("style");
      for (i = 0; i < l.length; i++) {
        t = l[i].textContent || "";
        if (t.indexOf("url(") < 0) continue;
        RE.lastIndex = 0; while ((m = RE.exec(t))) lend(m[1], null);     /* a style rule can apply anywhere */
      }
    } catch (e) {}
  }
  function sleep(s) { if (isOn(s)) return; s.setAttribute("data-mfz", ""); svgs(s, true); }
  /* work out a slide's look before it was shown (its class names as they were), then hand the new class names back;
     nothing is drawn in between. A slide that was left out has no "before" look, so without this its entrance
     effects would be skipped. Returns where the slide rests (its transform), for the change step. */
  function prime(s) {
    var now = s.getAttribute("class"), was = olds && olds.has(s) ? olds.get(s) : null, t = "none";
    if (was === null || /(^|\s)(on|active)(\s|$)/.test(was)) was = (now || "").replace(/(^|\s)(on|active)(?=\s|$)/g, " ");
    try { s.setAttribute("class", was); void s.offsetWidth; t = getComputedStyle(s); NOFADE = t.display === "none"; t = t.transform || "none"; } catch (e) { t = "none"; }
    s.setAttribute("class", now);
    try { if (mo) mo.takeRecords(); } catch (e) {}
    return t;
  }
  function wake(s) {
    if (s.__mfT) { clearTimeout(s.__mfT); s.__mfT = 0; }
    var h = s.hasAttribute("data-mfh");
    if (h) s.removeAttribute("data-mfh");
    if (s.hasAttribute("data-mfz")) s.removeAttribute("data-mfz");
    svgs(s, false);
    if (CV) refs(s, s);
    if (h) prime(s);
  }
  function later(s) { s.__mfT = setTimeout(function () { s.__mfT = 0; sleep(s); sweep(); }, FADE); }
  /* the rules and the slide watcher belong to the page now shown (a page can be rewritten after this file loads) */
  function setup() {
    try {
      if (!st || !st.isConnected) {
        st = D.createElement("style");
        st.setAttribute("data-mf", "sleep");
        st.textContent = ".slide[data-mfz],.slide[data-mfz] *,.slide[data-mfz] *::before,.slide[data-mfz] *::after{animation-play-state:paused!important}" +
          "@media not print{.slide[data-mfz][data-mfh]{content-visibility:hidden}" +
          "html .slide.slide.slide.slide[data-mfo]{display:var(--mfd,block)!important;opacity:1!important;visibility:visible!important;transform:none!important;transition:none!important;animation:none!important;pointer-events:none!important}" +
          "html .slide.slide.slide.slide[data-mfn]{opacity:.002!important;visibility:visible!important;transform:var(--mft,none)!important;transition:none!important;animation:none!important}" +
          "html .slide.slide.slide.slide[data-mfi]{transition-delay:0s!important}" +
          "html .slide.slide.slide.slide[data-mff]{display:var(--mfd,block)!important;visibility:visible!important;transform:none!important;transition:none!important;animation:mfOut .36s ease both!important;pointer-events:none!important}}" +
          "@keyframes mfOut{from{opacity:1}to{opacity:0}}";
        (D.head || D.documentElement).appendChild(st);
      }
      if (root !== D.documentElement) {
        if (mo) mo.disconnect();
        root = D.documentElement; first = true; H = null; lastOn = null; REST = []; NOFADE = false;
        mo = new MutationObserver(function (recs) {
          var m = null, i, t;
          for (i = 0; i < recs.length; i++) {
            t = recs[i].target;
            if (t.classList && t.classList.contains("slide")) { m = m || new Map(); if (!m.has(t)) m.set(t, recs[i].oldValue || ""); }
          }
          if (m) { olds = m; sweep(); olds = null; }
        });
        mo.observe(root, { subtree: true, attributes: true, attributeOldValue: true, attributeFilter: ["class"] });
      }
    } catch (e) {}
  }
  /* ---------- no white between slides ---------- */
  var MOB = false;
  try { MOB = !!((W.matchMedia && matchMedia("(pointer:coarse)").matches) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent))); } catch (e) {}
  function disp(s) { try { var d = getComputedStyle(s).display; return d === "none" ? "" : d; } catch (e) { return ""; } }
  function flush(l) { for (var i = 0; i < l.length; i++) { try { l[i](); } catch (e) {} } }
  /* for a deck: run f when the next slide is about to show (at once when no change is in progress), for a part of
     the old slide that sits outside it, such as an overlay */
  W.__mfAfter = function (f) { if (H) { H.q.push(f); return; } after.push(f); setTimeout(function () { if (!H) flush(after.splice(0)); }, 40); };
  /* for a deck whose next slide is filled by something that loads first (a page in a frame): call it while changing to
     that slide, and call what it gives back once there is something to see. The old slide stays until then (1.6 s at most) */
  var busy = null;
  W.__mfBusy = function () {
    var b = busy = { done: 0 };
    setTimeout(function () { b.done = 1; if (busy === b) busy = null; }, 1600);
    return function () { b.done = 1; };
  };
  /* for a deck that takes hidden slides out of the page (display:none): call it with the slide that is about to
     leave, before the class names change, so the browser never throws its picture away */
  var pre = 0, REST = [];
  W.__mfHold = function (o) {
    if (dead || !o || D.hidden || W.__mfNoHold) return;
    if (H) { if (quick(o)) return; reveal(true); }
    looksAll(); keep(o);
    o.style.setProperty("--mfd", o.__mfD || disp(o) || "block"); o.setAttribute("data-mfo", "");
    clearTimeout(pre); pre = setTimeout(function () { if (!H || H.o !== o) { o.removeAttribute("data-mfo"); unkeep(o, 0); } }, 90);
  };
  /* the parts of a slide are often styled through the class of the slide in view (".slide.on .card", ".active .a"):
     without it they jump back to hidden, and the leaving slide turns into an empty page. Let every such rule also
     count for the leaving slide (data-mfl) */
  var TAG = /\.(?:on|active)(?![\w-])/;
  function looks(rules) {
    var i, r, t, l, k, j, w, add, a;
    for (i = 0; i < rules.length; i++) {
      r = rules[i]; t = r.selectorText;
      if (!t) { if (r.cssRules) looks(r.cssRules); continue; }
      if (!TAG.test(t) || t.indexOf("data-mf") >= 0) continue;
      l = t.split(","); add = [];
      for (k = 0; k < l.length; k++) {
        a = l[k].trim().split(/(\s*[>+~]\s*|\s+)/);
        for (j = 0; j < a.length - 1; j++) {
          w = a[j];
          if (TAG.test(w) && w.indexOf("(") < 0 && (/\.slide(?![\w-])/.test(w) || w === ".on" || w === ".active")) { a[j] = w.replace(TAG, "[data-mfl]"); add.push(a.join("")); break; }
        }
      }
      if (add.length) try { r.selectorText = t + "," + add.join(","); } catch (e) {}
    }
  }
  function looksAll() {
    for (var i = 0, l = D.styleSheets, x; i < l.length; i++) { x = l[i]; if (!x.__mfl) { x.__mfl = 1; try { looks(x.cssRules); } catch (e) {} } }
  }
  function keep(o) { clearTimeout(o.__mfL); o.__mfL = 0; o.setAttribute("data-mfl", ""); }
  function unkeep(o, ms) { clearTimeout(o.__mfL); o.__mfL = setTimeout(function () { o.__mfL = 0; o.removeAttribute("data-mfl"); }, ms); }
  /* flipping on before the next slide has been drawn: the slide on screen stays there until the newest one is ready,
     and the ones in between, never drawn, are passed over. Not for longer than half a second (an arrow key held down) */
  function quick(o) { return H && H.n === o && H.o !== o && H.o.isConnected && performance.now() - H.t0 < 500; }
  function change(o, n) {
    var q = after.splice(0), h = null;                  /* asked for while the deck was changing to n: belongs to this change */
    if (quick(o) && !D.hidden && !W.__mfNoHold) {
      h = H; o.removeAttribute("data-mfn"); q = h.q.concat(q);
      if (h.o === n) {                                  /* back to the slide that is still on screen */
        H = null; clearTimeout(h.tm);
        n.removeAttribute("data-mfo"); n.removeAttribute("data-mfl"); flush(q); stillsOff(300); return;
      }
      o = h.o; H = null; clearTimeout(h.tm);
    } else if (H) reveal(true);
    after = q;
    if (!o || !o.isConnected || D.hidden || W.__mfNoHold || o === n) { n.__mfD = disp(n) || n.__mfD; if (MOB && o !== n) rush(n); flush(after.splice(0)); return; }
    h = H = { o: o, n: n, t0: h ? h.t0 : performance.now(), tm: 0, q: after.splice(0) };
    var was = (olds && olds.get(n)) || "", side = /(^|\s)past(\s|$)/.test(was) ? 1 : 0;      /* some decks rest the slides already seen on the other side */
    var rest = NOFADE ? "none" : REST[side] || (REST[side] = prime(n));
    n.__mfD = disp(n) || n.__mfD;
    o.style.setProperty("--mfd", o.__mfD || n.__mfD || "block");
    n.style.setProperty("--mft", rest);
    o.removeAttribute("data-mff"); n.removeAttribute("data-mff"); n.removeAttribute("data-mfo");
    looksAll(); keep(o); clearTimeout(n.__mfL); n.__mfL = 0; n.removeAttribute("data-mfl");
    o.setAttribute("data-mfo", ""); n.setAttribute("data-mfn", "");
    for (var i = 0; i < VW.length; i++) if (VW[i].lost === 1 && n.contains(VW[i].cv)) wake3D(VW[i]);      /* its 3D was at rest: wake it now */
    if (MOB) rush(n);
    rush(o, true);                                     /* the leaving slide came in long ago: its entrance must not start again */
    h.tm = setTimeout(function () { if (H === h) reveal(); }, 2500);      /* only for a page whose frames do not run at all (a hidden frame) */
    /* drawn: the deck had one frame to put the slide together and one to draw its 3D; then the change runs, right
       after that second frame has gone to the screen */
    h.b = busy; busy = null; h.t1 = performance.now();
    var f = 0, x = 0;
    (function step() {
      requestAnimationFrame(function () {
        if (H !== h) return;
        var w = performance.now() - h.t1, c = canvases(h);
        if (++f < 2 || (h.b && !h.b.done && w < 1600) || (c === 2 && w < 700)) { step(); return; }
        if (c && !x) { x = 1; step(); return; }         /* drawn: one more frame, for the picture to reach the screen */
        setTimeout(function () { if (H === h) reveal(); }, 0);
      });
    })();
  }
  /* the 3D pictures on the next slide: 0 = none, 1 = drawn, 2 = one of them has not been drawn for this slide yet */
  function canvases(h) {
    var i, v, r = 0;
    for (i = 0; i < VW.length; i++) { v = VW[i]; if (!v.lost && v.cv.isConnected && h.n.contains(v.cv) && v.cv.clientWidth > 4) { if (v.t < h.t1 && v.sl !== h.n) return 2; r = 1; } }      /* a picture last drawn on this very slide is still in its box */
    return r;
  }
  /* a slide's cards often come in one after the other, starting invisible, each on a layer of its own. On a phone or
     tablet, or on any device that is behind, that is an empty page for a long moment: show them in place at once.
     Only effects that start invisible are ended; drawings and simulations play as before */
  function rush(n, all) {
    try {
      n.getAnimations({ subtree: true }).forEach(function (a) {
        var e = a.effect, t = e && e.getComputedTiming(), k;
        if (!t || !isFinite(t.endTime) || t.endTime > 6000 || a.playState === "finished" || e.target === n) return;
        k = all ? null : e.getKeyframes()[0];
        if (all || k && k.opacity !== undefined && parseFloat(k.opacity) < 0.1) a.finish();
      });
    } catch (e) {}
  }
  function reveal(now) {
    var h = H; if (!h) return; H = null; clearTimeout(h.tm);
    var o = h.o, n = h.n;
    /* a deck that takes the old slide out of the page at once: fade it out here. Set before the hold is taken off and
       without asking for computed styles in between, or the browser drops the slide's picture and starts blank */
    if (NOFADE && !now && !isOn(o)) { o.setAttribute("data-mff", ""); setTimeout(function () { if (!H || H.o !== o) o.removeAttribute("data-mff"); }, 380); }
    if (MOB || performance.now() - h.t0 > 240) rush(n);
    o.removeAttribute("data-mfo"); unkeep(o, FADE);
    /* both slides start to fade at the same moment: a deck that lets the next one wait a little shows an empty page in between when the device is behind */
    n.setAttribute("data-mfi", ""); clearTimeout(n.__mfI); n.__mfI = setTimeout(function () { n.removeAttribute("data-mfi"); }, 1200);
    n.removeAttribute("data-mfn");
    flush(h.q);
    stillsOff(1000);
  }
  /* ---------- 3D: a still picture where a moving one leaves, and only the last few kept open ---------- */
  var VW = [], MAXV = MOB ? 3 : 8, stills = [];
  function still(v) {                                 /* draw once more and copy it: a 3D canvas can only be read right after it was drawn */
    var c = v.cv, w = c.width, h = c.height, k, s, x;
    if (!v.s || v.lost || !w || !h || !c.isConnected) return null;
    try {
      v.raw.call(v.r, v.s, v.c);
      k = Math.min(1, (MOB ? 800 : 1200) / w); s = D.createElement("canvas"); s.width = Math.round(w * k); s.height = Math.round(h * k);
      x = s.getContext("2d", { willReadFrequently: true });                        /* kept in plain memory: taking a graphics-chip canvas away makes Safari's engine redraw the page, seen as a white blink */
      x.drawImage(c, 0, 0, s.width, s.height);
      s.className = c.className; s.style.cssText = c.style.cssText; s.style.pointerEvents = "none"; s.setAttribute("data-mfs", "");
      return s;
    } catch (e) { return null; }
  }
  function stillsOff(ms) {
    var l = stills; stills = [];
    if (l.length) setTimeout(function () { for (var i = 0; i < l.length; i++) l[i].remove(); }, ms);
  }
  function rest3D(v) {                                /* put one 3D picture to rest behind a still */
    var p = v.cv.parentNode, s = v.t ? still(v) : null;
    if (v.st) v.st.remove();
    v.st = null; v.lost = 1;
    if (s && p) { s.style.position = "absolute"; s.style.left = v.cv.offsetLeft + "px"; s.style.top = v.cv.offsetTop + "px"; s.style.width = v.cv.offsetWidth < p.clientWidth - 2 && v.cv.offsetWidth ? v.cv.offsetWidth + "px" : "100%"; s.style.height = v.cv.offsetHeight < p.clientHeight - 2 && v.cv.offsetHeight ? v.cv.offsetHeight + "px" : "100%"; p.insertBefore(s, v.cv.nextSibling); v.st = s; }
    v.op = v.cv.style.opacity; v.cv.style.opacity = "0";
    try { v.r.forceContextLoss(); } catch (e) {}
  }
  function room() {                                   /* more open than wanted: the ones not drawn for longest rest */
    var t = performance.now(), l = VW.filter(function (v) { return !v.lost && v.cv.isConnected; }), i;
    l.sort(function (a, b) { return Math.max(a.t, a.b) - Math.max(b.t, b.b); });
    for (i = 0; i < l.length && l.length - i > MAXV; i++) { if (t - l[i].t > 400) rest3D(l[i]); }
  }
  function view(r) {
    var v = { r: r, cv: r.domElement, raw: r.render, s: null, c: null, t: 0, b: performance.now(), lost: 0, ask: 0, st: null, op: "" };
    if (!v.cv || !v.cv.getContext || v.cv.__mfv) return;
    VW.push(v); v.cv.__mfv = v;
    r.render = function (s, c) {
      if (r.getRenderTarget && r.getRenderTarget()) return v.raw.apply(r, arguments);      /* drawing into a texture, not on screen */
      v.s = s; v.c = c; v.t = performance.now(); v.sl = slideOf(v.cv);
      if (v.lost) { wake3D(v); return; }
      var x = v.raw.apply(r, arguments);
      if (v.st) { var k = v.st; v.st = null; v.cv.style.opacity = v.op; requestAnimationFrame(function () { requestAnimationFrame(function () { k.remove(); }); }); }
      return x;
    };
    v.cv.addEventListener("webglcontextlost", function () {
      v.lost = v.lost || 2;
      if (!v.cv.isConnected) {                         /* a deck that makes a new 3D picture for every slide has thrown this one away: let go of it, or its models stay in memory */
        var i = VW.indexOf(v), l = (W.__MK && W.__MK.R) || [], k = l.indexOf(r);
        if (i >= 0) VW.splice(i, 1); if (k >= 0) l.splice(k, 1);
        if (r.__mkList) r.__mkList.length = 0;
        v.s = v.c = null; v.cv.__mfv = null;
      }
    });
    v.cv.addEventListener("webglcontextrestored", function () {
      v.lost = 0; v.ask = 0; if (!v.st) v.cv.style.opacity = v.op;
      try { if (typeof r.__mfBack === "function") r.__mfBack(); } catch (e) {}             /* a deck's own light pictures have to be made again */
      requestAnimationFrame(function () { if (!v.lost && v.s && v.cv.isConnected) try { r.render(v.s, v.c); } catch (e) {} });      /* a deck that draws only when something changed would leave it empty */
    });
    setTimeout(room, 0);
  }
  function wake3D(v) {
    var t = performance.now();
    if (v.lost !== 1 || t - v.ask < 250) return;       /* 2 = the device took it away: the browser gives it back by itself */
    v.ask = v.b = t; try { v.r.forceContextRestore(); } catch (e) {}
    setTimeout(room, 500);
  }
  /* the phone & tablet kit lists every three.js renderer in __MK.R: look at each one as it is added */
  function watch3D() {
    try {
      var M = W.__MK = W.__MK || {}, l = M.R || [], i;
      if (l.__mf) return;
      for (i = 0; i < l.length; i++) view(l[i]);
      l.push = function (r) { try { view(r); } catch (e) {} return Array.prototype.push.apply(this, arguments); };
      l.__mf = 1; M.R = l;
    } catch (e) {}
  }
  watch3D();
  /* a deck without that kit: look at three.js as soon as its file has loaded */
  function hook3(e) {
    var t = e && e.target, T = W.THREE, O;
    if (!t || t.tagName !== "SCRIPT" || !/three/i.test(t.src || "") || !T || !T.WebGLRenderer || (W.__MK && W.__MK.three)) return;
    O = T.WebGLRenderer; if (O.__mfw) return;
    var N = function (p) { var r = new O(p); try { view(r); } catch (x) {} return r; };
    N.prototype = O.prototype; N.__mfw = 1; try { T.WebGLRenderer = N; } catch (x) {}
  }
  /* a deck that shows one 3D canvas on many slides moves it from slide to slide: leave a still behind */
  function moving(c, to) {
    var v = c && c.nodeType === 1 && c.__mfv, p = c && c.parentNode, s;
    if (!v || !p || p === to || W.__mfNoHold || dead || D.hidden) return;
    s = slideOf(p); if (!s || slideOf(to) === s || (!isOn(s) && s !== lastOn && !(H && H.o === s))) return;
    var k = still(v); if (!k) return;
    p.insertBefore(k, c); stills.push(k);
    setTimeout(function () { if (!H) stillsOff(1000); }, 60);
  }
  W.__mfStill = function (c) { moving(c, null); };     /* for a deck that is about to throw a 3D picture away: call it first */
  if (!W.__mfMove) {
    W.__mfMove = moving;
    try {
      [[Node.prototype, "appendChild"], [Node.prototype, "insertBefore"], [Element.prototype, "append"], [Element.prototype, "prepend"]].forEach(function (q) {
        var f = q[0][q[1]];
        q[0][q[1]] = function (c) { if (c && c.__mfv) try { W.__mfMove(c, this); } catch (e) {} return f.apply(this, arguments); };
      });
      var rm = Element.prototype.remove;
      Element.prototype.remove = function () { if (this.__mfv) try { W.__mfMove(this, null); } catch (e) {} return rm.apply(this, arguments); };
    } catch (e) {}
  } else W.__mfMove = moving;
  function sweep(look) {
    if (dead) return;
    setup();
    var list = D.querySelectorAll(".slide"), n = list.length, any = null, cnt = 0, i, s;
    for (i = 0; i < n; i++) if (isOn(list[i])) { any = any || list[i]; cnt++; }
    if (!any) return;                                   /* a deck that marks its slide another way: left alone */
    for (i = 0; i < n; i++) {
      s = list[i];
      if (isOn(s)) wake(s);
      else if (!s.hasAttribute("data-mfz") && !s.__mfT) { if (first) sleep(s); else later(s); }   /* a slide that just left finishes fading out first */
    }
    if (cnt === 1 && any !== lastOn) { s = lastOn; lastOn = any; change(s, any); }
    if (CV) {
      try { i = D.getElementsByTagName("*").length; } catch (e) { i = -2; }
      if (first || i !== lastCnt) { lastCnt = i; refsAll(); }             /* the page grew or changed: look for borrowed parts again */
      var fs = D.fullscreenElement || D.webkitFullscreenElement || null;
      for (i = 0; i < n; i++) {
        s = list[i];
        if (!s.hasAttribute("data-mfz")) continue;
        if (!s.hasAttribute("data-mfh")) { if (!s.__mfKeep && !(fs && s.contains(fs)) && unseen(s)) s.setAttribute("data-mfh", ""); }
        else if (s.__mfKeep || (fs && s.contains(fs)) || (look === true && !unseen(s))) s.removeAttribute("data-mfh");   /* it lends a part, holds the full-screen view, or is being shown some other way: draw it */
      }
    }
    first = false;
  }
  function tick() { sweep(true); }
  function onLoad() { sweep(); setTimeout(sweep, 1200); }
  function arm() {
    try { D.addEventListener("DOMContentLoaded", sweep); W.addEventListener("load", onLoad); D.addEventListener("load", hook3, true); } catch (e) {}
  }
  arm();
  iv = setInterval(tick, 2000);
  W.__mfSleepKick = function () { if (dead) return false; arm(); sweep(); return true; };
  W.__mfSleepOff = function () {
    dead = true; clearInterval(iv); reveal(true);
    try { if (mo) mo.disconnect(); } catch (e) {}
    try { var l = D.querySelectorAll(".slide[data-mfh]"), i; for (i = 0; i < l.length; i++) l[i].removeAttribute("data-mfh"); } catch (e) {}
    if (W.__mfSleepV === V) W.__mfSleepV = 0;          /* an older copy is taking over: say so, so Mind Forge can bring this version back */
  };
  sweep();
})();

(function () {
  if (window.top === window.self) return;
  var MINDFORGE = ["https://tenrenti01.github.io"];
  var anc = window.location.ancestorOrigins;
  if (anc && anc.length && MINDFORGE.indexOf(anc[anc.length - 1]) < 0) return;

  function tell(why) {
    try { window.top.postMessage({ mfShield: why }, "*"); } catch (e) {}   /* top = Mind Forge, also from a page inside the deck */
  }
  function captureKey(e) {
    var k = e.key || "", c = e.code || "", low = k.length === 1 ? k.toLowerCase() : "", mod = e.ctrlKey || e.metaKey;
    if (k === "PrintScreen" || c === "PrintScreen" || k === "Snapshot") return "keys";
    if (k === "Meta" || k === "OS" || k === "Super" || k === "Hyper" || /^(Meta|OS)/.test(c)) return "keys";
    if (e.metaKey && e.shiftKey) return "keys";
    if (mod && e.shiftKey && low === "s") return "keys";
    if (mod && (low === "p" || low === "s")) return "print";
    if (k === "F12" || (mod && e.shiftKey && /^[ijc]$/.test(low)) || (e.metaKey && e.altKey && /^[ijc]$/.test(low)) || (mod && low === "u")) return "tools";
    return "";
  }
  window.addEventListener("keydown", function (e) {
    var w = captureKey(e);
    if (!w) return;
    if (w !== "keys") e.preventDefault();
    tell(w);
  }, true);
  window.addEventListener("keyup", function (e) {
    if (e.key === "PrintScreen" || e.code === "PrintScreen") {
      tell("keys");
      try { navigator.clipboard.writeText("Screenshots of Mind Forge lessons are not allowed.").catch(function () {}); } catch (x) {}
    }
  }, true);
  window.addEventListener("touchstart", function (e) {
    if (e.touches && e.touches.length >= 3) tell("touch");
  }, { capture: true, passive: true });
  window.addEventListener("beforeprint", function () { tell("print"); });
})();
