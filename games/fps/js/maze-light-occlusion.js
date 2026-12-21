/**
 * Maze walls block light (Zombie Arena).
 *
 * The maze lamps have no shadow maps, so a lamp lit the floor and walls of the corridor on the far side of a wall.
 * The maze is a grid of walls that run from the floor to the ceiling, so whether a wall stands between a lamp and a
 * surface is a 2D question: walk the grid cells along the line from the lamp to the surface and stop at the first
 * wall edge crossed. That is exact (doorways and corridor bends light correctly, with the hard edge a small lamp
 * casts), needs no shadow map, and costs a few texel reads per light only where the light reaches.
 *
 * The walls round the camera live in a SIZE x SIZE cell texture: R = wall on the cell's west edge (x = cell line),
 * G = wall on its north edge (z = cell line). It is rebuilt only when the camera has moved far from its centre or
 * the maze seed changes: walls never move.
 *
 * Every point and spot light is tested, so the torch, muzzle flashes and other players' lights stop at walls too.
 */
const SIZE = 64;

const PARS = /* glsl */ `
uniform sampler2D uMazeOcc;
uniform float uMazeOn, uMazeCell;
uniform vec2 uMazeOrigin;
float mazeWallAt( ivec2 c, int edge ) {
	if ( c.x < 0 || c.y < 0 || c.x >= ${SIZE} || c.y >= ${SIZE} ) return 0.0;
	vec4 t = texelFetch( uMazeOcc, c, 0 );
	return edge == 0 ? t.r : t.g;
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
	vec2 a = L.xz / uMazeCell - uMazeOrigin;
	vec2 b = P.xz / uMazeCell - uMazeOrigin;
	vec2 d = b - a;
	ivec2 cell = ivec2( floor( a ) );
	ivec2 goal = ivec2( floor( b ) );
	ivec2 stp = ivec2( d.x > 0.0 ? 1 : -1, d.y > 0.0 ? 1 : -1 );
	vec2 inv = 1.0 / max( abs( d ), vec2( 1e-6 ) );
	vec2 fa = a - floor( a );
	vec2 tMax = vec2( d.x > 0.0 ? 1.0 - fa.x : fa.x, d.y > 0.0 ? 1.0 - fa.y : fa.y ) * inv;
	for ( int k = 0; k < 32; k ++ ) {
		if ( cell == goal ) return 1.0;
		if ( tMax.x < tMax.y ) {
			if ( tMax.x > 1.0 ) return 1.0;
			int lx = stp.x > 0 ? cell.x + 1 : cell.x;
			if ( mazeWallAt( ivec2( lx, cell.y ), 0 ) > 0.5 ) return 0.0;
			cell.x += stp.x; tMax.x += inv.x;
		} else {
			if ( tMax.y > 1.0 ) return 1.0;
			int ly = stp.y > 0 ? cell.y + 1 : cell.y;
			if ( mazeWallAt( ivec2( cell.x, ly ), 1 ) > 0.5 ) return 0.0;
			cell.y += stp.y; tMax.y += inv.y;
		}
	}
	return 1.0;
}
`;

const POINT_LINE = "light.color *= getDistanceAttenuation( lightDistance, pointLight.distance, pointLight.decay );";
const SPOT_LINE = "light.color *= getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay );";

export function createMazeLightOcclusion(THREE, { cellSize, cellsPerChunk, grid }) {
  const data = new Uint8Array(SIZE * SIZE * 4);
  const texture = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat, THREE.UnsignedByteType);
  texture.magFilter = texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  const uniforms = {
    uMazeOcc: { value: texture },
    uMazeOn: { value: 0 },
    uMazeCell: { value: cellSize },
    uMazeOrigin: { value: new THREE.Vector2() },
  };

  const base = THREE.ShaderChunk.lights_pars_begin;
  const ok = base.includes(POINT_LINE) && base.includes(SPOT_LINE);
  if (!ok) console.error("[maze-light] three's lights_pars_begin has changed; maze walls will not block light");
  const chunk = ok ? PARS + base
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
      shader.fragmentShader = shader.fragmentShader.replace("#include <lights_pars_begin>", chunk);
    };
    m.customProgramCacheKey = () => key + "/maze-light-1";
    m.needsUpdate = true;
  }

  // The world cell (GX, GY) and the walls on its west and north edges. A chunk builds the walls on both of its
  // border lines, so a border wall stands if either neighbour has it.
  function walls(GX, GY) {
    const n = cellsPerChunk;
    const cx = Math.floor(GX / n), cz = Math.floor(GY / n);
    const gx = GX - cx * n, gy = GY - cz * n;
    const g = grid(cx, cz);
    const west = g.vert[gx][gy] || (gx === 0 && grid(cx - 1, cz).vert[n][gy]);
    const north = g.horiz[gx][gy] || (gy === 0 && grid(cx, cz - 1).horiz[gx][n]);
    return [west, north];
  }

  let ox = Infinity, oz = Infinity, seed = null, enabled = true;
  function rebuild(ix, iz) {
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const [w, nth] = walls(ix + x, iz + y);
        const i = (y * SIZE + x) * 4;
        data[i] = w ? 255 : 0;
        data[i + 1] = nth ? 255 : 0;
      }
    }
    texture.needsUpdate = true;
    ox = ix; oz = iz;
    uniforms.uMazeOrigin.value.set(ix, iz);
  }

  return {
    patch,
    /** Patch every lit material under `root`. */
    patchTree(root) { root.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) patch(m); }); },
    /** Call each frame on maze maps with the camera position and the maze seed; recentres when needed. */
    update(x, z, mazeSeed) {
      uniforms.uMazeOn.value = enabled ? 1 : 0;
      const cx = Math.floor(x / cellSize), cz = Math.floor(z / cellSize);
      if (mazeSeed !== seed || Math.abs(cx - (ox + SIZE / 2)) > SIZE / 4 || Math.abs(cz - (oz + SIZE / 2)) > SIZE / 4) {
        seed = mazeSeed;
        rebuild(cx - SIZE / 2, cz - SIZE / 2);
      }
    },
    off() { uniforms.uMazeOn.value = 0; },
    /** Debug: compare with the wall test off (`__zn.mazeLight(false)`). */
    setEnabled(on) { enabled = !!on; uniforms.uMazeOn.value = enabled ? 1 : 0; },
    uniforms,
  };
}
