/**
 * Places in the Zombie Arena maze that used to be full of people: a water park, an airport, a hospital, a ball park under
 * a roof, the endless stairs of a queue for a ride, a play centre, a supermarket, a dead shopping centre, a field of
 * flowers under an office ceiling. `PLACES` are several chunks across and join the others in maze-wilds.js (same rules:
 * the outermost ring stays at height 0 and free); `ROOMS` are room kinds and join those in maze-rooms.js.
 *
 * What they have in common: a real place, laid out as it would be, with nobody in it; loud colours under dull light; part
 * of it dark; and black openings (`holes`) where nobody can get to, big enough for something to come out of.
 */
import { addDrum } from "./maze-forms.js?v=20261224-concrete-v1";
import { LOOKS, SKIN as S, spread } from "./maze-skins.js?v=20261224-concrete-v1";
import { mouthsOf } from "./maze-things.js?v=20261224-concrete-v1";

const N = 15, CELL = 52 / N, U = .3, HW = .21, DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]], OPP = [1, 0, 3, 2], INWARD = [-Math.PI / 2, Math.PI / 2, Math.PI, 0];
const dice = (seed, a, b, k = 0) => { let h = Math.imul(a + 71, 374761393) ^ Math.imul(b + 137, 668265263) ^ Math.imul(seed ^ k * 7919, 1274126177); h = Math.imul(h ^ h >>> 13, 1103515245); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const frame = (room) => { const turned = room.w > room.h, L = turned ? room.w : room.h, W = turned ? room.h : room.w; return { L, W, turned, a: (i) => (turned ? i % N - room.x : ((i / N) | 0) - room.y), b: (i) => (turned ? ((i / N) | 0) - room.y : i % N - room.x), cell: (a, b) => (turned ? (room.y + b) * N + room.x + a : (room.y + a) * N + room.x + b), fore: turned ? 0 : 2, back: turned ? 1 : 3 }; };
function stairs(g, i, side, rise, steps = Math.max(2, Math.round(rise * U / .178))) { g.rise[i] = rise; g.dir[i] = side; g.steps[i] = steps; g.claim[i] = 1; }
const block = (g, list, units) => { for (const i of list) { g.rel[i] = units; g.shut[i] = 1; g.busy[i] = 1; } };
const wear = (g, i, look) => { (g.looks ||= new Array(N * N).fill(null))[i] = look; };
const hits = (d, b) => d.boxes.some((o) => b[0] < o[3] && b[3] > o[0] && b[2] < o[5] && b[5] > o[2] && b[1] < o[4] && b[4] > o[1]);

/** Put a large piece exactly here, over floors of any height, if it fits; bodies go round its low parts, and it stays out if they could not. `skip`: how near its origin it may touch a wall. */
export function big(d, kind, cell, x, y, z, yaw, o = {}, skip = 0) {
  const { g, a, room } = d, p = { v: 0, ...o, kind, x, y, z, yaw, cell }, list = a.boxes(p), low = [];
  if (g.props.length > 420 || !list.length) return null;
  for (const b of list) {
    if (b[0] < g.ox || b[2] < g.oz || b[3] > g.ox + 52 || b[5] > g.oz + 52) return null;
    const by = skip && Math.hypot((b[0] + b[3]) / 2 - x, (b[2] + b[5]) / 2 - z) < skip; let floor = -1e9;
    for (let q = Math.floor((b[2] - g.oz - HW) / CELL); q <= Math.floor((b[5] - g.oz + HW) / CELL); q++) for (let w = Math.floor((b[0] - g.ox - HW) / CELL); w <= Math.floor((b[3] - g.ox + HW) / CELL); w++) {
      const i = q * N + w; if (g.room[i] !== room.id) return null; if (g.shut[i]) { if (!by && b[1] < g.level[i] * U) return null; continue; }
      if (b[4] > g.ceil[i] - .05 || g.pit[i] || g.dir[i] >= 0 && b[1] < (g.level[i] + g.rise[i]) * U + 2) return null;
      floor = Math.max(floor, g.level[i] * U);
      const cx = g.ox + w * CELL, cz = g.oz + q * CELL;
      if (!by) for (let s = 0; s < 4; s++) { const e = g.edge(i, s); if ((e ? e.wall && (e.top ?? 99) > b[1] : true) && (s === 0 ? b[3] > cx + CELL - HW : s === 1 ? b[0] < cx + HW : s === 2 ? b[5] > cz + CELL - HW : b[2] < cz + HW)) return null; }
      for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) if (w + u < N && q + v < N && g.columns[(q + v) * N + w + u] && Math.abs(cx + u * CELL - (b[0] + b[3]) / 2) < (b[3] - b[0]) / 2 + .5 && Math.abs(cz + v * CELL - (b[2] + b[5]) / 2) < (b[5] - b[2]) / 2 + .5) return null;
    }
    if (!by && hits(d, b)) return null;
    if (b[1] < floor + 1.95 && b[4] > floor + .33) low.push(b);
  }
  if (low.length && !a.shape(room, () => { (room.forms ||= []).push({ t: "block", b: low }); })) return null;
  for (const b of list) d.boxes.push(b);
  g.props.push(p); return p;
}

/**
 * Black openings in the walls, up where nobody can get to: up to `n` of them. On walls of the room and on the solid
 * blocks in it. `kinds`: which frames (maze-things.js: 0 tiled, 1 tube, 2 barred, 3 padded).
 */
export function holes(d, n, kinds = [0, 2], { wide = 1, colour = -1 } = {}) {
  const { g, a, room, r } = d, spots = []; let made = 0;
  for (const i of room.cells) {
    if (g.shut[i] || g.pit[i] || g.dir[i] >= 0) continue;
    for (let s = 0; s < 4; s++) { const j = g.next(i, s); if (a.solid(i, s)) spots.push([i, s, g.ceil[i]]); else if (j >= 0 && g.shut[j] && !g.edge(i, s).wall) spots.push([i, s, Math.min(g.ceil[i], g.level[j] * U)]); }
  }
  for (const [i, s, top] of r.shuffle(spots)) {
    if (made >= n) break;
    // Out of reach from the highest floor near by, and not across a gallery.
    let floor = -1e9; for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) { const j = i + y * N + x, w = i % N + x; if (w >= 0 && w < N && j >= 0 && j < N * N && g.room[j] === room.id && !g.shut[j]) floor = Math.max(floor, (g.level[j] + g.rise[j]) * U, g.deck[j] > -900 ? g.deck[j] * U : -1e9); }
    const k = r.pick(kinds), tall = top - floor - 2.5; if (tall < 1.15) continue;
    const h = Math.min(tall - .5, r.pick([1, 1.4, 1.9, 2.4]) * wide), w = k === 1 ? Math.min(h, 2) : Math.min(2.7, r.pick([1, 1.3, 1.8, 2.5]) * wide); if (h < .6) continue;
    const y = floor + 2.75 + h / 2 + r() * Math.max(0, tall - h - .5) * .7, [x, z] = d.at(i, s, CELL / 2, .004), v = k + 4 * (colour >= 0 ? colour : r.int(0, 7)), p = { kind: "mouth", x, y, z, yaw: INWARD[s], v, len: k === 1 ? h : w, high: h, cell: i }, list = a.boxes(p);
    if (room.roof && Math.min(...[-1, 1].map((q) => a.roof(i, x + (s < 2 ? 0 : q * w / 2), z + (s < 2 ? q * w / 2 : 0)))) < y + h / 2 + .4) continue;
    if (room.forms && a.covered(room, x, z, w / 2 + .3, s < 2) || list.some((b) => hits(d, b))) continue;
    for (const b of list) d.boxes.push(b); d.boxes.push([x - (s < 2 ? .4 : w / 2), y - h / 2, z - (s < 2 ? w / 2 : .4), x + (s < 2 ? .4 : w / 2), y + h / 2, z + (s < 2 ? w / 2 : .4)]);
    g.props.push(p); made++;
  }
  return made;
}
/** Tube slides that come out of a solid block (or a wall) and end just over the water. */
function slides(d, n, high, under, tries = 26, shapes = [0, 1, 2, 3, 4, 5, 6, 7]) {
  const { g, a, room, r } = d, faces = []; let made = 0;
  for (const i of room.cells) if (!g.shut[i]) for (let s = 0; s < 4; s++) { const j = g.next(i, s); if (j >= 0 ? g.shut[j] && g.level[j] * U > high + 1.2 : room.wild ? false : a.solid(i, s)) faces.push([i, s]); }
  for (let t = 0; t < tries && made < n && faces.length; t++) {
    const [i, s] = r.pick(faces), [x, z] = d.at(i, s, CELL / 2, .004);
    const base = room.wild ? 0 : room.base * U; if (g.ceil[i] < base + high + 1) continue;
    if (big(d, "tubeslide", i, x, base, z, INWARD[s], { v: r.pick(shapes) + 8 * r.int(0, 7) + 64 * r.int(0, 2), high, len: under }, 1.75)) made++;
  }
  return made;
}
/** Handrails wherever a floor, a landing or a flight looks down on a drop. */
export function railings(d, colour = 0) {
  const { g, room, a } = d;
  for (const i of room.cells) if (!g.shut[i]) for (let s = 0; s < 4; s++) {
    const j = g.next(i, s), mine = g.dir[i]; if (j < 0 || g.room[j] !== room.id || g.shut[j] || g.edge(i, s).wall || mine >= 0 && (s === mine || s === OPP[mine])) continue;
    const theirs = g.dir[j], joined = theirs === s ? g.level[j] === g.level[i] : theirs >= 0 && theirs === OPP[s] ? g.level[j] + g.rise[j] === g.level[i] : false;
    if (joined || g.level[j] + (theirs >= 0 ? g.rise[j] : 0) > g.level[i] - (mine >= 0 ? -1 : 2)) continue;
    const [dx, dz] = DIRS[s], yaw = mine >= 0 ? [0, Math.PI, -Math.PI / 2, Math.PI / 2][mine] : s < 2 ? Math.PI / 2 : 0;
    if (room.noRail?.has(i * 4 + s)) continue;
    a.prop("banister", a.x(i) + dx * (CELL / 2 - .07), g.level[i] * U, a.z(i) + dz * (CELL / 2 - .07), yaw, { len: CELL - .02, high: mine >= 0 ? g.rise[i] * U : 0, cell: i, v: colour });
  }
}
/** A moving walkway over these cells, in the order it runs. */
function walkway(d, cells, side) {
  const { a, room, r } = d; if (cells.length < 3 || cells.some((i) => !d.clear(i)) || !a.belt(room, cells, side)) return false;
  const len = cells.length * CELL, m = cells[0], q = cells[cells.length - 1], x = (a.x(m) + a.x(q)) / 2, z = (a.z(m) + a.z(q)) / 2, y = a.floorAt(m), along = side < 2, yaw = along ? 0 : Math.PI / 2, v = r.int(0, 3), hx = along ? len / 2 : 1.5, hz = along ? 1.5 : len / 2;
  d.boxes.push([x - hx, y - .1, z - hz, x + hx, y + 2.2, z + hz]);
  d.raw("walkway", x, y, z, yaw, { len, v, cell: m }); d.raw("treads", x, y, z, yaw, { len: len - .68, v, cell: m, live: { how: "belt", side, cells, speed: 4.2, half: len / 2 - .5 } });
  return true;
}
/** Hung from the ceiling over a cell, its middle `up` metres above the floor. */
function sign(d, kind, i, up, yaw, v, half) { const { a, g } = d, y = a.floorAt(i) + up, len = Math.round((g.ceil[i] - y - half) * 10) / 10; if (len < .1 || g.shut[i]) return; const p = { kind, x: a.x(i), y, z: a.z(i), yaw, v, len, cell: i }, list = a.boxes(p); if (list.some((b) => hits(d, b))) return; for (const b of list) d.boxes.push(b); g.props.push(p); }

// ── Several chunks across ───────────────────────────────────────────────────────────────
// plan(g, room, r, T, S) and dress(d, T, o): `T.x(i)`, `T.y(i)`: cells from the region's corner. `o.lit(step, kind, opts)`: lamps, except where it has gone dark.
export const PLACES = {
  waterpark: {
    size: [[2, 1], [2, 2], [1, 2]], look: "aqua", haze: 0xa7c9c4, odds: 2,
    plan(g, room, r, T, S0) {
      room.tall = 12.6; if (dice(S0, 1, 1, 3) < .4) room.look = LOOKS.aquanight;
      const px = T.x(0) / N, py = T.y(0) / N, round = dice(S0, px, py, 5) < .55, rx = round ? 6 : 5.5, ry = 5 + dice(S0, px, py, 6);
      for (const i of room.cells) {
        const x = i % N - 7, y = ((i / N) | 0) - 7, q = round ? Math.floor((1 - Math.hypot(x / rx, y / ry)) * Math.min(rx, ry)) : Math.min(5 - Math.abs(x), 5 - Math.abs(y));
        if (q >= 0) g.rel[i] = -1 - Math.min(3, q);
      }
      // The block the slides come out of.
      const tx = 6 + (dice(S0, px, py, 7) < .5 ? 0 : 1), ty = 6 + (dice(S0, px, py, 8) < .5 ? 0 : 1); block(g, [ty * N + tx, ty * N + tx + 1, (ty + 1) * N + tx, (ty + 1) * N + tx + 1], 30);
      for (const [x, y] of [[1, 1], [14, 1], [1, 14], [14, 14]]) g.columns[y * N + x] = .42;
    },
    dress(d, T, o) {
      const { g, a, room, r } = d, wet = room.cells.filter((i) => g.rel[i] < 0 && !g.shut[i]); a.water(wet, -.09, 0x2f8f98, .34);
      slides(d, r.int(2, 4), r.pick([5.4, 6.2, 7]), 1.25);
      holes(d, 2, [1], { wide: 1 }); holes(d, 4, [0, 0, 2], { wide: 1.2, colour: 0 });
      for (let k = 0; k < 4; k++) { const i = r.pick(wet); if (g.rel[i] === -4) big(d, "hump", i, a.x(i, 0), g.level[i] * U, a.z(i, 0), 0, { v: r.int(0, 7) }); }
      for (const q of [3, 11]) { const i = q * N + 7; if (g.rel[i] < -1 && r.chance(.7)) a.prop("lane", a.x(i, .5), -.08, a.z(i, 0), 0, { v: r.int(0, 6), len: 13.8, cell: i }); }
      // Rails where the first step goes down into the water.
      let rails = 5; for (const i of r.shuffle(wet.slice())) if (g.rel[i] === -1 && rails > 0) for (let s = 0; s < 4; s++) { const j = g.next(i, s); if (j >= 0 && g.level[j] === 0 && rails > 0) { const [dx, dz] = DIRS[s], x = a.x(i) + dx * CELL / 2 + (dz ? 1.3 : 0), z = a.z(i) + dz * CELL / 2 + (dx ? 1.3 : 0); if (big(d, "poolrail", j, x + dx * .1, 0, z + dz * .1, INWARD[s])) rails--; break; } }
      d.only = (i) => g.level[i] === 0; d.landmark("toadstool", { high: 3.6, v: r.int(0, 2) }); d.landmark("guard"); d.scatter(["palm"], 4); d.scatter(["lounger"], 9, { sameWay: 1 }); d.scatter(["beachball", "swimring", "wetsign", "swimring", "bucket"], 7); d.wallLine("bench", 3); d.walls("notice", 2, { v: 0, up: 1.7 }); d.only = null;
      for (let k = 0; k < 4; k++) { const i = r.pick(wet); if (g.rel[i] < -1) d.raw("swimring", a.x(i, r()), -.12, a.z(i, r()), r() * 6, { v: r.int(0, 7), cell: i }); }
      o.lit(4, "area"); o.lit(3, "roof", { flick: .1 });
    },
  },
  queue: {
    size: [[2, 1], [1, 2], [2, 2], [1, 1]], look: "queue", haze: 0x15181a, odds: 2,
    plan(g, room, r, T, S0) {
      const way = Math.floor(dice(S0, T.x(0), T.y(0), 4) * 8), LANES = 4, RISE = 4, at = (a, b) => { const x = way & 1 ? 14 - a : a, y = way & 2 ? 14 - b : b; return way & 4 ? x * N + y : y * N + x; }, side = (p, q) => (q === p + 1 ? 0 : q === p - 1 ? 1 : q === p + N ? 2 : 3);
      let level = 0; room.queue = { at, side };
      for (let k = 0; k < LANES; k++) {
        const b = 3 + k, up = k % 2 === 0;
        for (let q = 0; q <= 10; q++) {
          const a = up ? 2 + q : 12 - q, i = at(a, b), next = at(up ? a + 1 : a - 1, b), climb = q === 2 || q === 3 || q === 6 || q === 7 || q === 8;
          g.rel[i] = level; if (climb) { stairs(g, i, side(i, next), RISE); level += RISE; } else g.claim[i] = 2;
        }
      }
      // The first cells of a lane lie level with the last ones of the lane before; the station lies along the top.
      room.top = level; for (let q = 2; q <= 12; q++) for (const b of [7, 8, 9]) { g.rel[at(q, b)] = level; g.claim[at(q, b)] = 2; wear(g, at(q, b), LOOKS.station); }
      block(g, [at(12, 9), at(12, 8)], level + 17); wear(g, at(12, 9), LOOKS.station); wear(g, at(12, 8), LOOKS.station);
      room.tall = level * U + 7.5;
    },
    dress(d, T, o) {
      const { g, a, room, r } = d, { at, side } = room.queue, y = room.top * U, v = r.int(0, 5);
      // The track lies along the far edge and goes into the dark; the other way it stops in mid-air.
      const edge = at(2, 9), last = at(11, 9), along = side(at(5, 9), at(6, 9)), s = side(at(11, 9), at(12, 9)), dx = DIRS[along][0], dz = DIRS[along][1], out = side(at(5, 9), at(5, 10)), mx = (a.x(edge) + a.x(last)) / 2 - dx * 1.6, mz = (a.z(edge) + a.z(last)) / 2 - dz * 1.6, yaw = [0, Math.PI, -Math.PI / 2, Math.PI / 2][along];
      room.noRail = new Set([edge * 4 + OPP[along]]); railings(d);
      const [tx, tz] = d.at(last, s, CELL / 2, .004);
      d.raw("tunnel", tx, y, tz, INWARD[s], { v, cell: last }); d.boxes.push([tx - 2.4, y, tz - 2.4, tx + 2.4, y + 4.4, tz + 2.4]);
      const span = 10 * CELL + 3.1; big(d, "track", edge, mx, y, mz, yaw, { v, len: Math.round((span - .9) * 10) / 10 }, 99);
      if (r.chance(.75)) { const i = at(r.int(5, 8), 9); big(d, "train", i, a.x(i), y, a.z(i), yaw, { v }, 99); }
      // On the way up: how long it will be from here.
      for (const [q, b] of [[2, 4], [12, 3], [12, 5], [2, 6]]) { const i = at(q, b); d.put("waitsign", i, a.x(i, .16), a.z(i, .16), r.int(0, 3) * Math.PI / 2, { v: r.int(0, 1) }); if (r.chance(.4)) d.corner("bin", i); }
      const foot = at(1, 3); big(d, "ridegate", foot, a.x(foot), 0, a.z(foot), yaw + Math.PI / 2, { v });
      d.only = (i) => g.level[i] === 0 && g.dir[i] < 0; for (let k = 0; k < 7; k++) d.atVertex("barrier", { len: 1.7, v: 1 }); d.scatter(["bin", "bench", "vending", "waitsign", "turnstile", "balloon", "bin", "wetsign"], 12); d.landmark("kiosk"); if (r.chance(.4)) d.landmark("carousel"); d.only = (i) => g.level[i] === room.top && !g.shut[i]; d.scatter(["bench", "bin", "bear"], 2); d.only = null;
      holes(d, 3, [0, 2], { wide: 1.3 });
      for (const q of [[3, 3], [9, 3], [9, 4], [3, 4], [9, 5], [3, 5], [9, 6], [3, 6], [4, 8], [8, 8], [10, 8]]) d.lamp("roof", at(...q), { drop: 1 }); o.lit(4, "roof", { drop: 1 });
    },
  },
  terminal: {
    size: [[2, 1], [3, 1], [1, 2], [2, 2]], look: "concourse", haze: 0x24262a, odds: 2,
    plan(g, room, r, T, S0) {
      room.tall = 6.4; const turn = T.H > T.W, both = dice(S0, 2, 2, 3) < .5; room.turn = turn;
      for (const i of room.cells) { const y = turn ? T.x(i) : T.y(i), H = turn ? T.W : T.H, x = turn ? T.y(i) : T.x(i); if (y === 0 || both && y === H - 1) wear(g, i, LOOKS.apron); else if (y >= 2 && y <= 6 && x % 10 > 1 && x % 10 < 9) wear(g, i, LOOKS.lounge); }
    },
    dress(d, T, o) {
      const { g, a, room, r } = d, S0 = T.R.seed, turn = room.turn, X = (i) => (turn ? T.y(i) : T.x(i)), Y = (i) => (turn ? T.x(i) : T.y(i)), face = turn ? Math.PI / 2 : 0;
      a.shape(room, () => { for (const i of d.vertices()) if (X(i) % 6 === 1 && Y(i) % 7 === 1 && Math.min(i % N, (i / N) | 0) > 0) addDrum(g, room, a.x(i, 0), a.z(i, 0), 0, [[0, .46], [6.45, .46]]); });
      // A walkway down the middle, the same way in every chunk, and a check-in hall behind it.
      const line = room.cells.filter((i) => Y(i) % N === 8 && X(i) % N >= 4 && X(i) % N <= 10).sort((p, q) => X(p) - X(q)); const back = dice(S0, 3, 3, 6) < .5; walkway(d, back ? line.reverse() : line, turn ? (back ? 3 : 2) : back ? 1 : 0);
      for (const i of room.cells) {
        const x = X(i), y = Y(i), vx = a.x(i, 0), vz = a.z(i, 0); if (!(i % N) || !((i / N) | 0)) continue;
        if ((y === 3 || y === 5) && x % 10 > 2 && x % 10 < 9 && dice(S0, x, y, 7) < .9) for (const k of [0, 1]) big(d, "gateseats", i, vx + (turn ? (k ? -.44 : .44) : 0), 0, vz + (turn ? 0 : k ? -.44 : .44), face + (k ? Math.PI : 0), { len: 2.48, v: 1 });
        if (y % N === 11 && x % 2 === 0 && x % 15 > 2 && dice(S0, x, y, 8) < .9) d.put("checkin", i, vx, vz, face + Math.PI, { v: S0 % 3 });
        if (y % N === 10 && x % 2 === 0) d.put("barrier", i, vx, vz, face, { len: 1.8, v: 0 });
        if (y === 1 && x % 10 === 5) sign(d, "gatesign", i, 3, face, x / 10 | 0, .26); if (y % N === 9 && x % 10 === 4) sign(d, "depboard", i, 3.7, face, 0, .81);
      }
      for (let k = 0; k < 2; k++) d.landmark("baggage", { len: 6.6, v: r.int(0, 9) }); d.scatter(["suitcase"], r.pick([2, 3, 14])); d.scatter(["trolley"], 4, { v: 0 }); d.scatter(["bin", "vending", "plant", "wetsign", "bench"], 9); d.wallLine("vending", 2, { glow: .5 }); d.walls("clock", 2, { up: 3.2, v: 0 }); d.walls("exit", 2, { up: 2.6 });
      holes(d, 3, [2, 2, 0]); o.lit(3, "roof", { flick: .06 }); o.lit(5, "area", { flick: .1 });
    },
  },
  ballpark: {
    size: [[2, 2]], look: "ballpark", haze: 0xa9c6b0, odds: 2,
    plan(g, room, r, T) {
      room.tall = 18; const home = 6 * CELL; room.home = [T.rect.x0 + home, T.rect.z0 + home];
      room.look = { ...LOOKS.ballpark, floor: [S.diamond, 0x4f8a3c, 0x6fa04a, .5, .1], from: [...room.home, 1, 1] };
      // Stands along both foul lines: a tread is a row.
      for (const i of room.cells) for (const [p, q, up] of [[T.x(i), T.y(i), 3], [T.y(i), T.x(i), 1]]) {
        if (p < 6 || p > 26 || p === 14 || p === 15 || q < 1 || q > 3) continue;
        if (q === 1) { g.rel[i] = 12; g.claim[i] = 2; } else { g.rel[i] = q === 2 ? 6 : 0; stairs(g, i, up, 6, 6); } wear(g, i, LOOKS.bleachers);
      }
    },
    dress(d, T, o) {
      const { g, a, room, r } = d, [hx, hz] = room.home, cellOf = (x, z) => { const c = Math.floor((x - g.ox) / CELL), w = Math.floor((z - g.oz) / CELL); return c < 0 || w < 0 || c >= N || w >= N ? -1 : w * N + c; };
      const put = (kind, x, z, yaw, p, up = 0) => { const i = cellOf(x, z); return i < 0 ? null : big(d, kind, i, x, up, z, yaw, p); };
      railings(d);
      for (const [x, z, yaw] of [[hx + 2, hz - 6.4, 0], [hx - 6.4, hz + 2, Math.PI / 2]]) put("backstop", x, z, yaw, { len: 9, high: 6 });
      for (const [x, z, yaw] of [[hx + 13.8, hz - 4.6, 0], [hx - 4.6, hz + 13.8, Math.PI / 2]]) put("dugout", x, z, yaw, { len: 6 });
      put("dchair", hx + 13.04, hz + 12.2, Math.PI / 4, { v: 1 });   // somebody is still waiting on the mound
      const far = room.cells.filter((i) => T.x(i) === T.W - 1 && a.solid(i, 0) && Math.abs(T.y(i) - 14) > 3), deep = room.cells.filter((i) => T.y(i) === T.H - 1 && a.solid(i, 2));
      if (deep.includes(14 * N + 5) && T.x(0) > 0) { const [x, z] = d.at(14 * N + 5, 2, CELL / 2, .004); d.raw("scoreboard", x, 8.2, z, Math.PI, { cell: 14 * N + 5 }); d.boxes.push([x - 3.8, 6.4, z - .6, x + 3.8, 10, z + .3]); }
      if (far.length && T.y(0) > 0) { const i = far[far.length >> 1], [x, z] = d.at(i, 0, CELL / 2, .004); d.raw("mouth", x, 7.4, z, INWARD[0], { v: 0, len: 4.6, high: 4.2, cell: i }); d.boxes.push([x - .5, 4.6, z - 2.8, x + .5, 10, z + 2.8]); }
      holes(d, 2, [0, 2], { wide: 1.4 });
      d.only = (i) => g.level[i] === 0 && g.dir[i] < 0 && T.rim(i) < 5; d.scatter(["bin", "bench", "cone", "bear", "beachball", "vending"], 5); d.only = null; d.walls("exit", 1, { up: 2.6 }); o.lit(4, "roof", { drop: 1 }); o.lit(6, "area", { drop: 1 });
    },
  },
  hospital: {
    size: [[2, 1], [1, 2], [2, 2], [3, 1]], look: "infirmary", haze: 0x565f5c, odds: 2,
    plan(g, room) { room.tall = 3.35; },
    dress(d, T, o) {
      const { g, a, room, r } = d, S0 = T.R.seed;
      // The same ward again and again: five by four, a corridor along either end, a door to each.
      for (const i of room.cells) {
        const x = T.x(i), y = T.y(i), hall = y % 5 === 2; if (T.rim(i) < 1) continue;
        if (y % 5 === 1 || hall) a.partition(i, 2, { door: x % 5 === 4 ? "double" : null });
        if (x % 5 === 1 && !hall) a.partition(i, 0, dice(S0, x, y, 2) < .1 ? { door: "framed" } : {});
      }
      const bed = (i, s) => { const [x, z] = d.at(i, s, CELL * .5, 1.04); big(d, "hbed", i, x, 0, z, INWARD[s], { v: dice(S0, T.x(i), T.y(i), 3) * 12 | 0 }); };
      for (const i of room.cells) if (T.rim(i) > 0 && T.y(i) % 5 !== 2 && dice(S0, T.x(i), T.y(i), 4) < .86) { if (T.x(i) % 5 === 2) bed(i, 1); else if (T.x(i) % 5 === 1) bed(i, 0); }
      // Curtains between the beds.
      for (const i of room.cells) if (T.rim(i) > 1 && T.y(i) % 5 !== 2 && T.y(i) % 5 !== 3 && T.x(i) % 5 === 2 && dice(S0, T.x(i), T.y(i), 5) < .6) big(d, "screenrail", i, a.x(i, 0) + 1.5, 0, a.z(i, 0), 0, { v: 0, len: 1.9 });
      for (const i of room.cells) if (T.y(i) % 5 === 2 && T.x(i) % 10 === 5) sign(d, "wardsign", i, 2.55, Math.PI / 2, dice(S0, T.x(i) / 10 | 0, 0, 6) * 3 | 0, .2);
      d.scatter(["drip", "screenrail", "drip", "screenrail", "wheelchair", "chair", "bin", "wetsign"], 22); d.wallLine("cabinet", 3); d.wallLine("sink", 3, { up: .8 }); d.walls("notice", 4, { up: 1.6 }); d.walls("clock", 2, { up: 2.4, v: 0 }); d.walls("exit", 2, { up: 2.6 });
      for (const i of room.cells) if (T.y(i) % 5 === 2 && T.x(i) % 4 === 1 && !o.gone(i)) d.lamp("area", i, { flick: .25 }); o.lit(3, "roof", { flick: .14 });
    },
  },
  softplay: {
    size: [[2, 1], [1, 2], [2, 2], [1, 1]], look: "playcentre", haze: 0x8fa9a6, odds: 2,
    plan(g, room, r, T, S0) {
      room.tall = 7.4; if (dice(S0, 1, 1, 3) < .4) room.look = LOOKS.playnight;
      const lots = r.shuffle([[2, 2], [8, 2], [2, 8], [8, 8]]), [cx, cy] = lots[0];
      block(g, [(cy + 1) * N + cx + 1, (cy + 1) * N + cx + 2, (cy + 2) * N + cx + 1, (cy + 2) * N + cx + 2], 20);
      const pen = { ...LOOKS.playcentre, wall: LOOKS.ballpit.wall }; for (let y = 1; y < 3; y++) for (let x = 1; x < 3; x++) wear(g, (cy + y) * N + cx + x, pen);
      for (const [x, y] of lots.slice(1, 1 + r.int(1, 2))) { const w = r.int(3, 5), h = r.int(3, 5); for (let q = 0; q < h; q++) for (let p = 0; p < w; p++) { const i = (y + q) * N + x + p; g.rel[i] = -1; g.claim[i] = 2; wear(g, i, LOOKS.ballpit); } }
    },
    dress(d, T, o) {
      const { g, a, room, r } = d; slides(d, r.int(1, 3), 4.7, 0);
      for (let k = 0; k < 2; k++) { const i = r.pick(d.vertices()); if (g.level[i] === 0) big(d, "playtower", i, a.x(i, 0), 0, a.z(i, 0), r.int(0, 3) * Math.PI / 2, { v: r.int(0, 7) }); }
      for (const i of d.vertices()) if (T.x(i) % 5 === 3 && T.y(i) % 5 === 3 && g.level[i] === 0) d.put("padpost", i, a.x(i, 0), a.z(i, 0), 0, { v: r.int(0, 7), high: 7.3 });
      for (let k = 0; k < 3; k++) { const i = d.any(); if (g.level[i] === 0) big(d, "inflatable", i, a.x(i), 0, a.z(i), r.int(0, 1) * Math.PI / 2, { v: r.int(0, 7) }); }
      holes(d, 5, [1, 3, 3]);
      for (const i of room.cells) if (g.level[i] === -1 && r.chance(.3)) d.raw("ballheap", a.x(i, r()), -.3, a.z(i, r()), r() * 6, { v: r.int(0, 9), cell: i });
      for (const k of ["slide", "swing", "slide", "roundabout"]) d.atVertex(k); d.scatter(["foam"], 20); d.scatter(["rocker", "bear", "blocks", "balloon", "beachball", "chair"], 13); d.walls("drawing", 12, { up: 1.35 }); d.walls("exit", 1, { up: 2.5 }); d.wallLine("bench", 2);
      o.lit(3, "roof", { flick: .06 }); o.lit(5, "area");
    },
  },
  flowerhall: {
    size: [[2, 1], [1, 2], [2, 2]], look: "flowerhall", haze: 0xa98468, odds: 2,
    plan(g, room, r, T, S0) {
      room.tall = 4.3; const turn = T.H > T.W, H = turn ? T.W : T.H, line = (x) => Math.round((H - 1) / 2 + Math.sin(x * .42 + S0 % 7) * H * .2);
      for (const i of room.cells) { const x = turn ? T.y(i) : T.x(i), y = turn ? T.x(i) : T.y(i), p = line(x), q = line(x + 1); if (y >= Math.min(p, q) && y <= Math.max(p, q) || y === 0 && x === 0) { wear(g, i, LOOKS.flowerpath); g.claim[i] = 2; } }
      for (const i of room.cells) if (T.x(i) % 5 === 3 && T.y(i) % 5 === 3 && T.rim(i) > 1 && !g.looks?.[i] && !g.looks?.[i - 1] && !g.looks?.[i - N] && !g.looks?.[i - N - 1]) g.columns[i] = .36;
    },
    dress(d, T, o) {
      const { g, r } = d; d.only = (i) => !g.looks?.[i]; d.scatter(["bigflower"], 6, { high: r.range(1.3, 2.4) }); for (const k of ["door", "swing", "bench", "door"]) if (r.chance(.6)) d.landmark(k); d.scatter(["chair", "tv", "bear", "signpost", "desk"], 3); d.only = null;
      d.walls("clock", 2, { up: 2.7, v: 0 }); d.walls("exit", 2, { up: 2.6 }); d.wallLine("fdoor", 4); d.walls("radiator", 4); o.lit(3, "roof", { flick: .05 }); o.lit(4, "area");
    },
  },
  supermarket: {
    size: [[2, 1], [1, 2], [2, 2]], look: "emptystore", haze: 0x6a6448, odds: 2,
    plan(g, room, r, T) { room.tall = 5.2; room.turn = T.H > T.W; },
    dress(d, T, o) {
      const { g, a, room, r } = d, S0 = T.R.seed, turn = room.turn, X = (i) => (turn ? T.y(i) : T.x(i)), Y = (i) => (turn ? T.x(i) : T.y(i)), W = turn ? T.H : T.W, s = turn ? 2 : 0;
      for (const i of room.cells) {
        const x = X(i), y = Y(i); if (T.rim(i) < 2) continue;
        // Shelves on the line between two squares, with a cross aisle every ninth.
        if (x > 4 && x < W - 2 && x % 9 && y % 2 === 0) { const [dx, dz] = turn ? [CELL / 2, 0] : [0, CELL / 2]; big(d, "gondola", i, a.x(i) + dx, 0, a.z(i) + dz, turn ? Math.PI / 2 : 0, { len: 3.44, v: dice(S0, x, y) < .2 ? r.int(0, 11) : 0 }); }
        if (x % 9 === 0 && y % 4 === 1) sign(d, "aisle", i, 3.3, turn ? 0 : Math.PI / 2, y >> 2, .4);
        if (x === 3 && y % 2 === 0) { const vx = a.x(i, .5), vz = a.z(i, .5); big(d, "checkout", i, vx + (turn ? CELL / 2 : 0), 0, vz + (turn ? 0 : CELL / 2), s ? Math.PI / 2 : 0, { v: y >> 1 }); }
      }
      d.wallLine("freezer", 8); d.scatter(["trolley"], r.pick([3, 5, 16]), { v: 1 }); d.scatter(["wetsign", "boxes", "bucket", "bin", "balloon"], 8); d.walls("clock", 1, { up: 3, v: 0 }); d.walls("exit", 2, { up: 2.6 }); holes(d, 3, [2]);
      o.lit(3, "roof", { flick: .08 }); o.lit(5, "area", { flick: .1 });
    },
  },
  deadmall: {
    size: [[2, 1], [1, 2], [2, 2]], look: "deadmall", haze: 0x1c1b18, odds: 2,
    plan(g, room, r, T, S0) {
      room.tall = 24; const day = dice(S0, 1, 1, 3) < .4, roof = { ...LOOKS.deadmall, ceil: day ? [S.sky, 0x8fb4c4, 0xdfeee6, .5, .4, .5] : [S.stars, 0x05070f, 0xcfdcff, .5, 0, .8] };
      for (const i of room.cells) { const x = T.x(i) % 7, y = T.y(i) % 7; if (T.rim(i) > 0 && x > 2 && y > 2 && dice(S0, T.x(i) / 7 | 0, T.y(i) / 7 | 0) > .14) block(g, [i], 80); else if (x === 1 || y === 1) wear(g, i, roof); }
    },
    dress(d, T, o) {
      const { g, a, room, r } = d, S0 = T.R.seed;
      // Shop fronts along the blocks, all of them shut.
      for (const i of room.cells) if (!g.shut[i]) for (let s = 0; s < 4; s++) { const j = g.next(i, s); if (j < 0 || !g.shut[j]) continue; const k = dice(S0, T.x(i), T.y(i), 5 + s), [x, z] = d.at(i, s, CELL / 2, .004); if (k < .8) d.raw(k < .66 ? "shutter" : "fdoor", x, 0, z, INWARD[s], { v: k * 97 | 0, cell: i }); }
      for (const i of room.cells) if (!g.shut[i] && T.x(i) % 7 === 1 && T.y(i) % 7 === 1 && r.chance(.8)) d.landmark(r.pick(["fountain", "kiosk", "kiosk", "planter", "bigbust"]), { high: 4 }, i);
      d.scatter(["planter"], 8); d.scatter(["bench", "bin", "trolley", "wetsign", "balloon", "plant"], 14); d.wallLine("vending", 2, { glow: .5 }); d.walls("exit", 2, { up: 2.6 }); d.hang("balloon", d.any(), 6);
      o.lit(4, "roof", { drop: 1 }); o.lit(3, "roof", { drop: 1 });
    },
  },
};

/** Called by `planWild` for the places above. */
export function planPlace(g, room, r, T) { const S0 = T.R.seed, sick = dice(S0, 9, 9, 9); g.rot = { seed: S0, amount: sick < .38 ? .42 + sick * .5 : .24 }; PLACES[T.R.kind].plan(g, room, r, T, S0); }
/** Called by `dressWild`. */
export function dressPlace(d, T) {
  const { g, room } = d, S0 = T.R.seed, share = .25 + dice(S0, 7, 7, 7) * .5;
  /** Has the light gone here? Where the rot is, and in some corners for no reason at all. */
  const gone = (i) => spread(g.rot, d.a.x(i), d.a.z(i)) > .4 || dice(S0, T.x(i) >> 3, T.y(i) >> 3, 12) < share * .6;
  PLACES[T.R.kind].dress(d, T, { gone, lit: (step, kind, o) => { for (const i of room.cells) if (T.x(i) % step === 1 && T.y(i) % step === 1 && !g.shut[i] && !gone(i)) d.lamp(kind, i, o); } });
}

// ── Rooms ───────────────────────────────────────────────────────────────────────────────
export const ROOMS = {
  queuestair: {   // up and back and up again, the way to a ride that is not there
    odds: 5, big: 1, inner: 1, climbs: 1, w: [5, 5], h: [8, 9],
    plan(g, room) {
      const f = frame(room); let level = 0;
      for (let b = 0; b < f.W; b++) {
        const up = b === 1 || b === 3, down = b === 2;
        for (let q = 0; q < f.L; q++) { const a = down ? f.L - 1 - q : q, i = f.cell(a, b), climb = (up || down) && q >= 2 && q < f.L - 2; g.rel[i] = level; if (climb) { stairs(g, i, down ? f.back : f.fore, 4); level += 4; } else g.claim[i] = 2; }
      }
      const tall = level * U + 4.6; room.tallAt = () => tall; room.tall = tall; room.grounded = 1; room.exits = [f.cell(1, 0), f.cell(3, 0), f.cell(5, 0)]; room.top = f.cell(1, 4);
    },
    bend() {},
    dress(d) { const { r, room } = d, f = frame(room); railings(d); d.lamp("roof", f.cell(f.L >> 1, 0), { drop: 1 }); d.lamp("roof", f.cell(2, 4), { drop: 1 }); d.lamp("roof", f.cell(f.L - 3, 4), { drop: 1 }); d.sconces(5); d.corner("waitsign", f.cell(f.L - 1, 2)); d.corner("waitsign", f.cell(0, 3)); d.corner(r.pick(["door", "bear", "turnstile", "bench", "tv"]), room.top); holes(d, 2, [0, 1, 2], { wide: 1.3 }); },
  },
  ballpit: {
    odds: 5, big: 1, dry: 1, w: [4, 7], h: [5, 7],
    plan(g, room, r) { room.tall = r.pick([4.5, 5.4, 6]); room.calm = 1; const { tall } = room; room.tallAt = () => tall; for (const i of room.cells) { const x = i % N - room.x, y = ((i / N) | 0) - room.y; if (x > 0 && y > 0 && x < room.w - 1 && y < room.h - 1) { g.rel[i] = -1; g.claim[i] = 2; wear(g, i, LOOKS.ballpit); } } },
    bend() {},
    dress(d) { const { g, a, r, room } = d; holes(d, 3, [1, 3]); for (const i of room.cells) if (g.level[i] < room.base && r.chance(.4)) d.raw("ballheap", a.x(i, r()), g.level[i] * U, a.z(i, r()), r() * 6, { v: r.int(0, 9), cell: i }); d.scatter(["foam"], 6); d.scatter(["bear", "beachball"], 2); d.walls("drawing", 5, { up: 1.35 }); d.lampGrid("roof", 3, .8); },
  },
  slidepool: {   // a pool with the end of a slide in it
    odds: 5, big: 1, w: [6, 8], h: [6, 9],
    plan(g, room, r) { room.tall = 6.6; room.tallAt = () => 6.6; const ring = (i) => Math.min(i % N - room.x, ((i / N) | 0) - room.y, room.x + room.w - 1 - i % N, room.y + room.h - 1 - ((i / N) | 0)), basin = room.cells.filter((i) => ring(i) >= 1); room.basin = basin; for (const i of basin) { g.rel[i] = -Math.min(3, ring(i)); g.claim[i] = 2; } },
    bend() {},
    dress(d) { const { g, a, r, room } = d, low = room.basin.filter((i) => g.level[i] < room.base); if (low.length) a.water(low, room.base * U - .09); slides(d, 1, 4.6, .95, 60, [0, 1, 2, 3, 2, 3, 4, 5]); holes(d, 3, [0, 1, 0], { colour: 0 }); d.only = (i) => g.level[i] === room.base; d.scatter(["swimring", "beachball", "lounger", "wetsign"], 5); d.wallLine("bench", 2); d.only = null; d.lampGrid("area", 3, .75); d.walls("notice", 1, { v: 0, up: 1.7 }); },
  },
  gatelounge: {   // rows of seats, and a board that says DELAYED
    odds: 5, big: 1, w: [4, 7], h: [5, 9],
    plan(g, room, r) { room.tall = r.pick([3.6, 4.5]); room.calm = 1; },
    dress(d) { const { r, room, a } = d, f = frame(room), yaw = f.turned ? Math.PI / 2 : 0, v = r.int(0, 3); for (const i of d.vertices()) if (f.a(i) % 2 && r.chance(.85)) for (const k of [0, 1]) big(d, "gateseats", i, a.x(i, 0) + (f.turned ? (k ? -.44 : .44) : 0), a.floorAt(i), a.z(i, 0) + (f.turned ? 0 : k ? -.44 : .44), yaw + (k ? Math.PI : 0), { len: 2.48, v }); const m = d.middle(); if (d.g.deck[m] < -900) sign(d, room.tall > 4 ? "depboard" : "gatesign", m, room.tall > 4 ? 3.4 : 2.75, yaw, r.int(0, 2), room.tall > 4 ? .81 : .26); d.scatter(["suitcase"], r.pick([1, 2, 6])); d.scatter(["bin", "vending"], 2); d.lampGrid(r.pick(["roof", "area"]), 3, .7, { flick: .12 }); },
  },
  sunken: {   // a sitting room let into the floor
    odds: 5, big: 1, dry: 1, w: [5, 7], h: [5, 7],
    plan(g, room, r) { room.tall = r.pick([3.6, 4.5, 6]); room.calm = 1; for (const i of room.cells) { const q = Math.min(i % N - room.x, ((i / N) | 0) - room.y, room.x + room.w - 1 - i % N, room.y + room.h - 1 - ((i / N) | 0)); if (q > 0) { g.rel[i] = -q; g.claim[i] = 2; } } },
    bend() {},
    dress(d) { const { g, r, room } = d, deep = Math.min(...room.cells.map((i) => g.level[i])), v = r.int(0, 5); d.only = (i) => g.level[i] === deep; d.scatter(["sofa", "armchair", "rtable"], 5, { v }); d.scatter(["tv", "plant", "flamp"], 1); d.only = (i) => g.level[i] === room.base; d.scatter(["planter", "bench", "plant"], 3); d.only = null; d.lampGrid("roof", 3, .8, { warm: 1 }); if (room.tall > 5) holes(d, 1); },
  },
};
export { mouthsOf };
