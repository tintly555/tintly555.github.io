/*
 * World detail. Real things have no knife edges, no faceted round parts and no perfectly even surface, and those three
 * are most of what makes a scene read as "low poly with textures". This pass fixes them for every map at once, after
 * the map is built and before its sun is baked (so the shadows are drawn from the finished shapes):
 *
 *   detailBox(THREE, w, h, d, tile)   a box with its edges rounded over (a 2-4 cm radius on props), UVs in metres
 *                                      like the kit's boxes, same six material groups as BoxGeometry.
 *   refineWorld(THREE, root, skip)    walks a map: plain boxes become detailBoxes, cylinders, cones and spheres get
 *                                      enough sides that their outline stays round, and lit opaque surfaces get
 *                                      surface relief (see patchSurface).
 *
 * Big boxes (walls, floors, slabs over 6 m) keep their edges: they meet other boxes, and a rounded joint would show as
 * a groove where two pieces of one wall touch.
 */
const TAU = Math.PI * 2;
/** One switch for every patched material (the debug hook turns the relief off to measure it). */
export const reliefSwitch = { value: 1 };

/** Edge radius for a box of this size: 0 when it should stay sharp. */
export function bevelRadius(w, h, d) {
  const lo = Math.min(w, h, d), hi = Math.max(w, h, d);
  if (lo < 0.024 || hi > 6) return 0;
  return Math.min(0.035, Math.max(0.004, lo * 0.12));
}

/**
 * A box with its edges rounded over: each face is inset by `radius`, a strip joins every pair of faces and a triangle
 * closes every corner. The strip's normals run from one face's to the other's, so the edge shades round (it catches a
 * highlight along its length) for 44 triangles, where three's RoundedBoxGeometry spends 108 on the same look.
 * Same six material groups and face order as BoxGeometry (+x, -x, +y, -y, +z, -z); a strip or corner belongs to the
 * first of its faces. `uvFrom(face, u, v)` maps BoxGeometry's 0..1 face coordinates to the texture; by default one
 * tile covers `tile` metres, as `boxUv` in pvp-maps.js does.
 */
export function detailBox(THREE, w, h, d, tile = 3, uvFrom = null, radius = bevelRadius(w, h, d)) {
  if (!(radius > 0)) return null;
  const A = [w / 2, h / 2, d / 2], B = A.map((a) => a - radius), dims = [w, h, d];
  const faceOf = (axis, sign) => axis * 2 + (sign > 0 ? 0 : 1);
  // BoxGeometry's face coordinates: [u axis, u from +end?, v axis, v from +end?] (v = 1 at the top edge).
  const FACE_UV = [[2, true, 1, false], [2, false, 1, false], [0, false, 2, true], [0, false, 2, false], [0, false, 1, false], [0, true, 1, false]];
  const faceUv = (f, p) => {
    const [ua, uFlip, va, vFlip] = FACE_UV[f];
    let u = (p[ua] + A[ua]) / dims[ua], v = (p[va] + A[va]) / dims[va];
    if (uFlip) u = 1 - u;
    if (vFlip) v = 1 - v;
    u = Math.min(1, Math.max(0, u)); v = Math.min(1, Math.max(0, v));
    if (uvFrom) return uvFrom(f, u, v);
    const du = dims[ua], dv = dims[va];
    return [u * du / tile, v * dv / tile];
  };
  const perFace = [[], [], [], [], [], []];   // [position, normal] triples per owning face
  const normalOf = (axis, sign) => { const n = [0, 0, 0]; n[axis] = sign; return n; };
  const tri = (f, verts) => {
    // Wind counter-clockwise seen from outside (along the mean normal).
    const [a, b, c] = verts;
    const e1 = [0, 1, 2].map((k) => b[0][k] - a[0][k]), e2 = [0, 1, 2].map((k) => c[0][k] - a[0][k]);
    const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const n = [0, 1, 2].map((k) => a[1][k] + b[1][k] + c[1][k]);
    perFace[f].push(...(cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] >= 0 ? [a, b, c] : [a, c, b]));
  };
  const quad = (f, p0, p1, p2, p3) => { tri(f, [p0, p1, p2]); tri(f, [p0, p2, p3]); };
  for (let axis = 0; axis < 3; axis++) for (const sign of [1, -1]) {
    const f = faceOf(axis, sign), n = normalOf(axis, sign), i = (axis + 1) % 3, j = (axis + 2) % 3;
    const P = (si, sj) => { const p = [0, 0, 0]; p[axis] = sign * A[axis]; p[i] = si * B[i]; p[j] = sj * B[j]; return [p, n]; };
    quad(f, P(-1, -1), P(1, -1), P(1, 1), P(-1, 1));
  }
  for (let ai = 0; ai < 3; ai++) for (let aj = ai + 1; aj < 3; aj++) for (const si of [1, -1]) for (const sj of [1, -1]) {
    const ak = 3 - ai - aj, ni = normalOf(ai, si), nj = normalOf(aj, sj);
    const f = Math.min(faceOf(ai, si), faceOf(aj, sj));
    const P = (onI, sk) => { const p = [0, 0, 0]; p[ai] = si * (onI ? A[ai] : B[ai]); p[aj] = sj * (onI ? B[aj] : A[aj]); p[ak] = sk * B[ak]; return [p, onI ? ni : nj]; };
    quad(f, P(true, -1), P(true, 1), P(false, 1), P(false, -1));
  }
  for (const sx of [1, -1]) for (const sy of [1, -1]) for (const sz of [1, -1]) {
    const S = [sx, sy, sz];
    const P = (axis) => { const p = [0, 1, 2].map((k) => S[k] * (k === axis ? A[k] : B[k])); return [p, normalOf(axis, S[axis])]; };
    tri(faceOf(0, sx), [P(0), P(1), P(2)]);
  }
  const count = perFace.reduce((t, l) => t + l.length, 0);
  const pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), uv = new Float32Array(count * 2);
  const g = new THREE.BufferGeometry();
  let k = 0;
  for (let f = 0; f < 6; f++) {
    const start = k;
    for (const [p, n] of perFace[f]) {
      pos.set(p, k * 3); nor.set(n, k * 3);
      uv.set(faceUv(f, p), k * 2);
      k++;
    }
    g.addGroup(start, k - start, f);
  }
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.userData.detailBox = true;
  return g;
}

/** The per-face UV rectangle of a BoxGeometry (after any rescaling), so its replacement maps the texture the same. */
function boxFaceUv(geometry) {
  const uv = geometry.attributes.uv, groups = geometry.groups;
  if (!uv || !geometry.index || groups.length !== 6) return null;
  const index = geometry.index;
  const rects = [];
  for (const gr of groups) {
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    let a = null, b = null;
    for (let k = gr.start; k < gr.start + gr.count; k++) {
      const i = index.getX(k), u = uv.getX(i), v = uv.getY(i);
      u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v);
    }
    // BoxGeometry's first vertex of each face is its (0, 1) corner; a mirrored rescale keeps that order.
    const first = gr.start, i0 = index.getX(first);
    a = uv.getX(i0); b = uv.getY(i0);
    rects.push({ u0: a === u0 ? u0 : u1, u1: a === u0 ? u1 : u0, v0: b === v1 ? v0 : v1, v1: b === v1 ? v1 : v0 });
  }
  return rects;
}

/** Sides a round part needs for its outline to stay round: one every ~4 cm of circumference, 12 to 64. */
const roundSides = (r, old) => Math.max(old, Math.min(64, Math.max(12, Math.ceil(TAU * r / 0.04))));

/**
 * Surface relief for a lit opaque material: a fine grain bent into the shading normal (worn concrete, paint over
 * metal, the grain of a plank) and broad smudges in the roughness, both in world space so they never stretch with a
 * texture. The grain fades out where it would be finer than a pixel, so it never shimmers.
 */
const RELIEF_VERT_PARS = /* glsl */ `
varying vec3 vReliefW;
`;
const RELIEF_VERT = /* glsl */ `
{
	vec4 rw = vec4( transformed, 1.0 );
	#ifdef USE_INSTANCING
	rw = instanceMatrix * rw;
	#endif
	vReliefW = ( modelMatrix * rw ).xyz;
}
`;
const RELIEF_FRAG_PARS = /* glsl */ `
varying vec3 vReliefW;
uniform float uReliefAmp;
uniform float uReliefOn;
float reliefHash( vec3 p ) { p = fract( p * 0.3183099 + 0.1 ); p *= 17.0; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
// Value noise with its gradient.
vec4 reliefNoise( vec3 x ) {
	vec3 i = floor( x ), f = fract( x );
	vec3 u = f * f * ( 3.0 - 2.0 * f ), du = 6.0 * f * ( 1.0 - f );
	float a = reliefHash( i ), b = reliefHash( i + vec3( 1, 0, 0 ) ), c = reliefHash( i + vec3( 0, 1, 0 ) ), d = reliefHash( i + vec3( 1, 1, 0 ) );
	float e = reliefHash( i + vec3( 0, 0, 1 ) ), f1 = reliefHash( i + vec3( 1, 0, 1 ) ), g = reliefHash( i + vec3( 0, 1, 1 ) ), h = reliefHash( i + vec3( 1, 1, 1 ) );
	float k0 = a, k1 = b - a, k2 = c - a, k3 = e - a, k4 = a - b - c + d, k5 = a - c - e + g, k6 = a - b - e + f1, k7 = - a + b + c - d + e - f1 - g + h;
	return vec4( k0 + k1 * u.x + k2 * u.y + k3 * u.z + k4 * u.x * u.y + k5 * u.y * u.z + k6 * u.z * u.x + k7 * u.x * u.y * u.z,
		du * vec3( k1 + k4 * u.y + k6 * u.z + k7 * u.y * u.z, k2 + k5 * u.z + k4 * u.x + k7 * u.z * u.x, k3 + k6 * u.x + k5 * u.y + k7 * u.x * u.y ) );
}
`;
const RELIEF_ROUGH = /* glsl */ `
float reliefPx = length( fwidth( vReliefW ) );   // metres a pixel covers here: past its size a detail costs nothing
if ( uReliefOn > 0.5 && reliefPx < 0.15 ) {
	// Smudges: half-metre patches a little glossier or duller, as handling, weather and dust leave any surface.
	float sm = reliefNoise( vReliefW * 1.7 ).x * 0.6 + reliefNoise( vReliefW * 5.3 + 7.1 ).x * 0.4;
	roughnessFactor = clamp( roughnessFactor * mix( 0.84 + 0.32 * sm, 1.0, smoothstep( 0.08, 0.15, reliefPx ) ), 0.04, 1.0 );
}
`;
const RELIEF_NORMAL = /* glsl */ `
if ( uReliefOn > 0.5 && reliefPx < 0.025 ) {
	// Grain at 2.5 cm and 8 mm. Each octave fades once a pixel covers half a cell.
	float px = reliefPx;
	vec4 n1 = reliefNoise( vReliefW * 40.0 ), n2 = px < 0.008 ? reliefNoise( vReliefW * 125.0 + 3.7 ) : vec4( 0.0 );
	float f1 = 1.0 - smoothstep( 0.0125, 0.025, px ), f2 = 1.0 - smoothstep( 0.004, 0.008, px );
	// The slope of the grain (the noise gradient is up to about 1.5): a few degrees, more on rough surfaces.
	vec3 g = ( n1.yzw * f1 * 0.05 + n2.yzw * f2 * 0.03 ) * uReliefAmp * ( 0.35 + 0.65 * roughnessFactor );
	vec3 gv = ( viewMatrix * vec4( g, 0.0 ) ).xyz;
	normal = normalize( normal - ( gv - dot( gv, normal ) * normal ) );
}
`;

export function patchSurface(m) {
  if (m.userData.relief || m.userData.noRelief) return;
  if (!(m.isMeshStandardMaterial) || m.transparent || m.alphaTest > 0 || !m.visible || m.userData.liquid) return;
  if (m.emissiveIntensity > 0.01 && (m.emissive.r + m.emissive.g + m.emissive.b) > 0.05) return;
  if (m.wireframe || m.colorWrite === false) return;
  m.userData.relief = true;
  // Polished things (glass-smooth metal, gold) take far less grain than concrete.
  const amp = m.metalness > 0.6 && m.roughness < 0.35 ? 0.25 : 1;
  const compile = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (shader, renderer) => {
    if (compile) compile.call(m, shader, renderer);
    if (!shader.fragmentShader.includes("#include <normal_fragment_maps>") || !shader.fragmentShader.includes("#include <roughnessmap_fragment>")) return;
    if (!shader.vertexShader.includes("#include <project_vertex>")) return;
    shader.uniforms.uReliefAmp = { value: amp };
    shader.uniforms.uReliefOn = reliefSwitch;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\n" + RELIEF_VERT_PARS)
      .replace("#include <project_vertex>", "#include <project_vertex>\n" + RELIEF_VERT);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\n" + RELIEF_FRAG_PARS)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n" + RELIEF_ROUGH)
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n" + RELIEF_NORMAL);
  };
  m.customProgramCacheKey = () => key + "/relief-2";
  m.needsUpdate = true;
}

/**
 * Refine everything under `root` except the subtrees in `skip` (a Set). Geometry is swapped in place (shared
 * geometries once); returns counts for the debug hook.
 */
export function refineWorld(THREE, root, skip, { relief = true } = {}) {
  const swapped = new Map(), stats = { boxes: 0, round: 0, materials: 0, kept: 0 };
  const swap = (g) => {
    if (swapped.has(g)) return swapped.get(g);
    let out = null;
    const p = g.parameters;
    if (g.type === "BoxGeometry" && p && p.widthSegments === 1 && p.heightSegments === 1 && p.depthSegments === 1) {
      const rects = boxFaceUv(g);
      if (rects) {
        out = detailBox(THREE, p.width, p.height, p.depth, 1, (f, u, v) => {
          const r = rects[f];
          return [r.u0 + (r.u1 - r.u0) * u, r.v1 + (r.v0 - r.v1) * (1 - v)];
        });
        if (out) stats.boxes++;
      }
    } else if ((g.type === "CylinderGeometry" || g.type === "ConeGeometry") && p) {
      const r = Math.max(p.radiusTop ?? 0, p.radiusBottom ?? p.radius ?? 0);
      const sides = roundSides(r, p.radialSegments);
      // Deliberately coarse shapes (a 6-sided bolt head, a 7-sided cone tree) are drawn that way on purpose.
      if (sides > p.radialSegments && p.radialSegments >= 8) {
        out = g.type === "ConeGeometry"
          ? new THREE.ConeGeometry(p.radius, p.height, sides, p.heightSegments, p.openEnded, p.thetaStart, p.thetaLength)
          : new THREE.CylinderGeometry(p.radiusTop, p.radiusBottom, p.height, sides, p.heightSegments, p.openEnded, p.thetaStart, p.thetaLength);
        copyUvScale(g, out);
        stats.round++;
      }
    } else if (g.type === "SphereGeometry" && p && p.widthSegments >= 8) {
      const sides = roundSides(p.radius, p.widthSegments);
      if (sides > p.widthSegments) {
        out = new THREE.SphereGeometry(p.radius, sides, Math.max(p.heightSegments, Math.ceil(sides / 2)), p.phiStart, p.phiLength, p.thetaStart, p.thetaLength);
        copyUvScale(g, out);
        stats.round++;
      }
    }
    swapped.set(g, out);
    return out;
  };
  const materials = new Set();
  const walk = (o) => {
    if (skip && skip.has(o)) return;
    if (o.isMesh && !o.isSkinnedMesh && o.visible !== false && !o.userData.noDetail) {
      const list = Array.isArray(o.material) ? o.material : [o.material];
      const shown = list.some((m) => m && m.visible !== false && m.colorWrite !== false);
      if (shown && o.geometry && !o.morphTargetInfluences) {
        const g = swap(o.geometry);
        if (g) {
          // Ray tests and bounds still see the same box.
          o.geometry = g;
          g.computeBoundingSphere();
          g.computeBoundingBox();
        } else stats.kept++;
        if (relief && (o.receiveShadow || o.castShadow)) for (const m of list) if (m) materials.add(m);
      }
    }
    for (const c of o.children) walk(c);
  };
  walk(root);
  for (const m of materials) { const before = m.userData.relief; patchSurface(m); if (!before && m.userData.relief) stats.materials++; }
  return stats;
}

function copyUvScale(from, to) {
  const a = from.attributes.uv, b = to.attributes.uv;
  if (!a || !b) return;
  let su = 0, sv = 0;
  for (let i = 0; i < a.count; i++) { su = Math.max(su, Math.abs(a.getX(i))); sv = Math.max(sv, Math.abs(a.getY(i))); }
  if (Math.abs(su - 1) < 1e-4 && Math.abs(sv - 1) < 1e-4) return;
  for (let i = 0; i < b.count; i++) b.setXY(i, b.getX(i) * su, b.getY(i) * sv);
  b.needsUpdate = true;
}

/** For the kit's merged batches: a rounded box, or null to keep the plain one. */
export function batchBox(THREE, w, h, d, tile) {
  return detailBox(THREE, w, h, d, tile);
}
