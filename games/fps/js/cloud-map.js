/*
 * Volumetric clouds, marched into a map of the sky instead of on every pixel of every frame.
 *
 * Real clouds seen from the ground barely change from one frame to the next: they drift. Marching the cloud layer for
 * every sky pixel sixty times a second drew the same picture again and again, and paid for it with few steps. Here the
 * upper hemisphere is a square texture (a hemi-octahedral map: the horizon runs round its border) that is marched a
 * strip at a time, a whole new sky every PERIOD seconds. Two finished skies are shown, one fading into the next, each
 * carried along by the wind since it was marched, so the drift is as smooth as before. A strip is one or two per cent
 * of the work the per-pixel march did, so every tier has real clouds and the upper ones take many more steps, with
 * finer light, than could ever be afforded per frame.
 *
 *   createCloudMap(THREE, noise3D)   noise3D: the tiling Perlin-Worley texture (pvp-nature.js, cloudNoise3D).
 *     .uniforms                      for the dome: include CLOUD_LOOKUP and call `cloudAt(dir)`
 *                                    -> rgb = light the cloud sends us, a = how much of the sky behind shows through.
 *     .update(renderer, look, t, dt, tier)
 *                                    march the next strip. `t` is the map's shared clock, so everyone in a room sees
 *                                    the same sky. The first call (or a new tier or look) marches a whole sky at once.
 *     .dispose()
 *
 * What the clouds look like (where they gather, how much sun they let through) is the same on every tier; a tier only
 * chooses the size of the map and how finely it is marched.
 */
const PERIOD = 2;                        // seconds for a whole new sky
const WIND = [30, 0, 10];                // m/s; every drift is a whole number of noise tiles per 600 s
const EARTH = 6371000, BASE = 1500, TOP = 4300;
//                 map size, view steps, light steps, fine erosion
const TIERS = [[512, 26, 3, 0], [768, 34, 4, 0], [1024, 44, 5, 1], [1536, 56, 6, 1], [2048, 84, 7, 1]];

const HEMI = /* glsl */ `
vec3 hemiDir( vec2 uv ) {
	vec2 e = uv * 2.0 - 1.0;
	vec2 t = vec2( e.x + e.y, e.x - e.y ) * 0.5;
	return normalize( vec3( t.x, 1.0 - abs( t.x ) - abs( t.y ), t.y ) );
}
vec2 hemiUv( vec3 d ) {
	d.y = max( d.y, 0.0 );
	vec2 p = d.xz / ( abs( d.x ) + d.y + abs( d.z ) );
	return vec2( p.x + p.y, p.x - p.y ) * 0.5 + 0.5;
}
`;

/** For the dome's fragment shader. */
export const CLOUD_LOOKUP = /* glsl */ `
uniform sampler2D uCloudA, uCloudB;
uniform vec3 uCloudT;                    // seconds since A was marched, since B was, and how far B has faded in
${HEMI}
vec4 cloudAt( vec3 d ) {
	// Where this direction meets the middle of the cloud layer, and where that air was when the map was marched.
	float b = d.y * ${(EARTH + 2).toFixed(1)};
	float s = - b + sqrt( b * b + ${((EARTH + 2300) ** 2 - (EARTH + 2) ** 2).toExponential(6)} );
	vec3 p = d * s;
	vec3 wind = vec3( ${WIND.map((v) => v.toFixed(1)).join(", ")} );
	return mix( texture2D( uCloudA, hemiUv( p + wind * uCloudT.x ) ), texture2D( uCloudB, hemiUv( p + wind * uCloudT.y ) ), uCloudT.z );
}
`;

const MARCH = /* glsl */ `
precision highp sampler3D;
uniform sampler3D uNoise3;
uniform vec3 uSun, uZenith, uHorizon, uSunColor;
uniform float uCloud, uCT, uRow, uSize, uJitter;
layout( location = 0 ) out highp vec4 cloudOut;
${HEMI}
float remap( float v, float lo, float hi, float nlo, float nhi ) { return nlo + ( v - lo ) / ( hi - lo ) * ( nhi - nlo ); }
float shell( vec3 rd, float r ) { float b = rd.y * ${(EARTH + 2).toFixed(1)}, c = ${((EARTH + 2) ** 2).toExponential(8)} - r * r; return - b + sqrt( max( b * b - c, 0.0 ) ); }
float hg( float c, float g ) { float g2 = g * g; return ( 1.0 - g2 ) / ( 12.566 * pow( 1.0 + g2 - 2.0 * g * c, 1.5 ) ); }
// Cloud density at a point 'rel' metres from the viewer, 'h' = 0 at the cloud base, 1 at the top.
float cdens( vec3 rel, float h, int detail ) {
	vec3 p = rel + vec3( ${WIND.map((v) => v.toFixed(1)).join(", ")} ) * uCT;
	float wx = texture( uNoise3, vec3( p.x / 18000.0, p.z / 6000.0, 0.37 ) ).r;
	float cov = clamp( ( wx - ( 1.0 - uCloud * 1.25 ) ) * 3.0, 0.0, 1.0 );       // gathers into clusters, with clear sky between
	if ( cov <= 0.0 ) return 0.0;
	float top = mix( 0.3, 0.75, cov );
	float prof = smoothstep( 0.0, 0.06, h ) * smoothstep( top, top * 0.5, h );    // flat base, rounded tops, taller in the thick of it
	if ( prof <= 0.0 ) return 0.0;
	vec4 s = texture( uNoise3, p * 0.001 );
	float wf = s.g * 0.625 + s.b * 0.25 + s.a * 0.125;
	float base = clamp( remap( s.r, wf - 1.0, 1.0, 0.0, 1.0 ), 0.0, 1.0 ) * prof;
	float d = clamp( remap( base, 1.0 - cov, 1.0, 0.0, 1.0 ), 0.0, 1.0 ) * cov;
	if ( detail > 0 && d > 0.0 ) {
		vec4 e = texture( uNoise3, ( p + vec3( 0.0, uCT * 10.0, 0.0 ) ) * 0.0035 );
		float hf = e.g * 0.625 + e.b * 0.25 + e.a * 0.125;
		#if FINE
		if ( detail > 1 ) {
			// Wisps: a second, finer erosion along the thin edges (the tops billow, the bases fray).
			vec4 f = texture( uNoise3, ( p + vec3( 0.0, uCT * 10.0, 0.0 ) ) * 0.0125 );
			float fine = f.g * 0.6 + f.b * 0.4;
			hf = mix( hf, mix( fine, 1.0 - fine, clamp( h * 3.0, 0.0, 1.0 ) ) , 0.24 );
		}
		#endif
		d = clamp( remap( d, hf * 0.34 * mix( 1.0, 0.6, h ), 1.0, 0.0, 1.0 ), 0.0, 1.0 );
	}
	return d;
}
void main() {
	vec2 px = vec2( gl_FragCoord.x, gl_FragCoord.y + uRow );
	vec3 d = hemiDir( px / uSize );
	cloudOut = vec4( 0.0, 0.0, 0.0, 1.0 );
	if ( d.y < 0.004 ) return;
	vec3 sun = normalize( uSun );
	float tA = shell( d, ${(EARTH + BASE).toFixed(1)} ), tB = min( shell( d, ${(EARTH + TOP).toFixed(1)} ), tA + 30000.0 );
	float dt = ( tB - tA ) / float( STEPS );
	// A different grain every sky, so two that fade into each other cancel each other's.
	float jit = fract( 52.9829189 * fract( dot( px + uJitter, vec2( 0.06711056, 0.00583715 ) ) ) );
	float cosT = dot( d, sun );
	float phase = 0.35 + 2.6 * mix( hg( cosT, 0.6 ), hg( cosT, - 0.3 ), 0.3 );
	float T = 1.0;
	vec3 C = vec3( 0.0 );
	for ( int i = 0; i < STEPS; i ++ ) {
		vec3 rel = d * ( tA + ( float( i ) + jit ) * dt );
		float h = ( length( rel + vec3( 0.0, ${(EARTH + 2).toFixed(1)}, 0.0 ) ) - ${(EARTH + BASE).toFixed(1)} ) / ${(TOP - BASE).toFixed(1)};
		float den = cdens( rel, h, 2 );
		if ( den < 0.004 ) continue;
		float ld = 0.0, ls = 90.0, dist = 0.0;
		for ( int j = 0; j < LIGHT_STEPS; j ++ ) {
			dist += ls; ls *= 1.5;
			ld += cdens( rel + sun * dist, clamp( h + sun.y * dist / ${(TOP - BASE).toFixed(1)}, 0.0, 1.0 ), j < 2 ? 1 : 0 ) * ls * 0.5;
		}
		// Light through the cloud toward the sun (Beer), what scatters many times on the way, darker creases where
		// the edge is thin and seen from the lit side (powder), and the silver lining toward the sun (phase).
		float beer = exp( - ld * 0.0012 ), multi = 0.4 * exp( - ld * 0.0003 );
		float powder = 1.0 - exp( - den * 5.0 );
		vec3 sunL = uSunColor * ( beer + multi ) * phase * 3.2 * mix( 1.0, powder, 0.7 );
		vec3 amb = mix( uHorizon * 0.45, uZenith, clamp( h, 0.0, 1.0 ) ) * ( 0.3 + 0.7 * h ) + 0.03;
		float a = 1.0 - exp( - den * dt * 0.0036 );
		C += T * a * ( sunL + amb );
		T *= 1.0 - a;
		if ( T < 0.015 ) break;
	}
	float haze = 1.0 - exp( - tA / 42000.0 );                                     // distant cloud dissolves into the horizon haze
	cloudOut = vec4( mix( C, uHorizon * ( 1.0 - T ), haze ), T );
}
`;

export function createCloudMap(THREE, noise3D) {
  const STRIP = 64;
  const uniforms = { uCloudA: { value: null }, uCloudB: { value: null }, uCloudT: { value: new THREE.Vector3(0, 0, 0) } };
  const u = {
    uNoise3: { value: noise3D }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uZenith: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() },
    uSunColor: { value: new THREE.Color() }, uCloud: { value: 0 }, uCT: { value: 0 }, uRow: { value: 0 }, uSize: { value: 1 }, uJitter: { value: 0 },
  };
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  const scene = new THREE.Scene(), eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  scene.add(quad);
  let tier = -1, key = "", size = 0, strip = null, maps = [], times = [0, 0, 0], row = 0, salt = 0, ready = false;

  function build(renderer, next) {
    free();
    tier = next;
    const [N, steps, light, fine] = TIERS[tier];
    size = Math.min(N, renderer.capabilities.maxTextureSize);
    const opts = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false };
    // Marched into a strip and copied into the sky being built: drawing straight into the big map would load and store
    // all of it every frame on a tile-based GPU.
    strip = new THREE.WebGLRenderTarget(size, STRIP, opts);
    maps = [0, 1, 2].map((k) => { const m = new THREE.WebGLRenderTarget(size, size, opts); m.texture.name = "clouds" + k; renderer.initRenderTarget(m); return m; });
    quad.material = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, toneMapped: false, uniforms: u,
      vertexShader: "void main() { gl_Position = vec4( position.xy, 0.0, 1.0 ); }",
      fragmentShader: `#define STEPS ${steps}\n#define LIGHT_STEPS ${light}\n#define FINE ${fine}\n` + MARCH,
    });
    u.uSize.value = size;
  }
  function free() {
    strip?.dispose(); strip = null;
    for (const m of maps) m.dispose();
    maps = [];
    quad.material?.dispose?.();
    ready = false;
  }
  /** March `rows` rows of the sky being built (maps[2]). */
  function march(renderer, rows) {
    const gl = renderer.getContext();
    const previous = renderer.getRenderTarget(), autoClear = renderer.autoClear, shadowAuto = renderer.shadowMap.autoUpdate;
    renderer.autoClear = false;
    renderer.shadowMap.autoUpdate = false;
    try {
      while (rows > 0 && row < size) {
        const n = Math.min(rows, STRIP, size - row);
        u.uRow.value = row;
        strip.viewport.set(0, 0, size, STRIP);
        strip.scissor.set(0, 0, size, n);
        strip.scissorTest = true;
        renderer.setRenderTarget(strip);
        renderer.render(scene, eye);
        renderer.state.activeTexture(gl.TEXTURE0);
        renderer.state.bindTexture(gl.TEXTURE_2D, renderer.properties.get(maps[2].texture).__webglTexture);
        gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, row, 0, 0, size, n);
        renderer.state.unbindTexture();
        row += n; rows -= n;
      }
    } finally {
      renderer.setRenderTarget(previous);
      renderer.autoClear = autoClear;
      renderer.shadowMap.autoUpdate = shadowAuto;
    }
  }
  function begin(t) {
    row = 0;
    times[2] = t;
    u.uCT.value = ((t % 600) + 600) % 600;
    u.uJitter.value = (salt = (salt + 1) % 8) * 5.588238;
  }
  /** The finished sky becomes B, B becomes A, and the oldest is marched over. */
  function turn() {
    maps = [maps[1], maps[2], maps[0]];
    times = [times[1], times[2], 0];
    uniforms.uCloudA.value = maps[0].texture;
    uniforms.uCloudB.value = maps[1].texture;
  }
  function update(renderer, look, t, dt, wanted) {
    const k = JSON.stringify([look.sun, look.zenith, look.horizon, look.sunColor, look.cloud]);
    const next = Math.max(0, Math.min(TIERS.length - 1, wanted | 0));
    if (next !== tier) build(renderer, next);
    if (k !== key) {
      key = k;
      u.uSun.value.set(...look.sun).normalize(); u.uZenith.value.set(look.zenith); u.uHorizon.value.set(look.horizon);
      u.uSunColor.value.set(look.sunColor ?? 0xfff2cf); u.uCloud.value = look.cloud ?? 0.4;
      ready = false;
    }
    // A first sky, a new one, or a clock that jumped (the tab slept, another room): march two whole skies now.
    if (!ready || Math.abs(t - times[1]) > PERIOD * 6) {
      for (const at of [t - PERIOD, t]) { begin(at); march(renderer, size); turn(); }
      begin(t);
      ready = true;
    } else {
      march(renderer, Math.ceil(size * Math.min(0.1, Math.max(dt, 0.001)) / PERIOD));
      if (row >= size) { turn(); begin(t); }
    }
    uniforms.uCloudT.value.set(t - times[0], t - times[1], Math.min(1, row / size));
  }
  return { uniforms, update, dispose() { free(); quad.geometry.dispose(); tier = -1; }, get size() { return size; } };
}
