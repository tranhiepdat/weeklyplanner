import { captureChange, failedChange, matchesChange, reconcileHistory } from "./board-history.js";

// Keep all planner dates on the same calendar, even on devices in other zones.
const calendar = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" });
export function vietnamDay(now = Date.now()) {
  return calendar.format(now);
}

export async function requestJson(url, options = {}) {
  const response = await fetch(url, {
    cache: "no-store", ...options,
    ...(options.body === undefined ? {} : {
      headers: { "Content-Type": "application/json" }, body: JSON.stringify(options.body),
    }),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    const error = new Error(data?.error || `Không thể đồng bộ (${response.status}).`);
    error.status = response.status;
    if (response.status === 409 && data?.current) error.current = data.current;
    throw error;
  }
  return data;
}

const uid = () => globalThis.crypto.randomUUID();
const sameValue = (a, b) => a === b || (Array.isArray(a) && Array.isArray(b) &&
  a.length === b.length && a.every((item, i) => item === b[i]));
const sameTask = (a, b) => a && Object.keys(a).length === Object.keys(b).length &&
  Object.keys(b).every(key => sameValue(a[key], b[key]));

// Drop superseded fields only. Other tasks from a failed batch and unrelated
// fields on the same task must remain retryable after a newer edit.
function outstanding(operations, newer) {
  return operations.flatMap(op => {
    const patch = { ...op.patch };
    for (const next of newer) {
      if (next.id !== op.id) continue;
      if (next.patch._deleted || next.restore) return [];
      for (const field of Object.keys(next.patch)) delete patch[field];
    }
    return Object.keys(patch).length ? [{ id: op.id, patch }] : [];
  });
}

export function createPlannerStore({ request = requestJson, now = Date.now, cache = {} } = {}) {
  const base = new Map(), versions = new Map(), listeners = new Set();
  const writeTails = new Map(), slots = [];
  let history = [], sequence = 0;
  let pending = [], errors = [], version = 0, writing = 0;
  let inFlight = null, rerunFull = false, syncCursor = null, lastFull = 0, disposed = false;
  let serverLoaded = false, isDemo = false, status = "loading", syncError = "", syncing = false, snapshot;
  const touch = id => versions.set(id, ++version);

  function rows() {
    if (!pending.length) return Array.from(base.values());
    const visible = new Map(base);
    for (const { id, patch } of pending) {
      if (patch._deleted) visible.delete(id);
      else visible.set(id, { id, ...visible.get(id), ...patch });
    }
    return Array.from(visible.values());
  }
  function emit(tasksChanged = true) {
    const tasks = tasksChanged ? rows() : snapshot.tasks;
    if (tasksChanged && history.length) history = reconcileHistory(history, tasks).slice(0, 30);
    snapshot = {
      tasks, history, status, serverLoaded, isDemo, syncing, syncError,
      pendingCount: pending.length,
      errors: errors.map(({ id, message, operations, editor, conflict }) => ({
        id, message, ...(editor ? { draft: operations[0], conflict } : {}),
        ...(operations[0].id.startsWith("temp-") ? { createName: operations[0].patch.name } : {}),
      })),
    };
    if (!disposed) listeners.forEach(fn => fn());
  }
  function restoreCache(data) {
    if (serverLoaded || version || !Array.isArray(data?.tasks)) return;
    for (const row of data.tasks) {
      if (typeof row?.id === "string" && !row.id.startsWith("temp-")) base.set(row.id, row);
    }
    if (base.size) status = "ok";
    emit();
  }
  // Notion rounds edit timestamps, and a delta re-reads the preceding two
  // minutes. Compare values to catch equal-time edits without redrawing on
  // every poll. Updating a row in place also keeps manual ties stable.
  function merge(incoming, full, at) {
    let changed = false;
    if (full) {
      const keep = new Set(incoming.map(row => row.id));
      for (const op of pending) keep.add(op.id);
      for (const id of base.keys()) {
        if (!keep.has(id) && !(versions.get(id) > at)) {
          base.delete(id);
          changed = true;
        }
      }
    }
    for (const row of incoming) {
      if (versions.get(row.id) > at || sameTask(base.get(row.id), row)) continue;
      base.set(row.id, row);
      changed = true;
    }
    return changed;
  }
  function sync({ full = false } = {}) {
    if (disposed) return Promise.resolve();
    if (inFlight) {
      if (full) rerunFull = true;
      return inFlight;
    }
    const useFull = full || !syncCursor || now() - lastFull >= 300000;
    const at = version;
    let changed = false;
    // Don't notify React subscribers just to show a background polling spinner.
    syncing = !serverLoaded || full;
    if (syncing) emit(false);
    inFlight = (async () => {
      try {
        const d = await request(`/api/tasks${useFull ? "" : `?since=${encodeURIComponent(syncCursor)}`}`);
        if (disposed) return;
        if (!Array.isArray(d?.tasks) || d.tasks.some(t => typeof t?.id !== "string"))
          throw new Error("Không đọc được danh sách công việc.");
        changed = merge(d.tasks, d.mode !== "delta", at);
        syncCursor = d.syncedAt || null;
        if (d.mode !== "delta") lastFull = now();
        status = "ok";
        serverLoaded = true;
        isDemo = d.demo === true;
        syncError = "";
      } catch (error) {
        syncError = error.message || "Không thể đồng bộ công việc.";
        status = base.size || serverLoaded ? "ok" : "error";
      }
    })().finally(() => {
      inFlight = null;
      syncing = false;
      if (changed || snapshot.syncing || snapshot.status !== status ||
          snapshot.syncError !== syncError || snapshot.serverLoaded !== serverLoaded || snapshot.isDemo !== isDemo) emit(changed);
      if (rerunFull && !disposed) {
        rerunFull = false;
        return sync({ full: true });
      }
    });
    return inFlight;
  }

  // Wait only for writes touching the same tasks. A batch reserves every ID
  // in it, so a later edit cannot overtake its reorder (or vice versa).
  function schedule(ops, run) {
    const waits = new Set(ops.map(op => writeTails.get(op.id)).filter(Boolean));
    const result = Promise.all(waits).then(async () => {
      if (writing >= 3) await new Promise(resolve => slots.push(resolve));
      else writing++;
      try { return await run(); }
      finally {
        if (slots.length) slots.shift()();
        else writing--;
      }
    });
    const release = () => {
      for (const { id } of ops) if (writeTails.get(id) === tail) writeTails.delete(id);
    };
    const tail = result.then(release, release);
    for (const { id } of ops) writeTails.set(id, tail);
    return result;
  }

  function execute(ops, work, retry, editor = false, action) {
    for (const op of ops) touch(op.id);
    errors = errors.map(e => ({ ...e, operations: outstanding(e.operations, ops) }))
      .filter(e => e.operations.length);
    pending.push(...ops);
    const result = schedule(ops, async () => {
      // A failed archive/restore may have cancelled dependent writes while
      // this job waited. A batch can still save its other rows.
      const active = ops.filter(op => pending.includes(op));
      if (!active.length) return null;
      let results, conflict = false;
      try { results = await work(active); }
      catch (error) {
        const first = active[0];
        if (first.patch._deleted && (error.status === 404 || error.status === 410)) {
          // The task was already gone. Never undo another device's deletion.
          base.delete(first.id);
          touch(first.id);
          pending = pending.filter(op => op.id !== first.id);
          history = history.filter(e => e.kind !== "remove" || e.changes[0].id !== first.id);
          emit();
          return null;
        }
        if (first.restore && !base.has(first.id)) {
          // A queued edit cannot stand in for the missing task. Clear its
          // overlay before reconciling history so Undo remains retryable.
          pending = pending.filter(op => op.id !== first.id);
        }
        if (editor && error.current?.id === first.id) {
          base.set(first.id, error.current);
          conflict = true;
        }
        results = active.map(op => ({ id: op.id, ok: false, error: error.message }));
      }
      const byId = new Map(results.map(result => [result.id, result]));
      const failed = [];
      const finished = new Set(active);
      pending = pending.filter(op => !finished.has(op));
      for (const op of active) {
        const result = byId.get(op.id);
        touch(op.id);
        if (!result?.ok) {
          failed.push({ ...op, error: result?.error || "Không lưu được thay đổi." });
        } else if (op.patch._deleted) {
          base.delete(op.id);
        } else {
          const saved = result.row || { ...base.get(op.id), ...op.patch, ...result.patch };
          if (saved.id !== op.id) {
            base.delete(op.id);
            touch(saved.id);
          }
          base.set(saved.id, saved);
        }
      }
      const operations = outstanding(failed, pending);
      if (operations.length && action) history = failedChange(history, action, operations);
      if (operations.length) errors.push({
        id: uid(), message: [...new Set(failed.map(f => f.error))].join(" · "),
        operations, retry, editor, conflict, action,
      });
      emit();
      return failed.length || active.length !== ops.length ? null : results;
    });
    emit();
    return result;
  }
  function writable(id) {
    const lifecycle = pending.findLast(op => op.id === id && (op.patch._deleted || op.restore));
    return lifecycle ? !!lifecycle.restore : base.has(id);
  }
  function updateTask(id, patch, original, action) {
    if (!writable(id)) return Promise.resolve(false);
    // The editor sends only the fields it changed and their opening values.
    // Retrying a failed edit keeps those preconditions, even after a poll.
    const body = { ...patch, id };
    if (original) {
      body.expected = Object.fromEntries(Object.keys(patch).map(key => [key, original[key] ?? null]));
    }
    return execute([{ id, patch }], async () => {
      const d = await request("/api/update", { method: "PATCH", body });
      if (d.task?.id !== id) throw new Error("Không xác nhận được công việc đã lưu.");
      return [{ id, ok: true, row: d.task }];
    }, ([failed]) => updateTask(id, failed.patch, original), !!original, action).then(Boolean);
  }
  function toggleTask(id, done) { return updateTask(id, { done }); }
  function deleteTask(id, action) {
    if (!writable(id)) return Promise.resolve(false);
    return execute([{ id, patch: { _deleted: true } }], async () => {
      await request("/api/delete", { method: "POST", body: { id } });
      return [{ id, ok: true }];
    }, () => deleteTask(id), false, action).then(Boolean);
  }
  function restoreTask(task, action) {
    const { id } = task;
    // Queue behind the archive, even when Undo is clicked immediately.
    return execute([{ id, patch: task, restore: true }], async () => {
      const d = await request("/api/delete", { method: "PATCH", body: { id } });
      if (d.task?.id !== id) throw new Error("Chưa thể khôi phục công việc.");
      return [{ id, ok: true, row: d.task }];
    }, null, false, action).then(Boolean);
  }
  function createTask(draft) {
    const clientRequestId = draft.clientRequestId || uid(), id = `temp-${clientRequestId}`;
    const input = { ...draft, clientRequestId };
    const patch = {
      name: draft.name, icon: draft.icon || "", done: false, date: draft.date || null,
      session: draft.session || null, taskType: draft.taskType || null,
      priority: draft.priority || [], project: draft.project || [],
      planTier: draft.planTier || null, planOrder: draft.planOrder ?? null,
    };
    return execute([{ id, patch }], async () => {
      const d = await request("/api/create", { method: "POST", body: input });
      if (!d.id) throw new Error("Thiếu ID công việc đã tạo.");
      return [{ id, ok: true, row: d.task || { ...patch, id: d.id } }];
    }, () => createTask(input)).then(result => result?.[0]?.row.id || null);
  }
  function planBatch(patches, action) {
    const grouped = new Map();
    for (const item of patches) {
      if (!writable(item.id)) return Promise.resolve(false);
      const patch = grouped.get(item.id) || {};
      for (const key of ["planTier", "planOrder", "session"]) {
        if (item[key] !== undefined) patch[key] = key === "session" && !item[key] ? null : item[key];
      }
      if (Object.keys(patch).length) grouped.set(item.id, patch);
    }
    const ops = [...grouped].map(([id, patch]) => ({ id, patch }));
    if (!ops.length) return Promise.resolve(true);
    return execute(ops, async active => {
      const results = [];
      for (let i = 0; i < active.length; i += 25) {
        const chunk = active.slice(i, i + 25);
        try {
          const d = await request("/api/plan", { method: "POST", body: {
            tiers: chunk.filter(o => o.patch.planTier !== undefined).map(({ id, patch }) => ({ id, tier: patch.planTier })),
            orders: chunk.filter(o => o.patch.planOrder !== undefined).map(({ id, patch }) => ({ id, order: patch.planOrder })),
            sessions: chunk.filter(o => o.patch.session !== undefined).map(({ id, patch }) => ({ id, session: patch.session })),
          } });
          if (Array.isArray(d.results)) results.push(...d.results);
        } catch (error) {
          results.push(...chunk.map(({ id }) => ({ id, ok: false, error: error.message })));
        }
      }
      return results;
    }, failed => planBatch(failed.map(({ id, patch }) => ({ id, ...patch }))), false, action).then(Boolean);
  }

  // Consume history before publishing the optimistic update. Even two fast
  // key presses see different entries while the first request is in flight.
  function writeBoard(entry, undo) {
    if (!entry) return;
    const restoring = undo && entry.kind === "remove";
    if (!restoring && entry.changes.some(c => !writable(c.id))) return;
    const patches = entry.changes.map(c => ({ id: c.id, ...(undo ? c.before : c.after) }));
    history = undo ? history.filter(e => e.key !== entry.key) : [entry, ...history];
    const action = { entry, undo };
    if (entry.kind === "remove") {
      const change = entry.changes[0];
      const saved = restoring ? restoreTask(change.before, action) : deleteTask(change.id, action);
      return { entry, saved };
    }
    const { id, ...patch } = patches[0];
    const saved = entry.kind === "toggle" || entry.kind === "reschedule"
      ? updateTask(id, patch, undefined, action)
      : planBatch(patches, action);
    return { entry, saved };
  }
  function changeBoard(kind, patches) {
    return writeBoard(captureChange(++sequence, kind, patches, snapshot.tasks), false);
  }
  function undoBoard(key) {
    const entry = history.find(e => e.key === key);
    if (!entry || entry.blocked || !matchesChange(entry, new Map(snapshot.tasks.map(t => [t.id, t])), "after")) return;
    return writeBoard(entry, true);
  }
  async function rollover(today) {
    // Notion preserves the edit timestamp across reloads and devices. Leave
    // backdated work edited today in place until the next Vietnamese day.
    const start = Date.parse(today + "T00:00:00+07:00");
    for (const task of snapshot.tasks) {
      if (!task.date || task.date >= today || task.done || !writable(task.id)) continue;
      const current = snapshot.tasks.find(t => t.id === task.id);
      if (Date.parse(current?.lastEditedTime) >= start ||
          pending.some(op => op.id === task.id && "date" in op.patch)) continue;
      if (current && !current.done && current.date && current.date < today) await updateTask(current.id, { date: today });
    }
  }
  function discardError(id) {
    errors = errors.filter(e => e.id !== id);
    emit(false);
  }
  function retryError(id) {
    const error = errors.find(e => e.id === id);
    if (!error || error.conflict) return;
    discardError(id);
    if (error.action?.undo && error.action.entry.kind === "remove")
      return undoBoard(error.action.entry.key)?.saved;
    // A full sync may have removed one failed task since the original batch.
    const remaining = error.operations.filter(op => op.id.startsWith("temp-") || writable(op.id));
    if (!remaining.length) return;
    if (error.action) {
      const { entry, undo } = error.action;
      if (undo) return undoBoard(entry.key)?.saved;
      const changes = entry.changes.filter(c => remaining.some(op => op.id === c.id));
      const current = new Map(snapshot.tasks.map(t => [t.id, t]));
      if (!matchesChange({ ...entry, changes }, current, "before")) return;
      return changeBoard(entry.kind, remaining.map(({ id, patch }) => ({ id, ...patch })))?.saved;
    }
    return error.retry(remaining);
  }
  restoreCache(cache);
  if (!snapshot) emit();
  return {
    getSnapshot: () => snapshot,
    subscribe: fn => { listeners.add(fn); return () => listeners.delete(fn); },
    sync, changeBoard, undoBoard, updateTask, toggleTask, createTask, deleteTask, planBatch, rollover, retryError, discardError, restoreCache,
    dispose: () => { disposed = true; listeners.clear(); },
  };
}
