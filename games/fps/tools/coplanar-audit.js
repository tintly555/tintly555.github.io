// Coplanar overlap finder for the PVP maps (load into a ?debug=1 page after a map is built).
// Faces of two different meshes on the same axis-aligned plane (within ~2 mm), facing the same way (or either
// face double-sided), covering the same patch: those z-fight. coplanar({ cell = 0.25, minArea = 0.12, top = 40 })
// returns { meshes, tris, pairs, top: [{ area, plane, at, a, b }] } (a and b are material/footstep/#mesh index).
// Terrain chunk skirts and faces at y = 0 looking down are skipped. Same-mesh overlaps (inside one merged batch)
// are not reported.
window.coplanar = (opts = {}) => {
  const THREE = __zn.THREE, CELL = opts.cell ?? 0.25, Q = 0.004, minCells = Math.ceil((opts.minArea ?? 0.12) / (CELL * CELL));
  const camKids = new Set(); __zn.camera.traverse((o) => camKids.add(o));
  const meshes = [];
  __zn.scene.traverse((o) => {
    if (!o.isMesh || o.isBatchedMesh || o.isInstancedMesh || camKids.has(o) || !o.geometry?.attributes?.position) return;
    let vis = true; for (let q = o; q; q = q.parent) if (!q.visible) vis = false;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    if (!vis || !m || m.visible === false || m.colorWrite === false) return;
    if (m.transparent && m.depthWrite === false && !opts.glass) return;
    let terr = false; for (let q = o; q; q = q.parent) if (q.name === "terrain") terr = true;
    o.userData._terr = terr;
    meshes.push(o);
  });
  const planes = new Map();          // plane key -> Map(cell -> first mesh idx | list)
  const hits = new Map();            // "plane|a|b" -> { n, x, y, z }
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), n = new THREE.Vector3();
  let tris = 0;
  meshes.forEach((o, mi) => {
    o.updateWorldMatrix(true, false);
    const g = o.geometry, pos = g.attributes.position, idx = g.index, M = o.matrixWorld;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    const dbl = m.side === THREE.DoubleSide;
    const count = idx ? idx.count : pos.count;
    for (let i = 0; i + 2 < count; i += 3) {
      const ia = idx ? idx.getX(i) : i, ib = idx ? idx.getX(i + 1) : i + 1, ic = idx ? idx.getX(i + 2) : i + 2;
      a.fromBufferAttribute(pos, ia).applyMatrix4(M); b.fromBufferAttribute(pos, ib).applyMatrix4(M); c.fromBufferAttribute(pos, ic).applyMatrix4(M);
      e1.subVectors(b, a); e2.subVectors(c, a); n.crossVectors(e1, e2);
      const len = n.length(); if (len < 1e-8) continue; n.multiplyScalar(1 / len);
      let ax = -1; if (Math.abs(n.x) > 0.9995) ax = 0; else if (Math.abs(n.y) > 0.9995) ax = 1; else if (Math.abs(n.z) > 0.9995) ax = 2;
      if (ax < 0) continue;
      if (o.userData._terr && ax !== 1) continue;                                 // terrain chunk skirts
      tris++;
      const coord = ax === 0 ? a.x : ax === 1 ? a.y : a.z;
      if (ax === 1 && n.y < 0 && Math.abs(coord) < 0.02) continue;            // faces at y = 0 looking down
      const sgn = dbl ? 0 : (ax === 0 ? n.x : ax === 1 ? n.y : n.z) > 0 ? 1 : -1;
      const U = ax === 0 ? 1 : 0, V = ax === 2 ? 1 : 2;
      const P = [a, b, c].map((p) => [p.getComponent(U), p.getComponent(V)]);
      const u0 = Math.min(P[0][0], P[1][0], P[2][0]), u1 = Math.max(P[0][0], P[1][0], P[2][0]), v0 = Math.min(P[0][1], P[1][1], P[2][1]), v1 = Math.max(P[0][1], P[1][1], P[2][1]);
      if ((u1 - u0) * (v1 - v0) > 40000) continue;                                // a sky shell, the terrain skirt
      const d = (p, q, x, y) => (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]);
      const area = d(P[0], P[1], P[2][0], P[2][1]);
      for (const bucket of new Set([Math.floor(coord / Q), Math.floor(coord / Q + 0.5) + 1e6])) {
        for (const s of sgn === 0 ? [1, -1] : [sgn]) {
          const pk = ax + ":" + s + ":" + bucket;
          let cells = planes.get(pk); if (!cells) planes.set(pk, cells = new Map());
          for (let iu = Math.floor(u0 / CELL); iu <= Math.floor(u1 / CELL); iu++) for (let iv = Math.floor(v0 / CELL); iv <= Math.floor(v1 / CELL); iv++) {
            const x = (iu + 0.5) * CELL, y = (iv + 0.5) * CELL;
            const w0 = d(P[1], P[2], x, y), w1 = d(P[2], P[0], x, y), w2 = d(P[0], P[1], x, y);
            const inside = area > 0 ? w0 >= 0 && w1 >= 0 && w2 >= 0 : w0 <= 0 && w1 <= 0 && w2 <= 0;
            if (!inside) continue;
            const ck = iu * 100003 + iv, prev = cells.get(ck);
            if (prev === undefined) { cells.set(ck, mi); continue; }
            if (prev === mi) continue;
            const lo = Math.min(prev, mi), hi = Math.max(prev, mi), hk = ax + "|" + lo + "|" + hi + "|" + coord.toFixed(2);
            let h = hits.get(hk);
            if (!h) { const w = [0, 0, 0]; w[ax] = coord; w[U] = x; w[V] = y; hits.set(hk, h = { n: 0, at: w.map((v) => +v.toFixed(2)), ax: "xyz"[ax] }); }
            h.n++;
          }
        }
      }
    }
  });
  const clean = (t) => String(t || "").replace(/[^A-Za-z0-9 _\-.:]/g, "").slice(0, 28);
  const name = (o) => { const m = Array.isArray(o.material) ? o.material[0] : o.material; return clean(m.name || m.type) + "/" + clean(m.userData?.footstepSurface) + (o.userData._terr ? "/terrain" : "") + (o.name ? "/" + clean(o.name) : "") + "#" + meshes.indexOf(o); };
  const out = [...hits.entries()].filter(([, h]) => h.n >= minCells).sort((p, q) => q[1].n - p[1].n).map(([k, h]) => {
    const [, lo, hi] = k.split("|").map(Number);
    return { area: +(h.n * CELL * CELL).toFixed(2), plane: h.ax, at: h.at, a: name(meshes[lo]), b: name(meshes[hi]) };
  });
  return { meshes: meshes.length, tris, pairs: out.length, top: out.slice(0, opts.top ?? 40) };
};
