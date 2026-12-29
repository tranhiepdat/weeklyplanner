import test from "node:test";
import assert from "node:assert/strict";
import {
  SESSIONS,
  TASK_TYPES,
  PRIORITIES,
  movePatches,
  priorityRank,
  sortTasks,
  sortDayTasks,
  targetAt,
  typeIndex,
  sessionIndex,
  weekOf,
} from "../lib/catalog.js";
const [urgent, important] = PRIORITIES;
const row = (id, priority = [], planOrder = null, planTier = null) => ({
  id,
  priority,
  planOrder,
  planTier,
  session: SESSIONS[0],
});
const titles = (items, mode = "priority") => sortTasks(items, mode).map((t) => t.id);
const pin = (id, taskType, priority, order) => ({ ...row(id, priority, order, "must"), taskType });

test("pins come first even ahead of dual flags, user order resolves identical priorities", () => {
  const items = [
    row("normal"),
    row("important", [important]),
    row("urgent", [urgent]),
    row("both", [important, urgent]),
    row("pin", [], null, "must"),
    row("pin-urgent", [urgent], null, "must"),
    row("first", [urgent], 1),
  ];
  assert.deepEqual(titles(items), ["pin-urgent", "pin", "both", "first", "urgent", "important", "normal"]);
  assert.equal(typeIndex("Personal"), typeIndex("💻 Parttime"));
  assert.equal(sessionIndex({ session: "Khác" }), -1);
  assert.deepEqual(weekOf("2026-01-01"), [
    "2025-12-29",
    "2025-12-30",
    "2025-12-31",
    "2026-01-01",
    "2026-01-02",
    "2026-01-03",
    "2026-01-04",
  ]);
});

test("priority groups only pins by type, then flags and manual order, even in completed sessions", () => {
  const [work, parttime, freelance, health] = TASK_TYPES;
  const items = [
    pin("untyped", null, [], 0),
    pin("freelance", freelance, [urgent, important], 1),
    pin("later", parttime, [urgent], 9),
    pin("work", work, [], 10),
    pin("legacy", "🧍 Personal", [urgent], 8),
    pin("important", parttime, [important], 3),
    pin("both", parttime, [urgent, important], 11),
    { ...row("low", [], 0), taskType: work },
    { ...row("high", [urgent, important], 3), taskType: health },
  ];
  const expected = ["work", "both", "legacy", "later", "important", "freelance", "untyped", "high", "low"];
  assert.deepEqual(titles(items), expected);
  const done = items.map((t) => ({ ...t, done: true, date: "2026-09-10" }));
  const { bySession } = sortDayTasks(done, "priority");
  assert.deepEqual(bySession.get(0).finished.map((t) => t.id), expected);
});

test("priority drag slots stay within pinned type and flag peers, including across sessions", () => {
  const [work, parttime, freelance] = TASK_TYPES;
  const a = pin("a", parttime, [], 40);
  const others = [
    pin("work", work, [], 10),
    pin("urgent", parttime, [urgent], 20),
    pin("b", parttime, [], 30),
    pin("freelance", freelance, [], 50),
    row("normal", [], 60),
  ];
  assert.equal(targetAt(others, a, "priority", 0), 2);
  assert.equal(targetAt(others, a, "priority", 5), 3);
  assert.deepEqual(movePatches([...others, a], "a", 0, 5, "priority"), []);
  const patch = movePatches([...others, a], "a", 0, 0, "priority");
  assert.deepEqual(patch, [{ id: "a", planOrder: 25 }]);
  const fromEvening = { ...a, session: SESSIONS[2] };
  assert.deepEqual(movePatches([...others, fromEvening], "a", 0, 0, "priority"), [
    { ...patch[0], session: SESSIONS[0] },
  ]);
});

test("chat priority rank remains category independent", () => {
  for (const taskType of [...TASK_TYPES, null]) {
    const levels = [[urgent, important], [urgent], [important], []];
    assert.deepEqual(levels.map((p) => priorityRank(pin("pin", taskType, p))), [0, 1, 2, 3]);
    assert.deepEqual(levels.map((p) => priorityRank({ ...row("other", p), taskType })), [4, 5, 6, 7]);
  }
});

test("completed sessions on past days honor type, manual and priority order independently", () => {
  const [work, parttime, freelance, health] = TASK_TYPES;
  const finished = (id, taskType, order, session = SESSIONS[0]) => ({
    ...row(id, [], order), session, taskType, date: "2026-09-10", done: true,
  });
  const tasks = [
    finished("late", parttime, 40),
    finished("other", null, 0, null),
    { ...finished("health", health, 20), planTier: "must" },
    finished("legacy", "🧍 Personal", 10),
    finished("freelance", freelance, 15),
    finished("office", health, 0, SESSIONS[1]),
    finished("work", work, 30),
    finished("unscheduled", work, 1, null),
  ];
  const original = structuredClone(tasks);
  function ids(mode, key = 0) {
    const { bySession, doneCount } = sortDayTasks(tasks, mode);
    assert.equal(doneCount, tasks.length);
    return bySession.get(key).finished.map((t) => t.id);
  }
  assert.deepEqual(ids("type"), ["work", "legacy", "late", "freelance", "health"]);
  assert.deepEqual(ids("type", 1), ["office"]);
  assert.deepEqual(ids("type", 2), []);
  assert.deepEqual(ids("type", -1), ["unscheduled", "other"]);
  assert.deepEqual(ids("session"), ["legacy", "freelance", "health", "work", "late"]);
  assert.deepEqual(ids("priority"), ["health", "legacy", "freelance", "work", "late"]);
  assert.deepEqual(tasks, original);
});

test("a checked task stays in the active type order until it joins its sorted completed session", () => {
  const [work, parttime, freelance, health] = TASK_TYPES;
  const items = [
    { ...row("completed"), taskType: health, done: true },
    { ...row("temp-new"), taskType: health },
    { ...row("leaving"), taskType: parttime, done: true },
    { ...row("open"), taskType: work },
    { ...row("independent"), taskType: freelance },
  ];
  const during = sortDayTasks(items, "type", (task) => task.id === "leaving");
  assert.equal(during.pending, true);
  assert.equal(during.doneCount, 1);
  assert.deepEqual(during.bySession.get(0).rows.map((t) => t.id), ["open", "leaving", "independent", "temp-new"]);
  const after = sortDayTasks(items, "type");
  assert.equal(after.doneCount, 2);
  assert.deepEqual(after.bySession.get(0).finished.map((t) => t.id), ["leaving", "completed"]);
  assert.deepEqual(after.bySession.get(0).rows.map((t) => t.id), ["open", "independent", "temp-new"]);
});

test("priority reorder clamps within the same rank without touching hidden or unrelated tasks", () => {
  const list = [
    row("A", [important], 2),
    row("B", [urgent], 3),
    row("C", [important], 4),
    { ...row("D"), done: true },
    row("temp-draft"),
  ];
  const changes = movePatches(list, "C", 0, 0, "priority");
  assert.equal(changes.length, 1);
  assert.equal(changes[0].id, "C");
  const next = list.slice(0, 3).map((t) => ({ ...t, ...changes.find((p) => p.id === t.id) }));
  assert.deepEqual(titles(next), ["B", "C", "A"]);
  assert.deepEqual(movePatches(list, "A", 0, 0, "priority"), []);
  assert.deepEqual(movePatches(list, "D", 0, 0, "session"), []);
  assert.deepEqual(movePatches(list, "temp-draft", 0, 0, "session"), []);
});

test("an initial reorder normalizes missing order fields then moves only one card", () => {
  const list = [row("A"), row("B"), row("C")];
  const changes = movePatches(list, "B", 0, 2, "session");
  const next = list.map((t) => ({ ...t, ...changes.find((p) => p.id === t.id) }));
  assert.deepEqual(titles(next, "session"), ["A", "C", "B"]);
  const cross = movePatches(next, "C", 1, 0, "priority");
  assert.deepEqual(cross, [{ id: "C", session: SESSIONS[1], planOrder: 0 }]);
  assert.equal(movePatches(next, "B", 0, 0, "session").length, 1);
});
