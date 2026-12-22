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
  if (!response.ok || !data) throw new Error(data?.error || `Không thể đồng bộ (${response.status}).`);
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
      if (next.patch._deleted) return [];
      for (const field of Object.keys(next.patch)) delete patch[field];
    }
    return Object.keys(patch).length ? [{ id: op.id, patch }] : [];
  });
}

export function createPlannerStore({ request = requestJson, now = Date.now, cache = {} } = {}) {
  const base = new Map(), versions = new Map(), listeners = new Set();
  let pending = [], errors = [], version = 0, writeTail = Promise.resolve();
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
    snapshot = {
      tasks: tasksChanged ? rows() : snapshot.tasks, status, serverLoaded, isDemo, syncing, syncError,
      pendingCount: pending.length, errors: errors.map(({ id, message }) => ({ id, message })),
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

  // Serialize writes while applying their optimistic overlays immediately.
  // Independent reads must never undo a newer write or resurrect a deletion.
  function execute(ops, work, retry) {
    for (const op of ops) touch(op.id);
    errors = errors.map(e => ({ ...e, operations: outstanding(e.operations, ops) }))
      .filter(e => e.operations.length);
    pending.push(...ops);
    emit();
    const run = async () => {
      let results;
      try { results = await work(); }
      catch (error) { results = ops.map(op => ({ id: op.id, ok: false, error: error.message })); }
      const byId = new Map(results.map(result => [result.id, result]));
      const failed = [];
      pending = pending.slice(ops.length);
      for (const op of ops) {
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
      if (operations.length) errors.push({
        id: uid(), message: [...new Set(failed.map(f => f.error))].join(" · "), operations, retry,
      });
      emit();
      return failed.length ? null : results;
    };
    const result = writeTail.then(run, run);
    writeTail = result.catch(() => {});
    return result;
  }
  const writable = id => base.has(id) && !pending.some(p => p.id === id && p.patch._deleted);
  function updateTask(id, patch) {
    if (!writable(id)) return Promise.resolve(false);
    return execute([{ id, patch }], async () => {
      const d = await request("/api/update", { method: "PATCH", body: { ...patch, id } });
      return [{ id, ok: true, row: d.task }];
    }, ([failed]) => updateTask(id, failed.patch)).then(Boolean);
  }
  function toggleTask(id, done) { return updateTask(id, { done }); }
  function deleteTask(id) {
    if (!writable(id)) return Promise.resolve(false);
    return execute([{ id, patch: { _deleted: true } }], async () => {
      await request("/api/delete", { method: "POST", body: { id } });
      return [{ id, ok: true }];
    }, () => deleteTask(id)).then(Boolean);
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
  function planBatch(patches) {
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
    return execute(ops, async () => {
      const results = [];
      for (let i = 0; i < ops.length; i += 25) {
        const chunk = ops.slice(i, i + 25);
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
    }, failed => planBatch(failed.map(({ id, patch }) => ({ id, ...patch })))).then(Boolean);
  }
  async function rollover(today) {
    for (const task of snapshot.tasks) {
      if (!task.date || task.date >= today || task.done || !writable(task.id)) continue;
      const current = snapshot.tasks.find(t => t.id === task.id);
      if (current && !current.done && current.date && current.date < today) await updateTask(current.id, { date: today });
    }
  }
  function retryError(id) {
    const error = errors.find(e => e.id === id);
    if (!error) return;
    errors = errors.filter(e => e.id !== id);
    emit(false);
    // A full sync may have removed one failed task since the original batch.
    const remaining = error.operations.filter(op => op.id.startsWith("temp-") || writable(op.id));
    if (remaining.length) return error.retry(remaining);
  }
  restoreCache(cache);
  if (!snapshot) emit();
  return {
    getSnapshot: () => snapshot,
    subscribe: fn => { listeners.add(fn); return () => listeners.delete(fn); },
    sync, updateTask, toggleTask, createTask, deleteTask, planBatch, rollover, retryError, restoreCache,
    dispose: () => { disposed = true; listeners.clear(); },
  };
}
