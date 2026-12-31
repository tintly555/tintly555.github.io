/**
 * Touch controls for phones and tablets: the left thumb walks, the right thumb looks, and everything else is a button.
 *
 * They send the same actions as the keyboard and mouse, through the game's own handlers. The look is in mobile.css; the
 * sizes there are written in `--u`, which follows the screen and the player's Button size setting.
 * `createMobileControls` takes the game's hooks (see the call in main.js) and returns:
 *   release()   let go of everything (the game calls it when the match pauses or loses focus)
 *   refresh()   read the settings and the language again
 *   sync()      once a frame: show or hide, and light the buttons that are on
 */

const STROKES = {
  pause: "M9 6v12M15 6v12",
  heal: "M12 5v14M5 12h14",
  dash: "M3 12h12M11 6l6 6-6 6M19 6v12",
  flashlight: "M9 3h6v5H9zM8 8h8l-1 4H9zM10 12v8h4v-8",
  crouch: "M5 9l7 7 7-7",
  jump: "M12 19V5M5 12l7-7 7 7",
  reload: "M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5",
  fire: "M18 12a6 6 0 1 1-12 0a6 6 0 1 1 12 0M12 2v4M12 18v4M2 12h4M18 12h4",
  aim: "M21 12a9 9 0 1 1-18 0a9 9 0 1 1 18 0M12 8v8M8 12h8",
  chat: "M4 5h16v11H11l-5 4v-4H4z",
  move: "M21 12a9 9 0 1 1-18 0a9 9 0 1 1 18 0M15 12a3 3 0 1 1-6 0a3 3 0 1 1 6 0",
  look: "M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4",
};
export const touchIcon = (name) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${STROKES[name]}"/></svg>`;

const DEAD = 0.14;              // of full tilt: below this the thumb is only resting
const FULL = 0.82;              // of the ring: from here on you run flat out
const KEY_AT = 0.38;            // tilt at which a direction also counts as its key (ladders, the jet, dashes)
const STICK_SIDE = 0.42;        // share of the width that belongs to the walking thumb

/** id, and how it behaves: `hold` lasts as long as the finger, `drag` also turns the view, `click` needs a real tap. */
const BUTTONS = [
  { id: "pause", label: ["hudLblPause", "Pause"], click: true },
  { id: "chat", label: ["hudLblChat", "Chat"], click: true },
  { id: "heal", label: ["hudLblHeal", "Heal"], hold: true },
  { id: "dash", label: ["hudLblDash", "Dash"] },
  { id: "flashlight", label: ["hudLblLight", "Light"] },
  { id: "speedNeedle", label: ["needleName", "Speed Needle"], gear: "gearNeedle" },
  { id: "jetHarness", label: ["jetName", "Jet Harness"], gear: "gearJet" },
  { id: "aim", label: ["hudLblAim", "Aim"], drag: true, toggle: "aim" },
  { id: "crouch", label: ["hudLblCrouch", "Crouch"], toggle: "crouch" },
  { id: "reload", label: ["hudLblReload", "Reload"] },
  { id: "jump", label: ["hudLblJump", "Jump"], hold: true, drag: true },
  { id: "fire", label: ["hudLblFire", "Fire"], hold: true, drag: true },
];

export function createMobileControls(game) {
  const root = document.documentElement;
  const pad = document.createElement("div");
  pad.className = "tc-pad";
  const layer = document.createElement("div");
  layer.className = "touch-controls";
  layer.innerHTML = `<div class="tc-stick" aria-hidden="true"><i></i></div>`;
  const stick = layer.firstElementChild, knob = stick.firstElementChild;
  pad.hidden = layer.hidden = true;
  document.body.append(pad, layer);

  let opts = game.settings();
  let shown = false;
  const pressed = new Set();          // held actions, so release() can lift them
  const looks = new Map();            // pointer id -> last point, for every finger that turns the view
  let walk = null;                    // { id, x, y, r }: the walking finger and the centre it pushes from

  const buzz = (ms) => { if (opts.vibrate && navigator.vibrate) navigator.vibrate(ms); };

  // ── Looking ───────────────────────────────────────────────────────────────
  function lookFrom(e) { looks.set(e.pointerId, { x: e.clientX, y: e.clientY }); }
  function lookMove(e) {
    const last = looks.get(e.pointerId);
    if (!last) return;
    const dx = e.clientX - last.x, dy = e.clientY - last.y;
    last.x = e.clientX; last.y = e.clientY;
    if (dx || dy) game.look(dx, dy);
  }

  // ── Walking ───────────────────────────────────────────────────────────────
  function walkFrom(e) {
    const box = stick.getBoundingClientRect(), half = box.width / 2;
    // The ring comes to the thumb, but stays on the screen.
    const x = Math.min(innerWidth - half, Math.max(half, e.clientX)), y = Math.min(innerHeight - half, Math.max(half, e.clientY));
    walk = { id: e.pointerId, x, y, r: half };
    stick.style.translate = `${x - (box.left + half)}px ${y - (box.top + half)}px`;
    stick.classList.add("on");
    walkMove(e);
  }
  function walkMove(e) {
    const dx = (e.clientX - walk.x) / walk.r, dy = (e.clientY - walk.y) / walk.r;
    const far = Math.hypot(dx, dy) || 1, shownAt = Math.min(1, far);
    knob.style.translate = `${(dx / far) * shownAt * walk.r * 0.72}px ${(dy / far) * shownAt * walk.r * 0.72}px`;
    const tilt = far < DEAD ? 0 : Math.min(1, (far - DEAD) / (FULL - DEAD));
    push((dx / far) * tilt, (dy / far) * tilt);
  }
  function push(x, y) {
    game.move(x, y);
    hold("moveRight", x > KEY_AT);
    hold("moveLeft", x < -KEY_AT);
    hold("moveBack", y > KEY_AT);
    hold("moveForward", y < -KEY_AT);
  }
  function walkEnd() {
    if (!walk) return;
    walk = null;
    stick.classList.remove("on");
    stick.style.translate = knob.style.translate = "";
    push(0, 0);
  }

  function hold(action, down) {
    if (pressed.has(action) === down) return;
    if (down) pressed.add(action); else pressed.delete(action);
    if (action === "fire") game.fire(down);
    else if (action === "heal") game.heal(down);
    else game.act(action, down);
  }
  function tap(action) { game.act(action, true); game.act(action, false); }

  // ── The open screen: walk on one side, look everywhere else ───────────────
  pad.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" || !shown) return;   // a mouse on a tablet keeps working as a mouse
    e.preventDefault();
    try { pad.setPointerCapture(e.pointerId); } catch (_) {}
    const across = opts.left ? 1 - e.clientX / innerWidth : e.clientX / innerWidth;
    if (!walk && across < STICK_SIDE && e.clientY > innerHeight * 0.3) walkFrom(e);
    else lookFrom(e);
  });
  pad.addEventListener("pointermove", (e) => { if (walk && walk.id === e.pointerId) walkMove(e); else lookMove(e); });
  const padUp = (e) => { if (walk && walk.id === e.pointerId) walkEnd(); looks.delete(e.pointerId); };
  pad.addEventListener("pointerup", padUp);
  pad.addEventListener("pointercancel", padUp);
  pad.addEventListener("touchstart", (e) => e.preventDefault(), { passive: false });
  pad.addEventListener("contextmenu", (e) => e.preventDefault());
  layer.addEventListener("contextmenu", (e) => e.preventDefault());

  // ── Buttons ───────────────────────────────────────────────────────────────
  const buttons = BUTTONS.map((spec) => {
    const el = document.createElement("button");
    el.type = "button";
    el.tabIndex = -1;
    el.className = `tc-btn tc-${spec.id}${spec.gear ? " tc-gear" : ""}`;
    if (!spec.gear) el.innerHTML = touchIcon(spec.id);
    if (spec.id === "fire") el.insertAdjacentHTML("beforeend", "<span></span>");
    layer.append(el);
    const b = { ...spec, el, lit: null };

    if (spec.click) {
      // A click and not a press: the phone only opens its keyboard for the chat from a real tap.
      el.addEventListener("click", () => { if (!shown) return; buzz(8); if (spec.id === "pause") game.pause(); else tap(spec.id); });
      return b;
    }
    el.addEventListener("touchstart", (e) => e.preventDefault(), { passive: false });
    el.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      if (!shown) return;
      try { el.setPointerCapture(e.pointerId); } catch (_) {}
      el.classList.add("down");
      buzz(spec.id === "fire" ? 12 : 8);
      if (spec.drag) lookFrom(e);
      if (spec.id === "jump" && game.held("crouch")) hold("crouch", false);   // nobody jumps from a crouch
      if (spec.hold || (spec.id === "aim" && opts.aimHold)) hold(spec.id, true);
      else if (spec.toggle) {
        const on = game.held(spec.toggle);
        if (on) pressed.add(spec.id); else pressed.delete(spec.id);   // the game may have let go by itself
        hold(spec.id, !on);
      }
      else tap(spec.id);
    });
    el.addEventListener("pointermove", (e) => { if (spec.drag) lookMove(e); });
    const up = (e) => {
      el.classList.remove("down");
      looks.delete(e.pointerId);
      if (spec.hold || (spec.id === "aim" && opts.aimHold)) hold(spec.id, false);
    };
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    return b;
  });
  const byId = Object.fromEntries(buttons.map((b) => [b.id, b]));

  function release() {
    walkEnd();
    looks.clear();
    for (const action of [...pressed]) hold(action, false);
    for (const b of buttons) b.el.classList.remove("down");
  }

  function refresh() {
    opts = game.settings();
    root.style.setProperty("--tc-size", String(opts.size));
    root.classList.toggle("touch-left", !!opts.left);
    for (const b of buttons) b.el.setAttribute("aria-label", game.label(...b.label));
    byId.fire.el.querySelector("span").textContent = game.label("hudLblFire", "Fire");
  }

  const show = (b, on) => { if (b.el.hidden === on) b.el.hidden = !on; };
  const light = (b, on) => { if (b.lit !== on) { b.lit = on; b.el.classList.toggle("lit", on); } };
  function sync() {
    const on = game.active();
    if (on !== shown) {
      shown = on;
      pad.hidden = layer.hidden = !on;
      if (!on) release();
    }
    if (!on) return;
    light(byId.aim, game.held("aim"));
    light(byId.crouch, game.held("crouch"));
    const torch = game.torch();          // null where the map has no use for one
    show(byId.flashlight, torch !== null);
    light(byId.flashlight, !!torch);
    show(byId.chat, game.chat());
    // The needle and the jet keep the rings the game draws for them (charge, cooldown): they move into their buttons.
    for (const b of buttons) {
      if (!b.gear) continue;
      const ring = document.getElementById(b.gear);
      if (!ring) { show(b, false); continue; }
      if (ring.parentElement !== b.el) b.el.append(ring);
      show(b, ring.style.display !== "none");
    }
  }

  // Tapping the gun's name steps through its fire modes.
  document.addEventListener("click", (e) => { if (shown && e.target.closest?.("#haWeapon")) { buzz(8); tap("fireMode"); } });

  refresh();
  return { release, refresh, sync };
}
