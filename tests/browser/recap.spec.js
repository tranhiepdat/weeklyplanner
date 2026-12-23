const { test, expect } = require("@playwright/test");
const { SESSIONS } = require("../../lib/catalog");

const date = "2026-09-10";
const today = "2026-09-11";
const button = (scope, name) => scope.getByRole("button", { name, exact: true });

async function openPastDay(page, { skin, pending = false, mixedTypes = false }) {
  const syncedAt = today + "T05:00:00Z";
  const tasks = [...SESSIONS, null].map((session, i) => ({
    id: String(i),
    name: ["Đọc sách", "Duyệt video", "Đi bộ", "Gọi điện"][i],
    done: true,
    date,
    session,
    taskType: "💼 Works",
    priority: [],
    project: [],
  }));
  tasks.push({ ...tasks[0], id: "today", date: today });
  if (mixedTypes) {
    for (const day of [date, today]) {
      const morning = tasks.find((task) => task.date === day && task.session === SESSIONS[0]);
      morning.planOrder = 3;
      tasks.push(
        { ...morning, id: day + "-health", name: "Nghỉ mắt", taskType: "🏥 Health", planOrder: 1 },
        { ...morning, id: day + "-part", name: "Gửi file", taskType: "Personal", planOrder: 2 },
      );
    }
  }
  // Work intentionally backdated today is exempt from overnight rollover.
  if (pending)
    tasks.push({ ...tasks[0], id: "pending", name: "Gửi bài", done: false, lastEditedTime: syncedAt });
  await page.clock.setFixedTime(new Date(syncedAt));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript((skin) => {
    localStorage.setItem("dat-theme", skin);
    localStorage.setItem("dat-volume", "0");
  }, skin);
  await page.route("**/api/**", (route) => {
    const request = route.request();
    const send = (json) => route.fulfill({ json });
    const byId = (id) => tasks.find((task) => task.id === id);
    const path = new URL(request.url()).pathname;
    if (path === "/api/tasks") return send({ tasks, mode: "snapshot", syncedAt });
    if (path === "/api/verse") return send({ vi: "Hãy vui mừng.", en: "Rejoice." });
    if (path === "/api/projects") return send({ projects: [] });
    if (path === "/api/mood") return send({ moods: {} });
    if (path === "/api/update") {
      const patch = request.postDataJSON();
      return send({ ok: true, task: Object.assign(byId(patch.id), patch) });
    }
    if (path === "/api/plan") {
      const { sessions, orders } = request.postDataJSON();
      for (const { id, session } of sessions) byId(id).session = session;
      for (const { id, order } of orders) byId(id).planOrder = order;
      const ids = new Set([...sessions, ...orders].map(({ id }) => id));
      return send({ ok: true, results: [...ids].map((id) => ({ id, ok: true })) });
    }
    throw new Error("Unexpected request " + path);
  });
  await page.goto("/");
  await expect(page.locator('[data-row="today"]')).toBeVisible({ timeout: 15000 });
  await expect(page.locator(".agenda [data-recap]")).toHaveCount(0);
  await button(page, "Thứ Năm " + date).click();
  const board = page.locator(".agenda .board[data-recap]");
  await expect(board).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  return board;
}

test("type sorting applies inside completed sessions on past days and today, including after reload", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 940 });
  await openPastDay(page, { skin: "cosmic", mixedTypes: true });
  const sort = page.getByLabel("Sắp xếp", { exact: true });
  const morning = page.locator('.agenda [data-done-session="0"] .task-title');
  const manually = ["Nghỉ mắt", "Gửi file", "Đọc sách"];
  const byType = ["Đọc sách", "Gửi file", "Nghỉ mắt"];
  await sort.selectOption("session");
  await expect(morning).toHaveText(manually);
  await sort.selectOption("type");
  await expect(morning).toHaveText(byType);
  await expect(page.locator('.agenda [data-done-session="1"] .task-title')).toHaveText(["Duyệt video"]);
  await button(page, "Thứ Sáu " + today).click();
  await expect(page.locator(".agenda [data-recap]")).toHaveCount(0);
  await expect(morning).toHaveText(byType);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await expect(sort).toHaveValue("type");
  await expect(morning).toHaveText(byType);
  await button(page, "Thứ Năm " + date).click();
  await expect(page.locator(".agenda [data-recap]")).toBeVisible();
  await expect(morning).toHaveText(byType);
  await sort.selectOption("session");
  await expect(morning).toHaveText(manually);
});

test("a completed past day uses the board for three sessions and keeps unscheduled work", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 940 });
  const board = await openPastDay(page, { skin: "cosmic" });
  const done = board.locator(".completed-group");
  await expect(board.locator(".column-empty")).toHaveCount(0);
  await expect(board.locator(".recap-adds button")).toHaveCount(3);
  await expect(done.locator(".done-summary h4")).toHaveText(["Sáng", "Chiều", "Tối", "Chưa xếp buổi"]);
  const boxes = await done
    .locator(".done-session")
    .evaluateAll((nodes) => nodes.map((n) => n.getBoundingClientRect().toJSON()));
  expect(boxes[0].top).toBe(boxes[1].top);
  expect(boxes[1].top).toBe(boxes[2].top);
  expect(boxes[1].left).toBeGreaterThan(boxes[0].right);
  expect(boxes[2].left).toBeGreaterThan(boxes[1].right);
  expect(boxes[3].top).toBeGreaterThanOrEqual(boxes[0].bottom);
  expect((await done.boundingBox()).width).toBeGreaterThan((await board.boundingBox()).width * 0.96);
  await done.locator(".done-toggle").click();
  await expect(done.locator(".task")).toHaveCount(0);
  await done.locator(".done-toggle").click();
  await expect(done.locator(".task")).toHaveCount(4);
  await button(board, "Thêm việc vào Office").click();
  const modal = page.getByRole("dialog");
  await expect(modal.locator("#due")).toHaveValue(date);
  await expect(button(modal, SESSIONS[1])).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 360, height: 800 });
  await expect(board.locator(".done-columns, .empty")).toHaveCount(0);
  await expect(done.locator(".task")).toHaveCount(4);
  await expect(done.locator(".task").first()).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
  await button(board, "Sửa Đọc sách").click();
  await expect(modal.getByRole("textbox", { name: "Tên công việc" })).toHaveValue("Đọc sách");
  await page.keyboard.press("Escape");
  await done.locator('[data-row="0"] .task-title').click();
  await expect(board.locator('[data-group="0"] [data-row="0"]')).toBeVisible();
  await expect(done.locator('[data-done-session="0"] .done-percent')).toHaveText("0%");
});

test("a mixed past day keeps open work movable and updates the completed summary", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1100 });
  const board = await openPastDay(page, { skin: "trail", pending: true });
  const done = board.locator(".completed-group");
  await expect(done.locator('[data-done-session="0"] .done-percent')).toHaveText("50%");
  expect((await done.boundingBox()).width).toBeGreaterThan((await board.boundingBox()).width * 0.7);
  await button(page, "Lập kế hoạch ngày").click();
  await expect(page.locator("dialog .board [data-group]")).toHaveCount(4);
  await expect(page.locator("dialog [data-recap]")).toHaveCount(0);
  await page.keyboard.press("Escape");
  const job = board.locator('[data-row="pending"]');
  await job.locator(".grip").dragTo(button(board, "Thêm việc vào Buổi tối"));
  await expect(board.locator('[data-group="2"] [data-row="pending"]')).toBeVisible();
  await expect(done.locator('[data-done-session="2"] .done-count')).toHaveText("1/2");
  await job.locator(".task-title").click();
  await expect(done.locator('[data-done-session="2"] .done-count')).toHaveText("2/2");
  await expect(board.locator(".recap-adds button")).toHaveCount(3);
  await button(page, "Thứ Sáu " + today).click();
  await expect(page.locator(".board-wide .board-column")).toHaveCount(4);
});
