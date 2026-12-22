const { test, expect } = require("@playwright/test");

const day = "2026-09-11";
const name = (page, label) => page.getByRole("button", { name: label, exact: true });
const row = (page, id) => page.locator('[data-row="' + id + '"]');
const active = (page) => page.locator(".agenda [data-group] .task-title");
const initial = () =>
  ["Chuẩn bị bản vẽ", "Chốt TVC", "Xem lại video", "Tưới cây", "Đi bộ"].map((name, i) => ({
    id: String(i),
    name,
    taskType: ["💼 Works", "💻 Parttime", "🧹 Chore", "👨‍👩‍👧 Family", "🏥 Health"][i],
    priority: i === 1 ? ["🔴 Urgent", "🟡 Important"] : [],
    project: [],
    planTier: i === 2 ? "must" : null,
    planOrder: i * 1024,
    date: day,
    session: i === 3 ? "🌙 Tối" : "🌅 Sáng",
    done: i === 4,
  }));
async function setup(page, tasks = initial()) {
  const writes = [];
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.clock.setFixedTime(new Date(day + "T05:00:00Z"));
  await page.addInitScript(() => localStorage.setItem("dat-volume", "0"));
  await page.route("**/api/**", async (route) => {
    const req = route.request(),
      path = new URL(req.url()).pathname;
    const send = (json) => route.fulfill({ json });
    if (path === "/api/tasks") return send({ tasks, mode: "snapshot", syncedAt: day + "T05:00:00Z" });
    if (path === "/api/verse") return send({ en: "Love", vi: "Hãy làm mọi việc vì yêu thương." });
    if (path === "/api/mood") return send({ moods: {} });
    if (path === "/api/plan") {
      const body = req.postDataJSON();
      writes.push(body);
      for (const { id, order } of body.orders) tasks.find((t) => t.id === id).planOrder = order;
      for (const { id, session } of body.sessions) tasks.find((t) => t.id === id).session = session;
      return send({
        ok: true,
        results: [...new Set([...body.orders, ...body.sessions].map((t) => t.id))].map((id) => ({
          id,
          ok: true,
        })),
      });
    }
    errors.push(path);
    return send({});
  });
  await page.goto("/");
  await expect(active(page)).toHaveCount(4);
  return { writes, errors };
}

test("seven original themes load on a narrow phone and keep the list in the first viewport", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const { errors } = await setup(page);
  for (const label of ["Cutie", "Electric Blue", "Lunar Arcade", "Koi Pond", "Nature", "Sacred", "Cozy"]) {
    await name(page, "Đổi giao diện").click();
    await name(page, label).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect
      .poll(() => page.locator(".scenery img").evaluate((img) => img.naturalWidth))
      .toBeGreaterThan(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
    await expect(active(page).first()).toBeInViewport();
    expect(await page.locator(".verse-line").evaluate((el) => el.clientHeight)).toBeLessThan(32);
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await page.locator(".twinkles").evaluate((el) => getComputedStyle(el).display)).toBe("none");
  expect(errors).toEqual([]);
});

test("daily, monthly and yearly charts count only done tasks and highlight stronger days", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const data = initial();
  data.push({ ...data[0], date: "2026-09-07", id: "5", done: true });
  const { errors } = await setup(page, data);
  await name(page, "Thống kê").click();
  const chart = page.locator("[data-period]");
  await expect(chart.locator("button")).toHaveCount(7);
  await expect(chart.locator("[data-high=true]")).toHaveCount(2);
  await name(page, "Đã xong").click();
  await expect(chart.locator("b")).toHaveText(["1", "1"]);
  await name(page, "Điểm").click();
  await name(page, "Tháng").click();
  await expect(chart.locator("button")).toHaveCount(30);
  await name(page, "Năm").click();
  await expect(chart.locator("button")).toHaveCount(12);
  await chart.locator("button").nth(8).click();
  await expect(chart).toHaveAttribute("data-period", "month");
  await chart.locator("button").nth(10).click();
  await name(page, "Kế hoạch").click();
  await expect(active(page)).toHaveCount(4);
  expect(errors).toEqual([]);
});

test("pointer reordering, cancel, cross-session drop and category retention", async ({ page }) => {
  await page.setViewportSize({ width: 1300, height: 1050 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const { writes, errors } = await setup(page);
  await expect(active(page)).toHaveText(["Xem lại video", "Chốt TVC", "Chuẩn bị bản vẽ", "Tưới cây"]);
  await expect(row(page, 1).locator(".urgent")).toBeVisible();
  await expect(row(page, 1).locator(".important")).toBeVisible();
  await expect(row(page, 4).locator(".type-tag")).toHaveText("Sức khỏe");
  await page.getByLabel("Sắp xếp", { exact: true }).selectOption("session");
  const point = async (id) => {
    const r = await row(page, id).locator(".grip").boundingBox();
    return [r.x + 12, r.y + r.height / 2];
  };
  const [x, y] = await point(0);
  const [x2, y2] = await point(1);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x2, y2 + 12, { steps: 4 });
  await expect(page.locator(".flying")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect(page.locator(".flying")).toHaveCount(0);
  expect(writes).toHaveLength(0);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x2, y2 + 12, { steps: 3 });
  await page.mouse.up();
  await expect(active(page).first()).toHaveText("Chốt TVC");
  await expect.poll(() => writes.length).toBe(1);
  expect(writes[0].orders).toHaveLength(1);
  await page.mouse.move(...(await point(0)));
  await page.mouse.down();
  await page.mouse.move(...(await point(3)), { steps: 4 });
  await page.mouse.up();
  await expect.poll(() => writes[1]?.sessions).toEqual([{ id: "0", session: "🌙 Tối" }]);
  expect(errors).toEqual([]);
});

test.describe("touch gestures", () => {
  test.use({ hasTouch: true, isMobile: true });
  test("touch drag keeps a single evening list anchored when empty sessions appear", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const { writes } = await setup(
      page,
      initial().map((t) => ({ ...t, session: "🌙 Tối" })),
    );
    await page.getByLabel("Sắp xếp", { exact: true }).selectOption("session");
    const session = await page.context().newCDPSession(page);
    const touch = async (type, x, y) =>
      session.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
    // Switching to manual order moves the first card from last to first.
    // Use the final coordinates, including on fast CI runners.
    const handle = row(page, 0).locator(".grip");
    await page.evaluate(() => document.fonts.ready);
    await row(page, 0).evaluate(async (el) => {
      await Promise.allSettled(el.getAnimations().map((a) => a.finished));
    });
    await handle.click({ trial: true });
    const r = await handle.boundingBox();
    await touch("touchStart", r.x + 10, r.y + 20);
    await touch("touchMove", r.x + 10, r.y + 45);
    await expect(page.locator(".flying")).toBeVisible();
    await touch("touchEnd");
    await expect(page.locator(".flying")).toHaveCount(0);
    expect(writes).toHaveLength(0);
    await touch("touchStart", r.x + 10, r.y + 20);
    await touch("touchMove", r.x + 10, r.y + 110);
    await touch("touchEnd");
    await expect(active(page).first()).toHaveText("Chốt TVC");
    await expect.poll(() => writes[0]?.sessions).toEqual([]);
  });
});
