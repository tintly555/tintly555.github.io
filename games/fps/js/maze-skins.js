/**
 * Surfaces for the rooms of the Zombie Arena maze that are not bare concrete: tiles, wallpaper, carpet, brick, painted
 * skies, book walls, lit towers and so on. All of them are drawn by one shader on one material, so a room in another
 * style costs no texture and never compiles anything while you play.
 *
 * A look is { wall, floor, ceil } of [skin, colourA, colourB, param, wear, glow], plus optional `tint` (everything in
 * the room takes this colour), `trim` (door casings) and `light` ([colour, strength] that every cell gives off).
 * `from` ([x, z]) in a look is where its floor is measured from, for the ones that are drawn once and not over and over
 * (`diamond`: a baseball field from its home plate, `court`: games marked on a gym floor).
 *   param 0..1: the pattern's size, or whatever the skin says    wear 0..1: stains    glow 0..1: light of its own
 */
export const SKIN = {
  plain: 0, tile: 1, checker: 2, stripe: 3, damask: 4, brick: 5, planks: 6, hex: 7, grid: 8, sky: 9, grass: 10, sand: 11, facade: 12, sketch: 13,
  pixel: 14, stars: 15, marble: 16, foam: 17, candy: 18, dots: 19, plates: 20, eyes: 21, snow: 22, books: 23, drawers: 24, seventies: 25, pad: 26,
  dado: 27, carpet: 28, panel: 29, organ: 30, contour: 31, hedge: 32, cloud: 33, ice: 34, bays: 35,
  confetti: 36, vinyl: 37, shards: 38, mats: 39, terrazzo: 40, mural: 41, doodle: 42, goggles: 43, mosaic: 44, bands: 45, rot: 46, balls: 47,
  diamond: 48, court: 49, hole: 50, apron: 51, flowers: 52, lattice: 53, gallery: 54,
};
const S = SKIN;

export const LOOKS = {
  backrooms: { wall: [S.damask, 0xc9b45f, 0xb39c49, .3, .55], floor: [S.carpet, 0x8f7b45, 0x6e5d33, .5, .7], ceil: [S.panel, 0xcfc9a8, 0x8a8468, .5, .5], trim: 0x6d5f35 },
  poolrooms: { wall: [S.tile, 0xd4dedb, 0x9db0ae, .12, .12], floor: [S.tile, 0xc6d6d4, 0x93a8a6, .12, .15], ceil: [S.plain, 0xdde4e1, 0xb9c6c3, .5, .1], trim: 0xbfccca, bright: 1 },
  bluepool: { wall: [S.tile, 0x5fa9b8, 0xcfe0e0, .08, .2], floor: [S.tile, 0x4c97a8, 0xbcd4d4, .08, .2], ceil: [S.plain, 0xcddcda, 0x9fb8b8, .5, .2], trim: 0xdfe6e4, bright: 1 },
  hotel: { wall: [S.stripe, 0x7c2f2a, 0xa88445, .4, .25], floor: [S.hex, 0xa8481f, 0x3a130f, .5, .3], ceil: [S.plain, 0xcbbd9b, 0xa3946f, .5, .3], trim: 0x3d2416 },
  grand: { wall: [S.damask, 0x2f5a4a, 0x9a8443, .7, .25], floor: [S.checker, 0xcfc8b4, 0x23211f, .5, .2], ceil: [S.pad, 0xc9b98c, 0x8a7440, .8, .2], trim: 0x9a7d38 },
  school: { wall: [S.dado, 0xc9c7a8, 0x6f9a86, .5, .4], floor: [S.dots, 0x8c8a78, 0x5d6358, .1, .4], ceil: [S.panel, 0xc6c4b4, 0x7f7d70, .5, .5], trim: 0x7b8f84 },
  hospital: { wall: [S.dado, 0xd2d8d2, 0x5f9a9c, .5, .25], floor: [S.checker, 0xb9c6c0, 0x8fa8a2, .7, .3], ceil: [S.panel, 0xd0d4cf, 0x8f9793, .5, .3], trim: 0x9fb0ac },
  pinkbath: { wall: [S.tile, 0xd99aa2, 0xe9dccf, .1, .25], floor: [S.checker, 0xe4ddd0, 0x2a2628, .12, .3], ceil: [S.plain, 0xe0b9b6, 0xc79a98, .5, .3], trim: 0xe6d7c8 },
  greenbath: { wall: [S.tile, 0x7fae8a, 0xdfe0cc, .16, .4], floor: [S.tile, 0x4d5b4c, 0x9aa38e, .05, .4], ceil: [S.plain, 0xc3ccb4, 0x93a084, .5, .5], trim: 0xd8d8c2 },
  neon: { wall: [S.grid, 0x07050d, 0xff2f9a, .35, 0, .9], floor: [S.grid, 0x05060d, 0x2fd6ff, .35, 0, .9], ceil: [S.plain, 0x0c0a14, 0x05040a, .5, 0], trim: 0x1a1326, light: [0xa050ff, .16] },
  matrix: { wall: [S.grid, 0x04090a, 0x36ff8a, .1, 0, .5], floor: [S.grid, 0x04090a, 0x36ff8a, .1, 0, .5], ceil: [S.grid, 0x04090a, 0x36ff8a, .1, 0, .5], tint: 0x2c6b45, trim: 0x123a24, light: [0x36ff8a, .07] },
  vapor: { wall: [S.sky, 0xff7fa8, 0x5a3fa8, .5, .1, .5], floor: [S.grid, 0x150a2c, 0xff5fd0, .5, 0, .9], ceil: [S.stars, 0x1c1040, 0xffd0f0, .5, 0, .7], trim: 0xf2c4dc, light: [0xff90d0, .24] },
  sketch: { wall: [S.sketch, 0xe6e2d6, 0x23211f, .5, 0, .1], floor: [S.sketch, 0xe6e2d6, 0x23211f, .5, 0, .1], ceil: [S.sketch, 0xe6e2d6, 0x23211f, .5, 0, .1], tint: 0xd8d4c8, trim: 0x23211f, bright: 1, light: [0xf0ece0, .24] },
  pixel: { wall: [S.pixel, 0x5a7a3c, 0x7a5636, .5, 0], floor: [S.pixel, 0x4f8a34, 0x3f7028, .5, 0], ceil: [S.pixel, 0x5f8fd0, 0xdfe8f4, .8, 0, .3], trim: 0x5b4326, light: [0xcfe0f4, .14] },
  arcadefloor: { wall: [S.plain, 0x1a1430, 0x0d0a1c, .5, .2], floor: [S.seventies, 0x2a1c5a, 0xd84a9a, .3, .1, .25], ceil: [S.stars, 0x0a0818, 0x9fd0ff, .4, 0, .5], trim: 0x5a2c86 },
  heaven: { wall: [S.sky, 0x86c4dc, 0xeef4f2, .5, .1, .5], floor: [S.cloud, 0xe8eef0, 0xb9d0dc, .5, 0], ceil: [S.sky, 0x4f9cc8, 0xdfeef0, 1, .1, .5], trim: 0xe4e8e4, bright: 1, light: [0xcfe6ee, .34] },
  playpen: { wall: [S.sky, 0x79c3cf, 0xd9eee6, .5, .45, .32], floor: [S.grass, 0x5e9a4a, 0x86b85a, .5, .1], ceil: [S.sky, 0x5fb4c8, 0xd9eee6, 1, .45, .32], trim: 0xd9c9a0, light: [0xb8e4e4, .24] },
  night: { wall: [S.stars, 0x070a18, 0xcfdcff, .5, 0, .9], floor: [S.grass, 0x1f3a2c, 0x2c4f38, .5, .1], ceil: [S.stars, 0x05070f, 0xcfdcff, .5, 0, .9], trim: 0x2a3140, light: [0x8fa4e0, .12] },
  beach: { wall: [S.sky, 0xe8935c, 0xf4d9a8, .5, .3, .4], floor: [S.sand, 0xc9a878, 0xa9865a, .5, .1], ceil: [S.sky, 0x8a86b0, 0xf0c8a0, 1, .3, .4], trim: 0xd8c4a0, light: [0xffc48c, .3] },
  cellar: { wall: [S.brick, 0x7a3f30, 0x5c5248, .4, .6], floor: [S.brick, 0x4c4440, 0x2c2826, .6, .6], ceil: [S.planks, 0x4a3524, 0x23180f, .6, .5], trim: 0x3a2a1e },
  whitebrick: { wall: [S.brick, 0xc4c2b8, 0x8f8d84, .4, .35], floor: [S.planks, 0x8c6a44, 0x4a3420, .4, .3], ceil: [S.plain, 0xcfcdc2, 0xa3a196, .5, .3], trim: 0x5a4630 },
  sauna: { wall: [S.planks, 0xb0834e, 0x6d4a28, .3, .2], floor: [S.planks, 0x9a7040, 0x553a20, .5, .3], ceil: [S.planks, 0xa87a48, 0x6d4a28, .4, .2], trim: 0x7a5630 },
  museum: { wall: [S.marble, 0xcac6bc, 0x7d7a74, .5, .1], floor: [S.marble, 0x4b4744, 0xa8a29a, .4, .1], ceil: [S.pad, 0xd0ccc0, 0x9a968a, 1, .1], trim: 0xb4ae9e },
  blackmarble: { wall: [S.marble, 0x1b1a1d, 0x9a8a5a, .5, 0], floor: [S.marble, 0x232125, 0xb09a60, .6, 0], ceil: [S.plain, 0x0e0d0f, 0x08080a, .5, 0], trim: 0x9a8040 },
  candy: { wall: [S.candy, 0xd8788e, 0xe9e2d8, .5, .15], floor: [S.dots, 0xe4dccb, 0x7fb8b0, .6, .2], ceil: [S.plain, 0xe8c8c8, 0xd0a0a8, .5, .2], trim: 0xe9e2d8 },
  mint: { wall: [S.dots, 0x9cc8b4, 0xe4ecde, .3, .2], floor: [S.candy, 0xe2d8c4, 0xcf8f7a, .3, .2], ceil: [S.plain, 0xd9e6da, 0xb0c8b8, .5, .2], trim: 0xe2e6d8 },
  red: { wall: [S.plain, 0x8a1410, 0x5a0a08, .5, .3], floor: [S.plain, 0x7a100c, 0x4a0806, .5, .3], ceil: [S.plain, 0x8a1410, 0x5a0a08, .5, .3], tint: 0x9a1812, trim: 0x8a1410 },
  blue: { wall: [S.plain, 0x1c3f8a, 0x122a5c, .5, .3], floor: [S.plain, 0x16336f, 0x0e2148, .5, .3], ceil: [S.plain, 0x1c3f8a, 0x122a5c, .5, .3], tint: 0x2450a8, trim: 0x1c3f8a },
  yellow: { wall: [S.plain, 0xb8921c, 0x8a6a12, .5, .3], floor: [S.plain, 0xa88418, 0x7c600f, .5, .3], ceil: [S.plain, 0xb8921c, 0x8a6a12, .5, .3], tint: 0xc9a024, trim: 0xb8921c },
  white: { wall: [S.plain, 0xe4e4e0, 0xd8d8d4, .5, 0, .12], floor: [S.plain, 0xe0e0dc, 0xd4d4d0, .5, 0, .12], ceil: [S.plain, 0xe8e8e4, 0xdcdcd8, .5, 0, .12], tint: 0xdcdcd8, trim: 0xe0e0dc, bright: 1, light: [0xf0f0ea, .3] },
  black: { wall: [S.plain, 0x0b0b0d, 0x050506, .5, 0], floor: [S.plain, 0x101012, 0x08080a, .5, 0], ceil: [S.plain, 0x09090b, 0x040405, .5, 0], trim: 0x141416 },
  alice: { wall: [S.checker, 0xd8d4c8, 0x161517, .5, .1], floor: [S.checker, 0xd8d4c8, 0x161517, .5, .1], ceil: [S.checker, 0xd8d4c8, 0x161517, .5, .1], trim: 0x8a1f1a },
  eyes: { wall: [S.eyes, 0x6b5a78, 0xd8d2c0, .5, .3], floor: [S.carpet, 0x3c3246, 0x2a2232, .5, .4], ceil: [S.plain, 0x8a7f94, 0x6b6076, .5, .4], trim: 0x2f2638 },
  signal: { wall: [S.snow, 0x9aa6b0, 0x000000, .5, 0, .28], floor: [S.plain, 0x141517, 0x0b0c0d, .5, .2], ceil: [S.plain, 0x101113, 0x08090a, .5, 0], trim: 0x1c1e20, light: [0xa8b8c8, .12] },
  ship: { wall: [S.plates, 0x59656a, 0x2c3336, .5, .5], floor: [S.plates, 0x4a5356, 0x23282a, .3, .5], ceil: [S.plates, 0x485054, 0x23282a, .7, .5], trim: 0x8a5a20 },
  copper: { wall: [S.plates, 0x9a5f3a, 0x3f7f70, .5, .7], floor: [S.plates, 0x7a4a2c, 0x35695c, .4, .7], ceil: [S.pad, 0x9a5f3a, 0x4f3420, .5, .5], trim: 0x3f7f70 },
  box: { wall: [S.stripe, 0xa88256, 0x9a744a, .05, .25], floor: [S.stripe, 0x9c774c, 0x8f6b42, .05, .3], ceil: [S.stripe, 0xa88256, 0x9a744a, .05, .25], tint: 0xa88256, trim: 0x8a6538 },
  quiet: { wall: [S.foam, 0x3a3f46, 0x15171a, .5, 0], floor: [S.foam, 0x34383e, 0x121416, .3, 0], ceil: [S.foam, 0x3a3f46, 0x15171a, .5, 0], trim: 0x23262a },
  padded: { wall: [S.pad, 0xcfc6ae, 0x8a8068, .5, .3], floor: [S.pad, 0xc2b89e, 0x7c725a, .5, .4], ceil: [S.pad, 0xcfc6ae, 0x8a8068, .5, .3], trim: 0x9a8f74 },
  library: { wall: [S.books, 0x6a4a2c, 0x7a2f28, .5, .1], floor: [S.planks, 0x6b4526, 0x3a2413, .4, .2], ceil: [S.planks, 0x5a3c22, 0x2e1d10, .7, .2], trim: 0x3f2816 },
  drawers: { wall: [S.drawers, 0x8a6236, 0x4a3018, .4, .2], floor: [S.checker, 0x9a8a68, 0x4c3f2c, .4, .3], ceil: [S.planks, 0x7a5832, 0x4a3018, .7, .2], trim: 0x5f4122 },
  seventies: { wall: [S.seventies, 0xb8641c, 0xe0c48a, .6, .25], floor: [S.carpet, 0x7a4a1c, 0x55310f, .6, .3], ceil: [S.plain, 0xd8c49a, 0xb09a6c, .5, .3], trim: 0x5a3414 },
  organ: { wall: [S.organ, 0x7a2430, 0x2c0a12, .5, 0], floor: [S.organ, 0x5c1a24, 0x22080e, .5, 0], ceil: [S.organ, 0x7a2430, 0x2c0a12, .5, 0], trim: 0x3a1018 },
  map: { wall: [S.contour, 0xcfc49c, 0x7a5a34, .5, .2], floor: [S.contour, 0x9ab08a, 0x4c6a48, .5, .2], ceil: [S.contour, 0xa8c4cc, 0x5a7f92, .5, .2], trim: 0x6a5232 },
  frost: { wall: [S.ice, 0x9cc4d4, 0xe8f2f4, .5, 0], floor: [S.ice, 0x84b0c4, 0xdcecf0, .4, 0], ceil: [S.ice, 0xa8ccd8, 0xf0f6f6, .6, 0], trim: 0xc8dce2, bright: 1, light: [0xcfe8f0, .12] },
  towers: { wall: [S.facade, 0x23262c, 0xffc878, .5, .3, .8], floor: [S.hex, 0x3a3c40, 0x24262a, .3, .4], ceil: [S.stars, 0x06070c, 0xcfdcff, .4, 0, .6], trim: 0x3a3c40, light: [0xffc878, .1] },
  hedges: { wall: [S.hedge, 0x3f6b34, 0x274a24, .5, 0], floor: [S.grass, 0x5a8f46, 0x7cae58, .5, 0], ceil: [S.sky, 0x6fb4cc, 0xe4f0ea, 1, .2, .4], trim: 0x8a7a58, light: [0xd8ecf0, .4] },
  carpark: { wall: [S.dado, 0x9a9a94, 0xb8901c, .3, .6], floor: [S.bays, 0x5a5b5a, 0xb8b4a0, .5, .5], ceil: [S.plain, 0x7c7c78, 0x5a5a56, .5, .6], trim: 0x5a5a56 },
};

/** The places of maze-places.js, and any odd room that borrows from them. */
Object.assign(LOOKS, {
  aqua: { wall: [S.mosaic, 0x5fb4b2, 0xdce8e2, .5, .15], floor: [S.tile, 0x9ccbc8, 0xe0eae4, .1, .12], ceil: [S.plain, 0xd3e2dd, 0xb4ccc8, .5, .25], trim: 0xe8ece6, bright: 1 },
  aquanight: { wall: [S.mosaic, 0x2f7d80, 0x9cc4bd, .5, .3], floor: [S.tile, 0x5f9c9a, 0xa9c8c2, .1, .25], ceil: [S.plain, 0x3e6664, 0x24403f, .5, .4], trim: 0x9ab4ae },
  concourse: { wall: [S.plain, 0xc9c5b8, 0xa8a495, .5, .2], floor: [S.terrazzo, 0xa9a69c, 0x5c6468, .4, .12], ceil: [S.panel, 0xcac8be, 0x8c8a80, .5, .3], trim: 0x5a6064 },
  apron: { wall: [S.apron, 0x2c3338, 0x06080d, .5, 0, .9], floor: [S.terrazzo, 0xa9a69c, 0x5c6468, .4, .12], ceil: [S.panel, 0xcac8be, 0x8c8a80, .5, .3], trim: 0x2c3338 },
  lounge: { wall: [S.plain, 0xc9c5b8, 0xa8a495, .5, .2], floor: [S.confetti, 0x23303c, 0x4c7f8a, .3, .2], ceil: [S.panel, 0xcac8be, 0x8c8a80, .5, .3], trim: 0x5a6064 },
  ballpark: { wall: [S.sky, 0x6fb0d0, 0xdfeae2, .5, .25, .3], floor: [S.grass, 0x4f8a3c, 0x6fa04a, .5, .1], ceil: [S.panel, 0xc9cabf, 0x8d8e84, .5, .4], trim: 0x3c5a48, light: [0xe6eee6, .3] },
  playcentre: { wall: [S.mural, 0x6fb6d8, 0x6fae4e, .5, .15], floor: [S.mats, 0x4f7fb4, 0xd2ae4a, .5, .15], ceil: [S.panel, 0xd2cdbd, 0x96917f, .5, .4], trim: 0xb8483c },
  playnight: { wall: [S.mural, 0x35607e, 0x35603c, .5, .45], floor: [S.terrazzo, 0x7fb4b8, 0x1f5c70, .5, .2], ceil: [S.panel, 0x8f9086, 0x55564e, .5, .7], trim: 0xc2a23c },
  ballpit: { wall: [S.mats, 0xb8443a, 0xc9a236, .5, .1], floor: [S.balls, 0xffffff, 0x101010, .5, 0], ceil: [S.panel, 0xd2cdbd, 0x96917f, .5, .4], trim: 0xb8483c },
  drawnon: { wall: [S.doodle, 0xd9d4c2, 0x26221e, .5, .25], floor: [S.dots, 0x8c8a78, 0x5d6358, .1, .4], ceil: [S.panel, 0xc6c4b4, 0x7f7d70, .5, .5], trim: 0x7f9a86 },
  watching: { wall: [S.goggles, 0xe2dfd4, 0x9a968a, .5, .2], floor: [S.goggles, 0xdcd8cb, 0x9a968a, .5, .3], ceil: [S.goggles, 0xe6e4da, 0x9a968a, .5, .2], trim: 0xdedace },
  infirmary: { wall: [S.dado, 0xd2dad4, 0x7fa8a4, .5, .35], floor: [S.terrazzo, 0xb8c2ba, 0x6f8a88, .3, .25], ceil: [S.panel, 0xd0d6d0, 0x8f9a96, .5, .5], trim: 0x9ab0aa },
  emptystore: { wall: [S.stripe, 0xcdbf86, 0xb8a868, .1, .3], floor: [S.vinyl, 0xe2dcc6, 0x8a8068, .35, .2], ceil: [S.panel, 0xcfc79c, 0x958d64, .5, .45], trim: 0xe4e0cc },
  flowerhall: { wall: [S.stripe, 0xd9a878, 0xc89464, .1, .35], floor: [S.flowers, 0x33502a, 0xc4402f, .5, .1], ceil: [S.panel, 0xd8b8a0, 0x9a7864, .5, .45], trim: 0xe0cba8 },
  flowerpath: { wall: [S.stripe, 0xd9a878, 0xc89464, .1, .35], floor: [S.brick, 0xb08a70, 0x7a5e4c, .5, .3], ceil: [S.panel, 0xd8b8a0, 0x9a7864, .5, .45], trim: 0xe0cba8 },
  foodcourt: { wall: [S.bands, 0xb06fa8, 0x4f8fb0, .7, .2], floor: [S.shards, 0xffffff, 0x3f6fa0, .5, .15], ceil: [S.plain, 0xc9b6cc, 0xa08cae, .5, .3], trim: 0x5fa0b4 },
  funhouse: { wall: [S.plain, 0x16131f, 0x0c0a14, .5, .1], floor: [S.bands, 0xe4e0d2, 0x141318, .4, .15], ceil: [S.panel, 0xb0aa94, 0x6c6858, .5, .5], trim: 0x3f8f5a },
  wonder: { wall: [S.stars, 0x040308, 0xb0203a, .5, 0, .5], floor: [S.checker, 0x6f9cd6, 0x0a0c14, .5, .05], ceil: [S.plain, 0x040308, 0x020204, .5, 0], trim: 0x7a2420 },
  rotten: { wall: [S.rot, 0x8a8f7a, 0x0d0d0b, .55, .7], floor: [S.rot, 0x55584c, 0x0a0a09, .6, .8], ceil: [S.rot, 0x6a6c5c, 0x080807, .7, .8], trim: 0x23241f },
  queue: { wall: [S.lattice, 0x7d8a90, 0x20262a, .5, .2], floor: [S.plates, 0x5c6468, 0x3a3630, .5, .4], ceil: [S.plates, 0x3a4044, 0x24282b, .7, .4], trim: 0xb08a2a },
  station: { wall: [S.bands, 0xb23a30, 0xd9d2bc, .12, .35], floor: [S.plates, 0x6a6258, 0x4a3a2c, .4, .4], ceil: [S.plates, 0x3a4044, 0x24282b, .7, .4], trim: 0xb08a2a },
  deadmall: { wall: [S.gallery, 0xc2b8a2, 0x7a7466, .5, .3], floor: [S.vinyl, 0xb9b2a0, 0x6a6458, .8, .3], ceil: [S.plain, 0x6a6a64, 0x45463f, .5, .4], trim: 0x5a5348 },
  bleachers: { wall: [S.planks, 0x6a7a80, 0x3a4448, .5, .4], floor: [S.planks, 0x5f7f96, 0x34444f, .5, .35], ceil: [S.panel, 0xc9cabf, 0x8d8e84, .5, .4], trim: 0x3c5a48 },
  sportshall: { wall: [S.dado, 0xd0c8ae, 0x3f6f9a, .9, .25], floor: [S.court, 0xb98a50, 0x7a5228, .5, .08], ceil: [S.plates, 0x8d9290, 0x5a5e5c, .6, .3], trim: 0x4a5a64 },
});

/** How far the rot has come at a place, 0 to 1. `rot`: { seed, amount }; smooth, and the same from whichever chunk it is asked. */
export function spread(rot, x, z) {
  const h = (a, b) => { let n = Math.imul(a + 31, 374761393) ^ Math.imul(b + 57, 668265263) ^ rot.seed; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
  const v = (s, o) => { const a = x / s + o, b = z / s - o, i = Math.floor(a), j = Math.floor(b), u = (a - i) ** 2 * (3 - 2 * (a - i)), w = (b - j) ** 2 * (3 - 2 * (b - j)); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - w) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * w; };
  return Math.max(0, Math.min(1, (v(23, 0) * .7 + v(9, 40.5) * .3 - 1 + rot.amount) * 2.4));
}

const srgb = (v) => (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
const packed = new WeakMap();
/** The attribute bytes of one surface: { a: [r, g, b, wear], b: [r, g, b, param], tone: [skin, glow] } (colours as square roots of linear light). */
export function skinBytes(part) {
  let p = packed.get(part);
  if (!p) {
    const root = (hex) => [hex >> 16 & 255, hex >> 8 & 255, hex & 255].map((v) => Math.round(Math.sqrt(srgb(v / 255)) * 255));
    const [id, a, b, param = .5, wear = 0, glow = 0] = part;
    packed.set(part, p = { a: [...root(a), Math.round(wear * 255)], b: [...root(b), Math.round(param * 255)], tone: [id, Math.round(glow * 255)] });
  }
  return p;
}

const PARS = /* glsl */ `
uniform float uMazeTime;
varying vec2 vSkUv;
varying vec4 vSkA;
varying vec4 vSkB;
varying vec4 vSkT;
float skBump, skRough;
vec3 skGlow;
float skH( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
vec2 skH2( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * vec3( 0.1031, 0.1030, 0.0973 ) ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.xx + q.yz ) * q.zy ); }
float skN( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( skH( i ), skH( i + vec2( 1, 0 ) ), f.x ), mix( skH( i + vec2( 0, 1 ) ), skH( i + vec2( 1, 1 ) ), f.x ), f.y ); }
float skF( vec2 p ) { return skN( p ) * 0.55 + skN( p * 2.07 + 7.3 ) * 0.28 + skN( p * 4.3 + 3.1 ) * 0.17; }
/** How much of a line of width w (in cells) at every whole x is under this pixel, f wide. Far away it is its average. */
float skLine( float x, float w, float f ) { float d = abs( fract( x + 0.5 ) - 0.5 ); return mix( 1.0 - smoothstep( w * 0.5 - f * 0.7, w * 0.5 + f * 0.7, d ), w, smoothstep( 0.35, 0.8, f ) ); }
float skEdge( float d, float f ) { return smoothstep( - f, f, d ); }
vec3 skCells( vec2 p ) {   // nearest and second nearest point, and which
	vec2 i = floor( p ), f = p - i; float a = 9.0, b = 9.0, id = 0.0;
	for ( int y = -1; y <= 1; y ++ ) for ( int x = -1; x <= 1; x ++ ) { vec2 o = vec2( x, y ), q = o + 0.12 + 0.76 * skH2( i + o ) - f; float d = dot( q, q ); if ( d < a ) { b = a; a = d; id = skH( i + o + 5.0 ); } else if ( d < b ) b = d; }
	return vec3( sqrt( a ), sqrt( b ), id );
}
/** The colours children's things come in. */
vec3 skBright( float h ) { return h < 0.17 ? vec3( 0.48, 0.035, 0.03 ) : h < 0.34 ? vec3( 0.03, 0.12, 0.42 ) : h < 0.51 ? vec3( 0.62, 0.4, 0.035 ) : h < 0.68 ? vec3( 0.03, 0.25, 0.1 ) : h < 0.84 ? vec3( 0.58, 0.19, 0.03 ) : vec3( 0.46, 0.1, 0.27 ); }
float skSeg( vec2 p, vec2 a, vec2 b ) { vec2 q = p - a, e = b - a; return length( q - e * clamp( dot( q, e ) / dot( e, e ), 0.0, 1.0 ) ); }
/** The way the eye looks, measured on the surface: along it, up it and into it. */
vec3 skRay( vec2 p ) {
	vec3 P = - vViewPosition, X = dFdx( P ), Y = dFdy( P ); vec2 a = dFdx( p ), b = dFdy( p ); float det = a.x * b.y - b.x * a.y; det = abs( det ) < 1e-12 ? 1e-12 : det;
	vec3 T = ( X * b.y - Y * a.y ) / det, U = ( Y * a.x - X * b.x ) / det, N = normalize( cross( T, U ) + 1e-9 ), D = normalize( P ); return vec3( dot( D, normalize( T + 1e-9 ) ), dot( D, normalize( U + 1e-9 ) ), max( abs( dot( D, N ) ), 0.02 ) );
}
/** A child's drawing, one of eleven, about half a metre across: how far this point is from its line. */
float skGlyph( vec2 u, float h ) {
	float k = floor( h * 11.0 ), r = length( u ), a = atan( u.y, u.x ); vec2 q = vec2( abs( u.x ), u.y );
	if ( k < 1.0 ) return min( abs( r - 0.12 ), max( abs( fract( a / 0.7854 ) - 0.5 ) * 0.7854 * r, abs( r - 0.215 ) - 0.045 ) );   // the sun
	if ( k < 2.0 ) return min( min( abs( max( q.x - 0.17, abs( u.y + 0.1 ) - 0.13 ) ), skSeg( q, vec2( 0.0, 0.21 ), vec2( 0.215, 0.03 ) ) ), min( abs( max( abs( u.x + 0.05 ) - 0.035, abs( u.y + 0.16 ) - 0.07 ) ), abs( max( abs( u.x - 0.09 ), abs( u.y + 0.07 ) ) - 0.035 ) ) );   // a house
	if ( k < 3.0 ) return min( min( abs( length( u - vec2( 0.0, 0.2 ) ) - 0.065 ), skSeg( u, vec2( 0.0, 0.135 ), vec2( 0.0, -0.06 ) ) ), min( skSeg( q, vec2( 0.0, -0.06 ), vec2( 0.08, -0.25 ) ), skSeg( q, vec2( 0.0, 0.08 ), vec2( 0.15, 0.13 * sign( u.x ) ) ) ) );   // somebody
	if ( k < 4.0 ) return min( min( max( 0.0, length( u - vec2( 0.0, 0.29 ) ) - 0.045 ), skSeg( u, vec2( 0.0, 0.25 ), vec2( 0.0, -0.02 ) ) ), min( skSeg( q, vec2( 0.0, -0.02 ), vec2( 0.035, -0.34 ) ), skSeg( q, vec2( 0.0, 0.21 ), vec2( 0.075, -0.2 ) ) ) );   // somebody else
	if ( k < 5.0 ) { vec2 v = u - vec2( 0.0, 0.1 ); return min( min( abs( length( v ) - 0.085 - 0.035 * cos( 5.0 * atan( v.y, v.x ) ) ), abs( length( v ) - 0.025 ) ), min( skSeg( u, vec2( 0.0, 0.03 ), vec2( 0.0, -0.28 ) ), skSeg( u, vec2( 0.0, -0.17 ), vec2( 0.09, -0.07 ) ) ) ); }
	if ( k < 6.0 ) return max( abs( fract( r / 0.05 - a / 6.2832 ) - 0.5 ) * 0.05, r - 0.2 );
	if ( k < 7.0 ) { float arc = q.y < 0.03 && q.x < 0.14 ? 1.0 : abs( length( q - vec2( 0.08, 0.06 ) ) - 0.085 ); return min( arc, skSeg( q, vec2( 0.152, 0.018 ), vec2( 0.0, -0.18 ) ) ); }
	if ( k < 8.0 ) { float d = 1.0; for ( int i = 0; i < 5; i ++ ) { float t = 1.5708 + float( i ) * 2.5133; d = min( d, skSeg( u, 0.2 * vec2( cos( t ), sin( t ) ), 0.2 * vec2( cos( t + 2.5133 ), sin( t + 2.5133 ) ) ) ); } return d; }
	if ( k < 9.0 ) { float m = fract( h * 77.0 ) < 0.7 ? abs( r - 0.11 ) + ( u.y > -0.03 ? 1.0 : 0.0 ) : abs( length( u + vec2( 0.0, 0.2 ) ) - 0.11 ) + ( u.y < -0.13 ? 1.0 : 0.0 ); return min( min( abs( r - 0.2 ), max( 0.0, length( q - vec2( 0.07, 0.06 ) ) - 0.012 ) ), m ); }
	if ( k < 10.0 ) return min( abs( length( u - vec2( 0.0, 0.08 ) ) - 0.14 - 0.02 * cos( 7.0 * atan( u.y - 0.08, u.x ) ) ), skSeg( q, vec2( 0.03, -0.28 ), vec2( 0.03, -0.06 ) ) );
	return max( abs( sin( ( u.x + u.y * 0.6 ) * 85.0 + sin( u.y * 37.0 ) * 1.8 ) ) * 0.009, r - 0.17 - 0.03 * sin( a * 5.0 ) );   // a hole, scribbled
}
float skCloud( vec2 u, float h ) { float d = 1.0; for ( int n = 0; n < 5; n ++ ) { float x = ( float( n ) - 2.0 ) * 0.27; d = min( d, length( u - vec2( x, 0.05 * cos( x * 5.0 + h * 6.0 ) ) ) - 0.2 - 0.12 * fract( h * ( 7.0 + float( n ) ) ) * ( 1.0 - abs( x ) ) ); } return max( d, - u.y - 0.14 ); }
/** What somebody once painted for the children: hills, a rainbow, a sun with a face, houses, flowers. */
vec3 skMural( vec2 p, vec3 A, vec3 B, float f, float up ) {
	float e = f + 0.004, y = p.y; vec3 pale = vec3( 0.72, 0.78, 0.76 );
	if ( up > 0.5 ) { vec2 q = p / 2.6, i = floor( q ); float h = skH( i ); return mix( A, pale, h < 0.55 ? 1.0 - skEdge( skCloud( ( fract( q ) - 0.5 ) * 2.6, h ), e ) : 0.0 ); }
	vec3 c = mix( mix( A, pale, 0.6 ), A, smoothstep( 0.5, 3.2, y ) );
	{ float i = floor( p.x / 8.7 ); vec2 j = skH2( vec2( i, 5.0 ) ), u = vec2( p.x - ( i + 0.25 + 0.5 * j.x ) * 8.7, y - 2.55 - 0.3 * j.y ); float r = length( u ), a = atan( u.y, u.x );
		if ( r < 0.9 ) { c = mix( c, vec3( 0.72, 0.42, 0.03 ), 1.0 - skEdge( r - 0.5 - 0.1 * cos( a * 11.0 ), e ) ); c = mix( c, vec3( 0.8, 0.55, 0.07 ), 1.0 - skEdge( r - 0.38, e ) ); vec2 q = vec2( abs( u.x ), u.y ); float face = min( length( ( q - vec2( 0.13, 0.08 ) ) * vec2( 1.3, 1.0 ) ) - 0.04, abs( length( u - vec2( 0.0, 0.02 ) ) - 0.21 ) - 0.014 + ( u.y > -0.06 ? 1.0 : 0.0 ) ); c = mix( c, vec3( 0.05, 0.025, 0.02 ), 1.0 - skEdge( face, e ) ); } }
	{ float i = floor( p.x / 12.3 ); vec2 u = vec2( p.x - ( i + 0.3 + 0.4 * skH( vec2( i, 8.0 ) ) ) * 12.3, y - 0.55 ); float b = ( length( u ) - 1.65 ) / 0.13, g = 0.13; if ( b > -0.5 && b < 6.5 ) { float n = clamp( floor( b ), 0.0, 5.0 ); vec3 w = n < 1.0 ? vec3( 0.2, 0.06, 0.35 ) : n < 2.0 ? vec3( 0.04, 0.16, 0.5 ) : n < 3.0 ? vec3( 0.05, 0.33, 0.12 ) : n < 4.0 ? vec3( 0.7, 0.5, 0.05 ) : n < 5.0 ? vec3( 0.66, 0.22, 0.03 ) : vec3( 0.55, 0.05, 0.04 ); c = mix( c, w, ( 1.0 - skEdge( abs( b - 3.0 ) * g - 0.39, e ) ) * 0.9 ); } }
	{ vec2 s = vec2( 2.7, 1.25 ), q = vec2( p.x + 1.3 * mod( floor( y / 1.25 ), 2.0 ), y ) / s, i = floor( q ); float h = skH( i + 21.0 ); if ( i.y >= 1.0 && h < 0.5 ) { float d = skCloud( ( fract( q ) - 0.5 ) * s, h ); c = mix( c, A * 0.8, 1.0 - skEdge( d - 0.02, e ) ); c = mix( c, vec3( 0.8, 0.83, 0.8 ), 1.0 - skEdge( d, e ) ); } }
	float far = 1.12 + 0.26 * sin( p.x * 0.62 + 1.0 ) + 0.1 * sin( p.x * 1.7 ), front = 0.55 + 0.17 * sin( p.x * 0.83 + 2.0 ) + 0.06 * sin( p.x * 2.3 );
	{ float i = floor( p.x / 2.3 ), m = ( i + 0.5 ) * 2.3 + ( skH( vec2( i, 2.0 ) ) - 0.5 ) * 1.1, h = skH( vec2( i, 3.0 ) ); vec2 u = vec2( p.x - m, y - 1.12 - 0.26 * sin( m * 0.62 + 1.0 ) - 0.1 * sin( m * 1.7 ) );
		if ( h < 0.55 ) { c = mix( c, vec3( 0.12, 0.055, 0.025 ), 1.0 - skEdge( max( abs( u.x ) - 0.045, abs( u.y - 0.2 ) - 0.4 ), e ) ); c = mix( c, h < 0.35 ? B * 0.6 : skBright( h * 1.8 ), 1.0 - skEdge( length( u - vec2( 0.0, 0.75 ) ) - 0.33 - 0.03 * cos( 8.0 * atan( u.y - 0.75, u.x ) ), e ) ); }
		else if ( h > 0.8 ) { c = mix( c, vec3( 0.7, 0.62, 0.48 ), 1.0 - skEdge( max( abs( u.x ) - 0.4, abs( u.y - 0.25 ) - 0.35 ), e ) ); c = mix( c, vec3( 0.45, 0.05, 0.04 ), 1.0 - skEdge( max( abs( u.x ) * 0.72 + ( u.y - 0.6 ) * 0.7 - 0.36, 0.6 - u.y ), e ) ); c = mix( c, vec3( 0.03, 0.03, 0.05 ), 1.0 - skEdge( min( max( abs( u.x ) - 0.09, abs( u.y - 0.08 ) - 0.2 ), max( abs( abs( u.x ) - 0.24 ) - 0.07, abs( u.y - 0.36 ) - 0.07 ) ), e ) ); } }
	c = mix( c, B * 0.72 + A * 0.06, 1.0 - skEdge( y - far, e ) ); c = mix( c, B, 1.0 - skEdge( y - front, e ) );
	{ float i = floor( p.x / 0.46 ); vec2 j = skH2( vec2( i, 6.0 ) ), u = vec2( p.x - ( i + 0.3 + 0.4 * j.x ) * 0.46, y - 0.2 - 0.38 * j.y ); if ( j.x + j.y > 0.55 ) { c = mix( c, B * 0.35, 1.0 - skEdge( max( abs( u.x ) - 0.012, max( u.y, - u.y - 0.6 ) ), e ) ); float r = length( u ); c = mix( c, skBright( fract( j.x * 13.0 ) ), 1.0 - skEdge( r - 0.075 - 0.03 * cos( 5.0 * atan( u.y, u.x ) ), e ) ); c = mix( c, vec3( 0.72, 0.5, 0.06 ), 1.0 - skEdge( r - 0.032, e ) ); } }
	return c * ( 0.93 + 0.12 * skN( p * vec2( 30.0, 5.0 ) ) );
}
/** Scraps of a fan of triangles, square after square. */
vec3 skShard( vec2 q, vec3 B ) { vec2 i = floor( q ), u = fract( q ); float h = skH( i ), g = skH( i + 7.0 ); if ( h < 0.5 ) u.x = 1.0 - u.x; if ( g < 0.5 ) u.y = 1.0 - u.y; float t = 0.3 + 0.5 * fract( h * 9.0 ), w = 1.0 / ( 0.3 + 0.6 * fract( g * 9.0 ) ), n = u.y < u.x * t ? 0.0 : u.y < u.x * w ? 1.0 : 2.0; float m = skH( i * 3.0 + n + 11.0 ); return m < 0.8 ? mix( skBright( m * 1.25 ), vec3( 0.3 ), 0.12 ) : B; }
/** A line painted on a floor. */
float skMark( float d, float w, float f ) { return 1.0 - skEdge( abs( d ) - w * 0.5, f ); }
float skBoxD( vec2 u, vec2 h ) { vec2 q = abs( u ) - h; return max( q.x, q.y ); }

vec3 skin( vec2 p, vec3 A, vec3 B, float k, float wear, float glow, int id, float up, float rot ) {
	float f = max( length( dFdx( p ) ), length( dFdy( p ) ) ) + 1e-5, near = 1.0 - smoothstep( 0.008, 0.05, f );
	vec3 c = A; skBump = 0.0; skRough = 0.82; skGlow = vec3( 0.0 );
	float t = uMazeTime;
	if ( id == ${S.plain} ) { float n = skF( p * 0.8 ); c = mix( A, B, n * 0.8 ); skBump = skN( p * 90.0 ) * 0.0004 + skF( p * 9.0 ) * 0.0015; skRough = 0.7; }
	else if ( id == ${S.tile} ) {
		float s = 0.09 + k * 0.6; vec2 q = p / s; float g = max( skLine( q.x, 0.012 / s + 0.02, f / s ), skLine( q.y, 0.012 / s + 0.02, f / s ) ), h = skH( floor( q ) );
		c = mix( A * ( 0.86 + 0.22 * h ), B, g ); if ( h > 0.985 ) c *= 0.35; skRough = mix( 0.13 + 0.1 * h, 0.8, g ); skBump = - g * 0.0035 + dot( fract( q ) - 0.5, skH2( floor( q ) ) - 0.5 ) * 0.0035;
	}
	else if ( id == ${S.checker} ) {
		float s = 0.1 + k * 1.1; vec2 q = p / s, w = abs( fract( q ) - 0.5 ); float d = ( w.x - 0.25 ) * 0.0, e = f / s;
		vec2 tri = abs( fract( q * 0.5 ) - 0.5 ) * 2.0 - 0.5; vec2 sg = clamp( tri / max( e, 1e-4 ), -1.0, 1.0 ); float m = 0.5 + 0.5 * sg.x * sg.y * ( 1.0 - smoothstep( 0.4, 1.0, e ) );
		c = mix( A, B, m ) * ( 0.9 + 0.2 * skF( p * 1.4 + floor( q + 0.5 ) ) ); skRough = 0.28; skBump = - max( skLine( q.x + 0.5, 0.01, e ), skLine( q.y + 0.5, 0.01, e ) ) * 0.002;
	}
	else if ( id == ${S.stripe} ) {
		float s = 0.05 + k * 0.7, x = p.x / s; float m = skEdge( abs( fract( x ) - 0.5 ) - 0.27, f / s ), thin = skLine( x + 0.5, 0.05, f / s );
		c = mix( A, mix( A, B, 0.4 ), m ); c = mix( c, B, thin * 0.8 );
		if ( k > 0.2 && up < 0.5 ) { float w = 1.0 - skEdge( p.y - 0.95, f ), rail = 1.0 - skEdge( abs( p.y - 0.98 ) - 0.05, f ); vec2 q = vec2( p.x / 0.62, 0.0 ); float pan = skEdge( abs( fract( q.x ) - 0.5 ) - 0.38, f / 0.62 ) + ( 1.0 - skEdge( p.y - 0.2, f ) ) + skEdge( p.y - 0.82, f ); vec3 wood = vec3( 0.075, 0.034, 0.016 ) * ( 0.7 + 0.6 * skF( vec2( p.x * 3.0, p.y * 24.0 ) ) ); c = mix( c, wood * ( 0.8 + 0.4 * min( pan, 1.0 ) ), max( w, rail ) ); skBump = ( w * min( pan, 1.0 ) + rail * 2.0 ) * 0.012; skRough = mix( 0.8, 0.35, max( w, rail ) ); }
		else skBump = m * 0.002;
	}
	else if ( id == ${S.damask} ) {
		float s = 0.22 + k * 0.5; vec2 q = p / s; q.x += 0.5 * mod( floor( q.y ), 2.0 ); vec2 u = fract( q ) - 0.5; float r = length( u * vec2( 1.0, 0.8 ) ), a = atan( u.y, u.x );
		float leaf = 0.27 + 0.12 * cos( a * 4.0 ) * cos( a ) + 0.05 * cos( a * 10.0 ); float m = ( 1.0 - skEdge( r - leaf, f / s ) ) * skEdge( abs( r - leaf * 0.62 ) - 0.022, f / s ); m = mix( m, 0.3, smoothstep( 0.2, 0.6, f / s ) );
		c = mix( A, B, m * 0.85 + 0.12 * skN( vec2( p.x * 260.0, p.y * 9.0 ) ) * near ); skBump = m * 0.0012; skRough = 0.62 - 0.2 * m;
	}
	else if ( id == ${S.brick} ) {
		vec2 s = vec2( 0.14 + k * 0.24, 0.05 + k * 0.06 ), q = p / s; q.x += 0.5 * mod( floor( q.y ), 2.0 ); vec2 i = floor( q ); float jit = 0.03 * skN( p * 26.0 ) * near;
		float g = max( skLine( q.x + jit, 0.06, f / s.x ), skLine( q.y + jit * 2.0, 0.17, f / s.y ) ), h = skH( i );
		c = mix( A * ( 0.6 + 0.75 * h ) * ( 0.8 + 0.4 * skN( p * 34.0 ) ), B, g ); c *= mix( 0.76, 1.0, up ); skRough = 0.9; skBump = - g * 0.008 + skF( p * 22.0 ) * 0.004 + h * 0.003;
	}
	else if ( id == ${S.planks} ) {
		float s = 0.07 + k * 0.2, row = floor( p.y / s ), x = p.x / ( 1.9 + skH( vec2( row, 3.0 ) ) ) + skH( vec2( row, 1.0 ) ); float g = max( skLine( p.y / s, 0.05, f / s ), skLine( x, 0.004, f * 0.5 ) ), h = skH( vec2( row, floor( x + 0.5 ) ) );
		float grain = skN( vec2( p.x * 2.6 + h * 40.0, p.y * 60.0 ) ) * 0.6 + skN( vec2( p.x * 9.0, p.y * 170.0 + h * 9.0 ) ) * 0.4;
		c = mix( A, B, 0.15 + 0.5 * grain * h + 0.25 * grain ) * ( 0.72 + 0.5 * h ); c = mix( c, B * 0.25, g ); skRough = 0.42 + 0.3 * grain; skBump = - g * 0.004 + grain * 0.0007;
	}
	else if ( id == ${S.hex} ) {
		float s = 0.25 + k * 0.6; vec2 q = p / s, r = vec2( 1.0, 1.7320508 ), a = mod( q, r ) - r * 0.5, b = mod( q - r * 0.5, r ) - r * 0.5, g = dot( a, a ) < dot( b, b ) ? a : b; g = abs( g );
		float d = max( dot( g, normalize( r ) ), g.x ), e = f / s; float m = skEdge( abs( d - 0.44 ) - 0.035, e ), n = 1.0 - skEdge( d - 0.24, e ), o = 1.0 - skEdge( d - 0.12, e );
		c = mix( A, B, 1.0 - m ); c = mix( c, B, n ); c = mix( c, A * 1.5, o ); c *= 0.8 + 0.4 * skN( p * 190.0 ) * near + 0.0; skRough = 0.96; skBump = skN( p * 170.0 ) * 0.002;
	}
	else if ( id == ${S.grid} ) {
		float s = 0.3 + k * 2.0; vec2 q = p / s; float g = max( skLine( q.x, 0.03, f / s ), skLine( q.y, 0.03, f / s ) ), halo = max( exp( - abs( fract( q.x + 0.5 ) - 0.5 ) * 22.0 ), exp( - abs( fract( q.y + 0.5 ) - 0.5 ) * 22.0 ) );
		float run = 0.7 + 0.5 * exp( - 6.0 * fract( ( p.x + p.y ) * 0.05 - t * 0.11 ) ); c = A; skGlow = B * ( g * 1.5 + halo * 0.16 ) * run; skRough = 0.22;
	}
	else if ( id == ${S.sky} ) {   // paint on boards: brushed, seamed, and coming off
		float ceilk = step( 0.99, k ), h = mix( clamp( p.y / 9.0, 0.0, 1.0 ), 0.75, ceilk ); vec2 q = p * vec2( 0.16, mix( 0.3, 0.16, ceilk ) ); float brush = skN( p * vec2( 2.2, 26.0 ) ) - 0.5;
		c = mix( B, A, smoothstep( 0.0, 0.75, h ) ) * ( 1.0 + 0.1 * brush );
		float m = 0.0; for ( int i = 0; i < 3; i ++ ) { vec2 o = floor( q * 0.8 + float( i ) * 13.7 ), u = fract( q * 0.8 + float( i ) * 13.7 ) - 0.5; vec2 j = skH2( o + float( i ) * 7.0 ); if ( j.x < 0.62 ) { u -= ( j - 0.3 ) * 0.4; float body = 1.0; for ( int n = 0; n < 5; n ++ ) { float x = ( float( n ) - 2.0 ) * 0.095; body = min( body, length( ( u - vec2( x, 0.035 * cos( x * 9.0 + j.y * 6.0 ) ) ) * vec2( 1.0, 1.25 ) ) - 0.075 - 0.035 * skH( o + float( n ) ) * ( 1.0 - abs( x ) * 3.0 ) ); } body = max( body, - u.y - 0.055 ); m = max( m, 1.0 - skEdge( body, f * 0.13 + 0.004 ) ); } }
		c = mix( c, vec3( 0.83, 0.86, 0.84 ) * ( 0.9 + 0.16 * brush ), m * 0.92 );
		float seam = max( skLine( p.x / 2.6, 0.004, f / 2.6 ), skLine( p.y / 3.1, 0.004, f / 3.1 ) ), chip = smoothstep( 0.70 - wear * 0.14, 0.72 - wear * 0.14, skF( p * 1.9 + 4.0 ) * 0.75 + 0.25 * skN( p * 17.0 ) );
		c *= 1.0 - seam * 0.6; c = mix( c, vec3( 0.13, 0.115, 0.095 ), chip * step( 0.01, wear ) ); skGlow = c * glow * ( 1.0 - chip ); c *= 0.55; skBump = - chip * 0.003 - seam * 0.004 + brush * 0.0006; skRough = 0.75;
	}
	else if ( id == ${S.grass} ) {
		float n = skF( p * 0.35 ), blade = skN( vec2( p.x * 46.0 + skN( p * 7.0 ) * 6.0, p.y * 13.0 ) ), b2 = skN( vec2( p.x * 15.0, p.y * 52.0 + 9.0 ) ); float d = mix( 0.5, blade * 0.6 + b2 * 0.4, near );
		c = mix( A, B, n ) * ( 0.42 + 0.95 * d ); vec2 q = floor( p * 1.7 ), u = fract( p * 1.7 ) - 0.2 - 0.6 * skH2( q ); float h = skH( q + 3.0 ); if ( h > 0.87 ) { float m = 1.0 - skEdge( length( u ) - 0.045, f * 1.7 ); c = mix( c, h > 0.95 ? vec3( 0.75, 0.55, 0.12 ) : vec3( 0.74, 0.72, 0.68 ), m ); }
		skBump = d * 0.013; skRough = 0.95;
	}
	else if ( id == ${S.sand} ) { float w = sin( p.x * 34.0 + 3.0 * skF( p * 1.4 ) * 6.283 + p.y * 9.0 ); c = mix( A, B, 0.35 + 0.2 * w * near + 0.5 * skF( p * 0.5 ) - 0.2 ) * ( 0.85 + 0.3 * skN( p * 210.0 ) * near + 0.0 ); skBump = w * 0.0035 + skN( p * 150.0 ) * 0.0007; skRough = 0.97; }
	else if ( id == ${S.facade} ) {
		vec2 s = vec2( 1.73, 3.0 ), q = p / s, i = floor( q ), u = ( fract( q ) - vec2( 0.5, 0.5 ) ) * s; float h = skH( i ), e = f; float win = 1.0 - skEdge( max( abs( u.x ) - 0.46, abs( u.y ) - 0.72 ), e ), fr = 1.0 - skEdge( max( abs( u.x ) - 0.55, abs( u.y ) - 0.82 ), e ), bar = 1.0 - skEdge( min( abs( u.x ), abs( u.y - 0.2 ) ) - 0.025, e );
		c = A * ( 0.75 + 0.5 * skF( p * 0.8 ) ); c = mix( c, A * 1.9, fr * ( 1.0 - win ) ); float on = step( 0.62, h ), dusk = 0.35 + 0.65 * skH( i + 9.0 ); float sill = 1.0 - skEdge( max( abs( u.x ) - 0.62, abs( u.y + 0.88 ) - 0.05 ), e );
		float room = 0.55 + 0.45 * smoothstep( 0.8, -0.6, u.y ), man = step( 0.965, h ) * ( 1.0 - skEdge( min( length( u - vec2( 0.1, -0.1 ) ) - 0.14, max( abs( u.x - 0.1 ) - 0.2, u.y + 0.28 ) ), e + 0.01 ) ), cur = step( 0.5, skH( i + 4.0 ) ) * step( 0.3, abs( u.x ) );
		skGlow = win * ( 1.0 - bar ) * on * B * dusk * room * ( 1.0 - man * 0.95 ) * ( 1.0 - cur * 0.6 ) * glow * 1.3; if ( h > 0.975 ) skGlow *= step( 0.4, fract( t * 0.07 + h * 90.0 ) );
		c = mix( c, vec3( 0.008, 0.01, 0.013 ), win ); c = mix( c, A * 2.2, sill ); skRough = mix( 0.85, 0.12, win * ( 1.0 - on ) ); skBump = ( fr * 0.03 - win * 0.08 + sill * 0.05 ) * ( 1.0 - smoothstep( 0.02, 0.1, f ) );
	}
	else if ( id == ${S.sketch} ) {
		float wob = ( skN( p * 3.0 ) - 0.5 ) * 0.05, fr = floor( t * 5.0 ); vec2 j = ( skH2( vec2( fr, 2.0 ) ) - 0.5 ) * 0.006; vec2 q = p + wob + j; float ink = 0.0;
		float sh = smoothstep( 0.35, 0.75, skF( p * 0.45 + 2.0 ) ); ink = max( ink, sh * skLine( ( q.x + q.y ) * 9.0, 0.16, f * 13.0 ) * ( 0.5 + 0.5 * skN( p * 12.0 ) ) ); ink = max( ink, smoothstep( 0.6, 0.85, skF( p * 0.45 + 2.0 ) ) * skLine( ( q.x - q.y ) * 9.0, 0.14, f * 13.0 ) );
		ink = max( ink, skLine( q.x / 1.7333, 0.012, f / 1.7333 ) * 0.9 ); ink = max( ink, skLine( q.y / 1.7333, 0.012, f / 1.7333 ) * 0.7 );
		c = mix( A * ( 0.93 + 0.1 * skN( p * 60.0 ) ), B, ink * 0.9 ); skGlow = c * glow; skRough = 0.95;
	}
	else if ( id == ${S.pixel} ) { float s = 0.11; vec2 q = floor( p / s ); float n = skH( q ), b = skN( q * 0.12 ); c = k > 0.7 ? mix( A, B, step( 0.62, skN( floor( q / 3.0 ) * vec2( 0.12, 0.3 ) ) ) ) : ( up < 0.5 && p.y < 99.0 ? mix( B, A, step( 2.1 + 0.33 * floor( 3.0 * skH( vec2( q.x, 1.0 ) ) ), p.y ) ) : mix( A, B, step( 0.55, b ) ) ); c *= 0.7 + 0.45 * floor( n * 4.0 ) / 3.0; skGlow = c * glow; skRough = 1.0; }
	else if ( id == ${S.stars} ) {
		c = A * ( 0.7 + 0.9 * skF( p * 0.13 ) ); skGlow = c * 0.35 * glow; for ( int i = 0; i < 2; i ++ ) { float s = i == 0 ? 0.55 : 0.21; vec2 q = p / s, o = floor( q ), j = skH2( o + float( i ) * 31.0 ); float h = skH( o + 17.0 ); if ( h > 0.55 ) { float d = length( fract( q ) - 0.15 - 0.7 * j ) * s, r = 0.004 + 0.009 * j.x; skGlow += B * glow * ( 1.0 - smoothstep( r, r + f * 1.4 + 0.004, d ) ) * min( 1.0, r / f * 1.6 ) * ( 0.6 + 0.4 * sin( t * ( 0.7 + 2.0 * j.y ) + h * 90.0 ) ); } } skRough = 0.9;
	}
	else if ( id == ${S.marble} ) { vec2 s = vec2( 1.2 + k ), q = p / s; float g = max( skLine( q.x, 0.004, f / s.x ), skLine( q.y, 0.004, f / s.y ) ); vec2 w = p * 0.9 + skH2( floor( q ) ) * 40.0; float v = abs( skF( w + 1.6 * skF( w * 1.7 ) ) - 0.48 ); c = mix( A, B, 0.85 * exp( - v * 42.0 ) + 0.3 * skF( w * 0.6 ) ); c *= 1.0 - g * 0.6; skRough = 0.12; skBump = - g * 0.002; }
	else if ( id == ${S.foam} ) { float s = 0.3 + k * 0.3; vec2 q = p / s, i = floor( q ), u = fract( q ); float along = mod( i.x + i.y, 2.0 ) < 0.5 ? u.x : u.y, w = abs( fract( along * 3.0 ) - 0.5 ) * 2.0; w = mix( w, 0.5, smoothstep( 0.1, 0.4, f / s * 3.0 ) ); c = mix( B, A, w * w ); skBump = w * 0.07; skRough = 1.0; }
	else if ( id == ${S.candy} ) { float s = 0.2 + k * 0.6, x = ( p.x + p.y ) / s; c = mix( A, B, skEdge( abs( fract( x ) - 0.5 ) - 0.25, f * 1.5 / s ) ); skRough = 0.35; }
	else if ( id == ${S.dots} ) { float s = 0.05 + k * 0.7; vec2 q = p / s; q.x += 0.5 * mod( floor( q.y ), 2.0 ); vec2 o = floor( q ), u = fract( q ) - 0.5; if ( k < 0.2 ) u += ( skH2( o ) - 0.5 ) * 0.7; float r = k < 0.2 ? 0.1 + 0.2 * skH( o + 2.0 ) : 0.27; c = mix( A, B, mix( 1.0 - skEdge( length( u ) - r, f / s ), 0.2, smoothstep( 0.4, 0.9, f / s ) ) ); skRough = 0.4; }
	else if ( id == ${S.plates} ) {
		float s = 0.8 + k * 1.1; vec2 q = p / vec2( s * 1.5, s ); q.x += 0.37 * floor( q.y ); vec2 u = fract( q ) * vec2( s * 1.5, s ), m = min( u, vec2( s * 1.5, s ) - u ); float g = 1.0 - skEdge( min( m.x, m.y ) - 0.008, f ); vec2 v = mod( u, 0.2 ) - 0.1; float edge = step( min( m.x, m.y ), 0.09 ) * step( 0.02, min( m.x, m.y ) ), riv = edge * ( 1.0 - skEdge( length( vec2( m.x < m.y ? m.x - 0.05 : v.x, m.x < m.y ? v.y : m.y - 0.05 ) ) - 0.013, f ) );
		float rust = smoothstep( 0.55, 0.8, skF( p * vec2( 1.4, 0.7 ) + 8.0 ) + 0.12 * g ); c = A * ( 0.75 + 0.4 * skH( floor( q ) ) ); c = mix( c, B, rust * ( 0.4 + wear ) ); c *= 1.0 - g * 0.7; c += A * riv * 0.5; skRough = 0.42 + 0.4 * rust; skBump = - g * 0.006 + riv * 0.008 + skF( p * 3.0 ) * 0.006;
	}
	else if ( id == ${S.eyes} ) {
		vec2 s = vec2( 0.62, 0.44 ), q = p / s; q.x += 0.5 * mod( floor( q.y ), 2.0 ); vec2 i = floor( q ), u = ( fract( q ) - 0.5 ) * s; float h = skH( i ), bl = skH( i + 3.0 ); float open = 1.0 - smoothstep( 0.0, 0.03, 0.05 - abs( fract( t * ( 0.05 + 0.06 * bl ) + h ) - 0.5 ) ); if ( h < 0.35 ) open = 0.04;
		float lid = 0.105 * ( 1.0 - pow( abs( u.x ) / 0.2, 2.0 ) ) * open, e = f * 0.8 + 0.002; float inn = ( 1.0 - skEdge( abs( u.y ) - lid, e ) ) * step( abs( u.x ), 0.2 ), rim = ( 1.0 - skEdge( abs( abs( u.y ) - max( lid, 0.0 ) ) - 0.007, e ) ) * step( abs( u.x ), 0.205 );
		vec2 look = vec2( sin( t * 0.31 + floor( t * 0.4 + h * 5.0 ) * 2.4 ) * 0.045, 0.012 * sin( t * 0.2 + h * 6.0 ) ); float r = length( u - look ); vec3 iris = mix( vec3( 0.09, 0.16, 0.12 ), vec3( 0.16, 0.08, 0.03 ), bl );
		vec3 eye = mix( iris * ( 0.6 + 0.8 * skN( vec2( atan( u.y - look.y, u.x - look.x ) * 9.0, 1.0 ) ) ), B * 0.8, skEdge( r - 0.066, e ) ); eye = mix( vec3( 0.004 ), eye, skEdge( r - 0.03, e ) ); eye += 0.7 * ( 1.0 - skEdge( length( u - look - vec2( 0.018, 0.022 ) ) - 0.009, e ) );
		float far = smoothstep( 0.03, 0.09, f ); c = A * ( 0.86 + 0.2 * skN( vec2( p.x * 5.0, p.y * 150.0 ) ) * near ); c = mix( c, eye, inn * ( 1.0 - far ) ); c = mix( c, A * 0.22, rim * ( 1.0 - far ) ); c = mix( c, mix( A, B, 0.2 ), far ); skRough = mix( 0.8, 0.15, inn );
	}
	else if ( id == ${S.snow} ) { float s = 0.012 + f * 0.8; vec2 q = floor( p / 0.014 ); float fr = floor( t * 20.0 ), n = skH( q + vec2( fr * 7.13, fr * 3.71 ) ), bar = smoothstep( 0.0, 0.08, abs( fract( p.y * 0.23 + t * 0.07 ) - 0.5 ) ); n = mix( n * n, 0.33, smoothstep( 0.01, 0.05, f ) ); c = vec3( 0.02 ); skGlow = A * n * ( 0.65 + 0.35 * bar ) * glow; skRough = 0.2; }
	else if ( id == ${S.books} ) {
		float s = 0.36; float row = floor( p.y / s ), y = fract( p.y / s ), x = p.x * 1.0; float bay = skLine( p.x / 1.7333, 0.03, f / 1.7333 ), cell = floor( x / 0.42 ), base = cell * 0.42; float h0 = skH( vec2( cell, row ) ); float w = 0.026 + 0.03 * h0, bk = floor( ( x - base ) / w ), h = skH( vec2( cell * 17.0 + bk, row ) ), top = 0.62 + 0.24 * h, e = f / w;
		float inb = ( 1.0 - skEdge( y - top, f / s ) ) * skEdge( y - 0.09, f / s ), gap = skLine( ( x - base ) / w, 0.12, e ); vec3 pal = h < 0.25 ? B : h < 0.45 ? vec3( 0.035, 0.07, 0.05 ) : h < 0.65 ? vec3( 0.04, 0.05, 0.1 ) : h < 0.85 ? vec3( 0.17, 0.12, 0.06 ) : vec3( 0.3, 0.27, 0.2 );
		float band = skEdge( 0.018 - abs( y - top + 0.14 ), f / s ) + skEdge( 0.012 - abs( y - 0.24 ), f / s ); pal = mix( pal, vec3( 0.42, 0.3, 0.1 ), band * step( 0.4, skH( vec2( bk, cell ) ) ) * 0.8 ); c = mix( vec3( 0.006, 0.004, 0.003 ), pal * ( 1.0 - 0.75 * gap ), inb ); float shelf = 1.0 - skEdge( y - 0.09, f / s ); vec3 wood = A * ( 0.6 + 0.6 * skN( vec2( p.x * 4.0, p.y * 70.0 ) ) );
		c = mix( c, wood, max( shelf, bay ) ); if ( skH( vec2( cell, row + 40.0 ) ) > 0.95 ) c = mix( vec3( 0.006, 0.004, 0.003 ), wood, max( shelf, bay ) ); skBump = ( inb * ( 0.03 - gap * 0.008 ) + max( shelf, bay ) * 0.045 ) * near; skRough = 0.6;
	}
	else if ( id == ${S.drawers} ) { vec2 s = vec2( 0.16 + k * 0.4, 0.11 + k * 0.25 ), q = p / s, u = ( fract( q ) - 0.5 ) * s; vec2 m = s * 0.5 - abs( u ); float g = 1.0 - skEdge( min( m.x, m.y ) - 0.009, f ), h = skH( floor( q ) ), knob = 1.0 - skEdge( length( u + vec2( 0.0, 0.02 ) ) - 0.013, f ), card = 1.0 - skEdge( max( abs( u.x ) - s.x * 0.2, abs( u.y - s.y * 0.2 ) - s.y * 0.1 ), f ); c = mix( A, B, 0.3 * skN( vec2( p.x * 5.0, p.y * 80.0 ) ) + 0.3 * h ); if ( h > 0.97 ) c *= 0.05; c = mix( c, vec3( 0.42, 0.38, 0.28 ), card * step( h, 0.97 ) ); c = mix( c, B * 0.2, g ); c = mix( c, vec3( 0.4, 0.28, 0.1 ), knob ); skRough = 0.4; skBump = ( - g * 0.01 + knob * 0.02 + h * 0.004 ) * near; }
	else if ( id == ${S.seventies} ) { float s = 0.4 + k * 0.8; vec2 q = p / s; vec2 o = floor( q ), u = fract( q ); bool odd = mod( o.x + o.y, 2.0 ) > 0.5; if ( odd ) u.x = 1.0 - u.x; float r = min( length( u ), length( 1.0 - u ) ), b = r * 5.0, e = f * 5.0 / s; float i = floor( b ); vec3 q1 = i < 1.0 ? B : i < 2.0 ? A : i < 3.0 ? A * 0.35 : i < 4.0 ? mix( A, B, 0.55 ) : B; vec3 q0 = i < 1.0 ? B : i < 2.0 ? B : i < 3.0 ? A : i < 4.0 ? A * 0.35 : mix( A, B, 0.55 ); c = mix( q0, q1, clamp( ( b - i ) / max( e, 1e-3 ), 0.0, 1.0 ) ); c = mix( c, mix( A, B, 0.4 ), smoothstep( 0.6, 1.6, e ) ); skGlow = c * glow; skRough = 0.7; }
	else if ( id == ${S.pad} ) { float s = 0.3 + k * 0.9; vec2 q = vec2( p.x + p.y, p.x - p.y ) / s; if ( k > 0.75 ) q = p / s; vec2 u = abs( fract( q ) - 0.5 ) * 2.0; float d = max( u.x, u.y ), puff = ( 1.0 - pow( u.x, 4.0 ) ) * ( 1.0 - pow( u.y, 4.0 ) ), btn = 1.0 - skEdge( length( ( fract( q + 0.5 ) - 0.5 ) * s ) - 0.02, f ); if ( k > 0.75 ) puff = 1.0 - smoothstep( 0.68, 0.8, d ) * 0.7 - 0.3 * smoothstep( 0.5, 0.56, d ); c = mix( B, A, 0.25 + 0.75 * puff ); c = mix( c, B * 0.4, btn * step( k, 0.75 ) ); skBump = puff * 0.05; skRough = 0.6; }
	else if ( id == ${S.dado} ) { float line = 1.05 + k * 0.35, w = 1.0 - skEdge( p.y - line, f ), r = 1.0 - skEdge( abs( p.y - line - 0.03 ) - 0.03, f ), sk = 1.0 - skEdge( p.y - 0.12, f ); if ( up > 0.5 ) { w = 0.0; r = 0.0; sk = 0.0; } c = mix( A, B, w ); c = mix( c, B * 0.3, r * 0.7 + sk * 0.8 ); c *= 0.9 + 0.2 * skF( p * 1.1 ); skRough = mix( 0.75, 0.3, w ); skBump = ( r + sk * 1.4 ) * 0.008 + skF( p * 9.0 ) * 0.0012; }
	else if ( id == ${S.carpet} ) { float n = skN( p * 210.0 ), m = skF( p * 1.3 ); c = mix( A, B, 0.6 * m + 0.4 * mix( 0.5, n, near ) ); skBump = n * 0.003; skRough = 1.0; }
	else if ( id == ${S.panel} ) { vec2 s = vec2( 1.2, 0.6 ), q = p / s; float g = max( skLine( q.x, 0.022 / s.x, f / s.x ), skLine( q.y, 0.022 / s.y, f / s.y ) ), h = skH( floor( q ) ), pit = smoothstep( 0.62, 0.7, skN( p * 95.0 ) ) * near; c = A * ( 0.82 + 0.25 * h ) * ( 1.0 - 0.5 * pit ); c = mix( c, B, g ); float leak = smoothstep( 0.3, 0.7, skF( p * 1.5 + 30.0 ) ) * step( 0.86, h ); c = mix( c, c * vec3( 0.55, 0.42, 0.25 ), leak ); if ( h < 0.012 ) c = vec3( 0.004 ); skBump = g * 0.006 - pit * 0.002; skRough = 0.95; }
	else if ( id == ${S.organ} ) { vec3 v = skCells( p * 1.5 + 0.25 * sin( p.yx * 2.0 + t * 0.5 ) ); float d = v.y - v.x, beat = 0.5 + 0.5 * sin( t * 1.9 + v.z * 6.0 ); c = mix( B, A, smoothstep( 0.0, 0.35, d ) ) * ( 0.7 + 0.5 * skF( p * 6.0 ) ); float vein = 1.0 - smoothstep( 0.02, 0.09, abs( skF( p * 2.1 ) - 0.5 ) ); c = mix( c, B * 0.6 + vec3( 0.02, 0.0, 0.03 ), vein * 0.5 ); skBump = ( smoothstep( 0.0, 0.5, d ) * ( 0.05 + 0.015 * beat ) + vein * 0.006 ); skRough = 0.24; }
	else if ( id == ${S.contour} ) { float n = skF( p * 0.32 ) * 14.0, e = max( fwidth( n ), 1e-4 ); float l = skLine( n, 0.07, e ), l5 = skLine( n / 5.0, 0.03, e / 5.0 ); c = mix( A * ( 0.92 + 0.012 * n ), B, max( l * 0.6, l5 ) ); vec2 g = p / 1.7333; c = mix( c, B, 0.25 * max( skLine( g.x, 0.006, f / 1.73 ), skLine( g.y, 0.006, f / 1.73 ) ) ); skRough = 0.85; }
	else if ( id == ${S.hedge} ) { vec3 v = skCells( p * 17.0 ); float big = skF( p * 1.3 ), l = mix( 0.4, v.x, near ); c = mix( B, A, 0.3 + 0.7 * big ) * ( 1.3 - 1.25 * l ) * ( 0.7 + 0.6 * mix( 0.5, v.z, near ) ); skBump = ( 1.0 - v.x ) * 0.02 + big * 0.05; skRough = 0.85; }
	else if ( id == ${S.cloud} ) { float n = skF( p * 0.55 + 0.4 * skF( p * 1.1 ) ), m = skN( p * 60.0 ); c = mix( B, A, smoothstep( 0.2, 0.7, n ) ) * ( 0.94 + 0.1 * m * near ); skGlow = c * 0.05; skBump = n * 0.09 + m * 0.001; skRough = 1.0; }
	else if ( id == ${S.ice} ) { vec3 v = skCells( p * 0.7 ), w = skCells( p * 2.3 + 5.0 ); float cr = 1.0 - smoothstep( 0.0, 0.03 + f, v.y - v.x ), cs = 1.0 - smoothstep( 0.0, 0.02 + f * 2.0, w.y - w.x ); c = mix( A * ( 0.5 + 0.7 * skF( p * 0.8 ) ), B, max( cr, cs * 0.35 ) ); skRough = 0.08 + 0.4 * max( cr, cs * 0.4 ); skBump = - cr * 0.004 + skF( p * 3.0 ) * 0.004; }
	else if ( id == ${S.bays} ) { vec2 q = vec2( p.x / 2.6, p.y / 13.8667 ); float y = fract( q.y ), l = skLine( q.x, 0.04, f / 2.6 ) * step( abs( y - 0.5 ), 0.36 ) * step( 0.09, abs( y - 0.5 ) ) + skLine( q.y + 0.5, 0.0, 1e-3 ) * 0.0; c = mix( A * ( 0.75 + 0.5 * skF( p * 0.7 ) ), B, clamp( l, 0.0, 1.0 ) * ( 0.5 + 0.5 * skN( p * 14.0 ) ) ); float oil = smoothstep( 0.63, 0.75, skF( p * 0.6 + 11.0 ) ); c *= 1.0 - 0.6 * oil; skRough = 0.75 - 0.5 * oil; skBump = skN( p * 70.0 ) * 0.001; }
	else if ( id == ${S.confetti} ) {   // the carpet of every arcade and bowling alley there ever was
		c = A * ( 0.8 + 0.4 * mix( 0.5, skN( p * 190.0 ), near ) );
		for ( int l = 0; l < 2; l ++ ) { float s = ( l == 0 ? 0.17 : 0.11 ) * ( 0.7 + k * 1.3 ), e = f / s; vec2 q = p / s + float( l ) * 17.3, i = floor( q ), u = fract( q ) - 0.5, j = skH2( i + float( l ) * 9.0 ); float h = skH( i + 4.0 ), a = j.x * 6.283; u -= ( j - 0.5 ) * 0.3; u = vec2( cos( a ) * u.x - sin( a ) * u.y, sin( a ) * u.x + cos( a ) * u.y );
			float d = h < 0.25 ? length( u ) - 0.12 : h < 0.5 ? max( abs( u.x ) - 0.28, abs( u.y ) - 0.065 ) : h < 0.75 ? max( abs( u.x ) - 0.3, abs( u.y + 0.16 * ( abs( fract( u.x * 3.4 ) - 0.5 ) - 0.25 ) * 2.0 ) - 0.045 ) : max( abs( u.x ) * 0.866 + u.y * 0.5, - u.y ) - 0.11;
			vec3 ink = skH( i + 13.0 ) < 0.3 ? B : skBright( skH( i + 11.0 ) ) * 1.15; float on = mix( 1.0 - skEdge( d, e ), 0.13, smoothstep( 0.35, 0.8, e ) ) * step( 0.15, j.y ); c = mix( c, ink, on ); }
		skBump = skN( p * 170.0 ) * 0.0025; skRough = 1.0;
	}
	else if ( id == ${S.vinyl} ) {   // cream squares, and every other one in a colour from a toy box
		float s = 0.3 + k * 0.6, e = f / s; vec2 q = p / s, i = floor( q ), w = abs( fract( q ) - 0.5 ); float odd = mod( i.x + i.y, 2.0 ), n = mod( i.x + 3.0 * i.y, 8.0 ), h = skH( i );
		vec3 hue = n < 1.5 ? vec3( 0.42, 0.035, 0.03 ) : n < 3.5 ? vec3( 0.62, 0.42, 0.04 ) : n < 5.5 ? vec3( 0.03, 0.11, 0.38 ) : vec3( 0.025, 0.2, 0.09 );
		c = mix( odd < 0.5 ? hue : A, mix( A, vec3( 0.28, 0.2, 0.14 ), 0.5 ), smoothstep( 0.5, 1.2, e ) ) * ( 0.88 + 0.16 * h ); float g = max( skLine( q.x, 0.008, e ), skLine( q.y, 0.008, e ) ), scuff = smoothstep( 0.55, 0.75, skF( p * 1.1 ) ); c = mix( c, B * 0.5, g * 0.8 ); c *= 1.0 - 0.12 * scuff; skRough = 0.13 + 0.25 * scuff + 0.3 * g; skBump = - g * 0.0012 + skF( p * 2.0 ) * 0.0015;
	}
	else if ( id == ${S.shards} ) {
		float s = 1.0 + k * 1.2; vec2 q = vec2( p.x * 0.94 + p.y * 0.34, p.y * 0.94 - p.x * 0.34 ) / s, ex = dFdx( q ) * 0.25, ey = dFdy( q ) * 0.25;
		c = ( skShard( q + ex + ey * 0.5, B ) + skShard( q - ex - ey * 0.5, B ) + skShard( q + ey - ex * 0.5, B ) + skShard( q - ey + ex * 0.5, B ) ) * 0.25 * ( 0.85 + 0.25 * skF( p * 1.3 ) ); skRough = 0.2 + 0.3 * smoothstep( 0.5, 0.7, skF( p * 0.9 + 3.0 ) );
	}
	else if ( id == ${S.mats} ) {   // foam mats that lock into one another
		float s = 0.4 + k * 0.5, e = f / s; vec2 q = p / s, tooth = 0.045 * clamp( sin( 18.85 * q.yx ) * 3.0, -1.0, 1.0 ); vec2 v = q + tooth, i = floor( v ); float g = max( skLine( v.x, 0.012, e ), skLine( v.y, 0.012, e ) ), odd = mod( i.x + i.y, 2.0 );
		c = mix( mix( A, B, odd ), ( A + B ) * 0.5, smoothstep( 0.5, 1.2, e ) ) * ( 0.88 + 0.18 * skH( i ) ); c *= 1.0 - g * 0.65; float hatch = skLine( ( p.x + p.y ) * 60.0, 0.4, f * 60.0 ) * near; skBump = - g * 0.006 + hatch * 0.0006 + skF( p * 2.5 ) * 0.004; skRough = 0.62;
	}
	else if ( id == ${S.terrazzo} ) {
		c = A * ( 0.92 + 0.14 * skF( p * 0.7 ) ); vec3 v = skCells( p * ( 26.0 - k * 22.0 ) ), w = skCells( p * ( 60.0 - k * 44.0 ) + 9.0 ); float e = f * ( 26.0 - k * 22.0 ), sharp = 1.0 - smoothstep( 0.3, 0.9, e );
		vec3 chip = v.z < 0.55 ? B : v.z < 0.75 ? mix( B, vec3( 0.7 ), 0.7 ) : mix( skBright( fract( v.z * 9.0 ) ), B, 0.45 ); c = mix( c, chip, mix( 0.16, ( 1.0 - skEdge( v.x - 0.16 - 0.16 * fract( v.z * 31.0 ), e ) ) * step( 0.3, fract( v.z * 17.0 ) ), sharp ) ); c = mix( c, w.z < 0.5 ? B * 0.8 : vec3( 0.55 ), ( 1.0 - skEdge( w.x - 0.17, e * 2.4 ) ) * sharp * 0.8 );
		vec2 g = p / 3.4667; float strip = max( skLine( g.x, 0.0025, f / 3.4667 ), skLine( g.y, 0.0025, f / 3.4667 ) ); c = mix( c, vec3( 0.3, 0.24, 0.12 ), strip ); skRough = 0.09 + 0.16 * smoothstep( 0.45, 0.7, skF( p * 0.8 + 5.0 ) );
	}
	else if ( id == ${S.mural} ) { c = skMural( p, A, B, f, up ); skBump = skN( p * vec2( 60.0, 14.0 ) ) * 0.0006 + skF( p * 7.0 ) * 0.001; skRough = 0.55; }
	else if ( id == ${S.doodle} ) {   // as high as a child can reach, and here and there higher
		c = A * ( 0.92 + 0.12 * skF( p * 1.2 ) ); vec2 shake = ( vec2( skN( p * 10.0 ), skN( p * 10.0 + 31.0 ) ) - 0.5 ) * 0.024;
		for ( int l = 0; l < 2; l ++ ) {
			float s = l == 0 ? 0.74 : 1.9, z = l == 0 ? 1.15 : 2.7; vec2 q = p / s + float( l ) * 5.3, i = floor( q ), j = skH2( i + 2.0 + float( l ) * 40.0 ); float h = skH( i + 6.0 + float( l ) * 3.0 ), g = skH( i + 15.0 ), high = ( i.y + 0.5 - float( l ) * 5.3 ) * s, low = up > 0.5 ? 1.0 : l == 0 ? step( high, 1.6 ) : step( 1.9, high ); if ( g > ( l == 0 ? 0.86 : 0.34 ) || low < 0.5 ) continue;
			vec2 u = ( fract( q ) - 0.5 ) * s - ( j - 0.5 ) * s * 0.2 + shake; float a = ( j.y - 0.5 ) * 0.7; u = vec2( cos( a ) * u.x - sin( a ) * u.y, sin( a ) * u.x + cos( a ) * u.y ); z *= 0.75 + 0.35 * j.x;
			float d = skGlyph( u / z, h ) * z, w = 0.0085 + 0.005 * skN( p * 7.0 ), wax = mix( 0.85, smoothstep( 0.2, 0.42, skN( p * 160.0 ) ), near ); vec3 ink = h > 0.272 && h < 0.364 || h > 0.909 ? B * 0.4 : skBright( skH( i + 27.0 ) ) * 0.62;
			c = mix( c, ink, ( 1.0 - smoothstep( w, w + f * 1.3 + 0.002, d ) ) * ( 0.62 + 0.38 * wax ) * min( 1.0, w * 3.0 / f ) );
		}
		skRough = 0.7;
	}
	else if ( id == ${S.goggles} ) {   // painted on by hand, all over, by somebody who meant well
		c = A * ( 0.9 + 0.12 * skF( p * 1.6 ) ); float board = max( skLine( p.x / 0.92, 0.008, f / 0.92 ), up > 0.5 ? skLine( p.y / 0.92, 0.008, f / 0.92 ) : 0.0 ); c *= 1.0 - 0.45 * board;
		for ( int l = 0; l < 2; l ++ ) { float s = l == 0 ? 1.05 : 0.6; vec2 q = p / s + float( l ) * 3.7, i = floor( q ), j = skH2( i + float( l ) * 11.0 ); float h = skH( i + 5.0 ); if ( h > ( l == 0 ? 0.62 : 0.4 ) ) continue; float R = s * ( 0.2 + 0.17 * j.x ), a = ( j.y - 0.5 ) * 1.4; vec2 u = ( fract( q ) - 0.5 ) * s - ( skH2( i + 8.0 ) - 0.5 ) * s * 0.24; u = vec2( cos( a ) * u.x - sin( a ) * u.y, sin( a ) * u.x + cos( a ) * u.y ); u.y *= 1.0 + 0.8 * step( 0.6, j.y ); u += ( skN( p * 9.0 ) - 0.5 ) * 0.012;
			float r = length( u ), lid = h < 0.12 ? u.y - R * 0.2 : -1.0, t = j.x * 40.0; vec2 look = vec2( cos( t ), sin( t ) ) * R * 0.24; vec3 ink = h < 0.2 ? vec3( 0.1, 0.38, 0.5 ) : h < 0.34 ? vec3( 0.5, 0.05, 0.1 ) : h < 0.46 ? vec3( 0.62, 0.38, 0.04 ) : h < 0.54 ? vec3( 0.03, 0.28, 0.14 ) : vec3( 0.03, 0.07, 0.2 );
			c = mix( c, ink, 1.0 - skEdge( max( r - R, lid ), f ) ); c = mix( c, vec3( 0.78, 0.77, 0.72 ), 1.0 - skEdge( max( length( u - look * 0.3 ) - R * 0.66, lid + 0.03 ), f ) ); c = mix( c, vec3( 0.012 ), 1.0 - skEdge( max( length( u - look ) - R * 0.36, lid + 0.03 ), f ) ); }
		skRough = 0.42; skBump = - board * 0.003;
	}
	else if ( id == ${S.mosaic} ) {   // a picture in bathroom tiles: waves, a cloud, a fish
		float s = 0.1, e = f / s; vec2 q = p / s, i = floor( q ), m = ( i + 0.5 ) * s; float g = max( skLine( q.x, 0.07, e ), skLine( q.y, 0.07, e ) ), h = skH( i ); c = A * ( 0.84 + 0.26 * h );
		if ( up < 0.5 ) {
			float w = 1.55 + 0.55 * ( abs( fract( m.x * 0.21 ) - 0.5 ) * 2.0 ) + 0.25 * sin( m.x * 1.9 ), w2 = 0.75 + 0.4 * ( abs( fract( m.x * 0.33 + 0.3 ) - 0.5 ) * 2.0 );
			vec2 cs = vec2( 4.6, 2.2 ), cq = m / cs, ci = floor( cq ); float ch = skH( ci + 3.0 ); if ( ci.y >= 1.0 && ch < 0.6 ) { vec2 u = ( fract( cq ) - 0.5 ) * cs; if ( min( min( length( u ) - 0.52, length( u - vec2( 0.55, -0.1 ) ) - 0.34 ), length( u + vec2( 0.5, 0.12 ) ) - 0.38 ) < 0.0 ) c = mix( vec3( 0.34, 0.46, 0.08 ), vec3( 0.62, 0.68, 0.6 ), step( 0.3, ch ) ) * ( 0.85 + 0.3 * h ); }
			if ( m.y < w ) c = mix( A, vec3( 0.03, 0.2, 0.42 ), 0.55 ) * ( 0.8 + 0.4 * h ); if ( m.y < w2 ) c = mix( A * 0.4, vec3( 0.02, 0.08, 0.26 ), 0.6 ) * ( 0.8 + 0.5 * h );
			vec2 fq = vec2( m.x / 3.3, 0.0 ), fi = floor( fq ); float fh = skH( fi + 12.0 ); vec2 v = vec2( ( fract( fq.x ) - 0.5 ) * 3.3, m.y - 0.55 - 0.7 * fh ); if ( fh < 0.55 ) { if ( fh < 0.27 ) v.x = - v.x; if ( length( v * vec2( 1.0, 1.9 ) ) < 0.36 || v.x > 0.3 && v.x < 0.58 && abs( v.y ) < v.x - 0.26 ) c = ( fract( fh * 9.0 ) < 0.5 ? vec3( 0.6, 0.2, 0.03 ) : vec3( 0.6, 0.42, 0.05 ) ) * ( 0.85 + 0.3 * h ); if ( length( v + vec2( 0.2, -0.06 ) ) < 0.06 ) c = vec3( 0.01 ); }
		}
		c = mix( c, B, g ); if ( h > 0.992 ) c *= 0.25; skRough = mix( 0.1 + 0.1 * h, 0.8, g ); skBump = - g * 0.003 + dot( fract( q ) - 0.5, skH2( i ) - 0.5 ) * 0.003;
	}
	else if ( id == ${S.bands} ) { float s = 0.5 + k * 1.4, x = p.x / s; if ( up < 0.5 ) x = p.y / s; c = mix( A, B, mix( skEdge( abs( fract( x ) - 0.5 ) - 0.25, f / s ), 0.5, smoothstep( 0.5, 1.2, f / s ) ) ) * ( 0.9 + 0.15 * skF( p * 1.2 ) ); skRough = 0.2 + 0.25 * smoothstep( 0.5, 0.7, skF( p * 0.9 ) ); }
	else if ( id == ${S.rot} ) {   // paint letting go, and what has grown where it was
		float n = skF( p * 0.9 ), foot = up < 0.5 ? exp( - max( p.y, 0.0 ) * 0.9 ) : 0.35, peel = n + 0.22 * skN( p * 6.0 ) + 0.06 * skN( p * 28.0 ), edge = 0.86 - k * 0.42; float off = smoothstep( edge, edge + 0.015 + f, peel ), lip = smoothstep( edge - 0.06, edge, peel ) * ( 1.0 - off );
		c = mix( A * ( 0.75 + 0.35 * skF( p * 2.0 + 4.0 ) ), vec3( 0.13, 0.115, 0.095 ) * ( 0.6 + 0.8 * skN( p * 19.0 ) ), off ); c *= 1.0 - 0.4 * lip * step( 0.5, skN( p * 3.0 ) );
		float grow = smoothstep( 0.62 - k * 0.22, 0.86 - k * 0.2, skF( p * 0.55 + 9.0 ) + 0.34 * foot + 0.13 * skN( p * 9.0 ) ), run = up < 0.5 ? smoothstep( 0.5, 0.8, skN( vec2( p.x * 7.0, 3.0 ) ) * ( 0.6 + 0.7 * skN( vec2( p.x * 21.0, p.y * 0.6 ) ) ) ) : 0.0; vec2 w = p + 0.35 * vec2( skN( p * 1.7 ), skN( p * 1.7 + 8.0 ) ); float vein = 1.0 - smoothstep( 0.0, 0.05 + f, abs( skF( w * 1.5 ) - 0.47 ) );
		c = mix( c, B, clamp( grow + run * 0.55 + vein * 0.75 * smoothstep( 0.1, 0.6, grow + foot * 0.6 ), 0.0, 0.97 ) ); skRough = mix( 0.85, 0.22, clamp( grow * 0.8 + run * 0.6, 0.0, 1.0 ) ); skBump = - off * 0.004 + lip * 0.006 + vein * grow * 0.012 + skN( p * 24.0 ) * 0.003 * grow;
	}
	else if ( id == ${S.balls} ) {
		vec2 q = p / 0.085; q.x += 0.5 * mod( floor( q.y ), 2.0 ); vec2 i = floor( q ), u = fract( q ) - 0.5 + ( skH2( i ) - 0.5 ) * 0.16; float e = f / 0.085, d = length( u ), dome = sqrt( max( 0.0, 1.0 - 4.4 * d * d ) ), far = smoothstep( 0.55, 1.5, e ); vec2 heap = p / 0.34; vec3 hue = skBright( skH( i + 3.0 ) ), many = mix( skBright( skH( floor( heap ) ) ), vec3( 0.3, 0.14, 0.1 ), 0.55 );
		c = mix( mix( vec3( 0.012 ), hue * ( 0.3 + 0.75 * dome ), 1.0 - skEdge( d - 0.46, min( e, 0.5 ) ) ), many, far ) * ( 0.75 + 0.5 * skF( p * 0.9 ) ); skBump = dome * 0.03; skRough = 0.28 + 0.4 * far;
	}
	else if ( id == ${S.diamond} ) {   // home plate at the origin, first base along x, third along y; metres as in the rule book
		float n = skF( p * 0.35 ), blade = mix( 0.5, skN( vec2( p.x * 46.0 + skN( p * 7.0 ) * 6.0, p.y * 13.0 ) ) * 0.6 + skN( vec2( p.x * 15.0, p.y * 52.0 ) ) * 0.4, near ), D = 27.43; vec2 M = vec2( 13.04 );
		float mow = 0.5 + 0.5 * clamp( sin( ( p.x + p.y ) * 0.5554 ) * 3.0, -1.0, 1.0 ); c = mix( A, B, n * 0.4 ) * ( 0.42 + 0.95 * blade ) * ( 0.84 + 0.24 * mow ); skBump = blade * 0.012; skRough = 0.95;
		float ragged = ( skN( p * 3.0 ) - 0.5 ) * 0.12, inner = max( skBoxD( p - M - 0.35, vec2( 12.1 ) ), 3.96 - min( min( length( p - vec2( D, 0.0 ) ), length( p - vec2( 0.0, D ) ) ), min( length( p ), length( p - D ) ) ) );
		float dirt = min( max( max( length( p - M ) - 28.9, - min( p.x, p.y ) - 1.4 ), - inner ), min( length( p ) - 3.96, length( p - M ) - 2.74 ) ) + ragged, on = 1.0 - skEdge( dirt, f + 0.03 ); float grain = skN( p * 210.0 ) * near, rake = sin( length( p - M ) * 24.0 + skN( p ) * 3.0 ) * near;
		c = mix( c, vec3( 0.3, 0.135, 0.062 ) * ( 0.78 + 0.35 * skF( p * 0.6 ) + 0.22 * grain + 0.05 * rake ), on ); skBump = mix( skBump, rake * 0.0025 + grain * 0.0008, on );
		float chalk = max( skMark( p.y, 0.11, f ) * step( 1.4, p.x ), skMark( p.x, 0.11, f ) * step( 1.4, p.y ) ); vec2 bx = vec2( p.x - p.y, p.x + p.y ) * 0.7071; chalk = max( chalk, skMark( skBoxD( vec2( abs( bx.x ) - 1.0, bx.y - 0.2 ), vec2( 0.61, 0.91 ) ), 0.08, f ) ); c = mix( c, vec3( 0.62, 0.6, 0.55 ), chalk * ( 0.55 + 0.4 * skN( p * 17.0 ) ) );
		float bag = min( min( skBoxD( p - vec2( D - 0.19, 0.19 ), vec2( 0.19 ) ), skBoxD( p - vec2( 0.19, D - 0.19 ), vec2( 0.19 ) ) ), min( skBoxD( p - D, vec2( 0.19 ) ), min( skBoxD( p - 0.15, vec2( 0.2 ) ), skBoxD( vec2( p.x - M.x + p.y - M.y, p.x - M.x - p.y + M.y ) * 0.7071, vec2( 0.075, 0.3 ) ) ) ) ); float white = 1.0 - skEdge( bag, f ); c = mix( c, vec3( 0.72, 0.71, 0.67 ), white ); skBump += white * 0.02;
	}
	else if ( id == ${S.court} ) {   // three games on top of one another; the court's middle at the origin, its length along x
		float s = 0.085, row = floor( p.y / s ), x = p.x / 1.9 + skH( vec2( row, 1.0 ) ), h = skH( vec2( row, floor( x + 0.5 ) ) ), g = max( skLine( p.y / s, 0.03, f / s ), skLine( x, 0.002, f * 0.5 ) ), grain = skN( vec2( p.x * 2.6 + h * 40.0, p.y * 60.0 ) ); c = mix( A, B, 0.12 + 0.35 * h + 0.2 * grain * near ); c = mix( c, B * 0.3, g * 0.7 );
		vec2 o = vec2( 34.6667, 26.0 ), u = p - o * floor( p / o + 0.5 ), q = vec2( abs( u.x ), u.y ); vec2 hoop = vec2( 12.42, 0.0 ); float key = skBoxD( q - vec2( 11.1, 0.0 ), vec2( 2.9, 2.45 ) ), in3 = q.x > 12.42 ? abs( abs( q.y ) - 6.6 ) : abs( length( q - hoop ) - 6.6 );
		c = mix( c, vec3( 0.06, 0.16, 0.36 ), ( 1.0 - skEdge( key, f ) ) * 0.85 ); float bb = max( skMark( skBoxD( u, vec2( 14.0, 7.5 ) ), 0.06, f ), ( 1.0 - step( 0.0, skBoxD( u, vec2( 14.0, 7.5 ) ) ) ) * max( max( skMark( u.x, 0.06, f ), skMark( length( u ) - 1.8, 0.06, f ) ), max( 1.0 - skEdge( in3 - 0.03, f ), max( skMark( key, 0.06, f ), skMark( length( q - vec2( 8.2, 0.0 ) ) - 1.8, 0.06, f ) ) ) ) );
		c = mix( c, vec3( 0.7, 0.69, 0.64 ), bb * 0.92 ); float vb = max( skMark( skBoxD( u, vec2( 9.0, 4.5 ) ), 0.05, f ), skMark( q.x - 3.0, 0.05, f ) * step( abs( u.y ), 4.5 ) ); c = mix( c, vec3( 0.5, 0.05, 0.04 ), vb * 0.85 ); float bd = max( skMark( skBoxD( vec2( u.x, abs( u.y ) - 9.6 ), vec2( 6.7, 3.05 ) ), 0.04, f ), 0.0 ); c = mix( c, vec3( 0.03, 0.26, 0.12 ), bd * 0.85 ); skRough = 0.16 + 0.12 * grain; skBump = - g * 0.0012;
	}
	else if ( id == ${S.hole} ) {   // an opening: no way in, only a look. wear, param: its half width and height (/ 2.55 m), glow: round
		vec2 h = vec2( wear, k ) * 2.55; vec3 d = skRay( p ); float t; if ( glow > 0.5 ) { float a = dot( d.xy, d.xy ) + 1e-6, b = dot( p, d.xy ), q = dot( p, p ) - h.x * h.x; t = ( - b + sqrt( max( 0.0, b * b - a * q ) ) ) / a; } else { vec2 e = ( sign( d.xy ) * h - p ) / ( abs( d.xy ) + 1e-5 ) * sign( d.xy + 1e-9 ); e = abs( e ); t = min( e.x, e.y ); }
		float z = t * d.z; vec2 w = p + d.xy * t; float round = glow > 0.5 ? atan( w.y, w.x ) * h.x : ( abs( abs( w.x ) - h.x ) < abs( abs( w.y ) - h.y ) ? w.y : w.x ), fz = max( fwidth( z ), 1e-4 ); float joint = max( skLine( z / 0.6, 0.03, fz / 0.6 ), 0.5 * skLine( round / 0.3, 0.03, f / 0.3 ) ), low = smoothstep( 0.0, - h.y, w.y );
		c = A * ( 0.7 + 0.5 * skF( vec2( round, z ) * 3.0 ) ) * ( 1.0 - 0.5 * joint ) * ( 1.0 - 0.45 * low ) * exp( - z * 1.25 ) * smoothstep( -0.2, 0.25, 1.4 - z * 0.35 ); skRough = 0.9;
		// Now and then, if you keep your distance, there may be two small lights a long way in.
		float seed = B.r * 7.0 + B.g * 31.0 + B.b * 3.0, spell = floor( t * 0.0 + uMazeTime / 9.0 + seed ), far = length( vViewPosition ); if ( skH( vec2( spell, seed ) ) > 0.9 && far > 7.0 ) { vec2 e = p + d.xy / d.z * 3.2 - vec2( ( skH( vec2( spell, 2.0 ) ) - 0.5 ) * h.x * 0.6, - h.y * 0.25 ); e.x = abs( e.x ) - 0.042; float s = fract( uMazeTime / 9.0 + seed ), shut = step( 0.94, fract( uMazeTime * 0.37 + seed ) ); skGlow = vec3( 0.42, 0.34, 0.2 ) * ( 1.0 - smoothstep( 0.008, 0.014 + far * 0.0008, length( e ) ) ) * smoothstep( 0.1, 0.3, s ) * smoothstep( 0.95, 0.75, s ) * ( 1.0 - shut ) * smoothstep( 7.0, 10.0, far ); }
	}
	else if ( id == ${S.apron} ) {   // glass from floor to ceiling, and outside the lights of a field where nothing lands
		vec2 m = vec2( 1.7333, 2.7 ), q = p / m; float bar = max( max( skLine( q.x, 0.05, f / m.x ), skLine( q.y, 0.03, f / m.y ) ), up < 0.5 ? 1.0 - skEdge( p.y - 0.32, f ) : 1.0 ); vec3 d = skRay( p ); vec3 sky = mix( vec3( 0.012, 0.016, 0.03 ), vec3( 0.05, 0.035, 0.035 ), exp( - abs( d.y / d.z ) * 7.0 ) ), lit = vec3( 0.0 );
		if ( d.y < 0.0 ) sky = mix( sky, vec3( 0.006, 0.007, 0.009 ), smoothstep( 0.0, -0.03, d.y / d.z ) );
		for ( int n = 0; n < 4; n ++ ) { float z = n == 0 ? 24.0 : n == 1 ? 47.0 : n == 2 ? 95.0 : 190.0, sp = 5.0 + z * 0.11, x = p.x + d.x / d.z * z, y = p.y + d.y / d.z * z + 4.2, i = floor( x / sp ), h = skH( vec2( i, float( n ) + 2.0 ) ); vec2 u = vec2( ( fract( x / sp ) - 0.5 ) * sp, y ) / z; vec3 hue = n == 0 ? vec3( 0.08, 0.2, 1.0 ) : n == 3 ? vec3( 1.0, 0.7, 0.4 ) : h < 0.25 ? vec3( 1.0, 0.1, 0.05 ) : h < 0.5 ? vec3( 0.1, 0.9, 0.4 ) : vec3( 0.9, 0.85, 0.7 ); float r = length( u ); lit += hue * ( ( 1.0 - smoothstep( 0.0022, 0.0045, r ) ) * 1.4 + 0.00002 / ( r * r + 0.00006 ) ) * step( 0.16, h ) * ( h > 0.93 ? step( 0.5, fract( uMazeTime * 0.6 ) ) : 1.0 ); }
		c = mix( vec3( 0.01, 0.012, 0.015 ), A * ( 0.8 + 0.3 * skN( p * 30.0 ) ), bar ); skGlow = ( sky + lit ) * glow * ( 1.0 - bar ); skRough = mix( 0.07, 0.5, bar ); skBump = bar * 0.03 * ( 1.0 - smoothstep( 0.02, 0.1, f ) );
	}
	else if ( id == ${S.flowers} ) {
		float n = skF( p * 0.4 ), blade = mix( 0.45, skN( vec2( p.x * 40.0 + skN( p * 7.0 ) * 8.0, p.y * 11.0 ) ) * 0.6 + skN( vec2( p.x * 13.0, p.y * 47.0 ) ) * 0.4, near ); c = A * ( 0.7 + 0.7 * n ) * ( 0.3 + 1.1 * blade ); skBump = blade * 0.014; skRough = 0.95; float bed = 0.35 + 0.6 * smoothstep( 0.35, 0.65, skF( p * 0.23 + 6.0 ) );
		for ( int l = 0; l < 2; l ++ ) { float s = l == 0 ? 0.3 : 0.21; vec2 q = p / s + float( l ) * 6.1, i = floor( q ), j = skH2( i + float( l ) * 5.0 ), u = ( fract( q ) - 0.5 - ( j - 0.5 ) * 0.45 ) * s; float h = skH( i + 9.0 ); if ( h > bed ) continue; float r = length( u ), a = atan( u.y, u.x ) + h * 20.0, R = s * ( 0.2 + 0.1 * j.x ), d = r - R * ( 0.72 + 0.28 * cos( a * 9.0 ) ); float on = mix( 1.0 - skEdge( d, f ), 0.15, smoothstep( 0.08, 0.4, f / s ) ); c *= 1.0 - 0.5 * ( 1.0 - smoothstep( 0.0, 0.03, d ) ) * near; c = mix( c, B * ( 0.65 + 0.6 * r / R ) * ( 0.7 + 0.5 * h ), on ); c = mix( c, vec3( 0.55, 0.36, 0.04 ), ( 1.0 - skEdge( r - R * 0.2, f ) ) * on * ( 1.0 - smoothstep( 0.05, 0.25, f / s ) ) ); skBump += on * 0.01; }
	}
	else if ( id == ${S.lattice} ) {   // no wall at all: the steelwork that holds the stairs up, bay behind bay
		if ( up > 0.5 ) { vec2 q = p / 1.7333; float g = max( skLine( q.x, 0.008, f / 1.7333 ), skLine( q.y, 0.008, f / 1.7333 ) ), tread = skLine( ( p.x + p.y ) * 24.0, 0.3, f * 24.0 ) * near; c = A * ( 0.7 + 0.2 * skF( p * 1.4 ) ) * ( 1.0 - 0.6 * g ) * ( 1.0 + 0.25 * tread ); skBump = tread * 0.002 - g * 0.003; skRough = 0.5; }
		else {
			vec3 d = skRay( p ); c = B * 0.05;
			for ( int n = 3; n >= 0; n -- ) {
				float z = float( n ) * 1.7333, w = f * ( 1.0 + z * 0.35 ); vec2 q = p + d.xy / d.z * z, b = q / vec2( 1.7333, 2.4 ), i = floor( b ), u = fract( b ); if ( mod( i.x + i.y, 2.0 ) > 0.5 ) u.x = 1.0 - u.x;
				float post = ( 0.5 - abs( u.x - 0.5 ) ) * 1.7333 - 0.05, beam = ( 0.5 - abs( u.y - 0.5 ) ) * 2.4 - 0.045, brace = abs( u.x - u.y ) * 1.405 - 0.028;
				c = mix( c, A * exp( - z * 0.62 ) * ( post < beam ? 1.0 : 0.72 ) * ( 0.8 + 0.3 * skN( q * vec2( 5.0, 1.2 ) ) ), 1.0 - skEdge( min( min( post, beam ), brace ), w ) );
			}
			skRough = 0.45;
		}
	}
	else if ( id == ${S.gallery} ) {   // a dead shopping centre: storey over storey of dark galleries, and nobody on any of them
		float n = skF( p * 0.8 ); c = mix( A, B, n * 0.45 ); skRough = 0.6; float y = p.y - 3.65, fl = floor( y / 3.3 ), v = y - fl * 3.3, bay = 3.46667;
		if ( up < 0.5 && y > 0.0 ) {
			float ix = floor( p.x / bay ), u = p.x - ( ix + 0.5 ) * bay, hole = max( abs( u ) - 1.5, abs( v - 1.52 ) - 1.26 ), in1 = 1.0 - skEdge( hole, f ); vec3 d = skRay( p );
			float tf = d.y < 0.0 ? ( v - 0.26 ) / max( - d.y, 1e-4 ) : ( 2.78 - v ) / max( d.y, 1e-4 ), tb = 3.8 / d.z, s = min( tf, tb ); vec3 h = vec3( p.x + d.x * s, v + d.y * s, d.z * s ); float jb = floor( h.x / bay ), k2 = skH( vec2( jb, fl + 3.0 ) ), bx = abs( fract( h.x / bay ) - 0.5 ) * bay;
			vec3 w = tb < tf ? ( bx < 1.35 && h.y < 2.35 ? ( k2 < 0.35 ? vec3( 0.004 ) : vec3( 0.2, 0.2, 0.19 ) * ( 0.75 + 0.25 * sin( h.y * 62.0 ) ) ) : h.y > 2.35 && h.y < 2.7 && bx < 1.2 && k2 > 0.6 ? skBright( fract( k2 * 9.0 ) ) * 0.5 : B * 0.7 ) : d.y < 0.0 ? A * 0.45 : B * 0.6;
			w *= exp( - h.z * 0.55 ) * 0.62; float bar = max( ( 1.0 - skEdge( abs( v - 1.24 ) - 0.03, f ) ), ( 1.0 - skEdge( abs( fract( p.x / 0.144 ) - 0.5 ) * 0.144 - 0.01, f ) ) * step( v, 1.24 ) * mix( 1.0, 0.6, smoothstep( 0.02, 0.08, f ) ) ); w = mix( w, vec3( 0.07, 0.065, 0.055 ), bar );
			c = mix( c, w, in1 ); skRough = mix( 0.6, 0.85, in1 ); skBump = - in1 * 0.0 + skF( p * 5.0 ) * 0.001;
			if ( d.y > 0.0 && tf < tb && skH( vec2( jb * 3.0, fl + 11.0 ) ) < 0.07 && abs( h.z - 1.9 ) < 0.09 && bx < 0.7 ) skGlow = vec3( 0.5, 0.55, 0.52 ) * in1 * ( 1.0 - bar );
		}
		else if ( up < 0.5 ) { float band = 1.0 - skEdge( abs( y + 0.32 ) - 0.3, f ); c = mix( c, B * 0.6, band * 0.6 ); }
	}
	// Years: blotches, runs down the walls, dirt gathered at the foot.
	if ( id != ${S.sky} && id != ${S.hole} && wear > 0.0 ) { float st = skF( p * 0.62 + 19.0 ), run = up < 0.5 ? skN( vec2( p.x * 4.3, p.y * 0.35 ) ) * skN( vec2( p.x * 17.0, p.y * 0.9 ) ) : 0.0; float d = smoothstep( 0.45, 0.8, st ) * 0.7 + smoothstep( 0.25, 0.7, run ) * 0.6 + ( up < 0.5 ? 0.45 * exp( - max( p.y, 0.0 ) * 4.0 ) : 0.0 ); c = mix( c, c * vec3( 0.36, 0.3, 0.22 ), clamp( d * wear * 1.25, 0.0, 0.9 ) ); skRough = mix( skRough, 0.9, d * wear * 0.6 ); }
	// What has begun to grow in some places: a stain, then threads, then nothing but black.
	if ( rot > 0.004 && id != ${S.hole} ) {
		float n = skF( p * 0.55 + 9.0 ) + 0.16 * ( skN( p * 9.0 ) - 0.5 ) + ( up < 0.5 ? 0.12 * exp( - max( p.y, 0.0 ) * 1.2 ) : 0.0 ), x = n - 1.0 + rot * 1.12, grown = smoothstep( 0.0, 0.13, x ), near2 = smoothstep( -0.3, 0.0, x ); vec2 w = p + 0.35 * vec2( skN( p * 1.7 ), skN( p * 1.7 + 8.0 ) );
		float vein = ( 1.0 - smoothstep( 0.0, 0.045 + f, abs( skF( w * 1.5 ) - 0.47 ) ) ) * near2, run = up < 0.5 ? smoothstep( 0.55, 0.8, skN( vec2( p.x * 7.0, 3.0 ) ) * ( 0.6 + 0.7 * skN( vec2( p.x * 21.0, p.y * 0.6 ) ) ) ) * near2 : 0.0, on = max( grown, max( vein * 0.85, run * 0.6 ) );
		c *= mix( vec3( 1.0 ), vec3( 0.5, 0.42, 0.31 ), near2 * 0.75 ); c = mix( c, vec3( 0.011, 0.012, 0.01 ) * ( 0.6 + 0.9 * skN( p * 26.0 ) ), on ); skGlow *= 1.0 - max( grown, near2 * 0.5 ); skRough = mix( skRough, 0.24 + 0.3 * skN( p * 13.0 ), on ); skBump += vein * 0.008 + grown * ( 0.004 + 0.005 * skN( p * 22.0 ) );
	}
	skBump *= near;
	return c;
}`;

/** The one material of every styled surface. `time`: { value: seconds }. */
export function createSkinMaterial(THREE, time) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .8, metalness: 0 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uMazeTime = time;
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 metres;\nattribute vec4 toneA;\nattribute vec4 toneB;\nattribute vec4 tone;\nvarying vec2 vSkUv;\nvarying vec4 vSkA;\nvarying vec4 vSkB;\nvarying vec4 vSkT;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvSkUv = metres; vSkA = vec4( toneA.rgb * toneA.rgb, toneA.a ); vSkB = vec4( toneB.rgb * toneB.rgb, toneB.a ); vSkT = tone;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\n" + PARS)
      .replace("#include <map_fragment>", "int skId = int( vSkT.x + 0.5 );\n\tfloat skUp = step( 127.5, vSkT.w );\n\tdiffuseColor.rgb = skin( vSkUv, vSkA.rgb, vSkB.rgb, vSkB.a, vSkA.a, vSkT.y / 255.0, skId, skUp, ( vSkT.w - skUp * 128.0 ) / 127.0 ) * vSkT.z / 255.0;\n\tskGlow *= 0.35 + 0.65 * vSkT.z / 255.0;")
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = skRough;")
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
	{
		vec3 px = dFdx( - vViewPosition ), py = dFdy( - vViewPosition ); vec2 dH = vec2( dFdx( skBump ), dFdy( skBump ) );
		vec3 r1 = cross( py, normal ), r2 = cross( normal, px ); float det = dot( px, r1 ) * faceDirection; vec3 grad = sign( det ) * ( dH.x * r1 + dH.y * r2 );
		normal = normalize( abs( det ) * normal - clamp( grad, - abs( det ) * 1.6, abs( det ) * 1.6 ) );
	}`)
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance = skGlow;")
      // A painted sky is a wall: the haze thins in front of it, or it would be a grey fog bank.
      .replace("#include <fog_fragment>", `#ifdef USE_FOG
	float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	if ( skId == ${S.sky} || skId == ${S.stars} ) fogFactor *= 0.4;
	else if ( skId == ${S.facade} ) fogFactor *= 1.0 - 0.6 * clamp( dot( skGlow, vec3( 3.0 ) ), 0.0, 1.0 );
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`);
  };
  m.customProgramCacheKey = () => "maze-skin-3";
  m.userData._cachedShared = true; m.userData.keepTexture = true;
  return m;
}
