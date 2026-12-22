/*
 * SUNKEN TEMPLE — a Maya city swallowed by rainforest, in a river valley about 220 m across.
 *
 * The land is real: a river winds down the west side of the valley between muddy banks, the ground rolls,
 * the temple stands on a raised plateau in the middle, a forested ridge climbs along the east, and the
 * valley walls rise into jungle hills all round. Three ways through the map:
 *
 *   west    the river: a stone bridge, a fallen-tree crossing, two fords, and a ruined village on the far bank
 *   centre  the great pyramid: climb the south stair to the shrine on top, or go through the base, where
 *           a passage runs east to west and north out of a central chamber
 *   east    the ridge: a stepped watchtower over the valley, a palace on its terrace with rooms and a
 *           walkable roof
 *
 * and two cross-links: the ball court to the south (two long structures with sloped faces you can run up)
 * and the cenote to the north (a sinkhole pool with a stair cut into its wall).
 *
 * Everything stands on the ground it is built on: footings go down into the land, nothing floats.
 */
import { createWaterBody } from "./water-body.js?v=20261221-yard-v2";

export const RUINS_HALF = 110;

// River centreline (x, z), north to south.
const RIVER_CTRL = [[-76, -190], [-68, -130], [-50, -88], [-56, -42], [-71, -4], [-64, 36], [-46, 70], [-51, 112], [-67, 190]];
const WATER_Y = -1.35;

const PYR = { x: 12, z: -8, base: 15, tier: 2.64, tiers: 5 };
const PLATEAU_Y = 4.2;
const COURT = { x: 28, z: 68 };
const PALACE = { x: 62, z: -50 };
const CENOTE = { x: 30, z: -84, r: 8.5, water: -5.4, floor: -7.2 };
const TOWER = { x: 94, z: 14 };
const VILLAGE = { x: -94, z: 12 };
const BRIDGE_Z = -42;

const SPAWNS = [
  [-100, -58], [-96, 34], [-84, 88], [-92, -96],
  [99, -28], [101, 44], [86, 92], [92, -88],
  [2, -100], [58, -96], [-28, -74],
  [-10, 100], [62, 100], [-26, 48],
  [44, 24], [-22, -40],
];

export function ruins(core) {
  const { THREE, surfaces, mat, rngFor } = core;
  return {
    id: "pvp_ruins",
    name: "SUNKEN TEMPLE",
    tag: "Jungle valley · river, pyramid, ball court",
    half: RUINS_HALF,
    bounds: { x0: -128, x1: 128, z0: -128, z1: 128 },   // the sky behind the valley wall; the wall's own foot is the edge (kit.edge)
    spawns: SPAWNS,
    env: {
      air: 1,   // how strongly sunbeams show (damp forest air); see LIGHTING in post-fx-shaders.js
      water: true,
      bg: 0xb4c6c2, fog: 0xb4c6c2, fogNear: 28, fogFar: 260, bright: true,
      hemi: [0xd2e6f4, 0x4c5a30, 0.72], sun: [0xfff0d4, 8.2, [-58, 96, 42]], shadow: 132, shadowSize: 4096, envIntensity: 0.95,
      sky: { sun: [-58, 96, 42], zenith: 0x5d9fe0, horizon: 0xdcecee, ground: 0x4a5a36, sunColor: 0xfff4da, cloud: 0.55 },
      look: { tint: 0xfff6e4, vignette: 0.24, bloom: 0.14, threshold: 1.7, saturation: 1.05 },
    },
    preview: { eye: 1.7, path: [[-20, -40], [0, -20], [12, 14], [24, 46]] },

    build(kit, host) {
      const world = host.world;
      const N = kit.noise(11), N2 = kit.noise(29);
      const { smooth, lerp } = kit;
      const rnd = rngFor(91), srnd = rngFor(2024);

      // ── Materials ────────────────────────────────────────────────────────────────────
      const stone = mat("tv-stone", surfaces.stone("tv-stone", { base: [160, 152, 130], moss: .5, blocks: 4 }), { tile: 3 });
      const stoneMoss = mat("tv-stone-m", surfaces.stone("tv-stone-m", { base: [128, 124, 104], moss: .95, blocks: 4 }), { tile: 3 });
      const stoneBig = mat("tv-stone-b", surfaces.stone("tv-stone-b", { base: [150, 144, 122], moss: .65, blocks: 2 }), { tile: 4 });
      const plaster = mat("tv-plaster", surfaces.stone("tv-plaster", { base: [184, 172, 146], moss: .3, blocks: 1 }), { tile: 5 });
      const timber = mat("tv-timber", surfaces.wood("tv-timber", { base: [104, 82, 58], planks: 3, grey: .35 }), { tile: 2.5 });
      const thatch = mat("tv-thatch", surfaces.wood("tv-thatch", { base: [150, 124, 80], planks: 10, grey: .2 }), { tile: 1.6, rough: 1 });
      const rockMat = kit.rockMaterial({ kind: "rock", opts: { palette: { rock0: [62, 62, 54], rock1: [124, 122, 104], warm: [98, 102, 76], lichen: [[96, 116, 62], [122, 136, 80], [84, 102, 52]] } } }, { tile: 3.2, key: "jungle" });
      const mossRock = kit.rockMaterial({ kind: "moss" }, { tile: 2.5, key: "jungle-moss" });

      // ── The land ─────────────────────────────────────────────────────────────────────
      const river = kit.spline(RIVER_CTRL, 2);
      const EXT = RUINS_HALF + 56;
      const riverField = kit.distanceField([river], { x0: -EXT, z0: -EXT, x1: EXT, z1: EXT, cell: 1, maxD: 26 });
      // A coarse copy for the distant hills (the river runs on out of the valley).
      const riverFar = kit.distanceField([river], { x0: -560, z0: -560, x1: 560, z1: 560, cell: 4, maxD: 30 });
      const riverAt = (x, z) => (Math.abs(x) < EXT - 1 && Math.abs(z) < EXT - 1 ? riverField : riverFar).at(x, z);
      // Fords: the bed rises to a wadeable gravel bar at these points along the river.
      const fords = [[-50, -88], [-48, 94]];
      // Trails: muddy paths through the forest between the places that matter.
      const trails = [
        [[-103, 20], [-92, 16], [-76, 2], [-68, -26], [-72, -40]],
        [[-40, -42], [-24, -34], [-8, -20], [-2, -10]],
        [[12, 12], [14, 28], [22, 44], [28, 46]],
        [[12, -24], [18, -44], [26, -64], [30, -74]],
        [[27, -8], [46, -12], [62, -18], [78, -6], [90, 8]],
        [[62, -36], [60, -20]],
        [[28, 92], [8, 104], [-18, 100], [-36, 84], [-42, 74]],
        [[-52, 66], [-70, 56], [-90, 42], [-100, 36]],
        [[92, 10], [98, -30], [86, -74], [56, -92], [38, -88]],
        [[44, 70], [66, 70], [88, 62], [100, 46]],
        [[-72, -40], [-84, -66], [-68, -84], [-50, -88], [-34, -94], [-6, -98], [20, -86]],
        [[-84, 96], [-66, 94], [-48, 94], [-30, 99], [-14, 104]],
        [[-4, -6], [-26, 6], [-44, 22], [-58, 32]],
      ].map((t) => kit.spline(t, 1.5));
      const trailField = kit.distanceField(trails, { x0: -EXT, z0: -EXT, x1: EXT, z1: EXT, cell: 0.5, maxD: 5 });
      const trailDist = (x, z) => (Math.abs(x) < EXT - 1 && Math.abs(z) < EXT - 1 ? trailField.d(x, z) : 5);

      /**
       * How far past the foot of the valley wall a point is (negative inside the valley). The foot is a rounded square
       * pushed out into bays (never in past FOOT); a sheer band of grey limestone rises from it, and it is the map's edge.
       */
      const FOOT = 106;
      const footPast = (x, z) => Math.pow(Math.abs(x) ** 8 + Math.abs(z) ** 8, 1 / 8) - (FOOT + Math.max(0, Math.min(6, 2.4 + N2.fbm2(x / 50 + 11, z / 50, 3) * 7)));
      this.inside = (x, z, m = -1) => footPast(x, z) < m;   // spawns (main.js) and plant colliders (kit) ask this
      const rect = (x, z, cx, cz, hx, hz, soft) => { const dx = Math.max(0, Math.abs(x - cx) - hx), dz = Math.max(0, Math.abs(z - cz) - hz); return 1 - smooth(0, soft, Math.hypot(dx, dz)); };
      function baseHeight(x, z) {
        let h = N.fbm2(x / 78, z / 78, 5) * 3.4 + N2.fbm2(x / 24, z / 24, 3) * 0.6;
        // East ridge.
        const ridge = smooth(52, 104, x) * (7 + N.ridge2(z / 55 + 3, x / 70, 4) * 8);
        h += ridge;
        // Valley walls, as karst weathers: an apron of fallen blocks under the jungle, up to the foot of a sheer band of
        // limestone (where the map ends: you walk up to the rock and stop), and forested hills climbing behind its lip.
        const f = footPast(x, z);
        h += Math.pow(smooth(-16, 0, f), 1.7) * 3;
        h += smooth(0, 2.6, f) * (11 + N2.fbm2(x / 36 + 5, z / 36, 3) * 4);
        h += smooth(2.6, 60, f) * (16 + N2.fbm2(x / 40, z / 40, 4) * 10);
        // The west of the valley sits a little lower, toward the river.
        h -= smooth(-10, -70, x) * 1.2;
        return h;
      }
      function height(x, z) {
        let h = baseHeight(x, z);
        // Temple plateau.
        const rp = Math.hypot((x - PYR.x) * 0.92, z - PYR.z);
        h = lerp(h, PLATEAU_Y + N2.fbm2(x / 9, z / 9, 2) * 0.08, smooth(42, 23, rp));
        // Ball court: a flat sunken floor.
        h = lerp(h, -0.6, rect(x, z, COURT.x, COURT.z, 12, 27, 9));
        // Palace terrace on the ridge foot.
        h = lerp(h, 1.4, rect(x, z, PALACE.x, PALACE.z, 19, 14, 10));
        // Village shelf on the west bank.
        h = lerp(h, 0.5 + N2.fbm2(x / 12, z / 12, 2) * 0.3, rect(x, z, VILLAGE.x, VILLAGE.z, 16, 20, 10) * (1 - smooth(-9, -2.5, footPast(x, z))));   // (the shelf stops short of the cliff)
        // Tower knoll on the ridge.
        h = lerp(h, baseHeight(TOWER.x, TOWER.z) + 0.6, rect(x, z, TOWER.x, TOWER.z, 6, 6, 8));
        // Trails wear the ground down a little and smooth it.
        // River channel: a muddy bank down to the bed, deepest in the middle.
        const { d, along } = riverAt(x, z);
        if (d < 24) {
          let bed = -2.45;
          for (const [fx, fz] of fords) bed = lerp(bed, -1.78, smooth(14, 4, Math.hypot(x - fx, z - fz)));
          const meander = Math.sin(along * 0.05) * 0.6;
          const dd = Math.max(0, d - meander);
          const ch = dd < 5.4 ? bed + (dd / 5.4) ** 2 * (WATER_Y - 0.1 - bed) : WATER_Y - 0.1 + smooth(5.4, 12, dd) * 1.7;
          const gorge = smooth(-14, 0, footPast(x, z));
          h = lerp(ch, Math.max(h, ch), smooth(lerp(10, 7.2, gorge), lerp(24, 11.5, gorge), dd));
          if (dd < 10) h = Math.min(h, ch + smooth(5, 10, dd) * 1.5);
        }
        // Cenote: a round pit with near-vertical walls.
        const rc = Math.hypot(x - CENOTE.x, z - CENOTE.z);
        if (rc < 13) {
          const rim = h;
          h = lerp(CENOTE.floor + N.fbm2(x / 4, z / 4, 2) * 0.2, rim, smooth(CENOTE.r - 0.2, CENOTE.r + 0.6, rc));
        }
        return h;
      }
      const slopeSplat = (slope) => smooth(0.62, 1.05, slope);
      const clearing = (x, z) => Math.max(
        smooth(34, 20, Math.hypot(x - PYR.x, z - PYR.z)),
        rect(x, z, COURT.x, COURT.z, 13, 29, 6),
        rect(x, z, PALACE.x, PALACE.z, 20, 15, 6) * 0.8,
        rect(x, z, VILLAGE.x, VILLAGE.z, 14, 18, 8) * 0.7,
      );
      function splat(x, z, y, slope) {
        const rock = Math.max(slopeSplat(slope), smooth(CENOTE.r + 1.6, CENOTE.r - 0.2, Math.hypot(x - CENOTE.x, z - CENOTE.z)) * 0.9);
        const { d } = riverAt(x, z);
        const bank = smooth(13, 5, d) + (y < WATER_Y + 0.6 ? 0.6 : 0);
        const trail = smooth(2.4, 0.6, trailDist(x, z)) * 0.9;
        const mud = Math.max(bank, trail);
        const grass = clearing(x, z) * (0.7 + N2.fbm2(x / 6, z / 6, 2) * 0.6) + smooth(0.2, 0.6, N.fbm2(x / 30 + 5, z / 30, 3)) * 0.5;
        const forest = 1 - Math.max(grass, 0) * 0.85;
        return [Math.max(0, forest) * (1 - rock) * (1 - mud), Math.max(0, grass) * (1 - rock) * (1 - mud), rock, mud * (1 - rock * 0.5)];
      }
      function tint(x, z, y) {
        // Darker, wetter ground toward the water and in the cenote.
        const wet = y < WATER_Y + 1.2 ? smooth(WATER_Y + 1.2, WATER_Y, y) * 0.35 : 0;
        const k = 1 - wet;
        return [k * 0.98, k, k * 0.96];
      }
      const field = kit.terrain({
        half: RUINS_HALF, margin: 52, cell: 1, height, splat, tint,
        layers: [
          { kind: "forest", tile: 3.6 },
          { kind: "meadow", tile: 2.6 },
          { kind: "rock", tile: 6, triplanar: true, opts: { palette: { rock0: [80, 82, 72], rock1: [160, 156, 138], warm: [116, 114, 92], lichen: [[92, 112, 58], [118, 132, 74], [80, 98, 48]] } } },
          { kind: "mud", tile: 3.2 },
        ],
        surface: (x, z) => {
          const f = kit.field, w = splat(x, z, f.heightAt(x, z), f.slopeAt(x, z));
          return ["grass", "grass", "stone", "gravel"][w.indexOf(Math.max(...w))];
        },
        far: { radius: 520, cell: 10 },
        ao: 0.55,
      });
      const G = (x, z) => field.heightAt(x, z);

      // ── Water: the river and the cenote pool ─────────────────────────────────────────
      const light = { sunDir: [-58, 96, 42], sunColor: 0xfff0d4, sunIntensity: 8.2, sky: 0x6f9fca, horizon: 0xcfe0e2 };
      const riverWater = createWaterBody(THREE, field, { level: WATER_Y, path: river, width: 30, tint: 0x6a6a3e, deep: 0x2c3420, clarity: 0.9, flow: 0.55 });
      riverWater.setLight({ ...light, light: 0.55 });
      kit.deco(riverWater.group);
      host.waterMirror?.(riverWater);
      const pool = createWaterBody(THREE, field, { level: CENOTE.water, exitRise: (x,z) => {
        const angle = Math.atan2(z - CENOTE.z, x - CENOTE.x);
        const rim = CENOTE.r + 1.7;
        return G(CENOTE.x + rim*Math.cos(angle), CENOTE.z + rim*Math.sin(angle)) - CENOTE.water + 1.6;
      }, disc: [CENOTE.x, CENOTE.z, CENOTE.r + 0.6], tint: 0x3f8c84, deep: 0x0c3a3e, clarity: 1.8, flow: 0.0, foam: 0.2 });
      pool.setLight({ ...light, light: 0.45 });
      kit.deco(pool.group);
      host.waterMirror?.(pool);


      // ── Building helpers ─────────────────────────────────────────────────────────────
      /** Pieces of the box [x0,x1, y0,y1, z0,z1] left after cutting out every hole (doors, windows, passages). */
      function carve(b, holes) {
        for (let i = 0; i < holes.length; i++) {
          const h = holes[i];
          if (h[0] >= b[1] || h[1] <= b[0] || h[2] >= b[3] || h[3] <= b[2] || h[4] >= b[5] || h[5] <= b[4]) continue;
          const out = [], rest = holes.slice(i + 1);
          if (h[0] > b[0]) out.push([b[0], h[0], b[2], b[3], b[4], b[5]]);
          if (h[1] < b[1]) out.push([h[1], b[1], b[2], b[3], b[4], b[5]]);
          const x0 = Math.max(b[0], h[0]), x1 = Math.min(b[1], h[1]);
          if (h[2] > b[2]) out.push([x0, x1, b[2], h[2], b[4], b[5]]);
          if (h[3] < b[3]) out.push([x0, x1, h[3], b[3], b[4], b[5]]);
          const y0 = Math.max(b[2], h[2]), y1 = Math.min(b[3], h[3]);
          if (h[4] > b[4]) out.push([x0, x1, y0, y1, b[4], h[4]]);
          if (h[5] < b[5]) out.push([x0, x1, y0, y1, h[5], b[5]]);
          return out.flatMap((p) => carve(p, rest));
        }
        return [b];
      }
      /** A solid block from corner to corner, minus holes. */
      function block(x0, x1, y0, y1, z0, z1, m, holes = [], o = {}) {
        for (const [a0, a1, b0, b1, c0, c1] of carve([x0, x1, y0, y1, z0, z1], holes)) {
          if (a1 - a0 < 0.01 || b1 - b0 < 0.01 || c1 - c0 < 0.01) continue;
          kit.solid(a1 - a0, b1 - b0, c1 - c0, (a0 + a1) / 2, b0, (c0 + c1) / 2, m, o);
        }
      }
      /** The lowest ground under a footprint (so a footing reaches down into it). */
      function lowGround(x0, x1, z0, z1) {
        let lo = Infinity;
        for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) lo = Math.min(lo, G(lerp(x0, x1, i / 4), lerp(z0, z1, j / 4)));
        return lo;
      }
      /** A platform or plinth from below the ground up to `top`. */
      function footing(x0, x1, z0, z1, top, m, holes = []) { block(x0, x1, lowGround(x0, x1, z0, z1) - 0.6, top, z0, z1, m, holes); }
      /**
       * Treads up a slope or a stair, running `dir` (+x -x +z -z) from (x, z), `w` wide, from y0 to y1, each tread
       * `run` deep. `draw` false makes collision only (under a drawn wedge).
       */
      function stair({ x, z, dir, w, y0, y1, run = 0.34, rise = 0.3, m, draw = true }) {
        const n = Math.max(1, Math.round((y1 - y0) / rise)), r = (y1 - y0) / n;
        const sx = dir === "+x" ? 1 : dir === "-x" ? -1 : 0, sz = dir === "+z" ? 1 : dir === "-z" ? -1 : 0;
        for (let i = 0; i < n; i++) {
          const cx = x + sx * (run * i + run / 2), cz = z + sz * (run * i + run / 2);
          const bw = sx ? run : w, bd = sz ? run : w;
          const g = lowGround(cx - bw / 2, cx + bw / 2, cz - bd / 2, cz + bd / 2);
          kit.solid(bw, y0 + r * (i + 1) - Math.min(g, y0) + 0.4, bd, cx, Math.min(g, y0) - 0.4, cz, m, { draw });
        }
        return { x: x + sx * run * n, z: z + sz * run * n };
      }
      /** A stair whose top tread ends at (x, z) at height `top`, climbing toward `dir`; it starts wherever the ground meets it. */
      function stairUp(x, z, dir, w, top, m, run = 0.34) {
        const dx = dir === "+x" ? 1 : dir === "-x" ? -1 : 0, dz = dir === "+z" ? 1 : dir === "-z" ? -1 : 0;
        let y0 = G(x, z), sx = x, sz = z;
        for (let k = 0; k < 4; k++) {
          const n = Math.max(1, Math.round((top - y0) / 0.3));
          sx = x - dx * n * run; sz = z - dz * n * run; y0 = Math.min(top - 0.3, G(sx, sz));
        }
        if (top - y0 < 0.3) return;
        stair({ x: sx, z: sz, dir, w, y0, y1: top, run, m });
      }
      /** A sloped stone face drawn as one smooth wedge, walked as low treads (each well under the step-up). */
      function slope({ x0, x1, z0, z1, yLow, yHigh, dir, m }) {
        // dir: the side that is high (+x -x +z -z).
        const along = dir === "+x" || dir === "-x";
        const len = along ? x1 - x0 : z1 - z0, n = Math.max(2, Math.ceil((yHigh - yLow) / 0.24));
        for (let i = 0; i < n; i++) {
          const f0 = i / n, f1 = (i + 1) / n, top = yLow + (yHigh - yLow) * f1;
          let a0, a1;
          if (dir === "+x" || dir === "+z") { a0 = f0; a1 = f1; } else { a0 = 1 - f1; a1 = 1 - f0; }
          if (along) block(x0 + len * a0, x0 + len * a1, yLow - 1, top, z0, z1, m, [], { draw: false });
          else block(x0, x1, yLow - 1, top, z0 + len * a0, z0 + len * a1, m, [], { draw: false });
        }
        // The wedge: a prism from the low edge to the high edge.
        const P = [];
        const hi = (px, pz) => { const f = along ? (px - x0) / (x1 - x0) : (pz - z0) / (z1 - z0); const k = dir === "+x" || dir === "+z" ? f : 1 - f; return yLow + (yHigh - yLow) * k; };
        const c = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([px, pz]) => [px, hi(px, pz), pz]);
        const b = c.map(([px, , pz]) => [px, yLow - 1, pz]);
        const quad = (a, bb, cc, d) => P.push(a, bb, cc, a, cc, d);
        quad(c[0], c[3], c[2], c[1]);            // top
        quad(b[0], b[1], b[2], b[3]);            // bottom
        quad(b[0], c[0], c[1], b[1]); quad(b[1], c[1], c[2], b[2]); quad(b[2], c[2], c[3], b[3]); quad(b[3], c[3], c[0], b[0]);
        // Box-projected texture: each triangle takes the two axes across its own face.
        const pos = new Float32Array(P.length * 3), uv = new Float32Array(P.length * 2), tile = m.userData.tile || 3;
        for (let t = 0; t < P.length; t += 3) {
          const [a, b, c] = [P[t], P[t + 1], P[t + 2]];
          const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
          const nx = Math.abs(uy * vz - uz * vy), ny = Math.abs(uz * vx - ux * vz), nz = Math.abs(ux * vy - uy * vx);
          for (let k = 0; k < 3; k++) {
            const p = P[t + k], i = t + k;
            pos.set(p, i * 3);
            if (ny >= nx && ny >= nz) { uv[i * 2] = p[0] / tile; uv[i * 2 + 1] = p[2] / tile; }
            else if (nx >= nz) { uv[i * 2] = p[2] / tile; uv[i * 2 + 1] = p[1] / tile; }
            else { uv[i * 2] = p[0] / tile; uv[i * 2 + 1] = p[1] / tile; }
          }
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
        geo.computeVertexNormals();
        kit.part(m).parts.push(geo);
      }
      /** Rubble: a heap of fallen blocks (drawn rotated; collision is the heap's body). */
      function rubble(x, z, r, count, m) {
        const rb = kit.batch(m.userData.tile || 3);
        for (let i = 0; i < count; i++) {
          const a = srnd() * Math.PI * 2, d = Math.sqrt(srnd()) * r, s = 0.4 + srnd() * 0.6;
          const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, py = G(px, pz) + s * 0.25 + (1 - d / r) * 0.3;
          rb.box(s * 1.4, s * 0.8, s, px, py, pz, srnd() * 3, (srnd() - 0.5) * 0.5, (srnd() - 0.5) * 0.4);
        }
        kit.autoCollide(rb.parts, { cell: 0.35, surface: "stone", tol: 0.2 });
        kit.part(m).parts.push(...rb.parts);
      }
      /** A carved stela with glyphs on both broad faces. */
      const glyph = new THREE.MeshStandardMaterial({ map: kit.nature().glyphs(), roughness: 1, metalness: 0 });
      glyph.userData.shared = glyph.userData._cachedShared = true;
      function stela(x, z, ry = 0) {
        const y = G(x, z) - 0.3;
        const slab = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.0, 0.4), [stone, stone, stone, stone, glyph, glyph]);
        slab.position.set(x, y + 1.5, z); slab.rotation.y = ry; slab.rotation.z = (srnd() - 0.5) * 0.05;
        slab.castShadow = slab.receiveShadow = true; slab.raycast = () => {};
        kit.deco(slab);
        const c = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry));
        kit.hitbox(c * 1.1 + s * 0.4, 3.0, s * 1.1 + c * 0.4, x, y, z, "stone", true);
        kit.part(stoneMoss).box(1.6, 0.5, 1.0, x, y + 0.25, z, ry);
      }
      const keep = [];   // [x, z, hx, hz]: places plants must keep out of
      const keepRect = (x0, x1, z0, z1, m = 1.5) => keep.push([(x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2 + m, (z1 - z0) / 2 + m]);

      // ── The great pyramid ────────────────────────────────────────────────────────────
      {
        const { x: px, z: pz, base, tier, tiers } = PYR, y0 = PLATEAU_Y;
        // Passages through the base: east-west, a central chamber, and north out of the chamber.
        const pass = [
          [px - base - 1, px + base + 1, y0 - 0.1, y0 + 2.4, pz - 1.4, pz + 1.4],
          [px - 4.5, px + 4.5, y0 - 0.1, y0 + 3.8, pz - 4.5, pz + 4.5],
          [px - 1.4, px + 1.4, y0 - 0.1, y0 + 2.4, pz - base - 1, pz],
        ];
        footing(px - base, px + base, pz - base, pz + base, y0, stoneBig);
        for (let i = 0; i < tiers; i++) {
          const s = base - i * tier, b0 = y0 + i * tier, b1 = b0 + tier;
          block(px - s, px + s, b0, b1, pz - s, pz + s, i % 2 ? stone : stoneMoss, pass);
          // A projecting moulding along the top of each tier.
          for (const [w, d, cx, cz] of [[s * 2 + 0.3, 0.35, px, pz - s], [s * 2 + 0.3, 0.35, px, pz + s], [0.35, s * 2, px - s, pz], [0.35, s * 2, px + s, pz]]) {
            kit.part(stoneBig).box(w, 0.28, d, cx, b1 - 0.32, cz);
          }
        }
        // The south stair, flanked by sloping balustrades, from the plateau to the top platform.
        const top = y0 + tier * tiers, sw = 7, run = 0.36, n = Math.round((top - y0) / 0.3);
        const z0 = pz + (base - tier * (tiers - 1)) + n * run;
        stair({ x: px, z: z0, dir: "-z", w: sw, y0, y1: top, run, m: stone });
        for (const sx of [-1, 1]) {
          const bx = px + sx * (sw / 2 + 0.55);
          slope({ x0: bx - 0.55, x1: bx + 0.55, z0: z0 - n * run, z1: z0, yLow: y0 + 0.5, yHigh: top + 0.5, dir: "-z", m: stoneBig });
        }
        keepRect(px - base - 1, px + base + 1, pz - base - 1, z0 + 1, 3);
        // The shrine on top: three rooms behind a doorway, windows east and west, a roof comb above.
        const s4 = base - tier * (tiers - 1), sy = top;
        const W = 8, D = 6.5, H = 3.3, t = 0.8;
        const sx0 = px - W / 2, sx1 = px + W / 2, sz0 = pz - D / 2 - 0.6, sz1 = sz0 + D;
        const door = [px - 1.1, px + 1.1, sy, sy + 2.5, sz1 - t - 0.1, sz1 + 0.1];
        const winE = [sx1 - t - 0.1, sx1 + 0.1, sy + 1.2, sy + 2.0, pz - 1.2, pz - 0.2];
        const winW = [sx0 - 0.1, sx0 + t + 0.1, sy + 1.2, sy + 2.0, pz - 1.2, pz - 0.2];
        block(sx0, sx1, sy, sy + H, sz0, sz0 + t, plaster);
        block(sx0, sx1, sy, sy + H, sz1 - t, sz1, plaster, [door]);
        block(sx0, sx0 + t, sy, sy + H, sz0 + t, sz1 - t, plaster, [winW]);
        block(sx1 - t, sx1, sy, sy + H, sz0 + t, sz1 - t, plaster, [winE]);
        block(px - 0.4, px + 0.4, sy, sy + H, sz0 + t, sz0 + t + 2.2, plaster);       // inner wall stub
        block(sx0 - 0.3, sx1 + 0.3, sy + H, sy + H + 0.55, sz0 - 0.3, sz1 + 0.3, stoneBig);
        // Roof comb: a pierced crest wall on the roof's spine.
        block(px - 3.6, px + 3.6, sy + H + 0.55, sy + H + 3.2, pz - 1.0, pz - 0.4, plaster,
          [[px - 2.6, px - 1.4, sy + H + 1.2, sy + H + 2.4, pz - 1.1, pz - 0.3], [px - 0.6, px + 0.6, sy + H + 1.2, sy + H + 2.4, pz - 1.1, pz - 0.3], [px + 1.4, px + 2.6, sy + H + 1.2, sy + H + 2.4, pz - 1.1, pz - 0.3]]);
        // Altar inside.
        block(px + 1.6, px + 3.4, sy, sy + 0.9, sz0 + t + 0.4, sz0 + t + 1.4, stoneBig);
        void s4;
        stela(px - 5, pz + base + 6, 0); stela(px + 5 + 4, pz + base + 6, 0);
      }

      // ── The ball court ───────────────────────────────────────────────────────────────
      {
        const { x: cx, z: cz } = COURT, fy = -0.6, len = 40, z0 = cz - len / 2, z1 = cz + len / 2;
        for (const side of [-1, 1]) {
          // Each structure: a bench, a sloped apron up to a terrace, a back wall; stairs at the ends from outside.
          const inner = cx + side * 5, apronEnd = cx + side * 9.5, back = cx + side * 16;
          const [ax0, ax1] = side < 0 ? [apronEnd, inner] : [inner, apronEnd];
          const [tx0, tx1] = side < 0 ? [back, apronEnd] : [apronEnd, back];
          block(Math.min(inner, inner + side * 1.2), Math.max(inner, inner + side * 1.2), fy - 0.5, fy + 0.85, z0, z1, stone);
          slope({ x0: ax0 + (side < 0 ? 0 : 1.2), x1: ax1 - (side < 0 ? 1.2 : 0), z0, z1, yLow: fy + 0.85, yHigh: fy + 3.9, dir: side < 0 ? "-x" : "+x", m: plaster });
          footing(tx0, tx1, z0, z1, fy + 3.9, stoneMoss);
          // A parapet along the outer edge, broken in places.
          for (let z = z0; z < z1; z += 4) if (srnd() < 0.75) block(side < 0 ? tx0 : tx1 - 0.7, side < 0 ? tx0 + 0.7 : tx1, fy + 3.9, fy + 4.9, z, z + 3.6, stone);
          // Stairs up the ends.
          for (const [sz, dir] of [[z0 + 0.3, "+z"], [z1 - 0.3, "-z"]]) stairUp((tx0 + tx1) / 2, sz, dir, 3.6, fy + 3.9, stone);
          // The stone ring, high on the apron's top edge, facing the alley.
          const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.16, 10, 24), stoneBig);
          ring.position.set(apronEnd - side * 0.1, fy + 4.6, cz); ring.rotation.y = Math.PI / 2; ring.castShadow = true; ring.raycast = () => {};
          kit.deco(ring);
          kit.hitbox(0.34, 1.42, 1.42, apronEnd - side * 0.1, fy + 4.6 - 0.71, cz, "stone", false);   // you stop at it; a shot still goes through
          block(apronEnd - 0.4, apronEnd + 0.4, fy + 3.9, fy + 4.3, cz - 0.2, cz + 0.2, stoneBig);
          // A small temple on the west structure's terrace.
          if (side < 0) {
            const bx0 = tx0 + 0.8, bx1 = tx1 - 0.6, by = fy + 3.9, door = [bx1 - 1, bx1 + 0.1, by, by + 2.4, cz - 1, cz + 1];
            block(bx0, bx1, by, by + 3, cz - 4, cz - 3.3, plaster);
            block(bx0, bx1, by, by + 3, cz + 3.3, cz + 4, plaster);
            block(bx0, bx0 + 0.7, by, by + 3, cz - 3.3, cz + 3.3, plaster);
            block(bx1 - 0.7, bx1, by, by + 3, cz - 3.3, cz + 3.3, plaster, [door]);
            block(bx0 - 0.2, bx1 + 0.2, by + 3, by + 3.5, cz - 4.2, cz + 4.2, stoneBig);
          }
        }
        // End zones: low walls round the two ends of the I.
        for (const ez of [z0 - 7, z1 + 7]) {
          block(cx - 12, cx + 12, fy - 0.4, fy + 1.1, ez - 0.35, ez + 0.35, stone, [[cx - 2, cx + 2, fy - 1, fy + 2, ez - 1, ez + 1]]);
        }
        keepRect(cx - 17, cx + 17, z0 - 8, z1 + 8, 2);
        stela(cx - 8, z0 - 4, 0.1); stela(cx + 8, z1 + 4, -0.1);
      }

      // ── The palace on its terrace ────────────────────────────────────────────────────
      {
        const { x: cx, z: cz } = PALACE, top = 3.8;
        const x0 = cx - 18, x1 = cx + 18, z0 = cz - 13, z1 = cz + 13;
        footing(x0, x1, z0, z1, top, stoneMoss);
        stairUp(cx, z1, "-z", 9, top, stone);
        stairUp(x0, cz + 4, "+x", 4, top, stone);
        // The long gallery: a row of five rooms opening south, thick walls, partition walls with doorways.
        const gx0 = x0 + 2, gx1 = x1 - 2, gz0 = z0 + 1.5, gz1 = gz0 + 8, H = 3.5, t = 0.9, rooms = 5, rw = (gx1 - gx0) / rooms;
        const doors = [];
        for (let r = 0; r < rooms; r++) { const mx = gx0 + rw * (r + 0.5); doors.push([mx - 1.1, mx + 1.1, top, top + 2.5, gz1 - t - 0.1, gz1 + 0.1]); }
        block(gx0, gx1, top, top + H, gz0, gz0 + t, plaster, [[gx0 + rw * 1.5 - 0.6, gx0 + rw * 1.5 + 0.6, top + 1.2, top + 2.1, gz0 - 0.1, gz0 + t + 0.1], [gx0 + rw * 3.5 - 0.6, gx0 + rw * 3.5 + 0.6, top + 1.2, top + 2.1, gz0 - 0.1, gz0 + t + 0.1]]);
        block(gx0, gx1, top, top + H, gz1 - t, gz1, plaster, doors);
        block(gx0, gx0 + t, top, top + H, gz0 + t, gz1 - t, plaster);
        block(gx1 - t, gx1, top, top + H, gz0 + t, gz1 - t, plaster);
        for (let r = 1; r < rooms; r++) { const wx = gx0 + rw * r; block(wx - 0.4, wx + 0.4, top, top + H, gz0 + t, gz1 - t, plaster, [[wx - 0.5, wx + 0.5, top, top + 2.3, gz0 + 2.6, gz0 + 4.2]]); }
        // Roof slabs over three of the rooms; the other two have fallen in (rubble on the floor).
        for (let r = 0; r < rooms; r++) {
          const rx0 = gx0 + rw * r, rx1 = rx0 + rw;
          if (r === 2 || r === 4) { rubble((rx0 + rx1) / 2, (gz0 + gz1) / 2, 1.6, 10, stoneMoss); continue; }
          block(rx0 - (r === 0 ? 0.3 : 0), rx1 + (r === rooms - 1 ? 0.3 : 0), top + H, top + H + 0.45, gz0 - 0.3, gz1 + 0.3, stoneBig);
        }
        // Roof parapets and a stair to the roof from the courtyard.
        block(gx0 - 0.3, gx0 + rw * 2, top + H + 0.45, top + H + 1.4, gz0 - 0.3, gz0 + 0.3, stone);
        block(gx0 + rw * 3, gx0 + rw * 4, top + H + 0.45, top + H + 1.4, gz0 - 0.3, gz0 + 0.3, stone);
        {
          const sx = gx0 + rw, n = 13, r = (H + 0.45) / n;
          for (let i = 0; i < n; i++) kit.solid(2.4, r * (i + 1), 0.32, sx, top, gz1 + 0.3 + (n - i - 0.5) * 0.32, stone);
        }
        // East wing: an L of two rooms round the courtyard.
        const ex0 = x1 - 9, ex1 = x1 - 1.5, ez0 = gz1 + 2.5, ez1 = z1 - 1.5;
        block(ex0, ex1, top, top + 3.2, ez0, ez0 + 0.8, plaster, [[ex0 + 2, ex0 + 4, top, top + 2.4, ez0 - 0.1, ez0 + 0.9]]);
        block(ex0, ex1, top, top + 3.2, ez1 - 0.8, ez1, plaster);
        block(ex0, ex0 + 0.8, top, top + 3.2, ez0 + 0.8, ez1 - 0.8, plaster, [[ex0 - 0.1, ex0 + 0.9, top, top + 2.4, ez1 - 5, ez1 - 3]]);
        block(ex1 - 0.8, ex1, top, top + 3.2, ez0 + 0.8, ez1 - 0.8, plaster, [[ex1 - 0.9, ex1 + 0.1, top + 1.2, top + 2.1, ez0 + 3, ez0 + 4.4]]);
        block(ex0 - 0.2, ex1 + 0.2, top + 3.2, top + 3.6, ez0 - 0.2, ez0 + 4.6, stoneBig);
        // Courtyard: a low altar and two stelae.
        block(cx - 2, cx + 2, top, top + 0.8, cz + 5, cz + 7, stoneBig);
        stela(cx - 8, cz + 8, 0.2); stela(cx + 3, cz + 10, -0.1);
        keepRect(x0 - 5, x1 + 1, z0 - 1, z1 + 6, 2);
      }

      // ── The watchtower on the ridge ──────────────────────────────────────────────────
      {
        // Two stepped stages. A stair climbs the west face to the first stage, and a second flight is cut into
        // the upper stage straight up to the top, which has a parapet with firing slots.
        const { x: tx, z: tz } = TOWER, g = G(tx, tz), y1 = g + 3, y2 = g + 6.6;
        footing(tx - 4.6, tx + 4.6, tz - 4.6, tz + 4.6, y1, stoneMoss);
        const slot = [tx - 3.2, tx + 0.7, y1 - 0.1, y2 + 2, tz - 0.85, tz + 0.85];
        block(tx - 3, tx + 3, y1, y2, tz - 3, tz + 3, stone, [slot]);
        stairUp(tx - 4.6, tz, "+x", 1.7, y1, stone, 0.32);
        const n = Math.round((y2 - y1) / 0.3), r = (y2 - y1) / n;
        for (let i = 0; i < n; i++) kit.solid(0.3, r * (i + 1), 1.7, tx - 3.15 + 0.3 * (i + 0.5), y1, tz, stone);
        for (const [a0, a1, b0, b1] of [[tx - 3, tx + 3, tz - 3, tz - 2.45], [tx - 3, tx + 3, tz + 2.45, tz + 3], [tx - 3, tx - 2.45, tz - 2.45, tz + 2.45], [tx + 2.45, tx + 3, tz - 2.45, tz + 2.45]]) {
          block(a0, a1, y2, y2 + 1.15, b0, b1, stone, [slot,
            [tx + 0.9, tx + 1.7, y2 + 0.6, y2 + 1.2, tz - 4, tz + 4], [tx - 1.9, tx - 1.1, y2 + 0.6, y2 + 1.2, tz - 4, tz + 4],
            [tx - 4, tx + 4, y2 + 0.6, y2 + 1.2, tz - 1.9, tz - 1.1], [tx - 4, tx + 4, y2 + 0.6, y2 + 1.2, tz + 1.1, tz + 1.9]]);
        }
        rubble(tx + 6.5, tz + 4, 2, 9, stoneMoss);
        keepRect(tx - 10, tx + 5, tz - 5, tz + 5, 2);
      }

      // ── The cenote ───────────────────────────────────────────────────────────────────
      {
        // Rough-cut steps wind down the pit wall from the rim to the floor, a third of the way round.
        const { x: cx, z: cz, r } = CENOTE, a0 = Math.PI / 2 - 0.2, rimY = G(cx + Math.cos(a0) * (r + 2.5), cz + Math.sin(a0) * (r + 2.5));
        const steps = Math.ceil((rimY - CENOTE.floor) / 0.3);
        for (let i = 0; i < steps; i++) {
          const a = a0 - i * 0.62 / (r - 0.4), rr = i === 0 ? r + 1.0 : i === 1 ? r + 0.3 : r - 0.4;
          const x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr, top = rimY + 0.05 - i * 0.3;
          kit.solid(1.6, top - (CENOTE.floor - 0.6), 1.6, x, CENOTE.floor - 0.6, z, stoneMoss);
        }
        // A broken ring wall round the rim, open where the stair starts.
        for (let k = 0; k < 18; k++) {
          const a = k / 18 * Math.PI * 2 + 0.17;
          const da = Math.abs(Math.atan2(Math.sin(a - a0), Math.cos(a - a0)));
          if (da < 0.55 || srnd() < 0.3) continue;
          const x = cx + Math.cos(a) * (r + 1.6), z = cz + Math.sin(a) * (r + 1.6);
          kit.solid(1.8, 1.0 + srnd() * 0.4, 1.8, x, G(x, z) - 0.45, z, stone);
        }
        keep.push([cx, cz, r + 3, r + 3]);
      }

      // ── The bridge over the river ────────────────────────────────────────────────────
      {
        const bz = BRIDGE_Z;
        const wx0 = -73, wx1 = -38, deckY = Math.max(G(wx0, bz), G(wx1, bz)) + 0.9, w = 4.6;
        // Deck and parapets, piers into the river, an arch under each span (drawn).
        block(wx0, wx1, deckY - 0.7, deckY, bz - w / 2, bz + w / 2, stone);
        for (const s of [-1, 1]) block(wx0, wx1, deckY, deckY + 0.95, bz + s * (w / 2 - 0.25) - 0.25, bz + s * (w / 2 - 0.25) + 0.25, stone);
        for (const pxp of [-61, -51]) footing(pxp - 1.4, pxp + 1.4, bz - w / 2 - 0.4, bz + w / 2 + 0.4, deckY - 0.7, stoneBig);
        // Each span is filled down to an arched underside (the spandrel), sliced so its curve reads.
        for (const [a, b] of [[-73, -62.4], [-59.6, -52.4], [-49.6, -38]]) {
          const span = b - a, k0 = 10;
          for (let k = 0; k < k0; k++) {
            const t = (k + 0.5) / k0, under = deckY - 0.7 - (1 - Math.sin(t * Math.PI)) * 1.8;
            kit.solid(span / k0 + 0.01, deckY - 0.7 - under + 0.02, w - 0.1, a + span * t, under, bz, stoneMoss);
          }
        }
        // Ramps up onto the deck at both ends.
        for (const [x, dir] of [[wx0 - 4.5, "+x"], [wx1 + 4.5, "-x"]]) {
          const gy = G(x, bz);
          slope({ x0: Math.min(x, x + (dir === "+x" ? 4.5 : -4.5)), x1: Math.max(x, x + (dir === "+x" ? 4.5 : -4.5)), z0: bz - w / 2, z1: bz + w / 2, yLow: gy, yHigh: deckY, dir, m: stone });
        }
        keepRect(wx0 - 6, wx1 + 6, bz - 4, bz + 4, 1);
      }

      // ── A giant fallen tree across the river ─────────────────────────────────────────
      {
        const a = [-60, 61], b = [-33, 79], len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(len / 0.5);
        const ya = G(...a) + 0.9, yb = G(...b) + 0.6, R = 0.95;
        const pts = [], rad = [];
        for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push([lerp(a[0], b[0], t), lerp(ya, yb, t) - R * 0.25, lerp(a[1], b[1], t)]); rad.push(R * (1.15 - t * 0.35)); }
        const flora = kit.flora();
        const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 24, R, 12, false);
        // The plant materials read vertex colour (occlusion) and a wind weight: give the log both (it does not sway).
        const vc = tube.attributes.position.count;
        tube.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(vc * 3).fill(0.8), 3));
        tube.setAttribute("wind", new THREE.Float32BufferAttribute(new Float32Array(vc * 2), 2));
        const uvs = tube.attributes.uv; for (let i = 0; i < uvs.count; i++) uvs.setXY(i, uvs.getY(i) * 2, uvs.getX(i) * len / 2);
        const log = new THREE.Mesh(tube, flora.materials.bark("fissured"));
        log.castShadow = log.receiveShadow = true; log.raycast = () => {};
        kit.deco(log);
        kit.autoCollide([tube], { cell: 0.45, surface: "wood", tol: 0.22 });
        void n;
        // Its root plate on the west bank, torn out of the ground.
        kit.rock(srnd, { x: a[0] - 2.5, y: G(a[0] - 2.5, a[1] - 1.5), z: a[1] - 1.5, sx: 2.2, sy: 2.4, sz: 1.2, rough: 0.5, tint: [0.55, 0.45, 0.35] }, mossRock);
      }

      // ── The village on the west bank ─────────────────────────────────────────────────
      {
        const { x: vx, z: vz } = VILLAGE;
        const houses = [[vx - 6, vz - 12, 7, 5.5], [vx + 7, vz - 8, 6, 5], [vx - 4, vz + 4, 8, 6], [vx + 8, vz + 10, 6, 6], [vx - 8, vz + 18, 6, 5]];
        houses.forEach(([hx, hz, w, d], i) => {
          const g = lowGround(hx - w / 2, hx + w / 2, hz - d / 2, hz + d / 2), t = 0.55;
          footing(hx - w / 2 - 0.4, hx + w / 2 + 0.4, hz - d / 2 - 0.4, hz + d / 2 + 0.4, g + 0.35, stoneBig);
          const roofed = i === 2, fy = g + 0.35, wallH = (k) => (roofed ? 2.6 : 0.9 + ((i * 7 + k * 3) % 5) * 0.4);
          const door = [hx - 0.9, hx + 0.9, fy, fy + (roofed ? 2.2 : 3), hz + d / 2 - t - 0.1, hz + d / 2 + 0.1];
          block(hx - w / 2, hx + w / 2, fy, fy + wallH(0), hz - d / 2, hz - d / 2 + t, stone);
          block(hx - w / 2, hx + w / 2, fy, fy + wallH(1), hz + d / 2 - t, hz + d / 2, stone, [door]);
          block(hx - w / 2, hx - w / 2 + t, fy, fy + wallH(2), hz - d / 2 + t, hz + d / 2 - t, stone, [[hx - w / 2 - 0.1, hx - w / 2 + t + 0.1, fy + 0.9, fy + 1.6, hz - 0.6, hz + 0.6]]);
          block(hx + w / 2 - t, hx + w / 2, fy, fy + wallH(3), hz - d / 2 + t, hz + d / 2 - t, stone);
          if (roofed) {
            // One house still has its roof: a thatched hip roof on a timber wall plate.
            block(hx - w / 2 - 0.05, hx + w / 2 + 0.05, fy + 2.6, fy + 2.85, hz - d / 2 - 0.05, hz + d / 2 + 0.05, timber);
            const cone = new THREE.ConeGeometry(Math.hypot(w, d) * 0.62, 2.4, 4, 1);
            cone.rotateY(Math.PI / 4);
            const roof = new THREE.Mesh(cone, thatch);
            roof.position.set(hx, fy + 2.85 + 1.2, hz); roof.scale.set(1, 1, d / w);
            roof.castShadow = roof.receiveShadow = true; roof.raycast = () => {};
            kit.deco(roof);
            // Six steps inside the pyramid: each as wide as the roof at its own mid-height.
            const half0 = Math.hypot(w, d) * 0.62 / Math.SQRT2;
            for (let k = 0; k < 6; k++) {
              const f = 1 - (k + 0.5) * 0.4 / 2.4, hxk = half0 * f, hzk = half0 * f * d / w;
              kit.hitbox(hxk * 2, 0.4, hzk * 2, hx, fy + 2.85 + k * 0.4, hz, "wood", true);
            }
          }
          keepRect(hx - w / 2, hx + w / 2, hz - d / 2, hz + d / 2, 1.2);
        });
        rubble(vx + 2, vz - 2, 1.5, 8, stoneMoss);
        stela(vx + 1, vz + 9, 0.6);
      }

      // ── Scattered ruins in the forest: broken walls, fallen columns, stelae ──────────
      const ruinsAt = [[-20, -62, 0], [48, 36, 1], [-30, 26, 2], [70, 30, 0], [-8, 70, 1], [60, -84, 2], [-36, -88, 0], [84, -50, 1], [0, 40, 2], [-12, -78, 1]];
      for (const [x, z, kind] of ruinsAt) {
        const g = G(x, z);
        if (kind === 0) {
          const len = 6 + srnd() * 6;
          for (let s = 0; s < len; s += 1.2) if (srnd() < 0.8) block(x - len / 2 + s, x - len / 2 + s + 1.15, g - 0.5, g + 0.6 + srnd() * 1.8, z - 0.4, z + 0.4, stoneMoss);
          rubble(x + 1, z + 2, 1.3, 6, stoneMoss);
          keepRect(x - len / 2, x + len / 2, z - 1, z + 1, 0.8);
        } else if (kind === 1) {
          // A fallen column in drums, half sunk in the leaves.
          for (let d = 0; d < 4; d++) {
            const cx = x + d * 1.5, y = G(cx, z) + 0.35;
            const dz = (srnd() - 0.5) * 0.4, tilt = (srnd() - 0.5) * 0.2, yaw = (srnd() - 0.5) * 0.3;   // same draws, same order
            kit.part(stoneMoss).cyl(0.62, 0.62, 1.4, cx, y, z + dz, 16, 0, Math.PI / 2 + tilt, yaw);
            // Its collider: the drum's own place, widened by its yaw and tilt (a drum rolled 0.2 m off the line stuck out of its box).
            const ex = 0.7 * Math.cos(yaw) + 0.62 * Math.abs(Math.sin(yaw)), ez = 0.62 + 0.7 * Math.abs(Math.sin(yaw)), ey = 0.62 + 0.7 * Math.abs(Math.sin(tilt));
            kit.hitbox(ex * 2, ey * 2, ez * 2, cx, y - ey, z + dz, "stone", true);
          }
          keepRect(x - 1, x + 6.5, z - 1, z + 1, 0.6);
        } else {
          stela(x, z, srnd() * 3);
          rubble(x + 2, z - 1.5, 1.1, 5, stoneMoss);
          keep.push([x, z, 2.5, 2.5]);
        }
      }

      // ── Rocks: outcrops on the steep ground and boulders in the forest ───────────────
      for (let i = 0; i < 260; i++) {
        const x = (rnd() - 0.5) * 2 * (RUINS_HALF + 30), z = (rnd() - 0.5) * 2 * (RUINS_HALF + 30), s = field.slopeAt(x, z);
        if (riverAt(x, z).d < 9) continue;
        { const f = footPast(x, z); if (f > -0.6 && f < 4) continue; }      // not stuck on the sheer band (talus at its foot is fine)
        if (keep.some(([kx, kz, hx, hz]) => Math.abs(x - kx) < hx + 2 && Math.abs(z - kz) < hz + 2)) continue;
        if (s > 0.55 || rnd() < 0.18) {
          const big = s > 0.55 ? 1.5 + rnd() * 2.5 : 0.5 + rnd() * 1.2;
          const sink = Math.min(G(x, z), G(x + big * 0.5, z), G(x - big * 0.5, z), G(x, z + big * 0.5), G(x, z - big * 0.5)) - big * 0.12;   // on a slope: from the downhill side
          kit.rock(srnd, { x, y: sink, z, sx: big * (1 + rnd() * 0.6), sy: big * (0.55 + rnd() * 0.3), sz: big * (0.8 + rnd() * 0.5), rough: 0.4 }, rnd() < 0.5 ? mossRock : rockMat, { collide: big > 0.7 && footPast(x, z) < big });
          keep.push([x, z, big, big]);
        }
      }

      // ── The valley's edge ────────────────────────────────────────────────────────────
      // Colliders follow the foot of the limestone all round. Where the river goes out through its gorges, a rockfall
      // lies across the gorge at that line: the water runs out under and between the blocks.
      kit.edge(footPast, { step: 0.7 });
      for (const north of [true, false]) {
        let p = null, q = null;
        for (let i = 1; i < river.length; i++) {
          const a = river[i - 1], b = river[i];
          if ((a[1] < 0) !== north || (b[1] < 0) !== north) continue;
          if ((footPast(a[0], a[1]) < 0) !== (footPast(b[0], b[1]) < 0)) { p = a; q = b; break; }
        }
        if (!p) continue;
        // Across the gorge (perpendicular to the river), a step inside the line.
        let dx = q[0] - p[0], dz = q[1] - p[1]; const dl = Math.hypot(dx, dz); dx /= dl; dz /= dl;
        const inward = footPast(p[0], p[1]) < 0 ? -1 : 1, mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2;
        let lo = -1, hi = 1; for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2; if ((footPast(mx + dx * m * 4, mz + dz * m * 4) < 0) === (inward < 0)) lo = m; else hi = m; }
        const cx = mx + dx * lo * 4 + dx * inward * 1.6, cz = mz + dz * lo * 4 + dz * inward * 1.6;   // (d × inward points into the valley)
        for (let k = -6; k <= 6; k++) {
          const u = k * 1.6 + (srnd() - 0.5) * 0.8, back = (srnd() - 0.3) * 1.6, big = 2.6 + srnd() * 2.2 - Math.abs(k) * 0.08;
          const x = cx - dz * u + dx * inward * back, z = cz + dx * u + dz * inward * back;
          kit.rock(srnd, { x, y: G(x, z) - big * 0.25, z, sx: big * (1 + srnd() * 0.4), sy: big * (0.7 + srnd() * 0.3), sz: big * (0.9 + srnd() * 0.3), rough: 0.45 }, srnd() < 0.55 ? mossRock : rockMat);
          keep.push([x, z, big, big]);
        }
        // A few blocks that rolled on downstream (or were left upstream), in the shallows.
        for (let k = 0; k < 6; k++) {
          const u = (srnd() - 0.5) * 12, back = inward * (3 + srnd() * 7), big = 0.9 + srnd() * 1.4;
          const x = cx - dz * u + dx * back, z = cz + dx * u + dz * back;
          kit.rock(srnd, { x, y: G(x, z) - big * 0.3, z, sx: big * 1.2, sy: big * 0.7, sz: big, rough: 0.4 }, mossRock, { collide: big > 0.9 });
          keep.push([x, z, big, big]);
        }
      }

      // ── The forest ───────────────────────────────────────────────────────────────────
      const keepIndex = kit.rectIndex(keep, 8);
      const blocked = (x, z, m = 0) => keepIndex.hit(x, z, m);
      const nearSpawn = (x, z, r) => SPAWNS.some(([sx, sz]) => Math.hypot(x - sx, z - sz) < r);
      const plants = [], under = [];
      const span = RUINS_HALF + 46;
      const place = (spacing, fn) => {
        for (let z = -span; z < span; z += spacing) for (let x = -span; x < span; x += spacing) {
          const px = x + (rnd() - 0.5) * spacing * 0.9, pz = z + (rnd() - 0.5) * spacing * 0.9;
          fn(px, pz);
        }
      };
      const wet = (x, z) => riverAt(x, z).d;
      const inWater = (x, z) => G(x, z) < WATER_Y + 0.15;
      const density = (x, z) => 0.55 + N2.fbm2(x / 40 + 9, z / 40, 3) * 0.7;
      // Big trees: emergents and canopy trees, thinned in clearings, off the trails and the water.
      place(9, (x, z) => {
        if (inWater(x, z) || blocked(x, z, 2.5) || nearSpawn(x, z, 3) || trailDist(x, z) < 3.5 || field.slopeAt(x, z) > 0.8) return;
        const open = clearing(x, z);
        if (rnd() > density(x, z) * (1 - open * 0.9)) return;
        const edge = Math.max(Math.abs(x), Math.abs(z)) > RUINS_HALF - 6;
        const r = rnd();
        const species = r < (edge ? 0.2 : 0.07) ? "emergent" : wet(x, z) < 20 && r < 0.35 ? "palm" : r < 0.7 ? "canopy" : "sapling";
        plants.push({ species, x, z, scale: 0.85 + rnd() * 0.35 });
      });
      // Understory: bushes, ferns and big-leaved plants, densest under the trees and along the banks.
      place(3.2, (x, z) => {
        if (inWater(x, z) || blocked(x, z, 0.6) || nearSpawn(x, z, 2) || trailDist(x, z) < 1.8 || field.slopeAt(x, z) > 0.9) return;
        const open = clearing(x, z), r = rnd();
        if (r > (0.5 + density(x, z) * 0.35) * (1 - open * 0.7)) return;
        const k = rnd();
        const species = k < 0.42 ? "fern" : k < 0.62 ? "bigleaf" : k < 0.9 ? "jungleBush" : "sapling";
        (species === "sapling" ? plants : under).push({ species, x, z, scale: species === "sapling" ? 0.6 + rnd() * 0.3 : 0.8 + rnd() * 0.5 });
      });
      kit.plants(plants, { variantsPer: 4 });
      const undergrowth = kit.plants(under, { variantsPer: 4 });
      riverWater.skip(undergrowth.group); pool.skip(undergrowth.group);
      const grass = kit.grass({
        x0: -RUINS_HALF - 6, z0: -RUINS_HALF - 6, x1: RUINS_HALF + 6, z1: RUINS_HALF + 6, spacing: 0.6, size: [0.5, 0.95],
        density: (x, z) => {
          if (blocked(x, z, -0.5) || G(x, z) < WATER_Y + 0.25) return 0;
          const w = splat(x, z, G(x, z), field.slopeAt(x, z));
          return Math.min(1, w[1] * 1.4 + w[0] * 0.05) * (trailDist(x, z) < 1.2 ? 0.1 : 1);
        },
      });
      if (grass) { riverWater.skip(grass.group); pool.skip(grass.group); }
      // Reeds and ferns along the banks are part of the understory above; a few palms lean over the water.
      const leaners = [];
      for (let i = 0; i < 26; i++) {
        const p = river[Math.floor(rnd() * river.length)], side = rnd() < 0.5 ? -1 : 1;
        const x = p[0] + side * (9 + rnd() * 4), z = p[1] + (rnd() - 0.5) * 3;
        if (Math.abs(x) > RUINS_HALF + 30 || Math.abs(z) > RUINS_HALF + 30 || blocked(x, z, 1)) continue;
        leaners.push({ species: "palm", x, z, scale: 0.8 + rnd() * 0.35 });
      }
      kit.plants(leaners, { variantsPer: 4 });

      void lerp;
    },
  };
}
