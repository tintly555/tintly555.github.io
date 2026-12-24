const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const seedNoise = (seed, index) => {
  const value = Math.sin(seed * 127.1 + index * 311.7) * 43758.5453123;
  return value - Math.floor(value);
};

const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Value noise, 0..1, for ragged edges. */
function grain(seed, x, y) {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, q = (a, b) => seedNoise(seed, a * 57 + b * 131);
  return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v;
}

/**
 * Wet blood as RGBA pixels. `balls` [x, y, r], in 0..1 of the square, say where it lies; those that touch run together.
 * Thin toward the edge, where the picture shows through bright red, dried darker in a fine rim, thick and nearly black
 * in the middle, with a wet glint from above.
 */
export function wetPixels(size, balls, seed) {
  const field = new Float32Array(size * size), EDGE = .37;
  for (const [bx, by, br] of balls) {
    const reach = br * 1.6, x0 = Math.max(0, Math.floor((bx - reach) * size)), x1 = Math.min(size - 1, Math.ceil((bx + reach) * size));
    for (let y = Math.max(0, Math.floor((by - reach) * size)); y <= Math.min(size - 1, Math.ceil((by + reach) * size)); y++) {
      for (let x = x0; x <= x1; x++) {
        const d = ((x / size - bx) ** 2 + (y / size - by) ** 2) / (reach * reach);
        if (d < 1) field[y * size + x] += (1 - d) * (1 - d);
      }
    }
  }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (field[y * size + x] > 0) field[y * size + x] *= .86 + .28 * grain(seed, x * 22 / size, y * 22 / size);
  const out = new Uint8ClampedArray(size * size * 4), dome = (x, y) => Math.sqrt(clamp((field[clamp(y, 0, size - 1) * size + clamp(x, 0, size - 1)] - EDGE) / .55, 0, 1));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const f = field[y * size + x], cover = smooth(EDGE - .035, EDGE + .035, f);
    if (!cover) continue;
    const thick = smooth(EDGE + .06, EDGE + .85, f), rim = 1 - smooth(EDGE, EDGE + .14, f), mottle = .82 + .36 * grain(seed + 7, x * 9 / size, y * 9 / size);
    const gx = (dome(x + 2, y) - dome(x - 2, y)) * size / 26, gy = (dome(x, y + 2) - dome(x, y - 2)) * size / 26;
    const glint = Math.pow(Math.max(0, (gx * .45 + gy * .66 + .6) / Math.hypot(gx, gy, 1)), 34) * smooth(.02, .3, thick + .12);
    const at = (y * size + x) * 4;
    out[at] = ((146 - 100 * thick) * (1 - rim * .36)) * mottle + 175 * glint;
    out[at + 1] = (7 - 6 * thick) * mottle + 120 * glint;
    out[at + 2] = (11 - 8 * thick) * mottle + 112 * glint;
    out[at + 3] = 255 * cover * clamp(.5 + .46 * thick + .26 * rim + .3 * glint, 0, .97);
  }
  return out;
}

/** A thrown clot: a mass with fingers running out of it and small drops flung clear. */
export function blotBalls(seed) {
  let n = 0; const r = (a, b) => a + (b - a) * seedNoise(seed, n++), balls = [];
  // The mass: lumps of very different sizes, strung out unevenly.
  for (let i = 0; i < 16; i++) { const out = r(0, 1); balls.push([.5 + r(-.2, .17) * out, .5 + r(-.13, .13) * out, r(.028, .095) * (1 - out * .45)]); }
  // A few fingers, mostly the way it was going (+x), no two alike.
  for (let i = 0, k = 4 + Math.floor(r(0, 4)); i < k; i++) {
    const a = r(-1, 1) * (i < 3 ? .8 : 3.14), long = r(.04, .2), thick = r(.014, .032), bend = r(-.5, .5);
    for (let t = 0; t <= 1; t += .12) { const d = .09 + long * t, at = a + bend * t * t; balls.push([.5 + Math.cos(at) * d, .5 + Math.sin(at) * d, thick * (1 - .55 * t)]); }
    if (r(0, 1) < .5) balls.push([.5 + Math.cos(a + bend) * (.12 + long), .5 + Math.sin(a + bend) * (.12 + long), r(.012, .024)]);
  }
  for (let i = 0; i < 34; i++) { const a = r(-1, 1) * r(.4, 3.14), d = r(.17, .46); balls.push([.5 + Math.cos(a) * d, .5 + Math.sin(a) * d * .8, r(.004, .017)]); }
  return balls;
}

/** One drop that landed moving toward +x: an uneven head, a tail drawn out behind, sometimes a speck past it. */
export function dropBalls(seed) {
  let n = 0; const r = (a, b) => a + (b - a) * seedNoise(seed, n++), head = r(.1, .17), balls = [[.64, .5, head]];
  for (let i = 0; i < 4; i++) balls.push([.64 + r(-.11, .09), .5 + r(-.09, .09), head * r(.35, .75)]);
  const long = r(.08, .46), lean = r(-.08, .08);
  for (let t = .12; t <= 1; t += .09) balls.push([.64 - long * t, .5 + lean * t * t + r(-.012, .012), head * (.6 - .46 * t)]);
  for (let i = 0; i < 2; i++) if (r(0, 1) < .5) balls.push([r(.82, .92), .5 + r(-.16, .16), r(.016, .045)]);
  return balls;
}

/** A round bead, for the head of a run. */
const BEAD = [[.5, .5, .3], [.5, .57, .24]];

function sprite(size, balls, seed) {
  const image = document.createElement("canvas");
  image.width = image.height = size;
  const g = image.getContext("2d"), data = g.createImageData(size, size);
  data.data.set(wetPixels(size, balls, seed));
  g.putImageData(data, 0, 0);
  return image;
}

/**
 * Where a hit throws its blood on the glass of the eye. Positions are fractions of the width and height, sizes of the
 * shorter side: clots toward the side the blow came from, a spray thrown on from them toward the middle, runs under the
 * clots. The middle of the view is left clear.
 */
export function spatter(profile, angle, severe, blood, wide, random = Math.random) {
  const between = (a, b) => a + (b - a) * random(), count = ([lo, hi]) => Math.round(between(lo, hi));
  const short = Math.min(wide, 1), parts = [], drips = [], cos = Math.cos(angle), sin = Math.sin(angle);
  const inX = (v) => clamp(v, .03, .97), inY = (v) => clamp(v, .05, .93);
  const clearOf = (x, y) => Math.hypot((x - .5) * wide, y - .5) / short > .16;
  const blots = count(profile.blots);
  for (let k = 0; k < blots; k++) {
    const x = inX(.5 + cos * between(.32, .44) + between(-.1, .1)), y = inY(.5 + sin * between(.27, .4) + between(-.12, .12));
    const size = between(.17, .27) * profile.size * (.7 + severe * .3) * (k ? .66 : 1);
    parts.push({ blot: Math.floor(between(0, 5.999)), x, y, size, turn: angle + Math.PI + between(-.5, .5), long: between(1.05, 1.4), alpha: between(.86, 1), delay: k * between(.02, .08) });
    const runs = count(profile.drips);
    for (let q = 0; q < runs; q++) drips.push({ x: x + between(-.2, .2) * size / wide, y: y + between(.02, .2) * size, wide: between(.0045, .0095) * (.7 + severe * .4), long: between(.05, .2) * profile.drip, speed: between(.05, .15), delay: between(.05, .7), seed: between(0, 100), alpha: between(.8, 1) });
  }
  // The spray: fine, many near the clots and few far, each drawn out the way it flew.
  const n = count(profile.dots), from = parts.slice();
  for (let i = 0; i < n; i++) {
    const root = from[i % from.length], fly = angle + Math.PI + between(-1, 1) * profile.spread, far = Math.pow(random(), 1.7) * .42;
    const x = root.x + Math.cos(fly) * far / wide * short + between(-.05, .05), y = root.y + Math.sin(fly) * far * short + between(-.05, .05);
    if (x < 0 || x > 1 || y < 0 || y > 1 || !clearOf(x, y)) continue;
    parts.push({ drop: Math.floor(between(0, 7.999)), x, y, size: (.0055 + Math.pow(random(), 3.4) * .03) * profile.size, turn: fly + between(-.16, .16), alpha: between(.6, .97), delay: root.delay + far * .12 });
  }
  return { parts, drips };
}

/** Dust and soot: a ragged grey-brown puff, for blasts and falls. */
function dustPuff(seed) {
  const image = document.createElement("canvas");
  image.width = image.height = 64;
  const g = image.getContext("2d");
  for (let i = 0; i < 9; i++) {
    const a = seed * 1.7 + i * 2.1, r = 10 + (i % 3) * 5;
    const grad = g.createRadialGradient(32 + Math.cos(a) * 9, 32 + Math.sin(a) * 9, 0, 32 + Math.cos(a) * 9, 32 + Math.sin(a) * 9, r + 14);
    grad.addColorStop(0, "rgba(96,88,80,.85)");
    grad.addColorStop(1, "rgba(60,54,50,0)");
    g.fillStyle = grad;
    g.beginPath(); g.arc(32, 32, 30, 0, TAU); g.fill();
  }
  return image;
}

/** What each kind of harm leaves on the view. */
const KINDS = {
  claw:   { blots: [1, 2], dots: [70, 110], spread: .75, size: 1, drip: 1, drips: [1, 3], life: [2.8, 3.8], pulse: 1 },
  bullet: { blots: [1, 1], dots: [36, 58], spread: .45, size: .68, drip: .7, drips: [1, 2], life: [1.8, 2.6], pulse: .7 },
  hazard: { blots: [1, 1], dots: [28, 46], spread: 1.2, size: .72, drip: .8, drips: [1, 3], life: [2.2, 3], pulse: .6 },
  spine:  { blots: [1, 1], dots: [10, 20], spread: .5, size: .48, drip: .5, drips: [0, 1], life: [1.4, 2], pulse: .35 },
  blast:  { dust: [26, 38], pulse: 1.15, dark: .4, life: [1.6, 2.6] },
  fall:   { dust: [14, 22], pulse: .55, dark: .12, life: [1.2, 1.9] },
  fire:   { heat: 1, pulse: .3 },
  steam:  { heat: .55, pulse: .25 },
};

export function createImpactFx(root) {
  const canvas = root.querySelector("canvas");
  const vignette = root.querySelector(".impact-vignette");
  const g = canvas.getContext("2d");
  let sprites, dust, drops = [], splashes = [];
  /** The blood's pictures: a few thousand pixels of arithmetic each, made once, ahead of the first blow. */
  const paint = () => (sprites ||= {
    blots: [3, 11, 17, 23, 31, 41].map((seed) => sprite(192, blotBalls(seed), seed)),
    drops: [2, 5, 9, 14, 19, 27, 33, 44].map((seed) => sprite(56, dropBalls(seed), seed)),
    bead: sprite(40, BEAD, 6),
  });
  (window.requestIdleCallback || ((fn) => setTimeout(fn, 1500)))(paint);
  let pulse = 0, tired = 0, heat = 0, canvasDirty = false;

  function hit(damage, angle, blood, kind = "claw") {
    if (!(damage > 0)) return;
    const profile = KINDS[kind] || KINDS.hazard;
    const strength = Math.min(1, .44 + damage / 34);
    pulse = Math.min(1, pulse + profile.pulse * strength);
    if (profile.heat) heat = Math.min(1, heat + profile.heat * strength);
    vignette.style.setProperty("--impact-x", `${(50 + Math.cos(angle) * 42).toFixed(1)}%`);
    vignette.style.setProperty("--impact-y", `${(50 + Math.sin(angle) * 42).toFixed(1)}%`);
    if (!g) return;
    const severe = clamp(damage / 38, .16, 1);
    const between = ([lo, hi]) => lo + Math.round(Math.random() * (hi - lo));
    if (profile.dust) {
      dust ||= [1, 2, 3].map(dustPuff);
      const n = between(profile.dust);
      for (let i = 0; i < n; i++) {
        const a = angle + (Math.random() - .5) * 2.6;
        drops.push({
          x: .5 + Math.cos(a) * (.6 + Math.random() * .35) * .5, y: .5 + Math.sin(a) * (.6 + Math.random() * .35) * .48,
          size: .06 + Math.random() * .16 * (.6 + severe * .4), spin: Math.random() * TAU, long: 1, slide: -.02 - Math.random() * .03,
          age: 0, life: profile.life[0] + Math.random() * (profile.life[1] - profile.life[0]), alpha: .34 + Math.random() * .2,
          sprite: dust[i % dust.length], dust: true,
        });
      }
    }
    if (!blood || !profile.dots) return;

    paint();
    const thrown = spatter(profile, angle, severe, blood, Math.max(.2, root.clientWidth / Math.max(1, root.clientHeight)));
    splashes.push({
      parts: thrown.parts, drips: thrown.drips.map((d) => ({ ...d, path: [[0, 0]], run: 0 })),
      age: 0, life: profile.life[0] + Math.random() * (profile.life[1] - profile.life[0]), alpha: .72 + blood * .28,
    });
    if (splashes.length > 5) splashes.splice(0, splashes.length - 5);
  }

  return {
    hit,
    reset() {
      drops = []; splashes = [];
      pulse = tired = heat = 0;
      root.hidden = true;
      if (g && canvasDirty) g.clearRect(0, 0, canvas.width, canvas.height);
      canvasDirty = false;
    },
    update(dt, weak, health, usePost, blood) {
      pulse *= Math.exp(-dt * 2.7);
      heat *= Math.exp(-dt * 1.5);
      if (blood <= 0) splashes = [];
      else {
        splashes = splashes.filter((stain) => {
          stain.age += dt;
          for (const d of stain.drips) {
            // It hangs, breaks away, runs in fits and slows as what feeds it is used up.
            if (stain.age < d.delay || d.run >= d.long) continue;
            const left = 1 - d.run / d.long;
            d.run += dt * d.speed * (.25 + left) * clamp(.65 + Math.sin(stain.age * 6 + d.seed) * .55, .1, 1.2);
            const last = d.path[d.path.length - 1];
            if (d.run - last[1] > .006) d.path.push([last[0] + (grain(d.seed, d.run * 90, .5) - .5) * .0045, d.run]);
          }
          return stain.age < stain.life;
        });
      }
      tired += (weak - tired) * (1 - Math.exp(-dt * (weak > tired ? 6 : 3.4)));
      const red = clamp(pulse * 1.02 + health * .4, 0, .94);
      const dark = usePost ? 0 : tired * .82;
      const warm = clamp(heat, 0, .9);
      const hasDust = drops.length > 0;
      const hasBlood = splashes.length > 0;
      const visible = red + dark + warm > .006 || hasDust || hasBlood;
      if (root.hidden === visible) root.hidden = !visible;
      if (visible) {
        vignette.style.setProperty("--impact-red", red.toFixed(3));
        vignette.style.setProperty("--impact-dark", dark.toFixed(3));
        vignette.style.setProperty("--impact-heat", warm.toFixed(3));
      }
      if (!g || (!hasDust && !hasBlood && !canvasDirty)) return tired;
      if (!hasDust && !hasBlood) {
        g.clearRect(0, 0, canvas.width, canvas.height);
        drops = [];
        canvasDirty = false;
        return tired;
      }
      canvasDirty = true;
      const scale = Math.min(1, 1000 / Math.max(1, root.clientWidth));
      const w = Math.max(1, Math.round(root.clientWidth * scale));
      const h = Math.max(1, Math.round(root.clientHeight * scale));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w; canvas.height = h;
      }
      g.clearRect(0, 0, canvas.width, canvas.height);
      const ref = Math.min(w, h);

      for (const stain of splashes) {
        const fade = stain.alpha * clamp((stain.life - stain.age) / (stain.life * .4), 0, 1);
        for (const d of stain.drips) {
          if (d.path.length < 2) continue;
          const sx = d.x * w, sy = d.y * h, wide = d.wide * ref, n = d.path.length;
          // The trail it leaves is thinner than the drop and dries thin behind it; the light shows through.
          g.lineCap = "round";
          for (let k = 1; k < n; k++) {
            const thick = wide * (.3 + .6 * Math.pow(k / n, 1.5));
            g.globalAlpha = fade * d.alpha * (.42 + .3 * k / n);
            g.strokeStyle = "rgb(92,3,8)";
            g.lineWidth = thick;
            g.beginPath();
            g.moveTo(sx + d.path[k - 1][0] * ref, sy + d.path[k - 1][1] * ref);
            g.lineTo(sx + d.path[k][0] * ref, sy + d.path[k][1] * ref);
            g.stroke();
          }
          const [ex, ey] = d.path[n - 1], bead = wide * 2.5;
          g.globalAlpha = fade * d.alpha;
          g.drawImage(sprites.bead, sx + ex * ref - bead / 2, sy + ey * ref - bead * .45, bead, bead * 1.12);
        }
        for (const q of stain.parts) {
          if (stain.age < q.delay) continue;
          const landed = .8 + .2 * clamp((stain.age - q.delay) / .06, 0, 1), image = q.blot !== undefined ? sprites.blots[q.blot] : sprites.drops[q.drop];
          // A drop's picture is mostly air round it: drawn larger so that the drop itself is the size asked for.
          const size = ref * q.size * landed * (q.blot !== undefined ? 1.15 : 2.2);
          g.save();
          g.globalAlpha = fade * q.alpha;
          g.translate(q.x * w, q.y * h);
          g.rotate(q.turn);
          if (q.long) g.scale(q.long, 1 / Math.sqrt(q.long));
          g.drawImage(image, -size / 2, -size / 2, size, size);
          g.restore();
        }
      }
      g.globalAlpha = 1;

      drops = drops.filter(d => {
        d.age += dt;
        const fade = 1 - Math.pow(d.age / d.life, 2.5);
        const size = ref * d.size * (1 + d.age * .35);
        const drip = d.dust ? 0 : d.age * d.age * d.slide * (d.size > .045 ? 1 : .28);
        const y = (d.y + drip) * h;
        g.save();
        g.globalAlpha = d.alpha * fade;
        g.translate(d.x * w, y);
        g.rotate(d.spin + Math.min(.48, drip * 2));
        g.drawImage(d.sprite, -size * d.long / 2, -size / 2, size * d.long, size);
        g.restore();
        return d.age < d.life;
      });
      return tired;
    },
  };
}
