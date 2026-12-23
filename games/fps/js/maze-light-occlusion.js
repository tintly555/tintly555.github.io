/**
 * Maze walls block light (Zombie Arena).
 *
 * The maze lamps have no shadow maps, so a lamp lit the floor and walls of the room on the far side of a wall. The maze
 * is a grid of cells, each with one floor, one ceiling and at most one deck, and an opening (or none) in every edge
 * between two cells. So whether anything stands between a lamp and a surface is answered by walking the cells along the
 * line from one to the other: at each edge, does the line pass through the opening; in each cell, does it cross the deck?
 * That is exact for walls, doorways, windows, half walls, drops and galleries, needs no shadow map, and costs a few
 * texel reads per light only where the light reaches. A lamp is not a point, so an edge of shadow softens with distance.
 *
 * Three texels a cell (world.lightCell in maze-world.js writes them), heights and widths in metres:
 *   0: the opening in the west edge   1: in the north edge   as (bottom, top, from, to); bottom > top = no opening.
 *      `from` < 0: a floor that slopes along the edge (beside stairs), its far end at -from - 1000.
 *   2: height above which the west and the north edge are open (half walls), the deck, unused.
 * The texture holds 5 x 5 chunks, each in the slot its number falls in (modulo 5), written when the chunk is built.
 *
 * Every point and spot light is tested, so the torch, muzzle flashes and other players' lights stop at walls too.
 *
 * Light also bounces. Each lamp, lit window and screen feeds the cell it hangs in, and the light spreads from cell to
 * cell through the openings, a little lost at every step and more at every wall (`relax`, one pass a frame until it
 * settles). So the walls of a hall show round the pool of light under its lamps, a doorway glows with the colour of the
 * room behind it, and a lamp too far off for one of the pooled lights is still there. One texel a cell, in linear colour.
 */
const SLOTS = 5;
/** What gives light besides lamps: colour and strength by kind of thing. */
const GLOW = {
  skywin: [.50, .74, 1, .62], tv: [.55, .7, 1, .2], tvs: [.55, .7, 1, .3], screen: [.55, .7, 1, .3], vending: [.7, .85, 1, .42], arcade: [.75, .55, 1, .28], booth: [.8, .9, 1, .24],
  exit: [.25, 1, .5, .14], moon: [1, .88, .6, .7], traffic: [1, .4, .25, .16], lift: [1, .8, .5, .1],
};
const LAMP = { roof: 1, area: 1.25, wall: .42, street: 1.1, glow: .4 };

const pars = (n) => /* glsl */ `
uniform highp sampler2D uMazeOcc;
uniform float uMazeOn, uMazeCell;
vec4 mazeTexel( ivec2 c, int k ) {
	ivec2 q = c % ${n};
	q += ivec2( q.x < 0 ? ${n} : 0, q.y < 0 ? ${n} : 0 );
	return texelFetch( uMazeOcc, ivec2( q.x * 3 + k, q.y ), 0 );
}
// How far inside the opening of an edge the line passes it (negative: into the wall), at height y, u metres along it.
float mazeGap( vec4 e, float open, float y, float u ) {
	bool slope = e.z < 0.0;
	float lo = slope ? mix( e.x, - e.z - 1000.0, clamp( u / uMazeCell, 0.0, 1.0 ) ) : e.x;
	float gap = min( y - lo, e.y - y );
	if ( ! slope && e.w - e.z < uMazeCell - 0.01 ) gap = min( gap, min( u - e.z, e.w - u ) );
	return max( gap, y - open );
}
// lightView and posView are view-space points. The view matrix is rigid, so world = (v - t) * R.
float mazeLightVis( vec3 lightView, vec3 posView ) {
	if ( uMazeOn < 0.5 ) return 1.0;
	vec3 t = viewMatrix[ 3 ].xyz;
	mat3 R = mat3( viewMatrix );
	vec3 L = ( lightView - t ) * R;
	vec3 P = ( posView - t ) * R;
	// Step a few centimetres toward the light so a lit wall face is tested from its own side.
	P += normalize( L - P ) * 0.06;
	vec2 a = L.xz / uMazeCell;
	vec2 d = P.xz / uMazeCell - a;
	ivec2 cell = ivec2( floor( a ) );
	ivec2 goal = ivec2( floor( a + d ) );
	ivec2 stp = ivec2( d.x > 0.0 ? 1 : -1, d.y > 0.0 ? 1 : -1 );
	vec2 inv = 1.0 / max( abs( d ), vec2( 1e-6 ) );
	vec2 fa = a - floor( a );
	vec2 tMax = vec2( d.x > 0.0 ? 1.0 - fa.x : fa.x, d.y > 0.0 ? 1.0 - fa.y : fa.y ) * inv;
	float rise = P.y - L.y, y0 = L.y, lit = 1.0;
	for ( int k = 0; k < 24; k ++ ) {
		bool last = cell == goal;
		float s = last ? 1.0 : min( tMax.x, tMax.y ), y1 = L.y + rise * min( s, 1.0 );
		float deck = mazeTexel( cell, 2 ).z;
		if ( ( y0 - deck ) * ( y1 - deck ) < 0.0 ) return 0.0;
		if ( last || s >= 1.0 ) return lit;
		float gap;
		if ( tMax.x < tMax.y ) {
			ivec2 c = ivec2( stp.x > 0 ? cell.x + 1 : cell.x, cell.y );
			float u = ( a.y + d.y * s - float( cell.y ) ) * uMazeCell;
			gap = mazeGap( mazeTexel( c, 0 ), mazeTexel( c, 2 ).x, y1, u );
			cell.x += stp.x; tMax.x += inv.x;
		} else {
			ivec2 c = ivec2( cell.x, stp.y > 0 ? cell.y + 1 : cell.y );
			float u = ( a.x + d.x * s - float( cell.x ) ) * uMazeCell;
			gap = mazeGap( mazeTexel( c, 1 ), mazeTexel( c, 2 ).y, y1, u );
			cell.y += stp.y; tMax.y += inv.y;
		}
		float soft = 0.004 + 0.13 * ( 1.0 - s );
		lit *= smoothstep( - soft, soft, gap );
		if ( lit <= 0.0 ) return 0.0;
		y0 = y1;
	}
	return lit;
}
`;

/** The light that has bounced round the room to this point. */
const bounce = (n) => /* glsl */ `
uniform highp sampler2D uMazeGlow;
uniform float uMazeBounce;
uniform vec3 uMazeHemi;
vec3 mazeGlowAt( ivec2 c ) {
	ivec2 q = c % ${n};
	q += ivec2( q.x < 0 ? ${n} : 0, q.y < 0 ? ${n} : 0 );
	return texelFetch( uMazeGlow, q, 0 ).rgb;
}
vec3 mazeBounced( vec3 posView, vec3 normalView ) {
	mat3 R = mat3( viewMatrix );
	vec3 N = normalView * R;
	vec3 P = ( posView - viewMatrix[ 3 ].xyz ) * R + N * 0.12;
	// The four nearest cells, each counted only as far as this point can see it through the opening between them.
	vec2 g = P.xz / uMazeCell, f = g - floor( g );
	ivec2 a = ivec2( floor( g ) ), s = ivec2( f.x < 0.5 ? -1 : 1, f.y < 0.5 ? -1 : 1 );
	vec2 w = abs( f - 0.5 ), u = f * uMazeCell;
	ivec2 bx = a + ivec2( s.x, 0 ), bz = a + ivec2( 0, s.y ), d = a + s;
	ivec2 ex = ivec2( max( a.x, bx.x ), a.y ), ez = ivec2( a.x, max( a.y, bz.y ) );
	float ox = smoothstep( -0.35, 0.35, mazeGap( mazeTexel( ex, 0 ), 1000.0, P.y, u.y ) );
	float oz = smoothstep( -0.35, 0.35, mazeGap( mazeTexel( ez, 1 ), 1000.0, P.y, u.x ) );
	float oxz = smoothstep( -0.35, 0.35, mazeGap( mazeTexel( ivec2( bx.x, ez.y ), 1 ), 1000.0, P.y, s.x < 0 ? uMazeCell - 0.3 : 0.3 ) );
	float ozx = smoothstep( -0.35, 0.35, mazeGap( mazeTexel( ivec2( ex.x, bz.y ), 0 ), 1000.0, P.y, s.y < 0 ? uMazeCell - 0.3 : 0.3 ) );
	vec3 A = mazeGlowAt( a ), X = mix( A, mazeGlowAt( bx ), ox ), Z = mix( A, mazeGlowAt( bz ), oz );
	float dx = ox * oxz, dz = oz * ozx;
	vec3 D = mix( dx > dz ? X : Z, mazeGlowAt( d ), max( dx, dz ) );
	vec3 c = mix( mix( A, X, w.x ), mix( Z, D, w.x ), w.y );
	// It comes more from where it is brighter, and from above.
	float here = dot( c, vec3( 0.333 ) ) + 0.004;
	vec2 slope = vec2( dot( X - A, vec3( 0.333 ) ) * float( s.x ), dot( Z - A, vec3( 0.333 ) ) * float( s.y ) ) / here;
	float side = clamp( dot( N.xz, slope ) * 0.55, -0.4, 0.4 );
	float upright = 1.0 - abs( N.y );
	return c * uMazeBounce * ( 0.68 + 0.16 * N.y + upright * ( 0.72 + side ) );
}
`;

const POINT_LINE = "light.color *= getDistanceAttenuation( lightDistance, pointLight.distance, pointLight.decay );";
const SPOT_LINE = "light.color *= getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay );";

const linear = (v) => (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
/** What the shader and `relax` need to know of one chunk, as plain arrays (maze-worker.js makes them off the game's thread). */
export function mazeLightData(world, cx, cz) {
  const { N, CELL } = world, c = world.chunk(cx, cz), NN = N * N;
  const occ = new Float32Array(NN * 12), source = new Float32Array(NN * 3), west = new Float32Array(NN), north = new Float32Array(NN), held = new Float32Array(NN);
  const share = (lo, hi, from, to, floor, ceil) => { const h = Math.min(hi, ceil) - Math.max(lo, floor); return h <= 0 ? 0 : Math.min(1, h / 2.6) * Math.min(1, (from < 0 ? CELL : to - from) / CELL); };
  for (let i = 0; i < NN; i++) {
    const o = i * 12, floor = c.level[i] * .3, ceil = c.ceil[i], over = (top) => (top < ceil ? Math.min(1, (ceil - top) / 2.6) : 0);
    world.lightCell(cx * N + i % N, cz * N + ((i / N) | 0), occ, o);
    west[i] = Math.max(share(occ[o], occ[o + 1], occ[o + 2], occ[o + 3], floor, ceil), over(occ[o + 8]));
    north[i] = Math.max(share(occ[o + 4], occ[o + 5], occ[o + 6], occ[o + 7], floor, ceil), over(occ[o + 9]));
    held[i] = Math.min(1.25, Math.max(.4, 3.4 / Math.max(1, ceil - floor)));
  }
  const give = (i, r, g, b, k) => { k *= held[i]; source[i * 3] += r * k; source[i * 3 + 1] += g * k; source[i * 3 + 2] += b * k; };
  for (const l of c.lamps) {
    const hex = l.hue && l.kind !== "glow" ? l.hue : l.kind === "glow" ? l.tint : l.kind === "wall" ? 0xead8bf : l.kind === "street" ? 0xffd29a : l.warm ? 0xffdcae : 0xdbe9ff;
    give(l.i, linear((hex >> 16) / 255), linear((hex >> 8 & 255) / 255), linear((hex & 255) / 255), LAMP[l.kind] * (l.flick ? .5 : 1));
  }
  // Rooms whose walls or sky give light of their own.
  for (const room of c.rooms) if (room.light) { const [hex, k] = room.light; for (const i of room.cells) for (let q = 0; q < 3; q++) source[i * 3 + q] += linear((hex >> 16 - q * 8 & 255) / 255) * k; }
  for (const p of c.props) {
    const g = GLOW[p.kind]; if (!g) continue;
    const x = Math.floor((p.x - c.ox) / CELL), z = Math.floor((p.z - c.oz) / CELL);
    if (x >= 0 && z >= 0 && x < N && z < N) give(z * N + x, g[0], g[1], g[2], g[3]);
  }
  return { occ, source, west, north };
}

export function createMazeLightOcclusion(THREE, world) {
  const { N, CELL } = world, WIDE = SLOTS * N;
  const data = new Float32Array(WIDE * WIDE * 12);
  const texture = new THREE.DataTexture(data, WIDE * 3, WIDE, THREE.RGBAFormat, THREE.FloatType);
  texture.magFilter = texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  const glow = new Float32Array(WIDE * WIDE * 4);
  const glowMap = new THREE.DataTexture(glow, WIDE, WIDE, THREE.RGBAFormat, THREE.FloatType);
  glowMap.magFilter = glowMap.minFilter = THREE.NearestFilter; glowMap.generateMipmaps = false;
  const uniforms = {
    uMazeOcc: { value: texture }, uMazeOn: { value: 0 }, uMazeCell: { value: CELL },
    uMazeGlow: { value: glowMap }, uMazeBounce: { value: 4.6 }, uMazeHemi: { value: new THREE.Vector3(1, 1, 1) },
  };
  const mod = (v, n) => ((v % n) + n) % n;

  const base = THREE.ShaderChunk.lights_pars_begin;
  const ok = base.includes(POINT_LINE) && base.includes(SPOT_LINE);
  if (!ok) console.error("[maze-light] three's lights_pars_begin has changed; maze walls will not block light");
  const chunk = ok ? pars(WIDE) + bounce(WIDE) + base
    .replace(POINT_LINE, POINT_LINE + "\n\t\tif ( light.color != vec3( 0.0 ) ) light.color *= mazeLightVis( pointLight.position, geometryPosition );")
    .replace(SPOT_LINE, SPOT_LINE + "\n\t\t\tif ( light.color != vec3( 0.0 ) ) light.color *= mazeLightVis( spotLight.position, geometryPosition );") : null;

  const patched = new WeakSet();
  function patch(m) {
    if (!chunk || !m || patched.has(m)) return;
    if (!(m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial)) return;
    patched.add(m);
    const compile = m.onBeforeCompile, key = m.customProgramCacheKey();
    m.onBeforeCompile = function (shader, renderer) {
      if (compile) compile.call(this, shader, renderer);
      if (!shader.fragmentShader.includes("#include <lights_pars_begin>")) return;
      Object.assign(shader.uniforms, uniforms);
      shader.fragmentShader = shader.fragmentShader.replace("#include <lights_pars_begin>", chunk).replace("#include <lights_fragment_maps>", `
#if defined( RE_IndirectDiffuse )
	if ( uMazeOn > 0.5 ) irradiance = irradiance * uMazeHemi + mazeBounced( geometryPosition, geometryNormal );
#endif
#include <lights_fragment_maps>`);
    };
    m.customProgramCacheKey = () => key + "/maze-light-3";
    m.needsUpdate = true;
  }

  const CELLS = WIDE * WIDE, source = new Float32Array(CELLS * 3), openW = new Float32Array(CELLS), openN = new Float32Array(CELLS), owner = new Array(SLOTS * SLOTS).fill("");
  let passes = 0;
  /** Write chunk (cx, cz) into its slot, from `mazeLightData` (made here if it is not given; its neighbours must exist). */
  function fill(cx, cz, d = mazeLightData(world, cx, cz)) {
    const sx = mod(cx, SLOTS) * N, sz = mod(cz, SLOTS) * N;
    for (let z = 0; z < N; z++) {
      const o = (sz + z) * WIDE + sx, i = z * N;
      data.set(d.occ.subarray(i * 12, (i + N) * 12), o * 12);
      source.set(d.source.subarray(i * 3, (i + N) * 3), o * 3);
      openW.set(d.west.subarray(i, i + N), o); openN.set(d.north.subarray(i, i + N), o);
    }
    owner[mod(cz, SLOTS) * SLOTS + mod(cx, SLOTS)] = cx + "," + cz;
    texture.needsUpdate = true; passes = 60;
  }

  // ── Bounced light ────────────────────────────────────────────────────────────────────
  const LOSS = .06, WALL = .2;
  /** Is the slot before this one (west or north) really its neighbour, or left from somewhere five chunks away? */
  const joined = (sx, sz, west) => { const o = owner[sz * SLOTS + sx]; if (!o) return false; const [cx, cz] = o.split(",").map(Number); return owner[mod(west ? sz : sz - 1, SLOTS) * SLOTS + mod(west ? sx - 1 : sx, SLOTS)] === (west ? (cx - 1) + "," + cz : cx + "," + (cz - 1)); };
  /** One pass of the light spreading. */
  function relax() {
    if (passes <= 0) return;
    passes--;
    const west = [], north = [];
    for (let z = 0; z < SLOTS; z++) for (let x = 0; x < SLOTS; x++) { west.push(joined(x, z, true)); north.push(joined(x, z, false)); }
    const through = (o, x, z, w) => (w ? (x % N || west[((z / N) | 0) * SLOTS + ((x / N) | 0)] ? openW[o] : 0) : (z % N || north[((z / N) | 0) * SLOTS + ((x / N) | 0)] ? openN[o] : 0));
    for (let z = 0; z < WIDE; z++) for (let x = 0; x < WIDE; x++) {
      const o = z * WIDE + x, xw = x ? o - 1 : o + WIDE - 1, xe = x < WIDE - 1 ? o + 1 : o - WIDE + 1, zn = z ? o - WIDE : o + CELLS - WIDE, zs = z < WIDE - 1 ? o + WIDE : o - CELLS + WIDE;
      const w = through(o, x, z, true), e = through(xe, (x + 1) % WIDE, z, true), n = through(o, x, z, false), s = through(zs, x, (z + 1) % WIDE, false);
      const all = w + e + n + s, k = 1 / (LOSS + all + (4 - all) * WALL);
      for (let q = 0; q < 3; q++) glow[o * 4 + q] = (source[o * 3 + q] + w * glow[xw * 4 + q] + e * glow[xe * 4 + q] + n * glow[zn * 4 + q] + s * glow[zs * 4 + q]) * k;
    }
    glowMap.needsUpdate = true;
  }
  /** Bounced light at a point, as the shader has it (one cell, no blending). */
  function glowAt(x, z, out) {
    const o = (mod(Math.floor(z / CELL), WIDE) * WIDE + mod(Math.floor(x / CELL), WIDE)) * 4, k = uniforms.uMazeBounce.value;
    return out.setRGB(glow[o] * k, glow[o + 1] * k, glow[o + 2] * k);
  }
  /** No openings anywhere. */
  function clear() {
    glow.fill(0); source.fill(0); openW.fill(0); openN.fill(0); owner.fill(""); passes = 0; glowMap.needsUpdate = true;
    for (let k = 0; k < data.length; k += 12) { for (let q = 0; q < 12; q++) data[k + q] = 0; data[k] = data[k + 4] = 1; data[k + 8] = data[k + 9] = data[k + 10] = 1000; }
    texture.needsUpdate = true;
  }
  clear();

  let enabled = true;
  return {
    patch, fill, clear, relax, glowAt,
    /** Patch every lit material under `root`. */
    patchTree(root) { root.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) patch(m); }); },
    on() { uniforms.uMazeOn.value = enabled ? 1 : 0; },
    off() { uniforms.uMazeOn.value = 0; },
    /** Debug: compare with the wall test off (`__zn.mazeLight(false)`). */
    setEnabled(on) { enabled = !!on; uniforms.uMazeOn.value = enabled ? 1 : 0; },
    uniforms,
  };
}
