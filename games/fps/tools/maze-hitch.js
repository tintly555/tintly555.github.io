// Runs the player through the maze in real time and records long frames with what the maze was doing.
window.hitch = async function (seconds = 20, speed = 9) {
  const zn = __zn, m = zn.maze, w = m.world, p = zn.player, log = [], parts = {};
  const time = (o, k, name) => { const f = o[k]; o[k] = function (...a) { const t = performance.now(); try { return f.apply(this, a); } finally { parts[name] = (parts[name] || 0) + performance.now() - t; } }; return () => { o[k] = f; }; };
  const R = zn.renderer, I = () => [R.info.programs.length, R.info.memory.geometries, R.info.memory.textures]; let was = I();
  const rf = zn.renderer.render.bind(R); const undo = [time(R, 'render', 'render'), time(m, 'stream', 'stream'), time(m, 'light', 'light'), time(w, 'updateFlow', 'flow'), time(m, 'settle', 'settle'), time(m, 'walk', 'walk'), time(m, 'direct', 'direct'), time(w, 'steer', 'steer'), time(w, 'blocked', 'blocked'), time(m, 'spot', 'spot'), time(R, 'compile', 'compile')];
  let heading = Math.random() * 6.28, last = performance.now(), t0 = last, frames = 0, sum = 0; const all = [];
  let px = p.position.x, pz = p.position.z, gone = 0;
  await new Promise((done) => {
    const tick = (now) => {
      const dt = now - last; last = now; frames++; sum += dt; all.push(dt);
      if (dt > 24 && frames > 2) log.push([Math.round(now - t0), Math.round(dt), Object.entries(parts).filter((e) => e[1] > 1).map(([k, v]) => k + Math.round(v)).join('+'), m.chunks.size, I().map((v, i) => v - was[i]).join('/')]); was = I();
      for (const k in parts) parts[k] = 0;
      // Straight on through everything (no walls): the worst case for building ahead.
      const s = Math.min(dt, 50) / 1000 * speed; heading += (Math.random() - .5) * .02;
      const x = px += Math.cos(heading) * s, z = pz += Math.sin(heading) * s; gone += s;
      zn.tp(x, w.supportAt(x, z, 1e3), z, Math.atan2(-Math.cos(heading), -Math.sin(heading)), 0);
      if (now - t0 < seconds * 1000) requestAnimationFrame(tick); else done();
    };
    requestAnimationFrame(tick);
  });
  undo.forEach((f) => f());
  all.sort((a, b) => a - b);
  return { gone: Math.round(gone), frames, avg: +(sum / frames).toFixed(1), p95: +all[all.length * .95 | 0].toFixed(1), p99: +all[all.length * .99 | 0].toFixed(1), worst: Math.round(all[all.length - 1]), long: log.length, log: log.slice(0, 14), builds: m.builds && m.builds.slice(-8) };
};
