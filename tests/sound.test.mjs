import test from "node:test";
import assert from "node:assert/strict";

const skins = ["cozy", "cutie", "dark", "koi", "lunar", "cosmic", "light", "nature"];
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
  function play(action) {
    const ctx = contexts[0];
    const from = ctx?.sources.length ?? 0;
    if (ctx) ctx.currentTime += 1;
    api.sound(action);
    return contexts[0]?.sources.slice(from) ?? [];
  }
  return { ...api, contexts, play };
}

test("hover, ambient, error and unknown actions stay silent even after activation", async (t) => {
  const { sound, soundCount, contexts, play } = await fixture(t);
  const silent = ["hover", "ambient", "error", "unknown", "constructor"];
  silent.forEach(sound);
  assert.equal(contexts.length, 0);
  sound();
  assert.ok(contexts[0].sources.length > 0);
  for (const action of silent) assert.equal(play(action).length, 0);
  assert.equal(soundCount(), 11);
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

test("each skin has a distinct physical contact and a delayed release, scheduled on the audio clock", async (t) => {
  const { tune, play, contexts } = await fixture(t);
  const signatures = new Set();
  for (const skin of skins) {
    tune(skin, 0.55);
    const voices = play("done");
    const ctx = contexts[0];
    assert.equal(voices.length, 4);
    assert.equal(voices[0].startTime, ctx.currentTime);
    const offsets = voices.map((v) => Math.round(1000 * (v.startTime - ctx.currentTime)));
    assert.ok(offsets[2] > 40 && offsets[3] < 100);
    signatures.add(
      JSON.stringify(
        voices.map((voice, i) => [ctx.buffers.indexOf(voice.buffer), voice.playbackRate.value, offsets[i]]),
      ),
    );
  }
  assert.equal(signatures.size, skins.length);
  assert.equal(contexts.length, 1);
});

test("saving, adding, checking and moving have distinct attacks, materials and release timing", async (t) => {
  const { tune, play, contexts } = await fixture(t);
  for (const skin of skins) {
    tune(skin, 0.55);
    const signatures = new Set();
    for (const action of actions) {
      const voices = play(action);
      const ctx = contexts[0];
      assert.ok(voices.length >= 1 && voices.length <= 5, action);
      assert.equal(voices[0].startTime, ctx.currentTime);
      assert.ok(voices.every((v) => v.startTime + v.buffer.duration / 0.58 < ctx.currentTime + 0.62));
      assert.ok(voices.reduce((sum, v) => sum + v.output.gain.value, 0) < 0.8);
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
  for (let pass = 0; pass < 2; pass++) {
    for (const skin of skins) {
      tune(skin, 1);
      for (const cue of actions) play(cue);
    }
    assert.equal(contexts[0].buffers.length, 8);
  }
  const { buffers, sources } = contexts[0];
  let bytes = 0;
  for (const buffer of buffers) {
    const samples = buffer.getChannelData(0);
    bytes += samples.byteLength;
    assert.equal(buffer.channels, 1);
    assert.equal(buffer.sampleRate, 24000);
    assert.ok(buffer.duration > 0.05 && buffer.duration < 0.23);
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
  assert.ok(bytes < 130000);
  for (const voice of sources) {
    assert.ok(!voice.loop);
    const rate = voice.playbackRate;
    assert.ok(rate.value > 0.58 && rate.value < 1.6);
    assert.ok(rate.events.every(([, value]) => value > 0.5 && value < 1.6));
    voice.onended?.();
  }
  assert.ok(sources.every((v) => v.disconnected && v.output.disconnected));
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
  tune("dark", 2);
  assert.equal(master.value, 1);
  assert.ok(ctx.sources.every((v) => v.stopped && v.disconnected));
  tune("dark", NaN);
  assert.equal(master.value, 0);
});

test("bursts are bounded, confirmations survive taps, and undo cancels a pending reward", async (t) => {
  const { sound, contexts } = await fixture(t);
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
  sound("done");
  const reward = ctx.sources.slice(-4);
  const played = ctx.sources.length;
  sound("done");
  sound("select");
  assert.equal(ctx.sources.length, played);
  sound("undo");
  assert.ok(reward.filter((v) => v.startTime > ctx.currentTime).every((v) => v.stopped));
  for (let i = 0; i < 200; i++) {
    ctx.currentTime += 0.015;
    sound(actions[i % actions.length]);
    assert.ok(ctx.sources.filter((v) => !v.disconnected).length <= 12);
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
  assert.doesNotThrow(() => sound("hover"));
  delete globalThis.window;
  assert.doesNotThrow(() => sound());
  assert.equal(soundCount(), 3);
});
