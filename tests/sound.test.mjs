import test from "node:test";
import assert from "node:assert/strict";
import { contacts } from "../lib/contacts.js";

const skins = [
  "trail", "tide", "lime", "haze", "peach", "cosmic",
  "radish", "apple", "meadow", "ribbon",
  "cutie", "light", "nature",
];
const actions = [
  "tap",
  "select",
  "tab",
  "open",
  "back",
  "lift",
  "drop",
  "pin",
  "undo",
  "remove",
  "send",
  "add",
  "save",
  "done",
  "win",
  "theme",
];

class Param {
  value = 1;
  events = [];
  setValueAtTime(value, time) {
    this.events.push(["set", value, time]);
  }
  exponentialRampToValueAtTime(value, time) {
    this.events.push(["ramp", value, time]);
  }
  linearRampToValueAtTime(value, time) {
    this.events.push(["linear", value, time]);
  }
}

class Node {
  connect(output) {
    this.output = output;
    return output;
  }
  disconnect() {
    this.disconnected = true;
  }
}

class Voice extends Node {
  playbackRate = new Param();
  start(time) {
    this.startTime = time;
  }
  stop() {
    this.stopped = true;
  }
}

async function fixture(t, webkit = false) {
  const contexts = [];
  class FakeContext {
    currentTime = 0;
    sampleRate = 48000;
    state = "running";
    destination = {};
    sources = [];
    gains = [];
    buffers = [];
    resumes = 0;
    constructor(options) {
      this.options = options;
      contexts.push(this);
    }
    createGain() {
      const node = Object.assign(new Node(), { gain: new Param() });
      this.gains.push(node);
      return node;
    }
    createStereoPanner() {
      return Object.assign(new Node(), { pan: new Param() });
    }
    createBufferSource() {
      const voice = new Voice();
      this.sources.push(voice);
      return voice;
    }
    createBuffer(channels, length, rate) {
      const data = new Float32Array(length);
      const buffer = { channels, sampleRate: rate, duration: length / rate, getChannelData: () => data };
      this.buffers.push(buffer);
      return buffer;
    }
    async resume() {
      this.resumes++;
      this.state = "running";
    }
  }
  const old = globalThis.window;
  globalThis.window = { [webkit ? "webkitAudioContext" : "AudioContext"]: FakeContext };
  t.after(() => {
    if (old) globalThis.window = old;
    else delete globalThis.window;
  });
  const api = await import("../lib/sound.js?" + encodeURIComponent(t.name));
  function play(action, preview) {
    const ctx = contexts[0];
    const from = ctx?.sources.length ?? 0;
    if (ctx) ctx.currentTime += 1;
    api.sound(action, preview);
    return contexts[0]?.sources.slice(from) ?? [];
  }
  return { ...api, contexts, play };
}

test("ambient, error and unknown actions stay silent even after activation", async (t) => {
  const { sound, soundCount, contexts, play } = await fixture(t);
  const silent = ["ambient", "error", "unknown", "constructor"];
  silent.forEach(sound);
  assert.equal(contexts.length, 0);
  sound();
  assert.ok(contexts[0].sources.length > 0);
  for (const action of silent) assert.equal(play(action).length, 0);
  assert.equal(soundCount(), 9);
});

test("the contact bank includes only active skins and the default sound is Forest Walk", async (t) => {
  assert.deepEqual(new Set(Object.keys(contacts)), new Set(skins));
  const { play, tune } = await fixture(t);
  const initial = play("select")[0].buffer;
  tune("trail", 1);
  assert.equal(play("select")[0].buffer, initial);
  tune("cosmic", 1);
  assert.notEqual(play("select")[0].buffer, initial);
  tune("unknown", 1);
  assert.equal(play("select")[0].buffer, initial);
});

test("hover stays silent before and after audio activation and cannot interfere with a press", async (t) => {
  const { primeSound, sound, contexts } = await fixture(t);
  sound("hover");
  assert.equal(contexts.length, 0);
  primeSound();
  const ctx = contexts[0];
  sound("hover");
  sound("hover", "cosmic");
  assert.equal(ctx.sources.length, 0);
  sound("tap");
  assert.equal(ctx.sources.length, 2);
  ctx.currentTime += 1;
  sound("hover");
  assert.equal(ctx.sources.length, 2);
  ctx.state = "suspended";
  sound("hover");
  assert.equal(ctx.resumes, 0);
});

test("auditioning a theme affects one gesture only and respects current volume and mute", async (t) => {
  const { play, contexts, tune } = await fixture(t);
  tune("lime", 0.4);
  const lime = play("done");
  const preview = play("done", "cosmic");
  assert.notEqual(preview[2].buffer, lime[2].buffer);
  assert.equal(contexts[0].gains[0].gain.value, 0.4);
  assert.equal(play("done")[2].buffer, lime[2].buffer);
  assert.equal(play("done", "unknown")[2].buffer, lime[2].buffer);
  assert.notEqual(play("tap", "cosmic")[0].buffer, play("tap")[0].buffer);
  tune("cosmic", 0.4);
  assert.equal(play("done")[2].buffer, preview[2].buffer);
  tune("cosmic", 0);
  assert.equal(play("done", "light").length, 0);
  assert.equal(play("tap", "light").length, 0);
});

test("priming is silent, gesture gated and idempotent, and can wake a suspended audio clock", async (t) => {
  const { primeSound, soundCount, contexts, tune, sound } = await fixture(t, true);
  tune("light", 0);
  primeSound();
  sound("save");
  tune("light", 0.25);
  window.navigator = { userActivation: { hasBeenActive: false } };
  primeSound();
  sound("tap");
  assert.equal(contexts.length, 0);
  window.navigator.userActivation.hasBeenActive = true;
  primeSound();
  primeSound();
  const ctx = contexts[0];
  assert.equal(ctx.options.latencyHint, "interactive");
  assert.equal(ctx.sources.length, 0);
  assert.equal(ctx.buffers.length, 0);
  assert.equal(soundCount(), 2);
  ctx.state = "interrupted";
  primeSound();
  sound("tap");
  assert.equal(ctx.resumes, 1);
  assert.equal(ctx.state, "running");
  assert.equal(contexts.length, 1);
  assert.equal(ctx.sources[0].startTime, ctx.currentTime);
});

test("idle warmup never stalls a press, ignores stale requests and skips already-rendered samples", async (t) => {
  const { tune, sound, primeSound, contexts } = await fixture(t);
  const pending = [];
  window.requestIdleCallback = (callback) => pending.push(callback);
  const run = (time) => pending.shift()({ timeRemaining: () => time });
  primeSound();
  primeSound();
  const ctx = contexts[0];
  assert.equal(pending.length, 1);
  assert.equal(ctx.buffers.length, 0);
  run(1);
  assert.equal(ctx.buffers.length, 0);
  primeSound();
  tune("light", 0.55);
  run(10);
  assert.equal(ctx.buffers.length, 0);
  primeSound();
  run(10);
  assert.equal(ctx.buffers.length, 1);
  assert.equal(ctx.sources.length, 0);
  sound("done");
  assert.equal(ctx.buffers[0], ctx.sources[0].buffer);
  primeSound();
  assert.equal(pending.length, 0);
});

// Compare energy over time in audible bands. A different cache key or a
// small change in volume should not count as a new instrument.
function spectrum(buffer) {
  const x = buffer.getChannelData(0);
  const bins = [];
  const step = buffer.sampleRate / 50;
  for (let start = 0; start < step * 5; start += step) {
    for (let hz = 100; hz <= 1000; hz += 50) {
      // Goertzel filter for a 20 ms slice.
      const a = 2 * Math.cos((2 * Math.PI * hz) / buffer.sampleRate);
      let prev = 0, last = 0;
      for (let i = start; i < start + step; i++) {
        const next = (x[i] || 0) + a * last - prev;
        prev = last;
        last = next;
      }
      bins.push(Math.sqrt(last ** 2 + prev ** 2 - a * last * prev));
    }
  }
  const norm = Math.hypot(...bins);
  return bins.map((value) => value / norm);
}

test("date contacts differ in their spectrum and timing even with volume normalized", async (t) => {
  const { play } = await fixture(t);
  const seen = new Map();
  for (const skin of skins) {
    const bins = spectrum(play("select", skin)[0].buffer);
    for (const [other, sample] of seen) {
      const similarity = bins.reduce((total, v, i) => total + v * sample[i], 0);
      assert.ok(similarity < 0.96, skin + " / " + other + " sound too alike");
    }
    seen.set(skin, bins);
  }
});

function finalRate(voice) {
  const { events, value } = voice.playbackRate;
  return events.at(-1)?.[1] ?? value;
}

test("each theme has a distinct timbre, rhythm and completion melody", async (t) => {
  const { tune, play, contexts, primeSound } = await fixture(t);
  primeSound();
  const chords = new Set();
  const rhythms = new Set();
  const phraseLengths = new Set();
  const timbres = { body: new Set(), rebound: new Set(), tone: new Set() };
  for (const skin of skins) {
    tune(skin, 0.55);
    // Compare real PCM samples, not just buffer identity.
    const signature = (v) => v.buffer.getChannelData(0).slice(40, 80).join();
    timbres.body.add(signature(play("tap")[0]));
    timbres.rebound.add(signature(play("tap")[1]));
    const voices = play("done");
    const ctx = contexts[0];
    assert.ok(voices.length >= 4 && voices.length <= 6);
    assert.equal(voices[0].startTime, ctx.currentTime);
    const chord = voices.slice(2);
    timbres.tone.add(signature(chord[0]));
    const offsets = chord.map((v) => Math.round(1000 * (v.startTime - ctx.currentTime)));
    assert.ok(offsets[0] <= 6 && offsets.at(-1) >= 40 && offsets.at(-1) <= 250);
    assert.deepEqual(offsets, [...offsets].sort((a, b) => a - b));
    rhythms.add(offsets.join());
    phraseLengths.add(chord.length);
    assert.ok(chord.every((v) => v.buffer === chord[0].buffer && Math.abs(v.output.output.pan.value) < 0.25));
    assert.equal(new Set(chord.map(finalRate)).size, chord.length);
    chords.add(chord.map(finalRate).join());
  }
  for (const signatures of Object.values(timbres)) assert.equal(signatures.size, skins.length);
  assert.equal(chords.size, skins.length);
  assert.equal(rhythms.size, skins.length);
  assert.deepEqual(phraseLengths, new Set([2, 3, 4]));
  assert.equal(contexts.length, 1);
});

test("fast sound previews replace the previous phrase without blocking the next real press", async (t) => {
  const { tune, sound, contexts } = await fixture(t);
  tune("trail", 0.55);
  sound("done", "haze");
  const ctx = contexts[0];
  const haze = [...ctx.sources];
  ctx.currentTime += 0.04;
  sound("done", "tide");
  const tide = ctx.sources.slice(haze.length);
  assert.ok(haze.length && tide.length);
  assert.ok(haze.every((v) => v.stopped));
  ctx.currentTime += 0.04;
  sound("select");
  const actual = ctx.sources.at(-2);
  assert.ok(tide.every((v) => v.stopped));
  assert.equal(actual.startTime, ctx.currentTime);
  assert.notEqual(actual.buffer, tide[0].buffer);
  sound("select", "trail");
  assert.equal(ctx.sources.at(-2).buffer, actual.buffer);
});

test("repeated gestures vary key size without allocating new samples", async (t) => {
  const { play, primeSound } = await fixture(t);
  primeSound();
  for (const gesture of ["select", "tap"]) {
    const notes = Array.from({ length: 4 }, () => play(gesture).at(-1));
    assert.equal(new Set(notes.map(finalRate)).size, 3);
    assert.ok(notes.every((v) => v.buffer === notes[0].buffer));
  }
});

test("button notes have a soft attack and sustain beyond the initial bounce", async (t) => {
  const { tune, play } = await fixture(t);
  for (const skin of skins) {
    tune(skin, 1);
    const [first, reply] = play("tap", skin);
    const samples = first.buffer.getChannelData(0);
    const ms = first.buffer.sampleRate / 1000;
    const energy = (from, to) => samples.subarray(from * ms, to * ms).reduce((sum, x) => sum + x * x, 0);
    const total = energy(0, 500);
    assert.ok(energy(0, 4) < total * .04, skin);
    assert.ok(energy(100, 180) > total * .03, skin);
    assert.ok(energy(200, 300) > total * .001, skin);
    assert.ok(first.playbackRate.events[1][1] > finalRate(first));
    assert.ok(reply.playbackRate.events[0][1] < finalRate(reply));
    const [actual] = play("tap");
    assert.equal(actual.buffer, first.buffer);
    assert.equal(actual.output.gain.value, first.output.gain.value);
    assert.deepEqual(actual.playbackRate.events.map((e) => e[1]), first.playbackRate.events.map((e) => e[1]));
  }
});

test("quick presses fade the preceding pop and recover full strength after a pause", async (t) => {
  const { sound, contexts } = await fixture(t);
  sound("tap");
  const ctx = contexts[0];
  const initial = [...ctx.sources];
  const level = initial[0].output.gain.value;
  ctx.currentTime = .09;
  sound("tap");
  for (const voice of initial) {
    assert.ok(voice.stopped);
    assert.deepEqual(voice.output.gain.events.at(-1), ["linear", 0, ctx.currentTime + .025]);
  }
  assert.ok(ctx.sources.at(-2).output.gain.value < level);
  ctx.currentTime = .4;
  sound("tap");
  assert.equal(ctx.sources.at(-2).output.gain.value, level);
});

test("saving, adding, checking and moving have distinct attacks, materials and release timing", async (t) => {
  const { tune, play, contexts } = await fixture(t);
  for (const skin of skins) {
    tune(skin, 0.55);
    const signatures = new Set();
    for (const action of actions) {
      const voices = play(action);
      const ctx = contexts[0];
      assert.ok(voices.length >= 1 && voices.length <= 8, action);
      assert.equal(voices[0].startTime, ctx.currentTime);
      assert.ok(voices.every((v) => v.startTime + v.buffer.duration / finalRate(v) < ctx.currentTime + 1.2));
      assert.ok(voices.reduce((sum, v) => sum + v.output.gain.value, 0) < 1);
      signatures.add(
        JSON.stringify(
          voices.map((v) => [
            ctx.buffers.indexOf(v.buffer),
            Math.round(1000 * (v.startTime - ctx.currentTime)),
          ]),
        ),
      );
    }
    assert.equal(signatures.size, actions.length, skin);
  }
});

test("bounded, non-looping one-shots reuse a small cache with smooth edges and damped tails", async (t) => {
  const { tune, play, contexts } = await fixture(t);
  let cached;
  for (let pass = 0; pass < 2; pass++) {
    for (const skin of skins) {
      tune(skin, 1);
      for (const cue of actions) play(cue);
    }
    cached ??= contexts[0].buffers.length;
    assert.equal(contexts[0].buffers.length, cached);
  }
  const { buffers, sources } = contexts[0];
  let bytes = 0;
  for (const buffer of buffers) {
    const samples = buffer.getChannelData(0);
    bytes += samples.byteLength;
    assert.equal(buffer.channels, 1);
    assert.equal(buffer.sampleRate, 16000);
    assert.ok(buffer.duration > 0.04 && buffer.duration < 0.91);
    assert.ok(samples[0] === 0 && samples.at(-1) === 0);
    let peak = 0,
      energy = 0,
      tail = 0,
      edge = 0;
    for (let i = 0; i < samples.length; i++) {
      const sample = samples[i];
      peak = Math.max(peak, Math.abs(sample));
      energy += sample * sample;
      if (i > samples.length * 0.8) tail += sample * sample;
      if (i) edge += (sample - samples[i - 1]) ** 2;
    }
    assert.ok(peak > 0.82 && peak < 0.9);
    assert.ok(energy > 1 && tail / energy < 0.002);
    // Catch unfiltered noise or an accidental high-frequency carrier.
    assert.ok(edge / energy < 0.65);
  }
  assert.ok(bytes < 1200000);
  for (const voice of sources) {
    assert.ok(!voice.loop);
    const rate = voice.playbackRate;
    assert.ok(rate.value > 0.58 && rate.value < 3.2);
    assert.ok(rate.events.every(([, value]) => value > 0.5 && value < 4.0));
    voice.onended?.();
  }
  assert.ok(sources.every((v) => v.disconnected && v.output.disconnected && (!v.output.output.pan || v.output.output.disconnected)));
});

test("mute and skin changes cancel active and delayed layers, unmuting never replays them", async (t) => {
  const { sound, tune, contexts } = await fixture(t);
  tune("light", 0.6);
  sound("win");
  const ctx = contexts[0];
  const master = ctx.gains[0].gain;
  const total = ctx.sources.length;
  assert.ok(total > 0);
  assert.equal(master.value, 0.6);
  tune("light", 0);
  assert.equal(master.value, 0);
  assert.ok(ctx.sources.every((v) => v.stopped && v.disconnected));
  sound("done");
  tune("light", 0.25);
  assert.equal(master.value, 0.25);
  assert.equal(ctx.sources.length, total);
  sound("select");
  assert.ok(ctx.sources.length > total);
  tune("lime", 2);
  assert.equal(master.value, 1);
  assert.ok(ctx.sources.every((v) => v.stopped && v.disconnected));
  tune("lime", NaN);
  assert.equal(master.value, 0);
});

test("bursts are bounded, confirmations survive taps, and undo cancels a pending reward", async (t) => {
  const { sound, contexts, tune } = await fixture(t);
  tune("cosmic", 0.55);
  sound("tap");
  const ctx = contexts[0];
  const count = ctx.sources.length;
  for (let i = 0; i < 20; i++) {
    ctx.currentTime += 0.002;
    sound("tap");
  }
  assert.equal(ctx.sources.length, count);
  sound("save");
  assert.ok(ctx.sources.length > count);
  ctx.currentTime += 0.3;
  const start = ctx.sources.length;
  sound("done");
  const reward = ctx.sources.slice(start);
  assert.equal(reward.length, 6);
  const played = ctx.sources.length;
  sound("done");
  sound("select");
  assert.equal(ctx.sources.length, played);
  sound("undo");
  assert.ok(reward.filter((v) => v.startTime > ctx.currentTime).every((v) => v.stopped));
  for (let i = 0; i < 200; i++) {
    ctx.currentTime += 0.015;
    sound(actions[i % actions.length]);
    assert.ok(ctx.sources.filter((v) => !v.disconnected).length <= 20);
  }
});

test("audio failures and browsers without Web Audio do not block actions", async (t) => {
  const { sound, primeSound, soundCount } = await fixture(t);
  window.AudioContext = class {
    constructor() {
      throw new Error("blocked");
    }
  };
  assert.doesNotThrow(primeSound);
  assert.doesNotThrow(() => sound("select"));
  delete window.AudioContext;
  assert.doesNotThrow(() => sound("tap"));
  delete globalThis.window;
  assert.doesNotThrow(() => sound());
  assert.equal(soundCount(), 3);
});

test("every switch lands once then rebounds sooner, lighter and higher than the full downstroke", async (t) => {
  const { play, primeSound, tune } = await fixture(t);
  primeSound();
  const timing = new Set();
  for (const skin of skins) {
    tune(skin, 1);
    const [down, up, ...extra] = play("tap");
    const ms = Math.round((up.startTime - down.startTime) * 1000);
    timing.add(ms);
    assert.equal(extra.length, 0, "taps have no backing chord");
    assert.ok(ms >= 30 && ms <= 55, skin);
    assert.ok(up.output.gain.value < down.output.gain.value * 0.6);
    assert.ok(finalRate(up) > finalRate(down));
    assert.ok(up.buffer.duration < down.buffer.duration);
    const reward = play("done");
    assert.equal(reward[0].buffer, down.buffer);
    assert.equal(reward[1].buffer, up.buffer);
    assert.ok(reward.slice(2).every((v) => v.output.gain.value < down.output.gain.value * 0.6));
  }
  assert.equal(timing.size, skins.length);
});

test("all cues stay smooth even at their fastest pitch, including the return stroke", async (t) => {
  const { tune, play, primeSound } = await fixture(t);
  primeSound();
  const fastest = new Map();
  for (const skin of skins) {
    tune(skin, 1);
    for (const action of actions) {
      for (const voice of play(action)) {
        const rate = voice.playbackRate;
        const peak = Math.max(rate.value, ...rate.events.map(([, value]) => value));
        fastest.set(voice.buffer, Math.max(fastest.get(voice.buffer) || 0, peak));
      }
    }
  }
  // A third difference weights rapid changes roughly as frequency cubed.
  // Compared with the total energy this catches a noisy layer even if it
  // hides under a much louder, smooth bass resonance.
  for (const [buffer, rate] of fastest) {
    const x = buffer.getChannelData(0);
    let energy = 0;
    let roughness = 0;
    for (let i = 3; i < x.length; i++) {
      energy += x[i] ** 2;
      roughness += (x[i] - 3 * x[i - 1] + 3 * x[i - 2] - x[i - 3]) ** 2;
    }
    const limit = 2 * Math.sin((Math.PI * 970) / (buffer.sampleRate * rate));
    assert.ok(roughness / energy < limit ** 6);
  }
});
