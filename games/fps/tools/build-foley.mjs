/**
 * Cuts the recordings of footsteps, water and machinery into one file, media/foley.mp3, and writes the table of where each take is,
 * js/foley-takes.js. Needs ffmpeg.
 *
 *   node games/fps/tools/build-foley.mjs <folder>
 *
 * <folder> holds these downloads from opengameart.org, all CC0, unpacked:
 *   fantozzi/  Fantozzi-footsteps.7z           /content/fantozzis-footsteps-grasssand-stone
 *   kdd/       [kdd]DifferentSteps.zip         /content/different-steps-on-wood-stone-leaves-gravel-and-mud
 *   snow/      corsica_s-walking_in_snow.7z    /content/42-snow-and-gravel-footsteps
 *   water40/   water-splash-slime-sfx.zip      /content/40-cc0-water-splash-slime-sfx
 *   splash/    splash1.wav, splash2.wav        /content/water-splash-and-sand-footsteps
 *   sfx100/    100-CC0-SFX.zip                 /content/100-cc0-sfx
 *   squish/    ...wet_squish_slurp_impacts.7z  /content/8-wet-squish-slurp-impacts
 *   mud/       25-CC0-mud-sfx.zip              /content/25-cc0-mud-sfx
 *   rpg/       RPGsounds_Kenney.zip            /content/50-rpg-sound-effects
 *   sfxb/      sfx_100_v2.zip                  /content/100-cc0-sfx-2
 * The archives are unpacked into a folder `x` inside each (the two .wav files need none).
 */
import { execFileSync } from "node:child_process";
import { writeFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const RATE = 44100, root = process.argv[2], game = join(dirname(fileURLToPath(import.meta.url)), "..");
if (!root) { console.error("usage: node build-foley.mjs <folder with the downloads>"); process.exit(1); }

const F = (name) => `fantozzi/x/Fantozzi-footsteps/flac/Fantozzi-${name}.flac`;
const snowDir = "snow/x/Corsica_S-Walking_in_Snow", snowFiles = readdirSync(join(root, snowDir));
const snow = (n, ice = false) => `${snowDir}/${snowFiles.find((f) => f.endsWith(`gravel_${ice ? "and_ice_" : ""}${String(n).padStart(2, "0")}.flac`))}`;
const K = (name) => `kdd/x/${name}.ogg`, W = (n) => `water40/x/splash_${String(n).padStart(2, "0")}.ogg`;
const W3 = "water40/x/loop_water_03.ogg", S = (n) => `sfx100/x/splash_0${n}.ogg`, M = (n) => `sfx100/x/metal_${String(n).padStart(2, "0")}.ogg`;
const GORE = (n) => `squish/x/impsplat/impactsplat0${n}.mp3.flac`, MUD = (n) => `mud/x/mud_${String(n).padStart(2, "0")}.ogg`, SLIME = (n) => `water40/x/slime_${String(n).padStart(2, "0")}.ogg`;
const P = (n) => `splash/splash${n}.wav`;
const stone = ["StoneL1", "StoneR1", "StoneL2", "StoneR2", "StoneL3", "StoneR3"].map(F);
const sand = ["SandL1", "SandR1", "SandL2", "SandR2", "SandL3", "SandR3"].map(F);

const X = (name) => `sfx100/x/${name}.ogg`;
/** A shoe on a clean hard floor: heel, then toe, and no grit. Fantozzi's stone steps crackle all the way through; the user heard somebody eating crisps. */
const SHOE = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `rpg/x/OGG/footstep0${n}.ogg`), CLICK = (n) => `sfxb/x/sfx100v2_footstep_0${n}.ogg`;

/** One layer of a take: a stretch of a recording, filtered, at a pitch and a strength. `loop`: run on for so many seconds, `late`: starts so late. */
const layer = (file, o = {}) => ({ file, gain: 1, pitch: 1, hp: 0, lp: 0, from: 0, loop: 0, late: 0, ...o });
function read({ file, pitch, hp, lp, from, loop, late }) {
  const filters = [`aresample=${RATE}`];
  if (pitch !== 1) filters.push(`asetrate=${Math.round(RATE * pitch)}`, `aresample=${RATE}`);
  if (hp) filters.push(`highpass=f=${hp}`);
  if (lp) filters.push(`lowpass=f=${lp}`);
  const raw = execFileSync("ffmpeg", ["-v", "error", "-i", join(root, file), "-ac", "1", "-af", filters.join(","), "-f", "f32le", "-"], { maxBuffer: 1 << 28 });
  let data = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)).subarray(Math.floor(from * RATE));
  // Start where the sound does.
  const peak = data.reduce((m, v) => Math.max(m, Math.abs(v)), 1e-6);
  const before = Math.floor(RATE * .004), first = data.findIndex((v) => Math.abs(v) > peak * .06) - before;
  if (first >= 0) data = data.subarray(first);
  else { const led = new Float32Array(data.length - first); led.set(data, -first); data = led; }   // it starts on the blow: the fade-in must not take that
  if (loop) data = runOn(data, loop);
  if (late) { const n = Math.floor(late * RATE), moved = new Float32Array(data.length + n); moved.set(data, n); data = moved; }
  return { data, peak };
}
/** A steady noise made to last: laid end to end, each fading into the next. */
function runOn(data, seconds) {
  const out = new Float32Array(Math.floor(seconds * RATE)), fade = Math.floor(RATE * .07), step = data.length - fade;
  for (let at = 0; at < out.length; at += step) for (let i = 0; i < data.length && at + i < out.length; i++) {
    const a = at && i < fade ? Math.sin(i / fade * Math.PI / 2) : 1, b = i > step ? Math.cos((i - step) / fade * Math.PI / 2) : 1;
    out[at + i] += data[i] * a * b;
  }
  return out;
}

/** The loudest twentieth of a second: how loud a take sounds, better than its highest sample. */
function loudness(d) {
  const span = Math.floor(RATE * .05);
  let sum = 0, best = 0;
  for (let i = 0; i < d.length; i++) { sum += d[i] * d[i]; if (i >= span) sum -= d[i - span] * d[i - span]; best = Math.max(best, sum); }
  return Math.sqrt(Math.max(0, best) / span);
}

function take(layers, { level, max, attack = .002 }) {
  const read_ = layers.map((l) => ({ ...read(l), gain: l.gain }));
  const out = new Float32Array(Math.min(Math.floor(max * RATE), Math.max(...read_.map((r) => r.data.length))));
  for (const { data, peak, gain } of read_) for (let i = 0; i < Math.min(out.length, data.length); i++) out[i] += data[i] / peak * gain;
  const loud = loudness(out) || 1e-6, top = out.reduce((m, v) => Math.max(m, Math.abs(v)), 1e-6);
  const scale = Math.min(level / loud, .92 / top);
  const rise = Math.floor(attack * RATE), fall = Math.min(out.length, Math.max(Math.floor(RATE * .04), Math.floor(out.length * .3)));
  for (let i = 0; i < out.length; i++) out[i] *= scale * Math.min(1, i / rise) * Math.min(1, (out.length - 1 - i) / fall) ** 1.5;
  return out;
}

// ── What each sound is made of ─────────────────────────────────────────────────────────
const KINDS = {
  concrete: { level: .15, max: .3, takes: SHOE.map((f) => [layer(f, { hp: 45, lp: 5000 })]) },
  boot: { level: .14, max: .33, takes: SHOE.map((f) => [layer(f, { pitch: .9, hp: 45, lp: 3600 })]) },
  stone: { level: .15, max: .3, takes: SHOE.map((f) => [layer(f, { pitch: 1.08, hp: 60, lp: 7000 })]) },
  tile: { level: .13, max: .26, takes: SHOE.map((f, i) => [layer(f, { pitch: 1.24, hp: 110 }), layer(CLICK(1 + i % 2), { gain: .1, pitch: 1 + i % 3 * .06, lp: 6000 })]) },
  wood: {
    level: .11, max: .34,
    takes: [0, 1, 2, 3, 4, 5].map((i) => [layer(K(`wood0${1 + i % 3}`), { pitch: i < 3 ? 1 : .92 }), layer(SHOE[i], { gain: .3, hp: 200, lp: 4000 })]),
  },
  metal: {   // the sole, and the plate answering under it
    level: .12, max: .34,
    takes: [1, 3, 5, 9, 10, 3].map((m, i) => [layer(SHOE[i], { gain: .8, hp: 60 }), layer(M(m), { gain: .34, hp: 160, lp: 4200, pitch: i === 5 ? .9 : 1 })]),
  },
  carpet: { level: .06, max: .28, takes: SHOE.map((f) => [layer(f, { pitch: .84, lp: 520 })]) },
  // A sheet of paper over a hard floor: the shoe, dulled, and one soft rub of the sheet. No crumpling: that is a bag of crisps.
  paper: {
    level: .1, max: .34,
    takes: SHOE.slice(0, 8).map((f, i) => [layer(f, { pitch: .92, hp: 45, lp: 1500 }), layer(X(`paper_0${3 + i % 2}`), { gain: .1, pitch: .8 + i % 3 * .05, late: .05 + i % 3 * .02, hp: 300, lp: 3200 })]),
  },
  gravel: {
    level: .1, max: .4,
    takes: [
      [layer(K("gravel"))], [layer(K("gravel"), { from: .36 })],
      ...[6, 7, 8, 20].map((n) => [layer(snow(n, true), { hp: 650, pitch: 1.12 }), layer(stone[n % 6], { gain: .3, lp: 2500 })]),
    ],
  },
  sand: { level: .07, max: .36, takes: sand.map((f) => [layer(f, { lp: 5500 })]) },
  grass: { level: .075, max: .4, takes: sand.map((f, i) => [layer(SHOE[i], { gain: .8, pitch: .8, lp: 420 }), layer(f, { gain: .5, lp: 2600 }), layer(K(`leaves0${1 + i % 2}`), { gain: .22, pitch: .84 + i % 3 * .06, lp: 3600 })]) },
  snow: { level: .085, max: .48, takes: [4, 5, 7, 9, 10, 12].map((n) => [layer(snow(n))]) },
  ice: { level: .09, max: .32, takes: [1, 5, 12, 18, 2, 11].map((n, i) => [layer(SHOE[i], { pitch: 1.3, hp: 180 }), layer(snow(n, true), { gain: .1, hp: 700, lp: 4500 })]) },

  // Walking on something alive: the foot sinks in, what it stands on gives and smears, and it sticks as the foot comes away.
  flesh: {
    level: .13, max: .66,
    takes: [[4, .78, 11, .75, 5, .8], [5, .82, 18, .8, 14, .72], [3, .86, 4, .72, 3, .8], [7, .76, 19, .8, 9, .74], [6, .78, 11, .68, 15, .72], [1, .72, 18, .7, 5, .7], [3, .68, 5, .72, 13, .72], [6, .64, 8, .7, 16, .74]]
      .map(([g, gp, m, mp, s, sp], i) => [layer(GORE(g), { pitch: gp, lp: 6500 }), layer(MUD(m), { gain: .75, pitch: mp, lp: 3200 }), layer(SLIME(s), { gain: .42, pitch: sp, lp: 7000, late: .17 + i % 3 * .025 })]),
  },

  water: { level: .12, max: .48, takes: [W(6), W(14), W(15), W(3), S(1), S(2)].map((f) => [layer(f, { hp: 90 })]) },
  wade: { level: .11, max: .72, attack: .045, takes: [W(12), W(13), W(5), W(2), W(14), W(3)].map((f, i) => [layer(f, { pitch: i < 4 ? .84 : .72, lp: 4800 })]) },
  waterEntry: { level: .15, max: .95, takes: [[layer(W(11))], [layer(W(8), { pitch: .9 })], [layer(P(1))], [layer(W(13), { pitch: .85 })]] },
  waterPlunge: {
    level: .24, max: 1.35,
    takes: [[layer(W(7), { pitch: .86 }), layer(P(1), { gain: .5, pitch: .8 })], [layer(W(5), { pitch: .8 }), layer(S(1), { gain: .6, pitch: .75 })], [layer(P(2), { pitch: .85 }), layer(W(11), { gain: .6 })]],
  },
  waterExit: { level: .065, max: 1.05, attack: .06, takes: [.3, 1.4, 2.4].map((from) => [layer(W3, { from, hp: 450 })]) },
  waterHit: { level: .13, max: .34, takes: [W(6), W(8), W(14), W(15)].map((f) => [layer(f, { pitch: 1.12, hp: 420 })]) },
  // Machinery in the maze (maze-live.js).
  gateMove: { level: .1, max: 1, attack: .03, takes: [.86, .94].map((pitch) => [layer(X("metal_12"), { pitch }), layer(X("machine_03"), { gain: .4, loop: .8, lp: 900 })]) },
  gateShut: { level: .17, max: .75, takes: [[layer(X("slam_02"), { pitch: .85 }), layer(M(9), { gain: .5, pitch: .9 })], [layer(X("slam_04"), { pitch: .8 }), layer(M(5), { gain: .45, pitch: .85 })]] },
  machineRun: { level: .1, max: 2.7, attack: .18, takes: [.72, .8].map((pitch) => [layer(X("machine_03"), { pitch, loop: 2.7, lp: 1600 }), layer(X("machine_01"), { gain: .22, pitch: .6, loop: 2.7, lp: 2200 })]) },
  machineStop: { level: .15, max: .7, takes: [[layer(X("slam_03"), { pitch: .72, lp: 2600 }), layer(M(8), { gain: .4, pitch: .8 })], [layer(X("slam_02"), { pitch: .62, lp: 2200 }), layer(M(10), { gain: .25, pitch: .75 })]] },
  fanRun: { level: .07, max: 2.4, attack: .6, takes: [.5, .54].map((pitch) => [layer(X("machine_01"), { pitch, loop: 2.4, lp: 1100 }), layer(X("machine_02"), { gain: .35, pitch: .5, loop: 2.4, lp: 2600 })]) },
  beltRun: { level: .05, max: 2.4, attack: .6, takes: [1.1, 1.16].map((pitch) => [layer(X("machine_03"), { pitch, loop: 2.4, lp: 800 }), layer(X("machine_01"), { gain: .12, pitch: .8, loop: 2.4, lp: 1800 })]) },
  lampOn: { level: .05, max: .4, takes: [[layer(X("switch_01"))], [layer(X("switch_02"))]] },
  waterPlop: { level: .045, max: .15, takes: [W(6), W(14), W(15)].map((f) => [layer(f, { pitch: 1.25, hp: 900 })]) },
};

const gap = new Float32Array(Math.floor(RATE * .08)), parts = [gap], table = {};
let at = gap.length;
for (const [kind, spec] of Object.entries(KINDS)) {
  table[kind] = spec.takes.map((layers) => {
    const data = take(layers.filter((l) => l.gain), spec);
    const where = [+(at / RATE).toFixed(4), +(data.length / RATE).toFixed(4)];
    parts.push(data, gap);
    at += data.length + gap.length;
    return where;
  });
}
const all = new Float32Array(at);
parts.reduce((offset, p) => (all.set(p, offset), offset + p.length), 0);
execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "f32le", "-ar", String(RATE), "-ac", "1", "-i", "-", "-c:a", "libmp3lame", "-b:a", "96k", join(game, "media/foley.mp3")], { input: Buffer.from(all.buffer) });
writeFileSync(join(game, "js/foley-takes.js"), `// Written by tools/build-foley.mjs: where each take is in media/foley.mp3, as [start, length] in seconds.
export const SECONDS = ${(at / RATE).toFixed(3)};
export const TAKES = {
${Object.entries(table).map(([kind, takes]) => `  ${kind}: ${JSON.stringify(takes)},`).join("\n")}
};
`);
console.log(`${Object.values(table).flat().length} takes, ${(at / RATE).toFixed(1)} s`);
