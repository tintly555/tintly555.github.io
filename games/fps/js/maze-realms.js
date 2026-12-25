/**
 * The realms of the Zombie Arena maze: what makes one part of it a place.
 *
 * A realm is about two chunks (a hundred metres) across. Everything in it belongs together: one set of surfaces, one kind of furniture,
 * two or three kinds of door, one light, a few ways of building a room, and usually one thing that is not right
 * (`RULES`). That sameness is what the odd room (maze-world.js, `stray`) breaks: something out of place is only out of
 * place when everything round it agrees.
 *
 * A realm is made, not picked: a family (`FAMILIES`) gives the material and the furniture, and its colours, sizes,
 * building habits, rule and even its made-up furniture come from its own random numbers. What may turn up is rationed by
 * `level` (how long somebody has played, and how far out they are: maze-journal.js), and what has been seen often comes
 * up less, so there is something left after months. Pure functions of their arguments: no Math.random, no clock.
 */
import { LOOKS, SKIN as S } from "./maze-skins.js?v=20261224-concrete-v1";

/** A colour from hue (0..360), saturation and lightness (0..1). */
export function hsl(h, s, l) {
  h = ((h % 360) + 360) % 360; const a = s * Math.min(l, 1 - l), f = (n) => { const k = (n + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); };
  return f(0) << 16 | f(8) << 8 | f(4);
}
/** The same colour a little lighter or darker. */
const shade = (hex, k) => [16, 8, 0].reduce((v, s) => v | Math.max(0, Math.min(255, Math.round((hex >> s & 255) * k))) << s, 0);

// ── Furniture by what it is for ─────────────────────────────────────────────────────────
/** Every kind of thing has a use, so a realm can put its own kind of thing where a room asks for another's. */
export const USES = {
  seat: ["chair", "dchair", "armchair", "sofa", "bench", "pew", "lounger", "rocker", "mseat", "wheelchair"],
  table: ["table", "rtable", "desk", "cake", "piano", "mtable", "checkin", "checkout"],
  bed: ["bed", "tub", "hbed"],
  store: ["shelf", "lockers", "cabinet", "fridge", "vending", "arcade", "booth", "gclock", "mstore", "sink", "gondola", "freezer"],
  small: ["bear", "blocks", "beachball", "bin", "cone", "cooler", "toadstool", "mailbox", "boxes", "barrel", "tomb", "flamp", "traffic", "bust", "msmall", "suitcase", "trolley", "wetsign", "bucket", "foam", "swimring", "drip", "waitsign", "turnstile"],
  wall: ["clock", "exit", "notice", "picture", "skywin", "fdoor", "radiator", "mwall", "drawing"],
  screen: ["tv", "tvs", "mscreen"],
  big: ["door", "nested", "nowhere", "bigbust", "fountain", "car", "chess", "domino", "crayon", "bigblock", "carousel", "ferris", "helter", "windmill", "tent", "boat", "swing", "slide", "roundabout", "busstop", "ruin", "telescope", "goal", "mbig", "mmachine", "kiosk", "guard", "hump", "playtower", "inflatable", "ridegate"],
  hang: ["cloud", "moon", "mobile", "fan", "airballoon", "mhang"],
  tree: ["rtree", "pine", "palm", "bigflower", "sunstick", "cutout", "parasol", "signpost", "plant", "mtree", "planter"],
};
export const USE = {}; for (const [use, list] of Object.entries(USES)) for (const k of list) USE[k] = use;
/** Kinds that are made up from their number (maze-props.js, `made`): a realm has its own of each. */
export const MADE = new Set(["mseat", "mtable", "mstore", "msmall", "mbig", "mhang", "mtree", "mwall", "mscreen", "mmachine"]);

const BASE_KIT = {
  seat: ["chair", "dchair", "bench"], table: ["table"], bed: ["bed"], store: ["lockers", "shelf", "cabinet"], small: ["bin", "boxes", "barrel", "cone"],
  wall: ["fdoor", "exit", "clock"], screen: ["tv"], big: ["door", "nested", "nowhere"], hang: ["fan"], tree: ["plant"],
};

// ── Families ────────────────────────────────────────────────────────────────────────────
// look(r) -> [main, second]: surfaces as in maze-skins.js; null is the maze's own concrete. The second is for its larger
// rooms, in the same colours. `own`: room kinds at home here. `doors`, `roofs`: habits. `lamp`: [warm chance, colour or 0].
const P = (r, a, b) => r.range(a, b);
const wood = (r) => { const h = P(r, 22, 34), l = P(r, .16, .42); return [hsl(h, .38, l), hsl(h, .4, l * .5)]; };
const paint = (r, h, s = .14, l = .7) => [hsl(h, s, l), hsl(h, s * .9, l * .72)];
export const FAMILIES = {
  // The maze itself. Its bare concrete is the ground the rest stands out from.
  concrete: { min: 0, base: 1, look: () => [null, null], own: ["pillars", "store", "crossing", "lowhall"], doors: ["door", "gone", "wide", "slit"], kit: {} },
  dado: { min: 0, base: 1, look: (r) => { const h = r.pick([95, 160, 200, 30, 350]), v = [S.dado, hsl(h, .06, .56), hsl(h, .22, .34), P(r, .3, .7), .55]; return [{ wall: v, floor: [S.plain, 0x6a6862, 0x4a4944, .5, .6], ceil: [S.plain, 0x7c7a74, 0x5c5a55, .5, .6], trim: hsl(h, .2, .28) }, null]; }, own: ["lockers", "waiting", "store", "classroom"], doors: ["framed", "door", "double"], kit: { seat: ["bench", "chair"], wall: ["notice", "clock", "radiator", "exit"] } },
  damp: { min: 1, base: 1, look: (r) => { const h = P(r, 70, 170); return [null, { wall: [S.plain, hsl(h, .1, .36), hsl(h, .16, .2), .5, .95], floor: [S.plain, hsl(h, .1, .28), hsl(h, .14, .17), .5, .9], ceil: [S.plain, hsl(h, .06, .34), hsl(h, .1, .22), .5, .95], trim: 0x4a4a42 }]; }, own: ["pool", "store", "bath"], doors: ["gone", "broken", "low", "arch"], kit: { small: ["barrel", "boxes", "bin"], wall: ["rungs", "exit", "fdoor"] }, wet: .5 },
  office: { min: 0, look: (r) => { const h = P(r, 40, 56), l = P(r, .5, .62); return [{ wall: [r.pick([S.damask, S.stripe]), hsl(h, P(r, .3, .5), l), hsl(h - 4, .42, l * .88), P(r, .1, .32), .55], floor: [S.carpet, hsl(h - 6, .32, .4), hsl(h - 8, .32, .28), .5, .7], ceil: [S.panel, hsl(h, .24, .72), hsl(h, .18, .48), .5, .5], trim: hsl(h - 8, .38, .28) }, null]; }, own: ["cubicles", "waiting", "doors", "again", "aisles", "sensor"], doors: ["gone", "wide", "framed", "door"], kit: { seat: ["chair", "chair", "armchair"], table: ["desk", "desk", "table"], store: ["cabinet", "shelf"], small: ["cooler", "bin", "boxes"], wall: ["clock", "notice", "exit"], tree: ["plant"], screen: ["tv", "mscreen"] } },
  hotel: { min: 0, look: (r) => { const h = r.pick([4, 350, 145, 215, 28]), w = wood(r); return [{ wall: [S.stripe, hsl(h, .42, .3), hsl(38, .42, .42), P(r, .3, .5), .25], floor: [r.pick([S.hex, S.seventies, S.carpet]), hsl(h + 12, .5, .3), hsl(h, .45, .12), P(r, .35, .6), .3], ceil: [S.plain, 0xcbbd9b, 0xa3946f, .5, .3], trim: w[1] }, { wall: [S.damask, hsl(h, .36, .27), hsl(40, .4, .4), .6, .25], floor: [S.checker, 0xcfc8b4, 0x23211f, .5, .2], ceil: [S.pad, 0xc9b98c, 0x8a7440, .8, .2], trim: 0x8a6c34 }]; }, own: ["doors", "bedroom", "parlour", "lifts", "again", "stairhall"], doors: ["framed", "double", "arch"], kit: { seat: ["armchair", "sofa", "dchair"], table: ["rtable", "piano"], store: ["gclock", "cabinet"], small: ["flamp", "bust"], wall: ["picture", "fdoor", "clock"], big: ["bigbust", "nested", "door"], hang: ["mobile", "fan"], tree: ["plant"] }, lamp: [.8, 0] },
  baths: { min: 0, look: (r) => { const h = r.pick([175, 190, 160, 205, 350]), pale = r.chance(.5); return [{ wall: [S.tile, hsl(h, pale ? .1 : .32, pale ? .84 : .5), hsl(h, .1, pale ? .66 : .84), P(r, .06, .2), .2], floor: [S.tile, hsl(h, pale ? .14 : .36, pale ? .77 : .44), hsl(h, .1, pale ? .6 : .78), P(r, .04, .2), .2], ceil: [S.plain, hsl(h, .1, .86), hsl(h, .1, .72), .5, .2], trim: hsl(h, .08, .8), bright: 1 }, null]; }, own: ["pool", "bath", "lockers", "pond", "causeway"], doors: ["arch", "round", "wide", "gone"], roofs: ["barrel", "groin", "dome"], kit: { seat: ["bench", "lounger"], table: ["rtable"], bed: ["tub"], store: ["lockers", "sink"], small: ["beachball", "cone", "bin"], wall: ["notice", "clock", "skywin"], big: ["slide", "fountain", "nowhere"], tree: ["palm", "plant", "parasol"] }, wet: .55 },
  wards: { min: 0, look: (r) => { const h = P(r, 150, 215); return [{ wall: [S.dado, hsl(h, .07, .83), hsl(h, .24, .5), P(r, .3, .7), .25], floor: [r.pick([S.checker, S.dots, S.plain]), hsl(h, .1, .74), hsl(h, .14, .6), .7, .3], ceil: [S.panel, hsl(h, .05, .82), hsl(h, .05, .58), .5, .3], trim: hsl(h, .1, .66) }, null]; }, own: ["ward", "waiting", "doors", "lifts", "bath", "airlock", "gatelounge"], doors: ["double", "framed", "wide"], kit: { seat: ["bench", "chair"], table: ["desk", "rtable"], bed: ["bed"], store: ["cabinet", "lockers", "sink"], small: ["bin", "cooler"], wall: ["clock", "exit", "notice", "radiator"], screen: ["tv", "mscreen"], big: ["door", "mmachine"] } },
  school: { min: 0, look: (r) => { const h = r.pick([150, 200, 48, 15]); return [{ wall: [S.dado, hsl(52, .22, .72), hsl(h, .24, .46), .5, .4], floor: [r.pick([S.dots, S.planks, S.checker]), hsl(40, .12, .5), hsl(80, .06, .36), P(r, .1, .4), .4], ceil: [S.panel, 0xc6c4b4, 0x7f7d70, .5, .5], trim: hsl(h, .18, .5) }, null]; }, own: ["classroom", "lockers", "nursery", "chairs", "playground"], doors: ["framed", "double", "door"], kit: { seat: ["chair", "chair", "bench"], table: ["desk"], store: ["lockers", "shelf"], small: ["blocks", "bin", "boxes"], wall: ["notice", "clock", "picture"], big: ["goal", "domino", "bigblock"], hang: ["mobile", "moon"] } },
  cellars: { min: 0, look: (r) => { const h = P(r, 6, 24), w = wood(r), v = r.chance(.35); return [{ wall: [S.brick, v ? 0xb8b6ac : hsl(h, .4, P(r, .24, .36)), v ? 0x85837a : hsl(h + 14, .12, .3), P(r, .2, .6), .6], floor: [r.pick([S.brick, S.plain]), 0x4c4440, 0x2c2826, .6, .6], ceil: [S.planks, ...w, .6, .5], trim: w[1] }, null]; }, own: ["store", "garage", "aisles", "machines"], doors: ["arch", "door", "broken", "low"], roofs: ["barrel", "groin"], kit: { store: ["shelf", "cabinet"], small: ["barrel", "boxes", "flamp"], wall: ["rungs", "fdoor", "radiator"], big: ["mmachine", "boat", "door"] }, lamp: [.9, 0] },
  play: { min: 0, look: (r) => { const h = P(r, 0, 360), g = r.pick([30, 60, 120]); return [{ wall: [r.pick([S.dots, S.candy, S.stripe]), hsl(h, .34, .66), hsl(h + g, .2, .86), P(r, .25, .6), .2], floor: [r.pick([S.dots, S.checker, S.carpet]), hsl(h + g, .22, .72), hsl(h + g * 2, .3, .56), P(r, .4, .7), .25], ceil: [S.plain, hsl(h, .2, .84), hsl(h, .2, .7), .5, .2], trim: hsl(h + g, .16, .84) }, null]; }, own: ["nursery", "playground", "party", "toybox"], doors: ["mouse", "round", "arch", "wide"], roofs: ["tent", "dome", "wave"], kit: { seat: ["rocker", "chair", "mseat"], table: ["cake", "rtable"], small: ["bear", "blocks", "beachball"], wall: ["picture", "skywin", "clock"], big: ["bigblock", "crayon", "slide", "swing", "roundabout", "domino"], hang: ["mobile", "cloud", "airballoon"], tree: ["toadstool", "bigflower", "sunstick"] }, lamp: [.6, 0] },
  // Where there ought to be people (maze-places.js has the same places larger).
  aquatic: { min: 0, look: (r) => { const n = r.chance(.4), pink = r.chance(.2), A = pink ? 0xc98a98 : n ? 0x2f7d80 : 0x5fb4b2, B = pink ? 0xe8d8d4 : n ? 0x9cc4bd : 0xdce8e2; return [{ ...LOOKS[n ? "aquanight" : "aqua"], wall: [S.mosaic, A, B, .5, .25] }, null]; }, own: ["slidepool", "slidepool", "pool", "causeway", "lockers", "bath"], doors: ["arch", "round", "wide", "gone"], roofs: ["barrel", "wave"], mouths: [0, 1, 0], kit: { seat: ["bench", "lounger"], table: ["rtable"], store: ["lockers", "vending"], small: ["swimring", "beachball", "wetsign", "bucket"], wall: ["clock", "notice", "exit"], big: ["toadstool", "guard", "hump"], tree: ["palm", "parasol"] }, wet: .4 },
  terminal: { min: 0, look: (r) => [LOOKS.concourse, { ...LOOKS.lounge, floor: [S.confetti, r.pick([0x23303c, 0x3a2430, 0x1c2620]), r.pick([0x4c7f8a, 0x9a7a3a]), P(r, .2, .5), .2] }], own: ["gatelounge", "gatelounge", "travelator", "waiting", "lifts", "sensor"], doors: ["wide", "gone", "double"], mouths: [2], kit: { seat: ["bench", "chair"], table: ["checkin"], store: ["vending", "booth"], small: ["suitcase", "suitcase", "trolley", "wetsign", "bin"], wall: ["clock", "exit", "notice"], screen: ["tv"], big: ["kiosk", "door"], tree: ["plant", "planter"] } },
  playcentre: { min: 0, look: (r) => { const n = r.chance(.35), h = P(r, 0, 360); return [r.chance(.3) ? LOOKS.drawnon : { ...LOOKS[n ? "playnight" : "playcentre"], ...(n || r.chance(.4) ? {} : { floor: [S.mats, hsl(h, .5, .5), hsl(h + r.pick([60, 150, 210]), .55, .55), P(r, .2, .7), .15] }) }, r.chance(.5) ? LOOKS.foodcourt : LOOKS.ballpit]; }, own: ["ballpit", "ballpit", "nursery", "playground", "party", "classroom"], doors: ["round", "arch", "mouse", "wide"], roofs: ["tent", "wave"], mouths: [1, 3, 1], kit: { seat: ["rocker", "chair"], table: ["rtable", "cake"], store: ["shelf", "arcade"], small: ["foam", "foam", "bear", "blocks", "beachball"], wall: ["drawing", "drawing", "picture", "clock"], big: ["slide", "swing", "roundabout", "playtower"], hang: ["mobile", "cloud"], tree: ["cutout", "bigflower"] } },
  market: { min: 0, look: (r) => { const h = P(r, 36, 60); return [{ ...LOOKS.emptystore, wall: [S.stripe, hsl(h, .4, .66), hsl(h, .34, .56), .1, .3] }, null]; }, own: ["aisles", "store", "sensor", "coldstore", "machines"].filter((k) => k !== "coldstore"), doors: ["wide", "gone", "double"], mouths: [2], kit: { seat: ["bench", "chair"], table: ["checkout"], store: ["gondola", "freezer", "vending"], small: ["trolley", "boxes", "wetsign", "bucket"], wall: ["clock", "exit", "notice"], big: ["kiosk", "gondola"], tree: ["planter", "plant"] } },
  ride: { min: 0, look: (r) => [LOOKS.queue, r.chance(.6) ? LOOKS.funhouse : LOOKS.station], own: ["queuestair", "queuestair", "queuestair", "stairhall", "gallery", "fairroom", "arcade"], doors: ["wide", "gone", "arch"], mouths: [0, 2, 1], kit: { seat: ["bench"], table: ["rtable"], store: ["vending", "arcade", "booth"], small: ["waitsign", "bin", "cone", "balloon", "turnstile"], wall: ["exit", "notice", "clock"], big: ["kiosk", "helter", "inflatable", "ridegate"], tree: ["signpost", "planter"] } },
  watching: { min: 2, look: () => [LOOKS.watching, null], own: ["doors", "lonely", "doorfield", "nursery"], doors: ["door", "framed", "round"], mouths: [0, 1], kit: { seat: ["chair"], small: ["bear", "balloon"], wall: ["fdoor", "drawing"], big: ["door", "nested"], tree: ["cutout"] } },
  wonder: { min: 3, look: () => [LOOKS.wonder, null], own: ["pillars", "crossing", "lonely"], doors: ["round", "onion", "keyhole"], kit: { seat: ["armchair"], small: ["toadstool", "balloon"], big: ["toadstool", "door", "chess"], wall: ["clock", "fdoor"], hang: ["moon", "cloud"], tree: ["toadstool", "bigflower"] }, lamp: [0, 0xff6a5a] },
  rotten: { min: 1, rot: .66, look: (r) => [LOOKS.rotten, LOOKS[r.pick(["infirmary", "playcentre", "aqua", "foodcourt", "emptystore", "concourse"])]], own: ["ward", "nursery", "pool", "waiting", "ballpit"], doors: ["broken", "gone", "low", "leaning"], mouths: [0, 2], kit: { seat: ["wheelchair", "chair", "bench"], bed: ["hbed"], small: ["drip", "bear", "bucket", "boxes"], wall: ["fdoor", "exit", "drawing"], big: ["door", "slide"] } },
  plant: { min: 1, look: (r) => { const h = r.pick([200, 110, 30, 170]); return [{ wall: [S.plates, hsl(h, .08, .37), hsl(18, .3, .24), P(r, .2, .8), .5], floor: [S.plates, hsl(h, .06, .3), hsl(20, .12, .16), P(r, .2, .6), .5], ceil: [S.plates, hsl(h, .06, .3), hsl(20, .1, .16), .7, .5], trim: r.pick([0x8a5a20, 0x8a7a20, 0x6a2a20]) }, null]; }, own: ["machines", "store", "lockers", "garage", "gallery", "hoist", "pistons"], doors: ["trapeze", "hexagon", "wide", "low"], kit: { seat: ["bench", "chair"], store: ["lockers", "cabinet", "mstore"], small: ["barrel", "cone", "boxes"], wall: ["rungs", "exit", "mwall", "radiator"], big: ["mmachine", "mmachine", "nowhere"], hang: ["fan"], screen: ["mscreen", "tv"] } },
  flats: { min: 1, look: (r) => { const h = r.pick([350, 100, 45, 210, 20]), w = wood(r); return [{ wall: [r.pick([S.damask, S.stripe, S.dots]), hsl(h, .2, P(r, .5, .68)), hsl(h + 8, .26, .44), P(r, .12, .4), .4], floor: [r.pick([S.planks, S.carpet]), ...w, .4, .3], ceil: [S.plain, 0xc9c4b2, 0xa49e8a, .5, .4], trim: w[0] }, null]; }, own: ["bedroom", "kitchen", "parlour", "bath", "attic", "house"], doors: ["framed", "framed", "arch"], kit: { seat: ["dchair", "armchair", "sofa"], table: ["table", "rtable", "piano"], store: ["fridge", "gclock", "shelf", "cabinet"], small: ["flamp", "bear", "bin"], wall: ["picture", "skywin", "radiator", "clock"], big: ["door", "nested"], tree: ["plant"] }, lamp: [.9, 0] },
  library: { min: 2, look: (r) => { const w = wood(r), h = r.pick([4, 130, 220, 38]); return [{ wall: [S.books, w[0], hsl(h, .42, .28), .5, .1], floor: [r.pick([S.planks, S.carpet]), ...w, .4, .2], ceil: [S.planks, shade(w[0], .8), w[1], .7, .2], trim: w[1] }, { wall: [S.drawers, w[0], w[1], P(r, .3, .6), .2], floor: [S.checker, 0x9a8a68, 0x4c3f2c, .4, .3], ceil: [S.planks, w[0], w[1], .7, .2], trim: w[1] }]; }, own: ["aisles", "round", "parlour", "spiral"], doors: ["arch", "framed", "onion"], roofs: ["barrel", "tent"], kit: { seat: ["armchair", "dchair"], table: ["desk", "rtable"], store: ["shelf", "cabinet", "gclock"], small: ["bust", "flamp", "boxes"], wall: ["clock", "picture", "notice"], big: ["bigbust", "telescope", "nowhere"] }, lamp: [.9, 0] },
  museum: { min: 3, look: (r) => { const d = r.chance(.35), h = P(r, 20, 60); return [{ wall: d ? [S.marble, 0x1b1a1d, hsl(h, .3, .48), .5, 0] : [S.marble, hsl(h, .08, .76), hsl(h, .04, .48), .5, .1], floor: [S.marble, d ? 0x232125 : 0x4b4744, hsl(h, .2, .6), P(r, .3, .7), .1], ceil: d ? [S.plain, 0x0e0d0f, 0x08080a, .5, 0] : [S.pad, 0xd0ccc0, 0x9a968a, 1, .1], trim: d ? 0x9a8040 : 0xb4ae9e }, null]; }, own: ["statues", "round", "stairhall", "chapel", "cathedral"], doors: ["tall", "arch", "stepped"], roofs: ["barrel", "dome", "groin", "pyramid"], kit: { seat: ["bench"], table: ["mtable"], store: ["mstore", "gclock"], small: ["bust", "msmall"], wall: ["picture", "mwall", "notice"], big: ["bigbust", "mbig", "mbig", "ruin"], hang: ["mhang", "mobile"] } },
  cabin: { min: 3, look: (r) => { const w = wood(r); return [{ wall: [S.planks, w[0], w[1], P(r, .2, .7), .2], floor: [S.planks, shade(w[0], .85), shade(w[1], .85), .5, .3], ceil: [S.planks, w[0], w[1], .4, .2], trim: shade(w[1], .8) }, null]; }, own: ["bedroom", "kitchen", "attic", "store"], doors: ["framed", "low", "door"], roofs: ["tent", "tent", "slope"], kit: { seat: ["dchair", "bench"], table: ["table"], store: ["shelf", "cabinet"], small: ["barrel", "boxes", "flamp"], wall: ["picture", "clock", "skywin"], big: ["boat", "door"], tree: ["pine", "rtree"] }, lamp: [1, 0] },
  mono: { min: 4, look: (r) => { const h = P(r, 0, 360), s = r.pick([.7, .5, .25]), l = P(r, .2, .52), v = [S.plain, hsl(h, s, l), hsl(h, s, l * .62), .5, .3]; return [{ wall: v, floor: [S.plain, hsl(h, s, l * .88), hsl(h, s, l * .55), .5, .3], ceil: v, tint: hsl(h, s, l * 1.12), trim: hsl(h, s, l) }, null]; }, own: ["lonely", "chairs", "doorfield"], doors: ["door", "tall", "slit", "wide"], kit: { seat: ["mseat", "chair"], big: ["mbig", "door"], small: ["msmall"], table: ["mtable"] } },
  paper: { min: 5, look: (r) => { const box = r.chance(.4), a = box ? 0xa88256 : 0xe6e2d6, b = box ? 0x9a744a : r.pick([0x23211f, 0x243a6a, 0x6a2420]), v = box ? [S.stripe, a, b, .05, .25] : [S.sketch, a, b, .5, 0, .1]; return [{ wall: v, floor: v, ceil: v, tint: box ? a : 0xd8d4c8, trim: box ? 0x8a6538 : b, ...(box ? {} : { bright: 1, light: [0xf0ece0, .22] }) }, null]; }, own: ["classroom", "house", "cubicles"], doors: ["wavy", "skew", "leaning", "door"], kit: { seat: ["dchair", "chair"], small: ["boxes", "blocks"], big: ["cutout", "door", "nowhere"], tree: ["cutout", "sunstick"] } },
  garden: { min: 5, look: (r) => { const night = r.chance(.45), h = P(r, 85, 125); return [{ wall: night ? [S.stars, 0x070a18, 0xcfdcff, .5, 0, .9] : [S.sky, hsl(P(r, 180, 210), .42, .6), 0xdfeee6, .5, .35, .34], floor: [S.grass, hsl(h, .34, night ? .18 : .4), hsl(h - 20, .36, night ? .24 : .52), .5, .1], ceil: night ? [S.stars, 0x05070f, 0xcfdcff, .5, 0, .9] : [S.sky, hsl(195, .42, .56), 0xdfeee6, 1, .35, .34], trim: night ? 0x2a3140 : 0xd9c9a0, light: night ? [0x8fa4e0, .12] : [0xb8e4e4, .26] }, { wall: [S.hedge, hsl(h, .34, .3), hsl(h, .3, .17), .5, 0], floor: [S.grass, hsl(h, .32, night ? .2 : .42), hsl(h - 20, .36, .5), .5, 0], ceil: night ? [S.stars, 0x05070f, 0xcfdcff, .5, 0, .9] : [S.sky, 0x6fb4cc, 0xe4f0ea, 1, .2, .4], trim: 0x8a7a58, light: night ? [0x8fa4e0, .12] : [0xd8ecf0, .34] }]; }, own: ["meadow", "pond", "playground", "house"], doors: ["arch", "round", "gone", "broken"], roofs: ["dome", "wave"], kit: { seat: ["bench", "lounger", "dchair"], table: ["rtable"], store: ["booth", "mstore"], small: ["mailbox", "toadstool", "bin"], wall: ["skywin", "fdoor"], big: ["swing", "fountain", "windmill", "tent"], hang: ["cloud", "moon", "airballoon"], tree: ["rtree", "pine", "bigflower", "signpost"] } },
  cinema: { min: 6, look: (r) => { const h = r.pick([355, 280, 220, 25]); return [{ wall: [S.pad, hsl(h, .5, .22), hsl(h, .5, .1), P(r, .3, .7), .1], floor: [r.pick([S.seventies, S.carpet, S.hex]), hsl(h, .45, .2), hsl(h + 40, .4, .34), .5, .2], ceil: [S.plain, 0x17141a, 0x0c0a0e, .5, .1], trim: 0x8a6c34 }, null]; }, own: ["amphi", "screens", "arcade", "chapel"], doors: ["double", "arch", "tall"], kit: { seat: ["pew", "armchair", "mseat"], table: ["rtable", "piano"], store: ["vending", "arcade"], screen: ["tvs", "mscreen"], small: ["flamp", "cone"], wall: ["picture", "exit"], big: ["mbig", "nested"] }, lamp: [1, 0] },
  mall: { min: 7, look: (r) => { const h = P(r, 0, 360), k = r.pick([25, 40, 180]); return [{ wall: [S.seventies, hsl(h, .5, .42), hsl(h + k, .4, .7), P(r, .3, .8), .25], floor: [r.pick([S.tile, S.checker, S.marble]), hsl(h + k, .2, .66), hsl(h, .26, .44), P(r, .3, .8), .25], ceil: [S.plain, hsl(40, .3, .74), hsl(40, .28, .56), .5, .3], trim: hsl(h, .4, .24) }, null]; }, own: ["street", "atrium", "machines", "arcade", "stairhall", "waiting", "travelator", "duplex"], doors: ["wide", "gone", "arch", "span"], kit: { seat: ["bench", "sofa", "mseat"], table: ["rtable", "mtable"], store: ["vending", "booth", "arcade"], small: ["bin", "msmall"], wall: ["exit", "clock", "mwall"], big: ["fountain", "mbig", "carousel"], tree: ["palm", "plant"] } },
  coldstore: { min: 9, look: (r) => { const h = P(r, 185, 230), i = r.chance(.6); return [{ wall: i ? [S.ice, hsl(h, .4, .7), 0xe8f2f4, .5, 0] : [S.plates, hsl(h, .1, .62), hsl(h, .06, .4), .7, .2], floor: i ? [S.ice, hsl(h, .4, .62), 0xdcecf0, .4, 0] : [S.tile, hsl(h, .1, .66), hsl(h, .1, .5), .5, .3], ceil: i ? [S.ice, hsl(h, .36, .74), 0xf0f6f6, .6, 0] : [S.panel, hsl(h, .05, .74), hsl(h, .05, .5), .5, .3], trim: hsl(h, .2, .8), bright: 1, light: [0xcfe8f0, .12] }, null]; }, own: ["store", "aisles", "lonely", "sensor"], doors: ["hexagon", "wide", "broken"], kit: { store: ["fridge", "shelf"], small: ["boxes", "barrel"], big: ["mbig", "door"], tree: ["pine"], seat: ["lounger", "bench"] } },
  signal: { min: 11, look: (r) => { const k = r.chance(.5); return [{ wall: k ? [S.snow, 0x9aa6b0, 0x000000, .5, 0, .24] : [S.plain, 0x141517, 0x0b0c0d, .5, .2], floor: [S.plain, 0x141517, 0x0b0c0d, .5, .2], ceil: [S.plain, 0x101113, 0x08090a, .5, 0], trim: 0x1c1e20, light: [0xa8b8c8, .1] }, k ? null : { wall: [S.snow, 0x9aa6b0, 0x000000, .5, 0, .24], floor: [S.plain, 0x141517, 0x0b0c0d, .5, .2], ceil: [S.plain, 0x101113, 0x08090a, .5, 0], trim: 0x1c1e20, light: [0xa8b8c8, .1] }]; }, own: ["screens", "chairs", "lonely"], doors: ["slit", "tall", "door"], kit: { screen: ["tv", "tvs", "mscreen"], store: ["mstore", "arcade"], seat: ["armchair", "chair"], small: ["tv", "msmall"], big: ["mmachine", "tvs"] } },
  grid: { min: 12, look: (r) => { const h = P(r, 0, 360), k = P(r, .1, .5), v = [S.grid, 0x06070d, hsl(h, 1, .6), k, 0, .7]; return [{ wall: v, floor: [S.grid, 0x06070d, hsl(h + r.pick([0, 0, 150]), 1, .6), k, 0, .7], ceil: [S.plain, 0x0b0b12, 0x05050a, .5, 0], trim: 0x1a1a26, light: [hsl(h, .8, .65), .12] }, null]; }, own: ["arcade", "machines", "pool", "doorfield"], doors: ["hexagon", "diamond", "trapeze"], roofs: ["saw", "tilt", "pyramid"], kit: { seat: ["mseat"], table: ["mtable"], store: ["arcade", "mstore"], small: ["msmall"], big: ["mbig"], hang: ["mhang"], wall: ["mwall", "exit"], tree: ["mtree"], screen: ["mscreen"] } },
  copper: { min: 14, look: (r) => { const g = P(r, 150, 180); return [{ wall: [S.plates, hsl(22, .44, .4), hsl(g, .3, .38), .5, .8], floor: [S.plates, hsl(20, .44, .3), hsl(g, .3, .3), .4, .7], ceil: [S.pad, hsl(22, .4, .4), hsl(22, .4, .2), .5, .5], trim: hsl(g, .3, .36) }, null]; }, own: ["machines", "tower", "well", "gallery", "windshaft"], doors: ["onion", "round", "keyhole"], roofs: ["barrel", "dome", "sag"], kit: { big: ["mmachine", "telescope", "mbig"], store: ["mstore"], small: ["barrel", "msmall"], hang: ["mhang", "fan"], wall: ["mwall", "clock", "rungs"] }, lamp: [1, 0] },
  sand: { min: 15, look: (r) => { const h = P(r, 28, 42), v = [S.marble, hsl(h, .34, .62), hsl(h, .3, .4), .9, .5]; return [{ wall: v, floor: [S.sand, hsl(h, .36, .6), hsl(h, .32, .46), .5, .1], ceil: [S.plain, hsl(h, .3, .6), hsl(h, .3, .44), .5, .4], trim: hsl(h, .3, .5), light: [0xffc48c, .1] }, null]; }, own: ["stepwell", "cathedral", "pond", "round"], doors: ["trapeze", "onion", "stepped", "keyhole"], roofs: ["dome", "pyramid", "groin"], kit: { big: ["ruin", "mbig", "bigbust", "tent"], small: ["msmall", "barrel", "tomb"], tree: ["palm"], seat: ["mseat", "bench"], table: ["mtable"], wall: ["mwall", "fdoor"], store: ["mstore"] }, land: "dunes" },
  quiet: { min: 17, look: (r) => { const h = P(r, 200, 260), v = [S.foam, hsl(h, .08, .26), hsl(h, .08, .08), P(r, .3, .7), 0]; return [{ wall: v, floor: [S.carpet, hsl(h, .06, .2), hsl(h, .06, .13), .5, 0], ceil: v, trim: 0x23262a }, null]; }, own: ["lonely", "screens", "round"], doors: ["slit", "door", "low"], kit: { seat: ["mseat", "chair"], store: ["mstore"], big: ["mbig"], small: ["msmall", "flamp"], screen: ["mscreen"] } },
  map: { min: 19, look: (r) => { const h = P(r, 30, 200); return [{ wall: [S.contour, hsl(h, .24, .7), hsl(h - 40, .3, .38), .5, .2], floor: [S.contour, hsl(h + 40, .2, .58), hsl(h + 40, .24, .34), .5, .2], ceil: [S.contour, hsl(h + 100, .2, .7), hsl(h + 100, .24, .46), .5, .2], trim: hsl(h - 40, .3, .36) }, null]; }, own: ["classroom", "aisles", "nowhere"], doors: ["wavy", "arch", "skew"], roofs: ["wave", "sag"], kit: { big: ["signpost", "telescope", "boat", "mbig"], tree: ["signpost", "pine"], wall: ["picture", "notice", "mwall"], table: ["desk", "mtable"] }, land: "hills" },
  staring: { min: 22, look: (r) => { const h = P(r, 0, 360); return [{ wall: [S.eyes, hsl(h, .16, .42), 0xd8d2c0, .5, .3], floor: [S.carpet, hsl(h, .18, .24), hsl(h, .18, .16), .5, .4], ceil: [S.plain, hsl(h, .1, .54), hsl(h, .1, .44), .5, .4], trim: hsl(h, .2, .18) }, { wall: [S.damask, hsl(h, .16, .4), hsl(h, .1, .56), .6, .3], floor: [S.carpet, hsl(h, .18, .24), hsl(h, .18, .16), .5, .4], ceil: [S.plain, hsl(h, .1, .54), hsl(h, .1, .44), .5, .4], trim: hsl(h, .2, .18) }]; }, own: ["statues", "parlour", "chairs"], doors: ["keyhole", "arch", "framed"], kit: { small: ["bust", "bear"], big: ["bigbust", "mbig"], wall: ["picture", "clock"], seat: ["armchair", "dchair"] } },
  organ: { min: 25, look: (r) => { const h = P(r, 330, 385), v = [S.organ, hsl(h, .5, .3), hsl(h, .55, .1), .5, 0]; return [{ wall: v, floor: [S.organ, hsl(h, .5, .22), hsl(h, .55, .08), .5, 0], ceil: v, trim: hsl(h, .5, .13) }, null]; }, own: ["shrinking", "slant", "tilted", "pond"], doors: ["mouse", "round", "onion"], roofs: ["sag", "wave", "barrel"], kit: { seat: ["mseat", "dchair"], small: ["msmall"], big: ["mbig"], tree: ["mtree"], hang: ["mhang"], bed: ["tub", "bed"] } },
  facades: { min: 28, look: (r) => { const h = r.pick([215, 20, 40, 260]); return [{ wall: [S.facade, hsl(h, .12, P(r, .12, .3)), hsl(r.pick([38, 38, 200]), .9, .72), .5, .3, .8], floor: [r.pick([S.hex, S.bays, S.plain]), 0x3a3c40, 0x24262a, .3, .4], ceil: [S.stars, 0x06070c, 0xcfdcff, .4, 0, .6], trim: 0x3a3c40, light: [0xffc878, .1] }, null]; }, own: ["street", "shaft", "crossing", "garage", "trenches"], doors: ["wide", "arch", "tall"], kit: { seat: ["bench"], store: ["booth", "vending"], small: ["mailbox", "bin", "cone", "traffic"], big: ["car", "busstop", "nowhere"], wall: ["fdoor", "exit"], tree: ["signpost", "phonepole"], hang: ["moon", "cloud"] } },
  heaven: { min: 32, look: (r) => { const h = P(r, 180, 320); return [{ wall: [S.sky, hsl(h, .5, .7), 0xeef4f2, .5, .1, .5], floor: [S.cloud, 0xe8eef0, hsl(h, .3, .8), .5, 0], ceil: [S.sky, hsl(h, .5, .56), 0xdfeef0, 1, .1, .5], trim: 0xe4e8e4, bright: 1, light: [hsl(h, .4, .86), .32] }, null]; }, own: ["chapel", "cathedral", "lonely", "stairhall"], doors: ["arch", "onion", "round"], roofs: ["dome", "barrel"], kit: { seat: ["pew", "mseat"], small: ["bust", "msmall"], big: ["fountain", "mbig", "nowhere", "bigbust"], hang: ["cloud", "airballoon", "mhang"], tree: ["mtree"] } },
};
/** Past a certain level some realms have no family: any pattern in any colours, all their furniture made up. */
function unnamed(r) {
  const h = P(r, 0, 360), g = r.pick([0, 0, 25, 150, 180]), dark = r.chance(.35), l = dark ? P(r, .1, .24) : P(r, .4, .72), s = P(r, .06, .4), id = () => r.pick([S.plain, S.tile, S.checker, S.stripe, S.damask, S.brick, S.planks, S.hex, S.marble, S.candy, S.dots, S.plates, S.drawers, S.seventies, S.pad, S.dado, S.foam, S.contour, S.panel, S.organ, S.ice, S.carpet]);
  const main = { wall: [id(), hsl(h, s, l), hsl(h + g, s * 1.2, l * (dark ? 1.9 : .6)), r(), P(r, 0, .5)], floor: [id(), hsl(h + g, s, l * .8), hsl(h, s, l * .5), r(), P(r, 0, .4)], ceil: [r.pick([S.plain, S.panel, S.pad, S.planks, S.foam]), hsl(h, s * .7, Math.min(.9, l * 1.15)), hsl(h, s * .7, l * .8), r(), .2], trim: hsl(h + g, s, l * .5) };
  return [main, null];
}
const UNNAMED_KIT = { seat: ["mseat"], table: ["mtable"], store: ["mstore"], small: ["msmall"], big: ["mbig", "mbig", "mmachine"], hang: ["mhang"], tree: ["mtree"], wall: ["mwall", "fdoor"], screen: ["mscreen"], bed: ["bed"] };

// ── The one thing that is not right ─────────────────────────────────────────────────────
/**
 * [id, level, set(R, r)]. A rule holds for every room of the realm, so you have time to notice. The flags are read by
 * `Dress` (maze-rooms.js) and the made-up rooms (maze-compose.js):
 *   scale, grow (bigger away from the realm's middle), face (all furniture looks at one point), yaw (all of it one way),
 *   many (a factor), one (a single kind of everything), flip (chance of hanging from the ceiling), side (standing on the walls),
 *   flood (water, metres), tall (a factor), dark (lamps left out), hue (colour of the lamps), tint (all furniture one colour),
 *   extra ([kind, how many, o]: added to each room), stacked, twin (each piece again, mirrored across the room), bare.
 */
export const RULES = [
  ["plain", 0, () => {}], ["plain2", 0, () => {}],
  ["low", 0, (R, r) => { R.tall = P(r, .5, .66); }], ["high", 0, (R, r) => { R.tall = P(r, 1.7, 2.6); }],
  ["clocks", 0, (R, r) => { R.extra.push(["clock", 3, { v: r.int(0, 2) }]); }], ["toodoors", 0, (R, r) => { R.extra.push(["fdoor", 4, { v: r.int(0, 4) }]); }],
  ["mouths", 0, (R) => { R.mouths = [0, 2, 0]; }], ["spreading", 0, (R) => { R.rot = .5; }],
  ["dim", 0, (R) => { R.dark = .55; }], ["empty", 0, (R) => { R.bare = .8; }], ["facing", 0, (R) => { R.face = 1; }], ["sameway", 0, (R, r) => { R.yaw = r.int(0, 3) * Math.PI / 2; }],
  ["windows", 1, (R, r) => { R.extra.push(["skywin", 3, { v: r.pick([0, 2]) }]); }], ["single", 1, (R) => { R.one = 1; }], ["upturned", 2, (R) => { R.flip = .6; }], ["flood", 2, (R, r) => { R.flood = P(r, .1, .32); }],
  ["small", 3, (R, r) => { R.scale = P(r, .45, .62); R.many = 1.6; }], ["large", 3, (R, r) => { R.scale = P(r, 1.45, 1.9); }], ["crowded", 4, (R) => { R.many = 2.4; }], ["wallborne", 4, (R) => { R.side = .7; }],
  ["amber", 5, (R) => { R.hue = 0xff9a3c; R.dark = .2; }], ["twin", 6, (R) => { R.twin = 1; }], ["growing", 7, (R) => { R.grow = 1; }], ["covered", 7, (R) => { R.tint = 0xb8b4a8; }], ["red", 8, (R) => { R.hue = 0xff3a24; R.dark = .3; }],
  ["stacked", 9, (R) => { R.stacked = 1; }], ["screens", 9, (R) => { R.extra.push(["tv", 1, {}]); }], ["balloons", 10, (R) => { R.extra.push(["balloon", 3, { loose: 1 }]); }], ["watched", 11, (R) => { R.extra.push(["bust", 1, { loose: 1 }]); R.face = 1; }],
  ["weather", 12, (R) => { R.extra.push(["cloud", 1, { hang: 1 }]); }], ["green", 13, (R) => { R.hue = 0x6aff9a; }], ["onecolour", 14, (R, r) => { R.tint = hsl(P(r, 0, 360), .5, .42); }], ["shrunkdoors", 15, (R) => { R.doors = [["low", 5], ["door", 3]]; R.tall = .56; }],
  ["halves", 16, (R) => { R.twin = 1; R.yaw = 0; }], ["embers", 18, (R) => { R.dark = .9; R.extra.push(["ember", 2, { ember: 1 }]); }], ["notices", 19, (R, r) => { R.extra.push(["notice", 5, { v: r.int(0, 7) }]); }], ["blue", 20, (R) => { R.hue = 0x4a8cff; R.dark = .15; }],
  ["teddies", 21, (R) => { R.extra.push(["bear", 2, { loose: 1 }]); }], ["tiny", 23, (R) => { R.scale = .28; R.many = 3; }], ["deep", 24, (R, r) => { R.flood = P(r, .5, .75); }], ["huge", 26, (R) => { R.scale = 2.6; }], ["exits", 29, (R, r) => { R.extra.push(["exit", 6, { v: r.int(0, 3) }]); }],
  ["graves", 31, (R) => { R.extra.push(["tomb", 1, { loose: 1 }]); }], ["pink", 33, (R) => { R.hue = 0xff6ad0; R.dark = .1; }], ["inverted", 36, (R) => { R.flip = 1; }], ["blackout", 40, (R) => { R.dark = 1; }],
];

// ── Building habits ─────────────────────────────────────────────────────────────────────
/** Room kinds any realm may be built of: their furniture comes from the realm. [kind, level]. */
const BUILD = [
  ["pillars", 0], ["queuestair", 0], ["sunken", 0], ["amphi", 0], ["gallery", 0], ["terraces", 0], ["stairhall", 0], ["lowhall", 0], ["enfilade", 0], ["climb", 0], ["ramps", 0], ["crossing", 0], ["lonely", 0], ["chairs", 0], ["divide", 0], ["sensor", 0], ["duplex", 0], ["travelator", 0], ["trenches", 1], ["airlock", 1], ["hoist", 1], ["windshaft", 2], ["causeway", 2], ["pistons", 3], ["well", 1], ["tower", 1], ["shrinking", 1], ["plinths", 2], ["slope", 2],
  ["chasm", 3], ["slant", 3], ["round", 4], ["warren", 4], ["shaft", 5], ["again", 5], ["stepwell", 6], ["spiral", 7], ["hangar", 8], ["atrium", 9], ["cathedral", 11], ["tilted", 12], ["dropper", 13], ["nowhere", 15], ["giants", 18], ["doorfield", 20], ["sideways", 21], ["attic", 23], ["pendulum", 24],
];
const HABITS = {
  doors: ["door", "framed", "double", "slit", "arch", "round", "wide", "low", "tall", "skew", "leaning", "gone", "broken", "diamond", "triangle", "keyhole", "trapeze", "flare", "onion", "hexagon", "mouse", "wavy", "stepped"],
  roofs: ["barrel", "tent", "tilt", "slope", "dome", "pyramid", "sag", "wave", "saw", "groin", "funnel"], walls: ["wave", "saw", "lean", "ribs", "bulge", "niche"], corners: ["round", "cut", "scoop", "steps"],
};
/** Weight of a thing that has been met `n` times. */
export const fresh = (n) => 1 / (1 + .55 * (n || 0) ** .8);
/** `count` different entries of `list` ([value, weight]), by weight. */
export function some(r, list, count) { const left = list.slice(), out = []; while (left.length && out.length < count) { const v = r.weigh(left.map((q, k) => [k, q[1]])); out.push(left[v][0]); left.splice(v, 1); } return out; }

const UNNAMED = { look: unnamed, own: [], kit: UNNAMED_KIT, doors: [] };
/** What a realm's rooms are like as buildings: the kinds of room, and the ways its made-up ones are put together. */
function plans(R, r, F, level, seen, vocabulary) {
  // How much this realm bends its rooms: most are square, some never are.
  R.bent = r.weigh([[0, 5], [.25, 4], [.6, 2], [1, Math.min(2, level * .1)]]);
  R.grain = r.weigh([[.55, 3], [1, 4], [1.6, 2]]);   // small rooms, or large ones
  const build = some(r, BUILD.filter(([, m]) => m <= level).map(([k, m]) => [k, fresh(seen["t:" + k]) * (1 + Math.min(1, m * .06))]), r.int(5, 7));
  R.types = {}; for (const k of build) R.types[k] = r.pick([1, 1.6, 2.4]); for (const k of F.own) R.types[k] = (R.types[k] || 0) + r.pick([1.5, 2.5, 4]);
  // The ways its made-up rooms are put together: its own few out of all there are.
  for (const [name, list] of Object.entries(vocabulary)) R[name] = some(r, list.filter((q) => q[1] <= level).map((q) => [q[0], (q[2] || 1) * fresh(seen["i:" + q[0]])]), { floors: 3, inners: 4, tops: 3, ideas: 9 }[name] || 3);
}
/**
 * One patch of a theme area: the same place as all the rest of it (surfaces, furniture, lamps, doors, rules), with floor
 * plans of its own, so that a kilometre of one thing can still be got lost in.
 */
export function partOf(E, r, level, seen, vocabulary) { const R = { ...E }; plans(R, r, FAMILIES[E.family] || UNNAMED, level, seen, vocabulary); return R; }
/** A family other than plain concrete (and than `not`): for an area of its own, or for the odd room out. */
/**
 * The few families a maze's other areas are made of: `n` of them, drawn from those new enough, weighted by how little
 * they have been met. Fewer kinds per maze means each one is common enough to find, and its areas are not split up.
 */
export function familyPalette(r, level, seen, n) {
  const open = Object.keys(FAMILIES).filter((k) => k !== "concrete" && FAMILIES[k].min <= level + 6).map((k) => [k, fresh(seen["f:" + k])]);
  if (level >= 8) open.push(["unnamed", 1.5]);
  return some(r, open, n).map((k) => k);
}
export function areaFamily(r, level, seen, not) {
  const open = Object.keys(FAMILIES).filter((k) => k !== "concrete" && k !== not && FAMILIES[k].min <= level + 2).map((k) => [k, fresh(seen["f:" + k])]);
  if (level >= 8 && not !== "unnamed") open.push(["unnamed", 1.5]);
  return r.weigh(open);
}

/**
 * Make the realm whose number is `seed`. `level`: what may turn up. `seen`: how often each thing has been met, by id
 * ("f:hotel", "u:low", "i:queue"). `family`: which one (`familyFor`).
 */
export function makeRealm(r, seed, family, level, seen, vocabulary) {
  const F = FAMILIES[family] || UNNAMED;
  const R = { seed, family, level, extra: [], scale: 1, many: 1, tall: 1, flip: 0, side: 0, dark: 0, flood: 0, bare: 0, wet: F.wet || 0, mouths: F.mouths || null, rot: F.rot || 0, land: F.land || null, made: (Math.round(P(r, 0, 31)) << 15 | r.int(0, 32767)) << 2, rules: [] };
  const looks = F.look(r);
  R.looks = looks.map((l, k) => (l ? { ...l, key: seed + ":" + k } : null));
  // Far on, two places grow into each other: the floor of one under the walls of another.
  if (level >= 16 && R.looks[0] && r.chance(.3)) { const G = FAMILIES[r.pick(Object.keys(FAMILIES))].look(r)[0]; if (G) { R.looks[0] = { ...R.looks[0], floor: G.floor, key: seed + ":g" }; R.graft = 1; } }
  R.kit = {}; const invent = family !== "unnamed" && level >= 2 && r.chance(.35);
  for (const [use, list] of Object.entries(BASE_KIT)) {
    const own = F.kit[use] || list, made = "m" + { seat: "seat", table: "table", store: "store", small: "small", big: "big", hang: "hang", tree: "tree", wall: "wall", screen: "screen", bed: "" }[use];
    R.kit[use] = [...new Set(invent && MADE.has(made) && r.chance(.7) ? [made] : some(r, own.map((k) => [k, 1]), r.int(1, 3)))];
  }
  R.has = new Set(Object.values(R.kit).flat());
  R.doors = [...new Set([...some(r, (F.doors.length ? F.doors : HABITS.doors).map((k) => [k, 1]), 2), ...(level >= 3 && r.chance(.4) ? [r.pick(HABITS.doors)] : [])])].filter((k) => k !== "span").map((k, i) => [k, i ? 4 : 9]);
  R.roofs = F.roofs && r.chance(.7) ? some(r, F.roofs.map((k) => [k, 1]), 2) : some(r, HABITS.roofs.map((k) => [k, 1]), 2);
  R.walls = some(r, HABITS.walls.map((k) => [k, 1]), 1); R.corners = r.pick(HABITS.corners);
  R.warm = F.lamp ? F.lamp[0] : r.pick([0, 0, .3]);
  R.lamps = r.weigh([["mixed", 5], ["area", 3], ["roof", 3], ["wall", 1]]);
  plans(R, r, F, level, seen, vocabulary);
  const rules = RULES.filter((q) => q[1] <= level), n = level < 2 ? 1 : r.weigh([[1, 6], [2, Math.min(5, level * .2)], [3, Math.max(0, level - 24) * .15]]);
  for (const id of some(r, rules.map((q) => [q[0], fresh(seen["u:" + q[0]]) * (q[1] ? 1 : .7)]), n)) { rules.find((q) => q[0] === id)[2](R, r); R.rules.push(id); }
  if (R.flood && R.land) R.flood = 0;
  return R;
}

/** Any look there is, for the one room that does not belong. */
export function strayLook(r, level) {
  if (r.chance(.45)) return LOOKS[r.pick(Object.keys(LOOKS))];
  const open = Object.values(FAMILIES).filter((f) => !f.base && f.min <= level + 12), l = r.pick(open).look(r);
  return l[0] || LOOKS.red;
}
