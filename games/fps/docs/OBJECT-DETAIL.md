# Object detail: full improvement guide

Goal: make the world's objects read as real, finely made things (edges that catch light, surfaces with wear and grain, shapes that are truly round, believable shadows) instead of low-poly, flat-textured props. This guide has no ceiling on quality. It says what exists, what the constraints are, and what to build next. Where a limit appears, it is a constraint of this engine, not a cap on ambition.

Read this whole file before changing anything. Also read `CLAUDE.md` at the repo root, which holds the engine rules that every change here must respect.

---

## 1. What already exists

### 1.1 `js/world-detail.js` (the detail pass)

Runs once per map build, from `markBakeCasters()` in `js/main.js`, before the sun shadow is baked. So shadows are drawn from the finished shapes.

- `bevelRadius(w, h, d)`: rounding radius for a box. 0 if the smallest side is under 2.4 cm or the largest is over 6 m. Otherwise `min(0.035, max(0.004, smallest * 0.12))`.
- `detailBox(THREE, w, h, d, tile, uvFrom, radius)`: a hand-written rounded box. 6 faces inset by the radius, 12 edge strips, 8 corner triangles, 44 triangles total. Six material groups in `BoxGeometry` face order, so existing per-face materials still line up. UVs are metres / `tile`, or come from `uvFrom(face, u, v)`.
- `refineWorld(THREE, root, skip, { relief })`: walks the scene. Swaps `BoxGeometry` for `detailBox`, gives `CylinderGeometry`/`ConeGeometry`/`SphereGeometry` enough radial segments to read round (`roundSides`), and patches lit opaque `MeshStandardMaterial`s with the relief shader (world-space grain and roughness smudges). Skips skinned and morph meshes, anything with `userData.noDetail`, and anything in `skip`.
- `batchBox(THREE, w, h, d, tile)`: the same rounded box, used by the PvP and gauntlet `Batch.box` and `Batch.beam` helpers.
- `reliefSwitch.value`: 1 on, 0 off. `__zn.relief(false)` toggles it for A/B timing. The relief is off on POTATO.
- `gameSettings.flatWorld` is read by `markBakeCasters()` to skip the pass. Nothing sets it yet.

Reported numbers: `__zn.detail` (boxes rounded, round parts, materials patched, triangles kept).

### 1.2 Shadows

- Every map's sun is baked once at 8192 (4096 on small GPUs) by `bakeSun()` in `js/main.js`, using `js/shadows.js` (soft PCF, penumbra from the baked depth range). Re-baked after a quality change.
- Anything that moves casts through the actor pass (`createActorShadow`) each frame.
- `__zn.shadows` reports baked lights, moving casters and the watch state.

### 1.3 Materials and textures

- Procedural surface canvases in `js/gauntlet-surfaces.js` (concrete, steel, grating, asphalt, ice, composite, hull, regolith, factory), each with a normal map.
- Gun surfaces in `getGunSurfaces()` (`js/main.js`), procedural canvases with UVs in metres.
- Terrain splat textures and triplanar rock in `js/terrain.js`.
- PvP map textures in `js/pvp-nature.js` (soil, gravel, dirt, road, strata, shingle).

---

## 2. Hard constraints (do not break these)

These come from real failures recorded in `CLAUDE.md`. Each one has broken the game before.

1. **Six point lights per map at most.** Every lit material compiles against every point light. Past about eight, lit surfaces vanish. Use emissive meshes and sprites for glow.
2. **Never add or remove a light mid-game**, and never let a first-time shader compile happen mid-fight. New material kinds need to be warmed up behind the loading screen (see `prewarmBossFight()`).
3. **No backtick in a GLSL comment** inside a shader template literal. It ends the string and the whole game fails to load.
4. **Shader time must be small.** Pass `t % 7200` into any shader uniform, or noise turns to garbage.
5. **Coplanar faces flash.** Keep decoration 1 to 2 cm off a collider's face. Use `tools/coplanar-audit.js` to find pairs.
6. **Collision must match what you see.** Nothing walkable may lack a collider, and no collider may stand in empty air. Use `tools/collision-audit.js` after geometry changes. Turned or round objects collide round (`kit.latheCollider`, `kit.autoCollide`).
7. **Bump every `?v=`** you change, in the importing file and in `index.html`, and run `node --check` on each edited module.
8. **Gauntlet and PvP parity.** The first-person view must match the third-person view. Nothing you can see may be missing from the other view.
9. **POTATO must still run.** Shadow maps and the relief pass are off on POTATO. Anything you add must have a POTATO path.
10. **Do not commit unless asked.** Do not touch `backup.html`. Do not edit the `chat` repo for this work (it powers other applications).
11. **Frame budget.** `dt` is capped at 33 ms, so a slow frame stretches timers. Measure with `TPUT` (A-B-B-A order) before and after every change. Do not claim a speed-up without a number.

---

## 3. How to measure

Run the game with `?debug=1`. Load a map with `__zn.start(map, tier, level)`.

- Frame cost: `TPUT(n)` from the scratchpad perf helper, or `__zn.post`/`renderer.info`. Compare A-B-B-A, never A-A-B-B.
- Triangles: `renderer.info.render.triangles` with the object visible and hidden.
- Shadow: `__zn.shadows` must show `pending` false after a bake, and `moving` stable on a healthy map.
- Detail: `__zn.detail` for box, round and material counts. `__zn.relief(false)` for the grain cost.
- Collision: `tools/collision-audit.js`, loaded into a `?debug=1` page, then `audit({ half })`.
- Z-fighting: `tools/coplanar-audit.js`, then `coplanar()`.

Check every map that the change touches, and at least one POTATO run, one REGULAR run and one EXTREME run.

---

## 4. What to build next (the full list)

Ordered roughly by visual payoff per cost. Each item says where it lives and what done looks like.

### 4.1 Modelled detail for the common props
Doors, windows, crates, barrels, lamp posts, benches, signs, fences, railings, pipes, valves, ladders, sandbags, crates with straps, cables.

- Build each as several parts: frame, panel, hardware, wear. Hinges, handles, nails, bolts, rivets, bevelled panels, recessed panels.
- Put them in `kit.deco` (scenery, no collision) or `kit.box` (collidable), as the prop requires.
- Done when: a close-up at 1 m shows a separate hinge, a handle and a panel seam, and the prop's collider still matches it (run the collision audit).

### 4.2 Normal maps and roughness on the new parts
- Extend `patchSurface` in `world-detail.js` to read a per-material normal map when one is set, instead of only procedural grain.
- Keep `customProgramCacheKey` unique per variant, so the shader cache does not mix variants.
- Done when: the normal map adds visible relief at 1 m and fades out cleanly with distance (use `fwidth`, as the current relief does).

### 4.3 Higher-resolution textures for close surfaces
- Canvas textures in `gauntlet-surfaces.js` are 256 to 512 px. Add a 1024 px variant for surfaces the player can reach, chosen by tier.
- Watch GPU and RAM use on weaker devices: generate on demand, and dispose the old texture when a tier changes.

### 4.4 Wear, dirt and edge grime
- Edge darkening and dust in corners, from the box's bevel (the rounded edge is the natural place for highlights and wear).
- A vertex-colour pass on `detailBox` faces, or a world-space AO term, computed once at build time.

### 4.5 Shape detail for round parts
- Pipes, tanks, poles, spheres: already rounded by `roundSides`. Add flanges, bolts and welds as separate small meshes.
- Done when: a pipe joint shows a flange and bolt heads, and the joint collides as the round body it is.

### 4.6 Terrain and foliage close-up
- Grass and rock already exist. Add close-range micro-detail: pebbles on ground, leaf litter, dried mud cracks on the nearest ring of terrain only (distance-gated, so the cost is local).
- Foliage: `foliage-realism.js` (HIGH strength from REGULAR). Extend close-range leaf detail, not the far field.

### 4.7 Lighting and shadow realism
- Contact shadows already come from the soft shadow filter. Check that rounded edges do not self-shadow (shadow acne) on every map after 4.1 lands. Adjust `sunPenumbra` bias only if needed.
- Ambient occlusion: `post-fx` already has SSAO and HBAO. Check corners after the rounded boxes land.

### 4.8 Level of detail
- Far props should not pay for close detail. Use `THREE.LOD` or distance-gated `visible` for the close-only parts (4.1, 4.5), with hysteresis so they do not pop.
- Done when: the triangle count drops by a measured amount at 40 m, and nothing pops within 10 m.

### 4.9 Audio and feedback for detail
- Surface-specific footsteps and impact sounds already exist in `world-audio.js` (`steelStep`, and others). Match new materials to a sound.

---

## 5. Working method (for whoever does this next)

1. Pick one map and one prop type. Do not touch all maps at once.
2. Make the change behind a setting or a `userData` flag, so it can be turned off to A/B.
3. Measure before and after (section 3). Write the numbers in the commit message or the change note.
4. Run `node --check` on each module, bump the `?v=` tags, hard-refresh and load the map with `?debug=1`.
5. Run the collision and coplanar audits on the map.
6. Check POTATO, REGULAR and EXTREME. Check first person and third person.
7. Report what was changed, what was measured, and what was not verified.

Do not claim the change works until steps 3 to 6 are done.

---

## 6. Known gaps and risks

- The relief pass costs frame time on REGULAR and up. Measure it on the target map before widening it.
- `flatWorld` is a dead flag. Either wire it to a setting or remove it.
- Map-specific props are spread across `pvp-map-*.js` and `gauntlet-themes.js`. Changes to shared helpers (`Batch`, `kit`) affect every map, so test more than one.
- Shadow acne on rounded edges has not been checked on every map.

---

## 7. Where things are

| What | Where |
|---|---|
| Detail pass | `js/world-detail.js` |
| Detail hook and bake | `markBakeCasters()`, `bakeSun()` in `js/main.js` |
| Shadows | `js/shadows.js` |
| PvP map kit | `js/pvp-maps.js`, `js/pvp-map-*.js` |
| Gauntlet themes and batches | `js/gauntlet-themes.js`, `js/gauntlet-surfaces.js` |
| Gun models | `makeWeaponModel`, `GunKit` in `js/main.js` |
| Post effects | `js/post-fx.js`, `js/post-fx-shaders.js`, `js/post-fx-settings.js` |
| Audits | `tools/collision-audit.js`, `tools/coplanar-audit.js` |
| Engine rules | `CLAUDE.md` (repo root) |
