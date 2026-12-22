import test from "node:test";
import assert from "node:assert/strict";
import { createDemo } from "../scripts/demo.mjs";
import { SESSIONS, TASK_TYPES } from "../lib/catalog.js";

const day = "2026-08-08";

test("demo supports planning, retry and reset without a network or an AI key", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", () => {
    throw new Error("Unexpected external call");
  });
  const demo = createDemo(day);
  const initial = await demo("/api/tasks", "GET");
  assert.equal(initial.demo, true);
  const draft = { name: "Đi bơi", date: day, taskType: TASK_TYPES[2], clientRequestId: "retry" };
  const { id } = await demo("/api/create", "POST", draft);
  assert.equal((await demo("/api/create", "POST", draft)).id, id);
  const saved = await demo("/api/plan", "POST", {
    sessions: [{ id, session: SESSIONS[2] }],
    orders: [{ id, order: 20 }],
  });
  assert.equal(saved.results.length, 1);
  const { task } = await demo("/api/update", "PATCH", { id, done: true });
  assert.equal(task.session, SESSIONS[2]);
  assert.equal(task.planOrder, 20);
  assert.equal(task.done, true);
  const { tasks } = await createDemo(day)("/api/tasks", "GET");
  assert.equal(tasks.length, initial.tasks.length);
  assert.equal(tasks.some((t) => t.id === id), false);
  assert.equal((await demo("/api/chat", "POST")).noKey, true);
  assert.equal(fetch.mock.callCount(), 0);
});

test("a demo project rename cannot absorb new tasks after confirmation", async () => {
  const demo = createDemo(day);
  const rename = { from: "Mây", to: "Mưa" };
  const preview = await demo("/api/projects", "PATCH", rename);
  await demo("/api/create", "POST", { name: "Ảnh", project: [rename.from, "KUN"] });
  await assert.rejects(demo("/api/projects", "PATCH", preview), { status: 409 });
  const fresh = await demo("/api/projects", "PATCH", rename);
  assert.equal(fresh.count, preview.count + 1);
  const { changed } = await demo("/api/projects", "PATCH", fresh);
  assert.equal(changed, fresh.count);
  const { tasks } = await demo("/api/tasks", "GET");
  assert.deepEqual(tasks.find((t) => t.name === "Ảnh").project, ["Mưa", "KUN"]);
});

test("demo uses the same client proposals for Parttime and project changes, without calling a model", async () => {
  const demo = createDemo(day);
  const send = (content) => demo("/api/chat", "POST", { messages: [{ role: "user", content }] });
  const create = await send("Thêm việc Làm poster cho cậu Tuân, dự án Sao Mai");
  assert.equal(create.applyImmediately, true);
  assert.deepEqual(create.newProjects, ["Sao Mai"]);
  assert.equal(create.tasks[0].taskType, TASK_TYPES[1]);
  const attach = await send("Gắn Gửi storyboard cho khách vào dự án Sao Mai");
  assert.equal(attach.applyImmediately, true);
  assert.deepEqual(attach.edits[0].patch.project, ["Mây", "Sao Mai"]);
  const standalone = await send("Tạo dự án Sao Mai");
  assert.equal(standalone.applyImmediately, true);
  assert.deepEqual(standalone.project, { kind: "create", name: "Sao Mai" });
  assert.equal((await demo("/api/projects", "GET")).projects.includes("Sao Mai"), false);
});
