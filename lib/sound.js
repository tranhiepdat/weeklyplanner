// prettier-ignore
// The original planner's wooden keys, ocarina, glockenspiel and arcade
// phrases. Frequencies in Hz, note lengths and spacing in milliseconds.
// Each newer theme has its own tuning, touch and cadence.
const skins = {
  //           touch      melody    tap   select    tonic   step   scale (semitones)
  trail:     ["wood",    "wood",    330,   440,    293.66,  76,   [0, 4, 7, 12]],
  tide:      ["water",   "flute",   370,   554.37, 369.99,  92,   [0, 7, 12, 14]],
  lime:      ["arcade",  "arcade",  880,   660,    523.25,  56,   [0, 4, 7, 12]],
  haze:      ["flute",   "flute",   294,   349.23, 349.23, 101,   [0, 4, 7, 9]],
  peach:     ["felt",    "wood",    277,   329.63, 220,     87,   [0, 7, 9, 12]],
  cosmic:    ["halo",    "halo",    440,   493.88, 329.63,  97,   [0, 7, 11, 14]],
  radish:    ["wood",    "felt",    349,   466.16, 233.08,  73,   [0, 4, 7, 9, 12]],
  apple:     ["felt",    "wood",    262,   293.66, 246.94,  65,   [0, 4, 7, 12]],
  meadow:    ["wood",    "flute",   311,   415.30, 311.13,  89,   [0, 2, 7, 12]],
  ribbon:    ["bell",    "bell",    740,   830.61, 415.30,  82,   [0, 4, 7, 14]],
  cutie:     ["bell",    "bell",   1318.5,1046.5,  523.25,  70,   [0, 4, 7, 12, 16, 19]],
  light:     ["wood",    "wood",    300,   392,    261.63,  80,   [0, 4, 7, 12]],
  nature:    ["wood",    "flute",   392,   523.25, 392,     80,   [0, 4, 7, 12, 14]],
};

function note(instrument, hz, ms, gain, glide = 1, delay = 0) {
  return { instrument, hz, ms, gain, glide, delay };
}

function phrase(skin, action) {
  const [touch, melody, tap, select, root, gap, scale] = skins[skin];
  const wood = touch === "wood" || touch === "felt";
  const bright = touch === "bell" || touch === "arcade";
  const pitch = root / (root < 320 ? 261.63 : 392);
  switch (action) {
    case "tap":
      return [
        note(
          touch,
          tap,
          skin === "light" ? 85 : bright ? 76 : 100,
          bright ? 0.052 : 0.087,
          skin === "nature" ? 0.95 : wood ? 0.86 : 1,
        ),
      ];
    case "select":
      if (skin === "nature") return [note(touch, select, 130, 0.077, 1.12)];
      if (bright) return [note(touch, select, 108, 0.061, 1.5), note(touch, select * 1.5, 74, 0.019, 1, 48)];
      return [
        note(touch, select, 130, 0.085, touch === "water" ? 1.32 : wood ? 0.92 : 1.02),
        note(melody, select * 1.5, 98, 0.033, wood ? 0.9 : 1, gap / 2),
      ];
    case "tab":
      return [note("air", 523.25 * pitch, 180, 0.043, 1.5)];
    case "open":
      return [note(touch, select * 0.84, 144, 0.073, 1.08)];
    case "back":
      return [note(touch, wood ? 294 * pitch : tap * 0.75, 160, 0.066, 0.78)];
    case "lift":
      return [note("air", 784 * pitch, 160, 0.039, 1.5)];
    case "drop":
      return [0, 4, 7, 11].map((n, i) =>
        note("halo", 523.25 * pitch * 2 ** (n / 12), 390, 0.043 - 0.005 * i, 1, 20 * i),
      );
    case "pin":
      return [note(touch, select, 85, 0.065), note(melody, root * 2, 205, 0.046, 1, 58)];
    case "undo":
      return [note("flute", 784 * pitch, 160, 0.049), note("flute", 587.33 * pitch, 220, 0.042, 1, 85)];
    case "remove":
      return [note("air", 560 * pitch, 240, 0.047, 0.3125), note("felt", 300 * pitch, 180, 0.023, 0.4, 20)];
    case "send":
      return [note("air", 440 * pitch, 150, 0.052, 1.8), note(touch, select, 110, 0.036, 1, 68)];
    case "add":
    case "save":
    case "theme":
    case "done":
    case "win": {
      const reward = action === "done" || action === "win";
      const count = reward ? scale.length : action === "add" ? 2 : Math.max(3, scale.length - 1);
      const ms = melody === "arcade" ? 110 : !reward ? 225 : melody === "wood" ? 340 : 400;
      const step = action === "theme" ? gap + 20 : action === "save" ? gap + 5 : gap;
      const glide = melody === "wood" || melody === "felt" ? 0.97 : 1;
      const strength = melody === "wood" ? 0.108 : bright ? 0.063 : 0.076;
      const notes = scale
        .slice(0, count)
        .map((n, i) =>
          note(melody, root * 2 ** (n / 12), ms, strength * (reward ? 1 : 0.84) * 0.94 ** i, glide, i * step),
        );
      // The original marimba doubles its last note with a quiet fifth.
      if (reward && melody === "wood") notes.push(note("wood", root * 3, 300, 0.031, 1, step * (count - 1)));
      if (action === "win") notes.push(note("halo", root * 2, 480, 0.052, 1, step * count + 42));
      return notes;
    }
  }
}

// Render a short, reusable key at first use. A small set of harmonics
// approximates the original filtered triangle and square waves. Keep the
// highest partial soft, particularly on small speakers and headphones.
const sampleRate = 24000;
function render(ctx, { instrument, hz, ms, glide }) {
  const length = Math.round((ms * sampleRate) / 1000);
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  const wood = instrument === "wood" || instrument === "felt";
  const air = instrument === "air";
  const sub = wood ? 0.5 : instrument === "halo" ? 0.3 : 0.12;
  const hit = wood ? (instrument === "felt" ? 0.21 : 0.42) : air ? 0.28 : 0.022;
  const attack = ((wood ? 5 : instrument === "halo" ? 9 : 4) * sampleRate) / 1000;
  const fall = Math.exp(-6.7 / (length - attack));
  const base = (2 * Math.PI * hz) / sampleRate;
  const bend = glide ** (1 / length);
  const overtone =
    { wood: -0.092, felt: -0.036, arcade: 0.16, halo: 0.075, bell: 0.11, water: 0.14 }[instrument] || 0;
  const harmonic = instrument === "bell" ? 2 : instrument === "halo" ? 1.501 : 3;
  const partial = overtone * Math.min(1, (1450 / (hz * harmonic)) ** 3);
  let phase = 0,
    delta = base,
    envelope = 1,
    noise = 0,
    low = 0,
    seed = Math.floor(hz * 100);
  for (let i = 1; i < length - 1; i++) {
    phase += delta;
    delta *= bend;
    // A rounded strike with the same octave underneath as the old wood()
    // voice. The little breath of air goes through two low-pass stages.
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    noise += 0.39 * (seed / 2147483648 - 1 - noise);
    low += 0.31 * (noise - low);
    const touch = hit * low * Math.min(1, i / 18) * Math.exp(-i / (air ? 560 : 95));
    const body = 0.84 * Math.sin(phase) + partial * Math.sin(phase * harmonic);
    const bass = sub * Math.sin(base * 0.5 * i);
    if (i < attack) envelope = (i / attack) ** 3;
    else envelope *= fall;
    // Quiet early reflections fill the decay without a long reverb bus.
    const room = (i >= 439 ? 0.079 * data[i - 439] : 0) + (i >= 701 ? 0.061 * data[i - 701] : 0);
    data[i] = (touch + envelope * (body + bass) + room) * Math.min(1, (length - 1 - i) / 96);
  }
  return buffer;
}

function sample(audio, note) {
  const key = [note.instrument, note.hz, note.ms, note.glide].join("/");
  const bank = audio.buffers;
  if (!bank.has(key)) {
    // Bound memory even when comparing all thirteen themes in the picker.
    if (bank.size >= 96) bank.delete(bank.keys().next().value);
    bank.set(key, render(audio.ctx, note));
  }
  return bank.get(key);
}

const aliases = { close: "back", toggle: "select", delete: "remove" };
const maxVoices = 16;
let engine,
  calls = 0,
  theme = "trail",
  level = 0.55;

function retire(voice, ended = false) {
  if (!engine.voices.delete(voice)) return;
  voice.source.onended = null;
  if (!ended) voice.source.stop();
  voice.source.disconnect();
  voice.gain.disconnect();
}

// Don't cut a waveform in the middle of an audible stroke or play the
// remaining notes of a cancelled phrase.
function fadeOut(voice, now, duration = 0.012) {
  if (voice.fading) return;
  if (voice.start >= now || voice.end <= now) return retire(voice);
  const gain = voice.gain.gain;
  voice.fading = true;
  gain.setValueAtTime(gain.value, now);
  gain.linearRampToValueAtTime(0, now + duration);
  voice.source.stop(now + duration + 0.001);
}

export function tune(key, volume) {
  const next = Object.hasOwn(skins, key) ? key : "trail";
  const changed = theme !== next;
  theme = next;
  level = Number.isFinite(volume) ? Math.min(1, Math.max(0, volume)) : 0;
  if (!engine) return;
  const now = engine.ctx.currentTime;
  const master = engine.master.gain;
  if (master.setTargetAtTime) master.setTargetAtTime(level, now, 0.004);
  else master.value = level;
  if (!level || changed) {
    for (const voice of engine.voices) fadeOut(voice, now);
    engine.last = engine.reward = engine.win = engine.undo = -Infinity;
    engine.variation = 0;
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

export function primeSound() {
  try {
    const audio = prepare();
    const key = theme;
    if (!audio || audio.warming || audio.primed === key || !window.requestIdleCallback) return;
    audio.warming = true;
    window.requestIdleCallback((deadline) => {
      audio.warming = false;
      if (!level || audio !== engine || theme !== key || audio.primed === key) return;
      try {
        if (deadline.timeRemaining() >= 4) {
          sample(audio, phrase(key, "tap")[0]);
          audio.primed = key;
        }
      } catch {
        /* Playback can still retry on demand. */
      }
    });
  } catch {
    /* Web Audio is optional. */
  }
}

function strike(buffer, start, rate, strength, button) {
  const { ctx, master, voices } = engine;
  const source = ctx.createBufferSource();
  const gain = ctx.createGain();
  source.buffer = buffer;
  source.playbackRate.value = rate;
  gain.gain.value = strength;
  source.connect(gain);
  gain.connect(master);
  const voice = { source, gain, button, start, end: start + buffer.duration / rate };
  source.onended = () => retire(voice, true);
  source.start(start);
  voices.add(voice);
}

export function soundCount() {
  return calls;
}

export function sound(action = "tap", themeKey) {
  calls++;
  const key = Object.hasOwn(aliases, action) ? aliases[action] : action;
  const audition = Object.hasOwn(skins, themeKey);
  const notes = phrase(audition ? themeKey : theme, key);
  if (!notes) return;
  try {
    const audio = prepare();
    if (!audio) return;
    const { ctx, voices } = audio;
    const now = ctx.currentTime;
    const reward = key === "done" || key === "win" || key === "add" || key === "save";
    if (audition || audio.previewing) {
      for (const voice of voices) fadeOut(voice, now);
      audio.previewing = audition;
      audio.last = audio.reward = audio.win = audio.undo = -Infinity;
    }
    if (reward && now - audio.reward < 0.145 && key !== "win") return;
    if (key === "win" && now - audio.win < 0.27) return;
    if (!reward && key !== "undo" && (now - audio.last < 0.055 || now - audio.reward < 0.14)) return;
    if (key === "undo" && now - audio.undo < 0.085) return;
    const repeat = !reward && now - audio.last < 0.2;
    for (const voice of voices) {
      if (voice.end <= now) retire(voice, true);
      else if (key === "undo" || reward || (repeat && voice.button)) fadeOut(voice, now);
    }
    audio.last = now;
    if (reward) audio.reward = now;
    if (key === "win" || key === "undo") audio[key] = now;

    // Vary the whole gesture together, never detune individual chord notes.
    const step = !reward && !audition ? audio.variation++ % 4 : 0;
    const rate = [1, 0.979, 1, 1.017][step];
    const volume = repeat ? 0.77 : 1;
    const buffers = notes.map((tone) => sample(audio, tone));
    // Read the clock again after a cold render to preserve the first note
    // and its distance from the rest of the phrase on slower phones.
    const start = ctx.currentTime;
    for (const [i, tone] of notes.entries()) {
      if (voices.size >= maxVoices) break;
      strike(buffers[i], start + tone.delay / 1000, rate, volume * tone.gain, !reward);
    }
  } catch {
    // Input and saving must remain responsive even when the OS denies audio.
  }
}
