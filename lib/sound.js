// Each theme has its own pitch, timbre, release and interval pattern.
const banks = {
  cozy: [523, "sine", 0.26, [1, 1.25, 1.5, 2]],
  cutie: [698, "sine", 0.19, [1, 1.5, 2, 1.5, 2.5]],
  dark: [330, "triangle", 0.14, [1, 1.5, 2, 3]],
  nature: [440, "sine", 0.38, [1, 1.125, 1.5, 2]],
  lunar: [392, "square", 0.1, [1, 1.2, 1.5, 2, 2.4]],
  koi: [587, "sine", 0.31, [1, 1.335, 2]],
  light: [392, "sine", 0.56, [1, 1.25, 1.5, 2, 2.5]],
};
let ctx,
  level = 0.55,
  theme = "cozy";
export function tune(t, v) {
  theme = t;
  level = v;
}
export function sound(action = "tap") {
  if (!level || typeof window === "undefined" || !window.AudioContext) return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    const [root, wave, decay, chord] = banks[theme] || banks.cozy;
    const notes = {
      tap: [0.84],
      lift: [1, 1.25],
      drop: [1.25, 1],
      undo: [1.5, 1, 0.75],
      done: chord,
      win: [...chord, 2, 3],
      theme: chord.slice(0, 3),
    }[action] || [1];
    const play = (freq, start, len, gain) => {
      const source = ctx.createOscillator(),
        env = ctx.createGain();
      source.type = wave;
      source.frequency.setValueAtTime(freq, start);
      if (theme === "koi" || theme === "cutie")
        source.frequency.exponentialRampToValueAtTime(freq * 1.22, start + 0.065);
      env.gain.setValueAtTime(0, start);
      env.gain.linearRampToValueAtTime(gain * level, start + 0.008);
      env.gain.exponentialRampToValueAtTime(0.0001, start + len);
      source.connect(env).connect(ctx.destination);
      source.start(start);
      source.stop(start + len + 0.01);
    };
    notes.forEach((ratio, i) => {
      const start = ctx.currentTime + i * (theme === "lunar" ? 0.063 : 0.084);
      const len = action === "tap" ? 0.075 : decay;
      play(root * ratio, start, len, wave === "square" ? 0.038 : 0.13);
      if (theme === "cozy" || theme === "light") play(root * ratio * 2.01, start, len * 0.65, 0.025);
    });
  } catch {
    /* Audio is optional, including on browsers with playback disabled. */
  }
}
