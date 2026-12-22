/*
 * Rivers and pools on the land of an outdoor map.
 *
 * The surface is a ribbon (or a disc) at one level, subdivided about every metre so each vertex knows how
 * deep the water is there (the land is sampled under it). Depth drives everything a real shore shows: clear
 * at the edge and murky in the middle, a band of foam where it laps the bank, no hard line where the land
 * meets the water. The surface reflects the scene through a planar mirror (REGULAR and up; a sky gradient on
 * POTATO) with water's Fresnel; its normal is a set of travelling waves that flow downstream, plus rings where
 * something hits it. Shots and falls splash (rings and drops); wading is slow and sounds wet.
 *
 * The returned object is what main.js treats as a water mirror: depth(), wading(), level(), shot(),
 * splash(), step(), setQuality(), render() and uniforms.uMirrorOn.
 */
const TAU = Math.PI * 2;

export function createWaterBody(THREE, field, { level, exitRise = 1.45, path = null, width = 24, disc = null, tint = 0x2f4a36, deep = 0x0e1f1a, clarity = 1.0, flow = 0.6, foam = 0.5 }) {
  const pos = [], uv = [], dep = [], idx = [];
  const depthAt = (x, z) => level - field.heightAt(x, z);
  if (path) {
    // A ribbon along `path` ([[x, z], ...] densely sampled), `width` across, u across / v along in metres.
    let along = 0;
    const cols = Math.max(6, Math.round(width / 1.2));
    for (let i = 0; i < path.length; i++) {
      const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)];
      let tx = b[0] - a[0], tz = b[1] - a[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
      if (i) along += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
      for (let c = 0; c <= cols; c++) {
        const s = (c / cols - 0.5) * width, x = path[i][0] - tz * s, z = path[i][1] + tx * s;
        pos.push(x, level, z); uv.push(s, along); dep.push(depthAt(x, z));
      }
      if (i) for (let c = 0; c < cols; c++) {
        const p0 = (i - 1) * (cols + 1) + c, p1 = p0 + 1, q0 = p0 + cols + 1, q1 = q0 + 1;
        idx.push(p0, q0, p1, p1, q0, q1);
      }
    }
  } else if (disc) {
    const [cx, cz, R] = disc, rings = Math.max(4, Math.round(R / 1.2)), seg = Math.max(24, Math.round(R * 4));
    pos.push(cx, level, cz); uv.push(0, 0); dep.push(depthAt(cx, cz));
    for (let r = 1; r <= rings; r++) for (let k = 0; k < seg; k++) {
      const a = k / seg * TAU, rr = R * r / rings, x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr;
      pos.push(x, level, z); uv.push(x - cx, z - cz); dep.push(depthAt(x, z));
    }
    for (let k = 0; k < seg; k++) idx.push(0, 1 + (k + 1) % seg, 1 + k);
    for (let r = 1; r < rings; r++) for (let k = 0; k < seg; k++) {
      const a0 = 1 + (r - 1) * seg + k, a1 = 1 + (r - 1) * seg + (k + 1) % seg, b0 = a0 + seg, b1 = a1 + seg;
      idx.push(a0, a1, b0, a1, b1, b0);
    }
  }
  // Every triangle must face up (front faces are drawn): flip the winding wherever it came out facing down.
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
    const ny = (pos[c] - pos[a]) * (pos[b + 2] - pos[a + 2]) - (pos[c + 2] - pos[a + 2]) * (pos[b] - pos[a]);
    if (ny < 0) { const k = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = k; }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute("depth", new THREE.Float32BufferAttribute(dep, 1));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geo.setIndex(idx);
  geo.computeBoundingSphere();

  const ripples = Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, -100, 0));
  // Planar reflection: the scene drawn again from a camera mirrored in the surface, at half resolution, clipped
  // to what is above the water. The surface samples it at its own screen position, bent by the waves.
  const reflection = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: true });
  const virtual = new THREE.PerspectiveCamera();
  const clip = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(level - 0.04));
  const bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    tReflection: { value: reflection.texture }, uTextureMatrix: { value: new THREE.Matrix4() },
    uTime: { value: 0 }, uFlow: { value: flow }, uRip: { value: ripples }, uMirrorOn: { value: 0 },
    tEcho: { value: null }, uEchoVP: { value: new THREE.Matrix4() }, uEchoOn: { value: 0 },
    uShallow: { value: new THREE.Color(tint) }, uDeep: { value: new THREE.Color(deep) }, uClarity: { value: clarity }, uFoam: { value: foam },
    uSunDir: { value: new THREE.Vector3(0.4, 0.8, 0.3).normalize() }, uSunColor: { value: new THREE.Color(0xfff2dc).multiplyScalar(6) },
    uSky: { value: new THREE.Color(0x7aa6c8) }, uHorizon: { value: new THREE.Color(0xd8e8ea) }, uLight: { value: 1 },
  }]);
  uniforms.tReflection.value = reflection.texture;
  uniforms.uRip.value = ripples;
  uniforms.uEchoVP.value = new THREE.Matrix4();
  const mat = new THREE.ShaderMaterial({
    uniforms, fog: true, transparent: true, depthWrite: false,
    vertexShader: `
      attribute float depth;
      uniform mat4 uTextureMatrix;
      varying float vDepth; varying vec2 vFlowUv; varying vec3 vW; varying vec4 vMirror;
      #include <fog_pars_vertex>
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz; vDepth = depth; vFlowUv = uv;
        vMirror = uTextureMatrix * wp;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform sampler2D tReflection, tEcho;
      uniform mat4 uEchoVP;
      uniform float uEchoOn;
      uniform float uTime, uFlow, uMirrorOn, uClarity, uFoam, uLight;
      uniform vec4 uRip[8];
      uniform vec3 uShallow, uDeep, uSunDir, uSunColor, uSky, uHorizon;
      varying float vDepth; varying vec2 vFlowUv; varying vec3 vW; varying vec4 vMirror;
      #include <common>
      #include <fog_pars_fragment>
      // A hash with no sine in it (a sine of a large argument loses its low bits and the noise shows its grid),
      // value noise on a quintic curve, and a few octaves of it each turned and shifted so no cell lines up with
      // the world axes or with the octave under it: the water has no visible tiles.
      float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float vnoise(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
        return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      const mat2 TURN = mat2(0.8, -0.6, 0.6, 0.8);
      float fbm(vec2 p) {
        float a = 0.5, sum = 0.0;
        for (int k = 0; k < 3; k++) { sum += a * vnoise(p); p = TURN * p * 2.03 + vec2(17.1, 9.7); a *= 0.5; }
        return sum / 0.875;
      }
      // Slope of the surface: travelling waves carried downstream, short chop across them, and slow boils. The
      // plane waves are bent by a slow warp and their strength drifts, so crests wander instead of ruling the surface
      // in straight, evenly spaced lines.
      vec2 slope(vec2 p, float t) {
        vec2 s = vec2(0.0);
        p += (vec2(fbm(p * 0.21 + t * 0.03), fbm(p * 0.21 + 5.3 - t * 0.03)) - 0.5) * 2.6;
        float drift = 0.65 + 0.7 * fbm(p * 0.13 + 31.0);
        s += vec2(0.15, 0.99) * 0.030 * cos(dot(p, vec2(0.15, 0.99)) * 1.3 - t * 1.6) * drift;
        s += vec2(-0.55, 0.83) * 0.024 * cos(dot(p, vec2(-0.55, 0.83)) * 2.6 - t * 2.3) * (1.35 - drift);
        s += vec2(0.8, 0.6) * 0.018 * cos(dot(p, vec2(0.8, 0.6)) * 4.7 - t * 3.1);
        s += vec2(-0.2, 0.98) * 0.014 * cos(dot(p, vec2(-0.2, 0.98)) * 8.3 - t * 4.4);
        s += vec2(0.62, -0.78) * 0.010 * cos(dot(p, vec2(0.62, -0.78)) * 13.1 - t * 5.9);
        s += vec2(0.97, 0.24) * 0.007 * cos(dot(p, vec2(0.97, 0.24)) * 21.0 - t * 7.4);
        s += vec2(-0.83, -0.55) * 0.009 * cos(dot(p, vec2(-0.83, -0.55)) * 5.9 - t * 3.7);
        s += vec2(0.41, 0.91) * 0.006 * cos(dot(p, vec2(0.41, 0.91)) * 17.3 - t * 6.6);
        float b = fbm(p * 0.35 + vec2(0.0, t * 0.15));
        s += (vec2(fbm(p * 0.9 + 3.1 - t * 0.2), fbm(p * 0.9 - 7.7 + t * 0.2)) - 0.5) * 0.06 * b;
        return s;
      }
      void main() {
        float t = uTime;
        vec2 fp = vFlowUv + vec2(0.0, -t * uFlow);
        vec2 s = slope(fp, t) + slope(vW.xz * 0.43 + 11.0, t * 0.7) * 0.35;
        float ringFoam = 0.0;
        for (int i = 0; i < 8; i++) {
          vec4 r = uRip[i];
          float age = mod(t - r.z + 1024.0, 1024.0);
          if (age < 0.0 || age > 3.0) continue;
          vec2 d = vW.xz - r.xy; float dist = max(length(d), 0.001);
          float x = dist - age * (0.7 + 0.5 * r.w);
          float wid = 0.07 + 0.2 * age;
          float env = exp(-x * x / (2.0 * wid * wid)) * exp(-1.2 * age) * r.w;
          s += d / dist * env * 0.22 * cos(x * 18.0);
          ringFoam += exp(-x * x / 0.012) * exp(-2.2 * age) * r.w;
        }
        // The bed calms the shallows.
        s *= 0.25 + 0.75 * smoothstep(0.0, 0.45, vDepth);
        vec3 N = normalize(vec3(-s.x, 1.0, -s.y));
        vec3 V = normalize(cameraPosition - vW);
        float NV = clamp(dot(N, V), 0.0, 1.0);
        float F = 0.02 + 0.98 * pow(1.0 - NV, 5.0);
        vec2 muv = vMirror.xy / vMirror.w + N.xz * 0.04;
        vec3 mirrored = texture2D(tReflection, clamp(muv, vec2(0.002), vec2(0.998))).rgb;
        vec3 skyRefl = mix(uSky, uHorizon, pow(1.0 - NV, 2.0));
        vec3 refl = mix(skyRefl, mirrored, uMirrorOn);
        // Echo reflection: the last frame's image, read where the reflected ray would land a little past the
        // water spot. Three taps along the ray soften it the way moving water does; off-screen falls back to sky.
        if (uEchoOn > 0.5) {
          vec3 Rw = reflect(-V, N);
          float dist = length(cameraPosition - vW);
          vec3 acc = vec3(0.0); float wsum = 0.0;
          for (int k = 0; k < 3; k++) {
            float d = max(3.0, dist) * (0.55 + 0.55 * float(k));
            vec4 c = uEchoVP * vec4(vW + Rw * d, 1.0);
            if (c.w <= 0.05) continue;
            vec2 e = c.xy / c.w * 0.5 + 0.5;
            float fade = smoothstep(0.0, 0.08, e.x) * smoothstep(1.0, 0.92, e.x) * smoothstep(0.0, 0.08, e.y) * smoothstep(1.0, 0.92, e.y);
            vec3 tap = texture2D(tEcho, clamp(e, vec2(0.002), vec2(0.998))).rgb;
            acc += mix(skyRefl, tap, fade); wsum += 1.0;
          }
          refl = wsum > 0.0 ? acc / wsum : skyRefl;
        }
        // The water itself: silt-green and murky. Light scatters back out of it, dimmer the deeper it is.
        float dk = smoothstep(0.05, 1.5 * uClarity, vDepth);
        vec3 body = mix(uShallow, uDeep, dk) * uLight;
        body *= 0.93 + 0.14 * fbm(vW.xz * 0.19 + vec2(0.0, -t * 0.12));
        vec3 col = mix(body, refl, F);
        // Sun glitter on the wave facets.
        vec3 R = reflect(-V, N);
        col += uSunColor * pow(max(dot(R, uSunDir), 0.0), 600.0) * 1.4 + uSunColor * pow(max(dot(R, uSunDir), 0.0), 60.0) * 0.06;
        // Foam where the water laps the bank and drifts in lines, plus splash rings.
        float n = fbm(vW.xz * 2.4 + vec2(t * 0.3, -t * 0.5)) * 0.65 + vnoise(TURN * vW.xz * 6.0 - t * 0.7) * 0.35;
        float lap = 1.0 - smoothstep(0.0, 0.22, vDepth);
        float streak = smoothstep(0.78, 0.95, fbm(vec2(vFlowUv.x * 1.3, fp.y * 0.18))) * 0.35 * uFlow;
        float foamA = clamp(lap * smoothstep(0.35, 0.7, n) * uFoam + streak * smoothstep(0.5, 0.8, n) + ringFoam, 0.0, 1.0);
        col = mix(col, vec3(0.78, 0.8, 0.76) * uLight, foamA * 0.75);
        float edge = smoothstep(-0.03, 0.08, vDepth);
        float alpha = mix(mix(0.5, 0.93, smoothstep(0.0, 0.9 * uClarity, vDepth)), 1.0, F);
        gl_FragColor = vec4(col, clamp(alpha + foamA * 0.3, 0.0, 1.0) * edge);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  const surface = new THREE.Mesh(geo, mat);
  surface.renderOrder = 3;
  surface.raycast = () => {};
  surface.frustumCulled = false;
  // Points along the water for the "can the camera see it" test before the mirror pass.
  const probes = [];
  if (path) for (let i = 0; i < path.length; i += 4) probes.push(new THREE.Vector3(path[i][0], level, path[i][1]));
  if (disc) for (let k = 0; k < 8; k++) probes.push(new THREE.Vector3(disc[0] + Math.cos(k / 8 * TAU) * disc[2], level, disc[1] + Math.sin(k / 8 * TAU) * disc[2]));
  if (disc) probes.push(new THREE.Vector3(disc[0], level, disc[1]));
  const frustum = new THREE.Frustum(), pv = new THREE.Matrix4(), probeSphere = new THREE.Sphere(new THREE.Vector3(), path ? width * 0.75 : 2);
  function seen(camera, range) {
    pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(pv);
    for (const p of probes) {
      if (p.distanceTo(camera.position) > range) continue;
      probeSphere.center.copy(p);
      if (frustum.intersectsSphere(probeSphere)) return true;
    }
    return false;
  }

  // ── Splashes ──
  const group = new THREE.Group();
  group.add(surface);
  const dropTex = (() => {
    const c = document.createElement("canvas"); c.width = c.height = 32;
    const g = c.getContext("2d"), r = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    r.addColorStop(0, "rgba(255,255,255,.95)"); r.addColorStop(.4, "rgba(235,245,250,.5)"); r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r; g.fillRect(0, 0, 32, 32);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const drops = Array.from({ length: 40 }, () => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: dropTex, color: 0xdfeef2, transparent: true, depthWrite: false, opacity: 0.8 }));
    sp.visible = false; sp.raycast = () => {};
    group.add(sp);
    return { sp, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, age: 0, s: 0.1 };
  });
  let ripCursor = 0, quality = "regular";
  // Index the actual triangles. A nearest-control-point test left dry gaps
  // along the canal and let the river extend past its end into other pools.
  const cells = new Map();
  const key = (i, j) => i * 65536 + j;
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3, b = idx[i+1] * 3, c = idx[i+2] * 3;
    const x = pos[a], z = pos[a+2], bx = pos[b], bz = pos[b+2], cx = pos[c], cz = pos[c+2];
    const tri = [x, z, bx, bz, cx, cz];
    for (let u = Math.floor(Math.min(x,bx,cx)/4); u <= Math.floor(Math.max(x,bx,cx)/4); u++)
      for (let v = Math.floor(Math.min(z,bz,cz)/4); v <= Math.floor(Math.max(z,bz,cz)/4); v++) {
        const k = key(u,v);
        if (!cells.has(k)) cells.set(k, []);
        cells.get(k).push(tri);
      }
  }
  function inside(x,z) {
    const bin = cells.get(key(Math.floor(x/4), Math.floor(z/4)));
    if (!bin || depthAt(x,z) < .015) return false;
    // All triangles were wound upward, clockwise in XZ.
    for (const [ax,az,bx,bz,cx,cz] of bin) {
      if ((bx-ax)*(z-az) - (bz-az)*(x-ax) <= 1e-6 &&
          (cx-bx)*(z-bz) - (cz-bz)*(x-bx) <= 1e-6 &&
          (ax-cx)*(z-cz) - (az-cz)*(x-cx) <= 1e-6) return true;
    }
    return false;
  }
  function crossing(origin, dir, maxDist) {
    if (Math.abs(dir.y) < 1e-6) return Infinity;
    const k = (level - origin.y) / dir.y;
    return k >= 0 && k <= maxDist && inside(origin.x + dir.x*k, origin.z + dir.z*k) ? k : Infinity;
  }
  function splash(x, z, strength = 1, t = Date.now() / 1000) {
    if (!inside(x, z)) return;
    const r = ripples[ripCursor]; ripCursor = (ripCursor + 1) % ripples.length;
    r.set(x, z, t % 1024, Math.min(2.5, strength));
    if (strength < .12) return;  // the lightest contacts just ripple
    const n = quality === "potato" ? 3 : Math.ceil(strength * 9);
    let made = 0;
    for (const d of drops) {
      if (d.life > 0) continue;
      const a = Math.random() * TAU, sp = (0.6 + Math.random() * 1.4) * Math.sqrt(strength);
      d.x = x; d.y = level + 0.02; d.z = z; d.vx = Math.cos(a) * sp; d.vz = Math.sin(a) * sp; d.vy = (1.6 + Math.random() * 2.4) * Math.sqrt(strength);
      d.life = 0.5 + Math.random() * 0.4; d.age = 0; d.s = 0.05 + Math.random() * 0.08 * strength;
      d.sp.position.set(x, d.y, z); d.sp.scale.setScalar(d.s); d.sp.visible = true;
      if (++made >= n) break;
    }
  }
  let lastT = 0;
  const skipList = [];
  const water = {
    uniforms, group, surface, level: () => level, crossing, exitRise,
    dispose() { reflection.dispose(); dropTex.dispose(); },
    /** How deep the water is at (x, z) (0 on dry land). */
    depth: (x, z) => (inside(x, z) ? depthAt(x, z) : 0),
    /** True when feet at `feet` are in the water at (x, z). */
    wading: (x, z, feet) => inside(x, z) && feet < level + 0.05,
    setQuality(id) { quality = id; },
    step(t) {
      uniforms.uTime.value = t % 1024;
      const dt = lastT ? Math.min(0.05, t - lastT) : 0.016; lastT = t;
      for (const d of drops) {
        if (d.life <= 0) continue;
        d.age += dt; d.vy -= 9.8 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
        if (d.age >= d.life || d.y < level - 0.05) { d.life = 0; d.sp.visible = false; continue; }
        d.sp.position.set(d.x, d.y, d.z); d.sp.scale.setScalar(d.s); d.sp.material.opacity = 0.8 * (1 - d.age / d.life);
      }
    },
    shot(origin, dir, maxDist, t, strength = 0.6) {
      const k = crossing(origin, dir, maxDist);
      if (Number.isFinite(k)) splash(origin.x + dir.x * k, origin.z + dir.z * k, strength, t);
      return k;
    },
    splash,
    /** Match the reflection colours and the sun's glint to the map. */
    setLight({ sunDir, sunColor, sunIntensity = 6, sky, horizon, light = 1 }) {
      if (sunDir) uniforms.uSunDir.value.set(...sunDir).normalize();
      if (sunColor != null) uniforms.uSunColor.value.set(sunColor).multiplyScalar(sunIntensity * 0.75);
      if (sky != null) uniforms.uSky.value.set(sky);
      if (horizon != null) uniforms.uHorizon.value.set(horizon);
      uniforms.uLight.value = light;
    },
    render(renderer, scene, camera) {
      camera.updateMatrixWorld(true);
      if (!surface.visible || camera.position.y <= level || !seen(camera, disc && disc[2] < 3 ? 14 : Math.min(camera.far, 200))) {
        uniforms.uMirrorOn.value = 0;
        return;
      }
      const size = renderer.getDrawingBufferSize(new THREE.Vector2());
      const w = Math.max(64, Math.floor(size.x / 2)), h = Math.max(64, Math.floor(size.y / 2));
      if (reflection.width !== w || reflection.height !== h) reflection.setSize(w, h);
      const dir = camera.getWorldDirection(new THREE.Vector3()), c = camera.position, Y2 = 2 * level;
      virtual.position.set(c.x, Y2 - c.y, c.z);
      virtual.up.set(0, 1, 0);
      virtual.lookAt(c.x + dir.x, Y2 - (c.y + dir.y), c.z + dir.z);
      virtual.fov = camera.fov; virtual.aspect = camera.aspect; virtual.near = camera.near; virtual.far = camera.far;
      virtual.updateProjectionMatrix(); virtual.updateMatrixWorld(true);
      uniforms.uTextureMatrix.value.copy(bias).multiply(virtual.projectionMatrix).multiply(virtual.matrixWorldInverse);
      const prevTarget = renderer.getRenderTarget(), prevClip = renderer.clippingPlanes, prevAuto = renderer.shadowMap.autoUpdate;
      surface.visible = false;
      // Small things near the ground (grass, undergrowth) barely show in a reflection: leave them out of it.
      const hidden = skipList.filter((o) => o.visible);
      for (const o of hidden) o.visible = false;
      // Leave the first static shadow bake for the unclipped main view.
      const pending = renderer.shadowMap.needsUpdate;
      try {
        renderer.shadowMap.autoUpdate = renderer.shadowMap.needsUpdate = false;
        renderer.clippingPlanes = [clip];
        renderer.setRenderTarget(reflection);
        renderer.clear();
        renderer.render(scene, virtual);
      } finally {
        renderer.setRenderTarget(prevTarget);
        renderer.clippingPlanes = prevClip;
        renderer.shadowMap.autoUpdate = prevAuto;
        renderer.shadowMap.needsUpdate = pending;
        for (const o of hidden) o.visible = true;
        surface.visible = true;
      }
    },
    /** Reflect from the post-fx echo (last frame's image) instead of a mirrored render. Pass null to stop. */
    useEcho(echo) {
      const on = !!(echo && echo.ready);
      uniforms.uEchoOn.value = on ? 1 : 0;
      if (on) { uniforms.tEcho.value = echo.texture; uniforms.uEchoVP.value.copy(echo.viewProj); uniforms.uMirrorOn.value = 0; }
    },
    /** Leave `object` out of the reflection pass. */
    skip(object) { if (object) skipList.push(object); },
  };
  return water;
}
