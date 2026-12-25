/**
 * Places in the Zombie Arena maze that are bigger than a chunk: open country with painted skies, flooded halls, a town of
 * one house, a wood, a white nothing. maze-world.js decides where they lie (`regionAt`); each chunk of one makes its own part from
 * the region's coordinates (`T.x`, `T.y`: cells from its corner), so the parts join without a seam.
 *
 * Rules: the outermost ring of cells stays at height 0 and free, because the doors in are there. `shut` cells are solid
 * blocks (a house, a hedge, a tower): floor raised out of reach. Whatever stands in the way goes in through `d.landmark`,
 * which takes it back if it would cut a place off.
 */
import { Dress } from "./maze-rooms.js?v=20261224-concrete-v1";
import { addDrum, addScreen, makeLand } from "./maze-forms.js?v=20261224-concrete-v1";
import { LOOKS } from "./maze-skins.js?v=20261224-concrete-v1";
import { PLACES, planPlace, dressPlace, holes } from "./maze-places.js?v=20261224-concrete-v1";

const N = 15, CELL = 52 / N, U = .3;

/** size: chunks across; look: maze-skins.js; min: how far on somebody must be for it to turn up; haze: colour of the distance. */
export const WILDS = {
  meadow: { size: [[2, 1], [2, 2], [3, 2], [1, 2]], look: "playpen", haze: 0xa9d9dc },
  pools: { size: [[2, 1], [2, 2], [1, 2]], look: "poolrooms", haze: 0x9fb8b6 },
  carpark: { size: [[2, 1], [2, 2], [3, 1]], look: "carpark", haze: 0x23241f },
  suburb: { size: [[2, 1], [2, 2], [1, 2]], look: "playpen", haze: 0x9fcfd8 },
  shore: { size: [[2, 1], [2, 2]], look: "beach", min: 2, haze: 0xd9a67c },
  canyon: { size: [[2, 1], [2, 2]], look: "towers", min: 4, haze: 0x15161c },
  woods: { size: [[2, 1], [2, 2], [1, 2]], look: "night", min: 3, haze: 0x0b1220 },
  office: { size: [[2, 1], [2, 2], [3, 1]], look: "backrooms", haze: 0x4a4224 },
  nothing: { size: [[2, 1], [2, 2]], look: "white", min: 6, haze: 0xc9c9c5 },
  stadium: { size: [[2, 2]], look: "hotel", min: 8, haze: 0x1c0f0c },
  hedges: { size: [[2, 1], [2, 2], [1, 2]], look: "hedges", haze: 0x9cc6cc },
  board: { size: [[2, 1], [2, 2]], look: "alice", min: 10, haze: 0x1a191b },
  stacks: { size: [[2, 1], [2, 2]], look: "library", haze: 0x1c130b },
  fair: { size: [[2, 1], [2, 2]], look: "night", min: 7, haze: 0x10131f },
  ruins: { size: [[2, 1], [2, 2]], look: "heaven", min: 12, haze: 0xb4d4e0 },
  snow: { size: [[2, 1], [2, 2]], look: "frost", min: 5, haze: 0xb5cdd6 },
  // `odds`: how much likelier than the rest.
  ...PLACES,
};

/** A fixed random number for a cell of a region. */
const dice = (seed, a, b, k = 0) => { let h = Math.imul(a + 71, 374761393) ^ Math.imul(b + 137, 668265263) ^ Math.imul(seed ^ k * 7919, 1274126177); h = Math.imul(h ^ h >>> 13, 1103515245); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
/** Raise cells into a solid block `units` high. */
function block(g, list, units) { for (const i of list) { g.rel[i] = units; g.shut[i] = 1; g.busy[i] = 1; } }
const rect = (x, y, w, h) => { const out = []; for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) out.push((y + b) * N + x + a); return out; };

/** Heights, solid blocks and ground. */
export function planWild(g, room, r, T) {
  if (PLACES[T.R.kind]) return planPlace(g, room, r, T);
  const land = (k, amp, o = {}) => makeLand(g, room, k, amp, T.r, { force: 1, rect: T.rect, ...o });
  const S = T.R.seed;
  /** Blocks that belong to this chunk alone: clear of its border and of the region's rim. */
  const lots = [];
  switch (T.R.kind) {
    case "meadow": {
      room.tall = 17;
      for (const [x, y] of [[4, 4], [9, 9], [4, 9], [9, 4]]) if (r.chance(.3) && lots.length < 2) lots.push([x, y, 2, r.pick([1, 2])]);
      land("hills", 2.6, { f: .17 });
      break;
    }
    case "pools": {
      room.tall = 5.2;
      // Wells of light: here and there the ceiling goes up and up.
      const wells = new Set(); for (let k = 0; k < 3; k++) for (const i of rect(r.int(1, 11), r.int(1, 11), r.int(2, 3), r.int(2, 3))) wells.add(i);
      room.tallAt = (i) => (wells.has(i) ? 6 : 0);
      for (const i of room.cells) if (T.rim(i) >= 1) g.rel[i] = -1;
      const cups = [];
      for (let y = 0; y < T.H / 5; y++) for (let x = 0; x < T.W / 5; x++) if (dice(S, x, y) < .62) {
        const R = 3 + dice(S, x, y, 1) * 4, cx = (x + .3 + dice(S, x, y, 2) * .4) * 5 * CELL, cz = (y + .3 + dice(S, x, y, 3) * .4) * 5 * CELL;
        if (Math.min(cx, cz, T.W * CELL - cx, T.H * CELL - cz) > R + CELL + .6) cups.push([T.rect.x0 + cx, T.rect.z0 + cz, R, .7 + dice(S, x, y, 4) * 2.2]);
      }
      land("cups", 0); room.land.cups = cups; room.land.amp = 3;
      break;
    }
    case "carpark": room.tall = 2.9; for (const i of room.cells) if (T.x(i) % 6 === 3 && T.y(i) % 6 === 4 && T.rim(i) > 1) { g.columns[i] = .32; } break;
    case "suburb": room.tall = 13; for (const y of [2, 7, 12]) for (const x of [2, 6, 10]) lots.push([x, y, 2, 2]); break;
    case "shore": room.tall = 18; land("shore", 3); break;
    case "canyon": {
      room.tall = 44;
      for (const i of room.cells) {
        const x = T.x(i), y = T.y(i); if (T.rim(i) < 1 || x % 4 === 0 || y % 4 === 0) continue;
        const bx = x >> 2, by = y >> 2, k = dice(S, bx, by); if (k < .16) continue;   // a square
        block(g, [i], Math.round(20 + dice(S, bx, by, 1) ** 1.4 * 118));
      }
      break;
    }
    case "woods": room.tall = 21; land("hills", 1.7, { f: .21 }); break;
    case "office": room.tall = 2.8; break;
    case "nothing": room.tall = 15; break;
    case "stadium": { room.tall = 13; for (const i of room.cells) g.rel[i] = -Math.min(12, T.rim(i)); break; }
    case "hedges": {
      room.tall = 13;
      const open = lanesOf(T);
      for (const i of room.cells) if (T.rim(i) >= 1 && !open(T.x(i), T.y(i))) block(g, [i], 8);
      break;
    }
    case "board": room.tall = 11; break;
    case "stacks": {
      room.tall = 8.5; const turn = S & 1;
      for (const i of room.cells) { const x = turn ? T.y(i) : T.x(i), y = turn ? T.x(i) : T.y(i); if (T.rim(i) >= 1 && y % 3 === 1 && x % 7 !== 3 && dice(S, x, y) > .06) block(g, [i], dice(S, x >> 2, y, 5) < .2 ? 26 : 18); }
      break;
    }
    case "fair": room.tall = 15; break;
    case "ruins": room.tall = 16; break;
    case "snow": room.tall = 17; land("hills", 2.2, { f: .14 }); break;
  }
  for (const [x, y, w, h] of lots) {
    const cells = rect(x, y, w, h); if (cells.some((i) => T.rim(i) < 1)) continue;
    block(g, cells, 10); (room.houses ||= []).push([x, y, w, h]);
    if (room.land) room.land.gates.push([g.ox + (x + w / 2) * CELL, g.oz + (y + h / 2) * CELL, Math.max(w, h) * CELL * .62]);
  }
}

/** A hedge maze over a whole region: which cells are path. Odd cells are rooms of the maze, the ones between them its walls. */
const mazes = new Map();
function lanesOf(T) {
  const key = T.R.seed + ":" + T.W + ":" + T.H; let open = mazes.get(key);
  if (!open) {
    open = new Set(); const at = (x, y) => y * 100 + x, W = T.W - 2, H = T.H - 2, seen = new Set(), stack = [[2, 2]], S = T.R.seed; let n = 0;
    const rnd = () => dice(S, n++, 3, 9);
    seen.add(at(2, 2)); open.add(at(2, 2));
    while (stack.length) {
      const [x, y] = stack[stack.length - 1], ways = [[2, 0], [-2, 0], [0, 2], [0, -2]].filter(([a, b]) => x + a >= 2 && y + b >= 2 && x + a <= W && y + b <= H && !seen.has(at(x + a, y + b)));
      if (!ways.length) { stack.pop(); continue; }
      const [a, b] = ways[Math.floor(rnd() * ways.length)]; open.add(at(x + a / 2, y + b / 2)); open.add(at(x + a, y + b)); seen.add(at(x + a, y + b)); stack.push([x + a, y + b]);
    }
    // Ways in from the path round the outside, short cuts, and clearings.
    for (let k = 0; k < (T.W + T.H) / 3; k++) { const x = 2 + 2 * Math.floor(rnd() * (T.W / 2 - 2)), y = 2 + 2 * Math.floor(rnd() * (T.H / 2 - 2)); if (k % 4 === 0) open.add(at(x, 1)); else if (k % 4 === 1) open.add(at(1, y)); else if (k % 4 === 2) { open.add(at(x, T.H - 2)); open.add(at(x, T.H - 3)); } else { open.add(at(T.W - 2, y)); open.add(at(T.W - 3, y)); } }
    for (let k = 0; k < T.W * T.H / 40; k++) { const x = 2 + Math.floor(rnd() * (T.W - 4)), y = 2 + Math.floor(rnd() * (T.H - 4)); if (x % 2 !== y % 2) open.add(at(x, y)); }
    for (let k = 0; k < T.W * T.H / 220; k++) { const x = 3 + Math.floor(rnd() * (T.W - 8)), y = 3 + Math.floor(rnd() * (T.H - 8)); for (let b = 0; b < 3; b++) for (let a = 0; a < 3; a++) open.add(at(x + a, y + b)); }
    mazes.set(key, open); if (mazes.size > 12) mazes.delete(mazes.keys().next().value);
  }
  return (x, y) => open.has(y * 100 + x);
}

/** Things to stand in it, and its lamps. */
export function dressWild(g, room, r, T, a) {
  if (PLACES[T.R.kind]) return dressPlace(new Dress(g, room, r, a), T);
  const d = new Dress(g, room, r, a), S = T.R.seed, kind = T.R.kind, X = (i) => a.x(i), Z = (i) => a.z(i);
  /** A thing the region has only one or two of: is it in this chunk? */
  const chosen = (k) => { const cx = Math.floor(dice(S, k, 1, 50) * T.R.w), cz = Math.floor(dice(S, k, 2, 50) * T.R.h); return g.cx - T.R.x === cx && g.cz - T.R.z === cz; };
  const sky = (n, lo, hi, kinds = ["cloud"]) => { for (let k = 0; k < n; k++) { const i = r.pick(room.cells), up = r.range(lo, hi); if (!g.shut[i]) d.hang(r.pick(kinds), i, up); } };
  const lampEach = (step, kindOf, o) => { for (const i of room.cells) if (T.x(i) % step === 2 && T.y(i) % step === 2 && !g.shut[i]) d.lamp(kindOf, i, o); };
  const house = ([x, y, w, h], o = {}) => {
    const long = w >= h, top = 10 * U, mx = g.ox + (x + w / 2) * CELL, mz = g.oz + (y + h / 2) * CELL, H = .21;
    d.raw("gable", mx, top, mz, long ? 0 : Math.PI / 2, { len: Math.max(w, h) * CELL + .42, high: Math.min(w, h) * CELL + .42, v: o.v ?? 0, cell: y * N + x });
    // Doors and windows on the outside of the block: its walls stand a wall's half thickness out into the cells beside it.
    const x0 = g.ox + x * CELL - H, x1 = g.ox + (x + w) * CELL + H, z0 = g.oz + y * CELL - H, z1 = g.oz + (y + h) * CELL + H, cell = (y + h) * N + x;
    d.raw("fdoor", mx - .9, o.doorUp || 0, z1 + .01, 0, { v: o.door ?? 2, cell });
    for (const [px, py, pz, yaw] of [[mx + .9, 1.7, z1 + .01, 0], [mx - 1, 1.7, z0 - .01, Math.PI], [mx + 1, 1.7, z0 - .01, Math.PI], [x0 - .01, 1.7, mz, -Math.PI / 2], [x1 + .01, 1.7, mz, Math.PI / 2]]) d.raw("skywin", px, py, pz, yaw, { v: o.win ?? 2, cell });
  };
  switch (kind) {
    case "meadow": {
      (room.houses || []).forEach((q) => house(q, { v: r.int(0, 2), door: r.int(0, 5) }));
      for (let k = 0; k < 26; k++) d.scatter(["rtree"], 1, { high: r.range(2.6, 7.2) });
      for (let k = 0; k < 3; k++) d.atVertex("cutout"); d.scatter(["bigflower"], 6, { high: r.range(1.6, 3.4) }); d.scatter(["toadstool"], 3, { high: r.range(.8, 1.5) }); d.scatter(["signpost", "swing", "bench", "mailbox", "door"], 4);
      if (chosen(1)) d.landmark("windmill"); if (chosen(2)) d.landmark("sunstick", { high: 7 });
      sky(6, 9, 13); sky(1, 8, 10, ["airballoon"]); lampEach(6, "roof", { drop: 1 });
      break;
    }
    case "pools": {
      const wet = room.cells.filter((i) => g.rel[i] < 0);
      a.water(wet, -.09, 0x2f8f98, .34);
      a.shape(room, () => { for (const i of d.vertices()) if (T.x(i) % 4 === 1 && T.y(i) % 4 === 1 && dice(S, T.x(i), T.y(i), 7) < .8) addDrum(g, room, a.x(i, 0), a.z(i, 0), -3.4, [[0, .46], [8.8, .46]]); });
      for (let k = 0; k < 7; k++) a.shape(room, () => {
        // Low curved walls to walk round.
        const i = r.pick(d.vertices()), t = r() * 6.28, R = r.range(2.2, 4.6), P = [], arc = r.range(1.2, 3.4); if (T.rim(i) < 3) return;
        for (let q = 0; q <= 14; q++) P.push([a.x(i, 0) + Math.cos(t + arc * q / 14) * R, a.z(i, 0) + Math.sin(t + arc * q / 14) * R]);
        if (P.every(([x, z]) => x > g.ox + 1 && z > g.oz + 1 && x < g.ox + 51 && z < g.oz + 51)) addScreen(g, room, P, { t: .34, soft: 1, high: r.pick([0, 0, 1, 2.4]) });
      });
      if (chosen(1)) d.landmark("helter", { high: 4.6 });
      d.scatter(["lounger", "beachball", "dchair", "door"], 6); d.wallLine("bench", 3); lampEach(4, "area"); lampEach(5, "roof");
      break;
    }
    case "carpark": {
      for (const i of room.cells) { const x = T.x(i), y = T.y(i); if (T.rim(i) > 1 && y % 3 === 0 && x % 6 !== 3 && dice(S, x, y, 3) < (dice(S, x >> 3, y >> 3, 4) < .3 ? .8 : .16)) d.landmark("car", { v: Math.floor(dice(S, x, y, 5) * 20) }, i, y % 6 ? 0 : Math.PI); }
      d.scatter(["cone", "barrel", "bin", "boxes"], 9); d.wallLine("lift", 1); d.wallLine("shutter", 2); d.walls("exit", 3, { up: 2.3 }); lampEach(3, "roof", { flick: .16 });
      break;
    }
    case "suburb": {
      const odd = chosen(1) ? r.int(0, 8) : -1;
      (room.houses || []).forEach((q, k) => { house(q, k === odd ? { v: 1, door: 0, win: 4, doorUp: 2.1 } : { v: 0, door: 2, win: 2 }); const [x, y] = q, i = (y + 2) * N + x; d.put("mailbox", i, a.x(i, .12), a.z(i, .8), 0); if (i + 1 < N * N) d.put("rtree", i, a.x(i, .9), a.z(i, .85), 0, { v: 0, high: 3.4 }); });
      for (const y of [4, 9]) { for (let x = 1; x < 14; x += 6) d.street(y * N + x, 3, 1); }
      for (let k = 0; k < 3; k++) d.landmark("car", { v: 4 }); d.scatter(["bin", "tomb", "goal"], 3); sky(5, 8, 11); lampEach(6, "roof", { drop: 1 });
      break;
    }
    case "shore": {
      a.water(room.cells.filter((i) => T.rim(i) >= 0), -.3, 0x2c8794, .3);
      const dry = (i) => a.ground(i, X(i), Z(i)) > -.1, wet = (i) => a.ground(i, X(i), Z(i)) < -1.6;
      d.only = dry; d.scatter(["palm"], 9); d.scatter(["parasol"], 5); d.scatter(["lounger"], 8, { sameWay: 1 }); d.scatter(["beachball", "door", "sunstick", "telescope", "tv"], 5); if (r.chance(.5)) d.landmark("boat"); if (chosen(1)) d.landmark("lighthouse"); d.only = null;
      for (let k = 0; k < 3; k++) { const i = r.pick(room.cells); if (wet(i)) d.raw("boat", X(i), -.42, Z(i), r() * 6, { v: k, cell: i }); }
      sky(4, 9, 13); lampEach(6, "roof", { drop: 1, warm: 1 });
      break;
    }
    case "canyon": {
      for (const i of room.cells) if (!g.shut[i] && T.rim(i) > 0 && T.x(i) % 4 && T.y(i) % 4 && T.x(i) % 4 === 2 && T.y(i) % 4 === 2) d.landmark(r.pick(["fountain", "bigbust", "ruin", "sunstick"]), { high: 5 }, i);
      for (const i of r.shuffle(room.cells.filter((c) => !g.shut[c] && T.x(c) % 8 === 0 && T.y(c) % 4 === 2))) d.street(i, 0, 1);
      d.scatter(["busstop", "bin", "traffic", "booth", "mailbox", "cone"], 9); sky(3, 14, 30, ["airballoon", "moon", "cloud"]); lampEach(4, "roof", { drop: 1 });
      break;
    }
    case "woods": {
      for (let k = 0; k < 3; k++) d.scatter(["trunk"], 15, { v: k });
      d.scatter(["toadstool"], 7, { high: r.range(.6, 1.4) }); d.scatter(["signpost", "telescope", "door", "tomb", "armchair", "flamp"], 6); if (r.chance(.6)) d.landmark("tent"); if (chosen(1)) d.landmark("toadstool", { high: 6 }); if (chosen(2)) d.hang("moon", d.middle(), 13);
      lampEach(6, "roof", { drop: 1, warm: 1 }); for (let k = 0; k < 4; k++) d.landmark("pine", { v: k % 2, high: 5 });
      break;
    }
    case "office": {
      const turn = S & 1, side = turn ? 2 : 0;
      for (const i of room.cells) {
        const x = turn ? T.y(i) : T.x(i), y = turn ? T.x(i) : T.y(i); if (T.rim(i) < 1 || T.rim(i) < 2) continue;
        if (y % 3 && dice(S, x, y) > .1) a.partition(i, side, { top: 1.55 });
        if (y % 3 === 1 && dice(S, x, y, 1) > .3) a.partition(i, turn ? 0 : 2, { top: 1.55 });
      }
      for (const i of room.cells) if ((turn ? T.x(i) : T.y(i)) % 3 && r.chance(.75) && d.tryIn([i], "desk", { v: 1 })) { d.tryIn([i], "chair", { v: 1 }); if (r.chance(.2)) d.tryIn([i], "cabinet", { v: 0 }); }
      for (const i of room.cells) if (T.x(i) % 5 === 0 && T.y(i) % 5 === 0 && T.rim(i) > 1 && d.vertices().includes(i)) d.column(i, .3);
      d.scatter(["cooler", "plant", "bin"], 5); d.walls("clock", 3, { up: 2, v: 0 }); lampEach(3, "roof", { flick: .12 }); lampEach(4, "area", { flick: .2 });
      break;
    }
    case "nothing": {
      const list = r.shuffle(["door", "nested", "nowhere", "bust", "gclock", "dchair", "booth", "fridge", "domino", "piano", "signpost", "rtree", "bed", "lift", "tub"]);
      for (let k = 0; k < 9; k++) d.landmark(list[k], { high: list[k] === "nowhere" ? r.int(6, 14) : 3 }); if (chosen(1)) d.landmark("bigbust");
      sky(2, 5, 9, ["mobile", "cloud", "moon"]); lampEach(7, "roof", { drop: 1 });
      break;
    }
    case "stadium": {
      const mx = (T.rect.x0 + T.rect.x1) / 2, mz = (T.rect.z0 + T.rect.z1) / 2;
      d.scatter(["dchair"], 46, { face: [mx, mz], v: 2 }); d.wallLine("curtain", 5, { len: 2.6, high: 3 });
      if (chosen(1)) d.scatter(["bear"], 1); d.only = (i) => T.rim(i) > 11; d.scatter(["tv", "piano", "flamp", "armchair", "door"], 1); d.only = null;
      sky(1, 9, 11, ["moon"]); lampEach(5, "roof", { drop: 1 }); lampEach(7, "area", { drop: 1 });
      break;
    }
    case "hedges": {
      for (const i of room.cells) if (!g.shut[i] && T.rim(i) > 0) { const ways = [0, 1, 2, 3].filter((s) => { const j = g.next(i, s); return j < 0 || !g.shut[j]; }), n = ways.length; if (n === 1 && r.chance(.85)) d.wallSpot(r.pick(["bust", "gclock", "door", "bench", "tv", "bigflower", "tomb", "armchair", "nested"]), i, [1, 0, 3, 2][ways[0]], CELL / 2); else if (n === 4 && [0, 1, 2, 3].every((s) => { const j = g.next(i, s); return j >= 0 && !g.shut[j]; }) && r.chance(.6)) d.landmark(r.pick(["fountain", "bigbust", "sunstick"]), { high: 5 }, i); }
      d.scatter(["bench", "slamp", "bust"], 6); sky(5, 7, 10); lampEach(5, "roof", { drop: 1 });
      break;
    }
    case "board": {
      for (const i of room.cells) if (T.rim(i) > 1 && T.x(i) % 2 && T.y(i) % 2 && dice(S, T.x(i), T.y(i)) < .34) d.landmark("chess", { v: Math.floor(dice(S, T.x(i), T.y(i), 1) * 10) }, i);
      sky(1, 6, 8, ["pendulum", "moon"]); lampEach(5, "roof", { drop: 1 }); lampEach(6, "area", { drop: 1 });
      break;
    }
    case "stacks": {
      d.scatter(["armchair", "flamp", "rtable", "desk", "plant", "gclock", "boxes"], 14); d.wallLine("shelf", 6); d.walls("picture", 4); lampEach(3, "roof", { warm: 1, drop: 1 }); sky(2, 5, 6.5, ["fan"]);
      break;
    }
    case "fair": {
      const big = ["ferris", "carousel", "helter", "tent", "windmill", "tent", "carousel"]; for (const k of big) if (r.chance(.62)) d.landmark(k, { high: 6 });
      d.scatter(["arcade", "signpost", "bench", "bin", "balloon", "booth", "rocker", "bear"], 14); for (const k of ["slide", "swing", "bench"]) d.atVertex(k); lampEach(5, "roof", { drop: 1, warm: 1 }); sky(2, 7, 11, ["airballoon", "moon"]);
      for (let k = 0; k < 3; k++) d.street(r.pick(room.cells), 0, 1);
      break;
    }
    case "ruins": {
      for (const i of room.cells) if (T.rim(i) > 1 && T.y(i) % 6 === 2 && T.x(i) % 3 === 0 && dice(S, T.x(i), T.y(i)) < .8) d.landmark("ruin", { v: Math.floor(dice(S, T.x(i), T.y(i), 1) * 4) }, i);
      for (const k of ["fountain", "bigbust", "nowhere", "bust"]) if (r.chance(.75)) d.landmark(k, { high: 12, v: 0 }); d.scatter(["bust", "bench", "door", "bigflower", "dchair"], 7); sky(6, 5, 12); lampEach(6, "roof", { drop: 1 });
      break;
    }
    case "snow": {
      for (let k = 0; k < 16; k++) d.landmark("pine", { v: 2, high: r.range(3.4, 6.6) }); const k = T.r.int(3, 11);
      for (const i of room.cells) if ((i / N | 0) === k && T.x(i) % 5 === 2) d.landmark("phonepole", { high: 7 }, i, Math.PI / 2);
      d.scatter(["busstop", "bench", "tomb", "door", "signpost", "slamp", "telescope"], 7); for (let q = 0; q < 2; q++) d.landmark("car", { v: q * 3 }); if (chosen(1)) d.landmark("windmill"); sky(3, 9, 13); lampEach(6, "roof", { drop: 1 });
      break;
    }
  }
  if (["pools", "canyon", "stadium", "board", "stacks"].includes(kind)) holes(d, 3, [0, 2], { wide: 1.2 });
  if (room.tall > 9 && r.chance(.5)) d.walls("fdoor", 2, { up: r.range(2, 6) });
  d.walls("exit", 1, { up: 2.4 });
}

/**
 * The same rooms again, but `k` steps further along a row of them. Every step something has been lost or is not quite
 * right, and the last one is wrong altogether. Only what stands about changes: walls and floors are the same each time.
 */
export function decay(g, k, total, r) {
  if (!k) return;
  const last = k === total - 1, lost = Math.min(.75, .22 * k);
  g.props = g.props.filter((p) => ["rail", "rungs", "gable", "door", "pipe"].includes(p.kind) || !r.chance(lost));
  const swap = r.pick(["bear", "bust", "balloon", "tomb"]);
  for (const p of g.props) {
    if (["picture", "clock", "notice", "exit", "skywin", "fdoor"].includes(p.kind)) { if (last) p.v = 7; else if (r.chance(.4)) p.v = r.int(0, 11); }
    else if (last && ["chair", "dchair", "plant", "bin", "boxes"].includes(p.kind) && !p.flip && p.lie === undefined && r.chance(.6)) { p.kind = swap; delete p.len; delete p.high; }
  }
  for (const l of g.lamps) if (r.chance(.16 * k)) l.flick = 1 + r() * 99;
  g.lamps = g.lamps.filter(() => !r.chance(.1 * k));
  const look = LOOKS[last ? r.pick(["red", "organ", "white", "sketch", "matrix", "signal", "black"]) : null];
  for (const room of g.rooms) if (look) { room.look = look; room.light = look.light; }
}
