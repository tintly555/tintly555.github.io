/**
 * The rooms of the Zombie Arena maze: what each kind looks like and what stands in it. maze-world.js lays them out.
 *
 * A kind has a size range in cells (3.47 m each), odds (`once`: never two in a chunk), `plan` (floor heights in 0.3 m units relative to the room,
 * second floors, flights, ceiling) and `dress` (walls inside the room, lamps, furniture). Everything is drawn from the
 * chunk's own random numbers, so a room is the same for every player and every visit. What a kind asks for ("a chair") is
 * what its realm has for that use (`Dress.own`, maze-realms.js), except in the odd room that belongs somewhere else.
 *
 * Rules that keep it playable: nothing solid stands on the lines bodies walk (`Dress.fits` checks each piece against
 * them), nothing hangs lower than a head, and maze-world.js throws away any chunk where a floor cannot be walked to.
 */
import { PROP_KINDS, propParts } from "./maze-props.js?v=20261224-concrete-v1";
import { PLANTS, addScreen, makeCorners, makeLand, makeRoof, makeWalls, plant } from "./maze-forms.js?v=20261224-concrete-v1";
import { MADE, USE, USES } from "./maze-realms.js?v=20261224-concrete-v1";
import { bendMade, dressMade, planMade } from "./maze-compose.js?v=20261226-ladders-v1";
import { ROOMS, holes } from "./maze-places.js?v=20261224-concrete-v1";
export { propParts };

const N = 15, CELL = 52 / N, HW = 0.21, U = 0.3;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
/** Yaw that turns a prop's back to the wall on side s. */
const INWARD = [-Math.PI / 2, Math.PI / 2, Math.PI, 0];

/** Where a cell sits in its room, in the room's own long direction: `a` along, `b` across. */
function frame(room) {
  const turned = room.w > room.h, L = turned ? room.w : room.h, W = turned ? room.h : room.w;
  return {
    L, W, turned,
    a: (i) => (turned ? i % N - room.x : ((i / N) | 0) - room.y),
    b: (i) => (turned ? ((i / N) | 0) - room.y : i % N - room.x),
    cell: (a, b) => (turned ? (room.y + b) * N + room.x + a : (room.y + a) * N + room.x + b),
    /** The side (0..3) that points along the room's length, forward or back, and across it. */
    fore: turned ? 0 : 2, back: turned ? 1 : 3, left: turned ? 3 : 1, right: turned ? 2 : 0,
  };
}
const ringOf = (room, i) => Math.min(i % N - room.x, ((i / N) | 0) - room.y, room.x + room.w - 1 - i % N, room.y + room.h - 1 - ((i / N) | 0));
/** Make cell i a flight that climbs `rise` units toward `side`. */
function stairs(g, i, side, rise) { g.rise[i] = rise; g.dir[i] = side; g.steps[i] = Math.max(2, Math.round(rise * U / 0.178)); g.claim[i] = 1; }
/** The same without steps: a smooth slope. */
function ramp(g, i, side, rise) { stairs(g, i, side, rise); g.steps[i] = 1; }

export const ROOM_TYPES = {
  // ── Put together from parts (maze-compose.js) ─────────────────────────────────────────
  made: { odds: 1, big: 1, again: 1, w: [4, 7], h: [4, 8], plan: planMade, bend: bendMade, dress: dressMade },
  madelong: { odds: 1, again: 1, w: [2, 3], h: [4, 9], plan: planMade, bend: bendMade, dress: dressMade },
  madesmall: { odds: 1, again: 1, w: [2, 4], h: [2, 4], plan: planMade, bend: bendMade, dress: dressMade },
  madevast: { odds: 1, big: 1, vast: 1, again: 1, w: [8, 11], h: [8, 12], plan: planMade, bend: bendMade, dress: dressMade },
  // ── Set pieces ────────────────────────────────────────────────────────────────────────
  pillars: {
    odds: 5, big: 1, w: [4, 6], h: [4, 7],
    plan(g, room, r) { room.tall = r.pick([4.5, 4.5, 5.4, 6.9]); if (!g.plain && !room.level0 && r.chance(.4)) for (const i of room.cells) if (ringOf(room, i) >= 2) g.rel[i] = 1; },
    dress(d) {
      const { r } = d, half = r.pick([.24, .3, .42]), gap = r.chance(.35);
      for (const v of d.vertices()) if (!gap || r.chance(.72)) d.column(v, half);
      d.lampGrid(r.chance(.6) ? "area" : "roof", 3, .6);
      d.scatter(r.pick([["chair"], ["boxes", "barrel"], ["dchair"], ["fdoor"]]), 3);
    },
  },
  well: {   // a shaft with a gallery round it, far taller than it has any right to be
    odds: 5, big: 1, w: [4, 5], h: [4, 5],
    plan(g, room, r) { room.tall = r.range(11, 17); ring(g, room, r.pick([10, 11, 12])); },
    dress(d) {
      const { r } = d;
      d.rails(); d.windows(3, .5, 6);
      d.hang(r.pick(["moon", "cloud", "cloud"]), d.middle(), r.range(5.2, 7.5));
      d.lamp("roof", d.middle(), { drop: 1 }); d.sconces(2);
      d.walls("fdoor", 2, { up: r.range(5, 7) });
      d.scatter(["dchair", "rtable"], 2);
    },
  },
  pool: {
    odds: 6, big: 1, w: [4, 6], h: [5, 7],
    plan(g, room, r) {
      room.tall = r.pick([4.5, 5.4, 6.6]);
      const basin = room.cells.filter((i) => ringOf(room, i) >= 1), deep = -r.int(4, 5);
      for (const i of basin) g.rel[i] = deep;
      g.addZone(room, basin); room.basin = basin; room.deep = deep;
    },
    dress(d) {
      const { r, room } = d;
      d.a.water(room.basin.filter((i) => d.g.dir[i] < 0 || d.g.level[i] < room.base), (room.base + room.deep) * U + r.pick([.34, .52, .7]));
      d.lampGrid("area", 3, .75); d.wallLine("bench", 2); d.walls("notice", 2, { v: r.pick([0, 1]), up: 1.7 }); d.walls("skywin", 2, { up: 2 });
      if (r.chance(.6)) d.scatter(["chair", "bear"], 2);
    },
  },
  amphi: {
    odds: 5, big: 1, w: [5, 7], h: [5, 7],
    plan(g, room, r) { const k = r.pick([-1, -1, 1]); room.tall = r.range(5.4, 7.5); for (const i of room.cells) g.rel[i] = k * ringOf(room, i); },
    dress(d) {
      const { r } = d, i = d.middle();
      d.lamp("area", i, { drop: 1 }); d.centre(r.pick(["tv", "chair", "piano", "rocker", "armchair", "tvs"]), i); d.sconces(2);
      d.scatter(["chair"], r.int(4, 9), { face: d.centreOf(i) });
    },
  },
  crossing: {   // a bridge over a hall
    odds: 7, big: 1, w: [4, 6], h: [5, 7],
    plan(g, room, r) {
      room.tall = r.range(7.2, 9); const f = frame(room), k = r.int(1, f.L - 2), lift = r.pick([9, 10, 11]);
      const cells = room.cells.filter((i) => f.a(i) === k); g.addZone(room, cells, 1, lift); room.exits = cells;
    },
    dress(d) { const { r } = d; d.rails(); d.lampGrid("roof", 3, .6); d.windows(2, .5, 3); d.scatter(["boxes", "barrel", "shelf", "cone"], 4); d.walls("fdoor", 1, { up: r.range(3, 5) }); },
  },
  gallery: {
    odds: 6, big: 1, w: [4, 6], h: [5, 7],
    plan(g, room, r) {
      room.tall = r.range(6.6, 8.4); const f = frame(room), both = r.chance(.5);
      const cells = room.cells.filter((i) => f.b(i) === 0 || (both && f.a(i) === 0)); g.addZone(room, cells, 1, r.pick([9, 10])); room.exits = cells;
    },
    dress(d) { const { r } = d; d.rails(); d.lampGrid("area", 3, .55); d.wallLine(r.pick(["lockers", "bench", "shelf", "pew"]), 3); d.scatter(["table", "chair", "dchair"], 4); },
  },
  chasm: {
    odds: 5, big: 1, w: [5, 6], h: [7, 9],
    plan(g, room, r) {
      const f = frame(room), t = r.int(2, f.L - 5), deep = -r.pick([8, 9, 10]); room.tall = r.range(5, 7);
      const low = room.cells.filter((i) => f.a(i) >= t && f.a(i) < t + 3), k = r.int(1, f.W - 2);
      for (const i of low) g.rel[i] = deep;
      g.addZone(room, room.cells.filter((i) => f.a(i) < t)); g.addZone(room, room.cells.filter((i) => f.a(i) >= t + 3)); g.addZone(room, low);
      g.addZone(room, low.filter((i) => f.b(i) === k), 1, 0);
    },
    dress(d) { d.rails(.75); d.lampGrid("roof", 3, .6); d.sconces(2); d.scatter(["boxes", "chair", "bear", "tub"], 4); },
  },
  terraces: {
    odds: 6, big: 1, w: [3, 5], h: [6, 8],
    plan(g, room, r) {
      const f = frame(room), step = r.pick([3, 4, 5]), n = Math.floor(f.L / 2); room.tall = 4.5 + step * U * (n - 1) * .8;
      for (let k = 0; k < n; k++) { const cells = room.cells.filter((i) => Math.min(n - 1, f.a(i) >> 1) === k); for (const i of cells) g.rel[i] = step * k; g.addZone(room, cells); }
    },
    dress(d) { const { r } = d; d.lampGrid("area", 3, .6); d.scatter([r.pick(["dchair", "chair", "pew"]), "plant"], 7, { sameWay: 1 }); d.sconces(1); d.walls("exit", 1, { up: 2.3 }); },
  },
  plinths: {   // blocks of floor standing up out of the floor, each with its own stairs and something on top
    odds: 5, big: 1, w: [5, 7], h: [5, 7],
    plan(g, room, r) {
      room.tall = r.range(6.6, 8.5); const inner = r.shuffle(room.cells.filter((i) => ringOf(room, i) >= 1)), taken = [];
      for (const i of inner) {
        if (taken.length >= r.int(2, 4) || taken.some((j) => Math.max(Math.abs(i % N - j % N), Math.abs(((i / N) | 0) - ((j / N) | 0))) < 2)) continue;
        taken.push(i); g.rel[i] = r.pick([4, 5, 6]); g.addZone(room, [i]);
      }
      room.tops = taken;
    },
    dress(d) { const { r, room } = d; for (const i of room.tops) { d.corner(r.pick(["dchair", "fridge", "gclock", "door", "bear", "tv", "flamp", "plant"]), i); d.lamp("roof", i, { drop: 1 }); } d.sconces(1); },
  },
  stairhall: {   // stairs as wide as the room
    odds: 7, big: 1, w: [3, 5], h: [5, 8],
    plan(g, room, r) {
      const f = frame(room), n = f.L >= 7 ? r.int(1, 2) : 1, rise = r.pick([4, 5, 6]), t = r.int(1, f.L - n - 2); room.tall = 4.5 + n * rise * U;
      for (const i of room.cells) {
        const a = f.a(i); g.rel[i] = a < t ? 0 : a >= t + n ? n * rise : (a - t) * rise;
        if (a >= t && a < t + n) stairs(g, i, f.fore, rise);
      }
    },
    dress(d) { const { r } = d; d.lampGrid("area", 3, .7); d.scatter(r.pick([["plant"], ["chair"], ["door"]]), 3); d.sconces(2); d.walls("skywin", 1, { up: 2.2 }); },
  },
  tower: {   // stairs winding up round an open well: a way out at every height
    odds: 6, big: 1, inner: 1, w: [3, 3], h: [3, 3],
    plan(g, room, r) {
      const c = (x, y) => (room.y + y) * N + room.x + x, k = r.pick([4, 5, 6]), hand = r.chance(.5);
      const path = [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2], [1, 2], [0, 2]], side = [0, 2, 1];
      for (let q = 0; q < 7; q++) {
        const [x, y] = path[q], i = hand ? c(x, y) : c(y, x);
        g.rel[i] = Math.floor(q / 2) * k; if (q % 2) stairs(g, i, hand ? side[q >> 1] : [2, 0, 3][q >> 1], k);
      }
      room.tall = 3 * k * U + r.range(3.4, 5);
    },
    dress(d) { d.lamp("roof", d.middle(), { drop: 1 }); d.rails(); d.sconces(2); },
  },
  house: {   // a house, indoors
    odds: 8, big: 1, w: [5, 7], h: [5, 7],
    plan(g, room, r) {
      room.tall = r.range(7.4, 9); const w = r.int(2, Math.min(3, room.w - 3)), h = r.int(2, Math.min(3, room.h - 3));
      const x = room.x + 1 + r.int(0, room.w - w - 2), y = room.y + 1 + r.int(0, room.h - h - 2), step = r.int(0, 1);
      room.house = { x, y, w, h, cells: [] };
      for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) { const i = (y + b) * N + x + a; room.house.cells.push(i); g.rel[i] = step; g.deck[i] = step + 9; g.claim[i] = 2; }
    },
    dress(d) {
      const { r, room, a } = d, { x, y, w, h, cells } = room.house, edge = [];
      for (const i of cells) for (let s = 0; s < 4; s++) if (!cells.includes(d.g.next(i, s))) edge.push([i, s]);
      r.shuffle(edge);
      edge.forEach(([i, s], k) => {
        const top = a.floorAt(i) + 2.95;
        a.partition(i, s, { top, door: k < (edge.length > 9 ? 2 : 1) || (k === 2 && r.chance(.5)) ? "framed" : null });
        if (k > 2 && k % 2) a.cut(i, s, CELL / 2 - .62, CELL / 2 + .62, a.floorAt(i) + .95, a.floorAt(i) + 2.05, "window");
      });
      const long = w >= h, floor = a.floorAt(cells[0]);
      d.raw("gable", d.g.ox + (x + w / 2) * CELL, floor + 2.95, d.g.oz + (y + h / 2) * CELL, long ? 0 : Math.PI / 2, { len: Math.max(w, h) * CELL + .42, high: Math.min(w, h) * CELL + .42, v: r.int(0, 2) });
      d.lamp("roof", r.pick(cells), { warm: 1, flick: r.chance(.4) });
      for (const k of ["bed", "tv", "armchair", "table", "fridge", "radiator"]) d.tryIn(cells, k);
      d.out = cells; d.scatter(["mailbox", "bin", "slamp", "plant", "swing"], 4); d.wallLine("skywin", 2, { up: 2.4 }); d.lampGrid("area", 4, .5);
    },
  },
  street: {
    odds: 7, big: 1, w: [3, 4], h: [8, 12],
    plan(g, room, r) { const f = frame(room); room.tall = r.range(6.6, 9); for (const i of room.cells) if (f.b(i) === 0 || f.b(i) === f.W - 1) g.rel[i] = 1; },
    dress(d) {
      const { r, room } = d, f = frame(room);
      for (let a = 1; a < f.L; a += 3) d.street(f.cell(a, a % 2 ? 0 : f.W - 1), a % 2 ? f.left : f.right);
      d.wallLine("fdoor", 6); d.walls("skywin", 4, { up: 1.75, v: 2 }); d.walls("skywin", 4, { up: 4.6, v: r.pick([1, 2]) });
      d.wallLine(r.pick(["bench", "mailbox"]), 2); d.scatter(["busstop", "bin", "traffic", "booth", "cone", "mailbox"], 6);
      const mid = f.cell(f.L >> 1, 1); d.flat("stripes", mid, f.turned ? Math.PI / 2 : 0, { len: CELL * 1.6 });
    },
  },
  playground: {
    odds: 7, big: 1, w: [4, 6], h: [4, 6],
    plan(g, room, r) { room.tall = r.range(4.8, 7); },
    dress(d) {
      const { r } = d;
      for (const k of r.shuffle(["swing", "slide", "roundabout", "slide", "swing"])) d.atVertex(k);
      d.scatter(["rocker", "bear", "blocks", "bench"], 6); d.lampGrid("area", 3, .5); d.flat("hopscotch", d.any(), r.pick([0, Math.PI / 2])); d.wallLine("skywin", 3, { up: 2.2 });
      if (r.chance(.5)) d.hang("cloud", d.middle(), 3.4);
    },
  },
  giants: {
    odds: 6, big: 1, w: [4, 6], h: [5, 7],
    plan(g, room, r) { room.tall = r.range(8.4, 10.5); },
    dress(d) { const { r } = d, v = r.int(0, 3); d.giant(v); d.lampGrid("roof", 4, .8); d.sconces(2); d.scatter(["bear", "blocks", "dchair"], 4, { v }); },
  },
  lowhall: {   // columns everywhere under a ceiling you could touch
    odds: 5, big: 1, w: [5, 7], h: [5, 7],
    plan(g, room, r) { room.tall = r.pick([2.4, 2.5, 2.7]); },
    dress(d) { const { r } = d; for (const v of d.vertices()) if (r.chance(.8)) d.column(v, .3); d.lampGrid("roof", 3, .55, { flick: .35 }); d.scatter(["bin", "chair", "cone"], 3); },
  },
  cubicles: {
    odds: 6, big: 1, w: [4, 6], h: [5, 7],
    plan(g, room, r) { room.tall = r.pick([2.7, 3, 4.5]); },
    dress(d) {
      const { r, room, a } = d, f = frame(room), v = r.int(0, 2);
      for (const i of room.cells) {
        if (f.b(i) % 2 || f.a(i) === f.L - 1 || r.chance(.12)) continue;
        a.partition(i, f.fore, { top: a.floorAt(i) + 1.55 });
      }
      for (const i of room.cells) if (f.b(i) % 2 === 0 && r.chance(.8)) { if (d.tryIn([i], "desk", { v })) d.tryIn([i], "chair", { v }); if (r.chance(.3)) d.tryIn([i], "cabinet"); }
      d.lampGrid("area", 2, .32, { flick: .3 }); d.walls("clock", 2, { up: 2.2, v: 0 }); d.scatter(["cooler", "plant", "bin"], 2); 
    },
  },
  ward: {
    odds: 6, big: 1, w: [3, 4], h: [5, 8],
    plan(g, room, r) { room.tall = r.pick([3.3, 4.5]); },
    dress(d) { const { r } = d; d.wallLine("bed", 12, { headOn: 1, v: r.int(0, 5) }); d.wallLine("radiator", 2); d.lampGrid("roof", 3, .6, { flick: .3 }); d.walls("clock", 1, { up: 2.1 }); d.walls("skywin", 2, { up: 1.9, v: 2 }); d.scatter(["dchair"], 2); },
  },
  // ── Ordinary rooms ────────────────────────────────────────────────────────────────────
  doors: {   // a passage with far too many doors
    odds: 9, w: [1, 1], h: [5, 9],
    plan(g, room, r) { room.tall = r.pick([2.55, 2.7, 3, 4.5]); },
    dress(d) { const { r } = d, v = r.int(0, 4); d.wallLine("fdoor", 40, { v, twice: 1 }); d.line(r.pick(["roof", "roof", "area"]), 3, { flick: .3 }); d.walls("exit", 1, { up: 2.35 }); },
  },
  shrinking: {
    odds: 6, w: [1, 1], h: [5, 8],
    plan(g, room, r) { const f = frame(room), big = r.range(4.8, 6.6), rev = r.chance(.5); room.tall = big; room.tallAt = (i) => { const t = f.a(i) / (f.L - 1); return big + (2.35 - big) * (rev ? 1 - t : t); }; },
    dress(d) { const { r } = d; d.wallLine(r.pick(["picture", "fdoor", "clock"]), 8, { v: r.int(0, 3), up: null }); d.line("roof", 3); d.end(r.pick(["armchair", "door", "tv", "bear"])); },
  },
  enfilade: {   // a doorway in a doorway in a doorway
    odds: 7, w: [1, 2], h: [5, 9],
    plan(g, room, r) { room.tall = r.pick([3, 4.5, 4.5, 6]); },
    dress(d) {
      const { r, room, a } = d, f = frame(room), kind = r.pick(["framed", "arch", "round", "slit", "skew", "wide", "broken"]);
      for (const i of room.cells) if (f.a(i) < f.L - 1) a.partition(i, f.fore, { door: kind });
      d.line(r.pick(["roof", "area"]), 2, { flick: .15 });
    },
  },
  climb: {   // a passage that keeps going up
    odds: 7, w: [1, 2], h: [5, 9],
    plan(g, room, r) {
      const f = frame(room), k = r.pick([4, 5, 6]), h = r.pick([2.7, 3.3, 4.5]); let level = 0;
      for (let a = 0; a < f.L; a++) { const up = a % 2 === 1 && a < f.L - 1; for (let b = 0; b < f.W; b++) { const i = f.cell(a, b); g.rel[i] = level; if (up) stairs(g, i, f.fore, k); } if (up) level += k; }
      room.tall = h; room.tallAt = (i) => (g.rel[i] + g.rise[i]) * U + h;
    },
    dress(d) { const { r } = d; d.sconces(3); d.line("roof", 4); d.walls(r.pick(["picture", "clock", "fdoor"]), 4, { up: null }); },
  },
  chairs: {
    odds: 7, w: [3, 4], h: [3, 5],
    plan(g, room, r) { room.tall = r.pick([3, 4.5, 4.5, 6]); },
    dress(d) { const { r } = d, i = d.middle(); d.lamp("area", i, { drop: 1 }); d.scatter([r.pick(["chair", "dchair"])], r.int(8, 18), r.chance(.5) ? { sameWay: 1, v: r.int(0, 3) } : { face: d.centreOf(r.pick(d.room.cells)), v: r.int(0, 3) }); if (r.chance(.4)) d.wallLine("tv", 1); },
  },
  waiting: {
    odds: 7, w: [2, 3], h: [3, 5],
    plan(g, room, r) { room.tall = r.pick([2.7, 3, 4.5]); },
    dress(d) { const { r } = d; d.wallLine("bench", 8, { v: r.int(0, 5) }); d.walls("clock", 3, { up: 2.05, v: r.int(0, 2) }); d.walls("notice", 2, { up: 1.65 }); d.lampGrid("area", 2, .6, { flick: .25 }); d.scatter(["plant", "cooler", "rtable"], 3); d.walls("exit", 1, { up: 2.3 }); },
  },
  screens: {
    odds: 6, w: [2, 3], h: [2, 4],
    plan(g, room, r) { room.tall = r.pick([3, 4.5]); },
    dress(d) { const { r } = d; d.wallLine(r.pick(["tvs", "tv", "arcade"]), r.int(2, 5), { glow: 1 }); d.scatter(["armchair"], 1); d.scatter(["flamp", "rtable"], 2); },
  },
  party: {
    odds: 6, w: [2, 4], h: [3, 4],
    plan(g, room, r) { room.tall = r.pick([3, 4.5]); },
    dress(d) { const { r } = d; d.atVertex("cake") || d.scatter(["cake"], 1); d.scatter(["dchair"], 5, { face: d.centreOf(d.middle()) }); d.scatter(["balloon"], r.int(6, 14)); d.walls("notice", 1, { v: 2, up: 1.9 }); d.lamp("roof", d.middle(), { warm: 1 }); },
  },
  parlour: {
    odds: 8, w: [2, 3], h: [2, 4],
    plan(g, room, r) { room.tall = r.pick([2.7, 3, 4.5, 8]); },
    dress(d) { const { r } = d; if (r.chance(.35)) d.flip = 1; d.wallLine("sofa", 1); d.wallLine(r.pick(["piano", "tv", "gclock"]), 1); d.scatter(["armchair", "rtable", "flamp", "plant", "gclock"], 5); d.walls("picture", 3, { up: 1.75 }); d.lamp("roof", d.middle(), { warm: 1 }); d.flat("rug", d.middle(), r.pick([0, Math.PI / 2])); },
  },
  bath: {
    odds: 5, w: [2, 3], h: [2, 4],
    plan(g, room, r) { room.tall = r.pick([2.7, 3, 4.5]); },
    dress(d) { const { r } = d; d.wallLine("sink", r.int(2, 6)); d.wallLine("tub", r.int(1, 4)); d.scatter(["tub", "dchair"], 2); d.lampGrid("roof", 2, .7, { flick: .3 }); d.wallLine("curtain", 1, { len: 1.8, high: 2.1 }); },
  },
  lockers: {
    odds: 6, w: [1, 2], h: [4, 8],
    plan(g, room, r) { room.tall = r.pick([2.7, 3.3, 4.5]); },
    dress(d) { const { r } = d; d.wallLine("lockers", 16, { v: r.int(0, 2), twice: 1 }); d.line("area", 3, { flick: .25 }); d.walls("clock", 1, { up: 2.25 }); d.walls("exit", 1, { up: 2.35 }); d.scatter(["bin"], 1); },
  },
  store: {
    odds: 5, w: [2, 4], h: [3, 5],
    plan(g, room, r) { room.tall = r.pick([3, 4.5]); },
    dress(d) { d.wallLine("shelf", 8); d.scatter(["boxes", "barrel", "shelf", "cabinet"], 6); d.lamp("roof", d.middle()); d.wallLine("shutter", 1); },
  },
  lonely: {   // one thing, in the light, in the middle of nothing
    odds: 9, w: [3, 4], h: [3, 4],
    plan(g, room, r) { room.tall = r.pick([4.5, 6, 8]); if (!room.level0 && r.chance(.3)) for (const i of room.cells) if (ringOf(room, i) >= 1) g.rel[i] = 1; },
    dress(d) { const { r } = d; const v = d.atVertex(r.pick(["door", "booth", "bed", "tub", "fridge", "piano", "gclock", "arcade", "swing", "vending", "rocker", "armchair"]), { v: r.int(0, 7) }); d.lamp("area", v || d.middle(), { drop: 1, vertex: v }); },
  },
  machines: {
    odds: 3, w: [1, 2], h: [3, 5],
    plan(g, room, r) { room.tall = r.pick([2.7, 3, 4.5]); },
    dress(d) { const { r } = d; d.wallLine("vending", r.int(2, 6), { glow: 1 }); d.scatter(["bin", "bench"], 2); },
  },
  lifts: {
    odds: 3, w: [2, 2], h: [2, 5],
    plan(g, room, r) { room.tall = r.pick([2.8, 3.3, 4.5]); },
    dress(d) { d.wallLine("lift", 6, { glow: .3 }); d.lampGrid("area", 2, .5, { flick: .3 }); d.scatter(["plant", "bench"], 2); d.walls("notice", 1, { up: 1.6 }); },
  },
  attic: {   // everything that ought to be on the floor is on the ceiling
    odds: 5, w: [2, 4], h: [3, 4],
    plan(g, room, r) { room.tall = r.range(4, 5); },
    dress(d) { d.flip = 1; d.scatter(["table", "dchair", "armchair", "bed", "rtable", "desk"], 12); d.flip = 0; d.centre("pendantUp", d.middle()); d.sconces(2); d.flat("rug", d.middle(), 0); },
  },
  chapel: {
    odds: 5, w: [3, 3], h: [5, 7],
    plan(g, room, r) { room.tall = r.range(7.5, 11); const f = frame(room); for (const i of room.cells) if (f.a(i) === f.L - 1) g.rel[i] = 1; },
    dress(d) { const f = frame(d.room); d.scatter(["pew"], 14, { yaw: f.turned ? Math.PI / 2 : 0 }); d.windows(2, .4, 4); d.walls("skywin", 3, { up: 4.4, v: 0 }); d.end("tv"); d.lamp("area", f.cell(f.L - 1, 1), { drop: 1 }); d.sconces(1); },
  },
  bedroom: {
    odds: 7, w: [2, 2], h: [2, 3],
    plan(g, room, r) { room.tall = r.pick([2.6, 3, 4.5, 7]); },
    dress(d) { const { r } = d; if (r.chance(.15)) d.flip = 1; d.wallLine("bed", r.pick([1, 1, 2, 3])); d.wallLine(r.pick(["cabinet", "gclock", "shelf"]), 1); d.scatter(["flamp", "bear", "dchair", "blocks", "armchair"], 4); d.flip = 0; d.walls("skywin", 1, { v: r.int(0, 5) }); d.walls("picture", 2); d.flat("rug", d.middle(), r.pick([0, Math.PI / 2])); d.lamp("roof", d.any(), { warm: 1 }); },
  },
  kitchen: {
    odds: 6, w: [2, 2], h: [2, 3],
    plan(g, room, r) { room.tall = r.pick([2.7, 3, 4.5]); },
    dress(d) { const { r } = d; d.wallLine("fridge", r.pick([1, 1, 5])); d.wallLine("sink", 2); d.wallLine("cabinet", 2); d.atVertex("table") || d.scatter(["table"], 1); d.scatter(["dchair"], 4, { face: d.centreOf(d.middle()) }); d.walls("clock", 1); d.walls("skywin", 1); d.lamp("roof", d.middle(), { warm: 1, flick: .3 }); },
  },
  nursery: {
    odds: 6, w: [2, 3], h: [2, 3],
    plan(g, room, r) { room.tall = r.pick([2.7, 3, 5.4]); },
    dress(d) { const { r } = d; d.scatter(["bear"], r.pick([2, 3, 14])); d.scatter(["blocks", "rocker", "chair"], 5); d.flat("hopscotch", d.any(), 0); d.walls("picture", 3, { v: r.int(0, 3), up: 1.2 }); d.walls("skywin", 1, { v: 0 }); d.lamp("roof", d.middle(), { warm: 1 }); if (d.room.tall > 5) d.hang("cloud", d.middle(), 3.3); },
  },
  classroom: {
    odds: 7, w: [3, 4], h: [3, 5],
    plan(g, room, r) { room.tall = r.pick([3, 3.6, 4.5]); },
    dress(d) { const { r } = d, yaw = r.int(0, 3) * Math.PI / 2; d.scatter(["desk"], r.int(5, 12), { yaw, v: 1 }); d.scatter(["chair"], r.int(5, 12), { yaw: yaw + Math.PI }); d.walls("notice", 4, { up: 1.6 }); d.walls("clock", 1, { up: 2.4 }); d.lampGrid("area", 2, .5, { flick: .2 }); d.wallLine("skywin", 2, { up: 1.8, v: 0 }); d.scatter(["cabinet"], 1); },
  },
  arcade: {
    odds: 4, w: [2, 3], h: [3, 5],
    plan(g, room, r) { room.tall = r.pick([2.7, 3, 4.5]); },
    dress(d) { const { r } = d; d.wallLine("arcade", r.int(4, 10), { glow: .4, twice: 1 }); d.scatter(["chair", "bin", "balloon"], 3); d.walls("exit", 1); },
  },
  aisles: {   // shelves in rows, and rows, and rows
    odds: 5, big: 1, w: [5, 6], h: [5, 7],
    plan(g, room, r) { room.tall = r.pick([3.3, 4.5, 6]); },
    dress(d) { const { r } = d, turn = r.pick([0, Math.PI / 2]); for (const i of d.vertices()) for (const k of [-.62, .62]) d.put("shelf", i, d.a.x(i, 0) + (turn ? 0 : k), d.a.z(i, 0) + (turn ? k : 0), turn); d.wallLine("shelf", 5); d.lampGrid("area", 3, .6, { flick: .3 }); d.scatter(["boxes", "cone"], 3); d.walls("exit", 2); },
  },
  // ── Shapes ────────────────────────────────────────────────────────────────────────────
  grove: {   // a hall of columns that are not columns
    odds: 12, big: 1, odd: 1, w: [4, 8], h: [4, 8],
    plan(g, room, r) { room.tall = r.pick([3.3, 4.5, 6, 9, 12]); room.kind = r.pick(PLANTS); },
    dress(d) { const { r, room, a } = d; d.bladeHigh = r.chance(.35) ? r.pick([1.3, 2.4]) : 0; a.shape(room, () => plant(d, room.kind)); d.lampGrid(r.pick(["area", "roof"]), 3, .75); d.sconces(1); d.scatter([r.pick(["dchair", "bear", "bust", "door", "cone", "boxes"])], 2); },
  },
  round: {
    odds: 11, big: 1, odd: 1, w: [3, 5], h: [3, 5],
    plan(g, room, r) { room.tall = r.pick([4.5, 6, 8, 11]); room.calm = 1; },
    bend(g, room, r) { makeRoof(g, room, r.pick(["dome", "dome", "funnel", "tent", "sag"]), 2.6, r); makeCorners(g, room, "round", r, 1); },
    dress(d) { const { r } = d, i = d.middle(); d.centre(r.pick(["bust", "fountain", "gclock", "piano", "rocker", "tv", "door", "bigflower", "telescope"]), i); d.lamp(r.pick(["area", "roof"]), i, { drop: 1 }); d.sconces(2); d.scatter(["bench", "dchair", "plant"], 3, { face: d.centreOf(i) }); },
  },
  rotunda: {   // rings inside rings, each with its own way in
    odds: 8, big: 1, odd: 1, w: [5, 7], h: [5, 7],
    plan(g, room, r) { room.tall = r.pick([4.5, 6, 9]); room.calm = 1; },
    bend(g, room, r) { makeCorners(g, room, r.pick(["round", "cut"]), r, 1); },
    dress(d) {
      const { r, room, a, g } = d, x = g.ox + (room.x + room.w / 2) * CELL, z = g.oz + (room.y + room.h / 2) * CELL, odd = Math.min(room.w, room.h) % 2;
      const ring = (R, gaps, high) => a.shape(room, () => { gaps.sort((p, q) => p - q); gaps.forEach((from, k) => { const to = k + 1 < gaps.length ? gaps[k + 1] : gaps[0] + 4, e = .92 / R, t0 = from * Math.PI / 2 + e, t1 = to * Math.PI / 2 - e, n = Math.ceil((t1 - t0) * R / .45), P = []; for (let q = 0; q <= n; q++) P.push([x + Math.cos(t0 + (t1 - t0) * q / n) * R, z + Math.sin(t0 + (t1 - t0) * q / n) * R]); addScreen(g, room, P, { t: .3, soft: 1, high }); }); });
      const high = r.pick([0, 0, 2.6, 1.4]);
      if (odd && room.w % 2 === room.h % 2) { const s = r.int(0, 3); ring(1.75 * CELL, r.chance(.5) ? [s] : [s, (s + 2) % 4], high); if (Math.min(room.w, room.h) > 6) ring(2.62 * CELL, [(s + 1) % 4], high); }
      else a.shape(room, () => plant(d, "crescents"));
      d.centre(r.pick(["armchair", "tv", "bear", "bust", "door", "tub", "gclock"]), d.middle()); d.lamp("area", d.middle(), { drop: 1 }); d.sconces(2); d.lampGrid("roof", 3, .4);
    },
  },
  spiral: {   // one long passage wound up round its own end
    odds: 6, big: 1, odd: 1, w: [5, 7], h: [5, 7],
    plan(g, room, r) { room.tall = r.pick([2.7, 3, 4.5, 8]); room.calm = 1; },
    dress(d) {
      const { r, room, a } = d, path = [], seen = new Set(), at = (x, y) => (room.y + y) * N + room.x + x;
      let x = 0, y = 0, s = 0; const step = [[1, 0], [0, 1], [-1, 0], [0, -1]];
      for (let k = 0; k < room.w * room.h; k++) { path.push(at(x, y)); seen.add(at(x, y)); const free = (q) => { const p = x + step[q][0], w = y + step[q][1]; return p >= 0 && w >= 0 && p < room.w && w < room.h && !seen.has(at(p, w)); }; if (!free(s)) s = (s + 1) % 4; if (!free(s)) break; x += step[s][0]; y += step[s][1]; }
      const order = new Map(path.map((i, k) => [i, k])), top = r.pick([undefined, undefined, 2.4, 1.5]);
      for (const i of path) for (const q of [0, 2]) { const j = d.g.next(i, q); if (j < 0 || !order.has(j) || Math.abs(order.get(i) - order.get(j)) === 1) continue; a.partition(i, q, { ...(top ? { top: a.floorAt(i) + top } : {}), ...(r.chance(.2) || j === path[path.length - 1] || i === path[path.length - 1] ? { door: "door" } : {}) }); }
      const end = path[path.length - 1]; d.corner(r.pick(["bear", "tv", "gclock", "bust", "armchair", "fridge"]), end) || d.tryIn([end], "picture"); d.lamp("roof", end, { warm: 1 });
      path.forEach((i, k) => { if (k % 5 === 2) d.lamp("roof", i, { flick: .15 }); }); d.walls(r.pick(["picture", "clock", "fdoor"]), 5, { up: null });
    },
  },
  warren: {   // a little maze of low walls in a big room
    odds: 7, big: 1, odd: 1, w: [5, 8], h: [5, 8],
    plan(g, room, r) { room.tall = r.pick([4.5, 6, 8]); room.calm = 1; },
    dress(d) {
      const { r, room, a, g } = d, top = r.pick([1.5, 2.4, 2.4, 3.2]), seen = new Set([room.cells[0]]), stack = [room.cells[0]], ways = new Set();
      while (stack.length) { const i = stack[stack.length - 1], list = [0, 1, 2, 3].map((s) => g.next(i, s)).filter((j) => j >= 0 && g.room[j] === room.id && !seen.has(j)); if (!list.length) { stack.pop(); continue; } const j = r.pick(list); seen.add(j); ways.add(Math.min(i, j) * 999 + Math.max(i, j)); stack.push(j); }
      for (const i of room.cells) for (const s of [0, 2]) { const j = g.next(i, s); if (j >= 0 && g.room[j] === room.id && !ways.has(i * 999 + j) && r.chance(.62)) a.partition(i, s, { top: a.floorAt(i) + top, ...(r.chance(.3) ? { door: "door" } : {}) }); }
      d.lampGrid("area", 3, .8); d.scatter(["dchair", "bust", "tv", "bear", "plant"], 4); d.walls("exit", 2, { up: 2.6 });
    },
  },
  slant: {   // a passage that has slid over sideways
    odds: 10, odd: 1, w: [1, 2], h: [4, 9],
    plan(g, room, r) { room.tall = r.pick([3.4, 4.2, 5]); room.calm = 1; },
    bend(g, room, r) { makeRoof(g, room, r.pick(["tilt", "tilt", "tent", "saw", "wave"]), 2.4, r); makeWalls(g, room, r.pick(["lean", "lean", "saw", "wave", "niche", "bulge"]), 1.1, r, { long: 1 }); },
    dress(d) { const { r } = d; d.line(r.pick(["roof", "area"]), 3, { flick: .15 }); d.end(r.pick(["door", "tv", "bust", "dchair", "gclock"])); },
  },
  tilted: {   // the whole room leans, and everything in it has slid to the low side
    odds: 9, big: 1, odd: 1, w: [3, 5], h: [3, 5],
    plan(g, room, r) { room.tall = r.range(5, 6.5); room.calm = 1; },
    bend(g, room, r) { const ax = r.int(0, 1); makeLand(g, room, "tilt", r.range(1.1, 2.1), r, { ax }); makeRoof(g, room, ax ? "slope" : "tilt", 2.7, r, { ax: 1 }); },
    dress(d) {
      const { r, a, room } = d, { land } = room;
      if (land) d.only = (i) => land.k === "tilt" && a.ground(i, a.x(i), a.z(i)) - a.floorAt(i) < land.amp * .42;
      d.scatter(["dchair", "armchair", "rtable", "boxes", "chair", "bear", "cabinet"], 12); d.only = null; d.walls("picture", 4, { up: null }); d.lamp("roof", d.middle()); d.sconces(1);
    },
  },
  sideways: {   // the furniture is quite tidy. It is standing on the wall
    odds: 9, odd: 1, w: [2, 4], h: [3, 4],
    plan(g, room, r) { room.tall = r.pick([4.5, 5.4, 6.6]); room.calm = 1; },
    dress(d) { const { r } = d; d.sideways(["table", "dchair", "dchair", "armchair", "flamp", "bed", "rtable", "tv", "plant", "gclock"], 12); d.sideways(["shelf", "sofa", "fridge", "piano"], 3); d.lamp("roof", d.middle()); d.sconces(1); if (r.chance(.5)) d.walls("fdoor", 1, { up: 2.4 }); },
  },
  again: {   // the same few metres, over and over, until they are not
    odds: 9, w: [1, 2], h: [7, 11],
    plan(g, room, r) { room.tall = r.pick([2.7, 3, 3.3]); room.calm = 1; },
    dress(d) {
      const { r, room, a } = d, f = frame(room), door = r.pick(["framed", "arch", "door", "trapeze"]), kinds = r.shuffle(["picture", "clock", "radiator", "notice", "fdoor", "bench", "cabinet", "bin", "dchair"]).slice(0, 3).map((k) => [k, r.pick([f.left, f.right]), r.pick([.3, .5, .7]), r.int(0, 11)]), n = Math.floor(f.L / 2), rev = r.chance(.5);
      for (let k = 0; k < n; k++) {
        const c0 = rev ? f.L - 1 - 2 * k : 2 * k, last = k === n - 1;
        for (let b = 0; b < f.W; b++) if (k + 1 < n) a.partition(f.cell(rev ? c0 - 1 : c0 + 1, b), rev ? f.back : f.fore, { door });
        kinds.forEach(([kind, s, u, v], q) => { if (last && q === 0) return; const i = f.cell(q === 1 ? (rev ? c0 - 1 : c0 + 1) : c0, s === f.left ? 0 : f.W - 1); if (a.solid(i, s)) d.wallSpot(kind, i, s, CELL * u, { v: last ? 7 : v, ...(HANGS[kind] ? { up: HANGS[kind] + (last ? .8 : 0) } : {}) }); });
        d.lamp("roof", f.cell(c0, 0), { flick: last });
      }
    },
  },
  ramps: {   // no steps: the floor just goes up
    odds: 9, odd: 1, w: [1, 3], h: [5, 9],
    plan(g, room, r) {
      const f = frame(room), k = r.pick([3, 4, 5]), h = r.pick([2.9, 3.6, 4.8]), hump = r.chance(.45); let level = 0;
      for (let a = 0; a < f.L; a++) {
        const up = a % 3 !== 0 && a < f.L - 1, down = hump && a > f.L / 2;
        for (let b = 0; b < f.W; b++) { const i = f.cell(a, b); if (up) { g.rel[i] = down ? level - k : level; ramp(g, i, down ? f.back : f.fore, k); } else g.rel[i] = level; }
        if (up) level += down ? -k : k;
      }
      const low = Math.min(...room.cells.map((i) => g.rel[i])); if (low < 0) for (const i of room.cells) g.rel[i] -= low;
      room.calm = 1; room.tall = h; room.tallAt = (i) => (g.rel[i] + g.rise[i]) * U + h;
    },
    dress(d) { const { r } = d; d.sconces(3); d.line("roof", 3); d.walls(r.pick(["picture", "clock", "fdoor", "skywin"]), 3, { up: null }); },
  },
  slope: {   // a hillside the size of a hall
    odds: 7, big: 1, odd: 1, w: [3, 6], h: [6, 9],
    plan(g, room, r) {
      const f = frame(room), n = f.L - 4, rise = r.pick([3, 4, 5]); room.tall = 4.2 + n * rise * U * .55; room.calm = 1;
      for (const i of room.cells) { const a = f.a(i); g.rel[i] = a < 2 ? 0 : a >= 2 + n ? n * rise : (a - 2) * rise; if (a >= 2 && a < 2 + n) ramp(g, i, f.fore, rise); }
      room.tallAt = (i) => Math.max(room.tall, (g.rel[i] + g.rise[i]) * U + 3.2);
    },
    dress(d) { const { r } = d; d.lampGrid("area", 3, .8); d.sconces(2); d.scatter(r.pick([["rtree"], ["dchair"], ["bust"], ["door"]]), 5, { high: 3.6 }); d.walls("skywin", 2, { up: 2.4 }); },
  },
  // ── High and deep ─────────────────────────────────────────────────────────────────────
  shaft: {   // you cannot see where it ends
    odds: 8, big: 1, w: [3, 4], h: [3, 5],
    plan(g, room, r) { room.tall = r.range(24, 46); room.calm = 1; },
    dress(d) {
      const { r, room } = d;
      for (let k = 0; k < 16; k++) { const up = r.range(2.6, room.tall - 4); d.walls(r.pick(["skywin", "fdoor", "clock", "exit", "picture", "skywin"]), 1, { up }); }
      for (let k = 0; k < 4; k++) d.hang(r.pick(["airballoon", "moon", "cloud", "mobile", "fan"]), r.pick(room.cells), r.range(5, room.tall - 4)); if (r.chance(.6)) d.hang("pendulum", d.middle(), 3.4);
      d.windows(3, .5, 5); d.lamp("roof", d.middle(), { drop: 1 }); d.sconces(3); d.scatter([r.pick(["dchair", "bench", "bust"])], 2);
    },
  },
  dropper: {   // a hole. There is water at the bottom of it, a long way down
    odds: 9, big: 1, inner: 1, w: [5, 7], h: [5, 7],
    plan(g, room, r) {
      const rim = Math.min(room.w, room.h) > 6 && r.chance(.6) ? 2 : 1, deep = r.pick([60, 100, 140]), pit = room.cells.filter((i) => ringOf(room, i) >= rim);
      room.tall = r.range(4.5, 8); room.calm = 1; room.hole = { deep, pit };
      for (const i of pit) { g.pit[i] = 1; g.rel[i] = -deep; }
    },
    dress(d) {
      const { r, room, g, a } = d, { deep, pit } = room.hole, edge = [], top = room.base * U, water = [0x2f9fb0, 0x3f7fc0, 0x4fb08a, 0xb04f7a][r.int(0, 3)];
      a.water(pit, (room.base - deep) * U + 4.1, water, .75);
      for (const i of pit) for (let s = 0; s < 4; s++) { const j = g.next(i, s); if (j >= 0 && !g.pit[j]) edge.push([i, s]); }
      r.shuffle(edge);
      const onWall = (kind, [i, s], y, u, o = {}) => { const x0 = g.ox + (i % N) * CELL, z0 = g.oz + ((i / N) | 0) * CELL, off = HW + .004; d.raw(kind, s === 0 ? x0 + CELL - off : s === 1 ? x0 + off : x0 + u, y, s === 2 ? z0 + CELL - off : s === 3 ? z0 + off : z0 + u, INWARD[s], { cell: i, ...o }); };
      for (const e of edge.slice(0, 2)) onWall("rungs", e, top - deep * U + 1, CELL / 2, { high: deep * U - .9, over: 1 });
      for (let k = 2; k < 44; k++) onWall(r.pick(["skywin", "skywin", "fdoor", "clock", "exit", "picture"]), edge[k % edge.length < 2 ? 2 + k % (edge.length - 2) : k % edge.length], top - deep * U + 6 + (deep * U - 9) * (k - 2) / 42, CELL * r.pick([.3, .5, .7]), { v: r.int(0, 11) });
      for (let k = 0; k < 3; k++) { const i = r.pick(pit); d.raw("cloud", a.x(i), top - r.range(6, deep * U - 8), a.z(i), r() * 6, { len: .1, cell: i, drift: 1 }); }
      d.lampGrid("roof", 3, .6); d.sconces(3); d.walls("exit", 1, { up: 2.3 }); d.walls("notice", 2, { up: 1.6 }); d.wallLine("bench", 1);
    },
  },
  pendulum: {
    odds: 6, big: 1, w: [3, 5], h: [3, 5],
    plan(g, room, r) { room.tall = r.range(9, 16); },
    dress(d) { const { r } = d; d.hang("pendulum", d.middle(), 2.9); d.walls("clock", 7, { up: 2.4 }); d.walls("clock", 5, { up: 4.6 }); d.wallLine("gclock", 4); d.lamp("roof", d.middle(), { drop: 1 }); d.sconces(2); d.scatter(["dchair"], r.int(1, 5), { face: d.centreOf(d.middle()) }); },
  },
  stepwell: {   // terraces going down round a square hole, stairs on every side
    odds: 6, big: 1, vast: 1, w: [8, 11], h: [8, 11],
    plan(g, room, r) {
      const step = r.pick([3, 4, 5]), n = Math.min(3, Math.floor((Math.min(room.w, room.h) + 1) / 4)); room.tall = r.range(5, 9); room.calm = 1;
      for (let k = 0; k <= n; k++) { const cells = room.cells.filter((i) => Math.min(n, ringOf(room, i) >> 1) === k); if (!cells.length) continue; for (const i of cells) g.rel[i] = -step * k; g.addZone(room, cells); }
      room.low = -step * n;
    },
    dress(d) { const { r, room, g, a } = d, low = room.cells.filter((i) => g.level[i] === room.base + room.low && g.dir[i] < 0); if (r.chance(.6)) a.water(low, (room.base + room.low) * U + .3, 0x2f8f98, .35); else d.centre(r.pick(["bigflower", "tv", "bust", "door"]), d.middle()); d.lampGrid("roof", 4, .8, { drop: 1 }); d.lampGrid("area", 4, .6); d.scatter(["bust", "plant", "dchair", "lounger"], 7); d.sconces(3); },
  },
  // ── Rooms with a way through of their own ─────────────────────────────────────────────
  causeway: {   // a path without rails, winding over deep water. Off it, you swim, and the way up is a ladder
    odds: 6, big: 1, inner: 1, dry: 1, w: [5, 6], h: [8, 11],
    plan(g, room, r) {
      const f = frame(room), deep = r.int(26, 32), path = new Set(), last = f.L - 2; let b = r.int(0, f.W - 1), way = r.chance(.5) ? 1 : -1;
      const go = (a, q) => path.add(f.cell(a, q));
      for (let q = 0; q < f.W; q++) { go(0, q); go(f.L - 1, q); }
      for (let a = 1; a <= last; a++) {
        go(a, b); if (a % 2 || a === last) continue;
        // Every other row it goes across, as far as it can, so that two stretches never lie side by side.
        const to = way > 0 ? r.int(Math.min(f.W - 1, b + 2), f.W - 1) : r.int(0, Math.max(0, b - 2)); way = -way;
        for (let q = Math.min(b, to); q <= Math.max(b, to); q++) go(a, q); b = to;
      }
      const pit = room.cells.filter((i) => !path.has(i));
      room.tall = r.range(4.8, 7.5); room.calm = 1; room.hole = { deep, pit };
      for (const i of pit) { g.pit[i] = 1; g.rel[i] = -deep; }
    },
    bend() {},
    dress(d) {
      const { r, room, g, a } = d, { deep, pit } = room.hole, foot = (room.base - deep) * U, edge = [];
      a.water(pit, foot + deep * U - r.range(2.6, 3.4), 0x2f8f98, .5);
      for (const i of pit) for (let s = 0; s < 4; s++) { const j = g.next(i, s); if (j >= 0 && g.room[j] === room.id && !g.pit[j]) edge.push([i, s]); }
      // Ways up, none of them near another.
      const up = []; for (const [i, s] of r.shuffle(edge)) if (up.length < 5 && !up.some((j) => Math.abs(i % N - j % N) + Math.abs(((i / N) | 0) - ((j / N) | 0)) < 3)) { up.push(i); d.inHole(i, s, "rungs", foot + .6, CELL / 2, { high: deep * U - .5, over: 1 }); }
      d.lampGrid("roof", 3, .75); d.sconces(3);
      const f = frame(room); d.end(r.pick(["door", "chair", "plant", "boxes"])); d.flat("stripes", f.cell(0, f.W >> 1), f.turned ? 0 : Math.PI / 2, { len: CELL * .9 });
    },
  },
  trenches: {   // lanes cut into the floor, over your head: run along them, or over them by the bridges
    odds: 6, big: 1, dry: 1, w: [5, 7], h: [7, 9],
    plan(g, room, r) {
      const f = frame(room), deep = 9; room.tall = r.range(4.2, 5.6); room.calm = 1;
      // Across and along: lane, a block of one or two, lane, and so on to a lane again.
      const cut = (n) => { const out = [1]; while (out.length < n) { const left = n - out.length, wide = left === 3 ? 2 : left === 2 ? 1 : left === 4 ? 1 : r.int(1, 2); for (let k = 0; k < wide; k++) out.push(0); out.push(1); } return out; };
      const A = cut(f.L - 2), B = cut(f.W - 2), low = new Set(), flat = (a, b) => a === 0 || b === 0 || a === f.L - 1 || b === f.W - 1 || !A[a - 1] && !B[b - 1];
      for (const i of room.cells) if (!flat(f.a(i), f.b(i))) { low.add(i); g.rel[i] = -deep; }
      // Stairs down at either end, in a lane that runs on from them.
      const lanes = []; B.forEach((q, b) => { if (q) lanes.push(b + 1); });
      const first = r.pick(lanes), second = r.pick(lanes.filter((b) => b !== first)), steps = new Set();
      for (const [b, a, way, side] of [[first, 0, 1, f.back], [second, f.L - 1, -1, f.fore]]) {
        const one = f.cell(a + way, b), two = f.cell(a + 2 * way, b);
        g.rel[one] = -4; stairs(g, one, side, 4); g.rel[two] = -deep; stairs(g, two, side, 5);
        g.claim[f.cell(a, b)] = 2; g.claim[f.cell(a + 3 * way, b)] = 2; steps.add(one); steps.add(two); steps.add(f.cell(a + 3 * way, b));
      }
      const parts = [], seen = new Set();
      for (const i of room.cells) {
        if (low.has(i) || seen.has(i)) continue;
        const cells = [i]; seen.add(i);
        for (let q = 0; q < cells.length; q++) for (let s = 0; s < 4; s++) { const j = g.next(cells[q], s); if (j >= 0 && g.room[j] === room.id && !low.has(j) && !seen.has(j)) { seen.add(j); cells.push(j); } }
        g.addZone(room, cells); parts.push(new Set(cells));
      }
      g.addZone(room, [...low]);
      // Bridges until every block can be got to, and a few more.
      const own = parts.map((_, k) => k), find = (k) => (own[k] === k ? k : own[k] = find(own[k])), partOf = (i) => parts.findIndex((q) => q.has(i)); let more = r.int(1, 3);
      for (const i of r.shuffle([...low])) {
        if (steps.has(i)) continue;
        for (const s of [0, 2]) {
          const p = g.next(i, s), q = g.next(i, s + 1); if (p < 0 || q < 0 || g.room[p] !== room.id || g.room[q] !== room.id || low.has(p) || low.has(q)) continue;
          const x = find(partOf(p)), y = find(partOf(q)); if (x === y && more-- <= 0) break;
          own[x] = y; g.addZone(room, [i], 1, 0); break;
        }
      }
    },
    bend() {},
    dress(d) { const { r } = d; d.rails(.35); d.lampGrid("roof", 3, .7); d.scatter(["boxes", "barrel", "chair", "cone"], 5); d.sconces(2); },
  },
  duplex: {   // two whole floors in one room, with holes from one to the other
    odds: 6, big: 1, dry: 1, w: [5, 7], h: [6, 9],
    plan(g, room, r) {
      const f = frame(room), lift = 10, open = new Set(), hand = r.chance(.5); room.tall = lift * U + r.range(2.7, 3.4); room.calm = 1; const { tall } = room; room.tallAt = () => tall;
      // Two flights, at opposite corners and the other way about: up the one and down the other is a round trip.
      const L = f.L - 1, W = f.W - 1;
      for (const [a0, b, way, side] of [[1, hand ? 1 : W - 1, 1, f.fore], [L - 1, hand ? W - 1 : 1, -1, f.back]]) {
        for (let k = 0; k < 2; k++) { const i = f.cell(a0 + k * way, b); g.rel[i] = k * 5; stairs(g, i, side, 5); open.add(i); }
        g.claim[f.cell(a0 - way, b)] = 2; g.claim[f.cell(a0 + 2 * way, b)] = 2;
      }
      // And one or two holes to look, shoot and jump through.
      for (let n = r.int(1, 2), t = 0; n && t < 12; t++) {
        const w = r.int(1, 2), h = r.int(1, 2), a = r.int(1, f.L - 1 - w), b = r.int(1, f.W - 1 - h), cells = []; for (let q = 0; q < w; q++) for (let k = 0; k < h; k++) cells.push(f.cell(a + q, b + k));
        if (cells.some((i) => [i, 0, 1, 2, 3].some((s, k) => open.has(k ? g.next(i, s) : i)))) continue;
        for (const i of cells) open.add(i); n--;
      }
      const up = room.cells.filter((i) => !open.has(i)); g.addZone(room, room.cells); g.addZone(room, up, 1, lift); room.exits = up.filter((i) => ringOf(room, i) === 0);
    },
    bend() {},
    dress(d) {
      const { r, room, g } = d; d.rails(.8);
      const cells = r.shuffle(room.cells.slice()); for (const i of cells) d.lamp("roof", i, g.deckNav[i] && r.chance(.5) ? { on: "deck" } : {});
      d.scatter(["table", "chair", "boxes", "shelf"], 5); d.wallLine(r.pick(["shelf", "bench", "cabinet"]), 3); d.upstairs(["shelf", "cabinet", "chair", "plant", "boxes"], 6);
    },
  },
  divide: {   // cut in two lengthwise by a wall with sills you can jump over. What cannot jump has to go round
    odds: 7, big: 1, w: [4, 6], h: [7, 10],
    plan(g, room, r) {
      const f = frame(room), b = r.int(0, f.W - 2), tall = r.range(4.2, 5.2); room.tall = tall; room.tallAt = () => tall; room.calm = 1; room.line = b;
      for (const i of room.cells) if (f.b(i) === b || f.b(i) === b + 1) g.claim[i] = 2;   // no stairs where the wall goes
    },
    bend() {},
    dress(d) {
      const { r, room, a } = d, f = frame(room), cuts = [], level = (q, b) => d.g.dir[f.cell(q, b)] < 0 && d.g.dir[f.cell(q, b + 1)] < 0; let end = r.chance(.5) ? 0 : f.L - 1, last = -9;
      // Along a line that no stairs cross; where there is room for two, their doors are at opposite ends.
      for (const b of [room.line, ...r.shuffle(Array.from({ length: f.W - 1 }, (_, k) => k))]) {
        if (Math.abs(b - last) < 2 || cuts.length && f.W < 6 || last >= 0 && cuts.length > f.L) continue;
        let ok = true; for (let q = 0; q < f.L; q++) ok &&= level(q, b); if (!ok) continue;
        for (const to of [end, f.L - 1 - end]) {
          const made = []; if (!a.walls(room, () => { for (let q = 0; q < f.L; q++) if (a.partition(f.cell(q, b), f.right, { door: q === to ? "wide" : null }) && q !== to) made.push(f.cell(q, b)); })) continue;
          cuts.push(...made); last = b; end = f.L - 1 - to; break;
        }
      }
      for (const i of cuts) { const y = a.floorAt(i); a.cut(i, f.right, .42, CELL - .42, y + .84, y + 3.1, "window"); }
      d.lampGrid("roof", 3, .7); d.wallLine(r.pick(["shelf", "bench", "cabinet"]), 3); d.scatter(["boxes", "chair", "bin"], 3);
    },
  },
  // ── Rooms that work by themselves (maze-live.js) ──────────────────────────────────────
  sensor: {   // black, until something moves in it. You see where they are by the lights that come on
    odds: 7, once: 1, w: [1, 2], h: [6, 10],
    plan(g, room, r) { room.tall = r.pick([2.7, 3, 3.3]); room.calm = 1; },
    bend() {},
    dress(d) {
      const { r, room, g, a } = d, f = frame(room), n = Math.ceil(f.L / 4), part = (i) => Math.floor(f.a(i) / n), use = g.lampUse;
      if (!g.rooms.some((q) => q !== room && q.sections)) { room.sections = {}; for (const i of room.cells) room.sections[i] = part(i); }
      a.walls(room, () => { for (const i of room.cells) if (f.a(i) < f.L - 1 && part(i) !== part(f.cell(f.a(i) + 1, f.b(i)))) a.partition(i, f.fore, { door: "wide" }); });
      for (let k = 0; k * n < f.L; k++) {
        const i = f.cell(Math.min(f.L - 1, k * n + (n >> 1)), f.W >> 1); if (use.roof >= MAX.roof) break;
        use.roof++; a.lamp("roof", i, { ...d.shine(), flick: 0 });
      }
      d.wallLine(r.pick(["shelf", "lockers", "cabinet"]), 4); d.scatter(["boxes", "bin", "chair"], 3);
    },
  },
  windshaft: {   // a fan in the floor that carries you to the gallery. The dead take the stairs
    odds: 6, big: 1, dry: 1, w: [4, 6], h: [6, 8],
    plan(g, room, r) {
      const f = frame(room), lift = r.pick([11, 12, 15, 17]); room.tall = lift * U + 4.2; room.calm = 1; const { tall } = room; room.tallAt = () => tall;
      const cells = room.cells.filter((i) => f.b(i) === 0), k = r.int(1, f.L - 2); g.addZone(room, cells, 1, lift); room.exits = cells;
      for (const i of room.cells) if (f.b(i) < 3 && Math.abs(f.a(i) - k) < 2 && (f.b(i) === 1 || f.a(i) === k)) g.claim[i] = 2;   // no stairs across the machine's place
    },
    bend() {},
    dress(d) {
      const { r, room, g, a } = d, f = frame(room);
      const i = d.machine(room.cells.filter((c) => f.b(c) === 1));
      if (i >= 0) {
        const x = a.x(i), z = a.z(i), y = a.floorAt(i), to = g.deck[f.cell(f.a(i), 0)] * U + .85;
        d.raw("fanbed", x, y, z, 0, { cell: i }); d.raw("ribbons", x, y + .3, z, 0, { cell: i }); d.raw("blades", x, y, z, 0, { cell: i, live: { how: "fan", to, half: 1.3 } });
      }
      d.rails(.95); d.lampGrid("roof", 3, .7); d.wallLine(r.pick(["shelf", "bench", "lockers"]), 3); d.scatter(["barrel", "boxes", "cone"], 3); d.sconces(1);
    },
  },
  travelator: {   // walkways that move, one of them the wrong way
    odds: 6, big: 1, dry: 1, w: [3, 5], h: [8, 12],
    plan(g, room, r) { const f = frame(room); room.tall = r.pick([3.3, 4.5, 5.4]); room.calm = 1; for (const i of room.cells) if (f.a(i) > 0 && f.a(i) < f.L - 1) g.claim[i] = 2; },
    bend() {},
    dress(d) {
      const { r, room, a } = d, f = frame(room), rows = f.W === 3 ? [1] : f.W === 4 ? [1, 2] : [1, 3]; let way = r.chance(.5);
      for (const b of rows) {
        // The longest clear stretch of this row, with floor to step off at on either end.
        let best = [], run = []; for (let q = 1; q < f.L - 1; q++) { const i = f.cell(q, b); if (d.clear(i)) { run.push(i); if (run.length > best.length) best = run; } else run = []; }
        if (best.length > 6) best = best.slice(0, 6); if (best.length < 3) continue;
        const side = way ? f.fore : f.back, cells = way ? best : best.slice().reverse(); if (!a.belt(room, cells, side)) continue; way = !way;
        const len = cells.length * CELL, m = cells[0], q = cells[cells.length - 1], x = (a.x(m) + a.x(q)) / 2, z = (a.z(m) + a.z(q)) / 2, y = a.floorAt(m), yaw = f.turned ? 0 : Math.PI / 2, v = r.int(0, 3), hx = f.turned ? len / 2 : 1.5, hz = f.turned ? 1.5 : len / 2;
        d.boxes.push([x - hx, y - .1, z - hz, x + hx, y + 2.2, z + hz]);
        d.raw("walkway", x, y, z, yaw, { len, v, cell: m }); d.raw("treads", x, y, z, yaw, { len: len - .68, v, cell: m, live: { how: "belt", side, cells, speed: 4.2, half: len / 2 - .5 } });
      }
      d.lampGrid(r.pick(["roof", "area"]), 3, .8); d.wallLine(r.pick(["bench", "plant", "bin"]), 3); d.walls("notice", 2, { up: 1.6 }); d.walls("exit", 1, { up: 2.35 });
    },
  },
  hoist: {   // a lifting table that goes up to a gallery and down again, whoever is on it
    odds: 6, big: 1, dry: 1, w: [4, 6], h: [5, 8],
    plan(g, room, r) {
      const f = frame(room), lift = r.pick([10, 11, 12]); room.tall = lift * U + r.range(3.3, 4.5); room.calm = 1; const { tall } = room; room.tallAt = () => tall;
      const cells = room.cells.filter((i) => f.b(i) === 0), k = r.int(1, f.L - 2); g.addZone(room, cells, 1, lift); room.exits = cells;
      for (const i of room.cells) if (f.b(i) < 3 && Math.abs(f.a(i) - k) < 2 && (f.b(i) === 1 || f.a(i) === k)) g.claim[i] = 2;   // no stairs across the machine's place
    },
    bend() {},
    dress(d) {
      const { r, room, g, a } = d, f = frame(room), i = d.machine(room.cells.filter((c) => f.b(c) === 1));
      if (i >= 0) {
        const x = a.x(i), z = a.z(i), y = a.floorAt(i), rise = (g.deck[f.cell(f.a(i), 0)] - g.level[i]) * U, o = { len: 3.1, cell: i }, over = f.turned ? [0, -.16] : [-.16, 0];
        // Close up against the gallery's edge.
        d.raw("pitframe", x + over[0], y, z + over[1], 0, o); d.raw("hoist", x + over[0], y, z + over[1], 0, { ...o, high: rise, v: r.int(0, 3), live: { how: "rise", rise, at: r() * 60, times: [4.5, 3, 4.5, 3] } });
      }
      d.rails(.95); d.lampGrid("roof", 3, .7); d.wallLine("shelf", 3); d.scatter(["boxes", "barrel", "cone"], 5); d.sconces(1);
    },
  },
  pistons: {   // blocks of floor that come up and go down again, each in its own time
    odds: 6, big: 1, dry: 1, w: [5, 7], h: [5, 8],
    plan(g, room, r) {
      const f = frame(room), odd = r.int(0, 1), tall = r.range(5.4, 7); room.tall = tall; room.tallAt = () => tall; room.calm = 1; room.odd4 = odd;
      for (const i of room.cells) if (ringOf(room, i) && (f.a(i) + f.b(i)) % 2 === odd) g.claim[i] = 2;   // no stairs across them
    },
    bend() {},
    dress(d) {
      const { r, room, a } = d, f = frame(room), odd = room.odd4, wave = r.chance(.5), v = r.int(0, 2), len = r.pick([2.3, 2.5]); let made = 0;
      for (const i of r.shuffle(room.cells.slice())) {
        if (made >= 9 || (f.a(i) + f.b(i)) % 2 !== odd || d.machine([i], .2) < 0) continue; made++;
        const x = a.x(i), z = a.z(i), y = a.floorAt(i), rise = r.pick([1.5, 1.8, 2.1]);
        d.raw("pitframe", x, y, z, 0, { len, cell: i }); d.raw("piston", x, y, z, 0, { len, high: rise, v, cell: i, live: { how: "rise", rise, at: wave ? f.a(i) * 1.1 : r() * 60, times: [3.8, 2.6, 4.2, 2.6] } });
      }
      d.lampGrid("roof", 3, .7, { drop: 1 }); d.sconces(2); d.wallLine(r.pick(["shelf", "bench", "lockers"]), 3);
    },
  },
  airlock: {   // gates that open one after another, never two at once
    odds: 7, once: 1, w: [2, 3], h: [6, 9],
    plan(g, room, r) { const f = frame(room); room.tall = r.pick([3, 3.3, 4.5]); room.calm = 1; for (const i of room.cells) if (f.a(i) > 0 && f.a(i) < f.L - 1) g.claim[i] = 2; },
    bend() {},
    dress(d) {
      const { r, room, a } = d, f = frame(room), n = f.L >= 8 ? r.int(2, 3) : 2, gates = [], wide = 1.68, u0 = CELL / 2 - wide / 2, at = r() * 60;
      for (let k = 1; k <= n; k++) {
        const q = Math.round(k * f.L / (n + 1)) - 1, b = r.int(0, f.W - 1), i = f.cell(q, b), lo = a.floorAt(i); let ok = 1;
        const stood = a.walls(room, () => { for (let c = 0; c < f.W; c++) if (!a.partition(f.cell(q, c), f.fore, { door: c === b ? { kind: "gate", lo, hi: lo + 2.3, u0, u1: u0 + wide } : null })) ok = 0; });
        if (stood && ok) gates.push(i);
      }
      gates.forEach((i, k) => {
        const [dx, dz] = DIRS[f.fore], x = a.x(i) + dx * CELL / 2, z = a.z(i) + dz * CELL / 2, y = a.floorAt(i), v = r.int(0, 2), period = Math.max(2, gates.length) * 4.4;
        for (const m of [-1, 1]) d.raw("gate", x, y, z, f.turned ? Math.PI / 2 : 0, { len: wide / 2, high: 2.28, v, cell: i, live: { how: "gate", m, wide, at: at + k * 4.4, period, open: 3.1 } });
      });
      d.line("roof", 2); d.wallLine(r.pick(["bench", "lockers", "cabinet"]), 3); d.walls("notice", 2, { up: 1.6 }); d.walls("exit", 1, { up: 2.35 });
    },
  },
  // ── Enormous rooms ────────────────────────────────────────────────────────────────────
  cathedral: {
    odds: 6, big: 1, vast: 1, w: [7, 10], h: [9, 13],
    plan(g, room, r) { room.tall = r.range(12, 19); room.calm = 1; },
    bend(g, room, r) { makeRoof(g, room, r.pick(["groin", "groin", "barrel", "tent"]), r.range(6, 8.5), r, { per: 2 }); },
    dress(d) { const { r, room } = d, f = frame(room); for (const i of d.vertices()) { const x = i % N - room.x, y = ((i / N) | 0) - room.y; if (x % 2 === 0 && y % 2 === 0) d.column(i, .4); } d.scatter(["pew"], 22, { yaw: f.turned ? Math.PI / 2 : 0 }); d.windows(4, .5, 5); d.walls("skywin", 8, { up: 4.8, v: 0 }); d.lampGrid("roof", 4, .8, { drop: 1 }); d.lampGrid("area", 4, .5, { drop: 1 }); d.end(r.pick(["tv", "gclock", "bust"])); d.landmark(r.pick(["bigbust", "fountain"])); d.sconces(4); },
  },
  atrium: {   // galleries round a space with weather in it
    odds: 6, big: 1, vast: 1, w: [7, 10], h: [7, 10],
    plan(g, room, r) { room.tall = r.range(16, 30); room.calm = 1; ring(g, room, r.pick([10, 11, 12])); },
    dress(d) { const { r, room } = d; d.rails(); for (let k = 0; k < 5; k++) d.hang(r.pick(["cloud", "airballoon", "mobile", "moon"]), r.pick(room.cells), r.range(6, room.tall - 3)); for (let k = 0; k < 8; k++) d.walls(r.pick(["skywin", "fdoor"]), 1, { up: r.range(6, room.tall - 3) }); d.landmark(r.pick(["carousel", "fountain", "rtree", "windmill"]), { high: 9 }); d.scatter(["bench", "plant", "rtree", "bin"], 10, { high: 4 }); d.lampGrid("roof", 4, .8, { drop: 1 }); d.lampGrid("area", 4, .5, { drop: 1 }); d.sconces(3); },
  },
  hangar: {   // far too big for what is in it
    odds: 6, big: 1, vast: 1, w: [7, 11], h: [8, 12],
    plan(g, room, r) { room.tall = r.range(9, 15); room.calm = 1; },
    bend(g, room, r) { makeRoof(g, room, r.pick(["barrel", "saw", "sag", "wave", "slope"]), 5, r); },
    dress(d) { const { r } = d; const k = r.pick(["one", "chairs", "cars", "toys"]); if (k === "one") d.landmark(r.pick(["dchair", "bed", "door", "boat", "nested"])); else if (k === "chairs") d.scatter(["dchair"], 40, { sameWay: 1, v: 1 }); else if (k === "cars") for (let q = 0; q < 6; q++) d.landmark("car", { v: q }); else for (let q = 0; q < 8; q++) d.landmark(r.pick(["bigblock", "crayon", "domino", "chess", "nowhere"]), { high: r.int(5, 14) }); d.lampGrid("roof", 4, .8, { drop: 1 }); d.lampGrid("area", 4, .6, { drop: 1 }); d.sconces(3); d.walls("shutter", 2, { up: 0 }); },
  },
  // ── Other worlds, indoors ─────────────────────────────────────────────────────────────
  meadow: {   // somebody's idea of outside
    odds: 11, big: 1, odd: 1, w: [5, 8], h: [5, 8], look: ["playpen", "playpen", "playpen", "night", "heaven", "pixel"],
    plan(g, room, r) { room.tall = r.range(8, 12); room.calm = 1; },
    bend(g, room, r) { makeLand(g, room, r.pick(["hills", "hills", "mound", "bowl"]), r.range(1, 2.1), r, { f: r.range(.22, .4) }); if (r.chance(.4)) makeCorners(g, room, "round", r, 1); },
    dress(d) { const { r } = d; if (r.chance(.5)) d.landmark(r.pick(["windmill", "sunstick", "fountain"]), { high: 5.5 }); for (let k = 0; k < 9; k++) d.scatter(["rtree"], 1, { high: r.range(2.2, 5.6) }); d.scatter(["cutout", "bigflower", "toadstool", "signpost", "bench", "swing"], 6, { high: 2 }); d.hang("cloud", d.middle(), 6); d.hang("cloud", d.any(), 5.4); d.lampGrid("roof", 4, .8, { drop: 1 }); },
  },
  pond: {
    odds: 7, big: 1, odd: 1, w: [5, 8], h: [5, 8], look: ["beach", "playpen", "poolrooms", "night", "frost"],
    plan(g, room, r) { room.tall = r.range(6, 11); room.calm = 1; },
    bend(g, room, r) { makeLand(g, room, "bowl", r.range(1.4, 2.6), r); makeCorners(g, room, "round", r, 1); },
    dress(d) { const { r, room, a } = d; if (room.land) a.water(room.cells, a.floorAt(room.cells[0]) - .45, r.pick([0x2f8f98, 0x3f7fa8, 0x4f9a7a]), .3); d.only = (i) => a.ground(i, a.x(i), a.z(i)) - a.floorAt(i) > -.4; d.scatter(["palm", "rtree", "parasol", "lounger", "beachball", "bench", "bigflower"], 9, { high: 3 }); d.only = null; d.raw("boat", a.x(d.middle()), a.floorAt(d.middle()) - .56, a.z(d.middle()), r() * 6, { v: 1, cell: d.middle() }); d.lampGrid("roof", 4, .8, { drop: 1 }); d.hang("cloud", d.any(), 5); },
  },
  chessroom: {
    odds: 6, big: 1, w: [5, 8], h: [5, 8], look: ["alice", "alice", "museum", "blackmarble"],
    plan(g, room, r) { room.tall = r.range(6, 9); },
    dress(d) { const { r } = d; for (let k = 0; k < 9; k++) d.landmark("chess", { v: r.int(0, 9) }); d.lampGrid("area", 3, .7, { drop: 1 }); d.sconces(2); },
  },
  toybox: {
    odds: 7, big: 1, w: [4, 7], h: [4, 7], look: ["playpen", "candy", "mint", "heaven"],
    plan(g, room, r) { room.tall = r.range(6, 9); },
    dress(d) { const { r } = d; for (let k = 0; k < 7; k++) d.landmark(r.pick(["bigblock", "crayon", "domino", "bigblock"]), { v: r.int(0, 9) }); d.hang("mobile", d.middle(), 4.4); d.scatter(["bear", "blocks", "rocker", "beachball"], 8); d.lampGrid("roof", 3, .8, { drop: 1 }); },
  },
  fairroom: {
    odds: 6, big: 1, w: [5, 8], h: [5, 8], look: ["night", "arcadefloor", "vapor", "hotel"],
    plan(g, room, r) { room.tall = r.range(8.5, 12); },
    dress(d) { const { r } = d; for (const k of r.shuffle(["ferris", "carousel", "helter", "tent", "windmill"]).slice(0, 3)) d.landmark(k, { high: 5.4 }); d.scatter(["arcade", "bench", "balloon", "signpost", "bear", "bin"], 9); d.lampGrid("roof", 4, .9, { drop: 1, warm: 1 }); d.wallLine("arcade", 3, { glow: .4 }); },
  },
  statues: {   // all of them have turned to look at the same thing
    odds: 7, big: 1, w: [4, 7], h: [4, 7], look: ["museum", "blackmarble", "whitebrick", "heaven", "white"],
    plan(g, room, r) { room.tall = r.pick([4.5, 6, 8]); },
    dress(d) { const { r } = d, i = r.pick(d.room.cells); if (r.chance(.6)) d.landmark("bigbust"); d.scatter(["bust"], r.int(7, 18), { face: d.centreOf(i), v: r.int(0, 2) }); d.lampGrid("area", 3, .8); d.sconces(2); },
  },
  nowhere: {   // stairs that were going to be useful
    odds: 7, big: 1, odd: 1, w: [4, 7], h: [4, 7],
    plan(g, room, r) { room.tall = r.range(6, 10); },
    dress(d) { const { r } = d, v = r.int(0, 2); for (let k = 0; k < 7; k++) d.landmark("nowhere", { v, high: r.int(5, 15) }); d.lampGrid("area", 3, .8, { drop: 1 }); d.sconces(2); d.walls("fdoor", 3, { up: r.range(2, 4) }); },
  },
  doorfield: {   // doors, standing about
    odds: 7, big: 1, odd: 1, w: [4, 7], h: [4, 7],
    plan(g, room, r) { room.tall = r.pick([3, 4.5, 8]); },
    dress(d) { const { r } = d, v = r.int(0, 7), same = r.chance(.5); d.scatter([r.pick(["door", "door", "nested"])], 24, same ? { sameWay: 1, v } : {}); d.lampGrid("area", 3, .8); d.walls("exit", 3, { up: 2.3 }); },
  },
  garage: {
    odds: 6, big: 1, w: [3, 6], h: [4, 6], look: ["carpark", "carpark", "cellar", "neon"],
    plan(g, room, r) { room.tall = r.pick([2.8, 3.2, 4.5]); },
    dress(d) { const { r } = d; for (let k = 0; k < 4; k++) d.landmark("car", { v: r.int(0, 11) }); d.scatter(["cone", "barrel", "boxes", "bin"], 5); d.wallLine("shutter", 2); d.wallLine("shelf", 2); d.lampGrid("roof", 3, .8, { flick: .2 }); },
  },
  // ── A long way up, or down ────────────────────────────────────────────────────────────
  // Their doors are on the floor they start from (`grounded`); what is high or deep in them is only theirs.
  longstair: {   // a staircase that goes on for far longer than the building could hold
    odds: 4, big: 1, inner: 1, climbs: 1, w: [2, 3], h: [10, 13],
    plan(g, room) {
      const f = frame(room); let level = 0;
      for (let a = 0; a < f.L; a++) {
        const up = a > 0 && a < f.L - 1 && a % 5 !== 0;   // a landing now and then
        // A landing stays flat: nothing else may build its own stairs on it (`claim` 2).
        for (let b = 0; b < f.W; b++) { const i = f.cell(a, b); g.rel[i] = level; if (up) stairs(g, i, f.fore, 6); else g.claim[i] = 2; }
        if (up) level += 6;
      }
      room.tallAt = (i) => (g.rel[i] + g.rise[i]) * U + 5; room.tall = level * U + 5; room.grounded = 1;
    },
    bend() {},
    dress(d) {
      const { r, room } = d, f = frame(room);
      for (let a = 0; a < f.L; a += 3) d.lamp("roof", f.cell(a, 0), { drop: 1 });
      d.sconces(6);
      d.corner(r.pick(["door", "chair", "tv", "gclock", "bear", "flamp"]), f.cell(f.L - 1, f.W - 1));   // what it was all for
    },
  },
  descent: {   // down a long way, across the bottom, and all the way up again
    odds: 4, big: 1, inner: 1, climbs: 1, w: [2, 3], h: [11, 13],
    plan(g, room, r) {
      const f = frame(room), run = r.int(3, Math.floor((f.L - 3) / 2)), tall = r.range(4.6, 6); let level = 0;
      for (let a = 0; a < f.L; a++) {
        const down = a >= 1 && a <= run, up = a >= f.L - 1 - run && a <= f.L - 2;
        if (down) level -= 6;
        for (let b = 0; b < f.W; b++) { const i = f.cell(a, b); g.rel[i] = level; if (down) stairs(g, i, f.back, 6); else if (up) stairs(g, i, f.fore, 6); else g.claim[i] = 2; }
        if (up) level += 6;
      }
      room.tallAt = () => tall; room.tall = tall; room.grounded = 1;   // one ceiling, level with the doors, over the whole drop
    },
    bend() {},
    dress(d) {
      const { r, room } = d, f = frame(room);
      for (let a = 1; a < f.L; a += 3) d.lamp("roof", f.cell(a, 0), { drop: 1 });
      d.sconces(6);
      d.corner(r.pick(["door", "chair", "tv", "tvs", "bust", "boxes"]), f.cell(f.L >> 1, f.W - 1));
    },
  },
  stairwell: {   // stairs round the four walls of a shaft, six floors of them
    odds: 4, big: 1, inner: 1, climbs: 1, w: [5, 5], h: [5, 5],
    plan(g, room, r) {
      const turn = r.chance(.5), c = (x, y) => (turn ? (room.y + x) * N + room.x + y : (room.y + y) * N + room.x + x);
      const path = [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [4, 1], [4, 2], [4, 3], [4, 4], [3, 4], [2, 4], [1, 4], [0, 4], [0, 3], [0, 2]];
      let level = 0;
      path.forEach(([x, y], q) => {
        const i = c(x, y); g.rel[i] = level;
        if (q % 4 === 0 || q === path.length - 1) { g.claim[i] = 2; return; }   // the corners and the top are landings
        const side = [0, 2, 1, 3][q >> 2];
        stairs(g, i, turn ? [2, 3, 0, 1][side] : side, 6); level += 6;
      });
      g.claim[c(0, 1)] = 2;
      const tall = level * U + 5;
      room.tallAt = () => tall; room.tall = tall; room.grounded = 1; room.exits = [c(0, 0), c(0, 1)]; room.top = c(0, 2);
    },
    bend() {},
    dress(d) {
      const { r, room, g, a } = d;
      // A handrail wherever the stairs or a landing look down on a drop.
      for (const i of room.cells) for (let s = 0; s < 4; s++) {
        const j = g.next(i, s), mine = g.dir[i];
        if (j < 0 || g.room[j] !== room.id || g.edge(i, s).wall || mine >= 0 && (s === mine || DIRS[s][0] === -DIRS[mine][0] && DIRS[s][1] === -DIRS[mine][1])) continue;
        const theirs = g.dir[j], joined = theirs >= 0 ? (theirs === s ? g.level[j] === g.level[i] : DIRS[theirs][0] === -DIRS[s][0] && DIRS[theirs][1] === -DIRS[s][1] && g.level[j] + g.rise[j] === g.level[i]) : false;
        if (joined || g.level[j] + (theirs >= 0 ? g.rise[j] : 0) > g.level[i] - (mine >= 0 ? -1 : 2)) continue;
        const [dx, dz] = DIRS[s], x = a.x(i) + dx * (CELL / 2 - .07), z = a.z(i) + dz * (CELL / 2 - .07);
        const yaw = mine >= 0 ? [0, Math.PI, -Math.PI / 2, Math.PI / 2][mine] : s < 2 ? Math.PI / 2 : 0;
        a.prop("banister", x, g.level[i] * U, z, yaw, { len: CELL - .02, high: mine >= 0 ? g.rise[i] * U : 0, cell: i });
      }
      d.lamp("roof", d.middle(), { drop: 1 });
      d.sconces(6);
      d.corner(r.pick(["door", "chair", "tv", "gclock", "bear"]), room.top);
    },
  },
  // ── Small ways in ─────────────────────────────────────────────────────────────────────
  den: {   // on your knees
    odds: 5, w: [1, 2], h: [1, 3],
    plan(g, room, r) { room.den = 1; room.tall = r.pick([1.24, 1.3, 1.4]); room.calm = 1; for (const i of room.cells) g.den[i] = 1; },
    dress(d) { const { r, room } = d, i = d.middle(); d.scatter([r.pick(["bear", "blocks", "beachball"])], r.pick([1, 2, 9])); if (room.cells.length > 1) d.scatter(["bear"], 1); d.flat("rug", i, 0); d.ember(i, r.pick([0xffb060, 0x7fd0ff, 0xff6a5a, 0xa0ff9a])); },
  },
  crawlway: {
    odds: 5, w: [1, 1], h: [3, 6],
    plan(g, room, r) { room.den = 1; room.tall = 1.26; room.calm = 1; for (const i of room.cells) g.den[i] = 1; },
    dress(d) { const { r, room } = d; for (const i of room.cells) if (r.chance(.4)) d.ember(i, r.pick([0xffb060, 0x7fd0ff, 0xff6a5a])); d.scatter(["bear", "blocks"], 1); },
  },
  // A passage that comes out somewhere else (maze-world.js, `tunnelAt`, which also lays it out and walls it in). The two
  // porches are ordinary floor; the block between them is as out of bounds for the dead as a crawl space.
  tunnel: {
    plan(g, room) {
      room.tall = 2.7; room.calm = 1;
      const [a, b, ...block] = room.cells;
      for (const i of block) g.den[i] = 1;
      for (const i of [a, b]) { g.claim[i] = 2; g.addZone(room, [i]); }
    },
    // The same at both ends, so nothing here is drawn by chance.
    dress(d) {
      const t = d.room.tunnel, [a, b, ...block] = d.room.cells, x0 = d.g.ox + (t.x + 1) * CELL, z0 = d.g.oz + t.y * CELL, low = t.low;
      const candle = (i, x, z) => { const y = d.a.floorAt(i); d.a.lamp("glow", i, { at: [x, y + .62, z], tint: 0xffb060, of: "candle" }); d.raw("ember", x, y, z, 0, { cell: i }); };
      if (t.mode !== 3) { for (const i of [a, b]) d.a.lamp("roof", i, { warm: 1, flick: 0 }); }
      else for (const i of [a, b]) candle(i, d.a.x(i, .85), d.a.z(i, .15));
      // One on the floor in the first corner, out of the way of feet; a lamp overhead half way, where there is head room.
      candle(block[1], x0 + 1.5 * CELL + (low ? .42 : .37), z0 + CELL / 2 - (low ? .42 : .37));
      if (t.mode !== 3 && !low) d.a.lamp("roof", block[4], { warm: 1, flick: 0 });
      else candle(block[7], x0 + 1.5 * CELL - (low ? .42 : .37), z0 + 2.5 * CELL + (low ? .42 : .37));
    },
  },
  // ── What is left over ─────────────────────────────────────────────────────────────────
  hall: {
    plan(g, room, r) { room.tall = r.pick([2.7, 3.3, 4.5, 4.5, 4.5, 6]); },
    dress(d) {
      const { r } = d;
      if (r.chance(.6)) d.sconces(1); else d.lamp(r.pick(["roof", "area"]), r.pick(d.room.cells), { flick: r.chance(.3) });
      const pick = r.int(0, 7);
      if (pick < 2) d.scatter([r.pick(["boxes", "chair", "barrel", "cone", "bin", "plant"])], 2);
      else if (pick === 2) d.wallLine(r.pick(["fdoor", "radiator", "bench", "shutter"]), 2);
      else if (pick === 3) d.walls("picture", 3, { up: 1.7, v: r.int(0, 3) });
      else if (pick === 4) d.pipes();
    },
  },
  closet: {
    plan(g, room, r) { room.tall = r.pick([2.4, 2.7, 4.5, 9]); },
    dress(d) { const { r } = d; d.scatter([r.pick(["shelf", "chair", "bear", "gclock", "sink", "tv", "booth", "boxes"])], 1); if (r.chance(.5)) d.lamp("roof", d.room.cells[0], { flick: r.chance(.5) }); },
  },
};

/** A gallery round the inside of a room, `lift` units up. */
function ring(g, room, lift) { const cells = room.cells.filter((i) => ringOf(room, i) === 0); g.addZone(room, cells, 1, lift); room.exits = cells; }

export function planRoom(g, room, r) { ROOM_TYPES[room.type].plan(g, room, r); }

export function decorateRoom(g, room, r, a) {
  const d = new Dress(g, room, r, a), { R } = d;
  // Its realm's rule: everything overhead, or on the walls instead of the floor.
  if (R && !room.den) { if (r.chance(R.flip)) d.flip = d.over = 1; else if (r.chance(R.side)) d.mute = 1; }
  ROOM_TYPES[room.type].dress(d);
  if (room.den || room.tunnel) return;
  if (d.mute) { d.mute = 0; d.sideways([d.kit("seat"), d.kit("table"), d.kit("store"), d.kit("seat")], Math.min(14, 3 + room.cells.length)); }
  d.oddities();
  d.light();
}
/** Room kinds whose furniture is what they are about: it stays, whatever the realm would have instead. */
const KEEP = new Set(["longstair", "descent", "stairwell", "nowhere", "doorfield", "giants", "chessroom", "toybox", "fairroom", "garage", "statues", "pendulum", "street", "playground", "party", "machines", "arcade", "ward", "bath", "kitchen", "bedroom", "nursery", "lifts", "causeway", "travelator", "airlock", "meadow", "pond", "chapel", "doors", "screens", "queuestair", "ballpit", "slidepool", "gatelounge", "sunken"]);
/** Uses that a realm's rule about size, colour and direction goes for. */
const LOOSE = new Set(["seat", "table", "bed", "store", "small", "screen"]);

/** Lamps in a chunk. The renderer lights the 8 bulbs and 4 beams that matter most from where you stand (maze-stage.js). */
const MAX = { roof: 36, glow: 5, area: 7, wall: 6, street: 3 };
const NEAR_LAMP = 6.5;

/** Puts lamps and furniture into one room. */
export class Dress {
  constructor(g, room, r, a) { this.g = g; this.room = room; this.r = r; this.a = a; this.boxes = g.placed ||= []; if (room.shapeBoxes && !room.wild) this.boxes.push(...room.shapeBoxes); this.flip = 0; this.only = null; this.out = null; this.lanes = new Map(); g.lampUse ||= { roof: 0, glow: 0, area: 0, wall: 0, street: 0 };
    this.R = room.alien || (g.realm && !room.stray && !room.wild ? g.realm : null); this.depth = g.depth || 0; this.swap = new Map(); this.shrink = 0; this.over = 0; this.mute = 0; this.keep = KEEP.has(room.type); }

  // ── The realm's own things ──
  /** What stands here where a room kind asks for `kind`. */
  own(kind) {
    const { R } = this; if (kind === "rungs" || !R || this.keep || R.has.has(kind)) return kind;
    const known = this.swap.get(kind); if (known) return known;
    const use = USE[kind]; let list = use && R.kit[use], k = kind;
    if (use === "wall") list = HANGS[kind] ? list?.filter((q) => HANGS[q]) : null;   // what stands on the floor against a wall stays
    if (list?.length) k = list[(this.room.id * 7 + kind.length * 3 + kind.charCodeAt(0)) % list.length];
    this.swap.set(kind, k); return k;
  }
  /** One of the realm's kinds for a use; in an odd room, one kind out of all there are. */
  kit(use) {
    const { R, r } = this;
    if (R) {
      const realmKit = R.kit[use] || USES[use], list = use === "wall" ? realmKit.filter((kind) => kind !== "rungs") : realmKit;
      const fallback = use === "wall" ? USES.wall.filter((kind) => kind !== "rungs") : USES[use];
      return R.one && LOOSE.has(use) ? R.kit[["seat", "small", "store"][R.seed % 3]][0] : r.pick(list.length ? list : fallback);
    }
    let k = this.swap.get("*" + use); if (!k) this.swap.set("*" + use, k = r.pick(USES[use].filter((q) => this.depth >= 4 || !MADE.has(q)))); return k;
  }
  /** How large the realm has its furniture. */
  size(kind, x, z) {
    if (this.shrink) return this.shrink;
    const { R, g } = this; if (!R || R.scale === 1 && !R.grow || !LOOSE.has(USE[kind])) return 1;
    return R.grow && !g.still ? Math.max(.4, Math.min(2.4, .4 + Math.hypot(x - R.at[0], z - R.at[1]) / (R.wide ? 130 : 45))) : R.scale;
  }
  /** Which way a loose thing looks, if the realm has a say in it. */
  aim(x, z, yaw) { const { R, g } = this; return !R ? yaw : R.face && !g.still ? Math.atan2(R.at[0] - x, R.at[1] - z) : R.yaw ?? yaw; }
  /** `v` of a made-up thing says how it is built: the realm's way, or in an odd room one of its own. */
  build(kind, v) { return MADE.has(kind) ? (this.R ? this.R.made : (this.room.odd ??= this.r.int(0, 1048575) * 4)) | (v & 3) : v; }

  plain(i) { return this.g.dir[i] < 0; }
  free(i) { return this.g.dir[i] < 0 && !this.g.shut[i] && !this.g.pit[i] && this.g.bar[i] !== 15; }
  any() { const l = this.room.cells.filter((i) => this.free(i) && (!this.only || this.only(i))); return l.length ? this.r.pick(l) : this.room.cells[0]; }
  /** The cell nearest the middle of the room (a flat one if there is one). */
  middle() {
    const { room } = this, mx = room.x + (room.w - 1) / 2, my = room.y + (room.h - 1) / 2; let best = room.cells[0], d = 1e9;
    for (const i of room.cells) { const k = Math.hypot(i % N - mx, ((i / N) | 0) - my) + (this.free(i) ? 0 : 3); if (k < d) { d = k; best = i; } }
    return best;
  }
  centreOf(i) { return [this.a.x(i), this.a.z(i)]; }
  /** Corners where four cells of the room meet on one level: the only places with 2.4 m clear of every walking line. */
  vertices() {
    const { g, room } = this, out = [];
    for (const i of room.cells) {
      const x = i % N, y = (i / N) | 0; if (!x || !y) continue;
      const four = [i, i - 1, i - N, i - N - 1];
      if (four.every((c) => g.room[c] === room.id && this.plain(c) && !g.shut[c] && !g.pit[c] && g.level[c] === g.level[i] && g.deck[c] === g.deck[i])
        && !g.west[i].wall && !g.north[i].wall && !g.west[i - N].wall && !g.north[i - 1].wall) out.push(i);
    }
    return out;
  }
  column(i, half) { this.a.column(i, half); }

  // ── Machinery ──
  /** Is this cell bare floor with bare floor of the same room on all four sides? */
  clear(i) {
    const { g, room } = this; if (!this.free(i) || g.deck[i] > -900 || g.claim[i] === 1) return false;
    return [0, 1, 2, 3].every((s) => { const j = g.next(i, s); return j >= 0 && g.room[j] === room.id && !g.edge(i, s).wall && g.level[j] === g.level[i] && g.dir[j] < 0 && !g.pit[j]; });
  }
  /** One of these cells for something that moves, with nobody's way over it and nothing else in it; -1 if none will do. */
  machine(list, room = 0) {
    const { g, a, r } = this;
    for (const i of r.shuffle(list.slice())) {
      if (!this.clear(i) || !a.block(this.room, i)) continue;
      const x = a.x(i), z = a.z(i), h = CELL / 2 - room, y = a.floorAt(i); this.boxes.push([x - h, y - .1, z - h, x + h, g.ceil[i], z + h]);
      // Its gallery has no rail on that side.
      (this.room.open ||= []).push(i); return i;
    }
    return -1;
  }
  /** Something flat on side s of a hole's cell, `u` metres along the wall there, at height y. */
  inHole(i, s, kind, y, u, o = {}) {
    const { g } = this, x0 = g.ox + (i % N) * CELL, z0 = g.oz + ((i / N) | 0) * CELL, off = HW + .004;
    this.raw(kind, s === 0 ? x0 + CELL - off : s === 1 ? x0 + off : x0 + u, y, s === 2 ? z0 + CELL - off : s === 3 ? z0 + off : z0 + u, INWARD[s], { cell: i, ...o });
  }
  /** Things against the walls of an upper floor. */
  upstairs(kinds, n) {
    const { g, a, r } = this; let made = 0; if (this.mute) return;
    for (const [i, s] of r.shuffle(this.sides())) {
      if (made >= n) return; if (!g.deckNav[i]) continue;
      const kind = this.own(r.pick(kinds)), v = this.build(kind, r.int(0, 11)), [x, z] = this.at(i, s, CELL * r.pick([.3, .5, .7]), backOf(kind, { v }) * this.size(kind, a.x(i), a.z(i)) + .024);
      if (!FLAT.has(kind) && this.put(kind, i, x, z, INWARD[s], { v, up: g.deck[i] * U - a.floorAt(i) + .002 })) made++;
    }
  }

  // ── Lamps ──
  lamp(kind, i, o = {}) {
    const use = this.g.lampUse, { R } = this;
    if (R && (kind === "roof" || kind === "area")) {
      if (R.dark && this.r.chance(R.dark)) return false;
      if (R.lamps === "roof" || R.lamps === "area" && use.area < MAX.area) kind = R.lamps;
    }
    if (kind !== "glow" && (this.g.bar[i] === 15 && !o.at || this.g.pit[i] || this.g.shut[i])) return false;
    if (kind !== "glow" && (use[kind] >= MAX[kind] || this.g.lamps.some((l) => l.kind !== "glow" && l.kind !== "wall" && Math.hypot(l.i % N - i % N, ((l.i / N) | 0) - ((i / N) | 0)) * CELL < NEAR_LAMP))) return false;
    if (kind === "glow" && use.glow >= MAX.glow) return false;
    use[kind]++;
    this.a.lamp(kind, i, { ...this.shine(), ...o, flick: o.flick === true || (typeof o.flick === "number" && this.r.chance(o.flick)) ? 1 + this.r() * 99 : 0, ...(o.vertex ? { u: 0, v: 0 } : {}) });
    return true;
  }
  /** The colour of the light here: one for a room, and mostly one for a realm. */
  shine() { const { R, r } = this; this.glow ??= { warm: r.chance(R ? R.warm : .3) ? 1 : 0, ...(R?.hue ? { hue: R.hue } : {}) }; return this.glow; }
  lampGrid(kind, step, p, o) { const { room, r } = this, ox = r.int(0, step - 1), oy = r.int(0, step - 1); for (const i of room.cells) if ((i % N - room.x) % step === ox % Math.min(step, room.w) && (((i / N) | 0) - room.y) % step === oy % Math.min(step, room.h) && r.chance(p)) this.lamp(kind, i, o); }
  /** Hardly any room is without a lamp: a dark one is a surprise, not a hole. */
  light() {
    const { room, r, g } = this, own = () => g.lamps.filter((l) => l.kind !== "glow" && g.room[l.i] === room.id);
    if (own().length ? room.cells.length < 11 : r.chance(Math.max(room.type === "closet" ? .35 : .1, this.R?.dark || 0))) return;
    const flat = r.shuffle(room.cells.filter((i) => this.free(i) && g.deck[i] < -900)), want = Math.ceil(room.cells.length / 10 * (1 - .8 * (this.R?.dark || 0)));
    for (const i of [this.middle(), ...flat]) {
      const have = own(); if (have.length >= want) return;
      if (g.lampUse.roof >= MAX.roof || !this.free(i) || g.deck[i] > -900 || have.some((l) => Math.hypot(l.i % N - i % N, ((l.i / N) | 0) - ((i / N) | 0)) < 3)) continue;
      g.lampUse.roof++;
      this.a.lamp("roof", i, { ...this.shine(), flick: r.chance(.14) ? 1 + r() * 99 : 0 });
    }
  }
  line(kind, step, o) { const f = frame(this.room), at = this.r.int(0, step - 1); for (let a = at; a < f.L; a += step) this.lamp(kind, f.cell(a, 0), o); }
  sconces(n) {
    for (const [i, s] of this.r.shuffle(this.sides())) {
      if (n <= 0 || this.g.lampUse.wall >= MAX.wall) return;
      if (this.g.lamps.some((l) => l.kind === "wall" && Math.hypot(l.i % N - i % N, ((l.i / N) | 0) - ((i / N) | 0)) < 2)) continue;
      const q = this.at(i, s, CELL / 2, .1); if (this.a.roof(i, q[0], q[1]) < this.a.floorAt(i) + 2.7 || this.room.shapeBoxes && this.a.covered(this.room, q[0], q[1], .3, s < 2)) continue;
      this.g.lampUse.wall++; this.a.lamp("wall", i, { side: s, ...(this.R?.hue ? { hue: this.R.hue } : {}) }); this.hung(i, s, CELL / 2, .3, 1.7, 2.4); n--;
    }
  }
  street(i, s) {
    if (this.g.lampUse.street >= MAX.street) return;
    const p = this.wallSpot("slamp", i, s, CELL * .18, {}); if (!p) return;
    this.g.lampUse.street++; this.a.lamp("street", i, { at: [p.x + Math.sin(p.yaw) * .68, p.y + 4.1, p.z + Math.cos(p.yaw) * .68] });
  }

  // ── Placing ──
  /** Walls of the room that something can stand against or hang on: [cell, side]. */
  sides(list = this.room.cells) {
    const out = [];
    for (const i of list) { if (!this.plain(i) || this.g.shut[i] || this.g.pit[i] || (this.only && !this.only(i)) || (this.out && this.out.includes(i))) continue; for (let s = 0; s < 4; s++) if (this.a.solid(i, s)) out.push([i, s]); }
    return out;
  }
  /** The point `u` metres along side s of cell i, `off` metres in from the wall. */
  at(i, s, u, off) { const x0 = this.g.ox + (i % N) * CELL, z0 = this.g.oz + ((i / N) | 0) * CELL, d = HW + off; return s === 0 ? [x0 + CELL - d, z0 + u] : s === 1 ? [x0 + d, z0 + u] : s === 2 ? [x0 + u, z0 + CELL - d] : [x0 + u, z0 + d]; }
  /** Does this piece stand clear of walls, walking lines, other pieces, floors of another height and the ceiling? */
  fits(p, floor, wall = -1) {
    const { g, room, a } = this, list = a.boxes(p);
    for (const b of list) {
      const x0 = (b[0] - g.ox) / CELL, x1 = (b[3] - g.ox) / CELL, z0 = (b[2] - g.oz) / CELL, z1 = (b[5] - g.oz) / CELL;
      for (let y = Math.floor(z0); y <= Math.floor(z1); y++) for (let x = Math.floor(x0); x <= Math.floor(x1); x++) {
        if (x < 0 || y < 0 || x >= N || y >= N) return false;
        const i = y * N + x;
        if (g.room[i] !== room.id || g.level[i] !== g.level[p.cell] || !this.plain(i)) return false;
        const top = g.deck[i] > -900 && b[1] < g.deck[i] * U ? g.deck[i] * U - .28 : g.ceil[i];   // above a gallery the room goes on
        if (b[4] > top + (p.flip ? .002 : -.03)) return false;
        if (g.shut[i] || g.pit[i]) return false;
        if (room.roof && !p.flip) for (const [q, w] of [[0, 2], [0, 5], [3, 2], [3, 5]]) if (b[4] > a.roof(i, b[q], b[w]) - .03) return false;
        const cx = g.ox + x * CELL, cz = g.oz + y * CELL, m = HW + .004;
        for (let s = 0; s < 4; s++) {
          const e = g.edge(i, s), on = e ? e.wall : true;
          if (!on || s === wall) continue;
          if (s === 0 ? b[3] > cx + CELL - m : s === 1 ? b[0] < cx + m : s === 2 ? b[5] > cz + CELL - m : b[2] < cz + m) return false;
        }
        for (const [q, w] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
          const h = x + q < N && y + w < N ? g.columns[(y + w) * N + x + q] : 0, kx = cx + q * CELL, kz = cz + w * CELL;
          if (h && b[3] > kx - h && b[0] < kx + h && b[5] > kz - h && b[2] < kz + h) return false;
        }
        if (b[4] < floor + .3 || b[1] > floor + 2.1) continue;
        let lanes = this.lanes.get(i); if (!lanes) this.lanes.set(i, lanes = a.lanes(i));
        for (const [ax, az, bx, bz] of lanes) for (let t = 0; t <= 1; t += .125) {
          const px = cx + ax + (bx - ax) * t, pz = cz + az + (bz - az) * t;
          const dx = Math.max(b[0] - px, px - b[3], 0), dz = Math.max(b[2] - pz, pz - b[5], 0);
          if (dx * dx + dz * dz < .23) return false;
        }
      }
      for (const o of this.boxes) if (b[0] < o[3] && b[3] > o[0] && b[2] < o[5] && b[5] > o[2] && b[1] < o[4] && b[4] > o[1]) return false;
    }
    return list;
  }
  /** Put a piece at a world place in cell i if it fits. */
  put(kind, i, x, z, yaw, o = {}, wall = -1) {
    if (this.g.props.length > MOST) return null;
    kind = this.own(kind);
    const { room, a } = this, scale = o.scale ?? this.size(kind, x, z), top = this.g.deck[i] > -900 ? this.g.deck[i] * U - .28 : room.roof ? a.roof(i, x, z) : this.g.ceil[i];
    // On sloping ground it stands on the lowest point under it.
    const floor = room.land ? Math.min(a.ground(i, x, z), ...[[.35, 0], [-.35, 0], [0, .35], [0, -.35]].map(([p, q]) => a.ground(i, x + p, z + q))) : a.floorAt(i);
    const flip = this.flip && !o.up && kind !== "rungs", p = { v: this.r.int(0, 11), ...o, kind, x, y: flip ? top : floor + (o.up || 0), z, yaw, cell: i, ...(flip ? { flip: 1 } : {}) };
    p.v = this.build(kind, p.v); if (scale !== 1) p.scale = scale; if (this.R?.tint && LOOSE.has(USE[kind])) p.tint = this.R.tint;
    if (kind === "trunk") p.high = Math.floor((top - floor - .05) * 10) / 10;
    if (kind === "rungs" && !p.high) p.high = Math.floor((top - floor - .3) * 10) / 10;   // up to the ceiling, and no further
    const list = this.fits(p, floor, wall); if (!list) return null;
    if (o.heap) { delete p.heap; this.g.props.push(p); return p; }   // a heap's pieces lie in one another
    for (const b of list) this.boxes.push([b[0] - .02, b[1], b[2] - .02, b[3] + .02, b[4], b[5] + .02]);
    this.g.props.push(p); this.g.busy[i] = 1;
    return p;
  }
  /** Put a piece at a world place, whichever cell that is. */
  putAt(kind, x, z, yaw, o = {}) {
    const { g, room } = this, c = Math.floor((x - g.ox) / CELL), w = Math.floor((z - g.oz) / CELL), i = w * N + c;
    return c < 0 || w < 0 || c >= N || w >= N || g.room[i] !== room.id || !this.free(i) ? null : this.put(kind, i, x, z, yaw, o);
  }
  /** What the realm's rule adds to a loose piece: another on top of it, or its twin across the room. */
  echo(p) {
    const { R, room, g, r } = this; if (!R || !p || !LOOSE.has(USE[p.kind])) return;
    if (R.twin) this.putAt(p.kind, 2 * g.ox + (2 * room.x + room.w) * CELL - p.x, 2 * g.oz + (2 * room.y + room.h) * CELL - p.z, p.yaw + Math.PI, { v: p.v });
    if (R.stacked && !p.flip) for (let k = 0, last = p; k < 3 && last && r.chance(.75); k++) last = this.put(p.kind, p.cell, p.x, p.z, p.yaw + r.range(-.5, .5), { v: p.v, up: Math.max(...this.a.boxes(last).map((b) => b[4])) - this.a.floorAt(p.cell) + .004 });
  }
  /** Something big in the middle of the way: bodies go round it, and it is not put where they could not. */
  landmark(kind, o = {}, i = -1, yaw = null) {
    const { g, room, a, r } = this; if (this.mute || this.R && r.chance(this.R.bare) || g.props.length > MOST) return null;
    kind = this.own(kind);
    for (let t = 0; t < (i >= 0 ? 1 : 12); t++) {
      const c = i >= 0 ? i : this.any(), on = i >= 0 || r.chance(.5) ? .5 : 0, x = a.x(c, on), z = a.z(c, on), p = { v: r.int(0, 11), ...o, kind, x, y: a.ground(c, x, z), z, yaw: this.aim(x, z, yaw ?? r.int(0, 3) * Math.PI / 2), cell: c }; p.v = this.build(kind, p.v); if (this.R?.tint && LOOSE.has(USE[kind])) p.tint = this.R.tint;
      const list = a.boxes(p);
      if (room.land) p.y = Math.min(p.y, ...list.map((b) => Math.min(a.ground(c, b[0], b[2]), a.ground(c, b[3], b[5]), a.ground(c, b[0], b[5]), a.ground(c, b[3], b[2]))));
      const ok = list.length && list.every((b) => {
        const x0 = Math.floor((b[0] - g.ox - .2) / CELL), x1 = Math.floor((b[3] - g.ox + .2) / CELL), z0 = Math.floor((b[2] - g.oz - .2) / CELL), z1 = Math.floor((b[5] - g.oz + .2) / CELL);
        if (x0 < 0 || z0 < 0 || x1 >= N || z1 >= N) return false;
        for (let q = z0; q <= z1; q++) for (let w = x0; w <= x1; w++) {
          const k = q * N + w; if (g.room[k] !== room.id || g.level[k] !== g.level[c] || g.shut[k] || g.pit[k] || !this.plain(k) || g.deck[k] > -900 || b[4] > (room.roof ? a.roof(k, x, z) : g.ceil[k]) - .1) return false;
          // Inside one room the walls between its cells count too.
          for (const s of [0, 2]) { const j = g.next(k, s), inside = j >= 0 && (s ? q < z1 : w < x1); if (inside && g.edge(k, s).wall) return false; }
          for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) if (w + u < N && q + v < N && g.columns[(q + v) * N + w + u]) return false;
        }
        return !this.boxes.some((e) => b[0] < e[3] && b[3] > e[0] && b[2] < e[5] && b[5] > e[2] && b[1] < e[4] && b[4] > e[1]);
      });
      if (!ok || !a.shape(room, () => { (room.forms ||= []).push({ t: "block", b: a.boxes(p) }); })) continue;
      g.props.push(p); return p;
    }
    return null;
  }
  /** Furniture standing on the walls as if they were floors. */
  sideways(kinds, n) {
    const { r, a, g, room } = this; let made = 0;
    for (let t = 0; t < n * 6 && made < n; t++) {
      const sides = this.sides(); if (!sides.length) return;
      const [i, s] = r.pick(sides), kind = this.own(r.pick(kinds)); if (!KINDS.has(kind)) continue;
      const [x, z] = this.at(i, s, CELL * r.range(.25, .75), .004), floor = a.floorAt(i), p = { v: this.build(kind, r.int(0, 11)), kind, x, y: floor + r.range(2.35, Math.max(2.4, g.ceil[i] - floor - .8)), z, yaw: 0, lie: s, cell: i }, list = this.fits(p, floor, s);
      if (!list || list.some((b) => b[1] < floor + 1.95)) continue;
      for (const b of list) this.boxes.push(b);
      g.props.push(p); made++;
    }
  }
  /** A small light near the floor with nothing to show where it comes from but a candle-end. */
  ember(i, tint) { if (this.g.props.some((q) => q.kind === "ember" && q.cell === i)) return; const [x, z] = this.centreOf(i), y = this.a.floorAt(i); this.lamp("glow", i, { at: [x + .4, y + .62, z + .3], tint, of: "candle" }); this.raw("ember", x + .4, y, z + .3, 0, { cell: i }); }
  raw(kind, x, y, z, yaw, o = {}) { this.a.prop(kind, x, y, z, yaw, o); }
  /** Against the wall on side s of cell i, `u` metres along it. */
  wallSpot(kind, i, s, u, o = {}, gap = 0) {
    kind = this.own(kind);
    const { g } = this, yaw = INWARD[s] + (o.turn || 0), scale = o.scale ?? this.size(kind, this.a.x(i), this.a.z(i)), depth = o.up !== undefined || FLAT.has(kind) ? 0 : backOf(kind, { ...o, v: this.build(kind, o.v || 0) }) * scale + .02 + gap, off = HW + depth + .004;
    if (scale !== 1) o = { ...o, scale };
    const x0 = g.ox + (i % N) * CELL, z0 = g.oz + ((i / N) | 0) * CELL;
    const x = s === 0 ? x0 + CELL - off : s === 1 ? x0 + off : x0 + u, z = s === 2 ? z0 + CELL - off : s === 3 ? z0 + off : z0 + u;
    return this.put(kind, i, x, z, yaw, o, FLAT.has(kind) || o.up !== undefined ? s : -1);
  }
  hung(i, s, u, half, y0, y1) {
    const { g } = this, f = this.a.floorAt(i), x0 = g.ox + (i % N) * CELL, z0 = g.oz + ((i / N) | 0) * CELL, d = HW + .3;
    this.boxes.push(s === 0 ? [x0 + CELL - d, f + y0, z0 + u - half, x0 + CELL, f + y1, z0 + u + half] : s === 1 ? [x0, f + y0, z0 + u - half, x0 + d, f + y1, z0 + u + half]
      : s === 2 ? [x0 + u - half, f + y0, z0 + CELL - d, x0 + u + half, f + y1, z0 + CELL] : [x0 + u - half, f + y0, z0, x0 + u + half, f + y1, z0 + d]);
  }
  /** Up to n pieces standing along the walls, all alike. */
  wallLine(kind, n, o = {}) {
    const { r, R } = this; let made = 0; if (this.mute && !FLAT.has(kind) || R && r.chance(R.bare)) return 0;
    if (R) { kind = this.own(kind); n = Math.ceil(n * R.many); }
    const base = { v: r.int(0, 11), ...o }; delete base.twice; delete base.glow; delete base.headOn; if (base.up === null) delete base.up;
    for (const [i, s] of r.shuffle(this.sides())) {
      if (made >= n) break;
      const p = [o.twice ? .27 : .5, .73].slice(0, o.twice ? 2 : 1);
      for (const t of p) {
        const placed = o.headOn ? this.wallSpot(kind, i, s, CELL * t + r.range(-.2, .2), { ...base }) || this.wallSpot(kind, i, s, CELL / 2, { ...base, turn: Math.PI / 2 }, .0) : this.wallSpot(kind, i, s, CELL * t, base);
        if (!placed) continue;
        made++; if (R?.stacked) this.echo(placed);
        if (o.glow && r.chance(o.glow === 1 ? .6 : o.glow)) this.lamp("glow", i, { at: [placed.x + Math.sin(placed.yaw) * 1.1, placed.y + 1.25, placed.z + Math.cos(placed.yaw) * 1.1], tint: this.R?.hue || (kind === "vending" ? 0xcfe0ee : 0x9db8d8), of: kind });
      }
    }
    return made;
  }
  /** Things hung on the walls. */
  walls(kind, n, o = {}) {
    const { r } = this, up = o.up === null ? undefined : o.up; let made = 0; kind = this.own(kind);
    for (const [i, s] of r.shuffle(this.sides())) {
      if (made >= n) return;
      const q = { ...o }; if (up === undefined) q.up = HANGS[kind] ?? 0; else q.up = up;
      if (this.wallSpot(kind, i, s, CELL * r.pick([.3, .5, .5, .7]), q)) made++;
    }
  }
  /** Loose pieces: against walls, in corners, out on the floor. */
  scatter(kinds, n, o = {}) {
    const { r, a, R } = this, yawAll = r.pick([0, 1, 2, 3]) * Math.PI / 2, v = o.v ?? undefined;
    if (this.mute || R && r.chance(R.bare)) return;
    if (R) n = Math.ceil(n * R.many);
    // Out of the way is near the corners of a cell.
    const off = () => (r.chance(.55) ? r.chance(.5) ? r.range(.02, .2) : r.range(.8, .98) : r.range(.08, .92));
    for (let t = 0, made = 0; t < n * 7 && made < n; t++) {
      const i = this.any(); if (this.out && this.out.includes(i)) continue;
      if (!this.free(i)) return;
      const kind = this.own(r.pick(kinds)), x = a.x(i, off()), z = a.z(i, off());
      const yaw = o.yaw ?? (o.sameWay ? yawAll : o.face ? Math.atan2(o.face[0] - x, o.face[1] - z) : NEAT.has(kind) ? r.int(0, 3) * Math.PI / 2 : r() * Math.PI * 2);
      const p = this.put(kind, i, x, z, o.yaw === undefined ? this.aim(x, z, yaw) : yaw, { ...(v === undefined ? {} : { v }), ...(o.high ? { high: o.high } : {}) });
      if (p) { made++; this.echo(p); }
    }
  }
  tryIn(cells, kind, o = {}) {
    if (this.mute) return false;
    for (const [i, s] of this.r.shuffle(this.inside(cells))) if (this.wallSpot(kind, i, s, CELL * this.r.pick([.3, .5, .7]), o)) return true;
    const i = this.r.pick(cells);
    for (let t = 0; t < 8; t++) if (this.put(kind, i, this.a.x(i, this.r.range(.12, .88)), this.a.z(i, this.r.range(.12, .88)), this.r.int(0, 3) * Math.PI / 2, o)) return true;
    return false;
  }
  inside(cells) { const out = []; for (const i of cells) for (let s = 0; s < 4; s++) { const e = this.g.edge(i, s); if (e ? e.wall && !e.door && !e.cut && !e.portal : !this.g.portalAt(i, s)) out.push([i, s]); } return out; }
  /** In the clear square round a corner of four cells; returns the cell or 0. */
  atVertex(kind, o = {}) {
    for (const i of this.r.shuffle(this.vertices())) if (!this.g.columns[i] && this.put(kind, i, this.a.x(i, 0), this.a.z(i, 0), this.r.int(0, 3) * Math.PI / 2, o)) return i;
    return 0;
  }
  corner(kind, i) { for (const [u, v] of this.r.shuffle([[.24, .24], [.76, .24], [.24, .76], [.76, .76]])) if (this.put(kind, i, this.a.x(i, u), this.a.z(i, v), Math.atan2(.5 - u, .5 - v))) return true; return false; }
  centre(kind, i) { if (kind === "pendantUp") kind = "flamp"; const [x, z] = this.centreOf(i); return this.put(kind, i, x, z, this.r.int(0, 3) * Math.PI / 2) || this.corner(kind, i) || this.atVertex(kind); }
  end(kind) { const f = frame(this.room), i = f.cell(this.r.chance(.5) && this.room.type !== "chapel" ? 0 : f.L - 1, f.W >> 1); return this.tryIn([i], kind); }
  /** Painted or laid on the floor: one thing to a square. */
  flat(kind, i, yaw, o = {}) { if (!this.plain(i) || this.room.land || this.g.props.some((q) => q.cell === i && (q.kind === "rug" || q.kind === "hopscotch" || q.kind === "stripes"))) return; const [x, z] = this.centreOf(i), p = { v: this.r.int(0, 11), ...o, kind, x, y: this.a.floorAt(i), z, yaw, cell: i }; if (kind !== "rug" || this.level(i)) this.g.props.push(p); }
  level(i) { return this.room.cells.every((c) => this.g.level[c] === this.g.level[i]); }
  /** Something on a string from the ceiling, `up` metres above the floor. */
  hang(kind, i, up) { kind = this.own(kind); const [x, z] = this.centreOf(i), y = this.a.floorAt(i) + up, len = Math.round((this.a.roof(i, x, z) - y) * 10) / 10; if (this.g.shut[i] || this.g.pit[i]) return; if (len > (kind === "moon" ? 1.2 : .6) && this.g.deck[i] < -900) this.raw(kind, x, y, z, this.r() * 6, { len: kind === "moon" ? len - .85 : len - .2, cell: i, v: this.build(kind, this.r.int(0, 11)) }); }
  giant(v) {
    const { r } = this, list = r.shuffle(this.vertices());
    // Legs stand on cell corners, so the lines through the middles of the cells run between them.
    for (const kind of ["gtable", "gchair", "gchair"]) for (const i of list) {
      const wide = kind === "gtable" ? r.pick([1, 2]) : 1;
      if (this.put(kind, i, this.a.x(i, wide / 2), this.a.z(i, .5), kind === "gchair" ? r.int(0, 3) * Math.PI / 2 : 0, { v, len: CELL, high: kind === "gtable" ? wide : 0 })) break;
    }
  }
  /** Handrails along the open sides of decks and stairwells. `p`: how much of them is still there. */
  rails(p = .9) {
    const { g, room, a, r } = this;
    for (const i of room.cells) {
      if (!g.deckNav[i]) continue;
      for (let s = 0; s < 4; s++) {
        const j = g.next(i, s), e = g.edge(i, s);
        if (j < 0 || !e || e.wall || g.room[j] !== room.id || g.deckNav[j] || room.open?.includes(j)) continue;
        const top = (g.level[j] + g.rise[j]) * U; if (top > g.deck[i] * U - .5 || !r.chance(p)) continue;
        e.rail = true;
        const [dx, dz] = DIRS[s]; a.prop("rail", a.x(i) + dx * (CELL / 2 - .06), g.deck[i] * U, a.z(i) + dz * (CELL / 2 - .06), s < 2 ? Math.PI / 2 : 0, { len: CELL - (r.chance(.12) ? 1.4 : .02), cell: i });
      }
    }
  }
  /** Openings high in the walls into the rooms next door. `up`: metres above the floor. */
  windows(n, p, up) {
    const { g, a, r } = this;
    for (const [i, s] of r.shuffle(this.sides())) {
      const j = g.next(i, s); if (n <= 0) return; if (j < 0 || g.den[j] || g.pit[j] || !r.chance(p)) continue;
      const lo = Math.max(a.floorAt(i) + up * r.range(.7, 1.1), a.floorAt(j) + g.rise[j] * U + .9), hi = lo + r.range(.9, 1.8), w = r.range(.9, 2.2);
      if (hi > Math.min(g.ceil[i], g.ceil[j]) - .3 || g.deck[i] > -900 && Math.abs(g.deck[i] * U - lo) < 1.2 || g.deck[j] > -900) continue;
      if (a.cut(i, s, (CELL - w) / 2, (CELL + w) / 2, lo, hi, "window")) n--;
    }
  }
  pipes() { const f = frame(this.room), i = this.any(), [x, z] = this.centreOf(i), y = this.g.ceil[i] - .3; if (!this.room.rect || this.g.deck[i] > -900) return; const mx = this.g.ox + (this.room.x + this.room.w / 2) * CELL, mz = this.g.oz + (this.room.y + this.room.h / 2) * CELL, v = this.r.int(0, 8); if (this.level(i) && y > this.a.floorAt(i) + 2.3) for (const k of [-1.1, -.75]) this.raw("pipe", f.turned ? mx : x + k, y, f.turned ? z + k : mz, f.turned ? 0 : Math.PI / 2, { len: f.L * CELL - .42, v, cell: i }); }

  /** What makes any room a little wrong. */
  oddities() {
    const { r, g, a, room, R } = this; this.flip = this.over; this.out = null;
    const sides = r.shuffle(this.sides());
    for (const [i, s] of sides) {
      const j = g.next(i, s); if (j < 0 || g.room[j] === room.id || !this.plain(j) || g.den[j] || g.pit[j] || g.deck[i] > -900 || g.deck[j] > -900 || !r.chance(.075)) continue;
      const lo = Math.max(a.floorAt(i), a.floorAt(j)), even = Math.abs(g.level[i] - g.level[j]) <= 1, high = Math.min(g.ceil[i], g.ceil[j]);
      const free = (u0, u1, y0, y1) => !this.boxes.some((b) => { const cx = g.ox + (i % N) * CELL, cz = g.oz + ((i / N) | 0) * CELL, along = s < 2 ? [b[2] - cz, b[5] - cz] : [b[0] - cx, b[3] - cx], off = s === 0 ? cx + CELL - b[3] : s === 1 ? b[0] - cx : s === 2 ? cz + CELL - b[5] : b[2] - cz; return Math.abs(off) < 1.2 && along[1] > u0 - .1 && along[0] < u1 + .1 && b[4] > y0 && b[1] < y1; });
      const what = r.weigh([["window", 5], ["crawl", even ? 4 : 0], ["slot", 3], ["port", 3]]), mid = CELL * r.pick([.35, .5, .65]);
      const [w, y0, y1] = what === "window" ? [1.5, .95, 2.2] : what === "crawl" ? [1.1, 0, 1.22] : what === "slot" ? [2.4, 1.5, 1.8] : [.7, 1.2, 1.9];
      if (lo + y1 < high - .3 && free(mid - w / 2, mid + w / 2, lo + y0, lo + y1)) a.cut(i, s, Math.max(.35, mid - w / 2), Math.min(CELL - .35, mid + w / 2), what === "crawl" ? lo : lo + y0, lo + y1, what);
    }
    // In a realm only its own rule is out of the ordinary, and it is so in every room.
    if (R) {
      if (room.cells.length > 2) for (const [kind, n, o] of R.extra) {
        if (o.ember) for (let k = 0; k < n; k++) this.ember(this.any(), R.hue || 0xffb060);
        else if (o.hang) this.hang(kind, this.any(), r.range(3, 4)); else if (o.loose || kind === "tv") this.scatter([kind], n);
        else this.walls(kind, Math.min(n, 1 + (room.cells.length >> 1)), { v: o.v, up: kind === "fdoor" ? 0 : null });
      }
      if (R.mouths && room.cells.length > 5 && r.chance(.45)) holes(this, r.int(1, 2), R.mouths);
      return;
    }
    if (r.chance(.16)) this.walls("fdoor", 1, { up: r.pick([1.1, 1.9, .5]) });
    if (r.chance(.12)) this.walls("exit", 1, { up: r.pick([.5, 1.3, 2.3]) });
    if (r.chance(.12)) this.walls("clock", 1, { up: r.pick([.4, 2.1, 3.1]) });
    if (r.chance(.14)) this.walls("notice", 1, { up: 1.6 });
    if (r.chance(.07)) this.scatter(["balloon"], 1);
    if (r.chance(.08)) this.scatter(["bear"], 1);
    if (r.chance(.06)) { this.flip = 1; this.scatter(["dchair", "table", "chair"], 1); this.flip = 0; }
    if (r.chance(.08)) this.scatter(["door"], 1, { v: r.int(0, 7) });
  }
}

/** Kinds of public places (maze-places.js). */
Object.assign(ROOM_TYPES, ROOMS);

/** Kinds whose origin is on the wall, with what they need behind them already in it. */
const FLAT = new Set(["fdoor", "lift", "shutter", "clock", "exit", "notice", "picture", "skywin", "radiator", "rungs", "curtain", "gclock", "sink", "mwall", "drawing"]);
/** Furniture in one chunk, at most: what is drawn costs, however good the idea. */
const MOST = 430;
/** Where things that hang are hung, when nobody says otherwise. */
const HANGS = { clock: 2.1, exit: 2.35, notice: 1.6, picture: 1.7, skywin: 1.8, mwall: 1.7, drawing: 1.35, fdoor: 0 };
/** Kinds that look wrong at an odd angle to the walls. */
const NEAT = new Set(["shelf", "lockers", "vending", "fridge", "cabinet", "table", "bed", "desk", "sofa", "piano", "tub", "booth", "bench", "pew", "tv", "tvs", "arcade", "cake", "mtable", "mstore", "mmachine", "mscreen"]);
const KINDS = new Set(PROP_KINDS);
const backs = new Map();
/** Distance from a piece's origin to its back. */
function backOf(kind, o) {
  const key = MADE.has(kind) ? kind + o.v : kind; if (backs.size > 900) backs.clear();
  let b = backs.get(key);
  if (b === undefined) { b = 0; for (const q of propParts({ kind, v: o.v, len: o.len, high: o.high })) if (!q.ghost) b = Math.max(b, q.d / 2 - q.z); backs.set(key, b); }
  return o.turn ? .5 : b;
}
