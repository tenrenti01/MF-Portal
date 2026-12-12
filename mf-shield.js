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
(function () {
  if (window.top === window.self) return;
  var MINDFORGE = ["https://tenrenti01.github.io"];
  var anc = window.location.ancestorOrigins;
  if (anc && anc.length && MINDFORGE.indexOf(anc[anc.length - 1]) < 0) return;

  function tell(why) {
    try { window.parent.postMessage({ mfShield: why }, "*"); } catch (e) {}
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
