const { test, expect } = require("@playwright/test");
const { TASK_TYPES } = require("../../lib/catalog.js");

const day = "2026-09-07";
async function openChat(page, reply, { failFirstProject = false, secondDate } = {}) {
  const tasks = [
    {
      id: "t1",
      name: "Gửi bản dựng",
      date: day,
      taskType: "💼 Works",
      done: false,
      project: ["Sao"],
      priority: [],
      planTier: null,
      planOrder: 0,
      session: "🌅 Sáng",
      icon: "",
    },
  ];
  if (secondDate) tasks.push({ ...tasks[0], id: "t2", date: secondDate });
  let projects = ["Sao", "Mây"];
  const calls = [];
  let failNextCreation = true,
    failRename = true;
  await page.clock.setFixedTime(new Date(day + "T03:00:00Z"));
  await page.addInitScript(() => localStorage.setItem("dat-volume", "0"));
  await page.route("**/api/**", async (route) => {
    const req = route.request();
    const method = req.method(),
      path = new URL(req.url()).pathname,
      body = req.postDataJSON();
    calls.push({ method, path, body });
    const send = (json, status = 200) => route.fulfill({ json, status });
    if (path === "/api/tasks") return send({ tasks, mode: "snapshot", syncedAt: day + "T03:00:00Z" });
    if (path === "/api/mood") return send({ moods: {} });
    if (path === "/api/chat") return send(await (typeof reply === "function" ? reply(body) : reply));
    if (path === "/api/update") {
      const task = tasks.find((t) => t.id === body.id);
      Object.assign(task, body);
      return send({ task });
    }
    if (path === "/api/delete") {
      const index = tasks.findIndex((t) => t.id === body.id);
      if (index < 0) return send({ error: "Không còn việc này" }, 404);
      tasks.splice(index, 1);
      return send({ ok: true });
    }
    if (path === "/api/create") {
      if (body.name === "Đi bộ" && failNextCreation) {
        failNextCreation = false;
        return send({ error: "Hãy thử lưu lại" }, 503);
      }
      const task = { ...tasks[0], ...body, id: "t" + (tasks.length + 1), done: false };
      tasks.push(task);
      return send({ id: task.id, task });
    }
    if (path === "/api/projects") {
      if (method === "GET") return send({ projects });
      if (method === "POST") {
        if (failFirstProject) {
          failFirstProject = false;
          return send({ error: "Chưa tạo được dự án" }, 503);
        }
        projects.push(body.name);
        return send({ name: body.name, projects });
      }
      if (!body.token) return send({ ...body, token: "confirmed", count: 1, sample: [tasks[0].name] });
      if (failRename) {
        failRename = false;
        return send({ error: "Mất kết nối Notion" }, 503);
      }
      projects = [body.to, "Mây"];
      tasks[0].project = [body.to];
      return send({ changed: 1, remaining: 0, projects });
    }
    return send({});
  });
  await page.goto("/");
  await expect(page.getByText("Gửi bản dựng", { exact: true }).first()).toBeVisible();
  await page.getByRole("button", { name: "Hỏi AI", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("Nhắn trợ lý")).toBeVisible();
  const request = async (text) => {
    await dialog.getByLabel("Nhắn trợ lý").fill(text);
    await dialog.getByRole("button", { name: "Gửi", exact: true }).click();
  };
  return {
    dialog,
    request,
    tasks,
    writes: () => calls.filter((r) => r.method !== "GET" && r.path !== "/api/chat").map((r) => r.path),
    calls: (path, method) =>
      calls.filter((r) => r.path === "/api/" + path && (!method || method === r.method)).map((r) => r.body),
  };
}

async function observeReplies(page) {
  await page.evaluate(() => {
    const animate = Element.prototype.animate;
    window.chatMotion = [];
    Element.prototype.animate = function (frames, options) {
      if (options?.id?.startsWith("chat-")) window.chatMotion.push(options.id);
      return animate.apply(this, arguments);
    };
  });
}

test("new AI replies rise once, show the full text from its first line and respect reduced motion", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 760 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  let respond;
  const reply = new Promise((resolve) => {
    respond = resolve;
  });
  const { dialog, request } = await openChat(page, reply);
  await observeReplies(page);
  await request("Gợi ý cho tuần này");
  const bars = dialog.getByRole("status").locator("i");
  await expect(bars).toHaveCount(3);
  await expect(bars.first()).not.toHaveCSS("animation-name", "none");
  const content = Array.from({ length: 32 }, (_, i) => `Gợi ý số ${i + 1}`).join("\n");
  respond({ reply: content });
  const log = dialog.getByRole("log");
  await expect(log.locator("div").last()).toHaveText(content);
  await expect(dialog.getByRole("status")).toHaveCount(0);
  expect(await page.evaluate(() => window.chatMotion)).toEqual(["chat-reply"]);
  const firstLine = await log.evaluate(
    (el) => el.lastElementChild.getBoundingClientRect().top - el.parentElement.getBoundingClientRect().top,
  );
  expect(firstLine).toBeGreaterThanOrEqual(0);
  expect(firstLine).toBeLessThan(24);
  await dialog.getByRole("button", { name: "Dự án" }).click();
  await dialog.getByRole("button", { name: "Trở lại" }).click();
  await expect(log.locator("div")).toHaveCount(2);
  expect(await page.evaluate(() => window.chatMotion)).toEqual(["chat-reply"]);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await request("Gợi ý cho hôm nay");
  await expect(log.locator("div")).toHaveCount(4);
  expect(await page.evaluate(() => window.chatMotion)).toEqual(["chat-reply"]);
});

test("single AI edit applies immediately and supports undo inside the dialog", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const app = await openChat(page, {
    reply: "OK",
    applyImmediately: true,
    edits: [{ id: "t1", patch: { done: true } }],
  });
  await observeReplies(page);
  await app.request("Đã xong gửi bản dựng");
  await app.dialog.getByRole("button", { name: "Hoàn tác" }).click();
  await expect(app.dialog.getByText("Đã hoàn tác.")).toBeVisible();
  expect(await page.evaluate(() => window.chatMotion)).toEqual(["chat-reply", "chat-actions", "chat-reply"]);
  expect(app.calls("update")).toEqual([
    { id: "t1", done: true },
    { id: "t1", done: false },
  ]);
  const [body] = app.calls("chat");
  expect(body.context.stats.today.earned).toBe(0);
  expect(body.context.refs[0].id).toBe("t1");
  expect(body.tasks).toBeUndefined();
});

test("a short follow-up keeps a newly saved distant task in focus across chat openings until undo", async ({
  page,
}) => {
  const task = { name: "Lồng tiếng KUN", date: "2027-03-01" };
  const replies = [
    { reply: "OK", tasks: [task] },
    { reply: "OK", edits: [{ id: "t2", patch: { session: "🌙 Tối" } }] },
    { reply: "Lịch hôm nay." },
  ];
  const app = await openChat(page, () => replies.shift());
  const { dialog, request } = app;
  await request("Thêm Lồng tiếng KUN ngày 01/03/2027");
  await dialog.getByRole("button", { name: "Xem chi tiết" }).click();
  await expect(dialog.getByLabel("Tên công việc")).toHaveValue(task.name);
  await dialog.getByRole("button", { name: "Đóng", exact: true }).click();
  await page.getByRole("button", { name: "Hỏi AI", exact: true }).click();
  await expect(dialog.getByRole("log")).toContainText("Đã thêm");
  await request("Để buổi tối nhé");
  await expect(dialog.getByRole("log")).toContainText("Đã cập nhật");
  const { context } = app.calls("chat")[1];
  expect(context.focusRefs.map((ref) => context.refs[ref - 1].id)).toEqual(["t2"]);
  expect(app.tasks[1]).toMatchObject({ ...task, session: "🌙 Tối" });
  await dialog.getByRole("button", { name: "Hoàn tác" }).click();
  await expect(dialog.getByRole("log")).toContainText("Đã hoàn tác.");
  await request("Hôm nay có gì?");
  await expect(dialog.getByRole("log")).toContainText("Lịch hôm nay.");
  const next = app.calls("chat")[2].context;
  expect(next.focusRefs || []).toEqual([]);
  expect(next.refs.map((t) => t.id)).toEqual(["t1"]);
});

test("a numbered reply keeps the displayed shortlist and changing days clears chat memory", async ({
  page,
}) => {
  const question = "Ghim #1 hôm nay hay #2 ngày 01/03/2027?";
  const replies = [
    { reply: question, needsClarification: true },
    { reply: "OK", edits: [{ id: "t2", patch: { planTier: "must" } }] },
    { reply: "Lịch ngày mới." },
  ];
  const app = await openChat(page, () => replies.shift(), { secondDate: "2027-03-01" });
  const { dialog, request } = app;
  await request("Ghim Gửi bản dựng");
  await expect(dialog.getByRole("log")).toContainText(question);
  expect(app.writes()).toEqual([]);
  await dialog.getByRole("button", { name: "Đóng", exact: true }).click();
  await page.getByRole("button", { name: "Hỏi AI", exact: true }).click();
  await request("#2");
  await expect(dialog.getByRole("log")).toContainText("Đã cập nhật");
  const [first, second] = app.calls("chat");
  expect(first.context.refs.map((t) => t.id)).toEqual(["t1", "t2"]);
  expect(second.context.refs).toEqual(first.context.refs);
  expect(second.messages.at(-2)).toMatchObject({ role: "assistant", content: question, clarifying: true });
  expect(app.calls("update")).toEqual([{ id: "t2", planTier: "must" }]);
  await dialog.getByRole("button", { name: "Đóng", exact: true }).click();
  await page.getByRole("button", { name: "Thứ Ba 2026-09-08", exact: true }).click();
  await page.getByRole("button", { name: "Hỏi AI", exact: true }).click();
  await request("Hôm nay có gì?");
  await expect(dialog.getByRole("log")).toContainText("Lịch ngày mới.");
  const next = app.calls("chat")[2];
  expect(next.messages).toHaveLength(1);
  expect(next.context.selectedDate).toBe("2026-09-08");
  expect(next.context.focusRefs || []).toEqual([]);
});

test("bulk commands save immediately and retry only failed creations without a second AI call", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 760 });
  const app = await openChat(page, {
    reply: "Mình đề xuất 3 thay đổi.",
    tasks: [
      { name: "Tập đàn", date: day },
      { name: "Đi bộ", date: day },
    ],
    edits: [{ id: "t1", patch: { done: true } }],
  });
  await app.request("Thêm tập đàn, đi bộ rồi tick gửi bản dựng");
  const dialog = app.dialog;
  await expect(dialog.getByText(/Đã lưu 2\/3 việc/)).toBeVisible();
  await expect(dialog.getByRole("button", { name: /Áp dụng/ })).toHaveCount(0);
  expect(app.tasks[0].done).toBe(true);
  await dialog.getByRole("button", { name: "Thử lưu lại" }).click();
  await expect.poll(() => app.tasks.length).toBe(3);
  const writes = app.calls("create");
  expect(writes.map((d) => d.name)).toEqual(["Tập đàn", "Đi bộ", "Đi bộ"]);
  expect(writes[2].clientRequestId).toBe(writes[1].clientRequestId);
  expect(app.calls("chat")).toHaveLength(1);
  expect(app.calls("update")).toEqual([{ id: "t1", done: true }]);
});

test("project manager previews rename, resumes after reload, allows project creation without AI", async ({
  page,
}) => {
  const app = await openChat(page);
  const d = app.dialog;
  await d.getByRole("button", { name: "Dự án" }).click();
  await d.getByRole("combobox").selectOption("Sao");
  await d.getByLabel("Tên mới").fill("Vườn");
  await d.getByRole("button", { name: "Xem trước" }).click();
  await expect(d.getByText("Sao → Vườn")).toBeVisible();
  expect(app.calls("projects", "PATCH")).toEqual([{ from: "Sao", to: "Vườn" }]);
  await d.getByRole("button", { name: "Xác nhận" }).click();
  await expect(d.getByText("Mất kết nối Notion")).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Hỏi AI", exact: true }).click();
  await d.getByRole("button", { name: "Tiếp tục" }).click();
  await expect(d.getByText(/Đã đổi “Sao”/)).toBeVisible();
  expect(app.calls("projects", "PATCH").map((r) => r.token)).toEqual([undefined, "confirmed", "confirmed"]);
  await d.getByRole("button", { name: "Dự án" }).click();
  await d.getByLabel("Tên mới").fill("Đồi");
  await d.getByRole("button", { name: "Xem trước" }).click();
  await d.getByRole("button", { name: "Xác nhận" }).click();
  await expect(d.getByText(/Đã lưu dự án “Đồi”/)).toBeVisible();
  expect(app.calls("projects", "POST")).toEqual([{ name: "Đồi" }]);
  expect(app.calls("chat")).toHaveLength(0);
});

test("an immediate AI edit creates a project before tagging the task and opens the saved details", async ({
  page,
}) => {
  const patch = { taskType: TASK_TYPES[1], project: ["Sao", "Sao Mai"] };
  const app = await openChat(page, {
    reply: "Gắn thêm dự án Sao Mai.",
    applyImmediately: true,
    newProjects: ["Sao Mai"],
    edits: [{ id: "t1", patch }],
  });
  await app.request("Đổi Gửi bản dựng sang Part-time và thêm dự án mới Sao Mai, giữ cả Sao");
  await app.dialog.getByRole("button", { name: "Xem chi tiết", exact: true }).click();
  expect(app.writes()).toEqual(["/api/projects", "/api/update"]);
  expect(app.calls("projects", "POST")).toEqual([{ name: "Sao Mai" }]);
  expect(app.calls("update", "PATCH")).toEqual([{ id: "t1", ...patch }]);
  const editor = page.getByRole("dialog", { name: "Sửa công việc" });
  await expect(editor.getByRole("textbox", { name: "Tên công việc" })).toHaveValue("Gửi bản dựng");
  for (const name of ["Sao", "Sao Mai", "Part-time"]) {
    await expect(editor.getByRole("button", { name, exact: true })).toHaveAttribute("aria-pressed", "true");
  }
  await expect(editor.getByRole("button", { name: "Mây", exact: true })).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await page.reload();
  const saved = page.locator('[data-row="t1"]');
  await expect(saved.locator(".project-tag")).toHaveText(["Sao", "Sao Mai"]);
  await expect(saved.locator(".type-tag")).toHaveText("Part-time");
});

test("failed project creation retries without another AI call or duplicate task", async ({ page }) => {
  const task = { name: "Làm poster", date: day, taskType: TASK_TYPES[1], project: ["Sao Mai"] };
  const app = await openChat(
    page,
    {
      reply: "Đề xuất tạo việc và dự án Sao Mai.",
      newProjects: ["Sao Mai"],
      tasks: [task],
    },
    { failFirstProject: true },
  );
  await app.request("Thêm việc Làm poster cho dự án mới Sao Mai");
  await expect(app.dialog.getByRole("alert")).toBeVisible();
  expect(app.writes()).toEqual(["/api/projects"]);
  expect(app.tasks).toHaveLength(1);
  await app.dialog.getByRole("button", { name: "Thử lưu lại" }).click();
  await expect(app.dialog.getByRole("button", { name: "Xem chi tiết", exact: true })).toBeVisible();
  expect(app.tasks).toHaveLength(2);
  expect(app.writes()).toEqual(["/api/projects", "/api/projects", "/api/create"]);
  expect(app.calls("projects", "POST")).toEqual([{ name: "Sao Mai" }, { name: "Sao Mai" }]);
  expect(app.calls("chat")).toHaveLength(1);
  expect(app.tasks[1]).toMatchObject(task);
});

test("an explicit standalone project request saves immediately and appears in the task editor", async ({
  page,
}) => {
  const app = await openChat(page, {
    reply: "Tạo dự án Sao Mai.",
    applyImmediately: true,
    project: { kind: "create", name: "Sao Mai" },
  });
  await app.request("Tạo dự án Sao Mai");
  await expect(app.dialog.getByText(/Đã lưu dự án “Sao Mai”/)).toBeVisible();
  expect(app.writes()).toEqual(["/api/projects"]);
  expect(app.calls("projects", "POST")).toEqual([{ name: "Sao Mai" }]);
  await app.dialog.getByRole("button", { name: "Đóng", exact: true }).click();
  await page.getByRole("button", { name: "Sửa Gửi bản dựng", exact: true }).click();
  await expect(app.dialog.getByRole("button", { name: "Sao Mai", exact: true })).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await expect(app.dialog.getByRole("button", { name: "Sao", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("mixed task commands provide per-task details and one batch undo", async ({ page }) => {
  const app = await openChat(page, {
    reply: "Đổi hai việc",
    tasks: [{ name: "Vẽ poster", date: day }],
    edits: [{ id: "t1", patch: { session: "🌙 Tối" } }],
  });
  await app.request("Thêm vẽ poster và chuyển Gửi bản dựng sang tối");
  const d = app.dialog;
  await expect(d.getByText("Đã lưu 2 thay đổi.")).toBeVisible();
  await expect(d.getByRole("button", { name: /Xem chi tiết/ })).toHaveCount(2);
  expect(app.calls("update")).toEqual([{ id: "t1", session: "🌙 Tối", planOrder: null }]);
  await d.getByRole("button", { name: "Hoàn tác" }).click();
  await expect(d.getByText("Đã hoàn tác.")).toBeVisible();
  expect(app.tasks).toHaveLength(1);
  expect(app.tasks[0]).toMatchObject({ id: "t1", session: "🌅 Sáng", planOrder: 0 });
  expect(app.calls("delete")).toEqual([{ id: "t2" }]);
});

test("a request for suggestions remains read-only even if an action is returned", async ({ page }) => {
  const app = await openChat(page, {
    reply: "Đây là gợi ý.",
    applyImmediately: true,
    newProjects: ["Gió"],
    tasks: [{ name: "Làm poster", project: ["Gió"], date: day }],
    edits: [{ id: "t1", patch: { done: true } }],
  });
  await app.request("Gợi ý thêm việc cho tuần này");
  await expect(app.dialog.getByText("Đây là gợi ý.")).toBeVisible();
  expect(app.writes()).toEqual([]);
});
