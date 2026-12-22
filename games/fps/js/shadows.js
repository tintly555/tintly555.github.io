/*
 * Shadows. A map's world never moves, so its sun shadow is drawn once (baked) at the largest size the GPU can hold;
 * what moves (players, zombies, the boss, training targets, a map's trains, lifts, cranes and gates) is drawn every
 * frame into a small map of its own round the camera, which darkens only the sun's light where it falls.
 *
 *   installSoftShadows(THREE)        every PCF shadow filters with 10-16 taps (three's had 5, which showed as grain).
 *                                    A baked sun (negative shadow.radius, see sunPenumbra) widens its penumbra with
 *                                    the distance from blocker to receiver, as sunlight does: sharp where a post
 *                                    meets the ground, soft under a canopy 15 m up. Wide filters follow the slope of
 *                                    the receiver, so a hillside does not shade itself. Also skips every light's
 *                                    BRDF (and the sun's filter) where it adds nothing: see LIGHTS_SKIP.
 *   bakedShadowSize(renderer)        the largest square the device can hold: 8192, else 4096.
 *   allocateBakedShadow(THREE, light, size)
 *                                    a lean map for a baked light (R8 + 16-bit depth, not three's RGBA8 + 32-bit),
 *                                    drawn once on the next frame.
 *   releaseShadow(light)             frees a light's map.
 *   sunPenumbra(light, angle)        radius, bias and normal bias for a baked light from its camera and map size.
 *   fitShadowToBox(THREE, light, box) aims a directional light's shadow camera at a box, as tight as it goes.
 *   createActorShadow(THREE)         the per-frame pass for whatever moves.
 */
export const SUN_ANGLE = 0.0093;   // the sun's angular diameter, radians

const SOFT_PCF = /* glsl */ `
		// SOFT_SUN_SHADOWS
		// Set before each call: false where the surface faces away from the light, whose light is then zero anyway.
		bool shadowFacing = true;
		float getShadow( sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			shadowCoord.z += shadowBias;
			// Taken here, where every pixel of the quad still runs: the slope of the receiver in the map.
			vec3 sdx = dFdx( shadowCoord.xyz ), sdy = dFdy( shadowCoord.xyz );
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest && shadowFacing ) {
				vec2 texel = vec2( 1.0 ) / shadowMapSize;
				float phi = interleavedGradientNoise( gl_FragCoord.xy ) * 6.28318530718;
				float radius = max( shadowRadius, 1.0 );
				vec2 slope = vec2( 0.0 );
				if ( shadowRadius < 0.0 ) {
					// A baked sun. -shadowRadius is its penumbra in texels per unit of map depth between blocker and
					// receiver. Search for blockers over the widest penumbra the map shows: none, and the point is
					// lit; all of them high above, and it is deep in shade. Otherwise sort them by height above the
					// receiver with two more depth tests and filter as wide as they say.
					float k = - shadowRadius;
					float det = sdx.x * sdy.y - sdx.y * sdy.x;
					if ( abs( det ) > 1e-14 ) slope = vec2( sdy.y * sdx.z - sdx.y * sdy.z, sdx.x * sdy.z - sdy.x * sdx.z ) / det;
					// Past 4:1 across the light it is the edge between two surfaces, not one plane.
					float steep = 4.0 * ${SUN_ANGLE} / ( k * texel.x );
					slope = clamp( slope, vec2( - steep ), vec2( steep ) );
					const float SEARCH = 16.0;
					float d1 = 3.0 / k, d2 = 9.0 / k;
					#ifdef SUN_MINMAX
					// The nearest and farthest depth within reach of every tap below (17 texels), drawn once after
					// the bake. In front of all of it: lit, as the search would find. Behind all of it by more
					// than d2: deep shade, as the search would find. Only near an edge is the search run.
					if ( shadowRadius == uSunMinMaxRadius ) {
						vec2 range = texture( uSunMinMax, shadowCoord.xy ).rg;
						float reach = ( abs( slope.x ) + abs( slope.y ) ) * 17.0 * texel.x + 2e-5;
						if ( shadowCoord.z + reach <= range.x ) return 1.0;
						if ( shadowCoord.z - reach - d2 > range.y ) return mix( 1.0, 0.0, shadowIntensity );
					}
					#endif
					// Nothing in the way at all is the common answer near an edge, so ask that first, and sort the
					// blockers by height only when there are some.
					float n0 = 0.0, n1 = 0.0, n2 = 0.0;
					for ( int i = 0; i < 9; i ++ ) {
						vec2 o = i == 8 ? vec2( 0.0 ) : vogelDiskSample( i, 8, phi ) * SEARCH * texel;
						n0 += 1.0 - texture( shadowMap, vec3( shadowCoord.xy + o, shadowCoord.z + dot( slope, o ) ) );
					}
					if ( n0 < 0.01 ) return 1.0;
					for ( int i = 0; i < 9; i ++ ) {
						vec2 o = i == 8 ? vec2( 0.0 ) : vogelDiskSample( i, 8, phi ) * SEARCH * texel;
						vec3 p = vec3( shadowCoord.xy + o, shadowCoord.z + dot( slope, o ) );
						n1 += 1.0 - texture( shadowMap, p - vec3( 0.0, 0.0, d1 ) );
						n2 += 1.0 - texture( shadowMap, p - vec3( 0.0, 0.0, d2 ) );
					}
					if ( n0 > 8.99 && n2 > 8.99 ) return mix( 1.0, 0.0, shadowIntensity );
					n1 = min( n1, n0 ); n2 = min( n2, n1 );
					// Blockers under d1 above give an edge about 2 texels wide, d1 to d2 about 6, higher about 14.
					radius = clamp( ( ( n0 - n1 ) * 1.0 + ( n1 - n2 ) * 3.0 + n2 * 7.0 ) / max( n0, 0.5 ), 1.0, SEARCH );
					// Never narrower than the pixel: far off, a shadow finer than a pixel would crawl as you move.
					float pixel = 0.45 * max( length( sdx.xy ), length( sdy.xy ) ) / texel.x;
					radius = clamp( max( radius, pixel ), 1.0, SEARCH );
				}
				int taps = radius > 3.0 ? 16 : 10;
				float lit = 0.0;
				for ( int i = 0; i < 16; i ++ ) {
					if ( i >= taps ) break;
					vec2 o = vogelDiskSample( i, taps, phi ) * radius * texel;
					lit += texture( shadowMap, vec3( shadowCoord.xy + o, shadowCoord.z + dot( slope, o ) ) );
				}
				shadow = lit / float( taps );
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	`;

/**
 * three runs the full BRDF for every light on every pixel, lit or not. Most of the scene's lights are off most of the
 * time (the torch, the muzzle flash, the blast light are kept at zero so nothing recompiles when they fire), a lamp
 * reaches a few metres, and a surface turned away from a light takes nothing from it: in all three cases the BRDF only
 * multiplies by zero, and the sun's filter only dims that zero. Skip them; the picture is the same to the last bit.
 * Off lights are a uniform test, so they cost nothing at all. (A clear coat has its own normal and a toon ramp lights
 * its dark side, so those keep the full path.)
 */
function skipDarkLights(THREE) {
  const chunk = THREE.ShaderChunk.lights_fragment_begin;
  if (chunk.includes("LIGHT_FACES")) return true;
  const RE = "RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );";
  const kinds = [
    ["pointLight = pointLights[ i ];", "pointLight.color"],
    ["spotLight = spotLights[ i ];", "spotLight.color"],
    ["directionalLight = directionalLights[ i ];", "directionalLight.color"],
  ];
  if (chunk.split(RE).length !== 4 || kinds.some(([line]) => chunk.split(line).length !== 2)
    || !chunk.includes("getDirectionalLightInfo( directionalLight, directLight );")) {
    console.warn("[shadows] three's lights chunk has changed; every light is shaded in full");
    return false;
  }
  let out = chunk.replace("IncidentLight directLight;", `IncidentLight directLight;
#if ( defined( STANDARD ) || defined( PHONG ) || defined( LAMBERT ) ) && ! defined( USE_CLEARCOAT )
	#define LIGHT_FACES( d ) ( dot( geometryNormal, d ) > 0.0 )
#else
	#define LIGHT_FACES( d ) true
#endif`);
  for (const [line, color] of kinds) {
    const at = out.indexOf(line), end = out.indexOf(RE, at);
    out = out.slice(0, at) + line + `\n\t\tif ( ${color}.r + ${color}.g + ${color}.b > 0.0 ) {`
      + out.slice(at + line.length, end) + "if ( directLight.visible && LIGHT_FACES( directLight.direction ) ) " + RE + "\n\t\t}" + out.slice(end + RE.length);
  }
  // The filter takes derivatives, which must run on every pixel of a quad: it is told which pixels may stop there.
  out = out.replace("getDirectionalLightInfo( directionalLight, directLight );", `$&
		#if defined( USE_SHADOWMAP ) && defined( SHADOWMAP_TYPE_PCF )
		shadowFacing = LIGHT_FACES( directLight.direction );
		#endif`);
  THREE.ShaderChunk.lights_fragment_begin = out;
  return true;
}

/** Replace three's 5-tap PCF filter for every material compiled from now on (call before the first compile). */
export function installSoftShadows(THREE) {
  skipDarkLights(THREE);
  const chunk = THREE.ShaderChunk.shadowmap_pars_fragment;
  if (chunk.includes("SOFT_SUN_SHADOWS")) return true;
  const start = chunk.indexOf("float getShadow( sampler2DShadow shadowMap");
  const end = chunk.indexOf("#elif defined( SHADOWMAP_TYPE_VSM )", start);
  if (start < 0 || end < 0) {
    console.warn("[shadows] three's shadow chunk has changed; keeping its own filter");
    return false;
  }
  THREE.ShaderChunk.shadowmap_pars_fragment = chunk.slice(0, start) + SOFT_PCF.trim() + "\n\n\t" + chunk.slice(end);
  return true;
}

/** The largest baked map this device can hold: 8192 (192 MB), else 4096. */
export function bakedShadowSize(renderer) {
  const max = renderer.capabilities.maxTextureSize || 4096;
  const memory = typeof navigator !== "undefined" ? navigator.deviceMemory : undefined;   // GB, Chromium only
  if (max < 8192 || (memory && memory < 4)) return Math.min(4096, max);
  return 8192;
}

/** A shadow map target: R8 colour (three never reads it) and a depth texture compared in hardware. */
function shadowTarget(THREE, size, depthType) {
  const target = new THREE.WebGLRenderTarget(size, size, {
    format: THREE.RedFormat, type: THREE.UnsignedByteType, generateMipmaps: false,
    minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true,
  });
  const depth = new THREE.DepthTexture(size, size, depthType);
  depth.format = THREE.DepthFormat;
  depth.compareFunction = THREE.LessEqualCompare;
  depth.minFilter = depth.magFilter = THREE.LinearFilter;
  target.depthTexture = depth;
  return target;
}

/** Drop a light's shadow map (three makes a fresh one of mapSize if it needs one again). */
export function releaseShadow(light) {
  const shadow = light?.shadow;
  if (!shadow?.map) return;
  shadow.map.depthTexture?.dispose();
  shadow.map.dispose();
  shadow.map = null;
}

/**
 * Give a light a fresh lean map of `size` and ask for one render of it, after which it is never redrawn. The depth
 * is 16-bit: a sun's depth is linear, so over 300 m that is 5 mm a step.
 */
export function allocateBakedShadow(THREE, light, size) {
  releaseShadow(light);
  const shadow = light.shadow;
  shadow.mapSize.set(size, size);
  shadow.map = shadowTarget(THREE, size, THREE.UnsignedShortType);
  shadow.map.texture.name = shadow.map.depthTexture.name = "bakedSun";
  shadow.camera.updateProjectionMatrix();
  shadow.autoUpdate = false;
  shadow.needsUpdate = true;
}

/**
 * Penumbra, bias and normal bias for a baked light from its camera and map size. `angle` is the angular size of
 * the source in radians: the sun is 0.0093.
 */
export function sunPenumbra(light, angle = SUN_ANGLE) {
  const c = light.shadow.camera, depth = c.far - c.near;
  const texel = (c.right - c.left) / light.shadow.mapSize.x;
  light.shadow.radius = -Math.max(0.5, depth * angle / texel);
  light.shadow.bias = -(0.012 + texel * 0.6) / depth;   // a centimetre or two along the light
  light.shadow.normalBias = texel * 1.2;
}

/**
 * Fit a directional light's shadow camera round a box (in world space) seen from the light, so the map spends its
 * texels on the box and not on the corners of a square round it. The light keeps its direction.
 */
export function fitShadowToBox(THREE, light, box, margin = 2) {
  const dir = light.position.clone().sub(light.target.position).normalize();
  const up = Math.abs(dir.y) > 0.99 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
  const right = new THREE.Vector3().crossVectors(up, dir).normalize();
  const top = new THREE.Vector3().crossVectors(dir, right).normalize();
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  const p = new THREE.Vector3();
  for (let i = 0; i < 8; i++) {
    p.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z);
    const x = p.dot(right), y = p.dot(top), z = p.dot(dir);
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); z0 = Math.min(z0, z); z1 = Math.max(z1, z);
  }
  const half = Math.max(x1 - x0, y1 - y0) / 2 + margin;
  const target = right.clone().multiplyScalar((x0 + x1) / 2).addScaledVector(top, (y0 + y1) / 2).addScaledVector(dir, z0);
  light.target.position.copy(target);
  light.target.updateMatrixWorld();
  light.position.copy(target).addScaledVector(dir, (z1 - z0) + 20);
  light.updateMatrixWorld();
  const c = light.shadow.camera;
  c.left = -half; c.right = half; c.top = half; c.bottom = -half;
  c.near = 1; c.far = (z1 - z0) + 40;
  c.updateProjectionMatrix();
}

/**
 * The baked sun's depth range near every texel: for each 8 x 8 block of its map, the nearest and farthest depth over
 * the block and three blocks round it (17 texels at least, as far as the soft filter reaches), so the filter can
 * tell lit and deep shade apart with one lookup. Drawn once after each bake (`buildSunMinMax`), used by the
 * materials that take the moving shadows (they declare it), and only for the light it was drawn for.
 */
export const sunMinMaxUniforms = { uSunMinMax: { value: null }, uSunMinMaxRadius: { value: 0 } };
const minMax = { size: 0, tiles: null, range: null, quad: null, scene: null, camera: null, tileMat: null, rangeMat: null };
/** Turn the fast path off (the map is about to change, or is gone). */
export function dropSunMinMax() { sunMinMaxUniforms.uSunMinMaxRadius.value = 0; }
export function buildSunMinMax(THREE, renderer, light) {
  dropSunMinMax();
  const shadow = light?.shadow, map = shadow?.map;
  if (!map?.depthTexture || !(shadow.radius < 0) || !renderer.extensions.has("EXT_color_buffer_float")) return false;
  const gl = renderer.getContext();
  const depth = renderer.properties.get(map.depthTexture).__webglTexture;
  if (!depth) return false;
  const n = map.width / 8;
  if (minMax.size !== n) {
    minMax.tiles?.dispose(); minMax.range?.dispose();
    const opts = { type: THREE.FloatType, format: THREE.RGFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, generateMipmaps: false };
    minMax.tiles = new THREE.WebGLRenderTarget(n, n, opts);
    minMax.range = new THREE.WebGLRenderTarget(n, n, opts);
    minMax.range.texture.name = "sunMinMax";
    minMax.size = n;
  }
  if (!minMax.quad) {
    const vertexShader = "void main() { gl_Position = vec4( position.xy, 0.0, 1.0 ); }";
    minMax.tileMat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, vertexShader,
      uniforms: { uDepth: { value: null } },
      fragmentShader: /* glsl */ `
        uniform highp sampler2D uDepth;
        layout( location = 0 ) out highp vec4 rangeOut;
        void main() {
          ivec2 base = ivec2( gl_FragCoord.xy ) * 8;
          float lo = 1.0, hi = 0.0;
          for ( int y = 0; y < 8; y ++ ) for ( int x = 0; x < 8; x ++ ) {
            float d = texelFetch( uDepth, base + ivec2( x, y ), 0 ).r;
            lo = min( lo, d ); hi = max( hi, d );
          }
          rangeOut = vec4( lo, hi, 0.0, 1.0 );
        }`,
    });
    minMax.rangeMat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, vertexShader,
      uniforms: { uTiles: { value: null }, uLast: { value: 0 } },
      fragmentShader: /* glsl */ `
        uniform highp sampler2D uTiles;
        uniform int uLast;
        layout( location = 0 ) out highp vec4 rangeOut;
        void main() {
          ivec2 c = ivec2( gl_FragCoord.xy );
          float lo = 1.0, hi = 0.0;
          for ( int y = -3; y <= 3; y ++ ) for ( int x = -3; x <= 3; x ++ ) {
            vec2 t = texelFetch( uTiles, clamp( c + ivec2( x, y ), ivec2( 0 ), ivec2( uLast ) ), 0 ).rg;
            lo = min( lo, t.x ); hi = max( hi, t.y );
          }
          rangeOut = vec4( lo, hi, 0.0, 1.0 );
        }`,
    });
    minMax.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), minMax.tileMat);
    minMax.quad.frustumCulled = false;
    minMax.scene = new THREE.Scene();
    minMax.scene.add(minMax.quad);
    minMax.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  // A depth texture compared in hardware cannot be read as numbers: switch the comparison (and its filter, which
  // a depth texture cannot have without it) off for these two passes, then back.
  const compare = (on) => {
    renderer.state.bindTexture(gl.TEXTURE_2D, depth, gl.TEXTURE0);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, on ? gl.COMPARE_REF_TO_TEXTURE : gl.NONE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, on ? gl.LINEAR : gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, on ? gl.LINEAR : gl.NEAREST);
  };
  const previous = renderer.getRenderTarget(), autoClear = renderer.autoClear, shadowAuto = renderer.shadowMap.autoUpdate;
  try {
    compare(false);
    renderer.shadowMap.autoUpdate = false;
    renderer.autoClear = false;
    minMax.tileMat.uniforms.uDepth.value = map.depthTexture;
    minMax.quad.material = minMax.tileMat;
    renderer.setRenderTarget(minMax.tiles);
    renderer.render(minMax.scene, minMax.camera);
    minMax.rangeMat.uniforms.uTiles.value = minMax.tiles.texture;
    minMax.rangeMat.uniforms.uLast.value = n - 1;
    minMax.quad.material = minMax.rangeMat;
    renderer.setRenderTarget(minMax.range);
    renderer.render(minMax.scene, minMax.camera);
  } finally {
    compare(true);
    minMax.tileMat.uniforms.uDepth.value = null;
    renderer.setRenderTarget(previous);
    renderer.autoClear = autoClear;
    renderer.shadowMap.autoUpdate = shadowAuto;
  }
  // Never trust ranges that were not drawn: a pass that failed to compile, or read nothing, would call the whole
  // map deep shade. The centre is depth 1 where nothing stands and less under a caster, never 0.
  const ran = (m) => { const program = renderer.properties.get(m).currentProgram; return !!program && program.diagnostics?.runnable !== false; };
  const probe = new Float32Array(4);
  renderer.readRenderTargetPixels(minMax.range, n >> 1, n >> 1, 1, 1, probe);
  if (!ran(minMax.tileMat) || !ran(minMax.rangeMat) || !(probe[1] > 0)) {
    console.warn("[shadows] the sun's depth ranges could not be drawn; the soft shadow filter runs in full");
    return false;
  }
  sunMinMaxUniforms.uSunMinMax.value = minMax.range.texture;
  sunMinMaxUniforms.uSunMinMaxRadius.value = shadow.radius;
  return true;
}

/**
 * Shadows of what moves, onto the baked world. Each frame the meshes under the given roots are drawn as depth from
 * the sun into a map fitted to them, at 3 cm a texel: each real mesh has a stand-in sharing its geometry and
 * skeleton, so the pass draws only them and never walks the map. The map is the smallest of 256 to 4096 square that
 * holds every caster's footprint (the player alone needs 256), and each group of casters (a body, a zombie, a lift)
 * passes its footprint to the shader, so a pixel that no caster stands between it and the sun skips the lookup:
 * both are exact, nothing is lost but work. Receivers (`receive(root)`, and the roots passed with `receive: true`,
 * so the boss shades itself) take it on the first shadow-casting directional light only (three sorts the casters
 * first: the sun), so lamps, the sky and the torch are not dimmed by a player's shadow.
 */
export function createActorShadow(THREE) {
  const TEXEL = 128 / 4096;                 // metres a texel (3.125 cm)
  const SIZES = [256, 512, 1024, 2048, 4096];
  const REACH_HALF = 64;                    // casters further than this across the light from the camera fade out
  const NEAR = 1, FAR = 400, REACH = 200, BOXES = 8;
  const targets = new Map();
  const targetOf = (size) => {
    let t = targets.get(size);
    if (!t) {
      t = shadowTarget(THREE, size, THREE.UnsignedShortType);
      t.texture.name = t.depthTexture.name = "actorShadow" + size;
      targets.set(size, t);
    }
    return t;
  };
  const eye = new THREE.OrthographicCamera(-1, 1, 1, -1, NEAR, FAR);
  const depthOnly = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide, fog: false });
  const casters = new THREE.Scene();
  casters.overrideMaterial = depthOnly;
  casters.matrixWorldAutoUpdate = false;
  const boxes = Array.from({ length: BOXES }, () => new THREE.Vector4());
  const uniforms = {
    uActorDepth: { value: targetOf(SIZES[0]).depthTexture },
    uActorMatrix: { value: new THREE.Matrix4() },
    uActorOn: { value: 0 },
    uActorTexel: { value: 1 / 256 },
    uActorBias: { value: 0.04 / (FAR - NEAR) },
    uActorNormalBias: { value: TEXEL * 1.5 },
    uActorBoxes: { value: boxes },
    uActorBoxCount: { value: 0 },
  };
  const patched = new WeakSet();
  const proxyOf = new WeakMap();
  const live = new Set();
  let frame = 0, size = 0;
  const dir = new THREE.Vector3(), up = new THREE.Vector3(), right = new THREE.Vector3(), top = new THREE.Vector3(), centre = new THREE.Vector3();
  const v = new THREE.Vector3(), sphere = new THREE.Sphere();
  // Footprints across the light, one per root: [x0, y0, x1, y1] in metres along `right` and `top`.
  const prints = [];
  let print = null;

  const HEADER = /* glsl */ `
    #define SUN_MINMAX
    uniform highp sampler2D uSunMinMax;
    uniform float uSunMinMaxRadius;
    uniform sampler2DShadow uActorDepth;
    uniform mat4 uActorMatrix;
    uniform float uActorOn, uActorTexel, uActorBias, uActorNormalBias;
    uniform vec4 uActorBoxes[ ${BOXES} ];
    uniform int uActorBoxCount;
  `;
  const ACTOR_LIGHT = /* glsl */ `
    float actorSunLight = 1.0;
    if ( uActorOn > 0.5 && receiveShadow ) {
      mat3 viewToWorld = transpose( mat3( viewMatrix ) );
      vec3 actorWp = cameraPosition - viewToWorld * vViewPosition + viewToWorld * normal * uActorNormalBias;
      vec3 actorSc = ( uActorMatrix * vec4( actorWp, 1.0 ) ).xyz * 0.5 + 0.5;
      bool actorNear = false;
      for ( int i = 0; i < ${BOXES}; i ++ ) {
        if ( i >= uActorBoxCount ) break;
        vec4 b = uActorBoxes[ i ];
        if ( actorSc.x > b.x && actorSc.y > b.y && actorSc.x < b.z && actorSc.y < b.w ) { actorNear = true; break; }
      }
      if ( actorNear && actorSc.z > 0.0 && actorSc.z < 1.0 ) {
        float actorPhi = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) * 6.2831853;
        float actorLit = 0.0;
        for ( int i = 0; i < 8; i ++ ) {
          float r = sqrt( ( float( i ) + 0.5 ) / 8.0 ) * 1.75, a = float( i ) * 2.39996323 + actorPhi;
          actorLit += texture( uActorDepth, vec3( actorSc.xy + vec2( cos( a ), sin( a ) ) * r * uActorTexel, actorSc.z - uActorBias ) );
        }
        float actorFar = length( actorWp.xz - cameraPosition.xz );
        actorSunLight = mix( 1.0, actorLit / 8.0, 1.0 - smoothstep( ${(REACH_HALF * 0.8).toFixed(1)}, ${REACH_HALF.toFixed(1)}, actorFar ) );
      }
    }
  `;
  // three's lights chunk with one line more: after its own (baked) shadow, the first shadow-casting directional
  // light is dimmed by what moves.
  const SUN_LINE = "vDirectionalShadowCoord[ i ] ) : 1.0;\n\t\t#endif";
  const baseLights = THREE.ShaderChunk.lights_fragment_begin;
  const at = baseLights.indexOf(SUN_LINE);
  const LIGHTS = at < 0 ? null : ACTOR_LIGHT + baseLights.slice(0, at + SUN_LINE.length)
    + "\n\t\t#if ( UNROLLED_LOOP_INDEX == 0 )\n\t\tdirectLight.color *= actorSunLight;\n\t\t#endif" + baseLights.slice(at + SUN_LINE.length);
  if (!LIGHTS) console.warn("[shadows] three's lights chunk has changed; moving things cast no shadow on the world");

  function patch(m) {
    if (!LIGHTS || !m || patched.has(m)) return;
    if (!(m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial)) return;
    if (m.transparent && !(m.alphaTest > 0)) return;       // glass, water and smoke take no shadow
    patched.add(m);
    // The key is read now: three's default key is the source of onBeforeCompile, and the wrapper below has the same
    // source for every material, so materials with different hooks (wind on foliage, the terrain) would share one.
    const compile = m.onBeforeCompile, key = m.customProgramCacheKey();
    m.customProgramCacheKey = () => key + "/actor-shadow-6";
    m.onBeforeCompile = function (shader, renderer) {
      compile.call(this, shader, renderer);
      Object.assign(shader.uniforms, uniforms, sunMinMaxUniforms);
      shader.fragmentShader = HEADER + shader.fragmentShader.replace("#include <lights_fragment_begin>", LIGHTS);
    };
    m.needsUpdate = true;
  }
  /** Let everything under `root` that takes shadows take the shadows of what moves. */
  function receive(root) {
    if (!root) return;
    root.traverse((o) => {
      if (!o.receiveShadow || !o.material) return;
      if (Array.isArray(o.material)) for (const m of o.material) patch(m); else patch(o.material);
    });
  }
  function casts(o) {
    if (o.isInstancedMesh || o.isBatchedMesh || o.userData.noActorShadow) return false;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    if (!m || m.visible === false || m.colorWrite === false || m.blending === THREE.AdditiveBlending) return false;
    return !(m.transparent && !(m.alphaTest > 0));     // tags, glow, smoke and glass cast nothing
  }
  /** Widen the current footprint by a world-space sphere. */
  function cover(c, r) {
    const x = c.dot(right), y = c.dot(top);
    print[0] = Math.min(print[0], x - r); print[1] = Math.min(print[1], y - r);
    print[2] = Math.max(print[2], x + r); print[3] = Math.max(print[3], y + r);
  }
  function stand(o) {
    let proxy = proxyOf.get(o);
    if (!proxy) {
      proxy = o.clone(false);
      proxy.material = depthOnly;
      proxy.matrixAutoUpdate = false;
      proxyOf.set(o, proxy);
    }
    proxy.matrix.copy(o.matrixWorld);
    proxy.matrixWorld.copy(o.matrixWorld);
    // updateWorldMatrix (unlike the render's updateMatrixWorld) leaves a skinned mesh's bind inverse alone.
    if (o.isSkinnedMesh) {
      if (o.bindMode === THREE.AttachedBindMode) proxy.bindMatrixInverse.copy(o.matrixWorld).invert();
      else proxy.bindMatrixInverse.copy(o.bindMatrixInverse);
    }
    proxy.userData.frame = frame;
    if (!live.has(proxy)) { live.add(proxy); casters.add(proxy); }
    // Its footprint: the bounding sphere for a rigid part; for a skinned one the bind-pose sphere and every bone
    // with room for the flesh round it, so a swung arm or a stride stays inside.
    const g = o.geometry;
    if (!g.boundingSphere) g.computeBoundingSphere();
    sphere.copy(g.boundingSphere).applyMatrix4(o.matrixWorld);
    if (o.isSkinnedMesh && o.skeleton) {
      cover(sphere.center, sphere.radius * 1.25);
      for (const bone of o.skeleton.bones) cover(v.setFromMatrixPosition(bone.matrixWorld), 0.45);
    } else cover(sphere.center, sphere.radius);
  }
  /**
   * Stand in every visible mesh under `root` (`force`: even when the root itself is hidden, as a first-person body;
   * `takes`: its own materials take the moving shadows too).
   */
  function gather(root, force, takes) {
    if (!root) return;
    if (!force) for (let o = root; o; o = o.parent) if (o.visible === false) return;
    root.updateWorldMatrix(true, true);
    print = [Infinity, Infinity, -Infinity, -Infinity];
    const walk = (o) => {
      if (o !== root && o.visible === false) return;
      if (o.isMesh) {
        if (casts(o)) stand(o);
        if (takes && o.receiveShadow) { if (Array.isArray(o.material)) o.material.forEach(patch); else patch(o.material); }
      }
      for (const c of o.children) walk(c);
    };
    walk(root);
    if (print[0] <= print[2]) prints.push(print);
  }
  /** Merge the two footprints whose union adds the least area until at most BOXES remain. */
  function mergePrints() {
    while (prints.length > BOXES) {
      let best = Infinity, bi = 0, bj = 1;
      for (let i = 0; i < prints.length; i++) for (let j = i + 1; j < prints.length; j++) {
        const a = prints[i], b = prints[j];
        const area = (Math.max(a[2], b[2]) - Math.min(a[0], b[0])) * (Math.max(a[3], b[3]) - Math.min(a[1], b[1]))
          - (a[2] - a[0]) * (a[3] - a[1]) - (b[2] - b[0]) * (b[3] - b[1]);
        if (area < best) { best = area; bi = i; bj = j; }
      }
      const a = prints[bi], b = prints.splice(bj, 1)[0];
      a[0] = Math.min(a[0], b[0]); a[1] = Math.min(a[1], b[1]); a[2] = Math.max(a[2], b[2]); a[3] = Math.max(a[3], b[3]);
    }
  }
  /**
   * Redraw the moving shadows. `sun` = direction toward the light (null: none this frame), `focus` = where to centre
   * them (the camera), `player` = the local body (drawn even when hidden in first person), `roots` = what else moves,
   * `takers` = roots whose materials take the shadows too (patched once; do it before a fight, never in one).
   */
  function update(renderer, { sun, focus, player = null, roots = [], takers = [] }) {
    ready(renderer);
    uniforms.uActorOn.value = 0;
    uniforms.uActorBoxCount.value = 0;
    if (!sun || !focus || !renderer.shadowMap.enabled) {
      if (live.size) { for (const p of live) casters.remove(p); live.clear(); }
      return;
    }
    frame++;
    dir.copy(sun).normalize();
    up.set(0, 1, 0); if (Math.abs(dir.y) > 0.99) up.set(0, 0, 1);
    right.crossVectors(up, dir).normalize();
    top.crossVectors(dir, right).normalize();
    prints.length = 0;
    if (player) gather(player, true, false);
    for (const root of roots) gather(root, false, false);
    for (const root of takers) gather(root, false, true);
    for (const p of live) if (p.userData.frame !== frame) { live.delete(p); casters.remove(p); }
    if (!live.size || !prints.length) return;
    // The map: every footprint, clipped to REACH_HALF round the camera, on the smallest square that holds it at
    // TEXEL (wider texels only if the casters spread past 128 m), its corner snapped to whole texels so edges keep
    // still as things move.
    const fx = focus.dot(right), fy = focus.dot(top);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of prints) {
      p[0] = Math.max(p[0], fx - REACH_HALF); p[1] = Math.max(p[1], fy - REACH_HALF);
      p[2] = Math.min(p[2], fx + REACH_HALF); p[3] = Math.min(p[3], fy + REACH_HALF);
      if (p[0] >= p[2] || p[1] >= p[3]) continue;
      x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[2]); y1 = Math.max(y1, p[3]);
    }
    if (!(x0 < x1 && y0 < y1)) return;
    const pad = 6 * TEXEL, side = Math.max(x1 - x0, y1 - y0) + 2 * pad;
    size = SIZES.find(s => s * TEXEL >= side) || SIZES[SIZES.length - 1];
    const texel = Math.max(TEXEL, side / size), half = size * texel / 2;
    const cx = Math.round((x0 + x1) / 2 / texel) * texel, cy = Math.round((y0 + y1) / 2 / texel) * texel;
    centre.copy(right).multiplyScalar(cx).addScaledVector(top, cy).addScaledVector(dir, focus.dot(dir));
    eye.left = -half; eye.right = half; eye.top = half; eye.bottom = -half;
    eye.updateProjectionMatrix();
    eye.position.copy(centre).addScaledVector(dir, REACH);
    eye.up.copy(top);
    eye.lookAt(centre);
    eye.updateMatrixWorld();
    uniforms.uActorMatrix.value.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse);
    uniforms.uActorTexel.value = 1 / size;
    uniforms.uActorNormalBias.value = texel * 1.5;
    // Each footprint in map coordinates, grown by the filter's reach and the normal offset (about 5 texels).
    mergePrints();
    const grow = 6 * texel, u0 = cx - half, v0 = cy - half, span = 2 * half;
    let n = 0;
    for (const p of prints) {
      if (p[0] >= p[2] || p[1] >= p[3]) continue;
      boxes[n++].set((p[0] - grow - u0) / span, (p[1] - grow - v0) / span, (p[2] + grow - u0) / span, (p[3] + grow - v0) / span);
    }
    uniforms.uActorBoxCount.value = n;
    const target = targetOf(size);
    uniforms.uActorDepth.value = target.depthTexture;
    const previous = renderer.getRenderTarget(), autoClear = renderer.autoClear;
    const shadowAuto = renderer.shadowMap.autoUpdate;
    try {
      // The stand-ins cast nothing into the real shadow maps, and no map is redrawn in this pass.
      renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(target);
      renderer.autoClear = true;
      renderer.render(casters, eye);
      uniforms.uActorOn.value = 1;
    } finally {
      renderer.autoClear = autoClear;
      renderer.setRenderTarget(previous);
      renderer.shadowMap.autoUpdate = shadowAuto;
    }
  }
  /** Make every map size on the GPU now (behind the loading screen), so none is allocated mid-fight. */
  function prepare(renderer) {
    ready(renderer);
    if (!renderer.shadowMap.enabled) return;
    for (const s of SIZES) renderer.initRenderTarget(targetOf(s));
  }
  /**
   * Every patched material declares `uActorDepth` (a sampler2DShadow) whether or not shadows are drawn. Until its
   * depth texture has been uploaded with its compare mode, a draw that uses it is rejected by WebGL, and the mesh is
   * simply not drawn. POTATO never draws the pass, so the texture was never made and most of a map vanished into
   * the fog colour; on every other tier it was only made by the first frame's pass. Make the smallest one first.
   */
  let initialised = null;
  function ready(renderer) {
    if (initialised === renderer) return;
    initialised = renderer;
    renderer.initRenderTarget(targetOf(SIZES[0]));
  }
  return { receive, update, prepare, uniforms, get size() { return size; }, get casters() { return live.size; } };
}
