/**
 * Draws the Zombie Arena maze (maze-world.js says what is where). A chunk becomes a handful of meshes, whatever is in
 * it: walls, floors, ceilings, furniture, lit faces and water, each one geometry on a material shared by every chunk.
 *
 * The shell is cut so that no two faces lie in one plane: a wall, a step or a soffit is a 0.42 m thick piece on the
 * line between two cells, and each of its faces is drawn only where nothing else covers it.
 */
import { createMazePrints } from "./maze-prints.js?v=20261224-concrete-v1";
import { propParts, mouthsOf } from "./maze-props.js?v=20261224-concrete-v1";
import { formFaces, landAt, roofAt } from "./maze-forms.js?v=20261224-concrete-v1";
import { createSkinMaterial, skinBytes, spread, SKIN, LOOKS } from "./maze-skins.js?v=20261224-concrete-v1";
import { waterSurface, waterMaterial, WATER_TILE, WATER_DRIFT } from "./gauntlet-art.js?v=20261223-water-v1";
import { patchSurface, detailBox } from "./world-detail.js?v=20261223-maze-perf-v1";

/** Brightness of a failing lamp at time t (seconds): mostly on, now and then a run of stutters. The shader has the same. */
export function mazeFlicker(t, phase) {
  const a = Math.sin(t * 1.7 + phase * 3.1) + Math.sin(t * 2.9 + phase * 1.3) + Math.sin(t * .53 + phase);
  return a > 1.05 ? (Math.sin(t * 41 + phase * 7) * Math.sin(t * 23 + phase) > 0 ? 1 : .12) : 1;
}

/** Growing buffers for one mesh. */
class Geo {
  constructor(quads = 512, kind = "") { const colour = !!kind; this.kind = kind; this.n = 0; this.m = 0; this.room(quads * 4, quads * 6); this.col = colour ? new Float32Array(quads * 12) : null; this.live = colour ? new Float32Array(quads * 4) : null; }
  room(v, i) { this.pos = new Float32Array(v * 3); this.nor = new Float32Array(v * 3); this.uv = new Float32Array(v * 2); this.idx = new Uint32Array(i); }
  grow(v, i) {
    const more = (a, need) => { if (!a || a.length >= need) return a; const b = new a.constructor(Math.max(need, a.length * 2)); b.set(a); return b; };
    const nv = this.n + v; this.pos = more(this.pos, nv * 3); this.nor = more(this.nor, nv * 3); this.uv = more(this.uv, nv * 2); this.col = more(this.col, nv * 3); this.live = more(this.live, nv); this.idx = more(this.idx, this.m + i);
  }
  /** Four corners, counter-clockwise seen from the side the normal points to. `uvs` = [u, v] per corner. */
  quad(a, b, c, d, nx, ny, nz, uvs) {
    this.grow(4, 6);
    const { n, pos, nor, uv, idx } = this; let k = n * 3, q = n * 2;
    for (const p of [a, b, c, d]) { pos[k] = p[0]; pos[k + 1] = p[1]; pos[k + 2] = p[2]; nor[k] = nx; nor[k + 1] = ny; nor[k + 2] = nz; k += 3; }
    for (let j = 0; j < 8; j++) uv[q + j] = uvs[j];
    idx.set([n, n + 1, n + 2, n, n + 2, n + 3], this.m);
    this.n += 4; this.m += 6;
  }
  /** Four corners with a normal each. */
  face(pts, nor, uvs) {
    this.quad(pts[0], pts[1], pts[2], pts[3], 0, 0, 0, uvs);
    const k = (this.n - 4) * 3; for (let j = 0; j < 4; j++) { this.nor[k + j * 3] = nor[j][0]; this.nor[k + j * 3 + 1] = nor[j][1]; this.nor[k + j * 3 + 2] = nor[j][2]; }
  }
  /** The finished arrays: { attrs: [[name, array, size, normalised]], index, sphere, box }. They can go between threads. */
  pack() {
    if (!this.m) return null;
    this.finishing?.();
    const attrs = [], n = this.n, attr = (name, a, s, norm = false) => attrs.push([name, a, s, norm]);
    attr("position", this.pos.slice(0, n * 3), 3);
    const nor = new Int8Array(n * 4); for (let k = 0; k < n; k++) for (let q = 0; q < 3; q++) nor[k * 4 + q] = Math.round(this.nor[k * 3 + q] * 127);
    attr("normal", nor, 4, true);
    if (this.kind === "prop" || this.kind === "alive") {   // 28 bytes a corner instead of 48: there are a great many of them
      const uv = new Uint16Array(n * 2), col = new Uint16Array(n * 4);
      for (let k = 0; k < n * 2; k++) uv[k] = Math.round(this.uv[k] * 65535);
      for (let k = 0; k < n; k++) { for (let q = 0; q < 3; q++) col[k * 4 + q] = Math.min(65535, Math.round(this.col[k * 3 + q] * 65535)); col[k * 4 + 3] = 65535; }
      attr("uv", uv, 2, true); attr("color", col, 4, true);
    } else attr(this.kind === "skin" ? "metres" : "uv", this.uv.slice(0, n * 2), 2);
    if (this.kind === "skin") { attr("toneA", this.ink.slice(0, n * 4), 4, true); attr("toneB", this.ink2.slice(0, n * 4), 4, true); attr("tone", this.ink3.slice(0, n * 4), 4); }
    if (this.kind === "alive") { attr("pivot", this.pivot.slice(0, n * 4), 4); attr("motion", this.motion.slice(0, n * 4), 4); attr("live", this.live.slice(0, n), 1); }
    if (this.kind === "glow") { attr("color", this.col.slice(0, n * 3), 3); attr("live", this.live.slice(0, n), 1); }
    if (this.kind === "water") attr("live", this.live.slice(0, n), 1);   // how deep it is there
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity], { pos } = this;
    for (let k = 0; k < n * 3; k++) { const q = k % 3, v = pos[k]; if (v < lo[q]) lo[q] = v; if (v > hi[q]) hi[q] = v; }
    const mid = lo.map((v, q) => (v + hi[q]) / 2); let r = 0;
    for (let k = 0; k < n * 3; k += 3) r = Math.max(r, (pos[k] - mid[0]) ** 2 + (pos[k + 1] - mid[1]) ** 2 + (pos[k + 2] - mid[2]) ** 2);
    return { attrs, index: n < 65536 ? new Uint16Array(this.idx.subarray(0, this.m)) : this.idx.slice(0, this.m), sphere: [...mid, Math.sqrt(r) + (this.kind === "alive" ? 3 : 0)], box: [...lo, ...hi] };
  }
}
const wider = (a, need) => { if (a.length >= need) return a; const b = new a.constructor(Math.max(need, a.length * 2)); b.set(a); return b; };
/** Faces in a look of their own (maze-skins.js): the colours and the kind of surface go with each corner. */
class SkinGeo extends Geo {
  constructor(quads) { super(quads, ""); this.kind = "skin"; this.ink = new Uint8Array(quads * 16); this.ink2 = new Uint8Array(quads * 16); this.ink3 = new Uint8Array(quads * 16); this.part = null; this.up = 0; this.shade = 255; }
  quad(...a) {
    super.quad(...a);
    const n = this.n, p = skinBytes(this.part); this.ink = wider(this.ink, n * 4); this.ink2 = wider(this.ink2, n * 4); this.ink3 = wider(this.ink3, n * 4);
    for (let k = (n - 4) * 4; k < n * 4; k += 4) { this.ink.set(p.a, k); this.ink2.set(p.b, k); this.ink3[k] = p.tone[0]; this.ink3[k + 1] = p.tone[1]; this.ink3[k + 2] = this.shade; this.ink3[k + 3] = this.up ? 128 : 0; }
    // How far the rot has come goes with each corner, so it runs on from square to square and round every edge.
    if (this.rot) for (let j = 0; j < 4; j++) this.ink3[(n - 4 + j) * 4 + 3] += Math.round(127 * spread(this.rot, a[j][0], a[j][2]));
  }
}
/** Pieces that move by themselves: each corner knows what it moves about. */
class AliveGeo extends Geo {
  constructor(quads) { super(quads, "alive"); this.pivot = new Float32Array(quads * 16); this.motion = new Float32Array(quads * 16); }
  grow(v, i) { super.grow(v, i); const n = (this.n + v) * 4; if (this.pivot) { this.pivot = wider(this.pivot, n); this.motion = wider(this.motion, n); } }
}
/** A geometry from `Geo.pack()`. */
export function mazeGeometry(THREE, p) {
  if (!p) return null;
  const g = new THREE.BufferGeometry();
  for (const [name, a, s, norm] of p.attrs) g.setAttribute(name, new THREE.BufferAttribute(a, s, norm));
  g.setIndex(new THREE.BufferAttribute(p.index, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(p.sphere[0], p.sphere[1], p.sphere[2]), p.sphere[3]);
  g.boundingBox = new THREE.Box3(new THREE.Vector3(...p.box.slice(0, 3)), new THREE.Vector3(...p.box.slice(3)));
  return g;
}

/** `rects`: where the pictures lie on the printed sheet, for a thread that has no canvas to draw them on. */
/** The surfaces a tunnel's passage is dressed in: one of these by its seed (the same at both ends). */
const TUNNEL_LOOKS = ["cellar", "sauna", "whitebrick", "greenbath", "pinkbath", "hotel", "school", "hospital", "drawers", "mint", "bluepool", "poolrooms", "grand", "museum", "seventies", "candy", "eyes", "copper", "box", "library"];
const tunnelLook = (t) => LOOKS[TUNNEL_LOOKS[t.seed % TUNNEL_LOOKS.length]] || null;

export function createMazeBuilder(THREE, world, { wallMeters = 10, anisotropy = () => 4, rects = null, power = null } = {}) {
  const { CELL, N, CHUNK } = world, HW = .21, U = .3, DECK = .28, E = .001;
  let prints = rects && { rect: (name) => rects[name] || rects.white }, mats = null;
  const time = { value: 0 }, RIPPLES = 10, ripples = { value: Array.from({ length: RIPPLES }, () => new THREE.Vector4(0, 0, -99, 0)) };
  let ripple = 0, drift = null;
  // In a dark room a lit part is only its own colour in the dark; TV static and candles stay.
  const OFF = .045, SHOWS = new Set(["tv", "tvs", "screen", "ember"]);
  const LIVE = /* glsl */ `
float mazeFlicker( float t, float p ) {
	float a = sin( t * 1.7 + p * 3.1 ) + sin( t * 2.9 + p * 1.3 ) + sin( t * 0.53 + p );
	return a > 1.05 ? ( sin( t * 41.0 + p * 7.0 ) * sin( t * 23.0 + p ) > 0.0 ? 1.0 : 0.12 ) : 1.0;
}
float mazeHash( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }`;

  const mirror = { tEcho: { value: null }, uEchoVP: { value: new THREE.Matrix4() }, uEchoOn: { value: 0 } };
  function materials() {
    if (mats) return mats;
    prints = createMazePrints(THREE, anisotropy());
    // Furniture stands among very dark concrete: its paint is knocked down to the same range.
    const prop = new THREE.MeshStandardMaterial({ map: prints.texture, vertexColors: true, color: 0xb9b9b9, roughness: .74, metalness: .04 });
    patchSurface(prop);
    const glow = new THREE.MeshBasicMaterial({ map: prints.texture, vertexColors: true });
    glow.onBeforeCompile = (s) => {
      s.uniforms.uMazeTime = time; s.uniforms.uMazePower = power;
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float live;\nvarying float vLive;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvLive = live;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uMazeTime;\nuniform highp sampler2D uMazePower;\nvarying float vLive;" + LIVE)
        .replace("#include <map_fragment>", `#include <map_fragment>
	if ( vLive < -0.5 ) diffuseColor.rgb *= 0.045 + 0.955 * texelFetch( uMazePower, ivec2( int( 0.5 - vLive ), 0 ), 0 ).r;   // on an unstable circuit
	else if ( vLive > 1.5 ) diffuseColor.rgb *= mazeFlicker( uMazeTime, vLive - 1.0 );
	else if ( vLive > 0.5 ) {
		vec2 cell = floor( vMapUv * vec2( 1536.0, 1216.0 ) * 1.6 );
		float frame = floor( uMazeTime * 24.0 );
		float snow = mazeHash( cell + vec2( frame * 7.13, frame * 3.71 ) );
		float bar = smoothstep( 0.0, 0.05, abs( fract( vMapUv.y * 22.0 + uMazeTime * 0.21 ) - 0.5 ) );
		diffuseColor.rgb *= ( 0.12 + 0.88 * snow * snow ) * ( 0.6 + 0.4 * bar );
	}`);
    };
    glow.customProgramCacheKey = () => "maze-glow-2";
    // The pools have the waves of the Gauntlet (gauntlet-art.js), with rings from feet and bullets on top. Under a roof there
    // is no sky for them to mirror, and as an opaque dark sheet they passed for polished floor. So here the surface shows
    // the room in it (last frame's picture, `useEcho`), lets the bottom through where it is shallow, takes on colour with
    // depth, and throws the lamps' light about on the bottom.
    const sheet = waterSurface(THREE), waterMap = sheet.map.clone(), waterNormals = sheet.normalMap.clone();
    waterMap.needsUpdate = waterNormals.needsUpdate = true;
    drift = (now) => { for (const t of [waterMap, waterNormals]) t.offset.set((now * WATER_DRIFT[0]) % 1, (now * WATER_DRIFT[1]) % 1); };
    const water = waterMaterial(THREE, waterMap, waterNormals); water.roughness = .11; water.clearcoatRoughness = .06;   // lamps close by glint, they do not spread
    water.onBeforeCompile = (s) => {
      s.uniforms.uMazeTime = time; s.uniforms.uRipples = ripples; Object.assign(s.uniforms, mirror);
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float live;\nvarying vec2 vWet;\nvarying vec3 vSea;\nvarying float vDeep;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvSea = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz; vWet = vSea.xz; vDeep = live;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nuniform float uMazeTime;\nuniform vec4 uRipples[ ${RIPPLES} ];\nvarying vec2 vWet;
varying vec3 vSea;
varying float vDeep;
uniform sampler2D tEcho;
uniform mat4 uEchoVP;
uniform float uEchoOn;
// Light gathered into moving lines on the bottom.
float mazeCaustic( vec2 p, float t ) {
	vec2 q = mod( p * 6.2832, 6.2832 ) - 250.0, i = q; float c = 1.0;
	for ( int n = 0; n < 4; n ++ ) { float s = t * ( 1.0 - 3.5 / float( n + 1 ) ); i = q + vec2( cos( s - i.x ) + sin( s + i.y ), sin( s - i.y ) + cos( s + i.x ) ); c += 1.0 / length( vec2( q.x / ( sin( i.x + s ) / 0.005 ), q.y / ( cos( i.y + s ) / 0.005 ) ) ); }
	return pow( abs( 1.17 - pow( c / 4.0, 1.4 ) ), 8.0 );
}`)
        .replace("#include <opaque_fragment>", `#include <opaque_fragment>
	{
		vec3 seen = normalize( cameraPosition - vSea ), up = normalize( ( vec4( normal, 0.0 ) * viewMatrix ).xyz );
		float nv = clamp( abs( dot( up, seen ) ), 0.0, 1.0 ), F = 0.02 + 0.98 * pow( 1.0 - nv, 5.0 ), away = length( cameraPosition - vSea );
		vec3 lit = ( reflectedLight.directDiffuse + reflectedLight.indirectDiffuse ) / max( diffuseColor.rgb * ( 1.0 - metalnessFactor ), vec3( 0.004 ) );   // what a white thing here would look like
		float path = gl_FrontFacing ? vDeep / max( sqrt( 1.0 - ( 1.0 - nv * nv ) / 1.77 ), 0.35 ) : 0.0, T = exp( - 0.24 - path * 0.5 );
		vec3 body = lit * mix( vec3( 0.045, 0.26, 0.29 ), vec3( 0.010, 0.080, 0.105 ), smoothstep( 0.1, 2.2, vDeep ) );
		vec3 plainly = lit * vec3( 0.20, 0.25, 0.27 ), shown = plainly;
		if ( uEchoOn > 0.5 ) {
			vec3 to = reflect( - seen, up ), sum = vec3( 0.0 ); float n = 0.0;
			for ( int k = 0; k < 3; k ++ ) {
				vec4 c = uEchoVP * vec4( vSea + to * max( 2.0, away ) * ( 0.45 + 0.5 * float( k ) ), 1.0 ); if ( c.w <= 0.05 ) continue;
				vec2 e = c.xy / c.w * 0.5 + 0.5, m = smoothstep( vec2( 0.0 ), vec2( 0.08 ), e ) * smoothstep( vec2( 1.0 ), vec2( 0.92 ), e );
				sum += mix( plainly, min( texture2D( tEcho, clamp( e, vec2( 0.002 ), vec2( 0.998 ) ) ).rgb, vec3( 6.0 ) ), m.x * m.y ); n += 1.0;
			}
			if ( n > 0.0 ) shown = sum / n;
		}
		vec2 bed = vSea.xz - seen.xz / max( seen.y, 0.25 ) * vDeep * 0.7;
		float near = 1.0 - smoothstep( 9.0, 24.0, away ), web = near > 0.0 && gl_FrontFacing ? mazeCaustic( bed * 0.72, uMazeTime * 0.6 ) * near * smoothstep( 0.02, 0.2, vDeep ) * exp( - vDeep * 0.45 ) : 0.0;
		float a = clamp( 1.0 - T * ( 1.0 - F ), 0.06, 1.0 );
		vec3 shine = totalSpecular + clearcoatSpecularDirect * material.clearcoat;
		gl_FragColor = vec4( ( ( body * ( 1.0 - T ) + lit * vec3( 0.16, 0.24, 0.23 ) * min( web, 1.6 ) ) * ( 1.0 - F ) + shown * F + shine ) / a, a );
	}`)
        .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
	{
		vec2 g = vec2( 0.0 );
		// Rings from feet and bullets: a packet of ripples that runs outward and dies away.
		for ( int i = 0; i < ${RIPPLES}; i ++ ) {
			vec4 r = uRipples[ i ]; float age = uMazeTime - r.z;
			if ( age < 0.0 || age > 2.6 ) continue;
			vec2 o = vWet - r.xy; float l = length( o ) + 1e-4, x = l - age * 1.15;
			g += o / l * cos( x * 21.0 ) * exp( - x * x * 14.0 ) * exp( - age * 1.7 ) * r.w * 26.0;
		}
		normal = normalize( normal + ( viewMatrix * vec4( g.x * 0.011, 0.0, g.y * 0.011, 0.0 ) ).xyz );
	}`);
    };
    water.customProgramCacheKey = () => "maze-water-6";
    // Things that go on moving when nobody is there.
    const alive = new THREE.MeshStandardMaterial({ map: prints.texture, vertexColors: true, color: 0xb9b9b9, roughness: .74, metalness: .04 });
    alive.onBeforeCompile = (s) => {
      s.uniforms.uMazeTime = time;
      s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>
attribute vec4 pivot;
attribute vec4 motion;
attribute float live;
uniform float uMazeTime;
varying float vShine;
vec3 mazeTurn( vec3 v, vec3 k, float a ) { float c = cos( a ), s = sin( a ); return v * c + cross( k, v ) * s + k * dot( k, v ) * ( 1.0 - c ); }
vec3 mazeMove( vec3 v ) {
	float w = uMazeTime * motion.y + motion.z; vec3 f = vec3( sin( motion.w ), 0.0, cos( motion.w ) ), r = vec3( f.z, 0.0, - f.x );
	if ( pivot.w < 1.5 ) return mazeTurn( v, r, motion.x * sin( w ) );
	if ( pivot.w < 2.5 ) return mazeTurn( v, vec3( 0.0, 1.0, 0.0 ), w );
	if ( pivot.w < 3.5 ) return v;
	if ( pivot.w < 4.5 ) return mazeTurn( v, f, w );
	return mazeTurn( v, f, motion.x * sin( w ) );
}`).replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\nobjectNormal = mazeMove( objectNormal );")
        .replace("#include <begin_vertex>", "vec3 transformed = pivot.xyz + mazeMove( position - pivot.xyz ); vShine = live;\nif ( pivot.w > 2.5 && pivot.w < 3.5 ) transformed.y += motion.x * sin( uMazeTime * motion.y + motion.z );");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vShine;").replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += vColor.rgb * vShine;");
    };
    alive.customProgramCacheKey = () => "maze-alive-1";
    const skin = createSkinMaterial(THREE, time);
    for (const m of [prop, glow, water, alive]) { m.userData._cachedShared = true; m.userData.keepTexture = true; }
    return mats = { prop, glow, water, alive, skin };
  }

  // ── Shell ────────────────────────────────────────────────────────────────────────────

  function shell(c) {
    const wall = new Geo(4096), floor = new Geo(1024), ceil = new Geo(768), skin = new SkinGeo(1024), { ox, oz } = c, HERE = [0, 0, 1, 1], X = c.cx * N, Z = c.cz * N;
    skin.rot = c.rot || null;
    const lookOf = (h, j) => h.looks?.[j] || h.rooms[h.room[j]].look || null, baseOf = (h, j) => h.level[j] * U;
    /** Set the pen to one part of a look. */
    const ink = (part, up) => { skin.part = part; skin.up = up; return skin; };
    /** A face given by its corners and their normals, whichever way round they come. */
    const facing = (geo, pts, nor, uv) => {
      const [a, b, , d] = pts, q = pts[2], e = [q[0] - a[0], q[1] - a[1], q[2] - a[2]], f = [d[0] - b[0], d[1] - b[1], d[2] - b[2]], nx = e[1] * f[2] - e[2] * f[1], ny = e[2] * f[0] - e[0] * f[2], nz = e[0] * f[1] - e[1] * f[0];
      if (nx * nor[0][0] + ny * nor[0][1] + nz * nor[0][2] < 0) geo.face([d, q, b, a], [nor[3], nor[2], nor[1], nor[0]], [uv[6], uv[7], uv[4], uv[5], uv[2], uv[3], uv[0], uv[1]]); else geo.face(pts, nor, uv);
    };
    const wv = (y) => y / wallMeters + .275;
    /** An upright face: the plane x = p (axis 0) or z = p (axis 1), from a0 to a1 along it, looking along `dir`. */
    const upright = (axis, p, dir, a0, a1, y0, y1, y2 = y0, y3 = y1, look = null, base = 0) => {
      if (a1 - a0 < E || (y1 - y0 < E && y3 - y2 < E)) return;
      // Corners run left to right as seen from the front, so the texture runs on round a corner.
      const flip = axis ? dir < 0 : dir > 0, l = flip ? a1 : a0, r = flip ? a0 : a1, yl0 = flip ? y2 : y0, yl1 = flip ? y3 : y1, yr0 = flip ? y0 : y2, yr1 = flip ? y1 : y3;
      const P = (a, y) => (axis ? [a, y, p] : [p, y, a]), u = (a) => (flip ? -a : a) / wallMeters;
      if (look) { const m = (a) => (flip ? -a : a); ink(look.wall, 0).quad(P(l, yl0), P(r, yr0), P(r, yr1), P(l, yl1), axis ? 0 : dir, 0, axis ? dir : 0, [m(l), yl0 - base, m(r), yr0 - base, m(r), yr1 - base, m(l), yl1 - base]); return; }
      wall.quad(P(l, yl0), P(r, yr0), P(r, yr1), P(l, yl1), axis ? 0 : dir, 0, axis ? dir : 0, [u(l), wv(yl0), u(r), wv(yr0), u(r), wv(yr1), u(l), wv(yl1)]);
    };
    const slab = (geo, up, x0, z0, x1, z1, y, look = null) => {
      if (x1 - x0 < E || z1 - z0 < E) return;
      const a = [x0, y, z1], b = [x1, y, z1], d = [x1, y, z0], e = [x0, y, z0];
      if (look) { const g = ink(geo === wall ? look.wall : geo === floor ? look.floor : look.ceil, 1), [fx, fz, sx, sz] = geo === floor && look.from || HERE, U = (x) => (x - fx) * sx, V = (z) => (z - fz) * sz; if (up) g.quad(a, b, d, e, 0, 1, 0, [U(x0), V(z1), U(x1), V(z1), U(x1), V(z0), U(x0), V(z0)]); else g.quad(e, d, b, a, 0, -1, 0, [x0, z0, x1, z0, x1, z1, x0, z1]); return; }
      const uv = geo === wall ? (p) => [p[0] / wallMeters, p[2] / wallMeters] : up ? (p) => [(p[0] - ox) / CHUNK, 1 - (p[2] - oz) / CHUNK] : (p) => [(p[0] - ox) / CHUNK, (p[2] - oz) / CHUNK];
      if (up) geo.quad(a, b, d, e, 0, 1, 0, [...uv(a), ...uv(b), ...uv(d), ...uv(e)]);
      else geo.quad(e, d, b, a, 0, -1, 0, [...uv(e), ...uv(d), ...uv(b), ...uv(a)]);
    };
    /** Parts of `a` not covered by `b`: lists of [y0, y1]. */
    const minus = (a, b) => { let out = a.map((s) => s.slice()); for (const [p, q] of b) out = out.flatMap(([s, t]) => (q <= s + E || p >= t - E ? [[s, t]] : [[s, p], [q, t]].filter(([m, n]) => n - m > E))); return out; };

    /** A cell's ground or ceiling where it is not flat: a net fine enough for its curves, with lines where it breaks. */
    const net = (i, x0, z0, up, look, room) => {
      const { roof, land } = room, n = up ? (["hills", "dunes", "lumps"].includes(land.k) ? 7 : 5) : ["tent", "tilt", "slope", "pyramid", "saw"].includes(roof.k) ? 2 : 8, base = c.level[i] * U;
      const h = up ? (x, z) => base + landAt(land, x, z) : (x, z) => roofAt(roof, x, z), lines = (o, axis) => {
        const s = new Set(); for (let k = 0; k <= n; k++) s.add(+(k / n * CELL).toFixed(4));
        const more = (v) => { const q = +(v - o).toFixed(4); if (q > .03 && q < CELL - .03) s.add(q); };
        if (roof && !up) {
          more(axis ? (roof.z0 + roof.z1) / 2 : (roof.x0 + roof.x1) / 2);
          for (const g of roof.gates) { const along = g[3] ? 0 : 1; if (along === axis && Math.abs((axis ? g[0] : g[1]) - (axis ? x0 : z0) - CELL / 2) < CELL * 1.3) for (const e of [.1, .3, .5]) for (const k of [-1, 1]) more((axis ? g[1] : g[0]) + k * (g[2] + e)); else if (along !== axis) for (const e of [1.5, 2.05, 2.6]) for (const k of [-1, 1]) more((axis ? g[1] : g[0]) + k * e); }
          if (roof.k === "saw" && !!roof.ax === !!axis) { const p = CELL * 2, v0 = axis ? roof.z0 : roof.x0; for (let k = Math.floor((o - v0) / p); k <= Math.floor((o + CELL - v0) / p); k++) { more(v0 + p * (k + .92)); more(v0 + p * k); } }
          if (roof.k === "groin") { const p = CELL * roof.per, v0 = axis ? roof.z0 : roof.x0; for (let k = 0; k <= 2; k++) more(v0 + p * (Math.floor((o - v0) / p) + k / 2)); }
        }
        return [...s].sort((a, b) => a - b).filter((v, k, l) => !k || v - l[k - 1] > .02 || v === +CELL.toFixed(4)).map((v) => o + v);
      };
      const xs = lines(x0, 0), zs = lines(z0, 1), geo = look ? ink(up ? look.floor : look.ceil, 1) : up ? floor : ceil;
      for (let b = 0; b + 1 < zs.length; b++) for (let a = 0; a + 1 < xs.length; a++) {
        const mx = (xs[a] + xs[a + 1]) / 2, mz = (zs[b] + zs[b + 1]) / 2, P = [[xs[a], zs[b]], [xs[a], zs[b + 1]], [xs[a + 1], zs[b + 1]], [xs[a + 1], zs[b]]];
        const nor = P.map(([x, z]) => { const px = x + (mx - x) * .06, pz = z + (mz - z) * .06, e = .012, gx = (h(px + e, pz) - h(px - e, pz)) / (2 * e), gz = (h(px, pz + e) - h(px, pz - e)) / (2 * e), l = (up ? 1 : -1) / Math.hypot(gx, 1, gz); return [-gx * l, l, -gz * l]; });
        facing(geo, P.map(([x, z]) => [x, h(x, z), z]), nor, P.flatMap(([x, z]) => (look ? [x, z] : up ? [(x - ox) / CHUNK, 1 - (z - oz) / CHUNK] : [(x - ox) / CHUNK, (z - oz) / CHUNK])));
      }
    };

    // Floors, ceilings, stairs, decks.
    for (let i = 0; i < N * N; i++) {
      const x0 = ox + (i % N) * CELL, z0 = oz + ((i / N) | 0) * CELL, x1 = x0 + CELL, z1 = z0 + CELL, d = c.dir[i], f = c.level[i] * U, look = lookOf(c, i), room = c.rooms[c.room[i]];
      if (d < 0) { if (room.land && !c.pit[i]) net(i, x0, z0, true, look, room); else slab(floor, true, x0, z0, x1, z1, f, look); }
      else if (c.steps[i] === 1) {
        const top = f + c.rise[i] * U, H = (x, z) => { const u = d === 0 ? (x - x0) / CELL : d === 1 ? (x1 - x) / CELL : d === 2 ? (z - z0) / CELL : (z1 - z) / CELL; return f + (top - f) * u; }, P = [[x0, z0], [x0, z1], [x1, z1], [x1, z0]], l = Math.hypot(top - f, CELL), k = (top - f) / l, s = [[-k, 0], [k, 0], [0, -k], [0, k]][d], no = [s[0], CELL / l, s[1]];
        facing(look ? ink(look.floor, 1) : floor, P.map(([x, z]) => [x, H(x, z), z]), [no, no, no, no], P.flatMap(([x, z]) => (look ? [x, z] : [(x - ox) / CHUNK, 1 - (z - oz) / CHUNK])));
      } else {
        const n = c.steps[i], along = d < 2 ? 0 : 1, sign = d === 0 || d === 2 ? 1 : -1; let y = f;
        for (let k = 0; k < n; k++) {
          const h = world.tread(c, i, (k + .5) / n), a = k / n * CELL, b = (k + 1) / n * CELL;
          const p0 = sign > 0 ? a : CELL - b, p1 = sign > 0 ? b : CELL - a, front = (along ? z0 : x0) + (sign > 0 ? a : CELL - a);
          if (along) slab(floor, true, x0, z0 + p0, x1, z0 + p1, h, look); else slab(floor, true, x0 + p0, z0, x0 + p1, z1, h, look);
          upright(along, front, -sign, along ? x0 : z0, along ? x1 : z1, y, h, y, h, look, f);
          y = h;
        }
      }
      if (room.roof) net(i, x0, z0, false, look, room); else slab(ceil, false, x0, z0, x1, z1, c.ceil[i], look);
      if (c.deck[i] > -900) {
        const top = c.deck[i] * U, low = top - DECK;
        slab(floor, true, x0, z0, x1, z1, top, look); slab(ceil, false, x0, z0, x1, z1, low, look);
        for (let s = 0; s < 4; s++) {
          const j = c.next(i, s), e = c.edge(i, s);
          if (j < 0 || (e.wall && e.top > top) || c.deck[j] === c.deck[i]) continue;
          const other = world.sill(c, j, [1, 0, 3, 2][s]);
          if (Math.min(other[0], other[1]) > top - E) continue;
          upright(s < 2 ? 0 : 1, s === 0 ? x1 : s === 1 ? x0 : s === 2 ? z1 : z0, s === 0 || s === 2 ? 1 : -1, s < 2 ? z0 : x0, s < 2 ? z1 : x1, low, top, low, top, look, f);
        }
      }
    }

    // Under the decks: beams along the open sides and the posts they rest on (maze-world.js, `deckFrame`).
    for (const [x0, y0, z0, x1, y1, z1, i, post] of world.deckFrame(c)) {
      const look = lookOf(c, i), base = c.level[i] * U;
      upright(0, x0, -1, z0, z1, y0, y1, y0, y1, look, base); upright(0, x1, 1, z0, z1, y0, y1, y0, y1, look, base);
      upright(1, z0, -1, x0, x1, y0, y1, y0, y1, look, base); upright(1, z1, 1, x0, x1, y0, y1, y0, y1, look, base);
      if (!post) { slab(wall, true, x0, z0, x1, z1, y1, look); slab(wall, false, x0, z0, x1, z1, y0, look); }
    }
    // The walls of a tunnel's passage. Measured from its own corner, so both halves of it look exactly alike.
    // Both halves of a tunnel share its seed, so they are dressed the same whichever end is walked into.
    for (const room of c.rooms) if (room.tunnel) {
      const t = room.tunnel, x0 = ox + (t.x + 1) * CELL, z0 = oz + t.y * CELL, y = c.level[room.cells[2]] * U, { faces, high } = world.tunnelShape(t), look = tunnelLook(t);
      for (const [axis, at, dir, from, to] of faces) {
        const flip = axis ? dir < 0 : dir > 0, l = flip ? to : from, r = flip ? from : to, u = (a) => (flip ? -a : a) / wallMeters;
        const P = (a, h) => (axis ? [x0 + a, y + h, z0 + at] : [x0 + at, y + h, z0 + a]), v0 = .275, v1 = high / wallMeters + .275;
        if (look) {   // a surface of its own, in metres from the tunnel's corner
          const m = (a) => (flip ? -a : a);
          ink(look.wall, 0).quad(P(l, 0), P(r, 0), P(r, high), P(l, high), axis ? 0 : dir, 0, axis ? dir : 0, [m(l), 0, m(r), 0, m(r), high, m(l), high]);
        } else wall.quad(P(l, 0), P(r, 0), P(r, high), P(l, high), axis ? 0 : dir, 0, axis ? dir : 0, [u(l), v0, u(r), v0, u(r), v1, u(l), v1]);
      }
    }

    // The shapes that stand in the rooms.
    // Curved and slanted walls often lie flush along the flat walls behind them, and along each other: each stands a
    // few millimetres proud, by a different amount, so two faces are never in one plane (they would flash).
    for (const room of c.rooms) if (room.forms) formFaces(room.forms, (flush, nor, uv, q) => {
      const proud = .004 + (room.forms.indexOf(q) % 4) * .0015, pts = flush.map((p, k) => [p[0] + nor[k][0] * proud, p[1] + nor[k][1] * proud, p[2] + nor[k][2] * proud]);
      const part = q.c || room.look?.wall; if (part) ink(part, 0).face(pts, nor, uv); else wall.face(pts, nor, uv.map((v, k) => v / wallMeters + (k & 1 ? .275 + q.y0 / wallMeters || .275 : 0)));
    });

    // Black openings, high up where nobody gets to: the frame is furniture, what is inside is drawn into the wall (maze-skins.js, `hole`).
    for (const p of c.props) for (const m of mouthsOf(p)) {
      const yaw = p.yaw + m.yaw, k = p.scale || 1, s = Math.sin(yaw), q = Math.cos(yaw), ps = Math.sin(p.yaw), pq = Math.cos(p.yaw), hx = m.w / 2 * k, hy = m.h / 2 * k, mx = p.x + (m.x * pq + m.z * ps) * k, my = p.y + m.y * k, mz = p.z + (m.z * pq - m.x * ps) * k;
      const tag = Math.abs(Math.imul(Math.round(mx * 8), 7919) ^ Math.imul(Math.round(mz * 8 + my), 104729)) & 0xffffff, was = skin.rot; skin.rot = null; ink([SKIN.hole, m.c, tag, hy / 2.55, hx / 2.55, m.round ? 1 : 0], 0);
      const P = (x, y) => [mx + x * q, my + y, mz - x * s];
      if (!m.round) skin.quad(P(-hx, -hy), P(hx, -hy), P(hx, hy), P(-hx, hy), s, 0, q, [-hx, -hy, hx, -hy, hx, hy, -hx, hy]);
      else for (let n = 0; n < 14; n++) { const e = [0, 1, 2].map((j) => (n * 2 + j) / 28 * Math.PI * 2).map((t) => [Math.cos(t) * hx, Math.sin(t) * hy]); skin.quad(P(0, 0), P(...e[0]), P(...e[1]), P(...e[2]), s, 0, q, [0, 0, ...e[0], ...e[1], ...e[2]]); }
      skin.rot = was;
    }

    // Walls, risers and soffits on the west and north lines of every cell. The far lines belong to the next chunks.
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const gx = ox + x * CELL, gz = oz + y * CELL;
      for (const axis of [0, 1]) {
        const o = world.edgeOf(axis, X + x, Z + y), pieces = world.piecesOf(axis, X + x, Z + y), p = axis ? gz : gx, base = axis ? gx : gz;
        const face = axis ? 1 : 0, ca = o.g.ceil[o.i], cb = o.h.ceil[o.j], da = o.g.deck[o.i] * U, db = o.h.deck[o.j] * U;
        const sa = world.sill(o.g, o.i, o.side), sb = world.sill(o.h, o.j, o.side + 1);
        const lka = lookOf(o.g, o.i), lkb = lookOf(o.h, o.j), fla = baseOf(o.g, o.i), flb = baseOf(o.h, o.j), edgeLook = lkb || lka, edgeBase = lkb ? flb : fla;
        const at = (list, u) => list[0] + (list[1] - list[0]) * u / CELL;
        for (const q of pieces) {
          const u0 = Math.max(HW, q.u0), u1 = Math.min(CELL - HW, q.u1), a0 = base + u0, a1 = base + u1, m = (u0 + u1) / 2;
          const fa = q.fa ?? at(sa, m), fb = q.fb ?? at(sb, m);
          for (const [k, lo, hi, lk, fl] of [[-1, Math.max(q.y0, Math.min(fa, sa[0], sa[1])), Math.min(q.y1, ca), lka, fla], [1, Math.max(q.y0, Math.min(fb, sb[0], sb[1])), Math.min(q.y1, cb), lkb, flb]]) upright(face, p + k * HW, k, a0, a1, lo, hi, lo, hi, lk, fl);
          // Tops and undersides, half by half: the cell whose floor (or ceiling) is at that height has drawn its own.
          for (const [k, f, cl, dk, of] of [[-1, fa, ca, da, fb], [1, fb, cb, db, fa]]) {
            const s0 = k < 0 ? p - HW : p, s1 = k < 0 ? p : p + HW, lk = k < 0 ? lka : lkb, put = (geo, up, h) => (axis ? slab(geo, up, a0, s0, a1, s1, h, lk) : slab(geo, up, s0, a0, s1, a1, h, lk));
            if (q.y1 < cl - E && f < q.y1 - E && Math.abs(dk - q.y1) > E) put(Math.abs(of - q.y1) < E ? floor : wall, true, q.y1);
            if (q.y0 > f + E && q.y0 < cl - E) put(Math.abs(q.y0 - Math.min(ca, cb)) < E ? ceil : wall, false, q.y0);
          }
        }
        // Ends of pieces: the sides of doorways, the steps in a stair wall.
        const cuts = [...new Set(pieces.flatMap((q) => [q.u0, q.u1]).filter((u) => u > HW + E && u < CELL - HW - E).map((u) => +u.toFixed(5)))];
        for (const u of cuts) {
          const L = pieces.filter((q) => Math.abs(q.u1 - u) < 1e-4).map((q) => [q.y0, q.y1]), R = pieces.filter((q) => Math.abs(q.u0 - u) < 1e-4).map((q) => [q.y0, q.y1]);
          // Two millimetres into the opening: a stair's riser can end in the same plane.
          for (const [s, t] of minus(L, R)) upright(1 - face, base + u + .002, 1, p - HW, p + HW, s, t, s, t, edgeLook, edgeBase);
          for (const [s, t] of minus(R, L)) upright(1 - face, base + u - .002, -1, p - HW, p + HW, s, t, s, t, edgeLook, edgeBase);
        }
        // A doorway that has been walled up since (maze-world.js, `wallUp`): a panel of other stuff, just proud of the wall.
        const { fill } = o.e;
        if (fill?.part) for (const k of [-1, 1]) {
          const lk = { wall: fill.part }, fl = fill.lo, a0 = base + fill.u0 + .003, a1 = base + fill.u1 - .003, p0 = p + k * HW, p1 = p0 + k * .022;
          upright(face, p1, k, a0, a1, fill.lo, fill.hi, fill.lo, fill.hi, lk, fl);
          for (const [a, q] of [[a0, -1], [a1, 1]]) upright(1 - face, a, q, Math.min(p0, p1), Math.max(p0, p1), fill.lo, fill.hi, fill.lo, fill.hi, lk, fl);
          if (axis) slab(wall, true, a0, Math.min(p0, p1), a1, Math.max(p0, p1), fill.hi, lk); else slab(wall, true, Math.min(p0, p1), a0, Math.max(p0, p1), a1, fill.hi, lk);
        }
        const door = o.e.door;
        if (door && door.shape) shaped(door, face, p, base, [lka, lkb], [fla, flb]);
      }
      const half = c.columns[y * N + x];
      if (half) {
        const i = y * N + x, fl = c.level[i] * U, y0 = fl - (c.rooms[c.room[i]].land ? 3 : 0), y1 = c.ceil[i], lk = lookOf(c, i);
        for (const k of [-1, 1]) { upright(0, gx + k * half, k, gz - half, gz + half, y0, y1, y0, y1, lk, fl); upright(1, gz + k * half, k, gx - half, gx + half, y0, y1, y0, y1, lk, fl); }
      }
      // The post where walls meet.
      const { arms, all } = world.cornerSpans(X + x, Z + y);
      if (!all.length) continue;
      const four = [[0, 0], [-1, 0], [0, -1], [-1, -1]].map(([a, b]) => { const [h, j] = world.cellAt(X + x + a, Z + y + b); return { a, b, f: cornerFloor(h, j, a, b), c: h.ceil[j], d: h.deck[j] * U, l: lookOf(h, j), base: baseOf(h, j) }; });
      // Each side of the post looks into two cells, which need not look alike.
      for (const [q, axis, dir, one, two] of [[0, 0, 1, 2, 0], [1, 0, -1, 3, 1], [2, 1, 1, 1, 0], [3, 1, -1, 3, 2]]) {
        const p = (axis ? gz : gx) + dir * HW, m = axis ? gx : gz, A = four[one], B = four[two], same = A.l === B.l && (!A.l || A.base === B.base);
        for (const [s, t] of minus(all, arms[q])) if (same) upright(axis, p, dir, m - HW, m + HW, s, t, s, t, A.l, A.base); else { upright(axis, p, dir, m - HW, m, s, t, s, t, A.l, A.base); upright(axis, p, dir, m, m + HW, s, t, s, t, B.l, B.base); }
      }
      const highest = Math.max(...four.map((q) => q.f)), lowest = Math.min(...four.map((q) => q.c));
      for (const [s, t] of all) for (const q of four) {
        const x0 = q.a ? gx - HW : gx, z0 = q.b ? gz - HW : gz;
        // The post's top goes over a stair tread at the same height.
        if (t < q.c - E && q.f < t - E && Math.abs(q.d - t) > E) slab(Math.abs(t - highest) < E ? floor : wall, true, x0, z0, x0 + HW, z0 + HW, t + .003, q.l);
        if (s > q.f + E && s < q.c - E) slab(Math.abs(s - lowest) < E ? ceil : wall, false, x0, z0, x0 + HW, z0 + HW, s, q.l);
      }
    }
    return { wall, floor, ceil, skin };

    /** Height of a cell's floor at the corner the post stands on. */
    function cornerFloor(h, j, a, b) {
      const [s, t] = world.sill(h, j, b ? 2 : 3);
      return a ? t : s;
    }
    /** The filling of a doorway that is not a rectangle, and the inside of its curve. */
    function shaped(d, face, p, base, looks, floors) {
      for (const s of world.shapeColumns(d)) {
        const a0 = base + s.u0, a1 = base + s.u1;
        for (const k of [-1, 1]) {
          const lk = looks[k < 0 ? 0 : 1], fl = floors[k < 0 ? 0 : 1];
          upright(face, p + k * HW, k, a0, a1, s.t0, d.hi, s.t1, d.hi, lk, fl);
          upright(face, p + k * HW, k, a0, a1, d.lo, s.b0, d.lo, s.b1, lk, fl);
        }
        const strip = (y0, y1, up) => {
          const P = (a, y, q) => (face ? [a, y, q] : [q, y, a]), l = Math.hypot(a1 - a0, y1 - y0), na = (up ? -1 : 1) * (y1 - y0) / l, ny = (up ? 1 : -1) * (a1 - a0) / l;
          const pts = [P(a0, y0, p - HW), P(a1, y1, p - HW), P(a1, y1, p + HW), P(a0, y0, p + HW)], uv = [a0, 0, a1, 0, a1, .42, a0, .42].map((v) => v / wallMeters);
          const turn = up === !!face; if (turn) { pts.reverse(); const w = uv.slice(); for (let k = 0; k < 4; k++) { uv[k * 2] = w[6 - k * 2]; uv[k * 2 + 1] = w[7 - k * 2]; } }
          const lk = looks[1] || looks[0]; if (lk) ink(lk.wall, 1).quad(...pts, face ? na : 0, ny, face ? 0 : na, uv.map((v) => v * wallMeters)); else wall.quad(...pts, face ? na : 0, ny, face ? 0 : na, uv);
        };
        if (d.hi - Math.max(s.t0, s.t1) > .004 || Math.abs(s.t0 - s.t1) > .004) strip(s.t0, s.t1, false);
        if (s.b0 - d.lo > .004 || s.b1 - d.lo > .004) strip(s.b0, s.b1, true);
      }
    }
  }

  // ── Furniture ────────────────────────────────────────────────────────────────────────

  const templates = new Map(), scratch = new THREE.Color(), scratchTint = new THREE.Color();
  /** A piece's triangles in its own space, made once: { prop, glow } of { pos, nor, uv, col, live, idx }. */
  function template(p) {
    const key = p.kind + "|" + (p.v || 0) + "|" + (p.len || 0) + "|" + (p.high || 0);
    let t = templates.get(key);
    if (t) return t;
    const out = { prop: [], glow: [], alive: [] };
    for (const q of propParts(p)) if (!q.hide) out[q.mv ? "alive" : q.glow ? "glow" : "prop"].push(part(q));
    t = { prop: join(out.prop), glow: join(out.glow), alive: join(out.alive) };
    if (templates.size > 900) templates.clear();
    templates.set(key, t);
    return t;
  }
  function join(list) {
    if (!list.length) return null;
    let n = 0, m = 0; for (const q of list) { n += q.pos.length / 3; m += q.idx.length; }
    const t = { n, pos: new Float32Array(n * 3), nor: new Float32Array(n * 3), uv: new Float32Array(n * 2), col: new Float32Array(n * 3), live: new Float32Array(n), idx: new Uint32Array(m), mv: list.some((q) => q.mv) ? new Float32Array(n * 6) : null };
    n = m = 0;
    for (const q of list) { t.pos.set(q.pos, n * 3); t.nor.set(q.nor, n * 3); t.uv.set(q.uv, n * 2); t.col.set(q.col, n * 3); t.live.fill(q.mv ? q.glow : q.live, n, n + q.pos.length / 3); if (q.mv) for (let k = n; k < n + q.pos.length / 3; k++) t.mv.set(q.mv, k * 6); for (let k = 0; k < q.idx.length; k++) t.idx[m + k] = q.idx[k] + n; n += q.pos.length / 3; m += q.idx.length; }
    return t;
  }
  const turn = new THREE.Matrix4(), spin = new THREE.Euler();
  function part(q) {
    let g;
    if (q.s === "tri") {   // a triangle standing on its base, `d` long and `h` high, `w` thick
      const x = q.w / 2, z = q.d / 2, h = q.h / 2, P = [], N3 = [], T = [], face = (pts, n) => { for (let k = 1; k + 1 < pts.length; k++) for (const v of [pts[0], pts[k], pts[k + 1]]) { P.push(...v); N3.push(...n); T.push(.5, .5); } }, l = Math.hypot(q.h, z);
      face([[x, -h, z], [x, -h, -z], [x, h, 0]], [1, 0, 0]); face([[-x, -h, -z], [-x, -h, z], [-x, h, 0]], [-1, 0, 0]); face([[-x, -h, -z], [x, -h, -z], [x, -h, z], [-x, -h, z]], [0, -1, 0]);
      face([[-x, -h, z], [x, -h, z], [x, h, 0], [-x, h, 0]], [0, z / l, q.h / l]); face([[x, -h, -z], [-x, -h, -z], [-x, h, 0], [x, h, 0]], [0, z / l, -q.h / l]);
      g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(N3), 3)); g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(T), 2));
    } else if (q.s === "cyl") {
      const r = q.w / 2, sides = r < .009 ? 4 : Math.max(6, Math.min(28, Math.ceil(5 + r * 46)));   // a straw needs no more than a post
      g = new THREE.CylinderGeometry(r * (q.taper ?? 1), r, q.h, sides, 1);
      if (Math.abs(q.d - q.w) > E) g.scale(1, 1, q.d / q.w);
    } else if (q.s === "ball") { const k = Math.max(6, Math.min(24, Math.ceil(q.w > .2 ? 7 + q.w * 28 : 5 + q.w * 17))); g = new THREE.SphereGeometry(.5, k, Math.max(4, Math.ceil(k * .62))); g.scale(q.w, q.h, q.d); fixNormals(g, q); }
    else if (q.s === "quad") g = new THREE.PlaneGeometry(q.w, q.h);
    else g = (!q.ghost && Math.min(q.w, q.h, q.d) >= .1 && detailBox(THREE, q.w, q.h, q.d)) || new THREE.BoxGeometry(q.w, q.h, q.d);   // rounded edges where they are big enough to see
    if (q.rx || q.ry || q.rz) g.applyMatrix4(turn.makeRotationFromEuler(spin.set(q.rx || 0, q.ry || 0, q.rz || 0, "YXZ")));
    g.translate(q.x, q.y, q.z);
    const n = g.attributes.position.count, uv = new Float32Array(n * 2), rect = prints.rect(q.tex || "white"), src = g.attributes.uv, mid = [(rect[0] + rect[2]) / 2, (rect[1] + rect[3]) / 2];
    for (let k = 0; k < n; k++) { uv[k * 2] = q.tex ? rect[0] + src.getX(k) * (rect[2] - rect[0]) : mid[0]; uv[k * 2 + 1] = q.tex ? rect[1] + src.getY(k) * (rect[3] - rect[1]) : mid[1]; }
    scratch.setHex(q.c); const b = q.mv ? 1 : q.glow || 1, col = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) { col[k * 3] = scratch.r * b; col[k * 3 + 1] = scratch.g * b; col[k * 3 + 2] = scratch.b * b; }
    const idx = g.index ? Array.from(g.index.array) : Array.from({ length: n }, (_, k) => k), pos = g.attributes.position.array, nor = g.attributes.normal.array;
    g.dispose();
    return { pos, nor, uv, col, live: q.live || 0, idx, mv: q.mv, glow: q.glow || 0 };
  }
  function fixNormals(g, q) { const a = g.attributes.normal; for (let k = 0; k < a.count; k++) { const x = a.getX(k) / q.w, y = a.getY(k) / q.h, z = a.getZ(k) / q.d, l = Math.hypot(x, y, z) || 1; a.setXYZ(k, x / l, y / l, z / l); } }

  /** Copy a piece into a mesh, turned and placed. `flip` hangs it from the ceiling by its feet. */
  function stamp(geo, t, p, live, tint) {
    if (!t) return;
    geo.grow(t.n, t.idx.length);
    if (p.lie !== undefined) return lay(geo, t, p, live, tint);
    const c = Math.cos(p.yaw), s = Math.sin(p.yaw), S = p.scale || 1, f = p.flip ? -1 : 1, base = geo.n, { pos, nor, uv, col, idx } = geo;
    for (let k = 0; k < t.n; k++) {
      const a = k * 3, b = (base + k) * 3, x = t.pos[a] * S, z = t.pos[a + 2] * S, nx = t.nor[a], nz = t.nor[a + 2];
      pos[b] = p.x + x * c + z * s; pos[b + 1] = p.y + t.pos[a + 1] * f * S; pos[b + 2] = p.z - x * s + z * c;
      nor[b] = nx * c + nz * s; nor[b + 1] = t.nor[a + 1] * f; nor[b + 2] = -nx * s + nz * c;
      if (tint) { const l = (t.col[a] * .3 + t.col[a + 1] * .55 + t.col[a + 2] * .15) ** .6 * 1.3; col[b] = tint.r * l; col[b + 1] = tint.g * l; col[b + 2] = tint.b * l; } else { col[b] = t.col[a]; col[b + 1] = t.col[a + 1]; col[b + 2] = t.col[a + 2]; }
      geo.live[base + k] = live || t.live[k];
      if (t.mv && geo.pivot) { const m = k * 6, w = (base + k) * 4; geo.pivot[w] = p.x + (t.mv[m + 1] * c + t.mv[m + 3] * s) * S; geo.pivot[w + 1] = p.y + t.mv[m + 2] * f * S; geo.pivot[w + 2] = p.z + (t.mv[m + 3] * c - t.mv[m + 1] * s) * S; geo.pivot[w + 3] = t.mv[m]; geo.motion[w] = t.mv[m + 4]; geo.motion[w + 1] = t.mv[m + 5]; geo.motion[w + 2] = (p.x * 3.7 + p.z * 1.3) % 6.283; geo.motion[w + 3] = p.yaw; }
    }
    uv.set(t.uv, base * 2);
    const m = geo.m;
    if (f > 0) for (let k = 0; k < t.idx.length; k++) idx[m + k] = t.idx[k] + base;
    else for (let k = 0; k < t.idx.length; k += 3) { idx[m + k] = t.idx[k] + base; idx[m + k + 1] = t.idx[k + 2] + base; idx[m + k + 2] = t.idx[k + 1] + base; }
    geo.n += t.n; geo.m += t.idx.length;
  }
  /** The same for a piece whose floor is a wall. */
  function lay(geo, t, p, live, tint) {
    const [dx, dz] = [[-1, 0], [1, 0], [0, -1], [0, 1]][p.lie], S = p.scale || 1, base = geo.n, { pos, nor, col } = geo;
    for (let k = 0; k < t.n; k++) {
      const a = k * 3, b = (base + k) * 3;
      for (const [out, src, ox, oy, oz, q] of [[pos, t.pos, p.x, p.y, p.z, S], [nor, t.nor, 0, 0, 0, 1]]) { const x = src[a] * q, y = src[a + 1] * q, z = src[a + 2] * q; out[b] = ox + dx * y - dz * x; out[b + 1] = oy + z; out[b + 2] = oz + dz * y + dx * x; }
      const l = tint ? (t.col[a] * .3 + t.col[a + 1] * .55 + t.col[a + 2] * .15) ** .6 * 1.3 : 1;
      col[b] = tint ? tint.r * l : t.col[a]; col[b + 1] = tint ? tint.g * l : t.col[a + 1]; col[b + 2] = tint ? tint.b * l : t.col[a + 2]; geo.live[base + k] = live || t.live[k];
      if (t.mv && geo.pivot) { const w = (base + k) * 4; geo.pivot.set([p.x, p.y, p.z, 3], w); geo.motion.set([0, 0, 0, 0], w); }
    }
    geo.uv.set(t.uv, base * 2); const m = geo.m; for (let k = 0; k < t.idx.length; k++) geo.idx[m + k] = t.idx[k] + base;
    geo.n += t.n; geo.m += t.idx.length;
  }
  /** Parts made on the spot (lamps, door frames): the same path as the furniture, without keeping them. */
  function parts(prop, glow, list, p, live) {
    const out = { prop: [], glow: [] };
    for (const q of list) out[q.glow ? "glow" : "prop"].push(part({ s: "box", ...q }));
    stamp(prop(p), join(out.prop), p, 0); stamp(glow, join(out.glow), p, live);
  }

  /** Which light circuit a piece is on. */
  function circuitAt(c, p) {
    const i = p.cell ?? Math.min(N - 1, Math.max(0, Math.floor((p.z - c.oz) / CELL))) * N + Math.min(N - 1, Math.max(0, Math.floor((p.x - c.ox) / CELL)));
    return world.codeOf(c, i);
  }
  /** The lit parts added to the glow mesh since vertex `from` go by their circuit (maze-world.js `circuits`). */
  function switched(glow, from, code) {
    if (!code) return;
    const { col, live } = glow;
    for (let k = from; k < glow.n; k++) {
      if (code > 1) { if (!(live[k] > .5 && live[k] < 1.5)) live[k] = -code; }
      else { live[k] = 0; col[k * 3] *= OFF; col[k * 3 + 1] *= OFF; col[k * 3 + 2] *= OFF; }
    }
  }
  /** A chunk's furniture, a little at a time: yields between pieces. The pieces come in four meshes, a quarter of the
   *  chunk each, so that what is behind you is not drawn. */
  function* furnitureSteps(c) {
    if (!prints) materials();
    const quarters = [0, 1, 2, 3].map(() => new Geo(1500, "prop")), glow = new Geo(256, "glow"), water = new Geo(64, "water"), alive = new AliveGeo(256), lights = [], tints = c.rooms.map((q) => (q.tint ?? q.look?.tint) && new THREE.Color(q.tint ?? q.look.tint));
    const prop = (p) => quarters[(p.x - c.ox > CHUNK / 2 ? 1 : 0) + (p.z - c.oz > CHUNK / 2 ? 2 : 0)];
    let k = 0;
    for (const p of c.props) { if (p.live || p.kind === "balloon" && !p.flip) continue;   /* maze-live.js, maze-balloons.js */ const t = template(p), tint = p.tint ? scratchTint.setHex(p.tint) : p.cell === undefined ? null : tints[c.room[p.cell]]; stamp(prop(p), t.prop, p, 0, tint); const lit = glow.n; stamp(glow, t.glow, p, 0); if (!SHOWS.has(p.kind)) switched(glow, lit, circuitAt(c, p)); stamp(alive, t.alive, p, 0, tint); if (++k % 12 === 0) yield; }
    yield* trims(c, prop, glow);
    for (const l of c.lamps) { const lit = glow.n; lamp(c, l, prop, glow, lights); switched(glow, lit, l.code); if (++k % 6 === 0) yield; }
    for (const w of c.water) for (const i of w.cells) {
      const x0 = c.ox + (i % N) * CELL, z0 = c.oz + ((i / N) | 0) * CELL, x1 = x0 + CELL, z1 = z0 + CELL, y = w.y, u = (x) => x / WATER_TILE, v = (z) => -z / WATER_TILE;
      water.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], 0, 1, 0, [u(x0), v(z1), u(x1), v(z1), u(x1), v(z0), u(x0), v(z0)]);
      for (const [k, x, z] of [[4, x0 + .1, z1 - .1], [3, x1 - .1, z1 - .1], [2, x1 - .1, z0 + .1], [1, x0 + .1, z0 + .1]]) water.live[water.n - k] = Math.max(.02, Math.min(9, y - world.heightAt(x, z)));
    }
    return { props: quarters, glow, water, alive, lights };
  }
  /** One piece on its own, standing at the origin: what maze-live.js moves about. */
  function piece(p) { if (!prints) materials(); const geo = new Geo(256, "prop"); stamp(geo, template(p).prop, { x: 0, y: 0, z: 0, yaw: 0 }, 0, null); return mazeGeometry(THREE, geo.pack()); }
  function furniture(c) { const job = furnitureSteps(c); let r; do r = job.next(); while (!r.done); return r.value; }

  /** Casings round framed doors and inside windows. Two centimetres proud, so they need no collider. */
  function* trims(c, prop, glow) {
    let made = 0;
    for (let i = 0; i < N * N; i++) for (const axis of [0, 1]) {
      const e = axis ? c.north[i] : c.west[i], d = e.door || e.cut;
      if (!d || d.shape || !["framed", "double", "window", "crawl", "port"].includes(d.kind)) continue;
      const gx = c.ox + (i % N) * CELL, gz = c.oz + ((i / N) | 0) * CELL, w = d.u1 - d.u0, h = d.hi - d.lo, mid = (d.u0 + d.u1) / 2, col = (c.looks?.[i] || c.rooms[c.room[i]].look)?.trim ?? [0x43352a, 0x82796a, 0x4b5052, 0x5a2320][(c.room[i] + (axis ? 1 : 0)) % 4], t = .09, deep = .47, list = [];
      const loose = d.lo > c.level[i] * U + .4 || e.cut;
      for (const k of [-1, 1]) { list.push({ x: k * (w / 2 - .012), y: h / 2, z: 0, w: .026, h, d: deep - .01, c: col }); for (const q of [-1, 1]) list.push({ x: k * (w / 2 + t / 2 - .02), y: h / 2 + (loose ? 0 : t / 2 - .02), z: q * (HW + .006), w: t, h: h + (loose ? t * 2 - .04 : t - .04), d: .03, c: col }); }
      for (const q of loose && d.kind !== "crawl" ? [0, 1] : [1]) { list.push({ x: 0, y: q ? h - .012 : .012, z: 0, w: w - .05, h: .026, d: q ? deep - .01 : deep + .08, c: col }); for (const k of [-1, 1]) list.push({ x: 0, y: q ? h + t / 2 - .02 : -t / 2 + .02, z: k * (HW + .006), w: w - .04, h: t, d: .03, c: col }); }
      parts(prop, glow, list, { x: gx + (axis ? mid : 0), y: d.lo, z: gz + (axis ? 0 : mid), yaw: axis ? 0 : Math.PI / 2 }, 0);
      if (++made % 5 === 0) yield;
    }
  }

  const COLD = 0xdbe9ff, WARM = 0xffdcae;
  /** The fitting and the light it gives. Colours and strengths are the ones the maze has always had. */
  function lamp(c, l, prop, glow, lights) {
    const { x, z } = l, tall = l.ceil - l.floor, live = l.flick ? 1 + l.flick : 0, add = (o) => { if (l.code !== 1 || l.kind === "glow") lights.push({ flick: l.flick || 0, code: l.code || 0, floor: l.floor, under: l.ceil - .3, ...o }); };
    if (l.kind === "roof") {
      const colour = l.hue || (l.warm ? WARM : COLD), tint = l.hue || (l.warm ? 0xe0b880 : 0xbccbd7);
      if (tall > 5.3) {   // hung on a flex, with a shade
        const y = l.floor + (l.drop ? 3.9 : 4.3), len = l.ceil - y - .3;
        parts(prop, glow, [{ s: "cyl", x: 0, y: .3 + len / 2, z: 0, w: .018, h: len, d: .018, c: 0x17191a }, { s: "cyl", x: 0, y: .16, z: 0, w: .52, h: .24, d: .52, c: 0x2c3335, taper: .22 }, { s: "cyl", x: 0, y: .3, z: 0, w: .09, h: .1, d: .09, c: 0x2c3335 },
          { s: "ball", x: 0, y: .05, z: 0, w: .13, h: .15, d: .13, c: tint, glow: .95 }, { s: "cyl", x: 0, y: .044, z: 0, w: .47, h: .006, d: .47, c: tint, glow: .16 }], { x, y, z, yaw: 0 }, live);
        add({ kind: "point", x, y: y - .02, z, colour, power: 40, reach: 16, decay: 2 });
      } else {
        parts(prop, glow, [{ s: "cyl", x: 0, y: -.02, z: 0, w: .44, h: .04, d: .44, c: 0x2c3335 }, { s: "cyl", x: 0, y: -.09, z: 0, w: .32, h: .11, d: .32, c: tint, glow: .6, taper: 1.18 }], { x, y: l.ceil, z, yaw: 0 }, live);
        const h = tall + 1.12;
        add({ kind: "point", x, y: l.ceil + 1.12, z, colour, power: 70 * Math.min(1, Math.max(.36, (h / 5.62) ** 2)), reach: 15, decay: 2 });
      }
    } else if (l.kind === "area") {
      const hung = tall > 5.3, y = hung ? l.floor + 4.4 : l.ceil, list = [{ x: 0, y: -.055, z: 0, w: 1.53, h: .11, d: .61, c: 0x323a40 }];
      for (const k of [-.145, .145]) list.push({ x: 0, y: -.112, z: k, w: 1.34, h: .012, d: .165, c: l.hue || 0xb4c6d2, glow: .62 });
      if (hung) for (const k of [-.6, .6]) list.push({ s: "cyl", x: k, y: (l.ceil - y) / 2, z: 0, w: .014, h: l.ceil - y, d: .014, c: 0x17191a });
      parts(prop, glow, list, { x, y, z, yaw: l.i % 2 ? Math.PI / 2 : 0 }, live);
      const top = hung ? y - .13 : l.ceil + 1.35, h = top - l.floor;
      add({ kind: "spot", x, y: top, z, tx: x, ty: l.floor + .12, tz: z, colour: l.hue || (l.warm ? WARM : 0xe3ecf7), power: hung ? 105 : 168 * Math.min(1, Math.max(.36, (h / 5.85) ** 2)), reach: 19, angle: 1.01, soft: .67, decay: 2 });
    } else if (l.kind === "wall") {
      const s = l.side, yaw = [-Math.PI / 2, Math.PI / 2, Math.PI, 0][s], dx = Math.sin(yaw), dz = Math.cos(yaw), wx = x - dx * (CELL / 2 - HW), wz = z - dz * (CELL / 2 - HW), y = l.floor + 2.05;
      parts(prop, glow, SCONCE, { x: wx, y, z: wz, yaw }, live);
      add({ kind: "spot", x: wx + dx * .164, y: y - .228, z: wz + dz * .164, tx: wx + dx * .24, ty: y - 1.9, tz: wz + dz * .24, colour: l.hue || 0xead8bf, power: 9.5, reach: 6, angle: .67, soft: .82, decay: 1 });
    } else if (l.kind === "street") add({ kind: "spot", x, y: l.y - .12, z, tx: x, ty: l.y - 5, tz: z, colour: 0xffd29a, power: 74, reach: 14, angle: .98, soft: .8, decay: 2 });
    else add({ kind: "point", x, y: l.y, z, colour: l.tint, power: 3.4, reach: 6.5, decay: 2 });
  }
  const SCONCE = [
    { x: 0, y: 0, z: .014, w: .246, h: .51, d: .027, c: 0x41474a }, { x: 0, y: 0, z: .066, w: .19, h: .432, d: .084, c: 0x2b3031 }, { x: 0, y: .195, z: .078, w: .216, h: .057, d: .14, c: 0x414648 }, { x: 0, y: -.19, z: .072, w: .186, h: .04, d: .114, c: 0x353937 },
    ...[-.079, .079].map((x) => ({ x, y: -.008, z: .119, w: .025, h: .32, d: .043, c: 0x434949 })), ...[-.061, .044].map((y) => ({ x: 0, y, z: .126, w: .14, h: .013, d: .026, c: 0x383d3c })),
    ...[-.234, .234].map((y) => ({ s: "cyl", x: 0, y, z: .031, w: .026, h: .006, d: .026, c: 0x696d6c, rx: Math.PI / 2 })), { x: 0, y: -.01, z: .113, w: .124, h: .294, d: .013, c: 0xd8bd91, glow: .34 },
  ];

  return {
    materials, shell, furniture, furnitureSteps, piece,
    pack: (geo) => geo && geo.pack(), finish: (geo) => mazeGeometry(THREE, geo && geo.pack()),
    /** Every frame: the clock for flicker, static and water. */
    tick(t) { time.value = t % 3600; drift?.(t); },
    /** What the pools mirror: last frame's picture (post-fx.js, `echo`), or null for a plain sheen. */
    useEcho(echo) { const on = !!(echo && echo.ready); mirror.uEchoOn.value = on ? 1 : 0; if (on) { mirror.tEcho.value = echo.texture; mirror.uEchoVP.value.copy(echo.viewProj); } },
    /** A ring on the water at (x, z). */
    ripple(x, z, power) { ripples.value[ripple = (ripple + 1) % RIPPLES].set(x, z, time.value, Math.min(1.6, power)); },
    get prints() { return prints; },
  };
}
