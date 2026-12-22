/*
 * Plants for the outdoor maps, built the way real-time foliage is built in games, from scratch:
 *
 *   atlas      one 2048² leaf atlas drawn leaf by leaf (twig clusters of small leaves, tropical
 *              leaves, compound leaflets, fern fronds, palm leaflets, needles, grass, a big
 *              understory leaf, and a dense canopy chunk for distant trees), with a normal map
 *              derived from a height pass drawn alongside it
 *   bark       tileable bark (fissured, smooth tropical, ringed palm) with normal maps
 *   trees      grown as branches, not cones: a trunk that flares into roots, limbs that fork and
 *              curve toward the light inside a crown envelope, and leaf cards hung off the twig ends,
 *              most of them in the outer shell of the crown where real leaves are. Leaf normals are
 *              bent toward the crown's outside, so a crown shades like a soft volume; cards deep in
 *              the crown and underneath are darker (baked occlusion); leaves glow when the sun is
 *              behind them; alpha keeps its coverage into the distance (no thinning to sticks)
 *   batching   every tree, bush and fern of a map is an instance in two BatchedMeshes (leaves and
 *              bark), so a forest is a few draw calls. Each species has several variants, each with a
 *              single silhouette at every viewing distance
 *   grass      crossed cards in 16 m tiles over the terrain, thinning with density from the map,
 *              shrinking smoothly into the ground with distance, parted by the player
 *   wind       whole plants sway by height, leaves and fronds flutter at the tips, in travelling gusts
 */
import { rngFor, fbm } from "./gauntlet-surfaces.js?v=20261221-yard-v2";

const TAU = Math.PI * 2;
const ATLAS = 2048, CELLS = 3;
/** Atlas cells (column, row from the top). */
export const CELL = { twig: [0, 0], tropic: [1, 0], compound: [2, 0], fern: [0, 1], palm: [1, 1], grass: [2, 1], bigleaf: [0, 2], needle: [1, 2], chunk: [2, 2] };
const rectOf = ([c, r]) => { const s = 1 / CELLS; return [c * s, 1 - (r + 1) * s, (c + 1) * s, 1 - r * s]; };

const cache = { atlas: null, bark: new Map() };

// ────────────────────────────────────────────────────────────────────────────────────
// Leaf atlas
// ────────────────────────────────────────────────────────────────────────────────────
function leafAtlas(THREE) {
  if (cache.atlas) return cache.atlas;
  const S = ATLAS, C = S / CELLS;
  const mk = () => { const c = document.createElement("canvas"); c.width = c.height = S; return [c, c.getContext("2d", { willReadFrequently: true })]; };
  const [cc, g] = mk(), [hc, h] = mk();
  g.clearRect(0, 0, S, S);
  h.fillStyle = "#000"; h.fillRect(0, 0, S, S);
  const hsl = (H, Sa, L, a = 1) => `hsla(${H.toFixed(1)},${Sa.toFixed(1)}%,${L.toFixed(1)}%,${a})`;
  const grey = (v) => { const q = Math.max(0, Math.min(255, v * 255)) | 0; return `rgb(${q},${q},${q})`; };

  /**
   * One leaf blade from (x, y), pointing `ang`, `len` long and `wid` wide at its widest. Drawn as two halves
   * folded along the midrib (one catches more light), with a pale midrib and faint side veins; `dark` is the
   * depth shading (0 on top of the cluster, up to ~0.4 underneath).
   */
  function blade(x, y, ang, len, wid, { hue = 100, sat = 42, lit = 30, dark = 0, serr = 0, tipPow = 0.85, gloss = 0, round = 1 } = {}, rnd) {
    const N = 14, L = [], R = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      let w = Math.pow(Math.sin(Math.PI * Math.pow(t, tipPow)), round) * wid;
      if (serr && i > 0 && i < N) w *= 1 - serr * (i % 2);
      L.push([t * len, -w]); R.push([t * len, w * (0.9 + rnd() * 0.15)]);
    }
    const shade = 1 - dark;
    const half = (pts, lightK) => {
      g.beginPath(); g.moveTo(0, 0);
      for (const [px, py] of pts) g.lineTo(px, py);
      g.closePath();
      const gr = g.createLinearGradient(0, 0, len, 0);
      gr.addColorStop(0, hsl(hue + 4, sat - 4, lit * 0.78 * shade * lightK));
      gr.addColorStop(0.45, hsl(hue, sat, lit * shade * lightK));
      gr.addColorStop(1, hsl(hue - 3, sat + 2, lit * 1.06 * shade * lightK));
      g.fillStyle = gr; g.fill();
    };
    g.save(); g.translate(x, y); g.rotate(ang);
    const flip = rnd() < 0.5 ? 1 : -1;
    half(L, flip > 0 ? 1.12 : 0.86); half(R, flip > 0 ? 0.86 : 1.12);
    if (gloss) {   // a soft highlight band along one half
      const gr = g.createLinearGradient(0, -wid, 0, wid);
      gr.addColorStop(0, "rgba(255,255,240,0)"); gr.addColorStop(flip > 0 ? 0.3 : 0.7, `rgba(235,245,215,${gloss * shade})`); gr.addColorStop(1, "rgba(255,255,240,0)");
      g.globalCompositeOperation = "source-atop"; g.fillStyle = gr; g.fillRect(0, -wid, len, wid * 2); g.globalCompositeOperation = "source-over";
    }
    g.strokeStyle = hsl(hue - 18, sat * 0.8, Math.min(70, lit * 1.5) * shade, 0.75); g.lineWidth = Math.max(0.8, wid * 0.09);
    g.beginPath(); g.moveTo(0, 0); g.lineTo(len * 0.96, 0); g.stroke();
    g.strokeStyle = hsl(hue - 10, sat * 0.7, lit * 1.25 * shade, 0.25); g.lineWidth = Math.max(0.5, wid * 0.035);
    for (let k = 1; k < 7; k++) {
      const t = k / 7.5, px = t * len, w = Math.sin(Math.PI * Math.pow(t, tipPow)) * wid * 0.85;
      g.beginPath(); g.moveTo(px, 0); g.quadraticCurveTo(px + w * 0.4, -w * 0.5, px + w * 0.7, -w * 0.9); g.stroke();
      g.beginPath(); g.moveTo(px, 0); g.quadraticCurveTo(px + w * 0.4, w * 0.5, px + w * 0.7, w * 0.9); g.stroke();
    }
    g.restore();
    // Height: a domed blade with a groove at the midrib.
    h.save(); h.translate(x, y); h.rotate(ang);
    for (const pts of [L, R]) {
      h.beginPath(); h.moveTo(0, 0); for (const [px, py] of pts) h.lineTo(px, py); h.closePath();
      const gr = h.createLinearGradient(0, -wid, 0, wid);
      gr.addColorStop(0, grey(0.3)); gr.addColorStop(0.35, grey(0.75)); gr.addColorStop(0.5, grey(0.5)); gr.addColorStop(0.65, grey(0.75)); gr.addColorStop(1, grey(0.3));
      h.fillStyle = gr; h.fill();
    }
    h.restore();
  }
  function stem(pts, w, color, hv = 0.6) {
    g.strokeStyle = color; g.lineWidth = w; g.lineCap = "round"; g.lineJoin = "round";
    g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
    h.strokeStyle = grey(hv); h.lineWidth = w; h.lineCap = "round";
    h.beginPath(); pts.forEach(([x, y], i) => (i ? h.lineTo(x, y) : h.moveTo(x, y))); h.stroke();
  }
  const cellClip = ([c, r], draw) => {
    const x0 = Math.round(c * C), y0 = Math.round(r * C), w = Math.round((c + 1) * C) - x0, hh = Math.round((r + 1) * C) - y0;
    for (const ctx of [g, h]) { ctx.save(); ctx.beginPath(); ctx.rect(x0 + 6, y0 + 6, w - 12, hh - 12); ctx.clip(); ctx.translate(x0, y0); }
    draw(w, hh);
    g.restore(); h.restore();
  };
  /**
   * A branchlet: a main stem up the card with side twigs, every twig carrying alternate leaves. Leaves drawn
   * first (deeper) are darker. `spread` widens the cluster.
   */
  function twigCluster(seed, { hue, sat, lit, leafLen, leafWid, twigs = 7, perTwig = 7, spread = 1, serr = 0, gloss = 0, tipPow = 0.85, round = 1, stemCol = "rgb(92,70,48)" }) {
    return (W, H) => {
      const rnd = rngFor(seed), leaves = [];
      const base = [W / 2, H - 10], top = [W / 2 + (rnd() - 0.5) * W * 0.1, Math.max(H * 0.12, leafLen + 16)];
      const main = []; for (let i = 0; i <= 10; i++) { const t = i / 10; main.push([base[0] + (top[0] - base[0]) * t + Math.sin(t * 3 + seed) * W * 0.025, base[1] + (top[1] - base[1]) * t]); }
      const twigLines = [main];
      for (let k = 0; k < twigs; k++) {
        const t = 0.18 + k / twigs * 0.74, side = k % 2 ? 1 : -1;
        const i = Math.floor(t * 10), p = main[i];
        const ang = -Math.PI / 2 + side * (0.55 + rnd() * 0.45) * spread;
        const len = Math.min(W * (0.42 - t * 0.22) * (0.85 + rnd() * 0.3) * spread, (W / 2 - 34) / Math.abs(Math.cos(ang - side * 0.25)), (p[1] - 30) / Math.max(0.2, -Math.sin(ang)));
        const tw = []; for (let s = 0; s <= 6; s++) { const u = s / 6; tw.push([p[0] + Math.cos(ang - side * u * 0.25) * len * u, p[1] + Math.sin(ang - side * u * 0.25) * len * u]); }
        twigLines.push(tw);
        for (let l = 0; l < perTwig; l++) {
          const u = 0.15 + l / perTwig * 0.85, q = tw[Math.min(6, Math.round(u * 6))], s2 = l % 2 ? 1 : -1;
          leaves.push({ x: q[0], y: q[1], a: ang + s2 * (0.7 + rnd() * 0.5), len: leafLen * (0.75 + rnd() * 0.4) * (1 - u * 0.2), depth: rnd() });
        }
        leaves.push({ x: tw[6][0], y: tw[6][1], a: ang, len: leafLen * (0.8 + rnd() * 0.3), depth: rnd() });
      }
      for (let l = 0; l < 5; l++) { const q = main[6 + Math.min(4, l)]; leaves.push({ x: q[0], y: q[1], a: -Math.PI / 2 + (rnd() - 0.5) * 1.6, len: leafLen * (0.8 + rnd() * 0.3), depth: rnd() }); }
      leaves.push({ x: top[0], y: top[1], a: -Math.PI / 2, len: leafLen, depth: 1 });
      // A leaf that would run off its cell is turned inward and made a little smaller: cut there, it ended in a
      // straight edge.
      const inside = (x, y) => x > 12 && x < W - 12 && y > 12 && y < H - 8;
      for (const L of leaves) for (let k = 0; k < 24; k++) {
        const cx = Math.cos(L.a), cy = Math.sin(L.a), w = L.len * leafWid, at = (u, v) => inside(L.x + cx * L.len * u - cy * w * v, L.y + cy * L.len * u + cx * w * v);
        if (at(1, 0) && at(0.5, 1) && at(0.5, -1)) break;
        const home = Math.atan2(H * 0.5 - L.y, W / 2 - L.x), turn = Math.atan2(Math.sin(home - L.a), Math.cos(home - L.a));
        L.a += Math.max(-0.12, Math.min(0.12, turn)); L.len *= 0.97;
      }
      for (const tw of twigLines) stem(tw, tw === main ? W * 0.012 : W * 0.006, stemCol, 0.55);
      leaves.sort((a, b) => a.depth - b.depth);
      for (const L of leaves) {
        blade(L.x, L.y, L.a, L.len, L.len * leafWid, { hue: hue + (rnd() - 0.5) * 10, sat: sat + (rnd() - 0.5) * 8, lit: lit * (0.86 + rnd() * 0.26), dark: (1 - L.depth) * 0.42, serr, gloss, tipPow, round }, rnd);
      }
    };
  }

  cellClip(CELL.twig, twigCluster(11, { hue: 96, sat: 44, lit: 30, leafLen: 74, leafWid: 0.34, twigs: 8, perTwig: 8, serr: 0.06 }));
  cellClip(CELL.tropic, twigCluster(23, { hue: 104, sat: 50, lit: 27, leafLen: 128, leafWid: 0.3, twigs: 6, perTwig: 5, gloss: 0.35, tipPow: 0.75, spread: 1.1 }));
  // Compound leaves: twigs of paired tiny leaflets (acacia, mesquite, tamarind).
  cellClip(CELL.compound, (W, H) => {
    const rnd = rngFor(37);
    const base = [W / 2, H - 10];
    for (let k = 0; k < 9; k++) {
      const ang = -Math.PI / 2 + (k - 4) * 0.28 + (rnd() - 0.5) * 0.2, len = H * (0.55 + rnd() * 0.35);
      const pts = []; for (let s = 0; s <= 12; s++) { const u = s / 12; pts.push([base[0] + Math.cos(ang + u * (rnd() - 0.5) * 0.2) * len * u, base[1] + Math.sin(ang) * len * u + u * u * 30]); }
      stem(pts, 3, "rgb(84,72,48)", 0.5);
      for (let s = 2; s <= 12; s++) {
        const p = pts[s], a2 = Math.atan2(pts[s][1] - pts[s - 1][1], pts[s][0] - pts[s - 1][0]);
        for (const side of [-1, 1]) blade(p[0], p[1], a2 + side * (1.1 + rnd() * 0.2), 22 + rnd() * 8, 6, { hue: 88 + rnd() * 14, sat: 38, lit: 32 * (0.85 + rnd() * 0.3), dark: rnd() * 0.3 }, rnd);
      }
    }
  });
  // Fern frond: a rachis with paired pinnae, each a small frond of its own (a midrib with lobed pinnules), long in
  // the lower third and shorter toward the tip, with daylight between them.
  cellClip(CELL.fern, (W, H) => {
    const rnd = rngFor(41), PAIRS = 24;
    const spine = (t) => [W / 2 + Math.sin(t * 2.4) * W * 0.02, H - 6 - t * (H - 16)];
    const pts = []; for (let i = 0; i <= 30; i++) pts.push(spine(i / 30));
    stem(pts, 6, "rgb(104,98,52)", 0.35);
    const pitch = (H - 16) * 0.9 / PAIRS;
    for (let k = 0; k <= PAIRS; k++) {
      const t = 0.09 + 0.9 * k / PAIRS, u = k / PAIRS;
      const reach = W * 0.47 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.2 + u * 0.8)), 0.85) * (1 - u * 0.25) + 5;
      for (const s of [-1, 1]) {
        const [x, y] = spine(Math.min(1, t + (s > 0 ? 0.006 : 0))), len = reach * (0.92 + rnd() * 0.14), shade = 0.86 + rnd() * 0.28;
        const a0 = -Math.PI / 2 + s * (1.34 - u * 0.62), n = Math.max(3, Math.round(len / 13)), mid = [];
        for (let i = 0; i <= n; i++) {
          const v = i / n;                                   // the pinna sweeps up toward the frond's tip
          mid.push([x + Math.cos(a0) * len * v + 0, y + Math.sin(a0) * len * v - v * v * len * 0.12]);
        }
        stem(mid, 2.2, "rgb(96,108,48)", 0.3);
        for (let i = 0; i < n; i++) {
          const v = i / n, [px, py] = mid[i], ang = Math.atan2(mid[i + 1][1] - py, mid[i + 1][0] - px);
          const l = pitch * 0.62 * Math.pow(1 - v, 0.6) + 3.5, w = Math.min(len / n * 0.52, l * 0.42);
          const look = { hue: 88 + u * 12 + rnd() * 8, sat: 46, lit: (27 + u * 9 + v * 4) * shade, dark: (1 - v) * 0.22 };
          blade(px, py, ang + s * 1.12, l, w, look, rnd);
          blade(px, py, ang - s * 1.12, l * 0.92, w, { ...look, lit: look.lit * 0.9 }, rnd);
        }
        blade(mid[n][0], mid[n][1], a0 - s * 0.1, 7, 2.4, { hue: 96, sat: 46, lit: 34 * shade, dark: 0 }, rnd);
      }
    }
  });
  // Palm leaflets: a stiff rachis with long, narrow leaflets drooping to both sides.
  cellClip(CELL.palm, (W, H) => {
    const rnd = rngFor(53);
    const pts = []; for (let i = 0; i <= 20; i++) { const t = i / 20; pts.push([W / 2 + Math.sin(t * 2) * 6, H - 6 - t * (H - 20)]); }
    stem(pts, 7, "rgb(120,118,60)", 0.65);
    for (let k = 1; k < 44; k++) {
      const t = k / 44, p = pts[Math.round(t * 20)], len = W * 0.47 * Math.sin(Math.PI * Math.min(1, 0.15 + t * 0.92)) + 10;
      for (const s of [-1, 1]) {
        if (rnd() < 0.08) continue;   // torn gaps
        blade(p[0], p[1], -Math.PI / 2 + s * (1.05 + rnd() * 0.25 - t * 0.35), len, 7 + rnd() * 2, { hue: 86 + rnd() * 10, sat: 46, lit: 31 * (0.85 + rnd() * 0.25), dark: rnd() * 0.25, tipPow: 0.55, gloss: 0.25 }, rnd);
      }
    }
  });
  // Grass: a fan of blades of different heights, some bent over, a few seed heads.
  cellClip(CELL.grass, (W, H) => {
    const rnd = rngFor(61);
    for (let b = 0; b < 70; b++) {
      const x = W / 2 + (rnd() - 0.5) * W * 0.86, len = H * (0.35 + rnd() * 0.6), lean = (rnd() - 0.5) * W * 0.35, bw = 4 + rnd() * 4;
      const hue = 76 + rnd() * 26, dry = rnd() < 0.12;
      const ex = x + lean, ey = H - 8 - len, mx = x + lean * 0.2, my = H - 8 - len * 0.6;
      const gr = g.createLinearGradient(x, H, ex, ey);
      gr.addColorStop(0, hsl(hue - 6, 40, 13)); gr.addColorStop(0.5, hsl(hue, dry ? 30 : 46, dry ? 40 : 28)); gr.addColorStop(1, hsl(hue + 8, dry ? 34 : 44, dry ? 58 : 40));
      g.fillStyle = gr;
      g.beginPath(); g.moveTo(x - bw, H - 6); g.quadraticCurveTo(mx - bw * 0.5, my, ex, ey); g.quadraticCurveTo(mx + bw * 0.5, my, x + bw, H - 6); g.fill();
      h.fillStyle = grey(0.4 + len / H * 0.5);
      h.beginPath(); h.moveTo(x - bw, H - 6); h.quadraticCurveTo(mx - bw * 0.5, my, ex, ey); h.quadraticCurveTo(mx + bw * 0.5, my, x + bw, H - 6); h.fill();
      if (rnd() < 0.08) for (let s = 0; s < 9; s++) blade(ex + (rnd() - 0.5) * 6, ey + s * 6, -Math.PI / 2 + (rnd() - 0.5), 12, 3, { hue: 48, sat: 30, lit: 50 }, rnd);
    }
  });
  // A big understory leaf (banana / elephant ear), split by the wind.
  cellClip(CELL.bigleaf, (W, H) => {
    const rnd = rngFor(71);
    stem([[W / 2, H - 6], [W / 2, H * 0.74]], 10, "rgb(80,110,46)", 0.6);
    const len = H * 0.7, wid = W * 0.34, cx = W / 2, cy = H * 0.76;
    blade(cx, cy, -Math.PI / 2, len, wid, { hue: 102, sat: 52, lit: 28, gloss: 0.3, tipPow: 0.7, round: 0.8 }, rnd);
    // A real broad leaf up close: dozens of fine parallel veins running out from the midrib toward the tip,
    // soft mottling, a paler margin. The veins are grooves in the height too, so the light picks them out.
    const wAt = (t) => Math.pow(Math.sin(Math.PI * Math.pow(t, 0.7)), 0.8) * wid;
    const outline = (ctx) => {
      ctx.beginPath(); ctx.moveTo(cx, cy);
      for (let i = 0; i <= 40; i++) { const t = i / 40; ctx.lineTo(cx - wAt(t), cy - t * len); }
      for (let i = 40; i >= 0; i--) { const t = i / 40; ctx.lineTo(cx + wAt(t) * 0.95, cy - t * len); }
      ctx.closePath();
    };
    for (const ctx of [g, h]) { ctx.save(); outline(ctx); ctx.clip(); }
    for (let k = 0; k < 60; k++) {
      const r = 6 + rnd() * 28, x = cx + (rnd() - 0.5) * wid * 1.8, y = cy - rnd() * len;
      g.fillStyle = rnd() < 0.5 ? `rgba(20,40,10,${0.05 + rnd() * 0.07})` : `rgba(190,215,120,${0.04 + rnd() * 0.06})`;
      g.beginPath(); g.ellipse(x, y, r, r * 0.6, rnd() * 3, 0, Math.PI * 2); g.fill();
    }
    for (let k = 0; k < 46; k++) {
      const t = 0.03 + k / 46 * 0.93, y = cy - t * len, w = wAt(t), rise = w * (0.32 + t * 0.25);
      for (const sd of [-1, 1]) {
        g.strokeStyle = `rgba(200,225,150,${0.1 + (k % 3 === 0 ? 0.1 : 0)})`; g.lineWidth = k % 3 === 0 ? 1.6 : 0.9;
        g.beginPath(); g.moveTo(cx + sd * 3, y); g.quadraticCurveTo(cx + sd * w * 0.5, y - rise * 0.35, cx + sd * w * 1.02, y - rise); g.stroke();
        h.strokeStyle = grey(0.32); h.lineWidth = k % 3 === 0 ? 2.4 : 1.4;
        h.beginPath(); h.moveTo(cx + sd * 3, y); h.quadraticCurveTo(cx + sd * w * 0.5, y - rise * 0.35, cx + sd * w * 1.02, y - rise); h.stroke();
      }
    }
    // A paler, slightly yellowed margin where the leaf thins out.
    g.strokeStyle = "rgba(170,180,80,0.35)"; g.lineWidth = 7; outline(g); g.stroke();
    // The midrib stands proud.
    h.strokeStyle = grey(0.95); h.lineWidth = 9; h.beginPath(); h.moveTo(cx, cy); h.lineTo(cx, cy - len * 0.97); h.stroke();
    g.strokeStyle = "rgba(205,220,150,0.55)"; g.lineWidth = 6; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx, cy - len * 0.97); g.stroke();
    g.restore(); h.restore();
    g.strokeStyle = "rgba(0,0,0,1)"; g.globalCompositeOperation = "destination-out";
    for (let k = 0; k < 7; k++) { const t = 0.15 + rnd() * 0.75, y = cy - len * t, s = rnd() < 0.5 ? -1 : 1; g.lineWidth = 2 + rnd() * 2; g.beginPath(); g.moveTo(cx + s * 6, y); g.lineTo(cx + s * wid, y - 26 - rnd() * 20); g.stroke(); }
    g.globalCompositeOperation = "source-over";
  });
  // Needles: a twig with dense tufts of fine needles (pine, juniper).
  cellClip(CELL.needle, (W, H) => {
    const rnd = rngFor(83);
    const main = []; for (let i = 0; i <= 12; i++) { const t = i / 12; main.push([W / 2 + Math.sin(t * 2.5) * 14, H - 8 - t * (H - 30)]); }
    stem(main, 9, "rgb(86,64,44)", 0.6);
    const tuft = (x, y, a, n, L) => {
      for (let k = 0; k < n; k++) {
        const aa = a + (rnd() - 0.5) * 2.4, len = L * (0.6 + rnd() * 0.5), hue = 110 + rnd() * 30, lit = 18 + rnd() * 12;
        g.strokeStyle = hsl(hue, 30, lit); g.lineWidth = 2.2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(aa) * len, y + Math.sin(aa) * len); g.stroke();
        h.strokeStyle = grey(0.5 + rnd() * 0.4); h.lineWidth = 2.2; h.beginPath(); h.moveTo(x, y); h.lineTo(x + Math.cos(aa) * len, y + Math.sin(aa) * len); h.stroke();
      }
    };
    for (let k = 0; k < 9; k++) {
      const t = 0.15 + k / 9 * 0.8, p = main[Math.round(t * 12)], side = k % 2 ? 1 : -1, ang = -Math.PI / 2 + side * (0.8 + rnd() * 0.4), len = W * (0.36 - t * 0.18);
      const tw = [[p[0], p[1]], [p[0] + Math.cos(ang) * len, p[1] + Math.sin(ang) * len]];
      stem(tw, 4, "rgb(86,64,44)", 0.55);
      for (let s = 0; s < 6; s++) { const u = 0.2 + s / 6 * 0.8; tuft(p[0] + Math.cos(ang) * len * u, p[1] + Math.sin(ang) * len * u, ang - Math.PI / 2 * side * 0.3, 26, 48); }
    }
    for (let s = 0; s < 8; s++) tuft(main[4 + s][0], main[4 + s][1], -Math.PI / 2, 30, 56);
  });
  // A dense chunk of canopy for distant trees: several clusters overlapped into a rounded mass.
  cellClip(CELL.chunk, (W, H) => {
    const rnd = rngFor(97);
    for (let k = 0; k < 340; k++) {
      const a = rnd() * TAU, r = Math.sqrt(rnd()) * W * 0.42, x = W / 2 + Math.cos(a) * r, y = H * 0.52 + Math.sin(a) * r * 0.9;
      const depth = 1 - r / (W * 0.42) * 0.3 + rnd() * 0.3;
      blade(x, y, rnd() * TAU, 46 + rnd() * 30, 15 + rnd() * 6, { hue: 96 + rnd() * 12, sat: 44, lit: 29 * (0.8 + rnd() * 0.35), dark: Math.max(0, 0.45 - depth * 0.35 - (1 - y / H) * 0.25) }, rnd);
    }
  });

  // Normal map from the height pass; the alpha of the colour is the leaf mask.
  const img = g.getImageData(0, 0, S, S), hgt = h.getImageData(0, 0, S, S).data, data = img.data;
  const nd = new Uint8ClampedArray(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x, xl = Math.max(0, x - 1), xr = Math.min(S - 1, x + 1), yu = Math.max(0, y - 1), yd = Math.min(S - 1, y + 1);
    const dx = (hgt[(y * S + xr) * 4] - hgt[(y * S + xl) * 4]) / 255, dy = (hgt[(yd * S + x) * 4] - hgt[(yu * S + x) * 4]) / 255;
    const nx = -dx * 2.5, ny = dy * 2.5, l = Math.hypot(nx, ny, 1);
    nd[i * 4] = (nx / l * 0.5 + 0.5) * 255; nd[i * 4 + 1] = (ny / l * 0.5 + 0.5) * 255; nd[i * 4 + 2] = (1 / l * 0.5 + 0.5) * 255; nd[i * 4 + 3] = 255;
  }
  // Bleed leaf colour into the transparent texels around each leaf, so mipmaps do not darken the edges.
  const bleed = new Uint8ClampedArray(data);
  for (let pass = 0; pass < 4; pass++) {
    for (let y = 1; y < S - 1; y++) for (let x = 1; x < S - 1; x++) {
      const i = (y * S + x) * 4;
      if (bleed[i + 3] > 8) continue;
      let r = 0, gg = 0, b = 0, n = 0;
      for (const o of [-4, 4, -S * 4, S * 4]) { if (bleed[i + o + 3] > 8) { r += bleed[i + o]; gg += bleed[i + o + 1]; b += bleed[i + o + 2]; n++; } }
      if (n) { bleed[i] = r / n; bleed[i + 1] = gg / n; bleed[i + 2] = b / n; bleed[i + 3] = 9; }
    }
  }
  for (let i = 0; i < S * S; i++) { if (data[i * 4 + 3] <= 8) { data[i * 4] = bleed[i * 4]; data[i * 4 + 1] = bleed[i * 4 + 1]; data[i * 4 + 2] = bleed[i * 4 + 2]; data[i * 4 + 3] = 0; } }
  const map = new THREE.DataTexture(new Uint8Array(data.buffer.slice(0)), S, S, THREE.RGBAFormat);
  map.flipY = false; map.colorSpace = THREE.SRGBColorSpace;
  const normalMap = new THREE.DataTexture(new Uint8Array(nd.buffer), S, S, THREE.RGBAFormat);
  for (const t of [map, normalMap]) {
    t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4;
    t.needsUpdate = true; t.userData.shared = true;
  }
  // DataTexture rows go bottom-up (row 0 = v 0), canvas rows top-down: the cell rects above assume v up,
  // so flip the data once here.
  const flipRows = (arr) => { const row = S * 4, tmp = new Uint8Array(row); for (let y = 0; y < S / 2; y++) { const a = y * row, b = (S - 1 - y) * row; tmp.set(arr.subarray(a, a + row)); arr.copyWithin(a, b, b + row); arr.set(tmp, b); } };
  flipRows(map.image.data); flipRows(normalMap.image.data);
  return (cache.atlas = { map, normalMap });
}

/** Tileable bark: `kind` fissured | smooth | palm. */
function barkTexture(THREE, kind) {
  if (cache.bark.has(kind)) return cache.bark.get(kind);
  const S = 512, rnd = rngFor(kind.length * 7 + 3);
  const n = fbm(S, 21 + kind.length, 5, 4), m = fbm(S, 33, 4, 8), q = fbm(S, 47, 3, 2);
  const col = new Uint8Array(S * S * 4), hgt = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x;
    let v, r, g, b;
    if (kind === "fissured") {
      // Vertical plates split by deep fissures that wander and join.
      const ridge = Math.abs(Math.sin((x / S) * TAU * 6 + n[i] * 5 + m[i] * 2));
      const fiss = Math.pow(1 - ridge, 6);
      v = 0.55 + n[i] * 0.4 - fiss * 0.55 + (m[i] - 0.5) * 0.2;
      r = 82 * v + 12; g = 66 * v + 9; b = 50 * v + 7;
      const lich = Math.max(0, q[i] - 0.6) * 2.2;
      r += lich * 50; g += lich * 58; b += lich * 30;
      hgt[i] = 0.6 + n[i] * 0.3 - fiss * 0.6;
    } else if (kind === "smooth") {
      // Pale, smooth tropical bark: soft mottling, horizontal lenticels, grey-green lichen.
      v = 0.75 + (n[i] - 0.5) * 0.35 + (m[i] - 0.5) * 0.12;
      r = 150 * v; g = 142 * v; b = 126 * v;
      const lich = Math.max(0, q[i] - 0.52) * 2;
      r = r * (1 - lich * 0.3) + 120 * lich * 0.3; g = g * (1 - lich * 0.3) + 140 * lich * 0.3; b = b * (1 - lich * 0.3) + 100 * lich * 0.3;
      hgt[i] = 0.5 + n[i] * 0.15;
    } else {
      // Palm: rings of old leaf scars, fibrous between.
      const ring = Math.pow(Math.abs(Math.sin((y / S) * TAU * 10 + n[i] * 1.5)), 10);
      const fib = 0.5 + 0.5 * Math.sin(x / S * TAU * 48 + n[i] * 4);
      v = 0.62 + n[i] * 0.25 + fib * 0.08 - ring * 0.35;
      r = 128 * v; g = 112 * v; b = 90 * v;
      hgt[i] = 0.5 + fib * 0.1 - ring * 0.5;
    }
    col[i * 4] = Math.min(255, r); col[i * 4 + 1] = Math.min(255, g); col[i * 4 + 2] = Math.min(255, b); col[i * 4 + 3] = 255;
  }
  if (kind === "smooth") for (let k = 0; k < 260; k++) {
    const x = (rnd() * S) | 0, y = (rnd() * S) | 0, w = 4 + (rnd() * 10) | 0;
    for (let d = 0; d < w; d++) { const i = (y * S + ((x + d) % S)) * 4; col[i] *= 0.6; col[i + 1] *= 0.6; col[i + 2] *= 0.6; hgt[i / 4] -= 0.2; }
  }
  const nrm = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x;
    const dx = hgt[y * S + (x + 1) % S] - hgt[y * S + (x + S - 1) % S], dy = hgt[((y + 1) % S) * S + x] - hgt[((y + S - 1) % S) * S + x];
    const nx = -dx * 4, ny = -dy * 4, l = Math.hypot(nx, ny, 1);
    nrm[i * 4] = (nx / l * 0.5 + 0.5) * 255; nrm[i * 4 + 1] = (ny / l * 0.5 + 0.5) * 255; nrm[i * 4 + 2] = (1 / l * 0.5 + 0.5) * 255; nrm[i * 4 + 3] = 255;
  }
  const mk = (d, srgb) => {
    const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true; t.userData.shared = true;
    return t;
  };
  const out = { map: mk(col, true), normalMap: mk(nrm, false) };
  cache.bark.set(kind, out);
  return out;
}

// ────────────────────────────────────────────────────────────────────────────────────
// Geometry builder
// ────────────────────────────────────────────────────────────────────────────────────
class Mesher {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; this.wind = []; this.idx = []; this.tubes = []; this.raws = []; }
  get count() { return this.pos.length / 3; }
  vert(p, n, u, v, c, w) { this.pos.push(p[0], p[1], p[2]); this.nor.push(n[0], n[1], n[2]); this.uv.push(u, v); this.col.push(c[0], c[1], c[2]); this.wind.push(w[0], w[1]); }
  /**
   * A card hung from `base`, growing along `up` (unit), `side` across it (unit). Normals come from `nfn(point)`;
   * `wind` = [sway, flutter-at-tip].
   */
  card(base, up, side, w, h, rect, color, nfn, wind) {
    const i0 = this.count, [u0, v0, u1, v1] = rect;
    const hw = w / 2;
    const P = [
      [base[0] - side[0] * hw, base[1] - side[1] * hw, base[2] - side[2] * hw, u0, v0, 0.25],
      [base[0] + side[0] * hw, base[1] + side[1] * hw, base[2] + side[2] * hw, u1, v0, 0.25],
      [base[0] + side[0] * hw + up[0] * h, base[1] + side[1] * hw + up[1] * h, base[2] + side[2] * hw + up[2] * h, u1, v1, 1],
      [base[0] - side[0] * hw + up[0] * h, base[1] - side[1] * hw + up[1] * h, base[2] - side[2] * hw + up[2] * h, u0, v1, 1],
    ];
    for (const q of P) this.vert(q, nfn(q), q[3], q[4], color, [wind[0], wind[1] * q[5]]);
    this.idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
  }
  /** A tube through `pts` with a radius per point (rings carried without twist). `flat` squashes the section (buttress fins). */
  sweep(pts, radii, seg, color, windFn, uvScale = 1, flat = null) {
    const n = pts.length;
    if (n < 2) return;
    this.tubes.push({ pts, radii, seg, color, windFn, uvScale, flat });
    const T = [];
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
      const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz) || 1;
      T.push([dx / l, dy / l, dz / l]);
    }
    let nx = Math.abs(T[0][1]) > 0.9 ? 1 : 0, ny = Math.abs(T[0][1]) > 0.9 ? 0 : 1, nz = 0;
    const base = this.count;
    let v = 0;
    const circ = Math.max(0.05, radii[0]) * TAU;
    for (let i = 0; i < n; i++) {
      const t = T[i], d = nx * t[0] + ny * t[1] + nz * t[2];
      nx -= t[0] * d; ny -= t[1] * d; nz -= t[2] * d;
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      const bx = t[1] * nz - t[2] * ny, by = t[2] * nx - t[0] * nz, bz = t[0] * ny - t[1] * nx;
      if (i) v += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]) / (circ * 0.5) * uvScale;
      const r = radii[i], w = windFn(pts[i], i / (n - 1));
      const c = typeof color === "function" ? color(pts[i], i / (n - 1)) : color;
      for (let k = 0; k <= seg; k++) {
        const ang = k / seg * TAU, cs = Math.cos(ang), sn = Math.sin(ang);
        let ox = nx * cs + bx * sn, oy = ny * cs + by * sn, oz = nz * cs + bz * sn;
        let rr = r;
        if (flat) rr = r * (flat[0] * Math.abs(cs) + flat[1] * Math.abs(sn)) / Math.max(flat[0], flat[1]);
        this.vert([pts[i][0] + ox * rr, pts[i][1] + oy * rr, pts[i][2] + oz * rr], [ox, oy, oz], k / seg * uvScale, v, c, w);
      }
    }
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < seg; k++) {
      const a0 = base + i * (seg + 1) + k, a1 = a0 + 1, b0 = a0 + seg + 1, b1 = b0 + 1;
      this.idx.push(a0, a1, b0, a1, b1, b0);
    }
  }
  geometry(THREE) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute("wind", new THREE.Float32BufferAttribute(this.wind, 2));
    g.setIndex(this.count > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    g.computeBoundingBox(); g.computeBoundingSphere();
    return g;
  }
}
const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
/** Rotate v about unit axis k by angle a (Rodrigues). */
const rot = (v, k, a) => {
  const c = Math.cos(a), s = Math.sin(a), d = v[0] * k[0] + v[1] * k[1] + v[2] * k[2], x = cross(k, v);
  return [v[0] * c + x[0] * s + k[0] * d * (1 - c), v[1] * c + x[1] * s + k[1] * d * (1 - c), v[2] * c + x[2] * s + k[2] * d * (1 - c)];
};
const anyPerp = (v) => norm(Math.abs(v[1]) < 0.9 ? cross(v, [0, 1, 0]) : cross(v, [1, 0, 0]));

// ────────────────────────────────────────────────────────────────────────────────────
// Species
// ────────────────────────────────────────────────────────────────────────────────────
/**
 * Each species: height range, crown (centre as a fraction of height, radii as fractions), branch levels,
 * leaf cell, card size, card density, bark kind, colours. `form` chooses special growth (palm, conifer, fern,
 * bush, bigleaf, dead).
 */
export const SPECIES = {
  // Rainforest emergent: a tall, straight, pale trunk with buttress roots, an umbrella crown far above.
  emergent: { form: "tree", h: [26, 34], trunk: 0.66, crown: [0.86, 0.42, 0.16], levels: 3, limbs: [5, 7], limbElev: [0.15, 0.45], leaf: "tropic", card: [1.4, 2.0], density: 1.15, bark: "smooth", buttress: true, barkTint: [0.95, 0.93, 0.88], leafTint: [0.95, 1.0, 0.92] },
  // Rainforest canopy tree: medium height, round crown, smooth bark.
  canopy: { form: "tree", h: [14, 20], trunk: 0.42, crown: [0.7, 0.34, 0.27], levels: 3, limbs: [5, 7], limbElev: [0.35, 0.8], leaf: "tropic", card: [1.1, 1.6], density: 1.1, bark: "smooth", barkTint: [0.85, 0.82, 0.76], leafTint: [0.92, 1.0, 0.9] },
  // Slender understory tree.
  sapling: { form: "tree", h: [6, 10], trunk: 0.5, crown: [0.74, 0.25, 0.26], levels: 2, limbs: [4, 6], limbElev: [0.5, 0.9], leaf: "tropic", card: [0.8, 1.1], density: 1.0, bark: "smooth", barkTint: [0.8, 0.78, 0.72], leafTint: [0.95, 1.04, 0.9] },
  // Temperate broadleaf (oak-like): fissured bark, broad irregular crown.
  broadleaf: { form: "tree", h: [11, 17], trunk: 0.32, crown: [0.62, 0.42, 0.34], levels: 3, limbs: [5, 8], limbElev: [0.25, 0.7], leaf: "twig", card: [1.0, 1.4], density: 1.2, bark: "fissured", barkTint: [0.95, 0.92, 0.88], leafTint: [1, 1, 1] },
  // Silver birch: the first tree on waste ground. Slender, pale bark, a light open crown of small leaves.
  birch: { form: "tree", h: [9, 15], trunk: 0.2, crown: [0.66, 0.26, 0.3], levels: 3, limbs: [4, 6], limbElev: [0.45, 0.85], leaf: "twig", card: [0.75, 1.05], density: 0.85, bark: "smooth", barkTint: [1.75, 1.72, 1.62], leafTint: [1.02, 1.08, 0.84] },
  // Desert tree (mesquite / palo verde): low, several leaning trunks, a sparse wide crown of tiny leaflets.
  mesquite: { form: "tree", h: [4.5, 7], trunk: 0.2, crown: [0.62, 0.62, 0.36], levels: 3, limbs: [3, 5], limbElev: [0.2, 0.6], leaf: "compound", card: [0.9, 1.3], density: 0.7, bark: "fissured", multi: 3, barkTint: [0.7, 0.62, 0.55], leafTint: [0.92, 0.95, 0.72] },
  // Conifer (pine): a straight trunk with whorls of branches, needles at the tips, a pointed top.
  pine: { form: "conifer", h: [14, 22], trunk: 0.25, crown: [0.6, 0.2, 0.4], leaf: "needle", card: [1.0, 1.4], density: 1.0, bark: "fissured", barkTint: [0.85, 0.7, 0.6], leafTint: [0.9, 1, 0.95] },
  palm: { form: "palm", h: [8, 14], leaf: "palm", bark: "palm", barkTint: [1, 1, 1], leafTint: [1, 1, 0.95] },
  bush: { form: "bush", h: [1.2, 2.2], leaf: "twig", card: [0.7, 1.0], density: 1.0, bark: "fissured", barkTint: [0.7, 0.66, 0.6], leafTint: [0.95, 1.02, 0.92] },
  jungleBush: { form: "bush", h: [1.4, 2.6], leaf: "tropic", card: [0.8, 1.1], density: 1.0, bark: "smooth", barkTint: [0.7, 0.7, 0.62], leafTint: [0.9, 1.02, 0.9] },
  desertBush: { form: "bush", h: [0.8, 1.5], leaf: "compound", card: [0.6, 0.9], density: 0.8, bark: "fissured", barkTint: [0.6, 0.55, 0.5], leafTint: [0.85, 0.88, 0.66] },
  fern: { form: "fern", h: [0.8, 1.5], leaf: "fern", bark: "smooth", leafTint: [0.95, 1, 0.9] },
  bigleaf: { form: "bigleaf", h: [1.2, 2.4], leaf: "bigleaf", bark: "smooth", leafTint: [0.95, 1, 0.9] },
  dead: { form: "tree", h: [8, 14], trunk: 0.45, crown: [0.68, 0.3, 0.3], levels: 3, limbs: [4, 6], limbElev: [0.4, 0.8], leaf: null, bark: "fissured", barkTint: [0.62, 0.58, 0.54] },
};

/**
 * Grow one fixed plant. Keep leaf, bark and root seeds independent.
 */
function grow(spec, seed) {
  const rnd = rngFor(seed), rootRnd = rngFor((seed ^ 0x5bd1e995) >>> 0), leafRnd = rngFor((seed + 0x632be5ab) >>> 0);
  const leaf = new Mesher(), bark = new Mesher();
  const H = spec.h[0] + rnd() * (spec.h[1] - spec.h[0]);
  const lt = spec.leafTint || [1, 1, 1], bt = spec.barkTint || [1, 1, 1];
  const leafRect = spec.leaf ? rectOf(CELL[spec.leaf]) : null;
  const barkCol = (ao = 1) => [bt[0] * ao, bt[1] * ao, bt[2] * ao];
  const sway = (p) => [Math.pow(Math.max(0, p[1]) / H, 1.6), 0];

  if (spec.form === "fern" || spec.form === "bigleaf") {
    // A rosette of arching fronds (or broad leaves on stalks), each one continuous strip along an arc, folded a
    // little along its midrib.
    // `far` is the same rosette with half the joints and no fold: the same edges, for when the difference is under a
    // pixel (LEAF_FAR).
    const fern = spec.form === "fern", n = fern ? 11 + ((rnd() * 6) | 0) : 5 + ((rnd() * 3) | 0), far = new Mesher();
    const [u0, v0, u1, v1] = leafRect;
    for (let k = 0; k < n; k++) {
      const a = k / n * TAU + (rnd() - 0.5) * 0.5, len = H * (fern ? 0.85 + rnd() * 0.45 : 0.8 + rnd() * 0.4);
      const half = (fern ? 0.2 : 0.46) * len, fold = fern ? 0.22 : 0.3, roll = (rnd() - 0.5) * 0.5, segs = 4;
      let p = [Math.cos(a) * 0.05, 0.0, Math.sin(a) * 0.05], elev = (fern ? 1.3 : 1.2) - rnd() * 0.3;
      const dirH = [Math.cos(a), 0, Math.sin(a)], side = [-Math.sin(a), 0, Math.cos(a)], droop = (fern ? 0.5 : 0.4) + rnd() * 0.12, rows = [];
      for (let s = 0; s <= segs; s++) {
        const t = s / segs, along = [dirH[0] * Math.cos(elev), Math.sin(elev), dirH[2] * Math.cos(elev)];
        const across = rot(side, along, roll * t), ao = 0.5 + 0.5 * t;
        let face = cross(across, along); if (face[1] < 0) face = [-face[0], -face[1], -face[2]];
        rows.push([-1, 0, 1].map((e) => [
          [0, 1, 2].map((i) => p[i] + across[i] * half * e + face[i] * half * fold * Math.abs(e)),
          norm([face[0] * 0.75 - across[0] * e * fold + dirH[0] * 0.12, face[1] * 0.75 - across[1] * e * fold + 0.3, face[2] * 0.75 - across[2] * e * fold + dirH[2] * 0.12]),
          u0 + (u1 - u0) * (e + 1) / 2, v0 + (v1 - v0) * t, [lt[0] * ao, lt[1] * ao, lt[2] * ao], [0.4 * t, 0.12 + 0.95 * t]]));
        p = add(p, along, len / segs);
        elev -= droop * (0.7 + 0.6 * t);
      }
      for (const [mesh, grid] of [[leaf, rows], [far, [rows[0], rows[2], rows[4]].map((row) => [row[0], row[2]])]]) {
        const base = mesh.count, C = grid[0].length;
        for (const row of grid) for (const v of row) mesh.vert(...v);
        for (let s = 0; s < grid.length - 1; s++) for (let c = 0; c < C - 1; c++) {
          const i = base + s * C + c;
          mesh.idx.push(i, i + 1, i + C + 1, i, i + C + 1, i + C);
        }
      }
    }
    return { leaf, bark, far, trunkR: 0, clearH: 0, H };
  }

  if (spec.form === "palm") {
    const lean = [(rnd() - 0.5) * 0.35, (rnd() - 0.5) * 0.35], N = 12, pts = [], rad = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      pts.push([lean[0] * H * t * t, i === 0 ? -0.3 : H * t, lean[1] * H * t * t]);
      rad.push(0.2 * (1 - t * 0.3) * (1 + 0.6 * Math.exp(-t * 14)));
    }
    bark.sweep(pts, rad, 10, (p, t) => barkCol(0.7 + t * 0.3), sway, 3);
    const top = pts[N];
    const fronds = 16;
    for (let k = 0; k < fronds; k++) {
      const a = k / fronds * TAU * 1.0 + rnd() * 0.4, reach = H * (0.3 + rnd() * 0.08), segs = 4;
      let p = top.slice(), elev = 0.9 - (k % 3) * 0.35 + (rnd() - 0.5) * 0.2;
      const dirH = [Math.cos(a), 0, Math.sin(a)], side = [-Math.sin(a), 0, Math.cos(a)];
      for (let s = 0; s < segs; s++) {
        const segL = reach / segs, up = norm([dirH[0] * Math.cos(elev), Math.sin(elev), dirH[2] * Math.cos(elev)]);
        const [u0, v0, u1, v1] = leafRect, vv0 = v0 + (v1 - v0) * (s / segs), vv1 = v0 + (v1 - v0) * ((s + 1) / segs);
        const tw = rot(side, up, (rnd() - 0.5) * 0.4);
        leaf.card(p, up, tw, reach * 0.62, segL, [u0, vv0, u1, vv1], [lt[0], lt[1], lt[2]], (q) => norm([(q[0] - top[0]) * 0.5, 0.9, (q[2] - top[2]) * 0.5]), [Math.pow(top[1] / H, 1.6), 0.45 + s * 0.2]);
        p = add(p, up, segL);
        elev -= 0.42 + rnd() * 0.1;
      }
    }
    return { leaf, bark, trunkR: 0.24, clearH: H * 0.9, H };
  }

  if (spec.form === "bush") {
    // Several stems from one root, leaf cards filling a squat dome.
    const R = H * 0.6, cy = H * 0.5;
    const stems = 4 + ((rnd() * 3) | 0);
    for (let s = 0; s < stems; s++) {
      const a = rnd() * TAU, tip = [Math.cos(a) * R * 0.5, H * (0.6 + rnd() * 0.3), Math.sin(a) * R * 0.5];
      bark.sweep([[0, -0.1, 0], [tip[0] * 0.4, tip[1] * 0.45, tip[2] * 0.4], tip], [0.05, 0.035, 0.015], 5, barkCol(0.6), sway);
    }
    const cards = Math.round(34 * spec.density * (H / 1.8));
    const center = [0, cy, 0];
    for (let k = 0; k < cards; k++) {
      const a = leafRnd() * TAU, e = (leafRnd() * 0.9 - 0.15) * Math.PI / 2, r = R * (0.45 + Math.sqrt(leafRnd()) * 0.55);
      const p = [Math.cos(a) * Math.cos(e) * r, cy + Math.sin(e) * r * 0.75 - 0.25, Math.sin(a) * Math.cos(e) * r];
      const out = norm([p[0], (p[1] - cy) * 1.5 + 0.3, p[2]]);
      const up = norm(add(out, [0, 0.8, 0], 1)), side = norm(cross(up, anyPerp(up)));
      const size = (spec.card[0] + leafRnd() * (spec.card[1] - spec.card[0]));
      const depth = r / R, ao = (0.45 + 0.55 * depth) * (0.7 + 0.3 * Math.min(1, p[1] / H));
      const spin = leafRnd() * TAU;
      leaf.card(add(p, up, -size * 0.45), up, rot(side, up, spin), size, size, leafRect, [lt[0] * ao, lt[1] * ao, lt[2] * ao], (q) => norm(add(norm([q[0] - center[0], (q[1] - center[1]) * 1.4, q[2] - center[2]]), out, 0.3)), [0.5, 0.6]);
    }
    return { leaf, bark, trunkR: 0, clearH: 0, H };
  }

  if (spec.form === "conifer") {
    const trunkR = Math.max(0.18, H * 0.018), N = 10, pts = [], rad = [];
    for (let i = 0; i <= N; i++) { const t = i / N; pts.push([Math.sin(t * 3 + seed) * 0.08, i === 0 ? -0.3 : H * t, Math.cos(t * 2 + seed) * 0.08]); rad.push(trunkR * (1 - 0.92 * t) * (1 + 0.5 * Math.exp(-t * 18))); }
    bark.sweep(pts, rad, 9, (p, t) => barkCol(0.75 + t * 0.2), sway, 2);
    const whorls = 12, base = H * spec.trunk;
    for (let w = 0; w < whorls; w++) {
      const t = w / whorls, y = base + (H * 0.97 - base) * t, R = H * spec.crown[2] * (1 - t) * (0.85 + rnd() * 0.3) + 0.4;
      const nb = 5 + ((rnd() * 2) | 0);
      for (let b = 0; b < nb; b++) {
        const a = b / nb * TAU + w * 1.3 + rnd() * 0.4, dir = [Math.cos(a), -0.12 - t * 0.1, Math.sin(a)];
        const end = [dir[0] * R, y + dir[1] * R + R * 0.12, dir[2] * R];
        bark.sweep([[0, y, 0], [end[0] * 0.5, y + R * 0.06, end[2] * 0.5], end], [trunkR * 0.3 * (1 - t), trunkR * 0.18 * (1 - t), 0.02], 4, barkCol(0.6), sway);
        const cards = Math.round(3 + R * 1.6);
        for (let c = 0; c < cards; c++) {
          const u = 0.35 + c / cards * 0.65, p = [end[0] * u, y + (end[1] - y) * u, end[2] * u];
          const outward = norm([dir[0], 0.25, dir[2]]), up = norm(add(outward, [0, 0.35 + leafRnd() * 0.3, 0])), side = norm(cross(up, [0, 1, 0]));
          const size = (spec.card[0] + leafRnd() * (spec.card[1] - spec.card[0])) * (0.7 + (1 - t) * 0.4);
          const ao = (0.5 + 0.5 * u) * (0.65 + 0.35 * t), spin = (leafRnd() - 0.5) * 1.2;
          leaf.card(add(p, up, -size * 0.3), up, rot(side, up, spin), size, size, leafRect, [lt[0] * ao, lt[1] * ao, lt[2] * ao], (q) => norm([q[0], 0.55, q[2]]), [Math.pow(y / H, 1.6), 0.4]);
        }
      }
    }
    return { leaf, bark, trunkR, clearH: base * 0.8, H };
  }

  // ── Branching tree ──
  const [cyF, rxF, ryF] = spec.crown;
  const C = [0, H * cyF, 0], RX = H * rxF * (0.85 + rnd() * 0.3), RY = H * ryF * (0.85 + rnd() * 0.3), RZ = RX * (0.8 + rnd() * 0.35);
  const inCrown = (p) => Math.hypot((p[0] - C[0]) / RX, (p[1] - C[1]) / RY, (p[2] - C[2]) / RZ);
  const trunkR = Math.max(0.16, H * (spec.buttress ? 0.028 : 0.024)) * (spec.multi ? 0.6 : 1);
  const clearH = H * spec.trunk;
  const trunks = spec.multi || 1, tips = [], roots = [];
  const barkAO = (p) => { const k = 0.6 + 0.4 * Math.min(1, p[1] / H + 0.2) - (inCrown(p) < 0.8 ? 0.12 : 0); return barkCol(k); };
  const windAt = (p) => [Math.pow(Math.max(0, p[1]) / H, 1.6), 0];
  for (let tk = 0; tk < trunks; tk++) {
    const a0 = rnd() * TAU, lean = trunks > 1 ? 0.35 + rnd() * 0.25 : (rnd() * 0.06), N = 12, pts = [], rad = [];
    const off = trunks > 1 ? [Math.cos(a0) * 0.25, Math.sin(a0) * 0.25] : [0, 0];
    for (let i = 0; i <= N; i++) {
      const t = i / N, y = i === 0 ? -0.35 : clearH * t * 1.05, bend = lean * y * (trunks > 1 ? 0.55 : 1) + Math.sin(t * 3.1 + seed) * trunkR * 0.5 * t;
      pts.push([off[0] + Math.cos(a0) * bend, y, off[1] + Math.sin(a0) * bend]);
      // A buttressed trunk flares less: the fins carry it out to the ground.
      rad.push(trunkR * (1 - 0.35 * t) * (1 + (spec.buttress ? 0.5 : 0.8) * Math.exp(-t * (spec.buttress ? 9 : 12))));
    }
    bark.sweep(pts, rad, 10, barkAO, windAt, 1);
    if (spec.buttress) buttresses(bark, rootRnd, { trunkR, H, color: barkCol, roots });
    else if (trunks === 1) {
      const nb = 3 + ((rootRnd() * 2) | 0);
      for (let b = 0; b < nb; b++) {
        const ang = b / nb * TAU + rootRnd() * 0.8, len = trunkR * (2.5 + rootRnd() * 2), rp = [], rr = [];
        // Surface roots dive into the soil as they go, so on sloping ground they still end below it.
        for (let j = 0; j <= 6; j++) { const u = j / 6; rp.push([Math.cos(ang) * (trunkR * 0.5 + len * u), trunkR * 1.2 * Math.pow(1 - u, 2) - u * u * 0.9 - u * 0.15, Math.sin(ang) * (trunkR * 0.5 + len * u)]); rr.push(trunkR * 0.45 * (1 - u * 0.8)); }
        bark.sweep(rp, rr, 6, barkCol(0.65), windAt, 1);
      }
    }
    // Limbs: from the upper trunk out into the crown, each forking toward the crown's outer shell.
    const top = pts[N], dirTop = norm([top[0] - pts[N - 2][0], top[1] - pts[N - 2][1], top[2] - pts[N - 2][2]]);
    const limbs = Math.round((spec.limbs[0] + rnd() * (spec.limbs[1] - spec.limbs[0])) / trunks * (trunks > 1 ? 1.5 : 1));
    const branch = (p0, dir, len, r0, depth) => {
      const M = depth === 0 ? 6 : depth === 1 ? 4 : 3, lp = [], lr = [];
      let d = dir.slice(), p = p0.slice();
      lp.push(p.slice()); lr.push(r0);
      for (let j = 1; j <= M; j++) {
        // Curve toward the light and toward the crown's outside; long limbs sag a little.
        const outward = norm([p[0] - C[0], (p[1] - C[1]) * 0.4, p[2] - C[2]]);
        d = norm(add(add(d, [0, 0.12 - depth * 0.02, 0]), outward, 0.12));
        d[1] -= len > 4 ? 0.05 : 0;
        p = add(p, d, len / M);
        // Keep inside the crown envelope.
        const e = inCrown(p);
        if (e > 1.02) { const k = 1.02 / e; p = [C[0] + (p[0] - C[0]) * k, C[1] + (p[1] - C[1]) * k, C[2] + (p[2] - C[2]) * k]; }
        lp.push(p.slice()); lr.push(Math.max(0.012, r0 * (1 - 0.8 * j / M)));
      }
      bark.sweep(lp, lr, depth === 0 ? 7 : depth === 1 ? 4 : 3, barkAO, windAt, 1);
      if (depth < spec.levels - 1) {
        const kids = depth === 0 ? 3 : 2 + (rnd() < 0.5 ? 1 : 0);
        for (let k = 0; k < kids; k++) {
          const at = lp[Math.max(1, Math.round(M * (0.45 + k / kids * 0.5)))];
          const axis = anyPerp(d), nd = rot(rot(d, axis, (0.45 + rnd() * 0.5) * (rnd() < 0.5 ? 1 : -1)), d, rnd() * TAU);
          branch(at, norm(add(nd, [0, 0.15, 0])), len * (0.55 + rnd() * 0.2), r0 * 0.55, depth + 1);
        }
        tips.push({ p: lp[M], d, w: depth });
      } else {
        for (let j = Math.floor(M * 0.4); j <= M; j++) tips.push({ p: lp[j], d, w: depth });
      }
    };
    for (let l = 0; l < limbs; l++) {
      const frac = 0.55 + l / limbs * 0.45, i = Math.min(N - 1, Math.floor(frac * N));
      const az = l * 2.399 + rnd() * 0.7 + tk, el = spec.limbElev[0] + rnd() * (spec.limbElev[1] - spec.limbElev[0]);
      const dir = norm([Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)]);
      const reach = Math.max(RX, RY) * (0.75 + rnd() * 0.35);
      branch(pts[i], dir, reach, rad[i] * 0.55, 0);
    }
    if (!spec.multi) branch(top, norm(add(dirTop, [0, 0.4, 0])), RY * 1.1, rad[N] * 0.8, 1);
  }
  // Leaf cards: hung from the twig tips, thickest in the outer shell of the crown.
  if (leafRect) {
    const vol = RX * RY * RZ, cards = Math.round(spec.density * vol * 3.2 / Math.pow((spec.card[0] + spec.card[1]) / 2, 2));
    const per = Math.max(1, Math.round(cards / Math.max(1, tips.length)));
    let placed = 0;
    const nfn = (q) => {
      const o = norm([(q[0] - C[0]) / (RX * RX), (q[1] - C[1]) / (RY * RY) + 0.15 / RY, (q[2] - C[2]) / (RZ * RZ)]);
      return o;
    };
    for (const tip of tips) {
      for (let k = 0; k < per && placed < cards * 1.3; k++) {
        const jitter = [(leafRnd() - 0.5) * 0.8, (leafRnd() - 0.3) * 0.6, (leafRnd() - 0.5) * 0.8];
        const p = add(tip.p, jitter);
        const e = inCrown(p);
        if (e < 0.35 && leafRnd() < 0.7) continue;   // hollow middle: few leaves inside a real crown
        const outward = norm([(p[0] - C[0]) / RX, (p[1] - C[1]) / RY + 0.3, (p[2] - C[2]) / RZ]);
        const up = norm(add(add(tip.d, outward, 1.2), [(leafRnd() - 0.5) * 0.6, (leafRnd() - 0.2) * 0.4, (leafRnd() - 0.5) * 0.6]));
        const side = rot(anyPerp(up), up, leafRnd() * TAU);
        const size = (spec.card[0] + leafRnd() * (spec.card[1] - spec.card[0]));
        const shell = Math.min(1, Math.max(0, (e - 0.3) / 0.7)), below = Math.min(1, Math.max(0, (p[1] - (C[1] - RY)) / (2 * RY)));
        const ao = (0.38 + 0.62 * shell) * (0.72 + 0.28 * below) * (0.92 + leafRnd() * 0.16);
        const tint = [lt[0] * ao * (0.97 + leafRnd() * 0.06), lt[1] * ao, lt[2] * ao * (0.95 + leafRnd() * 0.08)];
        placed++;
        leaf.card(add(p, up, -size * 0.3), up, side, size, size, leafRect, tint, nfn, [Math.pow(Math.max(0, p[1]) / H, 1.6), 0.9]);
      }
    }
  }
  return { leaf, bark, trunkR, clearH, H, roots };
}

// ────────────────────────────────────────────────────────────────────────────────────
// Bark as it is drawn
// ────────────────────────────────────────────────────────────────────────────────────
/**
 * The sizes of a pixel (metres, where the tree stands) from which each level of bark is drawn. Level 0 is the finest:
 * trunks bend in curves and are 24 to 32 sided. Every other level is the same tree with the rings, sides and twigs
 * left out that would move its outline by less than half a pixel at that size, so there is nothing to see when one
 * takes over from another, at any resolution or through a scope: a forest is mostly branches thinner than a pixel,
 * and they were most of its cost.
 */
const BARK_PIXELS = [0, 0.010, 0.024, 0.055, 0.12, 0.22, 0.38, 0.65];
/** The same for ferns and broad leaves: the simple rosette past this. */
const LEAF_FAR = [0, 0.085];

/** Smooth noise over 3D, about -1 to 1: the swells and hollows of a trunk. */
function lump(x, y, z) {
  return (Math.sin(x * 2.1 + Math.sin(y * 1.7 + z * 1.3) * 1.4) + Math.sin(y * 2.9 + Math.sin(z * 2.3 - x * 1.9) * 1.2) + Math.sin(z * 2.5 + Math.sin(x * 1.5 + y * 2.2) * 1.3)) / 3;
}

/** The rings of a tube: its path smoothed to a curve, each with its frame, radius, v, colour and sway. */
function tubeRings({ pts, radii, color, windFn, uvScale }) {
  const n = pts.length, maxR = Math.max(...radii), sub = maxR > 0.12 ? 4 : maxR > 0.04 ? 2 : 1;
  const at = (i) => pts[Math.max(0, Math.min(n - 1, i))];
  const P = [], R = [], S = [];
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < sub; k++) {
    // Catmull-Rom through the authored points, which stay where they were.
    const t = k / sub, t2 = t * t, t3 = t2 * t, a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
    P.push([0, 1, 2].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3)));
    R.push(radii[i] + (radii[i + 1] - radii[i]) * t);
    S.push((i + t) / (n - 1));
  }
  P.push(pts[n - 1]); R.push(radii[n - 1]); S.push(1);
  let nx = 0, ny = 0, nz = 0, v = 0;
  const rings = [], circ = Math.max(0.05, radii[0]) * TAU;
  for (let i = 0; i < P.length; i++) {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], t = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
    if (!i) { nx = Math.abs(t[1]) > 0.9 ? 1 : 0; ny = nx ? 0 : 1; }
    const d = nx * t[0] + ny * t[1] + nz * t[2];
    nx -= t[0] * d; ny -= t[1] * d; nz -= t[2] * d;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    if (i) v += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2]) / (circ * 0.5) * uvScale;
    rings.push({ p: P[i], r: R[i], n: [nx, ny, nz], b: [t[1] * nz - t[2] * ny, t[2] * nx - t[0] * nz, t[0] * ny - t[1] * nx], t, v,
      c: typeof color === "function" ? color(P[i], S[i]) : color, w: windFn(P[i], S[i]) });
  }
  return rings;
}

/** The rings to keep so that neither the path nor the radius strays more than `e` metres (Douglas-Peucker). */
function keepRings(rings, e) {
  const keep = [0], split = (a, b) => {
    const A = rings[a], B = rings[b], d = [B.p[0] - A.p[0], B.p[1] - A.p[1], B.p[2] - A.p[2]], L2 = d[0] * d[0] + d[1] * d[1] + d[2] * d[2] || 1e-9;
    let worst = e, at = -1;
    for (let i = a + 1; i < b; i++) {
      const q = rings[i], t = Math.max(0, Math.min(1, ((q.p[0] - A.p[0]) * d[0] + (q.p[1] - A.p[1]) * d[1] + (q.p[2] - A.p[2]) * d[2]) / L2));
      const off = Math.hypot(q.p[0] - A.p[0] - d[0] * t, q.p[1] - A.p[1] - d[1] * t, q.p[2] - A.p[2] - d[2] * t) + Math.abs(q.r - A.r - (B.r - A.r) * t);
      if (off > worst) { worst = off; at = i; }
    }
    if (at > 0) { split(a, at); split(at, b); } else keep.push(b);
  };
  split(0, rings.length - 1);
  return keep;
}

/** One level of a plant's bark (see BARK_PIXELS) as a geometry of its own, or null when nothing of it is left. */
function barkLevel(THREE, bark, level) {
  const px = BARK_PIXELS[level], far = level > 3, e = level ? px * (far ? 0.55 : 0.4) : 0.0022, thin = px * (far ? 0.55 : 0.3), out = new Mesher();
  for (const tube of bark.tubes) {
    const maxR = Math.max(...tube.radii);
    if (2 * maxR < thin) continue;                                         // thinner than a third (far off: half) of a pixel all along
    const rings = tube.rings || (tube.rings = tubeRings(tube));
    let end = rings.length - 1;
    while (end > 1 && 2 * rings[end - 1].r < thin) end--;              // and so is the tip of this one
    const keep = keepRings(end < rings.length - 1 ? rings.slice(0, end + 1) : rings, e);
    const sides = Math.max(3, Math.min(32, Math.ceil(Math.PI / Math.acos(1 - Math.min(0.6, e / maxR)))));
    // A trunk or limb swells and hollows along its length; a twig is a plain tube. The same bumps at every level.
    const bump = tube.flat ? 0 : maxR > 0.12 ? 0.075 : maxR > 0.05 ? 0.05 : 0;
    const f = 0.55 / Math.max(0.12, maxR), base = out.count, grid = [];
    for (const i of keep) {
      const g = rings[i], row = [];
      for (let k = 0; k <= sides; k++) {
        const ang = (k % sides) / sides * TAU, cs = Math.cos(ang), sn = Math.sin(ang);
        const o = [g.n[0] * cs + g.b[0] * sn, g.n[1] * cs + g.b[1] * sn, g.n[2] * cs + g.b[2] * sn];
        let rr = g.r;
        if (tube.flat) rr *= (tube.flat[0] * Math.abs(cs) + tube.flat[1] * Math.abs(sn)) / Math.max(tube.flat[0], tube.flat[1]);
        if (bump) rr *= 1 + bump * lump(g.p[0] * f * 0.35 + o[0] * 1.2 + 3, g.p[1] * f * 0.35 + o[1] * 1.2, g.p[2] * f * 0.35 + o[2] * 1.2);
        row.push([g.p[0] + o[0] * rr, g.p[1] + o[1] * rr, g.p[2] + o[2] * rr, o]);
      }
      grid.push(row);
    }
    for (let j = 0; j < grid.length; j++) for (let k = 0; k <= sides; k++) {
      const g = rings[keep[j]], q = grid[j][k];
      let nrm = q[3];
      if (bump && sides > 5) {
        // The normal of the bumped surface, from its neighbours along and around.
        const a = grid[j][(k + sides - 1) % sides], b = grid[j][(k + 1) % sides], c = grid[Math.max(0, j - 1)][k], d = grid[Math.min(grid.length - 1, j + 1)][k];
        const m = norm(cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [d[0] - c[0], d[1] - c[1], d[2] - c[2]]));
        const s = m[0] * nrm[0] + m[1] * nrm[1] + m[2] * nrm[2];
        if (Math.abs(s) > 0.3) nrm = s < 0 ? [-m[0], -m[1], -m[2]] : m;
      }
      out.vert(q, nrm, k / sides * tube.uvScale, g.v, g.c, g.w);
    }
    for (let j = 0; j < grid.length - 1; j++) for (let k = 0; k < sides; k++) {
      const a0 = base + j * (sides + 1) + k, a1 = a0 + 1, b0 = a0 + sides + 1, b1 = b0 + 1;
      out.idx.push(a0, a1, b0, a1, b1, b0);
    }
  }
  // Buttress fins and anything else meshed by hand: kept as it is.
  for (const { v0, v1, i0, i1 } of bark.raws) {
    const shift = out.count - v0;
    for (let i = v0; i < v1; i++) out.vert(bark.pos.slice(i * 3, i * 3 + 3), bark.nor.slice(i * 3, i * 3 + 3), bark.uv[i * 2], bark.uv[i * 2 + 1], bark.col.slice(i * 3, i * 3 + 3), bark.wind.slice(i * 2, i * 2 + 2));
    for (let i = i0; i < i1; i++) out.idx.push(bark.idx[i] + shift);
  }
  return out.count ? out.geometry(THREE) : null;
}

/** Choose each tree's bark level from the size of a pixel where it stands, every time the batch is drawn. */
function levelPlants(bm) {
  const trees = bm.userData.trees = [], draw = bm.onBeforeRender;
  bm.onBeforeRender = function (renderer, scene, camera, geometry, material) {
    // An orthographic eye is the sun's (three draws shadows through here too): the finest, for the bake.
    const height = renderer.getRenderTarget()?.height || renderer.domElement.height;
    const pixel = camera.isPerspectiveCamera ? 2 / (camera.projectionMatrix.elements[5] * Math.max(1, height)) : 0;
    const e = camera.matrixWorld.elements, cx = e[12], cy = e[13], cz = e[14];
    for (const t of trees) {
      let want = 0;
      if (pixel) {
        const out = Math.max(0, Math.hypot(cx - t.x, cz - t.z) - t.r), up = cy < t.y0 ? t.y0 - cy : cy > t.y1 ? cy - t.y1 : 0;
        const px = Math.hypot(out, up) * pixel / t.scale;
        const steps = t.steps;
        while (want < steps.length - 1 && px >= steps[want + 1]) want++;
      }
      if (want === t.at) continue;
      const id = t.levels[want];
      if (id == null) { if (!t.gone) { t.gone = true; this.setVisibleAt(t.id, false); } }
      else { this.setGeometryIdAt(t.id, id); if (t.gone) { t.gone = false; this.setVisibleAt(t.id, true); } }
      t.at = want;
    }
    return draw.call(this, renderer, scene, camera, geometry, material);
  };
}

/** Fit woody limbs above a jumping player. Terraced maps can request the full crown. */
const BODY_TOP = 5.6;

/**
 * Collision columns for the lower part of a plant: its bark's triangles sampled into `cell` squares of its own
 * x, z, each kept as the extent of the samples in it and the height range of the bark over it, up to `top`.
 * Returns [cx, cz, halfX, halfZ, y0, y1] in the plant's own frame (unscaled).
 */
function barkColumns(mesher, cell = 0.3, top = 4.6, gap = 0.35) {
  const P = mesher.pos, I = mesher.idx, map = new Map(), step = cell * 0.4;
  const add = (x, y, z) => {
    const i = Math.floor(x / cell), k = Math.floor(z / cell), key = (i + 512) * 1024 + (k + 512);
    const e = map.get(key);
    if (!e) { map.set(key, { x0: x, x1: x, z0: z, z1: z, ys: [y] }); return; }
    if (x < e.x0) e.x0 = x; else if (x > e.x1) e.x1 = x;
    if (z < e.z0) e.z0 = z; else if (z > e.z1) e.z1 = z;
    e.ys.push(y);
  };
  for (let t = 0; t + 2 < I.length; t += 3) {
    const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
    if (Math.min(P[a + 1], P[b + 1], P[c + 1]) > top) continue;
    const L = Math.max(Math.hypot(P[a] - P[b], P[a + 1] - P[b + 1], P[a + 2] - P[b + 2]), Math.hypot(P[b] - P[c], P[b + 1] - P[c + 1], P[b + 2] - P[c + 2]), Math.hypot(P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]));
    const N = Math.max(1, Math.ceil(L / step));
    for (let u = 0; u <= N; u++) for (let w = 0; w <= N - u; w++) {
      const wu = u / N, wv = w / N, ww = 1 - wu - wv, y = P[a + 1] * ww + P[b + 1] * wu + P[c + 1] * wv;
      if (y <= top) add(P[a] * ww + P[b] * wu + P[c] * wv, y, P[a + 2] * ww + P[b + 2] * wu + P[c + 2] * wv);
    }
  }
  // A cell keeps each run of height it has bark in, apart: the flare at a trunk's foot and a limb crossing the same
  // cell three metres up are two boxes, not one column from the ground to the limb (an invisible post).
  const pad = step * 0.5, pieces = [];
  for (const [key, e] of map) {
    const ys = e.ys.sort((a, b) => a - b);
    let y0 = ys[0];
    for (let i = 1; i <= ys.length; i++) {
      if (i < ys.length && ys[i] - ys[i - 1] < gap) continue;
      pieces.push({ i: Math.floor(key / 1024) - 512, k: (key % 1024) - 512, x0: e.x0, x1: e.x1, z0: e.z0, z1: e.z1, y0: y0 - pad, y1: ys[i - 1] + pad });
      if (i < ys.length) y0 = ys[i];
    }
  }
  // Neighbours along x at about the same heights join, up to three cells (a long box would grow when turned).
  pieces.sort((a, b) => a.k - b.k || a.i - b.i || a.y0 - b.y0);
  const out = [], open = [];
  const emit = (r) => out.push([(r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2, (r.x1 - r.x0) / 2 + pad, (r.z1 - r.z0) / 2 + pad, r.y0, r.y1]);
  for (const p of pieces) {
    for (let j = open.length - 1; j >= 0; j--) if (open[j].k !== p.k || open[j].i < p.i - 1) { emit(open[j]); open.splice(j, 1); }
    const r = open.find((q) => q.i === p.i - 1 && q.n < 3 && Math.abs(q.y0 - p.y0) < 0.35 && Math.abs(q.y1 - p.y1) < 0.35);
    if (r) { r.i = p.i; r.n++; r.x0 = Math.min(r.x0, p.x0); r.x1 = Math.max(r.x1, p.x1); r.z0 = Math.min(r.z0, p.z0); r.z1 = Math.max(r.z1, p.z1); r.y0 = Math.min(r.y0, p.y0); r.y1 = Math.max(r.y1, p.y1); }
    else open.push({ ...p, n: 1 });
  }
  for (const r of open) emit(r);
  return out;
}

/**
 * Where a plant's roots reach out along the ground: bark vertices near the foot (below `top`) and more than `minR`
 * from the axis, one per 0.5 m square ([x, y, z], own frame, unscaled). On a slope a tree sinks until none of them
 * hangs over the soil downhill.
 */
function rootFeet(mesher, top = 0.35, minR = 0.8) {
  const P = mesher.pos, cells = new Map();
  for (let i = 0; i < P.length; i += 3) {
    const x = P[i], y = P[i + 1], z = P[i + 2];
    if (y > top || Math.hypot(x, z) < minR) continue;
    const key = Math.round(x * 2) * 4096 + Math.round(z * 2), e = cells.get(key);
    if (!e || y > e[1]) cells.set(key, [x, y, z]);
  }
  return [...cells.values()];
}

/** A bush's one collider: the spread of its stems between the ground and waist height, a little inside it. */
function stemColumn(mesher, lo = 0.15, hi = 1.2) {
  const P = mesher.pos;
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let i = 0; i < P.length; i += 3) {
    if (P[i + 1] < lo || P[i + 1] > hi) continue;
    x0 = Math.min(x0, P[i]); x1 = Math.max(x1, P[i]); z0 = Math.min(z0, P[i + 2]); z1 = Math.max(z1, P[i + 2]);
  }
  if (!(x1 > x0)) return [];
  return [[(x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) * 0.4, (z1 - z0) * 0.4, -0.1, hi]];
}

/**
 * Buttress roots: upright plank fins, thick at the foot and thin along a rounded top edge, that leave the trunk a
 * few metres up, fall away in a concave curve, wander a little sideways and run on as surface roots into the soil.
 * Each fin is a mesh of its own section swept along its path (vertical, not turned with the path's slope). The
 * parts that stand above the ground go into `roots` as [x, z, r, h] columns for collision.
 */
function buttresses(bark, rnd, { trunkR, H, color, roots }) {
  const nb = 4 + ((rnd() * 3) | 0);
  const S = 14;
  const F = [0, 0.22, 0.45, 0.66, 0.82, 0.93];
  const zero = () => [0, 0];
  for (let b = 0; b < nb; b++) {
    const ang = b / nb * TAU + (rnd() - 0.5) * 0.7;
    const reach = trunkR * (3.4 + rnd() * 3.0);
    const topH = H * (0.07 + rnd() * 0.05);
    const foot = trunkR * (0.3 + rnd() * 0.14);           // half-thickness at the foot of the fin, by the trunk
    const wig = (rnd() - 0.5) * trunkR * 1.6, ph = rnd() * TAU, curl = (rnd() - 0.5) * 0.7;
    const tail = reach * (0.5 + rnd() * 0.4), tailWig = (rnd() - 0.5) * 0.9, tailPh = rnd() * TAU;
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const path = [];
    for (let i = 0; i <= S; i++) {
      const u = i / S, r0 = trunkR * 0.3 + reach * u;
      const lat = Math.sin(u * Math.PI * 1.25 + ph) * wig * u + curl * u * u * reach * 0.22;
      path.push([ca * r0 - sa * lat, sa * r0 + ca * lat, u]);
    }
    const topAt = (u) => topH * Math.pow(1 - u, 1.75) + 0.2 * (1 - 0.6 * u);
    const rows = [];
    for (let i = 0; i <= S; i++) {
      const [px, pz, u] = path[i], a = path[Math.max(0, i - 1)], c = path[Math.min(S, i + 1)];
      let tx = c[0] - a[0], tz = c[1] - a[1];
      const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
      const lx = -tz, lz = tx, top = topAt(u), bot = -0.45 - u * 0.5;
      const hb = foot * (1 - 0.55 * u) + 0.05, ht = 0.03 + 0.025 * (1 - u);
      const sec = F.map((f) => [-(ht + (hb - ht) * Math.pow(1 - f, 1.7)), bot + (top - bot) * f]);
      sec.push([0, top]);
      for (let k = F.length - 1; k >= 0; k--) sec.push([-sec[k][0], sec[k][1]]);
      rows.push(sec.map(([w, y]) => [px + lx * w, y, pz + lz * w]));
    }
    // Normals from the grid; the index order follows whichever way they face out.
    const R = rows.length, K = rows[0].length, base = bark.count, i0 = bark.idx.length;
    const nAt = (i, k) => {
      const p0 = rows[i][Math.max(0, k - 1)], p1 = rows[i][Math.min(K - 1, k + 1)], q0 = rows[Math.max(0, i - 1)][k], q1 = rows[Math.min(R - 1, i + 1)][k];
      return norm(cross([p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], [q1[0] - q0[0], q1[1] - q0[1], q1[2] - q0[2]]));
    };
    const mi = Math.min(R - 1, 2), left = rows[mi][1], right = rows[mi][K - 2], probe = nAt(mi, 1);
    const flip = probe[0] * (left[0] - right[0]) + probe[1] * (left[1] - right[1]) + probe[2] * (left[2] - right[2]) < 0 ? -1 : 1;
    let v = 0;
    for (let i = 0; i < R; i++) {
      if (i) { const p = rows[i][F.length], q = rows[i - 1][F.length]; v += Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) / 1.4; }
      let s = 0;
      for (let k = 0; k < K; k++) {
        if (k) { const p = rows[i][k], q = rows[i][k - 1]; s += Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); }
        const n = nAt(i, k), p = rows[i][k];
        const ao = 0.5 + 0.32 * Math.min(1, Math.max(0, p[1] / Math.max(0.5, topH)));
        bark.vert(p, [n[0] * flip, n[1] * flip, n[2] * flip], s / 1.4, v, color(ao), zero());
      }
    }
    for (let i = 0; i < R - 1; i++) for (let k = 0; k < K - 1; k++) {
      const a0 = base + i * K + k, a1 = a0 + 1, b0 = a0 + K, b1 = b0 + 1;
      if (flip > 0) bark.idx.push(a0, a1, b0, a1, b1, b0);
      else bark.idx.push(a0, b0, a1, a1, b0, b1);
    }
    bark.raws.push({ v0: base, v1: bark.count, i0, i1: bark.idx.length });
    // The surface root the fin runs on into, diving as it goes so it ends under the soil on a slope.
    {
      const end = path[S], rp = [], rr = [];
      for (let j = 0; j <= 6; j++) {
        const w = j / 6, lat = Math.sin(w * 2.6 + tailPh) * tailWig * w;
        rp.push([end[0] + ca * tail * w - sa * lat, 0.02 - w * w * 0.55 - w * 0.12, end[1] + sa * tail * w + ca * lat]);
        rr.push(Math.max(0.03, (0.12 + foot * 0.18) * (1 - w * 0.8)));
      }
      bark.sweep(rp, rr, 6, color(0.6), zero, 1);
      // Collision: columns along the fin while it stands above shin height.
      for (let i = 1; i < S; i++) {
        const [px, pz, u] = path[i], h = topAt(u);
        if (h < 0.32) break;
        if (Math.hypot(px, pz) < trunkR * 1.05) continue;
        roots.push([px, pz, Math.max(0.12, foot * (1 - 0.55 * u) + 0.02), h]);
      }
    }
  }
}

// ────────────────────────────────────────────────────────────────────────────────────
// Materials
// ────────────────────────────────────────────────────────────────────────────────────
/** Wind, plant motion and the player's push, shared by every plant material. */
function windChunk(kind) {
  return `
    {
      vec4 wp4 = vec4(transformed, 1.0);
      vec4 org4 = vec4(0.0, 0.0, 0.0, 1.0);
      mat3 basis = mat3(1.0);
      #ifdef USE_BATCHING
        wp4 = batchingMatrix * wp4; org4 = batchingMatrix * org4; basis = mat3(batchingMatrix);
      #endif
      #ifdef USE_INSTANCING
        wp4 = instanceMatrix * wp4; org4 = instanceMatrix * org4; basis = mat3(instanceMatrix);
      #endif
      vec3 wp = (modelMatrix * wp4).xyz, org = (modelMatrix * org4).xyz;
      float on = step(0.5, uMotion);
      vec2 wdir = normalize(vec2(0.8, 0.55));
      float ph = dot(org.xz, vec2(0.071, 0.053));
      float gust = 0.55 + 0.45 * sin(uWind * 0.63 + dot(org.xz, wdir) * 0.045) * sin(uWind * 0.21 + ph * 3.0);
      float swayA = wind.x * (sin(uWind * 1.1 + ph * 6.0) * 0.6 + 0.4) * gust;
      vec3 d = vec3(wdir.x, 0.0, wdir.y) * swayA * ${kind === "grass" ? "0.12" : "0.35"};
      float fl = wind.y * (sin(uWind * 6.3 + wp.x * 2.7 + wp.z * 1.9 + wp.y * 3.1) * 0.6 + sin(uWind * 9.7 + wp.y * 5.0) * 0.4);
      d += vec3(-wdir.y, 0.6, wdir.x) * fl * ${kind === "grass" ? "0.05" : "0.07"} * (0.5 + gust);
      ${kind === "grass" || kind === "leaf" ? `
      // The player parts low plants: pushed away, never through.
      vec2 away = wp.xz - uPush.xy;
      float pd = length(away);
      float low = 1.0 - smoothstep(0.9, 2.2, wp.y - org.y);
      d.xz += away / max(pd, 0.05) * smoothstep(1.3, 0.15, pd) * uPush.z * wind.y * low * 0.55;
      d.y -= smoothstep(1.3, 0.15, pd) * uPush.z * wind.y * low * 0.25;` : ""}
      d *= on;
      ${kind === "grass" ? `
      // Shrink into the ground with distance instead of popping out.
      float fade = 1.0 - smoothstep(uGrassFar * 0.62, uGrassFar, distance(org, cameraPosition));
      d.y -= (wp.y - org.y) * (1.0 - fade);` : ""}
      // World offset back into the plant's own frame (rotation and uniform scale only).
      float s2 = max(dot(basis[0], basis[0]), 1e-6);
      transformed += (transpose(basis) * d) / s2;
    }`;
}

/** The moving vertex shader every plant material shares. */
function plantVertex(shader, kind, uniforms) {
  Object.assign(shader.uniforms, uniforms);
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", `#include <common>
      attribute vec2 wind;
      uniform float uWind; uniform float uMotion; uniform vec3 uPush; uniform float uGrassFar;`)
    .replace("#include <begin_vertex>", `#include <begin_vertex>
      ${windChunk(kind)}`);
}

/** Where a leaf's outline is cut: half way with one sample a pixel, almost nothing with several (they take the edge). */
const leafCut = { value: 0.5 };
/** Under multisampling a leaf's outline goes to the samples (alpha to coverage), so its edge is smooth, not stepped. */
function cutForSamples(mesh) {
  const draw = mesh.onBeforeRender;
  mesh.onBeforeRender = function (renderer, ...rest) {
    leafCut.value = renderer.getRenderTarget()?.samples ? 0.04 : 0.5;
    return draw.call(this, renderer, ...rest);
  };
}

function plantMaterial(THREE, kind, uniforms, opts = {}) {
  let m;
  if (kind === "leaf" || kind === "grass") {
    const { map, normalMap } = leafAtlas(THREE);
    m = new THREE.MeshStandardMaterial({
      map, normalMap, normalScale: new THREE.Vector2(0.9, 0.9), alphaTest: 0.5, side: THREE.DoubleSide,
      vertexColors: true, roughness: kind === "grass" ? 0.85 : 0.72, metalness: 0,
    });
  } else {
    const { map, normalMap } = barkTexture(THREE, opts.bark || "fissured");
    m = new THREE.MeshStandardMaterial({ map, normalMap, normalScale: new THREE.Vector2(1.4, 1.4), vertexColors: true, roughness: 0.93, metalness: 0 });
  }
  m.shadowSide = THREE.DoubleSide;
  m.onBeforeCompile = (shader) => {
    plantVertex(shader, kind, uniforms);
    shader.uniforms.uCut = leafCut;
    if (kind === "leaf" || kind === "grass") {
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>
          uniform vec3 uSunDir; uniform vec3 uSunColor; uniform float uTrans; uniform float uCut;`)
        // Keep coverage into the distance: scale alpha by the mip level, then sharpen it around the cut.
        .replace("#include <alphatest_fragment>", `
          {
            vec2 tsz = vec2(${ATLAS.toFixed(1)});
            vec2 dx = dFdx(vMapUv * tsz), dy = dFdy(vMapUv * tsz);
            float mip = max(0.0, 0.5 * log2(max(dot(dx, dx), dot(dy, dy))));
            diffuseColor.a *= 1.0 + mip * 0.28;
            diffuseColor.a = clamp((diffuseColor.a - 0.5) / max(fwidth(diffuseColor.a), 0.0001) + 0.5, 0.0, 1.0);
            if (diffuseColor.a < uCut) discard;
          }`)
        // Leaves are lit from their bent normals on both faces: never flipped inside out on the back side.
        .replace("#include <normal_fragment_begin>", `#include <normal_fragment_begin>
          faceDirection = 1.0;
          normal = normalize(vNormal);
          nonPerturbedNormal = normal;
          #if defined(USE_NORMALMAP_TANGENTSPACE) && !defined(USE_TANGENT)
            tbn = getTangentFrame(-vViewPosition, normal, vNormalMapUv);
          #endif`)
        // Leaves are waxy, not mirrors: a card seen edge-on would otherwise catch the whole sky as a white sheen.
        .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
          reflectedLight.indirectSpecular *= 0.3;
          reflectedLight.directSpecular *= 0.55;`)
        // Light through the leaf when the sun is behind it, scaled by the baked occlusion.
        .replace("#include <opaque_fragment>", `
          {
            vec3 toFrag = normalize(-vViewPosition);
            vec3 sunV = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz);
            float back = pow(max(dot(toFrag, sunV), 0.0), 3.5);
            float wrap = max(0.0, dot(normal, sunV) * 0.5 + 0.5);
            float occ = clamp(vColor.g, 0.0, 1.2);
            outgoingLight += diffuseColor.rgb * uSunColor * (back * 1.6 + wrap * 0.18) * uTrans * occ * occ;
          }
          #include <opaque_fragment>`);
    }
  };
  m.customProgramCacheKey = () => "flora-v3-" + kind + (opts.bark || "");
  m.alphaToCoverage = kind !== "bark";
  m.userData.shared = m.userData._cachedShared = true;
  m.userData.footstepSurface = kind === "bark" ? "wood" : "grass";
  return m;
}

// ────────────────────────────────────────────────────────────────────────────────────
// The flora kit
// ────────────────────────────────────────────────────────────────────────────────────
export function createFlora(THREE, { sunDir = [0.4, 0.8, 0.4], sunColor = 0xfff0d6, translucency = 1 } = {}) {
  const uniforms = {
    uWind: { value: 0 }, uMotion: { value: 1 }, uPush: { value: new THREE.Vector3(0, 0, 0) }, uGrassFar: { value: 40 },
    uSunDir: { value: new THREE.Vector3(...sunDir).normalize() }, uSunColor: { value: new THREE.Color(sunColor) }, uTrans: { value: translucency },
  };
  const leafMat = plantMaterial(THREE, "leaf", uniforms);
  const grassMat = plantMaterial(THREE, "grass", uniforms);
  const barkMats = {};
  const barkMat = (kind) => barkMats[kind] || (barkMats[kind] = plantMaterial(THREE, "bark", uniforms, { bark: kind }));
  // Variants are shared across rebuilds of the same map (same species, same seeds).
  const variantCache = new Map();
  function variants(name, count, fullHeight) {
    const key = name + ":" + count + ":" + fullHeight;
    if (variantCache.has(key)) return variantCache.get(key);
    const spec = SPECIES[name], list = [];
    for (let v = 0; v < count; v++) {
      const seed = (name.length * 7919 + v * 104729 + 17) >>> 0;
      const near = grow(spec, seed);
      list.push({
        spec, name,
        near: { leaf: near.leaf.count ? near.leaf.geometry(THREE) : null, bark: near.bark.count ? barkLevel(THREE, near.bark, 0) : null },
        leafFar: near.far ? near.far.geometry(THREE) : null,
        // The same tree for further off (null once nothing of it is as wide as a third of a pixel).
        far: near.bark.count ? BARK_PIXELS.slice(1).map((_, k) => barkLevel(THREE, near.bark, k + 1)) : [],
        trunkR: near.trunkR, clearH: near.clearH, H: near.H, roots: near.roots || [], feet: rootFeet(near.bark),
        // Ferns stay soft. In a garden seen from multiple storeys, fit
        // individual branches of shrubs as well as full-height trees.
        cols: !near.bark.count || spec.form === "fern" || spec.form === "bigleaf" ? []
          : spec.form === "bush" && !fullHeight ? stemColumn(near.bark)
          : barkColumns(near.bark, .35, fullHeight ? Infinity : BODY_TOP / .65),
      });
    }
    variantCache.set(key, list);
    return list;
  }

  /**
   * One leaf geometry per variant, and its bark at each level (BARK_PIXELS). BatchedMesh frustum-culls each instance
   * independently for the main camera, water and the static sun bake; the bake always draws the finest bark.
   */
  function plant(list, { variantsPer = 4, fullHeight = false, groundAt = null } = {}) {
    const group = new THREE.Group();
    group.name = "flora";
    const byBark = new Map();
    // Collect the geometries the list needs.
    const need = new Map();
    for (const p of list) if (!need.has(p.species)) need.set(p.species, variants(p.species, variantsPer, fullHeight));
    let leafV = 0, leafI = 0;
    const barkSize = new Map();
    for (const vs of need.values()) for (const v of vs) {
      const lod = v.near;
      for (const g of [lod.leaf, v.leafFar]) if (g) { leafV += g.attributes.position.count; leafI += g.index.count; }
      if (lod.bark) { const k = v.spec.bark || "fissured", s = barkSize.get(k) || [0, 0]; for (const g of [lod.bark, ...v.far]) if (g) { s[0] += g.attributes.position.count; s[1] += g.index.count; } barkSize.set(k, s); }
    }
    const count = list.length;
    const leafBM = leafV ? new THREE.BatchedMesh(count, leafV, leafI, leafMat) : null;
    if (leafBM) { leafBM.castShadow = true; leafBM.receiveShadow = true; leafBM.raycast = () => {}; levelPlants(leafBM); cutForSamples(leafBM); group.add(leafBM); }
    for (const [k, s] of barkSize) {
      const bm = new THREE.BatchedMesh(count, s[0], s[1], barkMat(k));
      bm.castShadow = bm.receiveShadow = true; bm.raycast = () => {};
      levelPlants(bm);
      group.add(bm); byBark.set(k, bm);
    }
    // Register geometries: per variant, one id in each batched mesh.
    const ids = new Map();
    for (const [name, vs] of need) ids.set(name, vs.map((v) => {
      const bm = byBark.get(v.spec.bark || "fissured");
      return {
        v,
        leaf: v.near.leaf && leafBM.addGeometry(v.near.leaf),
        leafFar: v.leafFar && leafBM.addGeometry(v.leafFar),
        bark: v.near.bark && bm.addGeometry(v.near.bark),
        levels: v.near.bark && v.far.map((g) => g && bm.addGeometry(g)),
        bm,
      };
    }));
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s3 = new THREE.Vector3(), p3 = new THREE.Vector3(), yAxis = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
    const colliders = [];
    list.forEach((p, n) => {
      const vs = ids.get(p.species), pick = vs[(p.variant ?? n) % vs.length], v = pick.v;
      const sc = p.scale ?? 1, yaw = p.yaw ?? ((n * 2.39996) % TAU);
      // On a slope, surface roots laid out level from the foot hang in the air downhill: sink a tree that stands on
      // the terrain until its highest-hanging root meets the soil (uphill they go under it, as roots do).
      if (groundAt && p.onTerrain && v.feet.length) {
        const c0 = Math.cos(yaw), s0 = Math.sin(yaw);
        let drop = 0;
        for (const [lx, ly, lz] of v.feet) drop = Math.max(drop, p.y + ly * sc - 0.02 - groundAt(p.x + (lx * c0 + lz * s0) * sc, p.z + (lz * c0 - lx * s0) * sc));
        p.y -= Math.min(drop, 3);
      }
      q.setFromAxisAngle(yAxis, yaw); s3.set(sc, sc, sc); p3.set(p.x, p.y, p.z);
      m4.compose(p3, q, s3);
      if (pick.leaf != null) {
        const id = leafBM.addInstance(pick.leaf);
        leafBM.setMatrixAt(id, m4);
        const k = 0.9 + ((n * 0.6180339) % 1) * 0.2, hueK = ((n * 0.3819) % 1 - 0.5) * 0.1;
        col.setRGB(k * (1 + hueK), k, k * (1 - hueK * 1.5));
        leafBM.setColorAt(id, col);
        if (pick.leafFar != null) leafBM.userData.trees.push({ id, levels: [pick.leaf, pick.leafFar], steps: LEAF_FAR, at: 0, scale: 1, x: p.x, z: p.z, y0: p.y, y1: p.y + v.H * sc, r: v.H * sc });
      }
      if (pick.bark != null) {
        const id = pick.bm.addInstance(pick.bark), box = v.near.bark.boundingBox;
        pick.bm.setMatrixAt(id, m4);
        pick.bm.userData.trees.push({ id, levels: [pick.bark, ...pick.levels], steps: BARK_PIXELS, at: 0, scale: sc, x: p.x, z: p.z, y0: p.y + box.min.y * sc, y1: p.y + box.max.y * sc,
          r: Math.max(-box.min.x, box.max.x, -box.min.z, box.max.z) * sc });
      }
      // Up to head height and a jump, the bark itself in columns (the trunk's lean, the flare at its foot, a second
      // stem, buttress fins, a low limb), turned and scaled with the tree (three.js yaw: x' = x cos + z sin,
      // z' = z cos - x sin). Above that a box up the trunk, for bullets.
      const cy = Math.cos(yaw), sy = Math.sin(yaw), ac = Math.abs(cy), as = Math.abs(sy), reach = fullHeight ? Infinity : BODY_TOP / sc;
      if (v.cols.length) {
        for (const [lx, lz, hx, hz, y0, y1] of v.cols) {
          if (y0 > reach || y1 * sc < 0.3) continue;
          colliders.push({ x: p.x + (lx * cy + lz * sy) * sc, z: p.z + (lz * cy - lx * sy) * sc, y0: p.y + y0 * sc, y1: p.y + Math.min(y1, reach) * sc,
            hx: (ac * hx + as * hz) * sc, hz: (as * hx + ac * hz) * sc, species: p.species });
        }
        if (!fullHeight && v.clearH * sc > BODY_TOP) colliders.push({ x: p.x, z: p.z, y0: p.y + BODY_TOP, y1: p.y + v.clearH * sc, hx: v.trunkR * sc, hz: v.trunkR * sc, species: p.species });
      } else if (v.trunkR > 0) colliders.push({ x: p.x, z: p.z, y: p.y, r: v.trunkR * sc * 1.15, h: Math.max(2.5, v.clearH * sc), species: p.species });
    });
    return { group, colliders };

  }

  /**
   * Grass over a heightfield: crossed cards in 16 m tiles wherever `density(x, z)` (0..1) says so.
   * Returns { group, tick(cameraPosition) } (tiles far from the camera are hidden).
   */
  function grass(field, { x0, z0, x1, z1, density, spacing = 0.55, size = [0.45, 0.8], tile = 16, seed = 5, tint = [1, 1, 1] }) {
    const group = new THREE.Group();
    group.name = "grass";
    // One clump: three crossed cards around the origin.
    const M = new Mesher(), r = rectOf(CELL.grass);
    for (let k = 0; k < 3; k++) {
      const a = k * Math.PI / 3, side = [Math.cos(a), 0, Math.sin(a)];
      M.card([0, -0.02, 0], [0, 1, 0], side, 1, 0.75, r, [1, 1, 1], (qq) => norm([qq[0] * 0.3, 1, qq[2] * 0.3]), [0.15, 1]);
    }
    const clump = M.geometry(THREE);
    const rnd = rngFor(seed);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s3 = new THREE.Vector3(), p3 = new THREE.Vector3(), yAxis = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
    const tiles = [];
    for (let tz = z0; tz < z1; tz += tile) for (let tx = x0; tx < x1; tx += tile) {
      const pts = [];
      for (let z = tz; z < Math.min(z1, tz + tile); z += spacing) for (let x = tx; x < Math.min(x1, tx + tile); x += spacing) {
        const px = x + (rnd() - 0.5) * spacing * 1.2, pz = z + (rnd() - 0.5) * spacing * 1.2, d = density(px, pz);
        if (d <= 0 || rnd() > d) continue;
        pts.push([px, field.heightAt(px, pz), pz, d]);
      }
      if (!pts.length) continue;
      const im = new THREE.InstancedMesh(clump, grassMat, pts.length);
      pts.forEach(([px, py, pz, d], i) => {
        const sc = size[0] + rnd() * (size[1] - size[0]) * (0.6 + d * 0.4);
        q.setFromAxisAngle(yAxis, rnd() * TAU); s3.set(sc * (0.8 + rnd() * 0.5), sc, sc * (0.8 + rnd() * 0.5)); p3.set(px, py, pz);
        im.setMatrixAt(i, m4.compose(p3, q, s3));
        const k = 0.82 + rnd() * 0.3, dry = rnd() * 0.12;
        im.setColorAt(i, col.setRGB(k * tint[0] * (1 + dry), k * tint[1], k * tint[2] * (1 - dry)));
      });
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();
      im.castShadow = false; im.receiveShadow = true; im.raycast = () => {};
      cutForSamples(im);
      im.userData.center = [tx + tile / 2, tz + tile / 2];
      group.add(im); tiles.push(im);
    }
    let last = 0;
    const tick = (cam) => {
      const now = performance.now();
      if (now - last < 200) return;
      last = now;
      const far = uniforms.uGrassFar.value + tile;
      for (const t of tiles) { const [cx, cz] = t.userData.center; t.visible = uniforms.uGrassFar.value > 1 && Math.hypot(cx - cam.x, cz - cam.z) < far; }
    };
    return { group, tick };
  }

  /** Per-frame: wind clock, motion level (0 still, 1 wind, 2 wind + push), the player's position. */
  function update(t, quality, player) {
    uniforms.uWind.value = t % 3600;
    uniforms.uMotion.value = quality;
    if (player) uniforms.uPush.value.set(player.x, player.z, quality > 1.5 ? 1 : 0);
    else uniforms.uPush.value.z = 0;
  }
  function setGrassRange(m) { uniforms.uGrassFar.value = m; }
  function setSun(dir, color) { uniforms.uSunDir.value.set(dir[0], dir[1], dir[2]).normalize(); if (color != null) uniforms.uSunColor.value.set(color); }

  return { plant, grass, update, setGrassRange, setSun, uniforms, SPECIES, materials: { leaf: leafMat, grass: grassMat, bark: barkMat } };
}
