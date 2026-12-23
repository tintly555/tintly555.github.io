/**
 * Balloons of the Zombie Arena maze, as things and not as furniture. Each is a light body that wants to rise, on a string:
 * it bobs, drifts on the air, gives way to whoever walks into it, knocks against walls, ceilings and other balloons, and
 * bursts when a bullet goes through it. Some have come off their weight and sit against the ceiling.
 *
 * Where they start is decided with the rest of the room (props of the kind "balloon"), so everybody has the same ones;
 * what happens to them after that is each player's own.
 */
const MAX = 72, SEGMENTS = 5, R = .165, TALL = 1.24, REACH = 26;
const INKS = [0xb23a34, 0xd0a03a, 0x3f74ac, 0xc9c5b8, 0x9a5a88, 0x4f9a6a, 0xd0703a];

export function createMazeBalloons(THREE, { scene, world, patch, burst, sound }) {
  const list = [], popped = new Set();
  let skins = null, strings = null, clock = 0;
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), D = new THREE.Vector3(), ink = new THREE.Color();

  /** Both meshes exist from the start of a maze, so nothing is compiled when the first balloon comes into view. */
  function begin() {
    popped.clear();
    if (skins) return;
    const ball = new THREE.SphereGeometry(1, 22, 16), at = ball.attributes.position;
    // A drop, not a sphere: drawn in toward the knot.
    for (let k = 0; k < at.count; k++) { const y = at.getY(k), q = y < 0 ? 1 - .2 * y * y * -y : 1, w = y < -.96 ? .3 : q * (y < 0 ? 1 - .16 * -y : 1); at.setXYZ(k, at.getX(k) * w, y < 0 ? y * 1.1 : y, at.getZ(k) * w); }
    ball.computeVertexNormals();
    const rubber = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .26, metalness: 0 }), thread = new THREE.MeshStandardMaterial({ color: 0x8f8b80, roughness: .9 });
    for (const m of [rubber, thread]) m.userData._cachedShared = m.userData.keepTexture = true;
    skins = new THREE.InstancedMesh(ball, rubber, MAX); strings = new THREE.InstancedMesh(new THREE.CylinderGeometry(.0032, .0032, 1, 4, 1, true), thread, MAX * SEGMENTS);
    for (const m of [skins, strings]) { m.name = "maze balloons"; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.userData.maze = true; m.receiveShadow = m === skins; m.castShadow = m === skins; patch(m); scene.add(m); }
    skins.setColorAt(0, ink.setHex(0xffffff));
    hideFrom(0);
  }
  function hideFrom(n) {
    M.makeScale(0, 0, 0);
    // One of each always goes to the graphics card, too small to see: its shader is ready before the first fight.
    skins.count = Math.max(1, n); strings.count = Math.max(1, n * SEGMENTS);
    if (!n) { skins.setMatrixAt(0, M); strings.setMatrixAt(0, M); }
  }

  /** The balloons of a chunk that has just been built, or of some of its rooms (`ids`). */
  function add(c, ids) {
    c.props.forEach((p) => {
      if (p.kind !== "balloon" || p.flip) return;
      const home = c.room[p.cell]; if (ids && !ids.includes(home)) return;
      const id = p.x.toFixed(2) + "," + p.z.toFixed(2) + "," + (c.rooms[home]?.turns || 0); if (popped.has(id)) return;
      const v = p.v || 0, rest = 1.55 + (v % 3) * .3, loose = v % 4 === 3, y = loose ? world.ceilingAt(p.x, p.z) - R * TALL - .01 : p.y + rest;
      const b = { id, home, chunk: c.cx + "," + c.cz, ink: INKS[v % INKS.length], rest, loose, x: p.x, y, z: p.z, vx: 0, vy: 0, vz: 0, lx: 0, lz: 0, seed: v * 1.7 + p.x, rope: [], boxes: null, bx: 1e9, bz: 0, long: loose ? 1.1 : rest + .1 };
      for (let s = 0; s <= SEGMENTS; s++) { const h = y - R * TALL - b.long * s / SEGMENTS; b.rope.push(p.x, h, p.z, p.x, h, p.z); }
      list.push(b);
    });
  }
  function drop(cx, cz) { const key = cx + "," + cz; for (let k = list.length - 1; k >= 0; k--) if (list[k].chunk === key) list.splice(k, 1); }

  /** Some rooms of a chunk have become others: their balloons go with them. */
  function swap(c, ids) { const key = c.cx + "," + c.cz; for (let k = list.length - 1; k >= 0; k--) { const b = list[k]; if (b.chunk === key && ids.includes(b.home)) list.splice(k, 1); else b.boxes = null, b.bx = 1e9; } add(c, ids); }

  /** Push a balloon out of a body: the line from (x, y0, z) up to y1, `r` thick, going at (vx, vz). */
  function shove(b, x, y0, y1, z, r, vx, vz) {
    const y = Math.max(y0, Math.min(y1, b.y)), dx = b.x - x, dy = (b.y - y) * .8, dz = b.z - z, d = Math.hypot(dx, dy, dz), want = r + R; if (d >= want) return;
    const k = d < 1e-4 ? 0 : 1 / d, nx = d < 1e-4 ? 1 : dx * k, ny = dy * k, nz = dz * k, deep = want - d;
    b.x += nx * deep * .7; b.y += ny * deep * .7; b.z += nz * deep * .7;
    const into = (b.vx - vx) * nx + b.vy * ny + (b.vz - vz) * nz;
    if (into < 0) { b.vx -= nx * into * 1.45; b.vy -= ny * into * 1.45; b.vz -= nz * into * 1.45; }
    // Carried along a little with whoever pushes it.
    b.vx += (vx - b.vx) * .12; b.vz += (vz - b.vz) * .12;
  }

  function step(b, dt, bodies) {
    // Air: slow, never quite still, and about the same for balloons that are close together.
    const wx = .16 * Math.sin(clock * .23 + b.x * .31) + .05 * Math.sin(clock * 1.1 + b.seed), wz = .16 * Math.cos(clock * .19 + b.z * .29) + .05 * Math.cos(clock * .9 + b.seed), drag = Math.exp(-1.9 * dt);
    b.vx = wx + (b.vx - wx) * drag; b.vz = wz + (b.vz - wz) * drag; b.vy *= Math.exp(-2.3 * dt);
    const floor = world.supportAt(b.x, b.z, b.y), roof = world.ceilingAt(b.x, b.z);
    // The higher it goes the more string it has to carry: that is what holds it at its height.
    b.vy += (b.loose ? 1.5 : Math.max(-3, Math.min(1.5, (floor + b.rest - b.y) * 5))) * dt;
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    for (const q of bodies) if (Math.abs(q.x - b.x) < 1 && Math.abs(q.z - b.z) < 1) shove(b, q.x, q.y + .25, q.y + (q.h || 1.6), q.z, q.r || .32, q.vx || 0, q.vz || 0);
    for (const o of list) {
      if (o === b || Math.abs(o.x - b.x) > 2 * R || Math.abs(o.z - b.z) > 2 * R) continue;
      const dx = b.x - o.x, dy = (b.y - o.y) / TALL, dz = b.z - o.z, d = Math.hypot(dx, dy, dz) || 1e-3; if (d >= 2 * R) continue;
      const k = (2 * R - d) / d / 2, rel = ((b.vx - o.vx) * dx + (b.vy - o.vy) * dy + (b.vz - o.vz) * dz) / d;
      b.x += dx * k; b.y += dy * k; b.z += dz * k; o.x -= dx * k; o.y -= dy * k; o.z -= dz * k;
      if (rel < 0) { const j = rel * .85 / d; b.vx -= dx * j; b.vy -= dy * j; b.vz -= dz * j; o.vx += dx * j; o.vy += dy * j; o.vz += dz * j; }
    }
    // Walls and furniture. The boxes near it are looked up again only when it has gone somewhere else.
    if (Math.abs(b.x - b.bx) > .5 || Math.abs(b.z - b.bz) > .5) { b.boxes = []; b.bx = b.x; b.bz = b.z; world.eachBox(b.x, b.z, (q) => { if (q.min.x < b.x + 1 && q.max.x > b.x - 1 && q.min.z < b.z + 1 && q.max.z > b.z - 1) b.boxes.push(q); }); }
    for (const { min, max } of b.boxes) {
      const qx = Math.max(min.x, Math.min(b.x, max.x)), qy = Math.max(min.y, Math.min(b.y, max.y)), qz = Math.max(min.z, Math.min(b.z, max.z)); let dx = b.x - qx, dy = (b.y - qy) / TALL, dz = b.z - qz, d = Math.hypot(dx, dy, dz);
      if (d >= R) continue;
      if (d < 1e-5) {   // right inside: out by the nearest side
        const ways = [[b.x - min.x, -1, 0], [max.x - b.x, 1, 0], [b.z - min.z, 0, -1], [max.z - b.z, 0, 1]].sort((p, q) => p[0] - q[0])[0];
        b.x += ways[1] * (ways[0] + R); b.z += ways[2] * (ways[0] + R); continue;
      }
      dx /= d; dy /= d; dz /= d; b.x += dx * (R - d); b.y += dy * (R - d) * TALL; b.z += dz * (R - d);
      const into = b.vx * dx + b.vy * dy + b.vz * dz; if (into < 0) { b.vx -= dx * into * 1.5; b.vy -= dy * into * 1.5; b.vz -= dz * into * 1.5; }
    }
    const h = R * TALL;
    if (b.y > roof - h) { b.y = roof - h; if (b.vy > 0) b.vy *= -.35; b.vx *= 1 - dt; b.vz *= 1 - dt; }
    if (b.y < floor + h) { b.y = floor + h; if (b.vy < 0) b.vy *= -.5; }
    // It tips over toward where it is going.
    b.lx += (b.vx * .3 - b.lx) * Math.min(1, dt * 5); b.lz += (b.vz * .3 - b.lz) * Math.min(1, dt * 5);
    string(b, dt, floor);
  }
  /** The string: points that remember where they were, held at their distance from each other. */
  function string(b, dt, floor) {
    const p = b.rope, len = b.long / SEGMENTS, g = 5.5 * dt * dt;
    for (let k = b.dead ? 0 : 1; k <= SEGMENTS; k++) {
      const o = k * 6; for (let q = 0; q < 3; q++) { const was = p[o + q]; p[o + q] += (p[o + q] - p[o + 3 + q]) * .94 - (q === 1 ? g : 0); p[o + 3 + q] = was; }
      if (p[o + 1] < floor + .006) { p[o + 1] = floor + .006; p[o] += (p[o + 3] - p[o]) * .5; p[o + 2] += (p[o + 5] - p[o + 2]) * .5; }
    }
    for (let pass = 0; pass < 4; pass++) {
      if (!b.dead) { p[0] = b.x - b.lx * .5 * R; p[1] = b.y - R * TALL * 1.05; p[2] = b.z - b.lz * .5 * R; }
      for (let k = 1; k <= SEGMENTS; k++) {
        const a = (k - 1) * 6, c = k * 6, dx = p[c] - p[a], dy = p[c + 1] - p[a + 1], dz = p[c + 2] - p[a + 2], d = Math.hypot(dx, dy, dz) || 1e-4, e = (d - len) / d, w = k === 1 && !b.dead ? 0 : .5;
        p[a] += dx * e * w; p[a + 1] += dy * e * w; p[a + 2] += dz * e * w; p[c] -= dx * e * (1 - w); p[c + 1] -= dy * e * (1 - w); p[c + 2] -= dz * e * (1 - w);
      }
    }
  }

  /**
   * Each frame. `eye`: where the camera is; `bodies`: whoever may walk into them, { x, y: feet, z, vx, vz }.
   */
  function update(dt, eye, bodies) {
    if (!skins) return;
    if (!list.length) { if (skins.count !== 1) hideFrom(0); return; }
    dt = Math.min(dt, .05); clock += dt;
    const n = Math.max(1, Math.ceil(dt / .0125)), near = [];
    for (let k = list.length - 1; k >= 0; k--) {
      const b = list[k], d = Math.hypot(b.x - eye.x, b.z - eye.z); if (d > REACH + 32) continue;
      if (b.dead && (b.dead -= dt) <= 0) { list.splice(k, 1); continue; }
      near.push([d, b]);
    }
    near.sort((a, b) => a[0] - b[0]); near.length = Math.min(near.length, MAX);
    for (const [d, b] of near) if (d < REACH) for (let s = 0; s < n; s++) { if (b.dead) string(b, dt / n, world.supportAt(b.x, b.z, b.y)); else step(b, dt / n, bodies); }
    let seg = 0;
    near.forEach(([, b], k) => {
      const dead = !!b.dead;
      Q.setFromUnitVectors(UP, D.set(b.lx, 1, b.lz).normalize()); M.compose(P.set(b.x, b.y, b.z), Q, dead ? S.set(0, 0, 0) : S.set(R, R * TALL, R)); skins.setMatrixAt(k, M); skins.setColorAt(k, ink.setHex(b.ink));
      for (let s = 0; s < SEGMENTS; s++) {
        const a = s * 6, c = a + 6, p = b.rope; D.set(p[a] - p[c], p[a + 1] - p[c + 1], p[a + 2] - p[c + 2]); const len = D.length() || 1e-4;
        Q.setFromUnitVectors(UP, D.multiplyScalar(1 / len)); M.compose(P.set((p[a] + p[c]) / 2, (p[a + 1] + p[c + 1]) / 2, (p[a + 2] + p[c + 2]) / 2), Q, S.set(1, len, 1)); strings.setMatrixAt(seg++, M);
      }
    });
    if (!near.length) { hideFrom(0); }
    else { skins.count = near.length; strings.count = seg; }
    skins.instanceMatrix.needsUpdate = strings.instanceMatrix.needsUpdate = true; if (skins.instanceColor) skins.instanceColor.needsUpdate = true;
  }

  function pop(b) {
    popped.add(b.id); b.dead = 6;   // the string lies there a while
    burst?.(b.x, b.y, b.z, b.ink); sound?.(b.x, b.y, b.z);
    // The bang pushes the ones round it away.
    for (const o of list) { if (o === b || o.dead) continue; const dx = o.x - b.x, dy = o.y - b.y, dz = o.z - b.z, d = Math.hypot(dx, dy, dz); if (d > 2.6 || d < 1e-3) continue; const k = 1.5 / (d * (.35 + d * d)); o.vx += dx * k; o.vy += dy * k * .6; o.vz += dz * k; }
  }
  /** A bullet from `o` along `d` (unit) as far as `far`: every balloon it goes through bursts. Returns how many. */
  function shoot(o, d, far) {
    let hits = 0;
    for (const b of list) {
      if (b.dead) continue;
      const x = b.x - o.x, y = b.y - o.y, z = b.z - o.z, t = x * d.x + y * d.y + z * d.z; if (t < 0 || t - R > far) continue;
      const px = x - d.x * t, py = (y - d.y * t) / TALL, pz = z - d.z * t; if (px * px + py * py + pz * pz > (R + .012) ** 2) continue;
      pop(b); hits++;
    }
    return hits;
  }

  return {
    begin, add, drop, swap, update, shoot, list,
    clear() { list.length = 0; popped.clear(); if (skins) { for (const m of [skins, strings]) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); m.dispose(); } skins = strings = null; } },
  };
}
