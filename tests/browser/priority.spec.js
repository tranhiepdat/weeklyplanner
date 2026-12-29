const { test, expect } = require("@playwright/test");
const { TASK_TYPES } = require("../../lib/catalog");
const { themes, inCollection, isWellbeing } = require("../../lib/skin");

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

function sampleTasks() {
  const jobs = [
    ["urgent", "Xuất video", [urgent]],
    ["important", "Duyệt storyboard", [important]],
    ["both", "Gửi bản cuối", [urgent, important]],
    ["ordinary", "Kiểm tra âm thanh", []],
    ["finished", "Sửa ánh sáng", [urgent, important], true],
    ["control", "Sửa màu", [], true],
  ];
  return jobs.map(([id, name, priority, done = false], i) => ({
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
}

async function open(page, reducedMotion = "reduce", tasks = sampleTasks()) {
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
    if (path === "/api/plan") {
      const results = route.request().postDataJSON().tiers.map(({ id, tier }) => {
        const patch = { planTier: tier };
        Object.assign(tasks.find((task) => task.id === id), patch);
        return { id, ok: true, patch };
      });
      return send({ ok: true, results });
    }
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

test("theme priority colors stay distinct at rest and move once on interaction", async ({ page }) => {
  const updates = await open(page, "no-preference");
  await expect(stripe(page, "ordinary")).toHaveCount(0);
  const active = stripe(page, "both");
  const colors = new Set();
  for (const id of ["urgent", "important", "both"]) {
    const layer = stripe(page, id);
    await expect(layer).toHaveAttribute("aria-hidden", "true");
    await expect(layer).toHaveCSS("pointer-events", "none");
    const style = await layer.evaluate(pattern);
    expect(style.color).toBeTruthy();
    colors.add(style.color);
    expect(style.background).toContain("repeating-linear-gradient");
    expect(style.animation).toBe("none");
    expect(style.opacity).toBeGreaterThan(0);
  }
  expect(colors.size).toBe(3);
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

test("priority separates pinned types within each session and keeps ordinary tasks together", async ({ page }) => {
  const [work, part, freelance, health] = TASK_TYPES;
  const tasks = [freelance, health, work, part, "Personal", freelance, work, health].map((taskType, i) => ({
    ...sampleTasks()[0],
    id: String(i),
    name: "Việc " + i,
    session: "🌅 Sáng",
    taskType,
    planTier: i < 6 ? "must" : null,
    priority: i === 5 || i === 7 ? [urgent, important] : [],
    planOrder: i,
  }));
  tasks.push(
    ...tasks.slice(0, 3).map((task) => ({ ...task, done: true, id: "done-" + task.id })),
    { ...tasks[0], session: "🌙 Tối", id: "evening" },
  );
  await open(page, "reduce", tasks);
  const morning = page.locator('.agenda [data-group="0"]');
  const labels = morning.locator(".pin-label");
  await expect(labels).toHaveText(["Công việc1", "Part-time2", "FREELANCE2", "Sức khỏe1"]);
  await expect(morning.locator(".task-title")).toHaveText([2, 3, 4, 5, 0, 1, 7, 6].map((i) => "Việc " + i));
  await expect(page.locator('.agenda [data-group="2"] .pin-label')).toHaveCount(0);
  await expect(page.locator('.agenda [data-done-session="0"] .pin-label')).toHaveCount(3);
  await page.setViewportSize({ width: 390, height: 844 });
  await card(page, "3").locator(".pin").click();
  await expect(labels.nth(1)).toHaveAccessibleName("Part-time · 1 việc ghim");
  await card(page, "4").locator(".pin").click();
  await expect(labels).toHaveCount(3);
  const sort = page.getByLabel("Sắp xếp", { exact: true });
  for (const mode of ["type", "session"]) {
    await sort.selectOption(mode);
    await expect(page.locator(".pin-label")).toHaveCount(0);
  }
  await sort.selectOption("priority");
  await expect(labels).toHaveCount(3);
});

test("pinned gradients distinguish category and priority with motion reduced", async ({ page }) => {
  const tasks = sampleTasks().map((task) => ({ ...task, session: "🌅 Sáng", planTier: "must" }));
  tasks.push({ ...tasks[2], id: "other", name: "Gửi bản nháp", taskType: TASK_TYPES[1] });
  const updates = await open(page, "reduce", tasks);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator(".board-wide")).toHaveCount(0);
  const colors = new Set();
  for (const id of ["ordinary", "urgent", "important", "both", "other"]) {
    const layer = card(page, id).locator(".pin-gradient");
    await expect(layer).toHaveCSS("pointer-events", "none");
    const style = await layer.evaluate(pattern);
    expect(style.background).toContain("gradient(");
    expect(style.animation).toBe("none");
    colors.add(style.background);
  }
  expect(colors.size).toBe(5);
  await expect(page.locator(".completed .pin-gradient")).toHaveCount(0);
  const row = card(page, "both");
  const star = row.locator(".pin-star");
  await expect(star).toBeVisible();
  const corner = await star.evaluate((s) => {
    const mark = s.getBoundingClientRect();
    const card = s.parentElement.getBoundingClientRect();
    return Math.max(Math.abs(card.right - mark.right), Math.abs(card.top - mark.top));
  });
  expect(corner).toBeLessThan(13);
  await expect(star).toHaveCSS("pointer-events", "none");
  await expect(star).toHaveCSS("animation-name", "none");
  await row.locator(".pin").click();
  await expect(star).toHaveCount(0);
  await expect(row.locator(".pin-gradient")).toHaveCount(0);
  await expect(stripe(page, "both")).toBeVisible();
  await row.locator(".pin").click();
  await expect(star).toBeVisible();
  await expect(row.locator(".pin-gradient")).toBeVisible();
  await row.locator(".task-title").click();
  await expect(row).toHaveClass(/completed/);
  await expect(star).toHaveCount(0);
  await expect(row.locator(".pin-gradient")).toHaveCount(0);
  await expect.poll(() => updates).toEqual([{ id: "both", done: true }]);
});

test("visible pin gradients respect the background motion switch", async ({ page }) => {
  const tasks = sampleTasks();
  tasks[0].planTier = "must";
  await open(page, "no-preference", tasks);
  const layer = card(page, "urgent").locator(".pin-gradient");
  const star = card(page, "urgent").locator(".pin-star");
  await expect(star).toBeVisible();
  await expect(star).not.toHaveCSS("animation-name", "none");
  const animation = async () => (await layer.evaluate(pattern)).animation;
  await expect.poll(animation).toBe("pin-drift");
  const gradient = (await layer.evaluate(pattern)).background;
  await page.locator(".palette").click();
  await page.getByRole("checkbox", { name: "Chuyển động nền" }).uncheck();
  await page.keyboard.press("Escape");
  await expect.poll(animation).toBe("none");
  await expect(star).toHaveCSS("animation-name", "none");
  expect((await layer.evaluate(pattern)).background).toBe(gradient);
});

test("card fills distinguish category and priority across all themes on phones and desktop", async ({
  page,
}) => {
  // Keep the session fixed so a lane tint cannot pass for a category or priority fill.
  const levels = [[], [urgent], [important], [urgent, important]];
  const states = [...levels, []];
  const categories = [...TASK_TYPES, null];
  const tasks = categories.flatMap((taskType, type) =>
    states.map((priority, state) => ({
      id: `${type}-${state}`,
      name: `${taskType} ${state}`,
      taskType,
      priority,
      done: state === levels.length,
      session: "🌅 Sáng",
      date: today,
      project: [],
    })),
  );
  await open(page, "reduce", tasks);
  // The picker and layouts are exercised in visual.spec.js. Measure every
  // palette in one pass here without reloading the scene for each swatch.
  const skins = Object.keys(themes).map((key) => [key, inCollection(key), isWellbeing(key)]);
  for (const width of [360, 1260]) {
    await page.setViewportSize({ width, height: 780 });
    await expect(page.locator(".board-wide")).toHaveCount(width === 1260 ? 1 : 0);
    const palettes = await page.locator(".agenda [data-row]").evaluateAll((cards, skins) => {
      const root = document.documentElement;
      return skins.map(([key, collection, wellbeing]) => {
        root.dataset.skin = key;
        root.toggleAttribute("data-collection", collection);
        root.toggleAttribute("data-wellbeing", wellbeing);
        return Object.fromEntries(cards.map((el) => [el.dataset.row, getComputedStyle(el).backgroundColor]));
      });
    }, skins);
    for (const [index, fills] of palettes.entries()) {
      const description = skins[index][0] + " at " + width + "px";
      expect(Object.keys(fills), description).toHaveLength(tasks.length);
      expect(Object.values(fills), description).not.toContain("rgba(0, 0, 0, 0)");
      const matrix = categories.map((_, type) => states.map((_, state) => fills[`${type}-${state}`]));
      // Each type has four distinct active levels plus a solid completed fill.
      expect(
        matrix.map((row) => new Set(row).size),
        description,
      ).toEqual(categories.map(() => states.length));
      expect(
        states.map((_, state) => new Set(matrix.map((row) => row[state])).size),
        description,
      ).toEqual(states.map(() => categories.length));
    }
    expect(new Set(palettes.map((fills) => JSON.stringify(fills))).size).toBe(skins.length);
  }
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

test("Cosmic and classic themes identify the exact hovered control and keyboard focus without moving the card", async ({
  page,
}) => {
  await open(page);
  const palette = page.locator(".palette");
  const active = card(page, "both");
  for (const skin of ["cosmic", "cutie", "light", "nature"]) {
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
