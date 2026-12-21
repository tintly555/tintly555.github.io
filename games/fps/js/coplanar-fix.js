/**
 * Coplanar faces of two different meshes (a wall's top under a floor laid over it, cladding on its frame, paving on
 * the terrain) have equal depth, so which one draws flips from pixel to pixel as the camera moves: they flash.
 *
 * Once per map, after it is built, this finds axis-aligned faces of different meshes that lie in the same plane,
 * face the same way and cover the same patch (the same test as tools/coplanar-audit.js), decides which of the two is
 * meant to be seen, and gives the other a depth bias (polygon offset) so it always loses the depth test. Nothing
 * moves and nothing recompiles: the bias is set on the GL state for that mesh's draws only (onBeforeRender /
 * onAfterRender), so a material shared with other meshes is untouched. Faces at different depths still sort as
 * before; the bias is a few depth steps, far below anything that can be seen.
 *
 * Which one is seen: the terrain always loses to what is laid on it; otherwise the mesh with more surface in that
 * plane wins (a floor over the wall tops under it, cladding over the frame behind it). A chain (A over B over C)
 * gets a deeper bias at each step.
 */
const CELL = 0.25, Q = 0.004, MIN_CELLS = 2;
/** Debug switch (`__zn.coplanar(false)`) to compare with the bias off. */
export const coplanarSwitch = { on: true };

export function fixCoplanar(THREE, root, { skip = null, dryRun = false } = {}) {
  const profile = [];
  const meshes = [];
  root.traverse((o) => {
    if (!o.isMesh || o.isBatchedMesh || o.isInstancedMesh || !o.geometry?.attributes?.position) return;
    if (skip && skip.has(o)) return;
    // Only what is drawn: hidden meshes and the bake-only ground copy (it lies exactly on the terrain) never fight.
    for (let q = o; q; q = q.parent) if (!q.visible || q.userData.bakeOnly) return;
    // A THREE.LOD draws one level at a time: test the finest, and its bias is copied to the others below.
    if (o.parent?.isLOD && o.parent.levels[0]?.object !== o) return;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    if (!m || m.visible === false || m.colorWrite === false) return;
    if (m.transparent && m.depthWrite === false) return;
    // Unlit backdrops (sky, planet, far skyline) are huge, far from everything, and cost most of the scan.
    if (m.isMeshBasicMaterial) {
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      if (o.geometry.boundingSphere.radius > 40) return;
    }
    let terr = false; for (let q = o; q; q = q.parent) if (q.name === "terrain") terr = true;
    meshes.push({ o, terr, level: 0 });
  });
  // plane key -> { tris: flat [mesh, corners, u0, u1, v0, v1, signed area] x n, box: Map(mesh -> extent in the plane) }
  const planes = new Map();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), n = new THREE.Vector3();
  meshes.forEach(({ o, terr }, mi) => {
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
      if (terr && ax !== 1) continue;
      const coord = ax === 0 ? a.x : ax === 1 ? a.y : a.z;
      const sgn = dbl ? 0 : (ax === 0 ? n.x : ax === 1 ? n.y : n.z) > 0 ? 1 : -1;
      const U = ax === 0 ? 1 : 0, V = ax === 2 ? 1 : 2;
      const P = [a, b, c].map((p) => [p.getComponent(U), p.getComponent(V)]);
      const u0 = Math.min(P[0][0], P[1][0], P[2][0]), u1 = Math.max(P[0][0], P[1][0], P[2][0]);
      const v0 = Math.min(P[0][1], P[1][1], P[2][1]), v1 = Math.max(P[0][1], P[1][1], P[2][1]);
      if ((u1 - u0) * (v1 - v0) > 40000) continue;                    // a sky shell
      const area = (P[1][0] - P[0][0]) * (P[2][1] - P[0][1]) - (P[1][1] - P[0][1]) * (P[2][0] - P[0][0]);
      for (const bucket of new Set([Math.floor(coord / Q), Math.floor(coord / Q + 0.5) + 1e6])) {
        for (const s of sgn === 0 ? [1, -1] : [sgn]) {
          const pk = ax + ":" + s + ":" + bucket;
          let plane = planes.get(pk);
          if (!plane) planes.set(pk, plane = { tris: [], box: new Map() });
          plane.tris.push(mi, P, u0, u1, v0, v1, area);
          const bx = plane.box.get(mi);
          if (!bx) plane.box.set(mi, [u0, u1, v0, v1]);
          else { if (u0 < bx[0]) bx[0] = u0; if (u1 > bx[1]) bx[1] = u1; if (v0 < bx[2]) bx[2] = v0; if (v1 > bx[3]) bx[3] = v1; }
        }
      }
    }
  });
  // Only a plane where two meshes' extents overlap can fight: rasterize just those.
  const d = (p, q, x, y) => (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]);
  const fights = [];
  for (const plane of planes.values()) {
    if (plane.box.size < 2) continue;
    const ids = [...plane.box.keys()], boxes = [...plane.box.values()];
    let overlap = false;
    for (let i = 0; i < boxes.length && !overlap; i++) for (let j = i + 1; j < boxes.length; j++) {
      if (meshes[ids[i]].terr && meshes[ids[j]].terr) continue;
      const A = boxes[i], B = boxes[j];
      if (A[0] < B[1] && B[0] < A[1] && A[2] < B[3] && B[2] < A[3]) { overlap = true; break; }
    }
    if (!overlap) continue;
    const cells = new Map(), owned = new Map(), pairs = new Map(), t = plane.tris;
    for (let k = 0; k < t.length; k += 7) {
      const mi = t[k], P = t[k + 1], u0 = t[k + 2], u1 = t[k + 3], v0 = t[k + 4], v1 = t[k + 5], area = t[k + 6];
      let mine = 0;
      for (let iu = Math.floor(u0 / CELL); iu <= Math.floor(u1 / CELL); iu++) for (let iv = Math.floor(v0 / CELL); iv <= Math.floor(v1 / CELL); iv++) {
        const x = (iu + 0.5) * CELL, y = (iv + 0.5) * CELL;
        const w0 = d(P[1], P[2], x, y), w1 = d(P[2], P[0], x, y), w2 = d(P[0], P[1], x, y);
        if (!(area > 0 ? w0 >= 0 && w1 >= 0 && w2 >= 0 : w0 <= 0 && w1 <= 0 && w2 <= 0)) continue;
        mine++;
        const ck = iu * 100003 + iv, prev = cells.get(ck);
        if (prev === undefined) { cells.set(ck, mi); continue; }
        if (prev === mi) continue;
        const key = Math.min(prev, mi) * 65536 + Math.max(prev, mi);
        pairs.set(key, (pairs.get(key) || 0) + 1);
      }
      if (mine) owned.set(mi, (owned.get(mi) || 0) + mine);
    }
    fights.push({ owned, pairs });
    if (dryRun) profile.push({ tris: t.length / 7, cells: [...owned.values()].reduce((x, y) => x + y, 0), meshes: [...owned.keys()].slice(0, 6).map((i) => { const m = [].concat(meshes[i].o.material)[0]; return (m.name || m.type) + (meshes[i].terr ? '/terrain' : ''); }) });
  }
  // Loser edges: the hidden mesh must sit deeper than the one shown.
  const edges = [];
  for (const { owned, pairs } of fights) for (const [key, cells] of pairs) {
    if (cells < MIN_CELLS) continue;
    const A = Math.floor(key / 65536), B = key % 65536, ma = meshes[A], mb = meshes[B];
    let show, hide;
    if (ma.terr && mb.terr) continue;                  // terrain chunks meet edge to edge
    if (ma.terr !== mb.terr) { show = ma.terr ? B : A; hide = ma.terr ? A : B; }
    else {
      const sa = owned.get(A) || 0, sb = owned.get(B) || 0;
      // Ties: the later-built mesh is the thing laid on top.
      if (sa > sb || (sa === sb && A > B)) { show = A; hide = B; } else { show = B; hide = A; }
    }
    edges.push([show, hide]);
  }
  for (let pass = 0; pass < 6; pass++) {
    let changed = false;
    for (const [show, hide] of edges) {
      const want = meshes[show].level + 1;
      if (meshes[hide].level < want && want <= 6) { meshes[hide].level = want; changed = true; }
    }
    if (!changed) break;
  }
  if (dryRun) return { profile: profile.sort((x, y) => y.cells - x.cells).slice(0, 12), planes: planes.size, fights: fights.length };
  let biased = 0;
  const targets = [];
  for (const entry of meshes) {
    if (!entry.level) continue;
    if (entry.o.parent?.isLOD) for (const l of entry.o.parent.levels) targets.push({ o: l.object, level: entry.level });
    else targets.push(entry);
  }
  for (const { o, level } of targets) {
    if (!o.isMesh) continue;
    if (o.userData.coplanarBias === level) continue;
    const before = o.onBeforeRender, after = o.onAfterRender;
    const factor = level, units = level * 2;
    const saved = new WeakMap();
    o.onBeforeRender = function (renderer, scene, camera, geometry, material, group) {
      saved.set(material, [material.polygonOffset, material.polygonOffsetFactor, material.polygonOffsetUnits]);
      if (!coplanarSwitch.on) { before.call(this, renderer, scene, camera, geometry, material, group); return; }
      material.polygonOffset = true;
      material.polygonOffsetFactor = Math.max(material.polygonOffsetFactor, factor);
      material.polygonOffsetUnits = Math.max(material.polygonOffsetUnits, units);
      before.call(this, renderer, scene, camera, geometry, material, group);
    };
    o.onAfterRender = function (renderer, scene, camera, geometry, material, group) {
      after.call(this, renderer, scene, camera, geometry, material, group);
      const s = saved.get(material);
      if (s) [material.polygonOffset, material.polygonOffsetFactor, material.polygonOffsetUnits] = s;
    };
    o.userData.coplanarBias = level;
    biased++;
  }
  return { meshes: meshes.length, pairs: edges.length, biased };
}
