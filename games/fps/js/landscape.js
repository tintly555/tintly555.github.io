import { makeNoise, smooth } from "./terrain.js?v=20261220-shadow-v1";

// A continuous belt outside a rectangular playable area. Sample in world
// space so the ends meet and long courses don't stretch out the landforms.
export function ridgeline(THREE, { cx, cz, rx, rz, base, height, width, seed, rock, summit, snow = false }) {
  const noise = makeNoise(seed), rows = 22;
  const xyz = [], colors = [], indices = [];
  const low = new THREE.Color(rock), high = new THREE.Color(summit);
  const tint = new THREE.Color();
  for (let side = 0; side < 4; side++) {
    const alongX = side % 2 === 0, sign = side < 2 ? 1 : -1;
    const n = Math.min(240, Math.ceil(((alongX ? rx : rz) + width) * 2 / 4));
    for (let i = 0; i <= n; i++) {
      const u = 2*i/n - 1;
      for (let j = 0; j <= rows; j++) {
        const t = j / rows, d = t * width;
        const x = cx + sign * (rx + d) * (alongX ? u : 1);
        const z = cz + sign * (rz + d) * (alongX ? -1 : u);
        const ridge = noise.ridge2(x/58, z/58, 5);
        const detail = noise.fbm2(x/14,z/14,3);
        const rise = smooth(0,.78,t) * (1 - smooth(.81,1,t));
        const h = rise * (.27 + .79*ridge + .18*detail);
        const k = xyz.length / 3;
        xyz.push(x, base - 2 + height*h, z);
        tint.copy(low).lerp(high, smooth(snow ? .47 : .08, .78, h + detail*.21));
        tint.multiplyScalar(.81 + .32*ridge + .31*detail).toArray(colors, k*3);
        if (i && j) indices.push(k-rows-2,k-1,k, k-rows-2,k,k-rows-1);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.Float32BufferAttribute(xyz,3));
  geo.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const hills = new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true, roughness:1, side:THREE.DoubleSide}));
  hills.name = "Outer ridges";
  hills.raycast = () => {};
  return hills;
}
