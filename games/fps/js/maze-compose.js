/**
 * Rooms nobody designed, for the Zombie Arena maze. A made-up room is a floor plan, inner walls, a ceiling, one
 * arrangement of furniture and an idea or two, each drawn from the few its realm uses (maze-realms.js), so the rooms of one
 * realm are cousins and there are more of them than anybody will walk through.
 *
 * Every table maps a name to [level, weight, function]. `level` is when it may first turn up. Add an entry and it is in
 * the game. Pure functions of the chunk's random numbers, like everything else the maze is made from.
 */
import { PLANTS, addDrum, addScreen, makeCorners, makeLand, makeRoof, makeWalls, plant } from "./maze-forms.js?v=20261224-brickshade-v1";

const N = 15, CELL = 52 / N, U = .3;
const col = (i) => i % N, row = (i) => (i / N) | 0;

/** The measures of a room its plans are drawn with: x and y in cells from its corner. */
function measure(room, r) {
  const { w, h } = room, turned = w > h;
  return { w, h, r, turned, L: Math.max(w, h), W: Math.min(w, h), mx: (w - 1) / 2, my: (h - 1) / 2,
    x: (i) => col(i) - room.x, y: (i) => row(i) - room.y,
    a: (i) => (turned ? col(i) - room.x : row(i) - room.y), b: (i) => (turned ? row(i) - room.y : col(i) - room.x),
    ring: (i) => Math.min(col(i) - room.x, row(i) - room.y, room.x + w - 1 - col(i), room.y + h - 1 - row(i)) };
}

// ── Floors ──────────────────────────────────────────────────────────────────────────────
// A function gives the height wanted at a cell (units of 0.3 m); it is then pressed down until no two cells side by side
// differ by more than one, which a body walks up without stairs. `zones` cuts the room into parts at heights of their own
// instead, and maze-world.js finds stairs between them.
const FLOORS = {
  flat: [0, 5, () => () => 0],
  sunken: [0, 2, (F) => { const k = F.r.int(1, 3); return (i) => -Math.min(k, F.ring(i)); }],
  raised: [0, 2, (F) => { const k = F.r.int(1, 3); return (i) => Math.min(k, F.ring(i)); }],
  incline: [0, 2, (F) => { const e = F.r.int(1, 2); return (i) => Math.floor(F.a(i) / e); }],
  corner: [1, 1, (F) => { const e = F.r.int(1, 2); return (i) => Math.floor((F.x(i) + F.y(i)) / e); }],
  checker: [2, 1, () => (i) => (col(i) + row(i)) % 2],
  furrows: [1, 1, (F) => { const e = F.r.int(1, 2); return (i) => Math.floor(F.a(i) / e) % 2; }],
  causeway: [2, 1, (F) => { const m = F.r.int(0, F.W - 1); return (i) => -Math.min(2, Math.abs(F.b(i) - m)); }],
  gutter: [1, 1, (F) => { const m = F.r.int(1, Math.max(1, F.W - 2)); return (i) => (F.b(i) === m ? -1 : 0); }],
  saddle: [4, 1, (F) => (i) => Math.round(Math.abs(F.x(i) - F.mx) - Math.abs(F.y(i) - F.my))],
  moat: [3, 1, () => null],
  peaks: [5, 1, (F) => { const p = [0, 1, 2].map(() => [F.r.int(0, F.w - 1), F.r.int(0, F.h - 1), F.r.int(2, 4)]); return (i) => Math.max(0, ...p.map(([x, y, k]) => k - Math.max(Math.abs(F.x(i) - x), Math.abs(F.y(i) - y)))); }],
  hollows: [6, 1, (F) => { const p = [0, 1, 2].map(() => [F.r.int(0, F.w - 1), F.r.int(0, F.h - 1), F.r.int(2, 4)]); return (i) => -Math.max(0, ...p.map(([x, y, k]) => k - Math.max(Math.abs(F.x(i) - x), Math.abs(F.y(i) - y)))); }],
  drift: [7, 1, (F) => { const u = F.r() * 6, v = F.r() * 6; return (i) => Math.round(1.6 * Math.sin(F.x(i) * .9 + u) + 1.6 * Math.sin(F.y(i) * .8 + v)); }],
  broken: [9, 1, (F) => { const m = new Map(); return (i) => { if (!m.has(i)) m.set(i, F.r.int(0, 2)); return m.get(i); }; }],
  spiral: [11, 1, (F) => (i) => Math.floor((Math.atan2(F.y(i) - F.my, F.x(i) - F.mx) + Math.PI) / 6.284 * 6)],
  stage: [0, 2, (F, z) => { const n = F.r.int(1, 2), k = F.r.int(3, 5); z((i) => (F.a(i) >= F.L - n ? 1 : 0), [0, k]); }],
  split: [1, 2, (F, z) => { const m = F.r.int(2, Math.max(2, F.L - 2)), k = F.r.pick([-6, -5, -4, 4, 5, 6]); z((i) => (F.a(i) >= m ? 1 : 0), [0, k]); }],
  steps3: [3, 1, (F, z) => { const k = F.r.int(3, 5); z((i) => Math.min(2, Math.floor(F.a(i) * 3 / F.L)), [0, k, k * 2]); }],
  valley: [5, 1, (F, z) => { const k = F.r.int(3, 5), m = Math.max(1, Math.floor(F.L / 3)); z((i) => (F.a(i) < m ? 0 : F.a(i) >= F.L - m ? 2 : 1), [0, -k, 0]); }],
  pitch: [6, 1, (F, z) => { const k = F.r.int(4, 6); z((i) => (F.ring(i) >= 1 ? 1 : 0), [0, -k]); }],
  mesa: [8, 1, (F, z) => { const k = F.r.int(3, 6); z((i) => (F.ring(i) >= Math.max(1, Math.floor(F.W / 3)) ? 1 : 0), [0, k]); }],
  quarters: [10, 1, (F, z) => { const k = F.r.int(3, 5); z((i) => (F.x(i) > F.mx ? 1 : 0) + (F.y(i) > F.my ? 2 : 0), F.r.shuffle([0, k, k, k * 2])); }],
  loft: [2, 1, (F, z) => { const m = F.r.int(1, 2); z.deck((i) => F.a(i) < m, F.r.int(9, 11)); }],
  bridge: [2, 1, (F, z) => { const m = F.r.int(1, Math.max(1, F.L - 2)); z.deck((i) => F.a(i) === m, F.r.int(9, 11)); }],
  crossed: [8, 1, (F, z) => { const m = F.r.int(1, Math.max(1, F.L - 2)), k = F.r.int(1, Math.max(1, F.W - 2)); z.deck((i) => F.a(i) === m || F.b(i) === k, F.r.int(9, 11)); }],
  balcony: [4, 1, (F, z) => { z.deck((i) => F.ring(i) === 0 && (F.a(i) === 0 || F.b(i) === 0), F.r.int(9, 11)); }],
};

/** Floor heights and the height of the ceiling. */
export function planMade(g, room, r) {
  const R = room.alien || g.realm, F = measure(room, r), own = R && (!room.stray || room.alien), big = room.cells.length;
  const from = (table, list) => { const l = own && list?.length ? list : Object.keys(table).filter((k) => table[k][0] <= (R ? R.level + 10 : 4)); return r.weigh(l.map((k) => [k, table[k][1]])); };
  const mix = room.mix = { floor: room.level0 || !room.rect ? "flat" : from(FLOORS, R?.floors), top: from(TOPS, R?.tops), inner: from(INNERS, R?.inners), pattern: from(PATTERNS, R?.patterns), ideas: [from(IDEAS, R?.ideas), from(IDEAS, R?.ideas)] };
  if (F.W < 3 && ["pitch", "mesa", "quarters", "crossed", "balcony", "moat"].includes(mix.floor)) mix.floor = "flat";
  if (F.L < 4 && FLOORS[mix.floor][2].length > 1) mix.floor = "flat";
  room.tall = r.pick([2.7, 3, 3.6, 4.5, 4.5, 5.4, 6.6]) * (big > 24 ? r.pick([1, 1.4]) : 1);
  let deck = 0;
  const zones = (part, heights) => {
    const sets = heights.map(() => []); for (const i of room.cells) { const k = part(i); g.rel[i] = heights[k]; sets[k].push(i); }
    for (const s of sets) if (s.length) g.addZone(room, s);
    const lo = Math.min(...heights), hi = Math.max(...heights); room.tall = Math.max(room.tall, 2.7 + hi * U); room.span = [lo, hi];
  };
  zones.deck = (on, lift) => { const cells = room.cells.filter(on); if (cells.length < room.cells.length) { g.addZone(room, cells, 1, lift); room.exits = cells; deck = lift; } };
  const f = FLOORS[mix.floor][2](F, zones);
  if (mix.floor === "moat") { for (const i of room.cells) g.rel[i] = F.ring(i) === 1 ? -1 : 0; room.wetCells = room.cells.filter((i) => F.ring(i) === 1); }
  else if (typeof f === "function") {
    for (const i of room.cells) g.rel[i] = f(i);
    for (let pass = 0, moved = true; moved && pass < 24; pass++) { moved = false; for (const i of room.cells) for (let s = 0; s < 4; s++) { const j = g.next(i, s); if (j >= 0 && g.room[j] === room.id && g.rel[i] > g.rel[j] + 1) { g.rel[i] = g.rel[j] + 1; moved = true; } } }
  }
  if (own && R.tall !== 1) room.tall = Math.max(2.4, Math.min(18, room.tall * R.tall));
  if (deck) room.tall = Math.max(room.tall, deck * U + 2.6);
  const top = TOPS[mix.top][2]; if (top) top(room, F, g);
  if (own && R.bent < .3) room.calm = room.calm || 0;
}

// ── Ceilings ────────────────────────────────────────────────────────────────────────────
const shaped = (kinds) => (g, room, r) => { if (g.ceil[room.cells[0]] - g.level[room.cells[0]] * U < 3.8) for (const i of room.cells) g.ceil[i] += r.range(1.4, 3); return makeRoof(g, room, kinds, 2.6, r, { per: r.pick([1, 1, 2]) }); };
const TOPS = {
  plain: [0, 6, null], low: [0, 2, (room) => { room.tall = Math.max(2.35, Math.min(room.tall, 2.5)); }], high: [0, 2, (room, F) => { room.tall *= F.r.range(1.4, 2); }],
  coffers: [0, 2, (room, F) => { const t = room.tall, k = F.r.range(.4, 1.2); room.tallAt = (i) => t + ((col(i) + row(i)) % 2 ? k : 0); }],
  ribs: [1, 2, (room, F) => { const t = room.tall, k = F.r.range(.4, 1.6); room.tallAt = (i) => t + (F.a(i) % 2 ? k : 0); }],
  well: [1, 2, (room, F) => { const t = room.tall, k = F.r.range(3, 9), n = Math.max(1, Math.floor(F.W / 3)); room.tallAt = (i) => t + (F.ring(i) >= n ? k : 0); }],
  descending: [1, 2, (room, F) => { const t = room.tall + 1.6, lo = Math.min(room.tall, 2.5); room.tallAt = (i) => t + (lo - t) * F.a(i) / Math.max(1, F.L - 1); }],
  canyon: [2, 1, (room, F) => { const t = Math.min(room.tall, 3.3), m = F.r.int(0, F.W - 1), k = F.r.range(5, 13); room.tallAt = (i) => t + (F.b(i) === m ? k : 0); }],
  sky: [3, 1, (room, F) => { room.tall = F.r.range(11, 21); }],
  lid: [4, 1, (room, F) => { const t = room.tall + 1.5; room.tallAt = (i) => (F.ring(i) >= 1 ? 2.6 : t); }],
  ziggurat: [3, 1, (room, F) => { const t = Math.min(room.tall, 3.6), k = F.r.range(.5, 1.3); room.tallAt = (i) => t + F.ring(i) * k; }],
  holes: [5, 1, (room, F) => { const t = Math.min(room.tall, 4), set = new Set(room.cells.filter(() => F.r.chance(.22))), k = F.r.range(2, 8); room.tallAt = (i) => t + (set.has(i) ? k : 0); }],
  chimney: [6, 1, (room, F) => { const t = Math.min(room.tall, 4), one = F.r.pick(room.cells); room.tallAt = (i) => t + (i === one ? 24 : 0); }],
  echoing: [7, 1, (room, F, g) => { const t = room.tall; room.tallAt = (i) => t - Math.min(t - 2.6, Math.max(-3, g.rel[i] * U * 2)); }],
  stairs: [8, 1, (room, F) => { const t = Math.min(room.tall, 3); room.tallAt = (i) => t + (F.x(i) + F.y(i)) * .45; }],
  ragged: [10, 1, (room, F) => { const m = new Map(room.cells.map((i) => [i, F.r.range(0, 2.8)])), t = Math.min(room.tall, 3.4); room.tallAt = (i) => t + m.get(i); }],
  vault: [0, 3, null, 1],
};
/** Curves: a shaped roof, corners and walls, from what the realm builds with. */
export function bendMade(g, room, r) {
  const R = room.alien || g.realm, own = R && (!room.stray || room.alien), top = room.mix?.top, bent = own ? R.bent : .5;
  if (top === "vault" || r.chance(bent * .5)) shaped(own ? r.pick(R.roofs) : r.pick(["barrel", "dome", "groin", "tent", "sag", "wave"]))(g, room, r);
  if (room.rect && r.chance(bent * .7)) makeCorners(g, room, own ? R.corners : "round", r, r.pick([.45, 1]));
  else if (room.rect && r.chance(bent * .5)) makeWalls(g, room, own ? r.pick(R.walls) : "wave", r.range(.25, .95), r);
  if (room.rect && room.w > 2 && room.h > 2 && !room.roof && (own && R.land ? r.chance(.6) : r.chance(bent * .12))) makeLand(g, room, own && R.land || r.pick(["mound", "lumps", "wave"]), r.range(.5, 1.3), r);
}

// ── Inner walls ─────────────────────────────────────────────────────────────────────────
/** All pairs of cells side by side inside the room, with the side they share: 0 east, 2 south. */
function seams(d, F, make) { for (const i of d.room.cells) for (const s of [0, 2]) { const j = d.g.next(i, s); if (j >= 0 && d.g.room[j] === d.room.id && Math.abs(d.g.level[i] - d.g.level[j]) <= 1) make(i, j, s); } }
/** Is the seam (i, s) one that crosses the long way of the room (bodies going along it pass through)? */
const across = (F, s) => (F.turned ? s === 0 : s === 2);
const doorOf = (d, r) => (d.R ? r.weigh(d.R.doors) : r.pick(["framed", "arch", "slit", "round", "skew"]));
const INNERS = {
  none: [0, 6, () => {}],
  columns: [0, 3, (d, F, r) => { const half = r.pick([.2, .28, .4]); for (const v of d.vertices()) d.column(v, half); }],
  colonnade: [0, 2, (d, F, r) => { const half = r.pick([.22, .32]); for (const v of d.vertices()) { const b = F.b(v); if (b === 1 || b === F.W - 1) d.column(v, half); } }],
  few: [1, 1, (d, F, r) => { for (const v of d.vertices()) if (r.chance(.3)) d.column(v, r.pick([.2, .3, .42])); }],
  bays: [0, 2, (d, F, r) => { const k = r.int(2, 3), kind = doorOf(d, r); seams(d, F, (i, j, s) => { if (across(F, s) && F.a(i) % k === k - 1) d.a.partition(i, s, { door: kind }); }); }],
  lows: [0, 2, (d, F, r) => { const top = r.pick([1.05, 1.5]), k = r.int(1, 2); seams(d, F, (i, j, s) => { if (across(F, s) && F.a(i) % k === 0 && F.b(i) !== F.a(i) % F.W) d.a.partition(i, s, { top: d.a.floorAt(i) + top }); }); }],
  onewall: [1, 2, (d, F, r) => { const m = r.int(0, F.L - 2), hole = r.int(0, F.W - 1), kind = doorOf(d, r); seams(d, F, (i, j, s) => { if (across(F, s) && F.a(i) === m) d.a.partition(i, s, F.b(i) === hole ? { door: kind } : {}); }); }],
  nave: [2, 1, (d, F, r) => { const kind = doorOf(d, r); seams(d, F, (i, j, s) => { if (!across(F, s) && (F.b(i) === 0 || F.b(i) === F.W - 2)) d.a.partition(i, s, { door: kind }); }); }],
  comb: [2, 1, (d, F, r) => { const top = r.chance(.5) ? {} : { top: d.a.floorAt(d.room.cells[0]) + 2.4 }; seams(d, F, (i, j, s) => { if (!across(F, s)) return; const k = F.a(i); if (k % 2 === 0 && (k % 4 ? F.b(i) > 0 : F.b(i) < F.W - 1)) d.a.partition(i, s, top); }); }],
  crosswall: [2, 1, (d, F, r) => { const kind = doorOf(d, r), x = Math.floor(F.mx), y = Math.floor(F.my); seams(d, F, (i, j, s) => { if (s === 0 && F.x(i) === x || s === 2 && F.y(i) === y) d.a.partition(i, s, (s ? F.x(i) : F.y(i)) % 2 === 0 ? { door: kind } : {}); }); }],
  box: [3, 1, (d, F, r) => { const n = Math.max(1, Math.floor(F.W / 3)), kind = doorOf(d, r), top = r.chance(.5) ? { top: d.a.floorAt(d.room.cells[0]) + 2.6 } : {}; seams(d, F, (i, j, s) => { const p = F.ring(i) >= n, q = F.ring(j) >= n; if (p !== q) d.a.partition(i, s, r.chance(.5) ? { ...top, door: kind } : top); }); }],
  slots: [4, 1, (d, F, r) => { const kind = doorOf(d, r); seams(d, F, (i, j, s) => { if (r.chance(.26)) d.a.partition(i, s, r.chance(.6) ? { door: kind } : {}); }); }],
  hedge: [4, 1, (d, F, r) => { const top = r.pick([.9, 1.5, 2.3]); seams(d, F, (i, j, s) => { if (r.chance(.3)) d.a.partition(i, s, { top: d.a.floorAt(i) + top }); }); }],
  planted: [4, 2, (d, F, r) => { d.bladeHigh = r.chance(.35) ? r.pick([1.3, 2.4]) : 0; const kind = r.pick(PLANTS); d.a.shape(d.room, () => plant(d, kind)); }],
  glazed: [6, 1, (d, F, r) => { const m = r.int(1, 2); seams(d, F, (i, j, s) => { if (!across(F, s) || F.a(i) % (m + 1) !== m) return; if (F.b(i) % 2) d.a.partition(i, s, { door: "wide" }); else if (d.a.partition(i, s)) d.a.cut(i, s, .5, CELL - .5, d.a.floorAt(i) + .9, d.a.floorAt(i) + 2.1, "window"); }); }],
  gates: [7, 1, (d, F, r) => { const kind = doorOf(d, r), top = d.a.floorAt(d.room.cells[0]) + 3.1; seams(d, F, (i, j, s) => { if (across(F, s)) d.a.partition(i, s, { door: kind, top }); }); }],
  piers: [8, 1, (d, F, r) => { seams(d, F, (i, j, s) => { if (across(F, s) && (F.a(i) + F.b(i)) % 2) d.a.partition(i, s); }); }],
  nested: [9, 1, (d, F, r) => { const kind = doorOf(d, r); let k = 0; seams(d, F, (i, j, s) => { if (F.ring(i) !== F.ring(j)) d.a.partition(i, s, ++k % 3 === 0 ? { door: kind } : {}); }); }],
  drum: [9, 1, (d, F, r) => { const { g, room } = d, x = g.ox + (room.x + room.w / 2) * CELL, z = g.oz + (room.y + room.h / 2) * CELL, rad = F.W * CELL * .32, open = r() * 6; d.a.shape(room, () => { for (const t of [0, Math.PI]) { const P = []; for (let k = 0; k <= 14; k++) { const q = open + t + .45 + (Math.PI - .9) * k / 14; P.push([x + Math.cos(q) * rad, z + Math.sin(q) * rad]); } addScreen(g, room, P, { t: .26, soft: 1, high: r.pick([0, 2.6]) }); } }); }],
  teeth: [11, 1, (d, F, r) => { const { g, room, a } = d, H = g.ceil[room.cells[0]]; d.a.shape(room, () => { for (const v of d.vertices()) if (r.chance(.6)) { const y = a.floorAt(v); addDrum(g, room, a.x(v, 0), a.z(v, 0), y - .3, [[0, .95], [Math.min(H - y - .4, r.range(1.2, 4)), .04]], { sides: 4, turn: r() }); } }); }],
  honeycomb: [14, 1, (d, F, r) => { const kind = doorOf(d, r); seams(d, F, (i, j, s) => { if (r.chance(.8)) d.a.partition(i, s, r.chance(.82) ? { door: kind } : {}); }); }],
  ribsout: [13, 1, (d, F, r) => { const top = d.a.floorAt(d.room.cells[0]) + r.pick([1.2, 2.6]); seams(d, F, (i, j, s) => { if (across(F, s) && (F.b(i) === 0 || F.b(i) === F.W - 1) && F.W > 2) d.a.partition(i, s, { top }); }); }],
};

// ── Arrangements ────────────────────────────────────────────────────────────────────────
// Furniture stands on the half-cell grid, two places each way in a cell: that is what lies clear of the lines bodies walk.
// A pattern says whether a place is used and in what order they come (for things that grow along a row).
const PATTERNS = {
  file: [0, 3, (F) => { const c = F.r.int(0, F.B - 1); return (a, b) => b === c && a; }],
  files: [0, 2, (F) => { const k = F.r.int(2, 3), o = F.r.int(0, 1); return (a, b) => b % k === o % k && a + b * .01; }],
  lattice: [0, 3, (F) => { const k = F.r.int(2, 3); return (a, b) => a % k === 0 && b % k === 0 && a + b; }],
  circle: [0, 3, (F) => { const q = Math.min(F.A, F.B) * F.r.range(.28, .46); return (a, b) => Math.abs(Math.hypot(a - F.ma, b - F.mb) - q) < .62 && Math.atan2(b - F.mb, a - F.ma) + 4; }],
  cluster: [0, 2, (F) => { const x = F.r.range(1, F.A - 2), y = F.r.range(1, F.B - 2), k = F.r.range(1.6, 2.7); return (a, b) => { const q = Math.hypot(a - x, b - y); return q < k && q; }; }],
  rim: [0, 2, (F) => (a, b) => (a === 0 || b === 0 || a === F.A - 1 || b === F.B - 1) && Math.atan2(b - F.mb, a - F.ma) + 4],
  checks: [1, 2, () => (a, b) => (a + b) % 2 === 0 && a],
  diagonal: [1, 2, (F) => { const k = F.B / F.A, f = F.r.chance(.5); return (a, b) => Math.abs((f ? F.A - 1 - a : a) * k - b) < .7 && a; }],
  corners: [1, 1, (F) => (a, b) => (a < 2 || a > F.A - 3) && (b < 2 || b > F.B - 3) && a + b],
  few: [0, 2, (F) => (a, b) => F.r.chance(.14) && a],
  cross: [2, 1, (F) => { const x = Math.round(F.ma), y = Math.round(F.mb); return (a, b) => (a === x || b === y) && Math.hypot(a - x, b - y); }],
  saltire: [3, 1, (F) => { const k = F.B / F.A; return (a, b) => Math.min(Math.abs(a * k - b), Math.abs((F.A - 1 - a) * k - b)) < .6 && a; }],
  wedge: [3, 1, (F) => (a, b) => a * F.B <= b * F.A && a % 2 === 0 && b],
  half: [2, 1, (F) => { const f = F.r.chance(.5); return (a, b) => (f ? a < F.A / 2 : a >= F.A / 2) && (a + b) % 2 === 0 && a; }],
  wave: [4, 1, (F) => { const p = F.r() * 6, q = F.r.range(.5, 1); return (a, b) => Math.abs(F.mb + Math.sin(a * q + p) * F.B * .32 - b) < .6 && a; }],
  coil: [6, 1, (F) => { const p = F.r() * 6; return (a, b) => { const x = a - F.ma, y = b - F.mb, q = Math.hypot(x, y), t = ((Math.atan2(y, x) + p) / 6.283 + 9) % 1; return Math.abs(((q / 2.2 - t) % 1 + 1.5) % 1 - .5) < .24 && q; }; }],
  target: [5, 1, (F) => (a, b) => Math.round(Math.hypot(a - F.ma, b - F.mb)) % 3 === 1 && Math.hypot(a - F.ma, b - F.mb)],
  thinning: [4, 1, (F) => (a) => F.r.chance((1 - a / F.A) ** 1.6 * .8) && a],
  arc: [3, 1, (F) => { const q = Math.min(F.A, F.B) * .42; return (a, b) => a <= F.ma + .6 && Math.abs(Math.hypot(a - F.ma, b - F.mb) - q) < .62 && b; }],
  allbut: [8, 1, (F) => { const x = F.r.int(1, F.A - 2), y = F.r.int(1, F.B - 2); return (a, b) => Math.max(Math.abs(a - x), Math.abs(b - y)) > 1 && a % 2 === 0 && a; }],
};
const TURNS = ["in", "in", "out", "same", "same", "point", "along", "any"];
/** Set out many of one thing. */
function arrange(d, r, name, use, o = {}) {
  const { room, a } = d, F = { r, A: room.w * 2, B: room.h * 2 }; F.ma = (F.A - 1) / 2; F.mb = (F.B - 1) / 2;
  const test = PATTERNS[name][2](F), list = [];
  for (const i of room.cells) { if (!d.free(i)) continue; for (let q = 0; q < 4; q++) { const p = (col(i) - room.x) * 2 + (q & 1), w = (row(i) - room.y) * 2 + (q >> 1), t = test(p, w); if (t !== false) list.push([t, i, a.x(i, .25 + (q & 1) * .5), a.z(i, .25 + (q >> 1) * .5)]); } }
  if (!list.length) return 0;
  list.sort((p, q) => p[0] - q[0]);
  const most = o.most || Math.min(26, 8 + room.cells.length * .7), step = Math.max(1, list.length / most), kind = o.kind || d.kit(use), v = r.int(0, 11), alike = r.chance(.7), turn = o.turn || r.pick(TURNS), way = r.int(0, 3) * Math.PI / 2;
  const mid = [a.x(room.cells[0], 0) + (room.w / 2) * CELL, a.z(room.cells[0], 0) + (room.h / 2) * CELL], aim = turn === "point" ? d.centreOf(r.pick(room.cells)) : mid, grow = o.grow ?? (d.depth >= 4 && r.chance(.18) ? r.pick([-1, 1]) : 0);
  // One of them is missing, or is not like the others, or is looking the other way.
  const n = Math.ceil(list.length / step), odd = n > 4 && r.chance(.4) ? r.int(1, n - 2) : -1, how = r.int(0, 2); let made = 0;
  for (let k = 0; k * step < list.length; k++) {
    const [, i, x, z] = list[Math.floor(k * step)]; if (k === odd && how === 0) continue;
    let yaw = turn === "same" ? way : turn === "along" ? (room.w > room.h ? Math.PI / 2 : 0) : turn === "any" ? r() * 6.28 : Math.atan2(aim[0] - x, aim[1] - z) + (turn === "out" ? Math.PI : 0); if (k === odd && how === 1) yaw += Math.PI;
    const t = k / Math.max(1, n - 1);
    if (d.put(k === odd && how === 2 ? d.kit(use === "seat" ? "small" : "seat") : kind, i, x, z, yaw, { v: alike ? v : v + k, ...(grow ? { scale: .45 + 1.35 * (grow > 0 ? t : 1 - t) } : {}), ...(o.up ? { up: o.up } : {}) })) made++;
  }
  return made;
}

// ── Ideas ───────────────────────────────────────────────────────────────────────────────
const tallOf = (d, i = d.middle()) => d.g.ceil[i] - d.a.floorAt(i);
const IDEAS = {
  shrine: [0, 2, (d, r) => { const i = d.middle(); d.centre(d.kit(r.pick(["small", "seat", "big"])), i); for (const k of [0, 1, 2]) d.ember(r.pick(d.room.cells), d.R?.hue || 0xffb060); }],
  gathering: [0, 2, (d, r) => { d.end(d.kit(r.pick(["screen", "seat", "store"]))); arrange(d, r, "files", "seat", { turn: "same", most: 14 }); }],
  frames: [0, 2, (d, r) => d.walls(d.kit("wall"), r.int(5, 12), { v: r.int(0, 11) })],
  salon: [2, 1, (d, r) => { for (const up of [.9, 1.9, 2.9, 3.9, 4.9]) if (up < tallOf(d) - .7) d.walls("picture", r.int(3, 6), { up }); }],
  standing: [0, 2, (d, r) => d.wallLine(d.kit("store"), r.int(4, 12), { v: r.int(0, 11), twice: r.chance(.4) })],
  waitinghere: [0, 1, (d, r) => { d.wallLine(d.kit("seat"), r.int(4, 10), { v: r.int(0, 11) }); d.walls("clock", 1); }],
  seconddoors: [0, 1, (d, r) => { for (let k = 0; k < 4; k++) d.walls("fdoor", 1, { up: r.range(.6, Math.max(.7, tallOf(d) - 2.6)) }); }],
  skylights: [0, 1, (d, r) => { const up = r.pick([1.8, 2.4]); d.walls("skywin", r.int(2, 6), { up, v: r.pick([0, 1, 2]) }); }],
  rugs: [0, 1, (d, r) => { const k = r.int(2, 3); for (const i of d.room.cells) if ((col(i) + row(i)) % k === 0) d.flat("rug", i, r.int(0, 1) * Math.PI / 2, { v: 3 }); }],
  lampposts: [0, 1, (d, r) => arrange(d, r, "file", "small", { kind: "flamp", most: 7, turn: "same" })],
  oneseat: [0, 2, (d, r) => { const s = r.pick(d.sides().concat([[d.middle(), 3]])); d.wallSpot(d.kit("seat"), s[0], s[1], CELL / 2, { turn: Math.PI }, .5); }],
  island: [0, 2, (d, r) => { d.landmark(d.kit("big"), { high: 5 }); d.scatter([d.kit("seat")], 4, { face: d.centreOf(d.middle()) }); }],
  exhibits: [1, 2, (d, r) => { const kind = d.kit(r.pick(["big", "small"])), v = r.int(0, 11); let n = 0; for (const i of d.vertices()) if ((col(i) + row(i)) % 2 === 0 && n++ < 9) { d.put(kind, i, d.a.x(i, 0), d.a.z(i, 0), 0, { v: v + n }); if (n % 2) d.lamp("roof", i, { vertex: 1, drop: 1 }); } }],
  feast: [1, 1, (d, r) => { const kind = d.kit("table"), seat = d.kit("seat"); for (const i of d.vertices()) { const x = d.a.x(i, 0), z = d.a.z(i, 0); if (!r.chance(.6) || !d.put(kind, i, x, z, 0)) continue; for (const [p, q] of [[1.05, 0], [-1.05, 0], [0, 1.05], [0, -1.05]]) d.putAt(seat, x + p, z + q, Math.atan2(-p, -q)); } }],
  windowsin: [1, 1, (d, r) => d.windows(r.int(2, 5), .7, r.pick([.9, 1.4, 3]))],
  hanging: [1, 1, (d, r) => { const kind = d.kit("hang"); let n = 0; for (const i of r.shuffle(d.room.cells.slice())) if (n < 4 && tallOf(d, i) > 4.2) { d.hang(kind, i, r.range(2.9, tallOf(d, i) - .9)); n++; } }],
  parade: [2, 1, (d, r) => { const kind = d.kit("big"), v = r.int(0, 11), yaw = r.int(0, 3) * Math.PI / 2; for (let k = 0; k < 5; k++) d.landmark(kind, { v, high: 5 }, -1, yaw); }],
  rowofdoors: [2, 1, (d, r) => arrange(d, r, r.pick(["file", "diagonal"]), "big", { kind: "door", turn: r.pick(["along", "same"]), most: 9 })],
  court: [2, 1, (d, r) => { const kind = d.kit("tree"); for (const i of d.vertices()) if (r.chance(.45)) d.put(kind, i, d.a.x(i, 0), d.a.z(i, 0), r() * 6, { high: Math.min(5, tallOf(d, i) - .4) }); }],
  lowwindows: [3, 1, (d, r) => d.walls("skywin", 6, { up: .78, v: r.pick([0, 2]) })],
  upthewall: [3, 1, (d, r) => { const kind = d.kit("wall"), top = tallOf(d) - .8; for (let up = 1.6; up < Math.min(top, 14); up += 1.35) d.walls(kind, 3, { up }); }],
  giant: [3, 1, (d, r) => d.landmark(d.kit(r.pick(["seat", "small"])), { scale: r.range(2.2, 3.2) })],
  heap: [3, 1, (d, r) => { const x = r.pick(d.vertices()); if (x === undefined) return; const kind = d.kit(r.pick(["small", "seat"])); for (let k = 0; k < 26; k++) { const q = r() * 6.28, t = r() ** .7 * 1.15; d.putAt(kind, d.a.x(x, 0) + Math.cos(q) * t, d.a.z(x, 0) + Math.sin(q) * t, r() * 6, { up: r.range(0, 1.1) * (1 - t / 1.2), v: r.int(0, 11), heap: 1 }); } }],
  model: [4, 1, (d, r) => { const was = d.shrink; d.shrink = .3; arrange(d, r, "cluster", r.pick(["seat", "table", "store"]), { most: 12 }); d.shrink = was; }],
  overhead: [4, 1, (d, r) => { d.flip = 1; arrange(d, r, r.pick(["files", "lattice", "circle"]), r.pick(["seat", "table"]), { most: 12 }); d.flip = 0; }],
  tower: [4, 1, (d, r) => { const x = r.pick(d.vertices()); if (x === undefined) return; const kind = d.kit(r.pick(["seat", "table"])); let up = 0; for (let k = 0; k < 9; k++) { const p = d.put(kind, x, d.a.x(x, 0), d.a.z(x, 0), k * .4, up ? { up } : {}); if (!p) return; up = Math.max(...d.a.boxes(p).map((b) => b[4])) - d.a.floorAt(x) + .004; if (up > tallOf(d, x) - 1) return; } }],
  facingwall: [4, 1, (d, r) => { const kind = d.kit("seat"); for (const [i, s] of r.shuffle(d.sides()).slice(0, 9)) d.wallSpot(kind, i, s, CELL / 2, { turn: Math.PI }, .45); }],
  screensrow: [5, 1, (d, r) => d.wallLine(d.kit("screen"), r.int(3, 7), { glow: .7 })],
  curtains: [5, 1, (d, r) => d.wallLine("curtain", 4, { len: 2.4, high: Math.min(3, tallOf(d) - .4), v: r.int(0, 2) })],
  wayout: [5, 1, (d, r) => { for (const up of [.4, 1.2, 2.3]) d.walls("exit", 3, { up, v: r.int(0, 3) }); }],
  onthewall: [6, 1, (d, r) => d.sideways([d.kit("seat"), d.kit("table"), d.kit("store")], 9)],
  notices: [6, 1, (d, r) => { const v = r.int(0, 7); for (const up of [1.1, 1.6, 2.1]) d.walls("notice", 6, { up, v }); }],
  rungs: [6, 1, (d) => d.wallLine("rungs", 5)],
  twins: [7, 1, (d, r) => { const kind = d.kit("big"), v = r.int(0, 11), i = r.pick(d.room.cells), j = (2 * d.room.y + d.room.h - 1 - row(i)) * N + 2 * d.room.x + d.room.w - 1 - col(i); d.landmark(kind, { v, high: 5 }, i, 0); if (j !== i) d.landmark(kind, { v, high: 5 }, j, Math.PI); }],
  balloonsup: [7, 1, (d, r) => d.scatter(["balloon"], r.int(5, 12))],
  barricade: [8, 1, (d, r) => arrange(d, r, "file", "store", { turn: "along", most: 12 })],
  chalk: [8, 1, (d, r) => { for (let k = 0; k < 5; k++) d.flat("hopscotch", d.any(), r.int(0, 3) * Math.PI / 2); }],
  swinging: [9, 1, (d) => { if (tallOf(d) > 6) d.hang("pendulum", d.middle(), 2.9); }],
  watchers: [10, 1, (d, r) => arrange(d, r, "rim", "small", { kind: d.R?.has.has("bust") || r.chance(.4) ? "bust" : d.kit("small"), turn: "in", most: 16 })],
  goingnowhere: [11, 1, (d, r) => { for (let k = 0; k < 3; k++) d.landmark("nowhere", { high: r.int(5, 14) }); }],
  growingrow: [12, 1, (d, r) => arrange(d, r, "file", r.pick(["seat", "store", "small"]), { grow: 1, turn: "same" })],
  cinema: [13, 1, (d, r) => { d.wallLine(d.kit("screen"), 3, { glow: 1 }); arrange(d, r, "files", "seat", { turn: "same", most: 20 }); }],
  graves: [16, 1, (d, r) => arrange(d, r, "lattice", "small", { kind: "tomb", turn: "same", most: 18 })],
  dominoes: [18, 1, (d, r) => arrange(d, r, r.pick(["wave", "coil", "circle"]), "big", { kind: "domino", turn: "in", most: 20 })],
  procession: [20, 1, (d, r) => { arrange(d, r, "file", "seat", { turn: "along" }); arrange(d, r, "file", "small", { turn: "along" }); }],
  machinery: [22, 1, (d, r) => { for (let k = 0; k < 4; k++) d.landmark("mmachine", { v: d.R ? d.R.made + k : r.int(0, 9999) * 4 }); }],
  copies: [26, 1, (d, r) => { const kind = d.kit("store"); for (const name of ["rim", "lattice"]) arrange(d, r, name, "store", { kind, most: 16, turn: "same" }); }],
};

/** The furniture of a made-up room. */
export function dressMade(d) {
  const { r, room, a } = d, F = measure(room, r), mix = room.mix;
  if (mix.inner !== "none" && room.rect && F.W > 1) a.walls(room, () => INNERS[mix.inner][2](d, F, r));
  if (room.wetCells) a.water(room.wetCells, a.floorAt(room.wetCells[0]) + .2, undefined, .3);
  else if (room.span && room.span[0] < 0 && d.depth >= 3 && r.chance(.3)) { const low = room.cells.filter((i) => d.g.rel[i] === room.span[0] && d.g.dir[i] < 0); if (low.length) a.water(low, a.floorAt(low[0]) + r.pick([.2, .45, .7]), undefined, .3); }
  d.rails();
  const big = room.cells.length > 9, busy = r.chance(.72);
  // One clear arrangement, one idea; the second idea is for larger rooms. An empty room now and then lets the next one count.
  if (r.chance(.12)) { IDEAS[mix.ideas[0]][2](d, r); }
  else {
    if (busy) arrange(d, r, mix.pattern, r.weigh([["seat", 6], ["small", 3], ["store", 2], ["table", 2], ["tree", d.R?.land ? 4 : 1]]));
    IDEAS[mix.ideas[0]][2](d, r); if (big && mix.ideas[1] !== mix.ideas[0] && r.chance(.6)) IDEAS[mix.ideas[1]][2](d, r);
  }
  const lamps = r.pick(["grid", "grid", "middle", "line", "sconces"]);
  if (lamps === "grid") d.lampGrid(r.pick(["area", "roof"]), 3, .75); else if (lamps === "middle") d.lamp("area", d.middle(), { drop: 1 }); else if (lamps === "line") for (const i of room.cells) { if (F.b(i) === F.W >> 1 && F.a(i) % 3 === 1) d.lamp("roof", i); } else d.sconces(3);
}

const list = (table) => Object.entries(table).map(([k, q]) => [k, q[0], q[1]]);
/** What there is to choose from: a realm gets a few of each. */
export const VOCABULARY = { floors: list(FLOORS), inners: list(INNERS), tops: list(TOPS), patterns: list(PATTERNS), ideas: list(IDEAS) };
