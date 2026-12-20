// Collision audit for the PVP maps (paste into the page with ?debug=1, after a map is built).
// audit({ half, halfZ = half }) returns { holes, ghosts }. Use the playable half-extents.
//   holes  — clusters of visible solid surface, at body height above whatever floor is under them, that no
//            collision box covers (walk-through scenery);
//   ghosts — boxes whose reachable side faces stand mostly in empty air (invisible walls).
window.audit = (opts = {}) => {
  const THREE = __zn.THREE, H = opts.half ?? 104, Z = opts.halfZ ?? H, STEP = opts.step ?? 0.15, MARGIN = opts.margin ?? 0.2;
  const boxes = __zn.boxes();
  const CELL = 2, grid = new Map(), k2 = (i, k) => (i + 4096) * 8192 + (k + 4096);
  boxes.forEach((b, idx) => {
    for (let i = Math.floor((b[0] - 0.6) / CELL); i <= Math.floor((b[3] + 0.6) / CELL); i++)
      for (let k = Math.floor((b[2] - 0.6) / CELL); k <= Math.floor((b[5] + 0.6) / CELL); k++) {
        const kk = k2(i, k); let a = grid.get(kk); if (!a) grid.set(kk, a = []); a.push(idx);
      }
  });
  const near = (x, z) => grid.get(k2(Math.floor(x / CELL), Math.floor(z / CELL))) || [];
  const gcache = new Map();
  const ground = (x, z) => { const kk = Math.round(x * 4) * 100000 + Math.round(z * 4); let g = gcache.get(kk); if (g === undefined) { g = __zn.ground(x, z); gcache.set(kk, g); } return g; };
  const floorAt = (x, y, z) => { let f = ground(x, z); for (const i of near(x, z)) { const b = boxes[i]; if (x >= b[0] && x <= b[3] && z >= b[2] && z <= b[5] && b[4] <= y + 0.05 && b[4] > f) f = b[4]; } return f; };
  const covered = (x, y, z, m, skip = -1) => { for (const i of near(x, z)) { if (i === skip) continue; const b = boxes[i]; if (x >= b[0] - m && x <= b[3] + m && z >= b[2] - m && z <= b[5] + m && y >= b[1] - m && y <= b[4] + m) return true; } return false; };
  const V = 0.25, vk = (x, y, z) => ((Math.floor(y / V) + 512) * 2048 + (Math.floor(z / V) + 1024)) * 2048 + (Math.floor(x / V) + 1024);
  const occ = new Set();
  const B = 0.4, bk = (x, y, z) => [Math.floor(x / B), Math.floor(y / B), Math.floor(z / B)].join(",");
  const bad = new Map();
  const camKids = new Set(); __zn.camera.traverse((o) => camKids.add(o));
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), p = new THREE.Vector3(), M = new THREE.Matrix4(), IM = new THREE.Matrix4();
  let samples = 0;
  // Batched plants: [geometry index range, instance matrix] per live instance (trunks are solid, leaves are not).
  const batchedRanges = (o) => {
    const out = [], info = o._instanceInfo || [], range = {};
    for (let i = 0; i < info.length; i++) {
      if (info[i] && info[i].active === false) continue;
      let gid; try { gid = o.getGeometryIdAt(i); } catch (e) { continue; }
      if (gid == null || gid < 0) continue;
      const r = o.getGeometryRangeAt(gid, range), m4 = new THREE.Matrix4(); o.getMatrixAt(i, m4);
      out.push([r.indexStart ?? r.start, r.indexCount ?? r.count, m4]);
    }
    return out;
  };
  // Straight after a build nothing may have been drawn yet: bring every world matrix up to date first, or
  // decoration is sampled at the origin and the boxes round it read as invisible walls.
  __zn.scene.updateMatrixWorld(true);
  __zn.scene.traverse((o) => {
    if (!o.isMesh || camKids.has(o) || !o.geometry?.attributes?.position) return;
    let vis = true; for (let q = o; q; q = q.parent) if (!q.visible) vis = false;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    if (!m || m.visible === false || m.colorWrite === false) return;
    if (o.userData?.wallBox || m.name === "proxy") return;                         // a collider is not something you see
    const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox();
    const span = Math.max(g.boundingBox.max.x - g.boundingBox.min.x, g.boundingBox.max.z - g.boundingBox.min.z);
    // Shader-drawn surfaces (molten iron in a runner, flame) are seen, so a box round them is no invisible wall;
    // the sky dome and cloud layers are far too big to be anything you stand next to.
    const shaderSurface = m.type === "ShaderMaterial" || m.type === "RawShaderMaterial";
    if (shaderSurface && (o.renderOrder >= 1e6 || span > 150 || g.boundingBox.max.y - g.boundingBox.min.y > 150)) return;
    // A heightfield is already the floor. Small edge chunks and their LOD
    // skirts can be narrower than 40 m and still use the same floor proxy.
    if (o.parent?.parent?.name === "terrain" || (m.userData?.footstepSurface === "gravel" && span >= 40)) return;
    // Glass, unlit and LOD-hidden things are real surfaces for the invisible-wall test, never walk-through holes.
    const seeOnly = !vis || shaderSurface || m.userData?.liquid || m.type === "MeshBasicMaterial" || (m.transparent && m.depthWrite === false);
    if (o.isInstancedMesh && !opts.foliage) return;
    if (m.alphaTest > 0 && !opts.foliage) return;                                 // leaf cards and grass: neither wall nor hole
    const solid = !seeOnly && !(m.alphaTest > 0) && !o.isInstancedMesh;
    const name = m.name || m.userData?.footstepSurface || m.type;
    const pos = g.attributes.position, idx = g.index;
    const jobs = [];
    if (o.isBatchedMesh) for (const [start, count, m4] of batchedRanges(o)) jobs.push([start, start + count, new THREE.Matrix4().multiplyMatrices(o.matrixWorld, m4)]);
    else if (o.isInstancedMesh) for (let s = 0; s < o.count; s++) { o.getMatrixAt(s, IM); jobs.push([0, idx ? idx.count : pos.count, new THREE.Matrix4().multiplyMatrices(o.matrixWorld, IM)]); }
    else jobs.push([0, idx ? idx.count : pos.count, o.matrixWorld]);
    for (const [t0, t1, MW] of jobs) {
      M.copy(MW);
      for (let t = t0; t + 2 < t1; t += 3) {
        const i0 = idx ? idx.getX(t) : t, i1 = idx ? idx.getX(t + 1) : t + 1, i2 = idx ? idx.getX(t + 2) : t + 2;
        a.fromBufferAttribute(pos, i0).applyMatrix4(M); b.fromBufferAttribute(pos, i1).applyMatrix4(M); c.fromBufferAttribute(pos, i2).applyMatrix4(M);
        if (Math.max(a.x, b.x, c.x) < -H || Math.min(a.x, b.x, c.x) > H || Math.max(a.z, b.z, c.z) < -Z || Math.min(a.z, b.z, c.z) > Z) continue;
        const L = Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)), N = Math.max(1, Math.ceil(L / (solid ? STEP : V * 0.9)));
        for (let u = 0; u <= N; u++) for (let v = 0; v <= N - u; v++) {
          const wu = u / N, wv = v / N, ww = 1 - wu - wv;
          p.set(a.x * ww + b.x * wu + c.x * wv, a.y * ww + b.y * wu + c.y * wv, a.z * ww + b.z * wu + c.z * wv);
          if (Math.abs(p.x) > H || Math.abs(p.z) > Z) continue;
          samples++;
          occ.add(vk(p.x, p.y, p.z));
          if (!solid) continue;
          const gy = ground(p.x, p.z);
          if (p.y < gy + 0.35) continue;
          const f = floorAt(p.x, p.y, p.z), h = p.y - f;
          if (h < 0.35 || h > 1.7) continue;
          if (covered(p.x, p.y, p.z, MARGIN)) continue;
          const key = bk(p.x, p.y, p.z); let e = bad.get(key);
          if (!e) bad.set(key, e = { n: 0, mats: {} });
          e.n++; e.mats[name] = (e.mats[name] || 0) + 1;
        }
      }
    }
  });
  // Cluster the uncovered voxels (26-connected).
  const seen = new Set(), holes = [];
  for (const key of bad.keys()) {
    if (seen.has(key)) continue;
    const stack = [key], cl = { vox: 0, n: 0, min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9], mats: {} };
    seen.add(key);
    while (stack.length) {
      const kk = stack.pop(), [x, y, z] = kk.split(",").map(Number), e = bad.get(kk);
      cl.vox++; cl.n += e.n;
      for (const [mm, c2] of Object.entries(e.mats)) cl.mats[mm] = (cl.mats[mm] || 0) + c2;
      cl.min = [Math.min(cl.min[0], x), Math.min(cl.min[1], y), Math.min(cl.min[2], z)];
      cl.max = [Math.max(cl.max[0], x), Math.max(cl.max[1], y), Math.max(cl.max[2], z)];
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
        const nk = [x + dx, y + dy, z + dz].join(",");
        if (bad.has(nk) && !seen.has(nk)) { seen.add(nk); stack.push(nk); }
      }
    }
    if (cl.vox >= (opts.minVox ?? 3)) holes.push(cl);
  }
  holes.sort((p1, p2) => p2.vox - p1.vox);
  const fmtHole = (h) => `${h.vox}v x ${(h.min[0] * B).toFixed(1)}..${((h.max[0] + 1) * B).toFixed(1)} y ${(h.min[1] * B).toFixed(1)}..${((h.max[1] + 1) * B).toFixed(1)} z ${(h.min[2] * B).toFixed(1)}..${((h.max[2] + 1) * B).toFixed(1)} ${Object.entries(h.mats).sort((m1, m2) => m2[1] - m1[1]).slice(0, 3).map(([mm]) => mm).join(",")}`;
  // Invisible walls: reachable side-face samples of each box with no visible surface within ~0.4 m.
  const visNear = (x, y, z) => {
    if (Math.abs(y - ground(x, z)) < 0.4) return true;
    const ix = Math.floor(x / V), iy = Math.floor(y / V), iz = Math.floor(z / V);
    for (let dx = -2; dx <= 2; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -2; dz <= 2; dz++)
      if (occ.has(((iy + dy + 512) * 2048 + (iz + dz + 1024)) * 2048 + (ix + dx + 1024))) return true;
    return false;
  };
  const ghosts = [];
  boxes.forEach((bx, i) => {
    if (Math.abs((bx[0] + bx[3]) / 2) > H || Math.abs((bx[2] + bx[5]) / 2) > Z) return;
    let empty = 0, total = 0;
    const S = 0.3;
    const faces = [[0, -1], [3, 1], [2, -1], [5, 1]];
    for (const [ax, sgn] of faces) {
      const alongX = ax === 2 || ax === 5, fixed = bx[ax], from = alongX ? bx[0] : bx[2], to = alongX ? bx[3] : bx[5];
      for (let u = from + S / 2; u < to; u += S) {
        const x = alongX ? u : fixed + sgn * 0.01, z = alongX ? fixed + sgn * 0.01 : u;
        if (Math.abs(x) > H || Math.abs(z) > Z) continue;                         // past the map's edge: unreachable
        const ox =alongX ? x : fixed + sgn * 0.4, oz = alongX ? fixed + sgn * 0.4 : z;
        const fl = floorAt(ox, bx[4] - 0.01, oz);
        const y0 = Math.max(bx[1], fl + 0.35), y1 = Math.min(bx[4], fl + 1.7);
        for (let y = y0 + S / 2; y < y1; y += S) {
          if (covered(ox, y, oz, 0.02, i)) continue;                    // the outside is inside another box: not reachable
          if (y < ground(ox, oz) + 0.05) continue;
          total++;
          if (!visNear(x, y, z)) empty++;
        }
      }
    }
    if (empty * S * S >= (opts.minGhost ?? 0.6)) ghosts.push({ i, box: bx, empty: +(empty * S * S).toFixed(1), frac: +(empty / Math.max(1, total)).toFixed(2) });
  });
  ghosts.sort((g1, g2) => g2.empty - g1.empty);
  window._audit = { holes, ghosts, samples };
  return { samples, holes: holes.length, ghosts: ghosts.length, topHoles: holes.slice(0, opts.top ?? 40).map(fmtHole), topGhosts: ghosts.slice(0, opts.top ?? 40).map((gh) => `${gh.empty}m2 ${gh.frac} [${gh.box.map((v) => v.toFixed(1)).join(" ")}]`) };
};
"audit ready";
