import * as THREE from "three";

// First-person arms cut from the imported soldier, so the view model wears the body's own sleeves and gloves.
// A template per side is cut once from the body mesh in its rest pose: every triangle that hangs mostly
// off the upper arm, forearm, hand and fingers, with its skin weights moved onto a small skeleton of those
// bones. Each hand that holds something gets its own instance: the hand is laid round the grip the glove
// builder described (a bar along local Y, half sizes width x depth), the fingers close until they touch it,
// and the arm reaches back to the shoulder by two-bone IK every frame.

const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const q = () => new THREE.Quaternion();
const FINGERS = ["0", "1", "2", "3", "4"];
const JOINTS = ["", "1", "2"];
const RADIUS = [.0105, .0085, .009, .0085, .0075];
const LIMITS = [[.9, 1.1, 1.0], [1.6, 1.75, 1.2], [1.6, 1.75, 1.2], [1.6, 1.75, 1.2], [1.6, 1.75, 1.2]];

const basisMatrix = new THREE.Matrix4();
function basisQuat(out, x, y) {
  const z = v().crossVectors(x, y);
  return out.setFromRotationMatrix(basisMatrix.makeBasis(x, y, z));
}

function bodyMesh(model, hand) {
  let best = null, most = 0;
  model.traverse(o => {
    if (!o.isSkinnedMesh) return;
    const index = o.skeleton.bones.findIndex(b => b.name === hand);
    if (index < 0) return;
    const si = o.geometry.attributes.skinIndex, sw = o.geometry.attributes.skinWeight;
    let count = 0;
    for (let i = 0; i < si.count; i++) for (let k = 0; k < 4; k++) if (si.getComponent(i, k) === index && sw.getComponent(i, k) > .3) count++;
    if (count > most) { most = count; best = o; }
  });
  return best;
}

function cutArm(model, s) {
  const names = [`Bip01_${s}_UpperArm`, `Bip01_${s}_Forearm`, `Bip01_${s}_Hand`];
  for (const f of FINGERS) for (const j of JOINTS) names.push(`Bip01_${s}_Finger${f}${j}`);
  const source = names.map(n => model.getObjectByName(n));
  if (source.some(b => !b?.isBone)) return null;
  const body = bodyMesh(model, names[2]);
  if (!body) return null;
  const geometry = body.geometry, skeleton = body.skeleton;
  const remap = skeleton.bones.map(b => names.indexOf(b.name));

  // Rest pose in metres: bone world matrices without their (uniform) scale.
  const rest = source.map(b => {
    const p = v(), r = q(), k = v();
    b.matrixWorld.decompose(p, r, k);
    return { p, r };
  });
  const parents = source.map((b, i) => {
    if (i === 0) return -1;
    const index = names.indexOf(b.parent?.name);
    return index >= 0 ? index : 0;
  });

  // Skin matrices that carry each vertex from the mesh to its rest position in the world.
  const toWorld = new THREE.Matrix4().multiplyMatrices(body.matrixWorld, body.bindMatrixInverse);
  const skin = skeleton.bones.map((b, i) => new THREE.Matrix4().multiplyMatrices(toWorld, b.matrixWorld)
    .multiply(skeleton.boneInverses[i]).multiply(body.bindMatrix));
  const turn = skin.map(m => new THREE.Matrix3().setFromMatrix4(m));

  const si = geometry.attributes.skinIndex, sw = geometry.attributes.skinWeight;
  const count = geometry.attributes.position.count;
  const keep = new Int32Array(count).fill(-1);
  const kept = [];
  for (let i = 0; i < count; i++) {
    let arm = 0;
    for (let k = 0; k < 4; k++) if (remap[si.getComponent(i, k)] >= 0) arm += sw.getComponent(i, k);
    if (arm >= .5) { keep[i] = kept.length; kept.push(i); }
  }
  const index = geometry.index ? geometry.index.array : [...Array(count).keys()];
  const triangles = [];
  for (let t = 0; t < index.length; t += 3) {
    const a = keep[index[t]], b = keep[index[t + 1]], c = keep[index[t + 2]];
    if (a >= 0 && b >= 0 && c >= 0) triangles.push(a, b, c);
  }

  const n = kept.length;
  const position = new Float32Array(n * 3), normal = new Float32Array(n * 3);
  const uv = geometry.attributes.uv ? new Float32Array(n * 2) : null;
  const tangent = geometry.attributes.tangent ? new Float32Array(n * 4) : null;
  const skinIndex = new Uint16Array(n * 4), skinWeight = new Float32Array(n * 4);
  const p = v(), sum = v(), nrm = v(), nsum = v(), tan = v(), tsum = v();
  for (let k = 0; k < n; k++) {
    const i = kept[k];
    p.fromBufferAttribute(geometry.attributes.position, i);
    nrm.fromBufferAttribute(geometry.attributes.normal, i);
    if (tangent) tan.fromBufferAttribute(geometry.attributes.tangent, i);
    sum.set(0, 0, 0); nsum.set(0, 0, 0); tsum.set(0, 0, 0);
    const weights = new Map();
    let total = 0;
    for (let c = 0; c < 4; c++) {
      const w = sw.getComponent(i, c);
      if (w <= 0) continue;
      const bone = si.getComponent(i, c);
      sum.addScaledVector(v().copy(p).applyMatrix4(skin[bone]), w);
      nsum.addScaledVector(v().copy(nrm).applyMatrix3(turn[bone]), w);
      if (tangent) tsum.addScaledVector(v().copy(tan).applyMatrix3(turn[bone]), w);
      const to = Math.max(0, remap[bone]);
      weights.set(to, (weights.get(to) || 0) + w);
      total += w;
    }
    sum.divideScalar(total || 1);
    sum.toArray(position, k * 3);
    nsum.normalize().toArray(normal, k * 3);
    if (uv) { uv[k * 2] = geometry.attributes.uv.getX(i); uv[k * 2 + 1] = geometry.attributes.uv.getY(i); }
    if (tangent) {
      tsum.normalize().toArray(tangent, k * 4);
      tangent[k * 4 + 3] = geometry.attributes.tangent.getW(i);
    }
    const top = [...weights].sort((x, y) => y[1] - x[1]).slice(0, 4);
    const norm = top.reduce((acc, [, w]) => acc + w, 0) || 1;
    top.forEach(([bone, w], c) => { skinIndex[k * 4 + c] = bone; skinWeight[k * 4 + c] = w / norm; });
  }
  const cut = new THREE.BufferGeometry();
  cut.setAttribute("position", new THREE.BufferAttribute(position, 3));
  cut.setAttribute("normal", new THREE.BufferAttribute(normal, 3));
  if (uv) cut.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  if (tangent) cut.setAttribute("tangent", new THREE.BufferAttribute(tangent, 4));
  cut.setAttribute("skinIndex", new THREE.BufferAttribute(skinIndex, 4));
  cut.setAttribute("skinWeight", new THREE.BufferAttribute(skinWeight, 4));
  cut.setIndex(triangles);
  cut.computeBoundingSphere();

  // Bone rest transforms, local to each parent, and the inverses the skin is bound with.
  const bones = rest.map((r, i) => {
    const parent = parents[i] >= 0 ? rest[parents[i]] : null;
    const inverse = parent ? parent.r.clone().invert() : q();
    return {
      name: names[i], parent: parents[i],
      position: parent ? v().subVectors(r.p, parent.p).applyQuaternion(inverse) : r.p.clone(),
      quaternion: parent ? inverse.multiply(r.r) : r.r.clone(),
      inverse: new THREE.Matrix4().compose(r.p, r.r, v(1, 1, 1)).invert(),
      rest: r,
    };
  });

  // The palm's own axes in the hand bone's frame: fingers (F), knuckle line pinky to index (K), out of the palm (N).
  const hand = rest[2];
  const local = i => v().subVectors(rest[i].p, hand.p).applyQuaternion(hand.r.clone().invert());
  const base = f => 3 + f * 3;
  const middle = local(base(2)), ring = local(base(3)), pointer = local(base(1)), pinky = local(base(4));
  const F = v().addVectors(middle, ring).normalize();
  let K = v().subVectors(pointer, pinky).normalize();
  const right = s === "R";
  const N = right ? v().crossVectors(K, F) : v().crossVectors(F, K);
  N.addScaledVector(F, -N.dot(F)).normalize();
  K = right ? v().crossVectors(F, N) : v().crossVectors(N, F);
  const knuckles = v().addVectors(middle, ring).multiplyScalar(.5);

  // Elbow hinge at rest, in the upper arm's and the forearm's frames.
  const upperDir = v().subVectors(rest[1].p, rest[0].p), foreDir = v().subVectors(rest[2].p, rest[1].p);
  const hinge = v().crossVectors(upperDir, foreDir).normalize();
  const elbow = {
    upperAxis: bones[1].position.clone().normalize(),
    upperHinge: hinge.clone().applyQuaternion(rest[0].r.clone().invert()),
    foreAxis: bones[2].position.clone().normalize(),
    foreHinge: hinge.clone().applyQuaternion(rest[1].r.clone().invert()),
  };
  elbow.upperBasis = basisQuat(q(), elbow.upperAxis, elbow.upperHinge).invert();
  elbow.foreBasis = basisQuat(q(), elbow.foreAxis, elbow.foreHinge).invert();

  // Each finger closes about the axis across its first segment and the palm normal.
  const fingers = FINGERS.map((_, i) => {
    const chain = [base(i), base(i) + 1, base(i) + 2];
    const first = v().subVectors(local(chain[1]), local(chain[0])).normalize();
    const axis = v().crossVectors(first, N).normalize();
    let frame = q();
    const axes = chain.map(j => {
      const a = axis.clone().applyQuaternion(frame.clone().invert());
      frame = frame.clone().multiply(bones[j].quaternion);
      return a;
    });
    const last = bones[chain[2]];
    const tip = last.position.clone().applyQuaternion(last.quaternion.clone().invert()).multiplyScalar(.9);
    return { chain, axes, tip, radius: RADIUS[i], limits: LIMITS[i] };
  });

  // The upper arm may be stretched along its own axis to reach a far handguard; that needs the axis to be local X.
  const stretchable = Math.abs(elbow.upperAxis.x) > .99;
  return {
    geometry: cut, material: body.material, bones, side: right ? 1 : -1, stretchable,
    upper: bones[1].position.length(), fore: bones[2].position.length(),
    palm: { F, K, N, knuckles }, elbow, fingers,
  };
}

/**
 * Cut both arms from a fresh imported operator (createImportedOperator()). Returns null when the rig is missing
 * or does not have Biped arms, so the caller keeps the procedural gloves.
 */
export function createViewArmKit(rig) {
  if (!rig) return null;
  rig.model.scale.setScalar(rig.model.scale.y);
  rig.root.updateMatrixWorld(true);
  const templates = { R: cutArm(rig.model, "R"), L: cutArm(rig.model, "L") };
  if (!templates.R || !templates.L) return null;
  return {
    templates,
    material: templates.R.material,
    make: spec => makeArm(templates[spec.sign < 0 ? "L" : "R"], spec),
  };
}

const gripPoint = v(), gripTurn = q(), handFrame = new THREE.Matrix4();
function placeHand(t, spec) {
  // The glove builder's grip: a bar along local Y with half sizes width (X) and depth (Z). The palm lies on
  // the +X side for the right hand (-X for the left), the fingers wrap round the front (-Z), the wrist trails
  // behind and below. An underhand grip turns the palm under the bar.
  const sign = spec.sign < 0 ? -1 : 1;
  const tilt = spec.tilt ?? (spec.underhand ? .55 : .42);
  // Roll turns the hand round the bar: positive moves the palm toward the side the fingers wrap to (-Z).
  const roll = spec.roll ?? (spec.underhand ? 1.0 : 0);
  const N = v(-sign * Math.cos(roll), 0, Math.sin(roll));
  const back = v(0, 0, 1).applyAxisAngle(v(0, 1, 0), sign * roll);
  const F = v().copy(back).negate().multiplyScalar(Math.cos(tilt)).add(v(0, Math.sin(tilt), 0)).normalize();
  F.addScaledVector(N, -F.dot(N)).normalize();
  const K = sign > 0 ? v().crossVectors(F, N) : v().crossVectors(N, F);
  const want = new THREE.Matrix4().makeBasis(F, K, N);
  const have = new THREE.Matrix4().makeBasis(t.palm.F, t.palm.K, t.palm.N);
  const rotation = q().setFromRotationMatrix(want.multiply(have.transpose()));
  // Palm surface on the bar: contact a little short of the knuckles, offset by the palm's half thickness.
  const a = spec.width, b = spec.depth;
  const dx = -N.x, dz = -N.z;
  const reach = 1 / Math.sqrt((dx / a) ** 2 + (dz / b) ** 2);
  const contact = v(dx * reach, spec.along ?? 0, dz * reach);
  const knuckles = t.palm.knuckles.clone().applyQuaternion(rotation);
  const inset = spec.inset ?? .028;
  const position = contact.addScaledVector(N, -(spec.palm ?? .017)).sub(knuckles).addScaledVector(F, inset);
  return { position, rotation };
}

function closeFingers(t, bones, hand, spec) {
  const a = spec.width, b = spec.depth;
  const frames = [];
  const point = v(), at = v(), from = v();
  const inside = (p, r) => (p.x / (a + r)) ** 2 + (p.z / (b + r)) ** 2 < 1 && Math.abs(p.y) < (spec.length ?? .2);
  for (const [f, finger] of t.fingers.entries()) {
    if (!finger) continue;
    if (spec.indexed && f === 1) {
      const pose = spec.trigger ?? [.18, .62, .34];
      finger.chain.forEach((j, k) => bones[j].quaternion.setFromAxisAngle(finger.axes[k], pose[k]).multiply(t.bones[j].quaternion));
      continue;
    }
    let frame = new THREE.Matrix4().compose(hand.position, hand.rotation, v(1, 1, 1));
    for (const [k, j] of finger.chain.entries()) {
      const rest = t.bones[j];
      const next = k < 2 ? t.bones[finger.chain[k + 1]].position : finger.tip;
      let angle = 0;
      for (let step = 0; step <= 60; step++) {
        const trial = finger.limits[k] * step / 60;
        const turn = q().setFromAxisAngle(finger.axes[k], trial).multiply(rest.quaternion);
        const local = new THREE.Matrix4().compose(rest.position, turn, v(1, 1, 1));
        const joint = frame.clone().multiply(local);
        from.setFromMatrixPosition(joint);
        at.copy(next).applyMatrix4(joint);
        let touches = false;
        for (const s of [.35, .7, 1]) if (inside(point.lerpVectors(from, at, s), finger.radius)) touches = true;
        if (touches) break;
        angle = trial;
      }
      const turn = q().setFromAxisAngle(finger.axes[k], angle).multiply(rest.quaternion);
      bones[j].quaternion.copy(turn);
      frame = frame.multiply(new THREE.Matrix4().compose(rest.position, turn, v(1, 1, 1)));
    }
  }
}

function makeArm(t, spec) {
  const group = new THREE.Group();
  group.name = "viewArmReal";
  // The upper arm, forearm and hand hang straight off the group, each posed in its own right, so the upper arm
  // can be stretched without stretching what follows it. The fingers keep their chains under the hand.
  const bones = t.bones.map((b, i) => {
    const bone = new THREE.Bone();
    bone.name = b.name;
    bone.position.copy(i < 3 ? b.rest.p : b.position);
    bone.quaternion.copy(i < 3 ? b.rest.r : b.quaternion);
    return bone;
  });
  bones.forEach((bone, i) => {
    const parent = t.bones[i].parent;
    (i < 3 || parent < 0 ? group : bones[parent]).add(bone);
  });
  const mesh = new THREE.SkinnedMesh(t.geometry, t.material);
  mesh.name = "viewArmSkin";
  mesh.frustumCulled = false;
  group.add(mesh);
  mesh.bind(new THREE.Skeleton(bones, t.bones.map(b => b.inverse.clone())), new THREE.Matrix4());
  const hand = placeHand(t, spec);
  closeFingers(t, bones, hand, spec);
  group.userData.viewArm = {
    t, bones, hand, side: t.side, spec,
    trigger: spec.indexed ? t.fingers[1] : null,
    triggerPose: spec.trigger ?? [.18, .62, .34],
  };
  return group;
}

const shoulder = v(), wrist = v(), pole = v(), elbowAt = v(), along = v(), bend = v(), upperDir = v(), foreDir = v();
const hinge = v(), local = v(), scale = v(), scratchPos = v();
const handTurn = q(), upperTurn = q(), foreTurn = q(), followTurn = q(), swing = q(), groupTurn = q(), scratch = q();

/**
 * Pose one arm: the hand stays where it was laid on the grip, the shoulder sits at `shoulderAt` and the elbow
 * swings toward `poleAt` (both in camera space). A grip out of reach stretches the upper arm (view models sit
 * further from the eye than a real gun would), never the forearm or the hand. `squeeze` closes the trigger finger.
 */
export function poseViewArm(arm, camera, shoulderAt, poleAt, squeeze = 0) {
  const data = arm.userData.viewArm;
  const { t, bones, hand } = data;
  const parent = arm.parent;
  parent.updateWorldMatrix(true, false);
  parent.matrixWorld.decompose(scratchPos, handTurn, scale);
  const size = scale.x;
  wrist.copy(hand.position).applyMatrix4(parent.matrixWorld);
  handTurn.multiply(hand.rotation);
  shoulder.copy(shoulderAt).applyMatrix4(camera.matrixWorld);
  pole.copy(poleAt).applyMatrix4(camera.matrixWorld);
  const L2 = t.fore * size;
  let L1 = t.upper * size;
  along.subVectors(wrist, shoulder);
  let reach = along.length();
  const shortest = Math.abs(L1 - L2) + .02 * size;
  if (reach < shortest && reach > 1e-6) {
    shoulder.addScaledVector(along, (reach - shortest) / reach);
    along.subVectors(wrist, shoulder);
    reach = along.length();
  }
  // Keep a slight bend at the elbow: past it, lengthen the upper arm, or (without a stretchable bone) step the
  // shoulder toward the hand.
  const straight = reach / .985;
  let stretch = 1;
  if (straight > L1 + L2) {
    if (t.stretchable) {
      stretch = (straight - L2) / L1;
      L1 = straight - L2;
    } else {
      shoulder.addScaledVector(along, (reach - (L1 + L2) * .985) / reach);
      along.subVectors(wrist, shoulder);
      reach = along.length();
    }
  }
  along.divideScalar(reach);
  bend.subVectors(pole, shoulder);
  bend.addScaledVector(along, -bend.dot(along));
  if (bend.lengthSq() < 1e-8) bend.set(0, -1, 0).addScaledVector(along, -along.y);
  bend.normalize();
  const reachAlong = (L1 * L1 - L2 * L2 + reach * reach) / (2 * reach);
  elbowAt.copy(shoulder).addScaledVector(along, reachAlong).addScaledVector(bend, Math.sqrt(Math.max(0, L1 * L1 - reachAlong * reachAlong)));
  upperDir.subVectors(elbowAt, shoulder).normalize();
  foreDir.subVectors(wrist, elbowAt).normalize();
  hinge.crossVectors(upperDir, foreDir);
  if (hinge.lengthSq() < 1e-8) hinge.crossVectors(bend, along);
  hinge.normalize();
  basisQuat(upperTurn, upperDir, hinge).multiply(t.elbow.upperBasis);
  basisQuat(foreTurn, foreDir, hinge).multiply(t.elbow.foreBasis);
  // Let the forearm roll partway toward the hand, so the twist is shared by the elbow and the wrist.
  followTurn.copy(handTurn).multiply(scratch.copy(t.bones[2].quaternion).invert());
  swing.setFromUnitVectors(local.copy(t.elbow.foreAxis).applyQuaternion(followTurn), foreDir);
  followTurn.premultiply(swing);
  foreTurn.slerp(followTurn, data.spec.follow ?? .5);

  arm.updateWorldMatrix(false, false);
  arm.getWorldQuaternion(groupTurn).invert();
  bones[0].position.copy(arm.worldToLocal(local.copy(shoulder)));
  bones[0].quaternion.copy(groupTurn).multiply(upperTurn);
  bones[0].scale.set(stretch, 1, 1);
  bones[1].position.copy(arm.worldToLocal(local.copy(elbowAt)));
  bones[1].quaternion.copy(groupTurn).multiply(foreTurn);
  bones[2].position.copy(arm.worldToLocal(local.copy(wrist)));
  bones[2].quaternion.copy(groupTurn).multiply(handTurn);
  if (data.trigger) {
    const finger = data.trigger;
    finger.chain.forEach((j, k) => {
      const angle = data.triggerPose[k] + (k ? squeeze : squeeze * .4);
      bones[j].quaternion.setFromAxisAngle(finger.axes[k], angle).multiply(t.bones[j].quaternion);
    });
  }
}
