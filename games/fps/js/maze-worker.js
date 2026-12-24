/**
 * Builds chunks of the Zombie Arena maze on a thread of its own, so the game never stops to think about the next rooms.
 * It runs the same code as the game would (maze-world.js, maze-build.js) from the same seed, and sends back finished
 * arrays: the chunk and any of its eight neighbours the game has not got, the meshes, the lamps and the light data.
 * Every message says which rooms have changed in the nine chunks it is about, so both threads have the same maze.
 */
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.182.0/build/three.module.js";
import { createMazeWorld } from "./maze-world.js?v=20261224-brickshade-v1";
import { createMazeBuilder } from "./maze-build.js?v=20261224-brickshade-v1";
import { mazeLightData } from "./maze-light-occlusion.js?v=20261224-brickshade-v1";

let world = null, builder = null, run = 0;
const told = new Map();   // the changes this thread knows of, by chunk

self.onmessage = ({ data: m }) => {
  if (m.setup) { world = createMazeWorld(THREE); builder = createMazeBuilder(THREE, world, m.setup); return; }
  if (m.begin) { run = m.begin; world.setSeed(m.seed, m.lore); told.clear(); return; }
  for (const [key, old] of m.themes || []) world.decide(key, old);   // the game's word on the theme areas
  for (const [a, b, list] of m.shifts) { const key = a + "," + b, now = JSON.stringify(list); if ((told.get(key) || "[]") !== now) { world.setShifts(a, b, list); told.set(key, now); } }
  const t0 = performance.now(), { cx, cz } = m;
  while (!world.settle(cx, cz)) { /* one neighbour at a time */ }
  const c = world.chunk(cx, cz);
  world.solids(c); world.moves(c);
  const shell = builder.shell(c), f = builder.furniture(c), meshes = [];
  const add = (name, geo) => { const p = builder.pack(geo); if (p) meshes.push([name, p]); };
  for (const name of Object.keys(shell)) add(name, shell[name]);
  for (const q of f.props) add("things", q);
  add("lamps", f.glow); add("alive", f.alive); add("water", f.water);
  const light = mazeLightData(world, cx, cz);
  const chunks = m.need.map(([a, b]) => world.pack(world.chunk(a, b)));
  const give = new Set([light.occ.buffer, light.source.buffer, light.west.buffer, light.north.buffer]);
  for (const [, p] of meshes) { for (const a of p.attrs) give.add(a[1].buffer); give.add(p.index.buffer); }
  self.postMessage({ run, token: m.token, counts: m.shifts.map((q) => q[2].length), cx, cz, chunks, meshes, lamps: f.lights, light, ms: performance.now() - t0 }, [...give]);
  world.trim(cx, cz, 6);
};
