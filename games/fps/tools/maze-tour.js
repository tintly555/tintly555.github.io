/*
 * Look round the Zombie Arena maze. In a `?debug=1` page with the arena live:
 *
 *   const s = document.createElement("script"); s.src = "tools/maze-tour.js"; document.head.append(s);
 *   mazeTour.go("pool")          stand in the next room of that kind and look across it (another call: another room)
 *   mazeTour.kinds()             what kinds there are in the chunks round here
 *   mazeTour.seed(1234)          another maze
 *   mazeTour.walk(60)            walk a body about for that many metres and report where it could not stand or fell
 */
(() => {
  const zn = () => window.__zn, W = () => zn().maze.world, seen = {};
  function rooms(kind, far = 3) {
    const w = W(), p = zn().player.position, cx = Math.floor(p.x / w.CHUNK), cz = Math.floor(p.z / w.CHUNK), out = [];
    for (let b = -far; b <= far; b++) for (let a = -far; a <= far; a++) { const c = w.chunk(cx + a, cz + b); for (const r of c.rooms) if (r && r.cells?.length && (!kind || r.type === kind)) out.push([c, r]); }
    return out;
  }
  /** The widest view of a room: from which cell, looking which way, does the eye see furthest. */
  function best(c, r) {
    const w = W(); let top = null;
    for (const i of r.cells) {
      const x = c.ox + (i % w.N + .5) * w.CELL, z = c.oz + (((i / w.N) | 0) + .5) * w.CELL;
      for (const y of c.deckNav[i] ? [w.heightAt(x, z), c.deck[i] * .3] : [w.heightAt(x, z)]) {
        if (!w.standable(x, z, y, .4)) continue;
        for (let k = 0; k < 24; k++) {
          const yaw = k / 24 * Math.PI * 2; let sum = 0;
          for (let q = -3; q <= 3; q++) { const a = yaw + q * .17, h = w.raycast(x, y + 1.6, z, -Math.sin(a), -.06, -Math.cos(a), 0, 40); sum += Math.min(18, h ? h.t : 40); }
          if (!top || sum > top.sum) top = { sum, x, y, z, yaw };
        }
      }
    }
    return top;
  }
  window.mazeTour = {
    rooms,
    kinds() { const n = {}; for (const [, r] of rooms()) n[r.type] = (n[r.type] || 0) + 1; return n; },
    go(kind, turn = 0, pitch = -.05) {
      const list = rooms(kind); if (!list.length) return "none of " + kind;
      const [c, r] = list[(seen[kind] = (seen[kind] ?? -1) + 1) % list.length], b = best(c, r); if (!b) return "nowhere to stand in " + kind;
      zn().maze.ready(b.x, b.z);
      zn().tp(b.x, b.y, b.z, b.yaw + turn, pitch);
      const lamps = c.lamps.filter((l) => c.room[l.i] === r.id).map((l) => l.kind);
      return `${r.type} ${(seen[kind] % list.length) + 1}/${list.length} at ${b.x.toFixed(1)}, ${b.y.toFixed(1)}, ${b.z.toFixed(1)}; ${r.cells.length} cells; lamps ${lamps}`;
    },
    seed(s) { const z = zn(), m = z.maze; m.begin(s); m.ready(0, 0); const p = m.world.startPlace(0, 0); m.ready(p.x, p.z); z.tp(p.x, p.y, p.z); return m.chunks.size; },
  };
})();
/*
 * Walk the player about with the game's own movement, by the way the zombies would take, and note where they stick:
 *   mazeTour.route(40)    40 trips to random places in the chunks round here; { trips, stuck: [...], fell, metres }
 */
mazeTour.route = function route(trips = 20, { reach = 1, seconds = 60, budget = 30000 } = {}) {
  const zn = window.__zn, w = zn.maze.world, p = zn.player, out = { trips: 0, metres: 0, stuck: [], fell: 0, sank: 0, grazed: 0 }, t0 = performance.now();
  const all = mazeTour.rooms(null, reach).filter(([c]) => zn.maze.chunks.has(c.cx + "," + c.cz));
  const spot = () => { for (;;) { const [c, r] = all[Math.random() * all.length | 0], i = r.cells[Math.random() * r.cells.length | 0], x = c.ox + (i % w.N + .5) * w.CELL, z = c.oz + (((i / w.N) | 0) + .5) * w.CELL; if (c.dir[i] < 0 && w.standable(x, z, w.heightAt(x, z), .4)) return { x, y: w.heightAt(x, z), z, type: r.type }; } };
  for (; out.trips < trips && performance.now() - t0 < budget; out.trips++) {
    const goal = spot(), from = spot(); let still = 0, dodge = 0, side = 1, tries = 0, far = 0;
    zn.tp(from.x, from.y, from.z); p.onGround = true; w.updateFlow([goal]);
    for (let t = 0; t < seconds; t += .02) {
      const feet = p.position.y - 1.65, way = w.steer(p.position.x, feet, p.position.z);
      if (!way || way.cells < 1) break;
      p.yaw = Math.atan2(-way.x, -way.z);
      // Brushing against something: step round it, first one way and then the other, as anyone would.
      if (still > .3 && dodge <= 0) { dodge = .35 + tries * .12; side = -side; tries++; still = 0; out.grazed++; }
      if ((far += .02) > 4) { far = 0; tries = 0; }
      const x = p.position.x, y = p.position.y, z = p.position.z;
      if (dodge > 0) { dodge -= .02; zn.drive({ [side > 0 ? 'd' : 'a']: true, s: tries > 2 && dodge > .3 }, .02); } else zn.drive({ w: true }, .02);
      const d = Math.hypot(p.position.x - x, p.position.z - z); out.metres += d;
      still = d < .012 && dodge <= 0 ? still + .02 : Math.max(0, still - .01);
      if (p.position.y < y - .5) out.fell++;
      if (p.position.y - 1.65 < w.heightAt(p.position.x, p.position.z) - .3) { out.sank++; break; }
      if (tries > 8) { const r = w.roomAt(p.position.x, p.position.z); out.stuck.push([r?.type, +p.position.x.toFixed(2), +(p.position.y - 1.65).toFixed(2), +p.position.z.toFixed(2), +way.x.toFixed(2), +way.z.toFixed(2)]); break; }
    }
    zn.drive({}, .02);
  }
  out.metres = Math.round(out.metres); out.ms = Math.round(performance.now() - t0);
  return out;
};
