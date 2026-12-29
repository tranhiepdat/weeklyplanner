const { test, expect } = require("@playwright/test");

const today = "2026-09-07";
const morning = "🌅 Sáng", office = "🏢 Office (11–7h)", evening = "🌙 Tối";
const urgent = "🔴 Urgent", important = "🟡 Important";
const phone = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
const button = (scope, name) => scope.getByRole("button", { name, exact: true });
const row = (page, id) => page.locator(`[data-row="${id}"]`);
const titleField = dialog => dialog.getByRole("textbox", { name: "Tên công việc" });
const activeTitles = page => page.locator(".agenda [data-group] .task-title");

function task(id, name, patch = {}) {
  return {
    id, name, date: today, session: morning, done: false, taskType: "💼 Works",
    icon: "", priority: [], project: [], planTier: null, planOrder: null, ...patch,
  };
}

// Browser contexts share this small mock server but never share browser state.
function fixture() {
  const archived = new Map();
  const server = {
    tasks: [
      task("a", "Dựng TVC", { planTier: "must", planOrder: 2048, priority: [urgent, important], project: ["KUN"] }),
      task("b", "Gửi bản nháp", { planOrder: 1024, priority: [important], taskType: "🧍 Personal" }),
      task("c", "Đi bộ", { planOrder: 0, taskType: "🏥 Health" }),
      task("d", "Giặt đồ", { session: evening, done: true, taskType: "🧹 Chore" }),
    ],
    requests: [], unexpected: [], errors: [], failReads: false, failWrite: false, failPlan: new Set(),
    calls: path => server.requests.filter(r => r.path === path),
    byId: id => server.tasks.find(t => t.id === id),
  };
  server.route = async route => {
    const req = route.request();
    const url = new URL(req.url()), path = url.pathname, body = req.postDataJSON();
    const delta = url.searchParams.has("since");
    server.requests.push({ path, body, method: req.method(), delta });
    const send = (data, status = 200) => route.fulfill({ status, json: data });
    switch (path) {
      case "/api/tasks":
        if (server.readDelay) await server.readDelay;
        if (server.failReads) return send({ error: "Chưa thể đọc lịch" }, 503);
        return send({ tasks: server.tasks, mode: delta ? "delta" : "snapshot", syncedAt: "2026-09-07T03:00:00Z" });
      case "/api/update": {
        if (server.delay) await server.delay;
        if (server.failWrite) return send({ error: "Chưa thể lưu" }, 503);
        const existing = server.byId(body.id);
        if (!existing) return send({ error: "Đã xóa" }, 410);
        const { expected = {}, ...patch } = body;
        if (Object.entries(expected).some(([key, value]) =>
          JSON.stringify(existing[key]) !== JSON.stringify(value) &&
          JSON.stringify(existing[key]) !== JSON.stringify(patch[key])
        )) return send({ error: "Công việc đã thay đổi ở nơi khác.", current: existing }, 409);
        return send({ ok: true, task: Object.assign(existing, patch) });
      }
      case "/api/plan": {
        const patches = new Map();
        const add = (id, patch) => patches.set(id, { ...patches.get(id), ...patch });
        for (const { id, tier } of body.tiers) add(id, { planTier: tier });
        for (const { id, order } of body.orders) add(id, { planOrder: order });
        for (const { id, session } of body.sessions) add(id, { session });
        const results = [...patches].map(([id, patch]) => {
          if (server.failPlan.delete(id)) return { id, ok: false, error: "Quá tải" };
          Object.assign(server.byId(id), patch);
          return { id, ok: true, patch };
        });
        const ok = results.every(item => item.ok);
        return send({ ok, results }, ok ? 200 : 207);
      }
      case "/api/create": {
        if (server.delay) await server.delay;
        if (server.failWrite) return send({ error: "Chưa thể thêm" }, 503);
        const id = "new-" + body.clientRequestId;
        if (!server.byId(id)) server.tasks.push(task(id, body.name, body));
        return send({ id, task: server.byId(id) });
      }
      case "/api/delete":
        if (server.delay) await server.delay;
        if (req.method() === "PATCH") {
          const task = archived.get(body.id);
          if (!task) return send({ error: "Không thể khôi phục" }, 404);
          archived.delete(body.id);
          server.tasks.push(task);
          return send({ ok: true, task });
        }
        archived.set(body.id, server.byId(body.id));
        server.tasks = server.tasks.filter(t => t.id !== body.id);
        return send({ ok: true });
      case "/api/projects": return send({ projects: ["KUN", "Mây"] });
      case "/api/mood": return send({ moods: {} });
      case "/api/verse": return send({ en: "Do everything in love.", vi: "Hãy làm mọi việc vì yêu thương.", ref: "1 Corinthians 16:14" });
      default:
        server.unexpected.push(path);
        return send({ error: "Unexpected route" }, 404);
    }
  };
  return server;
}

async function open(page, server, { time = "2026-09-07T03:00:00Z", cache } = {}) {
  page.on("pageerror", error => server.errors.push(error.message));
  await page.clock.install({ time: new Date(time) });
  await page.route("**/api/**", server.route);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(cached => {
    localStorage.setItem("dat-volume", "0");
    if (cached) {
      localStorage.setItem("dat-planner-v2", JSON.stringify({ tasks: cached }));
      localStorage.setItem("dat-tab", "habit");
    }
  }, cache);
  await page.goto("/");
  await expect(page.locator(".agenda .board")).toBeVisible();
}

function healthy(server) {
  expect(server.unexpected).toEqual([]);
  expect(server.errors).toEqual([]);
}

test("two devices sync completion and remote edits without replacing an open draft", async ({ page, browser, baseURL }) => {
  const server = fixture();
  await open(page, server);
  const context = await browser.newContext({ ...phone, baseURL });
  try {
    const mobile = await context.newPage();
    await open(mobile, server);
    await button(mobile, "Sửa Dựng TVC").click();
    const dialog = mobile.getByRole("dialog");
    await titleField(dialog).fill("Dựng TVC cuối");
    await row(page, "a").getByRole("checkbox").click();
    await expect.poll(() => server.byId("a").done).toBe(true);
    Object.assign(server.byId("a"), { planTier: null, planOrder: null, session: null, project: ["Mây"] });
    await mobile.bringToFront();
    await mobile.clock.fastForward(16000);
    await expect(row(mobile, "a")).toHaveClass(/completed/);
    await expect(row(mobile, "a")).toContainText("Mây");
    await expect(titleField(dialog)).toHaveValue("Dựng TVC cuối");
    await button(dialog, "Lưu thay đổi").click();
    await expect(dialog).toHaveCount(0);
    await expect.poll(() => server.byId("a").name).toBe("Dựng TVC cuối");
    expect(server.calls("/api/update").at(-1).body).toEqual({
      id: "a", name: "Dựng TVC cuối", expected: { name: "Dựng TVC" },
    });
    await page.bringToFront();
    await page.clock.fastForward(16000);
    await expect(button(page, "Sửa Dựng TVC cuối")).toBeVisible();
    await expect(row(page, "a")).not.toHaveClass(/pinned/);
    await expect(row(page, "a").getByRole("checkbox")).toBeChecked();
    // A focus event may have coalesced with the preceding tick into a
    // full read. The next uninterrupted interval must use the delta cursor.
    await page.clock.fastForward(16000);
    await expect.poll(() => server.calls("/api/tasks").some(r => r.delta)).toBe(true);
    healthy(server);
  } finally { await context.close(); }
});

for (const [device, viewport] of [["phone", phone.viewport], ["iPad", { width: 1024, height: 1366 }]]) {
  test.describe(device + " task refresh", () => {
    test.use({ ...phone, viewport });
    test("refreshes the current day in place with a full read and recovers from failure", async ({ page }) => {
      const server = fixture();
      const date = "2026-09-08";
      server.tasks.push(task("old", "Kiểm tra bản nháp", { date }));
      await open(page, server);
      const day = button(page.locator(".calendar"), "Thứ Ba " + date);
      await day.tap();
      const sort = page.getByLabel("Sắp xếp", { exact: true });
      await sort.selectOption("type");
      const refresh = button(page.locator(".agenda .actions"), "Làm mới");
      await expect(refresh).toBeInViewport();
      const reads = server.calls("/api/tasks").length;
      server.tasks = server.tasks.filter(t => t.id !== "old");
      server.tasks.push(task("new", "Duyệt màu từ máy khác", { date }));
      let release;
      server.readDelay = new Promise(resolve => { release = resolve; });
      server.failReads = true;
      try {
        await refresh.tap();
        await expect(page.locator(".actions .refresh")).toBeDisabled();
        await expect.poll(() => server.calls("/api/tasks").length).toBe(reads + 1);
      } finally { release(); }
      const failure = page.locator(".sync-notice [role=alert]");
      await expect(failure).toContainText("Chưa thể đọc lịch");
      await expect(row(page, "old")).toBeVisible();
      server.failReads = false;
      await refresh.tap();
      await expect(row(page, "new")).toBeVisible();
      await expect(row(page, "old")).toHaveCount(0);
      await expect(failure).toHaveCount(0);
      await expect(page.locator(".refresh-status")).toHaveText("Đã làm mới công việc");
      await expect(day).toHaveAttribute("aria-pressed", "true");
      await expect(sort).toHaveValue("type");
      expect(server.calls("/api/tasks").slice(reads).map(r => [r.method, r.delta])).toEqual([
        ["GET", false], ["GET", false],
      ]);
      healthy(server);
    });
  });
}

test("checkbox keeps keyboard focus, rolls back on failure and retries once", async ({ page }) => {
  const server = fixture();
  await open(page, server);
  await expect(activeTitles(page)).toHaveText(["Dựng TVC", "Gửi bản nháp", "Đi bộ"]);
  await expect(row(page, "a").locator(".urgent")).toHaveText("Khẩn");
  await expect(row(page, "a").locator(".important")).toHaveText("Quan trọng");
  let release;
  server.delay = new Promise(resolve => { release = resolve; });
  server.failWrite = true;
  const check = row(page, "a").getByRole("checkbox");
  try {
    await check.press("Space");
    await expect(check).toBeChecked();
    await expect(check).toBeFocused();
    await expect(page.locator('.completed-group [data-row="a"]')).toBeVisible();
    expect(server.byId("a").done).toBe(false);
  } finally { release(); }
  await expect(check).not.toBeChecked();
  server.failWrite = false;
  await button(page, "Thử lưu lại").click();
  await expect.poll(() => server.byId("a").done).toBe(true);
  await expect(page.locator('.completed-group [data-row="a"] .type-tag')).toHaveText("Công việc");
  await expect(button(page, "Thử lưu lại")).toHaveCount(0);
  expect(server.calls("/api/update")).toHaveLength(2);
  await check.press("Space");
  await expect.poll(() => server.byId("a").done).toBe(false);
  await expect(activeTitles(page)).toHaveText(["Dựng TVC", "Gửi bản nháp", "Đi bộ"]);
  healthy(server);
});

test("early undo cancels the move, later completion keeps focus and leaves time to undo", async ({ page }) => {
  const server = fixture();
  await open(page, server);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.clock.pauseAt(new Date("2026-09-07T03:02:00Z"));
  const check = row(page, "b").getByRole("checkbox");
  const morning = page.locator('[data-group="0"] [data-row="b"]');
  const completed = page.locator('.completed-group [data-row="b"]');
  const undo = button(page.locator(".toast"), "Hoàn tác");
  await check.press("Space");
  await expect(check).toBeChecked();
  await page.clock.runFor(200);
  await expect(morning).toHaveClass(/finishing/);
  await expect(morning).toBeVisible();
  await expect(completed).toHaveCount(0);
  await undo.press("Enter");
  await expect(check).not.toBeChecked();
  await page.clock.runFor(800);
  await expect(morning).not.toHaveClass(/finishing/);
  await expect(morning).toBeVisible();
  await expect(completed).toHaveCount(0);
  await expect.poll(() => server.byId("b").done).toBe(false);

  await check.press("Space");
  await page.clock.runFor(800);
  await expect(completed).toBeVisible();
  await page.clock.runFor(40);
  await expect(check).toBeFocused();
  await page.clock.fastForward(7600);
  await expect(undo).toBeVisible();
  await undo.press("Enter");
  await expect(morning).toBeVisible();
  await expect(check).not.toBeChecked();
  await expect.poll(() => server.byId("b").done).toBe(false);
  healthy(server);
});

test("recent undo restores successive completions after their toasts disappear", async ({ page }) => {
  const server = fixture();
  await open(page, server);
  const recent = page.locator("button.recent-undo");
  for (const id of ["b", "c"]) {
    await row(page, id).locator(".task-title").click();
    await expect.poll(() => server.byId(id).done).toBe(true);
    await expect(row(page, id)).toHaveClass(/completed/);
    await expect(row(page, id)).not.toHaveClass(/finishing/);
  }
  await page.clock.fastForward(11000);
  await expect(page.locator(".toast")).toHaveCount(0);
  await expect(recent).toBeEnabled();
  await expect(recent).toHaveAccessibleName(/Đi bộ/);
  await recent.press("Enter");
  await expect.poll(() => server.byId("c").done).toBe(false);
  await expect(row(page, "b").getByRole("checkbox")).toBeChecked();
  await page.clock.fastForward(11000);
  await expect(recent).toHaveAccessibleName(/Gửi bản nháp/);
  await recent.press("Enter");
  await expect.poll(() => server.byId("b").done).toBe(false);
  await expect(activeTitles(page)).toHaveText(["Dựng TVC", "Gửi bản nháp", "Đi bộ"]);
  expect(server.calls("/api/update").map(({ body }) => body.id)).toEqual(["b", "c", "c", "b"]);
  healthy(server);
});

test("keyboard reorder, undo and cross-session moves survive a refresh", async ({ page }) => {
  const server = fixture();
  await open(page, server);
  const grip = button(page, "Di chuyển Đi bộ");
  await page.getByLabel("Sắp xếp", { exact: true }).selectOption("session");
  await expect(activeTitles(page)).toHaveText(["Đi bộ", "Gửi bản nháp", "Dựng TVC"]);
  await grip.press("ArrowDown");
  await expect(activeTitles(page)).toHaveText(["Gửi bản nháp", "Đi bộ", "Dựng TVC"]);
  await expect(grip).toBeFocused();
  await button(page, "Hoàn tác").click();
  await expect.poll(() => server.calls("/api/plan").length).toBe(2);
  await expect(activeTitles(page)).toHaveText(["Đi bộ", "Gửi bản nháp", "Dựng TVC"]);
  await grip.press("ArrowRight");
  await expect.poll(() => server.byId("c").session).toBe(office);
  const batch = server.calls("/api/plan").at(-1).body;
  expect(batch.sessions).toEqual([{ id: "c", session: office }]);
  expect(batch.orders).toEqual([{ id: "c", order: expect.any(Number) }]);
  expect(batch.tiers).toHaveLength(0);
  expect(server.calls("/api/update")).toHaveLength(0);
  await page.reload();
  await expect(page.getByLabel("Sắp xếp", { exact: true })).toHaveValue("session");
  await expect(page.locator('[data-group="1"] [data-row="c"]')).toBeVisible();
  healthy(server);
});

test("daily plan drafts can be cancelled and a partial commit retries only failed tasks", async ({ page }) => {
  const server = fixture();
  await open(page, server);
  const plan = button(page, "Lập kế hoạch ngày");
  const dialog = page.getByRole("dialog");
  const pin = id => row(dialog, id).locator(".task-content");
  await plan.click();
  await expect(row(dialog, "d")).toHaveCount(0);
  await expect(dialog.locator(".quick-delete")).toHaveCount(0);
  await pin("b").click();
  await expect(row(dialog, "b").locator(".pin-sticker")).toHaveAttribute("data-type", "parttime");
  await expect(dialog.getByRole("checkbox")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  expect(server.calls("/api/plan")).toHaveLength(0);
  await plan.click();
  await pin("b").click();
  await pin("c").click();
  server.failPlan.add("c");
  await button(dialog, "Lưu kế hoạch").click();
  await expect(dialog.getByRole("alert")).toContainText("Có việc chưa lưu được");
  expect(server.byId("b").planTier).toBe("must");
  expect(server.byId("c").planTier).toBeNull();
  await button(dialog, "Lưu kế hoạch").click();
  await expect(dialog).toHaveCount(0);
  expect(server.calls("/api/plan").map(r => r.body.tiers.map(t => t.id))).toEqual([["b", "c"], ["c"]]);
  expect(server.byId("c").planTier).toBe("must");
  healthy(server);
});

test("legacy cache opens offline, reconnect replaces it and stale editor cannot revive a deletion", async ({ page }) => {
  const server = fixture();
  server.failReads = true;
  await open(page, server, { cache: [task("old", "Lịch đã lưu"), task("temp-new", "Chưa lưu")] });
  await expect(button(page, "Sửa Lịch đã lưu")).toBeVisible();
  await expect(row(page, "temp-new")).toHaveCount(0);
  await expect(button(page, "Thử đồng bộ lại")).toBeVisible();
  server.failReads = false;
  await page.evaluate(() => {
    window.dispatchEvent(new Event("online"));
    window.dispatchEvent(new Event("focus"));
  });
  await expect(button(page, "Sửa Dựng TVC")).toBeVisible();
  await expect(row(page, "old")).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("dat-planner-v3"))?.tasks.length)).toBe(4);
  await button(page, "Sửa Dựng TVC").click();
  const dialog = page.getByRole("dialog");
  await titleField(dialog).fill("Bản nháp");
  server.tasks.shift();
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect(dialog.getByRole("alert")).toContainText("đã bị xóa");
  await expect(button(dialog, "Lưu thay đổi")).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(row(page, "a")).toHaveCount(0);
  expect(server.calls("/api/update")).toHaveLength(0);
  healthy(server);
});

test("calendar and section navigation retain the selected day and saved tab", async ({ page }) => {
  const server = fixture();
  server.tasks.push(task("past", "Lưu video", { date: "2026-08-31", done: true }));
  await open(page, server);
  const cal = page.locator(".calendar");
  await button(cal, "Tuần trước").click();
  await expect(button(page, "Sửa Lưu video")).toBeVisible();
  await button(page, "Thống kê").click();
  await expect(page.getByRole("heading", { name: "Năng suất" })).toBeVisible();
  await button(page, "Kế hoạch").click();
  await expect(button(page, "Sửa Lưu video")).toBeVisible();
  await button(cal, "Hôm nay").click();
  await expect(button(page, "Sửa Dựng TVC")).toBeVisible();
  await button(page, "Lời Chúa").click();
  await page.reload();
  await expect(page.locator(".scripture")).toContainText("Hãy làm mọi việc vì yêu thương.");
  await expect(button(page, "Lời Chúa")).toHaveAttribute("aria-current", "page");
  healthy(server);
});

test("delete and undo before the server replies operate on the original task", async ({ page }) => {
  const server = fixture();
  await open(page, server);
  let release;
  server.delay = new Promise(resolve => { release = resolve; });
  try {
    await button(page, "Xóa Dựng TVC").click();
    await expect(row(page, "a")).toHaveCount(0);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.locator(".toast")).toContainText("Đã xóa");
    await button(page.locator(".toast"), "Hoàn tác").click();
    await expect(row(page, "a")).toHaveClass(/pinned/);
    await expect(row(page, "a")).toContainText("KUN");
    await expect.poll(() => server.calls("/api/delete").length).toBe(1);
  } finally {
    release();
  }
  await expect.poll(() => server.calls("/api/delete").map(r => r.method)).toEqual(["POST", "PATCH"]);
  await expect.poll(() => !!server.byId("a")).toBe(true);
  await expect(row(page, "a").getByRole("checkbox")).not.toBeChecked();
  expect(server.calls("/api/update")).toHaveLength(0);
  expect(server.calls("/api/create")).toHaveLength(0);
  healthy(server);
});

test.describe("desktop day drag", () => {
  test.use({ viewport: { width: 1366, height: 960 } });

  async function startDrag(page, target, topPadding = false) {
    await page.evaluate(() => document.fonts.ready);
    await target.scrollIntoViewIfNeeded();
    const box = await target.boundingBox();
    const x = Math.round(box.x + box.width / 2);
    const y = Math.round(box.y + (topPadding ? 2 : box.height / 2));
    await page.mouse.move(x, y);
    await page.mouse.down();
    return (dx, dy = 0) => page.mouse.move(x + dx, y + dy, { steps: 4 });
  }

  test("title and checkbox preview both directions and commit only one date change on release", async ({ page }) => {
    const server = fixture();
    await open(page, server);
    const card = row(page, "a");
    const preview = card.locator(".day-preview");
    const check = card.getByRole("checkbox");
    const writes = () => server.calls("/api/update").map(r => r.body);
    for (const [target, direction, date, label] of [
      [card.locator(".task-title"), 1, "2026-09-08", "Hôm sau · 08/09"],
      [check, -1, "2026-09-06", "Hôm trước · 06/09"],
    ]) {
      const before = writes().length;
      const move = await startDrag(page, target);
      await move(35 * direction);
      await expect(preview).toHaveAttribute("data-ready", "false");
      await move(70 * direction);
      await expect(preview).toHaveAttribute("data-ready", "true");
      await expect(preview).toHaveText(label);
      // Release beyond the column edge to verify capture on the original card.
      if (direction > 0) await move(Math.ceil((await card.boundingBox()).width));
      expect(writes()).toHaveLength(before);
      await page.mouse.up();
      await expect(card).toHaveCount(0);
      await expect.poll(() => server.byId("a").date).toBe(date);
      await button(page.locator(".toast"), "Hoàn tác").click();
      await expect.poll(() => server.byId("a").date).toBe(today);
      await expect(check).not.toBeChecked();
      expect(writes().slice(before)).toEqual([{ id: "a", date }, { id: "a", date: today }]);
    }
    expect(server.calls("/api/plan")).toHaveLength(0);
    expect(server.calls("/api/delete")).toHaveLength(0);
    healthy(server);
  });

  test("short, vertical and Escape-cancelled drags leave the next click intact", async ({ page }) => {
    const server = fixture();
    await open(page, server);
    const card = row(page, "a");
    const preview = card.locator(".day-preview");
    const check = card.getByRole("checkbox");
    const title = card.locator(".task-title");
    const short = await startDrag(page, card.locator(".project-tag"));
    await short(30);
    await expect(preview).toHaveAttribute("data-ready", "false");
    await page.mouse.up();
    await expect(preview).toHaveCount(0);
    await expect(check).not.toBeChecked();
    const vertical = await startDrag(page, title);
    await vertical(2, 25);
    await page.mouse.up();
    await expect(check).not.toBeChecked();
    const cancel = await startDrag(page, card, true);
    await cancel(-90);
    await expect(preview).toHaveAttribute("data-ready", "true");
    await page.keyboard.press("Escape");
    await expect(preview).toHaveCount(0);
    await page.mouse.up();
    await expect(check).not.toBeChecked();
    expect(server.calls("/api/update")).toHaveLength(0);
    await title.click();
    await expect(check).toBeChecked();
    await check.click();
    await expect.poll(() => server.calls("/api/update").map(r => r.body)).toEqual([
      { id: "a", done: true }, { id: "a", done: false },
    ]);
    await expect(check).not.toBeChecked();
    healthy(server);
  });
});

test.describe("phone", () => {
  test.use(phone);

  async function swipe(page, title, dx) {
    const session = await page.context().newCDPSession(page);
    await page.evaluate(() => document.fonts.ready);
    await title.evaluate(el => el.scrollIntoView({ block: "center" }));
    const box = await title.boundingBox();
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    const touch = (type, offset) => session.send("Input.dispatchTouchEvent", {
      type, touchPoints: type === "touchEnd" ? [] : [{ x: x + offset, y }],
    });
    await touch("touchStart", 0);
    await touch("touchMove", dx / 2);
    await touch("touchMove", dx);
    await touch("touchEnd");
    await session.detach();
  }

  test("one-tap delete and undo work for completed, undated and active tasks", async ({ page }) => {
    const server = fixture();
    server.tasks.push(task("u", "Chưa hẹn", { date: null }));
    await open(page, server);
    for (const id of ["d", "u", "a"]) {
      const original = server.byId(id);
      await row(page, id).locator(".quick-delete").tap();
      await expect(row(page, id)).toHaveCount(0);
      await expect.poll(() => server.byId(id)).toBeUndefined();
      await button(page.locator(".toast"), "Hoàn tác").tap();
      await expect(row(page, id)).toBeVisible();
      await expect.poll(() => server.byId(id)).toEqual(original);
    }
    expect(server.calls("/api/update")).toHaveLength(0);
    expect(server.calls("/api/create")).toHaveLength(0);
    healthy(server);
  });

  test("swipes on finished and undated tasks preserve completion across weeks and support undo on either day", async ({ page }) => {
    const server = fixture();
    server.tasks.push(task("u", "Chưa hẹn", { date: null }));
    await open(page, server);
    const calendar = page.locator(".calendar");
    const dialog = page.getByRole("dialog");
    await swipe(page, row(page, "d").locator(".task-title"), -98);
    await expect(dialog).toHaveCount(0);
    await expect(row(page, "d")).toHaveCount(0);
    await expect(button(calendar, "Thứ Hai 2026-09-07")).toHaveAttribute("aria-pressed", "true");
    await expect.poll(() => server.byId("d").date).toBe("2026-09-06");
    await button(page.locator(".toast"), "Xem").click();
    await expect(button(calendar, "Chủ nhật 2026-09-06")).toHaveAttribute("aria-pressed", "true");
    await expect(row(page, "d").getByRole("checkbox")).toBeChecked();
    await page.keyboard.press("Control+z");
    await expect(row(page, "d")).toHaveCount(0);
    await expect.poll(() => server.byId("d").date).toBe(today);

    await button(calendar, "Hôm nay").click();
    await expect(row(page, "d").getByRole("checkbox")).toBeChecked();
    await swipe(page, row(page, "u").locator(".task-title"), 100);
    await expect.poll(() => server.byId("u").date).toBe("2026-09-08");
    await button(page.locator(".toast"), "Hoàn tác").click();
    await expect(row(page.locator(".undated"), "u")).toBeVisible();
    await expect.poll(() => server.byId("u").date).toBeNull();
    expect(server.calls("/api/update").map(r => r.body)).toEqual([
      { id: "d", date: "2026-09-06" }, { id: "d", date: today },
      { id: "u", date: "2026-09-08" }, { id: "u", date: null },
    ]);
    healthy(server);
  });


  test("day swipes move only the date, ignore short drags and preserve normal taps", async ({ page }) => {
    const server = fixture();
    await open(page, server);
    const title = row(page, "a").locator(".task-title");
    await swipe(page, title, 32);
    await expect(row(page, "a").getByRole("checkbox")).not.toBeChecked();
    for (const [dx, date] of [[105, "2026-09-08"], [-105, "2026-09-06"]]) {
      await swipe(page, title, dx);
      await expect(title).toHaveCount(0);
      await expect.poll(() => server.byId("a").date).toBe(date);
      const notice = page.locator(".toast");
      await expect(notice).toContainText(date.slice(5).split("-").reverse().join("/"));
      await expect(button(notice, "Xem")).toBeInViewport({ ratio: 1 });
      await button(notice, "Hoàn tác").tap();
      await expect.poll(() => server.byId("a").date).toBe(today);
      await expect(row(page, "a")).toHaveClass(/pinned/);
    }
    await title.tap();
    await expect.poll(() => server.byId("a").done).toBe(true);
    expect(server.calls("/api/update").map(r => r.body)).toEqual([
      { id: "a", date: "2026-09-08" }, { id: "a", date: today },
      { id: "a", date: "2026-09-06" }, { id: "a", date: today },
      { id: "a", done: true },
    ]);
    healthy(server);
  });

  test("tapping the body toggles once while the pin, grip and ellipsis act independently", async ({ page }) => {
    const server = fixture();
    await open(page, server);
    const card = row(page, "a");
    const check = card.getByRole("checkbox");
    await expect(check).toHaveCount(1);
    await expect(check).toHaveAccessibleName("Hoàn thành Dựng TVC");
    await expect(card.locator(".pin-sticker")).toHaveAttribute("data-type", "work");
    await card.locator(".grip").tap();
    await card.locator(".pin").tap();
    await expect.poll(() => server.byId("a").planTier).toBe("optional");
    await expect(card.locator(".pin")).toHaveAttribute("aria-pressed", "false");
    await expect(card.locator(".pin-sticker")).toHaveCount(0);
    await card.locator(".more").tap();
    const editor = page.getByRole("dialog", { name: "Sửa công việc" });
    await expect(titleField(editor)).toHaveValue("Dựng TVC");
    await page.keyboard.press("Escape");
    await expect(editor).toHaveCount(0);
    expect(server.calls("/api/update")).toHaveLength(0);

    const targets = [".task-title", ".project-tag", ".urgent", ".type-tag"];
    for (const [index, target] of targets.entries()) {
      const done = index % 2 === 0;
      await card.evaluate(el => el.scrollIntoView({ block: "center" }));
      await card.locator(target).tap();
      await expect.poll(() => server.byId("a").done).toBe(done);
      await expect(check).toBeChecked({ checked: done });
      await expect(page.locator('.completed-group [data-row="a"]')).toHaveCount(done ? 1 : 0);
      await expect(page.getByRole("dialog")).toHaveCount(0);
      expect(server.calls("/api/update")).toHaveLength(index + 1);
    }
    healthy(server);
  });

  test("create, reschedule and delete from a native dialog", async ({ page }) => {
    const server = fixture();
    await open(page, server);
    const dialog = page.getByRole("dialog");
    await button(page, "Thêm việc").click();
    await titleField(dialog).fill("Kiểm tra màu");
    for (const label of [evening, "Part-time", "Khẩn", "Quan trọng", "KUN", "Ghim"]) {
      await button(dialog, label).click();
    }
    await button(dialog, "Thêm việc").click();
    await expect(dialog).toHaveCount(0);
    await expect(button(page, "Sửa Kiểm tra màu")).toBeEnabled();
    expect(server.calls("/api/create")[0].body).toMatchObject({
      date: today, session: evening, planTier: "must", project: ["KUN"],
      taskType: "💻 Part-time", priority: [urgent, important], clientRequestId: expect.any(String),
    });
    await button(page, "Sửa Kiểm tra màu").click();
    await button(dialog, "Dời sang hôm sau").click();
    await button(dialog, "Lưu thay đổi").click();
    await expect(dialog).toHaveCount(0);
    await expect.poll(() => server.calls("/api/update").at(-1)?.body).toMatchObject({
      date: "2026-09-08", planOrder: null, expected: { date: today, planOrder: null },
    });
    await button(page.locator(".calendar"), "Thứ Ba 2026-09-08").click();
    await button(page, "Sửa Kiểm tra màu").click();
    const remove = button(dialog, "Xóa công việc");
    await remove.click();
    await expect(remove).toContainText("Xác nhận xóa");
    expect(server.calls("/api/delete")).toHaveLength(0);
    await remove.click();
    await expect(dialog).toHaveCount(0);
    await expect(button(page, "Sửa Kiểm tra màu")).toHaveCount(0);
    await expect.poll(() => server.calls("/api/delete").length).toBe(1);
    await button(page.locator(".toast"), "Hoàn tác").click();
    await expect(button(page, "Sửa Kiểm tra màu")).toBeEnabled();
    await expect.poll(() => server.calls("/api/delete").length).toBe(2);
    healthy(server);
  });

  test("FREELANCE keeps its swatch from the editor to completed cards and statistics", async ({ page }) => {
    const server = fixture();
    await open(page, server);
    const dialog = page.getByRole("dialog");
    await button(page, "Sửa Gửi bản nháp").click();
    const choice = button(dialog, "FREELANCE");
    await choice.click();
    await expect(choice).toHaveAttribute("aria-pressed", "true");
    await expect(button(dialog, "Part-time")).toHaveAttribute("aria-pressed", "false");
    const swatch = (el) => getComputedStyle(el).backgroundColor;
    const color = await choice.locator("i").evaluate(swatch);
    expect(color).not.toBe(await button(dialog, "Part-time").locator("i").evaluate(swatch));
    await button(dialog, "Lưu thay đổi").click();
    await expect.poll(() => server.byId("b").taskType).toBe("🎨 FREELANCE");
    await page.reload();
    const card = row(page, "b");
    await expect(card.locator(".type-tag")).toHaveText("FREELANCE");
    await card.getByRole("checkbox").click();
    await expect(card).toHaveClass(/completed/);
    await expect(card.locator(".type-tag")).toHaveText("FREELANCE");
    await expect.poll(() => server.byId("b").done).toBe(true);
    await button(page, "Thống kê").click();
    const group = page.locator("dl > div").filter({ hasText: "FREELANCE" });
    await expect(group.locator("dd")).toHaveText("16");
    await expect(group.locator("i")).toHaveCSS("background-color", color);
    healthy(server);
  });

  test("failed edit keeps its draft and legacy Personal is presented as Part-time", async ({ page }) => {
    const server = fixture();
    await open(page, server);
    await expect(row(page, "b").locator(".type-tag")).toHaveText("Part-time");
    await button(page, "Sửa Gửi bản nháp").click();
    const dialog = page.getByRole("dialog");
    await expect(button(dialog, "Part-time")).toHaveAttribute("aria-pressed", "true");
    await titleField(dialog).fill("Gửi bản cuối");
    server.failWrite = true;
    await button(dialog, "Lưu thay đổi").click();
    await expect(dialog).toHaveCount(0);
    await expect(page.locator(".sync-notice [role=alert]")).toContainText("Gửi bản cuối");
    await expect(button(page, "Sửa Gửi bản nháp")).toBeVisible();
    await button(page, "Mở bản nháp").click();
    await expect(dialog.getByRole("alert")).toContainText("Bản nháp");
    await expect(titleField(dialog)).toHaveValue("Gửi bản cuối");
    server.failWrite = false;
    await button(dialog, "Lưu thay đổi").click();
    await expect(dialog).toHaveCount(0);
    await expect(button(page, "Sửa Gửi bản cuối")).toBeVisible();
    expect(server.byId("b").taskType).toBe("🧍 Personal");
    await expect.poll(() => server.byId("b").name).toBe("Gửi bản cuối");
    expect(server.calls("/api/update").at(-1).body).toEqual({
      id: "b", name: "Gửi bản cuối", expected: { name: "Gửi bản nháp" },
    });
    await expect(button(page, "Thử lưu lại")).toHaveCount(0);
    healthy(server);
  });
});

test("Vietnam midnight advances the selected day and rolls only open, dated work forward", async ({ page }) => {
  const server = fixture();
  server.tasks.push(task("undated", "Chưa hẹn", { date: null }));
  await open(page, server, { time: "2026-09-07T16:59:00Z" });
  await expect(page.locator('.calendar [aria-current="date"]')).toHaveAttribute("aria-label", /2026-09-07$/);
  await page.clock.fastForward(61000);
  await expect(page.locator('.calendar [aria-current="date"]')).toHaveAttribute("aria-label", /2026-09-08$/);
  await expect.poll(() => server.calls("/api/update").length).toBe(3);
  await expect(activeTitles(page)).toHaveText(["Dựng TVC", "Gửi bản nháp", "Đi bộ"]);
  await page.clock.fastForward(16000);
  expect(server.byId("d").date).toBe(today);
  expect(server.byId("undated").date).toBeNull();
  expect(server.calls("/api/update")).toHaveLength(3);
  healthy(server);
});

test("save closes before the server responds and a later response leaves the next draft alone", async ({ page }) => {
  const server = fixture();
  await open(page, server);
  const dialog = page.getByRole("dialog");
  let release;
  server.delay = new Promise(resolve => { release = resolve; });
  try {
    await button(page, "Sửa Dựng TVC").click();
    await titleField(dialog).fill("Dựng bản chốt");
    await button(dialog, "Lưu thay đổi").click();
    await expect(dialog).toHaveCount(0);
    await expect(button(page, "Sửa Dựng bản chốt")).toBeVisible();
    await expect(page.locator(".sync-notice")).toContainText("Đang lưu");
    expect(server.byId("a").name).toBe("Dựng TVC");
    await button(page, "Sửa Đi bộ").click();
    await titleField(dialog).fill("Đi bộ buổi sáng");
  } finally { release(); }
  await expect.poll(() => server.byId("a").name).toBe("Dựng bản chốt");
  await expect(page.locator(".sync-notice")).toHaveCount(0);
  await expect(titleField(dialog)).toHaveValue("Đi bộ buổi sáng");
  healthy(server);
});

test("remote edits to the same field require review before resubmission", async ({ page }) => {
  const server = fixture();
  await open(page, server);
  const dialog = page.getByRole("dialog");
  await button(page, "Sửa Dựng TVC").click();
  await titleField(dialog).fill("Dựng bản chốt");
  server.byId("a").name = "Bản từ thiết bị khác";
  await button(dialog, "Lưu thay đổi").click();
  await expect(button(page, "Sửa Bản từ thiết bị khác")).toBeVisible();
  await expect(button(page, "Thử lưu lại")).toHaveCount(0);
  await button(page, "Mở bản nháp").click();
  await expect(titleField(dialog)).toHaveValue("Dựng bản chốt");
  await button(dialog, "Dùng bản hiện tại").click();
  await expect(titleField(dialog)).toHaveValue("Bản từ thiết bị khác");
  await button(dialog, "Lưu thay đổi").click();
  await expect(dialog).toHaveCount(0);
  expect(server.calls("/api/update")).toHaveLength(1);
  healthy(server);
});

test("a pending creation is visible immediately and retries with the same request ID", async ({ page }) => {
  const server = fixture();
  await open(page, server);
  const dialog = page.getByRole("dialog");
  let release;
  server.delay = new Promise(resolve => { release = resolve; });
  server.failWrite = true;
  try {
    await button(page, "Thêm việc").click();
    await titleField(dialog).fill("Gửi file");
    await button(dialog, "Thêm việc").click();
    await expect(dialog).toHaveCount(0);
    await expect(button(page, "Sửa Gửi file")).toBeDisabled();
  } finally { release(); }
  await expect(page.locator(".sync-notice [role=alert]")).toContainText("Gửi file");
  server.failWrite = false;
  await button(page, "Thử lưu lại").click();
  await expect(button(page, "Sửa Gửi file")).toBeEnabled();
  const ids = server.calls("/api/create").map(r => r.body.clientRequestId);
  expect(ids).toHaveLength(2);
  expect(ids[1]).toBe(ids[0]);
  expect(server.tasks.filter(t => t.name === "Gửi file")).toHaveLength(1);
  healthy(server);
});

test("the toast steps backwards through check and reopen of the same task", async ({ page }) => {
  const server = fixture();
  await open(page, server);
  const check = row(page, "b").getByRole("checkbox");
  const undo = button(page.locator(".toast"), "Hoàn tác");
  await check.press("Space");
  await expect(check).toBeChecked();
  await check.press("Space");
  await expect(check).not.toBeChecked();
  await undo.click();
  await expect(check).toBeChecked();
  await expect(undo).toBeVisible();
  await expect(page.locator(".toast")).toContainText("Gửi bản nháp");
  await undo.click();
  await expect(check).not.toBeChecked();
  await expect(undo).toHaveCount(0);
  await expect(page.locator(".recent-undo")).toHaveCount(0);
  await expect.poll(() => server.calls("/api/update").map(r => r.body.done)).toEqual([true, false, true, false]);
  healthy(server);
});

test("Ctrl and Command Z reverse a session move and an earlier pin", async ({ page }) => {
  const server = fixture();
  await open(page, server);
  await page.getByLabel("Sắp xếp", { exact: true }).selectOption("session");
  await row(page, "b").locator(".pin").click();
  await expect.poll(() => server.byId("b").planTier).toBe("must");
  await row(page, "c").locator(".grip").press("ArrowRight");
  await expect.poll(() => server.byId("c").session).toBe(office);
  const undo = page.locator(".recent-undo");
  await expect(undo).toHaveAccessibleName(/vị trí.*Đi bộ/);
  await page.keyboard.press("Control+z");
  await expect.poll(() => server.byId("c").session).toBe(morning);
  await expect(undo).toHaveAccessibleName(/ghim.*Gửi bản nháp/);
  await page.keyboard.press("Meta+z");
  await expect.poll(() => server.byId("b").planTier).toBeNull();
  await expect(undo).toHaveCount(0);
  expect(server.calls("/api/plan")).toHaveLength(4);
  expect(server.calls("/api/update")).toHaveLength(0);
  healthy(server);
});

test("undo is scoped to the selected day and never intercepts text edits inside a dialog", async ({ page }) => {
  const server = fixture();
  await open(page, server);
  await row(page, "b").getByRole("checkbox").click();
  await expect.poll(() => server.byId("b").done).toBe(true);
  const calendar = page.locator(".calendar");
  await button(calendar, "Thứ Ba 2026-09-08").click();
  await expect(page.locator(".recent-undo, .toast button")).toHaveCount(0);
  await page.keyboard.press("Control+z");
  await button(calendar, "Hôm nay").click();
  await expect(page.locator(".recent-undo")).toHaveAccessibleName(/Gửi bản nháp/);
  await button(page, "Sửa Dựng TVC").click();
  const name = titleField(page.getByRole("dialog"));
  await name.press("End");
  await name.pressSequentially("!");
  await expect(name).toHaveValue("Dựng TVC!");
  await name.press("Control+z");
  await expect(name).toHaveValue("Dựng TVC");
  await page.keyboard.press("Escape");
  await expect(row(page, "b").getByRole("checkbox")).toBeChecked();
  expect(server.calls("/api/update")).toHaveLength(1);
  healthy(server);
});

test("a failed undo can be attempted again without replaying an older action", async ({ page }) => {
  const server = fixture();
  await open(page, server);
  for (const id of ["b", "c"]) {
    await row(page, id).getByRole("checkbox").click();
    await expect.poll(() => server.byId(id).done).toBe(true);
  }
  server.failWrite = true;
  const recent = page.locator(".recent-undo");
  await recent.click();
  await expect(button(page, "Thử lưu lại")).toBeVisible();
  await expect(recent).toHaveAccessibleName(/Đi bộ/);
  server.failWrite = false;
  await recent.click();
  await expect.poll(() => server.byId("c").done).toBe(false);
  await expect(button(page, "Thử lưu lại")).toHaveCount(0);
  await expect(recent).toHaveAccessibleName(/Gửi bản nháp/);
  expect(server.byId("b").done).toBe(true);
  expect(server.calls("/api/update").map(r => r.body.id)).toEqual(["b", "c", "c", "c"]);
  healthy(server);
});
