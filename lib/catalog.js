// Keep the Notion value, palette key and UI label in the same display/sort order.
const taskTypes = [
  ["💼 Works", "work", "Công việc"],
  ["💻 Part-time", "parttime", "Part-time"],
  ["🎨 FREELANCE", "freelance", "FREELANCE"],
  ["🏥 Health", "health", "Sức khỏe"],
  ["🧹 Chore", "chore", "Việc nhà"],
  ["👨‍👩‍👧 Family", "family", "Gia đình"],
  ["🎮 Entertainment", "entertainment", "Giải trí"],
  ["🏖️ Vacation", "vacation", "Du lịch"],
];
export const TASK_TYPES = taskTypes.map(([value]) => value);
export const TYPES = taskTypes.map(([, key]) => key);
export const LABELS = taskTypes.map(([, , label]) => label);
export const SESSIONS = ["🌅 Sáng", "🏢 Office (11–7h)", "🌙 Tối"];
export const PRIORITIES = ["🔴 Urgent", "🟡 Important"];
export const dayNames = ["Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy", "Chủ nhật"];
export const dayIndex = (iso) => (new Date(iso + "T12:00:00Z").getUTCDay() + 6) % 7;
export const advance = (iso, offset) =>
  new Date(Date.parse(iso + "T12:00:00Z") + offset * 86400000).toISOString().slice(0, 10);
export const shortDate = (date) => date.slice(5).split("-").reverse().join("/");
export const weekOf = (iso) => Array.from({ length: 7 }, (_, i) => advance(iso, i - dayIndex(iso)));

export function typeIndex(type) {
  const key = (type || "")
    .toLowerCase()
    .replace(/personal|part[ -]time/, "parttime")
    .replace(/free[ -]lance/, "freelance");
  const idx = TYPES.findIndex((word) => key.includes(word));
  return idx < 0 ? TYPES.length : idx;
}

export function sessionIndex(task) {
  return [/sáng/i, /office|chiều/i, /tối/i].findIndex((name) => name.test(task.session));
}

export function flags(task) {
  const p = (task.priority || []).join(" ").toLowerCase();
  return {
    urgent: p.includes("urgent"),
    important: p.includes("important"),
    pinned: task.planTier === "must",
  };
}

const priorityLevels = 4;
const flagRank = ({ urgent, important }) => (urgent ? 0 : 2) + (important ? 0 : 1);

// Chat ranks by priority alone, independent of the board's category order.
export function priorityRank(task) {
  const status = flags(task);
  return (status.pinned ? 0 : priorityLevels) + flagRank(status);
}

export function group(task, mode) {
  if (mode === "session") return 0;
  if (mode === "type") return typeIndex(task.taskType);
  // Pins have one group per type, including unclassified pins at TYPES.length.
  // Unpinned tasks share the last group regardless of type.
  const status = flags(task);
  const bucket = status.pinned ? typeIndex(task.taskType) : TYPES.length + 1;
  return bucket * priorityLevels + flagRank(status);
}
const order = (t) => t.planOrder ?? Infinity;
export const sortTasks = (items, mode) =>
  [...items].sort(
    (a, b) => group(a, mode) - group(b, mode) || order(a) - order(b) || a.id.localeCompare(b.id),
  );

// Both the daily board and a past-day recap use these session lists.
// A checked card keeps its position until its completion animation finishes.
export function sortDayTasks(items, mode, finishing = () => false) {
  const bySession = new Map(
    [...SESSIONS.keys(), -1].map((key) => [key, { rows: [], finished: [] }]),
  );
  let doneCount = 0;
  let pending = false;
  for (const task of items) {
    const section = bySession.get(sessionIndex(task));
    if (task.done && !finishing(task)) {
      section.finished.push(task);
      doneCount++;
    } else {
      section.rows.push(task);
      if (task.id.startsWith("temp-")) pending = true;
    }
  }
  for (const section of bySession.values()) {
    section.rows = sortTasks(section.rows, mode);
    section.finished = sortTasks(section.finished, mode);
  }
  return { bySession, doneCount, pending };
}

// Derive the insertion slot from the rendered peers. Never change another
// bucket's relative order or send a new priority just because a card moved.
export function targetAt(rows, task, mode, rawIndex) {
  const rank = group(task, mode);
  const start = rows.filter((t) => group(t, mode) < rank).length;
  const end = rows.filter((t) => group(t, mode) <= rank).length;
  return Math.max(start, Math.min(end, rawIndex));
}

export function movePatches(items, id, session, index, mode) {
  const active = items.filter((t) => !t.done && !t.id.startsWith("temp-"));
  const moved = active.find((t) => t.id === id);
  if (!moved) return [];
  const dest = active.filter((t) => sessionIndex(t) === session);
  const visible = sortTasks(dest, mode);
  const others = visible.filter((t) => t.id !== id);
  const slot = targetAt(others, moved, mode, index);
  if (visible[slot]?.id === id) return [];
  const peers = others.filter((t) => group(t, mode) === group(moved, mode));
  const before = peers.includes(others[slot]) && others[slot];
  const after = peers.includes(others[slot - 1]) && others[slot - 1];
  const manual = sortTasks(others, "session");
  const at = before ? manual.indexOf(before) : after ? manual.indexOf(after) + 1 : manual.length;
  const patch = sessionIndex(moved) === session ? {} : { session: SESSIONS[session] || null };
  if (!manual.length) return [{ id, ...patch, planOrder: 0 }];
  const left = at ? manual[at - 1].planOrder : (manual[0]?.planOrder ?? 0) - 2048;
  const right = at < manual.length ? manual[at].planOrder : (left ?? 0) + 2048;
  const midpoint = (left + right) / 2;
  if (left != null && right != null && left < midpoint && midpoint < right) {
    return [{ id, ...patch, planOrder: midpoint }];
  }
  // Tasks without an order (or exhausted gaps) need one initial normalization.
  manual.splice(at, 0, moved);
  return manual.flatMap((t, i) => {
    const diff = t.id === id ? { ...patch } : {};
    if (t.planOrder !== i * 1024) diff.planOrder = i * 1024;
    return Object.keys(diff).length ? [{ id: t.id, ...diff }] : [];
  });
}
