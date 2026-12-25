/**
 * The Zombie Arena maze as data: an endless run of rooms with no gaps between them.
 *
 * The world is cut into chunks of N x N cells. Every cell belongs to a room and has a floor height, a ceiling height
 * and, sometimes, a second floor above it (a deck: a bridge, a gallery, the roof of a house that stands indoors).
 * Between two cells there is an edge: open, or a wall that may have one opening in it. That is the whole model, and
 * everything else is read from it: the meshes (maze-build.js), collision, bullets and sight (`raycast`), the zombies'
 * way round (`updateFlow` / `steer`) and where lamp light may pass (maze-light-occlusion.js).
 *
 * A chunk is a pure function of (seed, lore, changes, cx, cz), so everyone in a co-op room walks the same maze. `lore` is what
 * this player has seen before (maze-journal.js; the same for all in co-op), `changes` the rooms that have become something
 * else since (`changeRoom`; the host's word goes). Neighbours meet at `border()` portals, which either side can work out
 * without the other.
 *
 * Heights are in units of U = 0.3 m. One unit is a step the player walks up without jumping (STEP_UP is 0.32), so
 * floors one unit apart need no stairs; anything more gets a flight (up to 6 units a cell).
 */
import { decorateRoom, planRoom, ROOM_TYPES, propParts } from "./maze-rooms.js?v=20261224-concrete-v1";
import { bendRoom, formBoxes, formFaces, landAt, roofAt } from "./maze-forms.js?v=20261224-concrete-v1";
import { LOOKS, SKIN } from "./maze-skins.js?v=20261224-concrete-v1";
import { FAMILIES, areaFamily, familyPalette, fresh, makeRealm, partOf, some, strayLook } from "./maze-realms.js?v=20261224-concrete-v1";
import { VOCABULARY } from "./maze-compose.js?v=20261224-concrete-v1";
import { decay, dressWild, planWild, WILDS } from "./maze-wilds.js?v=20261224-concrete-v1";

export const CHUNK = 52;
export const N = 15;
export const CELL = CHUNK / N;
export const WALL = 0.42;
export const HW = WALL / 2;
export const U = 0.3;
export const DECK = 0.28;
// What holds a deck up: a beam this wide hanging this far under each open side, and posts this thick.
const BEAM = 0.2, BEAM_DROP = 0.24, POST = 0.25;
/**
 * Tunnels. Two chunks a whole number of HOPs apart, east and south, share one: the same bent passage in both, and a
 * body that passes its middle goes on in the other. HOP is further than a theme area is wide, and a whole number of the
 * five chunks the light data holds, so both ends use the same slot of it. Partners are matched among the GROUP x GROUP
 * chunks that sit HOPs apart, so that the two ends are in places of different theme families.
 */
export const HOP = 25;
const GROUP = 4;
/** Sides of a cell, in the order used everywhere here: east, west, south (+z), north (-z). */
export const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export const OPP = [1, 0, 3, 2];
const STEP = 0.35;
/** The first of the sixteen light circuits that something moving switches on. */
export const SENSORS = 240;
const FAR = 1e3;

export const at = (x, y) => y * N + x;

export function makeRng(seed) {
  let a = seed >>> 0;
  const r = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.int = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
  r.range = (lo, hi) => lo + r() * (hi - lo);
  r.chance = (p) => r() < p;
  r.pick = (list) => list[Math.floor(r() * list.length)];
  /** Pick from [[value, weight], ...]. */
  r.weigh = (list) => {
    let total = 0;
    for (const [, w] of list) total += w;
    let k = r() * total;
    for (const [v, w] of list) if ((k -= w) <= 0) return v;
    return list[list.length - 1][0];
  };
  r.shuffle = (list) => {
    for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    return list;
  };
  return r;
}

const hash = (seed, a, b, salt) => {
  let h = seed ^ salt;
  h = Math.imul(h ^ a, 0x85ebca6b); h ^= h >>> 13;
  h = Math.imul(h ^ b, 0xc2b2ae35); h ^= h >>> 16;
  return Math.imul(h ^ (a * 31 + b * 17), 0x27d4eb2f) >>> 0;
};

/**
 * Openings between two rooms: [width, height, shape]. A width of 0 is the whole edge, a height of 0 runs to the
 * ceiling. `shape` fills part of the rectangle in (see maze-build.js), always leaving a body's width clear.
 */
const DOORS = {
  door: [1.15, 2.15], double: [1.95, 2.3], slit: [0.98, 0], arch: [2.1, 2.95, "arch"], round: [2.6, 2.6, "round"],
  wide: [2.7, 2.3], low: [2.5, 2.06], tall: [1.35, 6], skew: [2.0, 2.45, "skew"], leaning: [1.8, 2.7, "lean"],
  gone: [0, 0], broken: [2.2, 2.75, "broken"], framed: [1.2, 2.2],
  diamond: [2.7, 3.5, "diamond"], triangle: [2.8, 3.9, "triangle"], keyhole: [2.0, 3.0, "keyhole"], trapeze: [2.6, 2.5, "trapeze"], flare: [2.7, 2.6, "flare"],
  onion: [2.4, 3.4, "onion"], hexagon: [2.6, 2.9, "hexagon"], mouse: [2.4, 2.3, "mouse"], wavy: [2.2, 2.55, "wavy"], stepped: [2.7, 3.3, "stepped"],
};
const DOOR_ODDS = [["door", 13], ["framed", 12], ["double", 8], ["slit", 7], ["arch", 10], ["round", 6], ["wide", 9], ["low", 7],
  ["tall", 7], ["skew", 5], ["leaning", 5], ["gone", 12], ["broken", 8], ["diamond", 4], ["triangle", 5], ["keyhole", 4], ["trapeze", 4], ["flare", 4],
  ["onion", 4], ["hexagon", 4], ["mouse", 4], ["wavy", 3], ["stepped", 4]];
/** Room kinds that are crossed in a way of their own, and the level each is first met at (maze-rooms.js). */
const FEATS = [["divide", 0], ["sensor", 0], ["duplex", 0], ["travelator", 0], ["trenches", 1], ["airlock", 1], ["hoist", 1], ["windshaft", 2], ["causeway", 2], ["pistons", 3], ["sunken", 0], ["ballpit", 1], ["slidepool", 1]];
/** Openings a border may have: they fit under 2.4 m. */
const BORDER_ODDS = DOOR_ODDS.filter(([k]) => !["diamond", "triangle", "keyhole", "onion", "hexagon", "stepped", "trapeze", "flare", "wavy"].includes(k));

export function createMazeWorld(THREE) {
  let seed = 1;
  const chunks = new Map(), borders = new Map();
  let lastKey = NaN, lastChunk = null;
  const keyOf = (cx, cz) => (cx + 32768) * 65536 + (cz + 32768);

  // ── Places bigger than a chunk ───────────────────────────────────────────────────────
  let lore = { level: 0, seen: {} };
  const realms = new Map();
  /** How strange things may be `far` chunks from the start. */
  const depthAt = (far) => lore.level + far * .35;
  // ── Areas ──
  // The maze is cut up twice, each time on its own: into theme areas (what a place is made of) and light areas (how it
  // is lit). Both are large blocks: most are one area, some are halved, fewer quartered, so the smaller a piece is the
  // rarer it is. The start lies well inside an uncut block.
  const PATCH = 2.1, THEME = 24, LIGHTS = 8, themes = new Map(), lights = new Map(), starts = new Map();
  /** Smooth noise, -1..1, at (x, z) in units of its own grain. */
  function noise(x, z, salt) {
    const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, q = (a, b) => hash(seed, a, b, salt) / 2147483648 - 1, e = u * u * (3 - 2 * u), f = v * v * (3 - 2 * v);
    return (q(i, j) * (1 - e) + q(i + 1, j) * e) * (1 - f) + (q(i, j + 1) * (1 - e) + q(i + 1, j + 1) * e) * f;
  }
  /** Where the grid of blocks lies: shifted so that the start is in a block's middle part. */
  function startOf(block, salt) {
    let q = starts.get(salt);
    if (!q) { const r = makeRng(hash(seed, block, 3, salt)); starts.set(salt, q = { x: block * r.range(.3, .7), z: block * r.range(.3, .7) }); }
    return q;
  }
  /**
   * The block of a cutting (`block` chunks across) that the point (x, z), in chunks, is in: its place, whether it holds
   * the start, and how it is cut: 0 whole, 1 in halves, 2 in quarters. The start's block is never cut.
   */
  function blockOf(x, z, block, salt) {
    const o = startOf(block, salt), gx = (x + o.x) / block, gz = (z + o.z) / block, p = Math.floor(gx), q = Math.floor(gz), home = !p && !q;
    const r = makeRng(hash(seed, p, q, salt)), cut = home ? 0 : r.weigh([[0, 62], [1, 24], [2, 14]]);
    return { p, q, u: gx - p, v: gz - q, home, cut, r, o };
  }
  /**
   * The piece of a block that (x, z) is in: { key, x, z: its middle, home, cut, sub: its own generator }. Halves are cut
   * across the block's long way, quarters in four.
   */
  function areaOf(x, z, block, salt) {
    const B = blockOf(x, z, block, salt), { p, q, u, v, r, o } = B;
    let w = 1, h = 1, i = 0, j = 0;
    if (B.cut === 2) { w = h = .5; i = u < .5 ? 0 : 1; j = v < .5 ? 0 : 1; }
    else if (B.cut === 1) { if (r.chance(.5)) { w = .5; i = u < .5 ? 0 : 1; } else { h = .5; j = v < .5 ? 0 : 1; } }
    return {
      key: p + "," + q + "," + w + "," + h + "," + i + "," + j, x: (p + (i + .5) * w) * block - o.x, z: (q + (j + .5) * h) * block - o.z,
      home: B.home, cut: B.cut, sub: makeRng(hash(seed, p * 4 + i, q * 4 + j, salt ^ 0x5151)),
    };
  }
  /**
   * The tunnel of chunk (cx, cz), or null: { x, y: the cell its 5 x 3 cells start at, low: crawled or walked, to: the
   * chunk its other half is in, mode: how it is lit, seed }.
   */
  const tunnels = new Map();
  function tunnelAt(cx, cz) {
    const key = keyOf(cx, cz);
    let t = tunnels.get(key);
    if (t !== undefined) return t;
    const kx = Math.floor(cx / HOP), kz = Math.floor(cz / HOP), rx = cx - kx * HOP, rz = cz - kz * HOP;
    const gx = Math.floor(kx / GROUP), gz = Math.floor(kz / GROUP), one = hash(seed, gx * HOP + rx, gz * HOP + rz, 0x7a11);
    const ends = [];
    if (one % 4 === 0) for (let b = 0; b < GROUP; b++) for (let a = 0; a < GROUP; a++) {
      const x = (gx * GROUP + a) * HOP + rx, z = (gz * GROUP + b) * HOP + rz;
      ends.push({ x, z, piece: !x && !z || placeAt(x, z) ? null : pieceAt(x + .5, z + .5), to: null });
    } else tunnels.set(key, null);
    // Every end of the group is matched at once, so both halves agree whichever is asked first.
    const r = makeRng(one ^ 0x51f7);
    for (const p of r.shuffle(ends.slice())) {
      if (p.to || !p.piece) continue;
      // Different whatever the player's past makes of them: one is never the old theme, and their other families differ.
      const others = ends.filter((q) => q !== p && !q.to && q.piece && !(p.piece.old && q.piece.old) && q.piece.other !== p.piece.other);
      if (!others.length) continue;
      const q = r.pick(others); p.to = q; q.to = p;
    }
    for (const p of ends) {
      let found = null;
      if (p.to) {
        const first = p.x < p.to.x || p.x === p.to.x && p.z < p.to.z ? p : p.to, h = hash(seed, first.x, first.z, 0x7a13);
        const mode = Math.max(lightAt((p.x + .5) * CHUNK, (p.z + .5) * CHUNK), lightAt((p.to.x + .5) * CHUNK, (p.to.z + .5) * CHUNK));
        found = { x: 2 + (h >>> 8) % (N - 8), y: 2 + (h >>> 16) % (N - 6), low: (h >>> 24) & 1, to: [p.to.x, p.to.z], mode, seed: h };
      }
      tunnels.set(keyOf(p.x, p.z), found);
    }
    return tunnels.get(key);
  }
  /** Where a tunnel's middle segment runs along x (metres from its block's west side), and how wide and high it is. */
  const passage = (t) => ({ mid: 1.5 * CELL, wide: t.low ? 1.2 : 1.1, high: t.low ? 1.28 : 2.15 });
  /**
   * The S-shaped passage through a tunnel's block of 3 x 3 cells, in metres from the block's north-west corner:
   * `solid`, what fills the rest [x0, z0, x1, z1]; `faces`, the walls of the passage [axis, at, facing, from, to].
   */
  function tunnelShape(t) {
    const { mid, wide, high } = passage(t), S = 3 * CELL, a = CELL / 2 - wide / 2, b = a + wide, c = 2.5 * CELL - wide / 2, d = c + wide, m = mid - wide / 2, n = m + wide;
    return {
      wide, high,
      solid: [[0, 0, S, a], [n, a, S, b], [0, b, m, c], [n, b, S, c], [0, c, m, d], [0, d, S, S]],
      faces: [[1, a, 1, HW, n], [0, n, -1, a, c], [1, c, 1, n, S - HW], [1, d, -1, m, S - HW], [0, m, 1, b, d], [1, b, -1, HW, m]],
    };
  }
  /** The few families the other areas of this maze are made of (maze-realms.js `familyPalette`). */
  let palette = null;
  function otherFamilies() { return palette ||= familyPalette(makeRng(hash(seed, 0x9a1e, lore.level | 0, 0x3a58)), lore.level, lore.seen, 5); }
  // Every piece is cut the same way whatever it is made of; the old theme, plain concrete, is only the likeliest to be it.
  // Which family a piece is if it is not the old one is settled by the maze alone. Whether it is the old one also goes by
  // what the player has been through when it is first come near (`settleThemes`, the host's word in co-op): out of another
  // theme, the old one is much less likely next, and a little likelier again for each other theme in a row.
  const OLD = .62, AFTER = .3, MORE = .04;
  const said = new Map();   // piece -> 1 the old one, 0 not
  const areaAt = (x, z) => areaOf(x, z, THEME, 0x3a57e);
  /** What the maze alone says of the piece at (x, z), in chunks: { A, old, other }. */
  function pieceAt(x, z) { const A = areaAt(x, z), u = A.sub(); return { A, old: A.home || u < OLD, other: A.sub.pick(otherFamilies()) }; }
  /** The theme area a point (in chunks) is in: { family, realm, x, z }. The start is always concrete. */
  function themeAt(x, z) {
    const p = pieceAt(x, z), { A } = p; let T = themes.get(A.key);
    if (!T) {
      const old = A.home || (said.has(A.key) ? said.get(A.key) : p.old);
      themes.set(A.key, T = { x: A.x, z: A.z, depth: depthAt(Math.hypot(A.x, A.z)), family: old ? "concrete" : p.other, realm: null });
    }
    return T;
  }
  /** The word on a piece. True if something already made went by the other answer, and has been thrown away. */
  function decide(key, old) {
    if (said.has(key)) return false;
    said.set(key, old ? 1 : 0);
    const T = themes.get(key);
    if (!T || (T.family === "concrete") === !!old) return false;
    themes.clear(); realms.clear(); regions.clear(); borders.clear(); chunks.clear(); lastKey = NaN; lastChunk = null;
    return true;
  }
  /**
   * Say what every piece within `far` chunks of (mx, mz), in metres, is, where that has not been said. `through`: how
   * many other-theme areas the player has been in since the last old one.
   */
  function settleThemes(mx, mz, through, far = 10) {
    const x = mx / CHUNK, z = mz / CHUNK, chance = through ? Math.min(OLD, AFTER + (through - 1) * MORE) : OLD;
    let redone = false;
    for (let b = -far; b <= far; b += 4) for (let a = -far; a <= far; a += 4) {
      const A = areaAt(x + a, z + b);
      if (!A.home && !said.has(A.key)) redone = decide(A.key, A.sub() < chance) || redone;
    }
    return redone;
  }
  /**
   * How a point (metres) is lit: 0 bright, 1 unstable (mostly lit, now and then it flickers), 2 unstable (half dark,
   * half flickering), 3 dark. The start is always bright. The borders wander, a few tens of metres either way.
   */
  function lightAt(mx, mz) {
    const x = mx / CHUNK, z = mz / CHUNK, A = areaOf(x + noise(x / 2.5, z / 2.5, 0x11a7) * 1.1, z + noise(x / 2.5, z / 2.5, 0x22b8) * 1.1, LIGHTS, 0x71947);
    let mode = lights.get(A.key);
    if (mode === undefined) lights.set(A.key, mode = A.home ? 0 : makeRng(hash(seed, Math.round(A.x * 4), Math.round(A.z * 4), 0x71948)).weigh([[0, 52], [1, 18], [2, 14], [3, 16]]));
    return mode;
  }
  /** What a theme area of one family is all over. */
  function realmOf(T) {
    if (T.realm) return T.realm;
    const at = [Math.round(T.x * 4), Math.round(T.z * 4)], r = makeRng(hash(seed, at[0], at[1], 0x3a580));
    T.realm = makeRealm(r, hash(seed, at[0], at[1], 0x3a581), T.family, T.depth, lore.seen, VOCABULARY);
    return T.realm;
  }
  /**
   * The realm chunk (cx, cz) is in: a patch about two chunks across with floor plans of its own. Its surfaces, furniture,
   * lamps and doors are its theme area's; concrete patches also have each their own habits, as they always had.
   */
  function realmAt(cx, cz) {
    let best = null, d = 1e9;
    const gx = Math.floor(cx / PATCH), gz = Math.floor(cz / PATCH);
    for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) {
      const p = gx + a, q = gz + b, h = hash(seed, p, q, 0x0d157), home = !p && !q, x = (p + (home ? .25 : (h & 255) / 256)) * PATCH, z = (q + (home ? .25 : (h >> 8 & 255) / 256)) * PATCH, k = Math.hypot(x - cx - .5, z - cz - .5);
      if (k < d) { d = k; best = [p, q, x, z, h]; }
    }
    const [p, q, x, z, h] = best, key = p + "," + q; let R = realms.get(key);
    if (!R) {
      const depth = depthAt(Math.hypot(x, z)), T = themeAt(x, z), r = makeRng(hash(seed, p, q, 0x5ea1));
      R = T.family === "concrete" ? makeRealm(r, h, "concrete", depth, lore.seen, VOCABULARY) : partOf(realmOf(T), r, depth, lore.seen, VOCABULARY);
      R.at = [x * CHUNK, z * CHUNK]; realms.set(key, R);
    }
    return R;
  }
  const regions = new Map(), BLOCK = 6;
  /**
   * The region chunk (cx, cz) is part of, or null: { kind, x, z, w, h, seed, echo }. Most 6 x 6 blocks of chunks have one:
   * open country of one kind (maze-wilds.js), and some an `echo`, a row of the same chunk again and again. They are rare
   * on purpose: you should have been indoors for a while.
   */
  function regionAt(cx, cz) {
    const q = placeAt(cx, cz);
    // Open country lies only in the old theme; a place laid out where the old theme has turned into another is not there.
    return q && (q.echo || themeAt(q.x + q.w / 2, q.z + q.h / 2).family === "concrete") ? q : null;
  }
  /** The same as the maze alone would have it. */
  function placeAt(cx, cz) {
    const bx = Math.floor(cx / BLOCK), bz = Math.floor(cz / BLOCK), key = keyOf(bx, bz);
    let list = regions.get(key);
    if (!list) {
      const r = makeRng(hash(seed, bx, bz, 0x4e610)), far = Math.hypot(bx + .5, bz + .5) * BLOCK;
      list = [];
      const clear = (x, z, w, h) => !(x <= 0 && z <= 0 && x + w > 0 && z + h > 0) && list.every((q) => x >= q.x + q.w || q.x >= x + w || z >= q.z + q.h || q.z >= z + h);
      const add = (kind, w, h, lo, hi, echo) => { for (let t = 0; t < 14; t++) { const x = bx * BLOCK + r.int(lo, hi - w), z = bz * BLOCK + r.int(lo, hi - h); if (clear(x, z, w, h) && (echo || pieceAt(x + w / 2, z + h / 2).old)) { list.push({ kind, x, z, w, h, echo, seed: hash(seed, x, z, 0x77aa1 + w * 31 + h) }); return; } } };
      const depth = depthAt(far), kinds = Object.keys(WILDS).filter((k) => (WILDS[k].min || 0) <= depth);
      if (r.chance(.45)) for (const kind of some(r, kinds.map((k) => [k, fresh(lore.seen["w:" + k]) * (WILDS[k].odds || 1)]), 1)) { const [w, h] = r.pick(WILDS[kind].size); add(kind, w, h, 0, BLOCK, 0); }
      if (r.chance(.15)) { const long = r.pick([2, 3, 3]); if (r.chance(.5)) add("echo", long, 1, 1, BLOCK - 1, 1); else add("echo", 1, long, 1, BLOCK - 1, 1); }
      regions.set(key, list);
      if (regions.size > 200) regions.delete(regions.keys().next().value);
    }
    for (const q of list) if (cx >= q.x && cz >= q.z && cx < q.x + q.w && cz < q.z + q.h) return q;
    return null;
  }

  /**
   * The portals on the border between two chunks: axis 0 is the west border of (cx, cz), axis 1 its north border.
   * One entry per cell along it, null where the border is a wall. `level` is the floor height there (units).
   */
  function border(axis, cx, cz) {
    const key = keyOf(cx, cz) * 2 + axis;
    let list = borders.get(key);
    if (list) return list;
    const A = axis ? regionAt(cx, cz - 1) : regionAt(cx - 1, cz), B = regionAt(cx, cz), echo = A?.echo ? A : B?.echo ? B : null;
    if (A && A === B && !A.echo) { borders.set(key, list = Array.from({ length: N }, (_, k) => ({ open: 1, level: 0, w: N, k, kind: "open", h: 0, off: 0 }))); return list; }
    // Every copy in an echo has the same doors: one set for the ends and the joints, one for each long side.
    const r = makeRng(echo ? hash(echo.seed, (echo.w > 1) === !axis ? 1 : A === echo ? 2 : 3, 0, 0x3c40) : hash(seed, cx, cz, axis ? 0x51c0ffee : 0x1eaf5eed));
    list = new Array(N).fill(null);
    const kinds = (echo ? realmAt(echo.x, echo.z) : realmAt(cx, cz)).doors.filter(([k]) => BORDER_ODDS.some((q) => q[0] === k));
    const ground = !!(A || B), want = r.chance(0.45) ? 3 : 2;
    for (let made = 0, guard = 0; made < want && guard < 40; guard++) {
      const w = r.weigh([[1, 55], [2, 30], [3, 15]]), s = r.int(2, N - 2 - w);
      let free = true;
      for (let k = -2; k <= w + 1; k++) if (list[s + k]) free = false;
      if (!free) continue;
      const level = ground ? 0 : r.weigh([[0, 46], [3, 12], [-3, 12], [6, 15], [-6, 15]]);
      const kind = w > 1 ? "span" : r.weigh(kinds.length ? kinds : BORDER_ODDS), h = w > 1 ? r.range(2.3, 3.6) : 0, off = r();
      for (let k = 0; k < w; k++) list[s + k] = { level, w, k, kind, h, off };
      made++;
    }
    borders.set(key, list);
    return list;
  }

  /** A door of `kind` between floors at `lo` under a ceiling at `ceil` (metres), as an opening in the edge. */
  function doorway(kind, lo, ceil, off = 0.5) {
    const [w0, h0, shape] = DOORS[kind], room = ceil - lo;
    const w = w0 || CELL - 0.6;   // the jambs stay clear of the corner posts
    let h = h0 ? Math.min(h0, room) : room;
    if (room - h < 0.28) h = room;
    const free = CELL - w - 0.6;
    const u0 = 0.3 + Math.max(0, free) * (kind === "gone" || kind === "wide" || kind === "low" ? 0.5 : Math.round(off * 2) / 2);
    return { lo, hi: lo + h, u0, u1: u0 + w, kind, shape: h < room - 0.01 || shape === "lean" ? shape : undefined };
  }

  function chunk(cx, cz) {
    const key = keyOf(cx, cz);
    if (key === lastKey) return lastChunk;
    let c = chunks.get(key);
    if (!c) chunks.set(key, c = generate(cx, cz));
    lastKey = key; lastChunk = c;
    return c;
  }

  function generate(cx, cz) {
    const sides = [border(0, cx + 1, cz), border(0, cx, cz), border(1, cx, cz + 1), border(1, cx, cz)], R = regionAt(cx, cz);
    if (R && !R.echo) return wildChunk(cx, cz, sides, R);
    const g = basicChunk(cx, cz, sides, R), list = shifts.get(keyOf(cx, cz));
    if (list) g.changed = list.map((q) => changeRoom(g, sides, q));
    return g;
  }
  function basicChunk(cx, cz, sides, R) {
    for (let attempt = 0; attempt < 40; attempt++) {
      const g = attemptChunk(cx, cz, sides, makeRng(R ? hash(R.seed, 5, 5, 0x10203040 + attempt * 7919) : hash(seed, cx, cz, 0x10203040 + attempt * 7919)), attempt);
      if (!g) continue;
      g.attempt = attempt;
      if (R) { g.echo = cx - R.x + cz - R.z; decay(g, g.echo, R.w * R.h, makeRng(hash(R.seed, cx, cz, 0xdeca1))); }
      return g;
    }
    const g = attemptChunk(cx, cz, sides, makeRng(hash(seed, cx, cz, 0x77777777)), -1);
    g.attempt = 99;
    return g;
  }

  const fails = {};
  const fail = (why, g) => { const k = why + (g.why ? " " + g.why : ""); fails[k] = (fails[k] || 0) + 1; return null; };

  /** A chunk of open country: one room, one level at its rim, no walls inside but the ones it puts there itself. */
  function wildChunk(cx, cz, sides, R) {
    const r = makeRng(hash(R.seed, cx, cz, 0x91d)), g = blankChunk(cx, cz, sides, r), spec = WILDS[R.kind];
    const room = { id: 0, type: R.kind, wild: 1, x: 0, y: 0, w: N, h: N, cells: Array.from({ length: N * N }, (_, i) => i), rect: true, base: 0, tall: 6, look: LOOKS[spec.look] || null, light: LOOKS[spec.look]?.light };
    room.marks = ["w:" + R.kind]; g.rooms.push(room); g.room.fill(0); g.zone.fill(0); g.far = Math.hypot(cx, cz); g.depth = depthAt(g.far); g.wild = R.kind;
    /** Cell coordinates in the whole region, so that what one chunk starts the next goes on with. */
    const T = { R, x: (i) => (cx - R.x) * N + i % N, y: (i) => (cz - R.z) * N + ((i / N) | 0), W: R.w * N, H: R.h * N, r: makeRng(R.seed), rect: { x0: R.x * CHUNK, z0: R.z * CHUNK, x1: (R.x + R.w) * CHUNK, z1: (R.z + R.h) * CHUNK } };
    T.rim = (i) => Math.min(T.x(i), T.y(i), T.W - 1 - T.x(i), T.H - 1 - T.y(i));
    planWild(g, room, r, T);
    for (let i = 0; i < N * N; i++) { g.level[i] = g.rel[i]; g.ceil[i] = room.tall + (room.tallAt ? room.tallAt(i) : 0); }
    for (let i = 0; i < N * N; i++) for (const side of [1, 3]) {
      if (g.next(i, side) >= 0) continue;
      const p = sides[side][side === 1 ? (i / N) | 0 : i % N], e = g.edge(i, side);
      if (p && p.open) continue;
      e.wall = true; e.portal = p;
    }
    dressWild(g, room, r, T, api(g, r));
    settleCeilings(g, sides); placeBorderDoors(g); barLanes(g); finishLamps(g);
    g.attempt = 0;
    return g;
  }

  /** One try at a chunk; null when some part of it could not be reached. `attempt` -1 is the plain hall that always works. */
  function attemptChunk(cx, cz, sides, r, attempt) {
    const NN = N * N, plain = attempt < 0, g = blankChunk(cx, cz, sides, r);
    const echo = regionAt(cx, cz), R = echo ? realmAt(echo.x, echo.z) : realmAt(cx, cz);
    g.plain = plain; g.far = Math.hypot(cx, cz); g.realm = R; g.depth = R.level; g.still = echo ? 1 : 0; if (R.rot) g.rot = { seed: R.seed, amount: R.rot };   // what grows on its walls (maze-skins.js, `spread`)
    g.tunnel = plain ? null : tunnelAt(cx, cz);
    layRooms(g, r, plain);
    if (!plain) pickStray(g, r);
    const zones = g.zones, rel = g.rel;
    for (const room of g.rooms) {
      dressAs(g, room, r); planRoom(g, room, r); raise(g, room);
      // Stairs or a step in the floor just where a border opening comes in: a plain room of the same shape instead.
      if (!plain && !fitsPortals(g, room)) {
        for (const i of room.cells) { g.level[i] = rel[i] = g.rise[i] = g.steps[i] = g.claim[i] = g.deckNav[i] = g.pit[i] = g.den[i] = 0; g.dir[i] = g.zone[i] = g.deckZone[i] = -1; g.deck[i] = -999; }
        while (zones.length && zones[zones.length - 1].room === room) zones.pop();
        g.rooms[room.id] = { id: room.id, x: room.x, y: room.y, w: room.w, h: room.h, cells: room.cells, rect: room.rect, look: room.look, light: room.light, stray: room.stray, alien: room.alien, type: room.rect && Math.min(room.w, room.h) > 1 ? "made" : "hall", level0: true };
        planRoom(g, g.rooms[room.id], r);
        if (!fitsPortals(g, g.rooms[room.id])) for (const i of room.cells) rel[i] = 0;
        g.addZone(g.rooms[room.id], room.cells);
        continue;
      }
      if (room.den || room.tunnel) continue;
      const loose = room.cells.filter((i) => g.zone[i] < 0 && !g.pit[i]);
      if (loose.length) g.addZone(room, loose);
    }
    if (!setLevels(g, sides, r)) return fail("levels", g);
    // Walls between rooms, and what the neighbours' borders say.
    for (let i = 0; i < NN; i++) {
      for (const side of [1, 3]) {
        const j = g.next(i, side), e = g.edge(i, side);
        if (j >= 0) e.wall = g.room[i] !== g.room[j];
        else {
          const p = sides[side][side === 1 ? (i / N) | 0 : i % N];
          e.wall = true; e.portal = p;
        }
      }
    }
    if (g.tunnel) sealTunnel(g);
    if (!openPortals(g, sides)) return fail("portals", g);
    if (!joinZones(g, r, plain)) return fail("join", g);
    if (!plain && !openUp(g, r, attempt)) return fail("ways", g);
    if (g.tunnel) openTunnel(g);
    settleCeilings(g, sides);
    const tools = api(g, r);
    if (!plain) for (const room of g.rooms) { if (room.tunnel) continue; if (room.den) openDen(g, room, r); else { const { bend } = ROOM_TYPES[room.type]; if (bend) bend(g, room, r); else bendRoom(g, room, r, g.far, room.alien || (room.stray ? null : R)); checkForms(g, room); } }
    if (!plain) floodRooms(g, r);
    for (const room of g.rooms) decorateRoom(g, room, r, tools);
    holdWater(g);
    clearPosts(g);
    settleCeilings(g, sides);
    placeBorderDoors(g);
    barLanes(g);
    if (!plain && !allReachable(g)) return fail("reach", g);
    finishLamps(g); for (const room of g.rooms) mark(g, room);
    return g;
  }

  /** The cells of a tunnel's block, in its own coordinates (0..2 each way). */
  const blockCell = (t, a, b) => at(t.x + 1 + a, t.y + b);
  /** Walls all round a tunnel's block. */
  function sealTunnel(g) {
    const t = g.tunnel;
    for (let b = 0; b < 3; b++) for (let a = 0; a < 3; a++) {
      const i = blockCell(t, a, b);
      for (let s = 0; s < 4; s++) {
        const x = a + SIDES[s][0], y = b + SIDES[s][1];
        if (x >= 0 && y >= 0 && x < 3 && y < 3) continue;
        const e = g.edge(i, s); e.wall = true; e.top = FAR; e.door = null;
      }
    }
  }
  /** The two mouths, once the floor heights are settled, and the passage's low ceiling. */
  function openTunnel(g) {
    const t = g.tunnel, { wide, high } = passage(t), u0 = CELL / 2 - wide / 2;
    for (const [i, s] of [[blockCell(t, 0, 0), 1], [blockCell(t, 2, 2), 0]]) {
      const lo = g.level[i] * U;
      g.edge(i, s).door = { kind: t.low ? "crawl" : "slit", level: g.level[i], off: .5, lo, hi: lo + (t.low ? 1.2 : high), u0, u1: u0 + wide };
    }
    for (let b = 0; b < 3; b++) for (let a = 0; a < 3; a++) { const i = blockCell(t, a, b); g.ceil[i] = g.level[i] * U + high; }
  }
  /**
   * A body that has walked from (px, pz) to (x, z), feet at y: if that took it past the middle of a tunnel, how far off
   * the same spot in the other half is, { dx, dy, dz }; else null. `ready(cx, cz)` sees to it that the other chunk is there.
   */
  function hop(px, pz, x, y, z, ready) {
    const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK), c = chunks.get(keyOf(cx, cz)), t = c?.tunnel;
    if (!t) return null;
    const i = blockCell(t, 0, 0), x0 = c.ox + (t.x + 1) * CELL, z0 = c.oz + t.y * CELL, { mid, wide, high } = passage(t), line = z0 + 1.5 * CELL;
    if ((pz < line) === (z < line) || Math.abs(x - x0 - mid) > wide || Math.abs(y - c.level[i] * U - high / 2) > high) return null;
    ready(...t.to);
    const other = chunk(...t.to);
    return other.tunnel ? { dx: (t.to[0] - cx) * CHUNK, dy: (other.level[i] - c.level[i]) * U, dz: (t.to[1] - cz) * CHUNK } : null;
  }

  /**
   * What holds up the decks of a chunk, as [x0, y0, z0, x1, y1, z1, cell, post]: a beam under every side that hangs over
   * open floor, and posts at its ends where no wall stands.
   */
  function deckFrame(c) {
    const out = [], posts = new Map();
    for (let i = 0; i < N * N; i++) {
      if (c.deck[i] <= -900) continue;
      const top = c.deck[i] * U, low = top - DECK, floor = (c.level[i] + c.rise[i]) * U;
      if (low - BEAM_DROP - floor < 1.8) continue;   // nobody gets under it
      const cx = i % N, cy = (i / N) | 0, x0 = c.ox + cx * CELL, z0 = c.oz + cy * CELL, x1 = x0 + CELL, z1 = z0 + CELL;
      for (let s = 0; s < 4; s++) {
        const j = c.next(i, s), e = c.edge(i, s);
        if (j < 0 || c.deck[j] === c.deck[i] || (e.wall && e.top >= low) || Math.min(...sill(c, j, OPP[s])) > top - 1) continue;
        // Beams that cross at a corner stop 4 mm apart top and bottom, so their faces do not flash.
        const up = top - (s < 2 ? .03 : .034), down = low - BEAM_DROP - (s < 2 ? 0 : .004), edge = s === 0 ? x1 : s === 1 ? x0 : s === 2 ? z1 : z0, way = s === 0 || s === 2 ? 1 : -1;
        const near = Math.min(edge - way * BEAM, edge + way * .02), far = Math.max(edge - way * BEAM, edge + way * .02);
        out.push(s < 2 ? [near, down, z0, far, up, z1, i, 0] : [x0, down, near, x1, up, far, i, 0]);
        for (let k = 0; k < 2; k++) {
          const vx = s === 0 ? cx + 1 : s === 1 ? cx : cx + k, vz = s === 2 ? cy + 1 : s === 3 ? cy : cy + k;
          if (vx <= 0 || vz <= 0 || vx >= N || vz >= N || c.columns[vz * N + vx]) continue;
          const key = vx + "," + vz + "," + c.deck[i];
          let p = posts.get(key);
          if (!p) {
            const round = [at(vx, vz), at(vx - 1, vz), at(vx, vz - 1), at(vx - 1, vz - 1)];
            // A wall that meets the corner holds it there.
            if ([[round[0], 1], [round[0], 3], [round[1], 3], [round[2], 1]].some(([q, side]) => c.edge(q, side).wall)) continue;
            posts.set(key, p = { x: c.ox + vx * CELL, z: c.oz + vz * CELL, top: low + .04, floor: Math.min(...round.map((q) => c.level[q] * U - (c.rooms[c.room[q]].land ? 3 : .02))), cell: i });
          }
          // Toward the deck, so its face stands just proud of the beam's.
          if (s < 2) p.x = edge - way * .09; else p.z = edge - way * .09;
        }
      }
    }
    for (const p of posts.values()) out.push([p.x - POST / 2, p.floor, p.z - POST / 2, p.x + POST / 2, p.top, p.z + POST / 2, p.cell, 1]);
    return out;
  }

  /** Furniture is placed knowing nothing of the posts under the decks: what stands where one goes is taken out. */
  function clearPosts(g) {
    const posts = deckFrame(g).filter((b) => b[7]);
    if (posts.length) g.props = g.props.filter((p) => !propBoxes(p).some((b) => posts.some(([x0, y0, z0, x1, y1, z1]) => b[0] < x1 && b[3] > x0 && b[2] < z1 && b[5] > z0 && b[1] < y1 && b[4] > y0 + .05)));
  }

  /** The surfaces of a room: its realm's, or for the odd one out any others there are. */
  function dressAs(g, room, r) {
    const R = room.alien || g.realm, spec = ROOM_TYPES[room.type];
    room.look = g.plain || room.tunnel ? null : room.stray && spec.look && r.chance(.85) ? LOOKS[r.pick(spec.look)] : room.stray && !room.alien ? strayLook(r, R.level) : R.looks[1] && room.cells.length >= 18 ? R.looks[1] : R.looks[0];
    room.light = room.look?.light;
  }
  /** Low realms and high ones. Rooms that are about their height, and made-up ones, see to it themselves. */
  function raise(g, room) {
    const k = g.realm.tall; if (g.plain || room.tunnel || room.stray || room.den || k === 1 || room.tallAt || room.mix || !room.tall || (k < 1 && room.tall > 9)) return;
    room.tall = Math.max(2.4, Math.min(Math.max(20, room.tall), room.tall * k));
  }
  /**
   * The odd one out. Now and then, in about one chunk in fourteen, a room or two neighbouring rooms belong to another
   * theme altogether: its surfaces, furniture, lamps and kind of room. Everything round them keeps to the area.
   */
  function pickStray(g, r) {
    if (!r.chance(.07)) return;
    const list = g.rooms.filter((room) => room.rect && room.cells.length >= 4 && room.cells.length <= 64 && !ROOM_TYPES[room.type].climbs); if (!list.length) return;
    const first = r.pick(list), other = otherRealm(g, r), rooms = [first];
    if (r.chance(.35)) {
      const next = list.filter((q) => q !== first && q.cells.some((i) => [0, 1, 2, 3].some((s) => { const j = g.next(i, s); return j >= 0 && g.room[j] === first.id; })));
      if (next.length) rooms.push(r.pick(next));
    }
    for (const room of rooms) {
      room.stray = 1; room.alien = other;
      const own = typesFor(g, room, 0, other), kinds = own.length ? own : typesFor(g, room, 1);
      if (kinds.length) room.type = r.weigh(kinds);
    }
  }
  /** A theme other than the one here, made for a room or two. */
  function otherRealm(g, r) {
    const level = g.realm.level;
    const family = g.realm.family !== "concrete" && r.chance(.3) ? "concrete" : areaFamily(r, level + 10, lore.seen, g.realm.family);
    const R = makeRealm(r, hash(seed, g.cx, g.cz, 0x0dd), family, level, lore.seen, VOCABULARY);
    R.at = g.realm.at;   // where its sizes are measured from, if it has the rule about that
    return R;
  }
  /** The kinds of room this one's size would do for, with weights: out of its realm's, or (`any`) of all there are. */
  function typesFor(g, room, any, R = g.realm) {
    const W = Math.min(room.w, room.h), L = Math.max(room.w, room.h), out = [], rim = room.x > 0 && room.y > 0 && room.x + room.w < N && room.y + room.h < N;
    const fits = (q) => (W >= q.w[0] && W <= q.w[1] && L >= q.h[0] && L <= q.h[1]) || (L >= q.w[0] && L <= q.w[1] && W >= q.h[0] && W <= q.h[1]);
    for (const [name, spec] of Object.entries(ROOM_TYPES)) {
      if (!spec.w || spec.climbs || name === "den" || name === "crawlway" || spec.inner && !rim || spec.once && g.rooms.some((q) => q !== room && q.type === name) || !fits(spec)) continue;
      const k = any ? (spec.again ? 1.5 : spec.odd ? 2 : 1) * fresh(lore.seen["t:" + name]) : spec.again ? 3 : R.types[name] || 0;
      if (k) out.push([name, k]);
    }
    return out;
  }
  /** What the journal keeps of a room (maze-journal.js), by the names the generator weighs things by. */
  function mark(g, room) {
    const { mix } = room; room.marks = ["t:" + room.type];
    if (mix) room.marks.push(...[mix.floor, mix.inner, mix.top, mix.pattern, ...mix.ideas].map((k) => "i:" + k));
    const R = room.alien || (!room.stray && g.realm); if (R) room.marks.push("f:" + R.family, ...R.rules.map((k) => "u:" + k));
  }

  /**
   * More than one way in. Every room but the smallest must have two openings a body can use, and no passage may end in
   * nothing: a cell with a single way on gets a door. False if it cannot be done (the chunk is then tried again).
   */
  function openUp(g, r, attempt) {
    const parts = (room) => g.zones.filter((z) => z.room === room && z.cells.length);
    const around = (room, only) => {
      // The zones next to it, the ones it has no door to first.
      const near = new Map(), known = new Set(waysOf(g, room).map((w) => w.to));
      for (const a of parts(room)) for (const i of a.cells) for (let s = 0; s < 4; s++) {
        const j = g.next(i, s); if (j < 0 || g.room[j] === room.id || g.den[j] || (only && !only(i, j, s))) continue;
        for (const b of [g.zones[g.zone[j]], g.deckNav[j] ? g.zones[g.deckZone[j]] : null]) if (b) near.set(a.id * 1000 + b.id, [a, b, known.has(g.room[j]) ? 1 : 0]);
      }
      return r.shuffle([...near.values()]).sort((p, q) => p[2] - q[2]);
    };
    for (const room of g.rooms) {
      if (room.den) continue;
      const tiny = room.cells.length <= 2, want = tiny && r.chance(.15) ? 1 : 2;   // a cupboard need not have a second door, but mostly does
      for (let n = waysOf(g, room).length; n < want; n++) {
        // Not beside the door there is, if there is a choice.
        const doors = waysOf(g, room), apart = (gap) => (i) => doors.every((w) => w.i !== i && Math.abs(w.i % N - i % N) + Math.abs(((w.i / N) | 0) - ((i / N) | 0)) >= gap);
        let made = false; for (const gap of [3, 2, 0]) { for (const [a, b] of around(room)) if (link(g, r, a, b, null, gap ? apart(gap) : null)) { made = true; break; } if (made) break; }
        if (!made && !tiny && attempt < 36) { g.why = room.type; return false; }
      }
    }
    for (let i = 0; i < N * N; i++) {
      const room = g.rooms[g.room[i]]; if (room.den || g.pit[i] || room.cells.length <= 2) continue;
      let on = 0; for (let s = 0; s < 4; s++) { const e = g.edge(i, s), j = g.next(i, s); if (g.portalAt(i, s) || j >= 0 && (!e.wall || e.door)) on++; }
      if (on < 2) for (const [a, b] of around(room, (c) => c === i)) if (link(g, r, a, b, null, (c) => c === i)) break;
    }
    return true;
  }
  /** The ways in and out of a room: one for each door to another room and each opening in the chunk's border. */
  function waysOf(g, room) {
    const out = [];
    for (const i of room.cells) for (let s = 0; s < 4; s++) {
      const j = g.next(i, s);
      if (j < 0) { const p = g.portalAt(i, s); if (p && !p.k) out.push({ i, s, j, to: -1 - s, e: null }); continue; }
      const e = g.edge(i, s); if (g.room[j] !== room.id && e.door) out.push({ i, s, j, to: g.room[j], e });
    }
    return out;
  }
  /** A realm under water has it where it would stay: in flat rooms from which every way out leads up, or to more of it. */
  function floodRooms(g, r) {
    const R = g.realm, { flood } = R; if (!flood && !R.wet) return;
    const up = Math.ceil((flood || .15) / U), wet = new Set(g.rooms.filter((q) => !q.den && !q.tunnel && !ROOM_TYPES[q.type]?.dry && !q.stray && !q.land && !q.wild && (flood || r.chance(R.wet)) && q.cells.every((i) => g.level[i] === g.level[q.cells[0]] && g.dir[i] < 0 && !g.pit[i])));
    for (let moved = true; moved;) {
      moved = false;
      for (const q of wet) for (const w of waysOf(g, q)) {
        const mine = g.level[w.i]; let ok;
        if (w.j < 0) ok = g.portalAt(w.i, w.s).level >= mine + up;
        else ok = w.e.door.level >= mine + up || wet.has(g.rooms[w.to]) && g.level[w.j] === mine && g.dir[w.j] < 0;
        if (!ok) { wet.delete(q); moved = true; break; }
      }
    }
    for (const q of wet) g.water.push({ cells: q.cells.slice(), y: g.level[q.cells[0]] * U + (flood || .12), tint: undefined, glow: .3 });
  }

  /**
   * Water lies level and has to be held: by a wall, or by ground that comes up out of it. Where it was poured beside
   * lower ground (the foot of a flight, a step down) it spreads over that too; where that would run away (a hole, a long
   * drop, a way into the next chunk, half the chunk) there is no water at all.
   */
  function holdWater(g) {
    if (g.wild || !g.water.length) return;
    const held = new Map(), keep = [];
    for (const w of g.water) {
      if (!w.cells.length) continue;
      const own = g.rooms[g.room[w.cells[0]]];
      if (own.land || own.hole) { keep.push(w); continue; }   // a bowl, or the bottom of a shaft
      const cells = new Set(w.cells), queue = [...cells], most = cells.size * 2 + 8, under = w.y - .02;
      let lost = false;
      for (let q = 0; q < queue.length && !lost; q++) {
        const i = queue[q];
        for (let s = 0; s < 4 && !lost; s++) {
          const e = g.edge(i, s), j = g.next(i, s);
          if (j < 0) { const p = g.portalAt(i, s); if (p && p.level * U < under && Math.min(...sill(g, i, s)) < under) lost = true; continue; }
          if (cells.has(j) || e.wall && !(e.door && (e.door.lo ?? e.door.level * U) < under) && !(e.top < under)) continue;   // a new inner door has no `lo` yet
          if (Math.min(...sill(g, i, s)) >= under || Math.min(...sill(g, j, OPP[s])) >= under) continue;   // a step face holds it
          const other = held.get(j);
          if (other !== undefined && Math.abs(other - w.y) < .02) continue;
          if (other !== undefined || g.pit[j] || g.den[j] || g.shut[j] || g.rooms[g.room[j]].land || g.level[j] * U < w.y - 1.8) { lost = true; continue; }
          cells.add(j); queue.push(j);
          if (cells.size > most) lost = true;
        }
      }
      if (lost) continue;
      for (const i of cells) if (!held.has(i)) held.set(i, w.y); else if (!w.cells.includes(i)) cells.delete(i);
      w.cells = [...cells]; keep.push(w);
    }
    g.water.length = 0; g.water.push(...keep);
  }

  // ── Rooms that change behind your back ───────────────────────────────────────────────
  /** What has changed, by chunk: [{ id: the room, n: any number, k: 0 another room | 1 a wall }], in order. */
  const shifts = new Map();
  /** May this room change? One that touches the chunk's border would change its neighbours too, and a den hangs on its host. */
  function changeable(g, room) {
    if (!room || g.wild || g.echo !== undefined || g.attempt === 99 || room.den || room.tunnel || ROOM_TYPES[room.type]?.climbs || room.x < 1 || room.y < 1 || room.x + room.w >= N || room.y + room.h >= N) return false;
    for (const i of room.cells) for (let s = 0; s < 4; s++) if (g.den[g.next(i, s)]) return false;
    return true;
  }
  /**
   * Make a room into another one with the same ways in, or into a wall. Everything else in the chunk stays exactly as it
   * was. Returns whether it could be done; what cannot be done leaves no trace, and it is the same for everybody.
   */
  function changeRoom(g, sides, { id, n, k }) {
    const room = g.rooms[id]; if (!changeable(g, room)) return false;
    const r = makeRng(hash(seed ^ Math.imul(n + 1, 0x9e3779b1), g.cx * 31 + id, g.cz, 0x5a1f7)), undo = remember(g, room);
    if (k) { if (!room.walled && wallUp(g, room, r)) return true; undo(); return false; }
    for (let t = 0; t < 14; t++) { if (remake(g, sides, id, r, t)) return true; undo(); }
    return false;
  }
  /** Take down how a room is; returns what puts it back. */
  function remember(g, room) {
    const arrays = [g.level, g.rise, g.dir, g.steps, g.ceil, g.deck, g.deckNav, g.deckZone, g.zone, g.claim, g.columns, g.busy, g.bar, g.shut, g.pit, g.rel], was = arrays.map((a) => a.slice());
    const edges = new Set(); for (const i of room.cells) for (let s = 0; s < 4; s++) edges.add(g.edge(i, s));
    const kept = [...edges].map((e) => [e, { ...e, door: e.door && { ...e.door }, cut: e.cut && { ...e.cut } }]);
    const { props, lamps, water, placed, lampUse } = g, zones = g.zones.length, now = { ...room }, ceilings = g.rooms.map((q) => q.roof);
    return () => {
      arrays.forEach((a, k) => a.set(was[k]));
      for (const [e, q] of kept) { for (const k of Object.keys(e)) delete e[k]; Object.assign(e, q, { door: q.door && { ...q.door }, cut: q.cut && { ...q.cut } }); }
      Object.assign(g, { props, lamps, water, placed, lampUse }); g.zones.length = zones; g.rooms[room.id] = { ...now }; ceilings.forEach((q, k) => { g.rooms[k].roof = q; });
    };
  }
  /** Take out of a room everything that stands, hangs or shines in it. */
  function strip(g, { id }) {
    const mine = (i) => g.room[i] === id, inside = (b) => { const x = Math.floor(((b[0] + b[3]) / 2 - g.ox) / CELL), y = Math.floor(((b[2] + b[5]) / 2 - g.oz) / CELL); return x >= 0 && y >= 0 && x < N && y < N && mine(at(x, y)); };
    g.props = g.props.filter((p) => !mine(p.cell)); g.water = g.water.filter((w) => !mine(w.cells[0])); g.placed = (g.placed || []).filter((b) => !inside(b));
    const gone = g.lamps.filter((l) => mine(l.i)); g.lamps = g.lamps.filter((l) => !mine(l.i)); g.lampUse = { ...g.lampUse }; for (const l of gone) g.lampUse[l.kind]--;
  }
  function remake(g, sides, id, r, t) {
    const old = g.rooms[id], { cells } = old;
    strip(g, old);
    for (const i of cells) {
      g.level[i] = g.rel[i] = g.rise[i] = g.steps[i] = g.claim[i] = g.deckNav[i] = g.pit[i] = g.den[i] = g.shut[i] = g.bar[i] = g.busy[i] = g.columns[i] = 0; g.dir[i] = g.zone[i] = g.deckZone[i] = -1; g.deck[i] = -999;
      for (let s = 0; s < 4; s++) {
        const e = g.edge(i, s); delete e.cut; delete e.rail;
        if (g.room[g.next(i, s)] === id) { e.wall = false; e.door = null; e.top = FAR; delete e.inside; }
        else if (e.fill) { e.door = e.fill.door; delete e.fill; }   // it had been walled up: open again
      }
    }
    const room = g.rooms[id] = { id, x: old.x, y: old.y, w: old.w, h: old.h, cells, rect: old.rect, stray: r.chance(.03) ? 1 : 0, level0: t > 7, turns: (old.turns || 0) + 1 }, ways = waysOf(g, room);
    if (room.stray) room.alien = otherRealm(g, r);
    const own = t > 9 ? [] : typesFor(g, room, 0, room.alien || g.realm), kinds = own.length || !room.stray || t > 9 ? own : typesFor(g, room, 1);
    room.type = old.rect && Math.min(old.w, old.h) > 1 ? kinds.length ? r.weigh(kinds) : "made" : "hall";
    dressAs(g, room, r);
    const first = g.zones.length; planRoom(g, room, r); raise(g, room);
    const loose = cells.filter((i) => g.zone[i] < 0 && !g.pit[i]); if (loose.length) g.addZone(room, loose);
    // It lies at the height most of its doors are at.
    const tally = new Map(); for (const w of ways) if (!g.pit[w.i]) { const b = w.e.door.level - g.rel[w.i]; tally.set(b, (tally.get(b) || 0) + 1); }
    if (!tally.size) return false;
    room.base = [...tally].sort((a, b) => b[1] - a[1])[0][0]; if (!room.tall) room.tall = 4.5;
    for (const i of cells) { g.level[i] = room.base + g.rel[i]; if (g.deck[i] > -900) g.deck[i] += room.base; g.ceil[i] = room.base * U + (room.tallAt ? room.tallAt(i) : room.tall); }
    const zones = g.zones.slice(first); for (const z of zones) if (z.layer) z.level += room.base;
    for (const w of ways) {
      const { door } = w.e, d = g.level[w.i] - door.level;
      if (g.pit[w.i]) return false;
      if (g.deckNav[w.i] && Math.abs(g.deck[w.i] - door.level) <= 1) { if (g.deck[w.i] > door.level) return false; }
      else if (Math.abs(d) <= 1 && !g.rise[w.i]) { if (d > 0) { door.level += d; door.lo += d * U; if (door.hi - door.lo < 2.1) return false; } if (!g.claim[w.i]) g.claim[w.i] = 2; }
      else if (g.claim[w.i] === 1 || !flight(g, w.i, OPP[w.s], door.level, g.level[w.i])) return false;
      g.ceil[w.i] = Math.max(g.ceil[w.i], door.hi + .02);
    }
    if (!joinParts(g, r, zones)) return false;
    settleCeilings(g, sides);
    const { bend } = ROOM_TYPES[room.type]; if (bend) bend(g, room, r); else bendRoom(g, room, r, g.far, room.alien || (room.stray ? null : g.realm));
    checkForms(g, room); decorateRoom(g, room, r, api(g, r)); holdWater(g); clearPosts(g); settleCeilings(g, sides); placeBorderDoors(g); barLanes(g);
    if (!allReachable(g)) return false;
    finishLamps(g); mark(g, room);
    return true;
  }
  /** Join the parts of one room to each other. */
  function joinParts(g, r, zones) {
    const parent = new Map(zones.map((z) => [z.id, z.id])), find = (i) => { while (parent.get(i) !== i) i = parent.get(i); return i; };
    for (let pass = 0; pass < 2; pass++) for (const a of zones) for (const b of zones) if (a.id < b.id && find(a.id) !== find(b.id) && link(g, r, a, b)) parent.set(find(a.id), find(b.id));
    return new Set(zones.map((z) => find(z.id))).size <= 1;
  }
  const BRICKS = [[SKIN.brick, 0x7a3a2c, 0x8a8478, .5, .55], [SKIN.brick, 0x5e2f26, 0x6a6660, .3, .7], [SKIN.brick, 0x96705a, 0xa09a8c, .4, .5], [SKIN.brick, 0x9a978e, 0x6e6b64, .5, .5]];
  /** No room any more: its doorways are wall, and whoever used it needs another way. */
  function wallUp(g, room, r) {
    const ways = waysOf(g, room), left = new Map();
    for (const w of ways) { if (w.j < 0) return false; if (!left.has(w.to)) left.set(w.to, waysOf(g, g.rooms[w.to]).filter((q) => q.to !== room.id).length); }
    for (const [to, n] of left) if (n < (g.rooms[to].cells.length <= 2 ? 1 : 2)) return false;
    // The same wall as the rest, as if there had never been a door; or bricks; or somebody else's wall.
    const how = r.weigh([["same", 35], ["brick", 38], ["other", 27]]), part = how === "same" ? null : how === "brick" ? r.pick(BRICKS) : strayLook(r, g.realm.level).wall;
    strip(g, room); room.walled = 1; room.forms = room.roof = room.land = room.shapeBoxes = null; delete room.basin;
    for (const w of ways) { w.e.fill = { door: w.e.door, u0: w.e.door.u0, u1: w.e.door.u1, lo: w.e.door.lo, hi: w.e.door.hi, part }; w.e.door = null; }
    for (const i of room.cells) { g.shut[i] = 1; g.bar[i] = 15; g.deckNav[i] = 0; g.pit[i] = 0; for (let s = 0; s < 4; s++) delete g.edge(i, s).cut; }
    barLanes(g); for (const i of room.cells) g.bar[i] = 15;
    room.marks = [];
    return allReachable(g);
  }

  /** An empty chunk and the ways to ask about it while it is being made. */
  function blankChunk(cx, cz, sides, r) {
    const NN = N * N;
    const g = {
      cx, cz, ox: cx * CHUNK, oz: cz * CHUNK, r,
      room: new Int16Array(NN).fill(-1), rooms: [],
      level: new Int16Array(NN),                 // floor, in units (the low end of a flight)
      rise: new Uint8Array(NN), dir: new Int8Array(NN).fill(-1), steps: new Uint8Array(NN),   // flights: units climbed, side climbed toward
      ceil: new Float32Array(NN),                // ceiling, metres
      deck: new Int16Array(NN).fill(-999), deckNav: new Uint8Array(NN), deckZone: new Int16Array(NN).fill(-1),
      zone: new Int16Array(NN).fill(-1), claim: new Uint8Array(NN),       // 1 flight, 2 must stay as it is
      west: new Array(NN), north: new Array(NN),  // the edges this chunk owns
      columns: new Float32Array(NN),             // half width of a column at the cell's north-west corner
      lamps: [], props: [], water: [], busy: new Uint8Array(NN),          // busy: something solid stands in the cell
      bar: new Uint8Array(NN),                   // sides a body cannot walk to from the cell's middle (15: not a place for bodies at all)
      shut: new Uint8Array(NN),                  // solid block, floor to somewhere above your head
      pit: new Uint8Array(NN),                   // a hole: you can only fall in, and climb out
      den: new Uint8Array(NN),                   // reached on hands and knees; the dead do not
      rel: new Int16Array(NN), zones: [],
    };
    g.next = (i, side) => {
      const x = i % N + SIDES[side][0], y = ((i / N) | 0) + SIDES[side][1];
      return x < 0 || y < 0 || x >= N || y >= N ? -1 : at(x, y);
    };
    /** The border portal on side s of cell i, if that side is on the chunk's border and has one. */
    g.portalAt = (i, s) => (g.next(i, s) >= 0 ? null : sides[s][s < 2 ? (i / N) | 0 : i % N]);
    for (let i = 0; i < NN; i++) { g.west[i] = { wall: false, door: null, top: FAR }; g.north[i] = { wall: false, door: null, top: FAR }; }
    g.addZone = (room, cells, layer = 0, level = 0) => {
      const z = { id: g.zones.length, room, cells, layer, level };
      g.zones.push(z);
      for (const i of cells) if (layer) { g.deckZone[i] = z.id; g.deck[i] = level; g.deckNav[i] = 1; } else g.zone[i] = z.id;
      return z;
    };
    g.edge = edgeIn;
    return g;
  }

  function fitsPortals(g, room) {
    let base = null;
    for (const i of room.cells) for (let s = 0; s < 4; s++) {
      const p = g.portalAt(i, s);
      if (!p) continue;
      if (g.dir[i] >= 0 || g.pit[i] || room.den || room.grounded && g.rel[i]) return false;
      if (base === null) base = p.level - g.rel[i]; else if (Math.abs(base - p.level + g.rel[i]) > 0) return false;
    }
    return true;
  }

  /** Cover every cell with a room: a few set pieces, then ordinary rooms, then whatever shape is left over. */
  function layRooms(g, r, plain) {
    const put = (type, x, y, w, h) => {
      const cells = [];
      for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) cells.push(at(x + a, y + b));
      const room = { id: g.rooms.length, type, x, y, w, h, cells, rect: true };
      for (const i of cells) g.room[i] = room.id;
      g.rooms.push(room);
      return room;
    };
    if (plain) { put("pillars", 0, 0, N, N); return; }
    // A tunnel takes its cells first: a porch, the block the passage winds through, and a porch out of the far side.
    const t = g.tunnel;
    if (t) {
      const cells = [at(t.x, t.y), at(t.x + 4, t.y + 2)];
      for (let b = 0; b < 3; b++) for (let a = 1; a < 4; a++) cells.push(at(t.x + a, t.y + b));
      const room = { id: g.rooms.length, type: "tunnel", tunnel: t, x: t.x, y: t.y, w: 5, h: 3, cells, rect: false };
      for (const i of cells) g.room[i] = room.id;
      g.rooms.push(room);
    }
    // Border openings at two heights never share a room: there would seldom be space for both flights.
    const gate = new Int16Array(N * N).fill(-999);
    for (let i = 0; i < N * N; i++) for (let s = 0; s < 4; s++) { const p = g.portalAt(i, s); if (p) gate[i] = p.level; }
    const free = (x, y, w, h) => {
      if (x < 0 || y < 0 || x + w > N || y + h > N) return false;
      let level = -999;
      for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) {
        const i = at(x + a, y + b);
        if (g.room[i] >= 0) return false;
        if (gate[i] > -900) { if (level > -900 && level !== gate[i]) return false; level = gate[i]; }
      }
      return true;
    };
    const used = new Set();
    const place = (list, tries, limit) => {
      let made = 0;
      for (let t = 0; t < tries && made < limit; t++) {
        const type = r.weigh(list);
        const spec = ROOM_TYPES[type];
        if (used.has(type) && !spec.again && r.chance(0.85) || spec.once && g.rooms.some((q) => q.type === type)) continue;
        let w = r.int(...spec.w), h = r.int(...spec.h);
        if (r.chance(0.5)) [w, h] = [h, w];
        const rim = spec.inner ? 1 : 0, x = r.int(rim, N - w - rim), y = r.int(rim, N - h - rim);
        if (!free(x, y, w, h)) continue;
        put(type, x, y, w, h);
        used.add(type);
        made++;
      }
    };
    // The realm's few kinds of room, and as many again put together from its own parts.
    const big = [], mid = [], R = g.realm, sum = (l) => l.reduce((n, q) => n + q[1], 0), more = .55 + Math.min(.9, R.level * .06);
    for (const [name, k] of Object.entries(R.types)) if (ROOM_TYPES[name]?.w) (ROOM_TYPES[name].big ? big : mid).push([name, k * r.pick([.4, 1, 1, 2])]);
    if (R.level >= 4) big.push(["madevast", .8]);
    big.push(["made", Math.max(1.5, sum(big) * more)]); const m = Math.max(1.5, sum(mid) * more); mid.push(["madesmall", m * .6], ["madelong", m * .5]);
    if (R.level >= 1) mid.push(["den", m * .05], ["crawlway", m * .05]);
    // Something that goes a long way up or down: every other chunk or so has one.
    if (r.chance(.6)) place([["longstair", 3], ["descent", 3], ["stairwell", 3], ["tower", 1], ["climb", 1], ["well", 1], ["stairhall", 1], ["chasm", 1], ["queuestair", 2.5]], 40, 1);
    // A place that is not the old theme has one of the rooms it is known by in most chunks.
    if (R.family !== "concrete" && r.chance(.7)) place(big.filter(([name]) => FAMILIES[R.family]?.own.includes(name)), 40, 1);
    // And something with its own way through, or that works by itself: about as often. What has been met least comes first.
    if (r.chance(.6)) place(FEATS.filter((q) => q[1] <= R.level).map(([name]) => [name, fresh(lore.seen["t:" + name])]), 40, 1);
    used.clear();
    // Now and then one enormous room takes most of the chunk.
    const vast = big.filter(([name]) => ROOM_TYPES[name].vast);
    if (vast.length && r.chance(.3)) place(vast, 12, 1);
    place(big.filter(([name]) => !ROOM_TYPES[name].vast), 40, r.int(2, 4));
    used.clear();
    place(mid, 60, r.int(4, 8));
    // Then fill up from one corner: at each free cell, a kind of room that fits there. Seen from inside, no two walls line up.
    const order = r.pick([(k) => k, (k) => N * N - 1 - k, (k) => at((k / N) | 0, k % N), (k) => at(N - 1 - ((k / N) | 0), N - 1 - k % N)]);
    for (let k = 0; k < N * N; k++) {
      const i = order(k), cx = i % N, cy = (i / N) | 0;
      if (g.room[i] >= 0) continue;
      for (let t = 0; t < 16; t++) {
        const type = r.weigh(mid), spec = ROOM_TYPES[type];
        if (used.has(type) && !spec.again && r.chance(0.8) || spec.once && g.rooms.some((q) => q.type === type)) continue;
        let w = r.int(...spec.w), h = r.int(...spec.h);
        if (r.chance(0.5)) [w, h] = [h, w];
        const x = cx - r.pick([0, 0, w - 1]), y = cy - r.pick([0, 0, h - 1]);
        if (!free(x, y, w, h)) continue;
        put(type, x, y, w, h); used.add(type);
        break;
      }
    }
    // What is left: corridors, bends, alcoves. Long runs are cut so no single one snakes through the whole chunk.
    for (let i = 0; i < N * N; i++) {
      if (g.room[i] >= 0) continue;
      const cap = r.int(4, 11), cells = [i], id = g.rooms.length;
      let level = gate[i];
      g.room[i] = id;
      for (let q = 0; q < cells.length && cells.length < cap; q++) {
        const c = r.chance(0.6) ? cells[cells.length - 1] : cells[q];
        const x = c % N, y = (c / N) | 0;
        for (const s of r.shuffle([0, 1, 2, 3])) {
          const a = x + SIDES[s][0], b = y + SIDES[s][1];
          if (a < 0 || b < 0 || a >= N || b >= N || g.room[at(a, b)] >= 0 || cells.length >= cap) continue;
          const k = gate[at(a, b)];
          if (k > -900) { if (level > -900 && level !== k) continue; level = k; }
          g.room[at(a, b)] = id;
          cells.push(at(a, b));
        }
      }
      let x0 = N, y0 = N, x1 = 0, y1 = 0;
      for (const c of cells) { x0 = Math.min(x0, c % N); x1 = Math.max(x1, c % N); y0 = Math.min(y0, (c / N) | 0); y1 = Math.max(y1, (c / N) | 0); }
      const type = cells.length <= 2 ? "closet" : "hall";
      g.rooms.push({ id, type, x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, cells, rect: cells.length === (x1 - x0 + 1) * (y1 - y0 + 1) });
    }
    // A scrap of a cell or two joins the passage beside it, or its neighbour scrap: a cupboard is a dead end.
    const levelOfRoom = (q) => { for (const c of q.cells) if (gate[c] > -900) return gate[c]; return -999; };
    for (const q of g.rooms.filter((q) => q.type === "closet")) {
      const mine = levelOfRoom(q), host = g.rooms.find((o) => o !== q && !o.gone && (o.type === "hall" || o.type === "closet") && o.cells.length < 14 && q.cells.some((c) => [0, 1, 2, 3].some((s) => g.room[g.next(c, s)] === o.id)) && (mine < -900 || levelOfRoom(o) < -900 || levelOfRoom(o) === mine));
      if (!host) continue;
      host.cells.push(...q.cells); for (const c of q.cells) g.room[c] = host.id; q.gone = 1;
      const X = host.cells.map((c) => c % N), Y = host.cells.map((c) => (c / N) | 0); host.x = Math.min(...X); host.y = Math.min(...Y); host.w = Math.max(...X) - host.x + 1; host.h = Math.max(...Y) - host.y + 1;
      host.rect = host.cells.length === host.w * host.h; if (host.cells.length > 2) host.type = "hall";
    }
    g.rooms = g.rooms.filter((q) => !q.gone); g.rooms.forEach((q, k) => { q.id = k; for (const c of q.cells) g.room[c] = k; });
  }

  /** Give every room a height, spreading out from the borders (whose heights are fixed) through the rooms between. */
  function setLevels(g, sides, r) {
    const base = new Array(g.rooms.length).fill(null), queue = [];
    const fix = (id, value) => { base[id] = value; queue.push(id); };
    const portals = [];
    for (let side = 0; side < 4; side++) for (let k = 0; k < N; k++) {
      const p = sides[side][k];
      if (p) portals.push([side < 2 ? at(side ? 0 : N - 1, k) : at(k, side === 3 ? 0 : N - 1), p.level]);
    }
    r.shuffle(portals);
    for (const [i, level] of portals) if (base[g.room[i]] === null) fix(g.room[i], level - g.rel[i]);
    for (let q = 0; q < queue.length; q++) {
      const room = g.rooms[queue[q]], next = new Map();
      for (const i of room.cells) for (let s = 0; s < 4; s++) {
        const x = i % N + SIDES[s][0], y = ((i / N) | 0) + SIDES[s][1];
        if (x < 0 || y < 0 || x >= N || y >= N) continue;
        const j = at(x, y), o = g.room[j];
        if (o === room.id || base[o] !== null) continue;
        if (!next.has(o)) next.set(o, []);
        next.get(o).push([i, j]);
      }
      for (const [o, pairs] of next) {
        const lift = room.exits && pairs.filter(([i]) => room.exits.includes(i));
        const dry = pairs.filter(([i, j]) => !g.pit[i] && !g.pit[j]);
        const [i, j] = r.pick(lift && lift.length ? lift : dry.length ? dry : pairs);
        const from = base[room.id] + (room.grounded ? 0 : g.deck[i] > -900 && r.chance(0.6) ? g.deck[i] : g.rel[i]);
        let d = r.weigh([[0, 34], [1, 8], [-1, 8], [3, 7], [-3, 7], [5, 6], [-5, 6], [6, 10], [-6, 10], [10, 5], [-10, 5]]);
        if (room.tunnel || g.rooms[o].tunnel) d = 0;   // a tunnel's porches are single cells, with nowhere for stairs
        fix(o, Math.max(-20, Math.min(20, from + d - (g.rooms[o].grounded ? 0 : g.rel[j]))));
      }
    }
    for (const room of g.rooms) {
      if (base[room.id] === null) return false;
      room.base = base[room.id];
      for (const i of room.cells) {
        g.level[i] = room.base + g.rel[i];
        if (g.deck[i] > -900) g.deck[i] += room.base;
      }
      for (const z of g.zones) if (z.room === room && z.layer) z.level += room.base;
      if (!room.tall) room.tall = 4.5;
      for (const i of room.cells) g.ceil[i] = room.base * U + (room.tallAt ? room.tallAt(i) : room.tall);
    }
    return true;
  }

  /** Where a border portal's floor is not the room's, a flight just inside makes up the difference. */
  function openPortals(g, sides) {
    for (let side = 0; side < 4; side++) for (let k = 0; k < N; k++) {
      const p = sides[side][k];
      if (!p) continue;
      const i = side < 2 ? at(side ? 0 : N - 1, k) : at(k, side === 3 ? 0 : N - 1);
      const d = g.level[i] - p.level;
      if (Math.abs(d) <= 1 && !g.rise[i]) { if (g.claim[i] !== 1) g.claim[i] = 2; continue; }
      if (g.claim[i] === 1) { g.why = "flight at portal " + g.rooms[g.room[i]].type; return false; }
      if (!flight(g, i, OPP[side], p.level, g.level[i])) { g.why = "no room for stairs " + g.rooms[g.room[i]].type + " " + d; return false; }
    }
    return true;
  }

  /**
   * Stairs from a doorway into a room: starts at cell `i` just inside it with the floor at `from`, runs along `side`
   * and ends flush with the room at `to`. The cell after the last one is the landing.
   */
  function flight(g, i, side, from, to) {
    const d = to - from, n = Math.ceil(Math.abs(d) / 6), cells = [];
    if (n > 3) return false;
    let c = i;
    for (let k = 0; k < n; k++) {
      if (c < 0 || g.claim[c] || g.zone[c] !== g.zone[i] || g.level[c] !== to || g.deck[c] > -900) return false;
      cells.push(c);
      c = g.next(c, side);
    }
    if (c < 0 || g.claim[c] === 1 || g.zone[c] !== g.zone[i] || Math.abs(g.level[c] - to) > 0) return false;
    const was = cells.map((q) => [q, g.level[q], g.ceil[q]]);
    // Split the climb over the cells in whole units, so every flight ends level with the next.
    let done = 0;
    for (let k = 0; k < n; k++) {
      const upTo = Math.round(Math.abs(d) * (k + 1) / n), part = upTo - done, cell = cells[k];
      g.rise[cell] = part;
      g.dir[cell] = d > 0 ? side : OPP[side];
      g.level[cell] = d > 0 ? from + done : from - upTo;
      g.steps[cell] = Math.max(2, Math.round(part * U / 0.178));
      g.claim[cell] = 1;
      g.ceil[cell] = Math.max(g.ceil[cell], Math.max(from, to) * U + 2.5);
      done = upTo;
    }
    if (!whole(g, g.zones[g.zone[i]])) {
      for (const [q, level, ceil] of was) { g.level[q] = level; g.ceil[q] = ceil; g.rise[q] = g.steps[q] = g.claim[q] = 0; g.dir[q] = -1; }
      return false;
    }
    g.claim[c] = 2;
    return true;
  }

  /** Can every cell of a zone still be walked to from every other, now that some of it is stairs? */
  function whole(g, zone) {
    const seen = new Set([zone.cells[0]]), stack = [zone.cells[0]];
    while (stack.length) {
      const i = stack.pop();
      for (let s = 0; s < 4; s++) {
        const j = g.next(i, s);
        if (j < 0 || seen.has(j) || g.zone[j] !== zone.id) continue;
        const a = sill(g, i, s), b = sill(g, j, OPP[s]);
        if (Math.abs(a[0] - b[0]) > STEP || Math.abs(a[1] - b[1]) > STEP) continue;
        seen.add(j); stack.push(j);
      }
    }
    return seen.size === zone.cells.length;
  }

  /** Height of a cell's floor as a neighbouring zone meets it (a deck when `layer` is 1). */
  const levelOf = (g, i, layer) => (layer ? g.deck[i] : g.level[i]);

  /** Does the flight in cell i come out over its side s at this height? */
  const arrives = (g, i, s, level) => g.claim[i] === 1 && g.dir[i] === s && g.level[i] + g.rise[i] === level;

  /** Join two zones across one of the edges they share (`only`: one of those it allows), with a door and, if they differ in height, stairs. */
  function link(g, r, a, b, kinds, only) {
    const pairs = [];
    for (const i of a.cells) for (let s = 0; s < 4; s++) {
      const j = g.next(i, s);
      if (j >= 0 && (b.layer ? g.deckZone[j] : g.zone[j]) === b.id && (!only || only(i, j, s))) pairs.push([i, j, s]);
    }
    // Stairs the room was planned with may lead from one to the other already.
    if (a.room === b.room && pairs.some(([i, j, s]) => !g.edge(i, s).wall && (!a.layer && arrives(g, i, s, levelOf(g, j, b.layer)) || !b.layer && arrives(g, j, OPP[s], levelOf(g, i, a.layer))))) return true;
    r.shuffle(pairs);
    for (const [i, j, s] of pairs) {
      const e = g.edge(i, s);
      if (e.door || (!a.layer && g.claim[i] === 1) || (!b.layer && g.claim[j] === 1)) continue;
      const la = levelOf(g, i, a.layer), lb = levelOf(g, j, b.layer), d = lb - la;
      let lo;
      if (Math.abs(d) <= 1) lo = Math.max(la, lb);
      else {
        // The flight can be on either side of the door, whichever has the room.
        const inA = () => !a.layer && flight(g, i, OPP[s], lb, la) && lb, inB = () => !b.layer && flight(g, j, s, la, lb) && la;
        const [first, second] = r.chance(0.5) ? [inA, inB] : [inB, inA];
        let v = first();
        if (v === false) v = second();
        if (v === false) continue;
        lo = v;
      }
      if (!a.layer && !g.claim[i]) g.claim[i] = 2;
      if (!b.layer && !g.claim[j]) g.claim[j] = 2;
      if (e.wall) {
        const need = lo * U + 2.4;
        if (g.ceil[i] < need) g.ceil[i] = need;
        if (g.ceil[j] < need) g.ceil[j] = need;
        e.door = { kind: r.weigh(kinds || (a.room.stray || b.room.stray || !g.realm ? DOOR_ODDS : g.realm.doors)), level: lo, off: r() };
      }
      return true;
    }
    return false;
  }

  /** Join everything: first the parts of each room, then room to room, then some more for loops. */
  function joinZones(g, r, plain) {
    const zones = g.zones, parent = zones.map((_, i) => i);
    const find = (i) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
    const pairs = new Map();
    const note = (a, b) => { if (a !== b && a >= 0 && b >= 0) pairs.set(Math.min(a, b) * 1000 + Math.max(a, b), [Math.min(a, b), Math.max(a, b)]); };
    for (let i = 0; i < N * N; i++) for (const s of [0, 2]) {
      const j = g.next(i, s);
      if (j < 0) continue;
      note(g.zone[i], g.zone[j]);
      if (g.deckNav[i]) note(g.deckZone[i], g.zone[j]);
      if (g.deckNav[j]) note(g.zone[i], g.deckZone[j]);
      if (g.deckNav[i] && g.deckNav[j]) note(g.deckZone[i], g.deckZone[j]);
    }
    const inner = [], outer = [];
    for (const [a, b] of pairs.values()) (zones[a].room === zones[b].room ? inner : outer).push([a, b]);
    r.shuffle(inner); r.shuffle(outer);
    const join = (a, b) => {
      if (!link(g, r, zones[a], zones[b])) return false;
      parent[find(a)] = find(b);
      return true;
    };
    for (const [a, b] of inner) if (find(a) !== find(b)) join(a, b);
    const later = [];
    for (const [a, b] of outer) { if (find(a) !== find(b)) join(a, b); else later.push([a, b]); }
    // A part that could not be joined at its own height, and touches no border, moves to its neighbour's height.
    for (let pass = 0; pass < 24; pass++) {
      const roots = new Set(zones.map((z) => find(z.id)));
      if (roots.size === 1) break;
      let moved = false;
      for (const [a, b] of outer) {
        if (find(a) === find(b)) continue;
        for (const [p, q] of [[a, b], [b, a]]) {
          const mine = zones.filter((z) => find(z.id) === find(p));
          const rooms = new Set(mine.map((z) => z.room));
          if (zones.some((z) => rooms.has(z.room) && find(z.id) !== find(p))) continue;
          if (mine.some((z) => z.cells.some((i) => touchesPortal(g, i)))) continue;
          const pair = sharedEdge(g, r, zones[p], zones[q]);
          if (!pair) continue;
          const by = levelOf(g, pair[1], zones[q].layer) - levelOf(g, pair[0], zones[p].layer);
          shiftRooms(g, rooms, by);
          if (join(p, q)) { moved = true; break; }
          shiftRooms(g, rooms, -by);
        }
        if (moved) break;
      }
      // Or it gives up being apart: a block of floor sinks level with what is next to it, a deck nobody can get to is only a ledge.
      if (!moved) for (const [a, b] of [...inner, ...outer]) {
        if (find(a) === find(b)) continue;
        for (const [p, q] of [[a, b], [b, a]]) {
          const z = zones[p];
          if (zones.some((o) => o !== z && find(o.id) === find(p))) continue;
          if (z.layer) { for (const i of z.cells) g.deckNav[i] = 0; parent[find(p)] = find(q); moved = true; break; }
          if (zones[q].layer || z.cells.some((i) => g.claim[i] || touchesPortal(g, i) || g.deck[i] > -900)) continue;
          const pair = sharedEdge(g, r, z, zones[q]);
          if (!pair) continue;
          const by = g.level[pair[1]] - g.level[pair[0]];
          for (const i of z.cells) { g.level[i] += by; g.ceil[i] = Math.max(g.ceil[i], g.level[i] * U + 2.7); }
          if (join(p, q)) { moved = true; break; }
        }
        if (moved) break;
      }
      if (!moved) { g.why = [...new Set(zones.filter((z) => find(z.id) !== find(0)).map((z) => z.room.type + (z.layer ? "^" : "")))].slice(0, 2).join("+"); return plain; }
    }
    // More ways round, so a room is seldom a dead end and there is always somewhere to run.
    for (const [a, b] of later) if (r.chance(0.5)) link(g, r, zones[a], zones[b]);
    return true;
  }
  function touchesPortal(g, i) {
    for (const s of [0, 1, 2, 3]) if (g.next(i, s) < 0 && g.portalAt(i, s)) return true;
    return false;
  }
  function sharedEdge(g, r, a, b) {
    const found = [];
    for (const i of a.cells) for (let s = 0; s < 4; s++) {
      const j = g.next(i, s);
      if (j < 0 || (b.layer ? g.deckZone[j] : g.zone[j]) !== b.id || g.edge(i, s).door) continue;
      if ((!a.layer && g.claim[i] === 1) || (!b.layer && g.claim[j] === 1)) continue;
      found.push([i, j]);
    }
    return found.length ? r.pick(found) : null;
  }
  function shiftRooms(g, rooms, by) {
    for (const room of rooms) {
      room.base += by;
      for (const i of room.cells) {
        g.level[i] += by; g.ceil[i] += by * U;
        if (g.deck[i] > -900) g.deck[i] += by;
      }
      for (const z of g.zones) if (z.room === room && z.layer) z.level += by;
    }
    const seen = new Set();
    for (const room of rooms) for (const i of room.cells) for (let s = 0; s < 4; s++) {
      const e = g.edge(i, s);
      if (e && e.door && !seen.has(e)) { seen.add(e); e.door.level += by; }
    }
  }

  /** What maze-rooms.js may do to a room once the heights and the ways through are settled. */
  function api(g, r) {
    const floorAt = (i) => g.level[i] * U;
    return {
      N, CELL, U, HW, at, SIDES, OPP, floorAt,
      x: (i, u = 0.5) => g.ox + (i % N + u) * CELL,
      z: (i, v = 0.5) => g.oz + (((i / N) | 0) + v) * CELL,
      /** Is this side of the cell a plain wall with nothing in it (something can stand against it or hang on it)? */
      solid: (i, s) => { if (g.portalAt(i, s)) return false; const e = g.edge(i, s); return e ? e.wall && !e.door && e.top >= FAR && !e.cut : true; },
      sameRoom: (i, s) => { const j = g.next(i, s); return j >= 0 && g.room[i] === g.room[j]; },
      /** An opening nobody walks through: a window, a slot, a hatch, a balcony. Heights in metres. */
      cut: (i, s, u0, u1, lo, hi, kind) => {
        const e = g.edge(i, s), j = g.next(i, s);
        if (j < 0 || !e.wall || e.door || e.cut || e.top < hi + 0.2) return false;
        if (g.rooms[g.room[i]].tunnel || g.rooms[g.room[j]].tunnel) return false;
        // Not where a shape stands in front of the wall, nor above a ceiling that has come down.
        for (const [c, side] of [[i, s], [j, OPP[s]]]) {
          const room = g.rooms[g.room[c]], [x, z] = onWall(g, c, side, (u0 + u1) / 2, .05);
          if (room.roof && Math.min(...[u0, u1].map((u) => { const q = onWall(g, c, side, u, .05); return roofAt(room.roof, q[0], q[1]); })) < hi + .1) return false;
          if (room.forms && covered(room, x, z, (u1 - u0) / 2 + .1, side < 2)) return false;
        }
        e.cut = { u0, u1, lo, hi, kind };
        return true;
      },
      /** Stand a wall inside the room on this edge. `top` (metres) makes it a low one. */
      partition: (i, s, { top = FAR, door = null } = {}) => {
        const e = g.edge(i, s), j = g.next(i, s);
        if (j < 0 || e.wall || g.dir[i] >= 0 || g.dir[j] >= 0) return false;
        e.wall = true; e.inside = true; e.top = top;
        const level = Math.max(g.level[i], g.level[j]);
        if (door) e.door = typeof door === "object" ? { level, off: .5, ...door } : { kind: door, level, off: r() };
        return true;
      },
      /** Stand several walls with `make`; they go again if the room would then fall apart. */
      walls: (room, make) => {
        const was = []; for (const i of room.cells) for (const s of [0, 2]) { const j = g.next(i, s); if (j >= 0 && g.room[j] === room.id) { const e = g.edge(i, s); was.push([e, { ...e }]); } }
        const cols = g.columns.slice(), before = partsOf(g, room), shapes = [room.forms, room.shapeBoxes, g.placed]; make();
        if (partsOf(g, room) <= before) return true;
        for (const [e, q] of was) { for (const k of Object.keys(e)) delete e[k]; Object.assign(e, q); }
        g.columns.set(cols); [room.forms, room.shapeBoxes, g.placed] = shapes; barRoom(g, room); return false;
      },
      column: (i, half) => { g.columns[i] = half; },
      /** Give a cell to something that moves: nobody's way leads over it. Not if the room would then fall apart. */
      block: (room, i) => {
        if (g.bar[i] || g.dir[i] >= 0 || g.claim[i] === 1 || g.pit[i] || g.deck[i] > -900) return false;
        for (let s = 0; s < 4; s++) { const j = g.next(i, s); if (j < 0 || g.room[j] !== room.id || g.edge(i, s).wall || g.dir[j] >= 0) return false; }
        const before = partsOf(g, room); g.bar[i] = 15;
        if (partsOf(g, room) > before) { g.bar[i] = 0; return false; }
        g.busy[i] = 1; return true;
      },
      /** A moving walkway over these cells, in the order it runs, toward `side`. The room must be whole without it. */
      belt: (room, cells, side) => {
        if (cells.some((i) => g.bar[i])) return false;
        const before = partsOf(g, room); for (const i of cells) g.bar[i] = 15;
        const whole = partsOf(g, room) <= before; for (const i of cells) { g.bar[i] = whole ? 15 & ~(1 << side | 1 << OPP[side]) : 0; if (whole) g.busy[i] = 1; }
        return whole;
      },
      lamp: (kind, i, o = {}) => { g.lamps.push({ kind, i, ...o }); },
      prop: (kind, x, y, z, yaw = 0, o = {}) => { g.props.push({ kind, x, y, z, yaw, ...o }); },
      /** Add shapes to a room with `make`; they are taken away again if bodies could then no longer get about. */
      shape: (room, make) => { const was = room.forms; room.forms = was ? was.slice() : []; make(); const n = was ? room.shapeBoxes.length : 0; if (room.forms.length === (was ? was.length : 0)) { room.forms = was; return false; } if (!checkForms(g, room, was)) return false; (g.placed ||= []).push(...room.shapeBoxes.slice(n)); return true; },
      boxes: propBoxes, lanes: (i) => lanes(g, i), covered: (room, x, z, half, alongZ) => covered(room, x, z, half, alongZ),
      water: (cells, y, tint, glow) => { g.water.push({ cells, y, tint, glow }); },
      /** Height of the ground itself at a point of cell i, and of the ceiling over it. */
      ground: (i, x, z) => { const { land } = g.rooms[g.room[i]]; return g.level[i] * U + (land && !g.pit[i] ? landAt(land, x, z) : 0); },
      roof: (i, x, z) => { const { roof } = g.rooms[g.room[i]]; return roof ? roofAt(roof, x, z) : g.ceil[i]; },
    };
  }

  /** The point `u` metres along side s of cell i, `off` metres into the cell from the wall's face. */
  function onWall(g, i, s, u, off) {
    const x0 = g.ox + (i % N) * CELL, z0 = g.oz + ((i / N) | 0) * CELL, d = HW + off;
    return s === 0 ? [x0 + CELL - d, z0 + u] : s === 1 ? [x0 + d, z0 + u] : s === 2 ? [x0 + u, z0 + CELL - d] : [x0 + u, z0 + d];
  }
  /** Does one of the room's shapes stand within `half` metres along the wall of this point? */
  function covered(room, x, z, half, alongZ) {
    if (!room.shapeBoxes) { room.shapeBoxes = []; formBoxes(room.forms || [], (...b) => room.shapeBoxes.push(b)); }
    const hx = alongZ ? .04 : half, hz = alongZ ? half : .04;
    return room.shapeBoxes.some((b) => b[0] < x + hx && b[3] > x - hx && b[2] < z + hz && b[5] > z - hz);
  }

  /** A den opens on one or two of its neighbours by a hatch a body can only crawl through. */
  function openDen(g, room, r) {
    const pairs = [];
    for (const i of room.cells) for (let s = 0; s < 4; s++) { const j = g.next(i, s); if (j >= 0 && g.room[j] !== room.id && !g.den[j] && !g.pit[j] && g.dir[j] < 0) pairs.push([i, j, s]); }
    r.shuffle(pairs);
    let made = 0, level = 0;
    for (const [i, j, s] of pairs) {
      if (made >= 2) break;
      if (made && g.level[j] !== level) continue;
      const e = g.edge(i, s); if (e.door || e.cut) continue;
      if (!made) { const by = g.level[j] - g.level[i]; for (const c of room.cells) { g.level[c] += by; g.ceil[c] += by * U; } room.base += by; level = g.level[j]; }
      const mid = CELL * r.pick([.35, .5, .65]), lo = g.level[i] * U;
      e.cut = { u0: mid - .58, u1: mid + .58, lo, hi: lo + 1.2, kind: "crawl" }; made++;
    }
  }

  /** In how many parts, for bodies walking up and down its stairs, does a room fall? */
  function partsOf(g, room) {
    const seen = new Uint8Array(N * N); let parts = 0;
    for (const first of room.cells) {
      if (seen[first] || g.bar[first] === 15 || g.pit[first]) continue;
      parts++; seen[first] = 1; const stack = [first];
      while (stack.length) {
        const i = stack.pop();
        for (let s = 0; s < 4; s++) { const j = g.next(i, s); if (j < 0 || seen[j] || g.room[j] !== room.id || g.bar[j] === 15 || g.pit[j] || g.bar[i] & 1 << s || g.bar[j] & 1 << OPP[s]) continue; const e = g.edge(i, s); if (e.wall && !e.door) continue; const p = sill(g, i, s), q = sill(g, j, OPP[s]); if (Math.abs(p[0] - q[0]) > STEP || Math.abs(p[1] - q[1]) > STEP) continue; seen[j] = 1; stack.push(j); }
      }
    }
    return parts;
  }
  /** Keep a room's shapes only if bodies can still get about it: every way they could go before, they can go now. */
  function checkForms(g, room, was = null) {
    if (!room.forms || room.forms === was) return true;
    if (!was) { const f = room.forms; room.forms = null; barRoom(g, room); room.forms = f; }
    const before = partsOf(g, room);
    barRoom(g, room, was);
    let ok = partsOf(g, room) <= before && room.cells.some((i) => g.bar[i] !== 15);
    if (ok) for (const i of room.cells) if (!g.shut[i]) for (let s = 0; s < 4; s++) if (g.bar[i] & 1 << s) { const e = g.edge(i, s), j = g.next(i, s); if (g.portalAt(i, s) || j >= 0 && e.door) { ok = false; break; } }
    if (!ok) { room.forms = was; room.shapeBoxes = null; barRoom(g, room); }
    return ok;
  }
  /** Which ways out of each cell its room's shapes stand in. */
  function barRoom(g, room, was = null) {
    // With `was` (what it had before) only the cells near the new shapes are looked at.
    const list = was ? room.shapeBoxes.slice() : [], old = list.length;
    formBoxes(was ? room.forms.slice(was.length) : room.forms || [], (...b) => list.push(b)); room.shapeBoxes = list;
    let near0 = null;
    if (was) { near0 = new Uint8Array(N * N); for (let k = old; k < list.length; k++) { const b = list[k], c0 = (v) => Math.max(0, Math.floor(v / CELL)), c1 = (v) => Math.min(N - 1, Math.floor(v / CELL)); for (let z = c0(b[2] - g.oz - .45); z <= c1(b[5] - g.oz + .45); z++) for (let x = c0(b[0] - g.ox - .45); x <= c1(b[3] - g.ox + .45); x++) near0[at(x, z)] = 1; } }
    for (const i of room.cells) {
      if (near0 && !near0[i]) continue;
      g.bar[i] = g.shut[i] ? 15 : 0; if (!list.length || g.shut[i]) continue;
      const cx = g.ox + (i % N) * CELL, cz = g.oz + ((i / N) | 0) * CELL, y = g.level[i] * U, near = list.filter((b) => b[0] < cx + CELL + .4 && b[3] > cx - .4 && b[2] < cz + CELL + .4 && b[5] > cz - .4 && b[1] < y + 1.7 && b[4] > y + STEP + .1);
      if (!near.length) continue;
      const clear = (x, z) => near.every((b) => { const dx = Math.max(b[0] - x, x - b[3], 0), dz = Math.max(b[2] - z, z - b[5], 0); return dx * dx + dz * dz > .15; });
      if (!clear(cx + CELL / 2, cz + CELL / 2)) { g.bar[i] = 15; g.busy[i] = 1; continue; }
      g.busy[i] = 1;
      for (const [ax, az, bx, bz] of lanes(g, i)) {
        const s = bx >= CELL ? 0 : bx <= 0 ? 1 : bz >= CELL ? 2 : 3;
        for (let t = .1; t <= 1; t += .1) if (!clear(cx + ax + (bx - ax) * t, cz + az + (bz - az) * t)) { g.bar[i] |= 1 << s; break; }
      }
    }
  }
  function barLanes(g) { for (const room of g.rooms) if (room.forms || room.wild) barRoom(g, room); }

  /** The lines bodies walk in a cell: from its middle to each way out. Props keep clear of them. */
  function lanes(g, i) {
    const out = [];
    for (let s = 0; s < 4; s++) {
      const e = g.edge(i, s), j = g.next(i, s);
      let u = 0.5 * CELL;
      if (e && e.wall && !e.door) continue;
      if (!e) { if (!g.portalAt(i, s)) continue; }
      else if (e.door) { const d = e.door.u0 !== undefined ? e.door : doorway(e.door.kind, 0, 4, e.door.off); u = (d.u0 + d.u1) / 2; }
      if (j < 0 && !g.portalAt(i, s)) continue;
      out.push(s < 2 ? [CELL / 2, CELL / 2, s ? 0 : CELL, u] : [CELL / 2, CELL / 2, u, s === 3 ? 0 : CELL]);
    }
    return out;
  }

  /** Every way through needs headroom on both sides of it. */
  function settleCeilings(g, sides) {
    for (let i = 0; i < N * N; i++) {
      if (g.den[i]) continue;
      let top = (g.level[i] + g.rise[i]) * U;
      if (g.deckNav[i]) top = Math.max(top, g.deck[i] * U);
      if (g.ceil[i] < top + 2.32) g.ceil[i] = top + 2.32;
      for (let s = 0; s < 4; s++) {
        const p = g.next(i, s) < 0 && g.portalAt(i, s);
        if (p) g.ceil[i] = Math.max(g.ceil[i], p.level * U + 2.4 + (p.w > 1 ? 0.3 : 0));
      }
    }
    for (let i = 0; i < N * N; i++) for (const s of [1, 3]) {
      const e = g.edge(i, s), j = g.next(i, s);
      if (j < 0 || !e.door || e.door.u0 !== undefined) continue;
      const lo = e.door.level * U, ceil = Math.min(g.ceil[i], g.ceil[j]);
      Object.assign(e.door, doorway(e.door.kind, lo, Math.max(lo + 2.05, Math.min(ceil, e.top)), e.door.off));
    }
  }
  function placeBorderDoors(g) {
    // The far side's ceiling is not needed: settleCeilings on both sides clears the same height above the portal.
    for (let i = 0; i < N * N; i++) for (const s of [1, 3]) {
      if (g.next(i, s) >= 0) continue;
      const e = g.edge(i, s), p = e.portal;
      e.door = p ? borderDoor(p) : null;
    }
  }
  function borderDoor(p) {
    const lo = p.level * U;
    if (p.w > 1) return { lo, hi: lo + Math.min(2.6, p.h), u0: p.k ? 0 : 0.45, u1: p.k === p.w - 1 ? CELL - 0.45 : CELL, kind: "span" };
    return doorway(p.kind === "gone" ? "wide" : p.kind, lo, lo + 2.4, p.off);
  }

  /** Flood the chunk over the ways a zombie can walk; false if any floor is cut off. */
  function allReachable(g) {
    const NN = N * N, seen = new Uint8Array(NN * 2), closed = (i) => g.bar[i] === 15 || g.pit[i] || g.den[i];
    let first = 0; while (first < NN - 1 && closed(first)) first++;
    const stack = [first];
    seen[first] = 1;
    let count = 1, want = 0;
    for (let i = 0; i < NN; i++) want += (closed(i) ? 0 : 1) + g.deckNav[i];
    while (stack.length) {
      const n = stack.pop(), i = n % NN, layer = n >= NN ? 1 : 0;
      for (let s = 0; s < 4; s++) {
        const j = g.next(i, s);
        if (j < 0) continue;
        for (let l = 0; l < 2; l++) {
          if (l ? !g.deckNav[j] : closed(j)) continue;
          const m = j + l * NN;
          if (!seen[m] && walkable(g, i, layer, g, j, l, s, g.edge(i, s))) { seen[m] = 1; count++; stack.push(m); }
        }
      }
    }
    if (count !== want) for (let n = 0; n < NN * 2; n++) if (!seen[n] && (n < NN ? !closed(n) : g.deckNav[n - NN])) { const q = g.rooms[g.room[n % NN]]; g.why = q.type + (n >= NN ? "^" : ""); if (q.mix) for (const k of [q.mix.floor, q.mix.inner, q.mix.top]) fails["  " + k] = (fails["  " + k] || 0) + 1; break; }
    return count === want;
  }

  /** Floor height where cell i meets its side s: at the edge's start and end (a flight seen from the side climbs along it). */
  function sill(g, i, s, layer = 0) {
    if (layer) return [g.deck[i] * U, g.deck[i] * U];
    const f = g.level[i] * U, d = g.dir[i];
    if (d < 0) return [f, f];
    const t = f + g.rise[i] * U;
    if (s === d) return [t, t];
    if (s === OPP[d]) return [f, f];
    return d === 0 || d === 2 ? [f, t] : [t, f];
  }

  /** Can a zombie walk from cell (g, i, layer) through side s to (h, j, l)? Returns 0 no, 1 walk, 2 a drop it can take. */
  function walkable(g, i, layer, h, j, l, s, e) {
    if (!layer && g.bar[i] & 1 << s || !l && h.bar[j] & 1 << OPP[s] || g.den[i] || h.den[j]) return 0;
    const from = !layer && g.pit[i], to = !l && h.pit[j];
    if (to && !from) return e.wall ? 0 : 2;
    if (from && !to) return 0;
    const a = sill(g, i, s, layer), b = sill(h, j, OPP[s], l);
    let lo = Math.max(a[0], b[0], a[1], b[1]), hi = Math.min(g.ceil[i], h.ceil[j]);
    if (!layer && g.deck[i] > -900) hi = Math.min(hi, g.deck[i] * U - DECK);
    if (!l && h.deck[j] > -900) hi = Math.min(hi, h.deck[j] * U - DECK);
    if (e.wall) {
      if (!e.door) return 0;
      if (e.door.u1 - e.door.u0 < 0.9 || e.door.lo > lo + 0.05) return 0;
      if (e.door.lo < lo - STEP) return 0;
      hi = Math.min(hi, e.door.hi);
    }
    if (hi - lo < 2.0) return 0;
    if (Math.abs(a[0] - b[0]) <= STEP && Math.abs(a[1] - b[1]) <= STEP) return 1;
    const drop = Math.min(a[0], a[1]) - Math.max(b[0], b[1]);
    return drop > 0 && drop < 5.6 && a[0] === a[1] && !e.rail ? 2 : 0;
  }

  /**
   * Which switch each room is on: 0 lit as ever, 1 dark, 2..128 and 129..239 the unstable circuits of the two kinds
   * (maze-stage.js works them). A room goes by where its middle is; a wild place has one circuit all over. From 240 up
   * are the ones that something moving switches on (`room.sections`: up to four parts of a room, each on its own); a
   * chunk has four, and the chunks beside it have others.
   */
  function circuits(g) {
    for (const room of g.rooms) {
      // A tunnel is lit the same at both ends.
      const t = room.tunnel, mode = t ? t.mode : lightAt(g.ox + (room.x + room.w / 2) * CELL, g.oz + (room.y + room.h / 2) * CELL);
      const h = t ? t.seed >>> 4 : room.wild ? hash(seed, Math.floor(g.cx / BLOCK), Math.floor(g.cz / BLOCK), 0xc1c0) : hash(seed, g.cx * 512 + room.id, g.cz, 0xc1c1);
      room.code = mode === 0 ? 0 : mode === 3 ? 1 : mode === 1 ? 2 + h % 127 : 129 + h % 111;
      if (room.sections) { const own = SENSORS + ((g.cx & 1) + (g.cz & 1) * 2) * 4; room.code = own; room.sense = {}; for (const i of room.cells) room.sense[i] = own + (room.sections[i] || 0) % 4; }
    }
  }
  /** The circuit of one cell. */
  const codeOf = (c, i) => { const room = c.rooms[c.room[i]]; return room ? room.sense?.[i] ?? room.code ?? 0 : 0; };
  /** In the dark these still show: a set with no signal, a candle. */
  const STILL_LIT = new Set(["candle", "tv", "tvs", "screen"]);
  /** Lamps hang from the ceiling of the finished room. */
  function finishLamps(g) {
    circuits(g);
    for (const l of g.lamps) l.code = codeOf(g, l.i);
    g.lamps = g.lamps.filter((l) => l.code !== 1 || l.kind !== "glow" || STILL_LIT.has(l.of));
    for (const l of g.lamps) {
      if (l.at) { [l.x, l.y, l.z] = l.at; continue; }
      l.x = g.ox + (l.i % N + (l.u ?? 0.5)) * CELL;
      l.z = g.oz + (((l.i / N) | 0) + (l.v ?? 0.5)) * CELL;
      const { land, roof } = g.rooms[g.room[l.i]];
      l.floor = (l.on === "deck" ? g.deck[l.i] : g.level[l.i]) * U + (land ? landAt(land, l.x, l.z) : 0);
      l.ceil = g.deck[l.i] > -900 && l.on !== "deck" && l.on !== "top" ? g.deck[l.i] * U - DECK : roof ? roofAt(roof, l.x, l.z) : g.ceil[l.i];
    }
  }

  // ── Solid shapes ─────────────────────────────────────────────────────────────────────

  const cellAt = (GX, GZ) => {
    const cx = Math.floor(GX / N), cz = Math.floor(GZ / N);
    return [chunk(cx, cz), at(GX - cx * N, GZ - cz * N)];
  };

  /** Tread height of a flight, `t` of the way up it (0..1). */
  const tread = (g, i, t) => {
    if (g.steps[i] === 1) return (g.level[i] + g.rise[i] * Math.min(1, Math.max(0, t))) * U;   // a ramp
    const n = g.steps[i], k = Math.min(n - 1, Math.max(0, Math.floor(t * n)));
    return (g.level[i] + g.rise[i] * (k + 1) / n) * U;
  };

  /**
   * The solid pieces of one edge as rectangles in its plane: {u0, u1, y0, y1} (and the floors beside it, fa and fb, on
   * a stair), u along the edge (0..CELL), between the
   * cell before it (g, i: west or north of it) and the one after it (h, j). `side` is the side of the first cell.
   */
  function edgePieces(g, i, h, j, side, e) {
    const out = [], ca = g.ceil[i], cb = h.ceil[j], a = sill(g, i, side), b = sill(h, j, OPP[side]);
    const low = Math.min(a[0], a[1], b[0], b[1]), under = Math.min(ca, cb), over = Math.max(ca, cb);
    const add = (u0, u1, y0, y1, fa, fb) => { if (u1 - u0 > 1e-4 && y1 - y0 > 1e-4) out.push({ u0, u1, y0, y1, fa, fb }); };
    const full = e.wall && !(e.top < under);
    if (e.wall) {
      const top = full ? over : e.top, d = e.door || e.cut;
      if (d) {
        const hi = Math.min(d.hi, top);
        add(0, d.u0, low, top); add(d.u1, CELL, low, top);
        add(d.u0, d.u1, low, d.lo); add(d.u0, d.u1, hi, top);
      } else add(0, CELL, low, top);
    } else if (a[0] !== a[1] || b[0] !== b[1]) {
      // Beside a flight: the side of the stairs, or the bank above them, one step at a time.
      const m = a[0] !== a[1] ? g.steps[i] : h.steps[j], n = m === 1 ? 16 : m;
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n, u0 = k / n * CELL, u1 = (k + 1) / n * CELL;
        const ha = a[0] === a[1] ? a[0] : tread(g, i, g.dir[i] === 0 || g.dir[i] === 2 ? t : 1 - t);
        const hb = b[0] === b[1] ? b[0] : tread(h, j, h.dir[j] === 0 || h.dir[j] === 2 ? t : 1 - t);
        add(u0, u1, Math.min(ha, hb), Math.max(ha, hb), ha, hb);
      }
    } else add(0, CELL, Math.min(a[0], b[0]), Math.max(a[0], b[0]));
    if (!full && over > under) add(0, CELL, under, over);
    return out;
  }

  /** The two cells of the edge west (axis 0) or north (axis 1) of global cell (GX, GZ), and the edge. */
  function edgeOf(axis, GX, GZ) {
    const [h, j] = cellAt(GX, GZ), [g, i] = axis ? cellAt(GX, GZ - 1) : cellAt(GX - 1, GZ);
    return { g, i, h, j, e: axis ? h.north[j] : h.west[j], side: axis ? 2 : 0 };
  }
  function piecesOf(axis, GX, GZ) {
    const [h, j] = cellAt(GX, GZ), store = axis ? (h.northPieces ||= []) : (h.westPieces ||= []);
    if (store[j]) return store[j];
    const o = edgeOf(axis, GX, GZ);
    return store[j] = edgePieces(o.g, o.i, o.h, o.j, o.side, o.e);
  }

  /** Merge [y0, y1] spans. */
  function mergeSpans(list) {
    list.sort((a, b) => a[0] - b[0]);
    const out = [];
    for (const s of list) {
      const last = out[out.length - 1];
      if (last && s[0] <= last[1] + 1e-4) last[1] = Math.max(last[1], s[1]); else out.push([s[0], s[1]]);
    }
    return out;
  }
  const endSpans = (pieces, end) => pieces.filter((p) => (end ? p.u1 > CELL - HW : p.u0 < HW)).map((p) => [p.y0, p.y1]);
  /** What meets at a grid corner: the spans of each wall that ends there, east, west, south, north, and their union. */
  function cornerSpans(GX, GZ) {
    const arms = [endSpans(piecesOf(1, GX, GZ), 0), endSpans(piecesOf(1, GX - 1, GZ), 1),
      endSpans(piecesOf(0, GX, GZ), 0), endSpans(piecesOf(0, GX, GZ - 1), 1)].map(mergeSpans);
    return { arms, all: mergeSpans(arms.flat().map((s) => s.slice())) };
  }

  const SLICES = { diamond: 20, triangle: 16, keyhole: 20, trapeze: 20, flare: 20, onion: 20, hexagon: 16, stepped: 16, mouse: 18 };
  /** Corners of a shaped doorway: the stretches of the opening its shape fills in, as {u0, u1, y0, y1} in the edge plane. */
  function shapeColumns(d, n = SLICES[d.shape] || 14) {
    const out = [], w = d.u1 - d.u0, h = d.hi - d.lo;
    const top = (x) => {
      if (d.shape === "arch") { const R = w / 2, k = x * w - R; return h - R * 0.82 + 0.82 * Math.sqrt(Math.max(0, R * R - k * k)); }
      if (d.shape === "round") { const R = w / 2, k = x * w - R; return Math.min(h, h - R + Math.sqrt(Math.max(0, R * R - k * k))); }
      if (d.shape === "skew") return h - 0.34 * (1 - x);
      if (d.shape === "lean") return x < 0.2 ? h * x / 0.2 : h;
      const c = Math.abs(x - .5) * 2;
      if (d.shape === "diamond") return h - c * (h - 1.3);
      if (d.shape === "triangle") return Math.max(.02, h * (1 - c));
      if (d.shape === "keyhole") return 2 + Math.sqrt(Math.max(0, 1 - c * c));
      if (d.shape === "trapeze") return c < .5 ? h : h * (1 - (c - .5) * 1.8);
      if (d.shape === "onion") return c < .35 ? 2.6 + .8 * (1 - c / .35) ** 1.6 : 1.5 + 1.1 * Math.sqrt(Math.max(0, 1 - ((c - .35) / .65) ** 2));
      if (d.shape === "hexagon") return h - Math.max(0, c - .5) * 2 * 1.4;
      if (d.shape === "mouse") return 1.15 + (h - 1.15) * Math.sqrt(Math.max(0, 1 - c * c));
      if (d.shape === "wavy") return h - .3 * (.5 + .5 * Math.sin(x * 14 + 1));
      if (d.shape === "stepped") return h - Math.min(3, Math.floor(c * 4)) * .36;
      if (d.shape === "broken") return h - [0.1, 0.42, 0.3, 0.52, 0.16, 0.05, 0.22, 0.06, 0.34, 0.2, 0.46, 0.58, 0.28, 0.12][Math.min(13, Math.floor(x * 14))] * (0.6 + 0.8 * Math.abs(x - 0.5));
      return h;
    };
    const bottom = (x) => {
      if (d.shape === "round") { const R = w / 2, k = x * w - R; return Math.max(0, Math.min(0.9, h - R - Math.sqrt(Math.max(0, R * R - k * k)))); }
      if (d.shape === "lean") return x > 0.82 ? h * (x - 0.82) / 0.18 : 0;
      const c = Math.abs(x - .5) * 2;
      if (d.shape === "diamond") return Math.max(0, c - .44) / .56 * 1.3;
      if (d.shape === "keyhole") return c > .55 ? 2 - Math.sqrt(Math.max(0, 1 - c * c)) : 0;
      if (d.shape === "flare") return Math.max(0, c - .41) / .59 * h;
      if (d.shape === "hexagon") return Math.max(0, c - .5) * 2 * 1.3;
      return 0;
    };
    for (let k = 0; k < n; k++) {
      const x0 = k / n, x1 = (k + 1) / n;
      out.push({ u0: d.u0 + x0 * w, u1: d.u0 + x1 * w, t0: d.lo + top(x0 + 1e-4), t1: d.lo + top(x1 - 1e-4), b0: d.lo + bottom(x0 + 1e-4), b1: d.lo + bottom(x1 - 1e-4) });
    }
    return out;
  }

  /**
   * Collision and ray boxes of a chunk: `boxes` holds six numbers each, `lists` which of them reach into each cell
   * (the first N * N lists are walls and things, the rest the treads that only rays need). Made once, on first use.
   */
  function solids(c) {
    if (c.boxes) return c;
    const flat = [], cells = Array.from({ length: N * N }, () => []), rays = Array.from({ length: N * N }, () => []), bodies = Array.from({ length: N * N }, () => []);
    const put = (list, x0, y0, z0, x1, y1, z1) => {
      const box = flat.length / 6; flat.push(x0, y0, z0, x1, y1, z1);
      const a0 = Math.max(0, Math.floor((x0 - c.ox) / CELL)), a1 = Math.min(N - 1, Math.floor((x1 - c.ox) / CELL));
      const b0 = Math.max(0, Math.floor((z0 - c.oz) / CELL)), b1 = Math.min(N - 1, Math.floor((z1 - c.oz) / CELL));
      for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) list[at(a, b)].push(box);
    };
    const X = c.cx * N, Z = c.cz * N;
    // All the edges that touch this chunk, its far borders included: each cell must hold every box that reaches into it.
    for (let y = 0; y <= N; y++) for (let x = 0; x <= N; x++) {
      const gx = c.ox + x * CELL, gz = c.oz + y * CELL;
      for (const axis of [0, 1]) {
        if (axis ? x === N : y === N) continue;
        const pieces = piecesOf(axis, X + x, Z + y);
        const wall = (u0, u1, y0, y1) => (axis ? put(cells, gx + u0, y0, gz - HW, gx + u1, y1, gz + HW) : put(cells, gx - HW, y0, gz + u0, gx + HW, y1, gz + u1));
        for (const p of pieces) wall(Math.max(HW, p.u0), Math.min(CELL - HW, p.u1), p.y0, p.y1);
        const d = edgeOf(axis, X + x, Z + y).e.door;
        if (d && d.shape) for (const s of shapeColumns(d)) {
          const t = Math.max(s.t0, s.t1), b = Math.min(s.b0, s.b1);
          if (d.hi - t > 0.02) wall(s.u0, s.u1, t, d.hi);
          if (b - d.lo > 0.02) wall(s.u0, s.u1, d.lo, b);
        }
      }
      for (const [y0, y1] of cornerSpans(X + x, Z + y).all) put(cells, gx - HW, y0, gz - HW, gx + HW, y1, gz + HW);
      const [cc, ci] = cellAt(X + x, Z + y), half = cc.columns[ci];
      if (half) put(cells, gx - half, cc.level[ci] * U - 3, gz - half, gx + half, cc.ceil[ci] + 0.3, gz + half);
    }
    for (let i = 0; i < N * N; i++) {
      const x0 = c.ox + (i % N) * CELL, z0 = c.oz + ((i / N) | 0) * CELL;
      if (c.deck[i] > -900) put(cells, x0, c.deck[i] * U - DECK, z0, x0 + CELL, c.deck[i] * U, z0 + CELL);
      if (c.dir[i] >= 0 && c.steps[i] > 1) {
        const n = c.steps[i], [dx, dz] = SIDES[c.dir[i]], f = c.level[i] * U;
        for (let k = 0; k < n; k++) {
          const a = k / n * CELL, b = (k + 1) / n * CELL, y1 = tread(c, i, (k + 0.5) / n);
          if (dx) { const p = dx > 0 ? x0 + a : x0 + CELL - b; put(rays, p, f - 0.2, z0, p + b - a, y1, z0 + CELL); }
          else { const p = dz > 0 ? z0 + a : z0 + CELL - b; put(rays, x0, f - 0.2, p, x0 + CELL, y1, p + b - a); }
        }
      }
    }
    for (const p of c.props) for (const b of propBoxes(p)) put(cells, ...b);
    for (const b of deckFrame(c)) put(cells, ...b.slice(0, 6));
    const t = c.tunnel;
    if (t) {
      const x0 = c.ox + (t.x + 1) * CELL, z0 = c.oz + t.y * CELL, y = c.level[blockCell(t, 0, 0)] * U, { solid, high } = tunnelShape(t);
      for (const [a, b, d, e] of solid) put(cells, x0 + a, y - .2, z0 + b, x0 + d, y + high + .2, z0 + e);
    }
    // Shapes stop bodies with boxes and bullets with their own faces.
    const tris = [], over = Array.from({ length: N * N }, () => []);
    for (const room of c.rooms) {
      if (room.forms) {
        formBoxes(room.forms, (...b) => put(bodies, ...b));
        formFaces(room.forms, (p) => { for (const [a, b, d] of [[0, 1, 2], [0, 2, 3]]) {
          const id = tris.length / 9; tris.push(...p[a], ...p[b], ...p[d]);
          const X0 = Math.min(p[a][0], p[b][0], p[d][0]) - c.ox, X1 = Math.max(p[a][0], p[b][0], p[d][0]) - c.ox, Z0 = Math.min(p[a][2], p[b][2], p[d][2]) - c.oz, Z1 = Math.max(p[a][2], p[b][2], p[d][2]) - c.oz;
          for (let z = Math.max(0, Math.floor(Z0 / CELL)); z <= Math.min(N - 1, Math.floor(Z1 / CELL)); z++) for (let x = Math.max(0, Math.floor(X0 / CELL)); x <= Math.min(N - 1, Math.floor(X1 / CELL)); x++) over[at(x, z)].push(id);
        } });
      }
      // Where a curved ceiling comes down to head height it is something to bump into.
      if (room.roof) for (const i of room.cells) for (let q = 0; q < 100; q++) {
        const s = CELL / 10, x = c.ox + (i % N) * CELL + (q % 10) * s, z = c.oz + ((i / N) | 0) * CELL + ((q / 10) | 0) * s, y = roofAt(room.roof, x + s / 2, z + s / 2);
        if (y < c.level[i] * U + 2) put(bodies, x, y, z, x + s, y + .6, z + s);
      }
    }
    const triFrom = new Uint32Array(N * N + 1), triList = new Uint32Array(over.reduce((n, l) => n + l.length, 0));
    over.forEach((l, k) => { triList.set(l, triFrom[k]); triFrom[k + 1] = triFrom[k] + l.length; });
    c.tris = new Float32Array(tris); c.triFrom = triFrom; c.triList = triList;
    const all = [...cells, ...rays, ...bodies], from = new Uint32Array(all.length + 1), list = new Uint32Array(all.reduce((n, l) => n + l.length, 0));
    all.forEach((l, k) => { list.set(l, from[k]); from[k + 1] = from[k] + l.length; });
    c.boxes = new Float64Array(flat); c.from = from; c.list = list;
    return c;
  }
  const NONE = [];
  let eager = true;
  /** The boxes of cell i of a chunk as Box3 objects (n = i + N * N: its treads). Objects are made the first time a cell is asked for. */
  function boxesIn(c, n) {
    const ready = c.made?.[n];
    if (ready) return ready;
    if (!c.boxes) { if (!eager || !settled(c.cx, c.cz)) return NONE; solids(c); }
    const made = c.made ||= new Array(N * N * 3), pool = c.pool ||= [], b = c.boxes, out = [];
    for (let k = c.from[n]; k < c.from[n + 1]; k++) {
      const id = c.list[k];
      let box = pool[id];
      if (!box) { box = pool[id] = new THREE.Box3(new THREE.Vector3(b[id * 6], b[id * 6 + 1], b[id * 6 + 2]), new THREE.Vector3(b[id * 6 + 3], b[id * 6 + 4], b[id * 6 + 5])); box._seen = 0; }
      out.push(box);
    }
    return made[n] = out;
  }

  // ── Between threads ──────────────────────────────────────────────────────────────────
  /** A chunk as plain data, for another thread (maze-worker.js makes them, the game's own thread uses them). */
  function pack(c) {
    const out = { sent: true };
    for (const k of ["cx", "cz", "ox", "oz", "room", "level", "rise", "dir", "steps", "ceil", "deck", "deckNav", "columns", "west", "north", "lamps", "props", "water", "busy", "bar", "pit", "den", "boxes", "from", "list", "tris", "triFrom", "triList", "moves", "attempt", "wild", "echo", "changed", "tunnel"]) out[k] = c[k];
    out.rooms = c.rooms.map(({ id, type, x, y, w, h, cells, tall, base, wild, land, roof, forms, look, light, tint, den, walled, turns, marks, code, sense, tunnel }) => ({ id, type, x, y, w, h, cells, tall, base, wild, land, roof, forms, look, light, tint, den, walled, turns, marks, code, sense, tunnel }));
    return out;
  }
  /** Take in a chunk that another thread made. */
  function adopt(c) {
    const key = keyOf(c.cx, c.cz), old = chunks.get(key);
    if (old) { if (c.boxes && !old.boxes) { for (const k of ["boxes", "from", "list", "tris", "triFrom", "triList"]) old[k] = c[k]; old.made = null; } old.moves ||= c.moves; return old; }
    c.next = nextIn; c.edge = edgeIn;
    chunks.set(key, c); lastKey = NaN;
    return c;
  }
  /** A chunk with a changed room takes the place of the one there was. */
  function replace(c) { c.next = nextIn; c.edge = edgeIn; chunks.set(keyOf(c.cx, c.cz), c); lastKey = NaN; return c; }
  /** Say what has changed in a chunk. The chunk itself is made anew when it is next asked for, unless `keep`. */
  function setShifts(cx, cz, list, keep) { const key = keyOf(cx, cz); if (list?.length) shifts.set(key, list); else shifts.delete(key); if (!keep) { chunks.delete(key); lastKey = NaN; } }
  /** The holes in a room's own walls, for looking through: { x, z: the middle, ax: 0 on a wall along z, dir: +1 or -1 out of the room, half, lo, hi }. */
  function holes(c, id) {
    const out = [];
    for (const i of c.rooms[id].cells) for (let s = 0; s < 4; s++) {
      const e = edgeIn.call(c, i, s), j = nextIn(i, s); if (!e || j < 0 || c.room[j] === id) continue;
      for (const d of [e.door, e.cut, e.fill]) if (d) { const u = (d.u0 + d.u1) / 2, x0 = c.ox + (i % N) * CELL, z0 = c.oz + ((i / N) | 0) * CELL; out.push({ x: s === 0 ? x0 + CELL : s === 1 ? x0 : x0 + u, z: s === 2 ? z0 + CELL : s === 3 ? z0 : z0 + u, ax: s < 2 ? 0 : 1, dir: s === 0 || s === 2 ? 1 : -1, half: (d.u1 - d.u0) / 2, lo: d.lo, hi: d.hi, floor: c.level[j] * U, dark: !!e.fill }); }
    }
    return out;
  }
  function nextIn(i, side) { const x = i % N + SIDES[side][0], y = ((i / N) | 0) + SIDES[side][1]; return x < 0 || y < 0 || x >= N || y >= N ? -1 : at(x, y); }
  function edgeIn(i, side) { const x = i % N, y = (i / N) | 0; return side === 1 ? this.west[i] : side === 3 ? this.north[i] : side === 0 ? (x < N - 1 ? this.west[i + 1] : null) : y < N - 1 ? this.north[i + N] : null; }

  /** World boxes of a prop's solid parts. A quarter turn is exact; any other angle takes the box round the turned part. */
  function propBoxes(p) {
    const out = [], c = Math.cos(p.yaw), s = Math.sin(p.yaw), k = p.scale || 1;
    if (p.live) return out;   // it moves: maze-live.js has its boxes
    for (const q of propParts(p)) {
      if (q.ghost) continue;
      const hx = q.w / 2 * k, hy = q.h / 2 * k, hz = q.d / 2 * k;
      let ex = hx, ey = hy, ez = hz;
      if (q.rx) { const a = Math.abs(Math.cos(q.rx)), b = Math.abs(Math.sin(q.rx)); ey = hy * a + hz * b; ez = hy * b + hz * a; }
      if (q.rz) { const a = Math.abs(Math.cos(q.rz)), b = Math.abs(Math.sin(q.rz)); ex = hx * a + hy * b; ey = hx * b + hy * a; }
      if (q.ry) { const a = Math.abs(Math.cos(q.ry)), b = Math.abs(Math.sin(q.ry)); const t = ex; ex = ex * a + ez * b; ez = t * b + ez * a; }
      if (p.lie !== undefined) {   // its floor is a wall: up is out of the wall, its front is up the wall
        const [dx, dz] = SIDES[OPP[p.lie]], ax = q.x * k, up = q.y * k, fy = q.z * k, x = p.x + dx * up - dz * ax, z = p.z + dz * up + dx * ax, y = p.y + fy, wx = Math.abs(dx) * ey + Math.abs(dz) * ex, wz = Math.abs(dz) * ey + Math.abs(dx) * ex;
        out.push([x - wx, y - ez, z - wz, x + wx, y + ez, z + wz]); continue;
      }
      const y0 = p.y + (p.flip ? -q.y : q.y) * k;
      const box = (lx, lz, dy, bx, by, bz) => {
        const x = p.x + lx * c + lz * s, z = p.z - lx * s + lz * c, y = y0 + dy, wx = Math.abs(c) * bx + Math.abs(s) * bz, wz = Math.abs(s) * bx + Math.abs(c) * bz;
        out.push([x - wx, y - by, z - wz, x + wx, y + by, z + wz]);
      };
      const lx = q.x * k, lz = q.z * k, turned = q.rx || q.rz || q.ry, long = Math.max(ex, ez), short = Math.min(ex, ez), square = Math.min(Math.abs(c), Math.abs(s)) < .06;
      if (!turned && short > .28 && (q.s === "ball" || q.s === "cyl")) {
        // Round things have no corners: a cylinder is a box a little inside its rim, a ball three of them, one on another.
        const a = square ? .9 : .9 / (Math.abs(c) + Math.abs(s));
        if (q.s === "cyl") box(lx, lz, 0, ex * a, ey, ez * a);
        else for (const [dy, h, r] of [[-.72, .28, .72], [0, .44, .98], [.72, .28, .72]]) box(lx, lz, dy * ey, ex * r * a, h * ey, ez * r * a);
      } else if (!square && !q.ry && long > .3 && long > short * 1.6) {
        // Something long standing at an angle: a row of small boxes and not one big one with empty corners.
        const n = Math.min(7, Math.ceil(long / Math.max(short, .1))), wide = ex >= ez;
        for (let m = 0; m < n; m++) { const o = long * ((2 * m + 1) / n - 1); box(lx + (wide ? o : 0), lz + (wide ? 0 : o), 0, wide ? long / n : ex, ey, wide ? ez : long / n); }
      } else box(lx, lz, 0, ex, ey, ez);
    }
    return out;
  }

  /** How far along a beam the nearest soft thing hangs (a balloon, a curtain): bullets and bodies pass, light does not. */
  function softAt(x, y, z, dx, dy, dz, far) {
    const { c } = locate(x, z);
    if (!c.soft) {
      c.soft = [];
      for (const p of c.props) { if (p.kind === "balloon" || p.live || p.lie !== undefined) continue; const k = p.scale || 1, cs = Math.cos(p.yaw), sn = Math.sin(p.yaw); for (const q of propParts(p)) if (q.ghost && q.s !== "quad" && Math.min(q.w, q.h) > .14) c.soft.push([p.x + (q.x * cs + q.z * sn) * k, p.y + (p.flip ? -q.y : q.y) * k, p.z + (q.z * cs - q.x * sn) * k, Math.max(q.w, Math.min(q.h, .6)) / 2 * k]); }
    }
    for (const [sx, sy, sz, r] of c.soft) {
      const ax = sx - x, ay = sy - y, az = sz - z, t = ax * dx + ay * dy + az * dz;
      if (t < .05 || t - r > far) continue;
      if (Math.hypot(ax - dx * t, ay - dy * t, az - dz * t) < r + t * .24) far = Math.max(.2, t - r);
    }
    return far;
  }

  // ── Questions the game asks ──────────────────────────────────────────────────────────

  const locate = (x, z) => {
    const GX = Math.floor(x / CELL), GZ = Math.floor(z / CELL);
    const cx = Math.floor(GX / N), cz = Math.floor(GZ / N);
    found.c = chunk(cx, cz); found.i = at(GX - cx * N, GZ - cz * N);
    return found;
  };
  const found = { c: null, i: 0 };
  /** What moves in the maze (maze-live.js): { each(x, z, cb), top(x, z, y), list }. Only the game's own thread has any. */
  let movers = null;

  /** Height of the floor (not a deck) at a point; flights go up tread by tread. */
  function heightAt(x, z) {
    const { c, i } = locate(x, z);
    const d = c.dir[i];
    if (d < 0) { const { land } = c.rooms[c.room[i]]; return c.level[i] * U + (land && !c.pit[i] ? landAt(land, x, z) : 0); }
    const u = (x - c.ox) / CELL - i % N, v = (z - c.oz) / CELL - ((i / N) | 0);
    return tread(c, i, d === 0 ? u : d === 1 ? 1 - u : d === 2 ? v : 1 - v);
  }
  function ceilingAt(x, z) { const { c, i } = locate(x, z), { roof } = c.rooms[c.room[i]]; return roof ? roofAt(roof, x, z) : c.ceil[i]; }
  /** The surface under a body whose feet are at `y`: the deck if it is up there, else the floor. */
  function supportAt(x, z, y) {
    const { c, i } = locate(x, z), floor = c.deck[i] > -900 && y >= c.deck[i] * U - 0.45 ? c.deck[i] * U : heightAt(x, z);
    return movers ? Math.max(floor, movers.top(x, z, y)) : floor;
  }
  /** Calls cb once with every solid box in the 3 x 3 cells round (x, z). */
  let stamp = 0;
  function eachBox(x, z, cb) {
    const id = ++stamp, GX = Math.floor(x / CELL), GZ = Math.floor(z / CELL);
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      const cx = Math.floor((GX + a) / N), cz = Math.floor((GZ + b) / N), c = chunk(cx, cz);
      const n = at(GX + a - cx * N, GZ + b - cz * N);
      for (let part = 0; part < 2; part++) {
        const list = boxesIn(c, part ? n + 2 * N * N : n);
        for (let k = 0; k < list.length; k++) {
          const box = list[k];
          if (box._seen === id) continue;
          box._seen = id;
          cb(box);
        }
      }
    }
    movers?.each(x, z, cb);
  }

  /** How far up a ramp a point is, 0 to 1. */
  const rampT = (c, i, x, z) => { const u = (x - c.ox) / CELL - i % N, v = (z - c.oz) / CELL - ((i / N) | 0), d = c.dir[i]; return d === 0 ? u : d === 1 ? 1 - u : d === 2 ? v : 1 - v; };
  const hit = { t: 0, nx: 0, ny: 0, nz: 0, mesh: null };   // mesh: the moving thing it is, if it is one
  /**
   * First solid thing along a ray, within `far` metres: walls, floors, ceilings, stairs, decks and furniture. Walks the
   * cells the ray passes and tests only what stands in them. Returns `hit` (reused) or null.
   */
  function raycast(ox, oy, oz, dx, dy, dz, near, far) {
    let GX = Math.floor(ox / CELL), GZ = Math.floor(oz / CELL), t0 = 0;
    const sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
    const ix = 1 / (Math.abs(dx) > 1e-9 ? dx : 1e-9 * sx), iy = 1 / (Math.abs(dy) > 1e-9 ? dy : 1e-9), iz = 1 / (Math.abs(dz) > 1e-9 ? dz : 1e-9 * sz);
    let tx = ((dx > 0 ? GX + 1 : GX) * CELL - ox) * ix, tz = ((dz > 0 ? GZ + 1 : GZ) * CELL - oz) * iz;
    const stepX = CELL * Math.abs(ix), stepZ = CELL * Math.abs(iz);
    let best = far, axis = -1, who = null;
    const test = (list) => {
      for (let k = 0; k < list.length; k++) {
        const { min, max } = list[k];
        let a = (min.x - ox) * ix, b = (max.x - ox) * ix, ax = 0;
        if (a > b) { const q = a; a = b; b = q; }
        let c = (min.y - oy) * iy, d = (max.y - oy) * iy;
        if (c > d) { const q = c; c = d; d = q; }
        if (c > a) { a = c; ax = 1; }
        if (d < b) b = d;
        c = (min.z - oz) * iz; d = (max.z - oz) * iz;
        if (c > d) { const q = c; c = d; d = q; }
        if (c > a) { a = c; ax = 2; }
        if (d < b) b = d;
        if (a <= b && a >= near && a < best) { best = a; axis = ax; who = list[k]; }
      }
    };
    for (let guard = 0; guard < 200; guard++) {
      const cx = Math.floor(GX / N), cz = Math.floor(GZ / N);
      if (guard && !chunks.has(keyOf(cx, cz))) break;   // past what has been built there is nothing to hit
      const c = chunk(cx, cz), i = at(GX - cx * N, GZ - cz * N), t1 = Math.min(tx, tz);
      test(boxesIn(c, i));
      const { land, roof, forms } = c.rooms[c.room[i]], ramp = c.dir[i] >= 0 && c.steps[i] === 1;
      if (c.dir[i] >= 0 && !ramp) test(boxesIn(c, i + N * N));
      if (forms && c.tris) {
        // Its shapes' own faces.
        for (let k = c.triFrom[i]; k < c.triFrom[i + 1]; k++) {
          const q = c.triList[k] * 9, T = c.tris, ax = T[q], ay = T[q + 1], az = T[q + 2], e1x = T[q + 3] - ax, e1y = T[q + 4] - ay, e1z = T[q + 5] - az, e2x = T[q + 6] - ax, e2y = T[q + 7] - ay, e2z = T[q + 8] - az;
          const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz; if (Math.abs(det) < 1e-9) continue;
          const inv = 1 / det, sx0 = ox - ax, sy0 = oy - ay, sz0 = oz - az, u = (sx0 * px + sy0 * py + sz0 * pz) * inv; if (u < -1e-5 || u > 1.00001) continue;
          const qx = sy0 * e1z - sz0 * e1y, qy = sz0 * e1x - sx0 * e1z, qz = sx0 * e1y - sy0 * e1x, v = (dx * qx + dy * qy + dz * qz) * inv; if (v < -1e-5 || u + v > 1.00001) continue;
          const t = (e2x * qx + e2y * qy + e2z * qz) * inv;
          if (t >= near && t < best) { best = t; axis = 3; const nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x, l = (nx * dx + ny * dy + nz * dz > 0 ? -1 : 1) / Math.hypot(nx, ny, nz); hit.nx = nx * l; hit.ny = ny * l; hit.nz = nz * l; }
        }
      }
      // Ground and ceilings that are not flat: step along until the ray is on the other side, then close in on the place.
      for (const up of [0, 1]) {
        if (up ? !roof : !(land && !c.pit[i]) && !ramp) {
          if (Math.abs(dy) < 1e-7 || dy > 0 !== !!up) continue;
          const t = ((up ? c.ceil[i] : c.level[i] * U) - oy) * iy;
          if (t >= near && t >= t0 - 1e-6 && t <= t1 && t < best) { best = t; axis = 1; }
          continue;
        }
        const a = Math.max(t0, near), b = Math.min(t1, best); if (b <= a) continue;
        const y0 = oy + dy * a, y1 = oy + dy * b;
        if (up ? Math.max(y0, y1) < roof.lo - .01 : land ? Math.min(y0, y1) > c.level[i] * U + Math.abs(land.amp) * 1.4 + .01 : Math.min(y0, y1) > (c.level[i] + c.rise[i]) * U + .01) continue;
        const f = (t) => { const x = ox + dx * t, z = oz + dz * t; return up ? roofAt(roof, x, z) - oy - dy * t : oy + dy * t - (ramp ? tread(c, i, rampT(c, i, x, z)) : c.level[i] * U + landAt(land, x, z)); };
        const n = Math.max(2, Math.ceil((b - a) / .45)); let p = a, fp = f(a);
        if (fp < 0) { if (a > near + .02) { best = a; axis = 1; } continue; }
        for (let k = 1; k <= n; k++) {
          const q = a + (b - a) * k / n, fq = f(q);
          if (fq < 0) { let lo = p, hi = q; for (let m = 0; m < 9; m++) { const w = (lo + hi) / 2; if (f(w) < 0) hi = w; else lo = w; } best = lo; axis = 3; const x = ox + dx * lo, z = oz + dz * lo, e = .05, g = up ? (x, z) => roofAt(roof, x, z) : (x, z) => (ramp ? tread(c, i, rampT(c, i, x, z)) : landAt(land, x, z)), gx = (g(x + e, z) - g(x - e, z)) / (2 * e), gz = (g(x, z + e) - g(x, z - e)) / (2 * e), l = (up ? -1 : 1) / Math.hypot(gx, 1, gz); hit.nx = -gx * l; hit.ny = l; hit.nz = -gz * l; break; }
          p = q; fp = fq;
        }
      }
      if (best <= t1 || t1 >= far) break;
      t0 = t1;
      if (tx < tz) { GX += sx; tx += stepX; } else { GZ += sz; tz += stepZ; }
    }
    who = null;
    if (movers) for (const m of movers.list) {
      if (!m.rays) continue;
      const ax = m.x - ox, az = m.z - oz, flat = dx * dx + dz * dz, t = flat > 1e-9 ? Math.max(0, Math.min(best, (ax * dx + az * dz) / flat)) : 0;
      if ((ax - dx * t) ** 2 + (az - dz * t) ** 2 < m.round * m.round) test(m.rays);
    }
    hit.mesh = who?.mesh || null;
    if (axis < 0) return null;
    hit.t = best; if (axis === 3) return hit;
    hit.nx = axis === 0 ? -sx : 0; hit.ny = axis === 1 ? (dy > 0 ? -1 : 1) : 0; hit.nz = axis === 2 ? -sz : 0;
    return hit;
  }
  /** Is there anything solid between two points? */
  function blocked(ax, ay, az, bx, by, bz, slack = 0.06) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, len = Math.hypot(dx, dy, dz);
    if (len < 0.02) return false;
    return !!raycast(ax, ay, az, dx / len, dy / len, dz / len, Math.min(slack, len / 2), len - Math.min(slack, len / 2));
  }

  /** Can a body of `radius` stand with its feet at `y` here (nothing between knee and head height in the way)? */
  function standable(x, z, y, radius, knee = STEP, head = 1.75) {
    let ok = true;
    eachBox(x, z, (b) => {
      if (!ok || b.max.y <= y + knee || b.min.y >= y + head) return;
      const qx = Math.max(b.min.x, Math.min(x, b.max.x)) - x, qz = Math.max(b.min.z, Math.min(z, b.max.z)) - z;
      if (qx * qx + qz * qz < radius * radius) ok = false;
    });
    return ok;
  }

  // ── The zombies' way to the players ──────────────────────────────────────────────────

  /** For each floor node of a chunk and side: -1 no way, 0/1 walk to that layer, 2/3 drop to it. */
  function moves(c) {
    if (c.moves) return c.moves;
    const out = new Int8Array(N * N * 2 * 4).fill(-1), X = c.cx * N, Z = c.cz * N;
    for (let i = 0; i < N * N; i++) for (let layer = 0; layer < 2; layer++) {
      if (layer && !c.deckNav[i]) continue;
      for (let s = 0; s < 4; s++) {
        const [h, j] = cellAt(X + i % N + SIDES[s][0], Z + ((i / N) | 0) + SIDES[s][1]);
        const e = s === 0 ? h.west[j] : s === 1 ? c.west[i] : s === 2 ? h.north[j] : c.north[i];
        let best = -1;
        for (let l = 0; l < 2; l++) {
          if (l && !h.deckNav[j]) continue;
          const w = walkable(c, i, layer, h, j, l, s, e);
          if (w === 1) best = l; else if (w === 2 && best < 0) best = 2 + l;
        }
        out[(i + layer * N * N) * 4 + s] = best;
      }
    }
    // A moving walkway only takes them the way it goes, and whoever has been carried up by a block may step off it.
    for (const { live, cell } of c.props) if (live?.how === "rise" || live?.how === "fan") {
      for (let s = 0; s < 4; s++) { const j = c.next(cell, s); if (j >= 0 && c.level[j] === c.level[cell] && c.bar[j] !== 15) out[cell * 4 + s] = 0; }
    } else if (live?.how === "belt") {
      for (const i of live.cells) out[i * 4 + OPP[live.side]] = -1;
      const past = c.next(live.cells[live.cells.length - 1], live.side); if (past >= 0) out[past * 4 + OPP[live.side]] = -1;
    }
    return c.moves = out;
  }

  const FLOW = 5 * N;     // cells each way that the flow field covers
  const flowDist = new Uint16Array(FLOW * FLOW * 2), flowSide = new Int8Array(FLOW * FLOW * 2).fill(-1);
  const flowChunks = new Array(25), queue = new Int32Array(FLOW * FLOW * 2);
  let flowX = 0, flowZ = 0, flowKey = "", flowReady = false;

  const layerAt = (c, i, y) => (c.deckNav[i] && y >= c.deck[i] * U - 0.6 ? 1 : 0);

  /** Work out the way to the nearest of `goals` ({x, y: feet, z}) from everywhere round the first of them. */
  function updateFlow(goals) {
    let key = "";
    for (const p of goals) {
      const { c, i } = locate(p.x, p.z);
      key += c.cx + "," + c.cz + "," + i + "," + layerAt(c, i, p.y) + (c.bar[i] === 15 ? "," + Math.round(p.y) : "") + ";";
    }
    key += chunks.size;
    if (key === flowKey && flowReady) return;
    flowKey = key; flowReady = true;
    const cx0 = Math.floor(goals[0].x / CHUNK) - 2, cz0 = Math.floor(goals[0].z / CHUNK) - 2;
    flowX = cx0 * N; flowZ = cz0 * N;
    for (let b = 0; b < 5; b++) for (let a = 0; a < 5; a++) flowChunks[b * 5 + a] = settled(cx0 + a, cz0 + b) ? chunk(cx0 + a, cz0 + b) : null;
    flowDist.fill(65535); flowSide.fill(-1);
    const F2 = FLOW * FLOW;
    let head = 0, tail = 0;
    for (const p of goals) {
      const x = Math.floor(p.x / CELL) - flowX, z = Math.floor(p.z / CELL) - flowZ;
      if (x < 0 || z < 0 || x >= FLOW || z >= FLOW) continue;
      const { c, i } = locate(p.x, p.z), n = z * FLOW + x + layerAt(c, i, p.y) * F2;
      if (flowDist[n]) { flowDist[n] = 0; queue[tail++] = n; }
      // Somewhere no body walks (behind a screen, in the round of a wall): the cells beside it are near enough.
      if (c.bar[i] || c.den[i]) for (let s = 0; s < 4; s++) {
        const a = x + SIDES[s][0], b = z + SIDES[s][1]; if (a < 0 || b < 0 || a >= FLOW || b >= FLOW) continue;
        const h = flowChunks[((b / N) | 0) * 5 + ((a / N) | 0)], j = at(a % N, b % N), q = b * FLOW + a;
        if (h && h.bar[j] !== 15 && !h.den[j] && Math.abs(h.level[j] - c.level[i]) <= 1 && flowDist[q] > 1) { flowDist[q] = 1; flowSide[q] = OPP[s]; queue[tail++] = q; }
        // Up on something that has risen to a gallery: from there too.
        if (h && h.deckNav[j] && Math.abs(h.deck[j] * U - p.y) < 1.2 && flowDist[q + F2] > 1) { flowDist[q + F2] = 1; flowSide[q + F2] = OPP[s]; queue[tail++] = q + F2; }
      }
    }
    // Backwards from the goals: a neighbour is on the way if it can move to this cell.
    while (head < tail) {
      const n = queue[head++], layer = n >= F2 ? 1 : 0, m = n - layer * F2, x = m % FLOW, z = (m / FLOW) | 0;
      for (let s = 0; s < 4; s++) {
        const a = x + SIDES[s][0], b = z + SIDES[s][1];
        if (a < 0 || b < 0 || a >= FLOW || b >= FLOW) continue;
        const c = flowChunks[((b / N) | 0) * 5 + ((a / N) | 0)];
        if (!c) continue;
        const i = at(a % N, b % N), mv = c.moves || moves(c);
        for (let l = 0; l < 2; l++) {
          if (l && !c.deckNav[i]) continue;
          const to = mv[(i + l * N * N) * 4 + OPP[s]], q = b * FLOW + a + l * F2;
          if (to < 0 || (to & 1) !== layer || flowDist[q] !== 65535) continue;
          flowDist[q] = flowDist[n] + 1;
          flowSide[q] = OPP[s];
          queue[tail++] = q;
        }
      }
    }
  }

  /** Are this chunk and the eight round it generated? Its walls, walks and drawing all look across its borders. */
  function settled(cx, cz) {
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (!chunks.has(keyOf(cx + a, cz + b))) return false;
    return true;
  }
  /** Generate one missing chunk of the nine round (cx, cz); true when all of them are there. */
  function settle(cx, cz) {
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (!chunks.has(keyOf(cx + a, cz + b))) { chunk(cx + a, cz + b); return settled(cx, cz); }
    return true;
  }

  const way = { x: 0, z: 0, cells: 0 };
  /** Which way to walk from (x, feet y, z) to get closer to a player, as a unit vector; null if there is no known way. */
  function steer(x, y, z) {
    const GX = Math.floor(x / CELL), GZ = Math.floor(z / CELL), a = GX - flowX, b = GZ - flowZ;
    if (!flowReady || a < 0 || b < 0 || a >= FLOW || b >= FLOW) return null;
    const { c, i } = locate(x, z), n = b * FLOW + a + layerAt(c, i, y) * FLOW * FLOW, s = flowSide[n];
    if (s < 0) return null;
    // Aim for the opening, and once lined up with it, through it.
    const o = s === 0 ? edgeOf(0, GX + 1, GZ) : s === 1 ? edgeOf(0, GX, GZ) : s === 2 ? edgeOf(1, GX, GZ + 1) : edgeOf(1, GX, GZ);
    // Out in the open it keeps near the line through the middle of the cell, which furniture and columns stay off.
    const next = cellAt(GX + (s === 0 ? 1 : s === 1 ? -1 : 0), GZ + (s === 2 ? 1 : s === 3 ? -1 : 0)), crowded = c.busy[i] || next[0].busy[next[1]];
    const d = o.e.door, slim = d ? 0.46 : crowded ? 1.6 : 0.95, u0 = (d ? d.u0 : 0) + slim, u1 = (d ? d.u1 : CELL) - slim;
    const along = s < 2 ? z - GZ * CELL : x - GX * CELL, mid = (u0 + u1) / 2;
    const u = u0 < u1 ? Math.max(u0, Math.min(u1, along)) : mid;
    const line = s < 2 ? (GX + (s === 0 ? 1 : 0)) * CELL : (GZ + (s === 2 ? 1 : 0)) * CELL;
    const dir = s === 0 || s === 2 ? 1 : -1, gap = Math.abs((s < 2 ? x : z) - line), off = Math.abs(along - u);
    const past = (d && off > 0.12 && gap < 1.2) ? -0.62 : crowded && off > 0.35 && gap < 0.7 ? 0 : 0.7;
    let tx, tz;
    if (s < 2) { tx = line + dir * past - x; tz = off > 0.02 ? GZ * CELL + u - z : 0; } else { tz = line + dir * past - z; tx = off > 0.02 ? GX * CELL + u - x : 0; }
    const len = Math.hypot(tx, tz);
    if (len < 1e-3) return null;
    way.x = tx / len; way.z = tz / len; way.cells = flowDist[n];
    return way;
  }

  /** Rungs on a wall within reach of a body at (x, feet y, z): { nx, nz } points out of the wall. */
  function ladderAt(x, y, z) {
    const { c } = locate(x, z), list = c.ladders ||= c.props.filter((p) => p.kind === "rungs" && !p.flip);
    for (const p of list) {
      const nx = Math.sin(p.yaw), nz = Math.cos(p.yaw), dx = x - p.x, dz = z - p.z, out = dx * nx + dz * nz, side = dx * nz - dz * nx;
      if (out > 0 && out < 0.85 && Math.abs(side) < 0.5 && y > p.y - 0.3 && y < p.y + p.high - (p.over ? -.2 : 1.6)) { rung.nx = nx; rung.nz = nz; return rung; }
    }
    return null;
  }
  const rung = { nx: 0, nz: 0 };

  /** A clear standing place in chunk (cx, cz) that is lit and roomy, for a player to start in. */
  function startPlace(cx, cz) {
    const c = chunk(cx, cz), list = [];
    for (let i = 0; i < N * N; i++) {
      if (c.dir[i] >= 0 || c.deck[i] > -900 || c.pit[i] || c.den[i] || c.bar[i] === 15) continue;
      const x = c.ox + (i % N + 0.5) * CELL, z = c.oz + (((i / N) | 0) + 0.5) * CELL, y = c.level[i] * U;
      if (!standable(x, z, y, 0.6)) continue;
      const room = c.rooms[c.room[i]], mv = moves(c);
      let ways = 0, lit = 99;
      for (let s = 0; s < 4; s++) if (mv[i * 4 + s] >= 0) ways++;
      for (const l of c.lamps) if (c.room[l.i] === room.id) lit = Math.min(lit, Math.hypot(l.x - x, l.z - z));
      const mid = Math.hypot(x - c.ox - CHUNK / 2, z - c.oz - CHUNK / 2);
      list.push([ways * 3 - lit * 0.6 - mid * 0.12 + Math.min(12, room.cells.length) * 0.3, x, y, z]);
    }
    list.sort((a, b) => b[0] - a[0]);
    const [, x, y, z] = list[0] || [0, c.ox + CHUNK / 2, heightAt(c.ox + CHUNK / 2, c.oz + CHUNK / 2), c.oz + CHUNK / 2];
    return { x, y, z };
  }

  /**
   * What lamp light may pass, for the texture in maze-light-occlusion.js: 12 floats for cell (GX, GZ). The opening in
   * its west edge (lo, hi, u0, u1), the same for its north edge, then the height each edge is open above, and its deck.
   */
  function lightCell(GX, GZ, out, o) {
    const [h, j] = cellAt(GX, GZ);
    for (const axis of [0, 1]) {
      const k = o + axis * 4, q = edgeOf(axis, GX, GZ), { e } = q;
      const a = sill(q.g, q.i, q.side), b = sill(h, j, OPP[q.side]), ca = q.g.ceil[q.i], cb = h.ceil[j], under = Math.min(ca, cb);
      const d = e.door || e.cut, s0 = Math.max(a[0], b[0]), s1 = Math.max(a[1], b[1]), even = a[0] === b[0] && a[1] === b[1];
      out[k] = 1; out[k + 1] = 0; out[k + 2] = 0; out[k + 3] = CELL;
      out[o + 8 + axis] = e.wall && e.top < under ? e.top : FAR;
      if (e.wall && d) { out[k] = d.lo <= Math.min(a[0], a[1], b[0], b[1]) + 0.02 ? -FAR : d.lo; out[k + 1] = d.hi; out[k + 2] = d.u0; out[k + 3] = d.u1; }
      else if (!e.wall) {
        out[k] = even ? -FAR : s0; out[k + 1] = ca === cb ? FAR : under;
        if (!even && s0 !== s1) out[k + 2] = -(1000 + s1);   // beside a flight the bank follows the steps
      }
    }
    out[o + 10] = h.deck[j] > -900 ? h.deck[j] * U : FAR;
    out[o + 11] = codeOf(h, j);
  }

  return {
    CELL, N, CHUNK,
    /** Work out a chunk's boxes whenever something asks about them (tests), or only when `solids` is called (the game). */
    set eager(v) { eager = v; },
    get seed() { return seed; },
    /** Start another maze. `known`: { level, seen } from maze-journal.js; both threads must be given the same. */
    setSeed(s, known) { seed = s >>> 0; lore = known || { level: 0, seen: {} }; palette = null; said.clear(); shifts.clear(); realms.clear(); themes.clear(); tunnels.clear(); lights.clear(); starts.clear(); chunks.clear(); borders.clear(); regions.clear(); lastKey = NaN; lastChunk = null; flowReady = false; flowKey = ""; },
    chunk, has: (cx, cz) => chunks.has(keyOf(cx, cz)), solids, moves, pack, adopt, replace, setShifts, holes, changeable,
    shiftsOf: (cx, cz) => shifts.get(keyOf(cx, cz)) || [],
    /** Forget chunks nobody is near (they come back the same). */
    trim(cx, cz, keep, also = null) {
      for (const [key, c] of chunks) if (Math.max(Math.abs(c.cx - cx), Math.abs(c.cz - cz)) > keep && !(also && Math.abs(c.cx - also[0]) <= 1 && Math.abs(c.cz - also[1]) <= 1)) chunks.delete(key);
      if (borders.size > 600) borders.clear();
      lastKey = NaN; lastChunk = null;
    },
    heightAt, ceilingAt, supportAt, eachBox, raycast, softAt, blocked, standable, updateFlow, steer, startPlace, lightCell, ladderAt,
    cellAt, edgeOf, piecesOf, settle, settled, cornerSpans, shapeColumns, sill, tread, propBoxes,
    /** The room at a point: { type, tall, cells }. */
    roomAt(x, z) { const { c, i } = locate(x, z); return c.rooms[c.room[i]]; },
    /** The surfaces at a point: its square's own (`looks`, in the big places) or its room's. */
    lookAt(x, z) { const { c, i } = locate(x, z); return c.looks?.[i] || c.rooms[c.room[i]].look || null; },
    flowChanged() { flowReady = false; },
    codeOf, SENSORS, setMovers(m) { movers = m; },
    decide, settleThemes, themeKey: (mx, mz) => areaAt(mx / CHUNK, mz / CHUNK).key,
    /** Every word there has been on the pieces, as [key, 1 the old theme | 0]. */
    themeWord: () => [...said],
    walkable, fails, regionAt, realmAt, themeAt, lightAt, waysOf, tunnelAt, tunnelShape, hop, deckFrame,
  };
}
