/**
 * Runs the Zombie Arena maze inside the game: builds chunks round the player a little each frame, feeds the lamps that
 * are nearest into a fixed set of lights, answers bullets, and moves the zombies over floors, stairs and ledges.
 * What the maze is: maze-world.js. How it is drawn: maze-build.js.
 */
import { createMazeWorld } from "./maze-world.js?v=20261224-concrete-v1";
import { createMazeBuilder, mazeFlicker, mazeGeometry } from "./maze-build.js?v=20261224-concrete-v1";
import { SKIN } from "./maze-skins.js?v=20261224-concrete-v1";
import { createMazeLightOcclusion, mazeLightData } from "./maze-light-occlusion.js?v=20261224-concrete-v1";

import { createMazeBalloons } from "./maze-balloons.js?v=20261224-concrete-v1";
import { createMazeLive } from "./maze-live.js?v=20261224-concrete-v1";
import { WILDS } from "./maze-wilds.js?v=20261224-concrete-v1";
import { createMazeShifts } from "./maze-shift.js?v=20261224-concrete-v1";

const BUILD_REACH = 58;     // metres: chunks nearer than this are built (the fog is solid at 62)
const DROP_REACH = 84;      // and dropped again past this
const FRAME_BUDGET_MS = 2.2;
const CLIMB = .5, DROP = 5.6;
// The torch is the maze's one live shadow. Held at the eye (6.5 cm off), what stands further off than this throws a
// shadow hidden behind it (under two pixels of it could show), so chunks past it are left out of the torch's pass.
const TORCH_CASTS = 28;

/**
 * @param {object} host  what the stage needs from the game:
 *   scene, wallMeshes, waterBodies (arrays the game reads), hemi, moon, fill() (the arena's ambient light: all three go
 *   down in dark rooms), adaptCap(v) (the most the eye may brighten the picture by: post-fx.js), wallMaterial(), floorMaterial(), ceilingMaterial(),
 *   anisotropy(), wallMeters, onWall(mesh, added) (texture swaps), pointLights, spotLights (how many),
 *   visited(marks) (a room entered for the first time), others() (eyes of the other players), leads() (does this player's
 *   game decide what changes?), roomChanged(inside) (inside(x, z): is it in a room that is another one now?)
 */
export function createMazeStage(THREE, host) {
  const { scene } = host;
  const world = createMazeWorld(THREE);
  const occlusion = createMazeLightOcclusion(THREE, world);
  const builder = createMazeBuilder(THREE, world, { wallMeters: host.wallMeters, anisotropy: host.anisotropy, power: occlusion.uniforms.uMazePower });
  const { CHUNK } = world;
  const balloons = createMazeBalloons(THREE, { scene, world, patch: (m) => occlusion.patchTree(m), burst: host.burst, sound: host.pop });
  const live = createMazeLive(THREE, { scene, world, piece: (p) => builder.piece(p), mesh: (g) => meshOf("things", g), power: occlusion.setPower, codeAt: occlusion.codeAt, sound: (kind, x, y, z, volume) => host.machine?.(kind, x, y, z, volume) });
  world.setMovers(live);
  const chunks = new Map(), jobs = new Map();
  let on = false, patchAt = 0, warm = null;

  // ── Bullets and lines of sight ───────────────────────────────────────────────────────
  // One object stands for the whole maze in the game's list of things a ray can hit.
  const blank = new THREE.MeshBasicMaterial(); blank.userData._cachedShared = true;
  const face = new THREE.Vector3();
  function rayTarget() {
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), blank);
    mesh.name = "maze";
    mesh.raycast = (raycaster, hits) => {
      const { origin: o, direction: d } = raycaster.ray, h = world.raycast(o.x, o.y, o.z, d.x, d.y, d.z, raycaster.near, Math.min(raycaster.far, 400));
      if (!h) return;
      // A moving part is hit as itself, so that the mark goes with it; the normal is then in its own turn.
      const normal = face.set(h.nx, h.ny, h.nz).clone(); if (h.mesh) normal.applyQuaternion(h.mesh.quaternion.clone().invert());
      hits.push({ distance: h.t, point: new THREE.Vector3(o.x + d.x * h.t, o.y + d.y * h.t, o.z + d.z * h.t), object: h.mesh || mesh, face: { a: 0, b: 0, c: 0, materialIndex: 0, normal } });
    };
    return mesh;
  }

  // ── Water ────────────────────────────────────────────────────────────────────────────
  // A pool answers the same questions as the rivers of the PvP maps (water-contact.js).
  function pool(c, w) {
    const cells = new Set(w.cells), { CELL, N } = world;
    const inside = (x, z) => { const a = Math.floor((x - c.ox) / CELL), b = Math.floor((z - c.oz) / CELL); return a >= 0 && b >= 0 && a < N && b < N && cells.has(b * N + a); };
    const depth = (x, z) => w.y - world.heightAt(x, z);
    return {
      at: w.cells[0], size: w.cells.length, plain: true, exitRise: .6, tint: w.tint ?? 0x14302c, depth, level: () => w.y,
      wading: (x, z, y) => y < w.y + .02 && y > w.y - 6 && inside(x, z) && depth(x, z) > .03,
      crossing(o, d, limit) { const t = (w.y - o.y) / (Math.abs(d.y) > 1e-6 ? d.y : 1e-6); return t > 0 && t < limit && inside(o.x + d.x * t, o.z + d.z * t) ? t : Infinity; },
      splash: (x, z, power) => { builder.ripple(x, z, power); host.splash?.(x, w.y, z, power); },
      dispose() {},
    };
  }

  // What a floor sounds like underfoot, by its pattern (maze-skins.js); the rest is concrete.
  const UNDERFOOT = new Map(Object.entries({
    tile: "tile", checker: "tile", hex: "tile", grid: "tile", vinyl: "tile", terrazzo: "tile", mosaic: "tile", shards: "tile", bands: "tile", marble: "tile", candy: "tile", dots: "tile",
    damask: "carpet", carpet: "carpet", seventies: "carpet", pad: "carpet", foam: "carpet", organ: "flesh", cloud: "carpet", confetti: "carpet", mats: "carpet", balls: "carpet",
    planks: "wood", panel: "wood", court: "wood", goggles: "wood", books: "wood", drawers: "wood", brick: "stone", plates: "metal", lattice: "metal",
    grass: "grass", hedge: "grass", flowers: "grass", diamond: "grass", sand: "sand", snow: "tile", ice: "ice", pixel: "grass",   // `snow` is a screen without a signal
  }).map(([name, sound]) => [SKIN[name], sound]));

  // ── Chunks ───────────────────────────────────────────────────────────────────────────
  const keyOf = (cx, cz) => cx + "," + cz;
  /** Distance from a point to a chunk's square. */
  const reach = (cx, cz, x, z) => Math.hypot(Math.max(cx * CHUNK - x, x - (cx + 1) * CHUNK, 0), Math.max(cz * CHUNK - z, z - (cz + 1) * CHUNK, 0));

  /** The material and shadow habits of each kind of mesh the builder makes. */
  const HOW = { wall: ["walls", 1, 1], floor: ["floors", 1, 1], ceil: ["ceilings", 1, 1], things: ["things", 1, 1], lamps: ["lamps", 0, 0], water: ["water", 0, 0], skin: ["styled", 1, 1], alive: ["moving", 0, 1] };
  const materialOf = (name) => (name === "wall" ? host.wallMaterial() : name === "floor" ? host.floorMaterial() : name === "ceil" ? host.ceilingMaterial() : builder.materials()[name === "things" ? "prop" : name === "lamps" ? "glow" : name]);
  function meshOf(name, geometry) {
    const [title, cast, take] = HOW[name], mesh = new THREE.Mesh(geometry, materialOf(name));
    mesh.name = "maze " + title; mesh.castShadow = mesh.userData.casts = !!cast; mesh.receiveShadow = !!take;
    mesh.matrixAutoUpdate = false; mesh.userData.maze = true;
    occlusion.patchTree(mesh);
    return mesh;
  }
  /** A chunk made of finished parts goes into the world: its light and its floors first, then a mesh a frame. */
  function* place(cx, cz, { meshes, lamps, light }) {
    const c = world.chunk(cx, cz), made = [];
    // The other half of a tunnel is far away, in the light data's slot of a chunk that is in use: written on arrival.
    if (Math.max(Math.abs(cx - home[0]), Math.abs(cz - home[1])) <= 2) occlusion.fill(cx, cz, light);
    const pools = c.water.map((w) => pool(c, w)); host.waterBodies.push(...pools);
    const ch = { cx, cz, meshes: made, wall: null, pools, lamps, light };
    chunks.set(keyOf(cx, cz), ch);
    yield;
    for (const [name, p] of meshes) {
      const mesh = meshOf(name, mazeGeometry(THREE, p));
      if (name === "wall") { ch.wall = mesh; host.onWall?.(mesh, true); }
      // Drawn once wherever it is, so its data goes to the graphics card now and not when you turn round.
      mesh.frustumCulled = false; made.push(mesh); scene.add(mesh);
      yield;
      mesh.frustumCulled = true;
    }
    balloons.add(c); live.add(c);
    lampsDirty = true; sightAge++;
    world.flowChanged();
  }
  // ── Rooms that become other rooms ────────────────────────────────────────────────────
  const shifts = createMazeShifts(THREE, {
    world, chunks, busy: (key) => jobs.has(key) || asked.has(key),
    request(s) { worker.postMessage({ cx: s.cx, cz: s.cz, need: [[s.cx, s.cz]], token: s.token, themes: world.themeWord(), shifts: shiftsRound(s.cx, s.cz, s.list) }); },
    // In the scene, so that its data goes to the graphics card, but with nothing of it drawn yet.
    mesh(name, p) { const g = mazeGeometry(THREE, p); g.setDrawRange(0, 0); const m = meshOf(name, g); m.frustumCulled = false; if (name === "wall") host.onWall?.(m, true); scene.add(m); return m; },
    discard(meshes) { for (const [name, m] of meshes) { scene.remove(m); m.geometry.dispose(); if (name === "wall") host.onWall?.(m, false); } },
    exchange(s) {
      const { ch, data, ids } = s, c = world.replace(s.c); world.setShifts(s.cx, s.cz, s.list, true);
      occlusion.fill(s.cx, s.cz, data.light); ch.light = data.light;
      for (const m of ch.meshes) { scene.remove(m); m.geometry.dispose(); }
      if (ch.wall) host.onWall?.(ch.wall, false);
      ch.meshes = s.meshes.map(([, m]) => m); ch.wall = s.meshes.find(([name]) => name === "wall")?.[1] || null;
      for (const m of ch.meshes) { m.geometry.setDrawRange(0, Infinity); m.frustumCulled = true; }
      // Whatever has stayed the same stays the same object, so no light fades and no pool forgets who is in it.
      const lampKey = (l) => [l.kind, l.x.toFixed(3), l.y.toFixed(3), l.z.toFixed(3), l.colour, l.power, l.flick].join(), had = new Map(ch.lamps.map((l) => [lampKey(l), l]));
      ch.lamps = data.lamps.map((l) => had.get(lampKey(l)) || l);
      const wet = new Map(ch.pools.map((p) => [p.at + ":" + p.level() + ":" + p.size, p])), pools = c.water.map((w) => (!ids.includes(c.room[w.cells[0]]) && wet.get(w.cells[0] + ":" + w.y + ":" + w.cells.length)) || pool(c, w));
      for (const p of ch.pools) if (!pools.includes(p)) { const i = host.waterBodies.indexOf(p); if (i >= 0) host.waterBodies.splice(i, 1); }
      for (const p of pools) if (!ch.pools.includes(p)) host.waterBodies.push(p);
      ch.pools = pools;
      balloons.swap(c, ids); live.swap(c, ids);
      host.roomChanged?.((x, z) => { const a = Math.floor((x - c.ox) / world.CELL), b = Math.floor((z - c.oz) / world.CELL); return a >= 0 && b >= 0 && a < world.N && b < world.N && ids.includes(c.room[b * world.N + a]); });
      lampsDirty = true; sightAge++; world.flowChanged();
    },
  });
  /** What has changed in the nine chunks round one, as the worker wants it; `own`: for the one in the middle, if not as it is. */
  function shiftsRound(cx, cz, own) { const out = []; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) out.push([cx + a, cz + b, (!a && !b && own) || world.shiftsOf(cx + a, cz + b)]); return out; }

  /** The same without the other thread: at a start, or when it is not to be had. */
  function* build(cx, cz) {
    while (!world.settle(cx, cz)) yield;
    yield;
    const c = world.chunk(cx, cz), meshes = [];
    if (!c.boxes) { world.solids(c); yield; }
    if (!c.moves) { world.moves(c); yield; }
    const shell = builder.shell(c); yield;
    for (const name of Object.keys(shell)) { const p = builder.pack(shell[name]); if (p) meshes.push([name, p]); yield; }
    const f = yield* builder.furnitureSteps(c);
    for (const q of f.props) { const p = builder.pack(q); if (p) meshes.push(["things", p]); yield; }
    for (const [name, geo] of [["lamps", f.glow], ["alive", f.alive], ["water", f.water]]) { const p = builder.pack(geo); if (p) meshes.push([name, p]); }
    const light = mazeLightData(world, cx, cz); yield;
    yield* place(cx, cz, { meshes, lamps: f.lights, light });
  }

  // ── The other thread ─────────────────────────────────────────────────────────────────
  let worker = null, asked = new Set(), run = 0;
  const times = [];
  function startWorker() {
    if (worker !== null || typeof Worker === "undefined") return;
    try {
      worker = new Worker(new URL("./maze-worker.js?v=20261224-concrete-v1", import.meta.url), { type: "module" });
      worker.onerror = (e) => { console.warn("[maze] no builder thread, building in the game's own:", e.message); worker.terminate(); worker = false; asked.clear(); shifts.cancel(); };
      worker.onmessage = ({ data }) => {
        if (!on || data.run !== run) return;
        if (data.token) { shifts.arrive(data); return; }
        const key = keyOf(data.cx, data.cz);
        asked.delete(key);
        if (chunks.has(key)) return;
        // Something has been said to have changed there in the meantime: ask again.
        if (shiftsRound(data.cx, data.cz).some((q, k) => q[2].length !== data.counts[k])) return;
        times.push(Math.round(data.ms)); if (times.length > 50) times.shift();
        for (const c of data.chunks) world.adopt(c);
        if (world.settled(data.cx, data.cz)) jobs.set(key, place(data.cx, data.cz, data));
      };
      builder.materials();
      worker.postMessage({ setup: { wallMeters: host.wallMeters, rects: builder.prints.rects } });
    } catch (e) { console.warn("[maze] no builder thread:", e); worker = false; }
  }
  function ask(cx, cz) {
    const need = [];
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (!world.has(cx + a, cz + b) || (!a && !b && !world.chunk(cx, cz).boxes)) need.push([cx + a, cz + b]);
    asked.add(keyOf(cx, cz));
    worker.postMessage({ cx, cz, need, themes: world.themeWord(), shifts: shiftsRound(cx, cz) });
  }

  function drop(key) {
    const ch = chunks.get(key); if (!ch) return;
    for (const m of ch.meshes) { scene.remove(m); m.geometry.dispose(); }
    if (ch.wall) host.onWall?.(ch.wall, false);
    for (const p of ch.pools) { const i = host.waterBodies.indexOf(p); if (i >= 0) host.waterBodies.splice(i, 1); }
    balloons.drop(ch.cx, ch.cz); live.drop(ch.cx, ch.cz);
    chunks.delete(key);
    lampsDirty = true; sightAge++;
  }
  /** Chunks to have round (x, z), nearest first. */
  function wanted(x, z, far = BUILD_REACH) {
    const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK), out = [];
    for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const d = reach(cx + a, cz + b, x, z); if (d < far) out.push([d, cx + a, cz + b]); }
    return out.sort((p, q) => p[0] - q[0]);
  }
  function finish(job) { while (!job.next().done); }
  /** Build a chunk now, if it is not there. */
  function need(cx, cz) { const key = keyOf(cx, cz); if (!chunks.has(key) || jobs.has(key)) { finish(jobs.get(key) || build(cx, cz)); jobs.delete(key); } }

  // ── Theme areas ──────────────────────────────────────────────────────────────────────
  // What lies ahead is more or less likely to be the old theme by where the player has been (maze-world.js). Only the
  // player who leads decides; the others are told.
  const through = new Set(); let wordAt = 0, turn = 0;   // other-theme areas been in since the last old one
  const leads = () => host.leads?.() !== false;
  function themes(x, z, now = false) {
    const t = performance.now(); if (!leads() || !now && t < wordAt) return; wordAt = t + 500;
    let redone = world.settleThemes(x, z, through.size, 0);
    if (world.themeAt(x / CHUNK, z / CHUNK).family === "concrete") through.clear(); else through.add(world.themeKey(x, z));
    redone = world.settleThemes(x, z, through.size) || redone;
    for (const o of host.others?.() || NOBODY) redone = world.settleThemes(o.x, o.z, through.size) || redone;
    if (redone) rebuild();
  }
  /** What was built went by the wrong word: all of it again. */
  function rebuild() {
    for (const key of [...chunks.keys()]) drop(key);
    jobs.clear(); asked.clear(); shifts.cancel(); run++;
    if (worker) worker.postMessage({ begin: run, seed: world.seed, lore: known });
  }
  let known = null;
  /** The next few words on the pieces, for the others: round and round, so whoever joins late hears them all. */
  function themeRows(count) {
    const all = world.themeWord(), out = [];
    for (let q = 0; q < Math.min(count, all.length); q++) { const [key, old] = all[(turn + q) % all.length], [p, r, w, h, i, j] = key.split(",").map(Number); out.push({ x: p, z: r, code: (w < 1 ? 1 : 0) | (h < 1 ? 2 : 0) | i << 2 | j << 3, old }); }
    turn = all.length ? (turn + out.length) % all.length : 0; return out;
  }
  function hearTheme(x, z, code, old) { if (world.decide([x, z, code & 1 ? .5 : 1, code & 2 ? .5 : 1, code >> 2 & 1, code >> 3 & 1].join(","), old)) rebuild(); }

  // ── Tunnels ──────────────────────────────────────────────────────────────────────────
  const home = [0, 0], last = { x: Infinity, z: Infinity };
  let pinned = null;   // the chunk the other half of a near tunnel is in, kept ready
  /** Where a tunnel is near, its other half is wanted too. */
  function pin(x, z) {
    const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK);
    home[0] = cx; home[1] = cz; pinned = null;
    const t = world.has(cx, cz) && world.chunk(cx, cz).tunnel; if (!t) return;
    const { CELL } = world, x0 = cx * CHUNK + t.x * CELL, z0 = cz * CHUNK + t.y * CELL;
    if (Math.hypot(Math.max(x0 - x, x - x0 - 5 * CELL, 0), Math.max(z0 - z, z - z0 - 3 * CELL, 0)) >= 16) return;
    pinned = t.to;
    if (leads() && world.settleThemes((t.to[0] + .5) * CHUNK, (t.to[1] + .5) * CHUNK, through.size, 2)) rebuild();
  }
  /** A body has walked to (x, feet y, z). Past the middle of a tunnel: how far to move it, { dx, dy, dz }, to the other half. */
  function tunnel(x, y, z) {
    const near = Math.hypot(x - last.x, z - last.z) < 1.5, px = last.x, pz = last.z;
    last.x = x; last.z = z;
    if (!near) return null;
    const hop = world.hop(px, pz, x, y, z, need);
    if (!hop) return null;
    last.x += hop.dx; last.z += hop.dz;
    pin(last.x, last.z);
    for (const ch of chunks.values()) if (ch.light && Math.max(Math.abs(ch.cx - home[0]), Math.abs(ch.cz - home[1])) <= 2) occlusion.fill(ch.cx, ch.cz, ch.light);
    lampsDirty = true; lampAt = 0; sightAge++;
    return hop;
  }

  let sweepAt = 0;
  /** Each frame: one piece of work on the nearest chunk that is not all there yet, and now and then forget far ones. */
  function stream(x, z) {
    const start = performance.now();
    let worked = false;
    themes(x, z);
    pin(x, z);
    const list = wanted(x, z);
    if (pinned) list.splice(list.filter((q) => q[0] < 1.2).length, 0, [1.3, ...pinned]);
    for (const [d, cx, cz] of list) {
      const key = keyOf(cx, cz);
      let job = jobs.get(key);
      if (!job) {
        if (chunks.has(key)) continue;
        if (d < 1.2) job = build(cx, cz);   // the ground under the player's feet cannot wait
        else if (worker) { if (!asked.has(key) && asked.size < 2) ask(cx, cz); continue; }
        else job = build(cx, cz);
        jobs.set(key, job);
      }
      if (d < 1.2) { finish(job); jobs.delete(key); worked = true; continue; }
      if (worked) continue;
      worked = true;
      if (worker) { if (job.next().done) jobs.delete(key); }
      else do { if (job.next().done) { jobs.delete(key); break; } } while (performance.now() - start < FRAME_BUDGET_MS);
    }
    if (start < sweepAt) return;
    sweepAt = start + 400;
    const kept = pinned && keyOf(...pinned);
    for (const key of [...jobs.keys()]) { const [cx, cz] = key.split(",").map(Number); if (key !== kept && reach(cx, cz, x, z) > DROP_REACH) jobs.delete(key); }
    // One a time: throwing away a chunk's buffers is work too.
    for (const [key, ch] of chunks) if (key !== kept && reach(ch.cx, ch.cz, x, z) > DROP_REACH) { drop(key); jobs.delete(key); break; }
    world.trim(Math.floor(x / CHUNK), Math.floor(z / CHUNK), 4, pinned);
  }

  // ── Lamps ────────────────────────────────────────────────────────────────────────────
  // A fixed set of lights serves the lamps that matter most from here, so walking about never changes a shader. Lamps
  // whose light can be seen come first. A light changes lamps only by fading out and in again, so nothing switches.
  const points = [], spots = [], FADE = 1 / .3;
  let lampsDirty = true, lampX = Infinity, lampY = 0, lampZ = 0, lampAt = 0;
  let sightAge = 0;   // moves on whenever walls come, go or change
  /** The floor round a lamp that its light gets to. Lamp and walls stay put, so it is asked once, not every time. */
  function spill(l, top, low) {
    if (l.spill?.age === sightAge) return l.spill.spots;
    const spots = [[2, 0], [-2, 0], [0, 2], [0, -2]].map(([a, b]) => [l.x + a, l.z + b]).filter(([x, z]) => !world.blocked(l.x, top, l.z, x, low, z, .1));
    l.spill = { age: sightAge, spots };
    return spots;
  }
  /** Can the lamp itself, or the floor it lights, be seen from the eye? */
  function inSight(l, x, y, z) {
    const top = Math.min(l.y, l.under), low = l.floor + .1;
    if (!world.blocked(x, y, z, l.x, top, l.z, .1) || !world.blocked(x, y, z, l.x, low, l.z, .1)) return true;
    for (const [sx, sz] of spill(l, top, low)) if (!world.blocked(x, y, z, sx, low, sz, .1)) return true;
    return false;
  }
  function choose(pool, kind, count, x, y, z) {
    while (pool.length < count) {
      const light = kind === "spot" ? new THREE.SpotLight(0xffffff, 0) : new THREE.PointLight(0xffffff, 0);
      scene.add(light); if (light.target) scene.add(light.target);
      light.userData = { lamp: null, want: null, level: 0 };
      pool.push(light);
    }
    const list = [];
    for (const ch of chunks.values()) for (const l of ch.lamps) if (l.kind === kind) {
      const d = Math.hypot(l.x - x, (l.y - y) * 1.2, l.z - z);
      if (d < 62) list.push([d, l]);
    }
    list.sort((a, b) => a[0] - b[0]);
    // Out of sight counts as three times as far. Only the nearer ones are worth asking about.
    for (let k = 0; k < Math.min(list.length, count * 5); k++) if (!inSight(list[k][1], x, y, z)) list[k][0] = list[k][0] * 3 + 6;
    list.sort((a, b) => a[0] - b[0]);
    const best = new Set(list.slice(0, count).map((e) => e[1]));
    const free = [];
    for (const light of pool) { const u = light.userData; if (u.lamp && best.has(u.lamp)) { best.delete(u.lamp); u.want = u.lamp; } else free.push(light); }
    for (const light of free) { const u = light.userData, next = best.values().next(); u.want = next.done ? null : next.value; if (!next.done) best.delete(next.value); }
  }
  function serve(light, dt, t) {
    const u = light.userData;
    if (u.lamp !== u.want) {
      u.level -= dt * FADE;
      if (u.level <= 0 || !u.lamp) {
        const l = u.lamp = u.want; u.level = 0;
        if (l) {
          light.position.set(l.x, l.y, l.z); light.color.setHex(l.colour); light.distance = l.reach; light.decay = l.decay;
          if (light.target) { light.target.position.set(l.tx, l.ty, l.tz); light.angle = l.angle; light.penumbra = l.soft; }
        }
      }
    } else u.level = Math.min(1, u.level + dt * FADE);
    const l = u.lamp;
    light.intensity = l ? l.power * u.level * u.level * (l.flick ? mazeFlicker(t, l.flick) : 1) * (l.code > 1 ? occlusion.lampPower(l.code) : 1) : 0;
  }
  // ── Unstable circuits ────────────────────────────────────────────────────────────────
  // Every span is drawn from an exponential spread round its usual length, so a flash or a quiet spell can be of any
  // length at all. The first kind is mostly on, with a stutter now and then; the second is dark about half the time
  // and stutters a little more than that.
  // Everyone in one maze must see the same flicker, so the timing is not drawn from Math.random: it is a function of
  // the maze's seed, the circuit's number and the wall clock. Time is cut into minutes, and each circuit starts every
  // minute from the same quiet state, with its spans drawn from a generator seeded by that minute. The wall clock is
  // what the game already shares between players (the moving parts of the PvP maps use it too).
  const MINUTE = 60000;
  const circuits = Array.from({ length: world.SENSORS - 2 }, (_, k) => ({ code: k + 2, kind: k + 2 < 129 ? 1 : 2, minute: NaN, seed: NaN, rnd: null, stutter: false, on: true, until: 0, next: Infinity }));
  function mix(...xs) { let h = 0x811c9dc5; for (const x of xs) { h = Math.imul(h ^ (x | 0), 0x01000193); h ^= h >>> 15; } return h >>> 0 || 1; }
  function generator(s) { return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }; }
  const mean = (q, stutter) => (q.kind === 1 ? (stutter ? 1.3 : 9) : (stutter ? 5.5 : 4.5));
  const span = (q, m) => -Math.log(1 - q.rnd()) * m * 1000 + 1;
  /** A circuit at the start of a minute: quiet or stuttering as its kind is, drawn from that minute's generator. */
  function startMinute(q, at) {
    q.rnd = generator(mix(world.seed, q.code, at / MINUTE));
    q.stutter = q.rnd() < (q.kind === 1 ? .12 : .55);
    q.on = q.stutter ? q.rnd() < .5 : q.kind === 1;
    q.next = at;
    q.until = at + span(q, mean(q, q.stutter));
  }
  /** Work the circuit on through every change up to `now`, in the order they fall. */
  function advance(q, now) {
    for (let k = 0; k < 100000; k++) {
      const toggle = q.stutter ? q.next : Infinity;
      if (Math.min(toggle, q.until) > now) break;
      if (q.until <= toggle) {   // the mode changes
        q.stutter = !q.stutter;
        const t = q.until;
        q.until = t + span(q, mean(q, q.stutter));
        if (q.stutter) q.next = t; else q.on = q.kind === 1;   // quiet: the first stays lit, the second stays out
      } else {
        q.on = !q.on;
        q.next = toggle + span(q, q.on ? (q.kind === 1 ? .14 : .11) : .08);
      }
    }
  }
  function switching(now) {
    const minute = Math.floor(now / MINUTE);
    for (const q of circuits) {
      if (q.minute !== minute || q.seed !== world.seed) { q.minute = minute; q.seed = world.seed; startMinute(q, minute * MINUTE); }
      advance(q, now);
      occlusion.setPower(q.code, q.on ? 1 : 0);
    }
  }
  // What the maze's own shader does not draw (the gun, the hands, zombies) takes the bounced light through the game's
  // sky light, by how bright it is where you stand. The maze's surfaces have it already and leave that part out.
  // In a dark or unstable room that sky light, the ambient fill and the moon go down with the room for all of those
  // too; the maze's surfaces go by their own room, so their share is put back.
  const here = new THREE.Color(); let near = 0, hemiRest = null, fillRest = 0, moonRest = 0, was = 0, is = 0, blend = 1, dim = 1;
  function ambient(camera, dt) {
    const hemi = host.hemi; if (!hemi) return;
    if (hemiRest === null) { hemiRest = hemi.intensity; fillRest = host.fill?.()?.intensity || 0; moonRest = host.moon?.intensity || 0; }
    const x = camera.position.x, z = camera.position.z;
    occlusion.glowAt(x, z, here);
    near += ((here.r + here.g + here.b) / 3 - near) * (1 - Math.exp(-dt * 5));
    const code = occlusion.codeAt(x, z);
    if (code !== is) { was = is; is = code; blend = 0; }   // through a doorway: over a fifth of a second
    blend = Math.min(1, blend + dt * 5);
    const f = occlusion.fillPower(was) * (1 - blend) + occlusion.fillPower(is) * blend, rest = hemiRest + near * 1.6;
    // The eye may not lift a dark room above neutral: its exposure stops at 1 there (1.7 in full light, as before).
    host.adaptCap?.(1 + .7 * Math.min(1, f));
    hemi.intensity = rest * f;
    const fill = host.fill?.(); if (fill) fill.intensity = fillRest * f;
    if (host.moon) host.moon.intensity = moonRest * f;
    occlusion.uniforms.uMazeHemi.value.setScalar(hemiRest / rest / f);
    occlusion.uniforms.uMazeSun.value = 1 / f;
    dim += ((is === 1 ? .06 : 1) - dim) * (1 - Math.exp(-dt * 2.5));
  }
  // ── Haze ─────────────────────────────────────────────────────────────────────────────
  // Out in a painted meadow the distance is pale, not black; with your head under water it is the water. Only the colour
  // of the haze changes with the place, except under water, and it is the same at every quality level.
  const fogRest = new THREE.Color(), backRest = new THREE.Color(), fogNow = new THREE.Color(), backNow = new THREE.Color(), goal = new THREE.Color(), plainGoal = new THREE.Color();
  let fogSet = false, thickRest = 0, thickNow = 0;
  function haze(x, y, z, dt) {
    const f = scene.fog; if (!f || !f.isFogExp2 || !scene.background?.isColor) return;
    // The game has set its own again (a start, a change of settings): that is the new rest.
    if (!fogSet || !f.color.equals(fogNow) || f.density !== thickNow) { fogRest.copy(f.color); backRest.copy(scene.background); thickRest = thickNow = f.density; fogNow.copy(f.color); backNow.copy(backRest); fogSet = true; }
    let under = null;
    for (const ch of chunks.values()) for (const p of ch.pools) if (y < p.level() && p.wading(x, z, y)) under = p;
    const R = world.regionAt(Math.floor(x / CHUNK), Math.floor(z / CHUNK)), h = R && !R.echo ? WILDS[R.kind].haze : null, k = 1 - Math.exp(-dt * (under ? 9 : 1.6));
    let rest = true;
    if (under) { goal.setHex(under.tint).multiplyScalar(.5); rest = false; }
    else if (h !== null && h !== undefined) { goal.setHex(h).multiplyScalar(.42); rest = false; }
    if (rest) { plainGoal.copy(fogRest).multiplyScalar(dim); goal.copy(backRest).multiplyScalar(dim); }
    // Without post-processing fog is mixed in after the picture is encoded, so its colour has to be encoded already.
    else { if (!under) goal.multiplyScalar(dim); if (host.linearFog()) plainGoal.copy(goal); else plainGoal.copy(goal).convertLinearToSRGB(); }
    fogNow.lerp(plainGoal, k); backNow.lerp(goal, k); thickNow += ((under ? thickRest * 3.4 : thickRest) - thickNow) * k;
    f.color.copy(fogNow); f.density = thickNow; scene.background.copy(backNow);
  }

  let lastT = 0;
  /** `torchAtEye`: first person, where the torch sits by the eye. */
  function light(camera, torchAtEye = false) {
    const { x, y, z } = camera.position, now = performance.now(), t = (now / 1000) % 3600, dt = Math.min(.05, Math.max(0, (now - lastT) / 1000));
    lastT = now;
    builder.tick(t);
    switching(Date.now()); occlusion.relax(); ambient(camera, dt); haze(x, y, z, dt);
    const moved = (x - lampX) ** 2 + (y - lampY) ** 2 + (z - lampZ) ** 2;
    if (lampsDirty || moved > .04 && now > lampAt) {
      choose(points, "point", host.pointLights, x, y, z); choose(spots, "spot", host.spotLights, x, y, z);
      // Somewhere else altogether (a start, a respawn): no fading.
      if (moved > 400) for (const l of [...points, ...spots]) { l.userData.level = 0; serve(l, 0, t); l.userData.level = 1; }
      lampsDirty = false; lampX = x; lampY = y; lampZ = z; lampAt = now + 90;
    }
    for (const l of points) serve(l, dt, t);
    for (const l of spots) serve(l, dt, t);
    // Wall materials are swapped when the wall texture loads or the detail setting changes: keep them patched.
    if (now < patchAt) return;
    patchAt = now + 500;
    for (const ch of chunks.values()) {
      const casting = !torchAtEye || reach(ch.cx, ch.cz, x, z) < TORCH_CASTS;
      for (const m of ch.meshes) { occlusion.patchTree(m); m.castShadow = casting && m.userData.casts; }
    }
  }

  // ── Zombies ──────────────────────────────────────────────────────────────────────────

  /** Clear distance between a body and the nearest solid thing at its height (negative: that deep inside). */
  let pushX = 0, pushZ = 0;
  function gap(x, z, y, r) {
    let best = Infinity;
    world.eachBox(x, z, (b) => {
      if (b.max.y <= y + CLIMB || b.min.y >= y + 1.55) return;
      const ax = Math.max(b.min.x - x, x - b.max.x), az = Math.max(b.min.z - z, z - b.max.z);
      const d = (ax > 0 || az > 0 ? Math.hypot(Math.max(ax, 0), Math.max(az, 0)) : Math.max(ax, az)) - r;
      if (d >= best) return;
      best = d;
      const px = ax > az || az <= 0 ? Math.sign(x - (b.min.x + b.max.x) / 2) : 0, pz = az > ax || (ax <= 0 && !px) ? Math.sign(z - (b.min.z + b.max.z) / 2) : 0;
      pushX = px; pushZ = pz;
    });
    return best;
  }
  /** Move a body from (p.x, p.z), feet at y, to (nx, nz) if walls, steps and drops allow it. */
  function step(p, y, nx, nz, r = .34) {
    const to = world.supportAt(nx, nz, y), rise = to - y;
    if (rise > CLIMB || rise < -DROP) return false;
    const now = gap(nx, nz, Math.max(y, to), r);
    if (now < 0 && now <= gap(p.x, p.z, y, r) + 1e-5) return false;
    p.x = nx; p.z = nz;
    return true;
  }
  /** Walk, or slide along whatever is in the way. True if it got anywhere. */
  function walk(p, y, dx, dz, r) {
    if (step(p, y, p.x + dx, p.z + dz, r)) return true;
    const first = Math.abs(dx) > Math.abs(dz);
    const a = Math.abs(dx) > 1e-4 && (() => step(p, y, p.x + dx, p.z, r)), b = Math.abs(dz) > 1e-4 && (() => step(p, y, p.x, p.z + dz, r));
    return (first ? a && a() : b && b()) || (first ? b && b() : a && a()) || false;
  }
  /** Bring an enemy's feet to the floor under it: up and down steps smoothly, off a ledge by falling. */
  function settle(enemy, dt) {
    const p = enemy.group.position;
    if (enemy.baseY === undefined) enemy.baseY = p.y;
    const floor = world.supportAt(p.x, p.z, enemy.baseY), d = floor - enemy.baseY;
    if (d >= 0) { enemy.baseY += Math.min(d, 3.4 * dt); enemy.fallSpeed = 0; if (d > 1.2) enemy.baseY = floor; }
    else if (d > -CLIMB && !enemy.fallSpeed) enemy.baseY += Math.max(d, -3.4 * dt);
    else {
      enemy.fallSpeed = (enemy.fallSpeed || 0) + 14 * dt;
      enemy.baseY = Math.max(floor, enemy.baseY - enemy.fallSpeed * dt);
      if (enemy.baseY <= floor) enemy.fallSpeed = 0;
      // Clear of the ledge it stepped off.
      if (gap(p.x, p.z, enemy.baseY, .34) < 0) { p.x += pushX * 1.6 * dt; p.z += pushZ * 1.6 * dt; }
    }
    p.y = enemy.baseY;
  }
  /** Could a body walk straight from one place to the other, on its feet all the way? */
  function direct(ax, ay, az, bx, by, bz) {
    const len = Math.hypot(bx - ax, bz - az), n = Math.ceil(len / .8);
    let y = ay;
    for (let k = 1; k <= n; k++) {
      const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n, f = world.supportAt(x, z, y);
      if (Math.abs(f - y) > CLIMB) return false;
      y = f;
      if (k < n && (gap(x, z, y, .3) < 0 || live.detour(x, z, bx - ax, bz - az))) return false;
    }
    return Math.abs(y - by) < 1.1;
  }
  /** Has this enemy been down a shaft for a while with its target up above? */
  function lost(enemy, feet, dt) {
    const p = enemy.group.position, [c, i] = world.cellAt(Math.floor(p.x / world.CELL), Math.floor(p.z / world.CELL));
    if (!c.pit[i] || feet < (enemy.baseY || 0) + 7) { enemy._lostFor = 0; return false; }
    return (enemy._lostFor = (enemy._lostFor || 0) + dt) > 4 && !(enemy._lostFor = 0);
  }
  // Which rooms the player has been in, for the journal (maze-journal.js).
  const been = new Set(); let noteAt = 0;
  function note(x, z) {
    const now = performance.now(); if (now < noteAt) return; noteAt = now + 300;
    const room = world.roomAt(x, z); if (!room) return;
    const key = Math.floor(x / CHUNK) + "," + Math.floor(z / CHUNK) + "," + room.id + "," + (room.turns || 0); if (been.has(key)) return;
    been.add(key); host.visited?.(room.marks);
  }
  // ── What moves in the rooms (maze-live.js) ───────────────────────────────────────────
  const about = [], self = { x: 0, y: 0, z: 0 }; let herdOf = [];
  /** Everybody who may stand in a gate or set off a lamp. */
  function bodies() {
    about.length = 0; about.push(self);
    for (const e of herdOf) if (e.alive && e.group.visible) { const p = e.group.position, b = e._stands ||= { x: 0, y: 0, z: 0 }; b.x = p.x; b.y = e.baseY || 0; b.z = p.z; about.push(b); }
    for (const o of host.others?.() || NOBODY) about.push(o);
    return about;
  }
  /** Before the player moves, feet at (x, y, z): the machinery goes on to where it is now. Returns how far it takes the player along, { dx, dy, dz }, or null. */
  function ride(x, y, z, grounded) { self.x = x; self.y = y; self.z = z; live.update(Date.now(), self, bodies()); return live.carry(x, y, z, grounded); }
  const NOBODY = [];
  const crowd = [], me = { x: 0, y: 0, z: 0, vx: 0, vz: 0, h: 1.65, r: .34 };
  /** Each frame: the balloons and everybody who may walk into them, and rooms behind the player's back. */
  function play(dt, x, y, z, tall, enemies, camera) {
    if (dt <= 0) return;
    note(x, z);
    herdOf = enemies; self.x = x; self.y = y; self.z = z;
    const now = Date.now(); live.update(now, self, bodies()); live.sense(now, about);
    if (host.leads?.() !== false) live.herd(dt, enemies, walk);
    if (worker && camera) shifts.watch(performance.now(), { x, z }, camera, enemies, host.others?.() || NOBODY, host.leads?.() !== false);
    const far = Math.hypot(x - me.x, z - me.z) > 3;
    me.vx = far ? 0 : (x - me.x) / dt; me.vz = far ? 0 : (z - me.z) / dt; me.x = x; me.y = y; me.z = z; me.h = tall;
    crowd.length = 0; crowd.push(me);
    if (balloons.list.length) for (const e of enemies) {
      if (!e.alive || !e.group.visible) continue;
      const p = e.group.position, b = e._body ||= { x: p.x, y: 0, z: p.z, vx: 0, vz: 0 }, hop = Math.hypot(p.x - b.x, p.z - b.z) > 2;
      b.vx = hop ? 0 : (p.x - b.x) / dt; b.vz = hop ? 0 : (p.z - b.z) / dt; b.x = p.x; b.y = e.baseY || 0; b.z = p.z;
      crowd.push(b);
    }
    balloons.update(dt, me, crowd);
  }
  /** Would a wandering body stay on this floor there? */
  const roomy = (x, z, y, r) => Math.abs(world.supportAt(x, z, y) - y) < .4 && gap(x, z, y, r) >= 0;

  /** A place for a zombie: random spots from `pick()` until one is on a floor that is built and has room. */
  function spot(x, z) {
    const { CELL } = world, cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK);
    if (!chunks.has(keyOf(cx, cz))) return null;
    const mx = (Math.floor(x / CELL) + .5) * CELL, mz = (Math.floor(z / CELL) + .5) * CELL;
    const [c, i] = world.cellAt(Math.floor(x / CELL), Math.floor(z / CELL));
    if (c.dir[i] >= 0 || c.pit[i] || c.den[i] || c.bar[i] === 15) return null;
    // Now and then up on the gallery.
    const y = c.deckNav[i] && (x * 7 + z * 13 | 0) % 2 ? world.supportAt(mx, mz, 1e3) : world.heightAt(mx, mz);
    for (const [px, pz] of [[x, z], [mx, mz]]) if (world.supportAt(px, pz, y + .1) === y && gap(px, pz, y, .5) >= 0) return { x: px, y, z: pz };
    return null;
  }

  return {
    world, builder, occlusion, chunks, balloons, live, shifts, light, ride, stream, wanted, tunnel, themeRows, hearTheme, gap, walk, settle, direct, roomy, spot, lost, play,
    useEcho(echo) { builder.useEcho(echo); },
    /** The kind of floor at (x, z), for footsteps. */
    footstepAt(x, z) { return UNDERFOOT.get(world.lookAt(x, z)?.floor?.[0]) || "concrete"; },
    /** The printed sheet's filtering follows the graphics level. */
    setAnisotropy(a) { const sheet = builder.prints?.texture; if (sheet) { sheet.anisotropy = a; sheet.needsUpdate = true; } },
    get lights() { return { points, spots }; },
    /** Start a maze. `lore`: what the player has seen before (maze-journal.js). Call `ready(x, z)` once the player stands somewhere. */
    begin(seed, lore = { level: 0, seen: {} }) {
      this.clear();
      world.setSeed(seed, lore); world.eager = false; on = true; home[0] = home[1] = 0; last.x = last.z = Infinity; pinned = null;
      known = lore; through.clear(); wordAt = 0; turn = 0;
      startWorker(); run++; been.clear();
      if (worker) worker.postMessage({ begin: run, seed: world.seed, lore });
      shifts.begin(performance.now());
      occlusion.on();
      host.wallMeshes.push(rayTarget());
      // Things not in every room still have to be compiled before the first fight: one empty triangle of each.
      const g = new THREE.BufferGeometry(), blankOf = (n) => new THREE.BufferAttribute(new Float32Array(n * 3), n);
      g.setAttribute("position", blankOf(3)); g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0]), 3));
      for (const [name, n] of [["uv", 2], ["color", 4], ["live", 1], ["pivot", 4], ["motion", 4], ["metres", 2], ["toneA", 4], ["toneB", 4], ["tone", 4]]) g.setAttribute(name, blankOf(n));
      // The colour has as many parts as in the real meshes (maze-build.js, `pack`): three compiles a shader for each.
      const lit = g.clone(); lit.setAttribute("color", blankOf(3));
      warm = new THREE.Group();
      for (const name of ["water", "skin", "alive", "lamps", "things"]) { const m = meshOf(name, name === "lamps" ? lit : g); m.castShadow = false; m.frustumCulled = false; warm.add(m); }
      scene.add(warm);
      balloons.begin();
    },
    /** Build everything round a point now (behind the loading screen). */
    ready(x, z) {
      home[0] = Math.floor(x / CHUNK); home[1] = Math.floor(z / CHUNK);
      themes(x, z, true);
      for (const [, cx, cz] of wanted(x, z)) need(cx, cz);
      for (let k = 0; k < 60; k++) occlusion.relax();
    },
    clear() {
      if (!on) return;
      on = false; shifts.cancel();
      for (const key of [...chunks.keys()]) drop(key);
      jobs.clear(); asked.clear();
      for (const l of [...points, ...spots]) { scene.remove(l); if (l.target) scene.remove(l.target); l.dispose(); }
      points.length = spots.length = 0; lampX = Infinity; lampsDirty = true;
      if (warm) { scene.remove(warm); for (const m of warm.children) m.geometry.dispose(); warm = null; }
      balloons.clear(); live.clear();
      // The haze as the game had it (it may be black from a dark room), unless the game has already set its own.
      if (fogSet && scene.fog?.isFogExp2 && scene.background?.isColor && scene.fog.color.equals(fogNow)) { scene.fog.color.copy(fogRest); scene.fog.density = thickRest; scene.background.copy(backRest); }
      fogSet = false;
      occlusion.off(); occlusion.clear();
      host.adaptCap?.(1.7);
      if (hemiRest !== null) { host.hemi.intensity = hemiRest; if (host.moon) host.moon.intensity = moonRest; hemiRest = null; near = 0; was = is = 0; turn = dim = 1; }
    },
    get on() { return on; },
    /** How long the other thread took over its last chunks (ms), or false when there is none. */
    get builds() { return worker && times; },
  };
}
