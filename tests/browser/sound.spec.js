const { test, expect } = require("@playwright/test");

test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });

test("theme previews leave day sounds intact, choosing a theme persists its sound and mute silences it", async ({
  page,
}) => {
  await page.route("**/api/**", (route) => {
    const data = {
      "/api/tasks": { tasks: [], mode: "snapshot", syncedAt: new Date().toISOString() },
      "/api/projects": { projects: [] },
      "/api/mood": { moods: {} },
      "/api/verse": { en: "Love", vi: "Hãy yêu thương." },
    };
    return route.fulfill({ json: data[new URL(route.request().url()).pathname] || {} });
  });
  await page.addInitScript(() => {
    localStorage["dat-theme"] ??= "trail";
    localStorage["dat-volume"] ??= "0.25";
    window.sounds = [];
    // Observe real audio sources. Compare PCM energy in short windows, independent of pitch variation.
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      start.apply(this, args);
      window.audio = this.context;
      window.lastSound = this.context.currentTime;
      const pcm = this.buffer.getChannelData(0);
      const energy = Array(16).fill(0);
      for (let i = 0; i < pcm.length; i++) energy[Math.floor((i * energy.length) / pcm.length)] += pcm[i] ** 2;
      window.sounds.push(energy);
    };
  });
  const button = (name) => page.getByRole("button", { name, exact: true });
  const day = page.locator(".days button").nth(2);
  async function tap(control) {
    // Let the audio clock clear the app's rapid-tap guard before the next independent gesture.
    await page.waitForFunction(() => !window.audio || window.audio.currentTime - window.lastSound > 0.2);
    await page.evaluate(() => (window.sounds = []));
    await control.tap();
  }
  async function listen(control) {
    await tap(control);
    await page.waitForFunction(() => window.sounds.some((bins) => bins.some((x) => x > 0)));
    return page.evaluate(() => window.sounds);
  }

  await page.goto("/");
  const forest = await listen(day);
  await button("Đổi giao diện").tap();
  const cue = page.getByLabel("Âm nghe thử");
  await expect(cue).toHaveValue("done");
  const preview = await listen(button("Nghe thử Forest Walk"));
  expect(await listen(button("Nghe thử Still Water"))).not.toEqual(preview);
  await cue.selectOption("select");
  const waterPreview = await listen(button("Nghe thử Still Water"));
  await expect(button("Forest Walk")).toHaveAttribute("aria-pressed", "true");
  await button("Đóng").tap();
  expect(await listen(day)).toEqual(forest);

  await button("Đổi giao diện").tap();
  await button("Still Water").tap();
  const water = await listen(day);
  expect(water).toEqual(waterPreview);
  expect(water).not.toEqual(forest);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-skin", "tide");
  expect(await listen(day)).toEqual(water);

  await button("Âm lượng 25%").tap();
  await expect(button("Âm lượng 0%")).toBeVisible();
  await tap(day);
  await button("Đổi giao diện").tap();
  await expect(button("Nghe thử Forest Walk")).toBeDisabled();
  expect(await page.evaluate(() => window.sounds)).toEqual([]);
});
