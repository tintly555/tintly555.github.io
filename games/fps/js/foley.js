/**
 * Footsteps, water and the maze's machinery: recordings, all of them CC0 (media/foley-credits.txt). `tools/build-foley.mjs` cuts them into
 * one file, media/foley.mp3, with several takes of every sound.
 */
import { TAKES } from "./foley-takes.js?v=20261224-concrete-v1";

const WATER = new Set(["water", "wade", "waterEntry", "waterPlunge", "waterExit", "waterHit", "waterPlop"]);
export const isWaterSound = (kind) => WATER.has(kind);
const MACHINES = new Set(["gateMove", "gateShut", "machineRun", "machineStop", "fanRun", "beltRun", "lampOn"]);
export const isMachineSound = (kind) => MACHINES.has(kind);

/** `take(kind)`: a take of a floor or a water sound, `{ buffer, offset, duration }`, never the same one twice running. */
export function createFoley(context) {
  const last = new Map();
  let buffer = null, loading = false, failedAt = 0;

  function load() {
    if (buffer || loading || (failedAt && Date.now() - failedAt < 10000)) return;
    loading = true;
    fetch(new URL("../media/foley.mp3?v=20261224-concrete-v1", import.meta.url))
      .then((response) => { if (!response.ok) throw new Error(`HTTP ${response.status}`); return response.arrayBuffer(); })
      .then((bytes) => context.decodeAudioData(bytes))
      .then((decoded) => { buffer = decoded; })
      .catch((error) => { failedAt = Date.now(); console.warn("recorded sounds failed to load", error); })
      .finally(() => { loading = false; });
  }
  load();

  function take(kind) {
    const takes = TAKES[kind] || TAKES.concrete;
    if (!buffer) { load(); return null; }
    let pick = Math.floor(Math.random() * takes.length);
    if (pick === last.get(kind)) pick = (pick + 1) % takes.length;
    last.set(kind, pick);
    return { buffer, offset: takes[pick][0], duration: takes[pick][1] };
  }
  return { take };
}
