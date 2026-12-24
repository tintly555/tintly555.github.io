/**
 * Footsteps and water, synthesized. No recordings: each call of `renderFoley` makes a new take.
 *
 * A footstep is two contacts, the heel and then the ball of the foot, each made of what that floor does: a thud of
 * filtered noise (never a bare tone, which sounds like a drum machine), the ring of whatever was struck, and for loose
 * ground a crowd of tiny impacts. Water is mostly bubbles: each a short sine that rises in pitch as it dies, the
 * sound a cavity of air makes under the surface, over the hiss of the thrown water and the patter of it coming down.
 */
const TAU = Math.PI * 2;

/** The drawing board one take is made on. */
function board(rate, seconds, random) {
  const out = new Float32Array(Math.ceil(rate * seconds));
  const range = (a, b) => a + random() * (b - a);
  /** A pitch or a time, evenly by ratio. */
  const ratio = (a, b) => a * (b / a) ** random();

  /** Noise through a filter, rising over `attack` and dying away over `decay` (seconds to about a third). */
  function hiss(at, { amp = 1, attack = .002, decay = .03, type = "bp", f = 1000, q = .8, to = f }) {
    const first = Math.max(0, Math.floor(at * rate)), n = Math.min(out.length - first, Math.ceil((attack + decay * 6) * rate));
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0, b0 = 0, b1 = 0, b2 = 0, a1 = 0, a2 = 0, env = 1, seed = (random() * 0xffffffff) | 1;
    const fall = Math.exp(-1 / (decay * rate));
    for (let k = 0; k < n; k++) {
      const t = k / rate;
      if (k % 64 === 0) {   // the pitch may slide
        const w = TAU * Math.min(rate * .45, f * (to / f) ** Math.min(1, k / n * 2)) / rate, c = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al;
        if (type === "lp") { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; } else if (type === "hp") { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; } else { b0 = al; b1 = 0; b2 = -al; }
        b0 /= a0; b1 /= a0; b2 /= a0; a1 = -2 * c / a0; a2 = (1 - al) / a0;
      }
      // A small generator of its own: `random` called for every sample costs more than the filter does.
      seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
      const x = seed * 4.656612875e-10, y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1; x1 = x; y2 = y1; y1 = y;
      if (t >= attack) env *= fall;
      out[first + k] += y * amp * (t < attack ? t / attack : env);
    }
  }
  /** Something struck goes on ringing at its own pitch. */
  function ring(at, f, decay, amp) {
    const first = Math.max(0, Math.floor(at * rate)), n = Math.min(out.length - first, Math.ceil(decay * 6 * rate)), phase = random() * TAU * .15;
    for (let k = 0; k < n; k++) { const t = k / rate; out[first + k] += Math.sin(TAU * f * t + phase) * amp * Math.exp(-t / decay) * Math.min(1, t * 1400); }
  }
  /** A bubble: `rise` is how much higher it ends, per second, as a share of where it starts. */
  function bubble(at, f, decay, amp, rise = 6) {
    const first = Math.max(0, Math.floor(at * rate)), n = Math.min(out.length - first, Math.ceil(decay * 5 * rate));
    // A turning pair of numbers instead of a sine for each sample; its step is renewed as the pitch rises.
    let x = 1, y = 0, c = 1, d = 0, env = amp;
    const fall = Math.exp(-1 / (decay * rate));
    for (let k = 0; k < n; k++) {
      const t = k / rate;
      if (k % 32 === 0) { const w = TAU * Math.min(rate * .45, f * (1 + rise * (t + 16 / rate))) / rate; c = Math.cos(w); d = Math.sin(w); }
      const nx = x * c - y * d; y = x * d + y * c; x = nx;
      out[first + k] += y * env * Math.min(1, t * 700);
      env *= fall;
    }
  }
  /** Many small knocks spread over `span` seconds, most of them early. */
  function grains(at, span, count, lo, hi, amp, decay = .0035, q = 2.2) {
    for (let k = 0; k < count; k++) {
      const u = random();
      hiss(at + u * u * span, { f: ratio(lo, hi), q, amp: amp * (.25 + random() ** 2) * (1 - u * .55), attack: .0006, decay: decay * range(.5, 1.8) });
    }
  }
  function bubbles(at, span, count, lo, hi, amp, decay = .016, rise = 7) {
    for (let k = 0; k < count; k++) {
      const u = random();
      bubble(at + u * u * span, ratio(lo, hi), decay * range(.5, 1.7), amp * (.2 + random() ** 2) * (1 - u * .5), rise * range(.4, 1.6));
    }
  }
  return { out, range, ratio, random, hiss, ring, bubble, grains, bubbles };
}

// ── Floors ─────────────────────────────────────────────────────────────────────────────
// One contact of a boot with a floor: `b` the board, `at` when, `k` how hard, `p` the pitch of this take, `toe` 1 for the second.
const FLOORS = {
  concrete(b, at, k, p, toe) {
    b.hiss(at, { type: "lp", f: 150 * p, q: .9, amp: 2.6 * k * (toe ? .55 : 1), decay: .022 });
    b.hiss(at, { f: (toe ? 1500 : 2100) * p, q: 1.1, amp: 1.1 * k, decay: .0065 });
    b.hiss(at + .006, { type: "hp", f: 3200 * p, amp: .2 * k, attack: .008, decay: .024 });
    b.grains(at + .004, .05, 7, 2500, 6500, .5 * k, .0018);                      // grit under the sole
  },
  boot(b, at, k, p, toe) {
    b.hiss(at, { type: "lp", f: 180 * p, q: .9, amp: 2.3 * k * (toe ? .6 : 1), decay: .024 });
    b.hiss(at, { f: (toe ? 900 : 1400) * p, q: .9, amp: .9 * k, decay: .012 });
    b.hiss(at + .008, { f: 2600 * p, q: .7, amp: .2 * k, attack: .01, decay: .02 });
  },
  stone(b, at, k, p, toe) {
    b.hiss(at, { type: "lp", f: 140 * p, amp: 1.9 * k, decay: .018 });
    b.hiss(at, { f: (toe ? 2100 : 2900) * p, q: 1.4, amp: 1.3 * k, decay: .005 });
    b.ring(at, b.range(820, 980) * p, .012, .09 * k); b.ring(at, b.range(1500, 1800) * p, .008, .05 * k);
    b.grains(at + .006, .045, 4, 3000, 7000, .4 * k, .0015);
  },
  tile(b, at, k, p, toe) {   // hard, glazed, a little hollow underneath
    b.hiss(at, { type: "lp", f: 210 * p, amp: 1.5 * k * (toe ? .5 : 1), decay: .017 });
    b.hiss(at, { type: "hp", f: 2600 * p, amp: .85 * k, attack: .0006, decay: .0035 });
    b.ring(at, b.range(1150, 1320) * p, .016, .12 * k); b.ring(at, b.range(2500, 2900) * p, .009, .07 * k); b.ring(at, b.range(430, 520) * p, .02, .06 * k);
    if (toe && b.random() < .22) b.hiss(at + .02, { f: 2300 * p, to: 3100 * p, q: 9, amp: .5 * k, attack: .02, decay: .025 });   // a wet-soled squeak
  },
  wood(b, at, k, p, toe) {   // boards over a space
    b.hiss(at, { type: "lp", f: 240 * p, q: 1.4, amp: 1.9 * k * (toe ? .6 : 1), decay: .026 });
    for (const [f, d, a] of [[118, .06, .34], [243, .045, .26], [402, .03, .15], [655, .018, .08]]) b.ring(at, f * p * b.range(.93, 1.07), d, a * k * (toe ? .6 : 1));
    b.hiss(at, { f: 1700 * p, q: 1, amp: .5 * k, decay: .006 });
    if (toe && b.random() < .3) {   // a board gives
      const f = b.range(420, 760) * p;
      for (let t = .03; t < .17; t += b.range(.006, .014)) b.ring(at + t, f * b.range(.98, 1.03), .007, .055 * k * Math.sin(Math.PI * (t - .03) / .14));
    }
  },
  metal(b, at, k, p, toe) {   // plate: a clang that hangs on
    b.hiss(at, { type: "lp", f: 200 * p, amp: 1.5 * k, decay: .016 });
    b.hiss(at, { f: 3400 * p, q: 1, amp: .8 * k, decay: .004 });
    const own = b.range(.92, 1.09) * p * (toe ? 1.06 : 1);
    for (const [f, d, a] of [[186, .09, .22], [412, .075, .17], [677, .11, .13], [1093, .055, .1], [1628, .07, .065], [2410, .035, .045]]) b.ring(at, f * own * b.range(.985, 1.015), d, a * k * (toe ? .55 : 1));
  },
  carpet(b, at, k, p, toe) {   // almost nothing but weight and cloth
    b.hiss(at, { type: "lp", f: 125 * p, amp: 2.4 * k * (toe ? .5 : 1), attack: .006, decay: .028 });
    b.hiss(at + .004, { f: 620 * p, q: .6, amp: .34 * k, attack: .012, decay: .03 });
    b.hiss(at + .012, { type: "hp", f: 3600 * p, amp: .05 * k, attack: .02, decay: .025 });
  },
  gravel(b, at, k, p, toe) {
    b.hiss(at, { type: "lp", f: 170 * p, amp: 1.3 * k, attack: .004, decay: .025 });
    b.grains(at, .12, toe ? 34 : 46, 900 * p, 5200 * p, 1.15 * k, .004);
    b.hiss(at, { f: 2200 * p, q: .5, amp: .25 * k, attack: .01, decay: .045 });
  },
  sand(b, at, k, p, toe) {
    b.hiss(at, { type: "lp", f: 120 * p, amp: 1.5 * k * (toe ? .5 : 1), attack: .01, decay: .03 });
    b.hiss(at, { f: 1500 * p, to: 900 * p, q: .5, amp: .55 * k, attack: .022, decay: .055 });
    b.grains(at + .01, .13, 26, 3000 * p, 8000 * p, .28 * k, .0018, 1.4);
  },
  grass(b, at, k, p, toe) {
    b.hiss(at, { type: "lp", f: 140 * p, amp: 1.5 * k * (toe ? .5 : 1), attack: .006, decay: .024 });
    b.hiss(at, { type: "hp", f: 2400 * p, amp: .2 * k, attack: .025, decay: .05 });
    b.grains(at + .005, .14, 18, 2200 * p, 7500 * p, .45 * k, .003, 1.2);       // stems going over
  },
  snow(b, at, k, p) {   // packing: a creak made of very many small breaks
    b.hiss(at, { type: "lp", f: 160 * p, amp: 1.3 * k, attack: .012, decay: .035 });
    for (let t = 0; t < .11; t += b.range(.0016, .0044)) b.hiss(at + t, { f: b.ratio(900, 2600) * p, q: 3.5, amp: .8 * k * Math.sin(Math.PI * (t + .012) / .134), attack: .0005, decay: .0025 });
    b.hiss(at, { f: 1100 * p, q: .7, amp: .22 * k, attack: .02, decay: .05 });
  },
  ice(b, at, k, p, toe) {
    b.hiss(at, { type: "lp", f: 170 * p, amp: 1.2 * k, decay: .016 });
    b.hiss(at, { type: "hp", f: 3800 * p, amp: .9 * k, attack: .0005, decay: .003 });
    b.ring(at, b.range(1900, 2300) * p, .014, .08 * k); b.ring(at, b.range(3700, 4300) * p, .009, .045 * k);
    if (toe && b.random() < .35) b.hiss(at + .015, { f: 1700 * p, to: 2500 * p, q: 7, amp: .42 * k, attack: .03, decay: .03 });
  },
};

/** How loud each take is at its peak. */
const LEVEL = {
  concrete: .52, boot: .5, stone: .52, tile: .56, wood: .56, metal: .6, carpet: .26, gravel: .46, sand: .3, grass: .32, snow: .38, ice: .46,
  water: .5, wade: .52, waterEntry: .58, waterPlunge: .86, waterExit: .34, waterHit: .6, waterPlop: .2,
};

function footstep(b, surface, zombie) {
  const floor = FLOORS[surface] || FLOORS.concrete, p = b.range(.9, 1.11) * (zombie ? .76 : 1), toe = b.range(.085, .13) * (zombie ? 1.35 : 1);
  floor(b, .004, 1, p, 0);
  floor(b, .004 + toe, b.range(.42, .66), p * b.range(.96, 1.06), 1);
  // Cloth and kit moving with the leg.
  b.hiss(toe * .5, { f: b.range(1900, 2900), q: .6, amp: .035, attack: .04, decay: .045 });
  if (zombie) {   // a foot that is dragged more than lifted
    b.hiss(toe + .03, { f: 700 * p, to: 420 * p, q: .8, amp: .3, attack: .05, decay: .07 });
    b.grains(toe + .04, .14, 8, 800, 2800, .22, .004);
  }
}

const WATER = {
  // Ankle deep: the slap of the sole, the water it throws, and that water coming back down.
  water(b) {
    b.hiss(.004, { f: b.range(1500, 2300), to: 900, q: .55, amp: 1.2, attack: .006, decay: .045 });
    b.hiss(.004, { type: "lp", f: 210, amp: 1.5, decay: .03 });
    b.bubbles(.015, .13, 16, 650, 2800, .18, .012);
    b.hiss(.09 + b.range(0, .04), { f: b.range(1000, 1700), q: .6, amp: .5, attack: .02, decay: .05 });
    b.bubbles(.1, .2, 9, 1400, 4800, .09, .007, 9);
    b.grains(.14, .2, 14, 2500, 7000, .22, .0025);
  },
  // Knee and over: no slap, a leg pushing through: a heavy swirl and big slow bubbles.
  wade(b) {
    b.hiss(.01, { type: "lp", f: 300, to: 620, q: 1.1, amp: 1.5, attack: .09, decay: .11 });
    b.hiss(.05, { f: b.range(650, 950), to: 420, q: .9, amp: .75, attack: .07, decay: .1 });
    b.bubbles(.04, .34, 22, 220, 1100, .2, .028, 4);
    b.bubbles(.1, .3, 10, 1200, 3200, .06, .01);
    b.hiss(.24, { f: 2100, q: .5, amp: .18, attack: .05, decay: .09 });
    b.grains(.27, .24, 10, 2200, 6000, .14, .0025);
  },
  // Stepping in from dry ground.
  waterEntry(b) {
    b.hiss(.004, { f: 1800, to: 700, q: .5, amp: 1.35, attack: .008, decay: .08 });
    b.hiss(.004, { type: "lp", f: 180, amp: 2, decay: .045 });
    b.bubble(.05, b.range(230, 330), .045, .32, 4);
    b.bubbles(.02, .3, 30, 500, 3000, .17, .016);
    b.hiss(.1, { type: "lp", f: 800, q: .7, amp: .6, attack: .06, decay: .12 });
    b.grains(.18, .4, 26, 2200, 7000, .24, .0025);
    b.bubbles(.22, .35, 8, 1300, 3600, .06, .008);
  },
  // Going in from a height: the smack, the hole it makes closing with a thump, a boil of bubbles, then rain.
  waterPlunge(b) {
    b.hiss(.002, { type: "lp", f: 5200, to: 1200, q: .6, amp: 1.5, attack: .004, decay: .075 });
    b.hiss(.002, { type: "lp", f: 95, q: 1.2, amp: 5, decay: .09 });
    b.hiss(.03, { f: 1100, to: 450, q: .45, amp: 1.15, attack: .05, decay: .2 });
    b.bubble(.11, b.range(95, 140), .09, .55, 3.5);
    b.bubble(.17, b.range(180, 260), .06, .3, 4);
    b.bubbles(.07, .75, 90, 260, 2600, .17, .022, 5);
    b.bubbles(.12, .6, 24, 2000, 4500, .06, .008);
    b.hiss(.3, { type: "hp", f: 2300, amp: .2, attack: .12, decay: .2 });
    b.grains(.34, .9, 80, 1800, 7000, .24, .0028);
    b.bubbles(.4, .8, 22, 900, 3000, .07, .011, 9);
  },
  // Climbing out: water running off, then single drops.
  waterExit(b) {
    b.hiss(.01, { f: 1700, to: 800, q: .5, amp: .7, attack: .06, decay: .18 });
    b.hiss(.03, { type: "hp", f: 3500, amp: .22, attack: .05, decay: .16 });
    b.bubbles(.02, .5, 16, 700, 2400, .12, .011);
    b.grains(.08, .8, 44, 2000, 6500, .3, .003);
    for (let k = 0; k < 6; k++) b.bubble(.25 + b.random() * .85, b.ratio(1100, 2600), .012, .16 * b.range(.4, 1), 11);
  },
  // A bullet going in: a crack, the gulp of the hole behind it, a fine spray.
  waterHit(b) {
    b.hiss(.001, { type: "hp", f: 1800, amp: 1.2, attack: .0006, decay: .006 });
    b.hiss(.002, { f: 900, q: .7, amp: 1.3, attack: .003, decay: .025 });
    b.bubble(.014, b.range(330, 620), .03, .6, 9);
    b.bubbles(.02, .12, 10, 700, 2600, .14, .01);
    b.hiss(.03, { type: "hp", f: 3200, amp: .26, attack: .025, decay: .055 });
    b.grains(.13, .24, 18, 2600, 7500, .24, .002);
  },
  // Something small dropping in: a spent case.
  waterPlop(b) {
    b.hiss(.001, { type: "hp", f: 3000, amp: .4, attack: .0005, decay: .002 });
    b.bubble(.008, b.range(1500, 2600), .016, .8, 10);
    if (b.random() < .5) b.bubble(.05, b.range(2400, 3600), .008, .25, 8);
  },
};

const SECONDS = { water: .46, wade: .68, waterEntry: .8, waterPlunge: 1.6, waterExit: 1.35, waterHit: .46, waterPlop: .14 };
export const isWaterSound = (kind) => Object.hasOwn(SECONDS, kind);
export const isFloor = (surface) => Object.hasOwn(FLOORS, surface);

/** One take of a footstep on `kind` (a floor, or "water" / "wade") or of a water sound, as samples at `rate`. */
export function renderFoley(kind, rate, { zombie = false, random = Math.random } = {}) {
  const water = WATER[kind], seconds = water ? SECONDS[kind] * (zombie ? 1.15 : 1) : zombie ? .52 : .36;
  const b = board(rate, seconds, random);
  if (water) water(b); else footstep(b, kind, zombie);
  const { out } = b;
  // The same peak for every take of a kind, the very low end taken off, and no click where it stops.
  let low = 0, peak = 1e-6;
  const cut = 1 - Math.exp(-TAU * 38 / rate);
  for (let i = 0; i < out.length; i++) { low += (out[i] - low) * cut; out[i] -= low; peak = Math.max(peak, Math.abs(out[i])); }
  const scale = (LEVEL[kind] ?? .5) / peak, fade = Math.floor(rate * .012);
  for (let i = 0; i < out.length; i++) out[i] *= scale * Math.min(1, (out.length - i) / fade);
  return out;
}
