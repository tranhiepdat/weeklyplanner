import test from "node:test";
import assert from "node:assert/strict";
import {
  SESSIONS,
  PRIORITIES,
  movePatches,
  sortTasks,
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
