// Capture only the exact primitive fields changed on the board.
// In particular, undoing a check must not revert a later rename or category.
const boardFields = {
  toggle: ["done"],
  reschedule: ["date"],
  pin: ["planTier"],
  move: ["session", "planOrder"],
};

export function captureChange(key, kind, patches, tasks) {
  if (kind === "remove" && patches.length === 1) {
    const task = tasks.find(t => t.id === patches[0].id);
    if (!task || task.id.startsWith("temp-")) return;
    // The previous row is only for instant display while Notion restores
    // the same page. No fields from this snapshot are written to the server.
    return { key, kind, date: task.date ?? null, name: task.name,
      changes: [{ id: task.id, before: task, after: { _deleted: true } }] };
  }
  if (!patches.length || !Object.hasOwn(boardFields, kind)) return;
  if ((kind === "toggle" || kind === "reschedule") && patches.length !== 1) return;
  const current = new Map(tasks.map(t => [t.id, t]));
  const date = current.get(patches[0].id)?.date;
  const fields = boardFields[kind];
  const changes = [];
  for (const patch of patches) {
    const task = current.get(patch.id);
    if (!task || task.id.startsWith("temp-") || task.date !== date) return;
    const before = {}, after = {};
    for (const field of fields) {
      // A move to an empty session can reuse the same numeric rank. Its
      // session and rank must still be saved and reversed together.
      const moved = field === "planOrder" && patch.session !== undefined && patch.session !== task.session;
      if (patch[field] === undefined || (!moved && (task[field] ?? null) === patch[field])) continue;
      before[field] = task[field] ?? null;
      after[field] = patch[field];
    }
    if (Object.keys(after).length) {
      // A position is meaningful only within its original session.
      const session = kind === "move" && !("session" in after) ? task.session ?? null : undefined;
      changes.push({ id: task.id, before, after, session });
    }
  }
  if (!changes.length) return;
  const first = current.get(changes[0].id);
  return { key, kind, date: first.date ?? null, name: first.name, changes };
}

export function matchesChange(entry, current, side) {
  return entry.changes.every(change => {
    const task = current.get(change.id);
    if (entry.kind === "remove") {
      if (side === "after") return !task;
      // A failed delete must not be retried over another device's edits.
      return task && Object.keys(change.before).every(field =>
        JSON.stringify(task[field]) === JSON.stringify(change.before[field]));
    }
    // Date moves compare against the selected side's date below, including
    // null when restoring a task to the undated list.
    return task && (entry.kind === "reschedule" || (task.date ?? null) === entry.date) &&
      (change.session === undefined || (task.session ?? null) === change.session) &&
      Object.entries(change[side]).every(([field, value]) => (task[field] ?? null) === value);
  });
}

// Validate the newest state, then walk backwards through the local changes.
// This keeps check → reopen → check reversible, but invalidates that chain if
// another device changes the flag, even when an older value happens to match.
export function reconcileHistory(history, tasks) {
  if (!history.length) return history;
  const projected = new Map(tasks.map(t => [t.id, t]));
  const stale = new Set();
  const unavailable = new Set();
  const valid = [];
  for (const entry of history) {
    if (entry.changes.some(c => stale.has(entry.kind + c.id)) || !matchesChange(entry, projected, "after")) {
      for (const { id } of entry.changes) stale.add(entry.kind + id);
      continue;
    }
    const name = projected.get(entry.changes[0].id)?.name ?? entry.name;
    // A → B → C keeps A's history, but A must not offer an undo that can
    // only be applied once the newer move from B to C has been reversed.
    const blocked = entry.changes.some(c => unavailable.has(c.id));
    valid.push(name === entry.name && blocked === !!entry.blocked ? entry : { ...entry, name, blocked });
    if (entry.kind === "reschedule" || entry.kind === "remove") unavailable.add(entry.changes[0].id);
    for (const { id, before } of entry.changes) projected.set(id, { ...projected.get(id), ...before });
  }
  return valid;
}

export function failedChange(history, { entry, undo }, operations) {
  const failed = new Set(operations.map(op => op.id));
  // A 207 response may have committed just part of a multi-row reorder.
  // Keep completed writes undoable, or put only failed reversals back.
  const changes = entry.changes.filter(c => undo ? failed.has(c.id) : !failed.has(c.id));
  const remaining = history.filter(item => item.key !== entry.key);
  if (changes.length && (undo || remaining.length !== history.length)) {
    remaining.push({ ...entry, changes });
    remaining.sort((a, b) => b.key - a.key);
  }
  return remaining;
}
