/**
 * Furniture for the Zombie Arena maze (maze-rooms.js decides where it goes).
 *
 * A prop is a list of parts in metres, its origin on the floor and its front toward +z:
 *   { s, x, y, z, w, h, d, c, rx, ry, rz }   s = "box" (default), "cyl" (upright, w across), "ball", "quad" (faces +z), "tri" (a gable end)
 * The same list makes the drawing (maze-build.js) and the collision boxes (maze-world.js), so the two cannot differ.
 *   ghost: drawn, but nothing collides with it (flat, or thin as string)     hide: collides, but is not drawn
 *   glow:  gives off light of its own (brightness)                           tex:  a picture from the print sheet
 *   mv:    [kind, x, y, z, amount, speed]: moves by itself about that point: 1 swings forward and back, 2 turns about the
 *          upright, 3 bobs, 4 turns like a wheel, 5 swings sideways (drawing only; its box, if it has one, stays)
 */
import { hsl } from "./maze-realms.js?v=20261224-concrete-v1";
import { THINGS } from "./maze-things.js?v=20261224-concrete-v1";
export { mouthsOf } from "./maze-things.js?v=20261224-concrete-v1";

const cache = new Map();

export function propParts(p) {
  const key = p.kind + "|" + (p.v || 0) + "|" + (p.len || 0) + "|" + (p.high || 0);
  let list = cache.get(key);
  if (!list) {
    const out = [];
    const add = (s) => (x, y, z, w, h, d, c, o) => { out.push({ s, x, y, z, w, h, d, c, ...o }); };
    PROPS[p.kind](add("box"), add("cyl"), add("ball"), (x, y, z, w, h, tex, o) => out.push({ s: "quad", x, y, z, w, h, d: 0, c: 0xffffff, tex, ghost: true, ...o }), p.v || 0, p.len || 0, p.high || 0, add("tri"));
    if (cache.size > 2400) cache.clear();
    cache.set(key, list = out);
  }
  return list;
}

const WOOD = [0x5c4531, 0x6d5338, 0x43352a, 0x7a6448], STEEL = 0x62686b, DARK = 0x1d1f21, CREAM = 0xa89f88, WHITE = 0xb4b1a6;
const FADED = [0x8a5a34, 0x3f625f, 0x8a7433, 0x7b4f4d, 0x4c5a78, 0x5f6b46];
const G = { ghost: true };

/** Four upright legs, `sx` by `sz` apart. */
function legs(add, sx, sz, h, t, c, o) { for (const a of [-1, 1]) for (const b of [-1, 1]) add(a * sx / 2, h / 2, b * sz / 2, t, h, t, c, o); }

const PROPS = {
  chair(box, cyl, ball, quad, v) {
    const c = [WOOD[1], FADED[0], FADED[1], FADED[3]][v % 4];
    legs(cyl, .38, .36, .44, .026, STEEL);
    box(0, .455, 0, .42, .03, .4, c);
    for (const a of [-1, 1]) cyl(a * .19, .64, -.19, .024, .4, .024, STEEL);
    box(0, .76, -.185, .42, .2, .022, c);
    cyl(0, .2, .18, .016, .36, .016, STEEL, { rz: Math.PI / 2, ghost: true });
  },
  dchair(box, cyl, ball, quad, v) {
    const c = WOOD[v % 4];
    legs(box, .4, .38, .44, .04, c);
    box(0, .455, 0, .46, .035, .44, c);
    for (const a of [-1, 1]) box(a * .2, .73, -.2, .04, .54, .035, c);
    for (const y of [.62, .76, .92]) box(0, y, -.2, .36, .06, .02, c);
  },
  armchair(box, cyl, ball, quad, v) {
    const c = FADED[(v + 1) % 6];
    legs(box, .66, .6, .1, .05, WOOD[2]);
    box(0, .2, 0, .82, .2, .78, c);
    box(0, .37, .05, .54, .14, .62, c);
    for (const a of [-1, 1]) { box(a * .355, .42, .02, .15, .26, .74, c); cyl(a * .355, .57, .02, .17, .76, .17, c, { rx: Math.PI / 2 }); }
    box(0, .62, -.33, .8, .66, .16, c);
    box(0, .66, -.23, .52, .42, .08, c);
  },
  sofa(box, cyl, ball, quad, v) {
    const c = FADED[(v + 2) % 6];
    legs(box, 1.7, .62, .1, .05, WOOD[2]);
    box(0, .2, 0, 1.94, .2, .84, c);
    for (const a of [-.5, 0, .5]) { box(a * 1.08, .37, .05, .52, .14, .66, c); box(a * 1.08, .64, -.24, .51, .42, .13, c); }
    for (const a of [-1, 1]) box(a * .89, .4, 0, .16, .34, .84, c);
    box(0, .54, -.36, 1.94, .62, .12, c);
  },
  table(box, cyl, ball, quad, v) {
    const c = WOOD[v % 4];
    legs(box, 1.24, .64, .7, .06, c);
    box(0, .725, 0, 1.4, .035, .8, c);
    for (const a of [-1, 1]) { box(0, .66, a * .33, 1.2, .08, .02, c, G); box(a * .62, .66, 0, .02, .08, .6, c, G); }
  },
  rtable(box, cyl, ball, quad, v) {
    const c = v % 2 ? CREAM : WOOD[1];
    cyl(0, .02, 0, .5, .035, .5, DARK); cyl(0, .37, 0, .07, .68, .07, STEEL); cyl(0, .725, 0, 1, .035, 1, c);
  },
  desk(box, cyl, ball, quad, v) {
    const c = [CREAM, WOOD[3], 0x6f716c][v % 3];
    box(0, .725, 0, 1.4, .03, .7, c);
    box(-.5, .35, 0, .36, .7, .62, c); box(.67, .35, 0, .03, .7, .66, c); box(.1, .5, -.3, 1.1, .4, .02, c);
    for (const y of [.15, .37, .59]) { box(-.5, y, .315, .33, .2, .014, c, G); box(-.5, y + .03, .33, .1, .014, .014, STEEL, G); }
    if (v % 2 === 0) {   // a dead computer
      box(.12, .93, -.08, .4, .36, .38, 0x8f8a78); quad(.12, .95, .115, .31, .24, "off"); box(.12, .755, .2, .42, .03, .15, 0x7f7a69);
    } else { box(.2, .748, .05, .22, .014, .3, WHITE, G); box(.5, .8, -.15, .09, .11, .09, FADED[4]); }
  },
  bed(box, cyl, ball, quad, v) {
    const c = v % 2 ? WHITE : 0x70776f;
    legs(cyl, .88, 1.88, .5, .035, c);
    box(0, .32, 0, .9, .05, 1.92, c);
    box(0, .44, .02, .86, .18, 1.86, WHITE); box(0, .55, .3, .9, .06, 1.32, [0x5d6a63, 0x74605c, 0x5f6577][v % 3]);
    box(0, .57, -.74, .56, .1, .32, 0xbab6aa);
    for (const [z, h] of [[-.95, 1], [.95, .72]]) {
      for (const a of [-1, 1]) cyl(a * .44, h / 2, z, .035, h, .035, c);
      cyl(0, h - .01, z, .035, .9, .035, c, { rz: Math.PI / 2 });
      for (const a of [-.27, -.09, .09, .27]) cyl(a, h - .25, z, .016, .46, .016, c, G);
    }
  },
  tv(box, cyl, ball, quad, v) {
    const c = v % 2 ? 0x2a2724 : WOOD[2];
    box(0, .24, 0, .8, .44, .46, WOOD[1]); box(-.2, .24, .235, .36, .38, .012, WOOD[0], G); box(.2, .24, .235, .36, .38, .012, WOOD[0], G);
    legs(box, .7, .36, .03, .04, DARK, G);
    screen(box, cyl, quad, 0, .46, 0, 1, c, v);
  },
  tvs(box, cyl, ball, quad, v) {
    const at = [[-.62, 0, 0, 1], [.05, 0, .03, 1.05], [.7, 0, -.04, .95], [-.3, .56, -.02, 1], [.38, .58, .02, .9], [.02, 1.13, 0, 1.05]];
    at.slice(0, 3 + (v % 4)).forEach(([x, y, z, k], i) => screen(box, cyl, quad, x, y, z, k, [0x2a2724, WOOD[2], 0x4b4a45][(i + v) % 3], i * 3 + v));
  },
  flamp(box, cyl, ball, quad, v) {
    cyl(0, .015, 0, .3, .03, .3, DARK); cyl(0, .75, 0, .025, 1.45, .025, STEEL);
    cyl(0, 1.55, 0, .36, .28, .36, 0xd9b98a, { glow: v % 2 ? 0 : .5, taper: .62 });
  },
  door(box, cyl, ball, quad, v) {
    const c = [CREAM, 0x6a3029, 0x35504e, WOOD[1]][v % 4], f = WOOD[2], open = v >= 4 ? 1.15 : 0;
    for (const a of [-1, 1]) box(a * .49, 1.05, 0, .1, 2.1, .16, f);
    box(0, 2.15, 0, 1.08, .1, .16, f);
    const x = -.44 + .43 * Math.cos(open), z = .43 * Math.sin(open);
    box(x, 1.04, z, .86, 2.04, .042, c, { ry: -open });
    if (!open) panels(box, cyl, c, .022, 1);
    if (!open) panels(box, cyl, c, -.022, -1);
    box(0, .006, 0, .88, .012, .16, f, G);
  },
  /** A door on a wall that opens on nothing. Its back is at z = 0. */
  fdoor(box, cyl, ball, quad, v) {
    const c = [CREAM, 0x6a3029, 0x35504e, WOOD[1], 0x55595a][v % 5], f = [WOOD[2], 0x82796a][v % 2];
    for (const a of [-1, 1]) box(a * .5, 1.05, .045, .1, 2.1, .09, f);
    box(0, 2.155, .045, 1.12, .11, .09, f);
    box(0, 1.045, .02, .9, 2.08, .04, c);
    panels(box, cyl, c, .04, 1);
    if (v % 3 === 0) box(0, .012, .055, .7, .012, .02, 0xe8c27a, { ghost: true, glow: .9 });   // light under it
  },
  lockers(box, cyl, ball, quad, v) {
    const c = [0x4f5f66, 0x5a6049, 0x6b4a44][v % 3];
    box(0, .04, -.01, 1.14, .08, .4, DARK); box(0, .97, 0, 1.2, 1.78, .44, c);
    for (const a of [-.4, 0, .4]) {
      box(a, .97, .226, .375, 1.7, .016, c);
      for (const y of [1.55, 1.6, 1.65, .32, .37]) box(a, y, .236, .22, .014, .008, DARK, G);
      box(a + .13, 1.05, .243, .03, .12, .02, STEEL, G);
    }
  },
  vending(box, cyl, ball, quad, v) {
    const c = [0x5c2622, 0x26414f, 0x37413a][v % 3];
    box(0, .95, 0, .96, 1.82, .78, c); box(0, .03, 0, .9, .06, .7, DARK);
    quad(-.12, 1.12, .394, .62, 1.24, "vend", { glow: .62 });
    box(.34, 1.1, .395, .18, .5, .016, DARK, G); quad(.34, 1.25, .406, .12, .06, "digits", { glow: .8 });
    for (const y of [1.0, 1.05, 1.1, 1.15]) box(.34, y, .405, .1, .025, .008, STEEL, G);
    box(-.12, .3, .395, .6, .18, .016, 0x0f1011, G);
    for (const a of [-1, 1]) box(a * .465, 1, .4, .03, 1.7, .03, STEEL);
  },
  bench(box, cyl, ball, quad, v) {
    const c = FADED[v % 6];
    box(0, .36, 0, 2.2, .05, .06, STEEL);
    for (const a of [-.8, .8]) { box(a, .18, 0, .05, .34, .05, STEEL); box(a, .015, 0, .07, .03, .5, STEEL); }
    for (let k = 0; k < 4; k++) { const x = -.825 + k * .55; box(x, .43, .02, .46, .035, .42, c); box(x, .65, -.2, .46, .4, .03, c, { rx: -.14 }); }
  },
  pew(box, cyl, ball, quad, v) {
    const c = WOOD[v % 3];
    for (const a of [-1, 1]) box(a * 1.02, .46, 0, .06, .92, .46, c);
    box(0, .44, .03, 1.98, .04, .38, c); box(0, .72, -.18, 1.98, .42, .03, c); box(0, .2, -.18, 1.98, .3, .025, c);
  },
  shelf(box, cyl, ball, quad, v) {
    const c = 0x565b5c;
    legs(box, 1.16, .4, 2, .035, c);
    for (const y of [.12, .72, 1.32, 1.97]) box(0, y, 0, 1.2, .03, .44, c);
    const put = [[-.35, .135, .4, .36], [.25, .135, .5, .3], [-.2, .735, .55, .4], [.38, .735, .3, .28], [-.38, 1.335, .32, .34], [.18, 1.335, .5, .42]];
    put.forEach(([x, y, w, h], k) => { if ((k * 7 + v * 5) % 4) box(x, y + h / 2, 0, w, h, .34, [0x80684a, 0x6f5a40, 0x55606a, 0x7b7768][(k + v) % 4]); });
  },
  boxes(box, cyl, ball, quad, v) {
    const c = [0x80684a, 0x735c41, 0x8b7455];
    box(-.28, .24, 0, .52, .48, .46, c[0], { ry: .12 }); box(.32, .2, .06, .46, .4, .5, c[1], { ry: -.2 });
    box(-.28, .481, 0, .5, .004, .06, 0x9a8a68, { ry: .12, ghost: true });
    if (v % 2) { box(-.16, .66, .02, .5, .36, .42, c[2], { ry: -.1 }); box(-.16, .842, .02, .48, .004, .06, 0x9a8a68, { ry: -.1, ghost: true }); }
    if (v % 3 === 2) box(.32, .54, .04, .36, .28, .36, c[0], { ry: .3 });
  },
  tub(box, cyl, ball, quad) {
    const c = WHITE;
    for (const a of [-1, 1]) { box(0, .34, a * .34, 1.6, .5, .06, c); box(a * .78, .34, 0, .06, .5, .64, c); for (const b of [-1, 1]) ball(a * .62, .05, b * .26, .1, .1, .1, STEEL, G); }
    box(0, .13, 0, 1.52, .06, .64, c); box(0, .47, 0, 1.5, .012, .62, 0x14191a, G);
    for (const a of [-1, 1]) { cyl(0, .6, a * .355, .07, 1.66, .07, c, { rz: Math.PI / 2 }); cyl(a * .8, .6, 0, .07, .72, .07, c, { rx: Math.PI / 2 }); }
    cyl(-.7, .76, 0, .03, .28, .03, STEEL, G); cyl(-.64, .89, 0, .025, .14, .025, STEEL, { rz: Math.PI / 2, ghost: true });
  },
  sink(box, cyl, ball, quad) {
    cyl(0, .38, .16, .16, .76, .16, WHITE); box(0, .82, .21, .56, .14, .42, WHITE); box(0, .892, .23, .42, .008, .28, 0x6d6c66, G);
    cyl(0, .97, .06, .028, .16, .028, STEEL, G); cyl(0, 1.04, .12, .022, .13, .022, STEEL, { rx: Math.PI / 2, ghost: true });
    box(0, 1.55, .012, .56, .76, .024, STEEL); quad(0, 1.55, .026, .5, .7, "mirror");
  },
  fridge(box, cyl, ball, quad, v) {
    const c = v % 2 ? 0x6f8079 : WHITE;
    box(0, .87, 0, .7, 1.68, .62, c); box(0, .015, 0, .64, .03, .56, DARK);
    box(0, .55, .325, .69, 1.02, .03, c); box(0, 1.39, .325, .69, .6, .03, c);
    for (const [y, h] of [[.8, .36], [1.3, .24]]) box(.28, y, .36, .03, h, .035, STEEL);
  },
  /** A street lamp, indoors. The light itself comes from the lamp list. */
  slamp(box, cyl) {
    cyl(0, .16, 0, .24, .32, .24, 0x2b3032); cyl(0, 2.1, 0, .1, 4.2, .1, 0x2b3032); cyl(0, .36, 0, .16, .1, .16, 0x2b3032);
    cyl(0, 4.16, .3, .06, .66, .06, 0x2b3032, { rx: Math.PI / 2 }); box(0, 4.16, .68, .26, .1, .44, 0x2b3032);
    box(0, 4.105, .68, .2, .016, .34, 0xe6c48f, { glow: 1.1, ghost: true });
  },
  mailbox(box, cyl, ball, quad, v) {
    const c = v % 2 ? 0x2e4460 : 0x6b2723;
    legs(box, .36, .34, .22, .05, c); box(0, .62, 0, .5, .82, .46, c); cyl(0, 1.03, 0, .5, .46, .5, c, { rx: Math.PI / 2, squash: 1 });
    box(0, .98, .237, .34, .035, .02, DARK, G); box(0, .7, .235, .3, .2, .008, WHITE, G);
  },
  bin(box, cyl) { cyl(0, .4, 0, .46, .8, .46, 0x3b4346); cyl(0, .82, 0, .5, .05, .5, 0x2a2f31); cyl(0, .9, 0, .3, .12, .3, 0x2a2f31); },
  swing(box, cyl, ball, quad, v) {
    const c = [0x6b3a30, 0x3c5660][v % 2];
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      cyl(a * 1.1, 1, b * .34, .05, 2.08, .05, c, { rx: b * -.33, ghost: true });
      for (let k = 0; k < 4; k++) box(a * 1.1, .25 + k * .5, b * (.6 - k * .165), .07, .5, .17, c, { hide: true });
    }
    cyl(0, 2, 0, .06, 2.3, .06, c, { rz: Math.PI / 2 });
    for (const x of [-.5, .5]) {
      const lean = x > 0 && v > 1 ? .5 : 0, s = Math.sin(lean), k = Math.cos(lean);
      // Now and then one of them is still going.
      const mv = v % 3 === 1 && x > 0 ? { mv: [1, 0, 2, 0, .28, 2.5] } : {};
      for (const a of [-.2, .2]) cyl(x + a, 2 - .75 * k, .75 * s, .012, 1.5, .012, STEEL, { rx: -lean, ghost: true, ...mv });
      box(x, 2 - 1.5 * k, 1.5 * s, .46, .035, .2, 0x232322, { rx: -lean, ...mv });
    }
  },
  slide(box, cyl, ball, quad, v) {
    const c = [0x8a6a2e, 0x6b3a30, 0x3c5660][v % 3];
    for (const a of [-1, 1]) { for (const z of [-1.05, -.6]) cyl(a * .27, .95, z, .045, 1.9, .045, STEEL); cyl(a * .27, 1.9, -.82, .045, .48, .045, STEEL, { rx: Math.PI / 2 }); }
    box(0, 1.3, -.82, .54, .04, .48, STEEL);
    for (const y of [.26, .52, .78, 1.04]) box(0, y, -1.07, .5, .035, .1, STEEL);
    const tilt = Math.atan2(1.12, 1.62), len = Math.hypot(1.12, 1.62);
    box(0, .74, .24, .5, .03, len, c, { rx: tilt, ghost: true });
    for (const a of [-1, 1]) box(a * .26, .82, .24, .03, .18, len, c, { rx: tilt, ghost: true });
    for (let k = 0; k < 6; k++) box(0, 1.2 - k * .19, -.44 + k * .27, .56, .2, .27, c, { hide: true });
    box(0, .17, 1.12, .5, .03, .24, c); for (const a of [-1, 1]) cyl(a * .2, .08, 1.1, .04, .16, .04, STEEL);
  },
  roundabout(box, cyl) {
    cyl(0, .1, 0, .3, .2, .3, DARK); cyl(0, .23, 0, 1.9, .06, 1.9, 0x6b3a30); cyl(0, .265, 0, 1.3, .012, 1.3, 0x8a7433, G);
    cyl(0, .6, 0, .08, .7, .08, STEEL);
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2, x = Math.sin(a), z = Math.cos(a); cyl(x * .8, .58, z * .8, .035, .64, .035, STEEL); cyl(x * .4, .9, z * .4, .035, .82, .035, STEEL, { rx: Math.PI / 2, ry: a, ghost: true }); }
  },
  rocker(box, cyl, ball, quad, v) {
    const c = [0x8a7433, 0x7b4f4d, 0x3f625f][v % 3];
    cyl(0, .02, 0, .34, .04, .34, STEEL);
    for (let k = 0; k < 6; k++) cyl(0, .07 + k * .05, 0, .2, .026, .2, k % 2 ? DARK : STEEL);
    box(0, .5, 0, .22, .24, .62, c); box(0, .74, .27, .16, .34, .2, c, { rx: .3 }); box(0, .9, .39, .13, .15, .28, c);
    box(0, .645, -.1, .26, .05, .26, DARK); cyl(0, .8, .2, .03, .42, .03, STEEL, { rz: Math.PI / 2 });
  },
  balloon(box, cyl, ball, quad, v) {
    const c = [0x8c2f2a, 0xa5863a, 0x3b5f86, 0x9a9688, 0x7a4a6c][v % 5], y = 1.55 + (v % 3) * .3;
    ball(0, y, 0, .3, .37, .3, c, G); ball(0, y - .19, 0, .04, .04, .04, c, G); cyl(0, (y - .2) / 2, 0, .005, y - .2, .005, WHITE, G);
  },
  cake(box, cyl, ball, quad, v) {
    PROPS.table(box, cyl, ball, quad, 1);
    box(0, .747, 0, 1.5, .01, .9, 0xa39a8c, G); for (const a of [-1, 1]) box(0, .64, a * .452, 1.5, .22, .008, 0xa39a8c, G);
    cyl(0, .765, 0, .42, .02, .42, WHITE, G); cyl(0, .84, 0, .34, .13, .34, 0xa67f78); cyl(0, .945, 0, .24, .1, .24, WHITE);
    for (let k = 0; k < 5; k++) { const a = k / 5 * 6.283; cyl(Math.cos(a) * .08, 1.03, Math.sin(a) * .08, .01, .07, .01, 0x7a8ca0, G); ball(Math.cos(a) * .08, 1.08, Math.sin(a) * .08, .014, .028, .014, 0xffc873, { ghost: true, glow: v % 2 ? 0 : 1.6 }); }
    for (const [x, z] of [[-.5, .25], [.5, .25], [-.5, -.25], [.5, -.25]]) { cyl(x, .757, z, .2, .01, .2, WHITE, G); cyl(x + .15, .8, z, .06, .09, .06, FADED[(x > 0 ? 1 : 0) + (z > 0 ? 2 : 0)], G); }
  },
  clock(box, cyl, ball, quad, v) { cyl(0, 0, .025, .36, .05, .36, DARK, { rx: Math.PI / 2 }); quad(0, 0, .053, .31, .31, "clock" + (v % 3)); },
  exit(box, cyl, ball, quad, v) { box(0, 0, .04, .56, .24, .08, 0x23282a); quad(0, 0, .083, .5, .19, "exit" + (v % 4), { glow: .75 }); },
  notice(box, cyl, ball, quad, v) { box(0, 0, .01, .62, .42, .02, 0x4a4d4c); quad(0, 0, .022, .58, .38, "note" + (v % 8)); },
  picture(box, cyl, ball, quad, v) { box(0, 0, .018, .8, .6, .036, WOOD[v % 4]); quad(0, 0, .038, .68, .48, "pic" + (v % 4)); },
  /** A window with somewhere bright behind it that is not there. */
  skywin(box, cyl, ball, quad, v) {
    const f = v % 2 ? 0x86816f : 0x4b4338;
    for (const a of [-1, 1]) { box(a * .62, 0, .04, .08, 1.3, .08, f); box(0, a * .61, .04, 1.32, .08, .08, f); }
    box(0, 0, .035, .035, 1.16, .03, f); box(0, .1, .035, 1.18, .035, .03, f); box(0, -.67, .07, 1.44, .04, .14, f);
    quad(0, 0, .012, 1.2, 1.18, v % 3 === 2 ? "night" : "sky", { glow: v % 3 === 2 ? .3 : .34 });
  },
  radiator(box, cyl) {
    for (let k = 0; k < 9; k++) box(-.44 + k * .11, .38, .09, .08, .56, .1, 0x8a867a);
    cyl(0, .62, .09, .04, .98, .04, 0x8a867a, { rz: Math.PI / 2 }); cyl(0, .14, .09, .04, .98, .04, 0x8a867a, { rz: Math.PI / 2 }); cyl(.52, .07, .09, .03, .14, .03, STEEL, G);
  },
  pipe(box, cyl, ball, quad, v, len) {
    const r = [.09, .14, .2][v % 3];
    cyl(0, 0, 0, r, len, r, [0x4a4f50, 0x5a4438, 0x6b6e6b][v % 3], { rz: Math.PI / 2 });
    for (const k of [-.5, 0, .5]) cyl(k * (len - .3), 0, 0, r + .05, .07, r + .05, 0x3a3e3f, { rz: Math.PI / 2, ghost: true });
  },
  /** A handrail along x at the lip of a drop. */
  /** A handrail beside a flight: `len` along it, `high` what it climbs (none: a level one). */
  banister(box, cyl, ball, quad, v, len, high) {
    const L = len || 3.45, H = high || 0, c = 0x3a4042, rz = Math.atan2(H, L) - Math.PI / 2, run = Math.hypot(L, H);
    // In short lengths: a body's box round one long sloping bar would be a wall under it.
    for (let k = 0; k < 6; k++) { const u = (k + .5) / 6; cyl(-L / 2 + u * L, H * u + 1, 0, .055, run / 6, .055, c, { rz }); cyl(-L / 2 + u * L, H * u + .55, 0, .03, run / 6, .03, c, { rz }); }
    for (let k = 0; k < 4; k++) box(-L / 2 + .05 + k / 3 * (L - .1), H * k / 3 + .5, 0, .045, 1.04, .045, c);
  },
  rail(box, cyl, ball, quad, v, len) {
    const c = 0x3a4042, n = 4;
    cyl(0, 1, 0, .05, len, .05, c, { rz: Math.PI / 2 }); cyl(0, .55, 0, .03, len, .03, c, { rz: Math.PI / 2 });
    for (let k = 0; k < n; k++) box(-len / 2 + .05 + k / (n - 1) * (len - .1), .5, 0, .04, 1, .04, c);
  },
  rug(box, cyl, ball, quad, v) {
    const c = FADED[v % 6];
    box(0, .006, 0, 2.3, .012, 1.5, c, G); box(0, .008, 0, 2.02, .012, 1.22, CREAM, G); box(0, .01, 0, 1.92, .012, 1.12, c, G);
    for (const a of [-1, 1]) box(a * 1.18, .004, 0, .06, .008, 1.46, CREAM, G);
  },
  plant(box, cyl, ball, quad, v) {
    cyl(0, .2, 0, .4, .4, .4, v % 2 ? 0x6b4636 : 0x55585a, { taper: 1.18 }); cyl(0, .395, 0, .4, .012, .4, 0x1a1510, G);
    for (let k = 0; k < 9; k++) {
      const a = k * 2.4 + v, lean = .16 + (k % 4) * .16, h = .55 + (k * 37 % 5) * .12, c = v % 3 === 2 ? 0x4a4230 : 0x2d3b27;
      box(Math.sin(a) * h * .5 * Math.sin(lean), .4 + h * .5 * Math.cos(lean), Math.cos(a) * h * .5 * Math.sin(lean), .07, h, .008, c, { rx: lean, ry: a, ghost: true });
    }
  },
  piano(box, cyl, ball, quad) {
    const c = 0x2a1c15;
    box(0, .62, -.12, 1.5, 1.24, .34, c); box(0, .66, .16, 1.5, .1, .3, c); for (const a of [-1, 1]) box(a * .7, .32, .22, .08, .62, .12, c);
    box(0, .722, .19, 1.3, .024, .16, 0xaaa594, G);
    for (let k = 0; k < 25; k++) if ([1, 3, 6, 8, 10].includes(k * 1 % 12)) box(-.62 + k * .05, .74, .15, .022, .02, .09, 0x0c0c0c, G);
    box(0, .99, .06, 1.1, .3, .015, c, { rx: -.2, ghost: true });
    box(0, .46, .72, .62, .06, .32, 0x33201c); legs(box, .52, .24, .44, .04, c);
  },
  gclock(box, cyl, ball, quad, v) {
    const c = WOOD[2];
    box(0, .2, .17, .5, .4, .3, c); box(0, .95, .17, .38, 1.1, .24, c); box(0, 1.76, .17, .5, .52, .3, c); box(0, 2.06, .17, .56, .08, .34, c);
    quad(0, 1.76, .323, .38, .38, "clock" + (v % 3)); box(0, .95, .292, .22, .9, .008, 0x0e0c0a, G); cyl(0, .72, .3, .12, .012, .12, 0x8f7434, { rx: Math.PI / 2, ghost: true }); box(0, 1.02, .3, .012, .5, .006, 0x8f7434, G);
  },
  // ── Machinery (maze-live.js moves the first of each kind; the frames beside them stand still) ──
  /** One leaf of a barred gate, its foot at the origin: `len` wide, `high` high. */
  gate(box, cyl, ball, quad, v, len, high) {
    const c = [0x3b4144, 0x4a4238, 0x2f3638][v % 3], n = Math.max(3, Math.round(len / .14));
    for (const a of [-1, 1]) box(a * (len / 2 - .025), high / 2, 0, .05, high, .05, c);
    for (const y of [.03, high * .48, high - .03]) box(0, y, 0, len - .1, .06, .044, c);
    for (let k = 1; k < n; k++) cyl(-len / 2 + k / n * len, high / 2, 0, .024, high - .1, .024, c);
    box(0, high * .48, 0, .2, .16, .07, 0x24282a, G);
  },
  /** A block that comes up out of the floor. Its top is at the origin; `len` across, `high` as far as it rises. */
  piston(box, cyl, ball, quad, v, len, high) {
    const c = [0x5a6062, 0x6a6558, 0x55504a][v % 3], w = len - .07, n = Math.max(1, Math.round(high / .62));
    box(0, -high / 2 - .1, 0, w, high + .1, w, c); box(0, -.07, 0, len, .14, len, 0x3c4245);
    // Joints all the way up, and the edge that says mind your feet.
    for (let k = 1; k <= n; k++) for (const [x, z, a, b] of [[0, w / 2, w, .024], [0, -w / 2, w, .024], [w / 2, 0, .024, w], [-w / 2, 0, .024, w]]) box(x, -k / (n + .5) * high - .06, z, a, .05, b, 0x2c3134, G);
    for (let k = 0; k < 7; k++) { const u = (k - 3) / 7 * len; for (const a of [-1, 1]) { box(u, -.07, a * (len / 2 + .003), len / 14, .1, .006, 0xa8842c, G); box(a * (len / 2 + .003), -.07, u, .006, .1, len / 14, 0xa8842c, G); } }
    for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) cyl(a * len * .36, .002, b * len * .36, .05, .008, .05, 0x24282a, G);
  },
  /** A lifting table: a plate on a folded skirt. The same measures as the piston's. */
  hoist(box, cyl, ball, quad, v, len, high) {
    const w = len - .3, n = Math.round(high / .24), c = v % 2 ? 0x4b5254 : 0x5a5a4c;
    box(0, -.09, 0, len, .18, len, c); box(0, -high / 2 - .14, 0, w, high, w, 0x1f2224);
    for (let k = 0; k < n; k++) box(0, -.3 - k * .24, 0, w + .1, .1, w + .1, k % 2 ? 0x2a2e30 : 0x25282a, G);
    for (let k = 0; k < 9; k++) { const u = (k - 4) / 9 * len; for (const a of [-1, 1]) { box(u, -.09, a * (len / 2 + .003), len / 18, .13, .006, 0xb08a2a, G); box(a * (len / 2 + .003), -.09, u, .006, .13, len / 18, 0xb08a2a, G); } }
    for (let k = 0; k < 11; k++) box(0, .003, (k - 5) / 11 * (len - .2), len - .3, .008, .05, 0x353b3d, G);
  },
  /** The steel edge of the hole they come out of. */
  pitframe(box, cyl, ball, quad, v, len) {
    for (const a of [-1, 1]) { box(a * (len / 2 + .08), .007, 0, .12, .014, len + .28, 0x34393b, G); box(0, .007, a * (len / 2 + .08), len + .04, .014, .12, 0x34393b, G); }
  },
  /** A moving walkway, along x: what stands still of it. */
  walkway(box, cyl, ball, quad, v, len) {
    const run = len - .5;
    box(0, .012, 0, len, .024, 2.44, 0x17191a);
    for (const a of [-1, 1]) {
      box(a * (len / 2 - .27), .034, 0, .54, .02, 2.42, 0x7c8080); for (let k = 0; k < 12; k++) box(a * (len / 2 - .55), .036, (k - 5.5) * .2, .1, .02, .05, 0x7c8080, G);
      box(0, .1, a * 1.3, len, .2, .2, 0x4a5053); box(0, .52, a * 1.3, run, .66, .035, 0x6d7a7c);
      for (let k = 0; k <= Math.round(run / 2.2); k++) box(-run / 2 + k * run / Math.round(run / 2.2), .52, a * 1.3, .05, .68, .06, 0x3c4244, G);
      cyl(0, .9, a * 1.3, .11, run, .11, 0x141516, { rz: Math.PI / 2 }); for (const b of [-1, 1]) ball(b * run / 2, .9, a * 1.3, .11, .11, .11, 0x141516, G);
    }
  },
  /** Its treads. */
  treads(box, cyl, ball, quad, v, len) { for (let k = 0, n = Math.round(len / .4), p = len / n; k < n; k++) { box(-len / 2 + (k + .5) * p, .03, 0, p - .025, .012, 2.36, 0x363b3d, G); box(-len / 2 + (k + .5) * p + .17, .032, 0, .02, .012, 2.36, 0x8f7a2c, G); } },
  /** A fan lying in the floor under a grating one step high. */
  fanbed(box) {
    const w = 2.7;
    box(0, .15, 0, w, .3, w, 0, { hide: true });
    for (const a of [-1, 1]) { box(a * (w / 2 - .06), .145, 0, .12, .29, w, 0x4a5053, G); box(0, .145, a * (w / 2 - .06), w - .24, .29, .12, 0x4a5053, G); }
    box(0, .012, 0, w - .24, .024, w - .24, 0x0d0e0f, G);
    for (let k = 0; k < 15; k++) box((k - 7) * .166, .28, 0, .028, .036, w - .24, 0x5d6467, G);
    for (const z of [-.8, 0, .8]) box(0, .252, z, w - .24, .018, .05, 0x4a5053, G);
  },
  blades(box, cyl) {
    cyl(0, .13, 0, .42, .13, .42, 0x2b3032, G);
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; box(Math.cos(a) * .7, .13, Math.sin(a) * .7, .94, .014, .36, 0x747b7d, { ry: -a, rx: .3, ghost: true }); }
  },
  /** Strips of cloth tied to the grating: how you can see the air. */
  ribbons(box) { for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2 + .2, h = 1 + (k * 7 % 5) * .16; box(Math.cos(a) * 1.12, h / 2, Math.sin(a) * 1.12, .045, h, .004, [0x9a3a30, 0xb8b09a, 0x9a3a30, 0x8a7a3a][k % 4], { ry: a, rx: (k % 3 - 1) * .1, ghost: true, mv: [k % 2 ? 1 : 5, 0, 0, 0, .05 + k * .006, 7 + k * .9] }); } },
  /** Rungs up a wall, back at z = 0. */
  rungs(box, cyl, ball, quad, v, len, high) {
    const n = Math.floor(high / .3);
    for (const a of [-1, 1]) box(a * .22, high / 2, .14, .04, high, .03, STEEL);
    for (let k = 1; k <= n; k++) cyl(0, k * .3 - .1, .14, .025, .44, .025, STEEL, { rz: Math.PI / 2, ghost: true });
    for (let k = 0; k < 3; k++) for (const a of [-1, 1]) box(a * .22, .3 + k * (high - .6) / 2, .07, .03, .03, .14, STEEL, G);
  },
  booth(box, cyl, ball, quad) {
    const c = 0x5a2320;
    box(0, .03, 0, .92, .06, .92, 0x46484a); box(0, 2.26, 0, .96, .2, .96, c); box(0, 2.4, 0, .8, .08, .8, c);
    for (const a of [-1, 1]) for (const b of [-1, 1]) box(a * .42, 1.1, b * .42, .07, 2.12, .07, c);
    for (const y of [.55, 1.05, 1.55]) { box(0, y, -.42, .78, .03, .03, c); for (const a of [-1, 1]) box(a * .42, y, 0, .03, .03, .78, c); }
    for (const a of [-1, 1]) quad(0, 2.27, .482, .7, .13, "phone", { glow: .55 });
    box(0, 1.3, -.34, .36, .5, .12, 0x26292b); box(-.12, 1.36, -.25, .07, .26, .06, 0x111213); quad(.06, 1.38, -.277, .14, .16, "keys"); box(0, .92, -.32, .5, .03, .16, STEEL);
  },
  cabinet(box, cyl, ball, quad, v) {
    const c = [0x5f6560, 0x6e6a5c][v % 2];
    box(0, .66, 0, .46, 1.32, .6, c);
    for (let k = 0; k < 4; k++) { const out = v % 4 === 3 && k === 2 ? .3 : 0; box(0, .17 + k * .325, .305 + out / 2, .42, .3, .014 + out, c); box(0, .24 + k * .325, .325 + out, .14, .018, .02, STEEL, G); box(0, .17 + k * .325, .316 + out, .08, .04, .004, WHITE, G); }
  },
  cooler(box, cyl, ball) { box(0, .48, 0, .32, .96, .32, WHITE); cyl(0, 1.18, 0, .27, .38, .27, 0x4a6470); cyl(0, .98, 0, .12, .06, .12, 0x4a6470, G); box(0, .8, .17, .22, .16, .02, DARK, G); for (const a of [-.05, .05]) box(a, .8, .19, .025, .04, .04, a > 0 ? 0x7d2e28 : 0x2e4a7d, G); },
  cone(box, cyl) { box(0, .015, 0, .34, .03, .34, 0x23211f); cyl(0, .29, 0, .24, .52, .24, 0x8f4222, { taper: .2 }); cyl(0, .34, 0, .165, .1, .165, WHITE, { taper: .7, ghost: true }); },
  barrel(box, cyl, ball, quad, v) { const c = [0x5a3f2c, 0x37505a, 0x4b4e4b][v % 3]; cyl(0, .44, 0, .58, .86, .58, c); for (const y of [.02, .3, .58, .87]) cyl(0, y, 0, .61, .03, .61, c, G); },
  busstop(box, cyl, ball, quad) {
    cyl(0, 1.2, 0, .06, 2.4, .06, STEEL); cyl(0, .02, 0, .3, .04, .3, 0x3c3e3f); box(0, 2.2, .04, .46, .46, .03, 0x2e4460); quad(0, 2.2, .057, .42, .42, "bus"); box(0, 1.5, .04, .3, .42, .02, WHITE); quad(0, 1.5, .052, .27, .38, "times");
  },
  traffic(box, cyl, ball, quad, v) {
    cyl(0, 1.4, 0, .1, 2.8, .1, 0x2b3032); cyl(0, .05, 0, .24, .1, .24, 0x2b3032); box(0, 2.75, .12, .28, .82, .2, 0x1b1e1f);
    [0xb23a2a, 0xb98a2a, 0x3f9a62].forEach((c, k) => { ball(0, 3 - k * .25, .215, .17, .17, .05, c, { ghost: true, glow: k === v % 3 ? 1.3 : .05 }); });
  },
  arcade(box, cyl, ball, quad, v) {
    const c = [0x2a2440, 0x40201f, 0x1f3a38][v % 3];
    box(0, .5, 0, .66, 1, .76, c); box(0, 1.36, -.16, .66, .8, .44, c); box(0, 1.72, .02, .66, .16, .72, c);
    box(0, 1.05, .2, .6, .05, .36, DARK, { rx: .16 }); quad(0, 1.36, .068, .5, .42, v % 2 ? "static" : "game", { glow: .6, live: v % 2 ? 1 : 0 }); quad(0, 1.72, .382, .56, .12, "marquee", { glow: .55 });
    cyl(-.15, 1.13, .22, .022, .12, .022, STEEL, G); ball(-.15, 1.2, .22, .05, .05, .05, 0x8c2f2a, G); for (const a of [.06, .14, .22]) cyl(a, 1.09, .22, .045, .02, .045, 0xa5863a, G); box(0, .5, .386, .24, .26, .012, DARK, G);
  },
  bear(box, cyl, ball, quad, v) {
    const c = [0x6a4d33, 0x7d6a55, 0x5b4a5a][v % 3];
    ball(0, .15, 0, .24, .28, .2, c); ball(0, .35, .01, .19, .18, .18, c); ball(0, .33, .09, .09, .07, .08, CREAM, G);
    for (const a of [-1, 1]) { ball(a * .07, .43, 0, .07, .07, .04, c, G); ball(a * .12, .19, .06, .08, .17, .09, c, G); ball(a * .08, .05, .13, .1, .1, .2, c, G); ball(a * .035, .375, .093, .02, .02, .015, 0x050505, G); }
  },
  blocks(box, cyl, ball, quad, v) {
    [[-.13, .1, 0, .2], [.12, .1, .04, .3], [0, .3, .02, .12]].forEach(([x, y, z, a], k) => { box(x, y, z, .19, .19, .19, FADED[(k + v) % 6], { ry: a }); quad(x + Math.sin(a) * .097, y, z + Math.cos(a) * .097, .14, .14, "abc" + ((k + v) % 4), { ry: a }); });
  },
  curtain(box, cyl, ball, quad, v, len, high) {
    const c = [0x5a2726, 0x32444a, 0x6b6450][v % 3], n = Math.round(len / .14);
    for (let k = 0; k < n; k++) box(-len / 2 + (k + .5) * len / n, high / 2 + .02, k % 2 ? .06 : .1, len / n + .006, high, .07, c, G);
    box(0, high / 2, .08, len, high, .1, c, { hide: true }); cyl(0, high + .05, .08, .04, len + .2, .04, STEEL, { rz: Math.PI / 2, ghost: true });
  },
  lift(box, cyl, ball, quad, v) {
    for (const a of [-1, 1]) { box(a * .72, 1.12, .05, .16, 2.24, .1, 0x4b5052); box(a * .322, 1.05, .02, .63, 2.1, .04, 0x6c7274); }
    box(0, 2.24, .05, 1.6, .2, .1, 0x4b5052); quad(0, 2.24, .102, .3, .13, "floor" + (v % 3), { glow: .8 });
    box(1, 1.1, .015, .12, .26, .03, 0x4b5052); for (const y of [1.05, 1.15]) cyl(1, y, .034, .04, .012, .04, 0xd8a85a, { rx: Math.PI / 2, ghost: true, glow: y > 1.1 ? .9 : .06 });
  },
  shutter(box, cyl, ball, quad, v) {
    for (const a of [-1, 1]) box(a * 1.12, 1.15, .06, .1, 2.3, .12, 0x44494b);
    for (let k = 0; k < 17; k++) box(0, .07 + k * .13, k % 2 ? .035 : .045, 2.16, .125, .05, v % 2 ? 0x595f60 : 0x5e5448);
    box(0, 2.4, .13, 2.4, .3, .26, 0x44494b); box(0, .1, .09, .3, .03, .03, DARK, G);
  },
  /** A chair big enough to walk under: its legs stand on the corners of a cell (`len` apart). */
  gchair(box, cyl, ball, quad, v, len) {
    const c = WOOD[v % 4], k = len / .4, t = .055 * k;
    legs(box, len, len, .44 * k, t, c);
    box(0, .455 * k, 0, len + t * 1.3, .035 * k, len + t * 1.3, c);
    for (const a of [-1, 1]) box(a * len / 2, .73 * k, -len / 2, t, .52 * k, t * .9, c);
    for (const y of [.6, .74, .9]) box(0, y * k, -len / 2, len, .06 * k, .02 * k, c);
    for (const a of [-1, 1]) { box(a * len / 2, .3 * k, 0, t * .5, .04 * k, len, c); }
    box(0, .3 * k, -len / 2, len, .04 * k, t * .5, c);
  },
  gtable(box, cyl, ball, quad, v, len, high) {
    const c = WOOD[(v + 1) % 4], w = len * (high || 1);
    legs(box, w, len, 3.7, .42, c); box(0, 3.82, 0, w + .9, .24, len + .9, c);
    for (const a of [-1, 1]) { box(0, 3.5, a * len / 2, w, .4, .14, c); box(a * w / 2, 3.5, 0, .14, .4, len, c); }
  },
  /** Stuffed clouds on strings. */
  cloud(box, cyl, ball, quad, v, len) {
    const c = 0x9ba1a5;
    [[0, 0, 0, 1.3], [-.62, -.06, .1, .9], [.66, -.03, -.06, 1], [.24, .26, .1, .85], [-.3, .22, -.12, .8], [1.12, -.1, .05, .6], [-1.08, -.13, 0, .55]].forEach(([x, y, z, k]) => ball(x, y, z, k, k * .62, k * .8, c));
    for (const x of [-.6, .7]) cyl(x, .2 + len / 2, 0, .006, len, .006, DARK, G);
  },
  moon(box, cyl, ball, quad, v, len) { ball(0, 0, 0, 1.7, 1.7, 1.7, 0xcbbd98, { glow: .42 }); cyl(0, .85 + len / 2, 0, .012, len, .012, DARK, G); },
  /** Gable roof over a house of len x high metres, sitting on its wall tops. */
  gable(box, cyl, ball, quad, v, len, high, tri) {
    const c = [0x4e2a24, 0x33393b, 0x4a4132][v % 3], rise = high * .34, a = Math.atan2(rise, high / 2), s = Math.hypot(rise, high / 2) + .35;
    for (const k of [-1, 1]) {
      box(0, rise / 2 - .06, k * (high / 4 + .06), len + .7, .1, s, c, { rx: k * a, ghost: true });
      for (let q = 0; q < 5; q++) box(0, rise * (1 - (q + .5) / 5) / 2, k * high / 2 * (q + .5) / 5, len, Math.max(.1, rise * (1 - (q + .5) / 5)), high / 10, c, { hide: true });
    }
    for (const e of [-1, 1]) tri(e * (len / 2 - .05), rise / 2 - .03, 0, .1, rise - .06, high, CREAM, G);
    cyl(0, rise + .02, 0, .14, len + .72, .14, c, { rz: Math.PI / 2, ghost: true });
    box(len * .28, rise + .25, -high * .12, .4, .9, .4, 0x4a3a33);
  },
  // ── Out of doors, and other things that ought not to be inside ────────────────────────
  /** A storybook tree, `high` metres tall. */
  rtree(box, cyl, ball, quad, v, len, high) {
    const h = high || 4, c = [0x5f9a44, 0x7bb04c, 0x3f7f4c, 0xc98a3a, 0xd58fa0, 0x4f8f7a][v % 6], k = h * .24, w = { mv: [3, 0, 0, 0, .012, .5] };
    cyl(0, h * .3, 0, .16 + h * .035, h * .62, .16 + h * .035, 0x6b4a30, { taper: .7 });
    if (v % 3 === 2) for (const [y, r] of [[.52, 1.1], [.74, .82], [.93, .5]]) ball(0, h * y, 0, k * 2 * r, k * 1.5 * r, k * 2 * r, c, G);
    else { ball(0, h * .74, 0, k * 2.1, k * 2, k * 2.1, c, G); if (v % 2) { ball(k * .8, h * .58, k * .2, k * 1.1, k, k * 1.1, c, G); ball(-k * .7, h * .62, -k * .4, k, k * .9, k, c, G); } }
    if (v % 7 === 4) for (let q = 0; q < 6; q++) { const a = q * 2.4, b = h * (.62 + (q % 3) * .1); ball(Math.cos(a) * k * .98, b, Math.sin(a) * k * .98, .15, .15, .15, 0xb23a2a, G); }
  },
  /** A tree trunk that goes up past where you can see. */
  trunk(box, cyl, ball, quad, v, len, high) {
    const r = [.42, .6, .82][v % 3], c = [0x3d3026, 0x4a3d31, 0x34302a][v % 3]; cyl(0, high / 2, 0, r, high, r, c, { taper: .86 });
    for (let k = 0; k < 5; k++) { const a = k * 1.257 + v; box(Math.cos(a) * r * .55, .12, Math.sin(a) * r * .55, .16, .34, r * 1.1, c, { ry: -a + Math.PI / 2, rx: .5, ghost: true }); }
    for (let k = 0; k < 4; k++) { const a = k * 2.1 + v, y = 3.2 + k * 1.3; if (y < high - .4) cyl(Math.cos(a) * r * .8, y, Math.sin(a) * r * .8, .07, 1.3, .07, c, { rz: Math.cos(a) * -1.1, rx: Math.sin(a) * 1.1, ghost: true, taper: .4 }); }
  },
  pine(box, cyl, ball, quad, v, len, high) { const h = high || 4, c = [0x2f5f3c, 0x3f7048, 0x9fb8bc][v % 3]; cyl(0, h * .1, 0, .22, h * .22, .22, 0x5a4030); for (let k = 0; k < 4; k++) { const w = h * .46 * (1 - k * .21); cyl(0, h * (.28 + k * .19), 0, w, h * .27, w, c, { taper: .12, ghost: k > 0 }); } },
  palm(box, cyl, ball, quad, v) {
    for (let k = 0; k < 9; k++) cyl(Math.sin(k * .16) * .5, .25 + k * .46, 0, .26 - k * .012, .48, .26 - k * .012, k % 2 ? 0x8a6a48 : 0x7a5c3e);
    for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283 + v; for (let q = 0; q < 3; q++) box(.5 + Math.cos(a) * (.4 + q * .58), 4.35 - q * q * .17, Math.sin(a) * (.4 + q * .58), .62, .025, .34 - q * .08, 0x4f8a48, { ry: -a, rz: -.1 - q * .3, ghost: true, mv: [1, .5, 4.3, 0, .035, .7] }); }
    for (const a of [0, 2, 4]) ball(.5 + Math.cos(a) * .18, 4.12, Math.sin(a) * .18, .2, .24, .2, 0x5a4024, G);
  },
  fence(box, cyl, ball, quad, v, len) { const c = [0xdad6c8, 0x8a6a48][v % 2], n = Math.round(len / .3); for (const y of [.32, .74]) box(0, y, -.02, len, .07, .03, c, G); for (let k = 0; k < n; k++) { const x = -len / 2 + (k + .5) * len / n; box(x, .46, .015, .1, .92, .025, c, G); box(x, .94, .015, .071, .071, .024, c, { rz: Math.PI / 4, ghost: true }); } box(0, .5, 0, len, 1, .08, c, { hide: true }); },
  /** The sun, on a pole. It has a face, and the face has gone. */
  sunstick(box, cyl, ball, quad, v, len, high) {
    const h = high || 5; cyl(0, h / 2 - .5, -.1, .14, h - 1, .14, 0x6b5a44); cyl(0, h, 0, 2.2, .1, 2.2, 0xe8b23a, { rx: Math.PI / 2, glow: 1.1, ghost: true });
    for (let k = 0; k < 14; k++) { const a = k / 14 * 6.283; box(Math.cos(a) * 1.42, h + Math.sin(a) * 1.42, -.03, .5, .16, .05, 0xe89a2a, { rz: a, glow: .8, ghost: true, mv: [4, 0, h, 0, 1, .16] }); }
    for (const a of [-1, 1]) cyl(a * .38, h + .2, .06, .2, .02, .2, 0x3a2412, { rx: Math.PI / 2, ghost: true });
  },
  /** Scenery: a flat cut from board, painted, held up from behind. v: tree, house, hill, cow without a head, cloud. */
  cutout(box, cyl, ball, quad, v) {
    const disc = (x, y, r, c, z = 0) => cyl(x, y, z, r * 2, .035, r * 2, c, { rx: Math.PI / 2 }), k = v % 5;
    if (k === 0) { box(0, .8, 0, .34, 1.6, .035, 0x7a5636); disc(0, 2.3, .85, 0x5f9a44); disc(-.6, 1.9, .55, 0x5f9a44); disc(.62, 2, .58, 0x5f9a44); }
    else if (k === 1) { box(0, 1, 0, 2.2, 2, .035, 0xc9a08a); box(0, 2.3, .002, 1.62, 1.62, .034, 0x8a3a30, { rz: Math.PI / 4, ghost: true }); box(0, .7, .03, .6, 1.4, .02, 0x3f5f7a, G); for (const a of [-.72, .72]) box(a, 1.35, .03, .46, .46, .02, 0xe8d88a, { ghost: true, glow: .35 }); }
    else if (k === 2) { for (const [x, r] of [[-1, .9], [0, 1.2], [1.1, .8]]) disc(x, .1, r, 0x7bb04c); }
    else if (k === 3) { box(0, .95, 0, 1.3, .7, .035, 0xe0dccf); for (const a of [-.5, -.3, .35, .55]) box(a, .35, 0, .13, .7, .035, 0xe0dccf); disc(.25, 1.05, .2, 0x23211f, .012); disc(-.3, .85, .16, 0x23211f, .012); box(-.72, 1.05, 0, .05, .5, .03, 0x23211f, { rz: .3, ghost: true }); }
    else { for (const [x, y, r] of [[-.8, 2.6, .5], [0, 2.8, .7], [.8, 2.6, .52], [.3, 2.45, .5]]) disc(x, y, r, 0xe8ecea); cyl(0, 1.1, -.04, .06, 2.2, .06, 0x6b5a44); }
    box(0, .6, -.42, .06, 1.35, .04, 0x9a7a50, { rx: .6, ghost: true }); box(0, .03, -.4, .06, .05, .8, 0x9a7a50, G);
  },
  parasol(box, cyl, ball, quad, v) { cyl(0, 1.15, 0, .05, 2.3, .05, 0xc9bfa4); for (let k = 0; k < 8; k++) { const a = (k + .5) / 8 * 6.283; box(Math.cos(a) * .58, 2.2, Math.sin(a) * .58, 1.1, .025, .86, k % 2 ? 0xe0dccf : [0xc04a3a, 0x3f7fa0, 0xd09a3a][v % 3], { ry: -a, rz: -.3, ghost: true }); } ball(0, 2.42, 0, .09, .09, .09, 0xc9bfa4, G); },
  lounger(box, cyl, ball, quad, v) { const c = [0xc04a3a, 0x3f7fa0, 0xd09a3a][v % 3]; legs(box, .56, 1.2, .3, .04, 0xc9bfa4); for (let k = 0; k < 9; k++) box(0, .32, -.5 + k * .14, .6, .02, .1, k % 2 ? 0xe0dccf : c); for (let k = 0; k < 5; k++) box(0, .42 + k * .11, -.62 - k * .075, .6, .1, .02, k % 2 ? 0xe0dccf : c, { rx: -.6 }); },
  beachball(box, cyl, ball) { ball(0, .26, 0, .52, .52, .52, 0xe0dccf); ball(.03, .28, .03, .5, .5, .5, 0xc04a3a, G); ball(-.04, .3, -.02, .49, .49, .49, 0x3f7fa0, G); },
  car(box, cyl, ball, quad, v) {
    const c = [0x6a2f2a, 0x3c4f63, 0x6f6a58, 0x3f5a48, 0x8a7a48][v % 5];
    box(0, .55, 0, 1.68, .5, 4.1, c); box(0, .98, -.2, 1.44, .5, 2.1, c); box(0, 1.0, .87, 1.3, .44, .03, 0x11161a, { rx: -.35, ghost: true }); box(0, 1.0, -1.27, 1.3, .42, .03, 0x11161a, { rx: .3, ghost: true });
    for (const a of [-1, 1]) { box(a * .722, 1.02, -.2, .012, .34, 1.8, 0x11161a, G); for (const z of [-1.28, 1.28]) { cyl(a * .76, .33, z, .66, .22, .66, 0x141414, { rz: Math.PI / 2, ghost: true }); cyl(a * .875, .33, z, .34, .012, .34, STEEL, { rz: Math.PI / 2, ghost: true }); } box(a * .6, .64, 2.055, .3, .15, .02, 0xd8d2b8, { ghost: true, glow: v % 4 === 1 ? 1.2 : .1 }); box(a * .62, .66, -2.055, .26, .13, .02, 0x8a1f1a, { ghost: true, glow: v % 4 === 1 ? .8 : .05 }); }
    box(0, .36, 2.04, 1.6, .16, .1, 0x2a2c2e, G); box(0, .36, -2.04, 1.6, .16, .1, 0x2a2c2e, G);
  },
  bigflower(box, cyl, ball, quad, v, len, high) { const h = high || 2.6, c = [0xc85a6a, 0xd8b03a, 0x8a6ac0, 0xe0dccf, 0xd07a3a][v % 5]; cyl(0, h / 2, 0, .1, h, .1, 0x4f8a48); for (const a of [-1, 1]) box(a * .3, h * .35, 0, .6, .03, .24, 0x4f8a48, { rz: a * .6, ghost: true }); for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; ball(Math.cos(a) * .46, h, Math.sin(a) * .46, .52, .12, .34, c, { ry: -a, ghost: true }); } ball(0, h + .04, 0, .48, .24, .48, 0x5a3a1c, G); },
  toadstool(box, cyl, ball, quad, v, len, high) {
    const h = high || 1.6, k = h / 1.6; cyl(0, h * .4, 0, .34 * k, h * .8, .34 * k, 0xd8d0b8, { taper: .7 }); ball(0, h * .84, 0, 1.5 * k, .72 * k, 1.5 * k, [0xa8322a, 0xb8863a, 0x7a5aa0][v % 3], { ghost: true }); if (k < 1.3) cyl(0, h * .9, 0, 1.1 * k, .3 * k, 1.1 * k, 0, { hide: true });
    for (let q = 0; q < 9; q++) { const a = q * 2.4, r = (.2 + (q % 3) * .2) * k; ball(Math.cos(a) * r, h * .84 + .36 * k * Math.sqrt(Math.max(0, 1 - (r / (.75 * k)) ** 2)), Math.sin(a) * r, .17 * k, .05 * k, .17 * k, 0xe4e0d2, G); }
  },
  /** Nobody in particular. */
  bust(box, cyl, ball, quad, v) { const c = [0xc9c5b8, 0x3a3a3c, 0x8a7a50][v % 3]; box(0, .5, 0, .5, 1, .5, c); box(0, 1.03, 0, .6, .06, .6, c); cyl(0, 1.16, 0, .26, .2, .26, c, { taper: 1.3 }); ball(0, 1.32, 0, .56, .26, .32, c); cyl(0, 1.48, 0, .15, .2, .15, c, G); ball(0, 1.7, .01, .24, .33, .27, c); },
  bigbust(box, cyl, ball, quad, v) { const c = [0xc9c5b8, 0x8a8a86][v % 2]; box(0, .3, 0, 2.2, .6, 1.8, c); cyl(0, .9, 0, .9, .8, .9, c); ball(0, 2.25, .05, 1.5, 2.1, 1.7, c); ball(0, 2.1, .88, .24, .5, .3, c, G); for (const a of [-1, 1]) { ball(a * .74, 2.15, 0, .16, .42, .3, c, G); ball(a * .3, 2.42, .74, .36, .2, .2, 0x2a2926, G); } box(0, 1.62, .78, .5, .05, .1, 0x3a3834, G); },
  fountain(box, cyl, ball, quad, v) { const c = 0xa8a498; cyl(0, .22, 0, 2.2, .44, 2.2, c); cyl(0, .43, 0, 1.96, .05, 1.96, 0x1e3a40, G); cyl(0, .8, 0, .26, 1.1, .26, c); cyl(0, 1.36, 0, 1.05, .14, 1.05, c, { taper: 1.25 }); cyl(0, 1.445, 0, 1.1, .02, 1.1, 0x1e3a40, G); cyl(0, 1.7, 0, .14, .6, .14, c); ball(0, 2.06, 0, .24, .24, .24, c); },
  ruin(box, cyl, ball, quad, v) { const c = 0xb4ae9e, h = [1.1, 2.4, 3.6, 1.7][v % 4]; box(0, .1, 0, 1, .2, 1, c); cyl(0, .3, 0, .84, .2, .84, c); cyl(0, .4 + h / 2, 0, .66, h, .66, c); for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283; cyl(Math.cos(a) * .325, .4 + h / 2, Math.sin(a) * .325, .07, h, .07, c, G); } if (v % 4 === 2) box(0, h + .48, 0, .96, .18, .96, c, G); else cyl(.05, .4 + h, 0, .6, .16, .6, c, { rz: .22, ghost: true }); },
  lighthouse(box, cyl, ball, quad, v) { for (let k = 0; k < 6; k++) cyl(0, .5 + k, 0, 1.9 - k * .17, 1.01, 1.9 - k * .17, k % 2 ? 0xb03a30 : 0xdcd8cc, { taper: .91 }); cyl(0, 6.08, 0, 1.4, .12, 1.4, 0x2f3436); cyl(0, 6.5, 0, .62, .75, .62, 0xffe2a0, { glow: 1.4, ghost: true }); cyl(0, 7.05, 0, 1, .42, 1, 0xb03a30, { taper: .05, ghost: true }); box(0, 1, .94, .6, 1.5, .1, 0x3f5f7a); box(0, 6.5, .9, .3, .24, 1.6, 0xffe2a0, { glow: .16, ghost: true, mv: [2, 0, 6.5, 0, 1, .5] }); },
  windmill(box, cyl, ball, quad, v) { cyl(0, 1.7, 0, 1.9, 3.4, 1.9, 0xd4ccb8, { taper: .62 }); cyl(0, 3.7, 0, 1.36, .7, 1.36, 0x7a3a2c, { taper: .1, ghost: true }); box(0, .85, .86, .62, 1.7, .16, 0x4a6a58); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; box(Math.sin(a) * 1.05, 3.1 + Math.cos(a) * 1.05, .92, .34, 1.8, .03, 0xe0dccf, { rz: -a, ghost: true, mv: [4, 0, 3.1, 0, 1, .45] }); } cyl(0, 3.1, .82, .12, .3, .12, 0x4a3a2c, { rx: Math.PI / 2, ghost: true }); },
  /** A wheel nobody is on, turning. */
  ferris(box, cyl, ball, quad, v) {
    const R = 3.2, Y = 3.9, m = { ghost: true, mv: [4, 0, Y, 0, 1, .13] };
    for (const z of [-.55, .55]) { for (const a of [-1, 1]) box(a * .85, Y / 2, z * 1.25, .12, Y + .3, .12, 0xc9bfa4, { rz: a * .42, ghost: true }); for (let k = 0; k < 16; k++) { const a = (k + .5) / 16 * 6.283; box(Math.cos(a) * R, Y + Math.sin(a) * R, z, .07, 1.3, .07, 0xc04a3a, { rz: a, ...m }); } for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI; box(0, Y, z, .05, R * 2, .04, 0xd8d2b8, { rz: a, ...m }); } }
    cyl(0, Y, 0, .24, 1.7, .24, 0x4b5052, { rx: Math.PI / 2, ghost: true });
    for (let k = 0; k < 8; k++) { const a = (k + .5) / 8 * 6.283; box(Math.cos(a) * R, Y + Math.sin(a) * R, 0, .6, .5, .74, [0xd09a3a, 0x3f7fa0, 0x5f9a44, 0xc04a3a][k % 4], m); ball(Math.cos(a) * (R + .16), Y + Math.sin(a) * (R + .16), .6, .1, .1, .1, 0xffe2a0, { glow: .9, ...m }); }
    for (const a of [-1, 1]) for (let k = 0; k < 5; k++) box(a * (1.62 - k * .35), .35 + k * .75, 0, .34, .78, 1.5, 0, { hide: true });
  },
  carousel(box, cyl, ball, quad, v) {
    const m = { ghost: true, mv: [2, 0, 0, 0, 1, .22] }; cyl(0, .09, 0, 3.3, .18, 3.3, 0x7a2f3a); cyl(0, 1.5, 0, .5, 2.7, .5, 0xd8b03a); cyl(0, 3.1, 0, 3.6, .7, 3.6, 0xc85a5a, { taper: .08, ghost: true }); cyl(0, 2.7, 0, 3.6, .16, 3.6, 0xe0dccf, G);
    for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283, x = Math.cos(a) * 1.25, z = Math.sin(a) * 1.25, y = .75 + (k % 2) * .25; cyl(x, 1.4, z, .035, 2.5, .035, 0xd8b03a, m); ball(x, y, z, .24, .28, .7, [0xe0dccf, 0x5a4030, 0x8a8a86][k % 3], { ry: -a, ...m }); ball(x + Math.sin(a) * -.36, y + .28, z + Math.cos(a) * .36, .15, .34, .22, [0xe0dccf, 0x5a4030, 0x8a8a86][k % 3], { ry: -a, ...m }); }
    for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283; ball(Math.cos(a) * 1.82, 2.7, Math.sin(a) * 1.82, .09, .09, .09, 0xffe2a0, { glow: k % 3 ? 1 : .05, ghost: true }); }
  },
  /** Something for a very large child, hung from the ceiling, going round. */
  mobile(box, cyl, ball, quad, v, len) { const m = { ghost: true, mv: [2, 0, 0, 0, 1, .3] }; cyl(0, len / 2, 0, .012, len, .012, DARK, G); for (const a of [0, Math.PI / 2]) box(0, 0, 0, 2.4, .04, .05, 0xc9a878, { ry: a, ...m }); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, x = Math.cos(a) * 1.15, z = Math.sin(a) * 1.15, d = .5 + (k % 2) * .35; cyl(x, -d / 2, z, .008, d, .008, DARK, m); if (k % 2) ball(x, -d - .2, z, .42, .42, .42, 0xe8d28a, { glow: .5, ...m }); else for (const q of [0, Math.PI / 4]) box(x, -d - .2, z, .34, .34, .06, 0xc85a6a, { rz: q, ...m }); } },
  fan(box, cyl, ball, quad, v, len) { cyl(0, len / 2, 0, .04, len, .04, 0x4b4a46, G); cyl(0, -.05, 0, .26, .16, .26, 0x4b4a46, G); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + .3; box(Math.cos(a) * .55, -.05, Math.sin(a) * .55, .8, .015, .17, 0x6d5338, { ry: -a, rx: .12, ghost: true, mv: [2, 0, 0, 0, 1, 1.9] }); } ball(0, -.18, 0, .2, .16, .2, 0xe8d8b0, { glow: .5, ghost: true }); },
  /** A pendulum from somewhere far above. */
  pendulum(box, cyl, ball, quad, v, len) { const m = { ghost: true, mv: [5, 0, len, 0, .3, Math.sqrt(9.8 / Math.max(2, len)) ] }; cyl(0, len / 2, 0, .035, len, .035, 0x8a6a2c, m); cyl(0, 0, 0, 1, .16, 1, 0xa8843a, { rx: Math.PI / 2, ...m }); cyl(0, 0, 0, .7, .2, .7, 0x8a6a2c, { rx: Math.PI / 2, ...m }); },
  airballoon(box, cyl, ball, quad, v, len) { const m = { ghost: true, mv: [3, 0, 0, 0, .12, .45] }, c = [0xc85a5a, 0xd09a3a, 0x3f7fa0][v % 3]; ball(0, 1.9, 0, 2.7, 3, 2.7, c, m); for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; box(Math.cos(a) * 1.28, 2, Math.sin(a) * 1.28, .14, 1.5, .1, 0xe0dccf, { ry: -a, ...m }); } for (const a of [-1, 1]) for (const b of [-1, 1]) cyl(a * .22, .15, b * .22, .012, .9, .012, DARK, m); box(0, -.5, 0, .6, .44, .6, 0x8a6a48, m); cyl(0, 3.4 + len / 2, 0, .01, len, .01, DARK, G); },
  /** Chess pieces taller than you. v: king, queen, bishop, castle, pawn; the colour by the half. */
  chess(box, cyl, ball, quad, v) {
    const c = v % 2 ? 0x1c1a1b : 0xd8d2c0, k = (v >> 1) % 5, h = [3, 2.8, 2.4, 1.9, 1.7][k]; cyl(0, .13, 0, 1.15, .26, 1.15, c); cyl(0, .34, 0, .95, .18, .95, c, { taper: .8 }); cyl(0, .4 + h * .35, 0, .66, h * .7, .66, c, { taper: .58 }); cyl(0, .42 + h * .7, 0, .72, .12, .72, c); const y = .48 + h * .7;
    if (k === 4) ball(0, y + .3, 0, .68, .68, .68, c); else if (k === 3) { cyl(0, y + .25, 0, .78, .5, .78, c); for (let q = 0; q < 5; q++) { const a = q / 5 * 6.283; box(Math.cos(a) * .3, y + .58, Math.sin(a) * .3, .2, .18, .2, c, { ry: -a, ghost: true }); } }
    else if (k === 2) { ball(0, y + .4, 0, .54, .86, .54, c); ball(0, y + .87, 0, .15, .15, .15, c, G); } else { cyl(0, y + .3, 0, .46, .6, .46, c, { taper: 1.45 }); if (k) { for (let q = 0; q < 8; q++) { const a = q / 8 * 6.283; ball(Math.cos(a) * .29, y + .64, Math.sin(a) * .29, .15, .15, .15, c, G); } ball(0, y + .72, 0, .22, .22, .22, c, G); } else { box(0, y + .86, 0, .1, .46, .1, c, G); box(0, y + .9, 0, .32, .1, .1, c, G); } }
  },
  domino(box, cyl, ball, quad, v) { box(0, 1.1, 0, 1.1, 2.2, .28, 0x1c1b1c); box(0, 1.1, .142, .96, .03, .008, WHITE, G); const dots = [[[0, 0]], [[-1, 1], [1, -1]], [[-1, 1], [0, 0], [1, -1]], [[-1, 1], [1, 1], [-1, -1], [1, -1]], [[-1, 1], [1, 1], [-1, -1], [1, -1], [0, 0]]]; for (const [q, y] of [[v % 5, 1.62], [(v * 3 + 1) % 5, .56]]) for (const [a, b] of dots[q]) cyl(a * .26, y + b * .26, .143, .15, .012, .15, WHITE, { rx: Math.PI / 2, ghost: true }); },
  crayon(box, cyl, ball, quad, v) { const c = [0xb03a30, 0x3f7fa0, 0xd0a03a, 0x5f9a44, 0x8a5aa0][v % 5]; cyl(0, 1.1, 0, .5, 2.2, .5, c); cyl(0, 1.1, 0, .52, 1.5, .52, 0xd8cfb4, G); cyl(0, 1.75, 0, .525, .06, .525, DARK, G); cyl(0, .45, 0, .525, .06, .525, DARK, G); cyl(0, 2.42, 0, .42, .44, .42, c, { taper: .3 }); },
  bigblock(box, cyl, ball, quad, v) { box(0, .6, 0, 1.2, 1.2, 1.2, 0xb39c70); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; quad(Math.sin(a) * .606, .6, Math.cos(a) * .606, .96, .96, "abc" + ((v + k) % 4), { ry: a }); } },
  /** Stairs that were going to go somewhere. `high` steps. */
  nowhere(box, cyl, ball, quad, v, len, high) { const n = high || 9, c = [0x8f8d84, 0x6d5338, 0x5a2320][v % 3]; for (let k = 0; k < n; k++) box(0, (k + 1) * .125, n * .15 - k * .3, 1.2, (k + 1) * .25, .3, c); for (const a of [-1, 1]) { cyl(a * .57, n * .125 + .9, 0, .05, Math.hypot(n * .25, n * .3), .05, STEEL, { rx: -Math.atan2(n * .3, n * .25), ghost: true }); for (const k of [0, n - 1]) cyl(a * .57, (k + 1) * .25 + .45, n * .15 - k * .3, .04, .9, .04, STEEL, G); } },
  signpost(box, cyl, ball, quad, v) { cyl(0, 1.4, 0, .1, 2.8, .1, 0x5a4636); for (let k = 0; k < 4; k++) { const a = k * 1.9 + v; box(Math.sin(a) * .4, 2.6 - k * .34, Math.cos(a) * .4, .05, .22, .9, 0xc9b68a, { ry: a, ghost: true }); } },
  tent(box, cyl, ball, quad, v, len, high, tri) { const c = [0xc89a3a, 0x4f7a5a, 0xa84a3a][v % 3]; tri(0, .8, 0, 2.2, 1.6, 2, c); tri(1.105, .62, 0, .02, 1.2, 1.1, 0x14120f, G); },
  boat(box, cyl, ball, quad, v) { const c = [0x3f6a80, 0x8a3a30][v % 2]; for (let k = 0; k < 7; k++) { const w = .5 + .5 * Math.sin((k + .8) / 7.4 * Math.PI); for (const a of [-1, 1]) box(a * w * .62, .34, -1.35 + k * .45, .07, .56, .5, c, { rz: a * -.25 }); box(0, .1, -1.35 + k * .45, w, .07, .46, 0x9a7a50); } for (const z of [-.5, .6]) box(0, .42, z, 1.1, .05, .26, 0x9a7a50); box(.3, .6, .1, .05, .04, 2.4, 0xc9b68a, { ry: .4, rx: .12, ghost: true }); },
  phonepole(box, cyl, ball, quad, v, len, high) { const h = high || 6; cyl(0, h / 2, 0, .24, h, .24, 0x4a3a2c); for (const y of [h - .4, h - 1]) { box(0, y, 0, 1.9, .12, .1, 0x4a3a2c); for (const a of [-.8, -.4, .4, .8]) cyl(a, y + .12, 0, .07, .14, .07, 0x8ab0a8, G); } },
  tomb(box, cyl, ball, quad, v) { const c = [0x7d7d78, 0x5f625e][v % 2]; box(0, .42, 0, .7, .84, .14, c); cyl(0, .84, 0, .7, .14, .7, c, { rx: Math.PI / 2, ghost: true }); box(0, .04, .5, .8, .08, 1.1, 0x3f4a35, G); },
  goal(box, cyl) { for (const a of [-1, 1]) { cyl(a * 1.3, 1, 0, .08, 2, .08, WHITE); cyl(a * 1.3, 1, -.4, .04, 2.1, .04, WHITE, { rx: .38, ghost: true }); } cyl(0, 2, 0, .08, 2.68, .08, WHITE, { rz: Math.PI / 2, ghost: true }); },
  telescope(box, cyl) { for (let k = 0; k < 3; k++) { const a = k * 2.094; cyl(Math.cos(a) * .25, .6, Math.sin(a) * .25, .04, 1.25, .04, 0x5a4636, { rz: Math.cos(a) * .38, rx: Math.sin(a) * -.38 }); } cyl(0, 1.4, .15, .16, 1.1, .16, 0x8a6a2c, { rx: 1, ghost: true }); },
  /** A slide from a high place into water: `high` metres, winding down round its pole. */
  helter(box, cyl, ball, quad, v, len, high) { const h = high || 5, c = [0xd0b03a, 0x3f8fa8, 0xc85a5a][v % 3]; cyl(0, h / 2, 0, 1.1, h, 1.1, 0xdcd8cc); for (let k = 0; k < 8; k++) cyl(0, h * (k + .5) / 8, 0, 1.12, .1, 1.12, k % 2 ? c : 0xb03a30, G); cyl(0, h + .4, 0, 1.5, .9, 1.5, 0xb03a30, { taper: .04, ghost: true }); const n = Math.round(h * 9); for (let k = 0; k < n; k++) { const a = k * .28, y = h * .92 * (1 - k / n) + .1; box(Math.cos(a) * .95, y, Math.sin(a) * .95, .74, .05, .36, c, { ry: -a, ghost: true }); box(Math.cos(a) * 1.3, y + .13, Math.sin(a) * 1.3, .05, .26, .4, c, { ry: -a, ghost: true }); } },
  /** Many small doors in one frame, one behind the other. */
  nested(box, cyl, ball, quad, v) { for (let k = 0; k < 5; k++) { const s = 1 - k * .19, z = k * .05, c = WOOD[(v + k) % 4]; box(0, 1.1 * s, z, 1.06 * s, 2.2 * s, .05, c, k ? G : {}); box(0, 1.08 * s, z + .028, .9 * s, 2.04 * s, .01, 0x15110d, G); } },
  ember(box, cyl, ball) { cyl(0, .02, 0, .2, .02, .2, 0x3a3834, G); cyl(0, .08, 0, .07, .12, .07, 0xd8d0b8, G); ball(0, .17, 0, .035, .07, .035, 0xffc873, { ghost: true, glow: 2 }); },
  // ── Made up ──
  // Furniture nobody designed: every realm (maze-realms.js) has a number, and its number says how all its things are
  // built, so they belong to each other and to nowhere else. v & 3 tells one piece from the next.
  mseat(box, cyl, ball, quad, v) {
    const { s, c, d, leg, q } = design(v), r = s(11), w = .4 + r() * .34, deep = .4 + r() * .2, h = .36 + r() * .2, back = r.int(0, 6), tall = .3 + r() * (r() < .25 ? 1.5 : .5), round = r() < .4;
    under(box, cyl, leg, w, deep, h, d, s(12));
    if (round) cyl(0, h + .03, 0, w, .06, deep, c); else box(0, h + .03, 0, w, .06, deep, c);
    if (r() < .4) box(0, h + .1, 0, w * .86, .09, deep * .86, q[(v & 3) % 3]);
    const y = h + .06, z = -deep / 2 + .03;
    if (back === 1) box(0, y + tall / 2, z, w, tall, .05, c);
    else if (back === 2) { const n = r.int(3, 6); for (let k = 0; k < n; k++) cyl((k / (n - 1) - .5) * (w - .06), y + tall / 2, z, .028, tall, .028, d); box(0, y + tall, z, w, .07, .045, c); }
    else if (back === 3) { for (const a of [-1, 1]) box(a * (w / 2 - .025), y + tall / 2, z, .05, tall, .05, d); const n = r.int(2, 4); for (let k = 0; k < n; k++) box(0, y + tall * (k + .8) / n, z, w - .06, tall / n * .45, .03, c); }
    else if (back === 4) { cyl(0, y + tall * .5, z, .06, tall, .06, d); cyl(0, y + tall, z, w * .9, .05, w * .9, c, { rx: Math.PI / 2 }); }
    else if (back === 5) for (const a of [-1, 0, 1]) box(a * w * .32, y + tall * (a ? .4 : .5), z, w * .29, tall * (a ? .8 : 1), .06, a ? c : q[0]);
    else if (back === 6) box(0, y + tall * .35, z + .04, w, tall * .7, .12, q[1]);
    if (back && r() < .35) for (const a of [-1, 1]) { box(a * (w / 2 + .02), y + .2, 0, .05, .05, deep * .9, d); box(a * (w / 2 + .02), y + .08, deep * .35, .05, .24, .05, d); }
  },
  mtable(box, cyl, ball, quad, v) {
    const { s, c, d, leg, q } = design(v), r = s(21), round = r() < .4, w = round ? .7 + r() * .5 : .9 + r() * .8, deep = round ? w : .55 + r() * .3, h = [.42, .74, .74, .92][r.int(0, 3)], t = .03 + r() * .08;
    under(box, cyl, leg, w * .86, deep * .8, h, d, s(22));
    if (round) cyl(0, h + t / 2, 0, w, t, w, c); else box(0, h + t / 2, 0, w, t, deep, c);
    if (r() < .3) box(0, h * .35, 0, w * .7, .03, deep * .6, d);
    const y = h + t; let x = -w * .3;
    for (let k = 0; k < (v & 3); k++) { const e = .08 + r() * .14, f = .07 + r() * .3, o = q[k % 3]; if (r() < .5) cyl(x, y + f / 2, (r() - .5) * deep * .5, e, f, e, o); else if (r() < .6) box(x, y + f / 2, (r() - .5) * deep * .5, e, f, e, o); else ball(x, y + e / 2, (r() - .5) * deep * .5, e, e, e, o); x += w * .28; }
  },
  mstore(box, cyl, ball, quad, v) {
    const { s, c, d, q } = design(v), r = s(31), w = .6 + r() * .8, h = .8 + r() * 1.5, deep = .34 + r() * .22, nx = r.int(1, 4), ny = r.int(2, 6), kind = r.int(0, 3), foot = r() < .5 ? .1 : .02;
    if (kind === 3) {   // open shelves
      for (const a of [-1, 1]) box(a * (w / 2 - .02), h / 2, 0, .04, h, deep, d); box(0, h / 2, -deep / 2 + .012, w - .06, h, .024, d);
      for (let k = 0; k <= Math.min(4, ny); k++) { const y = .04 + (h - .06) * k / Math.min(4, ny); box(0, y, 0, w - .08, .03, deep - .03, c); if (k < Math.min(4, ny) && (k + v & 3) % 4) { const e = .12 + r() * .1; if (k % 2) box((r() - .5) * w * .5, y + e / 2 + .016, 0, e * 1.4, e, e, q[k % 3], G); else cyl((r() - .5) * w * .5, y + e / 2 + .016, 0, e, e, e, q[k % 3], G); } }
      return;
    }
    box(0, foot + (h - foot) / 2, 0, w, h - foot, deep, c); if (foot > .05) box(0, foot / 2, -.02, w * .84, foot, deep * .8, d);
    const cw = w / nx, ch = (h - foot) / ny, open = (v & 3) === 3 ? r.int(0, nx * ny - 1) : -1;
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
      const px = -w / 2 + cw * (x + .5), py = foot + ch * (y + .5), out = y * nx + x === open ? .16 : 0;
      if (nx * ny <= 14) box(px, py, deep / 2 + .008 + out / 2, cw - .03, ch - .03, .016 + out, out ? d : (x + y) % 2 && kind === 1 ? q[0] : c, G);
      if (kind === 2) cyl(px, py, deep / 2 + .024 + out, .03, .024, .03, d, { rx: Math.PI / 2, ghost: true }); else box(px, py + ch * .3, deep / 2 + .024 + out, cw * .3, .014, .02, d, G);
    }
    if (r() < .4) box(0, h + .02, 0, w + .06, .04, deep + .05, d);
  },
  msmall(box, cyl, ball, quad, v) {   // a little pile of shapes that means something to somebody
    const { s, c, d, q } = design(v), r = s(41 + (v & 3)), n = r.int(2, 4); let y = 0, w = .26 + r() * .2;
    for (let k = 0; k < n; k++) { const t = r.int(0, 3), h = w * (.4 + r() * .8), o = [c, q[0], d, q[1]][(k + v) & 3]; if (t === 0) box(0, y + h / 2, 0, w, h, w, o, k ? { ry: r() * 1.4 } : {}); else if (t === 1) cyl(0, y + h / 2, 0, w, h, w, o); else if (t === 2) cyl(0, y + h / 2, 0, w, h, w, o, { taper: .15 + r() * .5 }); else ball(0, y + w / 2, 0, w, w, w, o); y += t === 3 ? w * .96 : h; w *= .55 + r() * .4; }
  },
  mbig(box, cyl, ball, quad, v) {   // public art
    const { s, c, d, q } = design(v), r = s(51), k = (r.int(0, 11) + (v & 3) * (r() < .3 ? 1 : 0)) % 12, h = 1.8 + r() * 1.7, w = .7 + r() * .7;
    if (r() < .6) box(0, .09, 0, w * 1.5, .18, w * 1.5, d); const y = .16;
    if (k === 0) { let e = w, b = y; for (let n = 0; n < 5; n++) { ball(0, b + e / 2, 0, e, e, e, n % 2 ? q[0] : c); b += e * .93; e *= .78; } }
    else if (k === 1) { for (const a of [-1, 1]) box(a * w * .62, y + h / 2, 0, w * .34, h, w * .4, c); box(0, y + h + .14, 0, w * 1.7, .3, w * .46, d); }
    else if (k === 2) for (let n = 0; n < 9; n++) { const a = n / 9 * 6.283; cyl(Math.cos(a) * w * .8, y + h * (.35 + .3 * (n % 3)) / 2, Math.sin(a) * w * .8, .1, h * (.35 + .3 * (n % 3)), .1, n % 2 ? c : q[0]); }
    else if (k === 3) for (let n = 0; n < 6; n++) box(0, y + h / 6 * (n + .5), 0, w * 1.3 * (1 - n / 7), h / 6, w * 1.3 * (1 - n / 7), n % 2 ? d : c);
    else if (k === 4) for (let n = 0; n < 8; n++) box(0, y + h / 8 * (n + .5), 0, w * .7, h / 8, w * .7, n % 2 ? c : q[1], { ry: n * .22 });
    else if (k === 5) { cyl(0, y + h * .4, 0, w, h * .8, w, c, { taper: .1 }); ball(0, y + h * .92, 0, w * .42, w * .42, w * .42, q[0]); }
    else if (k === 6) { cyl(0, y + h * .5, 0, h, w * .24, h, c, { rx: Math.PI / 2 }); cyl(0, y + h * .5, 0, h * .3, w * .4, h * .3, d, { rx: Math.PI / 2 }); }
    else if (k === 7) { cyl(0, y + h * .42, 0, w * .5, h * .84, w * .5, c); box(0, y + .08, 0, w * .8, .16, w * .8, d); box(0, y + h * .88, 0, w * .8, .16, w * .8, d); ball(0, y + h * .88 + .08 + w * .3, 0, w * .6, w * .6, w * .6, q[0]); }
    else if (k === 8) { box(0, y + h / 2, 0, w * .42, h, w * .42, c); cyl(0, y + h + .18, 0, w * .59, .4, w * .59, q[0], { taper: .02 }); }
    else if (k === 9) for (let n = 0; n < 7; n++) cyl((n % 3 - 1) * w * .42 + (n > 2 ? .12 : 0), y + h * (.2 + .13 * (n * 5 % 7)) / 2, (((n / 3) | 0) - 1) * w * .44, w * .36, h * (.2 + .13 * (n * 5 % 7)), w * .36, [c, q[0], q[1]][n % 3]);
    else if (k === 10) { for (let n = 0; n < 4; n++) box(0, y + h * .5, 0, w * 1.6 - n * .34, .09, .09, n % 2 ? c : d, { rz: n * Math.PI / 4 + .1 }); cyl(0, y + h * .25, 0, .12, h * .5, .12, d); ball(0, y + h * .5, 0, .34, .34, .34, q[0]); }
    else { box(-w * .3, y + h * .3, 0, w * .7, h * .6, w * .7, c); box(w * .34, y + h * .2, .1, w * .6, h * .4, w * .6, q[0]); cyl(-w * .2, y + h * .8, 0, w * .4, h * .4, w * .4, d); ball(w * .34, y + h * .4 + w * .2, .1, w * .4, w * .4, w * .4, q[1]); }
  },
  mmachine(box, cyl, ball, quad, v) {   // it is on. Nobody knows what for
    const { s, c, d, q } = design(v), r = s(61 + (v & 1)), w = 1 + r() * .9, h = .9 + r() * 1.1, deep = .7 + r() * .3;
    box(0, .06, 0, w + .1, .12, deep + .1, d); box(0, .12 + h / 2, 0, w, h, deep, c);
    if (r() < .6) cyl(w * .22, .12 + h + .3, 0, deep * .6, .6, deep * .6, d); else for (const a of [-1, 0, 1]) cyl(a * w * .28, .12 + h + .22, -.1, .12, .44, .12, d);
    for (let k = 0; k < 3; k++) { const x = (k - 1) * w * .29; cyl(x, h * .86, deep / 2 + .02, .17, .04, .17, d, { rx: Math.PI / 2, ghost: true }); cyl(x, h * .86, deep / 2 + .042, .13, .006, .13, 0xd8d2c0, { rx: Math.PI / 2, ghost: true }); box(x, h * .86, deep / 2 + .05, .012, .055, .006, 0x1c1b1c, { ghost: true, mv: [5, x, h * .86, deep / 2 + .05, .7, .6 + k * .37] }); }
    const e = .3 + r() * .2; for (const a of [0, 1, 2]) box(-w * .16, h * .42, deep / 2 + .07, e * 2, .05, .035, q[0], { rz: a * Math.PI / 3, ghost: true, mv: [4, -w * .16, h * .42, deep / 2 + .07, 1, .7] }); cyl(-w * .16, h * .42, deep / 2 + .06, .12, .1, .12, d, { rx: Math.PI / 2, ghost: true });
    for (let k = 0; k < 4; k++) cyl(w * .3, h * (.25 + k * .11), deep / 2 + .012, .034, .02, .034, [0xd8a85a, 0x6ab07a, 0xb0483a, 0xd8a85a][k], { rx: Math.PI / 2, ghost: true, glow: (v + k) % 3 ? .8 : .08 });
    cyl(-w / 2 - .06, h * .5, -.1, .11, h * .9, .11, d);
  },
  mhang(box, cyl, ball, quad, v, len) {
    const { s, c, d, q } = design(v), r = s(71), k = r.int(0, 4), m = { ghost: true, mv: [2, 0, 0, 0, 1, .1 + r() * .3] };
    cyl(0, len / 2, 0, .012, len, .012, DARK, G);
    if (k === 0) for (let n = 0; n < 3; n++) for (const a of [0, 1]) box(0, -n * .28, 0, 1.7 - n * .5, .05, .05, n % 2 ? c : q[0], { ry: a * Math.PI / 2 + n * .4, ...m });
    else if (k === 1) { ball(0, -.3, 0, .8, .8, .8, c, m); for (let n = 0; n < 6; n++) { const a = n / 6 * 6.283; ball(Math.cos(a) * 1.1, -.3 + Math.sin(a * 2) * .15, Math.sin(a) * 1.1, .24, .24, .24, q[n % 3], m); } }
    else if (k === 2) for (let n = 0; n < 8; n++) { const a = n / 8 * 6.283; cyl(Math.cos(a) * .7, -.3 - (n % 3) * .12, Math.sin(a) * .7, .05, .7 + (n % 3) * .25, .05, n % 2 ? c : q[0], m); }
    else if (k === 3) for (let n = 0; n < 5; n++) cyl(0, -.12 * n, 0, 1.4 - n * .26, .05, 1.4 - n * .26, n % 2 ? q[0] : c, m);
    else { box(0, -.45, 0, .8, .8, .8, c, { ry: .4, ...m }); box(0, -.45, 0, .84, .1, .84, q[0], { ry: .4, ...m }); }
  },
  mtree(box, cyl, ball, quad, v) {   // what a tree looks like if you have only been told
    const { s, c, d, q } = design(v), r = s(81), k = r.int(0, 4), h = 1.5 + r() * 1.4 + (v & 3) * .25;
    cyl(0, h * .3, 0, .13, h * .6, .13, d);
    if (k === 0) { ball(0, h * .78, 0, h * .5, h * .5, h * .5, c); ball(h * .2, h * .62, .1, h * .26, h * .26, h * .26, q[0]); }
    else if (k === 1) for (let n = 0; n < 3; n++) cyl(0, h * (.45 + n * .2), 0, h * (.5 - n * .12), h * .26, h * (.5 - n * .12), n % 2 ? q[0] : c, { taper: .06 });
    else if (k === 2) for (let n = 0; n < 4; n++) box(0, h * (.5 + n * .14), 0, h * (.46 - n * .08), h * .12, h * (.46 - n * .08), n % 2 ? q[0] : c, { ry: n * .5 });
    else if (k === 3) for (let n = 0; n < 7; n++) { const a = n * 2.4, y = h * (.35 + n * .09); cyl(Math.cos(a) * .24, y, Math.sin(a) * .24, .04, .5, .04, d, { rz: -Math.cos(a) * 1.1, rx: Math.sin(a) * 1.1, ghost: true }); ball(Math.cos(a) * .48, y + .1, Math.sin(a) * .48, .2, .2, .2, n % 2 ? c : q[0]); }
    else { cyl(0, h * .72, 0, h * .56, h * .05, h * .56, c); cyl(0, h * .9, 0, h * .36, h * .05, h * .36, q[0]); cyl(0, h * .75, 0, .09, h * .4, .09, d); }
    cyl(0, .05, 0, .5, .1, .5, d);
  },
  mwall(box, cyl, ball, quad, v) {   // on the wall, its middle at the origin
    const { s, c, d, q } = design(v), r = s(91), k = r.int(0, 4), w = .7 + r() * .6, h = .5 + r() * .5;
    if (k === 0) { const nx = r.int(3, 5), ny = r.int(2, 4); for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const e = .03 + .05 * r(); box((x + .5 - nx / 2) * w / nx, (y + .5 - ny / 2) * h / ny, e / 2, w / nx - .02, h / ny - .02, e, [c, d, q[0]][(x * 2 + y * 3 + (v & 3)) % 3]); } }
    else if (k === 1) for (let n = 0; n < 4; n++) cyl(0, 0, .02 + n * .02, w * (1 - n * .24), .04, w * (1 - n * .24), n % 2 ? d : c, { rx: Math.PI / 2 });
    else if (k === 2) { box(0, 0, .015, w, h, .03, d); for (let n = 0; n < 5; n++) box((n - 2) * w * .17, (r() - .5) * h * .3, .045, w * .1, h * (.3 + r() * .5), .03, n % 2 ? c : q[0], G); }
    else if (k === 3) { box(0, 0, .03, w, .06, .06, d); for (let n = 0; n < 6; n++) { cyl((n - 2.5) * w * .16, -.12, .07, .02, .16, .02, d, G); if ((n + v) % 3) box((n - 2.5) * w * .16, -.36, .07, w * .13, .34, .03, q[n % 3], G); } }
    else { box(0, 0, .02, w, h, .04, c); box(0, 0, .035, w * .84, h * .8, .04, q[1], G); ball(0, 0, .06, h * .4, h * .4, .08, d, G); }
  },
  mscreen(box, cyl, ball, quad, v) {
    const { s, c, d } = design(v), r = s(95), w = .5 + r() * .7, h = w * (.6 + r() * .5), y = .5 + r() * .8, on = (v & 3) !== 1, k = r.int(0, 2);
    if (k === 0) { cyl(0, y / 2, -.05, .07, y, .07, d); cyl(0, .02, -.05, .5, .04, .5, d); } else if (k === 1) box(0, y / 2, -.08, w * .6, y, .3, d); else for (const a of [-1, 1]) box(a * w * .4, y / 2, -.05, .05, y, .28, d, { rx: 0 });
    box(0, y + h / 2, 0, w + .1, h + .1, .2 + r() * .2, c); quad(0, y + h / 2, .205, w, h, on ? (v & 3) === 2 ? "colorbars" : "static" : "off", on ? { glow: .5, live: (v & 3) === 2 ? 0 : 1 } : {}); box(0, y + h / 2, .19, w + .02, h + .02, .02, 0x0d0e0f, G);
  },
  /** Painted on the floor. */
  stripes(box, cyl, ball, quad, v, len) { const n = Math.floor(len / .8); for (let k = 0; k < n; k++) box(0, .003, -len / 2 + .4 + k * .8, 2.2, .006, .42, 0x8d8b80, G); },
  hopscotch(box, cyl, ball, quad) { [[0, 0], [0, 1], [-.5, 2], [.5, 2], [0, 3], [-.5, 4], [.5, 4], [0, 5]].forEach(([x, z], k) => quad(x * .42, .006, -1.05 + z * .42, .4, .4, "hop" + (k % 8), { rx: -Math.PI / 2 })); },
};

const hatch = (seed) => { let a = seed | 0; const r = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; r.int = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1)); return r; };
/** How the things of one realm are made. v = (hue << 15 | number) << 2 | which piece. */
function design(v) {
  const n = v >> 2 & 32767, h = (v >> 17 & 31) * 11.6, r = hatch(n * 977 + 5), sat = .08 + r() * .34, l = .24 + r() * .36, far = [0, 30, 180, 330][r.int(0, 3)];
  return { s: (salt) => hatch(n * 131 + salt), c: hsl(h, sat, l), d: hsl(h, sat * .6, l * .45), q: [hsl(h + far, sat * 1.3, Math.min(.74, l * 1.5)), hsl(h + 180, sat * .8, l * 1.1), hsl(h + far, sat, l * .7)], leg: r.int(0, 5) };
}
/** What holds a seat or a table up. */
function under(box, cyl, leg, w, d, h, c, r) {
  const t = .03 + r() * .05, o = 1 - r() * .3;
  if (leg === 0) legs(box, w * o - t, d * o - t, h, t, c); else if (leg === 1) legs(cyl, w * o - t, d * o - t, h, t, c);
  else if (leg === 2) { cyl(0, h / 2, 0, t * 2, h, t * 2, c); cyl(0, .02, 0, Math.min(w, d) * .8, .04, Math.min(w, d) * .8, c); }
  else if (leg === 3) for (const a of [-1, 1]) { box(a * (w / 2 - t), h / 2, 0, t, h, d * .8, c); }
  else if (leg === 4) { box(0, h / 2, 0, w * .78, h, d * .72, c); }
  else { for (const a of [-1, 1]) { box(a * (w / 2 - t), .02, 0, t, .04, d, c); box(a * (w / 2 - t), h - .02, 0, t, .04, d, c); box(a * (w / 2 - t), h / 2, a * d * .3, t, h, t, c); } }
}

Object.assign(PROPS, THINGS);

/** The raised panels and the knob of a door leaf, on its front (`k` = 1) or back (-1). */
function panels(box, cyl, c, z, k) {
  for (const [y, h] of [[1.55, .78], [.55, .7]]) for (const x of [-.2, .2]) {
    box(x, y, z + k * .006, .3, h, .012, c, G); box(x, y, z + k * .013, .2, h - .12, .012, c, G);
  }
  cyl(.36, 1.02, z + k * .03, .055, .06, .055, 0x8f7434, { rx: Math.PI / 2, ghost: true });
}

/** A tube television standing at (x, y). */
function screen(box, cyl, quad, x, y, z, k, c, v) {
  box(x, y + .26 * k, z + .06 * k, .64 * k, .5 * k, .3 * k, c); box(x, y + .27 * k, z - .16 * k, .46 * k, .38 * k, .2 * k, c);
  box(x - .07 * k, y + .27 * k, z + .212 * k, .47 * k, .4 * k, .012, 0x0d0e0f, G);
  const on = v % 3 !== 1;
  quad(x - .07 * k, y + .27 * k, z + .222 * k, .42 * k, .34 * k, on ? (v % 5 === 3 ? "colorbars" : "static") : "off", on ? { glow: .5, live: v % 5 === 3 ? 0 : 1 } : {});
  for (const h of [.38, .28]) cyl(x + .245 * k, y + h * k, z + .218 * k, .05 * k, .02, .05 * k, 0x6a665c, { rx: Math.PI / 2, ghost: true });
  for (let q = 0; q < 4; q++) box(x + .245 * k, y + (.11 + q * .025) * k, z + .213 * k, .08 * k, .008, .006, 0x0d0e0f, G);
}

export const PROP_KINDS = Object.keys(PROPS);
