const { test, expect } = require("@playwright/test");

const today = "2026-09-11";
const urgent = "🔴 Urgent";
const important = "🟡 Important";
const card = (page, id) => page.locator(`.agenda [data-row="${id}"]`);
const stripe = (page, id) => card(page, id).locator(".priority-stripes");
const pattern = (el) => {
  const s = getComputedStyle(el, "::before");
  return {
    color: s.getPropertyValue("--priority-color").trim(),
    background: s.backgroundImage,
    opacity: Number(s.opacity),
    transform: s.transform,
    animation: s.animationName,
    iterations: s.animationIterationCount,
  };
};

async function open(page, reducedMotion = "reduce") {
  const jobs = [
    ["urgent", "Xuất video", [urgent]],
    ["important", "Duyệt storyboard", [important]],
    ["both", "Gửi bản cuối", [urgent, important]],
    ["ordinary", "Kiểm tra âm thanh", []],
    ["finished", "Sửa ánh sáng", [urgent, important], true],
    ["control", "Sửa màu", [], true],
  ];
  const tasks = jobs.map(([id, name, priority, done = false], i) => ({
    id,
    name,
    priority,
    done,
    taskType: "💼 Works",
    project: ["TVC"],
    date: today,
    planOrder: i,
    planTier: null,
    session: ["🌅 Sáng", "🏢 Office (11–7h)", "🌙 Tối"][i % 3],
  }));
  const updates = [];
  const syncedAt = today + "T03:00:00Z";
  await page.clock.setFixedTime(new Date(syncedAt));
  await page.setViewportSize({ width: 1260, height: 980 });
  await page.emulateMedia({ reducedMotion });
  await page.addInitScript(() => localStorage.setItem("dat-volume", "0"));
  await page.route("**/api/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    const send = (json) => route.fulfill({ json });
    if (path === "/api/tasks") return send({ tasks, syncedAt, mode: "snapshot" });
    if (path === "/api/projects") return send({ projects: ["TVC"] });
    if (path === "/api/verse") return send({ vi: "Hãy làm mọi việc vì yêu thương.", en: "Love." });
    if (path === "/api/mood") return send({ moods: {} });
    if (path === "/api/update") {
      const body = route.request().postDataJSON();
      updates.push(body);
      return send({
        ok: true,
        task: Object.assign(
          tasks.find((t) => t.id === body.id),
          body,
        ),
      });
    }
    throw new Error("Unexpected API call " + path);
  });
  await page.goto("/");
  await expect(page.locator(".agenda [data-row]")).toHaveCount(tasks.length);
  await page.evaluate(() => document.fonts.ready);
  return updates;
}

test("red, yellow and orange priorities stay still at rest and move once on interaction", async ({
  page,
}) => {
  const updates = await open(page, "no-preference");
  await expect(stripe(page, "ordinary")).toHaveCount(0);
  const active = stripe(page, "both");
  for (const [id, color] of [
    ["urgent", "#ff3449"],
    ["important", "#ffd000"],
    ["both", "#ff7714"],
  ]) {
    const layer = stripe(page, id);
    await expect(layer).toHaveAttribute("aria-hidden", "true");
    await expect(layer).toHaveCSS("pointer-events", "none");
    const style = await layer.evaluate(pattern);
    expect(style.color).toBe(color);
    expect(style.background).toContain("repeating-linear-gradient");
    expect(style.animation).toBe("none");
    expect(style.opacity).toBeGreaterThan(0);
  }
  const before = await active.evaluate(pattern);
  await card(page, "both").locator(".important").hover();
  const hover = await active.evaluate(pattern);
  expect(hover.animation).toContain("priority-flow");
  expect(hover.iterations).toBe("1");
  await expect.poll(async () => (await active.evaluate(pattern)).transform).toBe("none");
  const finished = await stripe(page, "finished").evaluate(pattern);
  expect(finished.opacity).toBeGreaterThan(0);
  expect(finished.opacity).toBeLessThan(before.opacity);
  expect(finished.animation).toBe("none");

  // The label under the decoration must still receive the click exactly once.
  await card(page, "both").locator(".important").click();
  await expect(page.locator('.completed-group [data-row="both"] .priority-stripes')).toBeVisible();
  await expect.poll(() => updates).toEqual([{ id: "both", done: true }]);
});

test("reduced motion keeps static diagonal bands, category fills and working grips", async ({ page }) => {
  const updates = await open(page);
  const active = card(page, "both");
  const band = await stripe(page, "both").evaluate(pattern);
  expect(band.background).toContain("repeating-linear-gradient");
  expect(band.animation).toBe("none");
  expect(band.transform).toBe("none");
  const box = await active.locator(".grip").boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + 45, box.y + box.height / 2, { steps: 5 });
  await expect(page.locator(".task.flying .priority-stripes")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect(page.locator(".task.flying")).toHaveCount(0);
  await active.locator(".task-title").click();
  await expect(active).toHaveClass(/completed/);
  const background = (el) => getComputedStyle(el).backgroundColor;
  expect(await active.evaluate(background)).toBe(await card(page, "control").evaluate(background));
  expect((await stripe(page, "both").evaluate(pattern)).animation).toBe("none");
  await page.setViewportSize({ width: 360, height: 780 });
  await expect(page.locator(".board-wide")).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
  await expect.poll(() => updates).toEqual([{ id: "both", done: true }]);
});

test("all skins identify the exact hovered control and keyboard focus without moving the card", async ({
  page,
}) => {
  await open(page);
  const palette = page.locator(".palette");
  const active = card(page, "both");
  for (const skin of ["cozy", "cutie", "dark", "koi", "nature", "lunar", "light", "cosmic", "azure", "signal"]) {
    await palette.click();
    await page.locator(`.theme-sample[data-skin="${skin}"]`).click();
    await expect(page.locator("html")).toHaveAttribute("data-skin", skin);
    await page.evaluate(() => document.fonts.ready);
    await palette.hover();
    await expect(palette).toHaveCSS("outline-style", "solid");
    const before = await active.boundingBox();
    await active.locator(".pin").hover();
    await expect(active).toHaveCSS("outline-style", "solid");
    await expect(active.locator(".pin")).toHaveCSS("outline-style", "solid");
    expect(await active.boundingBox()).toEqual(before);
    await page.mouse.move(0, 0);
    await active.locator(".grip").press("Tab");
    await expect(active.getByRole("checkbox")).toBeFocused();
    await expect(active.getByRole("checkbox")).toHaveCSS("outline-style", "solid");
    await expect(active).toHaveCSS("outline-style", "solid");
    await expect(active.locator(".pin")).toHaveCSS("outline-style", "none");
    expect(await active.boundingBox()).toEqual(before);
  }
});
