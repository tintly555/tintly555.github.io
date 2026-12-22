/*
 * Frame benchmark. In a `?debug=1` page, after a map is live:
 *
 *   const s = document.createElement("script"); s.src = "tools/frame-bench.js"; document.head.append(s);
 *   await frameBench({ scale: 1 })
 *   await frameBench({ scale: 1, ablate: { "no grass": [() => hide(), () => show()] } })
 *
 * Holds the game's own loop, draws each view `frames` times back to back and waits for the GPU to finish (a one-pixel
 * readback), so `ms` is what a frame really costs with nothing hidden by vsync. `cpu` is the time spent issuing the
 * draw. `ablate` repeats the run with something switched off and reports the difference: that is what the thing costs
 * (per-pass GPU timers are not reliable on Metal, where several passes share one encoder). Compare a change by running
 * it before and after on the same machine, window size and `scale`: the numbers mean nothing across machines.
 */
(() => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const median = (a) => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[s.length >> 1] : NaN; };
  const round = (v, d = 2) => +v.toFixed(d);

  /** Six views spread over the map: from the spawns, looking toward the middle and to either side of it. */
  function defaultViews(count = 6) {
    const zn = window.__zn, spawns = zn.spawns || [[0, 0]];
    const out = [];
    for (let i = 0; i < count; i++) {
      const [x, z, feet] = spawns[Math.floor(i * spawns.length / count) % spawns.length];
      out.push([x, Math.max(feet ?? -Infinity, zn.ground(x, z)), z, Math.atan2(x, z) + (i % 3 - 1) * 0.6, -0.04]);
    }
    return out;
  }
  function look(v) {
    const zn = window.__zn, cam = zn.camera;
    zn.tp(...v);
    cam.position.copy(zn.player.position);
    cam.rotation.set(v[4] || 0, v[3] || 0, 0, "YXZ");
    cam.updateMatrixWorld(true);
  }

  window.frameBench = async function frameBench({ views = null, frames = 24, scale = null, ablate = null, rounds = 3 } = {}) {
    const zn = window.__zn, renderer = zn.renderer, gl = renderer.getContext();
    const keep = { auto: zn.settings.autoAdaptPerformance, scale: zn.settings.manualRenderScale };
    if (scale != null) {
      zn.settings.autoAdaptPerformance = false; zn.settings.manualRenderScale = scale;
      zn.applyGraphics();
      await wait(600);
    }
    const raf = window.requestAnimationFrame, held = [];
    window.requestAnimationFrame = (f) => { held.push(f); return held.length; };
    await wait(150);
    const px = new Uint8Array(4);
    const finish = () => { renderer.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
    const list = views || defaultViews();
    const report = { map: zn.map, quality: zn.quality, size: [gl.drawingBufferWidth, gl.drawingBufferHeight] };
    async function run(detail) {
      const rows = [];
      for (const v of list) {
        look(v);
        for (let i = 0; i < 3; i++) zn.renderFrame();
        finish();
        const ms = [], cpu = [];
        for (let r = 0; r < rounds; r++) {
          const t0 = performance.now(); let issue = 0;
          for (let i = 0; i < frames; i++) { const a = performance.now(); zn.renderFrame(); issue += performance.now() - a; }
          finish();
          ms.push((performance.now() - t0) / frames); cpu.push(issue / frames);
          await wait(0);
        }
        const row = { ms: round(median(ms)), cpu: round(median(cpu)) };
        if (detail) {
          renderer.info.autoReset = false; renderer.info.reset(); zn.renderFrame();
          row.calls = renderer.info.render.calls; row.tris = renderer.info.render.triangles;
          renderer.info.autoReset = true;
        }
        rows.push(row);
      }
      const avg = (k) => round(rows.reduce((t, r) => t + r[k], 0) / rows.length);
      return { rows, ms: avg("ms"), cpu: avg("cpu"), calls: detail ? Math.round(avg("calls")) : 0, tris: detail ? Math.round(avg("tris")) : 0 };
    }
    try {
      const base = await run(true);
      Object.assign(report, { ms: base.ms, cpu: base.cpu, calls: base.calls, tris: base.tris, views: base.rows.map((r) => r.ms) });
      if (ablate) {
        report.costs = {};
        for (const [name, [off, on]] of Object.entries(ablate)) {
          off(); await wait(30);
          try { report.costs[name] = round(base.ms - (await run(false)).ms); } finally { on(); await wait(30); }
        }
      }
    } finally {
      window.requestAnimationFrame = raf;
      for (const f of held) raf(f);
      Object.assign(zn.settings, { autoAdaptPerformance: keep.auto, manualRenderScale: keep.scale });
      if (scale != null) zn.applyGraphics();
    }
    return report;
  };
  /** Start `map` at quality `tier` (0 = potato) and, for the Gauntlet, `level`; resolves once it is live and warm. */
  window.frameBench.load = async function load(map, tier, level) {
    const zn = window.__zn;
    zn.start(map, tier, level);
    await wait(2500);
    for (const t0 = performance.now(); !zn.ready && performance.now() - t0 < 40000;) await wait(200);
    await wait(3000);
    zn.unpause();
    return zn.map;
  };
  /** Load and time a list of [map, tier, level?] one after another; rows land in `store` as they finish. */
  window.frameBench.suite = async function suite(store, list, options = {}) {
    for (const [map, tier, level] of list) {
      const key = map + (level || "") + "/" + tier;
      try {
        await window.frameBench.load(map, tier, level);
        const zn = window.__zn, p = zn.player.position;
        const views = zn.spawns ? defaultViews(4) : [0, 1.57, 3.14, 4.71].map((yaw) => [p.x, p.y - 1.65, p.z, yaw, -0.04]);
        const r = await window.frameBench({ scale: 1, views, ...options });
        store[key] = [r.ms, r.cpu, r.calls, Math.round(r.tris / 1000)];
      } catch (e) { store[key] = "failed: " + e.message; }
    }
    store.done = true;
    return store;
  };
  /** What is drawn from here, grouped by kind of material: [name, draws, k triangles], and the meshes of each group. */
  window.frameBench.groups = function groups() {
    const zn = window.__zn, found = new Map(), undo = [];
    zn.scene.traverse((o) => {
      if (!(o.isMesh || o.isPoints || o.isSprite)) return;
      const m = Array.isArray(o.material) ? o.material[0] : o.material, before = o.onBeforeRender;
      let key = ""; try { key = m.customProgramCacheKey(); } catch (_) { /* a shared default */ }
      if (/=>|function|\{/.test(key)) key = "";
      let top = o; while (top.parent && top.parent !== zn.scene) top = top.parent;
      key = (top === zn.camera ? "gun " : "") + (m.name || o.name || key.slice(0, 40) || m.type);
      undo.push([o, before, Object.prototype.hasOwnProperty.call(o, "onBeforeRender")]);
      o.onBeforeRender = function (...a) {
        if (a[2] === zn.camera) { const g = found.get(key) || found.set(key, { meshes: new Set(), draws: 0 }).get(key); g.meshes.add(o); g.draws++; }
        return before.apply(this, a);
      };
    });
    zn.renderFrame();
    for (const [o, f, own] of undo) { if (own) o.onBeforeRender = f; else delete o.onBeforeRender; }
    return found;
  };
  /** Cost of each such group with everything else drawn: `await frameBench.costs({ views })` (hides one group at a time). */
  window.frameBench.costs = async function costs({ views = defaultViews(2), top = 14, ...options } = {}) {
    look(views[0]);
    const list = [...window.frameBench.groups()].sort((a, b) => b[1].draws - a[1].draws).slice(0, top), ablate = {};
    for (const [name, g] of list) {
      const keep = [...g.meshes].map((o) => [o, o.layers.mask]);
      ablate[name] = [() => keep.forEach(([o]) => { o.layers.mask = 0; }), () => keep.forEach(([o, m]) => { o.layers.mask = m; })];
    }
    return window.frameBench({ scale: 1, views, ablate, ...options });
  };
  window.frameBench.views = defaultViews;
  window.frameBench.look = look;
})();
