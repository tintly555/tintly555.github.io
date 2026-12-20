import * as THREE from "three";

// A tight, independent shadow camera sees just the operator. The world light
// can keep its large static map even when the player moves or changes pose.
export function createOperatorShadow() {
  const size = 192;
  const target = new THREE.WebGLRenderTarget(size, size, {
    depthTexture: new THREE.DepthTexture(size, size, THREE.UnsignedIntType),
  });
  const casters = new THREE.Scene();
  const eye = new THREE.OrthographicCamera(-1.5, 1.5, 1.5, -1.5, .1, 18);
  const material = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
  const center = new THREE.Vector3(), light = new THREE.Vector3();
  const uniforms = {
    uActorDepth: { value: target.depthTexture },
    uActorProjection: { value: new THREE.Matrix4() },
    uActorShadow: { value: 0 },
  };
  const receivers = new WeakSet();
  const proxies = [];
  let source;

  function receive(root) {
    root.traverse(o => {
      const m = o.material;
      if (!o.receiveShadow || !m?.isMeshStandardMaterial || m.transparent || m.alphaTest || receivers.has(m)) return;
      receivers.add(m);
      const compile = m.onBeforeCompile, key = m.customProgramCacheKey();
      m.customProgramCacheKey = () => key + "/operator-shadow-1";
      m.onBeforeCompile = function(shader, renderer) {
        compile.call(this, shader, renderer);
        Object.assign(shader.uniforms, uniforms);
        shader.fragmentShader = `
          uniform sampler2D uActorDepth;
          uniform mat4 uActorProjection;
          uniform float uActorShadow;
        ` + shader.fragmentShader.replace("#include <opaque_fragment>", `
          if (uActorShadow > 0.) {
            vec3 wp = cameraPosition - transpose(mat3(viewMatrix)) * vViewPosition;
            vec3 sc = (uActorProjection * vec4(wp,1.)).xyz * .5 + .5;
            if (all(greaterThan(sc,vec3(0.))) && all(lessThan(sc,vec3(1.)))) {
              float occ = 0.;
              for (int i=-1; i<=1; i++) for (int j=-1; j<=1; j++) {
                float z = texture2D(uActorDepth,sc.xy + vec2(float(i),float(j))/${size}.).r;
                occ += smoothstep(.0005,.002,sc.z-z);
              }
              // Keep the skylight and the glow of emissive surfaces in shade.
              outgoingLight -= (reflectedLight.directDiffuse + reflectedLight.directSpecular)
                               * (uActorShadow * occ / 9.);
            }
          }
          #include <opaque_fragment>
        `);
      };
      m.needsUpdate = true;
    });
  }

  function bind(actor) {
    source = actor;
    casters.clear();
    proxies.length = 0;
    // Reuse the rig's geometry and live skeleton. No second animation mixer,
    // inventory meshes, lights, name tags or environment in this pass.
    const meshes = actor.importedOperator?.meshes || [];
    if (!actor.importedOperator) actor.group.traverse(o => {
      if (o.isMesh && !o.material?.transparent) meshes.push(o);
    });
    for (const original of meshes) {
      const proxy = original.clone(false);
      proxy.material = material;
      proxy.frustumCulled = proxy.matrixAutoUpdate = false;
      casters.add(proxy);
      proxies.push({ original, proxy });
    }
  }

  function update(renderer, actor, direction) {
    uniforms.uActorShadow.value = 0;
    if (!actor || !direction || !renderer.shadowMap.enabled) return;
    if (source !== actor) bind(actor);
    actor.group.updateWorldMatrix(true, true);
    for (const {original, proxy} of proxies) {
      proxy.visible = original.visible;
      proxy.matrix.copy(original.matrixWorld);
      proxy.matrixWorldNeedsUpdate = true;
    }
    center.copy(actor.group.position);
    center.y += .94 - .3 * actor.crouchAmt;
    light.copy(direction).normalize();
    eye.position.copy(center).addScaledVector(light, 4);
    eye.lookAt(center);
    eye.updateMatrixWorld();
    uniforms.uActorProjection.value.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse);
    const previous = renderer.getRenderTarget();
    const pending = renderer.shadowMap.needsUpdate;
    try {
      renderer.setRenderTarget(target);
      renderer.render(casters, eye);
      uniforms.uActorShadow.value = .91;
    } finally {
      renderer.setRenderTarget(previous);
      renderer.shadowMap.needsUpdate = pending;
    }
  }
  return { receive, update };
}
