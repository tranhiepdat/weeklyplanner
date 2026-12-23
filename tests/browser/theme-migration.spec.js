const { test, expect } = require("@playwright/test");

const replacements = {
  azure: "trail",
  signal: "tide",
  dark: "lime",
  lunar: "peach",
  koi: "cosmic",
  aura: "cosmic",
  radar: "cosmic",
  flight: "cosmic",
  cozy: "radish",
};
const active = [
  "trail",
  "tide",
  "lime",
  "haze",
  "peach",
  "cosmic",
  "radish",
  "apple",
  "meadow",
  "ribbon",
  "cutie",
  "light",
  "nature",
];

test("retired preferences resolve before paint and lead to a single active theme", async ({ page }) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (request) => {
    const asset = new URL(request.url()).pathname.match(/\/([a-z]+)\.svg$/);
    if (asset && Object.hasOwn(replacements, asset[1])) errors.push(asset[0]);
  });
  await page.route("**/api/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    const data = {
      "/api/tasks": { tasks: [], mode: "snapshot", syncedAt: new Date().toISOString() },
      "/api/verse": { en: "Love", vi: "Hãy làm mọi việc vì yêu thương." },
      "/api/mood": { moods: {} },
      "/api/projects": { projects: [] },
    };
    return route.fulfill({ json: data[path] || {} });
  });
  await page.addInitScript(() => {
    const key = new URL(location.href).searchParams.get("saved");
    if (key) localStorage.setItem("dat-theme", key);
    localStorage.setItem("dat-volume", "0");
    const observer = new MutationObserver(() => {
      if (document.documentElement?.dataset.skin) {
        window.firstSkin = document.documentElement.dataset.skin;
        observer.disconnect();
      }
    });
    observer.observe(document, { subtree: true, attributes: true, attributeFilter: ["data-skin"] });
  });

  for (const [saved, current] of [
    ...Object.entries(replacements),
    ["cosmic", "cosmic"],
    ["radish", "radish"],
    ["meadow", "meadow"],
  ]) {
    await page.goto("/?saved=" + saved);
    await expect(page.locator(".scenery img")).toHaveAttribute("src", "/scenes/" + current + ".svg");
    expect(await page.evaluate(() => [window.firstSkin, localStorage.getItem("dat-theme")])).toEqual([
      current,
      current,
    ]);
  }
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-skin", "meadow");
  await page.locator(".palette").click();
  expect(
    await page.locator(".theme-sample").evaluateAll((nodes) => nodes.map((n) => n.dataset.skin)),
  ).toEqual(active);
  await expect(page.locator(".theme-sample[aria-pressed=true]")).toHaveAttribute("data-skin", "meadow");
  await expect(page.getByRole("button", { name: /^(Cozy|Skyline|Orbit FM|Aura)$/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Apple Picnic", exact: true }).click();
  await expect(page.locator(".scenery img")).toHaveAttribute("src", "/scenes/radish.svg");
  await page.locator(".scenery").click();
  for (const key of ["radish", "apple", "meadow", "ribbon", "radish"]) {
    await expect(page.locator(".postcard")).toHaveAttribute("data-skin", key);
    await page.keyboard.press("ArrowRight");
  }
  expect(errors).toEqual([]);
});
