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
  Sleep helper (added Dec 30, 2026). Runs wherever this file is loaded, inside Mind Forge or not.

  A deck keeps all of its slides in the page and only shows one. The CSS and SVG animations
  of the slides you are NOT looking at kept running, and the browser had to work them out on
  every frame (Manufacturing Pharmacy: 675 CSS + 1,240 SVG animations, about 40 ms of every
  frame on a fast computer, so the whole lesson ran at 15 to 20 frames a second).
  This helper pauses the animations of hidden slides and resumes them the moment a slide is
  shown. The slide on screen is the one with the class "on" or "active"; sleeping slides get
  the attribute data-mfz. Decks that mark their slide another way are left alone.
*/
(function () {
  var D = document;
  /* the lock card loads this file first, then writes the lesson into the same window: start clean for the lesson */
  if (typeof window.__mfSleepOff === "function") { try { window.__mfSleepOff(); } catch (e) {} }
  window.__mfSleep = 1;
  var FADE = 900, first = true, st = null, mo = null, root = null, dead = false;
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
  function sleep(s) { if (isOn(s)) return; s.setAttribute("data-mfz", ""); svgs(s, true); }
  function wake(s) {
    if (s.__mfT) { clearTimeout(s.__mfT); s.__mfT = 0; }
    if (s.hasAttribute("data-mfz")) s.removeAttribute("data-mfz");
    svgs(s, false);
  }
  function later(s) { s.__mfT = setTimeout(function () { s.__mfT = 0; sleep(s); }, FADE); }
  /* the pause rule and the slide watcher belong to the page now shown (a page can be rewritten after this file loads) */
  function setup() {
    try {
      if (!st || !st.isConnected) {
        st = D.createElement("style");
        st.setAttribute("data-mf", "sleep");
        st.textContent = ".slide[data-mfz],.slide[data-mfz] *,.slide[data-mfz] *::before,.slide[data-mfz] *::after{animation-play-state:paused!important}";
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
  function sweep() {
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
    first = false;
  }
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", sweep);
  window.addEventListener("load", function () { sweep(); setTimeout(sweep, 1200); });
  var iv = setInterval(sweep, 2000);
  window.__mfSleepOff = function () { dead = true; clearInterval(iv); try { if (mo) mo.disconnect(); } catch (e) {} };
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
