/*
 * Real ground for the outdoor maps: a heightfield you walk, shoot and take cover behind.
 *
 *   noise        seeded gradient noise, fbm and ridged fbm for shaping land
 *   Heightfield  a regular grid of heights. heightAt() follows the drawn triangles exactly, so feet
 *                never float or sink; raycast() marches the surface for bullets and sight lines
 *   ground       procedural ground textures (forest floor, meadow, dirt, rock, sand, gravel, mud,
 *                ash, scrub, moss), drawn at 1024 px with a height channel and a normal map, packed
 *                into two texture arrays
 *   material     a splat material: four layers per map blended by vertex weights, sharpened by each
 *                layer's own height (stones poke through mud, grass fills the hollows), rock mapped
 *                triplanar on steep faces so cliffs do not stretch, large-scale colour variation so
 *                nothing tiles, and baked cavity occlusion in the vertex colour
 *   meshes       the field cut into 32 m chunks (frustum culled) plus a coarse far ring for the view
 *   proxies      raycast stand-ins: one for the whole heightfield, one for any number of boxes
 *                (a grid walk), so merged scenery can block bullets without a mesh per box
 *   rocks        boulders and outcrops, noise-shaped, with the same rock surface
 *
 * Everything is generated in code; textures are cached at module level and shared by every map.
 */
import { rngFor, fbm } from "./gauntlet-surfaces.js?v=20261221-yard-v2";

const TAU = Math.PI * 2;

// ────────────────────────────────────────────────────────────────────────────────────
// Noise
// ────────────────────────────────────────────────────────────────────────────────────
/** Seeded 2D gradient noise in about [-1, 1]. */
export function makeNoise(seed = 1) {
  const rnd = rngFor(seed * 7919 + 17);
  const perm = new Uint16Array(512), gx = new Float32Array(256), gy = new Float32Array(256);
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  for (let i = 0; i < 256; i++) { const a = rnd() * TAU; gx[i] = Math.cos(a); gy[i] = Math.sin(a); }
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  function n2(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const X = xi & 255, Y = yi & 255;
    const g = (ix, iy, dx, dy) => { const h = perm[ix + perm[iy]]; return gx[h] * dx + gy[h] * dy; };
    const a = g(X, Y, xf, yf), b = g(X + 1, Y, xf - 1, yf), c = g(X, Y + 1, xf, yf - 1), d = g(X + 1, Y + 1, xf - 1, yf - 1);
    const u = fade(xf), v = fade(yf);
    return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 1.414;
  }
  function fbm2(x, y, oct = 5, lac = 2.0, gain = 0.5) {
    let s = 0, amp = 1, f = 1, norm = 0;
    for (let o = 0; o < oct; o++) { s += n2(x * f + o * 17.3, y * f - o * 9.1) * amp; norm += amp; amp *= gain; f *= lac; }
    return s / norm;
  }
  /** Ridged fbm in [0, 1]: sharp crests, like eroded ridgelines. */
  function ridge2(x, y, oct = 5, lac = 2.0, gain = 0.5) {
    let s = 0, amp = 1, f = 1, norm = 0, w = 1;
    for (let o = 0; o < oct; o++) {
      let v = 1 - Math.abs(n2(x * f + o * 31.7, y * f + o * 7.7));
      v *= v; v *= w; w = Math.min(1, Math.max(0, v * 1.6));
      s += v * amp; norm += amp; amp *= gain; f *= lac;
    }
    return s / norm;
  }
  return { n2, fbm2, ridge2 };
}

export const smooth = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;

/** Distance from point to a polyline [[x, z], ...] and the parameter (in metres along it). */
export function polylineDistance(pts, x, z) {
  let best = Infinity, along = 0, acc = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1, len = Math.sqrt(l2);
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
    const px = ax + dx * t, pz = az + dz * t, d = Math.hypot(x - px, z - pz);
    if (d < best) { best = d; along = acc + t * len; }
    acc += len;
  }
  return { d: best, along };
}

/**
 * Distance to a set of polylines, precomputed on a grid: `d(x, z)` (bilinear) and `along(x, z)` (metres along the
 * nearest line, nearest cell). Cells further than `maxD` read `maxD`. Outside the grid it falls back to the exact
 * polyline distance. Building is O(segments × (2·maxD / cell)²); a lookup is a few array reads.
 */
export function distanceField(lines, { x0, z0, x1, z1, cell = 1, maxD = 20 }) {
  const nx = Math.ceil((x1 - x0) / cell) + 1, nz = Math.ceil((z1 - z0) / cell) + 1;
  const D = new Float32Array(nx * nz).fill(maxD), A = new Float32Array(nx * nz);
  for (const pts of lines) {
    let acc = 0;
    for (let s = 0; s + 1 < pts.length; s++) {
      const [ax, az] = pts[s], [bx, bz] = pts[s + 1];
      const vx = bx - ax, vz = bz - az, l2 = vx * vx + vz * vz || 1e-9, len = Math.sqrt(l2);
      const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - maxD - x0) / cell)), i1 = Math.min(nx - 1, Math.ceil((Math.max(ax, bx) + maxD - x0) / cell));
      const j0 = Math.max(0, Math.floor((Math.min(az, bz) - maxD - z0) / cell)), j1 = Math.min(nz - 1, Math.ceil((Math.max(az, bz) + maxD - z0) / cell));
      for (let j = j0; j <= j1; j++) {
        const z = z0 + j * cell;
        for (let i = i0; i <= i1; i++) {
          const x = x0 + i * cell;
          let t = ((x - ax) * vx + (z - az) * vz) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
          const dx = ax + vx * t - x, dz = az + vz * t - z, d = Math.sqrt(dx * dx + dz * dz), k = j * nx + i;
          if (d < D[k]) { D[k] = d; A[k] = acc + t * len; }
        }
      }
      acc += len;
    }
  }
  const exact = (x, z) => {
    let best = { d: Infinity, along: 0 };
    for (const pts of lines) { const r = polylineDistance(pts, x, z); if (r.d < best.d) best = r; }
    return best;
  };
  const inside = (x, z) => x >= x0 && z >= z0 && x < x0 + (nx - 1) * cell && z < z0 + (nz - 1) * cell;
  function d(x, z) {
    if (!inside(x, z)) return exact(x, z).d;
    const fx = (x - x0) / cell, fz = (z - z0) / cell, i = Math.floor(fx), j = Math.floor(fz), tx = fx - i, tz = fz - j, k = j * nx + i;
    return (D[k] * (1 - tx) + D[k + 1] * tx) * (1 - tz) + (D[k + nx] * (1 - tx) + D[k + nx + 1] * tx) * tz;
  }
  function along(x, z) {
    if (!inside(x, z)) return exact(x, z).along;
    return A[Math.round((z - z0) / cell) * nx + Math.round((x - x0) / cell)];
  }
  return { d, along, at: (x, z) => (inside(x, z) ? { d: d(x, z), along: along(x, z) } : exact(x, z)) };
}

/**
 * A quick "is anything here" test for many axis-aligned rectangles: [cx, cz, hx, hz] entries bucketed in a
 * coarse grid. `hit(x, z, margin)` grows every rectangle by `margin` (which must stay under `bucket`).
 */
export function rectIndex(rects, bucket = 8) {
  const map = new Map(), key = (i, j) => i * 73856093 ^ j * 19349663;
  for (const r of rects) {
    const [cx, cz, hx, hz] = r;
    for (let i = Math.floor((cx - hx - bucket) / bucket); i <= Math.floor((cx + hx + bucket) / bucket); i++)
      for (let j = Math.floor((cz - hz - bucket) / bucket); j <= Math.floor((cz + hz + bucket) / bucket); j++) {
        const k = key(i, j); let l = map.get(k); if (!l) map.set(k, l = []); l.push(r);
      }
  }
  return {
    hit(x, z, m = 0) {
      const l = map.get(key(Math.floor(x / bucket), Math.floor(z / bucket)));
      if (!l) return false;
      for (const [cx, cz, hx, hz] of l) if (Math.abs(x - cx) < hx + m && Math.abs(z - cz) < hz + m) return true;
      return false;
    },
  };
}

/** A smooth curve through control points (Catmull-Rom), sampled every ~`step` metres. */
export function spline(ctrl, step = 2) {
  const out = [];
  for (let i = 0; i < ctrl.length - 1; i++) {
    const p0 = ctrl[Math.max(0, i - 1)], p1 = ctrl[i], p2 = ctrl[i + 1], p3 = ctrl[Math.min(ctrl.length - 1, i + 2)];
    const n = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(ctrl[ctrl.length - 1].slice());
  return out;
}

// ────────────────────────────────────────────────────────────────────────────────────
// Heightfield
// ────────────────────────────────────────────────────────────────────────────────────
export class Heightfield {
  /** A grid of (nx + 1) × (nz + 1) heights, `cell` metres apart, starting at (x0, z0). */
  constructor({ x0, z0, cell, nx, nz }) {
    this.x0 = x0; this.z0 = z0; this.cell = cell; this.nx = nx; this.nz = nz;
    this.h = new Float32Array((nx + 1) * (nz + 1));
    this.maxY = 0; this.minY = 0;
  }
  fill(fn) {
    const { nx, nz, cell, x0, z0, h } = this;
    let lo = Infinity, hi = -Infinity;
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const v = fn(x0 + i * cell, z0 + j * cell);
      h[j * (nx + 1) + i] = v;
      if (v < lo) lo = v; if (v > hi) hi = v;
    }
    this.minY = lo; this.maxY = hi;
    return this;
  }
  at(i, j) {
    i = i < 0 ? 0 : i > this.nx ? this.nx : i; j = j < 0 ? 0 : j > this.nz ? this.nz : j;
    return this.h[j * (this.nx + 1) + i];
  }
  /** Height on the drawn surface: each grid square is two triangles split on the (i+1, j)-(i, j+1) diagonal. */
  heightAt(x, z) {
    const u = (x - this.x0) / this.cell, v = (z - this.z0) / this.cell;
    let i = Math.floor(u), j = Math.floor(v);
    if (i < 0) i = 0; else if (i > this.nx - 1) i = this.nx - 1;
    if (j < 0) j = 0; else if (j > this.nz - 1) j = this.nz - 1;
    const fx = Math.min(1, Math.max(0, u - i)), fz = Math.min(1, Math.max(0, v - j));
    const W = this.nx + 1, k = j * W + i, H = this.h;
    const a = H[k], b = H[k + 1], c = H[k + W], d = H[k + W + 1];
    if (fx + fz <= 1) return a + (b - a) * fx + (c - a) * fz;
    return d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
  }
  /** Unit normal of the surface at (x, z) (central differences, 0.5 m apart). */
  normalAt(x, z, out = [0, 1, 0]) {
    const e = 0.5;
    const dx = this.heightAt(x + e, z) - this.heightAt(x - e, z), dz = this.heightAt(x, z + e) - this.heightAt(x, z - e);
    const l = Math.hypot(dx, 2 * e, dz);
    out[0] = -dx / l; out[1] = 2 * e / l; out[2] = -dz / l;
    return out;
  }
  /** Slope at (x, z): rise over run. */
  slopeAt(x, z) {
    const e = 0.6;
    return Math.hypot(this.heightAt(x + e, z) - this.heightAt(x - e, z), this.heightAt(x, z + e) - this.heightAt(x, z - e)) / (2 * e);
  }
  /** First t in [near, far] where the ray meets the surface, or -1. Direction must be unit length. */
  raycast(ox, oy, oz, dx, dy, dz, near = 0, far = 400) {
    if (dy > 0 && oy > this.maxY + 0.01) return -1;
    let t = near, prevT = t, prevD = oy + dy * t - this.heightAt(ox + dx * t, oz + dz * t);
    if (prevD < 0) return near;   // starting under ground: the surface is right here
    const step = Math.max(0.12, this.cell * 0.45);
    while (t < far) {
      t = Math.min(far, t + step);
      const y = oy + dy * t;
      if (dy > 0 && y > this.maxY + 0.01) return -1;
      if (dy < 0 && y < this.minY - 0.01 && prevD > 0) { /* still above: the crossing is between prev and here */ }
      const d = y - this.heightAt(ox + dx * t, oz + dz * t);
      if (d <= 0) {
        let a = prevT, b = t;
        for (let k = 0; k < 14; k++) {
          const m = (a + b) * 0.5, dm = oy + dy * m - this.heightAt(ox + dx * m, oz + dz * m);
          if (dm > 0) a = m; else b = m;
        }
        return (a + b) * 0.5;
      }
      prevT = t; prevD = d;
    }
    return -1;
  }
}

// ────────────────────────────────────────────────────────────────────────────────────
// Ground textures
// ────────────────────────────────────────────────────────────────────────────────────
const TEX = 1024;
const layerCache = new Map();

/** A 2D canvas that tiles: shapes near an edge are also drawn on the far side. */
function tileCanvas(S) {
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d", { willReadFrequently: true });
  const wrap = (x, y, r, draw) => {
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
      const px = x + ox, py = y + oy;
      if (px + r < 0 || px - r > S || py + r < 0 || py - r > S) continue;
      draw(px, py);
    }
  };
  return { c, g, wrap };
}

/** Tileable value noise as a Float32Array (0..1). */
const nz = (S, seed, oct, cells, gain = 0.55) => fbm(S, seed, oct, cells, gain);

/**
 * Build one ground layer: { rgba (Uint8Array, alpha = height), nrm (Uint8Array), rough }.
 * Recipes draw colour and height together, shape by shape, on two canvases.
 */
function makeLayer(kind, opts = {}) {
  const key = kind + JSON.stringify(opts);
  if (layerCache.has(key)) return layerCache.get(key);
  const S = TEX, rnd = rngFor(opts.seed || kind.length * 131 + 7);
  const col = tileCanvas(S), hei = tileCanvas(S);
  const g = col.g, h = hei.g;
  const base = (arr, c0, c1, hmul = 0.35, hoff = 0.1) => {
    const img = g.createImageData(S, S), himg = h.createImageData(S, S);
    for (let i = 0; i < S * S; i++) {
      const t = arr[i];
      img.data[i * 4] = c0[0] + (c1[0] - c0[0]) * t; img.data[i * 4 + 1] = c0[1] + (c1[1] - c0[1]) * t; img.data[i * 4 + 2] = c0[2] + (c1[2] - c0[2]) * t; img.data[i * 4 + 3] = 255;
      const hv = (hoff + t * hmul) * 255; himg.data[i * 4] = himg.data[i * 4 + 1] = himg.data[i * 4 + 2] = hv; himg.data[i * 4 + 3] = 255;
    }
    g.putImageData(img, 0, 0); h.putImageData(himg, 0, 0);
  };
  const rgb = (c, k = 1) => `rgb(${Math.max(0, Math.min(255, c[0] * k)) | 0},${Math.max(0, Math.min(255, c[1] * k)) | 0},${Math.max(0, Math.min(255, c[2] * k)) | 0})`;
  const grey = (v) => { const q = Math.max(0, Math.min(255, v * 255)) | 0; return `rgb(${q},${q},${q})`; };
  const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  /** A small rounded stone with a lit top and a dark rim (colour) and a dome (height). */
  const stone = (x, y, r, c, hgt = 0.75, flat = 0.75) => {
    const rot = rnd() * TAU, sx = r * (0.75 + rnd() * 0.5), sy = r * (0.6 + rnd() * 0.4);
    col.wrap(x, y, r * 1.6, (px, py) => {
      g.save(); g.translate(px, py); g.rotate(rot);
      g.fillStyle = "rgba(0,0,0,.35)"; g.beginPath(); g.ellipse(r * 0.15, r * 0.2, sx * 1.12, sy * 1.12, 0, 0, TAU); g.fill();
      const gr = g.createRadialGradient(-sx * 0.3, -sy * 0.35, 0, 0, 0, Math.max(sx, sy));
      gr.addColorStop(0, rgb(c, 1.22)); gr.addColorStop(0.7, rgb(c, 0.95)); gr.addColorStop(1, rgb(c, 0.68));
      g.fillStyle = gr; g.beginPath(); g.ellipse(0, 0, sx, sy, 0, 0, TAU); g.fill();
      g.restore();
    });
    hei.wrap(x, y, r * 1.6, (px, py) => {
      h.save(); h.translate(px, py); h.rotate(rot);
      const gr = h.createRadialGradient(0, 0, 0, 0, 0, Math.max(sx, sy));
      gr.addColorStop(0, grey(hgt)); gr.addColorStop(flat, grey(hgt * 0.9)); gr.addColorStop(1, grey(hgt * 0.45));
      h.fillStyle = gr; h.beginPath(); h.ellipse(0, 0, sx, sy, 0, 0, TAU); h.fill();
      h.restore();
    });
  };
  /** A fallen leaf: a pointed oval with a midrib, curled up a little at the edges. */
  const leaf = (x, y, len, wid, ang, c, hgt) => {
    col.wrap(x, y, len, (px, py) => {
      g.save(); g.translate(px, py); g.rotate(ang);
      g.fillStyle = "rgba(10,6,2,.28)"; g.beginPath(); g.ellipse(len * 0.06, wid * 0.4, len * 0.52, wid * 0.62, 0, 0, TAU); g.fill();
      const gr = g.createLinearGradient(-len / 2, 0, len / 2, 0);
      gr.addColorStop(0, rgb(c, 0.82)); gr.addColorStop(0.5, rgb(c, 1.06)); gr.addColorStop(1, rgb(c, 0.9));
      g.fillStyle = gr;
      g.beginPath(); g.moveTo(-len / 2, 0); g.quadraticCurveTo(0, -wid, len / 2, 0); g.quadraticCurveTo(0, wid, -len / 2, 0); g.fill();
      g.strokeStyle = rgb(c, 0.62); g.lineWidth = Math.max(0.6, wid * 0.12); g.beginPath(); g.moveTo(-len / 2, 0); g.lineTo(len / 2, 0); g.stroke();
      g.restore();
    });
    hei.wrap(x, y, len, (px, py) => {
      h.save(); h.translate(px, py); h.rotate(ang);
      h.fillStyle = grey(hgt); h.beginPath(); h.moveTo(-len / 2, 0); h.quadraticCurveTo(0, -wid, len / 2, 0); h.quadraticCurveTo(0, wid, -len / 2, 0); h.fill();
      h.strokeStyle = grey(hgt - 0.08); h.lineWidth = Math.max(0.6, wid * 0.14); h.beginPath(); h.moveTo(-len / 2, 0); h.lineTo(len / 2, 0); h.stroke();
      h.restore();
    });
  };
  /** A blade of grass seen from above and a little to the side: a thin curved taper. */
  const blade = (x, y, len, ang, c, hgt, w = 1.6) => {
    const bend = (rnd() - 0.5) * len * 0.5;
    const ex = x + Math.cos(ang) * len, ey = y + Math.sin(ang) * len, mx = (x + ex) / 2 - Math.sin(ang) * bend, my = (y + ey) / 2 + Math.cos(ang) * bend;
    col.wrap(x, y, len + 2, (px, py) => {
      const ox = px - x, oy = py - y;
      g.strokeStyle = rgb(c); g.lineWidth = w; g.lineCap = "round";
      g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo(mx + ox, my + oy, ex + ox, ey + oy); g.stroke();
    });
    hei.wrap(x, y, len + 2, (px, py) => {
      const ox = px - x, oy = py - y;
      const gr = h.createLinearGradient(px, py, ex + ox, ey + oy);
      gr.addColorStop(0, grey(hgt * 0.6)); gr.addColorStop(1, grey(hgt));
      h.strokeStyle = gr; h.lineWidth = w + 0.4; h.lineCap = "round";
      h.beginPath(); h.moveTo(px, py); h.quadraticCurveTo(mx + ox, my + oy, ex + ox, ey + oy); h.stroke();
    });
  };
  /** A twig: a thin crooked line with a side shoot. */
  const twig = (x, y, len, c) => {
    const a = rnd() * TAU, pts = [[x, y]];
    for (let k = 1; k <= 5; k++) { const p = pts[k - 1]; pts.push([p[0] + Math.cos(a + (rnd() - 0.5) * 0.6) * len / 5, p[1] + Math.sin(a + (rnd() - 0.5) * 0.6) * len / 5]); }
    const w = 1.2 + rnd() * 2.2;
    col.wrap(x, y, len + 4, (px, py) => {
      const ox = px - x, oy = py - y;
      g.strokeStyle = "rgba(0,0,0,.3)"; g.lineWidth = w + 1.5; g.beginPath(); pts.forEach(([a1, b1], i) => (i ? g.lineTo(a1 + ox + 1, b1 + oy + 1.5) : g.moveTo(a1 + ox + 1, b1 + oy + 1.5))); g.stroke();
      g.strokeStyle = rgb(c); g.lineWidth = w; g.beginPath(); pts.forEach(([a1, b1], i) => (i ? g.lineTo(a1 + ox, b1 + oy) : g.moveTo(a1 + ox, b1 + oy))); g.stroke();
    });
    hei.wrap(x, y, len + 4, (px, py) => {
      const ox = px - x, oy = py - y;
      h.strokeStyle = grey(0.78); h.lineWidth = w; h.beginPath(); pts.forEach(([a1, b1], i) => (i ? h.lineTo(a1 + ox, b1 + oy) : h.moveTo(a1 + ox, b1 + oy))); h.stroke();
    });
  };
  /** Speckle: a few thousand single-pixel grains of the given colours. */
  const grains = (n, colours, size = 1.4, hgt = 0.5) => {
    for (let k = 0; k < n; k++) {
      const x = rnd() * S, y = rnd() * S, c = colours[(rnd() * colours.length) | 0], s = size * (0.6 + rnd() * 0.9);
      g.fillStyle = rgb(c, 0.8 + rnd() * 0.4); g.fillRect(x, y, s, s);
      h.fillStyle = grey(hgt * (0.7 + rnd() * 0.5)); h.fillRect(x, y, s, s);
    }
  };
  const p = opts.palette || {};
  let rough = 0.92, normalStrength = 3.2;

  if (kind === "forest") {
    // Forest floor: dark loam under layers of fallen leaves, twigs, the odd stone and seedling.
    const n = nz(S, 11, 6, 4), m = nz(S, 23, 4, 3);
    const soil0 = p.soil0 || [44, 33, 24], soil1 = p.soil1 || [86, 66, 46];
    const arr = new Float32Array(S * S); for (let i = 0; i < arr.length; i++) arr[i] = Math.min(1, Math.max(0, n[i] * 0.8 + m[i] * 0.4 - 0.1));
    base(arr, soil0, soil1, 0.25, 0.05);
    grains(9000, [[70, 54, 38], [104, 84, 60], [38, 30, 22]], 1.6, 0.3);
    const litter = p.litter || [[118, 82, 44], [140, 98, 52], [96, 70, 40], [126, 112, 58], [84, 58, 34], [150, 120, 70], [98, 96, 50]];
    for (let k = 0; k < 2600; k++) {
      const x = rnd() * S, y = rnd() * S, len = 14 + rnd() * 22, c = litter[(rnd() * litter.length) | 0];
      if (m[((y | 0) % S) * S + ((x | 0) % S)] < 0.32 && rnd() < 0.6) continue;   // bare patches
      leaf(x, y, len, len * (0.28 + rnd() * 0.18), rnd() * TAU, mix3(c, [60, 46, 30], rnd() * 0.35), 0.5 + k / 2600 * 0.35);
    }
    for (let k = 0; k < 140; k++) twig(rnd() * S, rnd() * S, 30 + rnd() * 70, [64 + rnd() * 30, 48 + rnd() * 20, 32 + rnd() * 12]);
    for (let k = 0; k < 40; k++) stone(rnd() * S, rnd() * S, 5 + rnd() * 9, [108 + rnd() * 30, 104 + rnd() * 26, 92 + rnd() * 20], 0.85);
    // Moss and tiny seedlings where it is damp.
    for (let k = 0; k < 2400; k++) {
      const x = rnd() * S, y = rnd() * S;
      if (n[((y | 0) % S) * S + ((x | 0) % S)] > 0.42) continue;
      blade(x, y, 4 + rnd() * 8, rnd() * TAU, [58 + rnd() * 30, 86 + rnd() * 40, 30 + rnd() * 16], 0.9, 1.3);
    }
    rough = 0.94;
  } else if (kind === "meadow") {
    // Grass from above: a dense tangle of blades in several greens over dark soil, dried tips here and there.
    const n = nz(S, 5, 6, 4), m = nz(S, 77, 3, 2);
    base(n, p.soil0 || [40, 38, 22], p.soil1 || [70, 64, 36], 0.2, 0.05);
    const greens = p.greens || [[74, 104, 40], [92, 122, 48], [60, 88, 34], [108, 128, 56], [84, 112, 44], [124, 132, 70]];
    const dry = p.dry || [[150, 138, 86], [128, 118, 74]];
    const count = opts.dense === false ? 12000 : 30000;
    for (let k = 0; k < count; k++) {
      const x = rnd() * S, y = rnd() * S, idx = ((y | 0) % S) * S + ((x | 0) % S);
      const c = rnd() < 0.08 + m[idx] * 0.12 ? dry[(rnd() * dry.length) | 0] : greens[(rnd() * greens.length) | 0];
      blade(x, y, 7 + rnd() * 16, rnd() * TAU, mix3(c, [30, 36, 16], rnd() * 0.25), 0.45 + k / count * 0.5, 1.2 + rnd() * 1.2);
    }
    for (let k = 0; k < 12; k++) stone(rnd() * S, rnd() * S, 4 + rnd() * 6, [120, 116, 104], 0.6);
    rough = 0.9; normalStrength = 2.4;
  } else if (kind === "dirt") {
    // Packed earth: fine grain, scattered pebbles, faint scuffs and hairline cracks.
    const n = nz(S, 31, 6, 4), m = nz(S, 13, 3, 3);
    const arr = new Float32Array(S * S); for (let i = 0; i < arr.length; i++) arr[i] = Math.min(1, Math.max(0, n[i] * 0.7 + m[i] * 0.5 - 0.15));
    base(arr, p.soil0 || [96, 74, 52], p.soil1 || [148, 118, 84], 0.4, 0.15);
    grains(26000, p.grain || [[120, 96, 70], [160, 132, 98], [84, 64, 46], [178, 152, 118]], 1.5, 0.45);
    const stones = p.stones || [[128, 120, 108], [146, 132, 112], [104, 94, 82], [160, 150, 134]];
    for (let k = 0; k < 520; k++) stone(rnd() * S, rnd() * S, 2 + rnd() * rnd() * 11, stones[(rnd() * stones.length) | 0], 0.7 + rnd() * 0.2);
    g.strokeStyle = "rgba(40,26,14,.35)"; h.strokeStyle = grey(0.05);
    for (let k = 0; k < 70; k++) {
      let x = rnd() * S, y = rnd() * S, a = rnd() * TAU; g.lineWidth = h.lineWidth = 0.8 + rnd();
      g.beginPath(); h.beginPath(); g.moveTo(x, y); h.moveTo(x, y);
      for (let s = 0; s < 8; s++) { a += (rnd() - 0.5) * 1.1; x += Math.cos(a) * 9; y += Math.sin(a) * 9; g.lineTo(x, y); h.lineTo(x, y); }
      g.stroke(); h.stroke();
    }
    rough = 0.93;
  } else if (kind === "rock") {
    // Weathered rock: strata, fractures, pits, lichen. Used triplanar on steep ground.
    const n = nz(S, 41, 7, 4, 0.58), m = nz(S, 7, 4, 2), r = nz(S, 99, 5, 8, 0.5);
    const img = g.createImageData(S, S), himg = h.createImageData(S, S);
    const c0 = p.rock0 || [86, 82, 76], c1 = p.rock1 || [158, 150, 138], warm = p.warm || [150, 128, 100];
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const i = y * S + x;
      // Strata: bands across the texture's v (horizontal on a cliff), warped by noise; sandstone wants many flat bands.
      const strata = 0.5 + 0.5 * Math.sin((y / S) * TAU * (p.bands || 7) + (n[i] * 6 + m[i] * 3) * (p.warp ?? 1));
      const crack = Math.pow(1 - Math.abs(r[i] - 0.5) * 2, 18) * (p.crack ?? 1);
      let t = Math.min(1, Math.max(0, n[i] * (p.noise ?? 0.85) + strata * (p.strata ?? 0.25) - crack * 0.6));
      const w = m[i];
      const c = mix3(mix3(c0, c1, t), warm, Math.max(0, w - 0.5) * 0.8);
      img.data[i * 4] = c[0]; img.data[i * 4 + 1] = c[1]; img.data[i * 4 + 2] = c[2]; img.data[i * 4 + 3] = 255;
      const hv = Math.max(0, Math.min(1, n[i] * 0.75 + strata * (p.strata ? p.strata * 0.9 : 0.2) - crack * 0.7 + 0.1)) * 255;
      himg.data[i * 4] = himg.data[i * 4 + 1] = himg.data[i * 4 + 2] = hv; himg.data[i * 4 + 3] = 255;
    }
    g.putImageData(img, 0, 0); h.putImageData(himg, 0, 0);
    // Lichen: pale crusty rosettes.
    const lichen = p.lichen || [[168, 172, 120], [190, 184, 140], [140, 150, 96], [196, 160, 92]];
    for (let k = 0; k < (p.lichenN ?? 900); k++) {
      const x = rnd() * S, y = rnd() * S, rr = 2 + rnd() * rnd() * 14, c = lichen[(rnd() * lichen.length) | 0];
      if (m[((y | 0) % S) * S + ((x | 0) % S)] < 0.45) continue;
      col.wrap(x, y, rr, (px, py) => { g.fillStyle = rgb(c, 0.85 + rnd() * 0.3); g.globalAlpha = 0.55; g.beginPath(); g.arc(px, py, rr, 0, TAU); g.fill(); g.globalAlpha = 1; });
    }
    grains(14000, [[60, 58, 54], [180, 174, 160], [110, 104, 96]], 1.3, 0.55);
    rough = 0.86; normalStrength = 4.5;
  } else if (kind === "sand") {
    // Wind-blown sand: fine grain and soft ripples.
    const n = nz(S, 61, 5, 4), m = nz(S, 63, 3, 2);
    const img = g.createImageData(S, S), himg = h.createImageData(S, S);
    const c0 = p.sand0 || [176, 140, 98], c1 = p.sand1 || [218, 186, 140];
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const i = y * S + x;
      const rip = 0.5 + 0.5 * Math.sin((x / S + y / S * 0.35) * TAU * 22 + n[i] * 8);
      const t = Math.min(1, Math.max(0, m[i] * 0.6 + rip * 0.2 + n[i] * 0.3));
      const c = mix3(c0, c1, t);
      img.data[i * 4] = c[0]; img.data[i * 4 + 1] = c[1]; img.data[i * 4 + 2] = c[2]; img.data[i * 4 + 3] = 255;
      const hv = (0.2 + rip * 0.35 + n[i] * 0.2) * 255;
      himg.data[i * 4] = himg.data[i * 4 + 1] = himg.data[i * 4 + 2] = hv; himg.data[i * 4 + 3] = 255;
    }
    g.putImageData(img, 0, 0); h.putImageData(himg, 0, 0);
    grains(60000, p.grain || [[150, 112, 74], [230, 204, 160], [120, 96, 70], [196, 160, 116]], 1.1, 0.5);
    for (let k = 0; k < 90; k++) stone(rnd() * S, rnd() * S, 2 + rnd() * 5, [150 + rnd() * 30, 120 + rnd() * 26, 90 + rnd() * 20], 0.7);
    rough = 0.96; normalStrength = 2;
  } else if (kind === "gravel") {
    // Ballast or road gravel: angular stones packed edge to edge.
    const n = nz(S, 71, 4, 4);
    base(n, p.soil0 || [70, 66, 60], p.soil1 || [104, 98, 90], 0.2, 0.0);
    const stones = p.stones || [[132, 128, 120], [110, 106, 100], [156, 150, 140], [92, 88, 84], [140, 124, 104]];
    for (let k = 0; k < 5200; k++) stone(rnd() * S, rnd() * S, 4 + rnd() * 8, stones[(rnd() * stones.length) | 0], 0.6 + rnd() * 0.35, 0.5);
    rough = 0.88; normalStrength = 4;
  } else if (kind === "mud") {
    // Wet mud: dark, smooth, puddled, with prints and grit.
    const n = nz(S, 81, 6, 3), m = nz(S, 83, 3, 2);
    const arr = new Float32Array(S * S); for (let i = 0; i < arr.length; i++) arr[i] = Math.min(1, Math.max(0, n[i] * 0.8 + m[i] * 0.3 - 0.1));
    base(arr, p.soil0 || [40, 32, 24], p.soil1 || [84, 68, 50], 0.5, 0.1);
    grains(9000, [[60, 50, 40], [100, 86, 66]], 1.2, 0.4);
    for (let k = 0; k < 60; k++) stone(rnd() * S, rnd() * S, 3 + rnd() * 6, [96, 90, 80], 0.65);
    for (let k = 0; k < 300; k++) leaf(rnd() * S, rnd() * S, 10 + rnd() * 14, 4 + rnd() * 3, rnd() * TAU, [70 + rnd() * 30, 52 + rnd() * 20, 30], 0.5);
    rough = 0.62; normalStrength = 2.2;
  } else if (kind === "ash") {
    // Industrial yard: black slag, cinders and fused grit.
    const n = nz(S, 91, 6, 4), m = nz(S, 93, 3, 3);
    base(n, p.soil0 || [30, 28, 27], p.soil1 || [72, 66, 60], 0.3, 0.1);
    grains(30000, [[90, 84, 78], [24, 22, 22], [120, 100, 80], [56, 50, 46]], 1.6, 0.5);
    for (let k = 0; k < 1800; k++) stone(rnd() * S, rnd() * S, 2 + rnd() * rnd() * 10, rnd() < 0.2 ? [92, 60, 42] : [50 + rnd() * 30, 48 + rnd() * 26, 46 + rnd() * 22], 0.7);
    for (let k = 0; k < 60; k++) { const x = rnd() * S, y = rnd() * S; col.wrap(x, y, 50, (px, py) => { const gr = g.createRadialGradient(px, py, 0, px, py, 50); gr.addColorStop(0, "rgba(10,8,6,.35)"); gr.addColorStop(1, "rgba(10,8,6,0)"); g.fillStyle = gr; g.fillRect(px - 50, py - 50, 100, 100); }); }
    void m; rough = 0.9; normalStrength = 3.5;
  } else if (kind === "scrub") {
    // Desert floor: hard sand, small stones, tufts of dry grass and dead twigs.
    const n = nz(S, 101, 6, 4), m = nz(S, 103, 3, 3);
    base(n, p.sand0 || [160, 122, 84], p.sand1 || [204, 168, 122], 0.3, 0.12);
    grains(40000, [[140, 104, 70], [214, 184, 140], [118, 90, 62]], 1.3, 0.45);
    for (let k = 0; k < 420; k++) stone(rnd() * S, rnd() * S, 2 + rnd() * rnd() * 9, [130 + rnd() * 50, 100 + rnd() * 40, 76 + rnd() * 30], 0.7);
    for (let k = 0; k < 90; k++) {
      const x = rnd() * S, y = rnd() * S;
      if (m[((y | 0) % S) * S + ((x | 0) % S)] < 0.45) continue;
      const tuftC = rnd() < 0.5 ? [160, 146, 96] : [120, 118, 72];
      for (let b = 0; b < 26; b++) blade(x + (rnd() - 0.5) * 8, y + (rnd() - 0.5) * 8, 8 + rnd() * 18, rnd() * TAU, tuftC, 0.85, 1.2);
    }
    for (let k = 0; k < 50; k++) twig(rnd() * S, rnd() * S, 18 + rnd() * 30, [110, 92, 70]);
    rough = 0.95; normalStrength = 2.8;
  } else if (kind === "moss") {
    // Thick moss over stone: soft green cushions with dark gaps.
    const n = nz(S, 111, 6, 6), m = nz(S, 113, 3, 3);
    base(n, p.moss0 || [40, 56, 22], p.moss1 || [96, 120, 46], 0.55, 0.15);
    for (let k = 0; k < 7000; k++) {
      const x = rnd() * S, y = rnd() * S, rr = 3 + rnd() * 7, c = [70 + rnd() * 50, 96 + rnd() * 50, 30 + rnd() * 24];
      col.wrap(x, y, rr, (px, py) => { const gr = g.createRadialGradient(px - rr * 0.3, py - rr * 0.3, 0, px, py, rr); gr.addColorStop(0, rgb(c, 1.15)); gr.addColorStop(1, rgb(c, 0.6)); g.fillStyle = gr; g.beginPath(); g.arc(px, py, rr, 0, TAU); g.fill(); });
      hei.wrap(x, y, rr, (px, py) => { const gr = h.createRadialGradient(px, py, 0, px, py, rr); gr.addColorStop(0, grey(0.85)); gr.addColorStop(1, grey(0.4)); h.fillStyle = gr; h.beginPath(); h.arc(px, py, rr, 0, TAU); h.fill(); });
    }
    void m; rough = 0.97; normalStrength = 3;
  } else if (kind === "concrete") {
    const n = nz(S, 121, 6, 4), m = nz(S, 123, 3, 2);
    const arr = new Float32Array(S * S); for (let i = 0; i < arr.length; i++) arr[i] = Math.min(1, Math.max(0, n[i] * 0.6 + m[i] * 0.4));
    base(arr, p.c0 || [104, 102, 98], p.c1 || [150, 148, 142], 0.15, 0.4);
    grains(30000, [[90, 88, 84], [170, 168, 160], [120, 118, 112]], 1.2, 0.45);
    rough = 0.9; normalStrength = 1.6;
  }

  // Read back colour and height, derive the normal map (tileable Sobel).
  const ci = g.getImageData(0, 0, S, S).data, hi = h.getImageData(0, 0, S, S).data;
  const rgba = new Uint8Array(S * S * 4), nrm = new Uint8Array(S * S * 4);
  const H = new Float32Array(S * S);
  for (let i = 0; i < S * S; i++) H[i] = hi[i * 4] / 255;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x;
    rgba[i * 4] = ci[i * 4]; rgba[i * 4 + 1] = ci[i * 4 + 1]; rgba[i * 4 + 2] = ci[i * 4 + 2]; rgba[i * 4 + 3] = hi[i * 4];
    const xl = (x + S - 1) % S, xr = (x + 1) % S, yu = (y + S - 1) % S, yd = (y + 1) % S;
    const tl = H[yu * S + xl], t = H[yu * S + x], tr = H[yu * S + xr], l = H[y * S + xl], r = H[y * S + xr], bl = H[yd * S + xl], b = H[yd * S + x], br = H[yd * S + xr];
    const dx = (tr + 2 * r + br) - (tl + 2 * l + bl), dy = (bl + 2 * b + br) - (tl + 2 * t + tr);
    const nx = -dx * normalStrength, ny = -dy * normalStrength, nzv = 1, len = Math.hypot(nx, ny, nzv);
    nrm[i * 4] = (nx / len * 0.5 + 0.5) * 255; nrm[i * 4 + 1] = (ny / len * 0.5 + 0.5) * 255; nrm[i * 4 + 2] = (nzv / len * 0.5 + 0.5) * 255; nrm[i * 4 + 3] = 255;
  }
  const out = { rgba, nrm, rough };
  layerCache.set(key, out);
  return out;
}

const arrayCache = new Map();
/** Pack four layers into an albedo+height array and a normal array (cached by the layer list). */
function layerArrays(THREE, layers) {
  const key = JSON.stringify(layers);
  if (arrayCache.has(key)) return arrayCache.get(key);
  const S = TEX, n = layers.length;
  const alb = new Uint8Array(S * S * 4 * n), nrm = new Uint8Array(S * S * 4 * n), rough = [];
  layers.forEach((L, i) => {
    const l = makeLayer(L.kind, L.opts || {});
    alb.set(l.rgba, S * S * 4 * i); nrm.set(l.nrm, S * S * 4 * i); rough.push(L.rough ?? l.rough);
  });
  const mk = (data, srgb) => {
    const t = new THREE.DataArrayTexture(data, S, S, n);
    t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = true; t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    t.userData.shared = true;
    return t;
  };
  const out = { alb: mk(alb, true), nrm: mk(nrm, false), rough };
  arrayCache.set(key, out);
  return out;
}

let macroTex = null;
/** Large-scale variation: R brightness, G hue, B a second brightness band, A fine breakup. */
function macroTexture(THREE) {
  if (macroTex) return macroTex;
  const S = 512, a = fbm(S, 201, 6, 3), b = fbm(S, 203, 5, 2), c = fbm(S, 205, 6, 5), d = fbm(S, 207, 4, 12);
  const data = new Uint8Array(S * S * 4);
  for (let i = 0; i < S * S; i++) { data[i * 4] = a[i] * 255; data[i * 4 + 1] = b[i] * 255; data[i * 4 + 2] = c[i] * 255; data[i * 4 + 3] = d[i] * 255; }
  const t = new THREE.DataTexture(data, S, S, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true;
  t.needsUpdate = true; t.userData.shared = true;
  return (macroTex = t);
}

// ────────────────────────────────────────────────────────────────────────────────────
// Splat material
// ────────────────────────────────────────────────────────────────────────────────────
/**
 * Real depth in the ground near the eye (relief mapping): the view ray is followed down into the height map in `x`
 * steps, so pebbles and leaves cover one another as you walk past, and with `y` steps more toward the sun they shade
 * one another. Zero turns either off. Set from the graphics tier; one uniform shared by every ground.
 */
export const groundDepth = { value: { x: 0, y: 0 } };
export function setGroundDepth(tier) {
  groundDepth.value.x = [0, 0, 0, 9, 22][tier] ?? 0;
  groundDepth.value.y = [0, 0, 0, 4, 8][tier] ?? 0;
}
const DEPTH_M = 0.045, DEPTH_FAR = 13;   // how deep the height map goes (metres), and where the effect has faded out

/**
 * `layers`: four { kind, opts, tile (metres per repeat), rough? , triplanar? }. Weights come from the
 * geometry's `splat` attribute; vertex colour carries baked occlusion and tint.
 */
export function terrainMaterial(THREE, layers, { macro = 0.22, hue = 0.12, detailDistance = 60 } = {}) {
  const arrays = layerArrays(THREE, layers);
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0, vertexColors: true });
  const tiles = new THREE.Vector4(...layers.map(l => 1 / (l.tile || 4)));
  const roughs = new THREE.Vector4(...arrays.rough);
  const tri = layers.findIndex(l => l.triplanar);
  m.onBeforeCompile = (shader) => {
    shader.uniforms.tAlb = { value: arrays.alb };
    shader.uniforms.tNrm = { value: arrays.nrm };
    shader.uniforms.tMacro = { value: macroTexture(THREE) };
    shader.uniforms.uTile = { value: tiles };
    shader.uniforms.uRough = { value: roughs };
    shader.uniforms.uDepthSteps = groundDepth;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>
        attribute vec4 splat;
        varying vec4 vSplat; varying vec3 vTWPos; varying vec3 vTWNrm;`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vSplat = splat;
        vTWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vTWNrm = normalize(mat3(modelMatrix) * objectNormal);`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        precision highp sampler2DArray;
        uniform sampler2DArray tAlb; uniform sampler2DArray tNrm; uniform sampler2D tMacro;
        uniform vec4 uTile; uniform vec4 uRough;
        varying vec4 vSplat; varying vec3 vTWPos; varying vec3 vTWNrm;
        uniform vec2 uDepthSteps;
        vec3 tN; float tRough, tShade = 1.0;
        vec2 tOff = vec2(0.0), tDx, tDy;
        // One layer, top-projected or triplanar. Returns albedo (rgb) and height (a); writes its normal.
        vec4 tLayer(int i, float tile, vec3 n, out vec3 nW) {
          ${tri >= 0 ? `if (i == ${tri}) {
            vec3 bw = pow(abs(n), vec3(4.0)); bw /= (bw.x + bw.y + bw.z);
            vec2 ux = vTWPos.zy * tile, uy = vTWPos.xz * tile, uz = vTWPos.xy * tile;
            vec4 cx = texture(tAlb, vec3(ux, float(i))), cy = texture(tAlb, vec3(uy, float(i))), cz = texture(tAlb, vec3(uz, float(i)));
            vec3 nx = texture(tNrm, vec3(ux, float(i))).xyz * 2.0 - 1.0, ny = texture(tNrm, vec3(uy, float(i))).xyz * 2.0 - 1.0, nz = texture(tNrm, vec3(uz, float(i))).xyz * 2.0 - 1.0;
            // Whiteout blend of the three projections' normals in world space.
            vec3 wx = vec3(0.0, nx.y, nx.x) * sign(n.x), wy = vec3(ny.x, 0.0, ny.y), wz = vec3(nz.x, nz.y, 0.0) * sign(n.z);
            nW = normalize(n + wx * bw.x * 1.2 + wy * bw.y + wz * bw.z * 1.2);
            return cx * bw.x + cy * bw.y + cz * bw.z;
          }` : ""}
          vec2 uv = (vTWPos.xz + tOff) * tile, dx = tDx * tile, dy = tDy * tile;
          vec4 c = textureGrad(tAlb, vec3(uv, float(i)), dx, dy);
          vec3 tn = textureGrad(tNrm, vec3(uv, float(i)), dx, dy).xyz * 2.0 - 1.0;
          vec3 T = normalize(vec3(1.0, 0.0, 0.0) - n * n.x), B = normalize(vec3(0.0, 0.0, 1.0) - n * n.z);
          nW = normalize(T * tn.x + B * tn.y + n * tn.z);
          return c;
        }`)
      .replace("#include <lights_physical_pars_fragment>", `#include <lights_physical_pars_fragment>
        // Where the view ray meets the relief of layer i, as a shift over the ground, and how much of the sun it sees.
        void tRelief(int i, float tile, vec3 n, float fade) {
          vec3 ray = normalize(vTWPos - cameraPosition);
          float down = max(-dot(ray, n), 0.16);
          vec2 run = (ray.xz + n.xz * down) / down * float(${DEPTH_M}) * fade;      // shift from the top of the relief to its floor
          vec2 dx = tDx * tile, dy = tDy * tile, at = vTWPos.xz - run * 0.4;
          float N = mix(uDepthSteps.x, uDepthSteps.x * 0.5, smoothstep(0.35, 0.9, down)), dt = 1.0 / N;
          float t = 0.0, h = 1.0, last = 1.0;
          for (int k = 0; k < 24; k++) {
            if (float(k) >= N) break;
            last = h;
            h = textureGrad(tAlb, vec3((at + run * t) * tile, float(i)), dx, dy).a - (1.0 - t);
            if (h >= 0.0) break;
            t += dt;
          }
          if (h >= 0.0 && t > 0.0) t -= dt * h / max(h - last, 1e-4);            // between the last two steps
          t = clamp(t, 0.0, 1.0);
          tOff = run * (t - 0.4);
          #if NUM_DIR_LIGHTS > 0
          if (uDepthSteps.y > 0.0) {
            vec3 sun = normalize((vec4(directionalLights[0].direction, 0.0) * viewMatrix).xyz);
            float up = max(dot(sun, n), 0.12), start = 1.0 - t, hide = 0.0;
            vec2 toSun = (sun.xz - n.xz * up) / up * float(${DEPTH_M});
            for (int k = 1; k <= 8; k++) {
              if (float(k) > uDepthSteps.y) break;
              float u = float(k) / uDepthSteps.y * (1.0 - start);
              hide = max(hide, textureGrad(tAlb, vec3((vTWPos.xz + tOff + toSun * u) * tile, float(i)), dx, dy).a - start - u - 0.03);
            }
            tShade = 1.0 - clamp(hide * 5.0, 0.0, 0.8) * fade;
          }
          #endif
        }`)
      .replace("#include <map_fragment>", `
        {
          vec3 n0 = normalize(vTWNrm);
          vec4 w = max(vSplat, vec4(0.0));
          tDx = dFdx(vTWPos.xz); tDy = dFdy(vTWPos.xz);
          float near = 1.0 - smoothstep(float(${DEPTH_FAR}) * 0.55, float(${DEPTH_FAR}), distance(vTWPos, cameraPosition));
          if (uDepthSteps.x > 0.0 && near > 0.0 && n0.y > 0.6) {
            // The layer there is most of; the others move with it.
            float most = max(max(w.x, w.y), max(w.z, w.w));
            if (most == w.x) tRelief(0, uTile.x, n0, near);
            else if (most == w.y) tRelief(1, uTile.y, n0, near);
            else if (most == w.z) tRelief(2, uTile.z, n0, near);
            else tRelief(3, uTile.w, n0, near);
          }
          vec3 n1, n2, n3, n4;
          vec4 c1 = w.x > 0.004 ? tLayer(0, uTile.x, n0, n1) : vec4(0.0, 0.0, 0.0, 0.0);
          vec4 c2 = w.y > 0.004 ? tLayer(1, uTile.y, n0, n2) : vec4(0.0);
          vec4 c3 = w.z > 0.004 ? tLayer(2, uTile.z, n0, n3) : vec4(0.0);
          vec4 c4 = w.w > 0.004 ? tLayer(3, uTile.w, n0, n4) : vec4(0.0);
          if (w.x <= 0.004) n1 = n0; if (w.y <= 0.004) n2 = n0; if (w.z <= 0.004) n3 = n0; if (w.w <= 0.004) n4 = n0;
          // Height blend: the taller texel of two layers wins near the border.
          vec4 hb = w * 1.0 + vec4(c1.a, c2.a, c3.a, c4.a) * 0.55 * step(0.004, w);
          float hm = max(max(hb.x, hb.y), max(hb.z, hb.w)) - 0.22;
          vec4 bw = max(hb - hm, vec4(0.0)); bw /= max(bw.x + bw.y + bw.z + bw.w, 1e-4);
          vec3 alb = c1.rgb * bw.x + c2.rgb * bw.y + c3.rgb * bw.z + c4.rgb * bw.w;
          tN = normalize(n1 * bw.x + n2 * bw.y + n3 * bw.z + n4 * bw.w);
          tRough = dot(bw, uRough);
          // Large-scale variation so no two patches of ground look the same.
          vec4 mA = texture2D(tMacro, vTWPos.xz / 173.0), mB = texture2D(tMacro, vTWPos.xz / 41.0 + 0.37);
          float bright = 1.0 + (mA.r - 0.5) * ${(macro * 2).toFixed(3)} + (mB.b - 0.5) * ${(macro).toFixed(3)};
          float hueS = (mA.g - 0.5) * ${(hue * 2).toFixed(3)};
          alb *= bright * vec3(1.0 + hueS, 1.0, 1.0 - hueS * 1.2);
          diffuseColor.rgb *= alb;
        }`)
      .replace("#include <roughnessmap_fragment>", `float roughnessFactor = tRough;`)
      .replace("#include <normal_fragment_maps>", `
        {
          // Fade the fine normal into the plain surface far off, where it would only shimmer.
          float camD = distance(vTWPos, cameraPosition);
          vec3 nW = normalize(mix(tN, normalize(vTWNrm), smoothstep(${(detailDistance * 0.6).toFixed(1)}, ${(detailDistance * 1.6).toFixed(1)}, camD) * 0.8));
          normal = normalize((viewMatrix * vec4(nW, 0.0)).xyz);
        }`)
      .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
        reflectedLight.directDiffuse *= tShade; reflectedLight.directSpecular *= tShade;`);
  };
  m.customProgramCacheKey = () => "terrain-splat-2-" + layers.map(l => l.kind + (l.triplanar ? "T" : "")).join("-");
  m.userData.footstepSurface = "gravel";
  return m;
}

// ────────────────────────────────────────────────────────────────────────────────────
// Meshes
// ────────────────────────────────────────────────────────────────────────────────────
/**
 * Build the visible terrain for `field`.
 *   splatFn(x, z, y, slope, n) -> [w0, w1, w2, w3]   layer weights (they are normalised here)
 *   tintFn(x, z, y) -> [r, g, b] or null              an optional colour multiplier (wet banks, scorch)
 * Cavity occlusion is baked in: hollows and the foot of slopes are a little darker.
 */
export function buildTerrainMeshes(THREE, field, material, { splatFn, tintFn = null, chunk = 48, ao = 0.5, lod = true, lodNear = 62, lodFar = 130 } = {}) {
  const group = new THREE.Group();
  group.name = "terrain";
  const { nx, nz: nzc, cell, x0, z0 } = field;
  const W = nx + 1;
  // Cavity: height relative to the mean of a ring of samples ~5 m out.
  const occl = new Float32Array((nx + 1) * (nzc + 1));
  const R = Math.max(2, Math.round(5 / cell));
  for (let j = 0; j <= nzc; j++) for (let i = 0; i <= nx; i++) {
    const hc = field.at(i, j);
    let s = 0;
    for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; s += field.at(i + Math.round(Math.cos(a) * R), j + Math.round(Math.sin(a) * R)); }
    const cav = s / 8 - hc;   // positive in a hollow
    occl[j * W + i] = 1 - Math.min(1, Math.max(0, cav * 0.22)) * ao;
  }
  const nrm = [0, 1, 0];
  // Each chunk is a THREE.LOD: full grid near, every 2nd and every 4th vertex further off. All levels share one
  // vertex buffer; a skirt hangs from every chunk edge so the seams between levels never open into gaps.
  const steps = lod ? [1, 2, 4] : [1];
  for (let cj = 0; cj < nzc; cj += chunk) for (let ci = 0; ci < nx; ci += chunk) {
    const cw = Math.min(chunk, nx - ci), ch = Math.min(chunk, nzc - cj);
    const grid = (cw + 1) * (ch + 1), edge = 2 * (cw + 1) + 2 * (ch + 1), vcount = grid + edge;
    const pos = new Float32Array(vcount * 3), nor = new Float32Array(vcount * 3), col = new Float32Array(vcount * 3), spl = new Float32Array(vcount * 4);
    let v = 0;
    for (let j = 0; j <= ch; j++) for (let i = 0; i <= cw; i++, v++) {
      const gi = ci + i, gj = cj + j, x = x0 + gi * cell, z = z0 + gj * cell, y = field.at(gi, gj);
      pos[v * 3] = x; pos[v * 3 + 1] = y; pos[v * 3 + 2] = z;
      // Normal from neighbouring grid heights (continuous across chunks).
      const dx = field.at(gi + 1, gj) - field.at(gi - 1, gj), dz = field.at(gi, gj + 1) - field.at(gi, gj - 1);
      const l = Math.hypot(dx, 2 * cell, dz);
      nrm[0] = -dx / l; nrm[1] = 2 * cell / l; nrm[2] = -dz / l;
      nor[v * 3] = nrm[0]; nor[v * 3 + 1] = nrm[1]; nor[v * 3 + 2] = nrm[2];
      const slope = Math.sqrt(dx * dx + dz * dz) / (2 * cell);
      const w = splatFn(x, z, y, slope, nrm);
      const sum = (w[0] + w[1] + w[2] + w[3]) || 1;
      spl[v * 4] = w[0] / sum; spl[v * 4 + 1] = w[1] / sum; spl[v * 4 + 2] = w[2] / sum; spl[v * 4 + 3] = w[3] / sum;
      const o = occl[gj * W + gi], t = tintFn ? tintFn(x, z, y) : null;
      col[v * 3] = o * (t ? t[0] : 1); col[v * 3 + 1] = o * (t ? t[1] : 1); col[v * 3 + 2] = o * (t ? t[2] : 1);
    }
    // Skirt vertices: copies of the edge vertices, 1.5 m lower. Edges in order: south, north, west, east.
    const gridAt = (i, j) => j * (cw + 1) + i;
    const edges = [
      Array.from({ length: cw + 1 }, (_, i) => gridAt(i, 0)), Array.from({ length: cw + 1 }, (_, i) => gridAt(i, ch)),
      Array.from({ length: ch + 1 }, (_, j) => gridAt(0, j)), Array.from({ length: ch + 1 }, (_, j) => gridAt(cw, j)),
    ];
    const skirt = edges.map((list) => list.map((src) => {
      pos[v * 3] = pos[src * 3]; pos[v * 3 + 1] = pos[src * 3 + 1] - 1.5; pos[v * 3 + 2] = pos[src * 3 + 2];
      for (let k = 0; k < 3; k++) { nor[v * 3 + k] = nor[src * 3 + k]; col[v * 3 + k] = col[src * 3 + k] * 0.8; }
      for (let k = 0; k < 4; k++) spl[v * 4 + k] = spl[src * 4 + k];
      return v++;
    }));
    const attrs = {
      position: new THREE.BufferAttribute(pos, 3), normal: new THREE.BufferAttribute(nor, 3),
      color: new THREE.BufferAttribute(col, 3), splat: new THREE.BufferAttribute(spl, 4),
    };
    const levels = [];
    for (const st of steps) {
      if (st > 1 && (cw % st || ch % st)) continue;
      const idx = [];
      for (let j = 0; j < ch; j += st) for (let i = 0; i < cw; i += st) {
        const a = gridAt(i, j), b = gridAt(i + st, j), c = gridAt(i, j + st), d = gridAt(i + st, j + st);
        idx.push(a, c, b, b, c, d);
      }
      // Skirts, wound both ways: a crack can be looked into from either chunk.
      const strip = (top, bot) => {
        for (let k = 0; k + st < top.length; k += st) {
          const a = top[k], b = top[k + st], c = bot[k], d = bot[k + st];
          idx.push(a, b, c, b, d, c, a, c, b, b, c, d);
        }
      };
      for (let e = 0; e < 4; e++) strip(edges[e], skirt[e]);
      const g = new THREE.BufferGeometry();
      for (const [k, a] of Object.entries(attrs)) g.setAttribute(k, a);
      g.setIndex(vcount > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
      g.computeBoundingSphere(); g.computeBoundingBox();
      levels.push([g, st]);
    }
    const bb = levels[0][0].boundingBox, center = bb.getCenter(new THREE.Vector3());
    const holder = new THREE.LOD();
    holder.position.copy(center);
    for (const [g, st] of levels) {
      const mesh = new THREE.Mesh(g, material);
      mesh.position.copy(center).negate();
      // Land takes the baked sun shadow; it casts through the finest-level copy below, never per level.
      mesh.receiveShadow = true; mesh.castShadow = false;
      mesh.raycast = () => {};
      mesh.updateMatrix(); mesh.matrixAutoUpdate = false;
      holder.addLevel(mesh, st === 1 ? 0 : st === 2 ? lodNear : lodFar);
    }
    holder.updateMatrix(); holder.matrixAutoUpdate = false;
    group.add(holder);
    // The land casts into a baked sun from its finest level alone, so no level shades another: a hidden copy that
    // main.js shows only for the frame a bake is drawn (`bakeOnly`). It draws nothing itself, and its sun-facing
    // faces are left out of the map (three draws a front-sided caster's back faces), so a lit slope never shades
    // itself and only ridges, banks and the cliff band throw shadow.
    const caster = new THREE.Mesh(levels[0][0], bakeCasterMaterial(THREE));
    caster.castShadow = true; caster.receiveShadow = false; caster.visible = false;
    caster.userData.bakeOnly = true;
    caster.raycast = () => {};
    caster.updateMatrix(); caster.matrixAutoUpdate = false;
    group.add(caster);
  }
  return group;
}

/**
 * A coarse ring of land round the playable field, out to `radius`, for the view only. Its inner edge
 * tucks under the fine terrain by one cell and drops a little so the seam never shows.
 */
export function buildFarTerrain(THREE, heightFn, material, { inner, radius, cell = 8, splatFn, tintFn = null }) {
  const n = Math.ceil(radius * 2 / cell), x0 = -n * cell / 2;
  const W = n + 1, pos = [], nor = [], col = [], spl = [], idx = [], map = new Int32Array(W * W).fill(-1);
  const hAt = (x, z) => {
    const ex = Math.max(Math.abs(x), Math.abs(z));
    return heightFn(x, z) - (ex < inner + cell ? 0.4 : 0);
  };
  const keep = (i, j) => {
    const x = x0 + i * cell, z = x0 + j * cell;
    return Math.max(Math.abs(x), Math.abs(z)) >= inner - cell * 1.5 && Math.hypot(x, z) <= radius + cell;
  };
  const vert = (i, j) => {
    const k = j * W + i;
    if (map[k] >= 0) return map[k];
    const x = x0 + i * cell, z = x0 + j * cell, y = hAt(x, z), e = cell;
    const dx = hAt(x + e, z) - hAt(x - e, z), dz = hAt(x, z + e) - hAt(x, z - e), l = Math.hypot(dx, 2 * e, dz);
    const nrm = [-dx / l, 2 * e / l, -dz / l];
    pos.push(x, y, z); nor.push(...nrm);
    const w = splatFn(x, z, y, Math.hypot(dx, dz) / (2 * e), nrm), s = (w[0] + w[1] + w[2] + w[3]) || 1;
    spl.push(w[0] / s, w[1] / s, w[2] / s, w[3] / s);
    const t = tintFn ? tintFn(x, z, y) : null;
    col.push(t ? t[0] : 1, t ? t[1] : 1, t ? t[2] : 1);
    return (map[k] = pos.length / 3 - 1);
  };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    if (!(keep(i, j) || keep(i + 1, j) || keep(i, j + 1) || keep(i + 1, j + 1))) continue;
    const a = vert(i, j), b = vert(i + 1, j), c = vert(i, j + 1), d = vert(i + 1, j + 1);
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute("splat", new THREE.Float32BufferAttribute(spl, 4));
  g.setIndex(idx);
  g.computeBoundingSphere();
  const mesh = new THREE.Mesh(g, material);
  mesh.receiveShadow = true; mesh.raycast = () => {};
  return mesh;
}

// ────────────────────────────────────────────────────────────────────────────────────
// Raycast proxies (bullets and sight lines)
// ────────────────────────────────────────────────────────────────────────────────────
let proxyMaterial = null;
function invisibleMaterial(THREE) {
  if (proxyMaterial) return proxyMaterial;
  proxyMaterial = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  proxyMaterial.userData.shared = proxyMaterial.userData._cachedShared = true;
  return proxyMaterial;
}
let bakeCaster = null;
/** Draws nothing on screen; in a shadow pass three gives it a depth material of its own. */
function bakeCasterMaterial(THREE) {
  if (bakeCaster) return bakeCaster;
  bakeCaster = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  bakeCaster.userData.shared = bakeCaster.userData._cachedShared = true;
  return bakeCaster;
}
/** An object that draws nothing and answers raycasts with `hit(ray, near, far)` -> { t, n: [x,y,z] } | null. */
export function rayProxy(THREE, hit, name = "proxy") {
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), invisibleMaterial(THREE));
  mesh.name = name;
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = false;
  mesh.raycast = function (raycaster, intersects) {
    const r = raycaster.ray, res = hit(r, raycaster.near, raycaster.far);
    if (!res) return;
    const point = r.origin.clone().addScaledVector(r.direction, res.t);
    intersects.push({
      distance: res.t, point, object: mesh,
      face: { a: 0, b: 0, c: 0, normal: new THREE.Vector3(res.n[0], res.n[1], res.n[2]), materialIndex: 0 },
      surface: res.surface || null,
    });
  };
  return mesh;
}
/** Ray proxy for a heightfield. */
export function terrainRayProxy(THREE, field) {
  const n = [0, 1, 0];
  return rayProxy(THREE, (r, near, far) => {
    const t = field.raycast(r.origin.x, r.origin.y, r.origin.z, r.direction.x, r.direction.y, r.direction.z, near, far);
    if (t < 0) return null;
    field.normalAt(r.origin.x + r.direction.x * t, r.origin.z + r.direction.z * t, n);
    return { t, n: n.slice() };
  }, "terrain-ray");
}
/**
 * Ray proxy for a list of THREE.Box3: a 2D grid walk over the boxes, nearest hit wins. The list may
 * grow until `seal()` is called; after that the grid is fixed.
 */
export function boxSetRayProxy(THREE, boxes, cellSize = 6) {
  let grid = null, gx0 = 0, gz0 = 0, gw = 0, gh = 0, stamp = 0;
  const seal = () => {
    let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
    for (const b of boxes) { minX = Math.min(minX, b.min.x); minZ = Math.min(minZ, b.min.z); maxX = Math.max(maxX, b.max.x); maxZ = Math.max(maxZ, b.max.z); }
    if (!boxes.length) { grid = []; return; }
    gx0 = Math.floor(minX / cellSize) * cellSize; gz0 = Math.floor(minZ / cellSize) * cellSize;
    gw = Math.ceil((maxX - gx0) / cellSize) + 1; gh = Math.ceil((maxZ - gz0) / cellSize) + 1;
    grid = Array.from({ length: gw * gh }, () => []);
    for (const b of boxes) {
      const i0 = Math.floor((b.min.x - gx0) / cellSize), i1 = Math.floor((b.max.x - gx0) / cellSize);
      const j0 = Math.floor((b.min.z - gz0) / cellSize), j1 = Math.floor((b.max.z - gz0) / cellSize);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) grid[j * gw + i].push(b);
    }
  };
  const marks = new WeakMap();
  const proxy = rayProxy(THREE, (r, near, far) => {
    if (!grid) seal();
    if (!grid.length) return null;
    const ox = r.origin.x, oy = r.origin.y, oz = r.origin.z, dx = r.direction.x, dy = r.direction.y, dz = r.direction.z;
    const inv = [1 / dx, 1 / dy, 1 / dz];
    let best = far, bestAxis = -1, bestSign = 0;
    stamp++;
    const test = (b) => {
      if (marks.get(b) === stamp) return;
      marks.set(b, stamp);
      if (b.rayIgnore) return;
      let tmin = near, tmax = best, axis = -1, sgn = 0;
      const lo = [b.min.x, b.min.y, b.min.z], hi = [b.max.x, b.max.y, b.max.z], o = [ox, oy, oz], d = [dx, dy, dz];
      for (let a = 0; a < 3; a++) {
        if (Math.abs(d[a]) < 1e-9) { if (o[a] < lo[a] || o[a] > hi[a]) return; continue; }
        let t0 = (lo[a] - o[a]) * inv[a], t1 = (hi[a] - o[a]) * inv[a], s = -1;
        if (t0 > t1) { const tt = t0; t0 = t1; t1 = tt; s = 1; }
        if (t0 > tmin) { tmin = t0; axis = a; sgn = s; }
        if (t1 < tmax) tmax = t1;
        if (tmin > tmax) return;
      }
      if (axis < 0) return;   // the ray starts inside this box: ignore it, as a mesh's back faces would be
      if (tmin < best) { best = tmin; bestAxis = axis; bestSign = sgn; }
    };
    // Amanatides–Woo walk over the xz cells the ray crosses.
    const t = Math.max(0, near);
    let cx = Math.floor((ox + dx * t - gx0) / cellSize), cz = Math.floor((oz + dz * t - gz0) / cellSize);
    const stepX = dx > 0 ? 1 : -1, stepZ = dz > 0 ? 1 : -1;
    let tMaxX = Math.abs(dx) < 1e-9 ? Infinity : ((gx0 + (cx + (dx > 0 ? 1 : 0)) * cellSize) - ox) / dx;
    let tMaxZ = Math.abs(dz) < 1e-9 ? Infinity : ((gz0 + (cz + (dz > 0 ? 1 : 0)) * cellSize) - oz) / dz;
    const tDX = Math.abs(dx) < 1e-9 ? Infinity : cellSize / Math.abs(dx), tDZ = Math.abs(dz) < 1e-9 ? Infinity : cellSize / Math.abs(dz);
    for (let guard = 0; guard < 4096; guard++) {
      if (cx >= 0 && cz >= 0 && cx < gw && cz < gh) { const list = grid[cz * gw + cx]; for (let k = 0; k < list.length; k++) test(list[k]); }
      const tNext = Math.min(tMaxX, tMaxZ);
      if (tNext > best || tNext > far) break;
      if (tMaxX < tMaxZ) { cx += stepX; tMaxX += tDX; } else { cz += stepZ; tMaxZ += tDZ; }
      // Left the grid in the direction of travel: nothing further can be hit.
      if ((cx >= gw && stepX > 0) || (cx < 0 && stepX < 0 && tMaxX !== Infinity) || (cz >= gh && stepZ > 0) || (cz < 0 && stepZ < 0 && tMaxZ !== Infinity)) break;
    }
    if (bestAxis < 0) return null;
    const n = [0, 0, 0]; n[bestAxis] = bestSign;
    return { t: best, n };
  }, "boxset-ray");
  proxy.userData.seal = seal;
  return proxy;
}

// ────────────────────────────────────────────────────────────────────────────────────
// Rocks
// ────────────────────────────────────────────────────────────────────────────────────
/**
 * A boulder or outcrop: an icosphere pushed out by layered noise, flattened at the bottom, faceted by a
 * fracture term (planes cut at random so it reads as broken stone, not a blob). Vertex colour darkens the
 * underside and the crevices. Returns a BufferGeometry in world space.
 */
export function rockGeometry(THREE, rnd, { x, y, z, sx = 1, sy = 0.7, sz = 1, detail = 4, rough = 0.35, yaw = null, sink = 0.25, tint = [1, 1, 1] }) {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const p = g.attributes.position, v = new THREE.Vector3();
  const seed = rnd() * 100, N = makeNoise((seed * 1000) | 0);
  const planes = [];
  for (let k = 0; k < 7; k++) {
    const a = rnd() * TAU, e = (rnd() - 0.3) * 1.2;
    planes.push([Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e), 0.62 + rnd() * 0.3]);
  }
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    let k = 1 + N.fbm2(v.x * 1.3 + seed, v.z * 1.3 + v.y * 0.7, 4) * rough + N.fbm2(v.x * 4.1, v.y * 4.1 + v.z * 2.3, 3) * rough * 0.25;
    // Fracture planes: clamp the radius so a face is flat where a plane cuts it.
    for (const [px, py, pz, d] of planes) { const dd = v.x * px + v.y * py + v.z * pz; if (dd * k > d) k = d / Math.max(0.2, dd); }
    v.multiplyScalar(k);
    if (v.y < -0.25) v.y = -0.25 + (v.y + 0.25) * 0.3;   // a flatter base that sits in the ground
    p.setXYZ(i, v.x * sx, v.y * sy, v.z * sz);
    const crev = Math.max(0, -N.n2(v.x * 3.3 + 9, v.z * 3.3 - v.y * 2)) * 0.45;
    const under = Math.min(1, Math.max(0, 0.5 + v.y * 0.9));
    const s = (0.55 + under * 0.45) * (1 - crev);
    col[i * 3] = s * tint[0]; col[i * 3 + 1] = s * tint[1]; col[i * 3 + 2] = s * tint[2];
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  g.rotateY(yaw == null ? rnd() * TAU : yaw);
  g.translate(x, y + sy * (0.25 - sink), z);
  g.deleteAttribute("uv");
  return g;
}

/** Material for rocks and stone that uses world-space triplanar mapping of a ground layer (rock by default). */
export function triplanarMaterial(THREE, layer = { kind: "rock" }, { tile = 3, color = 0xffffff, rough = null, key = "" } = {}) {
  const arrays = layerArrays(THREE, [layer]);
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough ?? arrays.rough[0], metalness: 0, vertexColors: true });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.tAlb = { value: arrays.alb };
    shader.uniforms.tNrm = { value: arrays.nrm };
    shader.uniforms.uTile = { value: 1 / tile };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>
        varying vec3 vRWPos; varying vec3 vRWNrm;`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        {
          vec4 rp = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            rp = instanceMatrix * rp;
          #endif
          #ifdef USE_BATCHING
            rp = batchingMatrix * rp;
          #endif
          vRWPos = (modelMatrix * rp).xyz;
          vec3 rn = objectNormal;
          #ifdef USE_INSTANCING
            rn = mat3(instanceMatrix) * rn;
          #endif
          #ifdef USE_BATCHING
            rn = mat3(batchingMatrix) * rn;
          #endif
          vRWNrm = normalize(mat3(modelMatrix) * rn);
        }`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        precision highp sampler2DArray;
        uniform sampler2DArray tAlb; uniform sampler2DArray tNrm; uniform float uTile;
        varying vec3 vRWPos; varying vec3 vRWNrm;
        vec3 rN;`)
      .replace("#include <map_fragment>", `
        {
          vec3 n = normalize(vRWNrm);
          vec3 bw = pow(abs(n), vec3(4.0)); bw /= (bw.x + bw.y + bw.z);
          vec2 ux = vRWPos.zy * uTile, uy = vRWPos.xz * uTile, uz = vRWPos.xy * uTile;
          vec4 cx = texture(tAlb, vec3(ux, 0.0)), cy = texture(tAlb, vec3(uy, 0.0)), cz = texture(tAlb, vec3(uz, 0.0));
          vec3 nx = texture(tNrm, vec3(ux, 0.0)).xyz * 2.0 - 1.0, ny = texture(tNrm, vec3(uy, 0.0)).xyz * 2.0 - 1.0, nz = texture(tNrm, vec3(uz, 0.0)).xyz * 2.0 - 1.0;
          vec3 wx = vec3(0.0, nx.y, nx.x) * sign(n.x), wy = vec3(ny.x, 0.0, ny.y), wz = vec3(nz.x, nz.y, 0.0) * sign(n.z);
          rN = normalize(n + wx * bw.x * 1.3 + wy * bw.y * 1.3 + wz * bw.z * 1.3);
          diffuseColor.rgb *= (cx * bw.x + cy * bw.y + cz * bw.z).rgb;
        }`)
      .replace("#include <normal_fragment_maps>", `normal = normalize((viewMatrix * vec4(rN, 0.0)).xyz);`);
  };
  m.customProgramCacheKey = () => "triplanar-" + layer.kind + "-" + key;
  m.userData.shared = m.userData._cachedShared = true;
  m.userData.footstepSurface = layer.kind === "rock" ? "stone" : "gravel";
  return m;
}

export const groundLayer = makeLayer;
