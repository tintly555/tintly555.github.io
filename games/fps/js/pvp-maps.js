/*
 * The five PVP maps share a kit for merged scenery, terrain, vegetation,
 * physics and hit detection. The map picker uses stills of the game.
 *
 *   crossfire       CINDERWORKS    canal-side ironworks and slag heaps
 *   crossfire_grid  HALCYON RING   terraced habitat, park, market and hub
 *   pvp_ruins       SUNKEN TEMPLE  jungle, pyramid, cenote and ball court
 *   pvp_town        DUSTFALL       desert frontier, mine and railway
 *   pvp_bright      SUNCOURT       palm houses, sundial and skywalks
 *
 * host = {
 *   scene,                         // objects that need no collision are added here
 *   solid(w, h, d, x, y, z, material) -> Mesh   // collidable in the game, a plain mesh in the preview
 *   light(l),                      // register a light for cleanup
 *   world,                         // createPvpWorld(): movers, zones, ticks
 * }
 *
 * Units are metres; the floor is y = 0 and a standing eye is 1.65 above whatever you stand on.
 * Stairs rise 0.3 per tread (the player auto-steps 0.32).
 */
import { mergeGeometries } from "https://cdn.jsdelivr.net/npm/three@0.182.0/examples/jsm/utils/BufferGeometryUtils.js";
import { batchBox } from "./world-detail.js?v=20261223-maze-perf-v1";
import { createSurfaces, rngFor, fbm } from "./gauntlet-surfaces.js?v=20261221-yard-v2";
import { createNature } from "./pvp-nature.js?v=20261221-huge-v5";
import { Heightfield, makeNoise, terrainMaterial, setGroundDepth, buildTerrainMeshes, buildFarTerrain, terrainRayProxy, boxSetRayProxy, rockGeometry, triplanarMaterial, smooth, lerp, polylineDistance, spline, distanceField, rectIndex } from "./terrain.js?v=20261221-huge-v5";
import { createFlora } from "./flora.js?v=20261223-no-leaf-lod-v1";
import { foundry } from "./pvp-map-foundry.js?v=20261221-huge-v5";
import { station } from "./pvp-map-station.js?v=20261221-huge-v5";
import { ruins } from "./pvp-map-ruins.js?v=20261221-huge-v5";
import { bright } from "./pvp-map-bright.js?v=20261223-pines-v1";
import { town } from "./pvp-map-town.js?v=20261221-huge-v5";

const TAU = Math.PI * 2;

/** How far grass reaches on each graphics tier, POTATO to HUGE (metres). */
const GRASS_RANGE = [0, 48, 72, 96, 128];

export function createPvpMaps(THREE) {
  const surfaces = createSurfaces(THREE);
  const materials = new Map();
  let natureKit = null;
  /** Foliage, water, rocks and sky: built on first use, so maps that need none pay nothing. */
  const nature = () => natureKit || (natureKit = createNature(THREE));

  /** Keep material audio tags aligned with the surface classes used by player footsteps. */
  function inferFootstepSurface(key) {
    const name = String(key || "").toLowerCase();
    if (/ice|frozen|slick/.test(name)) return "ice";
    if (/water|wet|mud|bog|pool|river/.test(name)) return "water";
    if (/grass|foliage|moss|turf/.test(name)) return "grass";
    if (/wood|crate|plank|timber|board/.test(name)) return "wood";
    if (/gravel|sand|soil|dirt|regolith|ash|asphalt|strata|dune|earth/.test(name)) return "gravel";
    if (/metal|steel|hull|grate|rail|pipe|beam|iron|brass|gold|spike/.test(name)) return "metal";
    if (/stone|rock|brick|temple|masonry|adobe/.test(name)) return "stone";
    // The foundry's fx-floor is a poured industrial slab; the station's hr-floor is plated metal.
    if (/^fx-floor$/.test(name)) return "concrete";
    if (/^hr-floor$/.test(name)) return "metal";
    return "concrete";
  }

  /** A shared standard material from a procedural surface set (never disposed with a map). */
  function mat(key, set, { color = 0xffffff, rough = 1, metal = 0, emissive = 0, glow = 0, tile = 3, opacity = 1 } = {}) {
    if (materials.has(key)) return materials.get(key);
    const m = new THREE.MeshStandardMaterial({
      map: set ? set.map : null, normalMap: set ? set.normalMap : null, roughnessMap: set ? set.roughnessMap || null : null,
      roughness: rough, metalness: metal, color, emissive, emissiveIntensity: glow,
      transparent: opacity < 1, opacity, depthWrite: opacity >= 1,
    });
    m.userData.shared = m.userData._cachedShared = true;
    m.userData.tile = tile;
    m.name = key;
    m.userData.footstepSurface = inferFootstepSurface(key);
    materials.set(key, m);
    return m;
  }
  const plain = (key, color, o = {}) => mat(key, null, { color, ...o });
  const glowing = (key, color, intensity = 2) => mat(key, null, { color: 0x000000, emissive: color, glow: intensity, rough: .5 });

  /** Scale a BoxGeometry's UVs so one texture tile covers `tile` metres on every face. */
  function boxUv(geometry, w, h, d, tile) {
    const uv = geometry.attributes.uv;
    const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {
      const i = f * 4 + k;
      uv.setXY(i, uv.getX(i) * dims[f][0] / tile, uv.getY(i) * dims[f][1] / tile);
    }
    uv.needsUpdate = true;
    return geometry;
  }

  /**
   * Re-map a box's UVs (built centred on the origin) so a texture tile is `tile` metres across in the world, in the
   * same direction on every face as three's BoxGeometry uses (so normal maps keep their handedness).
   */
  function worldAnchoredUv(g, x, y, z, tile) {
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
    if (!p || !n || !uv) return;
    for (let i = 0; i < p.count; i++) {
      const nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i), ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
      const wx = p.getX(i) + x, wy = p.getY(i) + y, wz = p.getZ(i) + z;
      let u, v;
      if (ax >= ay && ax >= az) { u = nx > 0 ? -wz : wz; v = wy; }
      else if (ay >= az) { u = wx; v = ny > 0 ? -wz : wz; }
      else { u = nz > 0 ? wx : -wx; v = wy; }
      uv.setXY(i, u / tile, v / tile);
    }
    uv.needsUpdate = true;
  }

  /** Merges boxes and cylinders into one mesh per material: scenery that is never collided with. */
  class Batch {
    constructor(tile = 3) { this.parts = []; this.tile = tile; }
    box(w, h, d, x, y, z, ry = 0, rz = 0, rx = 0) {
      const g = batchBox(THREE, w, h, d, this.tile) || boxUv(new THREE.BoxGeometry(w, h, d), w, h, d, this.tile);
      // An upright box takes its texture from where it stands, not from its own corner: bricks, courses and
      // mortar lines then run on across the joint between two pieces of one wall (each piece used to start a
      // fresh pattern at its edge, so a wall read as separate panels).
      if (!ry && !rz && !rx) worldAnchoredUv(g, x, y, z, this.tile);
      g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
      this.parts.push(g);
      return this;
    }
    cyl(rt, rb, h, x, y, z, seg = 14, rx = 0, rz = 0, ry = 0) {
      // Enough sides that the outline stays round (one every ~4 cm, up to 64); a deliberately coarse part keeps its own.
      if (seg >= 8) seg = Math.max(seg, Math.min(64, Math.ceil(TAU * Math.max(rt, rb) / 0.04)));
      const g = new THREE.CylinderGeometry(rt, rb, h, seg, 1);
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.max(rt, rb) * TAU / this.tile, uv.getY(i) * h / this.tile);
      g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
      this.parts.push(g);
      return this;
    }
    cone(r, h, x, y, z, seg = 7, rz = 0) {
      const g = new THREE.ConeGeometry(r, h, seg, 1);
      g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, rz)), new THREE.Vector3(1, 1, 1)));
      this.parts.push(g);
      return this;
    }
    /** A square beam between two points. */
    beam(a, b, t = .3) {
      const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b);
      const length = from.distanceTo(to);
      if (length < .01) return this;
      const g = batchBox(THREE, t, t, length, this.tile) || boxUv(new THREE.BoxGeometry(t, t, length), t, t, length, this.tile);
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), to.clone().sub(from).normalize());
      g.applyMatrix4(new THREE.Matrix4().compose(from.clone().add(to).multiplyScalar(.5), q, new THREE.Vector3(1, 1, 1)));
      this.parts.push(g);
      return this;
    }
    mesh(material, { shadow = false } = {}) {
      if (!this.parts.length) return null;
      const geometry = mergeGeometries(this.parts.map(p => p.index ? p.toNonIndexed() : p), false);
      this.parts.forEach(p => p.dispose());
      const mesh = new THREE.Mesh(geometry, material);
      mesh.raycast = () => {};
      mesh.castShadow = mesh.receiveShadow = shadow;
      return mesh;
    }
  }

  const glowTex = (() => {
    let tex = null;
    return () => {
      if (tex) return tex;
      const c = document.createElement("canvas");
      c.width = c.height = 64;
      const g = c.getContext("2d");
      const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(.35, "rgba(255,255,255,.4)"); r.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = r; g.fillRect(0, 0, 64, 64);
      tex = new THREE.CanvasTexture(c);
      return tex;
    };
  })();
  /** A soft light sprite (lamps, embers, steam). */
  function sprite(color, size, x, y, z, opacity = .8, additive = true) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color, transparent: true, opacity, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, fog: true }));
    s.position.set(x, y, z);
    s.scale.setScalar(size);
    s.raycast = () => {};
    return s;
  }
  function textSign(text, w, h, { fg = "#f5e6c8", bg = "#2a1d12", border = "#c9a15a", font = "bold 64px serif" } = {}) {
    const c = document.createElement("canvas");
    c.width = 512; c.height = Math.round(512 * h / w);
    const g = c.getContext("2d");
    g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
    g.strokeStyle = border; g.lineWidth = 10; g.strokeRect(10, 10, c.width - 20, c.height - 20);
    g.fillStyle = fg; g.font = font; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(text, c.width / 2, c.height / 2 + 4, c.width - 50);
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide }));
    m.raycast = () => {};
    return m;
  }

  /** Molten metal: a dark crust cracked with orange and yellow, tileable. */
  let lavaMaterial = null;
  function lava() {
    if (lavaMaterial) return lavaMaterial;
    const size = 256, n = fbm(size, 91, 5, 4), m = fbm(size, 17, 3, 3);
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const g = c.getContext("2d"), img = g.createImageData(size, size);
    for (let i = 0; i < size * size; i++) {
      const v = n[i], hot = Math.max(0, Math.min(1, (0.62 - Math.abs(v - 0.5) * 2.1) * 1.9 + (m[i] - .5) * .5));
      img.data[i * 4] = 40 + hot * 215; img.data[i * 4 + 1] = 12 + hot * hot * 190; img.data[i * 4 + 2] = 6 + hot * hot * hot * 90; img.data[i * 4 + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    const map = new THREE.CanvasTexture(c);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.colorSpace = THREE.SRGBColorSpace;
    lavaMaterial = new THREE.MeshBasicMaterial({ map, color: 0xffffff });
    lavaMaterial.userData.shared = lavaMaterial.userData._cachedShared = true;
    return lavaMaterial;
  }

  let floraKit = null;
  /** Trees, bushes, ferns and grass (js/flora.js): one kit for every map, so its materials and plant models are reused. */
  const flora = () => floraKit || (floraKit = createFlora(THREE));

  /** The construction kit a map builds with. */
  function makeKit(host, def = null) {
    const scene = host.scene;
    // Merged scenery: one mesh per material, and one ray proxy for every collision box bullets must meet.
    const parts = new Map(), rayBoxes = [];
    const tickers = [];
    /** Where build time goes (logged by main.js after the build). */
    const timings = {};
    const timed = (name, fn) => { const t0 = performance.now(); const r = fn(); timings[name] = (timings[name] || 0) + performance.now() - t0; return r; };
    const kit = {
      THREE, Batch, mat, plain, glowing, surfaces, sprite, textSign, glowTex, lava, nature, rnd: rngFor(7),
      noise: makeNoise, smooth, lerp, polylineDistance, spline, Heightfield, distanceField, rectIndex,
      /** The map's land, once `kit.terrain` has built it. */
      field: null,
      /** Merged geometry for `material` (flushed into one mesh when the map is finished). */
      part(material) {
        let b = parts.get(material);
        if (!b) { b = new Batch((material.userData && material.userData.tile) || 3); parts.set(material, b); }
        return b;
      },
      /**
       * A solid block, base at y: drawn as part of the merged scenery, collided with, shot at. Axis-aligned
       * collision; `ry` only turns the drawing (keep it small or leave it 0). Returns the collision box.
       */
      solid(w, h, d, x, y, z, material, { ry = 0, ray = true, draw = true, surface = null } = {}) {
        if (draw) kit.part(material).box(w, h, d, x, y + h / 2, z, ry);
        const surf = surface || material.userData?.footstepSurface || "concrete", quarter = Math.PI / 2;
        const off = Math.abs(ry - Math.round(ry / quarter) * quarter);
        if (off < 0.01) {
          const swap = Math.abs(Math.round(ry / quarter)) % 2 === 1;
          return kit.hitbox(swap ? d : w, h, swap ? w : d, x, y, z, surf, ray);
        }
        // Turned: columns over its real footprint (one unturned box left its corners out, or stood past its sides).
        const tb = new Batch(3);
        tb.box(w, h, d, x, y + h / 2, z, ry);
        kit.autoCollide(tb.parts, { cell: Math.max(0.25, Math.min(0.6, Math.min(w, d) / 3)), surface: surf, ray, tol: 0.05 });
        return null;
      },
      /** Collision only, base at y; `ray` makes bullets and sight lines stop on it too. */
      hitbox(w, h, d, x, y, z, surface = "concrete", ray = true) {
        const box = host.collider ? host.collider(w, h, d, x, y + h / 2, z) : null;
        if (box) { box.footstepSurface = surface; if (ray) rayBoxes.push(box); }
        return box;
      },
      /** Register an extra function for the map's per-frame tick (dt, t, player). */
      tick(fn) { tickers.push(fn); },
      /**
       * Real ground. `height(x, z)` shapes it, `splat(x, z, y, slope, normal)` picks four layer weights, `tint(x, z, y)`
       * colours it, `surface(x, z)` names what feet hear. `half` is the playable half-size; the land runs `margin`
       * further, and a coarse ring out to `far.radius` fills the view.
       */
      terrain({ half, margin = 40, cell = 1, height, splat, tint = null, layers, surface = null, far = null, ao = 0.5, macro = 0.22, hue = 0.12 }) {
        const ext = half + margin, n = Math.ceil(ext * 2 / cell);
        const field = timed("heights", () => new Heightfield({ x0: -n * cell / 2, z0: -n * cell / 2, cell, nx: n, nz: n }).fill(height));
        const material = timed("groundTextures", () => terrainMaterial(THREE, layers, { macro, hue }));
        material.userData.footstepSurface = "gravel";
        timed("groundMesh", () => scene.add(buildTerrainMeshes(THREE, field, material, { splatFn: splat, tintFn: tint, ao })));
        if (far) timed("farMesh", () => scene.add(buildFarTerrain(THREE, far.height || height, material, { inner: n * cell / 2 - cell, radius: far.radius, cell: far.cell || 8, splatFn: splat, tintFn: tint })));
        host.ground?.(field, surface);
        host.rayProxy?.(terrainRayProxy(THREE, field));
        kit.field = field;
        return field;
      },
      /** The plant kit (see js/flora.js). */
      flora,
      /**
       * Plant a list of { species, x, z, y?, yaw?, scale? } on the land. Trunks get colliders bullets stop on;
       * leaves stop nothing. Returns the planting.
       */
      plants(list, opts = {}) { return timed("plants", () => kit._plants(list, opts)); },
      _plants(list, opts = {}) {
        const f = flora();
        for (const p of list) if (p.y == null) { p.y = kit.field ? kit.field.heightAt(p.x, p.z) : 0; p.onTerrain = !!kit.field; }
        // Bark collides wherever it is: a limb over a roof or over the slope uphill of its tree, and every stem of
        // a bush (they were one core box, so you walked into a shrub's branches). `fullHeight: false` opts out.
        // Trees on the terrain sink until no surface root hangs over the soil downhill.
        const planted = f.plant(list, { fullHeight: true, groundAt: kit.field ? (x, z) => kit.field.heightAt(x, z) : null, ...opts });
        scene.add(planted.group);
        // Only inside the map's edge: past it nothing can reach a trunk.
        const b = def.bounds || { x0: -def.half, x1: def.half, z0: -def.half, z1: def.half }, m = 3;
        for (const c of planted.colliders) {
          if (c.x < b.x0 - m || c.x > b.x1 + m || c.z < b.z0 - m || c.z > b.z1 + m) continue;
          if (def.inside && !def.inside(c.x, c.z, 2.5)) continue;      // past a cliff-foot edge (kit.edge)
          if (c.hx != null) { kit.hitbox(c.hx * 2, c.y1 - c.y0, c.hz * 2, c.x, c.y0, c.z, "wood", true); continue; }
          const s = c.r * 2;
          kit.hitbox(s, c.h + 0.4, s, c.x, c.y - 0.4, c.z, "wood", true);
        }
        return planted;
      },
      /** Grass over the land where `density(x, z)` > 0. */
      grass(opts) {
        if (!kit.field) return null;
        const g = timed("grass", () => flora().grass(kit.field, opts));
        scene.add(g.group);
        tickers.push(() => g.tick(host.camera ? host.camera() : { x: 0, z: 0 }));
        return g;
      },
      /** Rock: boulders and outcrops. Geometry merges into one mesh per material; the collider is a box (or `boxes`). */
      rock(rnd, o, material = null, { collide = true, boxes = null } = {}) {
        const m = material || kit.rockMaterial();
        const g = timed("rocks", () => rockGeometry(THREE, rnd, o));
        let list = kit._rocks.get(m);
        if (!list) kit._rocks.set(m, list = []);
        list.push(g);
        if (collide) {
          if (boxes) for (const b of boxes) kit.hitbox(...b, "stone", true);
          else {
            // Columns that follow the rock's own surface: a box round it stood off its sides (an invisible wall)
            // and one inside it let you walk into them.
            g.computeBoundingBox();
            const bb = g.boundingBox, size = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z);
            // Columns of 0.5 m or less: wider ones stood up to half a metre off a rock's rounded sides.
            kit.autoCollide([g], { cell: size > 6 ? 0.5 : size > 2.5 ? 0.4 : 0.3, surface: "stone", tol: 0.2 });
          }
        }
        return g;
      },
      /**
       * Collision that follows the shape of drawn geometry: its triangles are sampled into columns `cell` wide,
       * each column a box from the lowest to the highest point over it, and neighbouring columns of a row with
       * about the same bottom and top are joined. Use it on one object at a time (a wagon, a rock): two things
       * stacked over the same column become one solid column. With `split` (a height), a column keeps apart the
       * runs of height it has surface in when they are further apart than that: for loose things (a scrap heap) where
       * a plate on the ground and a beam end overhead must not make one post. Not for closed shapes, whose inside
       * would then be hollow.
       */
      /** Collision for a beam from a to b, `t` thick (square), following its slope: a leaning post, a fallen viga, a strut. */
      beamCollider(a, b, t, { cell = 0.4, surface = "wood", ray = true } = {}) {
        const tb = new Batch(3); tb.beam(a, b, t);
        kit.autoCollide(tb.parts, { cell, surface, ray, tol: 0.2 });
      },
      autoCollide(geoms, { cell = 0.4, surface = "metal", ray = true, tol = 0.25, minTop = -Infinity, split = 0, ztol = cell * 0.4 } = {}) {
        const cols = new Map(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
        const step = cell * 0.45;
        const add = (x, y, z) => {
          const i = Math.floor(x / cell), k = Math.floor(z / cell), key = (i + 40000) * 80000 + (k + 40000);
          const e = cols.get(key);
          if (!e) { cols.set(key, { i, k, x0: x, x1: x, y0: y, y1: y, z0: z, z1: z, ys: split ? [y] : null }); return; }
          if (x < e.x0) e.x0 = x; else if (x > e.x1) e.x1 = x;
          if (y < e.y0) e.y0 = y; else if (y > e.y1) e.y1 = y;
          if (z < e.z0) e.z0 = z; else if (z > e.z1) e.z1 = z;
          if (split) e.ys.push(y);
        };
        for (const g of geoms) {
          if (!g) continue;
          const pos = g.attributes.position, idx = g.index, n = idx ? idx.count : pos.count;
          for (let t = 0; t + 2 < n; t += 3) {
            a.fromBufferAttribute(pos, idx ? idx.getX(t) : t);
            b.fromBufferAttribute(pos, idx ? idx.getX(t + 1) : t + 1);
            c.fromBufferAttribute(pos, idx ? idx.getX(t + 2) : t + 2);
            const N = Math.max(1, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / step));
            for (let u = 0; u <= N; u++) for (let v = 0; v <= N - u; v++) {
              const wu = u / N, wv = v / N, ww = 1 - wu - wv;
              add(a.x * ww + b.x * wu + c.x * wv, a.y * ww + b.y * wu + c.y * wv, a.z * ww + b.z * wu + c.z * wv);
            }
          }
        }
        // Each column as one or more [y0, y1] pieces, then pieces joined along x with their neighbours of the same height.
        const pad = step * 0.5, rows = new Map();
        for (const e of cols.values()) {
          const pieces = [];
          if (!split) pieces.push([e.y0, e.y1]);
          else {
            const ys = e.ys.sort((p, q) => p - q);
            let y0 = ys[0];
            for (let i = 1; i <= ys.length; i++) {
              if (i < ys.length && ys[i] - ys[i - 1] < split) continue;
              pieces.push([y0 - pad, ys[i - 1] + pad]);
              if (i < ys.length) y0 = ys[i];
            }
          }
          let r = rows.get(e.k); if (!r) rows.set(e.k, r = []);
          for (const [y0, y1] of pieces) r.push({ i: e.i, x0: e.x0, x1: e.x1, z0: e.z0, z1: e.z1, y0, y1 });
        }
        let made = 0;
        const emit = (run) => {
          if (run.y1 <= minTop) return;
          kit.hitbox(run.x1 - run.x0 + pad * 2, Math.max(0.08, run.y1 - run.y0), run.z1 - run.z0 + pad * 2, (run.x0 + run.x1) / 2, run.y0, (run.z0 + run.z1) / 2, surface, ray);
          made++;
        };
        for (const r of rows.values()) {
          r.sort((p, q) => p.i - q.i || p.y0 - q.y0);
          let open = [];
          for (const e of r) {
            open = open.filter((q) => (q.i < e.i - 1 ? (emit(q), false) : true));     // runs that stopped short are done
            // Joined only where the depth matches too: a column at a curved edge reaches less far than its neighbours,
            // and joining it to them would stand the run's face off the surface (an invisible wall beside a boulder).
            const run = open.find((q) => q.i === e.i - 1 && Math.abs(e.y0 - q.y0) < tol && Math.abs(e.y1 - q.y1) < tol && Math.abs(e.z0 - q.z0) < ztol && Math.abs(e.z1 - q.z1) < ztol);
            if (run) {
              run.i = e.i; run.x1 = Math.max(run.x1, e.x1); run.x0 = Math.min(run.x0, e.x0);
              run.z0 = Math.min(run.z0, e.z0); run.z1 = Math.max(run.z1, e.z1); run.y0 = Math.min(run.y0, e.y0); run.y1 = Math.max(run.y1, e.y1);
            } else open.push({ ...e });
          }
          for (const q of open) emit(q);
        }
        return made;
      },
      /**
       * Collision for a turned shape ([radius, height] points from y, as for `lathe`): bands of height over which
       * the radius stays within `tol`, each filled with rows of boxes cut to the circle's chord (`solid`), or for a
       * shell (`thick` > 0, not solid) a ring of small squares on the outside radius.
       */
      latheCollider(pts, x, y, z, { row = 0.6, tol = 0.18, surface = "metal", ray = true, solid = true, thick = 0.6, from = -Infinity, to = Infinity } = {}) {
        const hs = pts.map((p) => p[1]), h0 = Math.max(Math.min(...hs), from - y), h1 = Math.min(Math.max(...hs), to - y);
        const rAt = (h) => {
          let r = 0;
          for (let i = 1; i < pts.length; i++) {
            const [ra, ha] = pts[i - 1], [rb, hb] = pts[i];
            if ((h - ha) * (h - hb) > 0 || ha === hb) { if (Math.abs(h - ha) < 1e-6) r = Math.max(r, ra); continue; }
            r = Math.max(r, ra + (rb - ra) * (h - ha) / (hb - ha));
          }
          return r;
        };
        const dh = 0.25, bands = [];
        for (let h = h0; h < h1 - 1e-6; h += dh) {
          const top = Math.min(h1, h + dh), r = Math.max(rAt(h), rAt(top), rAt((h + top) / 2));
          const last = bands[bands.length - 1];
          if (last && Math.abs(r - last.rMin) < tol && Math.abs(r - last.rMax) < tol) { last.h1 = top; last.rMin = Math.min(last.rMin, r); last.rMax = Math.max(last.rMax, r); }
          else bands.push({ h0: h, h1: top, rMin: r, rMax: r });
        }
        for (const bd of bands) {
          const R = bd.rMax, H = bd.h1 - bd.h0, yb = y + bd.h0;
          if (R < 0.05) continue;
          if (solid) {
            // Rows across the circle spaced evenly in angle (thin where the edge turns fast, at the two ends), each
            // as wide as the circle anywhere over it, so nothing round pokes out of the boxes by more than `tol`;
            // then neighbouring rows of about the same width joined.
            void row;
            const n = Math.max(4, Math.ceil(Math.PI * R / Math.max(0.12, tol))), rows = [];
            for (let k = 0; k < n; k++) {
              const t0 = k / n * Math.PI, t1 = (k + 1) / n * Math.PI;
              const z0 = -R * Math.cos(t0), z1 = -R * Math.cos(t1), half = (t0 <= Math.PI / 2 && t1 >= Math.PI / 2) ? R : R * Math.max(Math.sin(t0), Math.sin(t1));
              const last = rows[rows.length - 1];
              if (last && Math.abs(half - last.min) < tol && Math.abs(half - last.max) < tol) { last.z1 = z1; last.max = Math.max(last.max, half); last.min = Math.min(last.min, half); }
              else rows.push({ z0, z1, min: half, max: half });
            }
            for (const r of rows) if (r.max > 0.04) kit.hitbox(r.max * 2, H, r.z1 - r.z0 + 0.02, x, yb, z + (r.z0 + r.z1) / 2, surface, ray);
          } else {
            const n = Math.max(8, Math.ceil(TAU * R / (thick * 0.7)));
            for (let k = 0; k < n; k++) { const a = k / n * TAU; kit.hitbox(thick, H, thick, x + Math.cos(a) * (R - thick / 2), yb, z + Math.sin(a) * (R - thick / 2), surface, ray); }
          }
        }
      },
      _rocks: new Map(),
      rockMaterial(layer = { kind: "rock" }, opts = {}) { return triplanarMaterial(THREE, layer, opts); },
      /**
       * A collision box that draws nothing: the visible thing (a tree, a rock, carved stonework) is detailed
       * scenery, this is what bullets, sight lines and feet meet. Base at y.
       */
      proxy(w, h, d, x, y, z) {
        const mesh = host.solid(w, h, d, x, y + h / 2, z, plain("proxy", 0x000000));
        mesh.visible = false; mesh.castShadow = false;
        return mesh;
      },
      /** Collision-only box using the same centre convention as merged map geometry. */
      collider(w, h, d, x, y, z) { return host.collider ? host.collider(w, h, d, x, y, z) : null; },
      /** A ray-only volume for glass that blocks bullets without changing player movement. */
      shotBlocker(w, h, d, x, y, z, rotationY = 0) {
        const material = new THREE.MeshBasicMaterial({
          colorWrite: false, depthWrite: false, depthTest: false, side: THREE.DoubleSide,
        });
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
        mesh.position.set(x, y + h / 2, z);
        mesh.rotation.y = rotationY;
        mesh.castShadow = false; mesh.receiveShadow = false;
        mesh.userData.glassShotBlocker = true;
        scene.add(mesh);
        host.shotBlocker?.(mesh);
        return mesh;
      },
      /** Register an existing transparent surface (such as a curved cockpit) as bullet blocking. */
      shotSurface(mesh) {
        host.shotBlocker?.(mesh);
        return mesh;
      },
      /**
       * Dressed stone over a solid core: courses of separate blocks, each a little proud of the face or
       * set back, a few missing, so a wall has depth and a broken bond instead of a printed texture.
       * Faces are [-z, +z, -x, +x].
       */
      masonry(batch, rnd, { x0, z0, x1, z1, y0, y1, course = 0.46, len = 1.15, thick = 0.22, faces = [1, 1, 1, 1], gaps = 0.05 }) {
        const rows = Math.max(1, Math.round((y1 - y0) / course)), rh = (y1 - y0) / rows;
        const face = (from, to, fixed, out, alongX) => {
          for (let r = 0; r < rows; r++) {
            let u = from + (r % 2 ? rnd() * len * 0.5 : 0) - (r % 2 ? len * 0.5 : 0);
            while (u < to) {
              const l = len * (0.7 + rnd() * 0.7), a = Math.max(u, from), b = Math.min(u + l, to);
              u += l;
              if (b - a < 0.15 || rnd() < gaps) continue;
              const proud = (rnd() - 0.5) * 0.06, t = thick * (0.8 + rnd() * 0.5);
              const c = fixed + out * (t / 2 + proud - 0.05), m = (a + b) / 2, hh = rh * (0.9 + rnd() * 0.1);
              const yaw = (rnd() - 0.5) * 0.02, tilt = (rnd() - 0.5) * 0.015;
              const width = b - a - 0.04, cy = y0 + r * rh + rh / 2;
              // The blocks sit proud of their core wall. Keep the hitboxes per stone so the
              // player cannot clip through the visible relief or see through its uneven face.
              if (alongX) {
                host.collider?.(width + 0.035, hh + 0.015, t + 0.035, m, cy, c);
                batch.box(width, hh, t, m, cy, c, yaw, 0, tilt);
              } else {
                host.collider?.(t + 0.035, hh + 0.015, width + 0.035, c, cy, m);
                batch.box(t, hh, width, c, cy, m, yaw, tilt, 0);
              }
            }
          }
        };
        if (faces[0]) face(x0, x1, z0, -1, true);
        if (faces[1]) face(x0, x1, z1, 1, true);
        if (faces[2]) face(z0, z1, x0, -1, false);
        if (faces[3]) face(z0, z1, x1, 1, false);
      },
      /** Collidable box with its BASE at y (not its centre). */
      box(w, h, d, x, y, z, material) { return host.solid(w, h, d, x, y + h / 2, z, material); },
      /** Add decoration (no collision). */
      deco(object) { if (object) scene.add(object); return object; },
      batch(tile = 3) { return new Batch(tile); },
      light(l) { host.light(l); return l; },
      /** Four perimeter walls around a square of half-size `half`. */
      perimeter(half, h, material, thick = 1) {
        kit.box(half * 2 + thick * 2, h, thick, 0, 0, -half - thick / 2, material);
        kit.box(half * 2 + thick * 2, h, thick, 0, 0, half + thick / 2, material);
        kit.box(thick, h, half * 2, -half - thick / 2, 0, 0, material);
        kit.box(thick, h, half * 2, half + thick / 2, 0, 0, material);
      },
      /**
       * Treads up from (x, z) heading `dir` ("+x" "-x" "+z" "-z"): `steps` boxes, each `run` deep and
       * `rise` higher than the one before, `w` wide. Returns the top height.
       */
      stairs({ x, z, dir, w, steps, y0 = 0, rise = 0.3, run = 0.55, material, invisible = false }) {
        const sx = dir === "+x" ? 1 : dir === "-x" ? -1 : 0, sz = dir === "+z" ? 1 : dir === "-z" ? -1 : 0;
        for (let i = 0; i < steps; i++) {
          const h = rise * (i + 1);
          const cx = x + sx * (run * i + run / 2), cz = z + sz * (run * i + run / 2);
          const m = kit.box(sx ? run : w, h, sz ? run : w, cx, y0, cz, material);
          if (invisible) { m.visible = false; m.castShadow = false; }
        }
        return y0 + rise * steps;
      },
      /**
       * A straight wall from (x0, z0) to (x1, z1) (axis-aligned, increasing). `holes` cut openings:
       * { at, w, h, sill = 0 } where `at` is the distance from the start, `h` the opening's height above
       * the sill; the wall carries on above and below it. `base` lifts the whole run (an upper storey).
       */
      wallRun(x0, z0, x1, z1, h, thick, material, holes = [], base = 0) {
        const alongX = Math.abs(z1 - z0) < 1e-6;
        const len = alongX ? x1 - x0 : z1 - z0;
        const put = (from, to, y, height) => {
          if (to - from < 0.01 || height < 0.01) return;
          const mid = (from + to) / 2;
          if (alongX) kit.box(to - from, height, thick, x0 + mid, base + y, z0, material);
          else kit.box(thick, height, to - from, x0, base + y, z0 + mid, material);
        };
        let cursor = 0;
        for (const hole of [...holes].sort((a, b) => a.at - b.at)) {
          put(cursor, hole.at, 0, h);
          const sill = hole.sill || 0;
          put(hole.at, hole.at + hole.w, 0, sill);
          put(hole.at, hole.at + hole.w, sill + hole.h, h - sill - hole.h);
          cursor = hole.at + hole.w;
        }
        put(cursor, len, 0, h);
      },
      /**
       * A slope you can walk up: `length` long, `w` wide, rising `h` toward `dir` from its low end at (x, z). The
       * collision is a flight of low invisible treads (each under the 0.32 step-up, so it is walked, never jumped), the
       * look is one smooth wedge of `material`, skirted to the ground.
       */
      ramp({ x, z, dir, length, w, h, material }) {
        const n = Math.max(2, Math.ceil(h / 0.27)), run = length / n, rise = h / n;
        kit.stairs({ x, z, dir, w, steps: n, rise, run, material, invisible: true });
        const dx = dir === "+x" ? 1 : dir === "-x" ? -1 : 0, dz = dir === "+z" ? 1 : dir === "-z" ? -1 : 0;
        const ax = -dz, az = dx, hw = w / 2, lowY = Math.min(0.14, h * 0.5);
        const corner = (u, v, y) => [x + dx * u + ax * v, y, z + dz * u + az * v];
        const A = corner(0, -hw, lowY), B = corner(0, hw, lowY), C = corner(length, -hw, h), D = corner(length, hw, h);
        const g = (c) => [c[0], 0, c[2]];
        const tri = [A, C, B, B, C, D,  A, g(A), C, C, g(A), g(C),  B, D, g(B), D, g(D), g(B),  A, B, g(A), B, g(B), g(A)];
        const pos = new Float32Array(tri.length * 3), uv = new Float32Array(tri.length * 2), tile = (material.userData && material.userData.tile) || 4;
        tri.forEach((c, i) => { pos.set(c, i * 3); uv[i * 2] = (c[0] + c[2]) / tile; uv[i * 2 + 1] = (c[0] * 0.3 + c[2] * 0.7 + c[1]) / tile; });
        const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); geo.computeVertexNormals();
        const m = material.clone(); m.side = THREE.DoubleSide; m.userData.shared = false; m.userData._cachedShared = false;
        const mesh = new THREE.Mesh(geo, m); mesh.castShadow = mesh.receiveShadow = true; mesh.raycast = () => {};
        scene.add(mesh);
      },
      /**
       * A natural earth bank: a flat top that falls away on every side at about 26 degrees (the run is twice the
       * height), with a slight irregular slump. The drawn surface is a heightfield, and the collision is a grid of
       * boxes whose tops follow that same heightfield, so a player walks the surface that is drawn. Each step of the
       * collision is well under the 0.32 m step-up, so the slope is walked, never jumped. `ramps` is kept for old
       * callers but no longer makes wedges: every side of a bank slopes the same way.
       */
      mound({ x, z, w, d, h, material, slope = 4 }) {
        const M = Math.max(slope, 2 * h); // run from the top edge down to the ground
        const top = (px, pz) => {
          const ox = Math.max(Math.abs(px) - w / 2, 0), oz = Math.max(Math.abs(pz) - d / 2, 0);
          const r = Math.hypot(ox, oz);
          const slump = 0.035 * h * Math.sin(px * 1.1 + pz * 0.6) * Math.cos(pz * 0.9 - px * 0.4);
          return Math.max(0, h * (1 - Math.min(1, r / M)) + (r < M ? slump : 0));
        };
        const ex = w / 2 + M, ez = d / 2 + M;
        // Visible surface: a fine heightfield, uv in metres so the texture does not stretch down the slope.
        const g = 0.25, nx = Math.ceil((ex * 2) / g), nz = Math.ceil((ez * 2) / g);
        const pos = new Float32Array((nx + 1) * (nz + 1) * 3), uv = new Float32Array((nx + 1) * (nz + 1) * 2);
        const tile = (material.userData && material.userData.tile) || 4;
        for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
          const px = -ex + i * (ex * 2 / nx), pz = -ez + j * (ez * 2 / nz), k = j * (nx + 1) + i;
          pos[k * 3] = x + px; pos[k * 3 + 1] = top(px, pz); pos[k * 3 + 2] = z + pz;
          uv[k * 2] = (x + px) / tile; uv[k * 2 + 1] = (z + pz) / tile;
        }
        const idx = [];
        for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
          const a = j * (nx + 1) + i, b = a + 1, c = a + (nx + 1), dd = c + 1;
          idx.push(a, c, b, b, c, dd);
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
        geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
        geo.setIndex(idx); geo.computeVertexNormals();
        const m = material.clone(); m.side = THREE.DoubleSide; m.userData.shared = false; m.userData._cachedShared = false;
        const mesh = new THREE.Mesh(geo, m); mesh.castShadow = mesh.receiveShadow = true; mesh.raycast = () => {};
        kit.deco(mesh);
        // Collision: columns of 0.5 m cells whose tops follow the heightfield. Flat runs are merged into one box.
        const c = 0.5, cx = Math.ceil((ex * 2) / c), cz = Math.ceil((ez * 2) / c);
        for (let j = 0; j < cz; j++) {
          const pz = -ez + (j + 0.5) * c;
          let i = 0;
          while (i < cx) {
            const px0 = -ex + (i + 0.5) * c, t0 = top(px0, pz);
            let n = 1;
            while (i + n < cx && Math.abs(top(-ex + (i + n + 0.5) * c, pz) - t0) < 0.02) n++;
            if (t0 >= 0.05) {
              const width = n * c, mx = px0 + (n - 1) * c / 2;
              const solid = kit.box(width, t0, c, x + mx, 0, z + pz, material);
              if (solid) solid.visible = false;
            }
            i += n;
          }
        }
      },
      /** Run of stairs length in metres. */
      stairLength: (steps, run = 0.55) => steps * run,
      /** A deck at `top` height, `thick` deep, with optional posts under its corners. */
      deck({ x, z, w, d, top, thick = 0.5, material, posts = null }) {
        kit.box(w, thick, d, x, top - thick, z, material);
        if (posts) {
          const t = posts.size || 0.5;
          for (const [px, pz] of posts.at || [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => [x + a * (w / 2 - t), z + b * (d / 2 - t)])) {
            kit.box(t, top - thick, t, px, 0, pz, posts.material || material);
          }
        }
      },

      // ── Building on land: blocks with openings cut out, footings down into the ground, stairs and slopes ──
      /** The ground height at (x, z) (0 on a map without terrain). */
      groundAt(x, z) { return kit.field ? kit.field.heightAt(x, z) : 0; },
      /** The pieces of the box [x0,x1, y0,y1, z0,z1] left after cutting out every hole (doors, windows, passages). */
      carve(b, holes) {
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
          return out.flatMap((p) => kit.carve(p, rest));
        }
        return [b];
      },
      /** A solid block from corner to corner (merged, collided, shot at), minus `holes` ([x0,x1, y0,y1, z0,z1] each). */
      block(x0, x1, y0, y1, z0, z1, m, holes = [], o = {}) {
        for (const [a0, a1, b0, b1, c0, c1] of kit.carve([x0, x1, y0, y1, z0, z1], holes)) {
          if (a1 - a0 < 0.01 || b1 - b0 < 0.01 || c1 - c0 < 0.01) continue;
          kit.solid(a1 - a0, b1 - b0, c1 - c0, (a0 + a1) / 2, b0, (c0 + c1) / 2, m, o);
        }
      },
      /** The lowest ground under a footprint (so a footing reaches down into it). */
      lowGround(x0, x1, z0, z1) {
        let lo = Infinity;
        for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) lo = Math.min(lo, kit.groundAt(lerp(x0, x1, i / 4), lerp(z0, z1, j / 4)));
        return lo;
      },
      /** A platform or plinth from below the ground up to `top`. */
      footing(x0, x1, z0, z1, top, m, holes = []) { kit.block(x0, x1, kit.lowGround(x0, x1, z0, z1) - 0.6, top, z0, z1, m, holes); },
      /**
       * Treads running `dir` (+x -x +z -z) from (x, z), `w` wide, from y0 up to y1, each `run` deep; every tread
       * reaches down into the ground. `draw` false makes collision only (under a drawn wedge).
       */
      stair({ x, z, dir, w, y0, y1, run = 0.34, rise = 0.3, m, draw = true }) {
        const n = Math.max(1, Math.round((y1 - y0) / rise)), r = (y1 - y0) / n;
        const sx = dir === "+x" ? 1 : dir === "-x" ? -1 : 0, sz = dir === "+z" ? 1 : dir === "-z" ? -1 : 0;
        for (let i = 0; i < n; i++) {
          const cx = x + sx * (run * i + run / 2), cz = z + sz * (run * i + run / 2);
          const bw = sx ? run : w, bd = sz ? run : w;
          const g = Math.min(kit.lowGround(cx - bw / 2, cx + bw / 2, cz - bd / 2, cz + bd / 2), y0);
          kit.solid(bw, y0 + r * (i + 1) - g + 0.4, bd, cx, g - 0.4, cz, m, { draw });
        }
        return { x: x + sx * run * n, z: z + sz * run * n };
      },
      /** A stair whose top tread ends at (x, z) at height `top`, climbing toward `dir`; it starts where the ground meets it. */
      stairUp(x, z, dir, w, top, m, run = 0.34, base = null) {
        const dx = dir === "+x" ? 1 : dir === "-x" ? -1 : 0, dz = dir === "+z" ? 1 : dir === "-z" ? -1 : 0;
        const floor = (px, pz) => (base == null ? kit.groundAt(px, pz) : base);
        let y0 = floor(x, z), sx = x, sz = z;
        for (let k = 0; k < 4; k++) {
          const n = Math.max(1, Math.round((top - y0) / 0.3));
          sx = x - dx * n * run; sz = z - dz * n * run; y0 = Math.min(top - 0.3, floor(sx, sz));
        }
        if (top - y0 < 0.3) return null;
        kit.stair({ x: sx, z: sz, dir, w, y0, y1: top, run, m });
        return { x: sx, z: sz, y: y0 };
      },
      /** A sloped face drawn as one smooth wedge and walked as low treads; `dir` is the side that is high. */
      slope({ x0, x1, z0, z1, yLow, yHigh, dir, m }) {
        const along = dir === "+x" || dir === "-x";
        const len = along ? x1 - x0 : z1 - z0, n = Math.max(2, Math.ceil((yHigh - yLow) / 0.24));
        for (let i = 0; i < n; i++) {
          const f0 = i / n, f1 = (i + 1) / n, top = yLow + (yHigh - yLow) * f1;
          const [a0, a1] = dir === "+x" || dir === "+z" ? [f0, f1] : [1 - f1, 1 - f0];
          if (along) kit.block(x0 + len * a0, x0 + len * a1, yLow - 1, top, z0, z1, m, [], { draw: false });
          else kit.block(x0, x1, yLow - 1, top, z0 + len * a0, z0 + len * a1, m, [], { draw: false });
        }
        const hi = (px, pz) => { const f = along ? (px - x0) / (x1 - x0) : (pz - z0) / (z1 - z0); return yLow + (yHigh - yLow) * (dir === "+x" || dir === "+z" ? f : 1 - f); };
        const c = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([px, pz]) => [px, hi(px, pz), pz]);
        const b = c.map(([px, , pz]) => [px, yLow - 1, pz]);
        kit.solidMesh(m, [c[0], c[1], c[2], c[3], b[0], b[1], b[2], b[3]]);
      },
      /**
       * A closed six-sided solid (drawn only) from its eight corners: top face 0-3, bottom face 4-7, both listed
       * the same way round. Texture is box-projected, each face taking the two axes across it.
       */
      solidMesh(m, P) {
        const [t0, t1, t2, t3, b0, b1, b2, b3] = P, T = [];
        const quad = (a, b, c, d) => T.push(a, b, c, a, c, d);
        quad(t0, t3, t2, t1); quad(b0, b1, b2, b3);
        quad(b0, t0, t1, b1); quad(b1, t1, t2, b2); quad(b2, t2, t3, b3); quad(b3, t3, t0, b0);
        // Wind every triangle outward from the solid's centre, whichever way the corners were listed.
        const cx = P.reduce((s, p) => s + p[0], 0) / 8, cy = P.reduce((s, p) => s + p[1], 0) / 8, cz = P.reduce((s, p) => s + p[2], 0) / 8;
        const pos = new Float32Array(T.length * 3), uv = new Float32Array(T.length * 2), tile = m.userData.tile || 3;
        for (let t = 0; t < T.length; t += 3) {
          let [a, b, c] = [T[t], T[t + 1], T[t + 2]];
          const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
          const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
          if (nx * (a[0] + b[0] + c[0] - 3 * cx) + ny * (a[1] + b[1] + c[1] - 3 * cy) + nz * (a[2] + b[2] + c[2] - 3 * cz) < 0) [b, c] = [c, b];
          const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
          [a, b, c].forEach((p, k) => {
            const i = t + k;
            pos.set(p, i * 3);
            if (ay >= ax && ay >= az) { uv[i * 2] = p[0] / tile; uv[i * 2 + 1] = p[2] / tile; }
            else if (ax >= az) { uv[i * 2] = p[2] / tile; uv[i * 2 + 1] = p[1] / tile; }
            else { uv[i * 2] = p[0] / tile; uv[i * 2 + 1] = p[1] / tile; }
          });
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
        geo.computeVertexNormals();
        kit.part(m).parts.push(geo);
        return geo;
      },
      /**
       * A flat slab (a roof plane, a ramp, a fallen beam) from the middle of one end `a` to the middle of the other
       * `b`, `width` across (level, square to a→b) and `thick` deep. Drawn only.
       */
      panel(m, a, b, width, thick = 0.12) {
        const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), dir = B.clone().sub(A), len = dir.length();
        if (len < 0.01) return;
        dir.normalize();
        let side = new THREE.Vector3(0, 1, 0).cross(dir);
        if (side.lengthSq() < 1e-6) side = new THREE.Vector3(1, 0, 0);
        side.normalize();
        const up = dir.clone().cross(side).normalize();
        const geo = boxUv(new THREE.BoxGeometry(width, thick, len), width, thick, len, m.userData.tile || 3);
        geo.applyMatrix4(new THREE.Matrix4().makeBasis(side, up, dir).setPosition(A.add(B).multiplyScalar(0.5)));
        kit.part(m).parts.push(geo);
      },

      // ── Buildings: walls with openings, roofs, gables ──────────────────────────────────
      /**
       * Four walls `t` thick round [x0,x1]×[z0,z1], from below the ground up to y1, with openings { side ("n" "s" "w"
       * "e"), at (centre along that side, from its west or north end), w, h, sill } measured up from the floor y0.
       * With `trim`, each opening gets a lintel of that material and a window a sill. `sides` leaves walls out.
       * Returns the holes cut ([x0,x1, y0,y1, z0,z1] each).
       */
      walls({ x0, x1, z0, z1, y0, y1, t = 0.35, m, openings = [], trim = null, sides = "nswe", base = null }) {
        const b = base ?? kit.lowGround(x0, x1, z0, z1) - 0.4;
        const holes = openings.map(({ side, at, w, h, sill = 0 }) => {
          const ys = y0 + sill, ye = ys + h;
          if (side === "n") return [x0 + at - w / 2, x0 + at + w / 2, ys, ye, z0 - 0.1, z0 + t + 0.1];
          if (side === "s") return [x0 + at - w / 2, x0 + at + w / 2, ys, ye, z1 - t - 0.1, z1 + 0.1];
          if (side === "w") return [x0 - 0.1, x0 + t + 0.1, ys, ye, z0 + at - w / 2, z0 + at + w / 2];
          return [x1 - t - 0.1, x1 + 0.1, ys, ye, z0 + at - w / 2, z0 + at + w / 2];
        });
        if (sides.includes("n")) kit.block(x0, x1, b, y1, z0, z0 + t, m, holes);
        if (sides.includes("s")) kit.block(x0, x1, b, y1, z1 - t, z1, m, holes);
        if (sides.includes("w")) kit.block(x0, x0 + t, b, y1, z0 + t, z1 - t, m, holes);
        if (sides.includes("e")) kit.block(x1 - t, x1, b, y1, z0 + t, z1 - t, m, holes);
        if (trim) {
          const tb = kit.part(trim);
          openings.forEach((o, i) => {
            const [a0, a1, ys, ye, c0, c1] = holes[i], alongX = o.side === "n" || o.side === "s";
            const mx = (a0 + a1) / 2, mz = (c0 + c1) / 2, w = (alongX ? a1 - a0 : c1 - c0) + 0.3, d = (alongX ? c1 - c0 : a1 - a0) + 0.06;
            if (alongX) tb.box(w, 0.18, d, mx, ye + 0.08, mz); else tb.box(d, 0.18, w, mx, ye + 0.08, mz);
            if ((o.sill || 0) > 0.3) {
              if (alongX) tb.box(w, 0.08, d + 0.14, mx, ys - 0.03, mz); else tb.box(d + 0.14, 0.08, w, mx, ys - 0.03, mz);
              // The sill stands proud of both faces: something to bump into, not walk through.
              if (alongX) kit.hitbox(w, 0.1, d + 0.16, mx, ys - 0.08, mz, "concrete", false); else kit.hitbox(d + 0.16, 0.1, w, mx, ys - 0.08, mz, "concrete", false);
            }
          });
        }
        return holes;
      },
      /**
       * A polygon extruded square to `axis` from a to b (drawn only). Along "x" the points are [z, y]; along "z"
       * they are [x, y]. Holes are polygons in the same plane.
       */
      prism(m, pts, axis, a, b, holes = []) {
        const flip = axis === "x" ? -1 : 1;
        const sh = new THREE.Shape(pts.map(([u, v]) => new THREE.Vector2(flip * u, v)));
        for (const hp of holes) sh.holes.push(new THREE.Path(hp.map(([u, v]) => new THREE.Vector2(flip * u, v))));
        const g = new THREE.ExtrudeGeometry(sh, { depth: b - a, bevelEnabled: false });
        if (axis === "x") g.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0)).setPosition(a, 0, 0));
        else g.translate(0, 0, a);
        const uv = g.attributes.uv, tile = m.userData.tile || 3;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / tile, uv.getY(i) / tile);
        kit.part(m).parts.push(g);
        return g;
      },
      /**
       * A roof over [x0,x1]×[z0,z1] from the wall top y: `profile` gives the roof height at a distance u (0 at the
       * eave line, half the span at the ridge) across the building; a profile that ends short of the ridge with a
       * flat top makes a monitor or a flat roof. Drawn as panels between the profile's points, with the gable ends
       * filled (`ends`, with `gableHoles`); collision is a row of thin strips that follow the roof (so the space
       * under it is free). `skip` leaves out one side's panels ([u0, u1] ranges per side) for a lantern or a gap.
       */
      roof({ x0, x1, z0, z1, y, profile, m, gableM = null, along = "x", over = 0.5, t = 0.14, gableHoles = [[], []], ends = [true, true], surface = "metal", collide = true }) {
        const ax = along === "x";
        const span = ax ? z1 - z0 : x1 - x0, half = span / 2, mid = ax ? (z0 + z1) / 2 : (x0 + x1) / 2;
        const len = (ax ? x1 - x0 : z1 - z0) + over * 2, lc = ax ? (x0 + x1) / 2 : (z0 + z1) / 2;
        const pts = profile;
        const at = (u) => { for (let i = 1; i < pts.length; i++) if (u <= pts[i][0]) { const [ua, ya] = pts[i - 1], [ub, yb] = pts[i]; return ya + (yb - ya) * (u - ua) / (ub - ua); } return pts[pts.length - 1][1]; };
        const slope0 = (pts[1][1] - pts[0][1]) / (pts[1][0] - pts[0][0]);
        for (const s of [-1, 1]) {
          const P = pts.slice(); P[0] = [-over, -over * slope0];
          if (P[P.length - 1][0] < half - 0.01) P.push([half, P[P.length - 1][1]]);
          for (let i = 1; i < P.length; i++) {
            const [ua, ya] = P[i - 1], [ub, yb] = P[i];
            if (ub - ua < 0.01 && Math.abs(yb - ya) < 0.01) continue;
            const a = ax ? [lc, y + ya, mid + s * (half - ua)] : [mid + s * (half - ua), y + ya, lc];
            const b = ax ? [lc, y + yb, mid + s * (half - ub)] : [mid + s * (half - ub), y + yb, lc];
            kit.panel(m, a, b, len, t);
          }
        }
        if (gableM) {
          const full = pts[pts.length - 1][0] < half - 0.01 ? [...pts, [half, pts[pts.length - 1][1]]] : pts;
          const poly = [...full.map(([u, dy]) => [mid - half + u, y + dy - 0.06]), ...[...full].reverse().slice(1).map(([u, dy]) => [mid + half - u, y + dy - 0.06])];
          const e0 = ax ? x0 : z0, e1 = ax ? x1 : z1, top = full[full.length - 1][1];
          const uAt = (dy) => { for (let i = 1; i < full.length; i++) { const [ua, ya] = full[i - 1], [ub, yb] = full[i]; if (dy <= yb) return ua + (ub - ua) * Math.max(0, (dy - ya) / Math.max(1e-6, yb - ya)); } return half; };
          [[e0, e0 + 0.3], [e1 - 0.3, e1]].forEach(([a, b], k) => {
            if (!ends[k]) return;
            kit.prism(gableM, poly, ax ? "x" : "z", a, b, gableHoles[k]);
            for (let yy = 0; yy < top - 0.05; yy += 0.45) {
              const u = uAt(Math.min(top, yy + 0.45)), w0 = mid - half + u, w1 = mid + half - u;
              if (w1 - w0 < 0.1) continue;
              const holes = gableHoles[k].map((hp) => { const zs = hp.map((p) => p[0]), ys = hp.map((p) => p[1]); return ax ? [a - 0.1, b + 0.1, Math.min(...ys), Math.max(...ys), Math.min(...zs), Math.max(...zs)] : [Math.min(...zs), Math.max(...zs), Math.min(...ys), Math.max(...ys), a - 0.1, b + 0.1]; });
              if (ax) kit.block(a, b, y + yy, y + yy + 0.45, w0, w1, gableM, holes, { draw: false });
              else kit.block(w0, w1, y + yy, y + yy + 0.45, a, b, gableM, holes, { draw: false });
            }
          });
        }
        if (!collide) return;
        const n = Math.max(4, Math.round(span / 0.6));
        for (let i = 0; i < n; i++) {
          const c = -half + (i + 0.5) * span / n, u = half - Math.abs(c), yy = y + at(u);
          // The full drawn length, verges included (0.3 m of each gable's overhang used to be walk-through).
          if (ax) kit.hitbox(len, 0.3, span / n + 0.02, lc, yy - 0.15, mid + c, surface, true);
          else kit.hitbox(span / n + 0.02, 0.3, len, mid + c, yy - 0.15, lc, surface, true);
        }
        // A step in the profile (a monitor roof's clerestory wall) stands between two slices: give it its own wall.
        for (let i = 1; i < pts.length; i++) {
          const [ua, ya] = pts[i - 1], [ub, yb] = pts[i];
          if (ub - ua > 0.01 || Math.abs(yb - ya) < 0.25) continue;
          const lo = Math.min(ya, yb) - 0.15, hgt = Math.abs(yb - ya);
          for (const s of ua >= half - 0.01 ? [1] : [-1, 1]) {
            const c = mid + s * (half - ua);
            if (ax) kit.hitbox(len, hgt, t + 0.1, lc, y + lo, c, surface, true);
            else kit.hitbox(t + 0.1, hgt, len, c, y + lo, lc, surface, true);
          }
        }
      },
      /**
       * The map's edge where it is not a straight wall: the foot of a cliff that wanders. `past(x, z)` says how far a
       * point is beyond the edge (negative inside); rays from the centre find the edge about every `step` metres along
       * it, and tall colliders stand there. A cliff's toe curves up, so each collider's inner face goes on out along
       * the edge's normal to where the ground has risen `contact` metres above the foot (at most `reach` further):
       * you stop with the rock at your knees, not half a metre short of it.
       * Set the map's `bounds` outside all of it: the square colliders then only close off the sky behind.
       */
      edge(past, { step = 0.7, from = 40, to = 260, contact = 0.9, reach = 1.2 } = {}) {
        const pts = [], n = Math.ceil(TAU * to / step), s = step * 1.6;
        for (let i = 0; i < n; i++) {
          const a = i / n * TAU, c = Math.cos(a), sn = Math.sin(a);
          let r = from;
          while (r < to && past(c * r, sn * r) <= 0) r += 1;
          if (r >= to) continue;
          let r0 = r - 1, r1 = r;
          for (let k = 0; k < 14; k++) { const m = (r0 + r1) / 2; if (past(c * m, sn * m) > 0) r1 = m; else r0 = m; }
          const x = c * r1, z = sn * r1, last = pts[pts.length - 1];
          if (last && Math.hypot(x - last[0], z - last[1]) < step * 0.5) continue;
          pts.push([x, z]);
        }
        for (const [x, z] of pts) {
          const e = 0.25, gx = past(x + e, z) - past(x - e, z), gz = past(x, z + e) - past(x, z - e), gl = Math.hypot(gx, gz) || 1;
          const nx = gx / gl, nz = gz / gl, g0 = kit.groundAt(x - nx * 0.3, z - nz * 0.3);
          let d = 0;
          while (d < reach && kit.groundAt(x + nx * d, z + nz * d) < g0 + contact) d += 0.05;
          kit.hitbox(s, 20000, s, x + nx * (d + s / 2), -400, z + nz * (d + s / 2), "stone", false);
        }
        return pts;
      },
      /** A round wall (a tank, a stack, a well curb) as a closed ring of thin colliders, from y up `height`. */
      ringCollider(x, y, z, radius, height, thickness, segments = 20) {
        // Small squares on the ring, close enough to overlap. (Turned slabs became their axis-aligned bounds, which
        // stood well off the curve: invisible corners all round a tank.) `segments` is kept for old callers.
        void segments;
        const t = Math.max(0.25, thickness), n = Math.max(8, Math.ceil(TAU * radius / (t * 0.7)));
        for (let i = 0; i < n; i++) {
          const angle = i / n * TAU;
          kit.hitbox(t, height, t, x + Math.cos(angle) * radius, y, z + Math.sin(angle) * radius, "metal", true);
        }
      },
      /** A turned shape ([radius, height] points) standing at (x, y, z); drawn only, its own mesh. */
      lathe(pts, material, x, y, z, seg = 18) {
        const m = new THREE.Mesh(new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(r, h)), seg), material);
        m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; m.raycast = () => {}; kit.deco(m); return m;
      },
    };
    /** Called once the map has built: flush merged scenery, seal the ray proxy and start any animation. */
    kit.timings = timings;
    kit.finish = () => timed("finish", () => {
      for (const [material, batch] of parts) {
        const mesh = batch.mesh(material, { shadow: !material.transparent });
        if (mesh) scene.add(mesh);
      }
      parts.clear();
      for (const [material, geos] of kit._rocks) {
        if (!geos.length) continue;
        const g = mergeGeometries(geos.map((q) => (q.index ? q.toNonIndexed() : q)), false);
        geos.forEach((q) => q.dispose());
        g.computeBoundingSphere();
        const mesh = new THREE.Mesh(g, material);
        mesh.castShadow = mesh.receiveShadow = true; mesh.raycast = () => {};
        scene.add(mesh);
      }
      kit._rocks.clear();
      if (rayBoxes.length && host.rayProxy) {
        const proxy = boxSetRayProxy(THREE, rayBoxes);
        proxy.userData.seal();
        host.rayProxy(proxy);
      }
      if (tickers.length || kit.floraUsed) host.world.tick((dt, t, p) => {
        if (kit.floraUsed) flora().update(t, host.quality ? host.quality() : 1, p);
        for (const fn of tickers) fn(dt, t, p);
      });
    });
    return kit;
  }

  // ====================================================================================
  // The maps
  // ====================================================================================
  const core = { THREE, surfaces, mat, plain, glowing, Batch, sprite, textSign, makeKit, boxUv, glowTex, rngFor, TAU, lava };
  const list = [foundry(core), station(core), ruins(core), town(core), bright(core)];
  const MAPS = Object.fromEntries(list.map(m => [m.id, m]));
  return {
    list, MAPS, makeKit, boxUv,
    /** Build map `id` through `host` (see the header). Returns what the map says about itself. */
    build(id, host) {
      const def = MAPS[id];
      const kit = makeKit(host, def);
      // Point the plants' sunlight at this map's sun, and set how far grass reaches for the graphics tier.
      if (def.env && def.env.sun) {
        const f = flora();
        f.setSun(def.env.sun[2], def.env.sun[0]);
        f.setGrassRange(GRASS_RANGE[host.tier ? host.tier() : 1] ?? 48);   // the sun shadow is baked, so grass can reach far
      }
      const t0 = performance.now();
      def.build(kit, host);
      kit.floraUsed = !!floraKit;
      kit.finish();
      const total = performance.now() - t0, parts = Object.entries(kit.timings);
      if (parts.length) console.info(`[pvp] ${id}: ${total.toFixed(0)} ms (` + parts.map(([k, v]) => `${k} ${v.toFixed(0)}`).join(", ") + `, rest ${(total - parts.reduce((a, [, v]) => a + v, 0)).toFixed(0)})`);
      // The visible perimeter remains human scale; these collision-only extensions rise
      // far beyond jet-harness reach, so flight cannot leave any Crossfire map.
      // A map that builds its own boundary (a wall, a cliff, a fence) gives `bounds`, the inner faces of it, so these
      // stand exactly behind what you see; otherwise they stand half a metre past `half`.
      const b = def.bounds || { x0: -def.half - 0.5, x1: def.half + 0.5, z0: -def.half - 0.5, z1: def.half + 0.5 };
      const T = 2.4, cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, sx = b.x1 - b.x0 + T * 2, sz = b.z1 - b.z0 + T * 2;
      for (const [w, d, x, z] of [
        [sx, T, cx, b.z0 - T / 2], [sx, T, cx, b.z1 + T / 2],
        [T, sz, b.x0 - T / 2, cz], [T, sz, b.x1 + T / 2, cz],
      ]) kit.proxy(w, 20000, d, x, -400, z);   // from deep below: land and river beds run under the edge
      // A map with a sky look gets a real sky, and the light cut from it for reflections on water, glass and metal.
      const sky = def.env && def.env.sky;
      if (sky) {
        const n = nature();
        const clouds = !sky.space && host.renderer ? n.clouds(sky) : null;
        const dome = sky.space ? n.space(sky) : n.sky(sky, clouds);
        host.scene.add(dome);
        // Point the leaf-realism sun/colour at the map's own sun (static per map).
        if (dome.material.uniforms.uSun) n.leafFx.sunDir.value.copy(dome.material.uniforms.uSun.value).normalize();
        if (dome.material.uniforms.uSunColor) n.leafFx.sunColor.value.copy(dome.material.uniforms.uSunColor.value);
        // A spinning station (`sky.spin` = seconds a turn) turns the stars about its axis (z), on the shared clock.
        const spinM = new THREE.Matrix4();
        // The first sky is marched whole, here behind the loading screen.
        if (clouds) clouds.update(host.renderer, sky, Date.now() / 1000, 0, host.tier ? host.tier() : 1);
        host.world.tick((dt, t, p) => {
          if (sky.spin && dome.material.uniforms.uSpin) dome.material.uniforms.uSpin.value.setFromMatrix4(spinM.makeRotationZ((t % sky.spin) / sky.spin * TAU));
          dome.material.uniforms.uTime.value = t % 7200; n.windTime.value = t % 7200;   // wall-clock seconds are too big for a shader float
          n.wake.update(t, p);
          if (clouds) clouds.update(host.renderer, sky, t, dt, host.tier ? host.tier() : 1);     // the next strip of cloud; a tier sets how finely
          setGroundDepth(host.tier ? host.tier() : 1);
          if (kit.floraUsed) flora().setGrassRange(GRASS_RANGE[host.tier ? host.tier() : 1] ?? 48);
          n.motion.value = host.quality ? host.quality() : 2;     // plants: 0 still, 1 wind, 2 wind and contact
          n.leafFx.fidelity.value = host.tier ? Math.max(host.tier(), host.tier() > 0 ? 2 : 0) : 2;  // leaf realism: REGULAR and HIGH alike, full at EXTREME
        });
        if (host.renderer && host.environment) host.environment(n.environment(host.renderer, sky), def.env.envIntensity ?? 1);
      }
      return def;
    },
  };
}
