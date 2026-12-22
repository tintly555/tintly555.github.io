/*
 * HALCYON RING — one sector of a habitat ring 640 m in radius, 400 km above a planet. The ring turns once every
 * 51 s, which is what holds you to the floor (1 g at the rim). Look up through the glazed crown and the stars and
 * the planet stream past, and the far side of the ring arches overhead round the hub; look along the sector through
 * the bulkhead glass and the floor climbs away into the sky.
 *
 * The sector is 160 m long between its bulkheads and 92 m across between the side walls. Across it:
 *   park        the valley floor: lawns and woods on rolling ground, a stream from the town down to a pond
 *   terraces    each side climbs in three steps (promenade 4.5 m, upper street 9.5 m, gallery 14.5 m). Each step is a
 *               row of shops, flats, labs and offices cut into the slope, whose roofs are the walk of the step above;
 *               stairs climb the alleys between them
 *   gallery     along the side walls, under windows that look out along the spin axis
 *   vault       hull plating on steel ribs; the glazed crown lets in the light from the hub mirror
 * Along it, west to east:
 *   spoke plaza the foot of spoke 3: the lift shaft to the hub, with two balconies bridged to the terraces
 *   park        under the truss bridge that crosses from gallery to gallery
 *   town square the market hall (its roof garden bridged to both promenades), the café, the rill
 *   works yard  water reclamation: tanks, the pump house, the pipe bridge
 *
 * The light comes down from the hub mirror, so it never moves; the stars and the planet wheel past on the shared
 * clock. Nothing else moves but the water and the lift boards.
 */
import { createWaterBody } from "./water-body.js?v=20261221-yard-v2";

const TAU = Math.PI * 2;
const R = 640;                                           // ring radius
const SPIN = TAU * Math.sqrt(R / 9.81);                  // seconds a turn for 1 g at the floor (about 51)
const XB = 80;                                           // sector bulkheads: inner faces at x = ±80
const ZW = 46;                                           // side walls at z = ±46
const L1 = 4.5, L2 = 9.5, L3 = 14.5;                     // promenade, upper street, gallery
const ZR = 15, ZT0 = 20, ZT1 = 26, ZU0 = 30, ZU1 = 36;   // |z|: retaining wall, T row front and back, U row front and back
const SPRING = 21, CROWN = 33;
const VR = (ZW * ZW + (CROWN - SPRING) ** 2) / (2 * (CROWN - SPRING)), VC = CROWN - VR;
const vaultY = (z) => VC + Math.sqrt(VR * VR - z * z);   // the vault: an arc from (±46, 21) to the crown (0, 33)
const GLAZE = 16;                                         // the glazed crown, |z| < 16
const SPOKE = { x: -66, z: 0, r: 6.5 };
const HALL = { x0: 20, x1: 40, z0: -6.5, z1: 6.5 };       // the market hall; its roof is at L1
const POND = { x: -43, z: 2.5, r: 7 };
const WATER = -0.28;
const STREAM = [[63, 9.5], [48, 9.5], [16, 9.5], [9, 8.4], [2, 5.4], [-5, 2.6], [-12, -1.6], [-19, -3.8], [-26, -3.6], [-32, -0.6], [-37, 2]];
const PIER = { x: 0, z: -1 };                             // the truss bridge's middle pier
// Alleys (stairs to the next step up), by row and side: centre x.
const ALLEYS = {
  T: { [-1]: [-58, -36, -14, 8, 26, 46, 68], [1]: [-60, -40, -18, 4, 24, 48, 70] },
  U: { [-1]: [-70, -48, -26, 12, 34, 58], [1]: [-52, -30, -8, 16, 40, 62] },
};
// Park stairs up the retaining walls: [x of the landing, the way the flight climbs to it].
const FLIGHTS = { [-1]: [[-58, "-x"], [-42, "+x"], [-20, "-x"], [4, "+x"], [21, "-x"], [44, "+x"], [66, "-x"]], [1]: [[-58, "-x"], [-36, "+x"], [-12, "-x"], [8, "+x"], [17, "-x"], [44, "+x"], [62, "+x"]] };

// [x, z, floor]: every spawn names its floor, or it would be stood on the vault (the highest thing over it).
const SPAWNS = [
  [-34, -6, 0], [-12, 9, 0], [10, -9, 0], [-62, 13, 0], [-73, -9, 0], [30, 0, 0], [44, -11, 0], [64, -4, 0],
  [-30, 17.6, L1], [14, -17.6, L1], [-44, -28, L2], [37, 28, L2], [-8, 40, L3], [52, -41, L3], [-66, 8.4, L1], [74, 17.6, L1],
];

export function station(core) {
  const { THREE, surfaces, mat, plain, glowing, sprite, textSign, rngFor } = core;
  return {
    id: "crossfire_grid",
    name: "HALCYON RING",
    tag: "Habitat ring · park, terraces, sector doors",
    half: XB,
    bounds: { x0: -XB, x1: XB, z0: -ZW, z1: ZW },     // the bulkheads and the side walls
    inside: (x, z) => Math.abs(x) < XB - 1 && Math.abs(z) < ZW - 1,
    spawns: SPAWNS,
    env: {
      air: 0.22,   // how strongly sunbeams show (a little dust); see LIGHTING in post-fx-shaders.js
      bg: 0x02040a, fog: 0xc6cdd2, fogNear: 70, fogFar: 430, camFar: 1800, bright: true,
      hemi: [0xf3efe6, 0x857a68, 0.85], ambient: [0xe6edf4, 0.16],
      sun: [0xfff2e0, 6.0, [-26, 100, 17]], shadow: 100, shadowSize: 4096, envIntensity: 0.56, highlightGuard: true,
      sky: { space: true, sun: [-0.26, 1, 0.17], planet: [0.5, -0.5, 0.71], radius: 0.6, spin: SPIN },
      look: { tint: 0xfff5ea, vignette: 0.26, bloom: 0.075, threshold: 1.85, saturation: 1.03, contrast: 1.04 },
    },
    preview: { eye: 1.7, path: [[-50, 6], [-36, 9], [-22, 4], [-8, 10], [6, -6], [20, -10], [36, -9], [44, 2], [30, 10], [10, 11], [-10, -9], [-30, -9], [-50, 6]] },

    build(kit, host) {
      const world = host.world;
      const N = kit.nature();
      const Nz = kit.noise(41), Nz2 = kit.noise(7);
      const { smooth, lerp } = kit;
      const rnd = rngFor(33), prnd = rngFor(907);

      // ── Materials ────────────────────────────────────────────────────────────────────
      const panel = mat("hr-panel", surfaces.composite("hr-panel", { base: [222, 217, 206], accent: [180, 166, 140] }), { rough: .62, metal: .04, tile: 3 });
      const panelSage = mat("hr-sage", surfaces.composite("hr-sage", { base: [172, 184, 166], accent: [124, 140, 120] }), { rough: .62, metal: .04, tile: 3 });
      const panelSand = mat("hr-sand", surfaces.composite("hr-sand", { base: [216, 198, 166], accent: [156, 132, 100] }), { rough: .62, metal: .04, tile: 3 });
      const panelSlate = mat("hr-slate", surfaces.composite("hr-slate", { base: [126, 136, 146], accent: [80, 98, 112] }), { rough: .55, metal: .12, tile: 3 });
      const hull = mat("hr-hull", surfaces.hull("hr-hull", { base: [176, 182, 188] }), { metal: .35, rough: .5, tile: 4 });
      const hullDark = mat("hr-hull-d", surfaces.hull("hr-hull-d", { base: [72, 80, 90] }), { metal: .5, rough: .5, tile: 3 });
      const conc = mat("hr-conc", surfaces.concrete("hr-conc", { base: [172, 168, 160], stain: .3, crack: 3 }), { tile: 3.5 });
      const paving = mat("hr-paving", surfaces.stone("hr-paving", { base: [150, 146, 138], blocks: 6 }), { tile: 2.6 });
      const timber = mat("hr-timber", surfaces.wood("hr-timber", { base: [136, 100, 68], planks: 6, grey: .08 }), { tile: 2.2 });
      const steel = mat("hr-steel", surfaces.steel("hr-steel", { base: [130, 136, 142], rust: 0 }), { metal: .7, rough: .36, tile: 3 });
      const steelDark = mat("hr-steel-d", surfaces.steel("hr-steel-d", { base: [56, 60, 66], rust: 0 }), { metal: .65, rough: .45, tile: 3 });
      const grate = mat("hr-grate", surfaces.grating("hr-grate", { base: [118, 122, 126] }), { metal: .6, rough: .5, tile: 1.6 });
      const orange = mat("hr-orange", surfaces.composite("hr-orange", { base: [206, 116, 46], accent: [40, 40, 44] }), { rough: .5, metal: .2, tile: 3 });
      const teal = mat("hr-teal", surfaces.composite("hr-teal", { base: [60, 126, 136], accent: [210, 222, 226] }), { rough: .5, metal: .2, tile: 3 });
      const fabric = plain("hr-fabric", 0x66788a, { rough: .95 });
      const fabricWarm = plain("hr-fabric-w", 0xb4623c, { rough: .95 });
      const white = plain("hr-white", 0xe6e9ec, { rough: .42 });
      const black = plain("hr-black", 0x16181b, { rough: .5, metal: .2 });
      const soil = plain("hr-soil", 0x3a2c22, { rough: 1 });
      const leafy = plain("hr-leafy", 0x4f7a36, { rough: .9 });
      const lampWarm = glowing("hr-lamp-w", 0xfff0d6, 1.8);
      const lampCool = glowing("hr-lamp-c", 0xeaf6ff, 1.95);
      const growGlow = glowing("hr-grow", 0xff52d0, 1.8);
      const glass = N.glass({ tint: 0xd6ecf4, min: 0.05, max: 0.7 });
      glass.userData.shared = false;
      for (const m of [panel, panelSage, panelSand, panelSlate, conc, paving]) m.userData.footstepSurface = "concrete";
      for (const m of [hull, hullDark, steel, steelDark, grate, orange, teal]) m.userData.footstepSurface = "metal";
      timber.userData.footstepSurface = "wood";
      const LOOKS = [panel, panelSage, panelSand, panel, panelSlate];

      const S = (w, h, d, x, y, z, m, o) => kit.solid(w, h, d, x, y, z, m, o);          // base at y; drawn and collided
      const HB = (w, h, d, x, y, z, surf = "metal", ray = true) => kit.hitbox(w, h, d, x, y, z, surf, ray);
      const D = (m) => kit.part(m);                                                         // drawn only (centre y)
      const blk = (x0, x1, y0, y1, z0, z1, m, holes = [], o = {}) => kit.block(Math.min(x0, x1), Math.max(x0, x1), y0, y1, Math.min(z0, z1), Math.max(z0, z1), m, holes, o);
      const zr = (s, a, b) => [Math.min(s * a, s * b), Math.max(s * a, s * b)];          // z range of |z| in [a, b] on side s
      const skin = (m, x0, x1, y0, y1, z0, z1) => D(m).box(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
      const facing = (s) => (s > 0 ? Math.PI : 0);                                          // a sign on side s faces the park
      const sign = (text, w, h, x, y, z, ry, o) => { const m = textSign(text, w, h, o); m.position.set(x, y, z); m.rotation.y = ry; kit.deco(m); return m; };
      const SIGN_A = { fg: "#1d2328", bg: "#e9e4d8", border: "#9a8f78", font: "600 54px sans-serif" };
      const SIGN_B = { fg: "#f2f5f7", bg: "#2c3e48", border: "#7fa3b4", font: "600 54px sans-serif" };
      const SIGN_W = { fg: "#111", bg: "#e8b820", border: "#111", font: "bold 50px sans-serif" };

      // ── The park's ground ────────────────────────────────────────────────────────────
      const stream = kit.spline(STREAM, 1);
      const streamField = kit.distanceField([stream], { x0: -60, z0: -20, x1: 72, z1: 20, cell: 0.5, maxD: 10 });
      const sd = (x, z) => (x > -59 && x < 71 && Math.abs(z) < 19 ? streamField.d(x, z) : 10);
      const PATHS = [
        [[-55, -9.6], [-44, -9.2], [-33, -10.6], [-22, -11.2], [-10, -10.6], [2, -9.4], [10, -6], [16, -4]],
        [[-55, 8.8], [-48, 10.6], [-36, 10.4], [-27, 7.6], [-17, 9.6], [-6, 10.6], [6, 11.6], [16, 12]],
        [[-24, -11.2], [-24.6, -7], [-24.4, -3.8], [-23.6, -0.4], [-21, 4.4], [-17, 9.6]],
        [[-6, -10.6], [-4.2, -4], [-4, 1.8], [-3.4, 6.2], [-1, 11.2]],
        [[-52, -2], [-49, 4], [-48, 10.6]],
        [[-42, -9.2], [-41.4, -4.6], [-37.6, -3]],
      ].map((p) => kit.spline(p, 1));
      const pathField = kit.distanceField(PATHS, { x0: -58, z0: -16, x1: 20, z1: 16, cell: 0.5, maxD: 6 });
      const pd = (x, z) => (x > -57 && x < 19 && Math.abs(z) < 15 ? pathField.d(x, z) : 6);
      const parkW = (x) => smooth(-56, -51, x) * (1 - smooth(10, 15, x));                  // 1 in the park, 0 on the paving
      const bump = (x, z, cx, cz, rx, rz) => { const d = Math.hypot((x - cx) / rx, (z - cz) / rz); return d >= 1 ? 0 : (1 - d * d) ** 2; };
      const streamHalf = (x) => lerp(1.1, 1.5 + Nz2.fbm2(x / 9, 3, 2) * 0.5, parkW(x));
      function height(x, z) {
        const az = Math.abs(z);
        if (Math.abs(x) > XB - 0.4) return -1.2;                                            // under the bulkheads
        if (az > ZR + 1) return 0;                                                          // under the terraces
        const k = parkW(x);
        let h = 0;
        if (k > 0) {
          // Rolling lawn that banks up under the retaining walls, two knolls and a hollow; the paths are graded.
          const roll = 0.32 + Nz.fbm2(x / 22 + 3, z / 15, 3) * 0.85 + smooth(7.5, 14.8, az) * 1.15
            + bump(x, z, -21, -8.5, 9, 5) * 1.5 + bump(x, z, 3, -9, 8, 4.5) * 1.1 + bump(x, z, -31, 10.5, 7, 3.5) * 0.9 - bump(x, z, -9, 6, 6, 4) * 0.5;
          const grade = 1 - smooth(0.8, 2.6, pd(x, z));
          h = k * lerp(roll, 0.12 + roll * 0.55, grade * 0.5);
        }
        // The stream: a lined rill 0.6 m deep along the town and the yard, a shelving channel through the park.
        const d = sd(x, z);
        if (d < 6) {
          const hw = streamHalf(x), bank = lerp(0.12, 2.0, k), bed = lerp(-0.86, -0.82 + Nz.fbm2(x / 6, 7, 2) * 0.14, k);
          h = lerp(bed, h, smooth(hw, hw + bank, d));
        }
        const pr = Math.hypot(x - POND.x, z - POND.z);
        if (pr < POND.r + 4) h = lerp(-1.45 + smooth(0, POND.r, pr) * 0.55, h, smooth(POND.r - 1.2, POND.r + 3, pr));
        return h;
      }
      const woods = (x, z) => smooth(0.12, 0.42, Nz2.fbm2(x / 17 + 5, z / 13, 3)) * parkW(x);
      function splat(x, z, y) {
        const k = parkW(x), d = sd(x, z), p = pd(x, z), hw = streamHalf(x);
        const pave = Math.max(1 - k, Math.abs(z) > ZR ? 1 : 0);
        const gravel = Math.max(1 - smooth(0.9, 1.5, p), (1 - smooth(hw + 0.2, hw + 1.0, d)) * k, y < WATER - 0.1 ? 1 : 0) * (1 - pave);
        const soilW = woods(x, z) * (1 - gravel) * (1 - pave);
        const lawn = Math.max(0, 1 - pave - gravel - soilW);
        return [lawn, soilW, gravel, pave];
      }
      function tint(x, z, y) {
        const wet = y < WATER + 0.5 ? smooth(WATER + 0.5, WATER - 0.2, y) * 0.3 : 0, k = (0.95 + Nz.fbm2(x / 24, z / 24, 2) * 0.08) * (1 - wet);
        return [k, k * 1.01, k * 0.97];
      }
      const field = kit.terrain({
        half: XB + 2, margin: 1, cell: 0.6, height, splat, tint,
        layers: [
          { kind: "meadow", tile: 2.6, opts: { palette: { greens: [[70, 104, 44], [86, 116, 52], [62, 94, 40], [98, 122, 58], [80, 110, 48], [110, 124, 66]], dry: [[132, 128, 80], [116, 112, 70]] } } },
          { kind: "forest", tile: 3.4 },
          { kind: "gravel", tile: 2.4, opts: { palette: { soil0: [104, 96, 86], soil1: [150, 140, 126], stones: [[170, 162, 150], [138, 130, 120], [188, 178, 162], [120, 112, 104], [156, 146, 130]] } } },
          { kind: "concrete", tile: 3.6, opts: { palette: { c0: [112, 110, 106], c1: [146, 142, 136] } } },
        ],
        surface: (x, z) => {
          const w = splat(x, z, field.heightAt(x, z));
          return ["grass", "grass", "gravel", "concrete"][w.indexOf(Math.max(...w))];
        },
        ao: 0.45,
      });
      const G = (x, z) => field.heightAt(x, z);

      // ── Water: the stream and the pond ───────────────────────────────────────────────
      const light = { sunDir: [-26, 100, 17], sunColor: 0xfff2e0, sunIntensity: 6, sky: 0x9aa8b4, horizon: 0xc6cdd2 };
      const brook = createWaterBody(THREE, field, { level: WATER, path: stream, width: 6.5, tint: 0x5d7470, deep: 0x203230, clarity: 1.5, flow: 0.4, foam: 0.25 });
      brook.setLight({ ...light, light: 0.5 }); kit.deco(brook.group); host.waterMirror?.(brook);
      const pond = createWaterBody(THREE, field, { level: WATER, disc: [POND.x, POND.z, POND.r + 2.4], tint: 0x4f6c66, deep: 0x16282a, clarity: 1.6, flow: 0, foam: 0.2 });
      pond.setLight({ ...light, light: 0.45 }); kit.deco(pond.group); host.waterMirror?.(pond);


      // ── Railings: posts, a top rail and a mid rail, and a collider you cannot step through ──
      const rails = kit.batch(2);
      function rail(x0, z0, x1, z1, y, { h = 1.05, posts = 1.6, glassy = false } = {}) {
        const alongX = Math.abs(z1 - z0) < 1e-6, len = alongX ? x1 - x0 : z1 - z0;
        if (len < 0.2) return;
        const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
        if (alongX) { rails.box(len, 0.06, 0.08, cx, y + h, cz); rails.box(len, 0.04, 0.04, cx, y + h * 0.5, cz); HB(len, h + 0.03, 0.12, cx, y, cz, "metal", false); }
        else { rails.box(0.08, 0.06, len, cx, y + h, cz); rails.box(0.04, 0.04, len, cx, y + h * 0.5, cz); HB(0.12, h + 0.03, len, cx, y, cz, "metal", false); }
        const n = Math.max(1, Math.round(len / posts));
        for (let i = 0; i <= n; i++) { const u = i / n; rails.box(0.05, h, 0.05, alongX ? x0 + len * u : cx, y + h / 2, alongX ? cz : z0 + len * u); }
        if (glassy) {
          const pane = new THREE.Mesh(new THREE.PlaneGeometry(len, h - 0.12), glass);
          pane.position.set(cx, y + (h - 0.12) / 2 + 0.04, cz); if (!alongX) pane.rotation.y = Math.PI / 2; pane.raycast = () => {}; pane.renderOrder = 4; kit.deco(pane);
        }
      }
      /** A rail along x (or z) from `a` to `b` at `fixed`, leaving out each [g0, g1] gap. */
      function railRun(alongX, fixed, a, b, y, gaps = [], o) {
        const gs = gaps.filter(([g0, g1]) => g1 > a && g0 < b).sort((p, q) => p[0] - q[0]);
        let u = a;
        for (const [g0, g1] of gs) { if (g0 > u) alongX ? rail(u, fixed, g0, fixed, y, o) : rail(fixed, u, fixed, g0, y, o); u = Math.max(u, g1); }
        if (b > u) alongX ? rail(u, fixed, b, fixed, y, o) : rail(fixed, u, fixed, b, y, o);
      }

      // ── The terraces: fill, retaining walls, floors ──────────────────────────────────
      const lamps = kit.batch(2), frames = kit.batch(2);
      const bridgeGaps = { L1: { [-1]: [[-67.5, -64.5], [28.5, 31.5], [52.6, 55.4]], [1]: [[-67.5, -64.5], [28.5, 31.5], [52.6, 55.4]] }, L2: [[-67.5, -64.5]], L3: [[-1.6, 1.6]] };
      for (const s of [-1, 1]) {
        // The slope is solid under each step; only its faces are drawn.
        blk(-XB, XB, -3, L1, ...zr(s, ZR, ZW), conc, [], { draw: false });
        blk(-XB, XB, L1, L2, ...zr(s, ZT1, ZW), conc, [], { draw: false });
        blk(-XB, XB, L2, L3, ...zr(s, ZU1, ZW), conc, [], { draw: false });
        // Retaining wall face (concrete, a coping on top), the promenade paving, the faces at the back of the alleys.
        skin(conc, -XB, XB, -1, L1 - 0.12, s * ZR, s * (ZR + 0.3));
        S(2 * XB, 0.2, 0.42, 0, L1 - 0.12, s * (ZR + 0.11), paving);                     // coping, 0.1 proud
        skin(paving, -XB, XB, L1 - 0.1, L1, s * (ZR + 0.32), s * (ZT0 + 0.24));
        skin(conc, -XB, XB, L1, L2 - 0.015, s * ZT1, s * (ZT1 + 0.3));                  // tops tucked under the floor above
        skin(paving, -XB, XB, L2 - 0.1, L2, s * ZT1, s * (ZU0 + 0.24));
        skin(conc, -XB, XB, L2, L3 - 0.015, s * ZU1, s * (ZU1 + 0.3));
        // The gallery: a boardwalk along the side windows.
        skin(timber, -XB, XB, L3 - 0.1, L3, s * (ZU1 + 0.05), s * ZW);
        skin(steel, -XB, XB, L3 - 0.1, L3 + 0.018, s * (ZU1 - 0.05), s * (ZU1 + 0.05));
        // Rail along the top of the retaining wall, open at the stair landings and bridge ends.
        const gaps = FLIGHTS[s].map(([x]) => [x - 0.95, x + 0.95]).concat(bridgeGaps.L1[s]);
        railRun(true, s * (ZR + 0.12), -XB, XB, L1 + 0.08, gaps);
        // Lamp posts along the promenade.
        for (let x = -74; x <= 74; x += 12) {
          if (gaps.some(([g0, g1]) => x > g0 - 1.5 && x < g1 + 1.5)) continue;
          const z = s * (ZR + 0.9);
          lamps.cyl(0.07, 0.09, 3.6, x, L1 + 1.8, z, 8); HB(0.2, 3.6, 0.2, x, L1, z, "metal", true);
          lamps.box(0.7, 0.08, 0.16, x, L1 + 3.62, z);
          D(lampWarm).box(0.6, 0.05, 0.12, x, L1 + 3.56, z);
        }
      }

      // Use the same endpoints for the visible handrail and its sloping collision.
      function handrail(a, b, t = 0.055) {
        rails.beam(a, b, t);
        kit.beamCollider(a, b, t, { surface: "metal", cell: 0.28 });
      }

      // ── Stairs up the retaining walls ────────────────────────────────────────────────
      for (const s of [-1, 1]) for (const [xl, dir] of FLIGHTS[s]) {
        const zc = s * (ZR - 0.85), zo = s * (ZR - 1.72);
        const g = Math.min(G(xl, zc), G(xl - 1, zc), G(xl + 1, zc));
        S(1.9, L1 - g + 0.4, 1.7, xl, g - 0.4, zc, conc);                              // the landing
        const sgn = dir === "+x" ? 1 : -1;
        const st = kit.stairUp(xl - sgn * 0.95, zc, dir, 1.7, L1, conc);
        if (!st) continue;
        // A parapet along the open side, stepped with the treads, and a sloped handrail over it.
        const n = Math.round((L1 - st.y) / 0.3), run = 0.34;
        for (let i = 0; i < n; i++) {
          const cx = st.x + sgn * (run * i + run / 2), top = st.y + 0.3 * (i + 1);
          HB(run, 0.95, 0.14, cx, top, zo, "concrete", false);
        }
        rails.beam([st.x, st.y + 1.2, zo], [xl - sgn * 0.95, L1 + 0.95, zo], 0.06);
        rails.beam([xl - sgn * 0.95, L1 + 0.95, zo], [xl + sgn * 0.95, L1 + 0.95, zo], 0.06);
        HB(1.9, 0.95, 0.14, xl, L1, zo, "concrete", false);
        for (let i = 0; i <= n; i += 3) { const cx = st.x + sgn * run * i; rails.box(0.05, 1.0, 0.05, cx, st.y + 0.3 * i + 0.5, zo); }
      }

      // ── Rows of buildings cut into the slope ─────────────────────────────────────────
      const screens = makeScreens();
      const plantsList = [];
      const NAMES = {
        T1: ["CAFÉ ORBIT", "GALLEY 3", "CLINIC", "POST · PARCELS", "BAKERY", "OPTICS", "TEA HOUSE", "HARDWARE", "BOOKS", "TAILOR", "PHARMACY", "NOODLES"],
        T0: ["LAUNDRY", "SCHOOL", "LIBRARY", "CRÈCHE", "GYM"],
        U1: ["SECTOR OFFICE", "GROW LAB 2", "RECORDS", "WATER BOARD", "GROW LAB 5", "SURVEY"],
      };
      const nameIdx = { T1: 0, T0: 0, U1: 0 };
      const nextName = (k) => NAMES[k][nameIdx[k]++ % NAMES[k].length];
      function kindFor(row, s, x) {
        const r = prnd();
        if (x > 50) return r < 0.6 ? "workshop" : "closed";
        if (row === "T") return s > 0 ? (r < 0.25 ? "cafe" : r < 0.5 ? "shop" : r < 0.66 ? "clinic" : r < 0.82 ? "office" : "closed") : (r < 0.55 ? "flat" : r < 0.75 ? "school" : r < 0.88 ? "laundry" : "closed");
        return s > 0 ? (r < 0.4 ? "office" : r < 0.75 ? "lab" : "closed") : (r < 0.75 ? "flat" : "closed");
      }
      function rowOf(row, s) {
        const y0 = row === "T" ? L1 : L2, zf = row === "T" ? ZT0 : ZU0, zb = row === "T" ? ZT1 : ZU1;
        const alleys = ALLEYS[row][s], AW = 2.8;
        const segs = [];
        let a = -XB;
        for (const ax of alleys) { segs.push([a, ax - AW / 2]); a = ax + AW / 2; }
        segs.push([a, XB]);
        for (const [x0, x1] of segs) {
          if (x1 - x0 > 15) { const m = x0 + (x1 - x0) * (0.4 + prnd() * 0.2); unit(s, y0, zf, zb, x0, m, kindFor(row, s, (x0 + m) / 2), row); unit(s, y0, zf, zb, m, x1, kindFor(row, s, (m + x1) / 2), row); }
          else unit(s, y0, zf, zb, x0, x1, kindFor(row, s, (x0 + x1) / 2), row);
        }
        // Alley stairs to the next step; rails along the alley edges on the roofs either side.
        for (const ax of alleys) {
          kit.stair({ x: ax, z: s * (zf + 0.25), dir: s > 0 ? "+z" : "-z", w: 2.4, y0, y1: y0 + 5, run: (zb - zf - 0.25) / 17, m: conc });
          for (const ex of [ax - AW / 2, ax + AW / 2]) rail(ex, Math.min(s * zf, s * zb), ex, Math.max(s * zf, s * zb), y0 + 5);
          // A handrail up each side of the flight.
          for (const ex of [ax - 1.18, ax + 1.18]) handrail([ex, y0 + 1.0, s * (zf + 0.3)], [ex, y0 + 5.95, s * (zb - 0.1)], 0.05);
        }
        // The roof edge rail over the row's front.
        const gaps = alleys.map((ax) => [ax - AW / 2, ax + AW / 2]).concat(row === "T" ? bridgeGaps.L2 : bridgeGaps.L3);
        railRun(true, s * (zf + 0.12), -XB, XB, y0 + 5, gaps, { glassy: true });
      }

      /** One building of a row: party walls, a front with its openings, a roof that is the walk above, and its fittings. */
      function unit(s, y0, zf, zb, x0, x1, kind, row) {
        const H = 5, t = 0.25, F = s * zf, Bk = s * zb, W = x1 - x0, depth = zb - zf - t;
        const look = LOOKS[Math.floor(prnd() * LOOKS.length)];
        const zIn = (d) => F + s * (t + d);                                          // d metres in from the front's inner face
        blk(x0, x0 + t, y0, y0 + H - 0.3, F, Bk, look);
        blk(x1 - t, x1, y0, y0 + H - 0.3, F, Bk, look);
        blk(x0, x1, y0 + H - 0.3, y0 + H, F, Bk, look);                            // roof slab: the walk above
        skin(paving, x0, x1, y0 + H + 0.004, y0 + H + 0.014, F + s * 0.2, Bk);        // its paving (1 cm proud of the slab)
        D(steelDark).box(W, 0.08, 0.06, x0 + W / 2, y0 + H - 0.04, F - s * 0.03);   // a drip edge along the fascia
        skin(white, x0 + t, x1 - t, y0 + H - 0.31, y0 + H - 0.3, F + s * t, Bk);     // ceiling
        skin(steel, x0 + t, x1 - t, y0 - 0.05, y0 + 0.01, F + s * (t - 0.01), F + s * (t + 0.04));
        skin(kind === "workshop" || kind === "laundry" ? conc : timber, x0 + t, x1 - t, y0 - 0.06, y0, F + s * (t + 0.04), Bk);
        // Openings in the front.
        const holes = [], panes = [];
        const hole = (a, w, h, sill = 0, glazed = false) => {
          const hx0 = x0 + a, hx1 = hx0 + w;
          holes.push([hx0, hx1, y0 + sill, y0 + sill + h, Math.min(F, F + s * t) - 0.1, Math.max(F, F + s * t) + 0.1]);
          if (glazed) panes.push([hx0, hx1, y0 + sill, y0 + sill + h]);
        };
        const doorLeft = prnd() < 0.5, dw = kind === "workshop" ? 3.4 : kind === "flat" || kind === "school" ? 1.2 : 1.6, dh = kind === "workshop" ? 3.2 : 2.5;
        const da = doorLeft ? 0.8 : W - 0.8 - dw;                                    // the door's offset from x0
        let door = null;
        if (kind === "closed") {
          hole(W / 2 - 1.7, 3.4, 2.7);
          const sh = S(3.4, 2.68, 0.08, x0 + W / 2, y0, F + s * 0.15, steelDark);    // a roller shutter, down
          void sh;
          for (let k = 0; k < 13; k++) D(steel).box(3.38, 0.03, 0.03, x0 + W / 2, y0 + 0.15 + k * 0.2, F - s * 0.0);
          D(steelDark).box(3.7, 0.38, 0.3, x0 + W / 2, y0 + 2.88, F + s * 0.05);
        } else {
          hole(da, dw, dh); door = [x0 + da, x0 + da + dw];
          const wa = doorLeft ? da + dw + 0.8 : 0.8, wb = doorLeft ? W - 0.8 : da - 0.8;    // the rest of the front
          if (kind === "flat" || kind === "school" || kind === "lab") {
            const n = Math.max(1, Math.floor((wb - wa + 0.6) / 2.6));
            const step = (wb - wa) / n;
            for (let i = 0; i < n; i++) hole(wa + i * step + (step - 1.8) / 2, 1.8, 1.7, 1.0, true);
          } else if (wb - wa > 1.2) hole(wa, wb - wa, 2.5, 0.45, true);
        }
        blk(x0 + t, x1 - t, y0, y0 + H - 0.3, F, F + s * t, look, holes);
        // Glass in the windows: a pane you cannot pass, in a thin frame.
        for (const [a, b, ya, yb] of panes) {
          const cx = (a + b) / 2, cz = F + s * t / 2, w = b - a, h = yb - ya;
          kit.proxy(w, h, 0.06, cx, ya, cz);
          const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glass); pane.position.set(cx, ya + h / 2, cz); pane.raycast = () => {}; pane.renderOrder = 4; kit.deco(pane);
          frames.box(w + 0.1, 0.06, t + 0.04, cx, ya + 0.03, cz).box(w + 0.1, 0.06, t + 0.04, cx, yb - 0.03, cz).box(0.06, h, t + 0.04, a + 0.03, ya + h / 2, cz).box(0.06, h, t + 0.04, b - 0.03, ya + h / 2, cz);
          if (w > 3) for (let u = a + w / Math.ceil(w / 2.2); u < b - 0.3; u += w / Math.ceil(w / 2.2)) frames.box(0.05, h, 0.08, u, ya + h / 2, cz);
        }
        if (door) frames.box(door[1] - door[0] + 0.16, 0.12, t + 0.06, (door[0] + door[1]) / 2, y0 + dh + 0.05, F + s * t / 2);   // 1 cm into the opening
        // A fascia sign, an awning over shop fronts, a light panel in the ceiling.
        const named = { cafe: "T1", shop: "T1", clinic: "T1", office: row === "T" ? "T1" : "U1", lab: "U1", school: "T0", laundry: "T0" }[kind];
        if (named) sign(kind === "school" ? "SCHOOL" : kind === "laundry" ? "LAUNDRY" : kind === "lab" ? nextName("U1").replace(/OFFICE|RECORDS|SURVEY|WATER BOARD/, "GROW LAB") : nextName(named), Math.min(4.2, W - 1.2), 0.62, x0 + W / 2, y0 + 3.5, F - s * 0.03, facing(s), named === "U1" ? SIGN_B : SIGN_A);
        if (kind === "cafe" || kind === "shop") {
          const aw = W - 1.0, ac = x0 + W / 2, out = 1.5;
          kit.panel(kind === "cafe" ? fabricWarm : fabric, [ac, y0 + 3.05, F - s * 0.05], [ac, y0 + 2.7, F - s * out], aw, 0.04);
          HB(aw, 0.3, out, ac, y0 + 2.62, F - s * out / 2, "metal", false);
        }
        for (const u of [0.3, 0.7]) D(kind === "lab" ? lampCool : lampWarm).box(Math.min(2.4, W * 0.3), 0.04, 0.6, x0 + W * u, y0 + H - 0.34, zIn(depth * 0.5));
        furnish(kind, s, y0, F, x0, x1, t, depth, door, zIn);
      }

      /** What is in a building, by its kind. Everything you could walk into collides. */
      function furnish(kind, s, y0, F, x0, x1, t, depth, door, zIn) {
        const W = x1 - x0, put = (w, h, d, u, dz, m, y = y0) => S(w, h, d, x0 + u, y, zIn(dz), m);
        const clearOfDoor = (u, half) => !door || u + half < door[0] - x0 - 0.3 || u - half > door[1] - x0 + 0.3;
        const backU = (k) => 0.9 + k * (W - 1.8);
        if (kind === "flat") {
          put(1.6, 0.5, 2.1, W - t - 1.0, depth - 1.1, fabric);                          // bed
          D(white).box(1.5, 0.12, 0.5, x0 + W - t - 1.0, y0 + 0.56, zIn(depth - 0.4));      // pillow
          put(0.62, 0.92, 2.4, t + 0.35, depth - 1.3, white);                            // kitchen counter
          D(black).box(0.5, 0.02, 0.5, x0 + t + 0.35, y0 + 0.93, zIn(depth - 0.8));
          if (W > 7) { put(1.2, 0.75, 0.8, W * 0.5, depth * 0.45, timber); put(2.0, 0.8, 0.85, W * 0.5, depth - 0.5, fabricWarm); }
          const su = clearOfDoor(W - 1.2, 0.7) ? W - 1.2 : W * 0.3;
          put(1.2, 1.9, 0.38, su, 0.25, timber);                                         // shelf by the front
        } else if (kind === "cafe") {
          put(Math.max(2, W - 3), 1.05, 0.7, W / 2, depth - 1.1, timber);
          D(steel).box(Math.max(2, W - 3), 0.04, 0.76, x0 + W / 2, y0 + 1.07, zIn(depth - 1.1));
          S(W - 1.2, 1.6, 0.3, x0 + W / 2, y0 + 1.2, zIn(depth - 0.15), steelDark);
          for (let k = 0; k < 3; k++) {
            const u = W * (0.22 + k * 0.28), dz = depth * 0.42;
            if (!clearOfDoor(u, 0.6) && dz < 1.8) continue;
            S(0.8, 0.74, 0.8, x0 + u, y0, zIn(dz), timber);
            for (const o of [-0.65, 0.65]) S(0.38, 0.46, 0.38, x0 + u + o, y0, zIn(dz), steelDark);
          }
          // Leave a through lane and a clear doorway between the two pavement tables.
          for (const u of [1.25, W - 1.25]) {
            if (clearOfDoor(u, 1.05)) cafeTable(x0 + u, y0, F - s * 1.15);
          }
        } else if (kind === "shop") {
          for (const u of [W * 0.34, W * 0.66]) put(0.55, 1.7, Math.max(1.4, depth - 2.4), u, depth / 2 + 0.5, steel);
          put(1.8, 0.95, 0.6, clearOfDoor(1.4, 1) ? 1.4 : W - 1.4, 1.4, timber);
          for (const u of [W * 0.34, W * 0.66]) for (const y of [0.55, 1.05, 1.55]) D(teal).box(0.62, 0.22, Math.max(1.2, depth - 2.6), x0 + u, y0 + y, zIn(depth / 2 + 0.5));
        } else if (kind === "clinic") {
          for (let k = 0; k < Math.max(1, Math.floor((W - 1) / 2.4)); k++) {
            const u = 1.4 + k * 2.4;
            put(0.95, 0.68, 2.0, u, depth - 1.1, white); D(fabric).box(0.85, 0.08, 1.9, x0 + u, y0 + 0.72, zIn(depth - 1.1));
            D(steel).box(0.03, 0.03, 2.2, x0 + u + 0.62, y0 + 2.2, zIn(depth - 1.1));
            S(0.03, 1.5, 1.4, x0 + u + 0.62, y0 + 0.67, zIn(depth - 1.5), plain("hr-curtain", 0xa9c7c2, { rough: .95 }), { ray: false });
          }
          put(0.5, 1.9, 1.2, W - 0.6, depth * 0.35, white);
        } else if (kind === "office") {
          const n = Math.max(1, Math.floor((W - 1) / 2.2));
          for (let k = 0; k < n; k++) {
            const u = (W / n) * (k + 0.5); if (!clearOfDoor(u, 0.8)) continue;
            put(1.5, 0.75, 0.75, u, depth * 0.55, white);
            const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.34), screens[(k + Math.floor(u)) % screens.length]);
            scr.position.set(x0 + u, y0 + 1.06, zIn(depth * 0.55 + 0.22)); scr.rotation.y = facing(s); scr.raycast = () => {}; kit.deco(scr);
            S(0.6, 0.38, 0.04, x0 + u, y0 + 0.87, zIn(depth * 0.55 + 0.25), black);
            S(0.5, 0.48, 0.5, x0 + u, y0, zIn(depth * 0.55 - 0.75), fabric);
          }
          put(W - 1.2, 1.3, 0.45, W / 2, depth - 0.25, steel);
        } else if (kind === "lab") {
          put(Math.max(2, W - 2.6), 0.92, 0.75, W / 2 + 0.3, depth * 0.38, white);
          put(0.6, 2.1, Math.max(1.4, depth - 1.5), W - t - 0.35, depth / 2 + 0.3, steel);
          // Hydroponic racks: trays of greens under grow lights.
          for (const y of [0.45, 1.05, 1.65]) { D(leafy).box(0.5, 0.16, Math.max(1.3, depth - 1.6), x0 + W - t - 0.35, y0 + y + 0.1, zIn(depth / 2 + 0.3)); D(growGlow).box(0.4, 0.03, Math.max(1.3, depth - 1.6), x0 + W - t - 0.35, y0 + y + 0.5, zIn(depth / 2 + 0.3)); }
          put(Math.max(2, W - 3.2), 0.92, 0.75, W / 2 - 0.2, depth - 0.55, white);
          S(1.2, 1.2, 0.7, x0 + W * 0.3, y0 + 0.95, zIn(depth - 0.55), steelDark);
        } else if (kind === "school") {
          for (let r = 0; r < 2; r++) for (let c = 0; c < Math.max(1, Math.floor((W - 2) / 1.6)); c++) {
            const u = 1.4 + c * 1.6, dz = 1.8 + r * 1.5; if (dz > depth - 1.2 || !clearOfDoor(u, 0.5) && dz < 2) continue;
            put(0.75, 0.68, 0.5, u, dz, timber); S(0.38, 0.42, 0.38, x0 + u, y0, zIn(dz + 0.45), teal);
          }
          const board = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(3.6, W - 1.5), 1.2), screens[3]);
          board.position.set(x0 + W / 2, y0 + 1.8, zIn(depth - 0.02)); board.rotation.y = facing(s); board.raycast = () => {}; kit.deco(board);
        } else if (kind === "laundry") {
          for (let u = 1.0; u < W - 0.6; u += 0.8) { if (!clearOfDoor(u, 0.4)) continue; put(0.7, 0.88, 0.68, u, depth - 0.45, white); D(black).cyl(0.2, 0.2, 0.02, x0 + u, y0 + 0.5, zIn(depth - 0.8), 16, Math.PI / 2); }
          put(1.6, 0.9, 0.8, W / 2, depth * 0.4, steel);
        } else if (kind === "workshop") {
          put(Math.min(3, W - 2), 0.92, 0.8, W / 2, depth - 0.5, steel);
          put(0.55, 2.0, Math.max(1.2, depth - 2), t + 0.35, depth / 2, steelDark);
          put(1.1, 1.4, 1.1, W - 1.2, depth * 0.4, orange);
          put(1.0, 0.8, 1.0, W * 0.45, depth * 0.35, timber);
        }
      }
      for (const s of [-1, 1]) { rowOf("T", s); rowOf("U", s); }

      // ── Side walls: the windows onto the spin axis ───────────────────────────────────
      for (const s of [-1, 1]) {
        const holes = [], z0 = s * ZW, z1 = s * (ZW + 0.6);
        for (let x = -XB; x < XB; x += 10) {
          holes.push([x + 1.2, x + 8.8, L3 + 0.9, L3 + 5.6, Math.min(z0, z1) - 0.1, Math.max(z0, z1) + 0.1]);
          const pane = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 4.7), glass); pane.position.set(x + 5, L3 + 3.25, s * (ZW + 0.3)); pane.raycast = () => {}; pane.renderOrder = 4; kit.deco(pane);
          kit.proxy(7.6, 4.7, 0.1, x + 5, L3 + 0.9, s * (ZW + 0.3));
          frames.box(7.7, 0.1, 0.5, x + 5, L3 + 0.95, s * (ZW + 0.3)).box(7.7, 0.1, 0.5, x + 5, L3 + 5.55, s * (ZW + 0.3)).box(0.08, 4.7, 0.3, x + 5, L3 + 3.25, s * (ZW + 0.3));
          // Benches facing the window.
          if ((x / 10) % 2 === 0) { S(2.4, 0.46, 0.5, x + 5, L3, s * (ZW - 3.2), timber); D(steelDark).box(2.2, 0.06, 0.06, x + 5, L3 + 0.2, s * (ZW - 3.2)); }
        }
        blk(-XB, XB, L3, SPRING + 0.4, z0, z1, hull, holes);
      }
      kit.deco(frames.mesh(steelDark, { shadow: true }));

      // ── The vault ────────────────────────────────────────────────────────────────────
      buildVault();

      // ── The sector bulkheads, and the ring beyond them ───────────────────────────────
      for (const e of [-1, 1]) bulkhead(e);
      buildContinuation();
      buildOutside();

      // ── Spoke plaza: the lift shaft, its balconies and bridges ───────────────────────
      buildSpoke();

      // ── The truss bridge across the park ─────────────────────────────────────────────
      buildTruss();

      // Two information kiosks on each long promenade. Set them against the
      // parapet between flights, with clearance to pass on the storefront side.
      for (const side of [-1, 1]) for (const x of [-50, 36]) {
        const z = side * 15.95;
        S(3.1, 1.0, 1.14, x, L1, z, teal);
        S(3.26, 0.09, 1.28, x, L1 + 1, z, timber);
        for (const dx of [-1.45, 1.45]) S(0.09, 1.42, 0.09, x + dx, L1 + 1.09, z, steelDark);
        S(3.42, 0.14, 1.48, x, L1 + 2.51, z, panel);
        S(3, 0.43, 0.09, x, L1 + 2.08, z + side * 0.5, steelDark);
        sign(x < 0 ? "TRANSIT  /  01" : "MARKET  /  02", 2.85, 0.36, x, L1 + 2.29, z + side * 0.56, facing(-side), SIGN_B);
      }

      // ── The town square: the market hall, the café terrace, the rill ─────────────────
      buildTown();

      // ── The works yard ───────────────────────────────────────────────────────────────
      buildYard();

      // ── The park: footbridges, benches, boulders, woods and lawns ────────────────────
      buildPark();

      kit.deco(rails.mesh(steel, { shadow: true }));
      kit.deco(lamps.mesh(steelDark, { shadow: true }));
      if (plantsList.length) kit.plants(plantsList, { variantsPer: 4, fullHeight: true });

      // ════════════════════════════════════════════════════════════════════════════════════
      function makeScreens() {
        const make = (draw) => {
          const c = document.createElement("canvas"); c.width = 256; c.height = 160;
          const g = c.getContext("2d"); draw(g);
          const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
          const m = new THREE.MeshStandardMaterial({ map: tx, emissiveMap: tx, emissive: 0xffffff, emissiveIntensity: 0.8, roughness: 0.3 });
          m.userData.shared = m.userData._cachedShared = true;
          return m;
        };
        const r = rngFor(500);
        return [
          make((g) => { g.fillStyle = "#06161c"; g.fillRect(0, 0, 256, 160); g.strokeStyle = "#58e0b4"; g.lineWidth = 2; g.beginPath(); for (let x = 0; x < 236; x += 4) { const y = 90 + Math.sin(x * 0.05) * 26 + (r() - 0.5) * 10; x ? g.lineTo(10 + x, y) : g.moveTo(10, y); } g.stroke(); g.fillStyle = "#cfeff6"; g.font = "bold 15px monospace"; g.fillText("O2 20.9%  CO2 0.04%", 10, 24); }),
          make((g) => { g.fillStyle = "#0c1420"; g.fillRect(0, 0, 256, 160); g.fillStyle = "#7fd0ff"; for (let i = 0; i < 9; i++) g.fillRect(14 + i * 26, 140 - (30 + r() * 90), 16, 30 + r() * 90); g.fillStyle = "#e8f2ff"; g.font = "bold 14px monospace"; g.fillText("WATER RECLAIM  98.6%", 10, 22); }),
          make((g) => { g.fillStyle = "#10161a"; g.fillRect(0, 0, 256, 160); g.strokeStyle = "#7fe3ff"; g.lineWidth = 2; g.beginPath(); g.arc(128, 86, 54, 0, TAU); g.stroke(); g.beginPath(); g.arc(128, 86, 8, 0, TAU); g.stroke(); g.fillStyle = "#ffd36b"; g.beginPath(); g.arc(128 + 54 * Math.cos(1), 86 + 54 * Math.sin(1), 5, 0, TAU); g.fill(); g.fillStyle = "#e9fbff"; g.font = "13px monospace"; g.fillText("RING 640 m   1.00 g", 10, 20); g.fillText("SPIN 50.8 s", 10, 152); }),
          make((g) => { g.fillStyle = "#1f3a30"; g.fillRect(0, 0, 256, 160); g.strokeStyle = "rgba(240,240,230,.85)"; g.lineWidth = 2; g.font = "18px serif"; g.fillStyle = "rgba(240,240,230,.9)"; g.fillText("ω = √(g / r)", 20, 50); g.fillText("T = 2π √(r / g)", 20, 84); g.fillText("= 50.8 s", 60, 116); g.beginPath(); g.arc(200, 100, 30, 0, TAU); g.stroke(); }),
        ];
      }

      function buildVault() {
        const hullV = hull.clone(); hullV.side = THREE.DoubleSide; hullV.userData = { ...hull.userData, shared: false, _cachedShared: false };
        const pos = [], uv = [], nor = [], gpos = [], gnor = [];
        const arcLen = (z) => VR * Math.asin(z / VR);
        const inward = (z) => { const y = vaultY(z); return [-z / VR, (VC - y) / VR]; };   // toward the arc's centre: down and in
        const collar = (x, z) => x > SPOKE.x - 9 && x < SPOKE.x + 9 && Math.abs(z) < 9;
        const lightStrips = kit.batch(2);
        for (let x = -XB; x < XB; x += 10) for (let z = -ZW; z < ZW - 1e-6; z += 2) {
          const za = z, zb = z + 2, ya = vaultY(za), yb = vaultY(zb), zc = (za + zb) / 2;
          const glazed = Math.abs(zc) < GLAZE && !collar(x + 5, zc);
          const [na, nya] = inward(za), [nb, nyb] = inward(zb);
          const quad = [[x, ya, za, na, nya, arcLen(za)], [x + 10, ya, za, na, nya, arcLen(za)], [x + 10, yb, zb, nb, nyb, arcLen(zb)], [x, yb, zb, nb, nyb, arcLen(zb)]];
          const P = glazed ? gpos : pos, Nn = glazed ? gnor : nor;
          for (const k of [0, 1, 2, 0, 2, 3]) {
            const [px, py, pz, nz, ny, al] = quad[k];
            P.push(px, py, pz); Nn.push(0, ny, nz);
            if (!glazed) uv.push(px / 4, al / 4);
          }
          if (!glazed && Math.abs(zc) > GLAZE + 2 && Math.abs(zc) % 8 < 2) {
            const [ix, iy] = inward(zc);
            lightStrips.box(8.6, 0.06, 0.34, x + 5, vaultY(zc) + iy * 0.08, zc + ix * 0.08, 0, 0, 0);
          }
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
        const vm = new THREE.Mesh(geo, hullV); vm.castShadow = vm.receiveShadow = true; vm.raycast = () => {}; kit.deco(vm);
        const gg = new THREE.BufferGeometry();
        gg.setAttribute("position", new THREE.Float32BufferAttribute(gpos, 3)); gg.setAttribute("normal", new THREE.Float32BufferAttribute(gnor, 3));
        const gm = new THREE.Mesh(gg, glass); gm.castShadow = false; gm.raycast = () => {}; gm.renderOrder = 5; kit.deco(gm);
        kit.deco(lightStrips.mesh(lampCool));
        // Ribs every 10 m down to the gallery floor, and the glazing bars between them.
        for (let x = -XB; x <= XB; x += 10) {
          for (let z = -ZW; z < ZW - 1e-6; z += 2) {
            const p = (zz) => { const [ix, iy] = inward(zz); return [x, vaultY(zz) + iy * 0.5, zz + ix * 0.5]; };
            kit.panel(steelDark, p(z), p(z + 2), 0.42, 0.9);
          }
          for (const s of [-1, 1]) S(0.6, SPRING - L3, 0.5, x, L3, s * (ZW - 0.25), steelDark);
        }
        for (let x = -XB; x < XB; x += 10) for (let z = -GLAZE; z <= GLAZE + 1e-6; z += 2) {
          if (collar(x + 5, z)) continue;
          const [ix, iy] = inward(z), y = vaultY(z) + iy * 0.06, zz = z + ix * 0.06;
          kit.panel(steel, [x, y, zz], [x + 10, y, zz], 0.08, 0.12);
          if (z < GLAZE) for (const dx of [2.5, 5, 7.5]) { const [ix2, iy2] = inward(z + 1); kit.panel(steel, [x + dx, y, zz], [x + dx, vaultY(z + 2) + iy2 * 0.06, z + 2 + ix2 * 0.06], 0.07, 0.1); }
        }
        // Collision under the vault (for the jet harness): strips that follow it.
        for (let z = -ZW; z < ZW; z += .5) {
          const ylo = Math.min(vaultY(z), vaultY(z + .5));
          const yhi = Math.max(vaultY(z), vaultY(z + .5));
          HB(2 * XB, yhi - ylo + .24, .5, 0, ylo - .12, z + .25, "metal", true);
          for (let x = -XB; x <= XB; x += 10)
            HB(.42, yhi - ylo + .91, .5, x, ylo - .94, z + .25, "metal", true);
        }
      }

      function bulkhead(e) {
        const xi = e * XB, xd = (a, b) => [Math.min(xi + e * a, xi + e * b), Math.max(xi + e * a, xi + e * b)];
        HB(3.5, 60, 2 * ZW + 2, e * (XB + 1.75), -3, 0, "metal", true);
        // The solid lower wall, stepped with the terraces; above it the glazed screen up to the vault.
        const bands = [[0, ZR, 11], [ZR, ZT1, L2], [ZT1, ZU1, L3], [ZU1, ZW, L3 + 5]];
        const bottomAt = (z) => { const a = Math.abs(z); for (const [z0, z1, top] of bands) if (a <= z1) return top; return L3 + 5; };
        for (const [z0, z1, top] of bands) for (const s of [-1, 1]) {
          const [za, zb] = zr(s, z0, z1);
          const base = z0 === 0 ? -1 : z0 === ZR ? L1 - 0.2 : z0 === ZT1 ? L2 - 0.2 : L3 - 0.2;
          skin(hullDark, ...xd(0, 0.6), base, top, za, zb);
          D(steel).box(0.7, 0.3, zb - za, xi + e * 0.25, top + 0.1, (za + zb) / 2);
        }
        // The sector door in the park: two leaves, a proud frame, chevrons.
        const frameX = xi - e * 0.3;
        S(0.6, 10.4, 1.2, frameX, 0, -8.6, steelDark); S(0.6, 10.4, 1.2, frameX, 0, 8.6, steelDark); S(0.6, 1.2, 18.4, frameX, 9.2, 0, steelDark);
        skin(orange, ...xd(0.04, 0.4), 0, 9.2, -8, 8);
        D(steelDark).box(0.4, 9.2, 0.2, xi + e * 0.02, 4.6, 0);
        const chev = document.createElement("canvas"); chev.width = 512; chev.height = 64;
        { const g = chev.getContext("2d"); g.fillStyle = "#1a1c20"; g.fillRect(0, 0, 512, 64); g.fillStyle = "#e8b820"; for (let x = -64; x < 576; x += 64) { g.beginPath(); g.moveTo(x, 64); g.lineTo(x + 32, 0); g.lineTo(x + 64, 0); g.lineTo(x + 32, 64); g.fill(); } }
        const ct = new THREE.CanvasTexture(chev); ct.colorSpace = THREE.SRGBColorSpace; ct.wrapS = THREE.RepeatWrapping; ct.repeat.set(4, 1);
        const band = new THREE.Mesh(new THREE.PlaneGeometry(16, 0.9), new THREE.MeshStandardMaterial({ map: ct, roughness: 0.6 }));
        band.position.set(xi - e * 0.02, 1.0, 0); band.rotation.y = -e * Math.PI / 2; band.raycast = () => {}; kit.deco(band);
        sign(e > 0 ? "SECTOR 4 · SEALED" : "SECTOR 2 · SEALED", 7, 0.9, xi - e * 0.62, 9.8, 0, -e * Math.PI / 2, SIGN_W);
        for (const s of [-1, 1]) for (const z of [7.4]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.3, 0.3), new THREE.MeshBasicMaterial({ color: 0xff3a2a })); l.position.set(xi - e * 0.62, 8.6, s * z); l.raycast = () => {}; kit.deco(l); }
        // A pressure door on each step, closed.
        for (const s of [-1, 1]) for (const [zc, y] of [[(ZR + ZT0) / 2 + 0.3, L1], [(ZT1 + ZU0) / 2, L2], [(ZU1 + ZW) / 2, L3]]) {
          S(0.4, 3.2, 0.3, xi - e * 0.2, y, s * zc - 1.45, steelDark); S(0.4, 3.2, 0.3, xi - e * 0.2, y, s * zc + 1.45, steelDark); S(0.4, 0.4, 3.2, xi - e * 0.2, y + 2.8, s * zc, steelDark);
          skin(orange, ...xd(0.02, 0.3), y, y + 2.8, s * zc - 1.3, s * zc + 1.3);
          sign("SEALED", 1.6, 0.4, xi - e * 0.42, y + 1.6, s * zc, -e * Math.PI / 2, SIGN_W);
        }
        // The screen: glass in the outline between the lower wall and the vault, on a grid of steel bars.
        const sh = new THREE.Shape();
        const outline = [];
        for (let z = -ZW; z <= ZW + 1e-6; z += 2) outline.push([z, vaultY(z) - 0.1]);
        const steps = [[ZW, L3 + 5], [ZU1, L3 + 5], [ZU1, L3], [ZT1, L3], [ZT1, L2], [ZR, L2], [ZR, 11], [-ZR, 11], [-ZR, L2], [-ZT1, L2], [-ZT1, L3], [-ZU1, L3], [-ZU1, L3 + 5], [-ZW, L3 + 5]];
        outline.push(...steps);
        outline.forEach(([z, y], i) => (i ? sh.lineTo(z, y) : sh.moveTo(z, y)));
        const sg = new THREE.ShapeGeometry(sh);
        sg.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-1, 0, 0)).setPosition(xi + e * 0.35, 0, 0));
        const screen = new THREE.Mesh(sg, glass); screen.raycast = () => {}; screen.renderOrder = 4; screen.castShadow = false; kit.deco(screen);
        const bars = kit.batch(2);
        for (let z = -ZW + 4; z < ZW - 1; z += 4) { const y0 = bottomAt(z), y1 = vaultY(z); if (y1 - y0 > 0.3) bars.box(0.4, y1 - y0, 0.22, xi + e * 0.35, (y0 + y1) / 2, z); }
        for (let y = 12; y < CROWN; y += 3) {
          const zm = Math.sqrt(Math.max(0, VR * VR - (y - VC) ** 2));
          let run = null;
          for (let z = -zm; z <= zm + 0.01; z += 0.5) {
            const ok = bottomAt(z) < y - 0.1 && z < zm;
            if (ok && run == null) run = z; else if (!ok && run != null) { bars.box(0.36, 0.18, z - run, xi + e * 0.35, y, (z + run) / 2); run = null; }
          }
        }
        kit.deco(bars.mesh(steelDark, { shadow: true }));
      }

      /** The tube's inside surface, as a cross-section (z, y) the ring continuation is turned from. */
      function profile() {
        const P = [];
        const side = (s) => {
          const pts = [[ZW, SPRING], [ZW, L3], [ZU0, L3], [ZU0, L2], [ZT0, L2], [ZT0, L1], [ZR, L1], [ZR, 0.9]].map(([a, y]) => [s * a, y]);
          return s < 0 ? pts : pts.reverse();
        };
        const bandOf = (a, b) => {
          const [za, ya] = a, [zb, yb] = b, flat = Math.abs(ya - yb) < 0.01, az = Math.max(Math.abs(za), Math.abs(zb));
          if (flat) return Math.abs(ya - 0.9) < 0.01 ? "park" : ya > L3 - 0.01 ? (az > ZU1 ? "gallery" : "roof") : "paving";
          return Math.abs(za) > ZW - 0.01 ? "side" : Math.abs(za) < ZR + 0.01 ? "wall" : "front";
        };
        const north = side(-1), south = side(1);
        const seq = [...north, [-ZR + 0.01, 0.9], ...[[ZR - 0.01, 0.9]], ...south];
        for (let i = 0; i + 1 < seq.length; i++) P.push({ a: seq[i], b: seq[i + 1], band: bandOf(seq[i], seq[i + 1]) });
        for (let z = ZW; z > -ZW + 1e-6; z -= 4) P.push({ a: [z, vaultY(z)], b: [z - 4, vaultY(z - 4)], band: Math.abs(z - 2) < GLAZE ? "glaze" : "vault" });
        return P;
      }
      /** Canvas textures for the far reaches of the ring (drawn unlit, in the haze). */
      function farTextures() {
        const make = (w, h, draw, rep = [1, 1]) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); t.anisotropy = 4; return t; };
        const r = rngFor(71);
        return {
          park: make(256, 256, (g, w, h) => { g.fillStyle = "#5d7a40"; g.fillRect(0, 0, w, h); for (let i = 0; i < 140; i++) { g.fillStyle = r() < 0.5 ? "#3e5a2a" : "#4a6a32"; g.beginPath(); g.arc(r() * w, r() * h, 6 + r() * 14, 0, TAU); g.fill(); } g.fillStyle = "#a89f8e"; g.fillRect(0, h * 0.22, w, 5); g.fillRect(0, h * 0.74, w, 5); g.fillStyle = "#4b6670"; g.fillRect(0, h * 0.5, w, 7); }),
          paving: make(64, 64, (g, w, h) => { g.fillStyle = "#b9b2a6"; g.fillRect(0, 0, w, h); g.fillStyle = "#a59e92"; for (let i = 0; i < 8; i++) g.fillRect(0, i * 8, w, 1); }),
          roof: make(64, 64, (g, w, h) => { g.fillStyle = "#a8a296"; g.fillRect(0, 0, w, h); }),
          gallery: make(64, 64, (g, w, h) => { g.fillStyle = "#8a6a4a"; g.fillRect(0, 0, w, h); }),
          front: make(256, 64, (g, w, h) => { g.fillStyle = "#d6d0c2"; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 32) { const lit = r() < 0.6; g.fillStyle = lit ? "#e9c98e" : "#3a4652"; g.fillRect(x + 6, 18, 20, 28); g.fillStyle = "#7a7468"; g.fillRect(x, 0, 2, h); } g.fillStyle = "#9a9384"; g.fillRect(0, 56, w, 8); }),
          wall: make(64, 64, (g, w, h) => { g.fillStyle = "#a9a59c"; g.fillRect(0, 0, w, h); g.fillStyle = "#97938a"; g.fillRect(0, 0, w, 4); }),
          side: make(128, 64, (g, w, h) => { g.fillStyle = "#9da3a9"; g.fillRect(0, 0, w, h); g.fillStyle = "#0c1018"; g.fillRect(8, 10, w - 16, h - 22); }),
          vault: make(128, 128, (g, w, h) => { g.fillStyle = "#8d949b"; g.fillRect(0, 0, w, h); g.fillStyle = "#7c838a"; for (let i = 0; i < 8; i++) g.fillRect(0, i * 16, w, 1); g.fillStyle = "#e6f0f6"; g.fillRect(0, 60, w, 6); g.fillStyle = "#3c4046"; g.fillRect(0, 0, 6, h); }),
          glaze: make(64, 64, (g, w, h) => { g.fillStyle = "#0a0f19"; g.fillRect(0, 0, w, h); g.fillStyle = "#3c4046"; g.fillRect(0, 0, 3, h); g.fillRect(0, 0, w, 2); }),
        };
      }

      /** The ring past each bulkhead: the same tube turned up toward the hub, out to where the haze closes it. */
      function buildContinuation() {
        const tex = farTextures(), prof = profile(), PHI = 0.62, NPHI = 64, XC = XB + 0.6;
        const mats = {};
        const matFor = (band) => mats[band] || (mats[band] = new THREE.MeshBasicMaterial({ map: tex[band], side: THREE.DoubleSide, fog: true }));
        for (const e of [-1, 1]) {
          const byBand = new Map();
          for (const { a, b, band } of prof) {
            const L = Math.hypot(b[0] - a[0], b[1] - a[1]), sub = Math.max(1, Math.ceil(L / 4));
            let list = byBand.get(band); if (!list) byBand.set(band, list = { pos: [], uv: [] });
            for (let k = 0; k < sub; k++) for (let i = 0; i < NPHI; i++) {
              const f0 = k / sub, f1 = (k + 1) / sub, p0 = i / NPHI * PHI, p1 = (i + 1) / NPHI * PHI;
              const corner = (f, p) => {
                const z = lerp(a[0], b[0], f), y = lerp(a[1], b[1], f), rho = R - y;
                return [e * (XC + rho * Math.sin(p)), R - rho * Math.cos(p), z, (R * p) / 8, (L * f) / (band === "front" ? 5 : band === "park" ? 30 : band === "side" ? 6.5 : 4)];
              };
              const q = [corner(f0, p0), corner(f0, p1), corner(f1, p1), corner(f1, p0)];
              for (const j of [0, 1, 2, 0, 2, 3]) { list.pos.push(q[j][0], q[j][1], q[j][2]); list.uv.push(q[j][3], q[j][4]); }
            }
          }
          for (const [band, { pos, uv }] of byBand) {
            const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
            const m = new THREE.Mesh(g, matFor(band)); m.raycast = () => {}; m.frustumCulled = false; kit.deco(m);
          }
          // Where the haze closes it: a cap of the haze colour across the tube.
          const sh = new THREE.Shape(); prof.forEach(({ a }, i) => (i ? sh.lineTo(a[0], a[1]) : sh.moveTo(a[0], a[1])));
          const cap = new THREE.ShapeGeometry(sh);
          const rho0 = R;
          cap.applyMatrix4(new THREE.Matrix4().makeTranslation(0, -R, 0));
          cap.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0)));
          cap.applyMatrix4(new THREE.Matrix4().makeRotationZ(e * PHI));
          cap.applyMatrix4(new THREE.Matrix4().makeTranslation(e * XC, R, 0));
          void rho0;
          const cm = new THREE.Mesh(cap, new THREE.MeshBasicMaterial({ color: 0xc6cdd2, side: THREE.DoubleSide, fog: true })); cm.raycast = () => {}; kit.deco(cm);
        }
      }

      /** The rest of the ring seen from outside through the glazing: the far side overhead, the hub, the spokes. */
      function buildOutside() {
        const XC = XB + 0.6;
        // The ring is a racetrack: this straight sector, a half-turn of radius R off each end, the far straight overhead.
        const frames = [];
        const NA = 140;
        for (let i = 0; i <= NA; i++) { const p = i / NA * Math.PI; frames.push({ x: XC + R * Math.sin(p), y: R - R * Math.cos(p), nx: -Math.sin(p), ny: Math.cos(p) }); }
        for (let i = 1; i < 16; i++) { const x = XC - (2 * XC) * i / 16; frames.push({ x, y: 2 * R, nx: 0, ny: -1 }); }
        for (let i = 0; i <= NA; i++) { const p = Math.PI + i / NA * Math.PI; frames.push({ x: -XC + R * Math.sin(p), y: R - R * Math.cos(p), nx: -Math.sin(p), ny: Math.cos(p) }); }
        const c = document.createElement("canvas"); c.width = 512; c.height = 256;
        const g = c.getContext("2d"), r = rngFor(19);
        // Across v: side (0-.2), vault plating (.2-.38), glazing showing the lit park through it (.38-.62), plating, side.
        g.fillStyle = "#7e858d"; g.fillRect(0, 0, 512, 256);
        g.fillStyle = "#a3aab1"; g.fillRect(0, 52, 512, 46); g.fillRect(0, 158, 512, 46);
        for (let x = 0; x < 512; x += 32) { g.fillStyle = "#6a7078"; g.fillRect(x, 52, 2, 152); }
        const gl = g.createLinearGradient(0, 98, 0, 158); gl.addColorStop(0, "#56603e"); gl.addColorStop(0.5, "#6d7a4a"); gl.addColorStop(1, "#56603e");
        g.fillStyle = gl; g.fillRect(0, 98, 512, 60);
        for (let i = 0; i < 220; i++) { g.fillStyle = r() < 0.5 ? "#3f4a2c" : "#8a8a70"; g.fillRect(r() * 512, 98 + r() * 60, 3 + r() * 8, 2 + r() * 5); }
        for (let x = 0; x < 512; x += 16) { g.fillStyle = "rgba(20,26,34,.6)"; g.fillRect(x, 98, 1, 60); }
        for (let x = 4; x < 512; x += 12) { g.fillStyle = r() < 0.6 ? "#f2d79a" : "#2a3038"; g.fillRect(x, 16, 4, 6); g.fillRect(x, 234, 4, 6); }
        const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.wrapS = THREE.RepeatWrapping; tx.anisotropy = 8;
        // Cross-section outside: up the -z side, over the vault, down the +z side.
        const xs = [[-ZW - 1.5, -3, 0], [-ZW - 1.5, SPRING + 1.5, 0.2]];
        for (let k = 0; k <= 24; k++) { const z = -ZW + k * (2 * ZW / 24); const vv = 0.2 + 0.6 * k / 24; xs.push([z * (ZW + 1.5) / ZW, vaultY(z) + 1.5, vv]); }
        xs.push([ZW + 1.5, SPRING + 1.5, 0.8], [ZW + 1.5, -3, 1]);
        const pos = [], uv = [], col = [];
        let along = 0;
        for (let i = 0; i + 1 < frames.length; i++) {
          const f0 = frames[i], f1 = frames[i + 1], seg = Math.hypot(f1.x - f0.x, f1.y - f0.y);
          for (let k = 0; k + 1 < xs.length; k++) {
            const P = (f, [z, y, v], u) => [f.x + f.nx * y, f.y + f.ny * y, z, u, v];
            const shade = (k <= 1 ? 0.55 : k >= xs.length - 3 ? 1.0 : 0.82);
            const q = [P(f0, xs[k], along / 40), P(f1, xs[k], (along + seg) / 40), P(f1, xs[k + 1], (along + seg) / 40), P(f0, xs[k + 1], along / 40)];
            for (const j of [0, 1, 2, 0, 2, 3]) { pos.push(q[j][0], q[j][1], q[j][2]); uv.push(q[j][3], q[j][4]); col.push(shade, shade, shade); }
          }
          along += seg;
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
        const ringMat = new THREE.MeshBasicMaterial({ map: tx, vertexColors: true, fog: false, side: THREE.DoubleSide });
        const ring = new THREE.Mesh(geo, ringMat); ring.raycast = () => {}; ring.frustumCulled = false; kit.deco(ring);
        // The hub on the axis and the four spokes to it.
        const hubMat = new THREE.MeshBasicMaterial({ color: 0x8e959c, fog: false });
        const hubDark = new THREE.MeshBasicMaterial({ color: 0x4a5058, fog: false });
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(42, 42, 96, 48, 1), hubMat); hub.rotation.x = Math.PI / 2; hub.position.set(0, R, 0); hub.raycast = () => {}; kit.deco(hub);
        for (const z of [-50, 50]) { const ring2 = new THREE.Mesh(new THREE.CylinderGeometry(30, 42, 8, 48, 1), hubDark); ring2.rotation.x = Math.PI / 2; ring2.position.set(0, R, z + Math.sign(z) * 4); ring2.raycast = () => {}; kit.deco(ring2); }
        const band = new THREE.Mesh(new THREE.CylinderGeometry(43, 43, 6, 48, 1, true), new THREE.MeshBasicMaterial({ color: 0xf0e6c8, fog: false, side: THREE.DoubleSide })); band.rotation.x = Math.PI / 2; band.position.set(0, R, 0); band.raycast = () => {}; kit.deco(band);
        const spokeMat = new THREE.MeshBasicMaterial({ color: 0x9aa1a8, fog: false });
        const spokes = [[SPOKE.x, CROWN + 1.5], [-SPOKE.x, 2 * R - CROWN - 1.5], [XC + R - CROWN - 1.5, R], [-XC - R + CROWN + 1.5, R]];
        const hubC = new THREE.Vector3(0, R, 0);
        for (const [x, y] of spokes) {
          const a = new THREE.Vector3(x, y, 0), dir = hubC.clone().sub(a), len = dir.length() - 40;
          dir.normalize();
          const m = new THREE.Mesh(new THREE.CylinderGeometry(SPOKE.r, SPOKE.r, len, 24, 1, true), spokeMat);
          m.position.copy(a.clone().addScaledVector(dir, len / 2)); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir); m.raycast = () => {}; kit.deco(m);
          for (let k = 1; k < 6; k++) { const rg = new THREE.Mesh(new THREE.CylinderGeometry(SPOKE.r + 0.8, SPOKE.r + 0.8, 3, 24, 1, true), hubDark); rg.position.copy(a.clone().addScaledVector(dir, len * k / 6)); rg.quaternion.copy(m.quaternion); rg.raycast = () => {}; kit.deco(rg); }
        }
        // Navigation lights on the hub.
        const blink = [];
        for (const [x, z] of [[0, -48], [0, 48], [-42, 0], [42, 0]]) { const sp = sprite(0xff4030, 9, x, R - 43, z, 0.9); sp.material.fog = false; kit.deco(sp); blink.push(sp); }
        world.tick((dt, t) => { const on = (t % 2) < 0.18; for (const b of blink) b.material.opacity = on ? 0.95 : 0.08; });
      }

      function buildSpoke() {
        const { x: sx, r } = SPOKE;
        const shaftMat = hull.clone(); shaftMat.userData = { ...hull.userData, shared: false, _cachedShared: false };
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r, r, CROWN + 4, 56, 1, true), shaftMat);
        shaft.position.set(sx, (CROWN + 4) / 2 - 1, 0); shaft.castShadow = shaft.receiveShadow = true; shaft.raycast = () => {}; kit.deco(shaft);
        kit.latheCollider([[r, 0], [r, CROWN + 4]], sx, -1, 0, { solid: true, surface: "metal" });
        const collars = kit.batch(2);
        for (const y of [0.25, L1 + 4.2, L2 + 4.2, 19, 24, 29]) collars.cyl(r + 0.18, r + 0.18, 0.5, sx, y, 0, 56);
        collars.cyl(r + 1.6, r + 1.6, 1.2, sx, CROWN - 0.4, 0, 56);
        kit.latheCollider([[r + 1.6, 0], [r + 1.6, 1.2]], sx, CROWN - 1, 0, { solid: true, surface: "metal" });
        kit.deco(collars.mesh(steelDark, { shadow: true }));
        // Lift doors at the plaza (east face) and on each balcony; an indicator board over each, on the shared clock.
        const board = document.createElement("canvas"); board.width = 512; board.height = 160;
        const bt = new THREE.CanvasTexture(board); bt.colorSpace = THREE.SRGBColorSpace;
        const bm = new THREE.MeshBasicMaterial({ map: bt });
        let shown = -1;
        const drawBoard = (t) => {
          const cyc = t % 120, g = board.getContext("2d");
          // The car rides 607 m to the hub in 50 s, waits 10 s, comes back down.
          const up = cyc < 50 ? cyc / 50 : cyc < 60 ? 1 : cyc < 110 ? 1 - (cyc - 60) / 50 : 0;
          const next = cyc < 110 ? Math.ceil(110 - cyc) : 0;
          g.fillStyle = "#0b1218"; g.fillRect(0, 0, 512, 160);
          g.fillStyle = "#f2c86a"; g.font = "bold 34px sans-serif"; g.fillText("SPOKE 3 · HUB LIFT", 18, 44);
          g.fillStyle = "#cfe6ee"; g.font = "26px monospace"; g.fillText(next ? `CAR DUE  ${Math.floor(next / 60)}:${String(next % 60).padStart(2, "0")}` : "CAR AT PLAZA", 18, 92);
          g.fillText(`${(1 - up * 0.98).toFixed(2)} g`, 380, 92);
          g.strokeStyle = "#4d6470"; g.lineWidth = 3; g.strokeRect(18, 118, 476, 22);
          g.fillStyle = "#7fe3ff"; g.fillRect(20 + up * 440, 120, 34, 18);
          bt.needsUpdate = true;
        };
        world.tick((dt, t) => { const k = Math.floor(t); if (k !== shown) { shown = k; drawBoard(t); } });
        for (const [y, ang] of [[0, 0], [L1, Math.PI], [L2, Math.PI / 2]]) {
          const cx = sx + Math.cos(ang) * (r + 0.05), cz = -Math.sin(ang) * (r + 0.05);
          const grp = new THREE.Group(); grp.position.set(cx, y, cz); grp.rotation.y = ang + Math.PI / 2;
          const leafM = steel;
          for (const o of [-0.62, 0.62]) { const lf = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.6, 0.12), leafM); lf.position.set(o, 1.3, 0.02); grp.add(lf); }
          const fr = new THREE.Mesh(new THREE.BoxGeometry(2.9, 3.1, 0.3), steelDark); fr.position.set(0, 1.55, -0.1); grp.add(fr);
          const bd = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.5), bm); bd.position.set(0, 3.0, 0.1); grp.add(bd);
          grp.traverse((o) => { if (o.isMesh) { o.raycast = () => {}; o.castShadow = true; } });
          kit.deco(grp);
        }
        const lobby = new THREE.PointLight(0xfff0d8, 26, 26, 2); lobby.position.set(sx + r + 3, 3.4, 0); kit.light(lobby);
        // The balconies round the shaft at L1 and L2, with a rail that opens onto each bridge.
        for (const y of [L1, L2]) {
          const ring = new THREE.Mesh(new THREE.RingGeometry(r, 10, 64, 1), grate); ring.rotation.x = -Math.PI / 2; ring.position.set(sx, y + 0.005, 0); ring.receiveShadow = true; ring.raycast = () => {}; kit.deco(ring);
          const under = new THREE.Mesh(new THREE.CylinderGeometry(10, 10, 0.3, 64, 1, true), steelDark); under.position.set(sx, y - 0.15, 0); under.raycast = () => {}; kit.deco(under);
          const lid = new THREE.Mesh(new THREE.RingGeometry(r, 10, 64, 1), steelDark); lid.rotation.x = Math.PI / 2; lid.position.set(sx, y - 0.3, 0); lid.raycast = () => {}; kit.deco(lid);
          kit.latheCollider([[10, 0], [10, 0.3]], sx, y - 0.3, 0, { solid: true, surface: "metal" });
          const openings = y === L1 ? [Math.PI / 2, -Math.PI / 2, 0] : [Math.PI / 2, -Math.PI / 2];
          const n = 120;
          for (let k = 0; k < n; k++) {
            const a = (k + 0.5) / n * TAU;
            if (openings.some((o) => Math.abs(Math.atan2(Math.sin(a - o), Math.cos(a - o))) < 0.16)) continue;
            const px = sx + Math.cos(a) * 9.9, pz = Math.sin(a) * 9.9;
            const at = (j, h) => [sx + Math.cos(j * TAU / n) * 9.9, y + h, Math.sin(j * TAU / n) * 9.9];
            for (const h of [0.52, 1.05]) rails.beam(at(k, h), at(k + 1, h), 0.08);
            HB(0.52, 1.08, 0.52, px, y, pz, "metal", false);
            if (k % 3 === 0) rails.box(0.05, 1.05, 0.05, px, y + 0.52, pz);
          }
          for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; handrail([sx + Math.cos(a) * r, y - 2.2, Math.sin(a) * r], [sx + Math.cos(a) * 9.6, y - 0.3, Math.sin(a) * 9.6], 0.16); }
        }
        // Bridges to the terraces: at L1 to the promenades, at L2 to the roofs of the first row.
        for (const s of [-1, 1]) for (const [y, z1] of [[L1, ZR + 0.28], [L2, ZT0]]) {   // the L1 deck stops 2 cm inside the balcony wall's far face
          const z0 = 9.6, zc = s * (z0 + z1) / 2, len = z1 - z0;
          S(2.8, 0.29, len, sx, y - 0.29, zc, grate);                                  // 1 cm over the balcony's lid
          for (const ex of [sx - 1.45, sx + 1.45]) rail(ex, Math.min(s * z0, s * z1), ex, Math.max(s * z0, s * z1), y);
          D(steelDark).box(0.25, 0.5, len, sx - 1.3, y - 0.55, zc).box(0.25, 0.5, len, sx + 1.3, y - 0.55, zc);
        }
        // Stairs from the plaza up to the L1 balcony.
        kit.stair({ x: sx + 15.15, z: 0, dir: "-x", w: 1.8, y0: 0, y1: L1, run: 0.34, m: conc });
        for (const s of [-1, 1]) { rails.beam([sx + 15.1, 1.0, s * 0.98], [sx + 10, L1 + 1.0, s * 0.98], 0.05); for (let i = 0; i < 15; i += 2) HB(0.34, 1.0, 0.1, sx + 15.15 - 0.34 * i - 0.17, 0.3 * (i + 1), s * 0.98, "metal", false); }
        // The plaza: benches round the shaft, planters with trees, a kiosk.
        for (let k = 0; k < 6; k++) {
          const a = k / 6 * TAU + 0.5; if (Math.abs(Math.sin(a)) < 0.35 && Math.cos(a) > 0) continue;
          const px = sx + Math.cos(a) * 12.5, pz = Math.sin(a) * 12.5;
          S(1.6, 0.6, 1.6, px, 0, pz, conc); D(soil).box(1.4, 0.04, 1.4, px, 0.6, pz);
          plantsList.push({ species: "birch", x: px, z: pz, y: 0.6, scale: 0.55 + prnd() * 0.15 });
        }
        S(3.2, 2.6, 2.2, -74, 0, 10, teal); kit.panel(steel, [-74, 2.75, 8.6], [-74, 2.75, 11.4], 3.8, 0.08); sign("TRANSIT · INFO", 2.6, 0.5, -74, 2.2, 8.88, Math.PI, SIGN_B);
        S(2.4, 0.46, 0.55, -56, 0, -11, timber); S(2.4, 0.46, 0.55, -56, 0, 11, timber);
      }

      function buildTruss() {
        const x0 = -1.5, x1 = 1.5, y = L3, z0 = -ZU0, z1 = ZU0, len = z1 - z0;       // ends at the roofs' front edge
        S(3, 0.35, len, 0, y - 0.35, 0, grate);
        const tr = kit.batch(2);
        for (const x of [x0, x1]) {
          tr.box(0.22, 0.22, len, x, y + 1.3, 0).box(0.22, 0.3, len, x, y - 0.2, 0);
          HB(0.24, 1.35, len, x, y, 0, "metal", false);
          for (let z = z0; z < z1 - 0.1; z += len / 20) {
            tr.box(0.14, 1.5, 0.14, x, y + 0.55, z);
            tr.beam([x, y - 0.1, z], [x, y + 1.25, z + len / 20], 0.1);
          }
        }
        for (let z = z0; z < z1 - 0.1; z += len / 20) tr.box(3, 0.16, 0.16, 0, y - 0.3, z);
        // Hangers from the vault, and the middle pier down to the park.
        for (const z of [-20, -10, 10, 20]) for (const x of [x0, x1]) S(0.06, vaultY(z) - y - 2.3, 0.06, x, y + 1.4, z, steel);
        kit.deco(tr.mesh(steel, { shadow: true }));
        const g = G(PIER.x, PIER.z);
        S(1.1, y - 0.35 - g + 0.6, 1.1, PIER.x, g - 0.6, PIER.z, steelDark);
        S(1.8, 0.4, 1.8, PIER.x, g - 0.2, PIER.z, conc);
        S(3.4, 0.5, 1.6, 0, y - 0.85, PIER.z, steelDark);
      }

      function cafeTable(x, y, z, parasol = false) {
        // Slatted seats and backs, pedestal legs and a round tabletop.
        D(timber).cyl(0.51, 0.51, 0.08, x, y + 0.74, z, 16);
        D(steel).cyl(0.07, 0.11, 0.7, x, y + 0.35, z, 8).cyl(0.29, 0.29, 0.06, x, y + 0.03, z, 12);
        HB(0.94, 0.08, 0.94, x, y + 0.70, z, "wood");
        HB(0.2, 0.7, 0.2, x, y, z);
        for (const side of [-1, 1]) {
          const cx = x + side * 0.78;
          D(fabric).box(0.42, 0.085, 0.44, cx, y + 0.44, z);
          for (const dx of [-0.16, 0.16]) for (const dz of [-0.17, 0.17])
            D(steelDark).box(0.034, 0.42, 0.034, cx + dx, y + 0.21, z + dz);
          HB(0.42, 0.48, 0.44, cx, y, z, "metal");
          S(0.05, 0.42, 0.44, cx + side * 0.2, y + 0.48, z, timber);
        }
        if (!parasol) return;
        S(0.07, 2.57, 0.07, x, y + 0.78, z, steel);
        const um = new THREE.Mesh(new THREE.ConeGeometry(1.4, 0.45, 24, 1, true), fabricWarm);
        um.position.set(x, y + 3.15, z);
        um.castShadow = true;
        um.raycast = () => {};
        um.material.side = THREE.DoubleSide;
        kit.deco(um);
        kit.latheCollider([[1.36, 0], [0.05, 0.45]], x, y + 2.925, z, { solid: true });
      }

      function buildTown() {
        const { x0, x1, z0, z1 } = HALL;
        // The market hall: columns, a roof slab at L1 with a garden on it, stalls under it.
        for (let x = x0 + 0.3; x <= x1 - 0.3 + 1e-6; x += (x1 - x0 - 0.6) / 4) for (const z of [z0 + 0.3, z1 - 0.3]) S(0.45, L1 - 0.45, 0.45, x, 0, z, steelDark);
        S(x1 - x0, 0.45, z1 - z0, (x0 + x1) / 2, L1 - 0.45, 0, conc);
        skin(paving, x0 + 0.05, x1 - 0.05, L1 - 0.001, L1 + 0.04, z0 + 0.05, z1 - 0.05);
        HB(x1 - x0 - 0.1, 0.04, z1 - z0 - 0.1, (x0 + x1) / 2, L1, 0, "concrete", true);
        for (const z of [z0 + 0.1, z1 - 0.1]) railRun(true, z, x0 + 0.1, x1 - 0.1, L1 + 0.04, [[28.5, 31.5]], { glassy: true });
        railRun(false, x1 - 0.1, z0 + 0.1, z1 - 0.1, L1 + 0.04, [], { glassy: true });
        railRun(false, x0 + 0.1, z0 + 0.1, z1 - 0.1, L1 + 0.04, [[-3.4, -1.0]], { glassy: true });
        for (const [px, pz] of [[23.5, -3.5], [36.5, 3.5], [36.5, -3.5]]) { S(2.2, 0.6, 2.2, px, L1 + 0.04, pz, conc); D(soil).box(2.0, 0.04, 2.0, px, L1 + 0.65, pz); plantsList.push({ species: "broadleaf", x: px, z: pz, y: L1 + 0.64, scale: 0.42 + prnd() * 0.08 }); }
        S(2.4, 0.46, 0.55, 30, L1 + 0.04, 0, timber);
        // Its stair, from the square up its west end.
        kit.stair({ x: x0 - 5.45, z: -2.2, dir: "+x", w: 2.0, y0: 0, y1: L1, run: 0.36, m: conc });
        for (const s of [-1, 1]) handrail([x0 - 5.4, 1, -2.2 + s * 1.08], [x0, L1 + 1, -2.2 + s * 1.08]);
        // Bridges from the roof to both promenades.
        for (const s of [-1, 1]) {
          const za = s * (z1 - 0.05), zb = s * (ZR + 0.28), len = Math.abs(zb - za);   // 2 cm inside the balcony wall's far face
          S(2.8, 0.3, len, 30, L1 - 0.3, (za + zb) / 2, grate);
          for (const ex of [28.55, 31.45]) rail(ex, Math.min(za, zb), ex, Math.max(za, zb), L1);
        }
        // Stalls under the roof: counters, crates, a striped canopy over each.
        const canopies = [fabricWarm, fabric, plain("hr-fabric-g", 0x5d7f56, { rough: .95 })];
        let k = 0;
        for (const x of [23, 27.5, 32.5, 37]) for (const z of [-3.2, 3.2]) {
          if (x === 32.5 && z < 0) continue;
          S(2.6, 0.95, 0.8, x, 0, z + (z > 0 ? -0.6 : 0.6), timber);
          S(0.6, 0.6, 0.6, x - 0.8, 0, z + (z > 0 ? 0.6 : -0.6), timber); S(0.6, 0.45, 0.6, x + 0.5, 0, z + (z > 0 ? 0.8 : -0.8), orange);
          kit.panel(canopies[k++ % 3], [x, 2.6, z + (z > 0 ? 0.6 : -0.6)], [x, 2.3, z + (z > 0 ? -1.2 : 1.2)], 2.8, 0.04);
          for (let i = 0; i < 5; i++) HB(2.8, 0.1, 0.36, x, 2.52 - i * 0.06, z + Math.sign(z) * (0.42 - i * 0.36));
          for (const o of [-1.3, 1.3]) S(0.06, 2.6, 0.06, x + o, 0, z + (z > 0 ? 0.6 : -0.6), steel);
        }
        const hallLight = new THREE.PointLight(0xffe6c2, 22, 22, 2); hallLight.position.set(30, 3.4, 0); kit.light(hallLight);
        for (let x = 22; x < 40; x += 3.6) D(lampWarm).box(1.2, 0.04, 0.3, x, L1 - 0.47, 0);
        // The rill: kerbs along it, footbridges over it.
        for (const s of [-1, 1]) {
          for (const [a, b] of [[14, 16.8], [19.2, 42.8], [45.2, 62.5]]) S(b - a, 0.18, 0.3, (a + b) / 2, -0.02, 9.5 + s * 1.25, conc);
        }
        for (const x of [18, 44]) { S(2.4, 0.22, 3.2, x, -0.05, 9.5, conc); for (const s of [-1, 1]) rail(x - 1.2, 9.5 + s * 1.5, x + 1.2, 9.5 + s * 1.5, 0.17, { h: 0.9 }); }
        // The café terrace against the south wall: tables under umbrellas.
        // Kept inside the two stair flights at either end of the terrace (their canopies used to hang over the steps).
        for (const [x, z] of [[26.6, 12.5], [30.2, 13], [33.8, 12.4], [37.2, 12.9]]) {
          cafeTable(x, 0, z, true);
        }
        // Trees in planters round the square, benches, a sculpture of the ring.
        for (const [x, z] of [[17, -10], [26, -11.5], [35, -10.8], [46, -10], [46, 3], [16, 3]]) {
          S(2, 0.55, 2, x, 0, z, conc); D(soil).box(1.8, 0.04, 1.8, x, 0.56, z);
          plantsList.push({ species: prnd() < 0.5 ? "broadleaf" : "birch", x, z, y: 0.56, scale: 0.55 + prnd() * 0.15 });
        }
        for (const [x, z] of [[21, -9], [31, -9.3], [41, -9.1]]) S(2.4, 0.46, 0.55, x, 0, z, timber);
        const sc = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.18, 12, 48), steel); sc.position.set(46, 2.4, -3.5); sc.castShadow = true; sc.raycast = () => {}; kit.deco(sc);
        S(1.2, 0.6, 1.2, 46, 0, -3.5, conc); S(0.3, 0.8, 0.3, 46, 0.6, -3.5, steel); // The centre of the ring is open to both players and shots.
        const rimPoint = a => [46 + 1.6 * Math.cos(a), 2.4 + 1.6 * Math.sin(a), -3.5];
        for (let i = 0; i < 24; i++) kit.beamCollider(rimPoint(i * TAU / 24), rimPoint((i + 1) * TAU / 24), 0.34, { cell: 0.2, surface: "metal" });
      }

      function buildYard() {
        const tanks = [[61, -8, 4.2, 8.5], [72, -8.5, 4.2, 9], [60, 3, 2.6, 6]];
        for (const [x, z, r, h] of tanks) {
          const pts = [[r, 0], [r, h], [r * 0.82, h + r * 0.28], [r * 0.4, h + r * 0.42], [0.01, h + r * 0.45]];
          kit.lathe(pts, steel, x, 0, z, 40);
          kit.latheCollider(pts, x, 0, z, { solid: true, surface: "metal" });
          const bands = kit.batch(2);
          for (let y = 1.2; y < h; y += 1.8) bands.cyl(r + 0.05, r + 0.05, 0.12, x, y, z, 40);
          bands.cyl(r + 0.15, r + 0.15, 0.4, x, 0.2, z, 40);
          // A caged ladder up the side away from the yard.
          const la = Math.atan2(z, x - 66) + Math.PI, lx = x + Math.cos(la) * (r + 0.35), lz = z + Math.sin(la) * (r + 0.35);
          // It climbs (a ladder zone in front of the rungs, up over the rim).
          const ux = Math.cos(la), uz = Math.sin(la);
          S(0.06, h, 0.5, lx, 0, lz, steelDark, { ry: -la, draw: false });
          const lad = kit.part(steelDark);
          for (const e of [-0.25, 0.25]) lad.box(0.06, h + 0.3, 0.06, lx - uz * e, (h + 0.3) / 2, lz + ux * e, -la);
          for (let y = 0.3; y < h; y += 0.3) lad.box(0.04, 0.04, 0.5, lx, y, lz, -la);
          world.zone({ kind: "ladder", x: lx + ux * 0.45, z: lz + uz * 0.45, w: 0.9, d: 0.9, y0: 0, h: h + 0.6 });
          kit.deco(bands.mesh(steelDark, { shadow: true }));
          sign("POTABLE · 1.4 ML", 2.2, 0.5, x + Math.cos(la + Math.PI) * (r + 0.07), 3.2, z + Math.sin(la + Math.PI) * (r + 0.07), -(la + Math.PI) + Math.PI / 2, SIGN_B);
        }
        // The pump house.
        const px0 = 64, px1 = 78, pz0 = 5.4, pz1 = 12.6;
        kit.walls({ x0: px0, x1: px1, z0: pz0, z1: pz1, y0: 0, y1: 5, t: 0.3, m: panelSlate, base: -0.5, openings: [{ side: "n", at: 4.5, w: 3.2, h: 3.2, sill: 0.015 }, { side: "w", at: 1.6, w: 1.4, h: 2.4, sill: 0.015 }, { side: "n", at: 10.5, w: 2.4, h: 1.4, sill: 1.4 }], trim: steelDark });
        S(px1 - px0 + 0.4, 0.3, pz1 - pz0 + 0.4, (px0 + px1) / 2, 5, (pz0 + pz1) / 2, hullDark);
        sign("PUMP HOUSE · WATER RECLAMATION", 6.5, 0.6, (px0 + px1) / 2 + 1, 4.1, pz0 - 0.03, Math.PI, SIGN_B);
        for (const x of [67, 70.5, 74]) { kit.lathe([[0.7, 0], [0.7, 1.2], [0.45, 1.5], [0.2, 1.6]], orange, x, 0, 10.4, 20); kit.latheCollider([[0.7, 0], [0.7, 1.2], [0.45, 1.5]], x, 0, 10.4, { solid: true }); }
        S(10, 0.5, 0.5, 70.5, 1.9, 11.8, steel);
        const yardLight = new THREE.PointLight(0xffd9a8, 22, 24, 2); yardLight.position.set(71, 3.6, 9); kit.light(yardLight);
        // The outflow into the rill.
        const outPipe = kit.batch(2); outPipe.cyl(0.42, 0.42, 3.4, 64.4 - 1.7, 0.4, 9.5, 18, 0, Math.PI / 2); kit.deco(outPipe.mesh(steel, { shadow: true }));
        HB(3.4, 0.84, 0.84, 62.7, -0.02, 9.5, "metal", true);
        const splash = []; for (let k = 0; k < 6; k++) { const sp = sprite(0xdde9ee, 0.5, 62.9, 0.1, 9.5, 0.5, false); kit.deco(sp); splash.push(sp); }
        world.tick((dt, t) => splash.forEach((sp, k) => { const u = (t * 1.3 + k / 6) % 1; sp.position.set(62.9 - u * 0.7, 0.35 - u * u * 0.55, 9.5 + Math.sin(k * 2.1) * 0.25); sp.material.opacity = 0.45 * (1 - u); }));
        // The pipe bridge across the yard at L1: a grated walk on trestles, the mains under it.
        const bx = 54, half = ZR + 0.3;
        S(2.4, 0.25, 2 * half, bx, L1 - 0.25, 0, grate);
        railRun(false, bx - 1.25, -half, half, L1); railRun(false, bx + 1.25, -half, half, L1);
        const pb = kit.batch(2);
        for (const z of [-6, 6]) {
          for (const x of [bx - 1.1, bx + 1.1]) S(0.3, L1 - 0.25, 0.3, x, 0, z, steelDark);
          S(2.6, 0.3, 0.3, bx, L1 - 1.75, z, steelDark);
          const a = [bx - 1.1, 0.3, z], b = [bx + 1.1, L1 - 1.7, z];
          pb.beam(a, b, 0.14);
          kit.beamCollider(a, b, 0.14, { cell: 0.18, surface: "metal" });
        }
        kit.deco(pb.mesh(steelDark, { shadow: true }));
        const mains = kit.batch(2);
        for (const [x, r] of [[bx - 0.7, 0.32], [bx, 0.26], [bx + 0.7, 0.32]]) { mains.cyl(r, r, 2 * half + 6, x, L1 - 0.65, 0, 16, Math.PI / 2); HB(r * 2, r * 2, 2 * half + 6, x, L1 - 0.65 - r, 0); }
        kit.deco(mains.mesh(teal, { shadow: true }));
        // Yard clutter: an electric cart, pallets, cable drums, a barrier line.
        S(1.4, 1.1, 2.6, 67, 0, -1.5, orange); S(1.3, 0.9, 1.1, 67, 1.1, -2.2, steelDark); D(black).cyl(0.32, 0.32, 1.5, 67, 0.32, -0.6, 14, 0, Math.PI / 2).cyl(0.32, 0.32, 1.5, 67, 0.32, -2.4, 14, 0, Math.PI / 2);
        for (const [x, z] of [[76, -2], [77.4, -2], [76, 0.8]]) S(1.2, 0.95, 1.0, x, 0, z, timber);
        for (const [x, z] of [[57, -13], [59, -13.2]]) { kit.lathe([[0.75, 0], [0.75, 0.1], [0.4, 0.1], [0.4, 1.1], [0.75, 1.1], [0.75, 1.2]], timber, x, 0, z, 18); kit.latheCollider([[0.75, 0], [0.75, 1.2]], x, 0, z, { solid: true, surface: "wood" }); }
        for (let x = 51; x < 79; x += 2.2) { if ((x > 52 && x < 56) || (x > 65 && x < 69)) continue; S(1.9, 0.9, 0.35, x, 0, -1 + 0, orange); }
      }

      function buildPark() {
        const stoneMat = kit.rockMaterial({ kind: "rock", opts: { palette: { rock0: [96, 94, 88], rock1: [168, 162, 150], warm: [138, 128, 110], lichen: [[110, 118, 80], [128, 134, 96], [96, 104, 70]] } } }, { tile: 2.6, key: "halcyon" });
        // Footbridges over the stream, where the cross paths meet it.
        for (const [x, z] of [[-24.4, -3.8], [-4, 2.4]]) {
          const zl = z - 3.4, zh = z + 3.4, g0 = G(x, zl), g1 = G(x, zh), top = Math.max(g0, g1, WATER + 0.3) + 0.35;
          S(1.9, 0.18, zh - zl, x, top - 0.18, z, timber);
          for (const zz of [zl, zh]) { const g = G(x, zz); S(1.9, top - g + 0.2, 0.6, x, g - 0.2, zz + (zz < z ? 0.3 : -0.3), timber); }
          for (const o of [-0.95, 0.95]) rail(x + o, zl + 0.2, x + o, zh - 0.2, top, { h: 0.95, posts: 1.2 });
          for (const zz of [zl - 0.5, zh + 0.5]) { const g = G(x, zz); if (top - g > 0.3) S(1.9, top - 0.2 - g, 0.8, x, g, zz, timber); }
        }
        // Stepping stones across the stream by the pond.
        for (let i = 0; i < 5; i++) { const t2 = i / 4, x = -33.2 + t2 * 0.6, z = -3.0 + t2 * 4.6; kit.rock(rnd, { x, y: WATER - 0.3, z, sx: 0.5, sy: 0.42, sz: 0.46, rough: 0.25 }, stoneMat, { collide: true }); }
        // Boulders set in the lawn, as landscaping does: low cover.
        for (const [x, z, r] of [[-28, -10.5, 1.3], [-14, 7.5, 1.0], [-38, -6, 1.1], [6, -10, 1.4], [-47, 9.5, 0.9], [-8, -12, 1.1], [11, 9.5, 1.0]]) {
          const g = G(x, z); kit.rock(rnd, { x, y: g - 0.15, z, sx: r * 1.15, sy: r * 0.72, sz: r * 0.9, rough: 0.4 }, stoneMat, { collide: true });
        }
        // Benches along the walks, a small dock on the pond.
        for (const [x, z, ry] of [[-30, -9.2, 0], [-12, -9.4, 0], [4, -8, 0.3], [-44, 10.8, Math.PI], [-23, 6.6, -0.5], [-10, 11.4, Math.PI]]) {
          const g = G(x, z); S(2.0, 0.46 + 0.1, 0.55, x, g - 0.1, z, timber, { ry }); D(steelDark).box(0.08, 0.4, 0.5, x - 0.85, g + 0.2, z);
        }
        S(3.2, 0.2, 2.0, POND.x + 5.4, WATER + 0.38, POND.z - 4.6, timber);
        for (const [dx, dz] of [[-1.4, -0.8], [1.4, -0.8], [-1.4, 0.8], [1.4, 0.8]]) S(0.16, 1.0, 0.16, POND.x + 5.4 + dx, WATER - 0.6, POND.z - 4.6 + dz, timber);
        // Lamp posts along the walks.
        for (const [x, z] of [[-48, -9.4], [-36, -10], [-18, -11.4], [0, -9.8], [-42, 10.6], [-30, 8.3], [-2, 11], [12, 11.8]]) {
          const g = G(x, z); lamps.cyl(0.06, 0.08, 3.8, x, g + 1.9, z, 8); HB(0.18, 3.8, 0.18, x, g, z, "metal", true);
          const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), lampWarm); head.position.set(x, g + 3.9, z); head.raycast = () => {}; kit.deco(head);
        }
        // Woods and lawn trees, kept off the walks, the water, the walls and the bridges.
        const nearSpawn = (x, z, r) => SPAWNS.some(([sx, sz]) => Math.hypot(x - sx, z - sz) < r);
        const clear = (x, z, m) => sd(x, z) > streamHalf(x) + 1.6 + m && pd(x, z) > 1.6 + m && Math.abs(z) < ZR - 1.6 - m && Math.hypot(x - POND.x, z - POND.z) > POND.r + 1.5 + m
          && Math.hypot(x - PIER.x, z - PIER.z) > 3 + m && Math.abs(x + 24.4) + Math.abs(z + 3.8) > 4 && Math.abs(x + 4) + Math.abs(z - 2.4) > 4 && !nearSpawn(x, z, 2.5) && x > -51 && x < 12;
        for (let z = -14; z < 14; z += 4.2) for (let x = -52; x < 13; x += 4.2) {
          const px = x + (rnd() - 0.5) * 3.6, pz = z + (rnd() - 0.5) * 3.6;
          if (!clear(px, pz, 1.2)) continue;
          const w = woods(px, pz);
          if (rnd() > 0.12 + w * 0.6) continue;
          const r = rnd();
          plantsList.push({ species: r < 0.5 ? "broadleaf" : r < 0.85 ? "birch" : "pine", x: px, z: pz, scale: 0.62 + rnd() * 0.28 });
        }
        const under = [];
        for (let z = -14; z < 14; z += 2.2) for (let x = -52; x < 13; x += 2.2) {
          const px = x + (rnd() - 0.5) * 2, pz = z + (rnd() - 0.5) * 2;
          if (!clear(px, pz, 0)) continue;
          const w = woods(px, pz), bankSide = sd(px, pz) < streamHalf(px) + 3.2;
          if (rnd() > w * 0.55 + (bankSide ? 0.35 : 0.03)) continue;
          under.push({ species: bankSide && rnd() < 0.6 ? (rnd() < 0.5 ? "fern" : "bigleaf") : rnd() < 0.7 ? "bush" : "fern", x: px, z: pz, scale: 0.7 + rnd() * 0.4 });
        }
        // Reeds round the pond.
        for (let k = 0; k < 26; k++) { const a = rnd() * TAU, rr = POND.r + 0.4 + rnd() * 1.4, x = POND.x + Math.cos(a) * rr, z = POND.z + Math.sin(a) * rr; if (Math.abs(x - POND.x - 5.4) < 2.5 && z < POND.z - 2) continue; under.push({ species: rnd() < 0.5 ? "fern" : "bigleaf", x, z, scale: 0.6 + rnd() * 0.4 }); }
        const undergrowth = kit.plants(under, { variantsPer: 4, fullHeight: true });
        brook.skip?.(undergrowth.group); pond.skip?.(undergrowth.group);
        // Planters along the promenades and the gallery, with shrubs.
        for (const s of [-1, 1]) for (let x = -70; x <= 70; x += 14) {
          const z = s * (ZR + 1.3);
          if (FLIGHTS[s].some(([fx]) => Math.abs(fx - x) < 3.5) || bridgeGaps.L1[s].some(([a, b]) => x > a - 3 && x < b + 3)) continue;
          S(2.6, 0.55, 0.9, x + 6, L1, z, conc); D(soil).box(2.4, 0.04, 0.7, x + 6, L1 + 0.55, z);
          under.length = 0;
          plantsList.push({ species: "bush", x: x + 5.4, z, y: L1 + 0.55, scale: 0.55 }, { species: "bush", x: x + 6.6, z, y: L1 + 0.55, scale: 0.5 });
          const zg = s * (ZW - 1.2);
          S(2.6, 0.55, 0.9, x + 2, L3, zg, conc); D(soil).box(2.4, 0.04, 0.7, x + 2, L3 + 0.55, zg);
          plantsList.push({ species: prnd() < 0.5 ? "fern" : "bush", x: x + 2, z: zg, y: L3 + 0.55, scale: 0.55 });
        }
        const grass = kit.grass({
          x0: -54, z0: -ZR, x1: 14, z1: ZR, spacing: 0.55, size: [0.35, 0.7],
          density: (x, z) => {
            const y = G(x, z); if (y < WATER + 0.12 || Math.abs(z) > ZR - 0.4) return 0;
            const w = splat(x, z, y);
            return Math.min(1, w[0] * 1.2 + w[1] * 0.25) * (pd(x, z) < 1.1 ? 0.05 : 1);
          },
        });
        if (grass) { brook.skip?.(grass.group); pond.skip?.(grass.group); }
      }
    },
  };
}
