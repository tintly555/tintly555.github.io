/**
 * The moving parts of the Zombie Arena maze: gates that slide into the wall, blocks and lifting tables that come up out
 * of the floor, moving walkways, the fan that carries you up, and the lamps that come on where something moves.
 *
 * Where they are and how they run is decided with the rest of the room: they are props with a `live` part (maze-rooms.js),
 * which the builder and the collision lists leave out. How far each has got is a function of the wall clock and nothing
 * else, so every player in one maze sees the same. The one thing that is each player's own is a gate that waits for a
 * body standing in it.
 */
import { propParts } from "./maze-props.js?v=20261224-concrete-v1";

const REACH = 70, LIT_FOR = 3200, STRIKE = 130;
/** How much a block stands proud of the floor when it is down, so that their faces do not flash. */
const PROUD = .024;
const smooth = (k) => k * k * (3 - 2 * k);

/**
 * `piece(p)`: the geometry of one prop at the origin; `mesh(geometry)`: a mesh for it, as the maze's furniture is drawn;
 * `power(code, p)`, `codeAt(x, z)`: the light circuits; `sound(kind, x, y, z, volume)`.
 */
export function createMazeLive(THREE, { scene, world, piece, mesh, power, codeAt, sound }) {
  const { CELL, SENSORS } = world, list = [], shapes = new Map();
  let last = 0, humAt = 0;

  // ── Coming and going with their chunks ───────────────────────────────────────────────
  function shape(p) {
    const key = p.kind + "|" + (p.v || 0) + "|" + p.len + "|" + p.high; let g = shapes.get(key);
    if (!g) shapes.set(key, g = piece(p));
    return g;
  }
  /** The moving parts of a chunk that has just been built, or of some of its rooms (`ids`). */
  function add(c, ids) {
    const pairs = new Map();
    for (const p of c.props) {
      if (!p.live) continue;
      const home = c.room[p.cell]; if (ids && !ids.includes(home)) continue;
      const m = { ...p.live, kind: p.kind, home, chunk: c.cx + "," + c.cz, x: p.x, y: p.y, z: p.z, yaw: p.yaw || 0, len: p.len || 0, round: 2, mesh: mesh(shape(p)), box: null, rays: null, top: -1e9, was: -1e9, going: 0 };
      m.dx = Math.cos(m.yaw); m.dz = -Math.sin(m.yaw);   // its own x, in the world
      m.mesh.position.set(p.x, p.y, p.z); m.mesh.rotation.y = m.yaw; m.mesh.updateMatrix(); scene.add(m.mesh);
      if (m.how === "rise") {
        m.box = new THREE.Box3(new THREE.Vector3(p.x - p.len / 2, p.y - .4, p.z - p.len / 2), new THREE.Vector3(p.x + p.len / 2, p.y, p.z + p.len / 2)); m.box.mesh = m.mesh;
        m.rays = [m.box]; m.round = p.len * .72; m.span = m.times.reduce((a, b) => a + b, 0);
      } else if (m.how === "gate") {
        const along = Math.abs(m.dx) > .5;
        m.half = along ? [p.len / 2, .035] : [.035, p.len / 2]; m.high = p.high; m.box = new THREE.Box3(); m.box.mesh = m.mesh; m.round = 1.8;
        // Bullets and looks go between the bars; bodies do not.
        m.bars = propParts(p).map((q) => (along ? [q.x, q.y, q.w / 2, q.h / 2, q.d / 2] : [q.x, q.y, q.d / 2, q.h / 2, q.w / 2])); m.rays = m.bars.map(() => { const b = new THREE.Box3(); b.mesh = m.mesh; return b; });
        const key = p.cell; if (!pairs.has(key)) pairs.set(key, { open: open(m, Date.now()) ? 1 : 0, at: 0 }); m.pair = pairs.get(key);
      } else if (m.how === "belt") { m.round = p.len / 2; m.pitch = p.len / Math.round(p.len / .4); const [ax, az] = [[1, 0], [-1, 0], [0, 1], [0, -1]][m.side]; m.vx = ax * m.speed; m.vz = az * m.speed; m.way = ax * m.dx + az * m.dz > 0 ? 1 : -1; }
      list.push(m); pose(m, Date.now(), 0);
      m.was = m.top;
    }
  }
  function away(m) { scene.remove(m.mesh); }   // its shape is shared with the others of its kind
  function drop(cx, cz) { const key = cx + "," + cz; for (let k = list.length - 1; k >= 0; k--) if (list[k].chunk === key) { away(list[k]); list.splice(k, 1); } }
  /** Some rooms of a chunk have become others. */
  function swap(c, ids) { const key = c.cx + "," + c.cz; for (let k = list.length - 1; k >= 0; k--) { const m = list[k]; if (m.chunk === key && ids.includes(m.home)) { away(m); list.splice(k, 1); } } add(c, ids); }

  // ── Where each is now ────────────────────────────────────────────────────────────────
  /** Is this gate's time to be open? */
  const open = (m, now) => (((now / 1000 + m.at) % m.period) + m.period) % m.period < m.open;
  /** How far up a block is, 0 to 1: down for a while, up, up for a while, down. */
  function lift(m, now) {
    const [down, up, stay, sink] = m.times; let t = (now / 1000 + m.at) % m.span;
    if (t < down) return 0; t -= down; if (t < up) return smooth(t / up); t -= up; if (t < stay) return 1;
    return 1 - smooth((t - stay) / sink);
  }
  function pose(m, now, dt) {
    if (m.how === "rise") {
      const k = lift(m, now); m.was = m.top; m.top = m.y + PROUD + (m.rise - PROUD) * k; m.box.max.y = m.top; m.mesh.position.y = m.top;
      const going = k > 0 && k < 1 ? 1 : 0;
      if (going !== m.going && dt) sound(going ? "machineRun" : "machineStop", m.x, m.top, m.z, m.kind === "hoist" ? 1 : .7);
      m.going = going;
    } else if (m.how === "gate") {
      const at = m.m * (m.wide / 4 + smooth(m.pair.open) * (m.wide / 2 - .03)), x = m.x + m.dx * at, z = m.z + m.dz * at, [hx, hz] = m.half;
      m.mesh.position.set(x, m.y, z); m.box.min.set(x - hx, m.y, z - hz); m.box.max.set(x + hx, m.y + m.high, z + hz);
      m.bars.forEach(([u, y, a, h, b], k) => { const r = m.rays[k], cx = x + m.dx * u, cz = z + m.dz * u; r.min.set(cx - a, m.y + y - h, cz - b); r.max.set(cx + a, m.y + y + h, cz + b); });
    } else if (m.how === "belt") {
      const by = ((now / 1000 * m.speed) % m.pitch - m.pitch / 2) * m.way; m.mesh.position.set(m.x + m.dx * by, m.y, m.z + m.dz * by);
    } else if (m.how === "fan") m.mesh.rotation.y = (now / 1000 * 11) % (Math.PI * 2);
    m.mesh.updateMatrix();
  }
  /** Is somebody standing in the way of a gate? */
  function inWay(m, bodies) {
    const long = m.wide / 2 + .3;
    return bodies.some((b) => { const x = b.x - m.x, z = b.z - m.z; return Math.abs(x * m.dx + z * m.dz) < long && Math.abs(x * m.dz - z * m.dx) < .44 && b.y < m.y + m.high && b.y > m.y - 1.6; });
  }
  /** Bring everything to `now` (ms of the wall clock). `bodies`: feet of everybody about, { x, y, z }; `eye`: who is looking. */
  function update(now, eye, bodies) {
    if (now === last) return;
    const dt = Math.min(.1, Math.max(0, (now - last) / 1000)); last = now;
    for (const m of list) {
      if (Math.abs(m.x - eye.x) > REACH || Math.abs(m.z - eye.z) > REACH) continue;
      if (m.how === "gate" && m.m > 0) {
        const q = m.pair, want = open(m, now) || q.open > 0 && inWay(m, bodies) ? 1 : 0, before = q.open;
        q.open = want ? Math.min(1, q.open + dt / .55) : Math.max(0, q.open - dt / .7);
        if (dt && (before === 0 && q.open > 0 || before === 1 && q.open < 1)) sound("gateMove", m.x, m.y + 1.2, m.z, .8);
        if (before > 0 && q.open === 0) sound("gateShut", m.x, m.y + 1.2, m.z, 1);
      }
      pose(m, now, dt);
      m.mesh.castShadow = Math.hypot(m.x - eye.x, m.z - eye.z) < 30;   // the torch's
    }
    // The leaf that is worked first moves the pair: bring the other to the same place.
    for (const m of list) if (m.how === "gate" && m.m < 0) pose(m, now, 0);
    hum(now, eye);
  }
  /** The nearest thing that runs all the time is heard running: short takes that fade into one another. */
  function hum(now, eye) {
    if (now < humAt && humAt - now < 5000) return;
    let best = null, near = 15;
    for (const m of list) if (m.how === "fan" || m.how === "belt") { const d = Math.hypot(m.x - eye.x, m.y - eye.y, m.z - eye.z) - m.round; if (d < near) { near = d; best = m; } }
    humAt = now + (best ? 1700 : 400); if (!best) return;
    // A walkway is as long as it is: it sounds from the part of it you are beside.
    const u = best.how === "belt" ? Math.max(-best.half, Math.min(best.half, (eye.x - best.x) * best.dx + (eye.z - best.z) * best.dz)) : 0;
    sound(best.how === "fan" ? "fanRun" : "beltRun", best.x + best.dx * u, best.y + .1, best.z + best.dz * u, best.how === "fan" ? 1 : .7);
  }

  // ── What bodies feel ─────────────────────────────────────────────────────────────────
  const over = (m, x, z, by) => x > m.box.min.x - by && x < m.box.max.x + by && z > m.box.min.z - by && z < m.box.max.z + by;
  const by = { dx: 0, dy: 0, dz: 0 };
  /** How a body with its feet at (x, y, z) is moved by what has moved since the last frame, or null. */
  function carry(x, y, z, grounded, r = .34) {
    for (const m of list) {
      if (m.how !== "rise" || !over(m, x, z, r)) continue;
      by.dx = by.dy = by.dz = 0;
      // On top, or caught inside after a long frame.
      if (over(m, x, z, .17) && (grounded && Math.abs(y - m.was) < .12 || over(m, x, z, 0) && y < m.top - .3 && y > m.y - .5)) { by.dy = m.top - y; return Math.abs(by.dy) > 1e-5 ? by : null; }
      if (y > m.top - .3 || y < m.y - 1.7) continue;
      // Beside it as it comes up: out of its way.
      const qx = Math.max(m.box.min.x, Math.min(x, m.box.max.x)), qz = Math.max(m.box.min.z, Math.min(z, m.box.max.z)), d = Math.hypot(x - qx, z - qz); if (d < 1e-4 || d >= r) continue;
      by.dx = (x - qx) / d * (r - d + .002); by.dz = (z - qz) / d * (r - d + .002); return by;
    }
    return null;
  }
  const push = { x: 0, z: 0, climb: 0 };
  /** What the ground does to a body with its feet at (x, y, z): { x, z } metres a second along a walkway, `climb` over a fan. */
  function terrain(x, y, z) {
    for (const m of list) {
      if (m.how === "belt") {
        const dx = x - m.x, dz = z - m.z; if (Math.abs(dx * m.dx + dz * m.dz) > m.half || Math.abs(dx * m.dz - dz * m.dx) > 1.24 || y < m.y - .2 || y > m.y + .14) continue;
        push.x = m.vx; push.z = m.vz; push.climb = 0; return push;
      }
      if (m.how === "fan" && Math.abs(x - m.x) < m.half && Math.abs(z - m.z) < m.half && y > m.y - .2 && y < m.to + 2.5) {
        // It holds you a little over the gallery, never quite still.
        push.x = push.z = 0; push.climb = Math.max(-3, Math.min(4.6, (m.to + Math.sin(last / 620) * .1 - y) * 2.2)) || .01; return push;
      }
    }
    return null;
  }
  /** Would a body walking straight on at (x, z), going (dx, dz), be somewhere it had better go round? */
  function detour(x, z, dx, dz) {
    for (const m of list) {
      const ax = x - m.x, az = z - m.z;
      if (m.how === "fan" && Math.abs(ax) < 1.5 && Math.abs(az) < 1.5) return true;
      if (m.how === "belt" && dx * m.vx + dz * m.vz < 0 && Math.abs(ax * m.dx + az * m.dz) < m.half && Math.abs(ax * m.dz - az * m.dx) < 1.24) return true;
    }
    return false;
  }
  /** The dead: carried along by walkways (`walk` moves one as far as walls allow), and out of the way of rising blocks. */
  function herd(dt, enemies, walk) {
    if (!list.length) return;
    for (const e of enemies) {
      if (!e.alive || !e.group.visible) continue;
      const p = e.group.position, y = e.baseY || 0, t = terrain(p.x, y, p.z); if (t && !t.climb) walk(p, y, t.x * dt, t.z * dt);
      const q = carry(p.x, y, p.z, false, .32); if (q && !q.dy) { p.x += q.dx; p.z += q.dz; }
    }
  }

  // ── Lamps that see you ───────────────────────────────────────────────────────────────
  const seen = new Float64Array(16), struck = new Float64Array(16);
  /** Every sensor's circuit is on while something moves in its part of a room, and for a few seconds after. */
  function sense(now, bodies) {
    for (const b of bodies) {
      const k = codeAt(b.x, b.z) - SENSORS; if (k < 0) continue;
      if (now - seen[k] > LIT_FOR) { struck[k] = now; sound("lampOn", b.x, b.y + 2.4, b.z, .8); }
      seen[k] = now;
    }
    for (let k = 0; k < 16; k++) {
      const on = now - seen[k] < LIT_FOR, t = now - struck[k];
      power(SENSORS + k, on && !(t > 45 && t < STRIKE) ? 1 : 0);   // a tube strikes once before it holds
    }
  }

  return {
    list, add, drop, swap, update, carry, terrain, detour, herd, sense,
    /** For maze-world.js: solid boxes near a point, and the top of what a point is over. */
    each(x, z, cb) { for (const m of list) if (m.box && Math.abs(m.x - x) < 5 && Math.abs(m.z - z) < 5) cb(m.box); },
    top(x, z) { let y = -Infinity; for (const m of list) if (m.how === "rise" && over(m, x, z, .03)) y = Math.max(y, m.top); return y; },   // no slot between a table and its gallery
    clear() { for (const m of list) away(m); list.length = 0; for (const g of shapes.values()) g.dispose(); shapes.clear(); seen.fill(0); struck.fill(0); last = 0; },
  };
}
