/*
 * Is this a phone or a tablet? Decided here, before the first paint, so the mobile layout never flashes in late.
 *
 * A classic script, loaded in <head>. It sets `html.touch` (read by mobile.css and main.js) and, on such a device, stands
 * in for the pointer lock: the whole game hangs its start, pause, chat, settings and results on `pointerlockchange`, and a
 * phone has no pointer to lock (iPhones do not even have the functions). `?touch=1` / `?touch=0` forces it either way.
 */
(function () {
  var forced = null;
  try { forced = new URLSearchParams(location.search).get("touch"); } catch (e) {}
  var ua = navigator.userAgent || "";
  var coarse = !!(window.matchMedia && matchMedia("(pointer: coarse)").matches);
  var fine = !!(window.matchMedia && matchMedia("(any-pointer: fine)").matches);
  var phone = /Android|iPhone|iPad|iPod|Mobi/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);   // an iPad calls itself a Mac
  // A touchscreen Windows laptop may report its touchscreen as the coarse primary pointer.
  // When a touchpad or mouse is also available, keep native pointer lock and keyboard controls
  // instead of replacing them with the phone UI. ?touch=1 still opts into touch explicitly.
  var on = forced === "1" || (forced !== "0" && (phone || (coarse && !fine)));
  window.__ZN_TOUCH__ = on;
  // Hybrid laptops keep desktop input, but use the lighter texture set too. This is
  // deliberately independent of ?touch=0, which selects controls rather than GPU load.
  window.__ZN_LOW_RESOURCE__ = on || phone || (coarse && fine && navigator.maxTouchPoints > 0);
  if (!on) return;
  document.documentElement.classList.add("touch");

  var held = null;
  function tell() { Promise.resolve().then(function () { document.dispatchEvent(new Event("pointerlockchange")); }); }
  Element.prototype.requestPointerLock = function () { held = this; tell(); return Promise.resolve(); };
  Document.prototype.exitPointerLock = function () { if (held) { held = null; tell(); } };
  Object.defineProperty(Document.prototype, "pointerLockElement", { configurable: true, get: function () { return held; } });

  // A tap is followed by made-up mouse events. The game asks this before it takes a mouse event for a real mouse.
  var lastTouch = -1e9;
  function mark(e) { if (e.pointerType !== "mouse") lastTouch = performance.now(); }
  addEventListener("pointerdown", mark, true);
  addEventListener("pointerup", mark, true);
  window.__znFromTouch = function () { return performance.now() - lastTouch < 900; };

  document.addEventListener("gesturestart", function (e) { e.preventDefault(); });   // iOS pinch zoom
})();
