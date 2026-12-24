/**
 * Surfaces for the rooms of the Zombie Arena maze that are not bare concrete: tiles, wallpaper, carpet, brick, painted
 * skies, book walls, lit towers and so on. All of them are drawn by one shader on one material, so a room in another
 * style costs no texture and never compiles anything while you play.
 *
 * A look is { wall, floor, ceil } of [skin, colourA, colourB, param, wear, glow], plus optional `tint` (everything in
 * the room takes this colour), `trim` (door casings) and `light` ([colour, strength] that every cell gives off).
 *   param 0..1: the pattern's size, or whatever the skin says    wear 0..1: stains    glow 0..1: light of its own
 */
export const SKIN = {
  plain: 0, tile: 1, checker: 2, stripe: 3, damask: 4, brick: 5, planks: 6, hex: 7, grid: 8, sky: 9, grass: 10, sand: 11, facade: 12, sketch: 13,
  pixel: 14, stars: 15, marble: 16, foam: 17, candy: 18, dots: 19, plates: 20, eyes: 21, snow: 22, books: 23, drawers: 24, seventies: 25, pad: 26,
  dado: 27, carpet: 28, panel: 29, organ: 30, contour: 31, hedge: 32, cloud: 33, ice: 34, bays: 35,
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
vec3 skin( vec2 p, vec3 A, vec3 B, float k, float wear, float glow, int id, float up ) {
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
	// Years: blotches, runs down the walls, dirt gathered at the foot.
	if ( id != ${S.sky} && wear > 0.0 ) { float st = skF( p * 0.62 + 19.0 ), run = up < 0.5 ? skN( vec2( p.x * 4.3, p.y * 0.35 ) ) * skN( vec2( p.x * 17.0, p.y * 0.9 ) ) : 0.0; float d = smoothstep( 0.45, 0.8, st ) * 0.7 + smoothstep( 0.25, 0.7, run ) * 0.6 + ( up < 0.5 ? 0.45 * exp( - max( p.y, 0.0 ) * 4.0 ) : 0.0 ); c = mix( c, c * vec3( 0.36, 0.3, 0.22 ), clamp( d * wear * 1.25, 0.0, 0.9 ) ); skRough = mix( skRough, 0.9, d * wear * 0.6 ); }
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
      .replace("#include <map_fragment>", "int skId = int( vSkT.x + 0.5 );\n\tdiffuseColor.rgb = skin( vSkUv, vSkA.rgb, vSkB.rgb, vSkB.a, vSkA.a, vSkT.y / 255.0, skId, vSkT.w ) * vSkT.z / 255.0;\n\tskGlow *= 0.35 + 0.65 * vSkT.z / 255.0;")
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
  m.customProgramCacheKey = () => "maze-skin-1";
  m.userData._cachedShared = true; m.userData.keepTexture = true;
  return m;
}
