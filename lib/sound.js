import { contacts } from "./contacts.js";

// Each skin has an isolated pair from the same physical switch. Durations
// are in ms. The second tap in a confirmation lands after the first key rises.
const skins = {
  //          hold, release gain, space between taps
  trail:      [65, .46, 128],
  tide:       [78, .37, 154],
  lime:       [48, .48, 109],
  haze:       [82, .34, 166],
  peach:      [61, .42, 126],
  cosmic:     [74, .41, 147],
  radish:     [58, .44, 119],
  apple:      [53, .41, 114],
  meadow:     [86, .36, 161],
  ribbon:     [57, .39, 121],
  cutie:      [51, .36, 111],
  light:      [72, .43, 141],
  nature:     [70, .4, 137],
};

// Rate, downstroke level, adjustment to the hold in ms. Use a fixed rate
// for each stroke so a key never glides in pitch like a notification tone.
const cues = {
  tap:    [1, .412, 0],
  select: [1.025, .378, -9],
  tab:    [.975, .381, 4],
  open:   [.935, .415, 12],
  back:   [.9, .355, -3],
  lift:   [1.01, .31, null],
  drop:   [.84, .43, 19],
  pin:    [1.055, .408, -6],
  undo:   [.885, .371, 9],
  remove: [.82, .398, 15],
  send:   [1.03, .387, -12],
  add:    [.97, .395, 3],
  save:   [.9, .418, 11],
  theme:  [.96, .406, 6],
  done:   [.94, .409, 2],
  win:    [.925, .39, 8],
};
const aliases = { close: "back", toggle: "select", delete: "remove" };
const maxVoices = 16;
let engine,
  calls = 0,
  theme = "trail",
  level = 0.55;

// Decode once per skin. Interpolate the band-limited PCM at 2x to keep
// playback clean even on Web Audio implementations using linear resampling.
function sample(ctx, bytes, offset, length) {
  const buffer = ctx.createBuffer(1, length * 2, 16000);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length * 2; i += 2) {
    const lo = bytes.charCodeAt(offset + i);
    const hi = bytes.charCodeAt(offset + i + 1);
    data[i] = ((hi < 128 ? hi : hi - 256) * 256 + lo) / 32768;
  }
  // Cubic midpoint interpolation. The recordings fade to silence at each end.
  for (let i = 3; i < data.length - 3; i += 2)
    data[i] = (9 * (data[i - 1] + data[i + 1]) - data[i - 3] - data[i + 3]) / 16;
  return buffer;
}

function pair(audio, key) {
  if (!audio.buffers.has(key)) {
    const bytes = atob(contacts[key]);
    const split = 104 * 8; // 104 ms at 8 kHz, followed by the release
    audio.buffers.set(key, {
      down: sample(audio.ctx, bytes, 0, split),
      up: sample(audio.ctx, bytes, split * 2, bytes.length / 2 - split),
    });
  }
  return audio.buffers.get(key);
}

function retire(voice, ended = false) {
  if (!engine.voices.delete(voice)) return;
  voice.source.onended = null;
  if (!ended) voice.source.stop();
  voice.source.disconnect();
  voice.gain.disconnect();
}

// Don't cut a waveform in the middle of an audible stroke or play the
// delayed release of a cancelled press.
function fadeOut(voice, now, duration = .012) {
  if (voice.fading) return;
  if (voice.start >= now || voice.end <= now) return retire(voice);
  const gain = voice.gain.gain;
  voice.fading = true;
  gain.setValueAtTime(gain.value, now);
  gain.linearRampToValueAtTime(0, now + duration);
  voice.source.stop(now + duration + .001);
}

export function tune(key, volume) {
  const next = Object.hasOwn(skins, key) ? key : "trail";
  const changed = theme !== next;
  theme = next;
  level = Number.isFinite(volume) ? Math.min(1, Math.max(0, volume)) : 0;
  if (!engine) return;
  const now = engine.ctx.currentTime;
  const master = engine.master.gain;
  if (master.setTargetAtTime) master.setTargetAtTime(level, now, .004);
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
    current.resuming = ctx.resume().catch(() => {}).finally(() => {
      current.resuming = null;
    });
  }
  return engine;
}

export function primeSound() {
  try {
    const audio = prepare();
    const key = theme;
    if (!audio || audio.warming || audio.buffers.has(key) || !window.requestIdleCallback) return;
    audio.warming = true;
    window.requestIdleCallback((deadline) => {
      audio.warming = false;
      if (!level || audio !== engine || theme !== key || audio.buffers.has(key)) return;
      try {
        if (deadline.timeRemaining() >= 4) pair(audio, key);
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
  if (!Object.hasOwn(cues, key)) return;
  try {
    const audio = prepare();
    if (!audio) return;
    const { ctx, voices } = audio;
    const now = ctx.currentTime;
    const reward = key === "done" || key === "win" || key === "add" || key === "save";
    const audition = Object.hasOwn(skins, themeKey);
    if (audition || audio.previewing) {
      for (const voice of voices) fadeOut(voice, now);
      audio.previewing = audition;
      audio.last = audio.reward = -Infinity;
    }
    if (reward && now - audio.reward < .145 && key !== "win") return;
    if (key === "win" && now - audio.win < .27) return;
    if (!reward && key !== "undo" && (now - audio.last < .055 || now - audio.reward < .14)) return;
    if (key === "undo" && now - audio.undo < .085) return;
    const repeat = !reward && now - audio.last < .2;
    for (const voice of voices) {
      if (voice.end <= now) retire(voice, true);
      else if (key === "undo" && voice.start > now) retire(voice);
      else if (repeat && voice.button) fadeOut(voice, now);
    }
    audio.last = now;
    if (reward) audio.reward = now;
    if (key === "win" || key === "undo") audio[key] = now;

    const skin = audition ? themeKey : theme;
    const { down, up } = pair(audio, skin);
    const [hold, release, gap] = skins[skin];
    const [speed, strength, delay] = cues[key];
    const step = !reward && !audition ? audio.variation++ % 4 : 0;
    const rate = speed * [1, .971, 1, 1.023][step];
    const volume = strength * (repeat ? .8 : 1);

    function press(offset, pitch, amount) {
      if (voices.size + 2 > maxVoices) return;
      const start = now + offset / 1000;
      strike(down, start, pitch, volume * amount, !reward);
      if (delay !== null)
        strike(up, start + (hold + delay) / 1000, pitch, volume * amount * release, !reward);
    }
    press(0, rate, 1);
    // A soft second keystroke confirms a write. Finishing the day gets a
    // short three-key roll. No oscillators or synthetic backing chord.
    if (reward) press(gap, key === "save" ? .83 : 1.045, .47);
    if (key === "win") press(gap * 2 + 12, .88, .25);
  } catch {
    // Input and saving must remain responsive even when the OS denies audio.
  }
}
