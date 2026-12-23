import { ApiError, TASKS_DB_ID, notion, ensureProperties, plainText, dateProperty } from "./notion.js";

export const PLAN_LABELS = { must: "🔥 Bắt buộc", optional: "💤 Để dành" };
export function taskSchema() {
  return {
    Plan: { select: { options: [{ name: PLAN_LABELS.must, color: "red" }, { name: PLAN_LABELS.optional, color: "gray" }] } },
    "Plan Order": { number: { format: "number" } }, "Client Request ID": { rich_text: {} },
  };
}
let ensured;
export function ensureTaskSchema() {
  ensured ??= ensureProperties(TASKS_DB_ID, taskSchema()).catch(error => {
    ensured = null;
    throw error;
  });
  return ensured;
}

export function taskFromPage(page) {
  const p = page.properties, tier = p.Plan?.select?.name;
  return {
    id: page.id, icon: page.icon?.emoji || "", name: plainText(p.Task) || "Untitled", done: !!p.Done?.checkbox,
    date: p["Due Date"]?.date?.start?.slice(0, 10) || null,
    taskType: p["Task Type"]?.select?.name || null, session: p["Buổi"]?.select?.name || null,
    priority: p.Priority?.multi_select?.map(s => s.name) || [], project: p.Project?.multi_select?.map(s => s.name) || [],
    planTier: tier?.includes("Bắt buộc") ? "must" : tier?.includes("Để dành") ? "optional" : null,
    planOrder: typeof p["Plan Order"]?.number === "number" ? p["Plan Order"].number : null,
    lastEditedTime: page.last_edited_time,
  };
}

export async function taskPatchProperties(patch) {
  const props = {};
  if (patch.name !== undefined) {
    if (typeof patch.name !== "string" || !patch.name.trim()) throw new ApiError("Missing name", 400);
    props.Task = { title: [{ text: { content: patch.name.trim().slice(0, 2000) } }] };
  }
  if (patch.done !== undefined) {
    if (typeof patch.done !== "boolean") throw new ApiError("Invalid done value", 400);
    props.Done = { checkbox: patch.done };
  }
  for (const [field, name] of [["session", "Buổi"], ["taskType", "Task Type"]])
    if (patch[field] !== undefined) {
      if (patch[field] !== null && typeof patch[field] !== "string") throw new ApiError(`Invalid ${field}`, 400);
      props[name] = { select: patch[field] ? { name: patch[field] } : null };
    }
  if (patch.date !== undefined) {
    if (patch.date !== null && patch.date !== "") {
      const date = patch.date;
      if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
          !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date)
        throw new ApiError("Invalid task date", 400);
    }
    props["Due Date"] = dateProperty(patch.date);
  }
  for (const [field, name] of [["priority", "Priority"], ["project", "Project"]])
    if (patch[field] !== undefined) {
      if (!Array.isArray(patch[field]) || patch[field].some(n => typeof n !== "string")) throw new ApiError(`Invalid ${field}`, 400);
      props[name] = { multi_select: patch[field].map(name => ({ name })) };
    }
  if (patch.planTier !== undefined) {
    if (patch.planTier !== null && (typeof patch.planTier !== "string" || !Object.hasOwn(PLAN_LABELS, patch.planTier)))
      throw new ApiError("Invalid plan tier", 400);
    props.Plan = { select: patch.planTier ? { name: PLAN_LABELS[patch.planTier] } : null };
  }
  if (patch.planOrder !== undefined) {
    if (patch.planOrder !== null && !Number.isFinite(patch.planOrder)) throw new ApiError("Invalid plan order", 400);
    props["Plan Order"] = { number: patch.planOrder };
  }
  return props;
}

export function validateTaskId(id) {
  if (typeof id !== "string" || !/^[A-Za-z0-9_-]{1,120}$/.test(id)) throw new ApiError("Invalid task id", 400);
}

// Check membership on every write, including archive and batch reorders.
export async function requireTaskPage(id, { allowArchived = false } = {}) {
  validateTaskId(id);
  const existing = await notion(`/pages/${id}`);
  const normalize = value => value?.replaceAll("-", "").toLowerCase();
  if (normalize(existing.parent?.database_id) !== normalize(TASKS_DB_ID))
    throw new ApiError("Task không thuộc cơ sở dữ liệu này.", 404);
  if (!allowArchived && (existing.archived || existing.in_trash))
    throw new ApiError("Task đã bị xóa từ thiết bị khác.", 410);
  return existing;
}

export async function patchTask(id, patch) {
  const properties = await taskPatchProperties(patch);
  if (!Object.keys(properties).length) throw new ApiError("Nothing to update", 400);
  const existing = await requireTaskPage(id);
  // Notion edit timestamps can be rounded to a minute. Compare the actual
  // edited values from the membership read, allowing unrelated edits through.
  if (patch.expected !== undefined) {
    const current = taskFromPage(existing);
    const expected = patch.expected;
    if (!expected || typeof expected !== "object" || Array.isArray(expected))
      throw new ApiError("Invalid edit preconditions", 400);
    const fields = Object.keys(patch).filter(key => Object.hasOwn(current, key) && key !== "id");
    const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const changed = fields.filter(key => !equal(current[key], patch[key]));
    if (changed.some(key => !equal(current[key], expected[key]))) {
      const error = new ApiError("Công việc đã thay đổi ở nơi khác. Hãy kiểm tra bản nháp.", 409);
      error.current = current;
      throw error;
    }
    // A retry after a lost response may already be fully applied.
    if (!changed.length) return current;
  }
  // A page read includes the schema for these properties. Avoid another
  // round trip on cold starts when the requested columns are already present.
  const props = existing.properties;
  if ((patch.planTier !== undefined && props.Plan?.select === undefined) ||
      (patch.planOrder !== undefined && props["Plan Order"]?.number === undefined))
    await ensureTaskSchema();
  const page = await notion(`/pages/${id}`, { method: "PATCH", body: { properties } });
  return taskFromPage(page);
}

export function taskQuery(since, now = Date.now()) {
  if (since === undefined) return { mode: "snapshot", body: { sorts: [{ timestamp: "last_edited_time", direction: "descending" }] } };
  if (typeof since !== "string" || !Number.isFinite(Date.parse(since)) || Date.parse(since) > now + 60000) throw new ApiError("Invalid sync cursor", 400);
  // Notion timestamps can be rounded to the minute. Re-read the previous two
  // minutes and replace by ID; never discard different content at equal times.
  const start = new Date(Date.parse(since) - 120000).toISOString();
  return { mode: "delta", body: { filter: { timestamp: "last_edited_time", last_edited_time: { on_or_after: start } }, sorts: [{ timestamp: "last_edited_time", direction: "ascending" }] } };
}
