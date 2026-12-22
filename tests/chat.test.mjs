import test from "node:test";
import assert from "node:assert/strict";
import { compactChatContext, prepareChatEdit } from "../lib/chat-context.js";
import handler from "../pages/api/chat.js";

test("compact chat context keeps reference IDs and caps examples for 1438 tasks", () => {
  const tasks = Array.from({ length: 1438 }, (_, i) => ({
    id: String(i),
    name: `Work ${i}`,
    date: i < 50 ? "2026-09-10" : "2025-01-01",
    taskType: "Work",
    project: ["Project"],
    done: false,
  }));
  const c = compactChatContext(tasks, "2026-09-10");
  assert.deepEqual(
    c.refs.map((t) => t.id),
    tasks.slice(0, 40).map((t) => t.id),
  );
  assert.equal(c.byType.Work.length, 6);
  assert.equal(c.byProj.Project.length, 5);
  const before = JSON.stringify({ tasks }).length,
    after = JSON.stringify({ context: c }).length;
  assert.ok(after < before * 0.1);
  console.log(`Chat payload fixture: ${before} → ${after} bytes`);
});

test("chat accepts legacy and compact context, times AI and rejects truncated output", async () => {
  process.env.ANTHROPIC_API_KEY = "test";
  const tasks = [
    {
      id: "real-id",
      name: "Task",
      date: new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date()),
      done: false,
    },
  ];
  const today = tasks[0].date;
  let truncated = false,
    seen;
  const original = global.fetch;
  global.fetch = async (url, options) => {
    seen = options;
    return new Response(
      JSON.stringify({
        stop_reason: truncated ? "max_tokens" : "end_turn",
        content: [
          {
            type: "text",
            text: JSON.stringify({
              reply: "OK",
              tasks: [],
              moves: [],
              dones: [{ ref: 1, done: true }],
              tiers: [],
            }),
          },
        ],
      }),
    );
  };
  try {
    for (const payload of [{ tasks }, { context: compactChatContext(tasks, today) }]) {
      let data;
      const headers = {};
      await handler(
        { method: "POST", body: { ...payload, messages: [{ role: "user", content: "xong Task" }] } },
        {
          setHeader: (k, v) => (headers[k] = v),
          status() {
            return this;
          },
          json(d) {
            data = d;
          },
          end() {},
        },
      );
      assert.equal(data.dones[0].id, "real-id");
      assert.ok(seen.signal);
      assert.match(headers["Server-Timing"], /ai;dur=/);
    }
    truncated = true;
    let data;
    await handler(
      { method: "POST", body: { tasks, messages: [{ role: "user", content: "xong" }] } },
      {
        setHeader() {},
        status() {
          return this;
        },
        json(d) {
          data = d;
        },
        end() {},
      },
    );
    assert.deepEqual(data.tasks, []);
    assert.equal(data.dones, undefined);
  } finally {
    global.fetch = original;
  }
});

import { vietnamDay } from "../lib/planner-store.js";
import { advance, PRIORITIES, SESSIONS, TASK_TYPES } from "../lib/catalog.js";

const today = vietnamDay();
const task = { id: "private-reference", date: today, name: "Dựng cảnh", project: ["Sao"], done: false };

function model(t) {
  const saved = process.env.ANTHROPIC_API_KEY;
  process.env.ANTHROPIC_API_KEY = "fixture";
  t.after(() => {
    if (saved === undefined) delete process.env.ANTHROPIC_API_KEY;
    else process.env.ANTHROPIC_API_KEY = saved;
  });
  let response, sent;
  t.mock.method(global, "fetch", async (url, options) => {
    assert.equal(url, "https://api.anthropic.com/v1/messages");
    sent = JSON.parse(options.body);
    return new Response(
      JSON.stringify({
        stop_reason: "end_turn",
        content: [{ type: "text", text: JSON.stringify({ reply: "Dự kiến", ...response }) }],
      }),
    );
  });
  return async (content, reply, tasks = [task]) => {
    response = reply;
    const context = compactChatContext(tasks, today, { query: content });
    let data;
    await handler(
      { method: "POST", body: { messages: [{ role: "user", content }], context } },
      {
        setHeader() {},
        status() {
          return this;
        },
        json(d) {
          data = d;
        },
        end() {},
      },
    );
    return { data, sent };
  };
}

test("selection, matching names and priority outrank stale references, while scores include done health work", () => {
  const date = "2026-11-05";
  const history = Array.from({ length: 45 }, (_, i) => ({
    name: "Cũ " + i,
    id: String(i),
    date: "2026-11-01",
    done: true,
  }));
  const context = compactChatContext(
    [
      ...history,
      { id: "selected", date: "2026-12-02", name: "Báo cáo", taskType: "🧍 Personal" },
      { id: "today", date, name: "Họp", priority: PRIORITIES },
      { id: "old", date: "2025-08-01", name: "Lồng tiếng" },
      { id: "temp-busy", date, name: "Đang lưu" },
      { id: "health", date, name: "Đi bộ", done: true, taskType: "🏥 Health" },
    ],
    date,
    { selectedDate: "2026-12-02", query: "Dời lồng tiếng" },
  );
  assert.equal(context.refs[0].id, "old");
  assert.ok(context.refs.some((t) => t.id === "today"));
  assert.equal(context.refs.find((t) => t.id === "selected").taskType, "💻 Part-time");
  assert.ok(!context.refs.some((t) => t.id.startsWith("temp-")));
  assert.equal(context.stats.today.earned, 7);
  assert.equal(context.stats.today.cats.health, 7);
  assert.equal(context.stats.month.start, "2026-12-01");
  assert.equal(context.workload[date]["Chưa xếp"], 1);
});

test("clear single and mixed commands apply immediately while questions remain read-only", async (t) => {
  const ask = model(t);
  const changes = { applyImmediately: true, edits: [{ ref: 1, patch: { done: true } }] };
  const { data, sent } = await ask("Tick xong dựng cảnh", changes);
  assert.equal(data.applyImmediately, true);
  assert.equal(data.edits[0].id, task.id);
  assert.ok(!JSON.stringify(sent).includes(task.id));
  assert.ok(!sent.system.includes(task.name));
  assert.ok(sent.messages[0].content.includes("previousAverage"));
  const query = await ask("Dựng cảnh đã xong chưa?", changes);
  assert.equal(query.data.applyImmediately, false);
  const group = await ask("Tick xong dựng cảnh và thêm ăn cơm", {
    ...changes,
    tasks: [{ name: "Ăn cơm", date: today }],
  });
  assert.equal(group.data.applyImmediately, true);
  assert.equal(group.data.edits.length, 1);
  assert.equal(group.data.tasks.length, 1);
  for (const message of [
    "Nên làm gì trước?",
    "Gợi ý dời lịch",
    "Đề xuất thêm việc đi chợ",
    "So sánh năng suất",
    "Đừng lưu thay đổi",
  ]) {
    const advice = await ask(message, changes);
    assert.deepEqual(advice.data.tasks, []);
    assert.deepEqual(advice.data.edits, []);
    assert.equal(advice.data.applyImmediately, false);
  }
  const bulk = await ask(
    "Chuyển tất cả việc sang ngày mai",
    {
      applyImmediately: false,
      edits: [1, 2].map((ref) => ({ ref, patch: { date: advance(today, 1) } })),
    },
    [task, { ...task, id: "two", name: "Tập đàn" }],
  );
  assert.equal(bulk.data.applyImmediately, true);
  assert.equal(bulk.data.edits.length, 2);
});

test("project, type, priority, date, session, and an explicit pin can be updated together", async (t) => {
  const ask = model(t);
  const patch = {
    date: advance(today, 1),
    taskType: TASK_TYPES[2],
    priority: PRIORITIES,
    session: SESSIONS[1],
    project: ["Sao"],
    planTier: "must",
  };
  const { data } = await ask("Ghim Dựng cảnh, dự án Sao, gấp và quan trọng", {
    edits: [{ ref: 1, patch }],
  });
  assert.deepEqual(data.edits[0].patch, patch);
  const created = await ask("Thêm chỉnh âm hôm nay", {
    tasks: [{ name: "Chỉnh âm", date: today, taskType: "🧍 Personal", tier: "must" }],
  });
  assert.equal(created.data.tasks[0].taskType, "💻 Part-time");
  assert.equal(created.data.tasks[0].planTier, undefined);
  const unpin = await ask("Bỏ ghim Dựng cảnh", { edits: [{ ref: 1, patch: { planTier: null } }] });
  assert.equal(unpin.data.edits[0].patch.planTier, null);
});

test("ambiguous names, bad refs, unsupported tags and malformed outputs do not cause writes", async (t) => {
  const ask = model(t);
  const ambiguous = await ask("Tick dựng cảnh", { edits: [{ ref: 1, patch: { done: true } }] }, [
    task,
    { ...task, id: "another", date: advance(today, 1) },
  ]);
  assert.match(ambiguous.data.reply, /#2/);
  for (const reply of [
    { edits: [{ ref: 0, patch: { done: true } }] },
    { edits: [{ ref: 2, patch: { done: true } }] },
    { edits: [{ ref: 1, patch: { done: "yes" } }] },
    { edits: [{ ref: 1, patch: { id: task.id } }] },
    { edits: [{ ref: 1, patch: { project: ["Unknown"] } }] },
    { tasks: [{ name: "Phim", date: "2026-02-30" }] },
    { tasks: [{ name: "Phim", date: today, priority: ["bad"] }] },
    { tasks: [{ name: "Phim", date: today }], needsClarification: true },
    { tasks: [{ name: "Phim", date: today }], project: { kind: "create", name: "test" } },
  ]) {
    const { data } = await ask("Thêm phim", reply);
    assert.equal(data.needsClarification, true);
    assert.deepEqual(data.tasks, []);
    assert.deepEqual(data.edits, []);
    assert.equal(data.project, undefined);
  }
});

test("global renames require confirmation and hypothetical project requests are read-only", async (t) => {
  const ask = model(t);
  for (const project of [
    { kind: "rename", from: "Sao", to: "Trăng" },
    { kind: "create", name: "Gió" },
  ]) {
    const { data } = await ask(
      project.kind === "create" ? "Có nên tạo dự án Gió?" : "Đổi tên dự án Sao thành Trăng",
      { project, applyImmediately: true },
    );
    assert.deepEqual(data.project, project.kind === "rename" ? project : undefined);
    assert.equal(data.applyImmediately, false);
  }
});

test("AI day and session moves reset the manual slot, and undo restores the original slot", () => {
  const before = { ...task, session: SESSIONS[0], planOrder: 0 };
  for (const changes of [
    { date: advance(today, 1) },
    { session: SESSIONS[2] },
    { session: null },
    { date: null, session: SESSIONS[1], done: true },
  ]) {
    const { patch, undo } = prepareChatEdit(before, changes);
    assert.deepEqual(patch, { ...changes, planOrder: null });
    assert.equal(undo.planOrder, 0);
    assert.deepEqual({ ...before, ...patch, ...undo }, before);
  }
  const unranked = prepareChatEdit(task, { date: advance(today, 1) });
  assert.equal(unranked.undo.planOrder, null);
  const unchanged = prepareChatEdit(before, { date: before.date, session: before.session, done: true });
  assert.equal(Object.hasOwn(unchanged.patch, "planOrder"), false);
  assert.equal(Object.hasOwn(unchanged.undo, "planOrder"), false);
});

test("an explicit task number must match the proposed reference, and a partial name cannot auto-apply", async (t) => {
  const ask = model(t);
  const tasks = [task, { ...task, id: "other", name: "Dựng cảnh 12" }];
  const reply = { applyImmediately: true, edits: [{ ref: 1, patch: { done: true } }] };
  const wrong = await ask("Chọn #2", reply, tasks);
  assert.equal(wrong.data.needsClarification, true);
  assert.deepEqual(wrong.data.edits, []);
  const partial = await ask("Tick Dựng cảnh 12", reply, tasks);
  assert.equal(partial.data.applyImmediately, false);
});

test("cậu Tuân default is local to the right task, accent-aware and respects explicit choices", async (t) => {
  const ask = model(t);
  const taskInput = { name: "Dựng clip", date: today };
  for (const person of ["cậu Tuân", "cau Tuan", "CẬU TUÂN", "cậu Tuân".normalize("NFD")]) {
    const { data, sent } = await ask("Thêm dựng clip cho " + person, {
      tasks: [{ ...taskInput, taskType: TASK_TYPES[0] }],
    });
    assert.equal(data.tasks[0].taskType, "💻 Part-time");
    assert.ok(sent.system.includes("cậu Tuân"));
  }
  for (const other of ["cậu Tuấn", "cậu tuần", "tuần này", "cậu TuânAnh"]) {
    const { data } = await ask("Thêm dựng clip cho " + other, { tasks: [taskInput] });
    assert.equal(data.tasks[0].taskType, undefined);
  }
  const explicit = await ask("Thêm dựng clip cho cậu Tuân, loại Gia đình", { tasks: [taskInput] });
  assert.equal(explicit.data.tasks[0].taskType, TASK_TYPES[4]);
  const topic = await ask("Thêm dựng clip sức khỏe cho cậu Tuân, dự án Gia Đình", {
    tasks: [{ ...taskInput, taskType: TASK_TYPES[2] }],
  });
  assert.equal(topic.data.tasks[0].taskType, TASK_TYPES[1]);
  const mixed = await ask("Thêm dựng clip cho cậu Tuân và đi bộ", {
    tasks: [taskInput, { name: "Đi bộ", date: today, taskType: TASK_TYPES[2] }],
  });
  assert.deepEqual(
    mixed.data.tasks.map((v) => v.taskType),
    [TASK_TYPES[1], TASK_TYPES[2]],
  );
});

test("edits fill missing Part-time labels but never overwrite existing types implicitly", async (t) => {
  const ask = model(t);
  const existing = { ...task, name: "Làm phim cho cậu Tuân" };
  const update = { edits: [{ ref: 1, patch: { session: SESSIONS[2], taskType: TASK_TYPES[1] } }] };
  const typed = await ask("Dời việc sang tối", update, [{ ...existing, taskType: TASK_TYPES[0] }]);
  assert.deepEqual(typed.data.edits[0].patch, { session: SESSIONS[2] });
  const blank = await ask("Dời việc sang tối", { edits: [{ ref: 1, patch: { session: SESSIONS[2] } }] }, [
    existing,
  ]);
  assert.equal(blank.data.edits[0].patch.taskType, TASK_TYPES[1]);
});

test("explicitly named new projects can be attached to a new or existing task, without losing unrelated tags", async (t) => {
  const ask = model(t);
  const created = await ask("Thêm xuất video cho cậu Tuân, dự án mới “Mây Trắng”", {
    tasks: [{ name: "Xuất video", date: today, project: ["Mây Trắng"] }],
  });
  assert.deepEqual(created.data.newProjects, ["Mây Trắng"]);
  assert.deepEqual(created.data.tasks[0].project, ["Mây Trắng"]);
  const edited = await ask(
    "Đổi Gửi bản dựng sang Part-time và thêm dự án mới Sao Mai, giữ cả Sao",
    {
      edits: [{ ref: 1, patch: { taskType: TASK_TYPES[1], project: ["Sao Mai"] } }],
    },
    [{ ...task, name: "Gửi bản dựng" }],
  );
  assert.deepEqual(edited.data.edits[0].patch.project, ["Sao", "Sao Mai"]);
  assert.deepEqual(edited.data.newProjects, ["Sao Mai"]);
  const replaced = await ask(
    "Đổi dự án Sao sang Trăng cho việc dựng cảnh",
    {
      edits: [{ ref: 1, patch: { project: ["Trăng"] } }],
    },
    [{ ...task, project: ["Sao", "Đồi"] }],
  );
  assert.deepEqual(replaced.data.edits[0].patch.project, ["Đồi", "Trăng"]);
  const wrong = await ask("Gắn dự án Mây cho dựng cảnh", {
    edits: [{ ref: 1, patch: { project: ["Đồi"] } }],
  });
  assert.equal(wrong.data.needsClarification, true);
  assert.deepEqual(wrong.data.edits, []);
});

test("standalone project creation needs a direct request and an explicit matching name", async (t) => {
  const ask = model(t);
  const project = { kind: "create", name: "Sao Mai" };
  for (const input of ["Tạo dự án Sao Mai", "Thêm project mới “Sao Mai” nhé", "tao du an moi Sao Mai"]) {
    const { data } = await ask(input, { project });
    assert.equal(data.applyImmediately, true);
  }
  const imaginary = await ask("Tạo dự án Gió", { project, applyImmediately: true });
  assert.equal(imaginary.data.project, undefined);
  assert.equal(imaginary.data.needsClarification, true);
});
