import { contacts } from "./contacts.js";

// Each material combines a short field or interface sample with a resonant
// body. Modes are [Hz, weight, decay ms]. Release is [delay ms, rate, gain].
function key(sample, mix, attack, depth, release, modes) {
  return { sample, mix, attack, depth, release, modes };
}

// Trim balances the measured loudness of short clicks and sustained tones.
// The first two to four intervals (semitones) form the completion phrase.
// The remaining intervals give the same instrument a full range for other cues.
const skins = {
  trail: {
    // Crunch on the path, then a pair of bird calls with a short grace note.
    trim: 0.86,
    body: key(contacts.trail, 3.8, 2, 1.05, [44, 1.29, .4], [
      [253, .65, 15], [530, .35, 9], [665, .15, 7],
    ]),
    notes: [0, 7, 9, 12], times: [4, 101, 151], attack: 8,
    modes: [[329.63, 1, 51], [661, .12, 19]],
    bend: [[0, .73], [32, 1.04], [65, 1]],
  },
  tide: {
    // Two slow, rounded drops. The pitch rises as the bubble contracts.
    trim: 0.6,
    body: key(contacts.tide, 1.5, 3.8, .63, [54, 1.13, .22], [
      [392, 1, 18], [197, .31, 13],
    ]),
    notes: [0, 12, 7, 14], times: [5, 161], attack: 9,
    modes: [[246.94, 1, 72], [493, .13, 37]],
    bend: [[0, .54], [35, .92], [133, 1.15], [210, 1]],
  },
  lime: {
    // Tight switch with a low kick and three staccato bass notes.
    trim: 1.09,
    body: key(contacts.lime, 1.7, 2, 1.65, [30, 1.32, .52], [
      [144, 1, 14], [291, .52, 7], [565, .24, 5],
    ]),
    notes: [0, 12, 7, 9], times: [2, 51, 118], attack: 4,
    modes: [[130.81, .87, 40], [261, .76, 27], [392, .35, 22], [655, .12, 12]],
    bend: [[0, 1.22], [12, 1]],
  },
  haze: {
    // Brushed fabric and a slow, slightly detuned pad.
    trim: 0.86,
    body: key(contacts.haze, 2, 14, .95, [55, 1.12, .12], [
      [163, .79, 28], [327, .36, 25],
    ]),
    notes: [0, 7, 11, 14], times: [5, 6, 133, 137], attack: 39,
    modes: [[146.83, 1, 133], [148.4, .6, 110], [293.66, .55, 99], [440, .14, 63]],
  },
  peach: {
    // A plucked spring with a low, rising croak.
    trim: 1,
    body: key(contacts.peach, 1.55, 4, .62, [40, 1.48, .49], [
      [214, 1, 21], [428, .6, 10], [651, .18, 6],
    ]),
    notes: [0, 5, 9, 12], times: [4, 44, 206], attack: 6,
    modes: [[174.61, .85, 60], [349, .74, 34], [523, .4, 24]],
    bend: [[0, .72], [27, 1.15], [75, 1]],
  },
  aura: {
    // Soft glass with a floating, downward answer.
    trim: 0.9,
    body: key(contacts.aura, 2.9, 5, 1.09, [46, 1.25, .16], [
      [487, .84, 26], [243, .34, 17], [714, .11, 12],
    ]),
    notes: [12, 7, 0, 16], times: [5, 80, 196], attack: 15,
    modes: [[220, .8, 94], [440, .63, 83], [659, .09, 46]],
  },
  radish: {
    // Hollow fruit-crate knock and a syncopated marimba.
    trim: 1,
    body: key(contacts.radish, 1.2, 2.2, .98, [42, 1.14, .44], [
      [296, .96, 18], [692, .36, 6],
    ]),
    notes: [0, 7, 11, 16], times: [3, 55, 174, 209], attack: 5,
    modes: [[196, 1, 62], [585, .42, 18], [771, .12, 9]],
  },
  apple: {
    // A ratcheting scroll wheel and short, rounded retro console notes.
    trim: 1.14,
    body: key(contacts.apple, 2.8, 2, 1, [35, 1.11, .48], [
      [486, .93, 13], [241, .29, 8],
    ]),
    notes: [0, 4, 9, 14], times: [2, 62, 122, 182], attack: 3,
    modes: [[261.63, 1, 36], [784, .24, 16]],
  },
  meadow: {
    // A soft brushing step, followed by a breathy flute fifth.
    trim: 0.84,
    body: key(contacts.meadow, 5.8, 6, 1, [53, 1.18, .19], [
      [154, .78, 25], [307, .37, 16],
    ]),
    notes: [0, 7, 9, 16], times: [6, 218], attack: 24,
    modes: [[293.66, 1, 108], [587, .17, 51], [297, .2, 97]],
    bend: [[0, .93], [54, 1.02], [90, 1]],
  },
  ribbon: {
    // Paper slide and a harp-like roll.
    trim: 0.9,
    body: key(contacts.ribbon, 4, 2.4, 1.08, [39, 1.14, .18], [
      [257, .33, 16], [559, .32, 11],
    ]),
    notes: [0, 3, 7, 12], times: [6, 41, 77, 117], attack: 6,
    modes: [[233.08, 1, 92], [466, .37, 43], [697, .19, 26]],
  },
  radar: {
    // The scanner sweeps down and a second pulse answers.
    trim: 1.03,
    body: key(contacts.radar, 1.6, 2.5, 1.46, [31, 1.2, .27], [
      [178, .94, 22], [358, .55, 14],
    ]),
    notes: [7, 0, 12, 15], times: [4, 144, 152], attack: 8,
    modes: [[155.56, .88, 85], [311, .47, 36], [466, .3, 40]],
    bend: [[0, 1.43], [42, 1], [107, .96]],
  },
  flight: {
    // A rising glide and two spaced chords.
    trim: 0.65,
    body: key(contacts.flight, 2.6, 3.8, .71, [37, 1.14, .21], [
      [298, 1, 25], [593, .31, 21],
    ]),
    notes: [0, 5, 12, 16], times: [5, 21, 188, 197], attack: 13,
    modes: [[196, 1, 94], [393, .41, 60], [589, .18, 28]],
    bend: [[0, .81], [52, 1]],
  },
  cozy: {
    // A cup landing on its saucer, then a close electric piano chord.
    trim: 0.91,
    body: key(contacts.cozy, 1.71, 3.6, .99, [45, 1.16, .22], [
      [211, .53, 13], [559, .71, 23], [780, .23, 11],
    ]),
    notes: [0, 7, 14, 16], times: [3, 11, 24, 48], attack: 14,
    modes: [[146.83, 1, 119], [293.7, .57, 91], [295.5, .37, 57], [440.5, .14, 39]],
  },
  cutie: {
    // A candy pop and a skip up, down, then up an octave.
    trim: 0.77,
    body: key(contacts.cutie, 1.2, 2.9, .68, [36, 1.18, .5], [
      [519, .93, 15], [256, .56, 9],
    ]),
    notes: [0, 7, 4, 12], times: [4, 36, 130, 183], attack: 5,
    modes: [[277.18, 1, 47], [554, .14, 21]],
    bend: [[0, .68], [19, 1.12], [46, 1]],
  },
  nature: {
    // Deep wooden knocks and a spare, resonant thumb piano.
    trim: 0.99,
    body: key(contacts.nature, 4.3, 2.1, 1.04, [49, 1.24, .48], [
      [154, 1, 17], [462, .66, 10], [717, .22, 6],
    ]),
    notes: [0, 7, 4, 14], times: [4, 92, 238], attack: 4,
    modes: [[164.81, 1, 103], [490, .36, 44], [656, .17, 24]],
  },
  light: {
    // Chapel bell under a slowly opening organ chord.
    trim: 0.65,
    body: key(contacts.light, 2.85, 6, 1, [52, 1.09, .1], [
      [310, .89, 28], [469, .41, 22], [654, .19, 12],
    ]),
    notes: [0, 5, 7, 12], times: [6, 9, 31, 201], attack: 29,
    modes: [[174.61, .94, 137], [349, .68, 108], [523.8, .25, 68]],
  },
};

// [surface, offset in ms, relative rate or chord note index, gain].
// A downstroke and return are independent, so the switch can stay down
// while dragging and come back up on release.
function press(rate, gain, delay = 0) {
  return [["body", 0, rate, gain], ["return", delay, rate, gain]];
}

const cues = {
  hover: [["hover", 0, 1, .031]],
  tap: press(1, .218),
  select: press(1.08, .202, -5),
  tab: [...press(.97, .187, 6), ["pluck", 15, 1, .064]],
  open: [...press(.91, .2, 10), ["pluck", 12, 0, .077], ["pluck", 73, 1, .058]],
  back: [...press(.92, .19), ["pluck", 8, 1, .065], ["pluck", 61, 0, .069]],
  lift: [["body", 0, 1.08, .16], ["pluck", 11, 1, .046]],
  drop: [...press(.84, .234, 12), ["pluck", 6, 0, .089]],
  pin: [...press(1.11, .212, -7), ["pluck", 37, 2, .078]],
  undo: [...press(.95, .193), ["pluck", 6, 2, .087], ["pluck", 48, 1, .071], ["pluck", 94, 0, .067]],
  remove: [...press(.85, .199, 8), ["pluck", 51, 0, .073]],
  send: [...press(1.05, .189, -3), ["pluck", 39, 2, .081]],
  add: [...press(1.04, .212), ["tone", 16, 0, .086], ["tone", 83, 2, .074]],
  save: [...press(.91, .223, 4), ["tone", 26, 0, .091], ["tone", 66, 1, .071]],
  theme: [...press(.98, .198), ["tone", 9, 0, .107], ["tone", 85, 2, .089]],
};

function completion(skin, win) {
  const layers = press(.95, .221);
  const gains = [.123, .102, .086, .075];
  skin.times.forEach((ms, i) => layers.push(["tone", ms, i, gains[i]]));
  if (win) {
    const end = skin.times.at(-1);
    layers.push(["tone", end + 103, 1, .066], ["tone", end + 156, 3, .064]);
  }
  return layers;
}

const aliases = { close: "back", toggle: "select", delete: "remove" };
// Web Audio interpolates the cached 16 kHz buffers at the device output rate.
const sampleRate = 16000;
const maxVoices = 20;
const lengths = { body: 1, return: .68, hover: .6, pluck: .37, tone: 1 };

let engine,
  calls = 0,
  theme = "cozy",
  level = 0.55;

// Reconstruct the short 4 kHz contact at 16 kHz. Four moving averages give
// cubic B-spline interpolation, keeping the new upper octaves quiet.
function addContact(data, profile, surface) {
  const bytes = atob(profile.sample);
  const gain = profile.mix * (surface === "body" ? 1 : surface === "return" ? .48 : .29);
  for (let i = 0; i < bytes.length && i * 4 < data.length; i++) {
    const value = bytes.charCodeAt(i);
    data[i * 4] = (value < 128 ? value : value - 256) * gain / 32;
  }
  for (let pass = 0; pass < 4; pass++) {
    for (let i = data.length - 1; i >= 3; i--)
      data[i] = (data[i] + data[i - 1] + data[i - 2] + data[i - 3]) * .25;
  }
  // The return and hover have less room for the recorded tail.
  for (let i = Math.floor(data.length / 2); i < data.length; i++) {
    const t = 2 * (1 - i / data.length);
    data[i] *= t * t;
  }
}

function render(ctx, profile, surface = "body") {
  const { attack, modes } = profile;
  const perMs = (sampleRate / 1000) * lengths[surface];
  const attackSamples = Math.max(attack * perMs, sampleRate * (surface === "hover" ? .0038 : .0019));
  const fadeSamples = sampleRate * .006;
  // Sustained notes are near -39 dB after 4.5 decay times. Fade the
  // remaining tail smoothly to zero and keep the full contact envelope.
  const decayTimes = surface === "pluck" || surface === "tone" ? 4.5 : 5.5;
  const length = Math.ceil(Math.max(...modes.map(([, , d]) => d)) * perMs * decayTimes);
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  if (profile.sample) addContact(data, profile, surface);
  for (const [hz, weight, ms] of modes) {
    // On the upstroke the lighter keycap dominates. Hover emphasizes the
    // lowest modes only, leaving room for a subsequent press.
    const amount = weight * (surface === "return" ? hz / 460 : surface === "hover" ? 200 / hz : 1);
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

// Release only the already audible layers. Future notes should never play.
function stopPreview(voice, now) {
  const gain = voice.gain.gain;
  if (voice.start >= now || voice.end <= now || !gain.linearRampToValueAtTime) {
    retire(voice);
    return;
  }
  if (voice.fading) return;
  voice.fading = true;
  gain.setValueAtTime(gain.value, now);
  gain.linearRampToValueAtTime(0, now + .009);
  voice.source.stop(now + .01);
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
    engine.previewing = false;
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
  const pitched = surface === "tone" || surface === "pluck";
  const profile = pitched ? skin : skin.body;
  const id = surface === "body" ? skin.body : skinKey + ":" + surface;
  if (!buffers.has(id)) buffers.set(id, render(ctx, profile, surface));
  const source = ctx.createBufferSource();
  const gain = ctx.createGain();
  const rebound = surface === "return";
  const [delay, up, amount] = skin.body.release;
  const start = now + (onset + (rebound ? delay : 0)) / 1000;
  const rate = pitched ? 2 ** (skin.notes[pitch] / 12) : pitch * variation * (rebound ? up : 1);
  source.buffer = buffers.get(id);
  if (pitched && skin.bend) {
    for (const [ms, ratio] of skin.bend) {
      if (!ms) source.playbackRate.setValueAtTime(rate * ratio, start);
      else source.playbackRate.exponentialRampToValueAtTime(rate * ratio, start + (ms * lengths[surface]) / 1000);
    }
  } else if (surface === "body") {
    // A short pitch glide follows the compression of the switch.
    source.playbackRate.setValueAtTime(rate * skin.body.depth, start);
    source.playbackRate.exponentialRampToValueAtTime(rate, start + .013);
  } else source.playbackRate.value = rate;
  gain.gain.value = strength * skin.trim * (rebound ? amount : 1);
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
    const audition = !hover && Object.hasOwn(skins, themeKey);
    // Compare even very quick successive previews in isolation. Don't let a
    // preview swallow the next real press or advance the active key variation.
    if (audition || (!hover && audio.previewing)) {
      for (const voice of voices) stopPreview(voice, now);
      audio.previewing = audition;
      audio.last = audio.reward = -Infinity;
    }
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
    // Alternate nearby key sizes, without playing a tune when typing.
    const step = audition ? 0 : (hover ? audio.hovers++ : audio.variation++) % 4;
    const variation = [1, .971, 1, 1.023][step];
    for (const [surface, offset, pitch, gain] of layers) {
      if (voices.size >= maxVoices) break;
      strike(skinKey, surface, offset, pitch, gain, now, variation);
    }
  } catch {
    // Input and saving must remain responsive even when the OS denies audio.
  }
}
