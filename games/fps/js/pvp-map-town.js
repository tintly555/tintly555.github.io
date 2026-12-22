import { createWaterBody } from "./water-body.js?v=20261221-yard-v2";
/*
 * DUSTFALL — a frontier town in a desert valley about 220 m across, on a hot afternoon.
 *
 * The land is real: the town stands on graded ground in the middle of the valley, the railway runs across it on
 * its own grade (through cuttings where the land is high), a dry wash (the arroyo) winds down the east side between
 * cut banks, the ground rises west into the mine hill and south to Boot Hill, and the valley walls climb in
 * sandstone terraces all round. Places that matter:
 *
 *   town       a main street between two rows of timber, adobe and stone buildings; the saloon, hotel and
 *              boarding house have upper floors, every door opens, the church has a bell tower
 *   railway    the station and its platform, a water tank, signals; the train comes through every 40 s on the
 *              shared clock, and crosses the arroyo on a timber trestle you can walk (and stand under)
 *   mine       a bench cut into the hill: a headframe over the shaft, the hoist house, an adit into the rock,
 *              and a two-level stamp mill stepping down the slope
 *   ranch      a barn with a hayloft (the hay door looks down the valley), a corral, a windmill and stock
 *              tank, the ranch house
 *   Boot Hill  the cemetery on its hill, with a stone mausoleum
 *   homestead  a ruined adobe house over the wash
 *
 * Plants are the desert's own: saguaro, mesquite along the wash, creosote and brittlebush, dry grass.
 * Everything stands on the ground it is built on: walls and posts go down into the land, nothing floats.
 */
export const TOWN_HALF = 110;

const RZ = -36;   // the railway's centreline (z); its grade is y = 0
const ARROYO_CTRL = [[56, -200], [62, -130], [74, -84], [72, -36], [66, -2], [76, 34], [88, 70], [80, 112], [86, 200]];
const CROSSINGS = [[66, -2], [86, 64], [74, -82]];   // where the wash banks are gentle enough to walk
const MINE = { x: -84, z: -74 };
const RANCH = { x: -70, z: 58 };
const CEM = { x: -8, z: 82 };
const HOME = { x: 38, z: 80 };
const ROCKS = { x: 44, z: -84 };

const SPAWNS = [
  [-42, 1], [44, -1], [-14, 26], [22, 28],
  [-6, -27], [27, -29], [10, -57], [-93, -58],
  [-58, -92], [-62, 38], [-94, 64], [-28, 80],
  [8, 98], [54, 72], [94, -14], [36, -68],
];

export function town(core) {
  const { THREE, surfaces, mat, plain, sprite, textSign, TAU, rngFor } = core;
  const H = TOWN_HALF;

  return {
    id: "pvp_town",
    name: "DUSTFALL",
    tag: "Desert valley · town, mine, the 12:40 train",
    half: H,
    bounds: { x0: -122, x1: 122, z0: -122, z1: 122 },   // the sky behind the valley wall; the wall's own foot is the edge (kit.edge)
    spawns: SPAWNS,
    env: {
      air: 0.55,   // how strongly sunbeams show (desert dust); see LIGHTING in post-fx-shaders.js
      bg: 0xc9d4dc, fog: 0xc9d4dc, fogNear: 70, fogFar: 640, bright: true,
      hemi: [0xe8f0ff, 0x9b7a58, 1.05], sun: [0xffeccc, 8.0, [-46, 50, 30]], shadow: 132, shadowSize: 4096, envIntensity: 1.05,
      sky: { sun: [-46, 50, 30], zenith: 0x4f8ad8, horizon: 0xdfe6ea, ground: 0xb99d72, sunColor: 0xfff4d8, cloud: 0.35 },
      look: { tint: 0xfff6ea, vignette: 0.24, bloom: 0.18, threshold: 1.5, saturation: 1.08 },
    },
    preview: { eye: 1.7, path: [[-44, 2], [-20, 1], [-8, -1], [6, 1], [20, -1], [44, 1], [44, 19], [18, 24], [0, 26], [-18, 24], [-44, 19], [-44, 2]] },

    build(kit, host) {
      const world = host.world;
      const N = kit.nature();
      const Nz = kit.noise(17), Nz2 = kit.noise(43);
      const { smooth, lerp } = kit;
      const rnd = rngFor(55), srnd = rngFor(909);
      const G = (x, z) => kit.groundAt(x, z);

      // ── Materials ────────────────────────────────────────────────────────────────────
      const plank = mat("dt-plank", surfaces.wood("dt-plank", { base: [150, 112, 74], planks: 4, grey: .35 }), { tile: 2.4 });
      const plankRed = mat("dt-plank-r", surfaces.wood("dt-plank-r", { base: [142, 70, 52], planks: 4, grey: .15 }), { tile: 2.4 });
      const plankBlue = mat("dt-plank-b", surfaces.wood("dt-plank-b", { base: [74, 100, 128], planks: 4, grey: .25 }), { tile: 2.4 });
      const plankWhite = mat("dt-white", surfaces.wood("dt-white", { base: [214, 206, 190], planks: 6, grey: .25 }), { tile: 2.4 });
      const woodDark = mat("dt-wood-d", surfaces.wood("dt-wood-d", { base: [92, 64, 42], planks: 3, grey: .1 }), { tile: 2 });
      const weathered = mat("dt-wood-g2", surfaces.wood("dt-wood-g2", { base: [124, 104, 84], planks: 9, grey: .45 }), { tile: 1.8 });
      const shutterMat = mat("dt-shutter", surfaces.wood("dt-shutter", { base: [70, 104, 86], planks: 5, grey: .2 }), { tile: 1.2 });
      const stone = mat("dt-stone", surfaces.stone("dt-stone", { base: [196, 168, 128], moss: 0, blocks: 5 }), { tile: 3 });
      const adobe = mat("dt-adobe", surfaces.concrete("dt-adobe", { base: [214, 170, 120], stain: .5, crack: 12 }), { tile: 3 });
      const adobeOld = mat("dt-adobe-o", surfaces.concrete("dt-adobe-o", { base: [190, 146, 104], stain: .8, crack: 22 }), { tile: 3 });
      const shingle = mat("dt-shingle", N.shingles(), { tile: 2.2, rough: .9 });
      const metal = mat("dt-metal", surfaces.steel("dt-metal", { base: [86, 88, 92], rust: .6 }), { metal: .5, rough: .6, tile: 2 });
      const tin = mat("dt-tin", surfaces.steel("dt-tin", { base: [120, 112, 104], rust: .85 }), { metal: .4, rough: .7, tile: 2.5 });
      const iron = mat("dt-iron", surfaces.steel("dt-iron", { base: [40, 41, 44], rust: .25 }), { metal: .7, rough: .5, tile: 1.5 });
      const brass = mat("dt-brass", null, { color: 0xc59a3e, metal: .9, rough: .3 });
      const strata = mat("dt-strata", N.strata(), { tile: 7, rough: 1 });
      const hidden = plain("dt-hidden", 0x000000); hidden.visible = false;
      for (const m of [plank, plankRed, plankBlue, plankWhite, woodDark, weathered, shutterMat, shingle]) m.userData.footstepSurface = "wood";
      for (const m of [stone, adobe, adobeOld, strata]) m.userData.footstepSurface = "stone";
      for (const m of [metal, tin, iron]) m.userData.footstepSurface = "metal";
      // Sandstone: flat bands of rust, ochre and cream, few cracks, a little desert varnish and lichen.
      const SANDSTONE = { rock0: [120, 72, 46], rock1: [214, 168, 120], warm: [186, 104, 58], lichen: [[92, 74, 58], [150, 140, 104], [70, 58, 48]], bands: 7, warp: 0.7, crack: 0.3, strata: 0.32, noise: 0.62, lichenN: 260 };
      const desertRock = kit.rockMaterial({ kind: "rock", opts: { palette: SANDSTONE } }, { tile: 3.4, key: "desert-v3" });
      const awning = (() => {
        const c = document.createElement("canvas"); c.width = 128; c.height = 32;
        const g = c.getContext("2d");
        for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? "#e9dfc6" : "#a2382c"; g.fillRect(i * 16, 0, 16, 32); }
        const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
        const m = new THREE.MeshStandardMaterial({ map: t, roughness: 1, side: THREE.DoubleSide });
        m.userData.shared = m.userData._cachedShared = true;
        return m;
      })();

      // ── The land ─────────────────────────────────────────────────────────────────────
      const arroyo = kit.spline(ARROYO_CTRL, 2);
      const EXT = H + 60;
      const arroyoField = kit.distanceField([arroyo], { x0: -EXT, z0: -EXT, x1: EXT, z1: EXT, cell: 1, maxD: 30 });
      const arroyoFar = kit.distanceField([arroyo], { x0: -580, z0: -580, x1: 580, z1: 580, cell: 4, maxD: 34 });
      const arroyoAt = (x, z) => (Math.abs(x) < EXT - 1 && Math.abs(z) < EXT - 1 ? arroyoField : arroyoFar).at(x, z);
      // Roads and tracks out of town: to the mine, the ranch, Boot Hill, the homestead and east over the wash.
      const roads = [
        [[-50, -4], [-50, -28], [-56, -48], [-66, -60], [-76, -64]],
        [[-50, 4], [-56, 22], [-64, 40], [-68, 44]],
        [[-6, 18], [-7, 40], [-8, 62], [-8, 74]],
        [[30, 18], [33, 46], [37, 70]],
        [[50, 0], [58, -1], [66, -2], [80, 2], [104, 6]],
        [[6, -22], [8, -30], [10, -40]],
      ].map((r) => kit.spline(r, 1.5));
      const roadField = kit.distanceField(roads, { x0: -EXT, z0: -EXT, x1: EXT, z1: EXT, cell: 0.5, maxD: 6 });
      const roadDist = (x, z) => (Math.abs(x) < EXT - 1 && Math.abs(z) < EXT - 1 ? roadField.d(x, z) : 6);

      const rect = (x, z, cx, cz, hx, hz, soft) => { const dx = Math.max(0, Math.abs(x - cx) - hx), dz = Math.max(0, Math.abs(z - cz) - hz); return 1 - smooth(0, soft, Math.hypot(dx, dz)); };
      const bump = (x, z, cx, cz, r) => { const d = Math.hypot(x - cx, z - cz) / r; return d >= 1 ? 0 : (1 - d * d) ** 2; };
      /**
       * How far past the foot of the valley wall a point is (negative inside the valley). The foot is a rounded square
       * pushed out into alcoves (never in past FOOT); the sheer sandstone band rises from it, and it is the map's edge.
       */
      const FOOT = 105;
      const footPast = (x, z) => Math.pow(Math.abs(x) ** 8 + Math.abs(z) ** 8, 1 / 8) - (FOOT + Math.max(0, Math.min(6, 2.4 + Nz2.fbm2(x / 50 + 11, z / 50, 3) * 7)));
      // The railway goes in and out of the valley through tunnels: the edge steps back into each mouth.
      const PORTAL_HALF = 2.3, TUNNEL = 7;
      const edgePast = (x, z) => footPast(x, z) - (Math.abs(z - RZ) < PORTAL_HALF - 0.36 ? TUNNEL - 2.4 : 0);   // (kit.edge adds up to 1.2 on level ground)
      this.inside = (x, z, m = -1) => edgePast(x, z) < m;   // spawns (main.js) and plant colliders (kit) ask this
      function natural(x, z) {
        let h = Nz.fbm2(x / 95, z / 95, 5) * 3.4 + Nz2.fbm2(x / 23, z / 23, 3) * 0.45;
        // The mine hill: a ridge along the west, and a knoll the mine is cut into.
        h += smooth(-46, -98, x) * (5 + Nz.ridge2(z / 48, x / 60 + 2, 4) * 6) * smooth(30, 0, z);
        h += bump(x, z, MINE.x - 20, MINE.z - 2, 26) * 8;
        // Boot Hill, a rocky rise north-east, and the mill's tailings spilling down the slope.
        h += bump(x, z, CEM.x, CEM.z, 34) * 7;
        h += bump(x, z, ROCKS.x, ROCKS.z, 22) * 5;
        h += bump(x, z, MINE.x + 34, MINE.z - 11, 11) * 2.4;
        // The valley walls, as an escarpment weathers: a concave apron of scree up to the foot of a sheer band of
        // sandstone (where the map ends: you walk up to the rock and stop), a bench, and a second, higher cliff behind.
        const f = footPast(x, z);
        h += Math.pow(smooth(-16, 0, f), 1.7) * 3.5;
        h += smooth(0, 3.2, f) * (14 + Nz2.fbm2(x / 45 + 3, z / 45, 3) * 5);
        h += smooth(3.2, 30, f) * 4;
        h += smooth(30, 35, f) * (11 + Nz2.fbm2(x / 30, z / 30 - 4, 2) * 4);
        return h;
      }
      const MB = Math.round(natural(MINE.x + 10, MINE.z) * 2) / 2;   // the mine bench
      const CY = Math.round(natural(CEM.x, CEM.z) * 2) / 2;
      const HY = Math.round(natural(HOME.x, HOME.z) * 2) / 2;
      const ML = MB - 3.6;                                              // the mill's lower floor
      function height(x, z) {
        let h = natural(x, z);
        // Town and station on graded ground; the railway on its own grade, cut through the high ground.
        h = lerp(h, 0, rect(x, z, 0, -14, 54, 36, 16));
        // (The cutting ends at the foot of the wall, where the tunnels begin; inside each tunnel the floor stays level.)
        h = lerp(h, 0, (1 - smooth(3.5, 13, Math.abs(z - RZ))) * (1 - smooth(0.3, 1.3, footPast(x, z))));
        if (Math.abs(z - RZ) < PORTAL_HALF + 0.6 && footPast(x, z) < TUNNEL + 0.5) h = Math.min(h, 0);
        h = lerp(h, 0, rect(x, z, RANCH.x, RANCH.z, 22, 17, 10));
        h = lerp(h, CY, rect(x, z, CEM.x, CEM.z, 11, 9, 7));
        h = lerp(h, HY, rect(x, z, HOME.x, HOME.z, 10, 8, 7));
        // The mine bench, the adit cut back into the hill, and the mill's lower floor below the bench.
        h = lerp(h, MB, rect(x, z, MINE.x, MINE.z, 10, 13, 5));
        h = lerp(h, ML, rect(x, z, MINE.x + 19, MINE.z, 5.5, 8, 3));
        // The arroyo: a sandy bed between cut banks, gentle where the roads cross it.
        const { d, along } = arroyoAt(x, z);
        if (d < 32) {
          const bed = -4.4 - along * 0.0035 + Nz2.fbm2(x / 8, z / 8, 2) * 0.12;
          let bank = 7.4 + Nz.fbm2(x / 16, z / 16, 3) * 2.4;
          for (const [cx, cz] of CROSSINGS) bank = lerp(bank, 22, smooth(30, 11, Math.hypot(x - cx, z - cz)));
          // Through the valley wall the wash runs in a slot; upstream (north) it comes down a dry fall at the foot.
          const fp = footPast(x, z);
          bank = lerp(bank, 4.9, smooth(-10, 0, fp));
          const fall = z < 0 ? smooth(0, 2.2, fp) * 9 : 0;
          const dd = Math.max(0, d - Math.sin(along * 0.08) * 0.7);
          if (dd < bank) h = lerp(bed + fall, Math.max(h, bed + fall), smooth(4.2, bank, dd) ** 1.25);
        }
        return h;
      }
      const tailings = (x, z) => bump(x, z, MINE.x + 34, MINE.z - 11, 11);
      function splat(x, z, y, slope) {
        // Bare rock on steep ground, and in the valley walls on anything short of a ledge.
        const f = footPast(x, z);
        const rock = Math.max(smooth(0.62, 0.95, slope), smooth(-0.2, 0.4, f) * smooth(0.3, 0.6, slope)), scree = smooth(-14, -2, f) * smooth(0.18, 0.35, slope);
        const { d } = arroyoAt(x, z);
        const bed = smooth(7, 4.4, d) * (y < -2 ? 1 : 0.35);
        const ballast = (1 - smooth(2.2, 3.1, Math.abs(z - RZ))) * (y > -0.6 && y < 0.6 ? 1 : 0);
        const road = smooth(3.2, 1.0, roadDist(x, z));
        const drift = smooth(0.22, 0.55, Nz2.fbm2(x / 34 + 7, z / 34, 3)) * 0.6;
        const sand = Math.max(bed, drift * (1 - road));
        const pavement = smooth(0.1, 0.45, Nz.fbm2(x / 18 - 3, z / 18 + 5, 3)) * 0.55;
        const gravel = Math.max(ballast, road * 0.7, smooth(0.15, 0.5, tailings(x, z)), pavement * (1 - sand), scree * 0.8);
        return [(1 - sand) * (1 - gravel) * (1 - rock), sand * (1 - gravel) * (1 - rock), rock, gravel * (1 - rock)];
      }
      function tint(x, z, y) {
        const k = 0.94 + Nz.fbm2(x / 40, z / 40, 2) * 0.1, wash = y < -2.5 ? 0.92 : 1;
        return [k * wash * 1.02, k * wash * 0.98, k * wash * 0.94];
      }
      const field = kit.terrain({
        half: H, margin: 56, cell: 1, height, splat, tint,
        layers: [
          { kind: "scrub", tile: 3.2, opts: { palette: { sand0: [134, 98, 68], sand1: [184, 146, 106] } } },
          { kind: "sand", tile: 4, opts: { palette: { sand0: [184, 148, 104], sand1: [222, 192, 146] } } },
          { kind: "rock", tile: 7, triplanar: true, opts: { palette: SANDSTONE } },
          { kind: "gravel", tile: 2.6, opts: { palette: { soil0: [96, 80, 64], soil1: [132, 112, 90], stones: [[150, 136, 116], [124, 112, 98], [170, 154, 132], [108, 96, 84], [160, 132, 104]] } } },
        ],
        surface: (x, z) => {
          const w = splat(x, z, field.heightAt(x, z), field.slopeAt(x, z));
          return ["sand", "sand", "stone", "gravel"][w.indexOf(Math.max(...w))];
        },
        far: { radius: 560, cell: 10 },
        ao: 0.45,
      });

      // ── Building helpers ─────────────────────────────────────────────────────────────
      /** A solid box (merged, collided, shot at) with its base at y; a hidden material makes it collision only. */
      const S = (w, h, d, x, y, z, m) => (m === hidden ? kit.hitbox(w, h, d, x, y, z, "wood", true) : kit.solid(w, h, d, x, y, z, m));
      /** A straight wall from (x0, z0) to (x1, z1) with openings { at, w, h, sill }; `base` lifts the run (an upper storey). */
      const wallRun = (x0, z0, x1, z1, h, thick, material, holes = [], base = 0) => {
        const alongX = Math.abs(z1 - z0) < 1e-6, len = alongX ? x1 - x0 : z1 - z0;
        const put = (from, to, y, height) => {
          if (to - from < 0.01 || height < 0.01) return;
          const mid = (from + to) / 2;
          if (alongX) S(to - from, height, thick, x0 + mid, base + y, z0, material);
          else S(thick, height, to - from, x0, base + y, z0 + mid, material);
        };
        let cursor = 0;
        for (const hole of [...holes].sort((a, b) => a.at - b.at)) {
          put(cursor, hole.at, 0, h);
          put(hole.at, hole.at + hole.w, 0, hole.sill || 0);
          put(hole.at, hole.at + hole.w, (hole.sill || 0) + hole.h, h - (hole.sill || 0) - hole.h);
          cursor = hole.at + hole.w;
        }
        put(cursor, len, 0, h);
      };
      /** Treads from (x, z) heading `dir`, each `rise` higher than the one before. */
      const stairs = ({ x, z, dir, w, steps, y0 = 0, rise = 0.3, run = 0.55, material }) => {
        const sx = dir === "+x" ? 1 : dir === "-x" ? -1 : 0, sz = dir === "+z" ? 1 : dir === "-z" ? -1 : 0;
        for (let i = 0; i < steps; i++) S(sx ? run : w, rise * (i + 1), sz ? run : w, x + sx * (run * i + run / 2), y0, z + sz * (run * i + run / 2), material);
        return y0 + rise * steps;
      };
      const trimB = kit.part(woodDark);
      /** Walls with openings (lintels and sills in dark timber); see kit.walls. */
      const walls = (o) => kit.walls({ trim: woodDark, ...o });
      const prismX = (m, pts, xa, xb, holes = []) => kit.prism(m, pts, "x", xa, xb, holes);
      const prismZ = (m, pts, za, zb, holes = []) => kit.prism(m, pts, "z", za, zb, holes);
      const roof = (o) => kit.roof({ surface: "wood", ...o });
      const keep = [];   // [x, z, hx, hz]: places plants and rocks keep out of
      const keepRect = (x0, x1, z0, z1, m = 1.5) => keep.push([(x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2 + m, (z1 - z0) / 2 + m]);
      const ringCollider = (...args) => kit.ringCollider(...args);
      const lathe = (...args) => kit.lathe(...args);

      // ── The town ─────────────────────────────────────────────────────────────────────
      {
        const set = N.road({ width: 12 });
        const len = 104, mapT = N.tiled(set.map, len / 8, 1), normT = N.tiled(set.normalMap, len / 8, 1);
        mapT.wrapT = normT.wrapT = THREE.ClampToEdgeWrapping;
        const street = new THREE.Mesh(new THREE.PlaneGeometry(len, 12), new THREE.MeshStandardMaterial({ map: mapT, normalMap: normT, roughness: 1, transparent: true, depthWrite: false }));
        street.rotation.x = -Math.PI / 2; street.position.set(0, 0.03, 0); street.receiveShadow = true; street.raycast = () => {}; street.renderOrder = 1; kit.deco(street);
      }
      keepRect(-54, 54, -24, 22, 0);
      const FH = 3.6;
      // Boardwalks (0.2 high) in front of the buildings: props that stand on one are lifted onto it, never half sunk in it.
      const boards = [];
      const lift = (x, z, r = 0.3) => (boards.some((b) => x + r >= b[0] && x - r <= b[1] && z + r >= b[2] && z - r <= b[3]) ? 0.2 : 0);
      const glassPanes = kit.batch(2), windowGlass = N.glass({ tint: 0xd2e8ee, min: 0.09, max: 0.7 }), trim = kit.batch(2), shutters = kit.batch(2), steps = kit.batch(3), roofTrim = kit.batch(2), braces = kit.batch(2);
      const swingDoors = [];
      const addSwingDoor = (cx, cz, y0, width, height, alongX, out) => {
        const leafW = width - 0.08, leafH = height - 0.1, baseYaw = alongX ? 0 : -Math.PI / 2;
        const hingeX = alongX ? cx - leafW / 2 : cx, hingeZ = alongX ? cz : cz - leafW / 2;
        const pivot = new THREE.Group();
        pivot.position.set(hingeX, y0, hingeZ);
        pivot.rotation.y = baseYaw;
        pivot.userData.moves = true;   // swung by whoever walks up, not by the clock: its shadow is drawn live
        const panel = new THREE.Mesh(new THREE.BoxGeometry(leafW, leafH, 0.14), woodDark);
        panel.position.set(leafW / 2, leafH / 2, 0);
        panel.castShadow = panel.receiveShadow = true;
        pivot.add(panel);
        for (const side of [-1, 1]) {
          const knob = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), brass);
          knob.position.set(leafW * 0.78, leafH * 0.42, side * 0.09);
          pivot.add(knob);
        }
        kit.deco(pivot);
        const segments = 8, segmentLength = leafW / segments, colliders = [];
        for (let i = 0; i < segments; i++) {
          const distance = (i + 0.5) * segmentLength;
          const bx = hingeX + Math.cos(baseYaw) * distance, bz = hingeZ - Math.sin(baseYaw) * distance;
          const collider = kit.proxy(segmentLength + 0.025, leafH, 0.18, bx, y0, bz);
          collider.userData.wallBox.dyn = true;
          colliders.push(collider);
        }
        swingDoors.push({ cx, cz, y0, width, height, leafW, segmentLength, hingeX, hingeZ, baseYaw, out, alongX, pivot, colliders, angle: 0, open: false, pushSign: 1 });
      };
      /** An upper floor slab with a rectangular hole (for a stair). */
      const slab = (x0, x1, z0, z1, y, hole, material) => {
        const t = 0.3;
        const put = (a0, a1, b0, b1) => { if (a1 - a0 > 0.05 && b1 - b0 > 0.05) S(a1 - a0, t, b1 - b0, (a0 + a1) / 2, y - t, (b0 + b1) / 2, material); };
        if (!hole) { put(x0, x1, z0, z1); return; }
        put(x0, hole.x0, z0, z1); put(hole.x1, x1, z0, z1);
        put(hole.x0, hole.x1, z0, hole.z0); put(hole.x0, hole.x1, hole.z1, z1);
      };
      /** Frames, shutters and door leaves for every opening of a wall run. `out` is the outward normal (+1/-1). */
      const dress = (x0, z0, x1, z1, t, holes, base, out) => {
        const alongX = Math.abs(z1 - z0) < 1e-6;
        for (const hole of holes) {
          const mid = hole.at + hole.w / 2, w = hole.w, sill = hole.sill || 0;
          const cx = alongX ? x0 + mid : x0, cz = alongX ? z0 : z0 + mid, y0 = base + sill, y1 = y0 + hole.h, ym = (y0 + y1) / 2;
          const off = out * (t / 2 + 0.07);
          const put = (bw, bh, bd, ox, oy, oz = 0, into = trim) => {
            if (alongX) into.box(bw, bh, bd, cx + ox, oy, cz + off + oz * out); else into.box(bd, bh, bw, cx + off + oz * out, oy, cz + ox);
          };
          const isWindow = sill > 0.3 || hole.h < 2.5;
          put(w + 0.46, 0.22, 0.16, 0, y1 + 0.11);
          put(0.15, hole.h + 0.1, 0.16, -w / 2 - 0.075, ym); put(0.15, hole.h + 0.1, 0.16, w / 2 + 0.075, ym);
          // The casing stands 0.15 m proud of the wall face, so it collides (beside the opening, never across it).
          const hit = (bw, bh, bd, ox, by) => { if (alongX) kit.hitbox(bw, bh, bd, cx + ox, by, cz + off, "wood", false); else kit.hitbox(bd, bh, bw, cx + off, by, cz + ox, "wood", false); };
          hit(w + 0.46, 0.22, 0.16, 0, y1);
          for (const sd of [-1, 1]) hit(0.15, hole.h + 0.1, 0.16, sd * (w / 2 + 0.075), ym - (hole.h + 0.1) / 2);
          if (isWindow) {
            put(w + 0.5, 0.1, 0.34, 0, y0 - 0.04, 0.08);
            // The sill stands 0.3 m proud of the wall at hip height: something to walk into, not through.
            if (alongX) kit.hitbox(w + 0.5, 0.14, 0.34, cx, y0 - 0.11, cz + off + 0.08 * out, "wood", true);
            else kit.hitbox(0.34, 0.14, w + 0.5, cx + off + 0.08 * out, y0 - 0.11, cz, "wood", true);
            // The pane stops bullets and the invisible proxy makes its glass a real barrier to movement.
            put(w, hole.h, 0.04, 0, ym, -(t / 2 + 0.07), glassPanes);
            if (alongX) kit.shotBlocker(w, hole.h, 0.1, cx, y0, cz); else kit.shotBlocker(0.1, hole.h, w, cx, y0, cz);
            if (alongX) kit.proxy(w, hole.h, 0.16, cx, y0, cz); else kit.proxy(0.16, hole.h, w, cx, y0, cz);
            if (alongX) trim.box(0.06, hole.h, 0.06, cx, ym, cz).box(w, 0.06, 0.06, cx, ym + hole.h * 0.1, cz);
            else trim.box(0.06, hole.h, 0.06, cx, ym, cz).box(0.06, 0.06, w, cx, ym + hole.h * 0.1, cz);
            if (w < 2.4) {
              // Shutters folded open against the wall (about 70 degrees from closed).
              const leaf = w / 2 - 0.02, psi = 1.2, nOff = out * (t / 2 + 0.06);
              for (const sd of [-1, 1]) {
                const dA = -sd * Math.cos(psi), dN = out * Math.sin(psi);
                const ma = sd * (w / 2 + 0.15) + dA * leaf / 2, mn = nOff + dN * leaf / 2;
                if (alongX) shutters.box(leaf, hole.h - 0.06, 0.1, cx + ma, ym, cz + mn, Math.atan2(-dN, dA));
                else shutters.box(leaf, hole.h - 0.06, 0.1, cx + mn, ym, cz + ma, Math.atan2(-dA, dN));
                // Its collider: the leaf's footprint (it stands nearly square to the wall, so the box is close).
                const ea = Math.abs(dA) * leaf + 0.1, en = Math.abs(dN) * leaf + 0.06;
                if (alongX) kit.hitbox(ea, hole.h - 0.06, en, cx + ma, y0 + 0.03, cz + mn, "wood", false);
                else kit.hitbox(en, hole.h - 0.06, ea, cx + mn, y0 + 0.03, cz + ma, "wood", false);
              }
            }
          } else {
            put(w + 0.5, 0.12, 0.5, 0, 0.06 + base, 0.2, steps);
            if (w < 2.6) addSwingDoor(cx, cz, y0, w, hole.h, alongX, out);
          }
        }
      };
      /**
       * A timber building on the town's level ground. `front` is "s" (the street lies to its south, front wall on z1)
       * or "n". `door` is the ground-floor door's centre as a fraction along the front.
       */
      const building = ({ x0, x1, z0, z1, front, floors = 1, wall = plank, label = "", labelColor, door = 0.5, openFront = false, tall = 0, balcony = false, stair = null, roofMaterial = shingle, backDoor = null, awningOn = true }) => {
        const w = x1 - x0, d = z1 - z0, t = 0.45;
        const frontZ = front === "s" ? z1 : z0, backZ = front === "s" ? z0 : z1;
        const frontOut = front === "s" ? 1 : -1;
        const winHoles = (len, n, sill, h, skip = []) => {
          const out = [];
          for (let i = 0; i < n; i++) {
            const c = len * (i + 0.5) / n;
            if (skip.some(([a, b]) => c > a - 1.2 && c < b + 1.2)) continue;
            out.push({ at: c - 0.8, w: 1.6, h, sill });
          }
          return out;
        };
        const doorW = 2.2, doorAt = w * door - doorW / 2;
        const fh = FH + tall;
        for (let f = 0; f < floors; f++) {
          const base = f * FH;
          const holesFront = f === 0
            ? (openFront ? [{ at: 1.2, w: w - 2.4, h: 2.9 }] : [{ at: doorAt, w: doorW, h: 2.9 }, ...winHoles(w, Math.max(2, Math.round(w / 4)), 1.0, 1.4, [[doorAt, doorAt + doorW]])])
            : [...winHoles(w, Math.max(2, Math.round(w / 4)), 0.9, 1.5, balcony ? [[w * 0.5, w * 0.5]] : []), ...(balcony ? [{ at: w * 0.5 - 1.1, w: 2.2, h: 2.7 }] : [])].sort((a, b) => a.at - b.at);
          const hh = f === floors - 1 ? fh : FH;
          wallRun(x0, frontZ, x1, frontZ, hh, t, wall, holesFront, base);
          if (!openFront || f > 0) dress(x0, frontZ, x1, frontZ, t, holesFront, base, frontOut);
          const backHoles = winHoles(w, Math.max(2, Math.round(w / 5)), 1.1, 1.3, backDoor && f === backDoor.floor ? [[backDoor.at, backDoor.at]] : []);
          if (backDoor && f === backDoor.floor) backHoles.push({ at: backDoor.at - 1.1, w: 2.2, h: 2.7 });
          backHoles.sort((a, b) => a.at - b.at);
          wallRun(x0, backZ, x1, backZ, hh, t, wall, backHoles, base);
          dress(x0, backZ, x1, backZ, t, backHoles, base, -frontOut);
          const sideHoles = winHoles(d, Math.max(1, Math.round(d / 5)), 1.1, 1.3);
          wallRun(x0, z0, x0, z1, hh, t, wall, sideHoles, base);
          wallRun(x1, z0, x1, z1, hh, t, wall, sideHoles, base);
          dress(x0, z0, x0, z1, t, sideHoles, base, -1); dress(x1, z0, x1, z1, t, sideHoles, base, 1);
        }
        const top = (floors - 1) * FH + fh;
        S(w + 0.9, 0.35, d + 0.9, (x0 + x1) / 2, top, (z0 + z1) / 2, roofMaterial);
        roofTrim.box(w + 1.0, 0.18, 0.14, (x0 + x1) / 2, top + 0.4, z0 - 0.45).box(w + 1.0, 0.18, 0.14, (x0 + x1) / 2, top + 0.4, z1 + 0.45);
        roofTrim.box(0.14, 0.18, d + 1.0, x0 - 0.45, top + 0.4, (z0 + z1) / 2).box(0.14, 0.18, d + 1.0, x1 + 0.45, top + 0.4, (z0 + z1) / 2);
        roofTrim.box(0.9, 1.6, 0.9, x0 + w * 0.2, top + 1.1, (z0 + z1) / 2 + (front === "s" ? -d * 0.15 : d * 0.15));
        kit.collider(0.9, 1.6, 0.9, x0 + w * 0.2, top + 1.1, (z0 + z1) / 2 + (front === "s" ? -d * 0.15 : d * 0.15));
        S(w + 0.8, 0.2, 2.3, (x0 + x1) / 2, 0, frontZ + frontOut * 1.3, plank);
        boards.push([x0 - 0.4, x1 + 0.4, frontZ + frontOut * 1.3 - 1.15, frontZ + frontOut * 1.3 + 1.15]);
        if (floors > 1) slab(x0, x1, z0, z1, FH, stair ? stair.hole : null, plank);
        // False front above the roof line, a sign, an awning.
        const dec = kit.batch(2);
        dec.box(w + 0.5, 1.8, 0.4, (x0 + x1) / 2, top + 1.2, frontZ + frontOut * 0.5);
        dec.box(w + 0.7, 0.22, 0.55, (x0 + x1) / 2, top + 2.2, frontZ + frontOut * 0.5);
        kit.collider(w + 0.5, 1.8, 0.4, (x0 + x1) / 2, top + 1.2, frontZ + frontOut * 0.5);
        kit.collider(w + 0.7, 0.22, 0.55, (x0 + x1) / 2, top + 2.2, frontZ + frontOut * 0.5);
        kit.deco(dec.mesh(wall, { shadow: true }));
        if (label) {
          const sg = textSign(label, Math.min(6, w - 1), 0.9, { fg: labelColor || "#f3dfb2", bg: "#3b2616", border: "#b98a45", font: "bold 58px serif" });
          sg.position.set((x0 + x1) / 2, top + 1.25, frontZ + frontOut * 0.75);
          if (front !== "s") sg.rotation.y = Math.PI;
          kit.deco(sg);
        }
        if (!openFront && floors === 1 && awningOn) {
          const aw = new THREE.Mesh(new THREE.BoxGeometry(w - 1, 0.07, 2.0), awning);
          aw.position.set((x0 + x1) / 2, 3.2, frontZ + frontOut * 1.2); aw.rotation.x = frontOut * 0.2; aw.castShadow = aw.receiveShadow = true; aw.raycast = () => {}; kit.deco(aw);
          for (const sx of [x0 + 0.6, x1 - 0.6]) braces.beam([sx, 2.5, frontZ + frontOut * 0.3], [sx, 3.3, frontZ + frontOut * 2.0], 0.1).box(0.1, 0.1, 1.9, sx, 3.4, frontZ + frontOut * 1.0);
          // The canvas collides in two strips that follow its fall (0.2 rad toward the street), the braces as beams.
          for (const uc of [0.7, 1.7]) {                     // strip centres, metres out from the wall
            const yc = 3.2 + Math.sin(0.2) * (1.2 - uc);     // the canvas: 3.4 at the wall, 3.0 at its edge
            kit.hitbox(w - 1, 0.28, 1.0, (x0 + x1) / 2, yc - 0.14, frontZ + frontOut * uc, "wood", false);
          }
          for (const sx of [x0 + 0.6, x1 - 0.6]) kit.beamCollider([sx, 2.5, frontZ + frontOut * 0.3], [sx, 3.3, frontZ + frontOut * 2.0], 0.12, { ray: false });
        }
        return { top, frontZ, backZ };
      };

      // North row (fronts face the street, +z).
      building({ x0: -47, x1: -38, z0: -16, z1: -7, front: "s", wall: adobe, label: "LAND OFFICE", door: 0.4, roofMaterial: adobe });
      S(2.6, 1.0, 0.8, -44.5, 0, -12.6, woodDark); S(0.8, 1.8, 3.0, -39.2, 0, -12, woodDark);
      building({ x0: -34, x1: -25, z0: -17, z1: -7, front: "s", wall: plankBlue, label: "SHERIFF", door: 0.62 });
      wallRun(-34, -12, -28, -12, 3.2, 0.2, iron, [{ at: 1.2, w: 1.0, h: 2.2 }]);
      S(0.2, 3.2, 3.2, -31, 0, -14.4, iron);
      S(2.4, 0.5, 1.0, -32.5, 0, -16.2, woodDark); S(2.4, 1.0, 1.2, -27.5, 0, -9.5, woodDark);
      building({ x0: -23, x1: -12, z0: -17, z1: -7, front: "s", wall: plankRed, label: "GENERAL STORE", door: 0.3 });
      S(1.0, 2.0, 7, -22, 0, -12, woodDark); S(1.0, 2.0, 5.5, -13, 0, -11.5, woodDark); S(5, 1.1, 1.2, -17, 0, -10.2, woodDark);
      S(1.2, 1.2, 1.2, -19.5, 0, -14, plank); S(1.2, 2.4, 1.2, -18.2, 0, -14.4, plank);
      {
        const sx0 = -9, sx1 = 9, sz0 = -17, sz1 = -7;
        const stairHole = { x0: sx0 + 0.8, x1: sx0 + 0.8 + 6.7, z0: sz0 + 0.8, z1: sz0 + 0.8 + 2.7 };
        building({ x0: sx0, x1: sx1, z0: sz0, z1: sz1, front: "s", floors: 2, wall: plankRed, label: "SALOON", door: 0.5, balcony: true, stair: { hole: stairHole } });
        stairs({ x: sx0 + 0.8, z: sz0 + 2.1, dir: "+x", w: 2.5, steps: 12, material: woodDark });
        S(7, 1.1, 1.0, 3.5, 0, -12.2, woodDark); S(1.0, 1.1, 3.4, 0.2, 0, -10.5, woodDark);
        for (const [x, z] of [[-4, -10], [-1, -9], [5, -9.2], [-5.5, -13.5]]) S(1.4, 0.9, 1.4, x, 0, z, woodDark);
        S(1.8, 1.4, 0.8, -7.8, 0, -9, woodDark);
        S(3, 1.0, 0.8, -1, FH, -16.2, woodDark); S(2.2, 0.6, 1.2, 6, FH, -14.5, woodDark); S(2.2, 0.6, 1.2, 3, FH, -14.5, woodDark);
        // Balcony over the street, with turned balusters.
        S(16, 0.3, 3.2, 0, FH - 0.3, sz1 + 1.6, plank);
        S(16, 1.0, 0.14, 0, FH, sz1 + 3.1, woodDark); S(0.14, 1.0, 3.0, -8, FH, sz1 + 1.5, woodDark); S(0.14, 1.0, 3.0, 8, FH, sz1 + 1.5, woodDark);
        for (const px of [-7.5, 7.5]) S(0.4, FH - 0.3, 0.4, px, 0, sz1 + 3.0, woodDark);
        const bal = kit.batch(2);
        for (let x = -7.8; x <= 7.8; x += 0.4) bal.cyl(0.04, 0.04, 0.9, x, FH + 0.45, sz1 + 3.1, 6);
        kit.deco(bal.mesh(woodDark, { shadow: true }));
      }
      building({ x0: 11, x1: 21, z0: -17, z1: -7, front: "s", wall: stone, label: "BANK", door: 0.35, roofMaterial: stone });
      wallRun(11, -13, 18, -13, 3.4, 0.5, stone, [{ at: 1.5, w: 2.2, h: 2.8 }]);
      wallRun(18, -17, 18, -13, 3.4, 0.5, stone, []);
      S(0.6, 2.4, 1.6, 17.8, 0, -14.6, iron);
      S(1.8, 1.1, 1.0, 13, 0, -9.5, woodDark); S(1.0, 1.0, 1.0, 19.8, 0, -16, iron); S(1.0, 1.0, 1.0, 19.8, 1.0, -16, iron);
      {
        const hx0 = 23, hx1 = 35, hz0 = -17, hz1 = -7;
        building({ x0: hx0, x1: hx1, z0: hz0, z1: hz1, front: "s", floors: 2, wall: plankBlue, label: "HOTEL", door: 0.35, backDoor: { floor: 1, at: 10.2 } });
        stairs({ x: hx0 + 0.8, z: hz0 - 1.4, dir: "+x", w: 2.2, steps: 12, material: woodDark });
        S(5.6, 0.3, 3.0, hx0 + 0.8 + 6.6 + 2.8, FH - 0.3, hz0 - 1.4, plank);
        S(5.6, 1.0, 0.14, hx0 + 0.8 + 6.6 + 2.8, FH, hz0 - 2.8, woodDark);
        S(0.4, FH - 0.3, 0.4, hx0 + 0.8 + 6.6 + 5.2, 0, hz0 - 2.7, woodDark);
        S(1.4, 0.9, 2.2, 26, 0, -13, woodDark); S(1.4, 0.9, 2.2, 31, 0, -11.5, woodDark);
        S(1.4, 0.6, 2.2, 26, FH, -13, woodDark); S(1.4, 0.6, 2.2, 31, FH, -11.5, woodDark);
      }
      building({ x0: 38, x1: 46, z0: -16, z1: -7, front: "s", wall: stone, label: "ASSAY OFFICE", door: 0.5, roofMaterial: stone });
      S(3.0, 1.0, 0.9, 42, 0, -13.8, woodDark); S(0.9, 1.6, 0.9, 39.2, 0, -15, iron);

      // South row (fronts face north, -z).
      building({ x0: -47, x1: -38, z0: 7, z1: 16, front: "n", wall: plankRed, label: "GUNSMITH", door: 0.55 });
      S(4, 1.0, 0.8, -43, 0, 13, woodDark); S(0.8, 2.0, 3, -46.2, 0, 11.5, woodDark);
      {
        building({ x0: -34, x1: -23, z0: 7, z1: 17, front: "n", wall: woodDark, label: "STABLE", openFront: true });
        for (const x of [-30.5, -27, -24.5]) S(0.2, 1.8, 3.2, x, 0, 9, woodDark);
        S(2.4, 1.0, 1.0, -31, 0, 14.6, woodDark); S(1.0, 1.0, 1.0, -25, 0, 15, plank);
      }
      const straw = (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"); g.fillStyle = "#b89a4a"; g.fillRect(0, 0, 64, 64); for (let i = 0; i < 260; i++) { g.strokeStyle = `rgba(${150 + srnd() * 80 | 0},${120 + srnd() * 70 | 0},${40 + srnd() * 30 | 0},.8)`; g.beginPath(); const x = srnd() * 64, y = srnd() * 64; g.moveTo(x, y); g.lineTo(x + 8 + srnd() * 14, y + (srnd() - 0.5) * 3); g.stroke(); } g.fillStyle = "rgba(60,40,20,.7)"; g.fillRect(0, 20, 64, 2); g.fillRect(0, 42, 64, 2); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; const m = new THREE.MeshStandardMaterial({ map: t, roughness: 1 }); m.userData.shared = m.userData._cachedShared = true; m.userData.footstepSurface = "grass"; return m; })();
      /** Straw bales: strapped blocks you can climb and hide behind. */
      const bale = (x, y, z, ry = 0) => {
        const a = Math.abs(Math.cos(ry)) > 0.5;
        kit.part(straw).box(1.4, 1.0, 1.0, x, y + 0.5, z, ry);
        kit.hitbox(a ? 1.4 : 1.0, 1.0, a ? 1.0 : 1.4, x, y, z, "grass", true);
      };
      bale(-28, 0, 15); bale(-26.4, 0, 15.2); bale(-27.2, 1.0, 15.1);
      {
        building({ x0: -19, x1: -9, z0: 7, z1: 17, front: "n", wall: stone, label: "SMITHY", openFront: true, roofMaterial: metal });
        // The forge: a stone hearth with a sooted hood and chimney over a bed of coals and a live fire.
        S(2.2, 1.1, 1.6, -17, 0, 15, stone);
        S(1.4, 0.9, 0.8, -12, 0, 12, woodDark);
        S(1.0, 1.4, 1.0, -10.4, 0, 15, woodDark);
        const hearth = kit.batch(2);
        hearth.box(2.2, 0.22, 0.2, -17, 1.21, 14.3).box(2.2, 0.22, 0.2, -17, 1.21, 15.7).box(0.2, 0.22, 1.2, -18.0, 1.21, 15).box(0.2, 0.22, 1.2, -16.0, 1.21, 15);
        hearth.box(2.0, 1.8, 0.35, -17, 2.0, 15.65);
        kit.deco(hearth.mesh(stone, { shadow: true }));
        const hood = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.35, 1.2, 4, 1, true), stone); hood.rotation.y = Math.PI / 4; hood.scale.set(1.0, 1, 0.75); hood.position.set(-17, 3.05, 15.1); hood.castShadow = true; hood.raycast = () => {};
        hood.material = hood.material.clone(); hood.material.side = THREE.DoubleSide; kit.deco(hood);
        kit.part(stone).box(0.8, 2.6, 0.7, -17, 4.9, 15.1);
        kit.hitbox(2.2, 0.22, 1.6, -17, 1.1, 15, "stone", true);    // the rim round the coals
        kit.hitbox(2.0, 1.8, 0.35, -17, 1.1, 15.65, "stone", true); kit.hitbox(1.9, 1.2, 1.43, -17, 2.45, 15.1, "stone", true); kit.hitbox(0.8, 2.6, 0.7, -17, 3.6, 15.1, "stone", true);
        const coals = new THREE.Group(); kit.deco(coals);
        N.molten(coals, world, new THREE.CircleGeometry(0.5, 18), { x: -17, y: 1.13, z: 15, scale: 3.4, intensity: 1.1, flow: [0.01, 0.01] });
        const fl = new THREE.PointLight(0xff8a40, 20, 12, 2); fl.position.set(-17, 1.9, 14.2); kit.light(fl);
        N.fire(coals, world, { x: -17, y: 1.16, z: 15, width: 0.7, height: 0.8, light: fl, lightBase: 19, sparks: 4 });
        const anvil = kit.batch(2); anvil.box(0.55, 0.16, 0.4, -12, 1.0, 12).box(0.3, 0.22, 0.26, -12, 1.2, 12).box(0.95, 0.18, 0.34, -12, 1.4, 12);
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.5, 10), iron); horn.rotation.z = Math.PI / 2; horn.position.set(-11.3, 1.4, 12); horn.castShadow = true; horn.raycast = () => {}; kit.deco(horn);
        kit.deco(anvil.mesh(iron, { shadow: true }));
        kit.collider(1.45, 0.58, 0.42, -11.77, 1.2, 12);
      }
      {
        const cx0 = -4, cx1 = 9, cz0 = 7, cz1 = 18;
        building({ x0: cx0, x1: cx1, z0: cz0, z1: cz1, front: "n", wall: plankWhite, label: "CHURCH", door: 0.5, tall: 2.6, awningOn: false });
        for (let i = 0; i < 4; i++) { S(3.4, 0.5, 0.7, cx0 + 2.8, 0, 11 + i * 1.5, woodDark); S(3.4, 0.5, 0.7, cx1 - 2.8, 0, 11 + i * 1.5, woodDark); }
        S(3, 1.2, 1.0, (cx0 + cx1) / 2, 0, cz1 - 1.4, stone);
        const tower = kit.batch(3), mx = (cx0 + cx1) / 2;
        tower.box(3.2, 5, 3.2, mx, 8.8, cz0 + 1.5).box(3.5, 0.3, 3.5, mx, 11.4, cz0 + 1.5).box(3.5, 0.3, 3.5, mx, 6.3, cz0 + 1.5);
        kit.collider(3.2, 5, 3.2, mx, 8.8, cz0 + 1.5);
        for (const [dx, dz] of [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]]) tower.box(0.25, 3.0, 0.25, mx + dx, 9.6, cz0 + 1.5 + dz);
        kit.deco(tower.mesh(plankWhite, { shadow: true }));
        const spire = new THREE.Mesh(new THREE.ConeGeometry(2.5, 4.2, 4), shingle); spire.position.set(mx, 13.75, cz0 + 1.5); spire.rotation.y = Math.PI / 4; spire.castShadow = true; spire.raycast = () => {}; kit.deco(spire);
        for (const [hw, y] of [[1.5, 12.35], [0.95, 13.75], [0.4, 15.15]]) kit.collider(hw * 2, 1.4, hw * 2, mx, y, cz0 + 1.5);
        const cross = kit.batch(2); cross.box(0.14, 1.4, 0.14, mx, 16.6, cz0 + 1.5).box(0.8, 0.14, 0.14, mx, 16.9, cz0 + 1.5);
        kit.collider(0.16, 1.4, 0.16, mx, 16.6, cz0 + 1.5); kit.collider(0.8, 0.16, 0.16, mx, 16.9, cz0 + 1.5);
        kit.deco(cross.mesh(plankWhite));
        const bell = new THREE.Mesh(new THREE.LatheGeometry([[0.08, 0.5], [0.25, 0.45], [0.33, 0.2], [0.52, -0.2], [0.58, -0.32], [0.5, -0.34], [0.001, -0.3]].map(([r, y]) => new THREE.Vector2(r, y)), 14), brass);
        bell.position.set(mx, 10.2, cz0 + 1.5); bell.castShadow = true; bell.raycast = () => {}; kit.deco(bell);
        world.tick((dt, t) => { const c = t % 40; bell.rotation.z = c < 3 ? Math.sin(c * 9) * 0.5 * (1 - c / 3) : 0; });
      }
      building({ x0: 13, x1: 23, z0: 7, z1: 17, front: "n", wall: adobe, label: "DOCTOR", door: 0.4 });
      S(2.2, 0.8, 1.0, 21, 0, 15.6, woodDark); S(1.8, 0.5, 0.9, 15.5, 0, 15.5, plank); S(1.0, 1.9, 1.0, 14, 0, 9.5, woodDark);
      {
        // The boarding house: two floors, a stair inside along the back wall, rooms upstairs.
        const bx0 = 37, bx1 = 49, bz0 = 7, bz1 = 17;
        const hole = { x0: bx0 + 0.8, x1: bx0 + 0.8 + 6.7, z0: bz1 - 0.8 - 2.7, z1: bz1 - 0.8 };
        building({ x0: bx0, x1: bx1, z0: bz0, z1: bz1, front: "n", floors: 2, wall: plankWhite, label: "BOARDING HOUSE", door: 0.7, stair: { hole } });
        stairs({ x: bx0 + 0.8, z: bz1 - 2.15, dir: "+x", w: 2.5, steps: 12, material: woodDark });
        wallRun(43, bz0, 43, bz1 - 3.6, 2.9, 0.2, plankWhite, [{ at: 1.0, w: 1.2, h: 2.3 }], FH);
        S(1.8, 0.6, 1.0, 40, FH, 8.6, woodDark); S(1.8, 0.6, 1.0, 46.5, FH, 8.6, woodDark); S(1.6, 1.0, 0.8, 47.6, 0, 10, woodDark);
      }

      // Doors swing on the shared map clock and collide as short oriented slabs.
      world.tick((dt, _t, p) => {
        const listedPeople = world.players?.();
        const people = listedPeople?.length ? listedPeople : (p ? [p] : []);
        for (const door of swingDoors) {
          let approached = false, withinHoldArea = false, positiveVotes = 0, negativeVotes = 0;
          for (const person of people) {
            if (!Number.isFinite(person?.x) || !Number.isFinite(person?.z)) continue;
            const radius = Math.max(0, Number.isFinite(person.radius) ? person.radius : 0.34);
            const feet = Number.isFinite(person.feet) ? person.feet : 0;
            const bodyHeight = Math.max(0, Number.isFinite(person.height) ? person.height : 3.3);
            if (!(feet < door.y0 + door.height + 0.12 && feet + bodyHeight > door.y0 - 0.12)) continue;
            const dx = person.x - door.cx, dz = person.z - door.cz;
            const planeDistance = door.alongX ? Math.abs(dz) : Math.abs(dx);
            const alongDistance = door.alongX ? Math.abs(dx) : Math.abs(dz);
            if (planeDistance <= 3 + radius && alongDistance <= door.width / 2 + 1.25 + radius) withinHoldArea = true;
            if (planeDistance <= 2.5 + radius && alongDistance <= door.width / 2 + 0.9 + radius) {
              approached = true;
              const signedSide = door.alongX ? dz : dx;
              if (Math.abs(signedSide) > 0.05) {
                const sign = Math.sign(signedSide) * door.out * (door.alongX ? 1 : -1);
                if (sign > 0) positiveVotes++; else negativeVotes++;
              }
            }
          }
          const shouldOpen = approached || (door.open && withinHoldArea);
          if (shouldOpen && !door.open) {
            if (positiveVotes > negativeVotes) door.pushSign = 1;
            else if (negativeVotes > positiveVotes) door.pushSign = -1;
          }
          door.open = shouldOpen;
          const target = door.open ? door.pushSign * 1.36 : 0;
          door.angle += THREE.MathUtils.clamp(target - door.angle, -dt * 5.2, dt * 5.2);
          const yaw = door.baseYaw + door.angle;
          door.pivot.rotation.y = yaw;
          for (let i = 0; i < door.colliders.length; i++) {
            const collider = door.colliders[i], distance = (i + 0.5) * door.segmentLength;
            collider.position.set(door.hingeX + Math.cos(yaw) * distance, door.y0 + door.height / 2, door.hingeZ - Math.sin(yaw) * distance);
            collider.rotation.y = yaw;
            collider.updateMatrixWorld(true);
            collider.userData.wallBox.setFromObject(collider);
          }
        }
      });

      const basin = (x, z, radius, level) => {
        const body = createWaterBody(THREE, field, { disc: [x, z, radius], level, flow: 0, foam: 0.1, tint: 0x33574b });
        body.setLight({ sunDir: this.env.sun[2], sunColor: this.env.sun[0], sunIntensity: this.env.sun[1], light: .58 });
        kit.deco(body.group);
        host.waterMirror(body);
      };

      // The street: a well, wagons, barrels and crates, hitching rails, troughs, lamps.
      {
        ringCollider(2, 0, -0.5, 1.17, 1.1, 0.32);
        // Leave headroom above the rim for a standing jump straight out of the water.
        for (const x of [.9, 3.1]) kit.solid(.2, 3.8, .2, x, 0, -.5, woodDark);
        kit.solid(2.4, .2, .2, 2, 3.8, -.5, woodDark);
        const stoneDS = stone.clone(); stoneDS.side = THREE.DoubleSide;
        const curb = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.34, 1.1, 28, 1, true), stoneDS); curb.position.set(2, 0.55, -0.5); curb.castShadow = curb.receiveShadow = true; curb.raycast = () => {}; kit.deco(curb);
        const lip = new THREE.Mesh(new THREE.RingGeometry(1.02, 1.36, 28), stoneDS); lip.rotation.x = -Math.PI / 2; lip.position.set(2, 1.1, -0.5); lip.receiveShadow = true; lip.raycast = () => {}; kit.deco(lip);
        const inner = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.02, 1.0, 28, 1, true), stoneDS); inner.position.set(2, 0.6, -0.5); inner.raycast = () => {}; kit.deco(inner);
        basin(2, -0.5, 1.02, 0.25);
        const frame = kit.part(woodDark);
        for (const side of [-1, 1]) {
          frame.box(2.8, .12, .86, 2, 4.04, -.5 + side * .41, 0, 0, .28 * side);
          kit.hitbox(2.8, .31, .82, 2, 3.89, -.5 + side * .41, "wood");
        }
        frame.cyl(.02, .02, 2.4, 2.67, 2.6, -.5, 5).cyl(.24, .2, .34, 2.67, 1.25, -.5, 10);
        kit.hitbox(.48, .34, .48, 2.67, 1.08, -.5, "wood", true);   // the bucket, for anyone down the well
        kit.hitbox(.06, 2.4, .06, 2.67, 1.4, -.5, "wood", false);   // and its rope
      }
      const wheelGeo = (() => {
        const parts = [];
        parts.push(new THREE.TorusGeometry(0.66, 0.06, 6, 20));
        const hub = new THREE.CylinderGeometry(0.11, 0.11, 0.18, 8); hub.rotateX(Math.PI / 2); parts.push(hub);
        for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; const sp = new THREE.BoxGeometry(0.05, 0.62, 0.05); sp.translate(0, 0.37, 0); sp.rotateZ(a); parts.push(sp); }
        return N.mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)), false);
      })();
      /** A freight wagon with spoked wheels; `broken` drops it on one axle, wheels off, half buried in the sand. */
      const wagon = (x, z, ry, broken = false) => {
        const a = Math.abs(Math.cos(ry)) > 0.5, y0 = G(x, z), tilt = broken ? 0.16 : 0;
        if (!broken) S(a ? 4 : 2, 1.0, a ? 2 : 4, x, y0 + 0.5, z, woodDark);
        const bed = kit.part(woodDark);
        if (broken) {
          // The bed lies turned (ry) and tipped: it collides in columns that follow it.
          const wreck = kit.batch(2); wreck.box(a ? 4 : 2, 0.4, a ? 2 : 4, x, y0 + 0.45, z, ry, a ? 0 : tilt, a ? tilt : 0);
          kit.autoCollide(wreck.parts, { cell: 0.4, surface: "wood", tol: 0.15 });
          bed.parts.push(...wreck.parts);
        }
        for (const e of [-1, 1]) {
          const railX = x + (a ? 0 : e * 1.0), railZ = z + (a ? e * 1.0 : 0);
          bed.box(a ? 4.1 : 0.12, 0.7, a ? 0.12 : 4.1, railX, y0 + (broken ? 0.8 : 1.35), railZ, 0, a ? 0 : tilt, a ? tilt : 0);
          kit.collider(a ? 4.1 : 0.12, 0.7, a ? 0.12 : 4.1, railX, y0 + (broken ? 0.8 : 1.35), railZ);
        }
        if (!broken) for (let k = -1; k <= 1; k++) for (const e of [-1, 1]) {
          const postX = x + (a ? k * 1.4 : e * 0.95), postZ = z + (a ? e * 0.95 : k * 1.4);
          bed.box(0.07, 1.4, 0.07, postX, y0 + 2.3, postZ);
          kit.collider(0.1, 1.4, 0.1, postX, y0 + 2.3, postZ);
        }
        const spots = a ? [[-1.4, -1.1], [1.4, -1.1], [-1.4, 1.1], [1.4, 1.1]] : [[-1.1, -1.4], [-1.1, 1.4], [1.1, -1.4], [1.1, 1.4]];
        spots.forEach(([dx, dz], k) => {
          if (broken && k > 1) {
            // A wheel off its axle, lying in the sand.
            const w = new THREE.Mesh(wheelGeo, woodDark); w.position.set(x + dx * 1.8, y0 + 0.08, z + dz * 1.6); w.rotation.x = Math.PI / 2 + 0.08; w.castShadow = true; w.raycast = () => {}; kit.deco(w);
            return;
          }
          const w = new THREE.Mesh(wheelGeo, woodDark); w.position.set(x + dx, y0 + (broken ? 0.5 : 0.72), z + dz); w.scale.setScalar(1.05); if (!a) w.rotation.y = Math.PI / 2; w.castShadow = true; w.raycast = () => {}; kit.deco(w);
        });
        if (!broken) { bed.box(a ? 2.6 : 0.12, 0.12, a ? 0.12 : 2.6, x + (a ? 3.2 : 0), y0 + 0.5, z + (a ? 0 : 3.2)); kit.collider(a ? 2.6 : 0.14, 0.14, a ? 0.14 : 2.6, x + (a ? 3.2 : 0), y0 + 0.5, z + (a ? 0 : 3.2)); }
      };
      wagon(-16, 2.6, 0); wagon(14, -2.4, 0); wagon(-29, -1.4, Math.PI / 2);
      const barrelProfile = [[0.001, 0], [0.38, 0], [0.46, 0.2], [0.52, 0.55], [0.46, 0.9], [0.38, 1.1], [0.001, 1.1]];
      const hoopB = kit.part(iron);
      const barrel = (x, z, y = null) => {
        const b0 = y ?? (G(x, z) + lift(x, z, 0.5));
        kit.hitbox(0.9, 1.1, 0.9, x, b0, z, "wood", true);
        lathe(barrelProfile, woodDark, x, b0, z, 14);
        for (const [yy, r] of [[0.14, 0.43], [0.4, 0.51], [0.72, 0.51], [0.98, 0.43]]) hoopB.cyl(r + 0.01, r + 0.01, 0.05, x, b0 + yy, z, 14);
      };
      for (const [x, z] of [[-6.5, 5.6], [-6.5, 4.4], [8, -5.6], [24, 6], [-24, -6], [19, 5.6], [36, -5.6], [-36.5, 5.6]]) barrel(x, z);
      const strapB = kit.part(woodDark);
      const crate = (x, z, n = 1, y = null) => {
        const c0 = y ?? (G(x, z) + lift(x, z, 0.7));
        S(1.2, 1.2 * n, 1.2, x, c0, z, plank);
        for (let k = 0; k < n; k++) strapB.box(1.26, 0.1, 1.26, x, c0 + 0.15 + k * 1.2, z).box(1.26, 0.1, 1.26, x, c0 + 1.05 + k * 1.2, z);
      };
      for (const [x, z, n] of [[-30, 5.2, 1], [-29, 4.2, 2], [29, -5.2, 1], [28, -5.8, 2], [5, 5.4, 1], [-12, -5.4, 1], [-42.5, -5.6, 1]]) crate(x, z, n);
      {
        const rail = kit.part(woodDark);
        for (const x of [-40, -24, -8, 8, 24, 40]) {
          const rn = Math.max(lift(x - 1.8, -6.2, 0.2), lift(x, -6.2, 0.2), lift(x + 1.8, -6.2, 0.2)), rs = Math.max(lift(x + 2.2, 6.3, 0.2), lift(x + 4, 6.3, 0.2), lift(x + 5.8, 6.3, 0.2));
          for (const [cx, cz, base] of [[x, -6.2, rn], [x + 4, 6.3, rs]]) {
            if (Math.abs(cx) > 47) continue;
            for (const px of [cx - 1.6, cx + 1.6]) { rail.box(0.14, 1.1, 0.14, px, base + 0.55, cz); kit.collider(0.14, 1.1, 0.14, px, base + 0.55, cz); }
            rail.box(3.6, 0.1, 0.1, cx, base + 0.95, cz); kit.collider(3.6, 0.1, 0.1, cx, base + 0.95, cz);
          }
        }
        for (const [x, z] of [[-24, -5.4], [8, 5.6]]) { rail.box(2.4, 0.5, 0.7, x, lift(x, z, 1.2) + 0.25, z); kit.collider(2.4, 0.5, 0.7, x, lift(x, z, 1.2) + 0.25, z); }
      }
      {
        const lampPost = kit.part(iron), lenses = kit.batch(1);
        for (const [x, z] of [[-16, 5.8], [0, -5.8], [16, 5.8], [-30, -5.8], [30, 5.8], [8, 5.8], [-44, 5.8], [44, -5.8]]) { const l0 = lift(x, z, 0.2); kit.collider(0.16, 3.6, 0.16, x, l0 + 1.8, z); lampPost.box(0.14, 3.6, 0.14, x, l0 + 1.8, z).box(0.6, 0.08, 0.08, x + 0.3, l0 + 3.5, z); lenses.box(0.26, 0.36, 0.26, x + 0.6, l0 + 3.3, z); }
        kit.deco(lenses.mesh(new THREE.MeshStandardMaterial({ color: 0x302418, emissive: 0xffb24a, emissiveIntensity: 0.6, roughness: 0.2 })));
      }
      /** A water tank on four braced legs: staves, iron hoops, a shingled cap and a spout pointing `spout` (radians). */
      const waterTower = (wx, wz, spout = 0) => {
        for (const [px, pz] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) S(0.5, 8.5, 0.5, wx + px, G(wx + px, wz + pz) - 0.3, wz + pz, woodDark);
        const braceB = kit.part(woodDark);
        for (const y of [2.5, 5.5]) for (const [a, b] of [[[-1.6, -1.6], [1.6, -1.6]], [[1.6, -1.6], [1.6, 1.6]], [[1.6, 1.6], [-1.6, 1.6]], [[-1.6, 1.6], [-1.6, -1.6]]]) braceB.beam([wx + a[0], y, wz + a[1]], [wx + b[0], y + 3, wz + b[1]], 0.14).beam([wx + a[0], y + 3, wz + a[1]], [wx + b[0], y, wz + b[1]], 0.14);
        braceB.box(4.0, 0.3, 4.0, wx, 8.35, wz);
        kit.part(woodDark).cyl(2.6, 2.6, 3.8, wx, 10.4, wz, 28);
        ringCollider(wx, 8.5, wz, 2.48, 3.8, 0.3, 24);
        const hoops = kit.part(iron); for (const y of [9.0, 10.0, 10.9, 11.8]) hoops.cyl(2.64, 2.64, 0.12, wx, y, wz, 28);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(2.9, 1.6, 28), shingle); cap.position.set(wx, 13.1, wz); cap.castShadow = true; cap.raycast = () => {}; kit.deco(cap);
        const c = Math.cos(spout), s = Math.sin(spout);
        hoops.cyl(0.16, 0.16, 5.5, wx + c * 3.1, 8.2, wz + s * 3.1, 8).cyl(0.32, 0.32, 0.4, wx + c * 3.1, 5.2, wz + s * 3.1, 8);
        hoops.box(Math.abs(c) * 1.2 + 0.3, 0.3, Math.abs(s) * 1.2 + 0.3, wx + c * 2.4, 9.4, wz + s * 2.4);
      };
      waterTower(30.5, 13);

      // ── The railway ──────────────────────────────────────────────────────────────────
      {
        const rails = kit.part(iron), ties = kit.part(woodDark), spikes = kit.batch(1), L = 340;
        for (const z of [RZ - 0.72, RZ + 0.72]) rails.box(L * 2, 0.07, 0.17, 0, 0.14, z).box(L * 2, 0.12, 0.05, 0, 0.21, z).box(L * 2, 0.07, 0.11, 0, 0.29, z);
        for (let x = -L + 0.5; x < L; x += 0.9) {
          ties.box(0.24, 0.13, 2.6, x + (srnd() - 0.5) * 0.06, 0.06, RZ + (srnd() - 0.5) * 0.08, (srnd() - 0.5) * 0.04);
          if (Math.abs(x) < 120) for (const z of [RZ - 0.72, RZ + 0.72]) spikes.box(0.06, 0.05, 0.06, x, 0.19, z + 0.12);
        }
        kit.deco(spikes.mesh(iron));
      }
      // Signals and crossing gates where the road crosses into the station yard.
      const lamps = [], arms = [];
      for (const sx of [-14, 14]) {
        const post = kit.part(iron); post.box(0.25, 3.6, 0.25, sx, 1.8, RZ + 3.2).box(0.7, 0.9, 0.3, sx, 3.9, RZ + 3.2);
        kit.hitbox(0.3, 4.3, 0.4, sx, 0, RZ + 3.2, "metal", true);
        const lens = new THREE.Mesh(new THREE.CircleGeometry(0.22, 18), new THREE.MeshBasicMaterial({ color: 0x3a0d0a })); lens.position.set(sx, 3.9, RZ + 3.04); lens.rotation.y = Math.PI; lens.raycast = () => {}; kit.deco(lens); lamps.push(lens);
        // The gate arm: pivoted on the mast's road side at 1.05 m with a counterweight behind, upright at rest and
        // lowered across the road (toward the crossing's middle) while the signals warn. Banded red and white.
        const dir = -Math.sign(sx), az = RZ + 3.45, py = 1.05;
        const turn = new THREE.Group(), swing = new THREE.Group();
        turn.position.set(sx, py, az); turn.rotation.y = dir > 0 ? 0 : Math.PI; turn.add(swing);
        const pole = new THREE.Mesh(new THREE.BoxGeometry(5, 0.12, 0.12), plain("dt-arm", 0xd8d0c0, { rough: .6 })); pole.position.x = 2.6; swing.add(pole);
        const bandMat = plain("dt-arm-band", 0x9c1f16, { rough: .6 });
        for (let k = 0; k < 4; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.15, 0.15), bandMat); b.position.x = 0.9 + k * 1.2; swing.add(b); }
        const cw = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.32, 0.2), iron); cw.position.x = -0.42; swing.add(cw);
        turn.traverse((o) => { o.castShadow = false; o.raycast = () => {}; });
        kit.deco(turn);
        arms.push({ sx, dir, az, py, swing });
      }
      // Crossbucks where the mine road crosses the line.
      for (const [x, z] of [[-54.5, RZ + 4], [-47.5, RZ - 4]]) {
        const cb = kit.part(plankWhite); cb.box(0.16, 3.4, 0.16, x, 1.7, z).box(2.0, 0.25, 0.05, x, 3.0, z + 0.1, 0, 0.6).box(2.0, 0.25, 0.05, x, 3.0, z + 0.1, 0, -0.6);
        kit.hitbox(0.2, 3.4, 0.2, x, 0, z, "wood", true);
      }
      // The train: loco, tender, boxcar, through every 40 s on the shared clock (signals from 18 s, the train 20–40 s).
      const cycle = (t) => t % 40;
      const center = (t) => { const c = cycle(t); if (c < 20) return null; return -330 + (c - 20) / 20 * 660; };
      // The gate arms: up (85°) at rest, down over 18–19.5 s as the signals start, up again over 36–37.5 s.
      const RAISED = 1.48;
      const armAngle = (t) => { const c = cycle(t); return c < 18 ? RAISED : c < 19.5 ? RAISED * (1 - smooth(18, 19.5, c)) : c < 36 ? 0 : c < 37.5 ? RAISED * smooth(36, 37.5, c) : RAISED; };
      {
        const shade = (() => {
          const c = document.createElement("canvas"); c.width = 128; c.height = 64;
          const g = c.getContext("2d"), grd = g.createLinearGradient(0, 0, 0, 64);
          grd.addColorStop(0, "rgba(0,0,0,0)"); grd.addColorStop(0.35, "rgba(0,0,0,.55)"); grd.addColorStop(0.65, "rgba(0,0,0,.55)"); grd.addColorStop(1, "rgba(0,0,0,0)");
          g.fillStyle = grd; g.fillRect(0, 0, 128, 64);
          const t = new THREE.CanvasTexture(c); return new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, fog: true });
        })();
        const driverGeo = (r) => {
          const parts = [];
          const tire = new THREE.CylinderGeometry(r, r, 0.14, 26); tire.rotateX(Math.PI / 2); parts.push(tire);
          const web = new THREE.CylinderGeometry(r * 0.82, r * 0.82, 0.05, 26); web.rotateX(Math.PI / 2); web.translate(0, 0, 0.085); parts.push(web);
          const hub = new THREE.CylinderGeometry(r * 0.2, r * 0.2, 0.22, 12); hub.rotateX(Math.PI / 2); parts.push(hub);
          for (let k = 0; k < 10; k++) { const sp = new THREE.BoxGeometry(r * 0.12, r * 0.74, 0.07); sp.translate(0, r * 0.45, 0); sp.rotateZ(k / 10 * TAU); parts.push(sp); }
          const cw = new THREE.BoxGeometry(r * 0.5, r * 0.4, 0.07); cw.translate(0, r * 0.62, 0.1); parts.push(cw);
          return N.mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)), false);
        };
        const smokeMat = mat("dt-smoke", null, { color: 0x15161a, metal: .6, rough: .6 });
        const bodyOf = (offset, kind) => {
          // The collider: invisible, but what bullets and feet meet. The train is built on it.
          const m = kit.box(9, 3.4, 3.2, 0, 0.9, RZ, hidden);
          const parts = [];
          const add = (geo, material, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, material); o.position.set(x, y - 2.6, z); o.rotation.set(rx, ry, rz); parts.push(o); return o; };
          const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 3.8), shade); shadowPlane.rotation.x = -Math.PI / 2; shadowPlane.position.set(0, 0.36 - 2.6, 0); parts.push(shadowPlane);
          const body = kit.batch(2), trimT = kit.batch(2);
          const wheelSpin = [], rods = [];
          if (kind === "loco") {
            body.box(8.6, 0.5, 2.5, 0.0, 1.35, 0).box(8.6, 0.12, 2.9, 0, 1.6, 0);
            const boiler = new THREE.CylinderGeometry(1.12, 1.12, 5.4, 28); boiler.rotateZ(Math.PI / 2); add(boiler, iron, 1.0, 3.0, 0);
            const smokebox = new THREE.CylinderGeometry(1.18, 1.18, 0.9, 28); smokebox.rotateZ(Math.PI / 2); add(smokebox, smokeMat, 3.85, 3.0, 0);
            const door = new THREE.CircleGeometry(1.0, 28); door.rotateY(Math.PI / 2); add(door, smokeMat, 4.32, 3.0, 0);
            for (const x of [-0.9, 0.9, 2.6]) { const band = new THREE.CylinderGeometry(1.16, 1.16, 0.1, 28); band.rotateZ(Math.PI / 2); add(band, brass, x, 3.0, 0); }
            const stack = new THREE.LatheGeometry([[0.3, 0], [0.3, 0.9], [0.42, 1.25], [0.62, 1.6], [0.62, 1.68], [0.3, 1.5]].map(([r, h]) => new THREE.Vector2(r, h)), 16); add(stack, iron, 3.5, 4.0, 0);
            add(new THREE.SphereGeometry(0.46, 16, 10, 0, TAU, 0, Math.PI / 2), brass, 1.6, 4.1, 0);
            add(new THREE.SphereGeometry(0.36, 14, 8, 0, TAU, 0, Math.PI / 2), iron, 0.3, 4.1, 0);
            add(new THREE.CylinderGeometry(0.07, 0.07, 0.5, 8), brass, -0.4, 4.35, 0.3);
            body.box(0.5, 0.7, 0.55, 3.0, 4.35, 0);
            add(new THREE.CircleGeometry(0.2, 14), new THREE.MeshBasicMaterial({ color: 0xfff0c0 }), 3.26, 4.35, 0, 0, Math.PI / 2, 0);
            body.box(2.8, 0.2, 3.0, -3.0, 1.8, 0);
            for (const s of [-1, 1]) body.box(2.8, 0.7, 0.12, -3.0, 2.25, s * 1.42).box(2.8, 0.6, 0.12, -3.0, 4.15, s * 1.42).box(0.5, 1.4, 0.12, -4.15, 3.2, s * 1.42).box(0.5, 1.4, 0.12, -1.85, 3.2, s * 1.42);
            body.box(0.12, 2.5, 3.0, -4.35, 3.1, 0).box(3.4, 0.16, 3.5, -3.0, 4.6, 0);
            trimT.box(2.8, 0.1, 3.05, -3.0, 4.5, 0).box(0.1, 1.0, 0.1, -1.7, 2.6, 1.46).box(0.1, 1.0, 0.1, -1.7, 2.6, -1.46);
            for (let k = -4; k <= 4; k++) trimT.beam([4.4, 0.55, k * 0.3], [5.4, 0.35, k * 0.12], 0.07);
            trimT.beam([5.4, 0.35, -0.5], [5.4, 0.35, 0.5], 0.09).box(0.1, 0.4, 2.4, 4.45, 0.75, 0);
            for (const s of [-1, 1]) { const cyl = new THREE.CylinderGeometry(0.28, 0.28, 1.5, 12); cyl.rotateZ(Math.PI / 2); add(cyl, iron, 2.9, 1.3, s * 1.4); trimT.box(0.2, 0.2, 0.12, 2.0, 1.3, s * 1.5); }
            const dg = driverGeo(0.9);
            for (const s of [-1, 1]) for (const wx of [-1.9, 0.1, 2.1]) { const w = new THREE.Mesh(dg, iron); w.position.set(wx, 1.15 - 2.6, s * 1.5); parts.push(w); wheelSpin.push([w, wx]); }
            for (const s of [-1, 1]) { const rod = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.14, 0.08), iron); rod.position.set(0.1, 1.15 - 2.6, s * 1.62); parts.push(rod); rods.push([rod, 0.1, s]); }
            const lead = driverGeo(0.52);
            for (const s of [-1, 1]) { const w = new THREE.Mesh(lead, iron); w.position.set(3.7, 0.8 - 2.6, s * 1.5); parts.push(w); wheelSpin.push([w, 3.7, 0.52 / 0.9]); }
          } else if (kind === "tender") {
            body.box(8.2, 0.4, 2.7, 0, 1.3, 0).box(8.0, 1.7, 0.14, 0, 2.3, 1.3).box(8.0, 1.7, 0.14, 0, 2.3, -1.3).box(0.14, 1.7, 2.7, 4.0, 2.3, 0).box(0.14, 2.2, 2.7, -4.0, 2.55, 0);
            trimT.box(8.1, 0.12, 0.3, 0, 3.2, 1.3).box(8.1, 0.12, 0.3, 0, 3.2, -1.3);
            const coal = N.rock(srnd, iron, { x: 0, y: 3.1 - 2.6, z: 0, size: 1.3, squash: 0.5, detail: 2 });
            coal.scale(2.8, 1, 1.0); coal.translate(0, 0.2, 0);
            add(coal, mat("dt-coal", null, { color: 0x131315, rough: .6, metal: .1 }), 0, 2.6, 0);
            body.box(0.5, 0.5, 0.5, 4.5, 1.6, 0).box(0.5, 0.5, 0.5, -4.5, 1.6, 0);
          } else {
            body.box(8.0, 0.35, 2.7, 0, 1.3, 0);
            body.box(7.8, 2.3, 0.14, 0, 2.6, 1.3).box(7.8, 2.3, 0.14, 0, 2.6, -1.3).box(0.14, 2.3, 2.7, 3.9, 2.6, 0).box(0.14, 2.3, 2.7, -3.9, 2.6, 0);
            body.box(8.4, 0.18, 3.2, 0, 3.85, 0).box(8.2, 0.14, 2.6, 0, 4.0, 0);
            for (const s of [-1, 1]) { trimT.box(2.2, 2.2, 0.1, 0.4, 2.6, s * 1.4).box(2.4, 0.1, 0.16, 0.4, 3.78, s * 1.4).box(0.12, 0.12, 0.16, 1.6, 2.6, s * 1.44).box(2.4, 0.08, 0.16, 0.4, 1.52, s * 1.4); for (let x = -3.5; x <= 3.5; x += 1.75) trimT.box(0.1, 2.3, 0.08, x, 2.6, s * 1.38); }
            for (const x of [-4.05, 4.05]) trimT.box(0.08, 1.2, 0.08, x, 2.2, 1.0).box(0.08, 1.2, 0.08, x, 2.2, -1.0).box(0.08, 0.08, 2.0, x, 2.8, 0);
            body.box(0.5, 0.5, 0.5, 4.5, 1.6, 0).box(0.5, 0.5, 0.5, -4.5, 1.6, 0);
          }
          if (kind !== "loco") {
            const truck = driverGeo(0.46);
            for (const bx of [-2.7, 2.7]) for (const s of [-1, 1]) for (const dx of [-0.55, 0.55]) { const w = new THREE.Mesh(truck, iron); w.position.set(bx + dx, 0.58 - 2.6, s * 1.4); parts.push(w); wheelSpin.push([w, bx + dx, 0.46 / 0.9]); }
            for (const bx of [-2.7, 2.7]) trimT.box(1.8, 0.2, 2.9, bx, 0.8, 0);
          }
          const bm = body.mesh(kind === "tender" ? iron : plankRed, { shadow: false }); if (bm) { bm.position.y = -2.6; parts.push(bm); }
          const tm = trimT.mesh(kind === "loco" ? brass : iron, { shadow: false }); if (tm) { tm.position.y = -2.6; parts.push(tm); }
          for (const p of parts) { p.raycast = () => {}; p.castShadow = false; m.add(p); }
          const trainPath = (t) => { const x = center(t); return x === null ? null : { x, y: 0, z: 0 }; };
          world.mover({ mesh: m, box: m.userData.wallBox, size: [9, 3.4, 3.2], home: new THREE.Vector3(offset, 0.9 + 1.7, RZ), path: trainPath });
          if (kind === "loco") {
            const trackPart = (x, y, z, w, h, d) => {
              const box = kit.collider(w, h, d, offset + x, y, RZ + z);
              world.mover({ mesh: new THREE.Object3D(), box, size: [w, h, d], home: new THREE.Vector3(offset + x, y, RZ + z), path: trainPath });
            };
            trackPart(3.5, 4.85, 0, 1.3, 1.7, 1.3);
            trackPart(-3, 4.6, 0, 3.4, 0.16, 3.5);
            trackPart(4.9, 0.45, 0, 1.1, 0.5, 2.4);
          }
          world.tick((dt, t) => {
            const x = center(t);
            if (x === null) return;
            const base = x + offset;
            for (const [w, wx, k = 1] of wheelSpin) w.rotation.z = -(base + wx) / (0.9 * k);
            for (const [rod, rx, s] of rods) { const a = -(base + rx) / 0.9 + (s > 0 ? 0 : Math.PI / 2); rod.position.set(rx + Math.cos(a) * 0.35, 1.15 - 2.6 + Math.sin(a) * 0.35, s * 1.62); }
          });
        };
        bodyOf(10.2, "loco");
        bodyOf(0, "tender");
        bodyOf(-10.2, "boxcar");
        world.zone({ kind: "damage", x: 0, z: RZ, w: 31, d: 4.4, y0: -1, h: 3.2, amount: 100, rate: 0.2, label: "train", at: (t) => { const x = center(t); return x === null ? { x: 0, z: 999 } : { x, z: RZ }; } });
        world.tick((dt, t) => {
          const c = cycle(t), warn = c >= 18 && c < 36;
          const on = warn && (c >= 24 || Math.floor(t * 2) % 2 === 0);
          for (const l of lamps) l.material.color.setHex(on ? 0xff3a2a : 0x3a0d0a);
          const a = armAngle(t);
          for (const g of arms) g.swing.rotation.z = a;
        });
        // The arms collide: lying across the road while down, standing by the mast while up (nothing while they
        // swing). A box never closes on someone standing where it would go: it waits until they have moved.
        for (const g of arms) {
          const clear = (cx, cy, hw, hh) => !world.players().some((p) => Math.abs(p.x - cx) < hw + 0.45 && Math.abs(p.z - g.az) < 0.55 && p.feet < cy + hh && p.feet > cy - hh - 1.9);
          let lowOn = false, highOn = false;
          // Down: the pole and the counterweight behind the mast. Up: the pole, with the counterweight hanging below the pivot.
          const low = kit.collider(5.8, 0.2, 0.2, g.sx + g.dir * 2.2, g.py, g.az);
          if (low) world.mover({ mesh: new THREE.Object3D(), box: low, size: [5.8, 0.2, 0.2], home: new THREE.Vector3(), carry: false, path: (t) => {
            const cx = g.sx + g.dir * 2.2;
            if (armAngle(t) > 0.12) { lowOn = false; return null; }
            if (!lowOn && !clear(cx, g.py, 2.9, 0.1)) return null;
            lowOn = true; return { x: cx, y: g.py, z: g.az };
          } });
          const high = kit.collider(0.7, 5.8, 0.2, g.sx + g.dir * 0.15, g.py + 2.2, g.az);
          if (high) world.mover({ mesh: new THREE.Object3D(), box: high, size: [0.7, 5.8, 0.2], home: new THREE.Vector3(), carry: false, path: (t) => {
            const cx = g.sx + g.dir * 0.15;
            if (armAngle(t) < RAISED - 0.15) { highOn = false; return null; }
            if (!highOn && !clear(cx, g.py + 2.2, 0.35, 2.9)) return null;
            highOn = true; return { x: cx, y: g.py + 2.2, z: g.az };
          } });
        }
        const smoke = [];
        for (let k = 0; k < 10; k++) { const s = sprite(0x8d8780, 3, 0, 0, 0, 0, false); kit.deco(s); smoke.push(s); }
        world.tick((dt, t) => { const x = center(t); smoke.forEach((s, k) => { if (x === null) { s.material.opacity = 0; return; } const u = ((t * 1.1 + k / 10) % 1); s.position.set(x + 13.7 - u * 9, 6.0 + u * 5, RZ + Math.sin(k) * 0.4); s.scale.setScalar(1.6 + u * 5); s.material.opacity = 0.55 * (1 - u) * (u < 0.1 ? u * 10 : 1); }); });
      }

      // ── The station ──────────────────────────────────────────────────────────────────
      {
        building({ x0: 2, x1: 18, z0: -50, z1: -43, front: "s", wall: plankRed, label: "DUSTFALL", door: 0.3, backDoor: { floor: 0, at: 11 } });
        // The platform: the depot's boardwalk carried on either side and out to the track edge.
        S(15.6, 0.2, 2.3, -6.2, 0, -41.7, plank); S(15.6, 0.2, 2.3, 26.2, 0, -41.7, plank);
        S(48, 0.2, 1.75, 10, 0, -39.675, plank);
        const edge = kit.part(plankWhite); edge.box(48, 0.04, 0.3, 10, 0.21, -39.0);
        boards.push([-14, 34, -42.85, -38.8]);
        // Inside: a ticket counter and benches; out on the platform, a baggage cart, benches and mail sacks.
        S(0.8, 1.1, 4.5, 8.5, 0, -47.6, woodDark); S(3.0, 0.5, 0.7, 14.5, 0, -45.0, woodDark);
        S(3.0, 0.5, 0.7, -4, 0.2, -42.2, woodDark); S(3.0, 0.5, 0.7, 24, 0.2, -42.2, woodDark);
        crate(-9, -41.2, 1, 0.2); crate(-10.3, -41.6, 2, 0.2); barrel(31, -41.5, 0.2); barrel(32.2, -42.1, 0.2);
        S(2.6, 0.9, 1.4, -1.5, 0.2, -41.0, weathered);
        // The freight shed and the loading dock along the yard track.
        S(5, 3, 3.4, -28, 0, -40.6, woodDark); S(5.4, 0.4, 3.8, -28, 3, -40.6, shingle);
        // A water column for the locomotives and, beyond the platform, the railroad's water tank.
        const col = kit.part(iron); col.cyl(0.35, 0.35, 5.5, -16, 2.75, -40.2, 10).box(0.2, 0.2, 2.6, -16, 5.4, -39.1).cyl(0.2, 0.2, 2.0, -16, 4.4, -38.0, 8);
        kit.hitbox(0.8, 5.6, 0.8, -16, 0, -40.2, "metal", true);
        waterTower(40, -45, Math.PI / 2);
        keepRect(-34, 46, -52, -37, 2);
      }

      // ── The trestle over the arroyo ──────────────────────────────────────────────────
      {
        let a = null, b = null;
        for (let x = 40; x <= 104; x += 0.5) if (Math.min(G(x, RZ - 1.5), G(x, RZ + 1.5)) < -0.4) { if (a === null) a = x; b = x; }
        if (a !== null) {
          const x0 = a - 2, x1 = b + 2, cx = (x0 + x1) / 2, n = Math.max(2, Math.round((x1 - x0) / 3.6)), tim = kit.part(weathered), dark = kit.part(woodDark);
          // Bents: plumb inner posts and battered outer ones on a sill, a cap under the stringers, sway bracing.
          for (let i = 0; i <= n; i++) {
            const x = x0 + (x1 - x0) * i / n;
            const g = Math.min(G(x, RZ - 2.6), G(x, RZ), G(x, RZ + 2.6)), top = -0.6;
            if (top - g < 0.6) { dark.box(0.5, 1.2, 3.8, x, -0.6, RZ); continue; }   // an abutment where the bank meets the deck
            const foot = 1.35 + (top - g) * 0.16;
            tim.box(0.45, 0.4, foot * 2 + 1, x, g + 0.1, RZ);
            kit.hitbox(0.45, 0.4, foot * 2 + 1, x, g - 0.1, RZ, "wood", true);
            for (const s of [-1, 1]) {
              tim.beam([x, g, RZ + s * 0.6], [x, top, RZ + s * 0.6], 0.3);
              tim.beam([x, g, RZ + s * foot], [x, top, RZ + s * 1.35], 0.3);
              kit.hitbox(0.35, top - g, 0.35, x, g, RZ + s * 0.6, "wood", true);
              for (let y = g; y < top - 0.8; y += 2) { const f = (y - g + 1) / (top - g); kit.hitbox(0.35, Math.min(2, top - y), 0.35, x, y, RZ + s * lerp(foot, 1.35, f), "wood", true); }
            }
            tim.box(0.4, 0.36, 3.6, x, top + 0.18, RZ);
            kit.hitbox(0.4, 0.36, 3.6, x, top, RZ, "wood", true);
            // Sway bracing: an X across the bent in each storey of up to 4 m, with a girt between storeys.
            const storeys = Math.max(1, Math.ceil((top - g) / 4));
            for (let k = 0; k < storeys; k++) {
              const ya = g + (top - g) * k / storeys, yb = g + (top - g) * (k + 1) / storeys;
              const wa = lerp(foot, 1.35, (ya - g) / (top - g)), wb = lerp(foot, 1.35, (yb - g) / (top - g));
              dark.beam([x + 0.2, ya + 0.2, RZ - wa], [x + 0.2, yb - 0.2, RZ + wb], 0.16).beam([x - 0.2, ya + 0.2, RZ + wa], [x - 0.2, yb - 0.2, RZ - wb], 0.16);
              kit.beamCollider([x + 0.2, ya + 0.2, RZ - wa], [x + 0.2, yb - 0.2, RZ + wb], 0.16);
              kit.beamCollider([x - 0.2, ya + 0.2, RZ + wa], [x - 0.2, yb - 0.2, RZ - wb], 0.16);
              if (k > 0) { tim.box(0.3, 0.25, wa * 2 + 0.4, x, ya, RZ); kit.hitbox(0.3, 0.25, wa * 2 + 0.4, x, ya - 0.125, RZ, "wood", true); }
            }
          }
          // Stringers under the ties, guard timbers on the tie ends, a walkway with a handrail on the south side.
          for (const dz of [-0.95, -0.5, 0.5, 0.95]) tim.box(x1 - x0, 0.42, 0.26, cx, -0.215, RZ + dz);
          for (const s of [-1, 1]) dark.box(x1 - x0, 0.2, 0.2, cx, 0.18, RZ + s * 1.2);
          tim.box(x1 - x0, 0.08, 1.0, cx, 0.08, RZ + 1.85);
          for (let x = x0; x <= x1 + 0.01; x += 2.4) dark.box(0.12, 1.05, 0.12, x, 0.6, RZ + 2.3);
          dark.box(x1 - x0, 0.1, 0.12, cx, 1.1, RZ + 2.3).box(x1 - x0, 0.08, 0.1, cx, 0.6, RZ + 2.3);
          kit.hitbox(x1 - x0 + 2, 0.5, 3.7, cx, -0.38, RZ + 0.5, "wood", true);
          kit.hitbox(x1 - x0, 1.1, 0.14, cx, 0.12, RZ + 2.3, "wood", false);
          keepRect(x0 - 2, x1 + 2, RZ - 4, RZ + 4, 1);
        }
      }

      // ── The mine ─────────────────────────────────────────────────────────────────────
      {
        const { x: mx, z: mz } = MINE;
        keepRect(mx - 20, mx + 26, mz - 14, mz + 14, 2);
        // The adit: a timbered portal set into the foot of the cut face, cribbing logs holding the slope back on
        // either side, and the dark going on into the hill.
        {
          const ax = mx - 10.4, az = mz - 6;
          const set = kit.part(weathered), crib = kit.part(woodDark);
          for (const s of [-1, 1]) set.box(0.38, 3.0, 0.38, ax, MB + 1.4, az + s * 1.45);
          set.box(0.5, 0.45, 3.9, ax, MB + 3.1, az).box(0.3, 0.3, 4.6, ax + 0.1, MB + 3.5, az);
          for (const s of [-1, 1]) for (let k = 0; k < 7; k++) crib.cyl(0.17, 0.17, 3.2, ax - 0.25 - k * 0.05, MB + 0.2 + k * 0.36, az + s * 3.25, 8, Math.PI / 2);
          for (let k = 0; k < 4; k++) crib.cyl(0.16, 0.16, 3.4, ax - 0.4 - k * 0.12, MB + 3.85 + k * 0.32, az, 8, Math.PI / 2);
          const dark = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.0), new THREE.MeshBasicMaterial({ color: 0x050403 }));
          dark.position.set(ax - 0.35, MB + 1.45, az); dark.rotation.y = Math.PI / 2; dark.raycast = () => {}; kit.deco(dark);
          kit.hitbox(1.55, 6, 9.8, ax - 0.825, MB - 0.5, az, "stone", true);
          for (const s of [-1, 1]) kit.hitbox(0.5, 3.2, 0.5, ax, MB, az + s * 1.45, "wood", true);
          // The ore track out of the adit to the bin, and an ore car on it.
          const tr = kit.part(iron), x0 = ax - 0.3, x1 = mx + 4;
          for (const s of [-1, 1]) tr.box(x1 - x0, 0.08, 0.07, (x0 + x1) / 2, MB + 0.12, az + s * 0.38);
          for (let x = x0 + 0.4; x < x1; x += 0.8) kit.part(woodDark).box(0.16, 0.08, 1.1, x, MB + 0.04, az);
          const car = kit.part(tin); car.box(1.6, 0.9, 1.1, mx - 3, MB + 0.85, az).box(1.7, 0.1, 1.2, mx - 3, MB + 1.32, az);
          for (const dx of [-0.5, 0.5]) for (const s of [-1, 1]) kit.part(iron).cyl(0.18, 0.18, 0.08, mx - 3 + dx, MB + 0.3, az + s * 0.45, 10, Math.PI / 2);
          kit.hitbox(1.7, 1.4, 1.2, mx - 3, MB, az, "metal", true);
        }
        // The headframe over the shaft: a braced timber tower, the sheave wheel on top, back legs toward the hoist.
        {
          const hx = mx - 4, hz = mz + 4, top = MB + 12;
          const tf = kit.part(weathered), dk = kit.part(woodDark);
          for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) tf.beam([hx + sx * 1.8, MB - 0.2, hz + sz * 1.8], [hx + sx * 0.9, top, hz + sz * 0.9], 0.36);
          for (let y = MB + 2.5; y < top; y += 3) {
            const k = (y - MB) / (top - MB), r = lerp(1.8, 0.9, k);
            dk.box(r * 2 + 0.3, 0.22, 0.22, hx, y, hz - r).box(r * 2 + 0.3, 0.22, 0.22, hx, y, hz + r).box(0.22, 0.22, r * 2 + 0.3, hx - r, y, hz).box(0.22, 0.22, r * 2 + 0.3, hx + r, y, hz);
            for (const s of [-1, 1]) { kit.collider(r * 2 + 0.3, 0.24, 0.24, hx, y, hz + s * r); kit.collider(0.24, 0.24, r * 2 + 0.3, hx + s * r, y, hz); }
          }
          for (let y = MB; y < top - 2; y += 3) {
            const r0 = lerp(1.8, 0.9, (y - MB) / (top - MB)), r1 = lerp(1.8, 0.9, (y + 3 - MB) / (top - MB));
            for (const s of [-1, 1]) {
              dk.beam([hx - r0, y + 0.1, hz + s * r0], [hx + r1, y + 2.9, hz + s * r1], 0.14).beam([hx + s * r0, y + 0.1, hz - r0], [hx + s * r1, y + 2.9, hz + r1], 0.14);
              kit.beamCollider([hx - r0, y + 0.1, hz + s * r0], [hx + r1, y + 2.9, hz + s * r1], 0.16, { ray: false });
              kit.beamCollider([hx + s * r0, y + 0.1, hz - r0], [hx + s * r1, y + 2.9, hz + r1], 0.16, { ray: false });
            }
          }
          tf.box(2.8, 0.4, 2.8, hx, top + 0.2, hz);
          kit.hitbox(2.8, 0.4, 2.8, hx, top, hz, "wood", true);
          kit.hitbox(0.3, 1.2, 0.3, hx, top + 0.3, hz, "metal", true);
          kit.hitbox(0.3, 2.2, 2.2, hx, top + 0.2, hz, "metal", false);
          // Back legs down to the bench toward the hoist house.
          for (const s of [-1, 1]) tf.beam([hx + s * 0.9, top - 0.5, hz + 0.9], [hx + s * 1.6, MB - 0.2, hz + 8], 0.34);
          // The sheave and the cable down into the shaft and back to the hoist drum.
          const sheave = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.09, 8, 28), iron); sheave.position.set(hx, top + 1.3, hz); sheave.rotation.y = Math.PI / 2; sheave.castShadow = true; sheave.raycast = () => {}; kit.deco(sheave);
          const spokes = kit.part(iron); for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI; spokes.box(0.06, 1.9, 0.06, hx, top + 1.3, hz, 0, 0, a); }
          spokes.box(0.3, 1.2, 0.3, hx, top + 0.9, hz);
          spokes.beam([hx, top + 0.3, hz - 1.0], [hx, MB + 0.6, hz - 1.0], 0.04).beam([hx, top + 2.25, hz], [mx + 1, MB + 2.4, mz + 9], 0.04);
          // The cables collide too: down the shaft, and from the sheave to the hoist house.
          kit.hitbox(0.08, top + 0.3 - MB - 0.6, 0.08, hx, MB + 0.6, hz - 1.0, "metal", false);
          kit.beamCollider([hx, top + 2.25, hz], [mx + 1, MB + 2.4, mz + 9], 0.08, { ray: false });
          // The shaft: a timber collar round a black hole, fenced off.
          dk.box(3.4, 0.45, 0.4, hx, MB + 0.22, hz - 1.5).box(3.4, 0.45, 0.4, hx, MB + 0.22, hz + 1.5).box(0.4, 0.45, 2.6, hx - 1.5, MB + 0.22, hz).box(0.4, 0.45, 2.6, hx + 1.5, MB + 0.22, hz);
          for (const s of [-1, 1]) { kit.hitbox(3.4, 0.45, 0.4, hx, MB, hz + s * 1.5, "wood", true); kit.hitbox(0.4, 0.45, 2.6, hx + s * 1.5, MB, hz, "wood", true); }
          const hole = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), new THREE.MeshBasicMaterial({ color: 0x030303 })); hole.rotation.x = -Math.PI / 2; hole.position.set(hx, MB + 0.05, hz); hole.raycast = () => {}; kit.deco(hole);
          const fence = kit.part(weathered);
          for (const [fx, fz, w, d] of [[hx, hz - 2.4, 5, 0.12], [hx, hz + 2.4, 5, 0.12], [hx - 2.4, hz, 0.12, 5], [hx + 2.4, hz, 0.12, 5]]) {
            fence.box(w, 0.1, d, fx, MB + 1.05, fz).box(w, 0.1, d, fx, MB + 0.55, fz);
            kit.hitbox(w, 1.2, d, fx, MB, fz, "wood", false);
          }
          for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) fence.box(0.14, 1.2, 0.14, hx + sx * 2.4, MB + 0.6, hz + sz * 2.4);
          for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) kit.beamCollider([hx + sx * 1.8, MB - 0.2, hz + sz * 1.8], [hx + sx * 0.9, top, hz + sz * 0.9], 0.36);
          for (const s of [-1, 1]) kit.beamCollider([hx + s * 0.9, top - 0.5, hz + 0.9], [hx + s * 1.6, MB - 0.2, hz + 8], 0.34);
          for (const s of [-1, 1]) { kit.hitbox(3.4, 2.9, 0.2, hx, MB, hz + s * 1.7, "wood", false); kit.hitbox(0.2, 2.9, 3.4, hx + s * 1.7, MB, hz, "wood", false); }
        }
        // The hoist house: plank walls, a tin roof, the drum and engine inside.
        {
          const x0 = mx - 1, x1 = mx + 7, z0 = mz + 7.5, z1 = mz + 12.5, y = MB;
          walls({ x0, x1, z0, z1, y0: y, y1: y + 3.4, t: 0.25, m: weathered, openings: [{ side: "e", at: 2.5, w: 1.6, h: 2.3 }, { side: "n", at: 2.0, w: 1.2, h: 1.0, sill: 1.3 }, { side: "s", at: 4, w: 1.4, h: 1.0, sill: 1.2 }, { side: "w", at: 2.5, w: 1.2, h: 1.0, sill: 1.3 }] });
          roof({ x0, x1, z0, z1, y: y + 3.4, profile: [[0, 0], [2.5, 1.0]], m: tin, gableM: weathered });
          const drum = kit.part(iron); drum.cyl(0.7, 0.7, 1.8, x0 + 3, y + 1.1, z0 + 2.5, 18, 0, Math.PI / 2).box(1.2, 1.0, 2.4, x0 + 5.6, y + 0.5, z0 + 2.5);
          // The drum (on its axle along x) and the engine collide apart: one box over both stood in the gap between them.
          // Its axle runs through a cast pedestal at each end.
          drum.cyl(0.09, 0.09, 2.5, x0 + 3, y + 1.1, z0 + 2.5, 10, 0, Math.PI / 2);
          for (const e of [-1, 1]) drum.box(0.3, 1.1, 0.6, x0 + 3 + e * 1.07, y + 0.55, z0 + 2.5);
          kit.hitbox(2.5, 1.8, 1.4, x0 + 3, y, z0 + 2.5, "metal", true);
          kit.hitbox(1.2, 1.0, 2.4, x0 + 5.6, y, z0 + 2.5, "metal", true);
        }
        // The stamp mill: the battery floor level with the bench, the lower floor 3.6 m down the slope.
        {
          const x0 = mx + 10, xm = mx + 17, x1 = mx + 24, z0 = mz - 7, z1 = mz + 7;
          const UF = MB + 0.15, LF = ML + 0.15, upTop = UF + 4.4, lowTop = MB + 3.3, t = 0.3;
          kit.footing(x0 + t, xm, z0 + t, z1 - t, UF, stone);
          kit.block(xm, x1 - t, ML - 0.6, LF, z0 + t, z1 - t, plank);
          const base = kit.lowGround(x0, x1, z0, z1) - 0.4;
          const winUp = (z) => [x0 + 2.5, x0 + 4.5, UF + 1.3, UF + 2.4, z - 0.2, z + 0.2];
          const winLow = (z, x) => [x - 1, x + 1, LF + 1.4, LF + 2.5, z - 0.2, z + 0.2];
          for (const [zz, za, zb] of [[z0, z0, z0 + t], [z1, z1 - t, z1]]) {
            kit.block(x0, xm, base, upTop, za, zb, weathered, [winUp(zz + (zz === z0 ? 0.15 : -0.15))]);
            kit.block(xm, x1, base, lowTop, za, zb, weathered, [winLow(zz + (zz === z0 ? 0.15 : -0.15), xm + 3.5)]);
          }
          kit.block(x0, x0 + t, base, upTop, z0 + t, z1 - t, weathered, [[x0 - 0.1, x0 + t + 0.1, UF, UF + 2.8, mz - 1.6, mz + 1.6]]);
          kit.block(x1 - t, x1, base, lowTop, z0 + t, z1 - t, weathered, [[x1 - t - 0.1, x1 + 0.1, LF, LF + 3.0, mz - 1.6, mz + 1.6], [x1 - t - 0.1, x1 + 0.1, LF + 1.4, LF + 2.5, mz + 3.4, mz + 5.2]]);
          kit.block(xm - t, xm, lowTop, upTop, z0 + t, z1 - t, weathered);
          roof({ x0, x1: xm, z0, z1, y: upTop, profile: [[0, 0], [7, 1.6]], m: tin, gableM: weathered });
          roof({ x0: xm, x1, z0, z1, y: lowTop, profile: [[0, 0], [7, 1.2]], m: tin, gableM: weathered, ends: [false, true] });
          // The stair down from the battery floor, and a rail along the battery floor's open edge.
          kit.stairUp(xm, z1 - t - 1.2, "-x", 1.8, UF, woodDark, 0.34, LF);
          kit.hitbox(0.12, 1.1, z1 - z0 - 3.4, xm + 0.06, UF, (z0 + z1) / 2 - 1.4, "wood", false);
          const rl = kit.part(woodDark); rl.box(0.1, 0.1, z1 - z0 - 3.4, xm + 0.06, UF + 1.05, (z0 + z1) / 2 - 1.4).box(0.1, 0.1, z1 - z0 - 3.4, xm + 0.06, UF + 0.55, (z0 + z1) / 2 - 1.4);
          for (let z = z0 + 0.5; z < z1 - 3.2; z += 1.6) rl.box(0.12, 1.1, 0.12, xm + 0.06, UF + 0.55, z);
          // The stamp battery: a heavy frame, the stems and cam shaft, the mortar box.
          const sb = kit.part(woodDark), st = kit.part(iron);
          sb.box(1.2, 0.9, 6.4, x0 + 4, UF + 0.45, mz).box(0.4, 4.0, 0.4, x0 + 3.4, UF + 2, mz - 3).box(0.4, 4.0, 0.4, x0 + 3.4, UF + 2, mz + 3).box(0.4, 4.0, 0.4, x0 + 4.6, UF + 2, mz - 3).box(0.4, 4.0, 0.4, x0 + 4.6, UF + 2, mz + 3);
          sb.box(1.6, 0.3, 6.8, x0 + 4, UF + 3.8, mz);
          for (let k = 0; k < 5; k++) st.cyl(0.08, 0.08, 3.0, x0 + 4, UF + 2.2, mz - 2 + k, 8).cyl(0.2, 0.2, 0.5, x0 + 4, UF + 1.1, mz - 2 + k, 10);
          st.cyl(0.18, 0.18, 6.8, x0 + 3.5, UF + 3.2, mz, 12, Math.PI / 2);
          kit.hitbox(1.2, 0.9, 6.4, x0 + 4, UF, mz, "wood", true);                                      // mortar box
          for (const [px, pz] of [[3.4, -3], [3.4, 3], [4.6, -3], [4.6, 3]]) kit.hitbox(0.4, 4.0, 0.4, x0 + px, UF, mz + pz, "wood", true);
          kit.hitbox(0.9, 2.75, 5.2, x0 + 3.76, UF + 0.9, mz, "metal", true);                          // stems and cam shaft
          kit.hitbox(1.6, 0.3, 6.8, x0 + 4, UF + 3.65, mz, "wood", true);                               // the head beam
          // The ore bin by the bench end of the mill, where the ore car tips.
          kit.block(mx + 4, mx + 8, MB - 0.4, MB + 2.6, mz - 9, mz - 5, weathered);
          kit.part(woodDark).box(4.3, 0.2, 4.3, mx + 6, MB + 2.7, mz - 7);
          // Concentrating tables and sacks on the lower floor.
          for (const zz of [mz - 4, mz + 1]) { kit.solid(3, 0.9, 1.6, xm + 3.6, LF, zz, woodDark); }
          crate(x1 - 1.5, z0 + 1.4, 1, LF); barrel(x1 - 1.2, z1 - 1.4, LF);
        }
      }

      // ── The ranch ────────────────────────────────────────────────────────────────────
      {
        keepRect(RANCH.x - 22, RANCH.x + 22, RANCH.z - 16, RANCH.z + 17, 2);
        // The barn: a gambrel roof over a hayloft; big doors at both ends, the hay door high in the west gable.
        const bx0 = -88, bx1 = -74, bz0 = 46, bz1 = 58, bzc = 52, eave = 4.6;
        walls({ x0: bx0, x1: bx1, z0: bz0, z1: bz1, y0: 0, y1: eave, t: 0.3, m: plankRed, openings: [{ side: "w", at: 6, w: 4, h: 3.2 }, { side: "e", at: 6, w: 4, h: 3.2 }, { side: "s", at: 10.5, w: 1.3, h: 2.3 }, { side: "n", at: 3.5, w: 1.0, h: 0.8, sill: 1.8 }, { side: "n", at: 10.5, w: 1.0, h: 0.8, sill: 1.8 }] });
        const hay = [[bzc - 1, eave + 0.3], [bzc + 1, eave + 0.3], [bzc + 1, eave + 2.0], [bzc - 1, eave + 2.0]];
        roof({ x0: bx0, x1: bx1, z0: bz0, z1: bz1, y: eave, profile: [[0, 0], [2.6, 2.7], [6, 3.9]], m: shingle, gableM: plankRed, gableHoles: [[hay], []] });
        kit.block(bx0 + 0.3, bx0 + 7, 3.25, 3.5, bz0 + 0.3, bz1 - 0.3, plank);
        kit.stairUp(bx0 + 7, bz0 + 1.7, "-x", 1.3, 3.5, woodDark, 0.34, 0);
        kit.hitbox(0.12, 1.1, bz1 - bz0 - 3.0, bx0 + 7.06, 3.5, bzc + 1.2, "wood", false);
        const loft = kit.part(woodDark); loft.box(0.1, 0.1, bz1 - bz0 - 3.0, bx0 + 7.06, 4.55, bzc + 1.2);
        for (let z = bz0 + 2.8; z < bz1; z += 1.5) loft.box(0.12, 1.1, 0.12, bx0 + 7.06, 4.05, z);
        // The hay door's frame and its leaf hanging open, the hoist beam over it.
        trimB.box(0.4, 0.2, 2.4, bx0 - 0.1, eave + 2.1, bzc).box(1.8, 0.2, 0.2, bx0 - 0.6, eave + 3.0, bzc);
        kit.part(plankRed).box(0.08, 1.7, 1.9, bx0 - 0.2, eave + 1.15, bzc - 1.9, 0.5);
        // Stalls down the south side; hay up in the loft and on the floor.
        for (let x = bx0 + 8.5; x < bx1 - 1; x += 2.6) S(0.15, 1.4, 3.0, x, 0, bz1 - 1.8, weathered);
        bale(bx0 + 2, 3.5, bz0 + 3); bale(bx0 + 2, 3.5, bz0 + 4.1); bale(bx0 + 2, 4.5, bz0 + 3.5); bale(bx0 + 4.5, 3.5, bz1 - 2); bale(bx0 + 2, 3.5, bz1 - 3, Math.PI / 2);
        bale(bx1 + 2, 0, bz0 + 1.5); bale(bx1 + 2, 1, bz0 + 1.6); bale(bx1 + 3.5, 0, bz0 + 1.4);
        // The corral: posts, three rails, gates open on the barn side and south.
        const cx0 = -68, cx1 = -54, cz0 = 44, cz1 = 58, fence = kit.part(weathered);
        const fenceRun = (ax, az, bx, bz) => {
          const len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(len / 2.4));
          for (let i = 0; i <= n; i++) { const x = lerp(ax, bx, i / n), z = lerp(az, bz, i / n), g = G(x, z); fence.box(0.18, 1.7, 0.18, x, g + 0.65, z); }
          const along = Math.abs(bx - ax) > Math.abs(bz - az), mxx = (ax + bx) / 2, mzz = (az + bz) / 2, g = G(mxx, mzz);
          for (const y of [0.45, 0.85, 1.25]) fence.box(along ? len : 0.08, 0.14, along ? 0.08 : len, mxx, g + y, mzz);
          kit.hitbox(along ? len : 0.2, 1.4, along ? 0.2 : len, mxx, g, mzz, "wood", false);
        };
        fenceRun(cx0, cz0, cx1, cz0); fenceRun(cx1, cz0, cx1, cz1); fenceRun(cx0, cz1, cx0 + 5, cz1); fenceRun(cx0 + 8, cz1, cx1, cz1);
        fenceRun(cx0, cz0, cx0, cz0 + 5); fenceRun(cx0, cz0 + 9, cx0, cz1);
        kit.solid(2.4, 0.6, 0.8, -60, 0, 47, weathered);
        // Windmill over the stock tank.
        {
          const wx = -50, wz = 47;
          S(2.4, 1.2, 2.4, wx, -0.4, wz, woodDark);
          const lat = kit.part(metal);
          for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) lat.beam([wx + dx * 0.9, 0.8, wz + dz * 0.9], [wx + dx * 0.4, 10.2, wz + dz * 0.4], 0.14);
          for (let y = 2.0; y < 10; y += 1.8) { const k = 0.9 - (y - 1.2) / 9 * 0.5; for (const [a, b] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) { lat.beam([wx + a[0] * k, y, wz + a[1] * k], [wx + b[0] * (k - 0.1), y + 1.8, wz + b[1] * (k - 0.1)], 0.07); kit.beamCollider([wx + a[0] * k, y, wz + a[1] * k], [wx + b[0] * (k - 0.1), y + 1.8, wz + b[1] * (k - 0.1)], 0.1, { ray: false }); } }
          // The tower collides as what it is, an open lattice: four legs and the bracing, not a solid block.
          for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) kit.beamCollider([wx + dx * 0.9, 0.8, wz + dz * 0.9], [wx + dx * 0.4, 10.2, wz + dz * 0.4], 0.16);
          const head = new THREE.Group(); head.position.set(wx, 10.4, wz);
          head.add(new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 1.6), iron));
          const vane = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.6, 2.6), metal); vane.position.set(0, 0.2, -2.2); head.add(vane);
          const tail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 2.4), metal); tail.position.set(0, 0, -1.4); head.add(tail);
          const wheel = new THREE.Group(); wheel.position.set(0, 0, 1.0);
          const wheelB = kit.batch(2);
          for (let k = 0; k < 18; k++) { const a = k / 18 * TAU; wheelB.box(0.5, 1.7, 0.03, Math.cos(a) * 1.5, Math.sin(a) * 1.5, 0, 0, a + Math.PI / 2 + 0.4); }
          wheelB.cyl(0.25, 0.25, 0.3, 0, 0, 0, 10, Math.PI / 2, 0, 0);
          for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; wheelB.beam([0, 0, 0], [Math.cos(a) * 2.3, Math.sin(a) * 2.3, 0], 0.05); }
          const rimMesh = wheelB.mesh(metal, { shadow: true }); if (rimMesh) wheel.add(rimMesh);
          head.add(wheel); head.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.raycast = () => {}; } }); kit.deco(head);
          const headYaw = (t) => Math.sin((t * 0.07) % TAU) * 0.35;
          world.tick((dt, t) => { wheel.rotation.z = (t * 0.8) % TAU; head.rotation.y = headYaw(t); });
          // The wheel (a disc of blades 2.35 m across the hub, 1 m in front) and the vane turn with the head: each
          // collides as a few slabs carried round with it.
          const turning = (lx, ly, lz, size) => {
            const box = kit.collider(size[0], size[1], size[2], wx + lx, 10.4 + ly, wz + lz);
            if (box) world.mover({ mesh: new THREE.Object3D(), box, size, home: new THREE.Vector3(), carry: false, path: (t) => {
              const a = headYaw(t), c = Math.cos(a), s = Math.sin(a);
              return { x: wx + lx * c + lz * s, y: 10.4 + ly, z: wz - lx * s + lz * c };
            } });
          };
          for (const u of [-1.84, -0.92, 0, 0.92, 1.84]) { const edge = Math.max(0, Math.abs(u) - 0.46); turning(u, 0, 1.0, [0.97, 2 * Math.sqrt(2.35 * 2.35 - edge * edge), 0.6]); }
          for (const lz of [-3.07, -2.2, -1.33]) turning(0, 0.2, lz, [0.36, 1.6, 0.87]);
          kit.part(iron).cyl(0.05, 0.05, 6, wx, 4.2, wz, 6).box(1.0, 0.6, 0.6, wx + 1.2, 0.5, wz).cyl(0.08, 0.08, 2.4, wx + 1.0, 1.0, wz + 2.4, 6, Math.PI / 2);
          kit.hitbox(0.12, 6, 0.12, wx, 1.2, wz, "metal", false);   // the pump rod up the middle
          kit.hitbox(1.1, 0.9, 1.9, wx, 10.0, wz, "metal", true); kit.hitbox(1.0, 0.6, 0.6, wx + 1.2, 0.2, wz, "metal", true); kit.hitbox(0.2, 0.2, 2.4, wx + 1.0, 0.9, wz + 2.4, "metal", false);
          // The stock tank: a round riveted steel tank with water in it.
          const tx = wx, tz = wz + 6;
          const tank = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 0.95, 32, 1, true), (() => { const m = tin.clone(); m.side = THREE.DoubleSide; return m; })());
          tank.position.set(tx, 0.45, tz); tank.castShadow = tank.receiveShadow = true; tank.raycast = () => {}; kit.deco(tank);
          { const rim = new THREE.Mesh(new THREE.TorusGeometry(2.22, 0.05, 6, 48), iron); rim.rotation.x = Math.PI / 2; rim.position.set(tx, 0.93, tz); rim.castShadow = true; rim.raycast = () => {}; kit.deco(rim); }
          basin(tx, tz, 2.18, 0.74);
          ringCollider(tx, 0, tz, 2.1, 0.95, 0.25, 22);
        }
        // The ranch house: adobe, a shingled gable roof, a porch on the south side.
        {
          const x0 = -66, x1 = -54, z0 = 63, z1 = 71;
          walls({ x0, x1, z0, z1, y0: 0, y1: 3.0, t: 0.45, m: adobe, openings: [{ side: "s", at: 3.9, w: 1.2, h: 2.2 }, { side: "s", at: 2.5, w: 1.2, h: 1.2, sill: 0.9 }, { side: "s", at: 9.5, w: 1.2, h: 1.2, sill: 0.9 }, { side: "n", at: 3, w: 1.1, h: 1.1, sill: 1.0 }, { side: "n", at: 9, w: 1.1, h: 1.1, sill: 1.0 }, { side: "w", at: 4, w: 1.2, h: 2.2 }, { side: "e", at: 4, w: 1.1, h: 1.1, sill: 1.0 }] });
          kit.block(-60.2, -59.8, 0, 3.0, z0 + 0.45, z1 - 0.45, adobe, [[-60.4, -59.6, 0, 2.2, 66, 67.4]]);
          roof({ x0, x1, z0, z1, y: 3.0, profile: [[0, 0], [4, 1.7]], m: shingle, gableM: adobe });
          const porch = kit.part(weathered);
          for (const x of [-65.6, -60, -54.4]) { porch.box(0.2, 2.7, 0.2, x, 1.35, 73.4); kit.hitbox(0.2, 2.7, 0.2, x, 0, 73.4, "wood", true); }
          kit.panel(weathered, [-60, 2.75, 73.9], [-60, 3.05, z1], 12.6, 0.1);
          kit.solid(12.4, 0.18, 2.4, -60, 0, 72.3, plank);
          S(1.8, 0.8, 1.0, -63, 0, 65, woodDark); S(1.0, 1.9, 0.6, -56, 0, 63.8, woodDark); S(1.2, 0.5, 0.6, -57.5, 0.18, 72.6, woodDark);
        }
        wagon(-80, 66, Math.PI / 2);
      }

      // ── Boot Hill ────────────────────────────────────────────────────────────────────
      {
        const { x: cx, z: cz } = CEM, y = CY;
        keepRect(cx - 10, cx + 10, cz - 8, cz + 8, 1);
        const fence = kit.part(plankWhite), x0 = cx - 9, x1 = cx + 9, z0 = cz - 7, z1 = cz + 7;
        const pickets = (ax, az, bx, bz) => {
          const len = Math.hypot(bx - ax, bz - az), along = Math.abs(bx - ax) > Math.abs(bz - az);
          for (let u = 0; u <= len; u += 0.16) { const x = along ? ax + u : ax, z = along ? az : az + u; fence.box(0.07, 0.95 + (Math.round(u / 0.16) % 2) * 0.08, 0.04, x, G(x, z) + 0.45, z, along ? 0 : Math.PI / 2); }
          for (const yy of [0.3, 0.75]) fence.box(along ? len : 0.06, 0.08, along ? 0.06 : len, (ax + bx) / 2, y + yy, (az + bz) / 2);
          kit.hitbox(along ? len : 0.12, 1.0, along ? 0.12 : len, (ax + bx) / 2, y - 0.1, (az + bz) / 2, "wood", false);
        };
        pickets(x0, z0, cx - 1, z0); pickets(cx + 1, z0, x1, z0); pickets(x0, z1, x1, z1); pickets(x0, z0, x0, z1); pickets(x1, z0, x1, z1);
        const gate = kit.part(woodDark); gate.box(0.2, 2.6, 0.2, cx - 1.1, y + 1.3, z0).box(0.2, 2.6, 0.2, cx + 1.1, y + 1.3, z0).box(2.6, 0.24, 0.2, cx, y + 2.5, z0);
        for (const s of [-1, 1]) kit.hitbox(0.22, 2.7, 0.22, cx + s * 1.1, y - 0.1, z0, "wood", true);
        kit.hitbox(2.6, 0.26, 0.22, cx, y + 2.37, z0, "wood", true);
        const graves = kit.part(weathered), stones = kit.part(stone);
        for (let row = 0; row < 3; row++) for (let i = 0; i < 6; i++) {
          const x = x0 + 2 + i * 1.9 + (srnd() - 0.5) * 0.3, z = z0 + 3 + row * 3, g = G(x, z), lean = (srnd() - 0.5) * 0.18;
          if (row === 2 && i > 3) continue;
          if (srnd() < 0.65) { graves.box(0.1, 1.2, 0.07, x, g + 0.45, z, 0, lean).box(0.55, 0.09, 0.07, x, g + 0.75, z, 0, lean); kit.hitbox(0.15, 1.1, 0.15, x, g - 0.1, z, "wood", true); kit.hitbox(0.6, 0.13, 0.12, x, g + 0.685, z, "wood", true); }
          else { stones.box(0.6, 0.85, 0.16, x, g + 0.3, z, (srnd() - 0.5) * 0.1, lean * 0.5); kit.hitbox(0.62, 0.75, 0.2, x, g - 0.1, z, "stone", true); }
          kit.part(stone).box(0.7, 0.12, 1.6, x, g + 0.02, z + 1.0, 0, (srnd() - 0.5) * 0.04);
        }
        // The mausoleum: stone walls, a pediment over the door, a slab inside.
        const mx0 = cx + 3, mx1 = cx + 7.5, mz0 = cz + 1.2, mz1 = cz + 6;
        walls({ x0: mx0, x1: mx1, z0: mz0, z1: mz1, y0: y, y1: y + 3.0, t: 0.5, m: stone, openings: [{ side: "w", at: 2.4, w: 1.2, h: 2.2 }] });
        kit.block(mx0 - 0.25, mx1 + 0.25, y + 3.0, y + 3.4, mz0 - 0.25, mz1 + 0.25, stone);
        prismZ(stone, [[mx0 - 0.3, y + 3.4], [mx1 + 0.3, y + 3.4], [(mx0 + mx1) / 2, y + 4.3]], mz0 - 0.3, mz1 + 0.3);
        kit.hitbox(mx1 - mx0, 0.9, mz1 - mz0, (mx0 + mx1) / 2, y + 3.4, (mz0 + mz1) / 2, "stone", true);
        kit.solid(1.0, 0.8, 2.2, mx1 - 1.3, y, (mz0 + mz1) / 2, stone);
        kit.plants([{ species: "dead", x: cx - 6, z: cz + 4, scale: 0.75 }], { variantsPer: 1 });
      }

      // ── The homestead: a ruined adobe house over the wash ────────────────────────────
      {
        const y = HY, b = kit.lowGround(30, 47, 74, 84) - 0.4;
        keepRect(30, 47, 74, 84, 1.5);
        const A = adobeOld;
        kit.block(31, 41, b, y + 2.8, 75, 75.6, A, [[35, 36.4, y + 1.0, y + 2.1, 74.9, 75.7]]);
        kit.block(31, 31.6, b, y + 2.3, 75.6, 79, A); kit.block(31, 31.6, b, y + 1.1, 79, 82.4, A);
        kit.block(31, 41, b, y + 2.5, 82.4, 83, A, [[33.6, 34.8, y, y + 2.2, 82.3, 83.1], [37.6, 38.8, y + 1.0, y + 2.0, 82.3, 83.1]]);
        kit.block(40.4, 41, b, y + 2.6, 75.6, 78, A); kit.block(40.4, 41, b, y + 0.5, 78, 80, A); kit.block(40.4, 41, b, y + 2.2, 80, 82.4, A);
        kit.block(41, 46, b, y + 1.2, 75, 75.5, A); kit.block(45.5, 46, b, y + 0.9, 75.5, 80, A); kit.block(41, 43.5, b, y + 1.0, 79.5, 80, A);
        kit.block(31.6, 32.6, b, y + 4.4, 78, 79.2, A);
        // Roof beams (vigas): two still bridge the walls, one has dropped at its north end.
        const vg = kit.part(weathered);
        vg.cyl(0.13, 0.13, 8.6, 34, y + 2.62, 79, 8, Math.PI / 2).cyl(0.13, 0.13, 8.6, 38, y + 2.7, 79, 8, Math.PI / 2);
        kit.panel(weathered, [36, y + 0.15, 76.2], [36, y + 2.55, 82.6], 0.26, 0.26);
        kit.beamCollider([36, y + 0.15, 76.2], [36, y + 2.55, 82.6], 0.26);
        vg.cyl(0.12, 0.12, 5.4, 43.5, y + 0.2, 77.5, 8, 0.2, Math.PI / 2 - 0.4);
        { const tb = kit.batch(3); tb.cyl(0.12, 0.12, 5.4, 43.5, y + 0.2, 77.5, 8, 0.2, Math.PI / 2 - 0.4); kit.autoCollide(tb.parts, { cell: 0.4, surface: "wood", tol: 0.2 }); }
        for (const [rx, rz] of [[39, 77], [44, 78], [33, 80.5]]) for (let k = 0; k < 7; k++) kit.part(A).box(0.5 + srnd() * 0.4, 0.3, 0.35 + srnd() * 0.2, rx + (srnd() - 0.5) * 1.6, G(rx, rz) + 0.12 + srnd() * 0.2, rz + (srnd() - 0.5) * 1.6, srnd() * 3, (srnd() - 0.5) * 0.4);
        for (const [rx, rz] of [[39, 77], [44, 78], [33, 80.5]]) kit.hitbox(1.8, 0.45, 1.8, rx, G(rx, rz) - 0.1, rz, "stone", true);
        // The dry well and its windlass.
        const wx = 46, wz = 85.5, wy = G(wx, wz);
        kit.part(stone).cyl(0.95, 1.0, 0.9, wx, wy + 0.4, wz, 18);
        ringCollider(wx, wy - 0.05, wz, 0.95, 0.95, 0.25, 14);
        const wl = kit.part(weathered); wl.box(0.14, 1.6, 0.14, wx - 0.9, wy + 1.5, wz).box(0.14, 1.6, 0.14, wx + 0.9, wy + 1.5, wz).cyl(0.1, 0.1, 1.9, wx, wy + 1.9, wz, 8, 0, Math.PI / 2);
        for (const s of [-1, 1]) kit.hitbox(0.2, 1.6, 0.2, wx + s * 0.9, wy + 0.7, wz, "wood", true);
        // It is drawn capped (boarded over), so it is solid inside the ring too; and the windlass's axle.
        kit.hitbox(1.4, 0.95, 1.4, wx, wy - 0.05, wz, "stone", true);
        kit.hitbox(1.9, 0.2, 0.2, wx, wy + 1.8, wz, "wood", true);
      }

      // ── Rocks: outcrops on the terraces and banks, boulders in the scrub, the balanced rocks ──
      {
        const { x: rx, z: rz } = ROCKS;
        const gy = G(rx, rz);
        kit.rock(srnd, { x: rx, y: gy - 0.4, z: rz, sx: 5.2, sy: 4.0, sz: 4.4, rough: 0.35 }, desertRock);
        kit.rock(srnd, { x: rx + 0.6, y: gy + 3.3, z: rz + 0.3, sx: 3.0, sy: 2.6, sz: 2.6, rough: 0.3 }, desertRock);
        for (const [dx, dz, s] of [[-6, 3, 2.4], [5, -5, 2.8], [7, 4, 1.8], [-4, -6, 3.2], [-9, -2, 1.6], [2, 8, 2.2]]) {
          const x = rx + dx, z = rz + dz;
          kit.rock(srnd, { x, y: G(x, z) - 0.2, z, sx: s * 1.2, sy: s * 0.8, sz: s, rough: 0.4 }, desertRock);
        }
        keep.push([rx, rz, 11, 11]);
      }
      const nearSpawn = (x, z, r) => SPAWNS.some(([sx, sz]) => Math.hypot(x - sx, z - sz) < r);
      const keepIdx0 = kit.rectIndex(keep, 8);
      for (let i = 0; i < 340; i++) {
        const x = (rnd() - 0.5) * 2 * (H + 34), z = (rnd() - 0.5) * 2 * (H + 34), s = field.slopeAt(x, z);
        if (keepIdx0.hit(x, z, 3) || nearSpawn(x, z, 4) || roadDist(x, z) < 4 || Math.abs(z - RZ) < 7) continue;
        const inWash = arroyoAt(x, z).d < 9;
        if (s > 0.6 || (inWash && rnd() < 0.5) || rnd() < 0.12) {
          const big = s > 0.6 ? 1.6 + rnd() * 2.6 : 0.5 + rnd() * 1.3;
          const sink = Math.min(G(x, z), G(x + big * 0.5, z), G(x - big * 0.5, z), G(x, z + big * 0.5), G(x, z - big * 0.5)) - big * 0.1;   // on a slope: from the downhill side
          kit.rock(srnd, { x, y: sink, z, sx: big * (1 + rnd() * 0.6), sy: big * (0.5 + rnd() * 0.35), sz: big * (0.8 + rnd() * 0.5), rough: 0.4 }, desertRock, { collide: big > 0.7 && edgePast(x, z) < big });
          keep.push([x, z, big, big]);
        }
      }
      // Wrecks and leftovers in the wash.
      wagon(70, 22, 0.3, true);
      // Buttes standing off in the haze beyond the valley walls.
      {
        const parts = [];
        for (let i = 0; i < 22; i++) {
          const a = i / 22 * TAU + srnd() * 0.2, rr = 250 + srnd() * 220, x = Math.cos(a) * rr, z = Math.sin(a) * rr;
          if (Math.abs(z - RZ) < 60) continue;
          const g = N.butte(srnd, { x, z, r: 10 + srnd() * 14, h: 26 + srnd() * 40, top: 0.55 + srnd() * 0.35, flare: 0.5 });
          g.translate(0, height(x, z) - 3, 0);
          parts.push(g);
        }
        if (parts.length) {
          const m = new THREE.Mesh(N.mergeGeometries(parts, false), strata);
          m.castShadow = false; m.receiveShadow = true; m.raycast = () => {}; kit.deco(m);
        }
      }

      // ── The valley's edge ────────────────────────────────────────────────────────────
      // The foot of the sandstone wall all round is where you stop (colliders follow it); the railway's two tunnel
      // mouths are cut into it; where the wash leaves to the south, fallen blocks choke its slot.
      kit.edge(edgePast, { step: 0.7 });
      for (const s of [-1, 1]) {
        let a = 80, b = 140;
        for (let k = 0; k < 30; k++) { const m = (a + b) / 2; if (footPast(s * m, RZ) > 0) b = m; else a = m; }
        const xf = s * b;
        // The portal: a masonry face with a round-headed arch, the bore lined back into the hill.
        const shape = new THREE.Shape();
        shape.moveTo(-7, -1.5); shape.lineTo(7, -1.5); shape.lineTo(7, 10.5); shape.lineTo(-7, 10.5); shape.lineTo(-7, -1.5);
        const hole = new THREE.Path();
        hole.moveTo(-PORTAL_HALF, -1.0); hole.lineTo(-PORTAL_HALF, 3.6); hole.absarc(0, 3.6, PORTAL_HALF, Math.PI, 0, true); hole.lineTo(PORTAL_HALF, -1.0); hole.lineTo(-PORTAL_HALF, -1.0);
        shape.holes.push(hole);
        const g = new THREE.ExtrudeGeometry(shape, { depth: TUNNEL, bevelEnabled: false, curveSegments: 20 });
        const uv = g.attributes.uv, tile = stone.userData.tile || 3;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / tile, uv.getY(i) / tile);
        // shape x → z (about the line), shape y → y, depth → into the hill
        const M = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-1, 0, 0));
        M.setPosition(s > 0 ? xf + TUNNEL : xf, 0, RZ);
        g.applyMatrix4(M);                       // east: from the foot out to foot + TUNNEL; west the same way, mirrored by M's position
        kit.part(stone).parts.push(g);
        // The face either side of the arch is solid (where the cliff's foot wanders out past it, it stands proud).
        for (const e of [-1, 1]) kit.hitbox(1.2, 12, 7 - PORTAL_HALF, xf + s * 0.6, -1.5, RZ + e * (PORTAL_HALF + (7 - PORTAL_HALF) / 2), "stone", true);
        // The bore's walls (what you touch inside the mouth) and the dark beyond.
        for (const e of [-1, 1]) kit.hitbox(TUNNEL, 6.2, 0.6, xf + s * TUNNEL / 2, -0.6, RZ + e * (PORTAL_HALF + 0.3), "stone", true);
        // The arch and the face above it, through the bore: bands across the opening, each from the soffit at its
        // middle to the top of the face. The train (4.3 m, 3.5 wide) clears them.
        for (let zc = -PORTAL_HALF + 0.2; zc < PORTAL_HALF; zc += 0.4) {
          const ys = 3.6 + Math.sqrt(Math.max(0, PORTAL_HALF * PORTAL_HALF - zc * zc));
          kit.hitbox(TUNNEL, 10.5 - ys, 0.4, xf + s * TUNNEL / 2, ys, RZ + zc, "stone", true);
        }
        // Riding the roof into the mouth: the arch sweeps you off at speed (the train carries whoever stands on it).
        world.zone({ kind: "damage", x: xf + s * 0.5, z: RZ, w: 2.0, d: PORTAL_HALF * 2, y0: 4.1, h: 3.0, amount: 100, rate: 0.2, label: "train" });
        const dark = new THREE.Mesh(new THREE.PlaneGeometry(PORTAL_HALF * 2 + 0.2, 6.4), new THREE.MeshBasicMaterial({ color: 0x070605, fog: true }));
        dark.position.set(xf + s * (TUNNEL - 0.15), 2.6, RZ); dark.rotation.y = s > 0 ? -Math.PI / 2 : Math.PI / 2; dark.raycast = () => {};
        kit.deco(dark);
      }
      {
        const slot = arroyo.find(([x, z]) => z > 0 && footPast(x, z) > -1.5);
        if (slot) {
          const [sx, sz] = slot;
          for (const [du, dv, sz0, sy0] of [[-3.2, 0.4, 3.4, 3.0], [0.2, 1.0, 4.2, 3.6], [3.4, 0.2, 3.2, 2.8], [-1.4, 1.6, 3.0, 2.4], [1.6, 0.0, 2.2, 1.8], [0, 2.6, 3.6, 3.2]]) {
            const x = sx + du, z = sz + dv, y = G(x, z);
            kit.rock(srnd, { x, y: y - sy0 * 0.25 + (dv > 2 ? 2.2 : 0), z, sx: sz0 * 1.2, sy: sy0, sz: sz0, rough: 0.35 }, desertRock);
          }
        }
      }

      // ── Plants ───────────────────────────────────────────────────────────────────────
      const keepIndex = kit.rectIndex(keep, 8);
      const blocked = (x, z, m = 0) => keepIndex.hit(x, z, m);
      const span = H + 46;
      const place = (spacing, fn) => {
        for (let z = -span; z < span; z += spacing) for (let x = -span; x < span; x += spacing) fn(x + (rnd() - 0.5) * spacing * 0.9, z + (rnd() - 0.5) * spacing * 0.9);
      };
      const clear = (x, z, m, road = 2.5) => !(blocked(x, z, m) || nearSpawn(x, z, 2.5) || roadDist(x, z) < road || Math.abs(z - RZ) < 6);
      const trees = [], shrubs = [];
      // Mesquite along the wash and scattered over the flats; cottonwoods by the ranch's water.
      place(8, (x, z) => {
        if (!clear(x, z, 2.5) || field.slopeAt(x, z) > 0.7 || CROSSINGS.some(([cx, cz]) => Math.abs(z - cz) < 6 && Math.abs(x - cx) < 26)) return;
        const d = arroyoAt(x, z).d, p = d < 14 ? 0.5 : 0.05 + smooth(0.2, 0.6, Nz.fbm2(x / 30, z / 30, 2)) * 0.12;
        if (rnd() < p) trees.push({ species: rnd() < 0.06 ? "dead" : "mesquite", x, z, scale: 0.8 + rnd() * 0.5 });
      });
      for (const [x, z] of [[-45, 58], [-46, 62.5], [-51, 64]]) trees.push({ species: "broadleaf", x, z, scale: 0.85 });
      // Creosote and brittlebush everywhere the ground is not bare rock or road.
      place(3.2, (x, z) => {
        if (!clear(x, z, 0.8, 1.8) || field.slopeAt(x, z) > 0.85) return;
        const p = 0.26 + smooth(-0.1, 0.5, Nz2.fbm2(x / 22 + 4, z / 22, 3)) * 0.34;
        if (rnd() < p) shrubs.push({ species: "desertBush", x, z, scale: 0.85 + rnd() * 0.85 });
      });
      kit.plants(trees, { variantsPer: 4 });
      kit.plants(shrubs, { variantsPer: 4 });
      // Saguaro: ribbed columns with arms, on the open slopes; their trunks stop you and your bullets.
      {
        const cactusMesh = new N.Mesher();
        let y0 = 0;
        let colMesh = null;
        const lifted = { sweep: (pts, radii, a, b, tintC) => { const lp = pts.map((p) => [p[0], p[1] + y0, p[2]]); cactusMesh.sweep(lp, radii, a, b, tintC); colMesh?.sweep(lp, radii, a, b, tintC); } };
        const collideCactus = (x, z, h) => {
          colMesh = new N.Mesher(); N.cactus(lifted, srnd, x, z, h);
          const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(colMesh.pos, 3)); g.setIndex(colMesh.idx);
          kit.autoCollide([g], { cell: 0.42, surface: "wood", tol: 0.5 }); g.dispose(); colMesh = null;
        };
        let count = 0;
        place(7, (x, z) => {
          if (count > 130 || Math.max(Math.abs(x), Math.abs(z)) > H + 18 || !clear(x, z, 1.5) || field.slopeAt(x, z) > 0.55 || arroyoAt(x, z).d < 10) return;
          if (rnd() > 0.1 + smooth(0, 0.5, Nz.fbm2(x / 26 + 9, z / 26, 2)) * 0.12) return;
          const h = 3 + rnd() * 4.5;
          y0 = G(x, z) - 0.05;
          collideCactus(x, z, h);
          count++;
        });
        for (const [x, z] of [[-36, 24], [35, -25], [33, 28], [-31, -24], [-12, 30], [0, -21], [-22, -20]]) {
          const h = 2.8 + srnd() * 1.8; y0 = G(x, z) - 0.05;
          collideCactus(x, z, h);
        }
        const cm = cactusMesh.toMesh(N.material("cactus"), { cast: true, receive: true }); if (cm) { cm.frustumCulled = false; kit.deco(cm); }
      }
      // Dry bunch grass.
      kit.grass({
        x0: -H - 6, z0: -H - 6, x1: H + 6, z1: H + 6, spacing: 0.85, size: [0.4, 0.75], tint: [2.7, 1.6, 1.5],
        density: (x, z) => {
          if (blocked(x, z, -0.3) || roadDist(x, z) < 1.6 || Math.abs(z - RZ) < 3.5) return 0;
          const w = splat(x, z, G(x, z), field.slopeAt(x, z));
          return w[0] * (0.12 + smooth(0.05, 0.45, Nz.fbm2(x / 14, z / 14, 3)) * 0.5);
        },
      });

      // ── Merged dressing ──────────────────────────────────────────────────────────────
      { const gm = glassPanes.mesh(windowGlass); if (gm) { gm.renderOrder = 4; kit.deco(gm); } }
      kit.deco(trim.mesh(plankWhite, { shadow: true })); kit.deco(shutters.mesh(shutterMat, { shadow: true })); kit.deco(steps.mesh(stone, { shadow: true }));
      kit.deco(roofTrim.mesh(woodDark, { shadow: true })); kit.deco(braces.mesh(woodDark, { shadow: true }));
      void lerp;
    },
  };
}
