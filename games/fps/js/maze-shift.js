/**
 * Rooms of the Zombie Arena maze that are not what they were when you come back. A room that goes out of sight, with all
 * the light it throws, sometimes becomes another room with the same ways in, or a wall. The worker makes the changed
 * chunk (`changeRoom` in maze-world.js), its meshes go to the graphics card one a frame without being drawn, and then
 * everything changes places in a single frame, and only while nobody could see it happen.
 *
 * In co-op the host decides. The others hear of it (`hear`) and do the same once it is out of their own sight.
 */
const CHANCE = .2;           // that a room which has just gone out of sight changes
const WALL = .3;             // and that it becomes a wall then
const FIRST = 20e3, REST = 8e3;    // ms: none so soon after a start, or after the last one
const GONE = 1200;           // ms out of sight before it counts
const HOLD = 12e3;           // ms a finished change waits for its moment
const REACH = 46, NEAR = 3.5;      // metres: rooms this far off are looked at; none nearer than this changes
const LIGHT_FAR = 24;        // the light a room throws out of its doors is hard to notice from here on
const FOG = 60;
const MOST = 14;             // changes in one chunk: each is worked out again whenever the chunk is

/**
 * @param {object} host  world, chunks (what is built), busy(key): is a chunk being built or asked for,
 *   request({ cx, cz, list, token }): have the worker make it, mesh(name, parts): a mesh in the scene,
 *   discard(meshes), exchange(chunk, swap): put it in place
 */
export function createMazeShifts(THREE, { world, chunks, busy, request, mesh, discard, exchange }) {
  const { N, CELL } = world, keyOf = (cx, cz) => cx + "," + cz, P = new THREE.Vector3();
  /** Every change so far, by chunk, in order: [{ id, n, k }]. In co-op a part of it may still have to be done here. */
  const log = new Map(), states = new Map();
  let swap = null, tokens = 0, list = [], at = 0, tick = 0, next = 0, told = 0, clock = 0;

  // ── What can be seen ─────────────────────────────────────────────────────────────────
  let openings = new WeakMap();
  const holesOf = (c, id) => { const room = c.rooms[id]; let h = openings.get(room); if (!h) openings.set(room, h = world.holes(c, id)); return h; };
  /** On the screen, or a little beside it? Without a camera: anybody might be looking anywhere. */
  function framed(camera, x, y, z) {
    if (!camera) return true;
    P.set(x, y, z).applyMatrix4(camera.matrixWorldInverse); if (P.z > -.05) return false;
    P.applyMatrix4(camera.projectionMatrix);
    return Math.abs(P.x) < 1.3 && Math.abs(P.y) < 1.35;
  }
  const sees = (eye, camera, x, y, z) => framed(camera, x, y, z) && !world.blocked(eye.x, eye.y, eye.z, x, y, z, .08);
  /** Can any way into a room be seen from `eye`, or the light that falls out of one? */
  function visible(holes, eye, camera) {
    for (const h of holes) {
      const d = Math.hypot(h.x - eye.x, h.z - eye.z); if (d > FOG) continue;
      // The opening itself, on the face of the wall that is not the room's own.
      const out = h.dir * .28, x = h.x + (h.ax ? 0 : out), z = h.z + (h.ax ? out : 0);
      for (const u of [0, -.9, .9]) for (const v of [.5, .08, .92]) {
        const s = u * h.half; if (sees(eye, camera, x + (h.ax ? s : 0), h.lo + (h.hi - h.lo) * v, z + (h.ax ? 0 : s))) return true;
      }
      if (h.dark || d > LIGHT_FAR + 4) continue;
      for (const far of [1.3, 2.6, 4.4]) {
        const lx = h.x + (h.ax ? 0 : h.dir * far), lz = h.z + (h.ax ? h.dir * far : 0); if (Math.hypot(lx - eye.x, lz - eye.z) > LIGHT_FAR) continue;
        for (const up of [.14, 1.4]) if (sees(eye, camera, lx, h.floor + up, lz)) return true;
      }
    }
    return false;
  }
  /** Metres from a point to the middle of the nearest cell of a room, less half a cell; `up` or `down` a storey does not count. */
  function away(c, room, x, z) { let d = 1e9; for (const i of room.cells) d = Math.min(d, Math.max(Math.abs(x - c.ox - (i % N + .5) * CELL), Math.abs(z - c.oz - (((i / N) | 0) + .5) * CELL)) - CELL / 2); return d; }

  // ── Which one next ───────────────────────────────────────────────────────────────────
  function relist(me) {
    list = []; at = 0;
    for (const ch of chunks.values()) {
      const key = keyOf(ch.cx, ch.cz); if (busy(key) || !world.has(ch.cx, ch.cz)) continue;
      const c = world.chunk(ch.cx, ch.cz); for (const room of c.rooms) if (world.changeable(c, room) && away(c, room, me.x, me.z) < REACH) list.push([ch, c, room]);
    }
    if (states.size > 900) states.clear();
  }
  function look(now, me, camera) {
    if (at >= list.length) { relist(me); return; }
    const [ch, c, room] = list[at++], key = keyOf(ch.cx, ch.cz);
    if (chunks.get(key) !== ch || !world.has(ch.cx, ch.cz) || world.chunk(ch.cx, ch.cz) !== c) return;
    const name = key + ":" + room.id; let s = states.get(name); if (!s) states.set(name, s = { seen: 0, hid: 0 });
    const d = away(c, room, me.x, me.z);
    if (d < .3 || visible(holesOf(c, room.id), camera.position, camera)) { s.seen = 1; s.hid = 0; return; }
    if (!s.seen) return;
    if (!s.hid) { s.hid = now; return; }
    if (now - s.hid < GONE) return;
    s.seen = s.hid = 0;   // it has gone: one throw of the dice each time
    if (now < next || d < NEAR || Math.random() >= CHANCE) return;
    const have = world.shiftsOf(ch.cx, ch.cz); if (have.length >= MOST || (log.get(key)?.length || 0) !== have.length) return;
    start(ch, have, { id: room.id, n: Math.floor(Math.random() * 65535), k: !room.walled && Math.random() < WALL ? 1 : 0 }, now);
  }
  function start(ch, have, entry, now) { send({ ch, list: [...have, entry], ids: [entry.id], entry, mine: true }, now); }
  function send(s, now) { swap = { ...s, cx: s.ch.cx, cz: s.ch.cz, key: keyOf(s.ch.cx, s.ch.cz), token: ++tokens, at: now, meshes: null }; request(swap); }

  // ── The change itself ────────────────────────────────────────────────────────────────
  /** The worker has made a changed chunk. */
  function arrive(data) {
    if (!swap || data.token !== swap.token) return;
    const [c] = data.chunks, now = clock;
    if (swap.mine && !c.changed?.[swap.list.length - 1]) {
      // It could not be a wall (somebody would have been shut in): then another room.
      const { ch, entry } = swap, have = swap.list.slice(0, -1); swap = null;
      if (entry.k && chunks.get(keyOf(ch.cx, ch.cz)) === ch) start(ch, have, { ...entry, k: 0 }, now);
      return;
    }
    swap.data = data; swap.c = c; swap.meshes = []; swap.todo = data.meshes.slice(); data.meshes = null;
  }
  function cancel() { if (swap?.meshes) discard(swap.meshes); swap = null; }
  function inside(c, ids, x, z, m) { return ids.some((id) => c.rooms[id] && away(c, c.rooms[id], x, z) < m); }

  function tend(now, me, camera, bodies, others) {
    const s = swap;
    if (chunks.get(s.key) !== s.ch || busy(s.key)) { cancel(); return; }
    if (!s.meshes) { if (now - s.at > 25e3) swap = null; return; }
    if (s.todo.length) { const [name, p] = s.todo.shift(); s.meshes.push([name, mesh(name, p)]); return; }
    if (!s.ready) { s.ready = now; s.holes = s.ids.flatMap((id) => [...holesOf(world.chunk(s.cx, s.cz), id), ...world.holes(s.c, id)]); }
    const old = world.chunk(s.cx, s.cz), late = now - s.ready;
    let wait = inside(old, s.ids, me.x, me.z, s.mine ? NEAR : .8);
    // Whoever only follows cannot put it off for ever: the zombies already walk by the new walls.
    if (!wait && (s.mine || late < 9e3)) wait = visible(s.holes, camera.position, camera);
    if (!wait && s.mine) {
      for (const b of bodies) if (b.alive && inside(old, s.ids, b.group.position.x, b.group.position.z, .7)) { wait = true; break; }
      if (!wait) for (const o of others) if (inside(old, s.ids, o.x, o.z, NEAR) || visible(s.holes, o, null)) { wait = true; break; }
    }
    if (wait) { if (s.mine && late > HOLD) cancel(); return; }
    swap = null; exchange(s);
    for (const id of s.ids) states.delete(s.key + ":" + id);
    list = []; at = 0; if (s.mine) { log.set(s.key, s.list); next = now + REST; }
  }
  /** Changes heard of but not made here: at once where nothing is built, or else like any other, out of sight. */
  function follow(now) {
    for (const [key, known] of log) {
      const [cx, cz] = key.split(",").map(Number), have = world.shiftsOf(cx, cz).length; let m = 0; while (known[m]) m++;
      if (m <= have || busy(key)) continue;
      const ch = chunks.get(key), all = known.slice(0, m);
      if (!ch) { world.setShifts(cx, cz, all); continue; }
      send({ ch, list: all, ids: [...new Set(all.slice(have).map((q) => q.id))], mine: false }, now); return;
    }
  }

  let turn = 0;
  return {
    begin(now) { cancel(); log.clear(); states.clear(); list = []; at = 0; openings = new WeakMap(); clock = now; next = now + FIRST; told = 0; },
    /** Each frame. `me`: the player { x, z }; `bodies`: enemies; `others`: other players' eyes; `lead`: is this the one who decides? */
    watch(now, me, camera, bodies, others, lead) {
      tick++; clock = now;
      if (swap) { tend(now, me, camera, bodies, others); return; }
      if (told && tick % 8 === 0) { told = 0; follow(now); if (swap) { told = 1; return; } for (const [key, known] of log) if (known.length > world.shiftsOf(...key.split(",").map(Number)).length) told = 1; }
      if (lead && tick & 1) look(now, me, camera);
    },
    arrive, cancel,
    /** A change the host has made: the `order`th in chunk (cx, cz). */
    hear(cx, cz, order, entry) {
      const key = keyOf(cx, cz); let known = log.get(key); if (!known) log.set(key, known = []);
      if (order >= MOST || known[order]) return;
      known[order] = entry; told = 1;
    },
    /** The next few changes to tell the others about: they go round and round, so whoever joins late hears them all. */
    tell(count) {
      const all = []; for (const [key, known] of log) known.forEach((e, order) => { const [cx, cz] = key.split(","); all.push({ cx: +cx, cz: +cz, order, ...e }); });
      if (!all.length) return all;
      const out = []; for (let q = 0; q < Math.min(count, all.length); q++) out.push(all[(turn + q) % all.length]);
      turn = (turn + out.length) % all.length; return out;
    },
    /** Debug: have the next room that goes out of sight change. */
    hurry() { next = 0; },
    get log() { return log; }, get swap() { return swap; },
  };
}
