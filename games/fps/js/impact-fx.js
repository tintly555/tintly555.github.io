const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const seedNoise = (seed, index) => {
  const value = Math.sin(seed * 127.1 + index * 311.7) * 43758.5453123;
  return value - Math.floor(value);
};

/** A small wet bead with a tapered, gravity-pulled tail. */
function droplet(seed) {
  const image = document.createElement("canvas");
  image.width = image.height = 80;
  const g = image.getContext("2d");
  const shape = new Path2D();
  const wobble = Math.sin(seed * 1.31) * 3;
  shape.moveTo(40, 5);
  shape.bezierCurveTo(32 + wobble, 20, 13, 37, 15, 48);
  shape.bezierCurveTo(17, 69, 30, 76, 41, 74);
  shape.bezierCurveTo(56, 72, 68, 61, 66, 47);
  shape.bezierCurveTo(64, 35, 47, 17, 40, 5);
  shape.closePath();
  const body = g.createRadialGradient(31, 35, 1, 41, 44, 38);
  body.addColorStop(0, "rgba(222,48,56,.98)");
  body.addColorStop(.55, "rgba(123,8,20,.99)");
  body.addColorStop(1, "rgba(46,2,8,.99)");
  g.fillStyle = body;
  g.fill(shape);
  g.lineWidth = 1;
  g.strokeStyle = "rgba(35,1,6,.48)";
  g.stroke(shape);
  g.save();
  g.clip(shape);
  const shine = g.createRadialGradient(27, 29, 0, 27, 29, 17);
  shine.addColorStop(0, "rgba(255,170,158,.66)");
  shine.addColorStop(.45, "rgba(231,73,77,.28)");
  shine.addColorStop(1, "rgba(180,20,31,0)");
  g.fillStyle = shine;
  g.fillRect(0, 0, 80, 80);
  g.restore();
  return image;
}

/** Build a rounded, irregular liquid silhouette every frame; lobes vary with the impact seed. */
function splashPath(seed, age) {
  const shape = new Path2D();
  const spread = .16 + .84 * (1 - Math.exp(-age * 8.5));
  const ripple = .018 + .027 * Math.exp(-age * 1.1);
  const sag = .052 * clamp(age / 1.7, 0, 1);
  const baseRadius = .34 + seedNoise(seed, 0) * .09;
  const freqA = 1.35 + seedNoise(seed, 3) * .8;
  const freqB = 2.2 + seedNoise(seed, 4) * 1.1;
  const freqC = 4.1 + seedNoise(seed, 5) * 1.8;
  const lobes = Array.from({ length: 3 + Math.floor(seedNoise(seed, 1) * 4) }, (_, i) => ({
    angle: seedNoise(seed, 10 + i * 3) * TAU,
    width: .20 + seedNoise(seed, 11 + i * 3) * .20,
    reach: .045 + seedNoise(seed, 12 + i * 3) * .075,
  }));
  const points = [];
  const count = 56;
  for (let i = 0; i < count; i++) {
    const a = i / count * TAU;
    const broad = baseRadius + .052 * Math.sin(a * freqA + seed * .7)
      + .040 * Math.sin(a * freqB - seed * 1.3)
      + .024 * Math.cos(a * freqC + seed * .4);
    let roundedDrops = 0;
    for (const lobe of lobes) {
      const delta = Math.atan2(Math.sin(a - lobe.angle), Math.cos(a - lobe.angle));
      roundedDrops += lobe.reach * Math.exp(-.5 * (delta / lobe.width) ** 2);
    }
    const movingEdge = ripple * Math.sin(age * 10.5 + a * 3 + seed * 1.7)
      + .012 * Math.sin(age * 5.2 - a * 2 + seed * 2.3);
    const gravityPull = Math.max(0, Math.sin(a)) * sag;
    const r = (broad + roundedDrops + movingEdge + gravityPull) * spread;
    points.push({ x: Math.cos(a) * r, y: Math.sin(a) * r * (.78 + .06 * Math.sin(seed)) });
  }
  const last = points[points.length - 1], first = points[0];
  shape.moveTo((last.x + first.x) * .5, (last.y + first.y) * .5);
  for (let i = 0; i < points.length; i++) {
    const point = points[i], next = points[(i + 1) % points.length];
    shape.quadraticCurveTo(point.x, point.y, (point.x + next.x) * .5, (point.y + next.y) * .5);
  }
  shape.closePath();
  return shape;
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

/** Blood is a localized hit: one blooming splat, flying beads, then gravity-fed drips. */
const KINDS = {
  claw:   { count: [16, 24], flecks: [8, 14], spread: 1.05, size: .95, drip: 1, drips: [4, 7], life: [2.3, 3.3], pulse: 1 },
  bullet: { count: [7, 12], flecks: [4, 8], spread: .48, size: .62, drip: .62, drips: [2, 4], life: [1.4, 2.1], pulse: .7 },
  hazard: { count: [8, 14], flecks: [5, 10], spread: .78, size: .72, drip: .76, drips: [3, 5], life: [1.8, 2.6], pulse: .6 },
  spine:  { count: [3, 6], flecks: [2, 5], spread: .58, size: .5, drip: .5, drips: [1, 3], life: [1.2, 1.8], pulse: .35 },
  blast:  { count: [0, 0], dust: [26, 38], pulse: 1.15, dark: .4, life: [1.6, 2.6] },
  fall:   { count: [0, 0], dust: [14, 22], pulse: .55, dark: .12, life: [1.2, 1.9] },
  fire:   { count: [0, 0], heat: 1, pulse: .3 },
  steam:  { count: [0, 0], heat: .55, pulse: .25 },
};

export function createImpactFx(root) {
  const canvas = root.querySelector("canvas");
  const vignette = root.querySelector(".impact-vignette");
  const g = canvas.getContext("2d");
  let sprites, dust, drops = [], bloodDrops = [], splashes = [];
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
    if (!blood || !profile.count) return;

    sprites ||= [1, 4, 6, 8, 12].map(droplet);
    const x = clamp(.5 + Math.cos(angle) * (.30 + Math.random() * .06), .13, .87);
    const y = clamp(.5 + Math.sin(angle) * (.24 + Math.random() * .05), .16, .66);
    const life = 3.15 + Math.random() * .85;
    const dripCount = between(profile.drips);
    const stain = {
      x, y,
      size: (.27 + severe * .12) * profile.size * (.76 + blood * .24),
      spin: angle + (Math.random() - .5) * .9,
      seed: Math.random() * TAU,
      squashX: .90 + Math.random() * .22,
      squashY: .84 + Math.random() * .20,
      age: 0,
      life,
      alpha: .82 + blood * .16,
      flecks: Array.from({ length: between(profile.flecks || [0, 0]) }, () => {
        const a = Math.random() * TAU;
        // Keep the smaller lobes overlapping the main pool so they read as one rounded
        // liquid silhouette. Airborne drops remain separate until they fall away.
        const distance = .20 + Math.random() * .20;
        return {
          x: Math.cos(a) * distance,
          y: Math.sin(a) * distance * .84,
          size: .16 + Math.pow(Math.random(), 1.2) * .13,
          spin: (Math.random() - .5) * TAU,
          seed: Math.random() * TAU,
          delay: .06 + Math.random() * .42,
          life: 1.15 + Math.random() * 1.35,
          alpha: .52 + Math.random() * .42,
          squashX: .74 + Math.random() * .56,
          squashY: .78 + Math.random() * .46,
        };
      }),
      drips: Array.from({ length: dripCount }, () => ({
        offsetX: (Math.random() - .5) * .64,
        offsetY: .20 + Math.random() * .13,
        length: (.105 + Math.random() * .09) * profile.drip * (.72 + severe * .28),
        extra: .09 + Math.random() * .11,
        delay: .10 + Math.random() * .40,
        grow: .32 + Math.random() * .50,
        flow: .05 + Math.random() * .07,
        detach: 1.45 + Math.random() * 1.45,
        curve: (Math.random() - .5) * .09,
        width: .006 + Math.random() * .010,
        alpha: .78 + Math.random() * .22,
        detached: false,
      })),
    };
    splashes.push(stain);
    if (splashes.length > 8) splashes.splice(0, splashes.length - 8);

    const count = between(profile.count);
    for (let i = 0; i < count; i++) {
      const a = (Math.random() - .5) * TAU;
      const speed = (.09 + Math.random() * .25) * (.76 + severe * .44) * profile.size;
      bloodDrops.push({
        x, y,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        gravity: .24 + Math.random() * .34,
        size: (.011 + Math.pow(Math.random(), 1.45) * .027) * (.68 + severe * .32) * profile.size,
        age: 0,
        life: .85 + Math.random() * 1.25,
        alpha: .78 + blood * .2,
        sprite: sprites[i % sprites.length],
      });
    }
    if (bloodDrops.length > 120) bloodDrops.splice(0, bloodDrops.length - 120);
  }

  return {
    hit,
    reset() {
      drops = []; bloodDrops = []; splashes = [];
      pulse = tired = heat = 0;
      root.hidden = true;
      if (g && canvasDirty) g.clearRect(0, 0, canvas.width, canvas.height);
      canvasDirty = false;
    },
    update(dt, weak, health, usePost, blood) {
      pulse *= Math.exp(-dt * 2.7);
      heat *= Math.exp(-dt * 1.5);
      if (blood <= 0) { bloodDrops = []; splashes = []; }
      else {
        const ref = Math.max(1, Math.min(root.clientWidth, root.clientHeight));
        const width = Math.max(1, root.clientWidth);
        const height = Math.max(1, root.clientHeight);
        splashes = splashes.filter((s) => {
          s.age += dt;
          for (const drip of s.drips) {
            const elapsed = s.age - drip.delay;
            if (drip.detached || elapsed < drip.detach) continue;
            const moving = Math.min(elapsed, drip.detach);
            const grown = drip.length * clamp(moving / drip.grow, 0, 1)
              + Math.min(drip.extra, Math.max(0, moving - drip.grow) * drip.flow);
            bloodDrops.push({
              x: s.x + drip.offsetX * s.size * ref / width,
              y: s.y + (drip.offsetY * s.size + grown) * ref / height,
              vx: (Math.random() - .5) * .035,
              vy: .025 + Math.random() * .04,
              gravity: .38 + Math.random() * .34,
              size: .009 + Math.random() * .008,
              age: 0,
              life: 1.05 + Math.random() * .8,
              alpha: s.alpha * (.78 + Math.random() * .18),
              sprite: sprites[Math.floor(Math.random() * sprites.length)],
            });
            drip.detached = true;
          }
          return s.age < s.life;
        });
        bloodDrops = bloodDrops.filter((d) => {
          d.age += dt;
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          d.vy += d.gravity * dt;
          d.vx *= Math.exp(-dt * .72);
          return d.age < d.life && d.x > -.1 && d.x < 1.1 && d.y < 1.15;
        });
      }
      tired += (weak - tired) * (1 - Math.exp(-dt * (weak > tired ? 6 : 3.4)));
      const red = clamp(pulse * 1.02 + health * .4, 0, .94);
      const dark = usePost ? 0 : tired * .82;
      const warm = clamp(heat, 0, .9);
      const hasDust = drops.length > 0;
      const hasBlood = bloodDrops.length > 0 || splashes.length > 0;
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
        const fade = stain.age < stain.life * .82
          ? 1
          : clamp((stain.life - stain.age) / (stain.life * .18), 0, 1);
        const settle = Math.sin(stain.age * 4.8 + stain.seed) * .013 * Math.exp(-stain.age * .75);
        const size = ref * stain.size * (1 + settle);
        const x = stain.x * w, y = stain.y * h;
        g.save();
        g.globalAlpha = stain.alpha * fade;
        g.translate(x, y);
        g.rotate(stain.spin);
        g.scale(size * stain.squashX, size * stain.squashY);
        const shape = splashPath(stain.seed, stain.age);
  const body = g.createRadialGradient(-.12, -.14, .02, 0, 0, .62);
        body.addColorStop(0, "rgba(154,12,24,.99)");
        body.addColorStop(.42, "rgba(104,5,14,.99)");
        body.addColorStop(.82, "rgba(57,2,8,.99)");
        body.addColorStop(1, "rgba(31,1,5,.99)");
        g.fillStyle = body;
        g.fill(shape);
        g.lineWidth = .009;
        g.strokeStyle = "rgba(35,1,6,.26)";
        g.stroke(shape);
        const sheen = g.createRadialGradient(-.13 + Math.sin(stain.age * 2.4 + stain.seed) * .035,
          -.17 + Math.cos(stain.age * 2.1 + stain.seed) * .03, .005, -.11, -.14, .29);
        sheen.addColorStop(0, `rgba(255,125,129,${.26 + .08 * Math.sin(stain.age * 3 + stain.seed)})`);
        sheen.addColorStop(.48, "rgba(196,36,46,.14)");
        sheen.addColorStop(1, "rgba(190,26,38,0)");
        g.fillStyle = sheen;
        g.fill(shape);

        for (const fleck of stain.flecks) {
          const elapsed = stain.age - fleck.delay;
          if (elapsed <= 0 || elapsed >= fleck.life) continue;
          const bloom = .50 + .50 * (1 - Math.exp(-elapsed * 11));
          const fleckFade = clamp((fleck.life - elapsed) / .55, 0, 1);
          const fleckSize = fleck.size * bloom;
          const fleckShape = splashPath(fleck.seed, elapsed);
          g.save();
          g.globalAlpha = stain.alpha * fleck.alpha * fleckFade;
          g.translate(fleck.x, fleck.y);
          g.rotate(fleck.spin + Math.sin(elapsed * 3 + fleck.seed) * .035);
          g.scale(fleckSize * fleck.squashX, fleckSize * fleck.squashY);
          const fleckBody = g.createRadialGradient(-.12, -.14, .02, 0, 0, .62);
          fleckBody.addColorStop(0, "rgba(128,8,19,.99)");
          fleckBody.addColorStop(.7, "rgba(60,2,9,.99)");
          fleckBody.addColorStop(1, "rgba(31,1,5,.99)");
          g.fillStyle = fleckBody;
          g.fill(fleckShape);
          g.restore();
        }
        g.restore();

        for (const drip of stain.drips) {
          const elapsed = stain.age - drip.delay;
          if (elapsed <= 0) continue;
          const moving = Math.min(elapsed, drip.detach);
          const grow = clamp(moving / drip.grow, 0, 1);
          const extension = Math.min(drip.extra, Math.max(0, moving - drip.grow) * drip.flow);
          const length = (drip.length * grow + extension) * ref;
          if (length <= 1) continue;
          const sx = x + drip.offsetX * size * stain.squashX;
          const sy = y + drip.offsetY * size * stain.squashY;
          const curve = drip.curve * ref * Math.min(1, grow + .2);
          const sway = Math.sin(stain.age * 2.8 + stain.seed + drip.offsetX * 8) * Math.min(2.5, length * .015);
          const ex = sx + curve * grow + sway;
          const ey = sy + length;
          const width = Math.max(1, drip.width * ref * (1 + .10 * Math.sin(stain.age * 4 + drip.offsetX * 11)));
          g.save();
          g.globalAlpha = stain.alpha * fade * drip.alpha;
          g.lineCap = "round";
          g.lineJoin = "round";
          g.strokeStyle = "rgba(48,2,9,.98)";
          g.lineWidth = width;
          g.beginPath();
          g.moveTo(sx, sy);
          g.quadraticCurveTo(sx + curve * .58, sy + length * .55, ex, ey);
          g.stroke();
          g.strokeStyle = "rgba(204,42,50,.74)";
          g.lineWidth = Math.max(.7, width * .28);
          g.beginPath();
          g.moveTo(sx - width * .12, sy);
          g.quadraticCurveTo(sx + curve * .48, sy + length * .52, ex - width * .18, ey - width * .6);
          g.stroke();
          g.fillStyle = "rgba(72,3,12,.98)";
          g.beginPath();
          g.ellipse(ex, ey, width * (.54 + .08 * Math.sin(stain.age * 3 + drip.offsetX)), width * .92, 0, 0, TAU);
          g.fill();
          g.restore();
        }
      }

      bloodDrops = bloodDrops.filter((d) => {
        const fade = 1 - Math.pow(d.age / d.life, 1.8);
        const size = ref * d.size;
        const px = d.x * w, py = d.y * h;
        const vx = d.vx * w, vy = d.vy * h;
        const speed = Math.hypot(vx, vy) || 1;
        const tail = clamp(speed * .10, size * .45, size * 2.5);
        g.save();
        g.globalAlpha = d.alpha * fade;
        g.strokeStyle = "rgba(66,3,13,.72)";
        g.lineWidth = Math.max(.8, size * .24);
        g.lineCap = "round";
        g.beginPath();
        g.moveTo(px - vx / speed * tail, py - vy / speed * tail);
        g.lineTo(px, py);
        g.stroke();
        g.translate(px, py);
        g.rotate(Math.atan2(vy, vx) + Math.PI / 2);
        g.drawImage(d.sprite, -size * .48, -size * .74, size * .96, size * 1.48);
        g.restore();
        return fade > .015;
      });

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
