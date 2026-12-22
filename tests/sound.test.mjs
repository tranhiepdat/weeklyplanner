import test from "node:test";
import assert from "node:assert/strict";

class Param {
  events = [];
  value = 0;
  setValueAtTime(v, t) {
    this.events.push(["set", v, t]);
  }
  linearRampToValueAtTime(v, t) {
    this.events.push(["linear", v, t]);
  }
  exponentialRampToValueAtTime(v, t) {
    assert.ok(v > 0);
    this.events.push(["exponential", v, t]);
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
  frequency = new Param();
  start(time) {
    this.startTime = time;
  }
  stop(time) {
    if (time == null) this.stopped = true;
    else this.endTime = time;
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
    filters = [];
    buffers = 0;
    constructor() {
      contexts.push(this);
    }
    createGain() {
      const node = Object.assign(new Node(), { gain: new Param() });
      this.gains.push(node);
      return node;
    }
    createBiquadFilter() {
      const filter = Object.assign(new Node(), { frequency: new Param(), Q: new Param() });
      this.filters.push(filter);
      return filter;
    }
    createOscillator() {
      const source = new Voice();
      this.sources.push(source);
      return source;
    }
    createBufferSource() {
      const source = this.createOscillator();
      source.type = "noise";
      return source;
    }
    createBuffer(_, length) {
      this.buffers++;
      return { getChannelData: () => new Float32Array(length) };
    }
    async resume() {
      this.state = "running";
    }
  }
  const old = globalThis.window;
  globalThis.window = { [webkit ? "webkitAudioContext" : "AudioContext"]: FakeContext };
  t.after(() => {
    if (old) globalThis.window = old;
    else delete globalThis.window;
  });
  const sound = await import("../lib/sound.js?" + encodeURIComponent(t.name));
  return { ...sound, contexts };
}

test("soundCount tracks every attempted cue, hover never starts audio and stays throttled", async (t) => {
  const { sound, tune, soundCount, contexts } = await fixture(t);
  sound("hover");
  tune("cutie", 0);
  sound("tap");
  assert.equal(soundCount(), 2);
  assert.equal(contexts.length, 0);
  tune("cozy", 0.55);
  window.navigator = { userActivation: { hasBeenActive: false } };
  sound("open");
  assert.equal(contexts.length, 0);
  window.navigator.userActivation.hasBeenActive = true;
  sound();
  const ctx = contexts[0],
    initial = ctx.sources.length;
  assert.ok(initial > 0);
  sound("hover");
  assert.equal(ctx.sources.length, initial);
  ctx.currentTime += 0.3;
  sound("hover");
  sound("hover");
  assert.equal(ctx.sources.length, 2 * initial);
  assert.equal(soundCount(), 7);
  assert.equal(contexts.length, 1);
});

test("all themes have distinct signatures and schedule their notes on the audio clock", async (t) => {
  const { sound, tune, contexts } = await fixture(t, true);
  const signatures = new Set();
  for (const theme of ["cozy", "cutie", "dark", "koi", "lunar", "cosmic", "light", "nature"]) {
    tune(theme, 0.55);
    const first = contexts[0]?.sources.length || 0;
    sound("done");
    const voices = contexts[0].sources.slice(first);
    assert.ok(voices.length >= 5);
    assert.ok(voices.some((v) => v.startTime > 0));
    assert.ok(voices.every((v) => v.endTime > v.startTime && v.endTime < 1.5));
    signatures.add(JSON.stringify(voices.map((v) => [v.type, v.frequency.events, v.startTime])));
  }
  assert.equal(signatures.size, 8);
  assert.ok(contexts[0].sources.some((v) => v.type === "noise" && v.loop));
  sound("win");
  assert.equal(contexts[0].buffers, 1);
  assert.equal(contexts.length, 1);
});

test("mute silences active and future notes, and unmuting does not replay them", async (t) => {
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
});

test("UI cues stay bounded and clean up on completion", async (t) => {
  const { sound, tune, contexts } = await fixture(t);
  tune("nature", 1);
  for (const cue of [
    "tap",
    "open",
    "back",
    "lift",
    "drop",
    "pin",
    "select",
    "add",
    "undo",
    "error",
    "theme",
    "win",
    "win",
  ]) {
    if (contexts[0]) contexts[0].currentTime += 0.5;
    const n = contexts[0]?.sources.length || 0;
    sound(cue);
    const sources = contexts[0].sources;
    assert.ok(sources.length > n);
    assert.ok(sources.filter((v) => !v.disconnected).length <= 24);
  }
  for (const source of contexts[0].sources) source.onended?.();
  assert.ok(contexts[0].sources.every((v) => v.disconnected && v.output.disconnected));
  contexts[0].state = "suspended";
  const before = contexts[0].sources.length;
  sound("hover");
  assert.equal(contexts[0].sources.length, before);
  sound("tap");
  assert.equal(contexts[0].state, "running");
});

test("only soft sine partials and filtered air play, with rounded attacks and decays to silence", async (t) => {
  const { sound, tune, contexts } = await fixture(t);
  for (const theme of ["cozy", "cutie", "dark", "koi", "lunar", "cosmic", "light", "nature"]) {
    tune(theme, 1);
    for (const cue of ["tap", "pin", "done", "win"]) {
      if (contexts[0]) contexts[0].currentTime += 2;
      const first = contexts[0]?.sources.length || 0;
      sound(cue);
      const { sources, filters } = contexts[0];
      assert.ok(sources.length > first);
      assert.equal(filters.filter((f) => f.type === "lowpass").length, 2);
      assert.ok(filters.every((f) => f.frequency.value < 1350));
      for (const voice of sources.slice(first)) {
        assert.ok(["noise", "sine"].includes(voice.type));
        const frequencies = voice.frequency.events.map((event) => event[1]);
        assert.ok(frequencies.every((f) => f > 0 && f < 1350));
        if (frequencies.length) assert.ok(Math.max(...frequencies) / Math.min(...frequencies) < 1.3);
        const events = (voice.type === "noise" ? voice.output.output : voice.output).gain.events;
        assert.equal(events[0][1], 0);
        assert.ok(events[3][2] - voice.startTime >= 0.011);
        assert.ok(events[3][1] < 0.05);
        assert.equal(events.at(-1)[1], 0);
      }
    }
  }
});

test("soft hover never suppresses taps, but rapid taps and overlapping reward flourishes are throttled", async (t) => {
  const { sound, soundCount, contexts } = await fixture(t);
  sound("tap");
  const ctx = contexts[0];
  const tapPeak = ctx.sources[0].output.gain.events[3][1];
  ctx.currentTime = 0.3;
  sound("hover");
  assert.ok(ctx.sources[3].output.gain.events[3][1] < tapPeak * 0.2);
  sound("tap");
  const played = ctx.sources.length;
  assert.equal(played, 9);
  for (let i = 0; i < 25; i++) {
    ctx.currentTime += 0.003;
    sound("tap");
  }
  assert.equal(ctx.sources.length, played);
  sound("done");
  const notes = ctx.sources.length;
  assert.ok(notes > played);
  ctx.currentTime += 0.16;
  sound("tap");
  sound("done");
  assert.equal(ctx.sources.length, notes);
  assert.equal(soundCount(), 31);
});

test("optional sound never blocks interaction when audio is unavailable", async (t) => {
  const { sound, soundCount } = await fixture(t);
  window.AudioContext = class {
    constructor() {
      throw new Error("blocked");
    }
  };
  assert.doesNotThrow(() => sound("select"));
  delete window.AudioContext;
  assert.doesNotThrow(() => sound("hover"));
  delete globalThis.window;
  assert.doesNotThrow(() => sound());
  assert.equal(soundCount(), 3);
});
