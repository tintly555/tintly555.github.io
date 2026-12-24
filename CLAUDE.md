# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this repo is

A static GitHub Pages site at **https://tintly555.github.io/** that hosts several browser games. The repo root holds a hand-written `index.html` that links to each game in `games/<name>/index.html`. The games are `games/2048`, `games/fps`, `games/shooter`, `games/shooter2` and `games/territorial`. There is no package.json, no test runner, no linter and no CI build. Every game ships as static files that GitHub Pages serves directly.

**Live URL:** https://tintly555.github.io/games/fps/
**Branch:** `main` (publishes to GitHub Pages on push).

## Running locally

Serve the repo root with any static server and open the game in a browser:

```bash
# from repo root — serves on http://localhost:8000
python3 -m http.server 8000
# then open http://localhost:8000/games/fps/
```

Module files are cached aggressively. After edits, hard refresh (`⌘+Shift+R` / `Ctrl+Shift+R`) or use an incognito window. The page also loads `js/main.js` and `translation.js` with `?v=` query strings, so **bump the version string in the importing file** when you change a module (see "Cache-busting" below).

## The FPS game (`games/fps/`)

The main project. Files:

- `index.html` (~3,700 lines) is the page shell. It holds the inline `<style>` and the boot scripts, and loads `interface.css` and the modules below. It contains no gameplay code.
- `interface.css` holds the newer UI styles: the console-style skin for the achievements and settings modals, the menu, the gauntlet panels and the cursor rule.
- `js/main.js` (~28,300 lines) is the game. Almost all gameplay, rendering, UI wiring and audio lives here.
- `js/` also holds the modules listed under "Modules" below.
- `images/`, `media/`, `models/`, `svg/` hold assets.
- **`backup.html` is an older snapshot. Do not edit it.** If `index.html` looks half-edited after a botched write, check `git status` and `git diff` before assuming the working file is the truth.

**Build step: none.** `index.html` loads `js/main.js` directly as an ES module (`<script type="module" src="js/main.js?v=…">`). No page loads `games/fps/main.min.js`. The minified file is a leftover from an earlier build and is not used, so editing `js/main.js` is enough. Only rebuild it if the user asks for it:

```bash
npx terser games/fps/js/main.js --compress --mangle --module --output games/fps/main.min.js
```

### Modules

`index.html` and `js/main.js` load these files:

| File | What it does |
|---|---|
| `js/main.js` | Game, renderer, UI wiring, audio graph, weapons, enemies, maps, achievements. |
| `js/translation.js` | i18n. 17 locales (`en`, `zh`, `es`, `hi`, `ar`, `fr`, `pt`, `ru`, `ja`, `de`, `ko`, `it`, `nl`, `pl`, `tr`, `vi`, `id`). Loaded by a dynamic `import()` in `main.js`. |
| `js/game-cursor.js` | Decides when the game cursor is shown (see "Cursor"). |
| `js/world-audio.js` | `createWorldAudio()`: footsteps, water, zombie voices, distant gunfire, room reverb. |
| `js/foley.js` | `renderFoley()`: every footstep and water sound, synthesized (heel and toe contacts per floor; water from filtered noise and rising bubbles). |
| `js/gauntlet-courses.js` | Gauntlet chapter names and the course list (`extendGauntletCourses`). |
| `js/gauntlet-obstacles.js` | Gauntlet obstacle types (`makeGauntletObstacle`). |
| `js/gauntlet-runtime.js` | Gauntlet runtime (`createGauntletRuntime`): movers, fields, nodes, hazards. |
| `js/gauntlet-art.js` | Gauntlet obstacle art (`createGauntletArt`): the fields, nodes and hazards, built as real devices (fans, belts, jammers, ice). |
| `js/gauntlet-surfaces.js` | Procedural surface textures with normal maps (concrete, steel, grating, asphalt, ice, composite, hull, regolith, factory). |
| `js/gauntlet-path.js` | Free-form course geometry: `trace` (path with any turn and slope), `slabBoxes` (axis-aligned collision slabs that follow a ribbon), `createPathGeometry` (drawn ribbons, cut into ~14 m chunks), `Footprints` (keeps the course from crossing itself). |
| `js/gauntlet-legs.js` | Course layout: `lengthenSegs` stretches every authored course to ~5.8×, `composeLeg` invents the winding legs (bends, hairpins, spirals, climbs), `layoutSeg` lays a free segment onto the path. Deterministic per level. |
| `js/gauntlet-themes.js` | The ten chapter environments (`createGauntletThemes`): materials, lighting, fog, ground-level scenery, platform supports, hover decks. |
| `js/boss-navigation.js` | Boss pathing grid (`createBossNavigation`). |
| `js/boss-creature.js` | The boss: an armoured eight-legged creature (`createBossCreature`): rig, leg IK, claws, tail, poses per animation, hit table. |
| `js/boss-parts.js` | The creature's sculpted parts (`getBossParts`): body, plates, core, claws, legs, tail, stinger, each a signed-distance field meshed once and shared. |
| `js/boss-sculpt.js` | Sculpting toolkit: SDF shapes, smooth union, noise, and the surface-nets mesher (`meshField`) that bakes colour, occlusion and glow channels. |
| `js/mission-console.js` | Mission-select console in the menu (`createMissionConsole`). |
| `js/pvp-maps.js` | The five PVP maps and their build kit (`createPvpMaps`): `pvp-map-foundry.js` (CINDERWORKS, id `crossfire`), `pvp-map-station.js` (HALCYON RING, `crossfire_grid`, a rotating habitat with terraces, markets, a park and a truss bridge), `pvp-map-ruins.js` (SUNKEN TEMPLE, `pvp_ruins`), `pvp-map-town.js` (DUSTFALL, `pvp_town`), and `pvp-map-bright.js` (SUNCOURT, `pvp_bright`). |
| `js/pvp-nature.js` | Natural things for the PVP maps (`createNature`): sky and space shaders, PMREM environment, leaf-card trees/ferns/grass/vines/palms, soil, gravel, dirt, road, strata and shingle textures, rocks, buttes, skyline, cactus, water, glass, molten metal. |
| `js/pvp-world.js` | Moving platforms/doors and hurt/push/slow/float/launch zones for the PVP maps, on one shared wall-clock (`createPvpWorld`). |
| `js/terrain.js` | Ground for the PVP maps: `Heightfield`, splat-layer terrain material and meshes, far terrain, `spline`, `distanceField`, `rectIndex`, `rockGeometry`, triplanar rock. |
| `js/flora.js` | Plants (`createFlora`): the species table, variants built once per species with the same foliage geometry at every viewing distance, instanced placement, collision columns sampled from each variant's bark, grass. |
| `js/maze-world.js` | Zombie Arena: what the maze is (`createMazeWorld`). Chunks of 15×15 cells, areas, rooms, ways in and out, changed rooms, floors, doors, collision boxes, bullets, zombie paths. See "The maze". |
| `js/maze-rooms.js`, `js/maze-wilds.js` | The room kinds (`ROOM_TYPES`) with what stands in them (`Dress`), and the places several chunks across (`WILDS`: meadow, pools, car park, suburb, shore, canyon, woods, ...) and the decaying repeated rooms (`decay`). |
| `js/maze-realms.js`, `js/maze-compose.js` | What belongs together (`makeRealm`: a family of surfaces, furniture, lamps and doors plus two or three rules) and rooms put together from parts (`planMade`, `dressMade`: floor plan, inner walls, ceiling, arrangement, idea). |
| `js/maze-shift.js`, `js/maze-journal.js` | Rooms that become other rooms while nobody looks, and what this player has already seen (`localStorage`). |
| `js/maze-forms.js`, `js/maze-skins.js`, `js/maze-props.js` | Curved and slanted walls, rolling ground and shaped roofs; the visual styles (`LOOKS`) and their one shader; the furniture (`PROPS`). |
| `js/maze-build.js`, `js/maze-prints.js`, `js/maze-worker.js` | Turns a chunk into meshes (`createMazeBuilder`), the printed sheet of pictures, and the worker thread that does the building. |
| `js/maze-stage.js` | Runs the maze in the game (`createMazeStage`): streaming, pooled lamps, haze, water, zombies' feet. |
| `js/maze-balloons.js` | Balloons as physical things (`createMazeBalloons`): they rise, drift, get pushed, collide and burst when shot. |
| `js/maze-light-occlusion.js` | Zombie Arena: maze walls block light, and light bounces from cell to cell (`createMazeLightOcclusion`). Three texels a cell for 5×5 chunks, and a patch of three's `lights_pars_begin` that walks the grid from each point/spot light to the surface. The lamps have no shadow maps. |
| `js/coplanar-fix.js` | PvP maps: faces of two meshes in one plane flashed as the camera moved. `fixCoplanar` runs once per map from `markBakeCasters` (0.2 to 0.9 s, behind the loading screen), finds same-plane overlaps (as `tools/coplanar-audit.js` does), and gives the hidden mesh a polygon-offset depth bias for its own draws only (`onBeforeRender`/`onAfterRender`). Terrain loses to what lies on it; otherwise the mesh with more surface in the plane wins. Only the finest level of a terrain `THREE.LOD` is scanned; hidden, bake-only and large unlit meshes are skipped. `__zn.coplanarFix` reports it; `__zn.coplanar(false)` turns the bias off to compare. Same-mesh overlaps inside one merged batch are not handled. |
| `js/water-body.js` | Rivers and pools (`createWaterBody`): a surface along a path or over a disc, wading test, the planar mirror used by `host.waterMirror`. |
| `js/water-contact.js` | Entry, wakes, exit speed, object buoyancy and bullet travel through water. |
| `js/shadows.js` | Sun shadows: soft-penumbra PCF for baked suns (`installSoftShadows`), 8192 baked maps (`allocateBakedShadow`, `sunPenumbra`), and the per-frame actor pass for things that move (`createActorShadow`). |
| `js/world-detail.js` | World detail pass (`refineWorld`, run from `markBakeCasters` before every bake): props' box edges rounded over (`detailBox`, 44 triangles, also used by the PvP and gauntlet `Batch.box`/`beam`), round parts given enough sides to stay round, and a fine world-space grain plus roughness smudges on lit opaque materials (not on POTATO). Boxes over 6 m or under 2.4 cm stay sharp. `__zn.detail` reports counts; `__zn.relief(false)` turns the grain off to measure it. |
| `js/operator-view-arms.js` | First-person arms cut from the imported soldier (`createViewArmKit`, `poseViewArm`), so first person wears the body's own sleeves and gloves. |
| `js/landscape.js` | Seeded ridges outside Training and the outdoor Gauntlet courses. |
| `js/post-fx.js` + `js/post-fx-shaders.js` | The picture after the scene is drawn (`createPostFx`): multisampled scene target, occlusion, sunbeams, water, bloom, grade, upscaling, grain. `POST_TIERS` says what each quality level spends. |
| `js/cloud-map.js` | Clouds (`createCloudMap`): volumetric cloud marched into a map of the sky, a strip a frame. |
| `js/socket.io.min.js` | Local fallback for the Socket.IO client (the CDN copy is loaded first). |

### Cache-busting

Every `?v=` string must change when its file changes, or browsers keep the old code:

- `index.html`: `<script type="module" src="js/main.js?v=…">` and `js/game-cursor.js?v=…` and `interface.css?v=…`.
- `js/main.js`: `import … from "./gauntlet-*.js?v=…"` (`gauntlet-runtime.js` imports `gauntlet-obstacles.js` and `gauntlet-art.js` with their own `?v=`), `./boss-navigation.js?v=…`, `./mission-console.js?v=…`, `./pvp-maps.js?v=…` (which imports the five `pvp-map-*.js` with their own `?v=`), `./pvp-world.js?v=…`, `./post-fx.js?v=…`, `./world-audio.js?v=…` (which imports `foley.js` with its own), `./water-contact.js?v=…`, `./maze-stage.js?v=…` (the `maze-*.js` files import each other and start `maze-worker.js` with their own `?v=`: bump them all together, or two copies of one module load; `maze-build.js` also imports `gauntlet-art.js`, with the same `?v=` as `gauntlet-runtime.js` uses), and the dynamic `import("./translation.js?v=…")`.

Use a new date-and-tag suffix (e.g. `20261111-hpbar-v1`) and keep the pairs consistent when you change them.

### Game architecture (high level)

- **Renderer:** Three.js r182 from jsDelivr (import map in `index.html`). The scene, camera, renderer and most geometry are built at boot.
- **Game loop:** `animate()` runs every frame. It computes `rawDelta = clock.getDelta()` and `dt = Math.min(rawDelta, 0.033)`, then runs input → player → weapon → footsteps → enemies → boss projectiles → tracers → effects → render. AI is gated on `gameWorldReady && controlsInputReady()`, so zombies stay still until the player clicks in.
- **Maps:** `CURRENT_MAP` (`let CURRENT_MAP = "arena"`) selects a builder from `MAP_BUILDERS`: `arena`, `boss_arena`, `crossfire`, `crossfire_grid`, `pvp_ruins`, `pvp_town`, `pvp_bright`, `training`, `gauntlet`. Mode predicates include `isArenaLikeMap`, `isBossArenaMap`, `isPvpCrossfireMap`, `isBrightIndoorMap`, `isTrainingMap` and `isGauntletMap`.
- **Maze (Zombie Arena):** `mazeOn()` gives the stage (`js/maze-stage.js`) while the arena is played. See "The maze".
- **Multiplayer:** Socket.IO client talking to the relay at `https://discord.jimmyqrg.com` (meta tag `game-multiplayer-origin`, overridable in Settings → SERVER). Offline mode uses `createOfflineSocketStub()`, which fakes rooms.
- **Achievements:** `ACHIEVEMENT_DEFS` (id, nameKey, hintKey, color, category, icon, secret), `achievementsUnlocked` (state), `renderAchievementsPanel()` and `showAchievementDetail()`. Categories render in this order: `combat`, `pvp`, `progression`, `secret`.
- **Unlock toast:** `#achToastWrap` at the top of the screen, 3-second auto-dismiss, queued when several unlock at once.

### i18n

`tr(key, fallback)` looks up the string for the current language. Missing keys return the English fallback, so **pass real English text as the second argument.** Add new strings to the `en` block in `js/translation.js` first; the other 16 locales fall back to English until translated.

### Menu-wall 3D scene (Experimental)

A Three.js scene behind the main menu shows a wall and a lamp. It is opt-in through "Animated background light visual" in Settings → GRAPHICS (default off). When off, the `.menu::before` pseudo-element (driven by `--game-ui-menu-bg`) is the background.

**Menu-wall audio reactivity (700 Hz band):**
- An `AnalyserNode` (`menuBgmAnalyser`) is created in `ensureMenuBgmAudio()`, tapped from the menu BGM after its gain node.
- `menuBgmFreqBuf` holds the frequency data. Bins above 700 Hz are ignored. The 700 Hz bin has the most weight, falling off linearly to its neighbours.
- Lamp intensity is `MENU_BACKDROP_LIGHT_FIXED * (1.0 + musicMul + baselineFlicker)`. `MENU_BACKDROP_LIGHT_FIXED` is `2.0`. `musicMul` is the weighted 700 Hz energy (0–1.5). `baselineFlicker` is a small always-on 0.5 Hz + 2.1 Hz + noise term, so the lamp moves when the music is silent.
- The band cutoff and weights are hard-coded in `updateMenuBackdropLightFromMusic()`.

### Lighting and fog

- **Punctual lights** use `createPhysicalPointLight` / `createPhysicalSpotLight`. Environment lights default to `ENVIRONMENT_LIGHT_DECAY = 3`. Player body light uses `PLAYER_BODY_LIGHT_DECAY = 3`.
- **Flashlight:** the flashlight spot lights are created with a literal decay of `2` (around `createPhysicalSpotLight(FLASH_COLOR, FLASH_POWER, FLASH_RANGE, FLASH_ANGLE, FLASH_PENUMBRA, 2)`). The constant `FLASHLIGHT_LIGHT_DECAY` is defined but not used. Change the literal, or use the constant, not both. `ensureTorchShadowMap()` (called from `applyGraphicsQuality()` and `rebuildMapAndEnemies()`) asks for one shadow refresh so the torch always has a shadow map: without it every lit material failed to draw and whole scenes (the gauntlet on POTATO, themed PVP maps) rendered invisible.
- **Maze lamps stop at walls:** the pooled maze lights cast no shadows; `js/maze-light-occlusion.js` cuts every point and spot light off at walls, doorway edges, floors and decks (`__zn.mazeLight(false)` turns it off to compare). Free-standing curved screens and furniture do not block lamp light. The patch is on `lights_pars_begin`, not `lights_fragment_begin`, so it composes with the actor-shadow patch; meshes are re-checked every 0.5 s, since the texture-detail swap replaces wall materials.
- **Fog:** `FAIR_PRESENTATION.fog` (`near: 12, far: 62`) is the base for most maps. `applySceneFogAndCameraFar()` picks the range per map: bright indoor and boss maps have their own, and the gauntlet has its own (`near` ~10, `far` ~52). It applies them through `setSceneFogVisibility()`. Colours come from `getMapEnvColors()`.
- **Fog on the post path:** three.js tone-maps and encodes a surface *before* it blends fog, so on the plain render (POTATO, post-processing off) fog mixes in display space and far walls sink into a deep haze. With post-processing the blend is in linear light and reads far thinner. The arena and boss fight keep the plain look on every tier: `setSceneFogVisibility()` decodes the fog colour (`** 2.2`) and multiplies the density by `sqrt(2.2)` while `fogDisplayLook` is on (`wantFogDisplayLook()`, re-checked in `renderWorld()`). Other maps (PVP skies, gauntlet) deliberately keep the linear blend so the fog meets the sky.
- **Texture detail off:** `makeWallMaterial()` builds the untextured wall as `tint × averageTextureColor(texture)`, so the toggle changes detail, not brightness. The photo wall texture is very dark (mean ~0.02 linear), so a flat pale colour here was several times too bright.
- **Gauntlet cloud deck:** `buildMapGauntlet()` adds three soft fog sheets below the lowest platform, and runs the tall masts down into them, so the course reads as high up and the drop never ends in a hard edge.

### The maze (Zombie Arena)

- **A chunk is a pure function of (seed, lore, changes, cx, cz)**: 52 m, 15×15 cells of 3.4667 m. Co-op clients share the seed, one fixed lore (`SHARED_LORE`) and the host's list of changes, so never use `Math.random()` or the time in `maze-world`, `-rooms`, `-realms`, `-compose`, `-wilds` or `-forms`. Heights are in units of 0.3 m (`U`). A flight with `steps === 1` is a smooth ramp.
- **Order in `attemptChunk`:** rooms, the odd one out, look and plan per room, levels, walls, doors, second ways in (`openUp`), ceilings, bends, water, furniture, border doors, then a check that every place can be reached. A chunk that fails is tried again; the last resort is a plain one.
- **Flags per cell:** `bar` (a bit per side a body cannot use; 15 = nobody goes there), `shut` (solid block in a wild region), `pit` (a hole: zombies only drop in), `den` (crawl only, no zombies).
- **Add a room kind** as an entry in `ROOM_TYPES` (`odds`, size, `plan`, `dress`, and `look`, `bend`, `vast` or `inner` if needed). Add a style as an entry in `LOOKS` with a pattern in the shader, a thing as an entry in `PROPS` (parts marked `ghost` do not collide; `mv` parts move in the vertex shader), and a big place in `WILDS`.
- **Things must belong together for one odd thing to be odd.** `realmAt` gives a patch of about two chunks one realm (`maze-realms.js`), and everything in it keeps to that: surfaces, furniture, lamps, doors, ceilings and its rules. The odd room out (`pickStray`, `room.stray`, `room.alien`) is rare: in about one chunk in fourteen a room, or two neighbouring ones, belong to another theme altogether. Do not make it commoner and do not remove it. Do not add random oddities to ordinary rooms: put them into `RULES` or `IDEAS`, where a whole realm or room has them.
- **Theme areas** (`themeAt`, `areaOf`, `blockOf`): the maze is cut into blocks of 24×24 chunks (1.25 km). A block is whole (62%), in halves (24%) or in quarters (14%). Plain `concrete`, the look the game is named for, is the major theme: about 58% of the ground, and the start is always concrete. Each other piece is concrete half the time; otherwise it is one of the five families `familyPalette` picks for this maze, so each is common enough to find. Other pieces are never quarters (they are whole or halves, at least 624 m). Quarters are always concrete. In a concrete piece each patch is its own concrete realm with its own rules; in any other piece every patch is the same place (`realmOf`) with floor plans of its own (`partOf`). Wild places only turn up in concrete pieces.
- **Light areas** (`lightAt`), cut separately from the theme areas in blocks of 8×8 chunks with wandering borders: bright (52%), unstable V1 (18%, mostly lit with short stutters), unstable V2 (14%, dark about half the time and flashing a little more than half) and dark (16%). The start is bright. Each room has a circuit code (`circuits`: 0 on, 1 dark, 2 to 255 unstable), which travels in the third light texel, in `l.code` and in the glow mesh's `live` (negative). The stage works the circuits (`switching`: random-looking spans of any length, but drawn from a generator seeded by the maze seed, the circuit and the wall-clock minute, so every player in one maze sees the same flicker; the minute boundary snaps a circuit to its quiet state) and writes a 256×1 power texture read by the lit materials and the glow material. In a dark room fittings give no light; only TV static, screens and candles show. The sky light, the arena's ambient light and the moon go down with the room you stand in, and the maze shader puts its own share back (`uMazeHemi`, `uMazeSun`). The eye may not brighten a dark room: `adaptCap` holds the exposure target at 1 there (`uCap` in `ADAPT`, 1.7 elsewhere).
- **Every room has two ways in** (`openUp`, `waysOf`), except crawl spaces and a few cupboards of one or two cells; a passage cell with one way on gets a door too. A chunk that cannot do it is tried again.
- **Regions** (`regionAt`): in concrete areas, just under half of the blocks of 6×6 chunks hold one wild place, and some a row of repeated rooms (`echo`). `min` in `WILDS` says how far on somebody must be to meet one.
- **New things for months** (`maze-journal.js`): every room entered is counted with the names of what it is made of (`mark`). The generator prefers what has been seen least (`fresh`), and `level` (about 4·log2(1 + rooms/150), plus a little for the distance from the start) unlocks families, rules, floor plans, ideas and wild places; past level 8 there are unnamed families with made-up surfaces and furniture (`design` in `maze-props.js`). A new entry in any table needs a level. A maze reads the journal once, at its start. To see later stages: `__zn.maze.begin(seed, { level: 20, seen: {} })`.
- **Rooms change out of sight** (`maze-shift.js`): one that has just left the screen, together with the floor its light falls on, has a one in five chance to become another room with the same ways in (`remake`) or a wall (`wallUp`), at most one every 8 s and none in the first 20 s. Only rooms that do not touch their chunk's border change (`changeable`), so only that chunk is rebuilt, in the worker. Its meshes are uploaded undrawn, one a frame, and `exchange` in `maze-stage.js` swaps everything in one frame while it is still out of sight. A wall is refused if it would leave a neighbour with fewer than two ways. In co-op the host decides, and the changes travel as `zombieSync` rows from number 448 up (`mazeChangeRows`), because the relay passes on nothing else. `__zn.maze.shifts.hurry()` skips the wait.
- **Zombies come in waves** (`arenaPace` in `main.js`): at most 20, four at the start (up to three in a quiet spell), more as you do well, rising about every 0.8–2.6 s, with quiet spells of 14–34 s; they rise out of sight and not all of them know where you are.
- **Two faces in one plane flash.** Curved walls stand a few millimetres proud of the flat ones (`formFaces` in `shell`), a floor square takes one painted or laid thing (`flat`), and a candle goes once on a square. Keep parts that overlap at least 2 mm apart.
- **Haze** (`haze` in `maze-stage.js`): only the fog's colour follows the place (black in a dark area), so sight distance is the same everywhere except under water. It is the same on every tier. It takes whatever `applySceneFogAndCameraFar()` last set as the normal state.
- **Building is off the main thread** (`maze-worker.js`); the main thread adds one mesh a frame. Every material is drawn once behind the loading screen as an empty triangle (`begin` in `maze-stage.js`): add a new material there, or its shader compiles mid-fight.
- **The pools are the Gauntlet's water** (`waterSurface` and `waterMaterial` in `gauntlet-art.js`, one texture copy every 4.5 m of world), with ripple rings from feet and bullets added in `maze-build.js`. Change the look there for both; do not give the maze a water of its own. The `tint` of a pool in the generator is not drawn.
- **Balloons** are props of the kind `balloon`, left out of the chunk's mesh and handed to `maze-balloons.js`. Their start is the same for everyone; what happens to them is local to each player.
- **Sliding:** `slideInMaze` turns a blocked step a little either way, because round walls are small boxes to a body.
- **Stranded zombies:** one that has been in a pit for 4 s with its target 7 m above is put down again near the player (`lost`, `bringBackEnemy`).
- **Collision of furniture** (`propBoxes`): a long part standing at an angle becomes a row of small boxes, a ball three boxes, a cylinder one a little inside its rim.
- **Tools** in a `?debug=1` page (add `&mute=1` for no sound): `tools/maze-tour.js` (`mazeTour.go("dropper")` stands in the next room of that kind) and `tools/maze-hitch.js` (long frames while moving).

### Enemy HP bars

- Each zombie carries a `hpSprite` (canvas texture) built in its factory. Zombies use a 256×48 canvas. `drawEnemyHp(enemy)` redraws it whenever HP changes, using the canvas's own width and height.
- A zombie's bar is **hidden until the local player hits it**. The flag is `enemy.playerHit`, set in the local hit paths (the shot path in the weapon trace code and the knife path). The per-frame loop in `updateEnemies` sets `hpSprite.visible = enemy.isBoss || !!enemy.playerHit`. Respawn clears the flag.
- Training dummies and bosses are unaffected by this rule.
- Remote players' hits do not set the flag, so only the local player's attacks reveal a bar.

### Gauntlet

- **Course build:** `buildMapGauntlet()` assembles a course from the level spec (`GAUNTLET_LEVELS`). Hand-authored segments (`run`, `jump`, `room`, …) are built in `main.js`. `mechanic` segments are built by `createGauntletRuntime().build()` from the declarative pieces in `gauntlet-obstacles.js`.
- **Chapters are environments** (`gauntlet-themes.js`, `THEMES`, 20 levels each): 0 ashen city, 1 foundry, 2 switchyard, 3 frozen dam, 4 orbital relay, 5 causeway above a maze, 6 silo field, 7 alien outpost, 8 starship hangar, 9 weapon factory. A theme sets the surface materials per role (deck, room, beam, exit, wall), sky/fog colours and range (`fogNear`, `fogFar`, `camFar`), lighting multipliers, a `groundDepth`, a `support` mode, and a scenery function. `buildMapGauntlet()` themes every box it makes (`themed()` / `themedSolid()`, which also opt the mesh out of the `_texturedMeshes` texture pass).
- **Nothing floats.** After the course is built, `buildSupports()` holds every deck up by its chapter's method: `pier` (concrete piers with cap beams and braces), `steel` (H-columns), `pipe` (pipe legs), `hanger` (rods up to an overhead beam), or `hover` (thruster pods, with decks that sag when landed on and float back via `updateGauntletHover`). Moving decks ride guide rails held up at each end; ramps get columns at both ends. Scenery is built from `ctx.groundY` upward, never as a box around the course.
- **Adding a scenery piece:** use `Batch` (merges boxes/cylinders/beams into one mesh per material) and the helpers in `gauntlet-themes.js`; keep it clear of the course (|x| > ~18 for solid blocks).
- **Obstacle art:** every deck, door, field, node and hazard in `gauntlet-runtime.js` is drawn by `gauntlet-art.js`. Fields are shown by the device that causes them (updraft = a spinning fan under the platform with rising air streaks, wind/gust = fans, belt = a real conveyor, speed = maglev strip, dash lock = jammer masts with arcs, damage = heater plates, slick = ice). Do not draw zones as floating arrows or glowing volumes. Textures and the materials built from them are cached at module level and flagged `userData.shared`. Per-piece materials the runtime recolours (nodes, marks) must be fresh instances, never shared. `clearGauntletProps()` traverses children, so models built as parent + children are disposed correctly.
- **No glowing outlines:** platforms and fields have no emissive edge strips. Warnings (crumble, blink, memory tiles) are shown by swapping the deck material tint in `move()`.
- **Movement:** `STEP_UP` (0.32) lets walking and dashing climb ledges and slope treads; slopes are flights of invisible low treads under a wedge mesh (`ramp` pieces). Wall jump (`findWallJumpNormal`) works on any wall in every mode: a fresh jump press in the air next to a wall rises exactly as far as a normal jump and throws the player 7.5 away from the wall. Ice (`slick` fields) uses a very low grip so you carry momentum and slide. Dashes are capped at three in a row (`state.dashChain`) before the bar must refill.
- **Camera:** `camRig` / `updateCameraRig` give spring-damped kicks (`addCamKick`: jump, landing, wall jump, dash, hits, recoil) and a boss-slam `addQuake`, plus stride sway and a smoothed step-up. The head also rides a centimetre over the planted foot, takes each heel strike in a short spring, tips back when speeding up and forward when braking, leans into turns on the move and breathes when still (`rigMotion`, fed from `updatePlayer`); ADS braces all of it to a third. Add new events through those two functions.
- **Your own tracers** are hidden in first person (`own` on `createBulletTrail`, set by `createPortalAwareShotTrail`): they ran down the middle of the view. Others still see them, and they show in third person.
- **Gunner zombies** carry a rifle on the right hand, aim while they have a line of sight, and recoil and flash on every shot (`enemy._shotAt` is stamped where the bullet is fired).
- **Portals** (`transitPortals`): each end is a gate whose opening shows the real view from the other end. `renderPortalViews()` (called just before the main render) renders a second camera, the player's camera shifted by the portal offset, into a per-portal render target; the portal shader samples it in screen space and refracts the rim. Crossing the opening from the front is a pure translation (`hooks.shift`), so the view stays continuous. `art.portals` / `runtime.portals` list the openings.
- **Feedback for every zone and hazard:** the runtime reports `zone({ heat, air })` each frame and fires signals (`launch`, `splash`, `portal`) and `explode(x, y, z)` for mines. `main.js` turns them into camera flutter, a heat vignette and sizzle, steam and splash puffs, an explosion with flash, smoke and quake (`spawnFx` / `updateTransientFx`), and sounds (`playNoiseSweep`, `playSubThump`). New hazards should come with this kind of feedback, not just damage.
- **Swinger (`rotor` hazard):** the rotating arm damages and also shoves the player along its sweep (`hooks.push`). Courses containing a `sweeper` do not require every checkpoint before the exit counts (`hasSwinger` in `updateGauntlet()`).
- **Clear-the-room doors:** every combat `room` gets a door (`addClearDoor`, `gauntletDoors`). It is a very wide, very tall slab, so jumping or flying around it is not possible, and it lifts only when every zombie tagged with that room (`enemy.gauntletRoom`) is dead (`updateGauntletDoors`). The HUD objective shows `CLEAR THE ROOM · n` while a door is locked.
- **Boss HP:** gauntlet bosses are set to 500 HP (5× a normal zombie) in every mode, including the base HP values used when the boss switches modes.
- **Fog:** the gauntlet uses a haze-coloured fog with the background set to the same colour (so there is no horizon line), plus a sea of soft cloud sprites below the course. Do not use flat gradient planes for fog; they read as rectangles.
- **Bullet holes:** `createBulletMark(point, normal, host)` parents each hole to the surface it hit, so it moves with platforms and vanishes with crumbled ones. `clearBulletMarks()` runs from `clearGauntletProps()` so holes never carry over between levels.

### Gauntlet course layout (winding courses)

- Every authored course (`GAUNTLET_LEVELS`) is stretched by `lengthenSegs()` into a course about 5–8× as long. Authored segments stay in order; invented **legs** (`{t:"leg"}`) are resolved while the course is built, because each leg must know what already exists (`composeLeg(rng, req, pen, footprints)`).
- The builder keeps a **pen** `{x, y, z, th, arc}`. `th` is the heading (0 = down -Z, positive turns right). Free segments (`run`, `beam`, `crawl`, `pads`, `steps`, `jump`, `dash`) follow the pen at any angle and slope through `layoutSeg()` + `freeDeck()` / `freeTunnel()`. Set pieces that are axis-aligned by nature (`room`, `mechanic`, `lift`, `shuttle`, start and exit pads) are built with the heading back at 0, offset sideways by `ox`, via `beginFixed()` / `endFixed()`. Legs always start and finish heading 0.
- **Drawing vs walking:** decks are smooth ribbon meshes (`gauntlet-path.js` `sweepChunks`, chunks of ~14 m so bullet rays can skip them) but collision is thin axis-aligned slabs (`slabBoxes`), cut along the dominant axis of travel and split into cells across a slope. Slabs go into `wallBoxes` and a coarse spatial grid (`indexGauntletBoxes`, `forEachNearbyWallBox`); boxes that move are flagged `dyn` and kept out of the grid. Never add a mesh to `wallMeshes` for a slab.
- **Progress** follows the course, not Z: `gauntletCourse.path` (a centreline sample about every metre), `updateGauntletProgress()`, `gauntletState.arc`. Checkpoints, tutorial hints, the HUD distance, void death and runtime section gating (`near()` in `gauntlet-runtime.js`, which also tests x and y) all use it. `runtime.build(segment, y, z, ox, arc)` takes the sideways offset and arc.
- **Footprints:** every deck and set piece registers circles; legs are rejected when they come within reach of anything at a similar height, and the next set piece (arena + door barrier) is checked ahead of time. The door barrier is only 64 m wider than its room, and the corridor through the door is kept free.
- **Supports and scenery** follow the ribbon (`buildSupports` takes `ribbons`; scenery gets `ctx.path`, `ctx.cx`, `ctx.wx`, `ctx.scatterX()`, `ctx.nearPath()`; `ctx.claim` is pre-filled with the course so nothing is built on it). Hover chapters sag one drawn chunk at a time (`gauntletHover` entries with `boxes`).
- **Low ceilings:** `lowCeilingAbove()` holds the crouch (dash included) while something solid is overhead, so standing up can never push the player into the roof, and the old "stand on whatever you are inside" fallback is never reached.
- **Walking down slopes:** the landing sweep lets a walking player follow the surface down up to `STEP_UP` (`_stickDown`) instead of hopping.
- **Testing:** open the game with `?debug=1` for `window.__zn` (`goto(arc)`, `course`, `progress`, `stats()`, `near()`, `collides()`, `unpause()`). Layout can be checked without a browser by importing `gauntlet-legs.js` in node (see how lengths and fallbacks are reported). A browser pane that is not fronted throttles `requestAnimationFrame` to ~1–2 FPS; select its tab before judging performance.

### Inventory icons

`renderWeaponIcons()` (right after `weaponModels` is built) renders every weapon, the med kit, knife and dart gun from its real model, side-on, on a throw-away offscreen renderer into `weaponIconCache`; `drawWeaponIcon()` draws from it and falls back to the old flat silhouettes until it exists. Slot canvases are drawn at `ICON_SCALE` (3×) and shown at 1×. Per-item poses are in `POSE`.

### PVP maps

- Five maps, each a module that builds through a kit (`kit.box` = collidable box with its base at y, `kit.deco` = scenery, `kit.stairs`, `kit.wallRun` with door/window holes, `kit.batch` for merged scenery) and a `world` for moving parts. The same build code makes the playable map (`buildPvpThemed`).
- The relay knows only the mode `"crossfire"` (and map ids `crossfire` / `crossfire_grid`); the other maps are named by the share-code suffix (`PVP_SHARE_TAGS` uses `-C`, `-G`, `-R`, `-T` and `-B` respectively for Cinderworks, Halcyon Ring, Sunken Temple, Dustfall and Suncourt), and `roomRequestPayload` sends the relay `"crossfire"` for them.
- Moving parts run on `Date.now()` so every client sees the lifts, doors, steam, ladle, boulders and train at the same point of their cycle without any messages. Zones only ever act on the local player. Do not add shootable switches or anything whose state would differ per client.
- Stairs: 0.3 per tread (the player auto-steps 0.32). A lift platform must be thinner than that or it cannot be stepped onto.
- **At most six point lights per map.** Every lit material compiles against every point light; past about eight the shader fails and lit surfaces vanish. `host.light` drops extras; use emissive meshes and sprites (the bloom pass makes them glow) instead.
- **The torch casts no shadow on the themed maps** (`flashlight.castShadow = false` in `buildPvpThemed`): its shadow map only exists once it has been lit, and until then every lit material that expects it fails to draw (the whole map renders black).
- **Realism (`pvp-nature.js`).** A map's `env.sky` adds a sky dome (`sky` for daylight, `space: true` for stars, a planet and a sun) and `scene.environment` cut from it (PMREM), so water, glass, metal and gold reflect something real. `env.shadow: <half extent>` makes the sun the game's `moon` light with a baked shadow map (see "Sun shadows" below). `kit.proxy(w, h, d, x, y, z)` is an invisible collision box under detailed scenery (a tree, a rock, a stele); `kit.masonry` dresses a solid core with courses of separate blocks; a hidden material (`material.visible = false`) on a collider lets a detailed model stand in for it while bullets and sight lines still hit the collider.
- **Clouds are a map of the sky** (`js/cloud-map.js`). The same volumetric clouds show on every tier, POTATO included. They are marched into a hemi-octahedral map 64 rows a frame, a whole new sky every 2 s, and the dome cross-fades the last two while the wind carries them; the dome itself only reads the map (it cost 2.9 ms a frame when it marched the cloud itself, now under 0.1). `TIERS` holds map size, view steps, light steps and erosion for POTATO to HUGE. The first sky is marched whole behind the loading screen. `look.cloud` is the coverage (0 = none). Do not put a backtick in a GLSL comment inside the shader template literals: it ends the string and the whole game fails to load.
- **Plants** (`windify`): every card bends about its base (weight = its `uv.y` within the atlas cell, lean grows with the square), wind arrives in travelling gusts, and the player's *wake* (`wake`: the live position plus 7 recent ones, each decaying and ringing like a damped spring) shoves low plants aside so they swing back past upright and settle. REGULAR and up get wind and the wake (`host.quality()` is 2 from REGULAR); POTATO keeps plants still. Leaf realism (`foliage-realism.js`) runs at HIGH strength from REGULAR (full at EXTREME), and grass reaches 48 / 72 / 96 / 128 m on REGULAR / HIGH / EXTREME / HUGE (`GRASS_RANGE` in `pvp-maps.js`): the sun shadow is baked once, so there is no per-frame shadow pass to save for. Foliage materials must stay `windify`'d; merged world-space geometry works because the shader reads `modelMatrix`.
- **Terrain:** `kit.ramp({ x, z, dir, length, w, h, material })` is a slope you walk up (invisible low treads for collision, one smooth wedge for the look); `kit.mound({ x, z, w, d, h, material, ramps: ["E", "W", "N", "S"], slope })` is a raised flat-topped bank with a slope up each listed side. Each tread stays under the 0.32 step-up. All four maps use them (earth banks round the temple, dunes and rock shelves in Dustfall, slag heaps in Cinderworks); check a new one against `spawns` and the existing colliders.
- **Tube winding:** `Mesher.tube` and `Mesher.sweep` must wind outward (they were inside-out once, so trunks and cacti showed only their inner faces).
- **Fire** is `N.fire` (crossed additive planes of animated noise flame, sparks, a flickering light), never a glow sprite: a sprite is depth-tested and gets cut off by whatever is above it. Anything you can see burning also needs a collider (`kit.proxy`).
- **Shader time must be small.** The shared clock is wall-clock seconds (~1.8e9), far past float precision: pass `t % 7200` into any shader uniform (the sky and `molten` do), or noise and scrolling turn into garbage.
- **Coplanar faces flash.** Two meshes whose faces share a plane z-fight; the usual causes were decoration flush with a collider's top (a cornice at the tier top, straps on a crate standing in a boardwalk, a bed 2 mm over the ground). Keep decoration at least 1–2 cm off a collider's face and put props on top of what they stand on (`lift()` in `pvp-map-town.js`). A wall face whose top meets a floor laid over it stops 1.5 cm under that floor (Halcyon Ring's terrace walls under the paving and the gallery boardwalk); a deck that lands on a roof stops at the roof's edge; a lintel or a shutter housing reaches 1 cm into its opening. To find them, load `tools/coplanar-audit.js` into a `?debug=1` page after a map is built and run `coplanar()`: it reports same-plane pairs from different meshes by area, with a position and both materials.
- **Do not turn depth testing off on the sky dome.** With `depthTest: false` it painted over everything past about 25 m (whole maps went sliced and hazy). Its vertex shader pins it to the far plane (`.xyww`), and it is drawn **after** the opaque scene (`SKY_ORDER`, `renderOrder` 1e6, in `pvp-nature.js`), so the depth test skips every pixel a wall already covers and the raymarched clouds and the planet cost nothing behind the station's walls. An opaque material with `depthWrite: false` would be painted over by it: keep such things transparent.
- Foliage is alpha-tested leaf cards on real branches, merged into a few meshes per map with wind in the vertex shader (`windTime`, driven from the map's tick). Card winding is flipped so the side facing out of a clump is the front (double-sided faces flip the normal, which would light half of them backwards). Water is a physical-looking `MeshStandardMaterial` whose alpha follows fresnel (clear looking down, a mirror across), over a gravel bed with scrolling caustics.
- The menu loads 3520×2080 JPEGs from `images/maps/<map id>.jpg`. Capture a replacement in a `?debug=1` session using `__zn.setPost(true)`, `__zn.tp(x, y, z, yaw, pitch)`, then `__zn.capture(3520, 2080, .92)` once exposure settles. Update the cover version in both `index.html` and the startup image list in `main.js`.
- Each map's `env.camFar` sets the far clipping distance independently of fog. On the station `env.sky.spin` is the rotation period in seconds. The planet moves in the sky while the habitat's sun stays fixed. The local Earth texture is a JPEG conversion of [NASA Goddard's Blue Marble mosaic, SVS 2915](https://science.nasa.gov/svs/blue-marble-a-seamless-image-mosaic-of-the-earth-wms/) (cloud-free, with flat navy oceans). The space shader (`SPACE_FRAG`) keeps its land, swaps the navy for a near-black deep ocean with a sun glint (an uneven smear, since wind roughens the sea in patches; shallows keep the map's turquoise), adds fine detail, draws its own clouds (warped noise, more in the doldrums and storm belts, little over the subtropical deserts; a sharp edge antialiased with `fwidth`, billows warped along it, a thin haze round it, faint cirrus trailing off the big systems; thin cloud is translucent, not grey), and puts a thin atmosphere over it: sunlight reddened near the terminator, the surface dimmed and blued along the view path (most toward the limb), and a lit arc past the edge. The longitude turns once per 7200 s (the shader clock's period), and seam-free gradients keep the wrap from drawing a line. `env.sky.radius` is the planet's angular radius (the station uses 0.6 rad, so the curve of the limb shows in its windows).
- Spawns are `[x,z]` or `[x,z,feet]`. Supply a floor height under a roof or bridge so the spawn search stops at that deck. `__zn.collidesAt(x, feet, z)` uses the supplied height. For a spawn use `Math.max(feet ?? -Infinity, __zn.ground(x,z))`.
- Player water contact uses the feet and the rendered water footprint. Wading holds the player back by depth (`1 - .6 * immersion^.8`: about two thirds of the pace at the knee, two fifths from the waist). A fresh jump press uses the local depth and the map's `exitRise`, so you can jump straight out of water anywhere, with no wall. For a shot, limit the water test to the first solid or actor. Brass sinks and small fragments float.
- From the repository root, run `node --test games/fps/tools/water-contact.test.mjs`. With Python Playwright and Chrome installed, run `python3 games/fps/tools/map-smoke.py --url http://127.0.0.1:4321` against a local server at the repository root. This checks the map picker, share codes, spawn floors, water exits, crouch pose, cached sun, Training, a route from each Gauntlet chapter, level 200 and both arenas.
- **Collision must fit what you see.** Nothing you can walk into may lack a collider, and no collider may stand in empty air. The kit helpers for this:
  - `kit.autoCollide(geoms, { cell, tol, split, ztol })` samples drawn triangles into columns and joins neighbours of the same height and depth: use it on one object at a time (a rock, a wagon, a log, a heap). `split` keeps apart height runs over one column (loose junk); `kit.rock` uses it by default.
  - `kit.latheCollider(points, x, y, z, { solid, row })` for turned shapes (tanks, stoves, chimneys, a gasholder bell); `kit.ringCollider` for thin round walls; `kit.beamCollider(a, b, t)` for a sloped beam or leg.
  - `kit.solid` with a turn that is not a quarter turn collides along the turned box (not its axis-aligned bounds).
  - Plants collide from their bark: `barkColumns` in `flora.js`, the full height of every woody part on every PvP map (`kit.plants` passes `fullHeight: true` unless a map opts out): trunks, flares, limbs over a roof or over the slope uphill, and each stem of a shrub. Ferns and broad leaves stay soft. SUNKEN TEMPLE then has about 53k boxes; a collision query costs about 19 µs and walking holds 60 fps.
  - A tree on the terrain (`p.y` left unset, so `kit.plants` sets `onTerrain`) sinks until none of its surface roots hangs over the soil downhill (`rootFeet` in `flora.js`, at most 3 m). Before this, 32 trees on SUNKEN TEMPLE's slopes had roots in the air, up to 2.3 m. A tree given its own `y` (a planter) is left where it is.
  - `kit.roof` collides for the full drawn length, verges included, and gives a step in its profile (a monitor roof's clerestory) a wall of its own.
  - Small things that stand proud of a wall or a floor collide too: window sills (0.3 m out at hip height), awnings (two strips following the canvas), braces and sway bracing (`kit.beamCollider` per member, so an X is two beams and not a wall), a well's bucket, a forge's rim, grave crosses' arms, the cemetery gateway, a capped well and its axle.
  - `kit.rock` columns are 0.5 / 0.4 / 0.3 m (big / medium / small) with `tol: 0.2`. At 0.7 m they stood up to half a metre off a rock's rounded sides.
  - Turned things collide round, as drawn (`kit.latheCollider`: the yard slag pot, not a square box). Turned or raked hulls and wrecks collide from their own drawn geometry (`kit.autoCollide` on what `kit.solidMesh` returns: CINDERWORKS' barge; DUSTFALL's wrecked wagon), not an upright box. A sloped girder made of step boxes uses steps short enough that no corner stands more than 0.4 m off it (the skip incline: 84 steps).
  - DUSTFALL's tunnel mouths collide through the arch: bands across the opening from the soffit up to the top of the face, clear of the 4.3 m train. A mover carries whoever stands on it by moving the player directly (`hooks.shift`), with no collision test, so riding the train's roof into a mouth would pass through stone. A damage zone in the mouth above the roof kills the rider instead.
  - Things that move collide where they are drawn: a `world.mover` box per part, with a dummy `Object3D` for its mesh and `carry: false`, following the same function of time as the drawn part (CINDERWORKS' two overhead cranes, their crabs, cables and hook block; the heap slag pot, 30 blocks of 0.9 m that tip over with it; DUSTFALL's windmill wheel and vane, which turn with the head).
  - An open lattice collides as its members (`kit.beamCollider` per leg, brace and girt): DUSTFALL's windmill tower and the headframe, whose collar timbers, shaft cable and sheave-to-hoist cable collide too. Window and door casings stand 0.15 m proud of the wall and collide beside the opening, never across it.
  - DUSTFALL's crossing gates stand up at rest and lie across the road at 1.05 m while the signals warn (down 18–19.5 s, up 36–37.5 s of the 40 s cycle). Each arm has two mover boxes, one lying down and one standing, and has none while it swings. A box never appears around a player: it waits until they have stepped out.
- **The map's edge is something you can see.** CINDERWORKS is walled (brick wall, gates, canal arches, palisade); DUSTFALL and SUNKEN TEMPLE end at the foot of a sheer cliff band (sandstone, limestone) built into `height()`. `kit.edge(past)` stands colliders along a cliff's foot (`past(x, z)` = how far beyond it, negative inside), each pushed out until the ground has risen 0.9 m, so you stop with rock at your knees. Rivers, washes and the railway leave through gorges closed by rockfalls, a slot of fallen blocks, and tunnel mouths. Set `def.bounds` outside all of it (the square colliders then only close the sky), and set `this.inside(x, z, m)` in `build` (spawn fallback in `main.js` and plant colliders use it). Keep anything walk-into-able off the cliff band.
- **`tools/collision-audit.js`**: load it into a `?debug=1` page after a map is built and run `audit({ half })` using the playable half-extents. For Halcyon Ring use `audit({half:80, halfZ:46})`. Large maps can take over a minute. It reports *holes* (visible solid surface at body height that no box covers) and *ghosts* (box faces at body height with nothing visible near them). Known noise: water surfaces, terrain cliffs (it does not voxelise the terrain), the moss-rock mesh, which it misses, and anything that moves (DUSTFALL's train, the cranes and skip in CINDERWORKS): in a paused `?debug=1` page the world does not tick, so a mover's mesh stands at its home and its box has not been buried yet. Run it over the whole map square and sort the results by reachability: on the valley maps everything past the `kit.edge` columns is outside. It refreshes every world matrix before sampling. Without that, a run straight after a build sampled decoration at the origin, and the stelae and ball-court rings read as invisible walls. Two kinds of ghost are expected and not errors. One is a plant's stem columns inside its leaves, since leaf cards are not sampled as surfaces. The other is a box set into a bank, where the terrain is the visible face. The skip incline's web is solid on purpose. Shader-drawn surfaces (molten iron) and materials flagged `userData.liquid` (the slag stream, which burns through a damage zone instead) count as seen, so the box round a runner is no ghost and a stream is no hole; the sky dome and anything over 150 m are skipped. The rails are walked over (0.32 m above the ballast at most) and show as two small holes. A paused page holds the clock, so to check a mover in another pose, offset `Date.now` and call `__zn.pvp.update(0.016)` before auditing.
- **Ladders climb** (`world.zone({ kind: "ladder", ... })`, `terrain.ladder` in `main.js`): inside the zone W or Space climbs at 3.3 m/s, Ctrl or S lets you down, and nothing holds you on the rung otherwise. CINDERWORKS' canal ladders each have one (bed to 0.7 m over the quay lip). A ladder drawn without a zone does nothing.
- **The strong jump out of water is Halcyon Ring's alone** (`waterBoost` in `main.js`, `CURRENT_MAP === "crossfire_grid"`). On every other map water is only drag and buoyancy, and a normal jump needs ground; leave deep water by its stairs, ladders or shallows. Check a new water body has an exit.
- **Wall bricks run on across pieces:** `Batch.box` in `pvp-maps.js` anchors an unrotated box's UVs to world position (`worldAnchoredUv`), so a texture continues over neighbouring boxes instead of restarting at each corner. Rotated boxes keep their own UVs. The brick texture's soot is fine-grained (it was 2 cells a tile, which showed as repeating diagonal bands).
- **Water noise has no visible grid:** the surface shader in `water-body.js` uses a sine-free hash, quintic value noise, rotated fbm and a domain-warped slope, so no lattice or wave period shows in sun glitter.
- **Hulls are lofted, not boxed:** CINDERWORKS' barge is a swept shell (raked bow, rounded bilge, tapered stern), bulwarks as thin walls with a gap for the gangplank, lumpy coal heaps, and `kit.autoCollide` on its drawn geometry.
- **After placing anything, check the ways through it.** Placement bugs found here: a second stair flight built through the first, stairs climbing into mains, walls or legs, a partition and a pipe across doorways, a hut and a mill on a rail or road. For each doorway, stair flight (every tread and the landing) and ladder, test the path with `__zn.collidesAt` or walk it; sample rails and roads along their length the same way. HALCYON RING's water towers have working ladders.
- **Water reflections are an echo, not a second render:** with post-processing on, `createPostFx` keeps a half-resolution copy of each frame's lit image and its view-projection (`postFx.echo`, `setEcho`), and the water shader (`useEcho` in `water-body.js`) reads it along the reflected ray at three distances past the water spot, fading to the sky colour off-screen. The scene is drawn once per frame instead of twice. The planar mirror (`render`) is only the fallback when post-processing is off or `gameSettings.waterEcho === false`. The first-person player is never reflected (`wantsMirrorBody()` returns false); the echo only holds what the camera saw.

### Sun shadows (`js/shadows.js`)

- **Every map's sun is baked, never drawn live.** PvP (`moon`), Training (`sun`), the boss arena (`key`, which also takes the moon's share of light: the moon is off there) and the gauntlet (`key`) go through `bakeSun(light, angle)` in `main.js`: an 8192 map (4096 when `maxTextureSize < 8192` or `deviceMemory < 4`; none on POTATO, where shadow maps are off) with `autoUpdate = false`, drawn once when the map is ready and again after a graphics-tier change. The colour target is R8 and the depth 16-bit, about 192 MB at 8192.
- **Soft, physically sized penumbra.** `installSoftShadows(THREE)` replaces three's PCF `getShadow` once at boot. A light whose `shadow.radius` is negative is a baked sun: `sunPenumbra()` sets `radius = -(depth range × sun angle / texel)`. The shader runs a blocker search and widens the filter with the blocker-to-receiver distance, so contact shadows are sharp and a tall tower's shadow blurs at the tip. Lights with a positive radius (the torch) keep plain PCF.
- **Things that move cast through the actor pass** (`createActorShadow`, `updateActorShadow()` at the top of `drawWorld()`): a depth map fitted each frame to what actually casts within ±64 m of the camera (the smallest of 256 to 4096 that keeps 3.125 cm texels; it only coarsens past 4096), snapped to texels, with up to eight footprint boxes so receivers outside them skip the lookup, drawn from proxy meshes (shared geometry and skeleton) of the player's third-person body (also in first person), remote players, zombies and the boss near the camera, and `movingShadowRoots`. Receivers are patched by `actorShadow.receive(root)` (opaque Standard/Lambert/Phong only); the patch dims only the first shadow-casting directional light, and only on meshes with `receiveShadow` (a shared material may also be drawn on one without it, as the body's is on the first-person arms). Bosses are takers too, so the creature shades itself. Mark something `userData.noActorShadow` to keep it out.
- **Every tier must make the actor depth map.** Each material the actor pass patches declares `uActorDepth` (a `sampler2DShadow`) whether or not shadows are drawn. Until that depth texture has been uploaded with its compare mode, WebGL rejects any draw that uses it and the mesh is not drawn. POTATO never runs the pass, so `prepare()` used to return early and most of a PVP map (buildings, props, gravel) vanished into the fog colour on a cold start; one visit to a higher tier hid it. `createActorShadow` now initialises the smallest map first (`ready(renderer)`, from `prepare` and every `update`). Any new sampler a patched material declares needs the same guarantee on POTATO. To test POTATO: reload the page, then `__zn.start(map, 0)` with no earlier visit to another tier.
- **Min/max fast path:** after each bake, `buildSunMinMax` reduces the baked depth into a 1/8-size RG32F map of each tile's nearest and farthest depth, widened by three tiles (needs `EXT_color_buffer_float`; it checks its own programs and a readback and stays off if either fails). The soft filter returns fully lit or fully shaded straight away where a pixel is clear of every depth in reach, and runs the blocker search only near an edge. It saves about 0.35 ms on HALCYON RING; images match with it on and off.
- **The bake guard** (`withBakeGuard`, around every render): on a bake frame every `castShadow` object that was not marked at map load (`markBakeCasters`) is held back, so a zombie or a player is never baked in. Bakes wait until `bakeReady` (set by `prepareActorShadows()` in `bootGame`), so a loading frame never bakes an empty map. `userData.bakeOnly` meshes are shown only on bake frames: `terrain.js` adds a hidden finest-level copy of the ground, so hills and cliffs cast onto the valley.
- **Movers stay out of the bake.** `findPvpMovers()` probes the PvP world at ten future times (`pvpWorld.probe(t)`) and moves anything that moved (plus `userData.moves` subtrees and `pvpWorld.movingMeshes()`) into the actor pass. The gauntlet does the same for moving decks, doors and `runtime.shadowMovers()`; hover decks are `userData.bakeKeep` (they sag a few centimetres). A watcher (`watchBakeCasters`, 300 objects a frame) catches anything else that moves or hides after the bake: it leaves the bake, joins the actor pass, and the sun is redrawn 350 ms later. A healthy map shows `moving` stable in `__zn.shadows`.
- **Gauntlet follow window:** the course is longer than one map, so the key covers ±150 m round the player and is redrawn whenever the player has moved 50 m across the light (`followGauntletSun`). Every solid lit mesh of the course and its scenery casts and takes the sun.
- **Debug:** `__zn.shadows` (baked lights, `actorCasters`, `moving`, `watched`, `bakeOnly`, `ready`), `__zn.bakeNow()`, `__zn.actorShadow`.

### Quality levels and the frame (POTATO, REGULAR, HIGH, EXTREME, HUGE)

- **`QUALITY_PRESETS`** in `main.js` lists the levels; the saved setting is the index, so new ones go at the end. A tier sets how finely the picture is worked out, never what can be seen (`FAIR_PRESENTATION`). Places that depend on it: `QUALITY_PRESETS`, `POST_TIERS` (`post-fx.js`), `TIERS` (`cloud-map.js`), `GRASS_RANGE` (`pvp-maps.js`), `setGroundDepth` (`terrain.js`), the splash table in `pvp-nature.js`, the torch shadow size, `host.tier()` / `host.quality()`, and `gfxQualityHint` in every language.
- **HUGE** is for strong graphics cards: the scene is drawn at 1.5 to 2 pixels per screen pixel each way and averaged down, with 4 samples, on a canvas of up to 2x device pixels. Auto-adapt may take it down to 50% render scale (`renderScaleFloor`; 70% elsewhere).
- **Resolution:** with post-processing the canvas keeps the screen's size and only the scene target is scaled (`sceneScale`, `postFx.scene.width`); `RESIZE` brings it up with an edge-directed filter (after FSR 1). Without post-processing the canvas itself is scaled. Use `postFx.scene` and not the drawing buffer for anything in the scene's pixels (portals do). Points are sized through `POINT_SCALE`.
- **Multisampling:** 2 samples on HIGH and EXTREME, 4 on HUGE, none below. The target is then packed `R11F_G11F_B10F` (half the traffic). Cut-out materials use alpha to coverage (`smoothCutouts` at map load; the plants set it themselves), so a new `alphaTest` material needs nothing.
- **The chain:** scene -> occlusion (GTAO) and sunbeams at part size, denoised by depth -> water, metering -> composite -> bloom (six halvings and a tent back up) -> grade, which also adds the bloom and tone-maps, so there is no pass for that alone -> resize and grain. FXAA joins only when its level is above 0.
- **Sunbeams** are marched through the baked sun map, so light shows in the air where it really comes through leaves, trusses and doors. `env.air` is the strength per map (0 to 1); the gauntlet and Training have a small one, the night boss arena none.
- **Ground depth** (`setGroundDepth`): relief mapping within 13 m on EXTREME and HUGE, with the relief shading itself toward the sun.
- **Lights that add nothing are skipped** (`skipDarkLights` in `shadows.js`): out of range, or behind the surface. `renderer.sortObjects` is on, so near things hide far ones before they are shaded.
- **Plants have levels that cannot be seen** (`levelPlants` in `flora.js`): each plant's bark drops only rings, sides and twigs that would move its outline by about half a pixel at its distance (`BARK_PIXELS`), and ferns and broad leaves lose joints the same way (`LEAF_FAR`). It follows the real pixel size, so a scope brings the detail back. Leaves are never swapped for pictures. Drawing leaves depth-first was tried and was no faster.
- **Measure with `tools/frame-bench.js`** in a `?debug=1` page: `frameBench({ scale: 1 })`, `.load(map, tier, level)`, `.suite(store, list)`, `.costs()` (what each kind of object costs). GPU timers are unreliable on Metal, and drawing a full-screen pass twice measures nothing there. `__zn.postTune({ samples: 0 })` changes the current tier's post settings.

### Post-processing, jet harness, traps

- `renderWorld()` renders through `createPostFx` (see "Quality levels and the frame"; also tint/saturation/contrast, vignette, lens fringing, grain, a red edge when hurt, fringing on dashes) unless Settings → Graphics → Post-processing is off or quality is POTATO; `POST_LOOKS` has one look per gauntlet chapter, PVP maps carry their own. Film grain (`grain`, default 0.5, Settings → Graphics → Lens and impact) is drawn last on the finished image, at the screen's own size: value-noise dye clouds about 1.4 px across at 1080 lines, a new pattern every frame, strongest in the mid-tones and thinning in the highlights. "Wide-angle lens compression" (`cameraLens`) is the Panini projection, not grain. Depth of field (`dof`, default 0, Settings → Graphics → Lens and impact) is a thin lens in `GRADE` (`dofBlur` in `post-fx-shaders.js`): focus is the depth at the crosshair, blur is `DOF_K` times the gap in dioptres from that focus on either side (a far focus blurs what is near, a near focus blurs what is far), and each pixel gathers 24 points, counting one only when its own blur reaches the pixel. It is not a blur of far things alone.
- **First-person HUD presence** (`updateHudPresence`, from `updateGameHud`): a compass tape under the REC readout (heading clockwise from north = -Z), a running REC timecode from the moment the match goes live, and the corner readouts (`#hudVitals`, `#hudArms`, `#hudTop`, `#hud`) drifting a few pixels behind turns, looks and jumps through the CSS `translate` property (from `viewDynamics`, the view model's own lag; the reticle never moves; Camera Motion off holds them still).
- **Camera effect strengths** (`gameSettings.cameraFx`: `bob`, `tilt`, `kick`, `hud`, each 0–1.5, default 1; Settings → Graphics → Camera effects, reset button `btnCamFxReset`). `camFxScale(key)` returns 0 when Camera shake and tilt is off. `bob` scales the stride bob, breathing, sway and landing dip; `tilt` scales strafe roll and turn lean; `kick` scales `addCamKick` / `addQuake` impulses; `hud` scales the HUD drift. Add a new camera effect there and multiply it where the effect is computed.
- **Low steps from level ground:** the floor branch of `updatePlayer` used to snap the body back to y = 0 before the support sweep could see a 0.3 tread, so the first step of any stair on the ground had to be jumped. It now lifts onto any support within `STEP_UP` first (`_stepUpFromFloor`).
- **Med kit:** while a heal is in progress (`isMedKitHoldHealing()`) the player may only walk, at two thirds speed. Jump, crouch, dash, weapon switches (`setWeapon`), the needle and the harness are refused.
- Jet harness: once strapped on, hold Space to climb, Ctrl to sink, release to hover; dash still bursts. Thrust drains the flight window, hovering drains it slowly, standing on something does not. Thrust spawns flame sprites and a hiss.
- Gauntlet traps hurt zombies too: runtime hooks `bodies()` / `hurtBody()` feed lasers, rotors, darts, chasers, heat fields and mines; `hurtEnemyByTrap()` applies the damage with the same flinch, bar and death as a bullet.
- Pickups carry a floating tag saying what they are (`NODE_TAGS` in `gauntlet-art.js`) and pickup feedback (`showGauntletNotice`, the heat-shield timer). The exit counts as soon as you reach it: no checkpoint is required.

### The boss (a creature, not a person)

- **Model:** `boss-creature.js` + `boss-parts.js` + `boss-sculpt.js`. Nothing is a primitive mesh: each part is a signed-distance field (smooth-blended tapered cones and blobs, plate seams cut across it, spines grown out of it, noise pitting), meshed with surface nets into one geometry with vertex colour (baked occlusion and wear) and three glow channels (eyes, veins, core) driven by uniforms. Parts are built once (~1 s, at first boss spawn) and shared; to change a shape edit its field in `boss-parts.js` and bump the `?v=` on the imports. `tools/boss-preview.html` shows the creature on its own (`?hell=1`, `?anim=…`; `window.bp.shot(anim, t, camera)` renders a headless still).
- **Rig:** the creature is 1.2× (hell 1.5×) a 7 m long body; legs plant in the world and step when the body carries a foot too far (two-bone IK per leg, tetrapod gait); claws and tail are nested FK groups posed per animation in `evaluate()`. The albedo is scaled down at the material (`tint`): the vertex colours are painted at display brightness.
- **Fight (`updateCreatureBoss` in `main.js`):** stalk, then by range and cooldown: claw strike, ground slam (hurts anyone still on the floor: jump), **charge** (red lane on the floor, straight rush, cannot turn; hitting a wall or pillar **stuns** it for 3 s / hell 2.3 s with the armour split open and double damage via `bossArmorMul`), tail lob (lobbed ball on a gravity arc, not homing; hell throws a fan of three). Tuning is `BOSS_TUNING`, health `BOSS_HP` (one pool, no mode switching). Below half health cooldowns shrink. States are the strings in `bossAnimState` (`idle, attacking, quaking, rangedAttack, summoning, chargeWind, charging, skid, stunned`) and sync to joining clients as before.
- **Integration:** the creature carries `bossHitTable` (groups of its skeleton, zones: core and stinger are `head`, legs `leg`), read by `bossHitAlongRay`. Collision radius is `BOSS_RADIUS * scale * 0.9`; the pathing grid keeps `BOSS_NAV_RADIUS` clear of walls. The heat-exchanger units on the arena walls have invisible colliders (`combat-environments.js`), so players and the boss cannot walk into them.
- **Fireballs explode** (`detonateBossBall`): on a wall or pillar (at the real contact point, found by bisecting the move against the wall boxes, on the face it hit), on the floor, on a player, or when a bullet shoots it down (a timeout just fizzles). The blast (`spawnBossBlast`: flash, shock ring on the surface, fire and smoke puffs, embers, a light flash, camera shake, a distance-scaled boom, and a scorch decal that cools from orange to black) hurts everyone inside 3.4 m (hell 4.2 m) with a falloff (full inside 1 m, 30% at the edge), unless a wall is between (cover works), and pushes the player off the point. `__zn.ball(...)` / `__zn.fx()` test it.
- **Never add or remove a light mid-game, and never let a first-time shader compile happen mid-fight.** Changing the number of lights in a scene recompiles every lit shader (measured: 1.3 s with a small scene, several seconds with a hell fight), and every new material kind compiles the first time it is drawn (a charge lane: 1.8 s; summoned zombies: 2.1 s). The boss effects therefore use a **fixed pool of four lights** made at boss spawn (`ensureBossFxLights`, removed only in `clearMap`), and `prewarmBossFight()` (called from `bootGame` before the world goes live) puts a fireball, a blast, the ground warnings and one of each summonable zombie in front of the camera and renders one real frame, so every shader, including the shadow-pass ones that `renderer.compile` skips, is built while the loading screen is up. Anything new that appears mid-fight (a new effect or material) must be added to that prewarm.
- **Triangle budget:** the creature is ~85k triangles (it was 208k). The mesh `cell` sizes in `getBossParts` set it; plates do not cast shadows. Check `renderer.info.render.triangles` with the boss visible and hidden before making parts finer.
- **Collision is a footprint, not a circle:** `BOSS_FOOTPRINT` is 15 circles over the head, body, legs and claws that turn with the creature (`bossBlockedAt`), tested against wall boxes only, from 0.45 m up so a gauntlet deck under it is not an obstacle. It cannot turn into a wall (the turn is halved or held), and if it is pinned (no progress while stalking) it crab-walks along a clear direction (`_escapeDir`). `__zn.bossBlocked(x, z, yaw)` tests it; a 300 s fight with a player circling walls and pillars shows no overlap and no stall over 2 s.
- **Debug:** with `?debug=1`, `__zn.sim(seconds)` steps the enemy simulation without frames, and `__zn.enemyHit(ox,oy,oz,dx,dy,dz)` reports the zone a ray hits.
- The old humanoid boss builders (`makeProceduralHormoneZombie`, the authored-rig boss path and its animation block) are still in `main.js` but unused.

### Zombie damage and line of sight

Zombie attacks choose their target with a line-of-sight check, but damage can land later (fast strike ~440 ms, boss smash ~0.55 s, gunner tracer). **Every zombie hit goes through `applyCoopZombieDamageToTarget(enemy)`**, which re-checks line of sight with `clearLosToTarget()` at the moment of impact. Do not call `damagePlayer()` from a zombie directly. Boss impacts (`applyBossImpact`) use `soundBlocked()` for the same purpose.

### Cursor

The game cursor is the **browser's own cursor**, drawn with CSS.

- `js/game-cursor.js` only toggles `html.game-pointer-painted`. The class is on when the pointer is over the page, pointer lock is off, the page is visible, and the target is not a text field (text fields keep the I-beam).
- `interface.css` sets `cursor: image-set(url("images/cursor-1x.png") 1x, url("images/cursor-2x.png") 2x) 0 0, default !important` on `html.game-pointer-painted *`. Interactive elements (`button`, `a[href]`, `select`, `summary`, `[role='button']`, `input[type='range']`) switch to the `cursor-hover-*.png` images under `:hover`.
- The PNGs are 23×42 and 46×84 (the 2× image). They were resized from `images/mouse.png` and `images/mouse-hover.png` (35×64) with `sips`. Keep the 1× and 2× files in step if you change the artwork.
- Do not add a DOM element that follows the mouse. It lags, and it is what the user asked us to remove.

### View-model guns (`makeWeaponModel`)

Guns are built procedurally with a gun kit placed right above `makeWeaponModel()` in `js/main.js`: `gunProfile` (side silhouette extruded across X with a bevel), `gunTube` / `gunLathe` / `gunPin` / `gunSegment` for round parts, `gunRail`, `gunSlot`, `gunBox`, and `GunKit`, which merges parts into one mesh per (parent group, material). Textures come from `getGunSurfaces()` and are procedural canvases. Geometry UVs are in metres. Conventions: +X right, +Y up, muzzle toward −Z.

- **ADS:** do not hand-tune `adsOffset`. Call `adsForSight(basePos, sightY, z)` with the height where the rear and front sight tops sit (both at x = 0).
- **Hands:** the right hand uses `VIEW_HAND_GRIPS[type]` (grip centre, `ga`/`gb` half-size, `rRot` rake). Long guns also call `attachSupportHand`, which hides while the reload hand is visible.
- **The arms are the soldier's own** (`js/operator-view-arms.js`). Once `loadOperatorAsset` has loaded the body, `fitRealViewArms()` cuts each arm from the body mesh (every triangle hanging mostly off the upper arm, forearm, hand and fingers, about 900 per arm, sharing the body's `sm002_body` material) and puts one on every hand the glove builder made (guns, support and reload hands, knife, med kit, needle, harness), hiding the drawn glove and sleeve. `buildOperatorGlove` records what it closed round (`userData.gloveSpec`: side, half sizes, trigger, underhand); the real hand is laid on that bar and each finger closes until it touches it, while the index rests on the trigger and closes with the drawn trigger finger's turn. `aimViewSleeve()` poses it every frame: shoulder and elbow pole in camera space as before, two-bone IK, the forearm rolling halfway toward the hand. View models sit further from the eye than a real gun would (an AR's handguard is about 1 m away), so a grip out of reach stretches the upper arm along its own axis, never the forearm or the hand. The arm takes no shadows, like the gun (the actor-shadow term now honours `receiveShadow`). If the model fails to load, the drawn gloves stay. Anything else parented to a hand that must stay visible needs `userData.keepWithRealArm` (the med kit's patch).
- **Moving parts:** put parts that animate (slide, bolt, pump, mag) in their own group before `kit.flush()`, and register them on `root.userData` (`animSlide`, `animBolt`, `animPump`, `animMag` via `attachMagGroup`).
- **Stocks:** parts in `stockGrp` (`root.userData.adsHideStock`) hide once ADS passes mid-way.
- **Third-person guns** (`makeThirdPersonGun`) reuse the same models through `makeWeaponModel(type, { noHands: true })`, placed by `TP_GUN_FIT`.
- **Weapon table:** the `weapons` array (search `const weapons = [`) is the source of truth for names, fire rates and damage. Hotbar keys map through `LOADOUT_SLOT_KEYS`.
- **The armoury (indices 10 and up, `MORE_GUNS`):** each gun names its family in `base` (0 pistol, 1 rifle, 2 shotgun, 3 SMG, 5 bolt rifle, 9 AS Val) and inherits that family's animations, reloads, grips, third-person pose and sound. `gunBase(i)` gives the family. Any code that is per family must compare `gunBase(i)`, never the raw index, or the new guns fall through. Per-item checks (4 med kit, 6 dart, 7 knife, 8 hidden gun) stay on the index. A gun's `look` is applied by `applyGunLook` after the family model is merged: `stretch` lengthens or shortens everything forward of the receiver (`GUN_STRETCH_ZONE`), plus `mats` recolours, `optic: "scope"`, `suppressor`, `brake`, `mag`, `drum` and `bipod`. The revolver (12) has its own builder (`ownModel`, `shape === 12`) and grip (`VIEW_HAND_GRIPS[12]`). Adding a gun means a `MORE_GUNS` entry, a place in `LOADOUT_GUN_POOL`, a `key` in `translation.js`, and a damage limit in the relay's `PVP_WEAPON_DAMAGE_LIMITS` (its head damage; the relay accepts indices up to `MAX_WEAPON`, 31).
- **Gun mechanics:** a reload always ends at the magazine's own size (`gunCapacity`), never one over; you can aim while reloading, and the gun stays loose in the hands until it is done; `reloadEmpty` (longer, since the gun has to be charged; the pistol slide locks back when empty); `shellReload { open, per }` (tube guns load one shell at a time, ammo counts up as they go in, and the trigger stops the reload); `modes` / `mode` / `burst` / `burstDelay` (the fire-mode key, default B, steps through them; `tryShoot(held)`, where the frame loop passes `held` for auto and for a burst in progress); `falloff [full, min-range, min-mul]` (applied per pellet; co-op hosts receive it as `dmul`); `suppressed` (quieter report, smaller zombie hearing radius); `scope` (ADS through the scope overlay, as the AMR does); `armorMul`; `soundPitch`. The mouse wheel switches weapons; on Training it reaches every gun, and a gun not on a number key shows on a `⇕` slot. Hotbar settings: tap a key slot, then a gun in the armoury list.

### Critical: the `dt` cap

`animate()` computes `dt = Math.min(rawDelta, 0.033)`, so the simulation slows below ~30 fps. **Any game timer driven by accumulated `dt` stretches under load.** A "8-second" cooldown takes ~24 s at 10 fps.

**Pattern for new timers:** store a `performance.now()` start time and compare wall-clock milliseconds each frame. Do not accumulate `dt`. See `state.medKitHealStartMs` (set when the med kit starts, compared in the per-frame update).

### Critical: audio routing (two parallel graphs)

1. **Web Audio graph (synthesized and generated sounds):**
   ```
   audioSfx  ──┐
   audioMusic ─┼─→ audioMaster ──→ destination
   ```
   - Gunfire, knife, dash and similar effects → `audioSfx`.
   - Generated tones (e.g. the arena hum) → `audioMusic`.
   - Volume comes from `audioMaster.gain.value`, set by `applyAudioVolumes()`.
   - Footsteps, zombie voices and distant gunfire are made by `createWorldAudio()` in `js/world-audio.js` and played through `audioSfx`.

2. **HTML `<audio>` elements (BGM and some recorded SFX):** each per-mode `*BgmAudio` (`menuBgmAudio`, `arenaBgmAudio`, `pvpBgmAudio`, `bossBgmAudio`) and the inline base64 fire sounds are `new Audio()`. **They bypass the Web Audio graph.** Volume is set per element through `.volume`.

**Implication:** the music slider changes `audioMusic.gain.value` but does **not** silence the BGM elements. `applyAudioVolumes()` syncs each element's `.volume`. Extend it whenever you add a BGM element. Forgetting this is a known bug class.

**Footsteps (`createWorldAudio().step`)** alternate left and right by travel distance. `foley.js` makes each take (heel, then toe about 0.11 s later); up to six takes of a kind are made as first needed and never played twice running. The floor comes from `footstepSurfaceAt()` in `main.js`: water (`"water"`, or `"wade"` over 0.38 m deep), then the maze's floor pattern (`footstepAt` / `UNDERFOOT` in `maze-stage.js`), then the box underfoot, then the map's default. Water entry, exit and plunge come from `wakeAt` (`water-contact.js`), bullets and brass from `waterHitSound` / `waterPlopSound`.

### Adding sound effects (the standard pattern)

Short recorded SFX use fetch + `decodeAudioData` + a cached `BufferSource` (see `getFlashlightSoundUrl` / `ensureFlashlightSoundBuffer` / `playFlashlightToggleSound`, or `getMedpackSoundUrl` / `ensureMedpackSwitchBuffer`):

1. Put the file in `media/`.
2. Add `let <name>Buffer = null;` and `let <name>LoadPromise = null;` near the other audio state in `js/main.js`.
3. Add `get<Name>SoundUrl()` (probes `getGameAssetBaseCandidates()` and `pageDirFromLocation()`, with a raw fallback) and `ensure<Name>SoundBuffer()` (fetch, decode, cache, retry on failure).
4. Add `play<Name>Sound()`, which uses the cached buffer and otherwise waits on `ensure<Name>SoundBuffer()`. Route it through `audioSfx` at a gain of about 0.9.

Gunfire uses **inline base64** in the JS source (`_SMG_B64`, `_SHOTGUN_B64`, `_SNIPER_B64`, `_AR_B64`, `_DIVINE_B64_LAZER` near the top of `js/main.js`), decoded on first use. The files are small, so the game boots with no asset fetch. The AR family no longer plays `_AR_B64`: its recorded boom sounded like the AMR, so `playArGunSound(pitch)` synthesizes a rifle report (supersonic crack, mid-range muzzle pop, short low punch, bolt-carrier clacks, a slap and a tail under half a second, varied slightly per shot). Synthesized sounds such as footsteps and voices need no file at all.

### State persistence (`localStorage`)

- `fpsGameSettingsV1` (`SETTINGS_STORAGE_KEY`): volumes, quality, language, look sensitivity, hotbar order, server config and similar. Read by `loadGameSettings()`, written by `saveGameSettings()`, which serialises the whole `gameSettings` object. A new field needs a default in the `let gameSettings = {…}` initialiser and a `typeof` check in `loadGameSettings()`. Call `saveGameSettings()` after each change.
- `fps_unlocks` (`UNLOCK_STORAGE_KEY`): weapon unlocks, achievement progress, equipped achievements, kill counts. Read by `loadUnlocks()`, written by `persistUnlocks()`.
- Gauntlet progress and best times are saved separately (`saveGauntletProgress`).

### Server config (Settings → SERVER tab)

`getMultiplayerOrigin()` picks the relay in this order:
1. **Manual:** `gameSettings.serverManualUrl` when `serverMode === "manual"` (must be `http://` or `https://`).
2. **Local:** `gameSettings.serverLocalUrl` when `serverMode === "local"`. The local scan tries `localhost` ports with `fetch(…, { mode: "no-cors" })` and a 1.2 s timeout, and lists the ports that answer.
3. **Default:** the `game-multiplayer-origin` meta tag (`https://discord.jimmyqrg.com`).
4. **Fallback:** `window.location.origin`.

The socket connects once, at boot, so changes apply only after a reload. The "Save & reload" button does the reload. To add a source, extend `getMultiplayerOrigin()` and add a matching subpanel in the SERVER section (search `settingsSectionServer`).

## File / folder layout (FPS only)

```
games/fps/
  index.html            — page shell, inline boot scripts and styles, module tags
  interface.css         — console-style UI skin, menu, achievements, gauntlet, cursor rule
  backup.html           — older snapshot, do not edit
  main.min.js           — old build; not loaded by any page
  js/
    main.js             — the game (~28,300 lines)
    translation.js      — i18n (17 locales)
    game-cursor.js      — game cursor on/off
    world-audio.js      — footsteps, water, voices, distant gunfire
    foley.js            — footstep and water synthesis
    gauntlet-*.js       — gauntlet courses, obstacles, runtime
    boss-navigation.js  — boss pathing grid
    mission-console.js  — menu mission console
    pvp-maps.js + pvp-map-*.js, pvp-nature.js, pvp-world.js — the five PVP maps, foliage/water/sky and moving parts
    maze-*.js           — the Zombie Arena maze (see "The maze")
    post-fx.js          — post-processing
    socket.io.min.js    — local Socket.IO fallback
  images/               — background, button, modal and wall art; cursor-1x/2x and
                          cursor-hover-1x/2x (game cursor); logo.svg (the game's emblem, white on transparent: menu
                          title and the brand button mask), icon.svg (favicon: the emblem on a dark tile);
                          jimmyqrg.png, tintly555.png;
                          maps/ (the five PVP map-select covers and the Earth texture)
  media/                — SFX (ogg) and BGM (mp3)
  models/               — model assets
  svg/                  — amr-scope.svg
```

## Commits and PRs

- One feature per commit when possible. The user has been doing lots of small atomic commits; match that style so `git diff` stays readable.
- Do not commit unless the user asks.
- **Uncommitted work is fragile.** Git's reflog tracks only commits, not staged or unstaged work. Never run `git checkout -- <file>` or `git reset --hard` over uncommitted work without an explicit go-ahead. Confirm what is uncommitted (`git status`, `git diff --stat`) before any destructive command.
- Keep the author as `JQRG <165354267+JimmyQrg@users.noreply.github.com>`. Do not change it.
- `main.min.js` is not loaded by any page, so commits do not need it. If it is rebuilt, rebuild it in the same commit as `js/main.js`.

## Pre-flight: before editing

1. `wc -l games/fps/index.html` — about 3,700. Much lower means a truncated write. Stop and investigate.
2. `wc -l games/fps/js/main.js` — about 28,300. Much lower means a truncated write. Stop and investigate.
3. `git status` and `git diff --stat` — see what is already changed before you add anything.
4. Bump the `?v=` strings for any module you change (see "Cache-busting").
5. Hard-refresh or use incognito before testing; module imports cache aggressively.
6. For game-loop changes, scan `animate()` for new per-frame work. Three.js raycasts against `wallMeshes` cost O(N) in mesh count, and the cost multiplies with the zombie count.
7. Check syntax after editing: `node --check games/fps/js/main.js` (and the module you changed).

## Things that are NOT in this repo

- **The multiplayer relay server.** It lives at **github.com/indiamonda/chat** and serves several applications. The client talks to it over Socket.IO and cannot fix relay bugs.
- **Anything outside `/Users/Benran/Documents/GitHub/tintly555.github.io/`.** If you cannot read it, you cannot operate on it.

## Secrets

An earlier `activate-minimax.sh` with a plaintext API token is no longer in the working tree. Do not add it back. If it turns up in git history, treat that token as compromised and rotate it.
