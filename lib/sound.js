// Each instrument is an additive voice. A partial is [waveform, frequency
// ratio, relative level, relative duration, optional delay in seconds].
const banks = {
  cozy: {
    // Rounded marimba body, a soft wooden knock and a paper brush.
    root: 220,
    beat: 0.11,
    tail: 0.42,
    attack: 0.014,
    cutoff: 980,
    motif: [0, 4, 7, 12],
    partials: [
      ["sine", 1, 0.98, 1],
      ["sine", 2.69, 0.22, 0.39],
      ["air", 2.1, 0.7, 0.65, 0.009],
    ],
  },
  cutie: {
    // A fingertip pop, followed by a smaller, higher rounded bead.
    root: 329.63,
    beat: 0.084,
    tail: 0.27,
    attack: 0.012,
    cutoff: 1050,
    motif: [0, 4, 9, 7],
    partials: [
      ["sine", 1, 0.84, 1],
      ["sine", 1.62, 0.17, 0.61, 0.025],
    ],
  },
  dark: {
    // A muted, padded button and a soft swish as it springs back.
    root: 196,
    beat: 0.078,
    tail: 0.26,
    attack: 0.013,
    cutoff: 850,
    motif: [0, 7, 10, 7],
    partials: [
      ["sine", 1, 0.88, 1],
      ["sine", 2.03, 0.27, 0.74],
      ["air", 2.2, 0.58, 0.77, 0.012],
    ],
  },
  koi: {
    root: 277.18,
    beat: 0.128,
    tail: 0.47,
    attack: 0.018,
    cutoff: 920,
    motif: [0, 5, 7, 12],
    partials: [
      ["sine", 1, 0.85, 0.78],
      ["sine", 1.51, 0.26, 0.72, 0.072],
    ],
  },
  lunar: {
    // Paired felted plucks retain the short rhythm without hard edges.
    root: 246.94,
    beat: 0.072,
    tail: 0.24,
    attack: 0.016,
    cutoff: 910,
    motif: [0, 3, 7, 10, 7],
    partials: [
      ["sine", 1, 0.83, 1],
      ["sine", 1.99, 0.2, 0.63, 0.009],
    ],
  },
  cosmic: {
    // A low, slowly swelling interval, like a pair of felted glass bowls.
    root: 233.08,
    beat: 0.135,
    tail: 0.62,
    attack: 0.024,
    cutoff: 990,
    motif: [0, 7, 9, 14],
    partials: [
      ["sine", 1, 0.77, 1],
      ["sine", 1.503, 0.24, 0.88, 0.025],
      ["sine", 2, 0.12, 0.51, 0.045],
    ],
  },
  light: {
    // Restrained airy chimes. The upper partial fades first.
    root: 246.94,
    beat: 0.15,
    tail: 0.75,
    attack: 0.026,
    cutoff: 1120,
    motif: [0, 7, 12, 9],
    partials: [
      ["sine", 1, 0.75, 1],
      ["sine", 2.012, 0.2, 0.74],
      ["sine", 2.48, 0.11, 0.42],
    ],
  },
  nature: {
    root: 293.66,
    beat: 0.134,
    tail: 0.51,
    attack: 0.035,
    cutoff: 880,
    motif: [0, 2, 7, 9, 12],
    partials: [
      ["sine", 1, 0.78, 1],
      ["sine", 1.008, 0.23, 0.94],
      ["air", 1.68, 0.91, 0.92],
    ],
  },
};

// Semitone steps, beat spacing, maximum note length and loudness. Short
// interactions stay quiet and leave the longer phrases to completions.
const cues = {
  hover: [[-2], 0, 0.11, 0.105],
  tap: [[-3], 0, 0.14, 0.58],
  open: [[0, 7], 0.86, 0.21, 0.67],
  back: [[5, 0], 0.78, 0.16, 0.55],
  lift: [[2, 5], 0.54, 0.16, 0.62],
  drop: [[0, -7], 0.48, 0.19, 0.73],
  pin: [[7, 12], 0.48, 0.18, 0.73],
  select: [[0, 4], 0.46, 0.12, 0.58],
  add: [[0, 4, 12], 0.78, 0.28, 0.8],
  undo: [[7, 2, -5], 0.74, 0.23, 0.64],
  error: [[-2, -3], 1.3, 0.25, 0.64],
  remove: [[0, -5, -12], 0.6, 0.2, 0.55],
};
const aliases = {
  close: "back",
  tab: "select",
  toggle: "select",
  save: "add",
  send: "open",
  delete: "remove",
};
const maxVoices = 24;
let engine,
  calls = 0,
  theme = "cozy",
  level = 0.55;

function createEngine(Context) {
  const ctx = new Context();
  const master = ctx.createGain();
  const input = ctx.createBiquadFilter();
  input.type = "lowpass";
  input.Q.value = -2;
  input.frequency.value = banks[theme].cutoff;
  master.gain.value = level;
  const soften = ctx.createBiquadFilter();
  soften.type = "lowpass";
  soften.frequency.value = 1260;
  soften.Q.value = -2;
  input.connect(soften);
  soften.connect(master);
  master.connect(ctx.destination);
  return {
    ctx,
    master,
    input,
    voices: new Set(),
    last: -Infinity,
    click: -Infinity,
    reward: -Infinity,
    air: null,
  };
}

function retire(voice, ended = false) {
  if (!engine.voices.delete(voice)) return;
  voice.source.onended = null;
  if (!ended) voice.source.stop();
  voice.source.disconnect();
  voice.env.disconnect();
  voice.filter?.disconnect();
}

export function tune(key, volume) {
  const next = Object.hasOwn(banks, key) ? key : "cozy";
  const changed = theme !== next;
  theme = next;
  level = Number.isFinite(volume) ? Math.min(1, Math.max(0, volume)) : 0;
  if (!engine) return;
  // Muting disconnects even notes scheduled for later in a win fanfare.
  engine.master.gain.value = level;
  engine.input.frequency.value = banks[theme].cutoff;
  if (!level || changed) {
    for (const voice of engine.voices) retire(voice);
    engine.last = engine.click = engine.reward = -Infinity;
  }
}

function pitch(param, hz, start, length) {
  const glide = Math.min(0.065, length * 0.56);
  const end = start + glide;
  if (theme === "koi") {
    param.setValueAtTime(hz * 0.81, start);
    param.exponentialRampToValueAtTime(hz * 1.04, end);
    param.exponentialRampToValueAtTime(hz, start + length);
  } else if (theme === "cutie") {
    param.setValueAtTime(hz * 0.93, start);
    param.exponentialRampToValueAtTime(hz * 1.09, start + glide * 0.54);
    param.exponentialRampToValueAtTime(hz, end);
  } else {
    const bend = { dark: 1.12, nature: 0.978, cozy: 1.034, light: 1, lunar: 1.022, cosmic: 0.991 }[theme];
    param.setValueAtTime(hz * bend, start);
    if (bend !== 1) param.exponentialRampToValueAtTime(hz, end);
  }
}

function play(bank, [wave, ratio, gain, decay, delay = 0], frequency, when, duration, strength) {
  const { ctx, voices, input } = engine;
  const start = when + Math.min(delay, duration * 0.23);
  const length = Math.max(0.065, duration * decay);
  const hz = Math.min(1190, frequency * ratio);
  const env = ctx.createGain();
  let source, filter;
  if (wave === "air") {
    if (!engine.air) {
      engine.air = ctx.createBuffer(1, 2048, ctx.sampleRate);
      const samples = engine.air.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    }
    source = ctx.createBufferSource();
    source.buffer = engine.air;
    source.loop = true;
    filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = hz;
    filter.Q.value = 2;
    source.connect(filter);
    filter.connect(env);
  } else {
    source = ctx.createOscillator();
    source.type = wave;
    pitch(source.frequency, hz, start, length);
    source.connect(env);
  }
  // Round the transient, then let the body linger under a soft release.
  const peak = 0.057 * gain * strength;
  const attack = Math.min(bank.attack, length * 0.25);
  env.gain.setValueAtTime(0, start);
  env.gain.linearRampToValueAtTime(peak * 0.14, start + attack * 0.25);
  env.gain.linearRampToValueAtTime(peak * 0.86, start + attack * 0.75);
  env.gain.linearRampToValueAtTime(peak, start + attack);
  env.gain.exponentialRampToValueAtTime(peak * 0.27, start + length * 0.44);
  env.gain.exponentialRampToValueAtTime(0.00001, start + length - 0.004);
  env.gain.linearRampToValueAtTime(0, start + length);
  env.connect(input);
  const voice = { source, env, filter, end: start + length + 0.003 };
  voices.add(voice);
  source.onended = () => retire(voice, true);
  source.start(start);
  source.stop(voice.end);
}

export function soundCount() {
  return calls;
}

export function sound(action = "tap") {
  calls++;
  if (!level || typeof window === "undefined") return;
  const hover = action === "hover";
  if (hover && engine?.ctx.state !== "running") return;
  if (window.navigator?.userActivation?.hasBeenActive === false) return;
  try {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return;
    engine ??= createEngine(Context);
    const { ctx } = engine;
    if (ctx.state === "suspended" || ctx.state === "interrupted") void ctx.resume().catch(() => {});
    const now = ctx.currentTime;
    const bank = banks[theme];
    const key = Object.hasOwn(aliases, action) ? aliases[action] : action;
    // A pointer crossing a control must not swallow the click that follows.
    // Give a completion phrase room to finish when several tasks are checked.
    const reward = key === "done" || key === "win";
    if (hover && now - engine.last < 0.28) return;
    if (reward && now - engine.reward < 0.42) return;
    if (!hover && !reward && now - engine.click < 0.095) return;
    if (!reward && key !== "undo" && now - engine.reward < 0.31) return;
    engine.last = now;
    if (!hover) engine.click = now;
    if (reward) engine.reward = now;

    let cue = Object.hasOwn(cues, key) ? cues[key] : cues.tap;
    if (key === "done") cue = [bank.motif, 1, bank.tail, 0.78];
    if (key === "win") cue = [[...bank.motif, 7, 12], 1.04, bank.tail, 0.84];
    if (key === "theme") cue = [bank.motif.slice(0, 3), 0.95, bank.tail, 0.76];
    const [steps, speed, length, gain] = cue;
    // Shorten a new phrase under load instead of cutting a sounding note.
    for (const voice of engine.voices) if (voice.end <= now) retire(voice, true);
    const slots = Math.floor((maxVoices - engine.voices.size) / bank.partials.length);
    steps.slice(0, slots).forEach((step, index) => {
      const hz = bank.root * 2 ** (step / 12);
      const start = now + index * bank.beat * speed;
      for (const partial of bank.partials) play(bank, partial, hz, start, Math.min(bank.tail, length), gain);
    });
  } catch {
    // Playback is optional on browsers with limited Web Audio support.
  }
}
