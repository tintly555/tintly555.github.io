/** Shared Web Audio scene for footsteps, water, creature voices, and distant gunfire. */
import { createFoley, isMachineSound, isWaterSound } from "./foley.js?v=20261224-concrete-v1";

export function createWorldAudio(context, destination, isObstructed) {
  const samples = new Map();
  const foley = createFoley(context);   // footsteps, water and machinery are recordings
  const footsteps = new WeakMap();
  const listener = context.listener;
  let room = 0;
  let reverb;
  let activeVoices = 0;
  const ear = { x: 0, y: 0, z: 0 };
  let yaw = 0;
  const stepSurfaces = {
    Step: "boot", step: "boot", bootStep: "boot", metalStep: "metal", steelStep: "metal",
    concreteStep: "concrete", stoneStep: "stone", gravelStep: "gravel", woodStep: "wood",
    grassStep: "grass", sandStep: "sand", waterStep: "water", wadeStep: "wade", iceStep: "ice", slickStep: "ice",
    tileStep: "tile", carpetStep: "carpet", snowStep: "snow", fleshStep: "flesh", paperStep: "paper",
  };

  function stepProfile(kind) {
    const name = String(kind || "");
    const zombie = name.startsWith("zombie");
    const rawBase = zombie ? name.slice(6) : name;
    const base = zombie && rawBase ? rawBase[0].toLowerCase() + rawBase.slice(1) : rawBase;
    const surface = stepSurfaces[base] || null;
    return surface ? { surface, zombie } : null;
  }

  function makeSample(kind) {
    const voice = kind === "zombieVoice";
    const roar = kind === "bossRoar" || kind === "hellRoar";
    const hell = kind === "hellRoar";
    const shot = kind === "shot";
    const rate = context.sampleRate;
    const duration = roar ? (hell ? 2.18 : 1.79) : voice ? 1.15 : shot ? 0.34 : 0.26;
    const buffer = context.createBuffer(1, Math.ceil(rate * duration), rate);
    const data = buffer.getChannelData(0);
    const pitch = 1 + (Math.random() - 0.5) * 0.27;
    let low = 0;
    let rasp = 0;
    let phase = 0;
    // A pressured glottal pulse feeding three moving vocal resonances.
    const history = [0, 0, 0], previous = [0, 0, 0];
    const centers = hell ? [280, 760, 1630] : [410, 970, 1860];
    const gains = [0.70, 0.39, 0.19];
    const decays = roar ? centers.map((_, band) => Math.exp(-Math.PI * (100 + band * 95) / rate)) : [];
    for (let i = 0; i < data.length; i++) {
      const t = i / rate;
      const noise = Math.random() * 2 - 1;
      low += (noise - low) * 0.065;
      rasp += (noise - rasp) * 0.27;
      if (roar) {
        const u = t / duration;
        const attack = Math.max(0, Math.min(1, (t - 0.10) * 12));
        const tail = (1 - u) ** 1.5;
        const throat = (hell ? 47 : 62) + 39 * Math.sin(u * Math.PI * 0.92)
          + 10 * Math.sin(t * 37) + 4 * noise;
        phase = (phase + throat * pitch / rate) % 1;
        const open = Math.max(0, Math.sin(phase * Math.PI * 2));
        const pulse = open * open * (0.55 + 0.45 * Math.sin(t * 40) ** 2);
        const drive = (pulse - 0.25 + rasp * 0.7) * attack;
        let resonant = 0;
        for (let band = 0; band < centers.length; band++) {
          const frequency = centers[band] * (0.75 + attack * 0.32 + 0.08 * Math.sin(t * 9 + band));
          const decay = decays[band];
          const out = (1 - decay) * drive + 2 * decay * Math.cos(2 * Math.PI * frequency / rate) * history[band]
            - decay * decay * previous[band];
          previous[band] = history[band];
          history[band] = out;
          resonant += out * gains[band];
        }
        const inhale = rasp * 0.70 * Math.max(0, Math.sin(Math.PI * Math.min(1, t / 0.17)));
        data[i] = Math.tanh(resonant * 1.35 + drive * 0.5 + inhale + low * attack * 0.34) * tail * 0.88;
      } else if (voice) {
        // A zombie moan is voiced first, breath second. The earlier noise-heavy mix made
        // the low throat pulse disappear into a pneumatic hiss on small laptop speakers.
        const u = t / duration;
        phase += (44 + 20 * Math.sin(Math.PI * u) + 4.5 * Math.sin(23 * t)
          + 1.7 * Math.sin(9.7 * t)) * pitch / rate;
        const throat = Math.sin(phase * 2 * Math.PI);
        const overtone = Math.sin(phase * 6 * Math.PI) * 0.22 + Math.sin(phase * 14 * Math.PI) * 0.06;
        const voiced = Math.tanh((throat * 0.72 + overtone) * 1.35);
        const roughness = 0.76 + 0.14 * Math.sin(53 * t) + 0.10 * Math.sin(31 * t);
        const breath = low * 0.18 + rasp * 0.055;
        const envelope = Math.min(1, t * 16) * (1 - u) ** 1.45;
        data[i] = Math.tanh(voiced * roughness + breath * 0.65) * envelope * 0.92;
      } else {   // a shot
        data[i] = noise * 0.61 * Math.exp(-t * 68) + low * 1.05 * Math.exp(-t * 15)
          + Math.sin(t * 2 * Math.PI * 96 * pitch) * 0.27 * Math.exp(-t * 30);
      }
      data[i] *= Math.min(1, t * 800, (duration - t) * 80);
    }
    return buffer;
  }

  function roomReverb() {
    if (reverb) return reverb;
    const rate = context.sampleRate;
    const impulse = context.createBuffer(2, Math.ceil(rate * 0.25), rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let low = 0;
      for (let i = 0; i < data.length; i++) {
        const t = i / rate;
        low += (Math.random() * 2 - 1 - low) * 0.21;
        if (t > 0.016) data[i] = low * Math.exp(-(t - 0.016) * 23) * 0.017;
      }
      for (const [delay, gain] of [[0.019, 0.20], [0.038, 0.095], [0.064, 0.045]]) {
        data[Math.floor((delay + ch * 0.004) * rate)] += gain;
      }
    }
    reverb = context.createConvolver();
    reverb.normalize = false;
    reverb.buffer = impulse;
    reverb.connect(destination);
    return reverb;
  }

  function setPosition(node, x, y, z) {
    if (node.positionX) {
      node.positionX.value = x;
      node.positionY.value = y;
      node.positionZ.value = z;
    } else node.setPosition(x, y, z);
  }

  function setListener(position, heading, enclosure) {
    Object.assign(ear, position);
    yaw = heading;
    room = enclosure;
    setPosition(listener, ear.x, ear.y, ear.z);
    const x = -Math.sin(yaw), z = -Math.cos(yaw);
    if (listener.forwardX) {
      listener.forwardX.value = x;
      listener.forwardZ.value = z;
    } else listener.setOrientation(x, 0, z, 0, 1, 0);
  }

  function play(kind, position, { local = false, volume = 1, echoOnly = false } = {}) {
    if (context.state !== "running" || activeVoices >= (local ? 18 : 14) || (echoOnly && room < 0.05)) return;
    const distance = Math.hypot(position.x - ear.x, position.y - ear.y, position.z - ear.z);
    const range = kind === "bossRoar" || kind === "hellRoar" ? 65 : kind === "shot" ? 52 : kind === "waterHit" ? 40
      : kind === "zombieVoice" || kind === "waterPlunge" ? 30 : 21;
    if (!Number.isFinite(distance) || (!local && distance >= range)) return;
    const blocked = !local && distance > 1.5 && isObstructed(ear, position);
    const profile = stepProfile(kind), isStep = !!profile, isFoley = isStep || isWaterSound(kind) || isMachineSound(kind);
    const take = isFoley ? foley.take(profile ? profile.surface : kind) : null;
    if (isFoley && !take) return;   // not loaded yet
    if (!isFoley && !samples.has(kind)) samples.set(kind, makeSample(kind));
    const source = context.createBufferSource();
    source.buffer = isFoley ? take.buffer : samples.get(kind);
    // A zombie walks on the same floors, heavier: lower and longer.
    source.playbackRate.value = isFoley ? (0.93 + Math.random() * 0.14) * (profile?.zombie ? 0.8 : 1) : 0.90 + Math.random() * 0.20;
    const filter = context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = blocked ? 700 : 12500 / (1 + distance * 0.09);
    const gain = context.createGain();
    const falloff = local ? 1 : (1 - distance / range) ** 1.7;
    gain.gain.value = volume * falloff * (blocked ? 0.36 : 1);
    source.connect(filter);
    filter.connect(gain);
    let output = gain;
    if (!echoOnly) {
      const panner = context.createPanner();
      panner.panningModel = "equalpower";
      // The gain above handles distance with a smooth fade to silence at the cutoff.
      panner.rolloffFactor = 0;
      setPosition(panner, position.x, position.y, position.z);
      gain.connect(panner);
      panner.connect(destination);
      output = panner;
    }
    let send;
    if (room > 0.05) {
      send = context.createGain();
      const wetAmount = isWaterSound(kind) ? 0.12 : isStep ? 0.055 : 0.075;
      send.gain.value = room * (echoOnly ? 0.14 : blocked ? wetAmount * 0.72 : wetAmount);
      output.connect(send);
      send.connect(roomReverb());
    }
    activeVoices++;
    source.onended = () => {
      activeVoices--;
      source.disconnect();
      filter.disconnect();
      gain.disconnect();
      if (output !== gain) output.disconnect();
      if (send) send.disconnect();
    };
    if (take) source.start(0, take.offset, take.duration);
    else source.start();
  }

  function step(actor, position, grounded, stride, kind, options = {}) {
    let track = footsteps.get(actor);
    if (!track) {
      track = { x: position.x, z: position.z, travel: 0, side: 1 };
      footsteps.set(actor, track);
    }
    const distance = Math.hypot(position.x - track.x, position.z - track.z);
    track.x = position.x;
    track.z = position.z;
    if (!grounded || distance > 2.3) {
      track.travel = 0;
      return;
    }
    track.travel += distance;
    if (track.travel < stride) return;
    track.travel %= stride;
    track.side *= -1;
    const heading = options.heading ?? yaw;
    const offset = track.side * 0.14;
    // Small random level change per step so the rhythm doesn't sound machine-stamped.
    play(kind, {
      x: position.x + Math.cos(heading) * offset,
      y: position.y,
      z: position.z - Math.sin(heading) * offset,
    }, { ...options, volume: (options.volume ?? 1) * (0.88 + Math.random() * 0.24) });
  }

  return { setListener, play, step, resetSteps: (actor) => footsteps.delete(actor) };
}
