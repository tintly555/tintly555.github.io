/*
 * CINDERWORKS — an ironworks on a canal, at dusk, about 200 m across.
 *
 * The works stand on made ground in a valley, wooded hills all round and the canal along the south. Places:
 *
 *   blast furnace  the furnace, its three hot-blast stoves and their chimney, the skip incline from the stockhouse;
 *                  a stair tower climbs past the cast house roof to a gallery round the stack, 26 m up
 *   cast house     the casting floor, 6 m up: iron runs from the taphole along a trough to a spout over the line
 *                  below, the slag along its own runner to a pot outside. Under the floor, in the half-dark, columns
 *                  and the line, where the torpedo car stands under the spout
 *   rail           the cast house line loops north round the scrap yard into the sidings; the main line, wagons
 *                  standing, and the signal cabin over it
 *   slag bank      the heap north-east, a haul road up its flank, and a slag car on top that tips molten slag
 *                  down the face
 *   rolling mill   brick and sheeting: the reheat furnace, the roll stands and roller table, coils and plate
 *   power house    the blowing engines under tall windows, a gallery, the chimney
 *   cooling tower  derelict: walk in between its legs and down into the dry basin
 *   gasholder      the guide frame and the bell
 *   offices        three storeys and a stair to the roof
 *   canal          the quay, a footbridge to the towpath, a barge moored
 *
 * On the shared clock: the furnace is tapped every minute (the runners glow and burn, then crust over; the
 * torpedo car is shunted out from under the spout and back), the slag car tips every 50 s, the cranes travel,
 * the skip runs up the incline. Nothing floats: every wall and post goes down into the ground.
 */
import { createWaterBody } from "./water-body.js?v=20261221-yard-v2";

export const WORKS_HALF = 100;

/**
 * Standing water on uneven ground, for a CircleGeometry laid flat: a ragged shoreline (noise in world space, so no two
 * are alike) and a damp margin that fades into the dry ground.
 */
function puddleMaterial(THREE, color, opacity) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.05, metalness: 0.15, transparent: true, opacity, depthWrite: false });
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vPud; varying vec2 vPudW;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvPud = uv * 2.0 - 1.0; vPudW = (modelMatrix * vec4(transformed, 1.0)).xz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        varying vec2 vPud; varying vec2 vPudW;
        float pudWater;
        float pudHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
        float pudNoise(vec2 p) {
          vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(pudHash(i), pudHash(i + vec2(1.0, 0.0)), f.x), mix(pudHash(i + vec2(0.0, 1.0)), pudHash(i + vec2(1.0)), f.x), f.y);
        }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        {
          float n = pudNoise(vPudW * 1.1) * 0.5 + pudNoise(vPudW * 2.9) * 0.32 + pudNoise(vPudW * 8.3) * 0.18, r = length(vPud);
          float shore = r + (n - 0.5) * 1.1;
          pudWater = 1.0 - smoothstep(0.60, 0.66, shore);
          float damp = (1.0 - smoothstep(0.66, 0.98, shore)) * (1.0 - smoothstep(0.8, 1.0, r));
          diffuseColor.a = mix(damp * 0.5, diffuseColor.a, pudWater);
          pudWater *= 1.0 - smoothstep(0.9, 1.0, r); diffuseColor.a *= 1.0 - smoothstep(0.9, 1.0, r);
        }`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(0.75, roughness, pudWater);");
  };
  m.customProgramCacheKey = () => "yard-puddle-1";
  return m;
}

const CF = 6.0;                                         // the cast floor
const FURN = { x: -54, z: -12 };                        // the blast furnace
const CAST = { x0: -62, x1: -12, z0: -24, z1: 0 };      // the cast house
const TRACK_Z = -12;                                    // the cast house line
const SPOUT_X = -30;                                    // the iron spout over the line
const LOOP = { x: 8, z: -42, r: 30 };                   // the loop round the scrap yard
const SIDING_Z = -72, MAIN_Z = -81;
const STOVES = [[-70, -40], [-57, -40], [-44, -40]];
const STOCK = { x0: -99, x1: -82, z0: -24, z1: -2 };    // the stockhouse
const HEAP = { x: 72, z: -50, rx: 30, rz: 22, h: 11 };  // the slag bank
const HAUL = [[50, -28], [46, -44], [50, -58], [60, -66], [72, -67], [82, -62], [84, -52]];
const TIP = { x: 65.5, z: -45.5 };                      // the slag car on top
const MILL = { x0: 50, x1: 96, z0: -16, z1: 20 };
const POWER = { x0: 6, x1: 36, z0: 28, z1: 46 };
const TOWER = { x: 66, z: 42, r: 15.2 };
const HOLDER = { x: -32, z: 40, r: 13 };
const OFFICE = { x0: -92, x1: -68, z0: 22, z1: 36 };
const CANAL = { quay: 62, far: 86, bed: -4.2, water: -3.0 };
const ORE = { x: -84, z: -58, l: 8, w: 6, h: 6 };
const BOUND = 99;                                       // the works wall: x = ±99, z = -99; the towpath railing at z = 99
const COKE = { x: -62, z: -58, l: 8, w: 6, h: 5 };

const SPAWNS = [
  [-30, 8], [-22, -32], [-74, 6], [-80, 46],
  [-52, 52], [-10, 54], [24, 54], [43, 34],
  [92, 36], [72, -24], [22, -30], [-40, -60],
  [30, -92], [-90, -92], [88, -91], [70, 4],
];

export function foundry(core) {
  const { THREE, surfaces, mat, plain, glowing, sprite, textSign, TAU, rngFor } = core;
  const H = WORKS_HALF;

  return {
    id: "crossfire",
    name: "CINDERWORKS",
    tag: "Ironworks · furnace, cast house, slag bank",
    half: H,
    bounds: { x0: -BOUND, x1: BOUND, z0: -BOUND, z1: BOUND },   // the inner face of the works wall and palisade
    inside: (x, z) => Math.abs(x) < BOUND - 1 && Math.abs(z) < BOUND - 1,
    spawns: SPAWNS,
    env: {
      air: 0.8,   // how strongly sunbeams show (dust and smoke); see LIGHTING in post-fx-shaders.js
      bg: 0xbcae9e, fog: 0xbcae9e, fogNear: 50, fogFar: 520, bright: true,
      hemi: [0xc2c9da, 0x5e4e42, 0.95], sun: [0xffbe84, 6.6, [-92, 36, 26]], shadow: 136, shadowSize: 4096, envIntensity: 0.95, highlightGuard: true,
      sky: { sun: [-92, 36, 26], zenith: 0x4b6088, horizon: 0xf0c69c, ground: 0x6a5a4c, sunColor: 0xffc68c, cloud: 0.5 },
      look: { tint: 0xfff0e2, vignette: 0.3, bloom: 0.105, threshold: 1.75, saturation: 1.0, contrast: 1.05 },
    },
    preview: { eye: 1.7, path: [[-30, 8], [-6, 10], [20, 14], [44, 12], [44, -12], [22, -30], [0, -40], [-20, -32], [-36, -6], [-30, 8]] },

    build(kit, host) {
      const world = host.world;
      const N = kit.nature();
      const Nz = kit.noise(23), Nz2 = kit.noise(61);
      const { smooth, lerp } = kit;
      const rnd = rngFor(77), srnd = rngFor(313);

      // ── Materials ────────────────────────────────────────────────────────────────────
      const brick = mat("cw-brick", surfaces.brick("cw-brick", { base: [138, 66, 48], soot: .5 }), { tile: 1.8 });
      const brickDark = mat("cw-brick-d", surfaces.brick("cw-brick-d", { base: [92, 50, 40], soot: .75, salts: .05 }), { tile: 1.8 });
      const brickPale = mat("cw-brick-y", surfaces.brick("cw-brick-y", { base: [178, 146, 104], mortar: [150, 142, 128], soot: .35 }), { tile: 1.8 });
      const clad = mat("cw-clad", surfaces.sheeting("cw-clad", { paint: [92, 106, 102], rust: .55, ribs: 10, laps: 1 }), { metal: .3, rough: .8, tile: 2 });
      const cladRed = mat("cw-clad-r", surfaces.sheeting("cw-clad-r", { paint: [124, 62, 46], rust: .7, ribs: 10, laps: 1 }), { metal: .3, rough: .8, tile: 2 });
      const roofSheet = mat("cw-roof", surfaces.sheeting("cw-roof", { paint: [82, 82, 80], rust: .85, ribs: 8, laps: 2 }), { metal: .3, rough: .85, tile: 2.4 });
      const steel = mat("cw-steel", surfaces.steel("cw-steel", { base: [70, 74, 78], rust: .35 }), { metal: .5, rough: .65, tile: 3 });
      const steelDark = mat("cw-steel-d", surfaces.steel("cw-steel-d", { base: [44, 45, 48], rust: .5 }), { metal: .5, rough: .7, tile: 3 });
      const rusty = mat("cw-rust", surfaces.steel("cw-rust", { base: [92, 70, 56], rust: .95 }), { metal: .3, rough: .85, tile: 3 });
      const yellow = mat("cw-yellow", surfaces.steel("cw-yellow", { base: [70, 74, 78], paint: [190, 146, 40], rust: .25 }), { metal: .3, rough: .6, tile: 3 });
      const shell = mat("cw-shell", surfaces.steel("cw-shell", { base: [60, 58, 56], rust: .75, panels: 3 }), { metal: .4, rough: .75, tile: 4 });
      const grate = mat("cw-grate", surfaces.grating("cw-grate", { base: [86, 88, 90] }), { metal: .45, rough: .6, tile: 1.6 });
      const conc = mat("cw-conc", surfaces.concrete("cw-conc", { base: [122, 118, 110], stain: .8, crack: 10 }), { tile: 3.2 });
      const concDark = mat("cw-conc-d", surfaces.concrete("cw-conc-d", { base: [86, 82, 76], stain: .9, ash: .3, crack: 14 }), { tile: 3.2 });
      const castFloor = mat("cw-castfloor", surfaces.factory("cw-castfloor", { base: [64, 58, 52] }), { tile: 4 });
      const refractory = mat("cw-refr", surfaces.stone("cw-refr", { base: [158, 124, 96], blocks: 6 }), { tile: 1.4 });
      const stone = mat("cw-stone", surfaces.stone("cw-stone", { base: [128, 124, 116], blocks: 3 }), { tile: 2.4 });
      const timber = mat("cw-timber", surfaces.wood("cw-timber", { base: [96, 72, 52], planks: 4, grey: .45 }), { tile: 2 });
      const tower = mat("cw-tower", surfaces.concrete("cw-tower", { base: [134, 130, 122], stain: 1, crack: 18 }), { tile: 6 });
      const coal = plain("cw-coal", 0x17161a, { rough: .9 });
      const rubber = plain("cw-rubber", 0x141312, { rough: .95 });
      for (const m of [steel, steelDark, rusty, yellow, shell, grate, clad, cladRed, roofSheet]) m.userData.footstepSurface = "metal";
      for (const m of [brick, brickDark, brickPale, conc, concDark, castFloor, refractory, stone, tower]) m.userData.footstepSurface = "concrete";
      timber.userData.footstepSurface = "wood";
      const glassMat = N.glass({ tint: 0xc4d2d4, min: 0.12, max: 0.75 });
      const towerShell = tower.clone(); towerShell.side = THREE.DoubleSide; towerShell.userData = { ...tower.userData, shared: false, _cachedShared: false };
      const lampGlow = glowing("cw-lamp", 0xffb35a, 2.6);
      const G = (x, z) => kit.groundAt(x, z);
      const S = (w, h, d, x, y, z, m, o) => kit.solid(w, h, d, x, y, z, m, o);
      const glass = kit.batch(2);

      // ── The land ─────────────────────────────────────────────────────────────────────
      const EXT = H + 56;
      const wallDepth = (x, z) => Math.pow(x ** 4 + z ** 4, 0.25) + Nz2.fbm2(x / 60, z / 60, 3) * 8;
      const haul = kit.spline(HAUL, 1);
      const haulField = kit.distanceField([haul], { x0: 30, z0: -90, x1: 104, z1: -14, cell: 0.5, maxD: 10 });
      const haulLen = haulField.at(HAUL[HAUL.length - 1][0], HAUL[HAUL.length - 1][1]).along;
      // The track: the cast house line, the loop round the scrap yard, the siding; and the main line.
      const loopPts = [];
      for (let x = -46; x < LOOP.x; x += 2) loopPts.push([x, TRACK_Z]);
      for (let k = 0; k <= 48; k++) { const a = k / 48 * Math.PI; loopPts.push([LOOP.x + Math.sin(a) * LOOP.r, LOOP.z + Math.cos(a) * LOOP.r]); }
      for (let x = LOOP.x - 2; x >= -170; x -= 2) loopPts.push([x, SIDING_Z]);
      const mainPts = [[-170, MAIN_Z], [170, MAIN_Z]];
      const trackField = kit.distanceField([loopPts, mainPts], { x0: -EXT, z0: -EXT, x1: EXT, z1: EXT, cell: 0.5, maxD: 6 });
      const trackDist = (x, z) => (Math.abs(x) < EXT - 1 && Math.abs(z) < EXT - 1 ? trackField.d(x, z) : 6);
      const roads = [
        [[-104, 14], [MILL.x0 - 0.5, 14]],            // ends at the rolling mill
        [[44, 14], [44, 0], [46, -16], [50, -28]],
        [[-104, 58], [46, 58]],
        [[-62, 14], [-62, 58]],
        [[-30, 14], [-30, 2]],
        [[21, 14], [21, 28]],
      ].map((r) => kit.spline(r, 1.5));
      const roadField = kit.distanceField(roads, { x0: -EXT, z0: -EXT, x1: EXT, z1: EXT, cell: 0.5, maxD: 6 });
      const roadDist = (x, z) => (Math.abs(x) < EXT - 1 && Math.abs(z) < EXT - 1 ? roadField.d(x, z) : 6);
      const bump = (x, z, cx, cz, rx, rz) => { const d = Math.hypot((x - cx) / rx, (z - cz) / rz); return d >= 1 ? 0 : (1 - d * d) ** 2; };
      const rect = (x, z, cx, cz, hx, hz, soft) => { const dx = Math.max(0, Math.abs(x - cx) - hx), dz = Math.max(0, Math.abs(z - cz) - hz); return 1 - smooth(0, soft, Math.hypot(dx, dz)); };
      /** The slag bank: a flat top, a steep tipped face scored by gullies, a concave toe. */
      function heapH(x, z) {
        const dx = (x - HEAP.x) / HEAP.rx, dz = (z - HEAP.z) / HEAP.rz;
        const r = Math.hypot(dx, dz) * (1 + Nz.fbm2(x / 18, z / 18, 3) * 0.2);
        if (r >= 1.05) return 0;
        const t = smooth(1.02, 0.42, r);
        return HEAP.h * t + Nz2.ridge2(x / 7, z / 7, 2) * 0.9 * t * (1 - t) * 3 + Nz.fbm2(x / 5, z / 5, 2) * 0.25 * t;
      }
      const windrow = (x, z, p) => { const u = Math.max(0, Math.abs(x - p.x) - p.l) , v = Math.abs(z - p.z); const d = Math.hypot(u, v) / p.w; return d >= 1 ? 0 : p.h * (1 - d) ** 1.2 * (1 + Nz.fbm2(x / 4, z / 4, 2) * 0.1); };
      const scrap = [[18, -50, 6, 4, 2.4], [26, -38, 4, 5, 1.8], [12, -58, 5, 3.5, 1.6]];
      const scrapH = (x, z) => scrap.reduce((s, [cx, cz, rx, rz, h]) => s + bump(x, z, cx, cz, rx, rz) * h * (0.85 + Nz2.fbm2(x / 2.5, z / 2.5, 2) * 0.3), 0);
      function height(x, z) {
        const e = wallDepth(x, z);
        // The valley sides: wooded hills from just beyond the fence.
        let h = Math.pow(smooth(106, 232, e), 1.25) * (46 + Nz.fbm2(x / 80 + 3, z / 80, 3) * 22) + Nz2.fbm2(x / 24, z / 24, 3) * 1.1 * smooth(102, 128, e);
        h += Nz.fbm2(x / 9, z / 9, 2) * 0.04;                       // made ground is never quite flat
        // The slag bank, its haul road and the pad the slag car stands on; ore and coke; scrap.
        let heap = heapH(x, z);
        if (Math.abs(x - 67) < 37 && Math.abs(z + 52) < 38) {
          const { d, along } = haulField.at(x, z);
          const road = Math.min(HEAP.h, Math.max(0, along / haulLen) * HEAP.h), m = 1 - smooth(3.4, 6.2, d);
          if (m > 0) heap = lerp(heap, road, m);
          heap = lerp(heap, HEAP.h, rect(x, z, TIP.x + 1.5, TIP.z - 1.5, 4.5, 4.5, 3));
        }
        h += heap + windrow(x, z, ORE) + windrow(x, z, COKE) + scrapH(x, z);
        // The cooling tower's basin: a dry floor 1.2 m down inside the curb.
        const tr = Math.hypot(x - TOWER.x, z - TOWER.z);
        if (tr < TOWER.r) h = lerp(-1.2, h, smooth(TOWER.r - 1.2, TOWER.r - 0.4, tr));
        // The canal: the quay wall drops straight to the bed (the wall hides the step), the far bank slopes to the towpath.
        if (z > CANAL.quay) {
          const bed = CANAL.bed + Nz2.fbm2(x / 7, z / 7, 2) * 0.12;
          const c = z < CANAL.quay + 1 ? lerp(0, bed, z - CANAL.quay) : z < CANAL.far ? bed : lerp(bed, 0.4, smooth(CANAL.far, CANAL.far + 4.5, z));
          h = Math.min(h + (z > CANAL.far + 4 ? 0.4 : 0), c > bed + 0.01 && z > CANAL.far ? Math.max(c, Math.min(h + 0.4, c + Math.max(0, h))) : c);
        }
        return h;
      }
      const heapMask = (x, z) => smooth(0.2, 1.2, heapH(x, z));
      function splat(x, z, y, slope) {
        const e = wallDepth(x, z), td = trackDist(x, z), rd = roadDist(x, z);
        const concrete = Math.max(1 - smooth(2.6, 3.6, rd), Math.hypot(x - TOWER.x, z - TOWER.z) < TOWER.r - 0.6 ? 0.9 : 0, Math.hypot(x - HOLDER.x, z - HOLDER.z) < HOLDER.r + 1.5 ? 0.8 : 0);
        const ballast = 1 - smooth(1.8, 2.8, td);
        const slag = Math.max(heapMask(x, z), smooth(0.4, 1.4, windrow(x, z, COKE)), z > CANAL.quay + 1 && z < CANAL.far + 1 ? 1 : 0);
        const weeds = smooth(0.18, 0.55, Nz.fbm2(x / 16 + 4, z / 16, 3)) * 0.8 * (1 - ballast) * (1 - slag) * smooth(2.5, 6, rd);
        const meadow = Math.max(smooth(100, 110, e), weeds, z > CANAL.far + 1 ? 1 : 0);
        const c = concrete * (1 - ballast);
        return [(1 - c) * (1 - slag) * (1 - meadow), slag * (1 - c), meadow * (1 - c) * (1 - slag), c];
      }
      function tint(x, z, y) {
        const k = 0.92 + Nz.fbm2(x / 30, z / 30, 2) * 0.12;
        const ore = smooth(0.3, 1.5, windrow(x, z, ORE)), rust = smooth(0.2, 1.0, scrapH(x, z));
        const coke = smooth(0.3, 1.2, windrow(x, z, COKE));
        return [k * (1 + ore * 0.45 + rust * 0.3) * (1 - coke * 0.4), k * (1 - ore * 0.12 + rust * 0.02) * (1 - coke * 0.4), k * (1 - ore * 0.25 - rust * 0.1) * (1 - coke * 0.35)];
      }
      const field = kit.terrain({
        half: H, margin: 56, cell: 1, height, splat, tint,
        layers: [
          { kind: "gravel", tile: 2.8, opts: { palette: { soil0: [62, 56, 50], soil1: [96, 88, 78], stones: [[108, 100, 92], [84, 78, 72], [132, 120, 104], [70, 62, 58], [120, 96, 74]] } } },
          { kind: "ash", tile: 3.2, opts: { palette: { soil0: [36, 34, 33], soil1: [82, 76, 70] } } },
          { kind: "meadow", tile: 2.8, opts: { palette: { greens: [[78, 98, 44], [96, 112, 52], [66, 86, 38], [112, 118, 60], [88, 104, 46], [128, 124, 72]], dry: [[150, 136, 88], [126, 112, 70]] } } },
          { kind: "concrete", tile: 4, opts: { palette: { c0: [96, 94, 90], c1: [140, 136, 128] } } },
        ],
        surface: (x, z) => {
          const w = splat(x, z, field.heightAt(x, z), field.slopeAt(x, z));
          return ["gravel", "gravel", "grass", "concrete"][w.indexOf(Math.max(...w))];
        },
        far: { radius: 560, cell: 10 },
        ao: 0.5,
      });
      const keep = [];
      const keepRect = (x0, x1, z0, z1, m = 1.5) => keep.push([(x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2 + m, (z1 - z0) / 2 + m]);
      const nearSpawn = (x, z, r) => SPAWNS.some(([sx, sz]) => Math.hypot(x - sx, z - sz) < r);

      // ── Helpers ──────────────────────────────────────────────────────────────────────
      /**
       * A round wall (a tank, a shell) from y up h: small overlapping squares `t` wide centred on radius r. (A ring of
       * chord boxes becomes their axis-aligned bounds, which stood well off the curve between the compass points.)
       */
      const ringBoxes = (cx, cz, y, r, h, t, n, surface = "metal") => {
        void n;
        const s = Math.max(0.3, t), count = Math.max(8, Math.ceil(TAU * r / (s * 0.7)));
        for (let i = 0; i < count; i++) { const a = i / count * TAU; kit.hitbox(s, h, s, cx + Math.cos(a) * r, y, cz + Math.sin(a) * r, surface, true); }
      };
      /** A ring of deck cells (a gallery round a stack) between radii r0 and r1, top at y. */
      const ringDeck = (cx, cz, y, r0, r1, m, gap = null) => {
        const rows = Math.max(1, Math.round((r1 - r0) / 0.8)), dr = (r1 - r0) / rows;
        for (let j = 0; j < rows; j++) {
          const r = r0 + dr * (j + 0.5), n = Math.ceil(TAU * r / 0.8);
          for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * TAU; kit.hitbox(dr + 0.3, 0.25, dr + 0.3, cx + Math.cos(a) * r, y - 0.25, cz + Math.sin(a) * r, "metal", false); }
        }
        kit.lathe([[r0, y - 0.2], [r1, y - 0.2], [r1, y], [r0, y], [r0, y - 0.2]], m, cx, 0, cz, 48);
        // The handrail round the outside, open where `gap` ([a0, a1] in radians) meets a bridge.
        // (The top rail is drawn post to post, so it stops at the opening too: drawn as one ring, it crossed the gap at
        // waist height where nothing collides.)
        const n = Math.ceil(TAU * r1 / 0.7), rail = kit.part(steelDark), rr = r1 - 0.05, chord = 2 * rr * Math.sin(Math.PI / n) + 0.02;
        const inGap = (a) => gap && a > gap[0] && a < gap[1];
        for (let i = 0; i < n; i++) {
          const a = (i + 0.5) / n * TAU;
          if (inGap(a)) continue;
          const x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr;
          kit.hitbox(0.3, 1.1, 0.3, x, y, z, "metal", false);
          if (i % 2 === 0) rail.box(0.06, 1.05, 0.06, x, y + 0.52, z);
          const a2 = (i + 1.5) / n * TAU;
          if (inGap(a2) || (i === n - 1 && inGap(0.5 / n * TAU))) continue;
          const am = (i + 1) / n * TAU;
          rail.box(chord, 0.06, 0.06, cx + Math.cos(am) * rr * Math.cos(Math.PI / n), y + 1.05, cz + Math.sin(am) * rr * Math.cos(Math.PI / n), -am - Math.PI / 2);
        }
      };
      /** A straight handrail from (x0, z0) to (x1, z1) on a floor at y: a collider bullets pass, and the drawn rail. */
      const handrail = (x0, z0, x1, z1, y, m = steelDark) => {
        const len = Math.hypot(x1 - x0, z1 - z0), alongX = Math.abs(z1 - z0) < 0.01;
        kit.hitbox(alongX ? len : 0.12, 1.1, alongX ? 0.12 : len, (x0 + x1) / 2, y, (z0 + z1) / 2, "metal", false);
        const p = kit.part(m);
        p.box(alongX ? len : 0.07, 0.07, alongX ? 0.07 : len, (x0 + x1) / 2, y + 1.06, (z0 + z1) / 2).box(alongX ? len : 0.05, 0.05, alongX ? 0.05 : len, (x0 + x1) / 2, y + 0.55, (z0 + z1) / 2);
        const n = Math.max(1, Math.round(len / 1.5));
        for (let k = 0; k <= n; k++) { const u = k / n; p.box(0.07, 1.08, 0.07, lerp(x0, x1, u), y + 0.54, lerp(z0, z1, u)); }
      };
      /**
       * Steel treads drawn open (stringers either side, nothing under the treads) over invisible collision treads;
       * from (x, z) heading `dir`, rising from y0 to y1.
       */
      const steelStair = ({ x, z, dir, w, y0, y1, run = 0.3, rails = true, m = steel }) => {
        const n = Math.max(1, Math.round((y1 - y0) / 0.29)), r = (y1 - y0) / n;
        const sx = dir === "+x" ? 1 : dir === "-x" ? -1 : 0, sz = dir === "+z" ? 1 : dir === "-z" ? -1 : 0;
        const p = kit.part(m);
        for (let i = 0; i < n; i++) {
          const cx = x + sx * (run * i + run / 2), cz = z + sz * (run * i + run / 2), top = y0 + r * (i + 1);
          kit.hitbox(sx ? run + 0.01 : w, Math.min(top - y0 + 0.4, 0.5), sz ? run + 0.01 : w, cx, top - Math.min(top - y0 + 0.4, 0.5), cz, "metal", true);
          p.box(sx ? run - 0.02 : w - 0.1, 0.05, sz ? run - 0.02 : w - 0.1, cx, top - 0.03, cz);
        }
        const L = run * n, ex = x + sx * L, ez = z + sz * L;
        for (const s of [-1, 1]) {
          const ox = sz ? s * w / 2 : 0, oz = sx ? s * w / 2 : 0;
          kit.part(steelDark).beam([x + ox, y0 + 0.05, z + oz], [ex + ox, y1 - 0.1, ez + oz], 0.22);
          if (rails) {
            kit.part(steelDark).beam([x + ox, y0 + 1.0, z + oz], [ex + ox, y1 + 1.0, ez + oz], 0.06);
            for (let k = 0; k <= n; k += 4) { const u = k / n; kit.part(steelDark).box(0.05, 1.0, 0.05, lerp(x, ex, u) + ox, lerp(y0, y1, u) + 0.5, lerp(z, ez, u) + oz); }
            // The rail as a wall along the flight's open side, a step above each tread so nothing snags on it.
            for (let k = 0; k < n; k += 3) {
              const u0 = k / n, u1 = Math.min(1, (k + 3) / n), cxx = lerp(x, ex, (u0 + u1) / 2) + ox * 1.02, czz = lerp(z, ez, (u0 + u1) / 2) + oz * 1.02, yb = lerp(y0, y1, u0) + 0.35;
              kit.hitbox(sx ? (u1 - u0) * L : 0.1, 1.0, sz ? (u1 - u0) * L : 0.1, cxx, yb, czz, "metal", false);
            }
          }
        }
        return { x: ex, z: ez };
      };
      /**
       * A switchback stair in [x0,x1]×[z0,z1]: flights run along x, lane A (the z0 half) up toward +x, lane B back
       * toward −x, landings across both ends; `flights` of `rise` each from y0. Tread slabs only, open under.
       */
      const switchback = ({ x0, x1, z0, z1, y0, flights, rise = 2.0, treads = 7, m = steel, land = 1.3, divider = true }) => {
        const run = (x1 - x0 - 2 * land) / treads, r = rise / treads, zm = (z0 + z1) / 2;
        for (let i = 0; i < flights; i++) {
          const yb = y0 + i * rise, up = i % 2 === 0, za = up ? z0 : zm + 0.06, zb = up ? zm - 0.06 : z1;
          for (let k = 0; k < treads; k++) {
            const cx = up ? x0 + land + run * (k + 0.5) : x1 - land - run * (k + 0.5);
            S(run + 0.01, 0.22, zb - za, cx, yb + r * (k + 1) - 0.22, (za + zb) / 2, m);
          }
          if (up) S(land, 0.3, z1 - z0, x1 - land / 2, yb + rise - 0.3, (z0 + z1) / 2, m);
          else S(land, 0.3, z1 - z0, x0 + land / 2, yb + rise - 0.3, (z0 + z1) / 2, m);
        }
        if (divider) S(x1 - x0 - 2 * land, flights * rise + 1.2, 0.1, (x0 + x1) / 2, y0, zm, steelDark);
      };
      /** A sodium lamp on a post: an orange head that glows, no light of its own (a map gets six lights). */
      const lamps = kit.batch(2), lampHeads = [];
      const lampPost = (x, z, ry = 0) => {
        const y = G(x, z);
        lamps.cyl(0.09, 0.13, 7, x, y + 3.5, z, 8).box(1.6, 0.08, 0.08, x + Math.cos(ry) * 0.8, y + 6.9, z - Math.sin(ry) * 0.8, ry);
        kit.hitbox(0.3, 7, 0.3, x, y, z, "metal", true);
        lampHeads.push([x + Math.cos(ry) * 1.5, y + 6.78, z - Math.sin(ry) * 1.5]);
      };
      /**
       * A static rail vehicle: parts built in its own frame, placed at (x, z) heading ry (0 = along +x), on the
       * ground or at `y`. Its collision follows its shape (columns), whatever way it faces.
       */
      const vehicle = (x, z, ry, build, y = null, collide = true) => {
        const local = new Map();
        const b = (m) => { let q = local.get(m); if (!q) { q = kit.batch(m.userData.tile || 3); local.set(m, q); } return q; };
        build(b);
        const M = new THREE.Matrix4().compose(new THREE.Vector3(x, y ?? G(x, z), z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(1, 1, 1));
        const geos = [];
        for (const [m, q] of local) for (const g of q.parts) { g.applyMatrix4(M); kit.part(m).parts.push(g); geos.push(g); }
        if (collide) kit.autoCollide(geos, { cell: 0.45, tol: 0.4 });
      };
      /** A square beam drawn from a to b, with collision columns along it (bracing and legs you can walk into). */
      const solidBeam = (m, a, b, t, cell = 0.4) => {
        const tb = kit.batch(m.userData.tile || 3);
        tb.beam(a, b, t);
        kit.autoCollide(tb.parts, { cell, tol: 0.2 });
        kit.part(m).parts.push(...tb.parts);
      };
      const wheelsets = (b, len, gauge = 0.72, r = 0.45, bogie = true) => {
        for (const s of [-1, 1]) {
          const bx = s * (len / 2 - 2.2);
          if (bogie) b(steelDark).box(2.8, 0.5, 2.2, bx, 0.75, 0);
          for (const dx of [-0.85, 0.85]) for (const gz of [-gauge, gauge]) b(steelDark).cyl(r, r, 0.14, bx + dx, r + 0.17, gz, 14, Math.PI / 2);
        }
      };
      const torpedo = (b) => {
        b(steelDark).box(15, 0.6, 2.6, 0, 1.45, 0);
        b(shell).cyl(1.75, 1.75, 8, 0, 2.95, 0, 20, 0, Math.PI / 2).cyl(1.75, 1.05, 3.4, 5.7, 2.95, 0, 20, 0, -Math.PI / 2).cyl(1.75, 1.05, 3.4, -5.7, 2.95, 0, 20, 0, Math.PI / 2);
        b(shell).cyl(0.95, 0.95, 0.6, 0, 4.9, 0, 16);
        b(refractory).cyl(0.7, 0.7, 0.08, 0, 5.21, 0, 16);
        wheelsets(b, 15);
      };
      const hopper = (b) => {
        b(steelDark).box(9.6, 0.4, 2.6, 0, 1.2, 0);
        b(rusty).box(9.4, 2.2, 2.9, 0, 2.5, 0).box(9.4, 0.12, 3.0, 0, 3.66, 0);
        for (let k = -2; k <= 2; k++) b(steelDark).box(0.12, 2.3, 3.0, k * 2, 2.5, 0);
        b(coal).box(9.0, 0.3, 2.6, 0, 3.4, 0);
        wheelsets(b, 9.6);
      };

      // ── Track ────────────────────────────────────────────────────────────────────────
      {
        const rails = kit.part(steelDark), ties = kit.part(timber);
        const lay = (pts, tieEvery = 0.7) => {
          let carry = 0;
          for (let i = 1; i < pts.length; i++) {
            const [ax, az] = pts[i - 1], [bx, bz] = pts[i], L = Math.hypot(bx - ax, bz - az);
            if (L < 0.01) continue;
            const tx = (bx - ax) / L, tz = (bz - az) / L, ry = Math.atan2(-tz, tx);
            const mx = (ax + bx) / 2, mz = (az + bz) / 2, y = Math.max(G(mx, mz), G(ax, az), G(bx, bz));
            for (const s of [-0.72, 0.72]) rails.box(L + 0.02, 0.14, 0.07, mx - tz * s, y + 0.25, mz + tx * s, ry);
            for (let u = carry; u < L; u += tieEvery) {
              const px = ax + tx * u, pz = az + tz * u;
              ties.box(0.24, 0.14, 2.5, px, Math.max(G(px, pz), y - 0.05) + 0.1, pz, ry);
            }
            carry = (carry - L) % tieEvery; if (carry < 0) carry += tieEvery;
          }
        };
        lay(loopPts.filter(([x]) => Math.abs(x) < EXT - 4));
        lay(mainPts.map(([x, z]) => [Math.sign(x) * (EXT - 4), z]).flatMap((p, i, a) => i ? Array.from({ length: 160 }, (_, k) => [lerp(a[0][0], p[0], (k + 1) / 160), z0Main(p[1])]) : [p]));
        function z0Main(z) { return z; }
        // Buffer stops at the end of the cast house line.
        const bs = kit.part(yellow);
        bs.box(0.5, 1.4, 3.0, -46.6, 0.9, TRACK_Z).box(2.4, 0.25, 0.3, -45.6, 1.0, TRACK_Z - 1.3).box(2.4, 0.25, 0.3, -45.6, 1.0, TRACK_Z + 1.3);
        // It collides as drawn: the stop block and its two struts (the track runs in between them, into the block).
        kit.hitbox(0.5, 1.4, 3.0, -46.6, 0.2, TRACK_Z, "metal", true);
        for (const s of [-1, 1]) kit.hitbox(2.4, 0.25, 0.3, -45.6, 0.875, TRACK_Z + s * 1.3, "metal", true);
      }

      // ── The cast house ───────────────────────────────────────────────────────────────
      const tapping = { gain: 0.06, on: false };
      {
        const { x0, x1, z0, z1 } = CAST, cz = (z0 + z1) / 2, eave = 18;
        keepRect(x0, x1, z0, z1, 2);
        // The furnace foundation under the west end, the retaining wall along the north, and the cast floor slab.
        kit.block(x0, -47, -0.6, CF - 0.6, z0, z1, concDark);
        kit.block(-47, x1, -0.6, CF - 0.6, z0, z0 + 0.6, concDark);
        const hearthR = 5.75, holes = [];
        for (let zz = -hearthR; zz < hearthR; zz += 0.5) {
          const half = Math.sqrt(Math.max(0, hearthR * hearthR - Math.max(zz * zz, (zz + 0.5) * (zz + 0.5))));
          const half2 = Math.sqrt(Math.max(0, hearthR * hearthR - Math.min(zz * zz, (zz + 0.5) * (zz + 0.5))));
          holes.push([FURN.x - half2, FURN.x + half2, CF - 0.7, CF + 0.1, FURN.z + zz, FURN.z + zz + 0.5]);
          void half;
        }
        holes.push([SPOUT_X - 1.0, SPOUT_X + 1.0, CF - 0.7, CF + 0.1, TRACK_Z - 1.0, TRACK_Z + 1.0]);     // the spout hole
        holes.push([-19.2, -15.9, CF - 0.7, CF + 0.1, -3.3, -1.6]);                                     // the stair from below
        kit.block(x0, x1, CF - 0.6, CF, z0, z1, castFloor, holes);
        // Under the floor: columns, the line, a stair up through the floor near the east end.
        for (const x of [-44, -36, -28, -20]) for (const z of [-18, -6]) S(0.5, CF - 0.6, 0.5, x, 0, z, steelDark);
        kit.stair({ x: -22.2, z: -2.45, dir: "+x", w: 1.5, y0: 0, y1: CF, run: 0.3, m: conc });
        for (const [ax, az, bx, bz] of [[-19.2, -3.3, -15.9, -3.3], [-15.9, -3.3, -15.9, -1.6], [-19.2, -1.6, -19.2, -3.3]]) handrail(ax, az, bx, bz, CF);
        // Strip lights on the underside of the floor: the only light down there between casts.
        for (const x of [-42, -34, -26, -18]) for (const z of [-15, -9]) { const l = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.06, 0.16), glowing("cw-tube", 0xdfe8e0, 1.6)); l.position.set(x, CF - 0.66, z); l.raycast = () => {}; kit.deco(l); }

        // The frame: columns on both long sides, the walls, the roof with its ventilator along the ridge.
        const cols = [];
        for (let x = x0; x <= x1 + 0.01; x += 6.25) cols.push(x);
        for (const x of cols) for (const z of [z0 + 0.3, z1 - 0.3]) {
          const base = z > cz ? G(x, z) - 0.3 : CF;
          S(0.6, eave - base, 0.6, x, base, z, steelDark);
        }
        // North wall: sheeting over the whole height above the floor, with the door from the stair tower's bridge.
        kit.walls({ x0, x1, z0, z1: z0 + 0.25, y0: CF, y1: eave, t: 0.2, m: clad, sides: "n", base: CF, openings: [{ side: "n", at: -54.7 - x0, w: 1.6, h: 2.3 }] });
        // South side: open at the floor behind a rail (the cast floor looks out over the yard), sheeting above.
        kit.block(x0, x1, CF + 3.4, eave, z1 - 0.25, z1, clad);
        handrail(x0 + 0.5, z1 - 0.15, -16.2, z1 - 0.15, CF); handrail(-13.6, z1 - 0.15, x1 - 0.4, z1 - 0.15, CF);
        handrail(-16.2, z1 - 0.15, -16.2, z1 + 0.05, CF);
        // West end round the furnace and east end with its door to the outside stair; both sheeted from the floor up.
        kit.block(x0, x0 + 0.25, CF, eave, z0 + 0.25, z1 - 0.25, clad);
        kit.walls({ x0: x1 - 0.25, x1, z0: z0 + 0.25, z1: z1 - 0.25, y0: CF, y1: eave, t: 0.25, m: clad, sides: "e", base: CF, openings: [{ side: "e", at: -6 - (z0 + 0.25), w: 2.4, h: 3.2 }] });
        kit.roof({ x0, x1, z0, z1, y: eave, profile: [[0, 0], [10.4, 2.9], [10.4, 4.5], [12, 4.5]], m: roofSheet, gableM: clad, over: 0.4 });
        // A sign on the gable over the yard.
        const sign = textSign("No. 2 FURNACE", 9, 1.4, { fg: "#e8dcc4", bg: "#2b2724", border: "#7d6f5c", font: "bold 60px sans-serif" });
        sign.position.set(x1 + 0.08, eave + 1.2, cz); sign.rotation.y = Math.PI / 2; kit.deco(sign);
        // Crane runway along both long walls, and the crane: a bridge travelling the hall, a hoist across it.
        const rw = kit.part(steelDark);
        for (const z of [z0 + 0.9, z1 - 0.9]) { rw.box(x1 - x0, 0.9, 0.5, cz + 0 * z + (x0 + x1) / 2 - cz, 15, z); kit.hitbox(x1 - x0, 0.9, 0.5, (x0 + x1) / 2, 14.55, z, "metal", true); }
        const crane = new THREE.Group(), cb = kit.batch(3);
        cb.box(1.2, 1.3, z1 - z0 - 1.6, -0.9, 16.0, 0).box(1.2, 1.3, z1 - z0 - 1.6, 0.9, 16.0, 0);
        for (const s of [-1, 1]) cb.box(3.4, 0.8, 1.0, 0, 15.7, s * (z1 - z0 - 2.2) / 2);
        const cm = cb.mesh(yellow, { shadow: false }); crane.add(cm);
        const hoist = new THREE.Group(), hb = kit.batch(2);
        hb.box(2.8, 1.2, 2.4, 0, 17.1, 0).cyl(0.04, 0.04, 6, -0.4, 13.6, 0, 6).cyl(0.04, 0.04, 6, 0.4, 13.6, 0, 6).box(1.0, 0.7, 0.6, 0, 10.4, 0);
        const hm = hb.mesh(steelDark, { shadow: false }); hoist.add(hm);
        const hook = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.09, 8, 18, 4.6), steelDark); hook.position.set(0, 9.8, 0); hook.rotation.z = Math.PI * 0.55; hoist.add(hook);
        crane.add(hoist); crane.position.set(-30, 0, cz); kit.deco(crane);
        crane.traverse((o) => { o.raycast = () => {}; o.castShadow = false; });
        const craneX = (t) => -30 + Math.sin(t * 0.045) * 13, hoistZ = (t) => Math.sin(t * 0.07 + 1.3) * 8;
        world.tick((dt, t) => { crane.position.x = craneX(t); hoist.position.z = hoistZ(t); });
        // It collides where it is: the bridge with its end trucks, the crab, the cables and the hook block.
        const rides = (size, at) => { const box = kit.collider(size[0], size[1], size[2], 0, -50, 0); if (box) world.mover({ mesh: new THREE.Object3D(), box, size, home: new THREE.Vector3(), carry: false, path: at }); };
        rides([3.4, 1.35, z1 - z0 - 1.2], (t) => ({ x: craneX(t), y: 15.975, z: cz }));
        rides([2.8, 1.2, 2.4], (t) => ({ x: craneX(t), y: 17.1, z: cz + hoistZ(t) }));
        for (const s of [-0.4, 0.4]) rides([0.1, 6, 0.1], (t) => ({ x: craneX(t) + s, y: 13.6, z: cz + hoistZ(t) }));
        rides([1.0, 1.4, 0.8], (t) => ({ x: craneX(t), y: 10.0, z: cz + hoistZ(t) }));

        // The runners: a refractory trough from the taphole to the spout over the line, the skimmer, and the slag
        // runner off it to the pot outside. Walls 0.36 high: jump them.
        const trough = (ax, az, bx, bz) => {
          const alongX = Math.abs(bz - az) < 0.01, len = alongX ? bx - ax : bz - az, mx = (ax + bx) / 2, mz = (az + bz) / 2;
          for (const s of [-1, 1]) {
            if (alongX) S(len, 0.36, 0.35, mx, CF, mz + s * 0.62, refractory);
            else S(0.35, 0.36, len, mx + s * 0.62, CF, mz, refractory);
          }
          kit.part(refractory).box(alongX ? len : 0.9, 0.06, alongX ? 0.9 : len, mx, CF + 0.03, mz);
          const g = new THREE.PlaneGeometry(alongX ? len : 0.92, alongX ? 0.92 : len);
          return N.molten(moltenGroup, world, g, { x: mx, y: CF + 0.2, z: mz, flow: alongX ? [-0.05, 0] : [0, -0.05], scale: 0.9, intensity: 1.15 });
        };
        const moltenGroup = new THREE.Group(); kit.deco(moltenGroup);
        const melts = [trough(-48.3, TRACK_Z, SPOUT_X - 0.6, TRACK_Z), trough(-42, TRACK_Z + 0.8, -42, z1 + 0.4)];
        S(0.5, 0.7, 1.6, -44, CF, TRACK_Z, refractory);                                      // the skimmer
        kit.part(steelDark).box(1.4, 0.25, 1.3, SPOUT_X - 0.1, CF + 0.12, TRACK_Z);              // spout lip
        for (const [ax, az, bx, bz] of [[SPOUT_X - 1, TRACK_Z - 1, SPOUT_X + 1, TRACK_Z - 1], [SPOUT_X + 1, TRACK_Z - 1, SPOUT_X + 1, TRACK_Z + 1], [SPOUT_X - 1, TRACK_Z + 1, SPOUT_X + 1, TRACK_Z + 1]]) handrail(ax, az, bx, bz, CF);
        kit.collider(2, 0.7, 2, SPOUT_X, CF - 0.35, TRACK_Z);     // nobody drops through the spout hole onto the car
        world.zone({ kind: "damage", x: (-48.3 + SPOUT_X) / 2, z: TRACK_Z, w: -SPOUT_X - 48.3 + 0.2 + 0.6, d: 0.95, y0: CF, h: 1.0, amount: 30, rate: 0.35, label: "molten iron", active: () => tapping.on });
        world.zone({ kind: "damage", x: -42, z: (TRACK_Z + z1) / 2 + 0.4, w: 0.95, d: z1 - TRACK_Z, y0: CF, h: 1.0, amount: 30, rate: 0.35, label: "molten slag", active: () => tapping.on });
        // The taphole: a glowing mouth in the hearth; the stream from the spout down into the torpedo car's mouth.
        const tap = new THREE.Mesh(new THREE.CircleGeometry(0.45, 18), glowing("cw-tap", 0xffa040, 3.2)); tap.position.set(-48.32, CF + 0.55, TRACK_Z); tap.rotation.y = Math.PI / 2; tap.raycast = () => {}; kit.deco(tap);
        const streamMat = glowing("cw-stream", 0xff8a2a, 3.4); streamMat.userData.liquid = true;
        const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 1.6, 10), streamMat); stream.position.set(SPOUT_X + 0.5, CF - 0.6, TRACK_Z); stream.raycast = () => {}; kit.deco(stream);
        const slagStream = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, CF - 2.2, 10), streamMat); slagStream.position.set(-42, CF - (CF - 2.2) / 2 + 0.1, z1 + 0.55); slagStream.raycast = () => {}; kit.deco(slagStream);
        // The slag pot under the slag spout, on its carrier, outside on the yard.
        const yardPot = [[0.01, 0], [1.1, 0], [1.6, 1.6], [1.75, 2.2], [1.6, 2.2], [1.45, 1.65], [0.01, 0.25]];
        kit.lathe(yardPot, shell, -42, G(-42, 3.2) + 0.3, 3.2, 20);
        N.molten(moltenGroup, world, new THREE.CircleGeometry(1.4, 20), { x: -42, y: G(-42, 3.2) + 2.2, z: 3.2, flow: [0.01, 0.02], scale: 0.7 });
        kit.latheCollider(yardPot, -42, G(-42, 3.2) + 0.3, 3.2, { surface: "metal" });   // round, as drawn: a square box stood 0.5 m off its belly
        // Sparks and fume while the iron runs.
        const sparks = new THREE.Group(); kit.deco(sparks);
        N.embers(sparks, world, { x: -47, z: TRACK_Z, w: 1.4, d: 1.4, height: 3, count: 26, rate: 1.4, size: 0.1 });
        N.embers(sparks, world, { x: SPOUT_X, z: TRACK_Z, w: 1.6, d: 1.6, height: 2.6, count: 18, rate: 1.1, size: 0.09 });
        sparks.position.y = CF;
        const fume = new THREE.Group(); fume.position.y = CF; kit.deco(fume);
        N.steam(fume, world, { x: -40, z: TRACK_Z, height: 11, size: 2.2, opacity: 0.22, count: 12, color: 0x8a7c70, riseRate: 0.14, spread: 2, intensity: () => tapping.gain });
        const runnerLight = kit.light(new THREE.PointLight(0xff7a2a, 0, 26, 2)); runnerLight.position.set(-40, CF + 1.8, TRACK_Z + 1);
        const spoutLight = kit.light(new THREE.PointLight(0xff7a2a, 0, 16, 2)); spoutLight.position.set(SPOUT_X, CF - 1.4, TRACK_Z + 2.2);
        // A cast every minute: 28 s of iron, then the runners crust over and cool.
        const CYCLE = 60;
        world.tick((dt, t) => {
          const c = t % CYCLE;
          const g = c < 2 ? lerp(0.06, 1.15, c / 2) : c < 28 ? 1.15 : c < 36 ? lerp(1.15, 0.06, smooth(28, 36, c)) : 0.06;
          tapping.gain = g; tapping.on = c < 30;
          for (const mt of melts) mt.material.uniforms.uGain.value = g;
          const flowing = c > 0.8 && c < 28.5;
          stream.visible = slagStream.visible = flowing; tap.visible = c < 29; sparks.visible = flowing;
          const flick = 0.9 + Math.sin(t * 13.1) * 0.06 + Math.sin(t * 7.7) * 0.04;
          runnerLight.intensity = 90 * Math.max(0, g - 0.06) * flick;
          spoutLight.intensity = flowing ? 60 * flick : 0;
        });

        // The torpedo car under the spout and the shunter coupled to it; shunted out after the cast and back.
        const trainAt = (t) => {
          const c = t % CYCLE, ease = (u) => u * u * (3 - 2 * u);
          return c < 32 ? 0 : c < 41 ? ease((c - 32) / 9) * 20 : c < 50 ? 20 : c < 59 ? 20 * (1 - ease((c - 50) / 9)) : 0;
        };
        const moving = (t) => { const c = t % CYCLE; return (c > 32 && c < 41) || (c > 50 && c < 59); };
        const makeCar = (build, len, hgt, wid, home) => {
          const grp = new THREE.Group(), local = new Map();
          const b = (m) => { let q = local.get(m); if (!q) { q = kit.batch(m.userData.tile || 3); local.set(m, q); } return q; };
          build(b);
          for (const [m, q] of local) { const me = q.mesh(m, { shadow: false }); if (me) { me.position.y = -hgt / 2 - 0.1; grp.add(me); } }
          grp.traverse((o) => { o.raycast = () => {}; });
          const box = kit.collider(len, hgt, wid, home[0], hgt / 2 + 0.1, home[1]);
          kit.deco(grp);
          world.mover({ mesh: grp, box, size: [len, hgt, wid], home: new THREE.Vector3(home[0], hgt / 2 + 0.1, home[1]), path: (t) => ({ x: trainAt(t), y: 0, z: 0 }) });
          if (box) rayMovers.push(box);
        };
        const rayMovers = [];
        makeCar(torpedo, 15, 5.2, 3.4, [SPOUT_X, TRACK_Z]);
        makeCar((b) => {
          b(steelDark).box(8.6, 0.5, 2.6, 0, 1.2, 0);
          b(yellow).box(5.0, 2.2, 2.2, -1.4, 2.55, 0).box(2.6, 3.2, 2.7, 2.7, 3.05, 0).box(2.8, 0.15, 2.9, 2.7, 4.72, 0);
          b(glassMat).box(0.05, 1.0, 2.0, 4.03, 3.9, 0).box(0.05, 1.0, 2.0, 1.37, 3.9, 0);
          b(steelDark).cyl(0.18, 0.18, 0.8, -2.6, 4.0, 0, 8);
          for (const s of [-1, 1]) b(rubber).box(0.3, 0.5, 0.5, s * 4.15, 1.15, 0);
          wheelsets(b, 8.6, 0.72, 0.5, false);
        }, 8.6, 4.8, 3.0, [SPOUT_X + 7.5 + 4.6, TRACK_Z]);
        world.zone({ kind: "damage", x: 0, z: TRACK_Z, w: 2.2, d: 3.4, y0: 0, h: 3, amount: 45, rate: 0.6, label: "shunter",
          at: (t) => ({ x: SPOUT_X + 7.5 + 9.3 + trainAt(t) + (moving(t) && (t % CYCLE) < 45 ? 0 : -27.7), z: TRACK_Z }), active: moving });
      }

      // ── The blast furnace ────────────────────────────────────────────────────────────
      {
        const { x, z } = FURN;
        // Hearth, bosh, stack and top cone in riveted plate, the top hoppers, the four uptakes.
        const furnace = [[0.01, -0.5], [5.7, -0.5], [5.7, 9.4], [5.95, 9.6], [6.6, 13.6], [6.65, 14.4], [5.15, 30], [5.3, 30.3], [3.3, 33.4], [2.2, 34.2], [0.01, 34.3]];
        kit.lathe(furnace, shell, x, 0, z, 36);
        kit.latheCollider(furnace, x, 0, z, { row: 0.7 });
        const top = kit.part(steelDark);
        top.box(3.4, 3.2, 3.4, x, 35.8, z).box(4.6, 0.4, 4.6, x, 37.6, z).cyl(1.4, 0.6, 2.2, x, 38.9, z, 12);
        kit.hitbox(3.4, 3.2, 3.4, x, 34.2, z, "metal", true); kit.hitbox(4.6, 0.4, 4.6, x, 37.4, z, "metal", true); kit.hitbox(2.8, 2.2, 2.8, x, 37.8, z, "metal", true);
        for (const [dx, dz] of [[2.6, 2.6], [-2.6, 2.6], [2.6, -2.6], [-2.6, -2.6]]) { top.cyl(0.75, 0.75, 12, x + dx, 39.5, z + dz, 12); kit.hitbox(1.4, 12, 1.4, x + dx, 33.5, z + dz, "metal", true); }
        top.cyl(0.85, 0.85, 7.2, x, 45.5, z - 2.6, 12, 0, Math.PI / 2).cyl(0.85, 0.85, 7.2, x, 45.5, z + 2.6, 12, 0, Math.PI / 2).cyl(1.1, 1.1, 6.4, x, 46.3, z, 12, Math.PI / 2);
        for (const s of [-1, 1]) kit.hitbox(7.2, 1.7, 1.7, x, 44.65, z + s * 2.6, "metal", true);
        kit.hitbox(2.2, 2.2, 6.4, x, 45.2, z, "metal", true);
        // The downcomer from the top down to the dust catcher north-west.
        const dc = [-79, -30];
        kit.part(shell).beam([x, 46.3, z - 3], [dc[0], 24, dc[1]], 1.8);
        kit.beamCollider([x, 46.3, z - 3], [dc[0], 24, dc[1]], 1.8, { cell: 0.6, surface: "metal" });
        const catcher = [[0.01, 8], [1.4, 8], [4.2, 13], [4.2, 22], [3.2, 24.5], [1.2, 25.5], [0.01, 25.6]];
        kit.lathe(catcher, shell, dc[0], 0, dc[1], 24);
        kit.latheCollider(catcher, dc[0], 0, dc[1], { row: 0.7 });
        for (const [dx, dz] of [[3, 3], [-3, 3], [3, -3], [-3, -3]]) S(0.6, 13, 0.6, dc[0] + dx, 0, dc[1] + dz, steelDark);
        kit.part(steelDark).cyl(0.9, 0.9, 7.5, dc[0], 4.2, dc[1], 10);
        kit.hitbox(1.7, 8.2, 1.7, dc[0], 0, dc[1], "metal", true);
        // The bustle main round the furnace over the cast floor, and the tuyere stocks down to the hearth.
        const bustle = new THREE.Mesh(new THREE.TorusGeometry(8.4, 0.75, 10, 40), shell); bustle.rotation.x = Math.PI / 2; bustle.position.set(x, CF + 6.6, z); bustle.raycast = () => {}; bustle.castShadow = bustle.receiveShadow = true; kit.deco(bustle);
        for (let k = 0; k < 14; k++) {
          const a = k / 14 * TAU;
          kit.part(steelDark).beam([x + Math.cos(a) * 8.2, CF + 6.2, z + Math.sin(a) * 8.2], [x + Math.cos(a) * 6.0, CF + 3.6, z + Math.sin(a) * 6.0], 0.32);
        }
        // The hot blast main from the stoves, carried on a gantry into the cast house to the bustle main.
        const hb = kit.part(shell);
        // (Along x = -51.5, clear of the stair tower: through it, the main crossed a landing at head height.)
        hb.cyl(1.05, 1.05, 30, -58, 14, -34.6, 18, 0, Math.PI / 2).cyl(1.05, 1.05, 12.6, -51.5, 13.6, -27.6, 18, Math.PI / 2);
        for (const [sx, sz] of STOVES) hb.cyl(0.7, 0.7, 3.4, sx, 14, sz + 4.6, 12, Math.PI / 2);
        for (const px of [-70, -60, -50]) { S(0.5, 13, 0.5, px, 0, -33.2, steelDark); S(0.5, 13, 0.5, px, 0, -36.0, steelDark); kit.part(steelDark).box(0.5, 0.5, 3.3, px, 13.0, -34.6); }
        // The cast house signage gets the sun; the furnace a little smoke off its top.
        const topSmoke = new THREE.Group(); topSmoke.position.y = 47; kit.deco(topSmoke);
        N.steam(topSmoke, world, { x, z, height: 26, size: 4.5, opacity: 0.2, count: 10, color: 0xa29484, riseRate: 0.05, spread: 6 });

        // The stair tower on the north side: past the cast floor (a bridge to the door in the north wall) up to a
        // bridge over the cast house roof onto the gallery round the stack, 26 m up.
        const tx0 = -58.84, tx1 = -54.0, tz0 = -31.0, tz1 = -27.6, top26 = 26;
        switchback({ x0: tx0, x1: tx1, z0: tz0, z1: tz1, y0: 0, flights: 13, rise: 2.0, treads: 7, m: steel });
        const tw = [[tx0 - 0.15, tx0], [tx1, tx1 + 0.15]];
        // Walls of sheeting round it, with doors at the foot, at the cast floor and at the top.
        kit.block(tx0 - 0.15, tx1 + 0.15, 0, top26 + 3.2, tz0 - 0.15, tz0, clad);
        kit.block(tx0 - 0.15, tx1 + 0.15, 0, top26 + 3.2, tz1, tz1 + 0.15, clad, [[tx1 - 1.35, tx1 - 0.05, CF, CF + 2.3, tz1 - 0.1, tz1 + 0.3], [tx1 - 1.35, tx1 - 0.05, top26, top26 + 2.3, tz1 - 0.1, tz1 + 0.3]]);
        for (const [a, b] of tw) kit.block(a, b, 0, top26 + 3.2, tz0, tz1, clad, a < tx0 ? [[a - 0.1, b + 0.1, 0, 2.3, tz0 + 0.2, tz0 + 1.6]] : []);
        S(tx1 - tx0 + 0.3, 0.25, tz1 - tz0 + 0.3, (tx0 + tx1) / 2, top26 + 3.2, (tz0 + tz1) / 2, roofSheet);
        // Bridge at the cast floor to the north door; bridge at 26 m over the roof to the gallery.
        S(1.5, 0.3, CAST.z0 - tz1 + 0.1, tx1 - 0.7, CF - 0.3, (tz1 + CAST.z0) / 2, grate);
        handrail(tx1 - 1.45, tz1 + 0.15, tx1 - 1.45, CAST.z0, CF); handrail(tx1 + 0.05, tz1 + 0.15, tx1 + 0.05, CAST.z0, CF);
        const gz1 = z - 6.9;
        S(1.5, 0.3, gz1 - tz1 + 0.2, tx1 - 0.7, top26 - 0.3, (tz1 + gz1) / 2, grate);
        handrail(tx1 - 1.45, tz1 + 0.15, tx1 - 1.45, gz1 + 0.3, top26); handrail(tx1 + 0.05, tz1 + 0.15, tx1 + 0.05, gz1 + 0.3, top26);
        ringDeck(x, z, top26, 5.55, 7.2, grate, [Math.PI * 1.43, Math.PI * 1.57]);
        for (let k = 0; k < 8; k++) { const a = k / 8 * TAU + 0.2; kit.part(steelDark).beam([x + Math.cos(a) * 5.4, top26 - 2.6, z + Math.sin(a) * 5.4], [x + Math.cos(a) * 7.1, top26 - 0.2, z + Math.sin(a) * 7.1], 0.2); }
      }

      // ── The hot-blast stoves and their chimney ───────────────────────────────────────
      {
        const stove = [[0.01, 0], [4.6, 0], [4.6, 1.2], [4.2, 1.3], [4.2, 27], [3.9, 29], [2.9, 30.6], [1.2, 31.3], [0.01, 31.4]];
        for (const [sx, sz] of STOVES) {
          kit.lathe(stove, shell, sx, G(sx, sz) - 0.3, sz, 32);
          kit.latheCollider(stove, sx, G(sx, sz) - 0.3, sz, { row: 0.7 });
          kit.part(steelDark).cyl(0.6, 0.6, 3, sx + 4.7, 4, sz, 10, 0, Math.PI / 2).box(1.2, 2.0, 1.2, sx + 5.4, 3, sz);
          kit.hitbox(1.4, 2.3, 1.4, sx + 5.4, 1.9, sz, "metal", true);
          kit.hitbox(3.0, 1.25, 1.25, sx + 4.7, 3.38, sz, "metal", true);
        }
        // The stove chimney: brick, banded with iron, smoke drifting off its top.
        const [cx, cz] = [-84, -42];
        const stack = [[0.01, 0], [3.6, 0], [3.6, 3], [3.2, 3.2], [2.0, 60], [2.3, 60.4], [2.3, 61.4], [1.7, 61.6], [1.7, 61]];
        kit.lathe(stack, brickDark, cx, G(cx, cz) - 0.4, cz, 24);
        kit.latheCollider(stack, cx, G(cx, cz) - 0.4, cz, { row: 0.6, surface: "concrete" });
        for (let y = 12; y < 60; y += 9) { const r = lerp(3.2, 2.0, (y - 3) / 57) + 0.04; kit.lathe([[r, y], [r + 0.06, y], [r + 0.06, y + 0.3], [r, y + 0.3], [r, y]], steelDark, cx, 0, cz, 24); }
        kit.part(steel).beam([cx + 3, 6, cz], [-72, 6, -40], 1.4);
        const smoke = new THREE.Group(); smoke.position.y = 61; kit.deco(smoke);
        N.steam(smoke, world, { x: cx, z: cz, height: 40, size: 5, opacity: 0.26, count: 14, color: 0x6c645e, riseRate: 0.045, spread: 9 });
        keepRect(-76, -38, -46, -34, 2);
      }

      // ── The stockhouse and the skip incline ──────────────────────────────────────────
      {
        const { x0, x1, z0, z1 } = STOCK, top = 15;
        keepRect(x0, x1, z0, z1, 2);
        kit.walls({ x0, x1, z0, z1, y0: 0, y1: top, t: 0.4, m: conc, openings: [{ side: "e", at: 5, w: 5, h: 5 }, { side: "e", at: 16, w: 5, h: 5 }, { side: "s", at: 8.5, w: 1.4, h: 2.4 }, { side: "n", at: 8.5, w: 1.4, h: 2.4 }] });
        S(x1 - x0, 0.4, z1 - z0, (x0 + x1) / 2, top, (z0 + z1) / 2, concDark);
        // Bins overhead: inverted pyramids of plate on beams, their gates over a walkway.
        for (const bz of [z0 + 5.5, z0 + 11, z0 + 16.5]) {
          kit.part(steelDark).box(x1 - x0 - 1, 0.5, 0.5, (x0 + x1) / 2, 8.6, bz - 2.75);
          for (const bx of [x0 + 4.5, x0 + 12.5]) {
            kit.part(rusty).cyl(0.5, 3.4, 4.5, bx, 10.5, bz, 4, 0, 0, Math.PI / 4);
            kit.part(rusty).box(4.8, 2.1, 4.8, bx, 13.8, bz);     // under the roof slab (it stood through it)
            kit.hitbox(1.4, 2.2, 1.4, bx, 6.6, bz, "metal", true);
          }
        }
        for (const bx of [x0 + 8.5]) for (const bz of [z0 + 5.5, z0 + 11, z0 + 16.5]) S(0.6, 8.4, 0.6, bx, 0, bz, steelDark);
        // The incline: a lattice girder from the skip pit by the stockhouse up to the furnace top, on trestles.
        const ax = x1 + 0.5, ay = 1.2, bx = FURN.x - 3.2, by = 35, zc = FURN.z;
        const at = (u) => [lerp(ax, bx, u), lerp(ay, by, u)];
        const ip = kit.part(steelDark);
        for (const s of [-1.3, 1.3]) {
          ip.beam([ax, ay, zc + s], [bx, by, zc + s], 0.32).beam([ax, ay + 2.2, zc + s], [bx, by + 2.2, zc + s], 0.26);
          for (let k = 0; k <= 20; k++) { const [px, py] = at(k / 20), [qx, qy] = at(Math.min(1, (k + 1) / 20)); ip.beam([px, py, zc + s], [px, py + 2.2, zc + s], 0.16); if (k < 20) ip.beam([px, py, zc + s], [qx, qy + 2.2, zc + s], 0.12); }
        }
        for (let k = 0; k <= 20; k += 2) { const [px, py] = at(k / 20); ip.box(0.2, 0.2, 2.8, px, py + 2.2, zc).box(0.2, 0.2, 2.8, px, py, zc); }
        for (const u of [0.22, 0.46, 0.7]) {
          const [px, py] = at(u);
          for (const s of [-1, 1]) for (const d of [-1.5, 1.5]) solidBeam(steelDark, [px + d, G(px + d, zc + s * 2.4) - 0.3, zc + s * 2.4], [px, py, zc + s * 1.3], 0.34);
        }
        // Steps short enough (0.4 m rise) that no corner stands off the girder by more than that.
        for (let k = 0; k < 84; k++) {
          const u0 = k / 84, u1 = (k + 1) / 84, [px0, py0] = at(u0), [px1, py1] = at(u1);
          kit.hitbox(px1 - px0, py1 - py0 + 2.4, 3, (px0 + px1) / 2, py0 - 0.2, zc, "metal", true);
        }
        // The skip running up and down it.
        const skip = new THREE.Group(), sk = kit.batch(2);
        sk.box(2.2, 1.6, 1.8, 0, 0.9, 0).box(2.0, 0.3, 1.6, 0, 1.75, 0);
        const skm = sk.mesh(rusty); skip.add(skm); skip.traverse((o) => { o.raycast = () => {}; }); kit.deco(skip);
        const slope = Math.atan2(by - ay, bx - ax);
        const skipU = (t) => { const c = t % 30; return c < 3 ? 0 : c < 13 ? smooth(3, 13, c) : c < 16 ? 1 : c < 26 ? 1 - smooth(16, 26, c) : 0; };
        world.tick((dt, t) => { const [px, py] = at(0.04 + skipU(t) * 0.9); skip.position.set(px, py + 0.2, zc); skip.rotation.z = slope; });
        // The skip collides where it is on the incline: the upright box round the tipped car (2.2 long, 1.9 high).
        {
          const sw = 2.2 * Math.cos(slope) + 1.9 * Math.sin(slope), sh = 2.2 * Math.sin(slope) + 1.9 * Math.cos(slope);
          const skipBox = kit.collider(sw, sh, 1.8, ax, ay + sh / 2, zc);
          if (skipBox) world.mover({ mesh: new THREE.Object3D(), box: skipBox, size: [sw, sh, 1.8], home: new THREE.Vector3(0, 0, 0), carry: false,
            path: (t) => { const [px, py] = at(0.04 + skipU(t) * 0.9); return { x: px - 0.95 * Math.sin(slope), y: py + 0.2 + 0.95 * Math.cos(slope), z: zc }; } });
        }
      }

      // ── Ore and coke, the stockyard, the siding and the main line ────────────────────
      {
        // Wagons standing: hoppers on the siding, a rake of ore wagons on the main line, a torpedo on the loop.
        for (const x of [-66, -55, -44, -88]) vehicle(x, SIDING_Z, 0, hopper);
        for (const x of [26, 37, 48, 59]) vehicle(x, MAIN_Z, 0, hopper);
        {
          // Along the curve: the loop's tangent at angle a is (cos a, -sin a), which is heading a.
          const a = Math.PI * 0.7, px = LOOP.x + Math.sin(a) * LOOP.r, pz = LOOP.z + Math.cos(a) * LOOP.r;
          vehicle(px, pz, a, torpedo);
        }
        // The signal cabin over the main line: a brick locking room, the operating floor above in timber and glass.
        const cx0 = -16, cx1 = -6, cz0 = -92, cz1 = -88, fl = 3.2;
        keepRect(cx0 - 3, cx1, cz0, cz1, 1.5);
        kit.walls({ x0: cx0, x1: cx1, z0: cz0, z1: cz1, y0: 0, y1: fl, t: 0.35, m: brick, openings: [{ side: "n", at: 2, w: 1.1, h: 2.2 }, { side: "s", at: 5, w: 1.2, h: 0.9, sill: 1.3 }] });
        S(cx1 - cx0 + 0.3, 0.3, cz1 - cz0 + 0.3, (cx0 + cx1) / 2, fl - 0.3, (cz0 + cz1) / 2, timber);
        kit.block(cx0, cx1, fl, fl + 0.9, cz0, cz0 + 0.15, timber, [[cx0 + 0.4, cx0 + 1.6, fl, fl + 2.3, cz0 - 0.1, cz0 + 0.3]]);
        kit.block(cx0, cx1, fl, fl + 0.9, cz1 - 0.15, cz1, timber);
        kit.block(cx0, cx0 + 0.15, fl, fl + 0.9, cz0 + 0.15, cz1 - 0.15, timber); kit.block(cx1 - 0.15, cx1, fl, fl + 0.9, cz0 + 0.15, cz1 - 0.15, timber);
        kit.block(cx0, cx1, fl + 2.6, fl + 3.0, cz0, cz1, timber, [[cx0 + 0.4, cx0 + 1.6, fl, fl + 2.7, cz0 - 0.1, cz1 + 0.1]]);
        for (const [x, z] of [[cx0 + 0.08, cz0 + 0.08], [cx1 - 0.08, cz0 + 0.08], [cx0 + 0.08, cz1 - 0.08], [cx1 - 0.08, cz1 - 0.08]]) S(0.16, 1.7, 0.16, x, fl + 0.9, z, timber);
        // Glazing: long windows all round the operating floor, glass that stops bullets.
        for (const [w, x, z, ry] of [[cx1 - cx0, (cx0 + cx1) / 2, cz1 - 0.07, 0], [cx1 - cx0 - 1.8, (cx0 + cx1) / 2 + 0.9, cz0 + 0.07, 0], [cz1 - cz0, cx0 + 0.07, (cz0 + cz1) / 2, 1], [cz1 - cz0, cx1 - 0.07, (cz0 + cz1) / 2, 1]]) {
          glass.box(ry ? 0.04 : w, 1.7, ry ? w : 0.04, x, fl + 1.75, z);
          kit.shotBlocker(ry ? 0.08 : w, 1.7, ry ? w : 0.08, x, fl + 0.9, z);
          kit.hitbox(ry ? 0.08 : w, 1.7, ry ? w : 0.08, x, fl + 0.9, z, "metal", false);
        }
        kit.roof({ x0: cx0 - 0.4, x1: cx1 + 0.4, z0: cz0 - 0.4, z1: cz1 + 0.4, y: fl + 3.0, profile: [[0, 0], [2.4, 1.3]], m: roofSheet, gableM: timber, over: 0.3 });
        steelStair({ x: cx0 - 2.2, z: cz0 + 0.8, dir: "-z", w: 1.1, y0: 0, y1: fl, run: 0.3 });
        void steelStair;
        // The levers, in a row along the front of the operating floor.
        for (let k = 0; k < 16; k++) { const lx = cx0 + 1.2 + k * 0.5; kit.part(k % 4 === 0 ? yellow : steel).box(0.06, 1.1, 0.06, lx, fl + 0.55, cz1 - 1.2, 0, 0, 0.2); }
        kit.part(steelDark).box(8.4, 0.5, 0.5, (cx0 + cx1) / 2, fl + 0.25, cz1 - 1.2);
        kit.hitbox(8.4, 1.2, 0.7, (cx0 + cx1) / 2, fl, cz1 - 1.2, "metal", false);
        // Signals along the line.
        for (const sx of [-60, 40]) {
          const sp = kit.part(steelDark); sp.cyl(0.12, 0.14, 8, sx, 4, MAIN_Z - 2.8, 8).box(0.6, 1.6, 0.12, sx + 0.3, 7.2, MAIN_Z - 2.8);
          kit.hitbox(0.3, 8, 0.3, sx, 0, MAIN_Z - 2.8, "metal", true);
        }
      }

      // ── The slag bank and the slag car ───────────────────────────────────────────────
      {
        // Slag boulders on the face and at the toe.
        const slagRock = kit.rockMaterial({ kind: "rock", opts: { palette: { rock0: [40, 38, 36], rock1: [92, 86, 80], warm: [96, 70, 52], lichen: [[70, 66, 60], [56, 52, 50]], bands: 2, warp: 1, crack: 0.8, strata: 0.1 } } }, { tile: 2.4, key: "slag" });
        for (let i = 0; i < 70; i++) {
          const a = rnd() * TAU, rr = 0.75 + rnd() * 0.35, x = HEAP.x + Math.cos(a) * HEAP.rx * rr, z = HEAP.z + Math.sin(a) * HEAP.rz * rr;
          if (haulField.d(x, z) < 6 || trackDist(x, z) < 4 || Math.hypot(x - 57, z + 39) < 9) continue;
          const big = 0.5 + rnd() * 1.3;
          kit.rock(srnd, { x, y: G(x, z) - big * 0.2, z, sx: big * 1.3, sy: big * 0.8, sz: big, rough: 0.5 }, slagRock, { collide: true });
        }
        // The car: a frame on wheels on a short track along the edge, the pot that turns over the face.
        const ry = Math.atan2(-0.71, 0.71), tx = Math.cos(ry), tz = -Math.sin(ry);
        const ty = HEAP.h;
        for (const s of [-1, 1]) kit.part(steelDark).box(14, 0.14, 0.07, TIP.x + tz * s * 0.72 * -1 + 0, ty + 0.2, TIP.z + tx * s * 0.72, ry);
        vehicle(TIP.x, TIP.z, ry, (b) => { b(steelDark).box(6, 0.6, 2.6, 0, 1.3, 0).box(0.6, 1.8, 2.6, -1.5, 2.3, 0).box(0.6, 1.8, 2.6, 1.5, 2.3, 0); wheelsets(b, 6, 0.72, 0.45, false); }, ty);
        const pot = new THREE.Group(); pot.position.set(TIP.x, ty + 3.0, TIP.z); pot.rotation.y = ry; kit.deco(pot);
        const potIn = new THREE.Group(); pot.add(potIn);
        const potMesh = new THREE.Mesh(new THREE.LatheGeometry([[0.01, -1.4], [1.0, -1.4], [1.8, 0.2], [2.0, 1.0], [1.85, 1.0], [1.65, 0.25], [0.01, -1.2]].map(([r, h]) => new THREE.Vector2(r, h)), 22), shell);
        potMesh.material = shell.clone(); potMesh.material.side = THREE.DoubleSide; potMesh.castShadow = false; potMesh.raycast = () => {}; potIn.add(potMesh);
        const potMelt = N.molten(potIn, world, new THREE.CircleGeometry(1.75, 20), { y: 0.7, flow: [0.01, 0.01], scale: 0.7 });
        // The slag runs down the face as a tongue that follows the ground, then cools and crusts.
        const lip = [TIP.x - 2.6, TIP.z + 2.4], toe = [53, -35];
        const steps = 34, pos = [], idx = [];
        for (let i = 0; i <= steps; i++) {
          const u = i / steps, cx = lerp(lip[0], toe[0], u) + Math.sin(u * 7) * 0.6, cz = lerp(lip[1], toe[1], u) + Math.cos(u * 5) * 0.5;
          const dx = toe[0] - lip[0], dz = toe[1] - lip[1], l = Math.hypot(dx, dz), nx = -dz / l, nz = dx / l;
          const half = 0.8 + u * 2.2 * (u > 0.85 ? Math.sqrt(Math.max(0, 1 - ((u - 0.85) / 0.15) ** 2)) + 0.05 : 1);
          for (let j = 0; j <= 4; j++) { const s = (j / 4 - 0.5) * 2 * half, px = cx + nx * s, pz = cz + nz * s; pos.push(px, field.heightAt(px, pz) + 0.08, pz); }
          if (i) for (let j = 0; j < 4; j++) { const a = (i - 1) * 5 + j, b = a + 1, c2 = a + 5, d = c2 + 1; idx.push(a, c2, b, b, c2, d); }
        }
        const fg = new THREE.BufferGeometry(); fg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); fg.setIndex(idx); fg.computeVertexNormals();
        const flowGroup = new THREE.Group(); kit.deco(flowGroup);
        const flow = N.molten(flowGroup, world, fg, { x: 0, y: 0, z: 0, flow: [-0.04, 0.03], scale: 0.55 });
        flow.mesh.rotation.set(0, 0, 0); flow.mesh.position.set(0, 0, 0);
        const pour = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.6, 3.4, 10), glowing("cw-slagpour", 0xff7a24, 3.2)); pour.raycast = () => {}; kit.deco(pour);
        pour.position.set(lip[0] + 0.7, ty + 1.4, lip[1] - 0.7);
        pour.material.userData.liquid = true;   // a falling stream: it burns whoever steps into it, it does not stop them
        world.zone({ kind: "damage", x: lip[0] + 0.7, z: lip[1] - 0.7, w: 1.8, d: 1.8, y0: ty - 0.5, h: 4.4, amount: 32, rate: 0.4, label: "molten slag",
          active: () => pour.visible, contains: (p) => Math.hypot(p.x - (lip[0] + 0.7), p.z - (lip[1] - 0.7)) < 0.6 + 0.3 });
        const slagLight = kit.light(new THREE.PointLight(0xff6a20, 0, 34, 2)); slagLight.position.set(lerp(lip[0], toe[0], 0.45), ty * 0.6, lerp(lip[1], toe[1], 0.45));
        const slag = { gain: 0.04 };
        const SC = 50;
        world.zone({ kind: "damage", x: (lip[0] + toe[0]) / 2, z: (lip[1] + toe[1]) / 2, w: 30, d: 30, y0: -2, h: 20, amount: 32, rate: 0.4, label: "molten slag",
          active: () => slag.gain > 0.45,
          contains: (p) => {
            const dx = toe[0] - lip[0], dz = toe[1] - lip[1], l2 = dx * dx + dz * dz, u = Math.max(0, Math.min(1, ((p.x - lip[0]) * dx + (p.z - lip[1]) * dz) / l2));
            const d = Math.hypot(p.x - (lip[0] + dx * u), p.z - (lip[1] + dz * u));
            return d < 0.9 + u * 2.2 && p.feet < field.heightAt(p.x, p.z) + 1.0;
          } });
        const tiltAt = (t) => { const c = t % SC; return c < 4 ? smooth(0, 4, c) : c < 12 ? 1 : c < 16 ? 1 - smooth(12, 16, c) : 0; };
        // The pot collides in every pose: 0.9 m blocks filling its bowl (three rings and their centres, 30 in all), each
        // turned over with it about the trunnions. An upright box stood in the air while it poured, with the rim out of it.
        {
          const B = 0.9, cy = Math.cos(ry), sy = Math.sin(ry);
          for (const [h, n, rr] of [[-1.0, 8, 0.85], [-0.2, 8, 1.15], [0.6, 11, 1.55]]) {
            for (let i = -1; i < n; i++) {
              const px = i < 0 ? 0 : Math.cos(i / n * TAU) * rr, pz = i < 0 ? 0 : Math.sin(i / n * TAU) * rr;
              const box = kit.collider(B, B, B, 0, -50, 0);
              if (box) world.mover({ mesh: new THREE.Object3D(), box, size: [B, B, B], home: new THREE.Vector3(), carry: false, path: (t) => {
                const a = tiltAt(t) * 2.0, ca = Math.cos(a), sa = Math.sin(a);
                const ly = h * ca - pz * sa, lz = h * sa + pz * ca;           // turned about the pot's own x axis
                return { x: TIP.x + px * cy + lz * sy, y: ty + 3.0 + ly, z: TIP.z - px * sy + lz * cy };
              } });
            }
          }
        }
        world.tick((dt, t) => {
          const c = t % SC, tilt = tiltAt(t);
          potIn.rotation.x = tilt * 2.0;
          const pouring = c > 3 && c < 12.5;
          pour.visible = pouring;
          const g = c < 3 ? slag.gain * 0 + 0.04 : c < 5 ? lerp(0.04, 1.2, (c - 3) / 2) : c < 13 ? 1.2 : c < 40 ? lerp(1.2, 0.04, Math.pow(smooth(13, 40, c), 0.6)) : 0.04;
          slag.gain = g;
          flow.material.uniforms.uGain.value = g; potMelt.material.uniforms.uGain.value = c < 12 ? 1.1 : 1.1 * (1 - smooth(12, 16, c)) + 0.05;
          slagLight.intensity = 110 * Math.max(0, g - 0.04) * (0.92 + Math.sin(t * 9.3) * 0.08);
        });
        keepRect(TIP.x - 5, TIP.x + 5, TIP.z - 5, TIP.z + 5, 1);
      }

      // ── The scrap yard inside the loop ───────────────────────────────────────────────
      {
        // Each heap is collided by its own shape (columns over the scrap actually lying there), so plate ends and
        // beams sticking out are solid and the gaps between pieces are not.
        for (const [cx, cz, rx, rz, h] of scrap) {
          void h;
          const junk = kit.batch(rusty.userData.tile || 3), junk2 = kit.batch(steelDark.userData.tile || 3);
          for (let i = 0; i < 46; i++) {
            const a = rnd() * TAU, rr = Math.sqrt(rnd()) * 0.95, x = cx + Math.cos(a) * rx * rr, z = cz + Math.sin(a) * rz * rr, y = G(x, z);
            const k = rnd(), p = k < 0.5 ? junk : junk2;
            if (k < 0.4) p.box(0.8 + rnd() * 3, 0.05 + rnd() * 0.1, 0.6 + rnd() * 1.6, x, y + 0.1, z, rnd() * TAU, (rnd() - 0.5) * 0.5, (rnd() - 0.5) * 0.5);
            else if (k < 0.7) p.beam([x, y + rnd() * 0.4, z], [x + (rnd() - 0.5) * 6, y + rnd() * 1.4, z + (rnd() - 0.5) * 6], 0.12 + rnd() * 0.18);
            else if (k < 0.85) p.cyl(0.3, 0.3, 0.9, x, y + 0.3, z, 10, (rnd() - 0.5) * 2, (rnd() - 0.5) * 2);
            else p.cyl(0.6 + rnd() * 0.4, 0.6 + rnd() * 0.4, 0.2, x, y + 0.1, z, 12, (rnd() - 0.5) * 0.6);
          }
          // A tight tolerance: at 0.3 the columns along a sloping beam merged into one box up to a metre over it.
          kit.autoCollide([...junk.parts, ...junk2.parts], { cell: 0.4, tol: 0.12, surface: "metal", split: 0.35 });
          kit.part(rusty).parts.push(...junk.parts); kit.part(steelDark).parts.push(...junk2.parts);
        }
        // A weighbridge office and its scale plate by the road out of the yard. It stands clear outside the loop line
        // (at x 28 to 33 the rails ran through it).
        kit.walls({ x0: 36, x1: 41, z0: -24, z1: -20, y0: 0, y1: 2.8, t: 0.25, m: brick, openings: [{ side: "s", at: 1.5, w: 1.0, h: 2.1 }, { side: "w", at: 2, w: 1.4, h: 1.0, sill: 1.0 }] });
        kit.roof({ x0: 36, x1: 41, z0: -24, z1: -20, y: 2.8, profile: [[0, 0], [2, 0.4]], m: roofSheet, gableM: brick, over: 0.3 });
        keepRect(36, 41, -24, -20, 1);
      }

      // ── The pipe bridge from the cast house to the mill road ──────────────────────────
      {
        const y = CF, z0 = 3.2, z1 = 4.8, xa = -16.2, xb = 40;
        keepRect(-17, 42, 2, 10, 1);
        S(2.6, 0.3, z0 - CAST.z1 + 0.15, -14.9, y - 0.3, (CAST.z1 + z0) / 2 - 0.05, grate);
        handrail(-16.2, CAST.z1, -16.2, z0, y); handrail(-13.6, CAST.z1, -13.6, z0 - 0.02, y);
        S(xb - xa, 0.3, z1 - z0, (xa + xb) / 2, y - 0.3, (z0 + z1) / 2, grate);
        handrail(-13.6, z0, 13.3, z0, y); handrail(14.7, z0, 37.9, z0, y); handrail(39.3, z0, xb, z0, y); handrail(xa, z1, xb, z1, y); handrail(xb, z0, xb, z1, y);
        const pr = kit.part(steelDark), pipes = kit.part(steel);
        for (let x = -12; x <= xb; x += 8) {
          for (const z of [z0 - 0.2, 8.6]) { S(0.4, 9.6, 0.4, x, G(x, z) - 0.2, z, steelDark); }
          pr.box(0.4, 0.5, 5.8, x, y - 0.55, 5.9).box(0.4, 0.4, 5.8, x, 9.4, 5.9);
          kit.hitbox(0.4, 0.4, 5.8, x, 9.2, 5.9, "metal", true);
        }
        pipes.cyl(0.85, 0.85, xb + 12, (xb - 12) / 2, 7.2, 7.0, 16, 0, Math.PI / 2).cyl(0.4, 0.4, xb + 12, (xb - 12) / 2, 6.3, 8.1, 12, 0, Math.PI / 2).cyl(0.3, 0.3, xb + 12, (xb - 12) / 2, 9.9, 6.0, 10, 0, Math.PI / 2).cyl(0.3, 0.3, xb + 12, (xb - 12) / 2, 9.9, 7.4, 10, 0, Math.PI / 2);
        kit.hitbox(xb + 12, 1.8, 2.8, (xb - 12) / 2, 6.0, 7.1, "metal", true);
        kit.hitbox(xb + 12, 0.8, 2.2, (xb - 12) / 2, 9.5, 6.7, "metal", true);
        // Down to the yard by the power house, and at the far end down to the mill road. Both flights come off the
        // north side: the gas mains run along the south side at head height.
        kit.stairUp(14, z0, "+z", 1.3, y, steel, 0.3, 0);
        kit.stairUp(38.6, z0, "+z", 1.3, y, steel, 0.3, 0);
      }

      // ── The rolling mill ─────────────────────────────────────────────────────────────
      {
        const { x0, x1, z0, z1 } = MILL, eave = 12, cz = (z0 + z1) / 2, lineZ = -2;
        keepRect(x0, x1, z0, z1, 2);
        const doors = [{ side: "w", at: lineZ - z0, w: 6, h: 6 }, { side: "w", at: 14 + 18, w: 1.4, h: 2.4 }, { side: "n", at: 12, w: 4, h: 5 }, { side: "s", at: 10, w: 5, h: 5 }, { side: "s", at: 34, w: 5, h: 5 }, { side: "e", at: 26, w: 4, h: 5 }];
        kit.walls({ x0, x1, z0, z1, y0: 0, y1: 3.5, t: 0.4, m: brickDark, openings: doors });
        const upper = kit.walls({ x0, x1, z0, z1, y0: 0, y1: eave, t: 0.25, m: cladRed, base: 3.5,
          openings: [...doors.filter((d) => d.h > 3.6).map((d) => ({ ...d })), ...[4, 12, 20, 28, 36, 42].map((at) => ({ side: "n", at, w: 3, h: 1.4, sill: 8.4 })), ...[4, 12, 20, 28, 36, 42].map((at) => ({ side: "s", at, w: 3, h: 1.4, sill: 8.4 }))] });
        for (const h of upper) if (h[2] > 8) { const alongX = h[5] - h[4] < 1; glass.box(alongX ? h[1] - h[0] : 0.04, h[3] - h[2], alongX ? 0.04 : h[5] - h[4], (h[0] + h[1]) / 2, (h[2] + h[3]) / 2, (h[4] + h[5]) / 2); }
        for (let x = x0; x <= x1 + 0.01; x += 46 / 7) for (const z of [z0 + 0.5, z1 - 0.5]) S(0.5, eave - 0.2, 0.5, x, -0.2, z, steelDark);
        kit.roof({ x0, x1, z0, z1, y: eave, profile: [[0, 0], [16, 3.6], [16, 5.0], [18, 5.0]], m: roofSheet, gableM: cladRed, over: 0.4 });
        // The crane runway and the crane.
        for (const z of [z0 + 1.0, z1 - 1.0]) { kit.part(steelDark).box(x1 - x0 - 1, 0.8, 0.5, (x0 + x1) / 2, 9.4, z); kit.hitbox(x1 - x0 - 1, 0.8, 0.5, (x0 + x1) / 2, 9.0, z, "metal", true); }
        const crane = new THREE.Group(), cb = kit.batch(3);
        cb.box(1.0, 1.1, z1 - z0 - 2.4, -0.8, 10.4, 0).box(1.0, 1.1, z1 - z0 - 2.4, 0.8, 10.4, 0).box(2.6, 1.0, 2.2, 0, 11.4, 4).cyl(0.03, 0.03, 4, 0, 8.6, 4, 6);
        crane.add(cb.mesh(yellow)); crane.position.set(70, 0, cz); crane.traverse((o) => { o.raycast = () => {}; o.castShadow = false; }); kit.deco(crane);
        const millX = (t) => 73 + Math.sin(t * 0.05 + 2) * 18;
        world.tick((dt, t) => { crane.position.x = millX(t); });
        for (const [size, y, dz] of [[[2.6, 1.1, z1 - z0 - 2.4], 10.4, 0], [[2.6, 1.0, 2.2], 11.4, 4], [[0.08, 4, 0.08], 8.6, 4]]) {
          const box = kit.collider(size[0], size[1], size[2], 0, -50, 0);
          if (box) world.mover({ mesh: new THREE.Object3D(), box, size, home: new THREE.Vector3(), carry: false, path: (t) => ({ x: millX(t), y, z: cz + dz }) });
        }
        // The reheat furnace at the west end, its door glowing over the line.
        kit.walls({ x0: x0 + 2, x1: x0 + 10, z0: lineZ - 6, z1: lineZ + 6, y0: 0, y1: 5, t: 0.6, m: refractory, openings: [{ side: "e", at: 6, w: 2.4, h: 1.2, sill: 0.9 }] });
        S(8.4, 0.5, 12.4, x0 + 6, 5, lineZ, steelDark);
        kit.part(steelDark).cyl(0.7, 0.8, 7, x0 + 4, 8.6, lineZ + 3, 12);
        kit.hitbox(1.6, 7, 1.6, x0 + 4, 5.5, lineZ + 3, "metal", true);
        kit.hitbox(0.6, 1.25, 2.45, x0 + 9.7, 0.88, lineZ, "concrete", false);     // the door itself fills its opening
        const door =new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.0), glowing("cw-furnace", 0xff8a34, 2.8)); door.position.set(x0 + 9.75, 1.4, lineZ); door.rotation.y = Math.PI / 2; door.raycast = () => {}; kit.deco(door);
        const fl = kit.light(new THREE.PointLight(0xff8a3a, 40, 18, 2)); fl.position.set(x0 + 11.5, 2.0, lineZ);
        world.tick((dt, t) => { fl.intensity = 40 * (0.9 + Math.sin(t * 7.3) * 0.06 + Math.sin(t * 13.1) * 0.04); });
        // The roller table down the line and three roll stands with their motors.
        S(x1 - x0 - 12, 0.9, 1.7, (x0 + 10 + x1 - 2) / 2, 0, lineZ, steelDark, { draw: false });
        const rt = kit.part(steelDark), rl = kit.part(steel);
        rt.box(x1 - x0 - 12, 0.5, 1.9, (x0 + 10 + x1 - 2) / 2, 0.45, lineZ);
        for (let x = x0 + 10.5; x < x1 - 2.5; x += 0.8) rl.cyl(0.14, 0.14, 1.6, x, 0.88, lineZ, 8, Math.PI / 2);
        for (const sx of [x0 + 18, x0 + 25, x0 + 32]) {
          for (const s of [-1, 1]) S(1.1, 5.6, 0.9, sx, 0, lineZ + s * 1.5, steel);
          S(1.3, 0.8, 4.0, sx, 5.6, lineZ, steel);
          rl.cyl(0.55, 0.55, 2.4, sx, 1.6, lineZ, 14, Math.PI / 2).cyl(0.55, 0.55, 2.4, sx, 2.75, lineZ, 14, Math.PI / 2);
          kit.hitbox(1.2, 2.3, 2.15, sx, 1.0, lineZ, "metal", true);
          kit.part(steelDark).cyl(0.22, 0.22, 4, sx, 2.2, lineZ - 4, 10, Math.PI / 2);
          S(2.6, 2.4, 2.8, sx, 0, lineZ - 7.2, steelDark);
        }
        // Coils on saddles and plate stacks along the south side; the pulpit over the line.
        for (const cx of [56, 62, 68, 76, 82, 88]) for (const czz of [9.5, 14.5]) {
          if ((cx + czz) % 3 === 0) continue;
          const r = 0.85 + ((cx * 7 + czz) % 5) * 0.06;
          kit.part(steel).cyl(r, r, 1.5, cx, r + 0.15, czz, 18, 0, Math.PI / 2);
          kit.part(steelDark).cyl(0.3, 0.3, 1.52, cx, r + 0.15, czz, 10, 0, Math.PI / 2);
          kit.hitbox(1.5, r * 2 + 0.15, r * 1.8, cx, 0, czz, "metal", true);
        }
        for (const [px, pz, n] of [[59, 5.5, 3], [86, 5.5, 5], [72, 17, 2]]) S(5.5, 0.18 * n, 2.2, px, 0, pz, steelDark);
        const pul = { x0: 84, x1: 90, z0: -12, z1: -8, y: 3 };
        for (const [x, z] of [[pul.x0, pul.z0], [pul.x1, pul.z0], [pul.x0, pul.z1], [pul.x1, pul.z1]]) S(0.3, pul.y, 0.3, x, 0, z, steelDark);
        S(pul.x1 - pul.x0, 0.25, pul.z1 - pul.z0, (pul.x0 + pul.x1) / 2, pul.y - 0.25, (pul.z0 + pul.z1) / 2, steel);
        kit.walls({ x0: pul.x0, x1: pul.x1, z0: pul.z0, z1: pul.z1, y0: pul.y, y1: pul.y + 2.6, t: 0.12, m: steel, base: pul.y, openings: [{ side: "w", at: 2, w: 0.9, h: 2.1 }, { side: "s", at: 3, w: 5, h: 1.1, sill: 1.0 }] });
        S(pul.x1 - pul.x0 + 0.4, 0.15, pul.z1 - pul.z0 + 0.4, (pul.x0 + pul.x1) / 2, pul.y + 2.6, (pul.z0 + pul.z1) / 2, steelDark);
        glass.box(5, 1.1, 0.04, (pul.x0 + pul.x1) / 2, pul.y + 1.55, pul.z1 - 0.06);
        kit.shotBlocker(5, 1.1, 0.08, (pul.x0 + pul.x1) / 2, pul.y + 1.0, pul.z1 - 0.06);
        steelStair({ x: pul.x0 - 0.6, z: pul.z0 - 3.2 + 0.0, dir: "+z", w: 1.0, y0: 0, y1: pul.y, run: 0.3, rails: false });
        S(1.2, 0.25, 1.2, pul.x0 - 0.6, pul.y - 0.25, pul.z0 - 3.2 + 3.2 + 0.4, steel);
      }

      // ── The power house and its chimney ──────────────────────────────────────────────
      {
        const { x0, x1, z0, z1 } = POWER, eave = 11, cz = (z0 + z1) / 2;
        keepRect(x0, x1, z0, z1, 2);
        const tall = [];
        for (let at = 3.5; at < x1 - x0 - 2; at += 5) { tall.push({ side: "n", at, w: 2.0, h: 5.6, sill: 2.6 }); tall.push({ side: "s", at, w: 2.0, h: 5.6, sill: 2.6 }); }
        const holes = kit.walls({ x0, x1, z0, z1, y0: 0, y1: eave, t: 0.45, m: brick, trim: stone, openings: [...tall.filter((o) => !(o.side === "s" && Math.abs(o.at - 15) < 3)), { side: "w", at: cz - z0, w: 4, h: 5 }, { side: "e", at: 12, w: 1.6, h: 2.6 }, { side: "s", at: 15, w: 3, h: 4 }] });
        for (const h of holes) if (h[2] > 2) glass.box(h[1] - h[0], h[3] - h[2], 0.04, (h[0] + h[1]) / 2, (h[2] + h[3]) / 2, (h[4] + h[5]) / 2);
        for (const h of holes) if (h[2] > 2) kit.shotBlocker(h[1] - h[0], h[3] - h[2], 0.1, (h[0] + h[1]) / 2, h[2], (h[4] + h[5]) / 2);
        kit.roof({ x0, x1, z0, z1, y: eave, profile: [[0, 0], [9, 3.4]], m: roofSheet, gableM: brick, over: 0.5 });
        S(x1 - x0 - 0.9, 0.15, z1 - z0 - 0.9, (x0 + x1) / 2, 0, cz, concDark);
        // Two blowing engines: plinth, frame, the blowing tub and the steam cylinder, the flywheel turning slowly.
        for (const ex of [14, 27]) {
          S(6, 1.0, 7, ex, 0, cz, conc);
          for (const [dx, dz] of [[-2, -2.4], [2, -2.4], [-2, 2.4], [2, 2.4]]) S(0.5, 5.6, 0.5, ex + dx, 1.0, cz + dz, steelDark);
          S(4.8, 0.5, 5.6, ex, 6.6, cz, steelDark);
          kit.part(steel).cyl(1.5, 1.5, 2.4, ex, 4.5, cz, 20).cyl(1.1, 1.1, 1.6, ex, 8.0, cz, 16);
          kit.hitbox(3.0, 2.4, 3.0, ex, 3.3, cz, "metal", true);
          kit.hitbox(2.2, 1.7, 2.2, ex, 7.1, cz, "metal", true);
          const fw = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.22, 8, 28), steelDark); fw.position.set(ex - 3.4, 3.0, cz); fw.rotation.y = Math.PI / 2; fw.raycast = () => {}; kit.deco(fw);
          // Spokes in the wheel's own plane (its local xy: the torus lies in it), so they turn with it.
          for (let k = 0; k < 6; k++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.12, 4.4, 0.18), steelDark); sp.rotation.z = k / 6 * Math.PI; fw.add(sp); }
          kit.hitbox(0.6, 5.6, 5.2, ex - 3.4, 0.2, cz, "metal", true);
          world.tick((dt, t) => { fw.rotation.z = (t * 0.6) % TAU; });
        }
        // The gallery along the north wall, a stair up at the east end.
        S(x1 - x0 - 6.2, 0.25, 2.2, (x0 + x1) / 2 - 2.3, 4.25, z0 + 1.55, grate);          // ends where the stair comes up
        handrail(x0 + 1, z0 + 2.65, x1 - 5.4, z0 + 2.65, 4.5);
        steelStair({ x: x1 - 1.4, z: z0 + 1.55, dir: "-x", w: 1.4, y0: 0, y1: 4.5, run: 0.25, rails: false });
        handrail(x1 - 5.4, z0 + 2.3, x1 - 1.8, z0 + 2.3, 0.2);
        // The chimney beside it.
        const [hx, hz] = [42, 25];
        const chim = [[0.01, 0], [3.0, 0], [3.0, 2.5], [2.6, 2.8], [1.5, 52], [1.85, 52.4], [1.85, 53.2], [1.3, 53.4], [1.3, 53]];
        kit.lathe(chim, brick, hx, G(hx, hz) - 0.4, hz, 24);
        kit.latheCollider(chim, hx, G(hx, hz) - 0.4, hz, { row: 0.6, surface: "concrete" });
        const smoke = new THREE.Group(); smoke.position.y = 53; kit.deco(smoke);
        N.steam(smoke, world, { x: hx, z: hz, height: 36, size: 4, opacity: 0.22, count: 12, color: 0x757070, riseRate: 0.05, spread: 8 });
        keepRect(hx - 4, hx + 4, hz - 4, hz + 4, 1);
      }

      // ── The cooling tower ────────────────────────────────────────────────────────────
      {
        const { x, z, r } = TOWER, ys = 5.2, rAt = (y) => 10.2 * Math.sqrt(1 + ((y - 31) / 22.4) ** 2);
        const prof = [];
        for (let y = ys; y <= 41.01; y += 1.2) prof.push([rAt(y), y]);
        kit.lathe(prof.map(([rr, y]) => [rr, y]), towerShell, x, 0, z, 64);
        kit.lathe([[rAt(ys) - 0.3, ys], [rAt(ys) + 0.4, ys], [rAt(ys) + 0.4, ys + 0.8], [rAt(ys) - 0.3, ys + 0.8], [rAt(ys) - 0.3, ys]], tower, x, 0, z, 64);
        ringBoxes(x, z, ys, rAt(ys) + 0.05, 0.8, 0.75, 44, "concrete");                 // the curb ring the shell stands on
        for (let y = ys + 0.8; y < 41; y += 3.2) ringBoxes(x, z, y, rAt(y + 1.6) + 0.1, 3.2, 0.6, 44, "concrete");
        // The legs: pairs leaning into a V, open between.
        const legs = kit.part(tower), n = 32;
        for (let k = 0; k < n; k++) {
          // Half a pitch round, so the basin steps on the four axes come out between two legs, not into one.
          const a = (k + 0.5) / n * TAU, fx = x + Math.cos(a) * (r + 0.4), fz = z + Math.sin(a) * (r + 0.4);
          for (const s of [-1, 1]) { const b = a + s * 0.055; legs.beam([fx, G(fx, fz) - 0.3, fz], [x + Math.cos(b) * rAt(ys), ys + 0.1, z + Math.sin(b) * rAt(ys)], 0.42); }
          kit.hitbox(0.9, ys + 0.2, 0.9, fx, 0, fz, "concrete", true);
        }
        // The basin's curb and steps down into it; inside, the riser and its arms, collapsed packing, puddles.
        kit.lathe([[r - 0.7, -1.3], [r - 0.2, -1.3], [r - 0.2, 0.3], [r - 0.7, 0.3], [r - 0.7, -1.3]], tower, x, 0, z, 64);
        ringBoxes(x, z, -1.3, r - 0.45, 1.6, 0.5, 52, "concrete");
        for (const a of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
          const ca = Math.cos(a), sa = Math.sin(a), dir = Math.abs(ca) > 0.5 ? (ca > 0 ? "+x" : "-x") : (sa > 0 ? "+z" : "-z");
          kit.stair({ x: x + ca * (r - 0.75 - 5 * 0.3), z: z + sa * (r - 0.75 - 5 * 0.3), dir, w: 1.6, y0: -1.2, y1: 0.3, run: 0.3, m: tower });
        }
        S(2.4, 9.5, 2.4, x, -1.2, z, tower);
        for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI; kit.part(steelDark).cyl(0.25, 0.25, 2 * (r - 2), x, 8.6, z, 8, 0, Math.PI / 2, a); }
        kit.hitbox(2.6, 0.6, 2.6, x, 8.3, z, "metal", true);                         // where the arms meet over the riser
        for (let i = 0; i < 9; i++) {
          const a = rnd() * TAU, rr = 4 + rnd() * 8, px = x + Math.cos(a) * rr, pz = z + Math.sin(a) * rr, hh = 0.8 + rnd() * 1.6;
          S(1.8 + rnd() * 2, hh, 1.2 + rnd() * 1.6, px, -1.2, pz, timber, { ry: rnd() * 0.3 });
        }
        const puddle = puddleMaterial(THREE, 0x15181a, 0.88);
        for (let i = 0; i < 6; i++) {
          const a = rnd() * TAU, rr = 2 + rnd() * 10, p = new THREE.Mesh(new THREE.CircleGeometry(1.3 * (1.4 + rnd() * 2.4), 24), puddle);
          p.rotation.x = -Math.PI / 2; p.scale.set(1, 0.6 + rnd() * 0.5, 1); p.position.set(x + Math.cos(a) * rr, -1.17, z + Math.sin(a) * rr); p.raycast = () => {}; p.receiveShadow = true; kit.deco(p);
        }
        keepRect(x - r - 1, x + r + 1, z - r - 1, z + r + 1, 1);
      }

      // ── The gasholder ────────────────────────────────────────────────────────────────
      {
        const { x, z, r } = HOLDER, top = 27, n = 16;
        const bell = [[r + 0.6, -0.4], [r + 0.6, 2.0], [r - 0.1, 2.0], [r - 0.1, 2.2], [r - 0.3, 2.2], [r - 0.3, 7.4], [r - 0.8, 8.2], [r * 0.6, 9.0], [0.01, 9.4]];
        kit.lathe(bell, shell, x, 0, z, 64);
        kit.latheCollider(bell, x, 0, z, { row: 0.8, tol: 0.15 });
        const fr = kit.part(steelDark), R = r + 1.6;
        const colAt = (k) => [x + Math.cos(k / n * TAU) * R, z + Math.sin(k / n * TAU) * R];
        for (let k = 0; k < n; k++) {
          const [cx, cz] = colAt(k), [nx, nz] = colAt(k + 1);
          S(0.7, top, 0.7, cx, G(cx, cz) - 0.3, cz, steelDark);
          // The lowest tie and its bracing start over head height, so walking between the columns is clear.
          for (const y of [2.4, 9.5, 18.5, top - 0.4]) fr.beam([cx, y, cz], [nx, y, nz], 0.4);
          for (const [ya, yb] of [[2.4, 9.5], [9.5, 18.5], [18.5, top - 0.4]]) fr.beam([cx, ya, cz], [nx, yb, nz], 0.14).beam([nx, ya, nz], [cx, yb, cz], 0.14);
        }
        keepRect(x - R - 1, x + R + 1, z - R - 1, z + R + 1, 1);
      }

      // ── The offices ──────────────────────────────────────────────────────────────────
      {
        const { x0, x1, z0, z1 } = OFFICE, fh = 3.6, t = 0.35;
        keepRect(x0, x1, z0, z1, 2);
        const core = { x0: x0 + t, x1: x0 + t + 4.64, z0: z0 + 2.6, z1: z0 + 2.6 + 2.8 };   // stair core: flights along x
        const win = (side, at) => ({ side, at, w: 1.3, h: 1.6, sill: 0.95 });
        for (let s = 0; s < 3; s++) {
          const y0 = s * fh, ops = [];
          for (let at = 7.5; at < x1 - x0 - 1; at += 3) { ops.push(win("n", at)); ops.push(win("s", at)); }
          ops.push(win("w", 9.5), win("e", 3.5), win("e", 10.5));
          if (s === 0) ops.push({ side: "e", at: 7, w: 1.8, h: 2.4 }, { side: "w", at: 4.5, w: 1.1, h: 2.2 });
          const holes = kit.walls({ x0, x1, z0, z1, y0, y1: y0 + fh, t, m: brickPale, trim: stone, base: s === 0 ? null : y0, openings: ops });
          for (const h of holes) if (h[2] > y0 + 0.5) { const alongX = h[5] - h[4] < 1; glass.box(alongX ? h[1] - h[0] : 0.04, h[3] - h[2], alongX ? 0.04 : h[5] - h[4], (h[0] + h[1]) / 2, (h[2] + h[3]) / 2, (h[4] + h[5]) / 2); kit.shotBlocker(alongX ? h[1] - h[0] : 0.1, h[3] - h[2], alongX ? 0.1 : h[5] - h[4], (h[0] + h[1]) / 2, h[2], (h[4] + h[5]) / 2); }
          // The floor slab above this storey, with the stair core open over the flights.
          const slabHole = [[core.x0 + 1.3, core.x1 + 0.1, y0 + fh - 0.5, y0 + fh + 0.1, core.z0 - 0.1, core.z1 + 0.1]];
          kit.block(x0 + t, x1 - t, y0 + fh - 0.3, y0 + fh, z0 + t, z1 - t, conc, slabHole);
          // The corridor along the north, rooms on the south with doorways.
          kit.block(core.x1 + 0.2, x1 - t, y0, y0 + fh - 0.3, z0 + 2.6, z0 + 2.75, brickPale, [6, 12, 18].map((u) => [x0 + u - 0.5, x0 + u + 0.5, y0, y0 + 2.1, z0 + 2.5, z0 + 2.9]));
          for (const u of [9, 15]) kit.block(x0 + u, x0 + u + 0.15, y0, y0 + fh - 0.3, z0 + 2.75, z1 - t, brickPale);
          // Desks and cabinets.
          for (const u of [6, 12, 18]) { S(1.6, 0.76, 0.8, x0 + u, y0, z0 + 6.5 + (s % 2), timber); S(0.5, 1.4, 0.6, x0 + u + 1.8, y0, z1 - t - 0.35, steel); }
        }
        S(x1 - x0 - 2 * t, 0.15, z1 - z0 - 2 * t, (x0 + x1) / 2, 0, (z0 + z1) / 2, conc);
        // The stair core: walls to the corridor with a door on every floor, flights to the roof.
        switchback({ x0: core.x0, x1: core.x1, z0: core.z0, z1: core.z1, y0: 0, flights: 6, rise: 1.8, treads: 6, m: conc, land: 1.3 });
        kit.block(core.x0, core.x1, 0, 3 * fh + 2.6, core.z1, core.z1 + 0.15, brickPale, [0, 1, 2, 3].map((s) => [core.x0 + 0.1, core.x0 + 1.2, s * fh, s * fh + 2.1, core.z1 - 0.1, core.z1 + 0.3]));
        kit.block(core.x1, core.x1 + 0.15, 0, 3 * fh + 2.6, core.z0 - 0.15, core.z1 + 0.15, brickPale);
        kit.block(core.x0, core.x1 + 0.15, 0, 3 * fh + 2.6, core.z0 - 0.15, core.z0, brickPale);
        // The roof: parapet, the stair housing, a water tank on legs.
        const ry = 3 * fh;
        for (const [a0, a1, b0, b1] of [[x0, x1, z0, z0 + 0.3], [x0, x1, z1 - 0.3, z1], [x0, x0 + 0.3, z0, z1], [x1 - 0.3, x1, z0, z1]]) kit.block(a0, a1, ry, ry + 1.0, b0, b1, brickPale);
        S(core.x1 - core.x0 + 0.3, 0.2, core.z1 - core.z0 + 0.45, (core.x0 + core.x1) / 2, ry + 2.6, (core.z0 + core.z1) / 2, concDark);
        kit.block(core.x0 - 0.0, core.x0 + 0.15, ry, ry + 2.6, core.z0, core.z1, brickPale);
        for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) S(0.25, 2.4, 0.25, x1 - 4 + dx * 1.2, ry, z1 - 4 + dz * 1.2, steelDark);
        kit.part(rusty).cyl(1.8, 1.8, 2.4, x1 - 4, ry + 3.6, z1 - 4, 18);
        kit.hitbox(3.4, 2.4, 3.4, x1 - 4, ry + 2.4, z1 - 4, "metal", true);
        const sign = textSign("CINDERWORKS", 8, 1.2, { fg: "#efe6d2", bg: "#3a2a22", border: "#a08a64", font: "bold 64px serif" });
        sign.position.set(x1 + 0.06, ry - 0.9, (z0 + z1) / 2); sign.rotation.y = Math.PI / 2; kit.deco(sign);
      }

      // ── The canal ────────────────────────────────────────────────────────────────────
      {
        const q = CANAL.quay, X = EXT - 2;
        kit.block(-X, X, CANAL.bed - 0.4, 0, q - 1.2, q + 1.0, brickDark);
        kit.block(-X, X, 0, 0.22, q - 0.4, q + 1.0, stone);
        for (let x = -96; x <= 96; x += 16) {
          if (Math.abs(x - 40) < 14) continue;
          kit.part(steelDark).cyl(0.2, 0.26, 0.7, x, 0.57, q + 0.5, 10).cyl(0.3, 0.3, 0.12, x, 0.95, q + 0.5, 10);
          kit.hitbox(0.5, 0.8, 0.5, x, 0.2, q + 0.5, "metal", true);
          kit.part(steelDark).box(0.05, 4.2, 0.05, x + 4, -2.0, q + 1.06).box(0.05, 4.2, 0.05, x + 4.5, -2.0, q + 1.06);
          for (let y = -4; y < 0; y += 0.3) kit.part(steelDark).box(0.5, 0.04, 0.04, x + 4.25, y, q + 1.07);
          // The ladder works: a climbing zone in front of the rungs, from the bed to a little above the quay.
          world.zone({ kind: "ladder", x: x + 4.25, z: q + 1.6, w: 1.0, d: 1.2, y0: CANAL.bed, h: 4.9 });
        }
        for (const sx of [-40, 22]) kit.stair({ x: sx, z: q + 1.75, dir: "-x", w: 1.4, y0: CANAL.bed, y1: 0.22, run: 0.34, m: stone });
        // The water: still, brown-green, a little scum at the edges.
        const light = { sunDir: [-92, 36, 26], sunColor: 0xffc68c, sunIntensity: 6.6, sky: 0x6e7f99, horizon: 0xe8c09a };
        const path = []; for (let x = -420; x <= 420; x += 6) path.push([x, (q + CANAL.far) / 2 + 1]);
        const water = createWaterBody(THREE, field, { level: CANAL.water, exitRise: 3.85, path, width: CANAL.far - q + 4, tint: 0x4c5538, deep: 0x1c2218, clarity: 0.6, flow: 0.08, foam: 0.25 });
        water.setLight({ ...light, light: 0.5 });
        kit.deco(water.group);
        host.waterMirror?.(water);

        // The footbridge to the towpath: a lattice girder each side, the deck between.
        const fx = -8, fz0 = q - 0.6, fz1 = CANAL.far + 4.5, fy = 0.3;
        S(2.4, 0.3, fz1 - fz0, fx, fy - 0.3, (fz0 + fz1) / 2, timber);
        const fb = kit.part(steelDark);
        for (const s of [-1, 1]) {
          const sx = fx + s * 1.3;
          fb.box(0.25, 0.3, fz1 - fz0, sx, fy + 0.0, (fz0 + fz1) / 2).box(0.2, 0.2, fz1 - fz0, sx, fy + 1.5, (fz0 + fz1) / 2);
          const bays = Math.max(1, Math.round((fz1 - fz0) / 1.6)), bay = (fz1 - fz0) / bays;
          for (let k = 0; k < bays; k++) { const zz = fz0 + k * bay; fb.beam([sx, fy, zz], [sx, fy + 1.5, zz + bay], 0.1).box(0.12, 1.5, 0.12, sx, fy + 0.75, zz); }
          fb.box(0.12, 1.5, 0.12, sx, fy + 0.75, fz1);
          kit.hitbox(0.25, 1.6, fz1 - fz0, sx, fy, (fz0 + fz1) / 2, "metal", false);
        }
        for (const zz of [q + 4, CANAL.far - 4]) { S(1.2, -CANAL.bed + fy - 0.3, 1.2, fx, CANAL.bed - 0.3, zz, conc); }
        // The barge: aground on the bed, deck a step down from the quay, a gangplank over.
        const bx0 = 27, bx1 = 53, bz0 = q + 6.5, bz1 = q + 12.5, deck = -1.6, bzc = (bz0 + bz1) / 2;
        // The hull is lofted, not boxed: a pointed, raked bow, a rounded bilge over a flat run along the bed, the
        // gunwale sweeping up toward the bow, a tapered stern, and thin bulwarks standing on the deck edge (with a gap
        // where the gangplank lands). Stations run bow (x = bx0) to stern (x = bx1); each is a section of the hull.
        {
          const NS = 56, M = 14, L = bx1 - bx0, hw = (bz1 - bz0) / 2, TH = 0.08, ROW = 2 * M + 1;
          const widthAt = (u) => {
            let w = hw * Math.pow(Math.sin(Math.min(1, u / 0.27) * Math.PI / 2), 0.85);
            if (u > 0.9) w *= 1 - 0.22 * Math.pow((u - 0.9) / 0.1, 2);
            return w;
          };
          const keelAt = (u) => CANAL.bed + 0.12 + 1.9 * Math.pow(Math.max(0, 1 - u / 0.24), 2.2);   // the forefoot lifts
          const rimAt = (u) => 0.55 + 0.6 * Math.pow(Math.max(0, 1 - u / 0.3), 2);                    // the sheer rises to the bow
          const xAt = (i) => bx0 + L * i / NS;
          const planarUv = (geo) => {
            geo.computeVertexNormals();
            const P = geo.attributes.position, N = geo.attributes.normal, uv = new Float32Array(P.count * 2), tile = rusty.userData.tile || 3;
            for (let i = 0; i < P.count; i++) {
              const ax = Math.abs(N.getX(i)), ay = Math.abs(N.getY(i)), az = Math.abs(N.getZ(i));
              if (ay >= ax && ay >= az) { uv[i * 2] = P.getX(i) / tile; uv[i * 2 + 1] = P.getZ(i) / tile; }
              else if (ax >= az) { uv[i * 2] = P.getZ(i) / tile; uv[i * 2 + 1] = P.getY(i) / tile; }
              else { uv[i * 2] = P.getX(i) / tile; uv[i * 2 + 1] = P.getY(i) / tile; }
            }
            geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
            return geo;
          };
          // The shell: one smooth, indexed surface from the port deck edge down round the keel to the starboard edge.
          const sp = [], si = [];
          for (let i = 0; i <= NS; i++) {
            const u = i / NS, w = widthAt(u), kl = keelAt(u);
            for (let j = 0; j <= 2 * M; j++) {
              const al = (j / (2 * M) - 0.5) * Math.PI;
              sp.push(xAt(i), kl + (deck - kl) * (1 - Math.cos(al)), bzc + w * Math.sign(al) * Math.pow(Math.abs(Math.sin(al)), 0.55));
            }
          }
          for (let i = 0; i < NS; i++) for (let j = 0; j < 2 * M; j++) {
            const a = i * ROW + j, b = a + 1, c = a + ROW, d = c + 1;
            for (const t of [[a, c, b], [b, c, d]]) {
              const [p0, p1, p2] = t.map((k) => [sp[k * 3], sp[k * 3 + 1], sp[k * 3 + 2]]);
              const nx = (p1[1] - p0[1]) * (p2[2] - p0[2]) - (p1[2] - p0[2]) * (p2[1] - p0[1]);
              const ny = (p1[2] - p0[2]) * (p2[0] - p0[0]) - (p1[0] - p0[0]) * (p2[2] - p0[2]);
              const nz = (p1[0] - p0[0]) * (p2[1] - p0[1]) - (p1[1] - p0[1]) * (p2[0] - p0[0]);
              // Wind every triangle outward from the middle of the hull.
              const cx = (p0[0] + p1[0] + p2[0]) / 3 - (bx0 + L / 2), cy = (p0[1] + p1[1] + p2[1]) / 3 - (deck + CANAL.bed) / 2, cz = (p0[2] + p1[2] + p2[2]) / 3 - bzc;
              si.push(...(nx * cx + ny * cy + nz * cz >= 0 ? t : [t[0], t[2], t[1]]));
            }
          }
          const shell = new THREE.BufferGeometry();
          shell.setAttribute("position", new THREE.BufferAttribute(new Float32Array(sp), 3));
          shell.setIndex(si);
          planarUv(shell);
          // Flat parts: the deck, the transom closing the stern, and the bulwarks (outer wall, inner wall, capping).
          const fp = [];
          const quad = (a, b, c, d, out) => {
            for (const t of [[a, b, c], [a, c, d]]) {
              const e1 = [t[1][0] - t[0][0], t[1][1] - t[0][1], t[1][2] - t[0][2]], e2 = [t[2][0] - t[0][0], t[2][1] - t[0][1], t[2][2] - t[0][2]];
              const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
              const flip = n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0;
              for (const v of (flip ? [t[0], t[2], t[1]] : t)) fp.push(...v);
            }
          };
          for (let i = 0; i < NS; i++) {
            const u0 = i / NS, u1 = (i + 1) / NS, w0 = widthAt(u0), w1 = widthAt(u1), xa = xAt(i), xb = xAt(i + 1);
            quad([xa, deck, bzc - w0], [xa, deck, bzc + w0], [xb, deck, bzc + w1], [xb, deck, bzc - w1], [0, 1, 0]);
            for (const sg of [-1, 1]) {
              if (sg < 0 && xb > 32.8 && xa < 35.2) continue;        // the gangplank lands here
              const h0 = rimAt(u0), h1 = rimAt(u1);
              const zo0 = bzc + sg * w0, zo1 = bzc + sg * w1, zi0 = bzc + sg * Math.max(0, w0 - TH), zi1 = bzc + sg * Math.max(0, w1 - TH);
              quad([xa, deck, zo0], [xa, deck + h0, zo0], [xb, deck + h1, zo1], [xb, deck, zo1], [0, 0, sg]);
              quad([xa, deck, zi0], [xa, deck + h0, zi0], [xb, deck + h1, zi1], [xb, deck, zi1], [0, 0, -sg]);
              quad([xa, deck + h0, zo0], [xa, deck + h0, zi0], [xb, deck + h1, zi1], [xb, deck + h1, zo1], [0, 1, 0]);
            }
          }
          {   // The transom: the last station's outline closed with a fan.
            const k = NS * ROW, mid = [xAt(NS), (deck + keelAt(1)) / 2, bzc];
            for (let j = 0; j < 2 * M; j++) {
              const a = [sp[(k + j) * 3], sp[(k + j) * 3 + 1], sp[(k + j) * 3 + 2]], b = [sp[(k + j + 1) * 3], sp[(k + j + 1) * 3 + 1], sp[(k + j + 1) * 3 + 2]];
              quad(mid, a, b, b, [1, 0, 0]);
            }
            const a = [sp[k * 3], sp[k * 3 + 1], sp[k * 3 + 2]], b = [sp[(k + 2 * M) * 3], sp[(k + 2 * M) * 3 + 1], sp[(k + 2 * M) * 3 + 2]];
            quad(mid, b, a, a, [1, 0, 0]);
          }
          const flat = new THREE.BufferGeometry();
          flat.setAttribute("position", new THREE.BufferAttribute(new Float32Array(fp), 3));
          planarUv(flat);
          kit.part(rusty).parts.push(shell, flat);
          // The hull collides from its own drawn surface: the shell down to the bed, the deck, the bulwarks.
          kit.autoCollide([shell, flat], { cell: 0.5, surface: "metal", tol: 0.2 });
          // The coal in the hold: lumpy heaps, not a block.
          const heaps = [];
          for (const [cx, rx, rz, h, oz] of [[bx0 + 8.4, 2.5, 2.1, 1.0, 0.2], [bx0 + 11.6, 2.8, 2.3, 1.35, -0.25], [bx0 + 14.9, 2.6, 2.2, 1.15, 0.3], [bx0 + 17.7, 2.1, 1.9, 0.85, -0.15]]) {
            const g = new THREE.SphereGeometry(1, 28, 14);
            const P = g.attributes.position;
            for (let i = 0; i < P.count; i++) {
              const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
              const lump = 1 + 0.09 * Math.sin(x * 5.3 + z * 2.1 + cx) + 0.07 * Math.sin(z * 6.7 - x * 3.4 + 1.3) + 0.04 * Math.sin(y * 9 + x * 4);
              P.setXYZ(i, x * rx * lump, y * h * lump, z * rz * lump);
            }
            g.translate(cx, deck + 0.02, bzc + oz);
            planarUv(g);
            heaps.push(g);
          }
          kit.part(coal).parts.push(...heaps);
          kit.autoCollide(heaps, { cell: 0.4, surface: "gravel", tol: 0.2 });
          // Bollards on the bulwark and a funnel behind the wheelhouse: round things on a round-bottomed boat.
          for (const [bx, sg] of [[bx0 + 4.2, -1], [bx0 + 4.2, 1], [bx1 - 5.5, 1], [bx1 - 5.5, -1]]) {
            const w = widthAt((bx - bx0) / L) - 0.25;
            kit.part(steelDark).cyl(0.11, 0.14, 0.34, bx, deck + 0.17, bzc + sg * w, 12).cyl(0.17, 0.17, 0.06, bx, deck + 0.37, bzc + sg * w, 12);
          }
        }
        // Coal in the open hold, the wheelhouse aft.
        kit.walls({ x0: bx1 - 3.6, x1: bx1 - 0.4, z0: bz0 + 1.2, z1: bz1 - 1.2, y0: deck, y1: deck + 2.4, t: 0.12, m: timber, base: deck, openings: [{ side: "w", at: 1.8, w: 0.9, h: 2.0 }, { side: "n", at: 1.6, w: 1.6, h: 0.8, sill: 1.1 }, { side: "s", at: 1.6, w: 1.6, h: 0.8, sill: 1.1 }] });
        S(3.6, 0.15, 3.8, bx1 - 2.0, deck + 2.4, bzc, steelDark);
        kit.slope({ x0: 33, x1: 35, z0: q + 1.05, z1: bz0 + 0.3, yLow: deck, yHigh: 0.22, dir: "-z", m: timber });
        kit.part(timber).box(1.9, 0.08, bz0 + 0.3 - q - 1.05, 34, (deck + 0.22) / 2, (q + 1.05 + bz0 + 0.3) / 2, 0, 0, Math.atan2(0.22 - deck, bz0 + 0.3 - q - 1.05));
        keepRect(bx0, bx1, bz0, bz1, 0);
      }

      // ── The works boundary ───────────────────────────────────────────────────────────
      // A brick wall on three sides, with shut plate gates where the roads and the lines go out, carried over the
      // canal on three arches with stop screens under them; an iron palisade behind the towpath. Everything stands
      // outward of the line BOUND, which is the map's edge (`bounds`): the collision there is this wall.
      {
        const B = BOUND, T = 0.36, HGT = 2.7, PIER = 4.6;
        const wallB = kit.part(brickDark), cope = kit.part(stone), plate = kit.part(rusty), iron = kit.part(steelDark);
        const along = (axis, c, u0, u1) => {
          let lo = Infinity, sum = 0, n = 0;
          for (let u = u0; u <= u1 + 1e-6; u += 0.5) { const g = axis === "x" ? G(u, c) : G(c, u); lo = Math.min(lo, g); sum += g; n++; }
          return [lo, sum / n];
        };
        // A box `len` along the line at u, from offset o0 to o1 outward of it, between heights y0 and y1.
        const put = (b, axis, c, s, u, len, y0, y1, o0, o1) => {
          const d = o1 - o0, oc = c + s * (o0 + o1) / 2;
          if (axis === "x") b.box(len, y1 - y0, d, u, (y0 + y1) / 2, oc); else b.box(d, y1 - y0, len, oc, (y0 + y1) / 2, u);
        };
        /** A run of wall along `axis` on the line c (outward sign s) from u0 to u1, with gates [centre, width, rail]. */
        const run = (axis, c, s, u0, u1, gates = [], skip = []) => {
          const cuts = [...gates.map(([uc, w]) => [uc - w / 2 - 0.9, uc + w / 2 + 0.9]), ...skip].sort((p, q) => p[0] - q[0]);
          const segs = [];
          let u = u0;
          for (const [a, b] of cuts) { if (a > u + 0.4) segs.push([u, a]); u = Math.max(u, b); }
          if (u1 > u + 0.4) segs.push([u, u1]);
          for (const [a, b] of segs) {
            const n = Math.max(1, Math.ceil((b - a) / PIER)), step = (b - a) / n, tops = [];
            for (let i = 0; i < n; i++) {
              const pa = a + i * step, [lo, mean] = along(axis, c, pa, pa + step);
              const top = Math.round((mean + HGT) / 0.15) * 0.15;
              put(wallB, axis, c, s, pa + step / 2, step, lo - 0.6, top, 0, T);
              put(cope, axis, c, s, pa + step / 2, step + 0.02, top, top + 0.12, 0, T + 0.1);
              tops.push(top);
            }
            for (let i = 0; i <= n; i++) {
              const pu = a + i * step, t = Math.max(tops[Math.max(0, i - 1)], tops[Math.min(n - 1, i)]) + 0.3, [lo] = along(axis, c, pu - 0.35, pu + 0.35);
              put(wallB, axis, c, s, pu, 0.62, lo - 0.6, t, 0, T + 0.3);
              put(cope, axis, c, s, pu, 0.76, t, t + 0.14, 0, T + 0.4);
            }
          }
          for (const [uc, w, rail] of gates) {
            const [lo, mean] = along(axis, c, uc - w / 2, uc + w / 2), t = Math.round((mean + HGT + 0.5) / 0.15) * 0.15;
            for (const e of [-1, 1]) {
              const pu = uc + e * (w / 2 + 0.45), [plo] = along(axis, c, pu - 0.45, pu + 0.45);
              put(wallB, axis, c, s, pu, 0.9, plo - 0.6, t, 0, 0.9);
              put(cope, axis, c, s, pu, 1.0, t, t + 0.16, 0, 1.0);
              put(cope, axis, c, s, pu, 0.5, t + 0.16, t + 0.5, 0.25, 0.75);
            }
            // Two leaves of plate in a frame, shut, standing just outward of the line; on a line the gate clears the rails.
            const g0 = lo + (rail ? 0.32 : 0.06), g1 = mean + HGT - 0.05, leaf = w / 2 - 0.04;
            for (const e of [-1, 1]) {
              const lu = uc + e * w / 4;
              put(plate, axis, c, s, lu, leaf, g0 + 0.05, g1 - 0.05, 0.05, 0.09);
              for (const y of [g0, (g0 + g1) / 2, g1 - 0.12]) put(iron, axis, c, s, lu, leaf, y, y + 0.12, 0.01, 0.13);
              for (const k of [-0.5, 0.5]) put(iron, axis, c, s, lu + k * (leaf - 0.1), 0.1, g0, g1, 0.01, 0.13);
            }
          }
        };
        const span = 0.62 + 0.02;   // pier depth past the wall, so runs meeting at a corner close it
        run("x", -B, -1, -B - span, B + span);                                                     // north
        const west = [[14, 7.2], [58, 7.2], [SIDING_Z, 4.6, true], [MAIN_Z, 4.6, true]];
        run("z", -B, -1, -B, B, west, [[STOCK.z0 - 0.2, STOCK.z1 + 0.2], [CANAL.quay - 1, CANAL.far + 3.2]]);   // west
        run("z", B, 1, -B, B, [[14, 7.2], [MAIN_Z, 4.6, true]], [[CANAL.quay - 1, CANAL.far + 3.2]]);         // east
        // Over the canal: a wall on three arches, a stop screen of bars in each.
        const za = CANAL.quay - 1, zb = CANAL.far + 3.2, top = 2.95, bed = CANAL.bed - 0.6, spring = -1.0, rise = 1.9;
        const arches = [[CANAL.quay + 1.2, CANAL.quay + 8.0], [CANAL.quay + 9.2, CANAL.quay + 16.0], [CANAL.quay + 17.2, CANAL.far - 0.2]];
        const shape = new THREE.Shape();
        shape.moveTo(za, bed); shape.lineTo(zb, bed); shape.lineTo(zb, top); shape.lineTo(za, top); shape.lineTo(za, bed);
        for (const [a, b] of arches) {
          const hole = new THREE.Path();
          hole.moveTo(a, bed + 0.3); hole.lineTo(a, spring);
          hole.absellipse((a + b) / 2, spring, (b - a) / 2, rise, Math.PI, 0, true);
          hole.lineTo(b, bed + 0.3); hole.lineTo(a, bed + 0.3);
          shape.holes.push(hole);
        }
        const deep = 0.62, tile = brickDark.userData.tile || 1.8;
        for (const s of [-1, 1]) {
          const g = new THREE.ExtrudeGeometry(shape, { depth: deep, bevelEnabled: false, curveSegments: 18 });
          const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / tile, uv.getY(i) / tile);
          // shape x → world z, shape y → y, depth → outward from the line
          const M = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-1, 0, 0));
          M.setPosition(s > 0 ? B + deep : -B, 0, 0);
          g.applyMatrix4(M);                      // east: x from B to B + deep; west: from -B to -B - deep
          kit.part(brickDark).parts.push(g);
          put(cope, "z", s * B, s, (za + zb) / 2, zb - za, top, top + 0.12, 0, deep + 0.1);
          for (const [a, b] of arches) {
            for (let z = a + 0.12; z < b - 0.05; z += 0.16) {
              const u = (z - (a + b) / 2) / ((b - a) / 2), yTop = spring + rise * Math.sqrt(Math.max(0, 1 - u * u)) - 0.05;
              put(iron, "z", s * B, s, z, 0.05, bed + 0.3, yTop, 0.27, 0.33);
            }
            for (const y of [CANAL.water - 0.6, CANAL.water + 0.5, spring + 0.4]) put(iron, "z", s * B, s, (a + b) / 2, b - a, y, y + 0.1, 0.25, 0.35);
          }
        }
        // Behind the towpath: an iron palisade between brick piers.
        {
          const c = B, n = Math.ceil((2 * B + 2 * span) / 9), step = (2 * B + 2 * span) / n;
          for (let i = 0; i <= n; i++) {
            const pu = -B - span + i * step, [lo, mean] = along("x", c, pu - 0.4, pu + 0.4);
            put(wallB, "x", c, 1, pu, 0.7, lo - 0.6, mean + 2.9, 0, 0.7);
            put(cope, "x", c, 1, pu, 0.84, mean + 2.9, mean + 3.04, 0, 0.84);
            if (i === n) break;
            const pa = pu + 0.35, pb = pu + step - 0.35;
            for (let x = pa + 0.08; x < pb; x += 0.15) {
              const g = G(x, c);
              iron.box(0.04, 2.55, 0.04, x, g + 1.2, c + 0.06);
              iron.box(0.06, 0.06, 0.06, x, g + 2.5, c + 0.06, 0, Math.PI / 4, 0);
            }
            for (const y of [0.12, 2.2]) { const ga = G(pa, c), gb = G(pb, c); iron.beam([pa, ga + y, c + 0.06], [pb, gb + y, c + 0.06], 0.06); }
          }
        }
      }

      // ── Lamps along the roads, puddles, dressing ─────────────────────────────────────
      for (let x = -92; x <= 92; x += 24) if (Math.abs(x - 44) > 4) lampPost(x, 17.4, -Math.PI / 2);
      for (let x = -84; x <= 36; x += 30) lampPost(x, 55, Math.PI / 2);
      for (const z of [-4, -14]) lampPost(40.4, z, 0);
      kit.deco(lamps.mesh(steelDark, { shadow: true }));
      for (const [x, y, z] of lampHeads) {
        const h = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.16, 0.32), lampGlow); h.position.set(x, y, z); h.raycast = () => {}; kit.deco(h);
        kit.deco(sprite(0xffa850, 2.6, x, y - 0.2, z, 0.55, true));
      }
      {
        const puddle = puddleMaterial(THREE, 0x1b1d1f, 0.85);
        let n = 0;
        for (let i = 0; i < 400 && n < 26; i++) {
          const x = (rnd() - 0.5) * 2 * (H - 6), z = (rnd() - 0.5) * 2 * (H - 6);
          if (field.slopeAt(x, z) > 0.04 || trackDist(x, z) < 3 || roadDist(x, z) > 4 || keep.some(([kx, kz, hx, hz]) => Math.abs(x - kx) < hx && Math.abs(z - kz) < hz)) continue;
          const p = new THREE.Mesh(new THREE.CircleGeometry(1.3 * (0.8 + rnd() * 1.8), 24), puddle);
          p.rotation.x = -Math.PI / 2; p.rotation.z = rnd() * TAU; p.scale.set(1, 0.5 + rnd() * 0.5, 1); p.position.set(x, G(x, z) + 0.025, z); p.raycast = () => {}; p.receiveShadow = true; kit.deco(p);
          n++;
        }
      }
      // Drums, pallets and spare moulds about the yard: cover in the open.
      for (const [x, z, k] of [[-24, 9, 0], [-22.6, 9.8, 0], [-36, 7, 1], [6, 20, 1], [8.5, 21, 0], [-48, 22, 2], [40, -26, 2], [-6, -28, 1], [-34, -46, 2], [12, -16, 0], [60, 26, 1], [-74, 50, 2], [-20, 50, 0], [-18.6, 50.6, 0]]) {
        const y = G(x, z);
        if (k === 0) { kit.part(rusty).cyl(0.3, 0.3, 0.9, x, y + 0.45, z, 12); kit.hitbox(0.6, 0.9, 0.6, x, y, z, "metal", true); }
        else if (k === 1) { S(1.2, 0.14, 1.0, x, y, z, timber); S(1.1, 0.9, 0.95, x, y + 0.14, z, steelDark); }
        else { S(2.4, 1.1, 1.4, x, y, z, steelDark); kit.part(steel).box(2.0, 0.08, 1.0, x, y + 1.13, z); }
      }

      // ── Rocks and plants ─────────────────────────────────────────────────────────────
      const keepIdx = kit.rectIndex(keep, 8);
      const blocked = (x, z, m = 0) => keepIdx.hit(x, z, m);
      const hillRock = kit.rockMaterial({ kind: "rock", opts: { palette: { rock0: [86, 80, 72], rock1: [150, 140, 124], warm: [130, 108, 84], lichen: [[110, 120, 74], [138, 140, 96], [92, 100, 62]] } } }, { tile: 3.2, key: "cw-hill" });
      for (let i = 0; i < 160; i++) {
        const a = rnd() * TAU, rr = 104 + rnd() * 50, x = Math.cos(a) * rr * 1.1, z = Math.sin(a) * rr * 1.1;
        if (z > CANAL.quay - 4 && z < CANAL.far + 8) continue;
        if (field.slopeAt(x, z) < 0.35 && rnd() < 0.7) continue;
        const big = 1 + rnd() * 2.6, reach = big * 1.4 + 1;
        // Nothing straddles the wall; a rock inside it is solid like any other.
        const ox = Math.abs(x) - BOUND, oz = Math.abs(z) - BOUND, inside = ox < 0 && oz < 0;
        if (Math.abs(ox) < reach && oz < reach || Math.abs(oz) < reach && ox < reach) continue;
        kit.rock(srnd, { x, y: G(x, z) - big * 0.25, z, sx: big * 1.3, sy: big * 0.7, sz: big, rough: 0.45 }, hillRock, { collide: inside });
      }
      const span = H + 50, trees = [], shrubs = [];
      const place = (spacing, fn) => { for (let z = -span; z < span; z += spacing) for (let x = -span; x < span; x += spacing) fn(x + (rnd() - 0.5) * spacing * 0.9, z + (rnd() - 0.5) * spacing * 0.9); };
      const onWall = (x, z, m) => { const ox = Math.abs(x) - BOUND, oz = Math.abs(z) - BOUND; return (Math.abs(ox) < m && oz < m) || (Math.abs(oz) < m && ox < m); };
      const clear = (x, z, m) => !(blocked(x, z, m) || onWall(x, z, m + 1.2) || nearSpawn(x, z, 3) ||trackDist(x, z) < 3.2 || roadDist(x, z) < 3.5 || heapMask(x, z) > 0.1 || haulField.d(x, z) < 5 || (z > CANAL.quay - 2 && z < CANAL.far + 2));
      // Woods on the hills; birch colonising the waste ground and the margins of the works; a line along the towpath.
      place(7, (x, z) => {
        if (!clear(x, z, 3)) return;
        const e = wallDepth(x, z), hill = smooth(100, 112, e);
        const waste = smooth(0.32, 0.6, Nz.fbm2(x / 22 - 7, z / 22, 3)) * 0.35;
        const p = hill ? 0.55 * hill : z > CANAL.far + 2 ? 0.5 : waste;
        if (rnd() < p) trees.push({ species: hill > 0.5 ? (rnd() < 0.55 ? "broadleaf" : "birch") : rnd() < 0.85 ? "birch" : "broadleaf", x, z, scale: 0.75 + rnd() * 0.5 });
      });
      place(3.6, (x, z) => {
        if (!clear(x, z, 1)) return;
        const w = splat(x, z, G(x, z), field.slopeAt(x, z));
        if (rnd() < w[2] * 0.35 + w[0] * 0.03) shrubs.push({ species: "bush", x, z, scale: 0.6 + rnd() * 0.7 });
      });
      kit.plants(trees, { variantsPer: 4 });
      kit.plants(shrubs, { variantsPer: 4 });
      kit.grass({
        x0: -H - 6, z0: -H - 6, x1: H + 6, z1: H + 6, spacing: 0.7, size: [0.35, 0.7], tint: [1.15, 1.08, 0.82],
        density: (x, z) => {
          if (blocked(x, z, -0.3) || trackDist(x, z) < 1.8 || roadDist(x, z) < 3 || heapMask(x, z) > 0.2) return 0;
          const w = splat(x, z, G(x, z), field.slopeAt(x, z));
          return w[2] * 0.65 + w[0] * smooth(0.3, 0.6, Nz2.fbm2(x / 9, z / 9, 2)) * 0.25;
        },
      });

      // ── Merged dressing ──────────────────────────────────────────────────────────────
      { const gm = glass.mesh(glassMat); if (gm) { gm.renderOrder = 4; kit.deco(gm); } }
    },
  };
}
