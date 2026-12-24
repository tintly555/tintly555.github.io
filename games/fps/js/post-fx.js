// HDR scene (multisampled) + depth -> occlusion, sunlight in the air, water -> bloom -> tone map and grade in one pass
// -> the screen's own size, with film grain. HUD and impact droplets are drawn separately so the reticle and text never
// get blurred or warped.
//
// Every tier shows the same picture (same light, same haze, same exposure); a tier sets how finely it is worked out:
//   samples   of the scene's edges and leaf outlines (multisampling)
//   light     size of the occlusion and sun-beam pass, as a fraction of the frame
//   slices, steps   of occlusion; air: steps through the sun's shadow map; rays: steps of a water reflection
import { FullScreenQuad } from "https://cdn.jsdelivr.net/npm/three@0.182.0/examples/jsm/postprocessing/Pass.js";
import { FXAAShader } from "https://cdn.jsdelivr.net/npm/three@0.182.0/examples/jsm/shaders/FXAAShader.js";
import { VERTEX, LIGHTING, LIGHTING_BLUR, REFLECTION, METER, ADAPT, COMPOSITE, GRADE, TONE, BLOOM_DOWN, BLOOM_UP, RESIZE } from "./post-fx-shaders.js?v=20261223-water-v1";
import { DEFAULT_FX } from "./post-fx-settings.js?v=20261220-grain-v1";

export const POST_TIERS = {
  potato:  { samples: 0, light: .29, slices: 1, steps: 2, air: 0,  rays: 16 },
  regular: { samples: 0, light: .33, slices: 1, steps: 4, air: 10, rays: 16 },
  high:    { samples: 2, light: .42, slices: 2, steps: 3, air: 14, rays: 23 },
  extreme: { samples: 2, light: .50, slices: 2, steps: 5, air: 20, rays: 28 },
  huge:    { samples: 4, light: .70, slices: 3, steps: 6, air: 36, rays: 40 },
};
const TONES = { aces: "ACESFilmicToneMapping", agx: "AgXToneMapping", neutral: "NeutralToneMapping", reinhard: "ReinhardToneMapping" };
const BLOOM_LEVELS = 6;
// How much each size of halo adds, small to wide; together as bright as the picture that was authored against.
const BLOOM_KEEP = [1, .92, .84, .76, .7, .66], BLOOM_GAIN = 3 / BLOOM_KEEP.reduce((a, b) => a + b, 0);

const wrap = values => Object.fromEntries(Object.entries(values).map(([key, value]) => [key, { value }]));

/** Four layers of two-octave value noise on one repeating sheet (128 grains across): the film grain. */
function grainSheet(THREE) {
  const S = 512, CELLS = 128, data = new Uint8Array(S * S * 4);
  const lattice = (n) => { const a = new Float32Array(n * n); for (let i = 0; i < a.length; i++) a[i] = Math.random(); return a; };
  for (let ch = 0; ch < 4; ch++) {
    const octaves = [[CELLS, 1], [CELLS * 2, .6]].map(([n, k]) => [lattice(n), n, k]);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      let v = 0;
      for (const [L, n, k] of octaves) {
        const px = x / S * n, py = y / S * n, ix = px | 0, iy = py | 0, jx = (ix + 1) % n, jy = (iy + 1) % n;
        let fx = px - ix, fy = py - iy;
        fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
        const a = L[iy * n + ix], b = L[iy * n + jx], c = L[jy * n + ix], d = L[jy * n + jx];
        v += (a + (b - a) * fx + (c - a + (a - b - c + d) * fx) * fy) * k;
      }
      data[(y * S + x) * 4 + ch] = Math.round(v / 1.6 * 255);
    }
  }
  const t = new THREE.DataTexture(data, S, S, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

export function applyDisplayTone(THREE, renderer, settings, exposure) {
  const modes = { aces: THREE.ACESFilmicToneMapping, agx: THREE.AgXToneMapping,
    neutral: THREE.NeutralToneMapping, reinhard: THREE.ReinhardToneMapping };
  renderer.toneMapping = modes[settings.tone] ?? modes.aces;
  renderer.toneMappingExposure = exposure * (2 ** settings.exposure);
}

export function createPostFx(THREE, renderer, scene, camera, { width, height, pixelRatio = 1, scale = 1 }) {
  // The scene is drawn into `scene3d`; its samples and depth resolve into textures the passes below read.
  let scene3d = null;
  function buildScene(samples) {
    scene3d?.depthTexture?.dispose();
    scene3d?.dispose();
    // Packed 32-bit light with several samples a pixel (half the memory traffic of half floats, which is most of what
    // the samples cost); the film grain hides its coarser steps.
    const format = samples ? { format: THREE.RGBFormat, type: THREE.UnsignedInt101111Type } : { type: THREE.HalfFloatType };
    scene3d = new THREE.WebGLRenderTarget(rawW, rawH, { ...format, depthBuffer: true, stencilBuffer: false, samples });
    scene3d.depthTexture = new THREE.DepthTexture(rawW, rawH, THREE.UnsignedIntType);
    scene3d.texture.name = "scene";
  }

  const target = (w = 1, h = 1, options = {}) => new THREE.WebGLRenderTarget(w, h, {
    type: THREE.HalfFloatType, depthBuffer: false, stencilBuffer: false, ...options,
  });
  const lightingTargets = [target(), target()], reflectionTarget = target();
  const composed = target(), bloomTargets = Array.from({ length: BLOOM_LEVELS }, () => target()), bloomSums = Array.from({ length: BLOOM_LEVELS - 1 }, () => target());
  const display = [0, 1].map(() => target(1, 1, { type: THREE.UnsignedByteType }));
  const meterTarget = target(32, 32, {
    type: THREE.UnsignedByteType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter,
  });
  const exposures = [target(), target()];
  let exposureIndex = 0, needsExposureReset = true;

  const matrices = wrap({
    tDepth: null, uInverseProjection: camera.projectionMatrixInverse, uProjection: camera.projectionMatrix,
    uCameraWorld: camera.matrixWorld, uPixel: new THREE.Vector2(),
  });
  const sunlight = wrap({ uSun: new THREE.Vector3(), uSunColor: new THREE.Color(1, 1, 1) });
  const water = wrap({ uWater: 0 });
  const sunPoint = new THREE.Vector3(), sunView = new THREE.Vector3(), sunDirection = new THREE.Vector3();
  const lightU = { ...matrices, ...wrap({ uAO: 0, uShafts: 0, uSunDir: new THREE.Vector3(0, 1, 0), uSunMap: null, uSunMatrix: new THREE.Matrix4() }) };
  const reflectionU = { ...matrices, ...water, ...wrap({ tScene: null, uWaterTime: 0, uRaySteps: 18 }) };
  const meterU = wrap({ tScene: null });
  const adaptU = wrap({ tMeter: meterTarget.texture, tPrevious: exposures[0].texture, uDelta: 0, uReset: 1, uHighlightGuard: 0, uCap: 1.7 });
  const material = (fragmentShader, uniforms) => new THREE.ShaderMaterial({
    vertexShader: VERTEX, fragmentShader, uniforms, depthWrite: false, depthTest: false, toneMapped: false,
  });
  const lightMat = material(LIGHTING, lightU);
  lightMat.defines = { SLICES: 2, STEPS: 4, AIR_STEPS: 0 };
  const blurU = wrap({ tDiffuse: lightingTargets[0].texture, uTexel: new THREE.Vector2() });
  const blurMat = material(LIGHTING_BLUR, blurU);
  const reflectionMat = material(REFLECTION, reflectionU);
  const meterMat = material(METER, meterU);
  // Water echo: a half-resolution copy of each frame's lit scene (before bloom and tone mapping), with the camera
  // it was seen from. Next frame the water samples it along the reflected ray: a 2D reflection from the image
  // already drawn, in place of drawing the whole scene a second time from a mirrored camera.
  const echoTarget = target();
  const echoU = wrap({ tScene: null });
  const echoMat = material(`uniform sampler2D tScene; varying vec2 vUv; void main(){ gl_FragColor = texture2D(tScene, vUv); }`, echoU);
  const echo = { texture: echoTarget.texture, viewProj: new THREE.Matrix4(), ready: false, wanted: false };
  const adaptMat = material(ADAPT, adaptU);
  const quad = new FullScreenQuad(lightMat);
  function draw(mat, rt) {
    quad.material = mat;
    renderer.setRenderTarget(rt);
    quad.render(renderer);
  }

  const compositeU = {
    ...matrices, ...sunlight, ...water,
    ...wrap({
      tDiffuse: null, tLighting: lightingTargets[1].texture, tReflection: reflectionTarget.texture, tExposure: exposures[0].texture,
      uLightTexel: new THREE.Vector2(), uAOAmount: 0, uSSR: 0, uShafts: 0, uFlare: 0, uAdapt: 0,
    }),
  };
  const compositeMat = material(COMPOSITE, compositeU);
  const downU = wrap({ tDiffuse: null, uTexel: new THREE.Vector2(), uThreshold: 1.2 }), upU = wrap({ tDiffuse: null, tFine: null, uTexel: new THREE.Vector2(), uKeep: 1 });
  const downMats = [1, 0].map((first) => { const m = material(BLOOM_DOWN, downU); m.defines = { FIRST: first }; return m; });
  const upMat = material(BLOOM_UP, upU);
  const black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  black.needsUpdate = true;
  const tone = wrap({ tBloom: black, uBloom: 0, toneMappingExposure: 1 });
  const toneU = { ...tone, ...wrap({ tDiffuse: null }) };
  const toneMat = material(TONE, toneU);
  const fxaaU = wrap({ tDiffuse: null, resolution: new THREE.Vector2() });
  const fxaaMat = new THREE.ShaderMaterial({ vertexShader: FXAAShader.vertexShader, fragmentShader: FXAAShader.fragmentShader, uniforms: fxaaU, depthTest: false, depthWrite: false, toneMapped: false });
  const film = wrap({ tGrain: grainSheet(THREE), uGrain: 0, uGrainSize: 1, uGrainSeed: new THREE.Vector2() });
  const resizeU = { ...film, ...wrap({ tDiffuse: null, uFrom: new THREE.Vector2(1, 1), uTo: new THREE.Vector2(1, 1) }) };
  const resizeMat = material(RESIZE, resizeU);
  let bloomOn = false, bloomThreshold = 1.2, bloomStrength = 0;
  const previousVP = new THREE.Matrix4();
  const lastPosition = new THREE.Vector3(), lastQuat = new THREE.Quaternion();
  let lastProjection = 0, hasHistory = false;
  const gradeU = {
    ...matrices,
    ...wrap({
      tDiffuse: null, uPreviousVP: previousVP, uVignette: .25,
      uFringe: .001, uSaturation: 1, uContrast: 1, uWeak: 0, uDOF: 0, uMotion: 0,
      uDistortion: 0, uPanini: 0, uWhiteBalance: new THREE.Vector3(1,1,1), uTint: new THREE.Color(1,1,1),
      uLift: new THREE.Vector3(), uGamma: new THREE.Vector3(1,1,1), uGain: new THREE.Vector3(1,1,1),
      uShadow: new THREE.Color(), uHighlight: new THREE.Color(), uMixR: new THREE.Vector3(1,0,0),
      uMixG: new THREE.Vector3(0,1,0), uMixB: new THREE.Vector3(0,0,1),
      uCurve: new THREE.Vector4(0,.25,.5,.75), uWhitePoint: 1, uCurveRGB: new THREE.Vector3(.5,.5,.5),
      uSplit: 0, uBalance: 0,
    }),
    ...film, ...tone,
  };
  // The grade develops the scene itself (INLINE_TONE), or takes FXAA's already developed picture; and it draws straight
  // to the screen with the grain (FINAL), or hands over to the resize pass.
  const grades = new Map();
  let operator = TONES.aces;
  function gradeMat(inline, final) {
    const key = inline + "/" + final + "/" + operator;
    if (!grades.has(key)) {
      const m = material(GRADE, gradeU);
      m.defines = { INLINE_TONE: inline ? 1 : 0, FINAL: final ? 1 : 0, OPERATOR: operator };
      grades.set(key, m);
    }
    return grades.get(key);
  }

  /**
   * Build every program a later change of resolution or softening would need, before the match: three compiles one the
   * first time it draws, and apart for the screen and for a target. The real frame then covers what this drew.
   */
  let warmed = "";
  function warm() {
    if (warmed === operator) return;
    warmed = operator;
    toneU.tDiffuse.value = fxaaU.tDiffuse.value = gradeU.tDiffuse.value = resizeU.tDiffuse.value = black;
    for (const inline of [true, false]) { draw(gradeMat(inline, true), null); draw(gradeMat(inline, false), display[0]); }
    draw(toneMat, display[0]); draw(fxaaMat, display[1]); draw(resizeMat, null);
  }

  let cfg = DEFAULT_FX, tier = "regular", grain = POST_TIERS.regular, look = {}, surface = false, sky = null, sunSource = null;
  let rawW = 1, rawH = 1, outW = 1, outH = 1, dt = 0, motion = 0, antialiasLevel = 0;
  const fxaaFootprints = [1, 1.1, 1.2, 1.32, 1.46];
  function applyAntialiasLevel() {
    const footprint = fxaaFootprints[antialiasLevel];
    fxaaU.resolution.value.set(matrices.uPixel.value.x * footprint, matrices.uPixel.value.y * footprint);
  }
  /** Everything worked out from the finished scene and its depth, into small targets. Returns whether to composite. */
  function analyse() {
    matrices.tDepth.value = scene3d.depthTexture;
    if (echo.wanted) {
      echoU.tScene.value = scene3d.texture;
      draw(echoMat, echoTarget);
      echo.viewProj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      echo.ready = true;
    } else {
      echo.ready = false;
    }
    const position = camera.position, quat = camera.quaternion, projection = camera.projectionMatrix.elements[0];
    const continuous = hasHistory && lastPosition.distanceToSquared(position) < 9
      && Math.abs(lastQuat.dot(quat)) > .965 && Math.abs(projection - lastProjection) < .08;
    gradeU.uMotion.value = continuous ? motion : 0;

    let sun = sunlight.uSun.value;
    sun.set(0, 0, 0);
    if (sky && cfg.flare) {
      sunDirection.set(...sky.sun).normalize();
      sunPoint.setFromMatrixPosition(camera.matrixWorld).addScaledVector(sunDirection, 100);
      sunView.copy(sunPoint).applyMatrix4(camera.matrixWorldInverse);
      if (sunView.z < -12) {
        sunPoint.project(camera);
        const strength = 1 - THREE.MathUtils.smoothstep(Math.max(Math.abs(sunPoint.x), Math.abs(sunPoint.y)), 1, 1.42);
        sun.set(sunPoint.x * .5 + .5, sunPoint.y * .5 + .5, strength);
      }
    }
    const ao = lightU.uAO.value > 0 && cfg.aoStrength > 0;
    // Beams need the baked sun map: the light, and whether this frame has it.
    const map = sunSource?.light?.shadow?.map?.depthTexture, beams = !!map && cfg.shafts > 0 && grain.air > 0 && (sunSource.air ?? 1) > 0;
    const air = beams ? grain.air : 0;
    if (lightMat.defines.AIR_STEPS !== air) { lightMat.defines.AIR_STEPS = air; lightMat.needsUpdate = true; }
    if (beams) {
      const light = sunSource.light;
      lightU.uSunMap.value = map;
      lightU.uSunMatrix.value.copy(light.shadow.matrix);
      lightU.uSunDir.value.copy(light.position).sub(light.target.position).normalize();
      lightU.uShafts.value = 1;
      sunlight.uSunColor.value.set(sky?.sunColor ?? light.color);
    }
    const reflect = surface && cfg.ssr > 0;
    compositeU.uAOAmount.value = ao ? cfg.aoStrength : 0;
    compositeU.uSSR.value = reflect ? cfg.ssr : 0;
    compositeU.uShafts.value = beams ? cfg.shafts * 1.7 * (sunSource.air ?? 1) : 0;
    compositeU.uFlare.value = cfg.flare;
    compositeU.uAdapt.value = cfg.adapt;
    if (ao || beams) {
      draw(lightMat, lightingTargets[0]);
      draw(blurMat, lightingTargets[1]);
    }
    if (reflect) {
      reflectionU.tScene.value = scene3d.texture;
      draw(reflectionMat, reflectionTarget);
    }
    if (cfg.adapt > 0) {
      meterU.tScene.value = scene3d.texture;
      draw(meterMat, meterTarget);
      adaptU.tPrevious.value = exposures[exposureIndex].texture;
      adaptU.uDelta.value = dt;
      adaptU.uReset.value = needsExposureReset ? 1 : 0;
      exposureIndex ^= 1;
      draw(adaptMat, exposures[exposureIndex]);
      compositeU.tExposure.value = exposures[exposureIndex].texture;
      needsExposureReset = false;
    } else {
      needsExposureReset = true;
    }
    return ao || beams || reflect || (sun.z > 0 && cfg.flare > 0) || cfg.adapt > 0;
  }
  function drawBloom(source) {
    downU.uThreshold.value = bloomThreshold;
    let from = source;
    bloomTargets.forEach((to, i) => {
      downU.tDiffuse.value = from.texture;
      downU.uTexel.value.set(1 / from.width, 1 / from.height);
      draw(downMats[i ? 1 : 0], to);
      from = to;
    });
    for (let i = BLOOM_LEVELS - 2; i >= 0; i--) {
      upU.tDiffuse.value = from.texture;
      upU.tFine.value = bloomTargets[i].texture;
      upU.uTexel.value.set(1.15 / from.width, 1.15 / from.height);
      upU.uKeep.value = BLOOM_KEEP[i] / BLOOM_KEEP[BLOOM_LEVELS - 1];
      draw(upMat, bloomSums[i]);
      from = bloomSums[i];
    }
    return from.texture;
  }

  function resizeAnalysis() {
    const w = Math.max(1, Math.round(rawW * grain.light)), h = Math.max(1, Math.round(rawH * grain.light));
    for (const t of lightingTargets) t.setSize(w, h);
    reflectionTarget.setSize(w, h);
    compositeU.uLightTexel.value.set(1 / w, 1 / h);
    blurU.uTexel.value.set(1 / w, 1 / h);
  }
  function applyLook() {
    gradeU.uTint.value.set(look.tint ?? 0xffffff).convertLinearToSRGB();
    gradeU.uVignette.value = Math.max(look.vignette ?? .34, .46) * cfg.vignette;
    gradeU.uSaturation.value = (look.saturation ?? 1.03) * cfg.saturation;
    gradeU.uContrast.value = (look.contrast ?? 1.035) * cfg.contrast;
    // Stronger bloom on the real highlights (sun, lamps). The threshold stays as authored, so a bright sky
    // does not bleed into a haze over the whole frame.
    bloomThreshold = look.threshold ?? 1.23;
    bloomStrength = (look.bloom ?? .33) * cfg.bloom * 2.4;
    bloomOn = bloomStrength > .001;
  }

  const api = {
    echo,
    /** The scene as drawn, before any pass: `width` and `height` are the 3D resolution. */
    get scene() { return scene3d; },
    get samples() { return scene3d.samples; },
    /** The baked sun to march for beams of light: { light, air } (air: how dusty, 1 = outdoors), or null. */
    setSun(source) { sunSource = source; },
    /** The most the eye may brighten the picture (its exposure stops there): 1.7 normally, 1 in a dark room. */
    setAdaptCap(v) { adaptU.uCap.value = v; },
    /** Keep (or stop keeping) the water echo copy of each frame. */
    setEcho(on) { echo.wanted = !!on; if (!on) echo.ready = false; },
    setAntialiasLevel(level) {
      const next = THREE.MathUtils.clamp(Math.round(level || 0), 0, fxaaFootprints.length - 1);
      if (next === antialiasLevel) return;
      antialiasLevel = next;
      applyAntialiasLevel();
    },
    /** The screen is `w` x `h` CSS pixels at `dpr`; the 3D scene is drawn at `scale` of that and resized at the end. */
    setSize(w, h, dpr, scale = 1) {
      outW = Math.max(1, Math.round(w * dpr)); outH = Math.max(1, Math.round(h * dpr));
      rawW = Math.max(1, Math.round(outW * scale)); rawH = Math.max(1, Math.round(outH * scale));
      scene3d.setSize(rawW, rawH);
      composed.setSize(rawW, rawH);
      for (const t of display) t.setSize(rawW, rawH);
      bloomTargets.forEach((t, i) => t.setSize(Math.max(1, rawW >> (i + 1)), Math.max(1, rawH >> (i + 1))));
      bloomSums.forEach((t, i) => t.setSize(bloomTargets[i].width, bloomTargets[i].height));
      echoTarget.setSize(Math.max(1, rawW >> 1), Math.max(1, rawH >> 1));
      echo.ready = false;
      matrices.uPixel.value.set(1 / rawW, 1 / rawH);
      resizeU.uFrom.value.set(rawW, rawH);
      resizeU.uTo.value.set(outW, outH);
      // Grain the same size on screen at any resolution: about 1.4 px across at 1080 lines.
      film.uGrainSize.value = Math.max(1, outH / 1080 * 1.4);
      applyAntialiasLevel();
      resizeAnalysis();
      hasHistory = false;
    },
    configure(settings, quality, environment) {
      cfg = settings;
      adaptU.uHighlightGuard.value = environment?.highlightGuard ? 1 : 0;
      tier = quality;
      grain = POST_TIERS[tier] || POST_TIERS.regular;
      resizeAnalysis();
      const samples = Math.min(grain.samples, renderer.capabilities.maxSamples || 0);
      if (samples !== scene3d.samples) buildScene(samples);
      operator = TONES[cfg.tone] || TONES.aces;
      if (toneMat.defines?.OPERATOR !== operator) { toneMat.defines = { OPERATOR: operator }; toneMat.needsUpdate = true; }
      sky = environment?.sky || environment?.space || null;
      if (!sky?.sun) sky = null;
      sunlight.uSunColor.value.set(sky?.sunColor ?? 0xffefd7);
      surface = !!environment?.water;
      water.uWater.value = !surface ? 0 : environment.water === "puddles" ? 2 : 1;
      lightU.uAO.value = cfg.ao === "off" ? 0 : 1;
      // Auto follows the tier; the two named kinds are a light and a thorough one on any tier.
      const [slices, steps] = cfg.ao === "ssao" ? [1, 4] : cfg.ao === "hbao" ? [Math.max(2, grain.slices), Math.max(5, grain.steps)] : [grain.slices, grain.steps];
      if (lightMat.defines.SLICES !== slices || lightMat.defines.STEPS !== steps) { Object.assign(lightMat.defines, { SLICES: slices, STEPS: steps }); lightMat.needsUpdate = true; }
      reflectionU.uRaySteps.value = grain.rays;
      const vec = (key, src) => gradeU[key].value.set(cfg[src + 0], cfg[src + 1], cfg[src + 2]);
      for (const [u, setting] of [["uLift","lift"], ["uGamma","gamma"], ["uGain","gain"], ["uMixR","mixR"],
        ["uMixG","mixG"], ["uMixB","mixB"], ["uCurveRGB","curveRgb"]]) vec(u, setting);
      gradeU.uCurve.value.set(cfg.curve0, cfg.curve1, cfg.curve2, cfg.curve3);
      gradeU.uWhitePoint.value = cfg.curve4;
      gradeU.uWhiteBalance.value.set(1 + cfg.temperature * .12 + cfg.tint * .06,
        1 - cfg.tint * .11, 1 - cfg.temperature * .17 + cfg.tint * .065);
      gradeU.uShadow.value.set(cfg.shadowTone).convertLinearToSRGB();
      gradeU.uHighlight.value.set(cfg.highlightTone).convertLinearToSRGB();
      gradeU.uSplit.value = cfg.split;
      gradeU.uBalance.value = cfg.splitBalance;
      applyLook();
    },
    look(settings = {}) {
      look = settings;
      applyLook();
      api.resetHistory();
    },
    resetHistory() { hasHistory = false; needsExposureReset = true; },
    update(delta, { weak = 0, fringe = 0, aiming = false, motionBlur = true, waterTime = 0 } = {}) {
      dt = delta;
      gradeU.uWeak.value = weak;
      gradeU.uFringe.value = (cfg.fringe * .007 + fringe * cfg.fringe) * (aiming ? .45 : 1);
      gradeU.uDOF.value = cfg.dof * (aiming ? .55 : 1);
      gradeU.uDistortion.value = aiming ? 0 : cfg.distortion;
      gradeU.uPanini.value = cfg.cameraLens;
      // A new pattern every frame, as each frame of film has its own grains.
      film.uGrain.value = cfg.grain;
      film.uGrainSeed.value.set(Math.floor(Math.random() * 512), Math.floor(Math.random() * 512));
      reflectionU.uWaterTime.value = waterTime;
      motion = motionBlur ? cfg.motion * (aiming ? .32 : 1) : 0;
    },
    render() {
      const autoClear = renderer.autoClear;
      try {
        renderer.autoClear = false;
        warm();
        renderer.setRenderTarget(scene3d);
        renderer.autoClear = true;
        renderer.render(scene, camera);
        renderer.autoClear = false;
        let source = scene3d;
        if (analyse()) {
          compositeU.tDiffuse.value = scene3d.texture;
          draw(compositeMat, composed);
          source = composed;
        }
        tone.tBloom.value = bloomOn ? drawBloom(source) : black;
        tone.uBloom.value = bloomOn ? bloomStrength * BLOOM_GAIN * BLOOM_KEEP[BLOOM_LEVELS - 1] : 0;
        tone.toneMappingExposure.value = renderer.toneMappingExposure;
        const soften = antialiasLevel > 0, same = rawW === outW && rawH === outH;
        if (soften) {
          toneU.tDiffuse.value = source.texture;
          draw(toneMat, display[0]);
          fxaaU.tDiffuse.value = display[0].texture;
          draw(fxaaMat, display[1]);
          source = display[1];
        }
        gradeU.tDiffuse.value = source.texture;
        draw(gradeMat(!soften, same), same ? null : display[0]);
        if (!same) {
          resizeU.tDiffuse.value = display[0].texture;
          draw(resizeMat, null);
        }
      } finally {
        renderer.autoClear = autoClear;
      }
      previousVP.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      lastPosition.copy(camera.position);
      lastQuat.copy(camera.quaternion);
      lastProjection = camera.projectionMatrix.elements[0];
      hasHistory = true;
    },
    dispose() {
      scene3d.depthTexture.dispose();
      for (const rt of [scene3d, composed, ...display, ...bloomTargets, ...bloomSums, ...lightingTargets, reflectionTarget, meterTarget, echoTarget, ...exposures]) rt.dispose();
      for (const m of [lightMat, blurMat, reflectionMat, meterMat, adaptMat, echoMat, compositeMat, ...downMats, upMat, toneMat, fxaaMat, resizeMat, ...grades.values()]) m.dispose();
      film.tGrain.value.dispose(); black.dispose();
      quad.dispose();
    },
  };
  buildScene(0);
  api.setSize(width, height, pixelRatio, scale);
  return api;
}
