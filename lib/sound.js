// A contact has a brief, textured surface sound and a few damped resonances.
// Attack, grain decay and each mode's decay are in milliseconds. Modes use
// [Hz, amplitude, decay]. The short upper modes die away before the body.
const materials = {
  wood: {
    attack: 1.8,
    grit: 0.95,
    cutoff: 2200,
    decay: 10,
    modes: [
      [177, 0.9, 21],
      [330, 0.54, 16],
      [658, 0.42, 10],
      [1020, 0.26, 5],
    ],
  },
  felt: {
    attack: 2.7,
    grit: 1.5,
    cutoff: 1650,
    decay: 17,
    modes: [
      [201, 0.78, 13],
      [353, 0.41, 10],
      [595, 0.19, 7],
    ],
  },
  key: {
    attack: 1.2,
    grit: 1.22,
    cutoff: 2550,
    decay: 7,
    modes: [
      [188, 0.9, 14],
      [406, 0.51, 12],
      [785, 0.38, 8],
      [1170, 0.22, 5],
    ],
  },
  bead: {
    attack: 1.6,
    grit: 0.8,
    cutoff: 1980,
    decay: 9,
    modes: [
      [335, 0.72, 16],
      [536, 0.52, 12],
      [908, 0.36, 7],
    ],
  },
  drop: {
    attack: 3.2,
    grit: 0.54,
    cutoff: 1440,
    decay: 14,
    modes: [
      [298, 0.82, 21],
      [448, 0.4, 15],
      [815, 0.27, 8],
    ],
  },
  ceramic: {
    attack: 2.6,
    grit: 1,
    cutoff: 2030,
    decay: 12,
    modes: [
      [379, 0.73, 28],
      [601, 0.45, 22],
      [915, 0.29, 15],
      [1207, 0.17, 7],
    ],
  },
  paper: { attack: 11, grit: 1, cutoff: 2580, decay: 28, modes: [] },
};

// Each skin pairs one tactile surface with a pitched instrument. The four
// chord notes are in semitones; their attack times are in milliseconds.
// Upper partials decay faster, leaving the quieter, rounder body behind.
const skins = {
  cozy: {
    // A felt piano with a warm wooden soundboard and a slightly split octave.
    body: "wood", size: 0.96, notes: [0, 7, 16, 12], times: [6, 37, 85, 138],
    attack: 8, grit: 0.5, cutoff: 1320, decay: 22,
    modes: [[164.81, 0.95, 126], [330.1, 0.45, 97], [332.4, 0.24, 72], [497, 0.24, 56], [670, 0.13, 32]],
  },
  cutie: {
    // Rounded bubble pops, rocking up to a bright major sixth.
    body: "bead", size: 1.04, notes: [0, 4, 12, 9], times: [4, 50, 94, 168],
    attack: 6, grit: 0.17, cutoff: 1550, decay: 9,
    modes: [[277.18, 1, 74], [554.36, 0.23, 33], [837, 0.17, 21]],
    bend: [[0, 0.79], [24, 1.045], [46, 1]],
  },
  dark: {
    // Electric Blue: a padded switch over a low-pass synth bass and sus2.
    body: "key", size: 0.89, notes: [0, 7, 14, 19], times: [0, 18, 34, 104],
    attack: 5, grit: 0.35, cutoff: 1440, decay: 10,
    modes: [[146.83, 1, 90], [294, 0.32, 47], [440.49, 0.4, 36], [734.15, 0.14, 23]],
    bend: [[0, 1.24], [28, 1]],
  },
  koi: {
    // A drop hitting water, followed by the softer resonance of a glass rim.
    body: "drop", size: 0.97, notes: [0, 12, 7, 16], times: [3, 59, 127, 198],
    attack: 11, grit: 0.26, cutoff: 1180, decay: 26,
    modes: [[220, 0.86, 142], [440.7, 0.61, 120], [446, 0.21, 104], [785, 0.14, 38]],
    bend: [[0, 0.69], [33, 1.007], [78, 1]],
  },
  lunar: {
    // A muted arcade pulse. Odd harmonics give the pluck a hollow core.
    body: "key", size: 1.09, notes: [0, 5, 10, 17], times: [1, 54, 108, 162],
    attack: 6, grit: 0.09, cutoff: 1040, decay: 12,
    modes: [[185, 0.92, 74], [370, 0.12, 37], [555, 0.44, 62], [925, 0.14, 35]],
  },
  cosmic: {
    // Slow, slightly detuned stereo strings opening into a major seventh.
    body: "felt", size: 0.91, notes: [0, 7, 11, 16], times: [0, 15, 44, 112],
    attack: 29, grit: 0.23, cutoff: 980, decay: 65,
    modes: [[172.8, 0.6, 145], [176, 0.57, 162], [349, 0.31, 135], [521, 0.18, 104]],
    bend: [[0, 0.97], [81, 1]],
  },
  light: {
    // A softly plucked harp with a quiet, long-lived upper string.
    body: "ceramic", size: 0.9, notes: [0, 7, 12, 16], times: [5, 42, 93, 151],
    attack: 10, grit: 0.3, cutoff: 1670, decay: 17,
    modes: [[196, 0.74, 131], [392, 0.58, 153], [588, 0.34, 76], [786, 0.14, 54]],
  },
  nature: {
    // A breathy bamboo flute, a soft paper rustle and an answering ninth.
    body: "wood", size: 1.14, notes: [0, 4, 7, 14], times: [2, 68, 113, 197],
    attack: 17, grit: 1.1, cutoff: 1740, decay: 58,
    modes: [[233.08, 0.95, 119], [464, 0.18, 87], [702, 0.2, 47]],
    bend: [[0, 0.92], [37, 1.018], [92, 1]],
  },
};

// [layer, delay in ms, playback rate or chord note index, gain]. A soft
// transient comes first; the release carries the character of the skin.
const cues = {
  hover: [["air", 0, 1, 0.034]],
  tap: [["body", 0, 1, 0.122], ["pluck", 5, 0, 0.117]],
  select: [["body", 0, 1.08, 0.085], ["pluck", 10, 1, 0.128]],
  tab: [["paper", 0, 1.23, 0.088], ["pluck", 7, 0, 0.129], ["pluck", 39, 1, 0.069]],
  open: [["body", 0, 0.94, 0.098], ["paper", 7, 0.9, 0.086], ["pluck", 12, 0, 0.119], ["pluck", 61, 2, 0.081]],
  back: [["paper", 0, 1.1, 0.087], ["pluck", 6, 1, 0.09], ["pluck", 47, 0, 0.091]],
  lift: [["paper", 0, 1.07, 0.084], ["pluck", 12, 2, 0.102]],
  drop: [["body", 0, 0.81, 0.146], ["pluck", 3, 0, 0.138], ["felt", 38, 1, 0.064]],
  pin: [["body", 0, 1.13, 0.103], ["pluck", 5, 1, 0.12], ["pluck", 47, 2, 0.09]],
  undo: [["pluck", 0, 2, 0.122], ["paper", 7, 0.93, 0.078], ["pluck", 43, 1, 0.09], ["pluck", 90, 0, 0.098]],
  remove: [["paper", 0, 0.76, 0.101], ["felt", 44, 0.85, 0.091], ["pluck", 51, 0, 0.086]],
  send: [["body", 0, 1.12, 0.087], ["paper", 5, 1.27, 0.082], ["pluck", 32, 2, 0.113]],
  add: [["body", 0, 1, 0.142], ["paper", 5, 0.91, 0.078], ["tone", 12, 0, 0.112], ["tone", 83, 2, 0.099]],
  save: [["paper", 0, 1.08, 0.101], ["body", 22, 0.84, 0.158], ["tone", 28, 0, 0.134], ["tone", 67, 1, 0.108]],
  theme: [["body", 0, 1, 0.133], ["tone", 12, 0, 0.127], ["tone", 89, 2, 0.129]],
};

function completion(skin, win) {
  const layers = [["body", 0, 0.94, 0.164], ["felt", 16, 1, 0.069]];
  const gains = [0.157, 0.128, 0.12, 0.113];
  for (let i = 0; i < 4; i++) layers.push(["tone", skin.times[i], i, gains[i]]);
  if (win) {
    layers.push(["tone", skin.times[3] + 106, 1, 0.112], ["tone", skin.times[3] + 179, 2, 0.097]);
  }
  return layers;
}
const aliases = { close: "back", toggle: "select", delete: "remove" };
const sampleRate = 24000;
const maxVoices = 20;
const lengths = { air: 0.125, pluck: 0.36, tone: 1 };
let engine,
  calls = 0,
  theme = "cozy",
  level = 0.55;

// Render each material once, on demand. Playback then needs one buffer
// source and one gain per layer, with no timers or running oscillators.
function render(ctx, material, lengthScale = 1) {
  const { attack, grit, cutoff, decay, modes } = typeof material === "string" ? materials[material] : material;
  const perMs = (sampleRate / 1000) * lengthScale;
  const attackSamples = Math.max(attack * perMs, sampleRate * 0.002);
  const fadeSamples = sampleRate * 0.005;
  const length = Math.ceil(Math.max(decay, ...modes.map(([, , d]) => d)) * perMs * 5.5);
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  const lowPass = 1 - Math.exp((-2 * Math.PI * cutoff) / sampleRate);
  const highPass = 1 - Math.exp((-2 * Math.PI * 420) / sampleRate);
  const fade = Math.exp(-1 / (decay * perMs));
  let seed = cutoff,
    low = 0,
    soft = 0,
    bass = 0,
    noise = grit,
    texture = 1;
  for (let i = 0; i < length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const white = seed / 2147483648 - 1;
    low += lowPass * (white - low);
    soft += lowPass * (low - soft);
    bass += highPass * (soft - bass);
    // Slightly uneven friction along the edge of a sheet.
    if (material === "paper" && i % 83 === 0) texture = 0.76 + 0.37 * white;
    data[i] = (soft - bass) * noise * texture;
    noise *= fade;
  }
  for (const [hz, amount, ms] of modes) {
    // Two-pole resonator, excited once. No trigonometry in the sample loop.
    const radius = Math.exp(-1 / (ms * perMs));
    const angle = (2 * Math.PI * hz) / sampleRate;
    const a = 2 * radius * Math.cos(angle),
      b = radius * radius;
    let current = 0,
      previous = (-amount * Math.sin(angle)) / radius;
    const end = Math.min(length, Math.ceil(ms * perMs * 7));
    for (let i = 0; i < end; i++) {
      data[i] += current;
      const next = a * current - b * previous;
      previous = current;
      current = next;
    }
  }
  let peak = 0;
  for (let i = 0; i < length; i++) {
    const x = Math.min(1, i / attackSamples, (length - i - 1) / fadeSamples);
    data[i] *= x * x * (3 - 2 * x);
    peak = Math.max(peak, Math.abs(data[i]));
  }
  const scale = 0.88 / peak;
  for (let i = 0; i < length; i++) data[i] *= scale;
  return buffer;
}

function retire(voice, ended = false) {
  if (!engine.voices.delete(voice)) return;
  voice.source.onended = null;
  if (!ended) voice.source.stop();
  voice.source.disconnect();
  voice.gain.disconnect();
  voice.pan?.disconnect();
}

export function tune(key, volume) {
  const next = Object.hasOwn(skins, key) ? key : "cozy";
  const changed = theme !== next;
  theme = next;
  level = Number.isFinite(volume) ? Math.min(1, Math.max(0, volume)) : 0;
  if (!engine) return;
  engine.master.gain.value = level;
  if (!level || changed) {
    for (const voice of engine.voices) retire(voice);
    engine.hover = engine.last = engine.reward = engine.win = engine.undo = -Infinity;
    engine.hovers = engine.variation = 0;
  }
}

function prepare() {
  if (!level || typeof window === "undefined" || window.navigator?.userActivation?.hasBeenActive === false)
    return;
  if (!engine || engine.ctx.state === "closed") {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return;
    const ctx = new Context({ latencyHint: "interactive" });
    const master = ctx.createGain();
    master.gain.value = level;
    master.connect(ctx.destination);
    engine = {
      ctx,
      master,
      voices: new Set(),
      buffers: new Map(),
      hover: -Infinity,
      hovers: 0,
      last: -Infinity,
      reward: -Infinity,
      win: -Infinity,
      undo: -Infinity,
      variation: 0,
    };
  }
  const { ctx } = engine;
  if ((ctx.state === "suspended" || ctx.state === "interrupted") && !engine.resuming) {
    const current = engine;
    current.resuming = ctx
      .resume()
      .catch(() => {})
      .finally(() => {
        current.resuming = null;
      });
  }
  return engine;
}

// Leave synthesis off the pointer handler. Warm the most likely contact
// during idle time between press and release if the browser has a free slot.
export function primeSound() {
  try {
    const audio = prepare();
    const body = skins[theme].body;
    if (!audio || audio.warming || audio.buffers.has(body) || !window.requestIdleCallback) return;
    audio.warming = true;
    window.requestIdleCallback((deadline) => {
      audio.warming = false;
      if (!level || audio !== engine || skins[theme].body !== body || audio.buffers.has(body)) return;
      try {
        if (deadline.timeRemaining() >= 8) audio.buffers.set(body, render(audio.ctx, body));
      } catch {
        /* Playback can still retry on demand. */
      }
    });
  } catch {
    /* Optional Web Audio support. */
  }
}

function strike(skinKey, surface, onset, pitch, strength, now, variation) {
  const { ctx, master, buffers, voices } = engine;
  const skin = skins[skinKey];
  const scale = lengths[surface];
  const material = surface === "body" ? skin.body : surface;
  const id = scale ? skinKey + ":" + surface : material;
  if (!buffers.has(id)) buffers.set(id, render(ctx, scale ? skin : material, scale));
  const source = ctx.createBufferSource();
  const gain = ctx.createGain();
  const start = now + onset / 1000;
  const rate = scale ? 2 ** (skin.notes[pitch] / 12) : skin.size * pitch * variation;
  source.buffer = buffers.get(id);
  if (scale && skin.bend) {
    for (const [ms, ratio] of skin.bend) {
      if (!ms) source.playbackRate.setValueAtTime(rate * ratio, start);
      else source.playbackRate.exponentialRampToValueAtTime(rate * ratio, start + (ms * scale) / 1000);
    }
  } else if (material === "drop") {
    source.playbackRate.setValueAtTime(rate * 0.78, start);
    source.playbackRate.exponentialRampToValueAtTime(rate, start + 0.018);
  } else source.playbackRate.value = rate;
  gain.gain.value = strength;
  source.connect(gain);
  // A narrow spread for the chord. Contacts stay close and centred.
  const pan = surface === "tone" && ctx.createStereoPanner?.();
  if (pan) {
    pan.pan.value = [-0.08, 0.21, -0.21, 0.08][pitch];
    gain.connect(pan);
    pan.connect(master);
  } else gain.connect(master);
  const voice = { source, gain, pan: pan || null, start, end: start + source.buffer.duration / rate + 0.03 };
  source.onended = () => retire(voice, true);
  source.start(start);
  voices.add(voice);
}

export function soundCount() {
  return calls;
}

// themeKey auditions an instrument once, without changing the active skin.
export function sound(action = "tap", themeKey) {
  calls++;
  const key = Object.hasOwn(aliases, action) ? aliases[action] : action;
  const completed = key === "done" || key === "win";
  if (!completed && !Object.hasOwn(cues, key)) return;
  const hover = key === "hover";
  // Pointer motion must never create or resume an audio context.
  if (hover && engine?.ctx.state !== "running") return;
  try {
    const audio = prepare();
    if (!audio) return;
    const { ctx, voices } = audio;
    const now = ctx.currentTime;
    const reward = completed || key === "add" || key === "save";
    if (hover && (now - audio.hover < 0.24 || now - audio.last < 0.14 || now - audio.reward < 0.5)) return;
    if (reward && now - audio.reward < 0.145 && key !== "win") return;
    if (key === "win" && now - audio.win < 0.27) return;
    if (!reward && key !== "undo" && (now - audio.last < 0.055 || now - audio.reward < 0.14)) return;
    if (key === "undo" && now - audio.undo < 0.085) return;
    for (const voice of voices) {
      if (voice.end <= now) retire(voice, true);
      else if (key === "undo" && voice.start > now) retire(voice);
    }
    if (hover) audio.hover = now;
    else audio.last = now;
    if (reward) audio.reward = now;
    if (key === "win" || key === "undo") audio[key] = now;
    const skinKey = Object.hasOwn(skins, themeKey) ? themeKey : theme;
    const layers = completed ? completion(skins[skinKey], key === "win") : cues[key];
    // Change the contact slightly between presses and let repeated taps
    // explore the chord. Hovers never advance or interrupt a tap sequence.
    const step = (hover ? audio.hovers++ : audio.variation++) % 4;
    const variation = [1, 0.977, 1.016, 0.989][step];
    for (const [surface, offset, pitch, gain] of layers) {
      if (voices.size >= maxVoices) break;
      let note = pitch;
      if (hover) note = [1, 0, 2, 0][step];
      if (key === "tap" && surface === "pluck") note = [0, 1, 0, 2][step];
      strike(skinKey, surface, offset, note, gain, now, variation);
    }
  } catch {
    // Input and saving must remain responsive even when the OS denies audio.
  }
}
