/**
 * Shapes that do not follow the grid of the Zombie Arena maze: rolling ground, vaulted and tilted ceilings, rounded and
 * cut corners, walls that wave or lean, slanted screens, round columns.
 *
 * The maze's own model is cells and edges (maze-world.js). These lie on top of it as plain data on a room, so they can
 * go between threads:
 *   room.land  a height added to the floor            landAt(land, x, z)    metres
 *   room.roof  a ceiling below the room's flat one    roofAt(roof, x, z)    metres, absolute
 *   room.forms solid shapes: { t: "fill" | "screen" | "drum", ... }
 * One description makes the drawing, the bodies' collision boxes and the triangles bullets hit.
 */
const N = 15, CELL = 52 / N, HW = .21, U = .3;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), smooth = (v) => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };

// ── Ground ─────────────────────────────────────────────────────────────────────────────
/** Height of a room's ground above its floor level. Flat at every way in (`gates`: [x, z]). */
export function landAt(l, x, z) {
  let h;
  const mx = (l.x0 + l.x1) / 2, mz = (l.z0 + l.z1) / 2, hx = (l.x1 - l.x0) / 2, hz = (l.z1 - l.z0) / 2, a = l.a, b = l.b;
  switch (l.k) {
    case "hills": h = l.amp * (.5 + .5 * Math.sin(x * l.f + a + 1.3 * Math.sin(z * l.f * .7 + b)) * Math.cos(z * l.f * .9 + b + .8 * Math.sin(x * l.f * .6))) ** 1.5 + l.amp * .18 * (1 + Math.sin(x * l.f * 2.3 + z * l.f * 1.7 + a)); break;
    case "dunes": { const p = (x * Math.cos(a) + z * Math.sin(a)) * l.f + .9 * Math.sin((z * Math.cos(a) - x * Math.sin(a)) * l.f * .45 + b), t = p / 6.2832 - Math.floor(p / 6.2832), s = t < .7 ? smooth(t / .7) : smooth((1 - t) / .3); h = l.amp * s * (.65 + .35 * Math.sin((x - z) * l.f * .3 + b)); break; }
    case "mound": h = l.amp * smooth(1 - Math.hypot((x - mx) / hx, (z - mz) / hz) * 1.05); break;
    case "bowl": h = -l.amp * smooth(1.08 - Math.hypot((x - mx) / hx, (z - mz) / hz)); break;
    case "tilt": h = l.amp * clamp((l.ax ? (z - l.z0) / (l.z1 - l.z0) : (x - l.x0) / (l.x1 - l.x0)) * (l.rev ? -1 : 1) + (l.rev ? 1 : 0), 0, 1); break;
    case "wave": h = l.amp * (.5 - .5 * Math.cos((l.ax ? z - l.z0 : x - l.x0) * l.f)); break;
    case "lumps": h = l.amp * (Math.max(0, Math.sin(x * l.f + a)) * Math.max(0, Math.sin(z * l.f + b))) ** .8; break;
    // Round pools sunk in the floor, their sides shallow enough to walk out of.
    case "cups": h = 0; for (const c of l.cups) { const d = Math.hypot(x - c[0], z - c[1]) / c[2]; if (d < 1) h = Math.min(h, -c[3] * smooth((1 - d) * 1.7)); } break;
    // Dunes on one side, going down under the sea on the other.
    case "shore": { const t = (l.ax ? (z - l.z0) / (l.z1 - l.z0) : (x - l.x0) / (l.x1 - l.x0)), s = (l.rev ? 1 - t : t) + .05 * Math.sin((l.ax ? x : z) * .13 + a) + .02 * Math.sin((l.ax ? x : z) * .37 + b); h = s < .42 ? l.amp * .75 * smooth((.42 - s) / .3) * (.55 + .45 * Math.sin(x * .19 + a) * Math.cos(z * .23 + b)) : -l.amp * smooth((s - .42) / .34); break; }
    default: h = 0;
  }
  // `g[2]`: a wider place to keep flat.
  for (const g of l.gates) { const d = Math.max(0, Math.hypot(x - g[0], z - g[1]) - (g[2] || 0)); if (d < 4.6) h *= smooth((d - 1.15) / 3.45); }
  return h;
}

// ── Ceilings ───────────────────────────────────────────────────────────────────────────
/** Height of a room's shaped ceiling. It lifts over the doors in the walls (`gates`: [x, z, half width, axis of the wall, height]). */
export function roofAt(v, x, z) {
  const u = clamp((x - v.x0) / (v.x1 - v.x0), 0, 1) * 2 - 1, w = clamp((z - v.z0) / (v.z1 - v.z0), 0, 1) * 2 - 1, across = v.ax ? u : w, along = v.ax ? w : u, H = v.hi - v.lo;
  let h;
  switch (v.k) {
    case "barrel": h = v.lo + H * Math.sqrt(Math.max(0, 1 - across * across)); break;
    case "tent": h = v.hi - H * Math.abs(across); break;
    case "tilt": h = v.lo + H * (.5 + .5 * across); break;
    case "slope": h = v.lo + H * (.5 + .5 * along); break;
    case "dome": h = v.lo + H * Math.sqrt(Math.max(0, 1 - (u * u + w * w))); break;
    case "pyramid": h = v.hi - H * Math.max(Math.abs(u), Math.abs(w)); break;
    case "sag": h = v.hi - H * Math.exp(-(u * u + w * w) * 3.2); break;
    case "wave": h = v.lo + H * (.5 + .5 * Math.cos((v.ax ? z - v.z0 : x - v.x0) * v.f)); break;
    case "saw": { const p = (v.ax ? z - v.z0 : x - v.x0) / (CELL * 2), t = p - Math.floor(p); h = v.lo + H * (t < .92 ? t / .92 : (1 - t) / .08); break; }
    case "groin": { const p = CELL * v.per, s = ((x - v.x0) / p - Math.floor((x - v.x0) / p)) * 2 - 1, q = ((z - v.z0) / p - Math.floor((z - v.z0) / p)) * 2 - 1; h = v.lo + H * Math.sqrt(Math.max(0, 1 - Math.min(s * s, q * q))); break; }
    case "funnel": h = v.lo + H * clamp(1.25 - Math.hypot(u, w) * 1.25, 0, 1) ** 1.6; break;
    default: h = v.hi;
  }
  for (const g of v.gates) {
    const side = Math.abs((g[3] ? x : z) - (g[3] ? g[0] : g[1])) - g[2], off = Math.abs((g[3] ? z : x) - (g[3] ? g[1] : g[0]));
    if (side < .5 && off < 2.6 && h < g[4]) h += (g[4] - h) * smooth(1 - (side - .1) / .4) * smooth((2.6 - off) / 1.1);
  }
  return Math.min(h, v.hi);
}

/** What one room may have: is it one flat floor under one flat ceiling, a full rectangle? */
function flat(g, room) {
  if (!room.rect && room.cells.length !== room.w * room.h) return false;
  const i0 = room.cells[0];
  return room.cells.every((i) => g.level[i] === g.level[i0] && g.dir[i] < 0 && g.deck[i] < -900 && Math.abs(g.ceil[i] - g.ceil[i0]) < .01);
}
const rectOf = (g, room) => ({ x0: g.ox + room.x * CELL, z0: g.oz + room.y * CELL, x1: g.ox + (room.x + room.w) * CELL, z1: g.oz + (room.y + room.h) * CELL });

/** Every opening in the room's own walls: { i, s, a0, a1 (along the wall, metres), x, z, lo, hi, e }. */
export function openings(g, room, a) {
  const out = [];
  for (const i of room.cells) for (let s = 0; s < 4; s++) {
    const j = g.next(i, s), e = g.edge(i, s), p = j < 0 ? g.portalAt(i, s) : null;
    if (j >= 0 && (!e.wall || g.room[j] === room.id)) continue;
    const d = e && (e.door || e.cut); if (!d && !p || p?.open) continue;
    const x0 = g.ox + (i % N) * CELL, z0 = g.oz + ((i / N) | 0) * CELL, base = s < 2 ? z0 : x0;
    let u0 = .2, u1 = CELL - .2, lo = g.level[i] * U, hi = lo + 2.85;
    if (d && d.u0 !== undefined) { u0 = d.u0; u1 = d.u1; lo = d.lo; hi = d.hi; } else if (p) { lo = p.level * U; hi = lo + 2.85; }
    const mid = base + (u0 + u1) / 2, wall = s === 0 ? x0 + CELL : s === 1 ? x0 : s === 2 ? z0 + CELL : z0;
    out.push({ i, s, a0: base + u0, a1: base + u1, x: s < 2 ? wall : mid, z: s < 2 ? mid : wall, lo, hi, door: d && !p ? e.door : null, cut: d && !p ? e.cut : null });
  }
  return out;
}

/** Give a room ground that is not flat. */
export function makeLand(g, room, k, amp, r, o = {}) {
  if (!o.force && !flat(g, room)) return false;
  const q = o.rect || rectOf(g, room);
  room.land = { k, amp, f: o.f ?? r.range(.35, .7), a: o.a ?? r() * 6, b: o.b ?? r() * 6, ax: o.ax ?? (r.chance(.5) ? 1 : 0), rev: r.chance(.5), ...q, gates: openings(g, room).map((d) => [d.x, d.z]) };
  if (k === "wave") { const L = room.land.ax ? q.z1 - q.z0 : q.x1 - q.x0; room.land.f = Math.PI * 2 * Math.max(1, Math.round(L / r.range(5, 9))) / L; }
  return true;
}

/** Give a room a shaped ceiling, high enough over its doors. `lo` is the height of its lowest part above the floor. */
export function makeRoof(g, room, k, lo, r, o = {}) {
  if (!flat(g, room)) return false;
  const floor = g.level[room.cells[0]] * U, hi = g.ceil[room.cells[0]], q = rectOf(g, room), ways = openings(g, room);
  if (ways.some((d) => d.cut)) return false;
  if (hi - floor - lo < .35) return false;
  room.roof = { k, lo: floor + lo, hi, ax: o.ax ?? (room.w <= room.h ? 1 : 0), per: o.per ?? 1, f: o.f ?? Math.PI * 2 / r.pick([CELL, CELL * 1.5, CELL * 2]), ...q, gates: ways.map((d) => [d.x, d.z, (d.a1 - d.a0) / 2, d.s < 2 ? 0 : 1, Math.min(hi, Math.max(floor + 2.4, d.lo + Math.min(d.hi - d.lo, 2.9) + .06))]) };
  // An opening that ran up to the old ceiling stops under the new one.
  for (const d of ways) if (d.door) {
    let top = Infinity;
    for (const t of [.02, .5, .98]) for (const n of [-HW - .02, HW + .02, 0]) { const a = d.a0 + (d.a1 - d.a0) * t; top = Math.min(top, roofAt(room.roof, d.s < 2 ? d.x + n : a, d.s < 2 ? a : d.z + n)); }
    if (d.door.hi > top - .02) d.door.hi = Math.max(d.door.lo + 2.05, top - .02);
  }
  return true;
}

// ── Solid shapes ───────────────────────────────────────────────────────────────────────
const lowest = (g, room) => Math.min(...room.cells.map((i) => (g.pit[i] ? 1e9 : g.level[i] * U))) - (room.land ? 3 : 0);
/** Free stretches of the room's four walls: per side, [from, to] along it, clear of every opening by `gap`. */
export function freeWall(g, room, gap = .42) {
  const q = rectOf(g, room), ways = openings(g, room);
  return [0, 1, 2, 3].map((s) => {
    const lo = (s < 2 ? q.z0 : q.x0) + HW, hi = (s < 2 ? q.z1 : q.x1) - HW;
    let list = [[lo, hi]];
    for (const d of ways) if (d.s === s) list = list.flatMap(([a, b]) => [[a, Math.min(b, d.a0 - gap)], [Math.max(a, d.a1 + gap), b]].filter(([m, n]) => n - m > .3));
    return { s, lo, hi, list, ax: s < 2 ? 0 : 1, p: s === 0 ? q.x1 - HW : s === 1 ? q.x0 + HW : s === 2 ? q.z1 - HW : q.z0 + HW, dir: s === 0 || s === 2 ? -1 : 1 };
  });
}
/** Round, cut or fill in the corners of a room as far as its doors let them go. Returns how many. */
export function makeCorners(g, room, kind, r, big = 1) {
  if (!room.rect) return 0;
  const walls = freeWall(g, room), q = rectOf(g, room), y0 = lowest(g, room), y1 = Math.max(...room.cells.map((i) => g.ceil[i])), half = Math.min(q.x1 - q.x0, q.z1 - q.z0) / 2 - HW;
  let made = 0;
  for (const [sx, sz] of [[1, 3], [0, 3], [1, 2], [0, 2]]) {
    const A = walls[sz], B = walls[sx];   // A runs along x, B along z
    const left = sx === 1, top = sz === 3, fa = left ? A.list.find((l) => l[0] === A.lo) : A.list.find((l) => l[1] === A.hi), fb = top ? B.list.find((l) => l[0] === B.lo) : B.list.find((l) => l[1] === B.hi);
    if (!fa || !fb) continue;
    const R = Math.min(fa[1] - fa[0], fb[1] - fb[0], half * big); if (R < .55) continue;
    const S = [], put = (t, d) => S.push([left ? A.lo + t : A.hi - t, d, d]);
    if (kind === "round") for (let k = 0, n = Math.max(5, Math.ceil(R * 3.2)); k <= n; k++) { const a = k / n * Math.PI / 2; put(R - R * Math.cos(a), R - R * Math.sin(a)); }
    else if (kind === "scoop") for (let k = 0, n = Math.max(5, Math.ceil(R * 3.2)); k <= n; k++) { const a = k / n * Math.PI / 2; put(R * .72 * Math.sin(a), R * .72 * Math.cos(a)); }
    else if (kind === "steps") { const n = Math.max(2, Math.round(R / .7)); for (let k = 0; k < n; k++) { put(R * k / n, R * (1 - k / n)); put(R * (k + 1) / n, R * (1 - k / n)); } put(R, 0); }
    else { put(0, R); put(R, 0); }
    if (!left) S.reverse();
    (room.forms ||= []).push({ t: "fill", s: sz, ax: 1, p: A.p, dir: A.dir, S, y0, y1, soft: kind === "round" || kind === "scoop" ? 1 : 0 });
    made++;
  }
  return made;
}
/** Walls that come and go: "wave", "saw", "lean", "ribs", "bulge". `deep` metres at most. */
export function makeWalls(g, room, kind, deep, r, o = {}) {
  if (!room.rect) return 0;
  const y0 = lowest(g, room), y1 = Math.max(...room.cells.map((i) => g.ceil[i])), narrow = Math.min(room.w, room.h) * CELL - 2 * HW, D = Math.min(deep, (narrow - 1.55) / 2);
  if (D < .14) return 0;
  let made = 0;
  for (const w of freeWall(g, room, .5)) {
    const long = (w.ax ? room.w : room.h) >= (w.ax ? room.h : room.w); if (o.long && !long) continue;
    // Two walls that lean the same way make a passage that has slid sideways.
    const tip = w.s === 0 || w.s === 2 ? [0, D] : [D, 0];
    for (const [a, b] of w.list) {
      // Corners belong to makeCorners: keep a hand's breadth clear of them.
      const m = a === w.lo ? a + (kind === "lean" ? 0 : .06) : a, n = b === w.hi ? b - (kind === "lean" ? 0 : .06) : b, L = n - m; if (L < 1.1) continue;
      const S = [];
      if (kind === "wave") { const c = Math.max(1, Math.round(L / 3.2)), k = c * 12; for (let q = 0; q <= k; q++) { const d = D * (.5 - .5 * Math.cos(q / k * c * Math.PI * 2)); S.push([m + L * q / k, d, d]); } }
      else if (kind === "bulge") { const k = Math.max(8, Math.ceil(L * 2.5)); for (let q = 0; q <= k; q++) { const d = D * Math.sin(q / k * Math.PI) ** .7; S.push([m + L * q / k, d, d]); } }
      else if (kind === "saw") { const c = Math.max(1, Math.round(L / 1.9)); for (let q = 0; q < c; q++) { S.push([m + L * q / c, 0, 0], [m + L * (q + .82) / c, D, D]); } S.push([n, 0, 0]); }
      else if (kind === "ribs") { const c = Math.max(1, Math.round(L / 1.75)), t = .17; for (let q = 0; q <= c; q++) { const x = clamp(m + L * q / c, m + t, n - t); S.push([x - t, 0, 0], [x - t, D, D], [x + t, D, D], [x + t, 0, 0]); } }
      else if (kind === "lean") { S.push([m, 0, 0], [m, ...tip], [n, ...tip], [n, 0, 0]); }
      else if (kind === "niche") { const c = Math.max(1, Math.round(L / 2.3)), t = .3; S.push([m, 0, 0], [m, D, D]); for (let q = 0; q < c; q++) { const x0 = m + L * (q + .5) / c - .5, x1 = x0 + 1; S.push([x0, D, D], [x0 + t * .3, 0, 0], [x1 - t * .3, 0, 0], [x1, D, D]); } S.push([n, D, D], [n, 0, 0]); }
      (room.forms ||= []).push({ t: "fill", s: w.s, ax: w.ax, p: w.p, dir: w.dir, S, y0, y1, soft: kind === "wave" || kind === "bulge" ? 1 : 0 });
      made++;
    }
  }
  return made;
}
/** A free-standing wall along a line of points [[x, z], ...]. */
export function addScreen(g, room, P, { t = .24, high = 0, soft = 0, base = 0 } = {}) {
  const i0 = room.cells[0], y0 = g.level[i0] * U;
  (room.forms ||= []).push({ t: "screen", P, w: t, y0: y0 - (room.land ? 3 : 0) + base, y1: high ? y0 + high : Math.max(...room.cells.map((i) => g.ceil[i])) + .05, soft, high });
}
/** A turned shape standing at (x, z): Q = [[height, radius], ...] from the floor up. */
export function addDrum(g, room, x, z, y, Q, { sides = 0, turn = 0, c = null } = {}) {
  (room.forms ||= []).push({ t: "drum", x, z, y, Q, sides: sides || clamp(Math.ceil(9 + Math.max(...Q.map((q) => q[1])) * 14), 10, 30), turn, soft: sides ? 0 : 1, ...(c ? { c } : {}) });
}

/**
 * Every face of a room's shapes: face(pts, normals, uvs, form), four corners each, counter-clockwise from the front, uv in
 * metres along the surface and up from the floor.
 */
export function formFaces(forms, face) {
  const quad = (pts, nor, uv, form) => {
    const [a, b, c, d] = pts, e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], g = [c[0] - b[0], c[1] - b[1], c[2] - b[2]];
    let nx = e[1] * f[2] - e[2] * f[1], ny = e[2] * f[0] - e[0] * f[2], nz = e[0] * f[1] - e[1] * f[0];
    if (nx * nx + ny * ny + nz * nz < 1e-12) { nx = e[1] * g[2] - e[2] * g[1]; ny = e[2] * g[0] - e[0] * g[2]; nz = e[0] * g[1] - e[1] * g[0]; }
    const l = Math.hypot(nx, ny, nz); if (l < 1e-7) return;
    let sx = 0, sy = 0, sz = 0; for (const n of nor) { sx += n[0]; sy += n[1]; sz += n[2]; }
    if (nx * sx + ny * sy + nz * sz < 0) { pts = [d, c, b, a]; nor = [nor[3], nor[2], nor[1], nor[0]]; uv = [uv[6], uv[7], uv[4], uv[5], uv[2], uv[3], uv[0], uv[1]]; }
    face(pts, nor, uv, form);
  };
  for (const f of forms) {
    if (f.t === "block") continue;   // furniture: it draws itself
    if (f.t === "fill") {
      const { S, ax, p, dir } = f, H = f.y1 - f.y0, seg = [];
      const P = (a, d, y) => (ax ? [a, y, p + dir * d] : [p + dir * d, y, a]);
      for (let k = 0; k + 1 < S.length; k++) {
        // The normal faces into the room, on the side the wall was; flat within a segment, blended across soft ones.
        const [a0, d0, e0] = S[k], [a1, d1, e1] = S[k + 1], la = a1 - a0, ld = (d1 + e1 - d0 - e0) / 2, l = Math.hypot(la, ld) || 1, lean = ((d0 - e0) + (d1 - e1)) / 2 / H;
        let na = -ld / l, nd = la / l, ny = lean; if (la < 1e-6) { nd = 0; na = ld > 0 ? -1 : 1; ny = 0; }
        const m = Math.hypot(na, nd, ny) || 1; seg.push([na / m, ny / m, nd / m, l]);
      }
      const N3 = (s) => (ax ? [s[0], s[1], dir * s[2]] : [dir * s[2], s[1], s[0]]);
      let u = S[0][0];
      for (let k = 0; k + 1 < S.length; k++) {
        const s = seg[k], mix = (a, b) => { const v = [a[0] + b[0], a[1] + b[1], a[2] + b[2]], l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
        const na = f.soft && k ? mix(seg[k - 1], s) : s, nb = f.soft && k + 2 < S.length ? mix(s, seg[k + 1]) : s, [a0, d0, e0] = S[k], [a1, d1, e1] = S[k + 1], v = f.base ?? 0;
        quad([P(a0, d0, f.y0), P(a1, d1, f.y0), P(a1, e1, f.y1), P(a0, e0, f.y1)], [N3(na), N3(nb), N3(nb), N3(na)], [u, v, u + s[3], v, u + s[3], v + H, u, v + H], f);
        u += s[3];
      }
    } else if (f.t === "screen") {
      const { P, y0, y1 } = f, n = P.length, w = f.w / 2, H = y1 - y0, shut = Math.hypot(P[0][0] - P[n - 1][0], P[0][1] - P[n - 1][1]) < .01, dirs = [], off = [];
      for (let k = 0; k + 1 < n; k++) { const x = P[k + 1][0] - P[k][0], z = P[k + 1][1] - P[k][1], l = Math.hypot(x, z) || 1; dirs.push([x / l, z / l, l]); }
      for (let k = 0; k < n; k++) { const a = dirs[k - 1] || (shut ? dirs[n - 2] : dirs[k]), b = dirs[k] || (shut ? dirs[0] : dirs[k - 1]), x = a[1] + b[1], z = -a[0] - b[0], l = Math.hypot(x, z) || 1, c = Math.max(.35, (x * a[1] - z * a[0]) / l); off.push([x / l, z / l, w / c]); }
      let u = 0;
      for (let k = 0; k + 1 < n; k++) {
        const d = dirs[k], fl = [d[1], 0, -d[0]];
        for (const q of [1, -1]) {
          const A = [P[k][0] + off[k][0] * off[k][2] * q, P[k][1] + off[k][1] * off[k][2] * q], B = [P[k + 1][0] + off[k + 1][0] * off[k + 1][2] * q, P[k + 1][1] + off[k + 1][1] * off[k + 1][2] * q];
          const na = f.soft ? [off[k][0] * q, 0, off[k][1] * q] : [fl[0] * q, 0, fl[2] * q], nb = f.soft ? [off[k + 1][0] * q, 0, off[k + 1][1] * q] : na;
          quad([[A[0], y0, A[1]], [B[0], y0, B[1]], [B[0], y1, B[1]], [A[0], y1, A[1]]], [na, nb, nb, na], [u * q, 0, (u + d[2]) * q, 0, (u + d[2]) * q, H, u * q, H], f);
        }
        if (f.high) { const L = (j, q) => [P[j][0] + off[j][0] * off[j][2] * q, y1, P[j][1] + off[j][1] * off[j][2] * q], up = [0, 1, 0]; quad([L(k, 1), L(k + 1, 1), L(k + 1, -1), L(k, -1)], [up, up, up, up], [u, H, u + d[2], H, u + d[2], H + f.w, u, H + f.w], f); }
        u += d[2];
      }
      if (!shut) for (const [k, d, q] of [[0, dirs[0], -1], [n - 1, dirs[n - 2], 1]]) {
        const no = [d[0] * q, 0, d[1] * q], L = (y, s) => [P[k][0] + off[k][0] * off[k][2] * s, y, P[k][1] + off[k][1] * off[k][2] * s];
        quad([L(y0, 1), L(y0, -1), L(y1, -1), L(y1, 1)], [no, no, no, no], [0, 0, f.w, 0, f.w, H, 0, H], f);
      }
    } else {
      const { Q, sides, x, z, y, turn } = f;
      for (let k = 0; k + 1 < Q.length; k++) {
        const [h0, r0] = Q[k], [h1, r1] = Q[k + 1], l = Math.hypot(h1 - h0, r1 - r0) || 1, ny = (r0 - r1) / l, nr = (h1 - h0) / l;
        const at = (j, h, r) => { const a = turn + j / sides * Math.PI * 2; return [x + Math.cos(a) * r, y + h, z + Math.sin(a) * r]; }, no = (j) => { const a = turn + j / sides * Math.PI * 2; return nr ? [Math.cos(a) * nr, ny, Math.sin(a) * nr] : [0, r1 < r0 ? 1 : -1, 0]; };
        for (let j = 0; j < sides; j++) { const n0 = f.soft ? no(j) : no(j + .5), n1 = f.soft ? no(j + 1) : n0, R = Math.max(r0, r1), w = Math.PI * 2 / sides * R; quad([at(j, h0, r0), at(j + 1, h0, r0), at(j + 1, h1, r1), at(j, h1, r1)], [n0, n1, n1, n0], nr ? [j * w, h0, (j + 1) * w, h0, (j + 1) * w, h1, j * w, h1] : [j * w, r0, (j + 1) * w, r0, (j + 1) * w, r1, j * w, r1], f); }
      }
    }
  }
}

/** The boxes that keep bodies out of a room's shapes: put(x0, y0, z0, x1, y1, z1). Fine enough to slide along. */
export function formBoxes(forms, put) {
  for (const f of forms) {
    if (f.t === "block") { for (const b of f.b) put(...b); continue; }
    if (f.t === "fill") {
      const { S, ax, p, dir } = f;
      for (let k = 0; k + 1 < S.length; k++) {
        const [a0, d0, e0] = S[k], [a1, d1, e1] = S[k + 1], la = a1 - a0; if (la < 1e-4) continue;
        const lean = Math.max(Math.abs(d0 - e0), Math.abs(d1 - e1)) > .02, n = Math.max(1, Math.ceil(Math.max(la, 0) / (Math.abs(d1 - d0) > .03 ? .22 : 9)), Math.ceil(Math.abs(d1 - d0) / .22)), rows = lean ? Math.max(4, Math.ceil((f.y1 - f.y0) / .32)) : 1;
        for (let q = 0; q < n; q++) for (let v = 0; v < rows; v++) {
          const t = (q + .5) / n, h = (v + .5) / rows, d = (d0 + (d1 - d0) * t) * (1 - h) + (e0 + (e1 - e0) * t) * h; if (d < .02) continue;
          const A = a0 + la * q / n, B = a0 + la * (q + 1) / n, C = Math.min(p, p + dir * d), D = Math.max(p, p + dir * d), Y0 = f.y0 + (f.y1 - f.y0) * v / rows, Y1 = f.y0 + (f.y1 - f.y0) * (v + 1) / rows;
          if (ax) put(A, Y0, C, B, Y1, D); else put(C, Y0, A, D, Y1, B);
        }
      }
    } else if (f.t === "screen") {
      const { P, y0, y1 } = f, w = f.w / 2;
      for (let k = 0; k + 1 < P.length; k++) {
        const [ax, az] = P[k], [bx, bz] = P[k + 1], dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz), straight = Math.min(Math.abs(dx), Math.abs(dz)) < .02, n = straight ? 1 : Math.ceil(Math.min(Math.abs(dx), Math.abs(dz)) / .16), ox = Math.abs(dz) / L * w, oz = Math.abs(dx) / L * w;
        for (let q = 0; q < n; q++) { const x0 = ax + dx * q / n, x1 = ax + dx * (q + 1) / n, z0 = az + dz * q / n, z1 = az + dz * (q + 1) / n; put(Math.min(x0, x1) - ox * .8, y0, Math.min(z0, z1) - oz * .8, Math.max(x0, x1) + ox * .8, y1, Math.max(z0, z1) + oz * .8); }
      }
    } else {
      const { Q, x, z, y } = f;
      for (let k = 0; k + 1 < Q.length; k++) {
        const [h0, r0] = Q[k], [h1, r1] = Q[k + 1]; if (h1 - h0 < .01) continue;
        const rows = Math.max(1, Math.ceil(Math.abs(r1 - r0) / .16));
        for (let v = 0; v < rows; v++) {
          const r = r0 + (r1 - r0) * (v + .5) / rows, a = y + h0 + (h1 - h0) * v / rows, b = y + h0 + (h1 - h0) * (v + 1) / rows; if (r < .03) continue;
          if (f.sides === 4) { const c = Math.abs(Math.cos(f.turn)) > .9 || Math.abs(Math.sin(f.turn)) > .9; if (!c) { const e = r * .7071; put(x - e, a, z - e, x + e, b, z + e); continue; } }
          // A disc as a stack of strips.
          const n = r < .2 ? 1 : r < .5 ? 3 : Math.ceil(r / .16) | 1;
          for (let q = 0; q < n; q++) { const m = ((q + .5) / n * 2 - 1) * r, half = f.sides === 4 ? r - Math.abs(m) : Math.sqrt(Math.max(0, r * r - m * m)); put(x - (n === 1 ? r * .9 : half), a, z + (n === 1 ? -r * .9 : m - r / n), x + (n === 1 ? r * .9 : half), b, z + (n === 1 ? r * .9 : m + r / n)); }
        }
      }
    }
  }
}

// ── What a room gets ───────────────────────────────────────────────────────────────────
/**
 * Bend an ordinary room out of true: its corners, its walls, its ceiling, its floor. Called before it is furnished.
 * Kinds in `room.calm` are left as they are.
 */
export function bendRoom(g, room, r, far, R = null) {
  if (g.plain || !room.rect || room.wild) return;
  // In a realm rooms are bent the realm's way or not at all (maze-realms.js); what follows is for the odd room.
  if (R) {
    const flatNow = flat(g, room), low = g.ceil[room.cells[0]] - g.level[room.cells[0]] * U < 3.6;
    if (flatNow && !room.calm && r.chance(R.bent * .6)) { if (low) { const up = r.range(1.2, 3); for (const i of room.cells) g.ceil[i] += up; } makeRoof(g, room, r.pick(R.roofs), 2.6, r, { per: r.pick([1, 1, 2]) }); }
    if (r.chance(R.bent * .6)) makeCorners(g, room, R.corners, r, r.pick([.45, 1])); else if (!room.calm && r.chance(R.bent * .4)) makeWalls(g, room, r.pick(R.walls), r.range(.25, .95), r);
    if (R.land && flatNow && !room.calm && !room.roof && Math.min(room.w, room.h) > 2 && r.chance(.5)) makeLand(g, room, R.land, r.range(.5, 1.4), r);
    return;
  }
  const i0 = room.cells[0], W = Math.min(room.w, room.h), L = Math.max(room.w, room.h), even = flat(g, room), tall = g.ceil[i0] - g.level[i0] * U, calm = room.calm || 0;
  const odd = .42 + Math.min(.3, far * .03);
  if (even && !calm && r.chance(odd)) {
    const k = r.weigh([["barrel", 5], ["tent", 4], ["tilt", 5], ["slope", L > W ? 5 : 2], ["dome", W > 1 && L / W < 1.6 ? 5 : 0], ["pyramid", W > 1 ? 4 : 1], ["sag", W > 2 ? 4 : 0], ["wave", 4], ["saw", L > 2 ? 3 : 0], ["groin", W > 2 ? 6 : 0], ["funnel", W > 1 && tall > 6 ? 4 : 0]]);
    if (tall < 3.6) { const up = r.range(1.2, 3.4); for (const i of room.cells) g.ceil[i] += up; }
    const lo = k === "sag" ? 2.45 : k === "tilt" || k === "slope" ? 2.4 : r.range(2.5, 2.9);
    makeRoof(g, room, k, W === 1 && k === "barrel" ? r.pick([1.7, 2.3]) : lo, r, { per: r.pick([1, 1, 2]) });
  }
  if (r.chance(odd)) makeCorners(g, room, r.weigh([["round", 8], ["cut", 5], ["scoop", 3], ["steps", 3]]), r, r.pick([.45, 1, 1]));
  else if (!calm && r.chance(odd * .8)) makeWalls(g, room, r.weigh([["wave", 5], ["saw", 4], ["lean", 6], ["ribs", 5], ["bulge", 3], ["niche", 3]]), r.range(.25, 1.05), r);
  if (even && !calm && W > 2 && r.chance(.2)) { const k = r.weigh([["mound", 4], ["tilt", 4], ["wave", 3], ["lumps", 3], ["hills", 2]]); makeLand(g, room, k, k === "tilt" ? r.range(.7, 1.6) : k === "wave" || k === "lumps" ? r.range(.3, .7) : r.range(.6, 1.5), r, k === "lumps" ? { f: r.range(1.2, 2) } : {}); }
}

/** Screens and columns on the corners where four cells meet: bodies pass between them down the middles of the cells. */
export function plant(d, kind) {
  const { g, room, r, a } = d, list = d.vertices().filter((i) => !g.columns[i]); if (!list.length) return 0;
  const y = g.level[room.cells[0]] * U, H = g.ceil[room.cells[0]] - y + .05, turn = r() * Math.PI, one = r.chance(.6), R = r.range(.3, .95);
  let n = 0;
  for (const i of list) {
    const x = a.x(i, 0), z = a.z(i, 0), t = one ? turn : r() * Math.PI, ground = y + (room.land ? landAt(room.land, x, z) : 0), h = H - (ground - y);
    if (kind === "blades") { const l = 1.16; addScreen(g, room, [[x - Math.cos(t) * l, z - Math.sin(t) * l], [x + Math.cos(t) * l, z + Math.sin(t) * l]], { t: .2, high: d.bladeHigh || 0 }); }
    else if (kind === "crescents") { const P = []; for (let k = 0; k <= 10; k++) { const q = t + (k / 10 - .5) * 2.7; P.push([x + Math.cos(q) * 1.1, z + Math.sin(q) * 1.1]); } addScreen(g, room, P, { t: .2, soft: 1, high: d.bladeHigh || 0 }); }
    else if (kind === "drums") addDrum(g, room, x, z, ground - .3, [[0, R], [h + .3, R]]);
    else if (kind === "cubes") addDrum(g, room, x, z, ground - .3, [[0, 1.1], [h + .3, 1.1]], { sides: 4, turn: 0 });
    else if (kind === "cones") addDrum(g, room, x, z, ground - .3, [[0, 1.05], [Math.min(h, 6) + .3, .02]]);
    else if (kind === "hourglass") addDrum(g, room, x, z, ground - .3, Array.from({ length: 11 }, (_, k) => [(h + .3) * k / 10, .16 + .85 * Math.abs(k / 5 - 1) ** 1.7]));
    else if (kind === "mushrooms") addDrum(g, room, x, z, ground - .3, [[0, .34], [h - .9, .3], ...[1, 2, 3, 4, 5].map((k) => [h - .9 + 1.2 * k / 5, .3 + 1.3 * (k / 5) ** 2])]);
    else if (kind === "twisted") { for (let k = 0; k < 9; k++) addDrum(g, room, x, z, ground + h * k / 9 - (k ? 0 : .3), [[0, .5], [h / 9 + (k ? 0 : .3), .5]], { sides: 4, turn: t + k * .17 + .01 }); }
    else if (kind === "beads") { const Q = [[0, .12]], m = Math.max(2, Math.round(h / 1.5)); for (let k = 0; k < m * 6; k++) Q.push([.3 + h * (k + 1) / (m * 6), .12 + .62 * Math.abs(Math.sin((k + 1) / 6 * Math.PI))]); addDrum(g, room, x, z, ground - .3, Q); }
    n++;
  }
  return n;
}
export const PLANTS = ["blades", "crescents", "drums", "cubes", "cones", "hourglass", "mushrooms", "twisted", "beads"];
