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
  glass: {
    attack: 5,
    grit: 0.74,
    cutoff: 1720,
    decay: 17,
    modes: [
      [261, 0.57, 41],
      [397, 0.59, 34],
      [709, 0.21, 19],
      [1042, 0.14, 11],
    ],
  },
  paper: { attack: 11, grit: 1, cutoff: 2580, decay: 28, modes: [] },
};

// The same gestures feel different on each surface. Body, release, size, timing.
const skins = {
  cozy: ["wood", "ceramic", 0.94, 1.04],
  cutie: ["bead", "drop", 1.06, 0.85],
  dark: ["key", "felt", 0.91, 0.79],
  koi: ["drop", "bead", 0.98, 1.13],
  lunar: ["key", "glass", 1.12, 0.93],
  cosmic: ["felt", "glass", 0.88, 1.22],
  light: ["felt", "ceramic", 1.05, 1.15],
  nature: ["wood", "paper", 1.15, 1.09],
};

// [surface, onset in ms, playback rate, gain]. Keep the initial touch
// immediate. Stagger the much softer release like the return of a key.
const cues = {
  tap: [
    ["body", 0, 1, 0.17],
    ["felt", 27, 1.16, 0.045],
  ],
  select: [
    ["key", 0, 1.09, 0.1],
    ["body", 13, 1.17, 0.087],
  ],
  tab: [
    ["body", 0, 0.98, 0.13],
    ["paper", 6, 1.24, 0.09],
  ],
  open: [
    ["body", 0, 0.91, 0.135],
    ["paper", 4, 0.93, 0.12],
    ["release", 52, 1, 0.055],
  ],
  back: [
    ["paper", 0, 1.16, 0.103],
    ["felt", 23, 0.89, 0.12],
  ],
  lift: [
    ["paper", 0, 1.1, 0.11],
    ["release", 17, 1.13, 0.085],
  ],
  drop: [
    ["wood", 0, 0.88, 0.166],
    ["body", 11, 0.95, 0.089],
    ["paper", 23, 1.08, 0.062],
  ],
  pin: [
    ["key", 0, 1.12, 0.15],
    ["release", 38, 1.04, 0.108],
  ],
  undo: [
    ["release", 0, 0.99, 0.111],
    ["paper", 8, 0.94, 0.09],
    ["body", 55, 0.85, 0.106],
  ],
  remove: [
    ["paper", 0, 0.76, 0.12],
    ["felt", 57, 0.8, 0.105],
  ],
  send: [
    ["body", 0, 1.15, 0.122],
    ["paper", 10, 1.32, 0.107],
  ],
  // Page turn and a padded stamp. Saving settles lower than adding.
  add: [
    ["body", 0, 1, 0.151],
    ["paper", 7, 0.84, 0.109],
    ["release", 79, 1.1, 0.132],
  ],
  save: [
    ["paper", 0, 1.09, 0.132],
    ["body", 28, 0.84, 0.209],
    ["felt", 48, 0.98, 0.085],
    ["release", 82, 0.94, 0.095],
  ],
  // A latch closing, a softer second contact, then a little resonance.
  done: [
    ["body", 0, 0.94, 0.217],
    ["felt", 12, 1, 0.098],
    ["release", 61, 1.07, 0.168],
    ["ceramic", 76, 0.97, 0.081],
  ],
  win: [
    ["body", 0, 0.93, 0.219],
    ["paper", 5, 0.78, 0.108],
    ["release", 64, 1, 0.173],
    ["ceramic", 93, 1.05, 0.1],
    ["glass", 165, 1.1, 0.133],
  ],
  theme: [
    ["body", 0, 1, 0.164],
    ["release", 70, 1, 0.16],
  ],
};
const aliases = { close: "back", toggle: "select", delete: "remove" };
const sampleRate = 24000;
const maxVoices = 12;
let engine,
  calls = 0,
  theme = "cozy",
  level = 0.55;

// Render each material once, on demand. Playback then needs one buffer
// source and one gain per layer, with no timers or running oscillators.
function render(ctx, material) {
  const { attack, grit, cutoff, decay, modes } = materials[material];
  const perMs = sampleRate / 1000;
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
    const x = Math.min(1, i / (attack * perMs), (length - i - 1) / (5 * perMs));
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
    engine.last = engine.reward = engine.win = engine.undo = -Infinity;
    engine.variation = 0;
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
    const body = skins[theme][0];
    if (!audio || audio.warming || audio.buffers.has(body) || !window.requestIdleCallback) return;
    audio.warming = true;
    window.requestIdleCallback((deadline) => {
      audio.warming = false;
      if (!level || audio !== engine || skins[theme][0] !== body || audio.buffers.has(body)) return;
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

function strike(surface, onset, speed, strength, now, variation) {
  const { ctx, master, buffers, voices } = engine;
  const [body, release, size, spacing] = skins[theme];
  const material = surface === "body" ? body : surface === "release" ? release : surface;
  if (!buffers.has(material)) buffers.set(material, render(ctx, material));
  const source = ctx.createBufferSource();
  const gain = ctx.createGain();
  const start = now + (onset * spacing) / 1000;
  const rate = size * speed * variation;
  source.buffer = buffers.get(material);
  if (material === "drop") {
    // A tiny upward curve gives the short water contact a rounded edge.
    source.playbackRate.setValueAtTime(rate * 0.78, start);
    source.playbackRate.exponentialRampToValueAtTime(rate, start + 0.018);
  } else source.playbackRate.value = rate;
  gain.gain.value = strength;
  source.connect(gain);
  gain.connect(master);
  const voice = { source, gain, start, end: start + source.buffer.duration / rate + 0.01 };
  source.onended = () => retire(voice, true);
  source.start(start);
  voices.add(voice);
}

export function soundCount() {
  return calls;
}

export function sound(action = "tap") {
  calls++;
  const key = Object.hasOwn(aliases, action) ? aliases[action] : action;
  // Only explicit gestures in the cue table can start sound.
  if (!Object.hasOwn(cues, key)) return;
  try {
    const audio = prepare();
    if (!audio) return;
    const { ctx, voices } = audio;
    const now = ctx.currentTime;
    const reward = key === "done" || key === "win" || key === "add" || key === "save";
    if (reward && now - audio.reward < 0.145 && key !== "win") return;
    if (key === "win" && now - audio.win < 0.27) return;
    if (!reward && key !== "undo" && (now - audio.last < 0.055 || now - audio.reward < 0.14)) return;
    if (key === "undo" && now - audio.undo < 0.085) return;
    for (const voice of voices) {
      if (voice.end <= now) retire(voice, true);
      else if (key === "undo" && voice.start > now) retire(voice);
    }
    audio.last = now;
    if (reward) audio.reward = now;
    if (key === "win" || key === "undo") audio[key] = now;
    // Keep repeated touches from sounding like a loop of identical samples.
    const variation = [1, 0.977, 1.016, 0.989][audio.variation++ % 4];
    for (const [surface, offset, rate, level] of cues[key]) {
      if (voices.size >= maxVoices) break;
      strike(surface, offset, rate, level, now, variation);
    }
  } catch {
    // Input and saving must remain responsive even when the OS denies audio.
  }
}
