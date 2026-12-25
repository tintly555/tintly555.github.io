/**
 * Furniture for the maze's empty public places (maze-places.js): swimming baths, airports, hospitals, play centres,
 * supermarkets, ball parks, the queue for a ride. Written like maze-props.js, which takes these in with its own.
 *
 * Some pieces have black openings (`mouthsOf`). What is seen in one is drawn into the wall by the shader (`hole` in
 * maze-skins.js); the piece is only its frame. They belong where nobody can get to them.
 */
const G = { ghost: true }, Q = Math.PI / 2;
const STEEL = 0x8a9296, DARK = 0x1d1f21, WHITE = 0xd2cfc4, CREAM = 0xc4bba2, RUBBER = 0x17181a;
/** The colours children's things come in: red, blue, yellow, green, orange, pink, teal, white. */
export const BRIGHT = [0xb8362c, 0x2f6fa8, 0xd9a92c, 0x3f8f55, 0xcf6a2a, 0xc86a90, 0x3f9a98, 0xd8d4c6];
const hue = (v) => BRIGHT[((v % 8) + 8) % 8];
/** A bar from one point to another. */
function bar(cyl, a, b, w, c, o) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz);
  cyl((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, w, l, w, c, { rx: Math.acos(Math.max(-1, Math.min(1, dy / l))), ry: Math.atan2(dx, dz), ...o });
}

const paths = new Map();
/**
 * The line of a tube slide from the wall at z = 0: points a metre apart, [x, y, z], and the way it looks at its end.
 * Bit 0 of `v` is the way it turns, bits 1 and 2 its shape.
 */
function slide(v, high) {
  const key = (v & 7) + "|" + high; let p = paths.get(key); if (p) return p;
  const w = v & 1 ? 1 : -1, R = 3.4, q = Q * R, runs = [[[3, 0], [q, w], [4, 0], [q, -w], [3.4, 0]], [[5.2, 0], [q * 3, w], [4.2, 0]], [[5.2, 0], [q * 5, w], [3.4, 0]], [[3, 0], [q * 2, w], [5, 0], [q * 2, -w], [3.4, 0]]][v >> 1 & 3];
  const L = runs.reduce((s, r) => s + r[0], 0), n = Math.round(L / 1.05), step = L / n, pts = []; let x = 0, z = 0, a = 0;
  for (let k = 0; k <= n; k++) {
    const s = k * step, u = Math.max(0, Math.min(1, (s - 1.4) / (L - 4.4)));
    pts.push([x, high + (1.18 - high) * (u * .82 + u * u * (3 - 2 * u) * .18), z]);
    for (let j = 0; j < 8; j++) { const t = s + (j + .5) * step / 8; let e = 0, turn = 0; for (const [l, d] of runs) { e += l; if (t < e) { turn = d; break; } } a += turn / R * step / 8; x += Math.sin(a) * step / 8; z += Math.cos(a) * step / 8; }
  }
  a = Math.atan2(pts[n][0] - pts[n - 1][0], pts[n][2] - pts[n - 1][2]);
  paths.set(key, p = { pts, yaw: a }); return p;
}

/** What the inside of an opening is made of. */
const LINED = [0x4f8f8c, 0x6e726c, 0x8a3a32, 0x35607e, 0x9a7a30, 0x55584e, 0x7a7a74, 0x3c5a4a];
const NONE = [];
/** The black openings of a piece, in its own space: middle, which way it looks, width and height. */
export function mouthsOf(p) {
  const v = p.v || 0;
  if (p.kind === "mouth") { const k = v & 3; return [{ x: 0, y: 0, z: k === 1 ? .352 : .014, yaw: 0, w: p.len || 1.6, h: (k === 1 ? p.len : p.high) || 1.6, round: k === 1, c: LINED[v >> 2 & 7] }]; }
  if (p.kind === "tubeslide") { const { pts, yaw } = slide(v, p.high), e = pts[pts.length - 1]; return [{ x: e[0] + Math.sin(yaw) * .1, y: e[1], z: e[2] + Math.cos(yaw) * .1, yaw, w: 1.17, h: 1.17, round: true, c: hue(v >> 3) }]; }
  if (p.kind === "playtower") return [[0, 1.9, 1.602, 0], [1.602, 3.1, 0, Q], [-1.602, 1.9, .5, -Q], [0, 3.1, -1.602, Math.PI]].map(([x, y, z, yaw], k) => ({ x, y, z, yaw, w: .84, h: .84, round: true, c: hue(v + k) }));
  if (p.kind === "tunnel") return [{ x: 0, y: 1.75, z: .4, yaw: 0, w: 3.1, h: 3.1, round: false, c: 0x4a4038 }];
  return NONE;
}

export const THINGS = {
  // ── Openings ──
  /** On the wall, its middle at the origin: `len` wide, `high` high. v & 3: tiled, tube, barred, padded. */
  mouth(box, cyl, ball, quad, v, len, high) {
    const k = v & 3, w = len || 1.6, h = high || 1.6, c = [0xb4c8c2, hue(v >> 2), 0x3c4144, hue(v >> 2)][k];
    if (k === 1) {   // the end of a tube standing out of the wall
      cyl(0, 0, .03, w + .5, .06, w + .5, c, { rx: Q, ghost: true });
      for (let n = 0; n < 16; n++) { const a = (n + .5) / 16 * Math.PI * 2, r = w / 2 + .045; box(Math.cos(a) * r, Math.sin(a) * r, .18, .09, r * .41, .36, c, { rz: a }); }
      return;
    }
    const t = k === 3 ? .26 : k === 2 ? .09 : .2, d = k === 3 ? .16 : .05;
    for (const a of [-1, 1]) { box(a * (w / 2 + t / 2), 0, d / 2, t, h + t * 2, d, c); box(0, a * (h / 2 + t / 2), d / 2, w, t, d, c); }
    if (k === 0) for (const a of [-1, 1]) { for (let n = 1; n < Math.round(h / .2); n++) box(a * (w / 2 + t / 2), -h / 2 + n * .2, d + .001, t, .012, .004, 0x5c6a66, G); for (let n = 1; n < Math.round(w / .2); n++) box(-w / 2 + n * .2, a * (h / 2 + t / 2), d + .001, .012, t, .004, 0x5c6a66, G); }
    if (k === 2) { const n = Math.max(3, Math.round(w / .16)); for (let q = 1; q < n; q++) if (q !== (n >> 1) + (v >> 3 & 1) && q !== (n >> 1) + 1 + (v >> 3 & 1)) cyl(-w / 2 + q / n * w, 0, .06, .024, h, .024, c); cyl(w * .1, -h * .28, .1, .024, h * .5, .024, c, { rz: .5, ghost: true }); }
  },
  /** A closed tube slide from a hole in the wall (back at z = 0) down to its end. `high`: middle of the tube up there, `len`: how far its legs go on below. */
  tubeslide(box, cyl, ball, quad, v, len, high) {
    const { pts, yaw } = slide(v, high), n = pts.length - 1, c = hue(v >> 3), e = hue((v >> 3) + 1 + (v >> 6));
    cyl(0, high, .04, 1.86, .08, 1.86, e, { rx: Q });
    for (let k = 0; k < n; k++) { const a = pts[k], b = pts[k + 1]; bar(cyl, a, b, 1.24, (k >> 2) % 3 === 2 ? e : c, { grow: 1 }); if (k && k % 2 === 0) { const m = [a[0] - (b[0] - a[0]) * .06, a[1] - (b[1] - a[1]) * .06, a[2] - (b[2] - a[2]) * .06], q = [a[0] + (b[0] - a[0]) * .06, a[1] + (b[1] - a[1]) * .06, a[2] + (b[2] - a[2]) * .06]; bar(cyl, m, q, 1.36, e, G); } }
    // Legs, where no lower turn of the slide is in their way.
    for (let k = 3; k < n; k += 4) { const [x, y, z] = pts[k]; if (y < 1.6 || pts.some((q, m) => m > k + 2 && Math.hypot(q[0] - x, q[2] - z) < .85)) continue; const h = y - .58 + len; cyl(x, h / 2 - len, z, .15, h, .15, STEEL); box(x, y - .6, z, .5, .07, .5, STEEL, G); cyl(x, -len + .02, z, .42, .04, .42, STEEL, G); }
    const [x, y, z] = pts[n]; cyl(x, y, z, 1.4, .16, 1.4, e, { rx: Q, ry: yaw }); for (const a of [-1, 1]) cyl(x + Math.cos(yaw) * a * .5, (y - .4 - len) / 2, z - Math.sin(yaw) * a * .5, .09, y - .4 + len, .09, STEEL);
  },

  // ── Baths ──
  hump(box, cyl, ball, quad, v) { const c = hue(v), w = 1.9 + (v % 3) * .5; ball(0, -.1, 0, w, w * 1.15, w, c); for (const k of [.3, .62]) cyl(0, -.1 + w * .575 * k, 0, w * Math.sqrt(1 - k * k) + .02, .07, w * Math.sqrt(1 - k * k) + .02, WHITE, G); },
  lane(box, cyl, ball, quad, v, len) { const n = Math.round(len / .3); cyl(0, 0, 0, .02, len, .02, WHITE, { rz: Q, ghost: true }); for (let k = 0; k < n; k++) cyl(-len / 2 + (k + .5) * len / n, 0, 0, .13, .11, .13, k % 8 < 4 ? hue(v) : WHITE, { rz: Q, ghost: true }); },
  poolrail(box, cyl) { for (const a of [-1, 1]) { cyl(a * .3, .42, .32, .045, .84, .045, STEEL); cyl(a * .3, .86, -.06, .045, .8, .045, STEEL, { rx: Q }); cyl(a * .3, .1, -.44, .045, 1.5, .045, STEEL); } for (const y of [-.15, -.45]) box(0, y, -.44, .56, .03, .12, STEEL); },
  guard(box, cyl, ball, quad, v) {   // where the lifeguard sat
    const c = [0xd8d4c6, 0xb8362c][v & 1]; for (const a of [-1, 1]) for (const b of [-1, 1]) bar(cyl, [a * .55, 0, b * .6], [a * .3, 1.9, b * .28], .07, c);
    for (const y of [.35, .75, 1.15, 1.55]) box(0, y, .6 - y * .168, 1.06 - y * .25, .05, .12, c); box(0, 1.93, 0, .74, .06, .66, c); box(0, 2.35, -.29, .74, .74, .05, 0xb8362c); for (const a of [-1, 1]) box(a * .36, 2.14, 0, .05, .05, .6, c);
    box(0, 1.2, .52, .5, .2, .02, 0xb8362c, G); ball(.36, 1.72, .36, .3, .3, .09, 0xcf6a2a, G);
  },
  swimring(box, cyl, ball, quad, v) { const c = hue(v); for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2; cyl(Math.cos(a) * .42, .06, Math.sin(a) * .42, .21, .22, .21, k % 4 < 2 ? c : WHITE, { rx: Q, ry: -a, ghost: true }); } box(0, .06, 0, .9, .18, .9, 0, { hide: true }); },

  // ── Airport ──
  gateseats(box, cyl, ball, quad, v, len) {
    const n = Math.max(2, Math.round((len || 3.1) / .62)), L = n * .62, c = [0x23262a, 0x2c4a63, 0x6a3a32, 0x4a4a42][v % 4];
    box(0, .36, -.02, L, .07, .09, STEEL); for (const a of [-1, 1]) { box(a * (L / 2 - .4), .18, -.02, .07, .34, .07, STEEL); box(a * (L / 2 - .4), .02, 0, .08, .04, .62, STEEL); }
    for (let k = 0; k < n; k++) { const x = (k + .5) * .62 - L / 2, gone = (v * 7 + k * 5) % 13 === 0; if (!gone) { box(x, .44, .04, .54, .06, .5, c); box(x, .74, -.24, .54, .52, .06, c, { rx: -.16 }); } } for (let k = 0; k <= n; k++) { box(k * .62 - L / 2, .62, .02, .045, .035, .42, STEEL); box(k * .62 - L / 2, .5, -.02, .03, .26, .05, STEEL, G); }
  },
  /** Hung from the ceiling by two rods of `len`; its middle at the origin. */
  depboard(box, cyl, ball, quad, v, len) { box(0, 0, 0, 3.5, 1.62, .2, 0x14171a); for (const [z, ry] of [[.102, 0], [-.102, Math.PI]]) quad(0, 0, z, 3.3, 1.44, "flights", { glow: .5, ry }); for (const a of [-1, 1]) cyl(a * 1.3, .8 + len / 2, 0, .035, len, .035, STEEL, G); },
  gatesign(box, cyl, ball, quad, v, len) { box(0, 0, 0, 1.5, .52, .14, 0x1b1d1f); for (const [z, ry] of [[.072, 0], [-.072, Math.PI]]) quad(0, 0, z, 1.42, .45, "gate" + (v % 3), { glow: .62, ry }); for (const a of [-1, 1]) cyl(a * .55, .26 + len / 2, 0, .025, len, .025, STEEL, G); },
  checkin(box, cyl, ball, quad, v) {
    const c = [0x35536a, 0x6a3a32, 0x47504a][v % 3]; box(-.35, .52, 0, 1.2, 1.04, .62, c); box(-.35, 1.07, .06, 1.3, .05, .78, WHITE); box(.72, .16, -.1, .8, .32, 1.3, STEEL); box(.72, .335, -.1, .7, .03, 1.24, RUBBER);
    box(-.5, 1.3, -.1, .42, .34, .05, DARK); quad(-.5, 1.3, -.126, .38, .3, "off", { ry: Math.PI }); box(-.5, 1.12, -.1, .06, .08, .06, DARK, G); box(-.35, .6, .312, 1.0, .5, .01, WHITE, G); box(-.35, .6, .32, .7, .07, .01, c, G);
  },
  /** A baggage belt, along x. */
  baggage(box, cyl, ball, quad, v, len) {
    const L = len || 7; box(0, .2, 0, L, .4, 2.1, 0x5c6468); box(0, .46, 0, L - 1.7, .5, .42, 0x9aa09c); for (const a of [-1, 1]) cyl(a * (L / 2 - .5), .2, 0, 2.3, .398, 2.3, 0x4a5154, G);
    const n = Math.round((L - 1.6) / .42); for (let k = 0; k < n; k++) for (const a of [-1, 1]) box(-(L - 1.6) / 2 + (k + .5) * (L - 1.6) / n, .413, a * .64, .385, .024, .76, (k * 7 + v) % 9 ? RUBBER : 0x26282a, G);
    for (let k = 0; k < 2 + v % 3; k++) { const x = -L * .3 + k * L * .21, a = k & 1 ? 1 : -1; box(x, .62, a * .62, .66, .38, .44, [0x3a2c28, 0x2c4a63, 0x6a2a2a, 0x47504a][(v + k) % 4]); box(x, .83, a * .62, .2, .04, .05, DARK, G); }
  },
  suitcase(box, cyl, ball, quad, v) { const c = [0x3a2c28, 0x2c4a63, 0x6a2a2a, 0x47504a, 0x8a7a3a][v % 5]; box(0, .38, 0, .44, .62, .26, c); for (const x of [-.12, 0, .12]) box(x, .38, .132, .02, .56, .006, DARK, G); for (const a of [-1, 1]) { cyl(a * .17, .035, .06, .07, .03, .07, DARK, { rz: Q, ghost: true }); cyl(a * .09, .84, -.09, .014, .34, .014, STEEL, G); } box(0, 1.01, -.09, .22, .025, .03, DARK, G); },
  /** Two posts and the belt between them, along x. */
  barrier(box, cyl, ball, quad, v, len) { const L = len || 1.7; for (const a of [-1, 1]) { cyl(a * L / 2, .5, 0, .06, .96, .06, STEEL); cyl(a * L / 2, .02, 0, .34, .04, .34, STEEL); } box(0, .89, 0, L, .05, .006, [0x23262a, 0x8a2a24, 0x2f6fa8][v % 3], G); },
  trolley(box, cyl, ball, quad, v) {   // v & 1: a supermarket's; otherwise an airport's
    const c = STEEL; for (const a of [-1, 1]) for (const b of [-1, 1]) cyl(a * .22, .06, b * .36, .12, .035, .12, DARK, { rz: Q, ghost: true });
    if (v & 1) { box(0, .19, 0, .5, .03, .82, c); for (const a of [-1, 1]) { for (const y of [.5, .66, .82, .97]) box(a * .27, y, .02, .014, .014, .84, c, G); for (let k = 0; k < 6; k++) box(a * .27, .73, -.38 + k * .16, .012, .5, .012, c, G); } for (const z of [-.4, .44]) for (const y of [.5, .7, .97]) box(0, y, z, .54, .014, .014, c, G); for (let k = 0; k < 5; k++) box(0, .49, -.32 + k * .17, .52, .012, .012, c, G); box(0, .6, .02, .54, .8, .84, 0, { hide: true }); box(0, 1.02, -.5, .54, .04, .04, hue(v >> 1)); }
    else { box(0, .17, .05, .56, .04, .95, c); box(0, .32, .5, .5, .3, .03, c); for (const a of [-1, 1]) bar(cyl, [a * .26, .17, -.42], [a * .24, 1.02, -.56], .035, c); box(0, 1.03, -.56, .56, .05, .05, DARK); box(0, .7, -.5, .44, .3, .03, 0x2f6fa8, { rx: -.16 }); }
  },

  // ── Hospital ──
  hbed(box, cyl, ball, quad, v) {
    const c = 0x9aa4a6, sheet = [0xc4c8c0, 0x9fb4b8, 0xb8b09a][v % 3]; for (const a of [-1, 1]) for (const b of [-1, 1]) { cyl(a * .36, .06, b * .84, .11, .05, .11, DARK, { rz: Q, ghost: true }); box(a * .36, .24, b * .84, .05, .34, .05, c); }
    box(0, .42, 0, .88, .07, 1.96, c); box(0, .54, .02, .84, .17, 1.86, sheet); box(0, .66, -.68, .56, .11, .34, 0xd6d6ce); box(0, .635, .34, .87, .04, 1.16, [0x8fa9ae, 0xa89f88, 0x7f9a92][v % 3], G); for (const b of [-1, 1]) { box(0, .82, b * .98, .9, .42, .035, 0xb8b4a4); box(0, 1.05, b * .98, .9, .04, .05, c); }
    if (v % 4 !== 3) for (const a of [-1, 1]) if (a > 0 || v % 4 !== 1) { for (const y of [.72, .92]) box(a * .46, y, -.3, .025, .03, .84, c); for (const z of [-.68, -.3, .08]) box(a * .46, .74, z, .02, .38, .025, c, G); }
    box(.3, .86, 1.004, .2, .26, .012, WHITE, G);
  },
  drip(box, cyl) { for (let k = 0; k < 5; k++) { const a = k / 5 * 6.283; bar(cyl, [0, .1, 0], [Math.cos(a) * .28, .05, Math.sin(a) * .28], .03, STEEL, G); } cyl(0, .95, 0, .025, 1.8, .025, STEEL); box(0, 1.84, 0, .36, .02, .02, STEEL, G); box(.15, 1.65, 0, .13, .24, .05, 0xb8c4bc, G); cyl(.15, 1.1, .02, .008, .86, .008, 0xb8c4bc, G); box(0, .04, 0, .3, .08, .3, 0, { hide: true }); },
  wheelchair(box, cyl, ball, quad, v) {
    const c = [0x23303a, 0x3a2c28][v & 1]; for (const a of [-1, 1]) { cyl(a * .3, .3, -.12, .6, .03, .6, RUBBER, { rz: Q }); cyl(a * .3, .3, -.12, .52, .034, .52, 0x6a7072, { rz: Q, ghost: true }); cyl(a * .25, .08, .36, .15, .03, .15, RUBBER, { rz: Q, ghost: true }); box(a * .25, .68, .02, .05, .04, .4, DARK); box(a * .25, .78, -.24, .03, .5, .03, STEEL); cyl(a * .25, 1.0, -.32, .03, .14, .03, DARK, { rx: Q, ghost: true }); box(a * .13, .12, .46, .16, .02, .18, STEEL); }
    box(0, .5, .02, .46, .05, .44, c); box(0, .78, -.22, .46, .5, .035, c, { rx: -.1 });
  },
  /** Hung from the ceiling: which way to go. */
  wardsign(box, cyl, ball, quad, v, len) { box(0, 0, 0, 1.9, .4, .1, 0x274e58); for (const [z, ry] of [[.052, 0], [-.052, Math.PI]]) quad(0, 0, z, 1.84, .35, "ward" + (v % 3), { glow: .3, ry }); for (const a of [-1, 1]) cyl(a * .75, .2 + len / 2, 0, .02, len, .02, STEEL, G); },
  screenrail(box, cyl, ball, quad, v, len) {   // curtains on a rail, on wheels
    const c = [0x9fb8b0, 0xb8a98a, 0x8fa4b4][v % 3], L = len || 1.8; for (const a of [-1, 1]) { cyl(a * L / 2, .93, 0, .035, 1.76, .035, STEEL); box(a * L / 2, .05, 0, .05, .04, .5, STEEL); } cyl(0, 1.8, 0, .03, L, .03, STEEL, { rz: Q });
    const n = Math.round(L / .17); for (let k = 0; k < n; k++) box(-L / 2 + (k + .5) * L / n, 1.02, (k & 1 ? .02 : -.02), L / n + .012, 1.5, .02, c, { ry: k & 1 ? .3 : -.3, ghost: true }); box(0, 1.02, 0, L, 1.5, .06, 0, { hide: true });
  },

  // ── Play ──
  foam(box, cyl, ball, quad, v, len, high, tri) {
    const c = hue(v), e = hue(v + 3), k = v % 6;
    if (k === 0) { box(0, .36, 0, .72, .72, .72, c); for (const a of [-1, 1]) { box(a * .363, .36, 0, .006, .4, .4, e, G); box(0, .36, a * .363, .4, .4, .006, e, G); } }
    else if (k === 1) { tri(0, .34, 0, .8, .68, 1.3, c); box(0, .14, 0, .8, .28, 1.2, 0, { hide: true }); box(0, .46, 0, .8, .4, .5, 0, { hide: true }); }
    else if (k === 2) { cyl(0, .3, 0, .6, 1.3, .6, c, { rz: Q }); for (const a of [-1, 1]) cyl(a * .652, .3, 0, .34, .008, .34, e, { rz: Q, ghost: true }); }
    else if (k === 3) { for (const a of [-1, 1]) box(a * .62, .62, 0, .36, 1.24, .5, c); box(0, 1.42, 0, 1.6, .36, .5, e); }
    else if (k === 4) for (let n = 0; n < 3; n++) box(0, .13 + n * .13, -n * .16, .8, .26 + n * .26, .96 - n * .32, n & 1 ? e : c);
    else { box(0, .2, 0, 1.5, .4, .42, c); box(0, .2, 0, .42, .401, 1.1, e); }
  },
  /** A post wrapped in padding. */
  padpost(box, cyl, ball, quad, v, len, high) { const h = Math.min(high, 1.9); cyl(0, high / 2, 0, .34, high, .34, CREAM); for (let k = 0; k < 3; k++) cyl(0, h * (k + .5) / 3, 0, .62, h / 3 - .02, .62, hue(v + k * 2)); },
  /** A closed play tower: panels all round, with round holes that somebody small could look out of. */
  playtower(box, cyl, ball, quad, v) {
    const c = hue(v), e = hue(v + 1), d = hue(v + 2); for (const a of [-1, 1]) for (const b of [-1, 1]) cyl(a * 1.6, 2.1, b * 1.6, .24, 4.2, .24, d);
    for (let k = 0; k < 3; k++) for (const s of [-1, 1]) { const y = .66 + k * 1.24, q = k & 1 ? e : c; box(0, y, s * 1.55, 3, 1.2, .09, q); box(s * 1.55, y, 0, .09, 1.2, 3, k & 1 ? c : e); }
    for (const y of [.05, 1.28, 2.52, 3.76]) for (const s of [-1, 1]) { box(0, y, s * 1.56, 3.02, .07, .12, WHITE, G); box(s * 1.56, y, 0, .12, .07, 3.02, WHITE, G); }
    for (const m of mouthsOf({ kind: "playtower", v })) for (let n = 0; n < 12; n++) { const a = (n + .5) / 12 * 6.283, r = .47, u = Math.cos(a) * r, w = Math.sin(a) * r; box(m.x + Math.cos(m.yaw) * u, m.y + w, m.z - Math.sin(m.yaw) * u, Math.abs(Math.cos(m.yaw)) > .5 ? .13 : .05, .13, Math.abs(Math.cos(m.yaw)) > .5 ? .05 : .13, d, G); }
    box(0, 4.2, 0, 3.5, .12, 3.5, d); cyl(0, 4.8, 0, 3.4, 1.1, 3.4, c, { taper: .05 }); ball(0, 5.4, 0, .3, .3, .3, d);
  },
  /** An inflated arch, along x: walk through under it. */
  inflatable(box, cyl, ball, quad, v) {
    const c = hue(v), e = hue(v + 2), n = 13; for (let k = 0; k < n; k++) { const a = (k + .5) / n * Math.PI, b = [k, k + 1].map((q) => { const t = q / n * Math.PI; return [Math.cos(t) * 2.3, Math.sin(t) * 3.1, 0]; }); void a; bar(cyl, b[0], b[1], .82, k & 1 ? c : e, {}); }
    for (const a of [-1, 1]) cyl(a * 2.3, .12, 0, 1.15, .24, 1.15, 0x23262a); box(2.3, .3, .85, .4, .5, .4, 0x3a4246); cyl(2.3, .3, 1.07, .26, .05, .26, DARK, { rx: Q, ghost: true });
  },
  ballheap(box, cyl, ball, quad, v) { for (let k = 0; k < 11; k++) { const a = k * 2.4 + v, r = .12 + k * .075; ball(Math.cos(a) * r, .043, Math.sin(a) * r, .085, .085, .085, BRIGHT[(k * 5 + v) % 7], G); } },
  /** A child's drawing, pinned to the wall. */
  drawing(box, cyl, ball, quad, v) { box(0, 0, .004, .44, .32, .006, 0xcfcab8, G); quad(0, 0, .0085, .42, .3, "kid" + (v % 4)); for (const a of [-1, 1]) cyl(a * .19, .14, .012, .02, .01, .02, hue(v + a), { rx: Q, ghost: true }); },

  // ── Shops ──
  gondola(box, cyl, ball, quad, v, len) {
    const L = len || 3.3, c = [0xcfcabb, 0xb8b4a6, 0xa9b0a4][v % 3]; box(0, .08, 0, L, .16, .96, c); box(0, .86, 0, L, 1.48, .06, c); for (const a of [-1, 1]) box(a * (L / 2 - .02), .86, 0, .04, 1.5, .5, c);
    for (const y of [.55, .95, 1.35]) for (const a of [-1, 1]) { box(0, y, a * .24, L - .1, .03, .42, c); box(0, y, a * .455, L - .1, .045, .01, (v >> 2) % 3 ? 0x9a3a2c : 0xc9a236, G); }
    for (let k = 0; k < (v * 5) % 4; k++) { const x = ((v * 37 + k * 53) % 100 / 100 - .5) * (L - .6); box(x, [.55, .95, 1.35, .16][(k + v) % 4] + .12, (k & 1 ? 1 : -1) * .26, .2, .22, .16, hue(v + k * 3), G); }
  },
  checkout(box, cyl, ball, quad, v) { box(0, .43, 0, 2.5, .86, .7, 0xb8b4a6); box(-.3, .87, .02, 1.7, .03, .5, RUBBER); for (const z of [-.33, .33]) box(0, .89, z, 2.5, .05, .05, STEEL); box(.95, 1.08, -.05, .42, .34, .36, 0x2c3034); cyl(1.15, 1.55, -.3, .05, 1.3, .05, STEEL); box(1.15, 2.3, -.3, .34, .34, .16, 0xc9c5b4); quad(1.15, 2.3, -.218, .3, .3, "hop" + (v % 8), v % 5 ? {} : { glow: .5 }); box(0, .43, .352, 2.4, .1, .006, 0x9a3a2c, G); },
  freezer(box, cyl, ball, quad, v) { box(0, .42, 0, 2.2, .84, .96, 0xc9ccc4); box(0, .8, 0, 2.04, .1, .8, 0x0d1012, G); box(0, .862, 0, 2.06, .012, .82, 0x5c7076, G); for (const a of [-1, 0, 1]) box(a * 1.04, .87, 0, .05, .04, .94, STEEL, G); for (const a of [-1, 1]) box(0, .87, a * .45, 2.2, .06, .06, 0x9a3a2c); },
  kiosk(box, cyl, ball, quad, v) {
    const c = hue(v), n = 10; box(0, .55, 0, 2.3, 1.1, 1.7, 0xb0a68c); box(0, 1.12, 0, 2.5, .07, 1.9, 0x5a4a38); for (const a of [-1, 1]) for (const b of [-1, 1]) box(a * 1.05, 1.8, b * .75, .08, 1.36, .08, 0x5a4a38); for (let k = 0; k < 7; k++) for (const a of [-1, 1]) box(0, 1.24 + k * .17, a * .76, 2.04, .15, .03, k & 1 ? 0x6a6e6c : 0x5f6361, G); box(0, 1.8, 0, 2.06, 1.3, 1.5, 0, { hide: true });
    for (let k = 0; k < n; k++) box(-1.35 + (k + .5) * .27, 2.55, 0, .27, .12, 2.3, k & 1 ? WHITE : c); for (let k = 0; k < n; k++) for (const a of [-1, 1]) box(-1.35 + (k + .5) * .27, 2.41, a * 1.14, .26, .2, .02, k & 1 ? WHITE : c, G);
  },
  planter(box, cyl, ball, quad, v) { const w = 1.5 + (v % 3) * .3; cyl(0, .28, 0, w, .56, w, 0x8a8474, { taper: 1.08 }); cyl(0, .555, 0, w * .96, .02, w * .96, 0x241d16, G); for (let k = 0; k < 12; k++) { const a = k * 2.4 + v, h = .7 + (k * 37 % 5) * .16, t = .12 + (k % 4) * .14; box(Math.sin(a) * h * .5 * Math.sin(t) + Math.sin(a) * .2, .56 + h * .5 * Math.cos(t), Math.cos(a) * h * .5 * Math.sin(t) + Math.cos(a) * .2, .1, h, .008, v % 4 === 1 ? 0x5a4a2c : 0x33502f, { rx: t, ry: a, ghost: true }); } },
  aisle(box, cyl, ball, quad, v, len) { box(0, 0, 0, .8, .8, .07, [0x9a3a2c, 0x2c4a63][v & 1]); for (const [z, ry] of [[.037, 0], [-.037, Math.PI]]) quad(0, 0, z, .6, .6, "hop" + (v % 8), { ry }); for (const a of [-1, 1]) cyl(a * .3, .4 + len / 2, 0, .02, len, .02, STEEL, G); },
  wetsign(box, cyl, ball, quad) { for (const a of [-1, 1]) { box(0, .31, a * .13, .3, .62, .02, 0xc9a22c, { rx: -a * .2 }); quad(0, .33, a * .142, .24, .46, "wet", { rx: -a * .2, ry: a < 0 ? Math.PI : 0 }); } },
  bucket(box, cyl) { cyl(0, .2, 0, .36, .34, .36, 0xb8932c, { taper: 1.15 }); box(0, .44, -.12, .3, .16, .16, 0x8a6e22); bar(cyl, [.05, .25, 0], [.3, 1.45, -.22], .03, 0x8a7a5a); },

  // ── The ball park ──
  scoreboard(box, cyl, ball, quad) { box(0, 0, .12, 7.2, 2.9, .24, 0x17301f); quad(0, 0, .243, 6.9, 2.6, "score", { glow: .22 }); for (const a of [-1, 1]) { box(a * 3.55, 0, .14, .12, 2.96, .3, 0xb0ac98); box(0, a * 1.42, .14, 7.2, .12, .3, 0xb0ac98); } },
  dugout(box, cyl, ball, quad, v, len) { const L = len || 6; box(0, 1.15, -.75, L, 2.3, .12, 0x35554a); for (const a of [-1, 1]) box(a * (L / 2 - .06), 1.15, -.1, .12, 2.3, 1.2, 0x35554a); box(0, 2.36, 0, L + .3, .12, 1.9, 0x2a443b); box(0, .45, -.4, L - .4, .05, .4, 0x8a7350); for (let k = 0; k < 4; k++) box((k - 1.5) * (L - .8) / 3, .22, -.4, .08, .42, .34, STEEL); for (const a of [-1, 1]) cyl(a * (L / 2 - .1), 1.15, .8, .07, 2.3, .07, STEEL); box(0, .62, .8, L - .3, .05, .05, STEEL); box(0, 1.0, .8, L - .3, .05, .05, STEEL); },
  /** A tall net on posts, along x. */
  backstop(box, cyl, ball, quad, v, len, high) { const L = len || 8, H = high || 5, n = Math.round(L / .34), m = Math.round(H / .34); for (let k = 0; k <= 3; k++) cyl(-L / 2 + k * L / 3, H / 2, 0, .1, H, .1, 0x4a5a52); for (const y of [.05, H - .04]) cyl(0, y, 0, .06, L, .06, 0x4a5a52, { rz: Q, ghost: true }); for (let k = 1; k < n; k++) box(-L / 2 + k * L / n, H / 2, 0, .012, H, .012, 0x6a7a72, G); for (let k = 1; k < m; k++) box(0, k * H / m, 0, L, .012, .012, 0x6a7a72, G); box(0, H / 2, 0, L, H, .06, 0, { hide: true }); },
  hoop(box, cyl, ball) { box(0, 3.35, .5, 1.8, 1.05, .04, WHITE); box(0, 3.2, .523, .6, .45, .008, 0xb8362c, G); for (const a of [-1, 1]) bar(cyl, [a * .4, 3.0, 0], [a * .4, 3.35, .49], .05, STEEL); for (let k = 0; k < 14; k++) { const a = k / 14 * 6.283, b = (k + 1) / 14 * 6.283; bar(cyl, [Math.cos(a) * .23, 3.05, .8 + Math.sin(a) * .23], [Math.cos(b) * .23, 3.05, .8 + Math.sin(b) * .23], .022, 0xcf6a2a, G); if (k % 2 === 0) bar(cyl, [Math.cos(a) * .23, 3.04, .8 + Math.sin(a) * .23], [Math.cos(a + .5) * .13, 2.62, .8 + Math.sin(a + .5) * .13], .01, WHITE, G); } },

  // ── The ride ──
  /** A roller coaster's track, along x. */
  track(box, cyl, ball, quad, v, len) { const c = [0xb8362c, 0x2f6fa8, 0xd9a92c][v % 3], n = Math.round(len / .9); for (const a of [-1, 1]) cyl(0, .25, a * .5, .1, len, .1, c, { rz: Q }); cyl(0, .13, 0, .24, len, .24, c, { rz: Q }); for (let k = 0; k < n; k++) { const x = -len / 2 + (k + .5) * len / n; for (const a of [-1, 1]) box(x, .19, a * .26, .07, .07, .52, c, { rx: -a * .2, ghost: true }); } },
  /** Three cars of a train, along x, standing on the track. */
  train(box, cyl, ball, quad, v, len, high, tri) {
    const c = [0x2f6fa8, 0xb8362c, 0x3f8f55][v % 3], e = 0xd9a92c; for (let k = 0; k < 3; k++) { const x = (k - 1) * 2.45; box(x, .72, 0, 2.2, .3, 1.24, c); box(x - 1.02, 1.05, 0, .12, .5, 1.24, c); for (const a of [-1, 1]) { box(x, .98, a * .6, 2.1, .26, .06, c); box(x, .84, a * .635, 1.9, .06, .01, e, G); } for (const q of [-.55, .42]) { box(x + q, .95, 0, .5, .14, 1.06, 0x23262a); box(x + q - .27, 1.35, 0, .12, .8, 1.06, 0x23262a); for (const a of [-1, 1]) { const y = (v * 3 + k + (a > 0 ? 1 : 0)) % 4 ? 1.12 : 1.75; box(x + q + (y > 1.5 ? -.1 : .28), y, a * .27, .06, .06, .4, e, G); } } }
    tri(3.85, 1.0, 0, 1.2, .7, .7, c, { ry: Q }); box(3.75, .8, 0, .4, .4, 1.2, 0, { hide: true });
  },
  /** Where the track goes: a square black mouth with a frame of lamps, its back at z = 0. */
  tunnel(box, cyl, ball, quad, v) { const c = [0xb8362c, 0x5a3a6a, 0x2c4a63][v % 3]; for (const a of [-1, 1]) box(a * 1.85, 1.9, .2, .58, 3.8, .42, c); box(0, 3.62, .2, 3.14, .62, .42, c); box(0, .1, .2, 3.14, .2, .42, c); for (let k = 0; k < 11; k++) { const x = (k - 5) * .34; ball(x, 3.62, .43, .11, .11, .11, 0xffd9a0, k % 3 === v % 3 ? { glow: .8 } : G); } for (const a of [-1, 1]) for (let k = 0; k < 9; k++) ball(a * 1.85, .4 + k * .36, .43, .11, .11, .11, 0xffd9a0, (k + v) % 3 ? G : { glow: .8 }); },
  waitsign(box, cyl, ball, quad, v) { cyl(0, .8, 0, .06, 1.6, .06, STEEL); cyl(0, .02, 0, .5, .04, .5, STEEL); box(0, 1.75, 0, .9, .66, .05, 0x23262a); for (const [z, ry] of [[.027, 0], [-.027, Math.PI]]) quad(0, 1.75, z, .84, .6, "wait" + (v % 2), { ry }); },
  /** The way in to the ride, along x: walk through under it. */
  ridegate(box, cyl, ball, quad, v) { const c = hue(v); for (const a of [-1, 1]) { box(a * 1.6, 1.5, 0, .36, 3, .36, c); ball(a * 1.6, 3.95, 0, .3, .3, .3, 0xd9a92c); } box(0, 3.3, 0, 3.9, .95, .3, 0x1c1a24); for (const [z, ry] of [[.152, 0], [-.152, Math.PI]]) quad(0, 3.3, z, 3.6, .82, "ride" + (v % 2), { glow: .3, ry }); },
  turnstile(box, cyl) { box(0, .5, 0, .3, 1, .8, 0x7a8286); box(0, 1.02, 0, .34, .05, .84, 0x4a5154); for (let k = 0; k < 3; k++) { const a = k / 3 * 6.283; bar(cyl, [.16, .8, 0], [.62, .8 + Math.sin(a) * .22, Math.cos(a) * .22], .04, STEEL, G); } },
};
