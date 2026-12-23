import test from "node:test";
import assert from "node:assert/strict";
import { createPlannerStore, vietnamDay } from "../lib/planner-store.js";
const deferred = () => { let resolve, reject; const promise = new Promise((a,b) => { resolve=a; reject=b; }); return { promise, resolve, reject }; };
const turn = () => new Promise(r => setImmediate(r));
const task = (patch = {}) => ({ id: "a", name: "One", done: false, date: "2026-09-07", planTier: "must", planOrder: 2, session: "🌙 Tối", ...patch });
const snapshot = tasks => ({ tasks, mode: "snapshot", syncedAt: "2026-09-07T01:00:00Z" });

function fixture(overrides = {}) {
  const requests = [];
  const request = async (url, options = {}) => {
    requests.push({ url, ...options });
    const result = overrides.handle?.(url, options);
    if (result !== undefined) return result;
    return snapshot([task()]);
  };
  return { store: createPlannerStore({ request, ...overrides }), requests };
}

test("snapshot/delta reconcile clears null fields, preserves absent rows only for deltas", async () => {
  let response = snapshot([task(), task({ id: "b" })]);
  const { store } = fixture({ handle: url => url.startsWith("/api/tasks") ? response : undefined });
  await store.sync();
  response = { ...snapshot([task({ planTier: null, planOrder: null, session: null })]), mode: "delta" };
  await store.sync();
  assert.equal(store.getSnapshot().tasks.length, 2);
  assert.equal(store.getSnapshot().tasks[0].session, null);
  assert.equal(store.getSnapshot().tasks[0].planTier, null);
  response = snapshot([task({ id: "b" })]); await store.sync({ full: true });
  assert.deepEqual(store.getSnapshot().tasks.map(t => t.id), ["b"]);
});

test("sync sends incremental cursor and does a full reconciliation after five minutes", async () => {
  let now = 1;
  const { store, requests } = fixture({ now: () => now });
  await store.sync(); await store.sync();
  assert.match(requests[1].url, /since=/);
  now += 300001; await store.sync();
  assert.equal(requests[2].url, "/api/tasks");
});

test("concurrent refreshes share one request; a full refresh queues exactly one follow-up", async () => {
  const gate = deferred(); let reads = 0;
  const { store } = fixture({ handle: url => { if (url.startsWith("/api/tasks")) { reads++; return reads === 1 ? gate.promise : snapshot([task()]); } } });
  const first = store.sync(); void store.sync(); void store.sync({ full: true }); void store.sync({ full: true });
  assert.equal(reads, 1); gate.resolve(snapshot([task()])); await first; await turn();
  assert.equal(reads, 2);
});

test("a delayed snapshot cannot undo an acknowledged write", async () => {
  const read = deferred(), write = deferred(); let reads = 0;
  const { store } = fixture({ handle: (url, options) => {
    if (url.startsWith("/api/tasks")) return ++reads === 1 ? snapshot([task()]) : read.promise;
    if (options.method === "PATCH") return write.promise;
  } });
  await store.sync(); const refresh = store.sync(); const mutation = store.toggleTask("a", true);
  assert.equal(store.getSnapshot().tasks[0].done, true);
  write.resolve({ task: task({ done: true }) }); await mutation;
  read.resolve(snapshot([task()])); await refresh;
  assert.equal(store.getSnapshot().tasks[0].done, true);
});

test("optimistic edits survive polling and a failed older toggle does not undo the newer toggle", async () => {
  const first = deferred(), second = deferred(); let writes = 0;
  const { store } = fixture({ handle: (url, options) => options.method === "PATCH" ? (++writes === 1 ? first.promise : second.promise) : undefined });
  await store.sync(); const a = store.toggleTask("a", true); const b = store.toggleTask("a", false);
  await turn(); assert.equal(writes, 1);
  await store.sync(); assert.equal(store.getSnapshot().tasks[0].done, false);
  first.reject(new Error("Offline")); await a; await turn();
  assert.equal(writes, 2); assert.equal(store.getSnapshot().tasks[0].done, false);
  assert.equal(store.getSnapshot().errors.length, 0);
  second.resolve({ task: task({ done: false }) }); await b;
});

test("failed writes roll back only their fields and expose a retry", async () => {
  let fail = true;
  const { store } = fixture({ handle: (url, options) => {
    if (options.method === "PATCH") return fail ? Promise.reject(new Error("offline")) : { task: task({ session: null }) };
  } });
  await store.sync(); assert.equal(await store.updateTask("a", { session: null }), false);
  assert.equal(store.getSnapshot().tasks[0].session, "🌙 Tối");
  fail = false; await store.retryError(store.getSnapshot().errors[0].id);
  assert.equal(store.getSnapshot().tasks[0].session, null); assert.equal(store.getSnapshot().errors.length, 0);
});

test("a partial plan batch commits successes; retry submits only failed task IDs", async () => {
  let attempt = 0; const batches = [];
  const { store } = fixture({ handle: (url, options) => {
    if (url === "/api/tasks") return snapshot([task(), task({ id: "b" })]);
    if (url === "/api/plan") {
      batches.push(options.body); attempt++;
      return { results: options.body.tiers.map(t => ({ id: t.id, ok: t.id === "a" || attempt > 1, patch: { planTier: t.tier }, error: "rate limited" })) };
    }
  } });
  await store.sync();
  assert.equal(await store.planBatch([{ id: "a", planTier: "optional" }, { id: "b", planTier: "optional" }]), false);
  assert.equal(store.getSnapshot().tasks.find(t => t.id === "a").planTier, "optional");
  assert.equal(store.getSnapshot().tasks.find(t => t.id === "b").planTier, "must");
  await store.retryError(store.getSnapshot().errors[0].id);
  assert.deepEqual(batches[1].tiers.map(t => t.id), ["b"]);
});

test("batch writes are chunked to 25 and a stale refresh cannot resurrect a deletion", async () => {
  const gate = deferred(); let reads = 0, sizes = [];
  const { store } = fixture({ handle: (url, options) => {
    if (url === "/api/tasks") return ++reads === 1 ? snapshot([task()]) : gate.promise;
    if (url === "/api/delete") return { ok: true };
  } });
  await store.sync(); const read = store.sync({ full: true }); await store.deleteTask("a");
  gate.resolve(snapshot([task()])); await read; assert.equal(store.getSnapshot().tasks.length, 0);
  const tasks = Array.from({ length: 61 }, (_, i) => task({ id: String(i), planOrder: null }));
  const other = fixture({ cache: { tasks }, handle: (url, options) => {
    if (url !== "/api/plan") return;
    sizes.push(options.body.orders.length);
    return { results: options.body.orders.map(o => ({ id: o.id, ok: true, patch: { planOrder: o.order } })) };
  } });
  await other.store.planBatch(tasks.map(({ id }, planOrder) => ({ id, planOrder })));
  assert.deepEqual(sizes, [25,25,11]);
});

test("create retries reuse the client request ID and temporary tasks reconcile with real IDs", async () => {
  const bodies = []; let fail = true;
  const { store } = fixture({ handle: (url, options) => {
    if (url !== "/api/create") return;
    bodies.push(options.body);
    return fail ? Promise.reject(new Error("timeout")) : { id: "new", task: task({ id: "new", name: "Created" }) };
  } });
  await store.createTask({ name: "Created" });
  fail = false; await store.retryError(store.getSnapshot().errors[0].id);
  assert.equal(bodies[0].clientRequestId, bodies[1].clientRequestId);
  assert.equal(store.getSnapshot().tasks.filter(t => t.id === "new").length, 1);
  assert.ok(!store.getSnapshot().tasks.some(t => t.id.startsWith("temp-")));
});

test("read failure preserves cached tasks and does not advance the cursor", async () => {
  let fail = false;
  const { store, requests } = fixture({ handle: url => fail && url.startsWith("/api/tasks") ? Promise.reject(new Error("offline")) : undefined });
  await store.sync(); fail = true; await store.sync();
  assert.equal(store.getSnapshot().tasks.length, 1); assert.equal(store.getSnapshot().syncError, "offline");
  fail = false; await store.sync(); assert.equal(requests[1].url, requests[2].url);
});


test("cached tasks remain available offline but are not treated as fresh server hydration",async()=>{
  const {store}=fixture({handle:()=>Promise.reject(new Error("offline"))});
  store.restoreCache({tasks:[task(),task({id:"temp-unsaved"})]});
  await store.sync();
  assert.equal(store.getSnapshot().tasks.length,1);
  assert.equal(store.getSnapshot().serverLoaded,false);
  assert.equal(store.getSnapshot().status,"ok");
});

test("periodic reads do not trigger overdue task writes",async()=>{
  const {store,requests}=fixture({handle:url=>url.startsWith("/api/tasks")?snapshot([task({date:"2020-01-01"})]):undefined});
  await store.sync(); await store.sync(); await store.sync({full:true});
  assert.ok(requests.every(r=>!r.method));
});

test('updating a task removed by a full reconciliation never recreates an optimistic row',async()=>{
 let removed=false;
 const {store,requests}=fixture({handle:url=>url.startsWith('/api/tasks')?snapshot(removed?[]:[task()]):undefined});
 await store.sync();removed=true;await store.sync({full:true});
 assert.equal(await store.updateTask('a',{session:'new'}),false);
 assert.deepEqual(store.getSnapshot().tasks,[]);
 assert.ok(requests.every(r=>!r.method));
});

test("Vietnam calendar changes at midnight in Ho Chi Minh City regardless of device zone", () => {
  assert.equal(vietnamDay(Date.parse("2026-12-31T16:59:59.999Z")), "2026-12-31");
  assert.equal(vietnamDay(Date.parse("2026-12-31T17:00:00.000Z")), "2027-01-01");
});

test("identical delta polls keep object identity, equal-time remote edits still update", async () => {
  let done = false;
  const { store } = fixture({ handle: url => ({
    ...snapshot([task({ project: ["FX"], priority: ["🔴 Urgent"], done })]),
    mode: url.includes("since") ? "delta" : "snapshot", demo: true,
  }) });
  await store.sync();
  const original = store.getSnapshot();
  let events = 0;
  const unsubscribe = store.subscribe(() => events++);
  await store.sync();
  assert.equal(events, 0);
  assert.equal(store.getSnapshot(), original);
  assert.equal(original.isDemo, true);
  done = true;
  await store.sync();
  assert.equal(events, 1);
  assert.equal(store.getSnapshot().tasks[0].done, true);
  unsubscribe();
});

test("a combined reorder immediately moves a task, rolls back all failed fields and retries only outstanding edits", async () => {
  const batches = [];
  const { store } = fixture({ handle: (url, options) => {
    if (url === "/api/tasks") return snapshot([task(), task({ id: "b" })]);
    if (url === "/api/plan") {
      batches.push(options.body);
      const ids = [...new Set([...options.body.orders, ...options.body.sessions].map(row => row.id))];
      return { results: ids.map(id => ({ id, ok: batches.length > 1, error: "rate limited" })) };
    }
  } });
  await store.sync();
  const move = store.planBatch([{ id: "a", session: "🌅 Sáng" }, { id: "a", planOrder: 4 }, { id: "b", planOrder: 3 }]);
  assert.equal(store.getSnapshot().tasks[0].session, "🌅 Sáng");
  assert.equal(store.getSnapshot().tasks[0].planOrder, 4);
  assert.equal(store.getSnapshot().pendingCount, 2);
  assert.equal(await move, false);
  assert.equal(store.getSnapshot().tasks[0].session, "🌙 Tối");
  assert.equal(store.getSnapshot().tasks[0].planOrder, 2);
  assert.equal(await store.planBatch([{ id: "a", planOrder: 8 }]), true);
  await store.retryError(store.getSnapshot().errors[0].id);
  assert.deepEqual(batches[2].orders, [{ id: "b", order: 3 }]);
  assert.deepEqual(batches[2].sessions, [{ id: "a", session: "🌅 Sáng" }]);
  assert.equal(store.getSnapshot().tasks[0].planOrder, 8);
  assert.equal(store.getSnapshot().tasks[0].session, "🌅 Sáng");
  assert.equal(store.getSnapshot().errors.length, 0);
});

test("retrying a failed batch after a remote deletion still saves the remaining rows", async () => {
  const batches = [];
  const { store } = fixture({ handle: (url, options) => {
    if (url === "/api/tasks") return snapshot(batches.length ? [task()] : [task(), task({ id: "b" })]);
    if (url === "/api/plan") {
      batches.push(options.body.orders);
      return { results: options.body.orders.map(({ id }) => ({ id, ok: batches.length > 1 })) };
    }
  } });
  await store.sync();
  await store.planBatch([{ id: "a", planOrder: 1 }, { id: "b", planOrder: 2 }]);
  await store.sync({ full: true });
  await store.retryError(store.getSnapshot().errors[0].id);
  assert.deepEqual(batches[1], [{ id: "a", order: 1 }]);
  assert.deepEqual(store.getSnapshot().tasks, [task({ planOrder: 1 })]);
});

test("a slow task does not stall independent saves or remove another pending edit", async () => {
  const slow = deferred(), writes = [];
  const { store } = fixture({ cache: snapshot([task(), task({ id: "b" })]), handle: async (_, { body }) => {
    writes.push(body);
    if (body.name === "Slow") await slow.promise;
    return { task: task(body) };
  } });
  const first = store.updateTask("a", { name: "Slow" });
  const second = store.updateTask("a", { name: "Latest" });
  const independent = store.updateTask("b", { name: "Fast" });
  await turn();
  assert.deepEqual(writes.map(w => w.name), ["Slow", "Fast"]);
  assert.equal(await independent, true);
  assert.equal(store.getSnapshot().pendingCount, 2);
  assert.deepEqual(store.getSnapshot().tasks.map(t => t.name), ["Latest", "Fast"]);
  slow.resolve();
  await Promise.all([first, second]);
  assert.deepEqual(writes.map(w => w.name), ["Slow", "Fast", "Latest"]);
  assert.equal(store.getSnapshot().pendingCount, 0);
  assert.deepEqual(store.getSnapshot().tasks.map(t => t.name), ["Latest", "Fast"]);
});

test("only three independent writes start at once and overlapping batches reserve every task", async () => {
  const gate = deferred(), starts = [];
  const tasks = ["a","b","c","d","e"].map(id => task({ id }));
  const { store } = fixture({ cache: snapshot(tasks), handle: async (url, { body }) => {
    starts.push(body.id || "batch");
    await gate.promise;
    if (url === "/api/plan") return { results: body.orders.map(({ id }) => ({ id, ok: true })) };
    return { task: task(body) };
  } });
  const batch = store.planBatch([{ id: "a", planOrder: 0 }, { id: "b", planOrder: 0 }]);
  const edits = tasks.map(t => store.updateTask(t.id, { name: "Edit" }));
  await turn();
  assert.deepEqual(starts, ["batch", "c", "d"]);
  gate.resolve();
  await Promise.all([batch, ...edits]);
  assert.equal(starts.length, 6);
  assert.equal(store.getSnapshot().pendingCount, 0);
});

test("the retryable editor draft contains only fields not superseded by newer edits", async () => {
  const gate = deferred(), bodies = [];
  const original = task({ project: ["KUN"] });
  let actual = original;
  const { store } = fixture({ cache: snapshot([original]), handle: async (url, { body }) => {
    bodies.push(body);
    if (bodies.length === 1) return gate.promise;
    const { expected, ...patch } = body;
    actual = { ...actual, ...patch };
    return { task: actual };
  } });
  const first = store.updateTask("a", { name: "Old", project: ["Mây"] }, original);
  const next = store.updateTask("a", { name: "New" });
  await turn();
  gate.reject(new Error("offline"));
  assert.equal(await first, false);
  assert.equal(await next, true);
  const [failure] = store.getSnapshot().errors;
  assert.deepEqual(failure.draft, { id: "a", patch: { project: ["Mây"] } });
  assert.equal(await store.retryError(failure.id), true);
  assert.deepEqual(bodies.at(-1), { id: "a", project: ["Mây"], expected: { project: ["KUN"] } });
  assert.deepEqual(store.getSnapshot().tasks[0], { ...original, name: "New", project: ["Mây"] });
  assert.equal(store.getSnapshot().errors.length, 0);
});

test("a conflict exposes the latest row and preserves the draft without a blind retry", async () => {
  const original = task();
  const current = task({ name: "Remote", done: true });
  const { store, requests } = fixture({ cache: snapshot([original]), handle: () => {
    throw Object.assign(new Error("Review before saving"), { current });
  } });
  assert.equal(await store.updateTask("a", { name: "Local" }, original), false);
  const [error] = store.getSnapshot().errors;
  assert.equal(error.conflict, true);
  assert.equal(error.draft.patch.name, "Local");
  assert.deepEqual(store.getSnapshot().tasks, [current]);
  await store.retryError(error.id);
  assert.equal(requests.length, 1);
  store.discardError(error.id);
  assert.equal(store.getSnapshot().errors.length, 0);
});

function boardFixture() {
  const tasks = [task(), task({ id: "b", name: "Two", planTier: null })];
  const server = {
    tasks, fail: new Set(), writes: [],
    async request(url, { body } = {}) {
      if (url.startsWith("/api/tasks")) return snapshot(tasks.map(t => ({ ...t })));
      server.writes.push(body);
      if (server.delay) await server.delay;
      if (url === "/api/update") {
        if (server.fail.delete(body.id)) throw new Error("offline");
        return { task: { ...Object.assign(tasks.find(t => t.id === body.id), body) } };
      }
      const updates = new Map();
      const set = (id, patch) => updates.set(id, { ...updates.get(id), ...patch });
      for (const { id, tier } of body.tiers) set(id, { planTier: tier });
      for (const { id, order } of body.orders) set(id, { planOrder: order });
      for (const { id, session } of body.sessions) set(id, { session });
      return { results: [...updates].map(([id, patch]) => {
        if (server.fail.delete(id)) return { id, ok: false, error: "offline" };
        Object.assign(tasks.find(t => t.id === id), patch);
        return { id, ok: true, patch };
      }) };
    },
  };
  const store = createPlannerStore({ request: server.request, cache: snapshot(tasks.map(t => ({ ...t }))) });
  const toggle = (id, done) => store.changeBoard("toggle", [{ id, done }]);
  const undo = () => store.undoBoard(store.getSnapshot().history[0]?.key);
  return { server, store, toggle, undo };
}

test("multi-step undo keeps repeated completions separate, including while requests are pending", async () => {
  const { server, store, toggle, undo } = boardFixture();
  const slow = deferred();
  server.delay = slow.promise;
  const jobs = [toggle("a", true), toggle("a", false), toggle("a", true)];
  assert.equal(store.getSnapshot().history.length, 3);
  for (const done of [false, true, false]) {
    jobs.push(undo());
    assert.equal(store.getSnapshot().tasks[0].done, done);
  }
  assert.equal(undo(), undefined);
  assert.equal(store.getSnapshot().pendingCount, 6);
  slow.resolve();
  await Promise.all(jobs.map(job => job.saved));
  assert.deepEqual(server.writes.map(w => w.done), [true, false, true, false, true, false]);
  assert.equal(store.getSnapshot().history.length, 0);
  assert.equal(server.tasks[0].done, false);
});

test("a remote change invalidates prior toggles for that task, retaining other actions and newer edits", async () => {
  const { server, store, toggle, undo } = boardFixture();
  await toggle("b", true).saved;
  await toggle("a", true).saved;
  const last = toggle("a", false);
  await last.saved;
  server.tasks[0].done = true;
  server.tasks[1].name = "Remote name";
  await store.sync({ full: true });
  assert.equal(store.undoBoard(last.entry.key), undefined);
  assert.equal(store.getSnapshot().history.length, 1);
  assert.equal(store.getSnapshot().history[0].name, "Remote name");
  await undo().saved;
  assert.equal(server.tasks[1].name, "Remote name");
  assert.equal(server.tasks[1].done, false);
  assert.equal(server.tasks[0].done, true);
  assert.equal(undo(), undefined);
});

test("a day change or removal invalidates undo, as does moving a ranked item to another session", async () => {
  const { server, store, toggle, undo } = boardFixture();
  await store.changeBoard("move", [{ id: "a", planOrder: 7 }]).saved;
  await toggle("b", true).saved;
  server.tasks[0].session = "🌅 Sáng";
  server.tasks[1].date = "2026-09-08";
  await store.sync({ full: true });
  assert.equal(undo(), undefined);
  await toggle("a", true).saved;
  server.tasks.shift();
  await store.sync({ full: true });
  assert.equal(undo(), undefined);
  assert.equal(server.writes.length, 3);
});

test("failed undos remain reversible and retry does not add another undo entry", async () => {
  const { server, store, toggle, undo } = boardFixture();
  await toggle("a", true).saved;
  await toggle("a", false).saved;
  server.fail.add("a");
  assert.equal(await undo().saved, false);
  assert.equal(store.getSnapshot().history.length, 2);
  assert.equal(store.getSnapshot().tasks[0].done, false);
  assert.equal(await store.retryError(store.getSnapshot().errors[0].id), true);
  assert.equal(store.getSnapshot().history.length, 1);
  assert.equal(store.getSnapshot().tasks[0].done, true);
  await undo().saved;
  assert.equal(store.getSnapshot().history.length, 0);
  assert.equal(store.getSnapshot().tasks[0].done, false);
});

test("a partial reorder or reversal only leaves applied changes in history", async () => {
  const { store, server, undo } = boardFixture();
  const patches = [{ id: "a", planOrder: 5 }, { id: "b", planOrder: 8 }];
  server.fail.add("b");
  assert.equal(await store.changeBoard("move", patches).saved, false);
  await undo().saved;
  assert.deepEqual(server.writes.at(-1).orders, [{ id: "a", order: 2 }]);
  await store.changeBoard("move", patches).saved;
  server.fail.add("a");
  assert.equal(await undo().saved, false);
  assert.equal(await undo().saved, true);
  assert.deepEqual(server.writes.at(-1).orders, [{ id: "a", order: 2 }]);
  assert.equal(store.getSnapshot().errors.length, 0);
  assert.equal(store.getSnapshot().history.length, 0);
});

test("a pending reschedule and immediate undo send only the date and preserve task details", async () => {
  const { server, store, undo } = boardFixture();
  const slow = deferred();
  server.delay = slow.promise;
  const original = store.getSnapshot().tasks[0];
  const next = { id: original.id, date: "2026-09-08" };
  const move = store.changeBoard("reschedule", [{ ...next, done: true, planTier: null }]);
  assert.equal(move.entry.date, original.date);
  assert.equal(move.entry.changes[0].after.date, next.date);
  assert.deepEqual(store.getSnapshot().tasks[0], { ...original, ...next });
  const reverse = undo();
  assert.deepEqual(store.getSnapshot().tasks[0], original);
  assert.equal(store.getSnapshot().pendingCount, 2);
  await turn();
  assert.deepEqual(server.writes, [next]);
  slow.resolve();
  assert.equal(await move.saved, true);
  assert.equal(await reverse.saved, true);
  assert.deepEqual(server.writes, [next, { id: original.id, date: original.date }]);
  assert.deepEqual(server.tasks[0], original);
});

test("a date change from the undated list can be retried and undone after a rename", async () => {
  const { server, store, undo } = boardFixture();
  server.tasks[0].date = null;
  await store.sync();
  server.fail.add("a");
  const move = store.changeBoard("reschedule", [{ id: "a", date: "2026-09-06" }]);
  assert.equal(await move.saved, false);
  assert.equal(store.getSnapshot().tasks[0].date, null);
  assert.equal(undo(), undefined);
  assert.equal(await store.retryError(store.getSnapshot().errors[0].id), true);
  server.tasks[0].name = "Renamed";
  await store.sync();
  server.fail.add("a");
  assert.equal(await undo().saved, false);
  assert.equal(store.getSnapshot().tasks[0].date, "2026-09-06");
  assert.equal(await store.retryError(store.getSnapshot().errors[0].id), true);
  assert.deepEqual(server.writes.at(-1), { id: "a", date: null });
  assert.equal(server.tasks[0].name, "Renamed");
  assert.equal(store.getSnapshot().history.length, 0);
});

test("a second date change temporarily hides earlier steps on the source day for that task only", async () => {
  const { server, store, toggle, undo } = boardFixture();
  await toggle("a", true).saved;
  await toggle("b", true).saved;
  const first = store.changeBoard("reschedule", [{ id: "a", date: "2026-09-08" }]);
  await first.saved;
  await store.changeBoard("reschedule", [{ id: "a", date: "2026-09-09" }]).saved;
  const blocked = () => store.getSnapshot().history.map(entry => !!entry.blocked);
  assert.deepEqual(blocked(), [false, true, false, true]);
  assert.equal(store.undoBoard(first.entry.key), undefined);
  await undo().saved;
  assert.deepEqual(blocked(), [false, false, true]);
  await undo().saved;
  assert.deepEqual(blocked(), [false, false]);
  assert.equal(server.tasks[0].date, "2026-09-07");
  assert.equal(server.tasks[0].done, true);
});

test("a remote date change invalidates reschedule undo, even if it matches a prior destination", async () => {
  const { server, store, undo } = boardFixture();
  const move = date => store.changeBoard("reschedule", [{ id: "a", date }]);
  assert.equal(move("2026-09-07"), undefined);
  await move("2026-09-08").saved;
  await move("2026-09-09").saved;
  server.tasks[0].date = "2026-09-08";
  await store.sync();
  assert.equal(undo(), undefined);
  assert.equal(store.getSnapshot().history.length, 0);
  assert.equal(server.writes.length, 2);
});

test("a backdated task stays put across reloads until the next Vietnam midnight", async () => {
  const tasks = [
    task({ date: "2026-09-06", lastEditedTime: "2026-09-06T17:00:00Z" }),
    task({ id: "b", date: "2026-09-06", lastEditedTime: "2026-09-06T16:59:59Z" }),
  ];
  const { store, requests } = fixture({ handle: (url, options) => {
    if (url === "/api/tasks") return snapshot(tasks);
    return { task: { ...tasks.find(t => t.id === options.body.id), ...options.body } };
  } });
  await store.sync();
  await store.rollover("2026-09-07");
  assert.deepEqual(requests.filter(r => r.method === "PATCH").map(r => r.body), [{ id: "b", date: "2026-09-07" }]);
  await store.rollover("2026-09-08");
  assert.deepEqual(store.getSnapshot().tasks.map(t => t.date), ["2026-09-08", "2026-09-08"]);
});

test("quick deletion and immediate undo keep identity, queue order and earlier board changes", async () => {
  const archive = deferred();
  const row = task({ project: ["KUN"], priority: ["🟡 Important"] });
  const { store, requests } = fixture({ handle: (url, { method, body }) => {
    if (url.startsWith("/api/tasks")) return snapshot([row]);
    if (url === "/api/update") return { task: Object.assign({}, row, body) };
    if (url === "/api/delete" && method === "POST") return archive.promise;
    if (url === "/api/delete" && method === "PATCH") return { task: { ...row, done: true, name: "Renamed" } };
    throw new Error("Unexpected request");
  } });
  await store.sync();
  const toggle = store.changeBoard("toggle", [{ id: row.id, done: true }]);
  await toggle.saved;
  const remove = store.changeBoard("remove", [{ id: row.id }]);
  assert.equal(store.getSnapshot().tasks.length, 0);
  assert.equal(store.undoBoard(toggle.entry.key), undefined);
  const undo = store.undoBoard(remove.entry.key);
  assert.deepEqual(store.getSnapshot().tasks, [{ ...row, done: true }]);
  assert.equal(store.undoBoard(remove.entry.key), undefined);
  await turn();
  assert.equal(requests.at(-1).method, "POST");
  assert.equal(requests.filter(r => r.url === "/api/delete").length, 1);
  archive.resolve({ ok: true });
  assert.equal(await remove.saved, true);
  assert.equal(await undo.saved, true);
  assert.deepEqual(requests.slice(-2).map(r => [r.method, r.body]), [
    ["POST", { id: row.id }], ["PATCH", { id: row.id }],
  ]);
  assert.deepEqual(store.getSnapshot().tasks, [{ ...row, done: true, name: "Renamed" }]);
  assert.equal(await store.undoBoard(toggle.entry.key).saved, true);
});

test("failed quick delete rolls back, and a failed restore can be retried even if the task is absent", async () => {
  const row = task({ date: null });
  let fail = true;
  const { store } = fixture({ handle: (url, { method }) => {
    if (url.startsWith("/api/tasks")) return snapshot([row]);
    if (fail) throw new Error("offline");
    return method === "PATCH" ? { task: row } : { ok: true };
  } });
  await store.sync();
  assert.equal(await store.changeBoard("remove", [{ id: "a" }]).saved, false);
  assert.deepEqual(store.getSnapshot().tasks, [row]);
  assert.equal(store.getSnapshot().history.length, 0);
  fail = false;
  await store.retryError(store.getSnapshot().errors[0].id);
  assert.equal(store.getSnapshot().tasks.length, 0);
  fail = true;
  const undo = store.undoBoard(store.getSnapshot().history[0].key);
  assert.equal(await undo.saved, false);
  assert.equal(store.getSnapshot().tasks.length, 0);
  assert.equal(store.getSnapshot().history.length, 1);
  fail = false;
  assert.equal(await store.retryError(store.getSnapshot().errors[0].id), true);
  assert.deepEqual(store.getSnapshot().tasks, [row]);
  assert.equal(store.getSnapshot().history.length, 0);
  assert.equal(store.getSnapshot().errors.length, 0);
});

test("restoration on another device invalidates undo for a removed task", async () => {
  const { store } = fixture({ handle: url => url === "/api/delete" ? { ok: true } : undefined });
  await store.sync();
  const deletion = store.changeBoard("remove", [{ id: "a" }]);
  assert.equal(await deletion.saved, true);
  await store.sync({ full: true });
  assert.equal(store.undoBoard(deletion.entry.key), undefined);
  assert.equal(store.getSnapshot().history.length, 0);
});

test("an archive rejected as missing never restores another device's deletion", async () => {
  for (const status of [404, 410]) {
    const archive = deferred();
    const { store, requests } = fixture({ handle: (url, { method }) => {
      if (url === "/api/delete" && method === "POST") return archive.promise;
    } });
    await store.sync();
    const removal = store.changeBoard("remove", [{ id: "a" }]);
    const undo = store.undoBoard(removal.entry.key);
    const toggle = store.toggleTask("a", true);
    archive.reject(Object.assign(new Error("Already removed"), { status }));
    assert.deepEqual(await Promise.all([removal.saved, undo.saved, toggle]), [false, false, false]);
    assert.deepEqual(requests.slice(1).map(r => r.method), ["POST"]);
    assert.equal(store.getSnapshot().pendingCount, 0);
    assert.deepEqual(store.getSnapshot().tasks, []);
    assert.deepEqual(store.getSnapshot().history, []);
    assert.deepEqual(store.getSnapshot().errors, []);
    assert.equal(store.undoBoard(removal.entry.key), undefined);
  }
});

test("a failed restore cancels dependent edits without ghost rows or losing retry", async () => {
  const restore = deferred();
  const other = task({ id: "b" });
  let first = true;
  const { store, requests } = fixture({ handle: (url, { method }) => {
    if (url.startsWith("/api/tasks")) return snapshot([task(), other]);
    if (url === "/api/delete" && method === "POST") return { ok: true };
    if (url === "/api/delete" && method === "PATCH") return first ? restore.promise : { task: task() };
    if (url === "/api/plan") return { results: [{ id: "b", ok: true }] };
  } });
  await store.sync();
  const removal = store.changeBoard("remove", [{ id: "a" }]);
  await removal.saved;
  const undo = store.undoBoard(removal.entry.key);
  const toggle = store.changeBoard("toggle", [{ id: "a", done: true }]);
  const move = store.planBatch([{ id: "a", planOrder: 7 }, { id: "b", planOrder: 9 }]);
  assert.deepEqual(store.getSnapshot().tasks.find(t => t.id === "a"), task({ done: true, planOrder: 7 }));
  const seen = [];
  store.subscribe(() => seen.push(store.getSnapshot().tasks.some(t => t.id === "a")));
  restore.reject(new Error("Offline"));
  assert.deepEqual(await Promise.all([undo.saved, toggle.saved, move]), [false, false, false]);
  assert.ok(!seen.includes(true));
  assert.deepEqual(requests.slice(1).map(r => r.url), ["/api/delete", "/api/delete", "/api/plan"]);
  assert.deepEqual(requests.at(-1).body.orders, [{ id: "b", order: 9 }]);
  assert.deepEqual(store.getSnapshot().tasks, [{ ...other, planOrder: 9 }]);
  assert.equal(store.getSnapshot().history[0].key, removal.entry.key);
  assert.equal(store.getSnapshot().errors.length, 1);
  first = false;
  assert.equal(await store.retryError(store.getSnapshot().errors[0].id), true);
  assert.deepEqual(store.getSnapshot().tasks.find(t => t.id === "a"), task());
  assert.equal(store.getSnapshot().pendingCount, 0);
  assert.equal(store.getSnapshot().errors.length, 0);
});
