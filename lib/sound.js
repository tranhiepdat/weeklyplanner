// Each switch has a low case resonance, a keycap and a few muted overtones.
// Modes are [Hz, amplitude, decay in ms]. The release has less mass, a
// shorter decay and a higher pitch. Both contacts are deterministic.
function key(attack, depth, release, modes) {
  return { attack, depth, release, modes };
}

// Only rewards and deliberate transitions play notes. Keep their partials
// in the low middle register, so they also survive small phone speakers.
const skins = {
  trail: {
    // A hollow seed pod underfoot, followed by a pair of rising whistles.
    body: key(3.2, 1.14, [44, 1.21, .43], [
      [171, .94, 19], [284, .78, 14], [495, .52, 10], [711, .21, 6],
    ]),
    notes: [0, 4, 7, 14], times: [5, 38, 110, 151], attack: 11,
    modes: [[196, 1, 67], [391.4, .28, 38], [587, .16, 21]],
    bend: [[0, .92], [23, 1.012], [47, 1]],
  },
  tide: {
    // Two rounded contacts and a slow ripple up to a suspended ninth.
    body: key(4.2, .78, [48, 1.17, .37], [
      [184, 1, 23], [327, .69, 16], [456, .34, 10], [649, .12, 6],
    ]),
    notes: [0, 7, 12, 14], times: [6, 46, 98, 164], attack: 15,
    modes: [[164.81, 1, 97], [329, .31, 58], [491, .11, 33]],
    bend: [[0, .89], [39, 1.024], [91, 1]],
  },
  lime: {
    // A compact, damped pad. Three quick steps resolve down to a sixth.
    body: key(2.3, 1.2, [30, 1.27, .49], [
      [203, .9, 14], [389, .81, 11], [604, .41, 8], [765, .19, 5],
    ]),
    notes: [0, 7, 12, 9], times: [3, 28, 55, 111], attack: 7,
    modes: [[220, 1, 58], [440, .41, 27], [658, .13, 16]],
  },
  haze: {
    // A felt stop and a mellow, slightly detuned major ninth.
    body: key(4.6, 1.06, [55, 1.13, .33], [
      [158, 1, 24], [253, .68, 17], [368, .33, 12], [557, .1, 7],
    ]),
    notes: [0, 7, 11, 14], times: [6, 49, 109, 183], attack: 22,
    modes: [[146.83, 1, 108], [293.66, .38, 72], [291.7, .19, 58], [440, .09, 33]],
  },
  peach: {
    // A springy low pop and a short upward scoop like a little frog.
    body: key(3.5, .76, [40, 1.31, .44], [
      [176, .98, 20], [302, .84, 15], [533, .37, 11], [671, .19, 7],
    ]),
    notes: [0, 5, 9, 12], times: [4, 31, 89, 128], attack: 8,
    modes: [[185, 1, 73], [371.2, .43, 42], [554, .14, 25]],
    bend: [[0, .79], [27, 1.028], [64, 1]],
  },
  aura: {
    // Soft silicone keys and a gently falling pair of open fourths.
    body: key(3.7, .93, [46, 1.16, .38], [
      [211, .92, 18], [353, .74, 16], [515, .4, 10], [693, .16, 6],
    ]),
    notes: [0, 5, 14, 17], times: [5, 41, 91, 158], attack: 14,
    modes: [[155.56, 1, 88], [312.5, .25, 66], [466.68, .18, 27]],
    bend: [[0, 1.065], [35, 1.006], [79, 1]],
  },
  radish: {
    // Round felt mallet against the wooden rim of a fruit basket.
    body: key(3.1, 1.09, [42, 1.2, .43], [
      [181, .92, 22], [308, .7, 17], [432, .44, 10], [682, .17, 7],
    ]),
    notes: [0, 7, 11, 16], times: [5, 30, 67, 153], attack: 8,
    modes: [[174.61, 1, 79], [348.9, .35, 40], [519, .18, 18]],
  },
  apple: {
    // Short membrane key followed by a gently falling FM tone.
    body: key(2.2, .97, [35, 1.23, .46], [
      [196, .96, 17], [399, .75, 11], [529, .36, 8], [658, .13, 6],
    ]),
    notes: [0, 4, 9, 14], times: [4, 36, 78, 148], attack: 9,
    modes: [[220, 1, 70], [435.6, .26, 32], [666, .12, 21]],
    bend: [[0, 1.01], [16, 1], [83, .92]],
  },
  meadow: {
    body: key(3.8, 1.21, [53, 1.18, .39], [
      [139, .98, 25], [241, .75, 20], [420, .57, 11], [566, .23, 8],
    ]),
    notes: [0, 5, 9, 16], times: [6, 51, 94, 170], attack: 17,
    modes: [[155.56, 1, 99], [310.1, .33, 58], [467, .07, 37]],
  },
  ribbon: {
    body: key(3, .85, [39, 1.26, .48], [
      [227, .94, 15], [391, .66, 10], [582, .39, 8], [763, .14, 5],
    ]),
    notes: [0, 3, 7, 12], times: [6, 37, 83, 138], attack: 10,
    modes: [[233.08, 1, 64], [467, .23, 32]],
    bend: [[0, .82], [31, 1.01], [59, 1]],
  },
  radar: {
    body: key(2.4, 1.24, [31, 1.19, .41], [
      [152, .89, 21], [266, .77, 13], [318, .53, 11], [585, .18, 6],
    ]),
    notes: [0, 3, 10, 17], times: [5, 44, 86, 135], attack: 7,
    modes: [[146.83, .98, 76], [292.4, .41, 29], [442, .17, 20]],
    bend: [[0, .93], [18, 1.02], [81, 1]],
  },
  flight: {
    body: key(2.6, .93, [37, 1.22, .42], [
      [207, .98, 18], [345, .8, 13], [489, .42, 9], [728, .19, 6],
    ]),
    notes: [0, 5, 12, 16], times: [4, 32, 72, 123], attack: 8,
    modes: [[196, .91, 72], [393, .27, 48], [588, .14, 23]],
    bend: [[0, .94], [42, 1]],
  },
  azure: {
    // Soft digital marimba, rising like a boarding call.
    body: key(2.8, .89, [38, 1.24, .41], [
      [214, .96, 18], [362, .67, 14], [492, .38, 10], [744, .16, 5],
    ]),
    notes: [0, 7, 12, 16], times: [4, 33, 84, 134], attack: 10,
    modes: [[207.65, 1, 87], [415.3, .26, 55], [624, .13, 35]],
    bend: [[0, .9], [35, 1]],
  },
  signal: {
    // A muted sequencer pad followed by a suspended electronic chord.
    body: key(3.1, 1.21, [43, 1.18, .44], [
      [146, .92, 22], [277, .76, 14], [350, .62, 11], [684, .3, 6],
    ]),
    notes: [0, 5, 10, 14], times: [3, 39, 82, 152], attack: 12,
    modes: [[155.56, 1, 104], [311.12, .32, 87], [466.68, .25, 52], [621, .09, 31]],
    bend: [[0, 1.11], [27, .99], [60, 1]],
  },
  cozy: {
    // Café: a deep, cushioned key and a close electric-piano chord.
    body: key(2.8, 1.19, [45, 1.19, .39], [
      [167, .93, 19], [294, .83, 13], [407, .55, 10], [607, .33, 6], [756, .17, 4],
    ]),
    notes: [0, 7, 14, 16], times: [6, 19, 45, 113], attack: 10,
    modes: [[146.83, 1, 100], [293.7, .50, 77], [295.5, .22, 54], [440.5, .12, 39]],
  },
  cutie: {
    // Soft, springy candy keycaps, followed by a rising bubble.
    body: key(3.2, .82, [36, 1.23, .43], [
      [234, 1, 16], [385, .73, 11], [556, .43, 8], [768, .21, 5],
    ]),
    notes: [0, 4, 7, 12], times: [4, 43, 64, 134], attack: 6,
    modes: [[246.94, 1, 66], [493.88, .16, 30]],
    bend: [[0, .83], [21, 1.018], [40, 1]],
  },
  nature: {
    // A hollow walnut switch and a short, warm wooden mallet.
    body: key(2.1, 1.15, [49, 1.16, .46], [
      [153, .77, 17], [267, .88, 16], [468, .65, 12], [705, .37, 8], [838, .14, 5],
    ]),
    notes: [0, 7, 4, 14], times: [5, 48, 74, 151], attack: 5,
    modes: [[164.81, .92, 83], [329.62, .33, 32], [492, .36, 20]],
  },
  light: {
    // Sacred: soft felt and a quiet, sustained organ stop.
    body: key(4.3, 1.09, [52, 1.12, .34], [
      [207, .93, 20], [337, .58, 14], [523, .28, 8], [692, .19, 6],
    ]),
    notes: [0, 5, 7, 12], times: [6, 20, 42, 105], attack: 21,
    modes: [[174.61, .94, 119], [349.22, .43, 94], [523.8, .15, 64]],
  },
  cosmic: {
    // Hội An: rounded bamboo and a lightly bent pentatonic pluck.
    body: key(2.7, 1.13, [41, 1.28, .47], [
      [190, .81, 15], [319, .78, 15], [521, .58, 12], [754, .35, 6],
    ]),
    notes: [0, 7, 9, 12], times: [6, 35, 93, 172], attack: 9,
    modes: [[196, 1, 88], [392, .41, 49], [588, .22, 24]],
    bend: [[0, .968], [32, 1.01], [65, 1]],
  },
  dark: {
    // Ocean Glass: a muted digital droplet and a floating ninth.
    body: key(3.6, .72, [50, 1.29, .35], [
      [206, .96, 19], [376, .71, 13], [543, .32, 9], [696, .09, 6],
    ]),
    notes: [0, 12, 7, 14], times: [3, 46, 79, 155], attack: 12,
    modes: [[185, 1, 106], [370, .21, 87], [555, .15, 32]],
    bend: [[0, .81], [34, 1.02], [74, 1]],
  },
  koi: {
    // Alpine Express: two distinct clockwork stops with a gentle rail rhythm.
    body: key(1.9, 1.12, [33, 1.15, .58], [
      [228, .84, 13], [423, .87, 12], [642, .45, 8], [877, .26, 5],
    ]),
    notes: [0, 4, 12, 7], times: [2, 31, 106, 140], attack: 7,
    modes: [[207.65, .9, 76], [415.3, .51, 54], [622.95, .13, 28]],
  },
  lunar: {
    // Vinyl Club: bassy studio transport buttons and a mellow minor seventh.
    body: key(2.5, 1.27, [47, 1.19, .4], [
      [144, .91, 23], [282, .77, 14], [428, .58, 11], [655, .21, 6],
    ]),
    notes: [0, 7, 10, 15], times: [3, 9, 38, 119], attack: 11,
    modes: [[130.81, 1, 108], [261.62, .65, 85], [392.43, .32, 44], [523.24, .12, 29]],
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
  const layers = press(.95, .234);
  const gains = [.117, .083, .073, .063];
  for (let i = 0; i < 4; i++) layers.push(["tone", skin.times[i], i, gains[i]]);
  if (win) {
    layers.push(["tone", skin.times[3] + 103, 1, .066], ["tone", skin.times[3] + 156, 3, .064]);
  }
  return layers;
}

const aliases = { close: "back", toggle: "select", delete: "remove" };
// The highest source partial is under 900 Hz. Even at 16 kHz each cycle
// has over 17 samples. Web Audio interpolates at the device output rate.
const sampleRate = 16000;
const maxVoices = 20;
const lengths = { body: 1, return: .68, hover: .6, pluck: .37, tone: 1 };

let engine,
  calls = 0,
  theme = "cozy",
  level = 0.55;

// Cache mono contacts and tones. A smoothly windowed set of damped
// resonances gives a clean impact without any random excitation.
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
  gain.gain.value = strength * (rebound ? amount : 1);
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
    // Alternate nearby key sizes, without playing a tune when typing.
    const step = (hover ? audio.hovers++ : audio.variation++) % 4;
    const variation = [1, .971, 1, 1.023][step];
    for (const [surface, offset, pitch, gain] of layers) {
      if (voices.size >= maxVoices) break;
      strike(skinKey, surface, offset, pitch, gain, now, variation);
    }
  } catch {
    // Input and saving must remain responsive even when the OS denies audio.
  }
}
