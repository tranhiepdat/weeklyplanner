const { test, expect } = require("@playwright/test");

const day = "2026-09-07";
async function openChat(page, reply) {
  const tasks = [{ id: "t1", name: "Gửi bản dựng", date: day, taskType: "💼 Works",
    done: false, project: ["Sao"], priority: [], planTier: null, planOrder: 0, session: "🌅 Sáng", icon: "" }];
  let projects = ["Sao", "Mây"];
  const calls = [];
  let failNextCreation = true, failRename = true;
  await page.clock.setFixedTime(new Date(day + "T03:00:00Z"));
  await page.addInitScript(() => localStorage.setItem("dat-volume", "0"));
  await page.route("**/api/**", async route => {
    const req = route.request();
    const method = req.method(), path = new URL(req.url()).pathname, body = req.postDataJSON();
    calls.push({ method, path, body });
    const send = (json, status = 200) => route.fulfill({ json, status });
    if (path === "/api/tasks") return send({ tasks, mode: "snapshot", syncedAt: day + "T03:00:00Z" });
    if (path === "/api/mood") return send({ moods: {} });
    if (path === "/api/chat") return send(reply);
    if (path === "/api/update") {
      const task = tasks.find(t => t.id === body.id);
      Object.assign(task, body);
      return send({ task });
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
  const request = async text => {
    await dialog.getByLabel("Nhắn trợ lý").fill(text);
    await dialog.getByRole("button", { name: "Gửi", exact: true }).click();
  };
  return { dialog, request, tasks, calls: (path, method) =>
    calls.filter(r => r.path === "/api/" + path && (!method || method === r.method)).map(r => r.body) };
}

test("single AI edit applies immediately and supports undo inside the dialog", async ({ page }) => {
  const app = await openChat(page, { reply: "OK", applyImmediately: true,
    edits: [{ id: "t1", patch: { done: true } }] });
  await app.request("Đã xong gửi bản dựng");
  await app.dialog.getByRole("button", { name: "Hoàn tác" }).click();
  await expect(app.dialog.getByText("Đã hoàn tác.")).toBeVisible();
  expect(app.calls("update")).toEqual([{ id: "t1", done: true }, { id: "t1", done: false }]);
  const [body] = app.calls("chat");
  expect(body.context.stats.today.earned).toBe(0);
  expect(body.context.refs[0].id).toBe("t1");
  expect(body.tasks).toBeUndefined();
});

test("bulk preview selects rows and retries only failed creations without a second AI call", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 760 });
  const app = await openChat(page, {
    reply: "Mình đề xuất 3 thay đổi.",
    tasks: [{ name: "Tập đàn", date: day }, { name: "Đi bộ", date: day }],
    edits: [{ id: "t1", patch: { done: true } }],
  });
  await app.request("Thêm tập đàn, đi bộ rồi tick gửi bản dựng");
  const dialog = app.dialog;
  await expect(dialog.getByText("Xem trước thay đổi")).toBeVisible();
  expect(app.calls("create")).toHaveLength(0);
  await dialog.getByRole("checkbox", { name: /Gửi bản dựng/ }).uncheck();
  await dialog.getByRole("button", { name: "Áp dụng (2)" }).click();
  await dialog.getByRole("button", { name: "Thử lưu lại" }).click();
  await expect.poll(() => app.tasks.length).toBe(3);
  const writes = app.calls("create");
  expect(writes.map(d => d.name)).toEqual(["Tập đàn", "Đi bộ", "Đi bộ"]);
  expect(writes[2].clientRequestId).toBe(writes[1].clientRequestId);
  expect(app.calls("chat")).toHaveLength(1);
  expect(app.calls("update")).toHaveLength(0);
});

test("project manager previews rename, resumes after reload, allows project creation without AI", async ({ page }) => {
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
  expect(app.calls("projects", "PATCH").map(r => r.token)).toEqual([undefined, "confirmed", "confirmed"]);
  await d.getByRole("button", { name: "Dự án" }).click();
  await d.getByLabel("Tên mới").fill("Đồi");
  await d.getByRole("button", { name: "Xem trước" }).click();
  await d.getByRole("button", { name: "Xác nhận" }).click();
  await expect(d.getByText(/Đã lưu dự án “Đồi”/)).toBeVisible();
  expect(app.calls("projects", "POST")).toEqual([{ name: "Đồi" }]);
  expect(app.calls("chat")).toHaveLength(0);
});
