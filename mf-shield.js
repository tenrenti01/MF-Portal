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
  Sleep helper (Dec 30, 2026; version 3). Runs wherever this file is loaded, inside Mind Forge or not.

  A deck keeps all of its slides in the page and only shows one. Two things made that slow:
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
  The slide on screen is the one with the class "on" or "active"; it is never touched.
  Decks that mark their slide another way are left alone.
*/
(function () {
  var V = 3, W = window, D = document;
  /* a helper of this version or newer already runs in this window (the lock card loads this file first, then
     writes the lesson into the same window): it only has to look at the new page */
  if ((W.__mfSleepV | 0) >= V && typeof W.__mfSleepKick === "function") { try { if (W.__mfSleepKick()) return; } catch (e) {} }
  if (typeof W.__mfSleepOff === "function") { try { W.__mfSleepOff(); } catch (e) {} }
  W.__mfSleep = 1; W.__mfSleepV = V;
  var FADE = 900, first = true, st = null, mo = null, root = null, dead = false, iv = 0, CV = false;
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
  /* a slide that was left out has no "before" look, so its entrance effects would be skipped: work it out
     once in its resting state, then hand the class back (nothing is drawn in between) */
  function prime(s) {
    var c = s.classList, a = c.contains("active"), o = c.contains("on");
    try { if (a) c.remove("active"); if (o) c.remove("on"); void s.offsetWidth; } catch (e) {}
    if (a) c.add("active"); if (o) c.add("on");
    try { if (mo) mo.takeRecords(); } catch (e) {}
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
          "@media not print{.slide[data-mfz][data-mfh]{content-visibility:hidden}}";
        (D.head || D.documentElement).appendChild(st);
      }
      if (root !== D.documentElement) {
        if (mo) mo.disconnect();
        root = D.documentElement; first = true;
        mo = new MutationObserver(function (recs) {
          for (var i = 0; i < recs.length; i++) { var t = recs[i].target; if (t.classList && t.classList.contains("slide")) { sweep(); return; } }
        });
        mo.observe(root, { subtree: true, attributes: true, attributeFilter: ["class"] });
      }
    } catch (e) {}
  }
  function sweep(look) {
    if (dead) return;
    setup();
    var list = D.querySelectorAll(".slide"), n = list.length, any = false, i, s;
    for (i = 0; i < n; i++) if (isOn(list[i])) { any = true; break; }
    if (!any) return;                                   /* a deck that marks its slide another way: left alone */
    for (i = 0; i < n; i++) {
      s = list[i];
      if (isOn(s)) wake(s);
      else if (!s.hasAttribute("data-mfz") && !s.__mfT) { if (first) sleep(s); else later(s); }   /* a slide that just left finishes fading out first */
    }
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
    try { D.addEventListener("DOMContentLoaded", sweep); W.addEventListener("load", onLoad); } catch (e) {}
  }
  arm();
  iv = setInterval(tick, 2000);
  W.__mfSleepKick = function () { if (dead) return false; arm(); sweep(); return true; };
  W.__mfSleepOff = function () {
    dead = true; clearInterval(iv);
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
