// Water interactions use world metres. A bridge above a river stays dry.
export function waterAt(bodies, x, y, z) {
  for (const body of bodies) if (body.wading(x, z, y)) return body;
  return null;
}

export function waterJumpSpeed(body, x, feet, z) {
  const rise = typeof body.exitRise === "function" ? body.exitRise(x,z) : body.exitRise;
  // Clear the local rim even from the bed. Include one half-step for
  // semi-implicit gravity at the slowest supported simulation rate.
  return Math.sqrt(28 * (Math.max(0, body.level() - feet) + Math.max(1.45, rise))) + .24;
}

// Send a single surface event on entry or exit, then space wakes by distance,
// not frames. The last wet point is still on the surface when leaving a bank.
export function wakeAt(actor, body, x, z, vy, t, sound) {
  const prev = actor.waterContact;
  if (!body && !prev) return;
  if (body !== prev?.body) {
    const entry = !!body;
    const water = body || prev.body, px = entry ? x : prev.x, pz = entry ? z : prev.z;
    const power = Math.min(1.8, .32 + Math.abs(vy) * .085);
    water.splash(px, pz, power, t);
    // Stepping from one pool into the one beside it is not another plunge.
    if (!(entry && prev)) sound?.({ x: px, y: water.level(), z: pz }, Math.min(1.25, power + .15), entry);
    actor.waterContact = entry ? { body, x, z, distance: 0, side: 1 } : null;
    return;
  }
  const dx = x - prev.x, dz = z - prev.z, d = Math.hypot(dx,dz);
  prev.distance += d;
  if (prev.distance >= .48 && d > 0) {
    const offset = prev.side * .12 / d;
    body.splash(x - dz*offset, z + dx*offset, .21, t);
    prev.side *= -1;
    prev.distance %= .48;
  }
  prev.x = x;
  prev.z = z;
}

// Heavy spent brass sinks. Lighter debris drifts back to the surface.
export function wetObject(bodies, item, previousY, dt, floats, sound) {
  const p = item.mesh.position, v = item.vel;
  const body = waterAt(bodies, p.x, p.y, p.z);
  if (!body || p.y > body.level()) {
    if (item.wet && p.y > item.wet.level() + .1) item.wet = null;
    return;
  }
  const level = body.level();
  if (previousY >= level && item.wet !== body) {
    body.splash(p.x, p.z, Math.min(.43, .08 + Math.abs(v.y) * .033));
    sound?.({ x: p.x, y: level, z: p.z });
    item.wet = body;
  }
  const drag = Math.exp(-dt * (floats ? 10.5 : 8));
  v.x *= drag; v.z *= drag;
  v.y = floats ? (v.y + (5.5 + (level - p.y) * 42) * dt) * drag : v.y * drag;
  if (item.rv) item.rv.multiplyScalar(drag);
  if (floats) item.spin *= drag;
  const bed = level - body.depth(p.x, p.z);
  if (p.y < bed + .02) { p.y = bed + .02; v.y = Math.max(0, v.y); }
}

// Resolve the first visible crossing only, after the nearest solid or actor
// has been determined. No splash behind an intervening player or wall.
export function waterShot(bodies, origin, dir, limit, strength, t) {
  let hit = null, distance = Infinity;
  for (const body of bodies) {
    const d = body.crossing(origin, dir, limit);
    if (d < distance && (d > 0 || dir.y < 0)) { hit = body; distance = d; }
  }
  const submerged = waterAt(bodies, origin.x, origin.y, origin.z);
  const startsWet = submerged && origin.y < submerged.level();
  if (!startsWet && !hit) return null;
  const start = startsWet ? 0 : distance;
  const reach = .45 + 1.55 * strength;
  const end = startsWet && hit ? distance : Infinity;
  const stop = end > start + reach ? start + reach : Infinity;
  if (hit && distance <= stop) hit.splash(origin.x + dir.x*distance, origin.z + dir.z*distance, strength, t);
  const travel = Math.min(limit, end, stop) - start;
  return { stop, factor: Math.exp(-2.3 * travel / reach), distance, hit };
}
