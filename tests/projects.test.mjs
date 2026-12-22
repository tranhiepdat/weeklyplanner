import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import handler from "../pages/api/projects.js";
import { TASKS_DB_ID } from "../lib/notion.js";

function notion(t, count = 2) {
  const savedKey = process.env.NOTION_API_KEY;
  process.env.NOTION_API_KEY = "fixture";
  t.after(() => {
    if (savedKey !== undefined) process.env.NOTION_API_KEY = savedKey;
    else delete process.env.NOTION_API_KEY;
  });
  const source = { id: "original", name: "Sao", color: "red" };
  const keep = { id: "keep", name: "Vườn", color: "green" };
  let options = [source, keep];
  const pages = new Map();
  const add = () => {
    const id = randomUUID();
    pages.set(id, { id, parent: { database_id: TASKS_DB_ID }, properties: {
      Project: { multi_select: [source, keep] },
      Task: { title: [{ plain_text: "Vẽ " + pages.size }] },
    } });
    return pages.get(id);
  };
  for (let i = 0; i < count; i++) add();
  const writes = [];
  const failures = new Set();
  t.mock.method(global, "fetch", async (url, { method, body }) => {
    const path = new URL(url).pathname.slice(3);
    const payload = body && JSON.parse(body);
    const respond = (data, status = 200) => new Response(JSON.stringify(data), { status });
    if (method === "PATCH") writes.push({ path, payload });
    if (path === "/databases/" + TASKS_DB_ID) {
      if (method === "PATCH") {
        options = payload.properties.Project.multi_select.options.map(o => {
          const found = o.id ? options.find(existing => existing.id === o.id) : { ...o, id: randomUUID() };
          assert.ok(found);
          return found;
        });
      }
      return respond({ properties: { Project: { type: "multi_select", multi_select: { options } } } });
    }
    if (path === "/databases/" + TASKS_DB_ID + "/query") {
      const filter = payload.filter.multi_select.contains;
      const matches = [...pages.values()].filter(p => p.properties.Project.multi_select.some(o => o.name === filter));
      const start = Number(payload.start_cursor || 0), end = start + 7;
      return respond({ results: matches.slice(start, end), has_more: end < matches.length, next_cursor: String(end) });
    }
    const page = pages.get(path.split("/").at(-1));
    if (!page) return respond({ message: "Unknown page" }, 404);
    if (method === "PATCH") {
      if (failures.delete(page.id)) return respond({ message: "Busy" }, 503);
      assert.deepEqual(Object.keys(payload.properties), ["Project"]);
      page.properties.Project.multi_select = payload.properties.Project.multi_select.map(({ id }) => options.find(o => o.id === id));
    }
    return respond(page);
  });
  return { pages, writes, add, failures };
}

async function call(method, body) {
  let status, data;
  await handler({ method, body }, {
    setHeader() {}, status(code) { status = code; return this; }, json(result) { data = result; }, end() {},
  });
  return { status, data };
}

test("project options are real Notion multi-selects, creation is idempotent and validates input", async t => {
  const { writes } = notion(t);
  assert.deepEqual((await call("GET")).data.projects, ["Sao", "Vườn"]);
  for (const name of ["", "a,b", "\n", "a".repeat(101), null]) {
    assert.equal((await call("POST", { name })).status, 400);
  }
  const saved = await call("POST", { name: "  Cánh đồng  " });
  assert.deepEqual(saved.data, { name: "Cánh đồng", projects: ["Sao", "Vườn", "Cánh đồng"] });
  assert.deepEqual((await call("POST", { name: "cánh đồng" })).data, saved.data);
  assert.equal(writes.length, 1);
});

const change = { from: "Sao", to: "Biển" };
test("project rename previews all pages and rejects collisions or altered confirmations", async t => {
  const { writes } = notion(t, 16);
  assert.equal((await call("PATCH", { ...change, to: "Vườn" })).status, 409);
  const { data } = await call("PATCH", change);
  assert.equal(data.count, 16);
  assert.deepEqual(data.sample, ["Vẽ 0", "Vẽ 1", "Vẽ 2"]);
  assert.equal((await call("PATCH", { ...data, to: "Khác" })).status, 409);
  assert.equal((await call("PATCH", { ...data, token: "invalid" })).status, 409);
  assert.equal(writes.length, 0);
});

test("rename preserves other tags, resumes a partial batch without duplicate writes and retires only empty options", async t => {
  const { pages, failures, writes } = notion(t, 13);
  const { data: preview } = await call("PATCH", change);
  failures.add([...pages.keys()][3]);
  assert.equal((await call("PATCH", preview)).status, 503);
  assert.deepEqual((await call("GET")).data.projects, ["Sao", "Vườn", "Biển"]);
  const part = await call("PATCH", preview);
  assert.equal(part.data.changed, 7);
  assert.equal(part.data.remaining, 3);
  const final = { ...change, token: part.data.token };
  assert.deepEqual((await call("PATCH", final)).data, { changed: 3, remaining: 0, projects: ["Vườn", "Biển"] });
  assert.equal((await call("PATCH", final)).data.changed, 0);
  assert.equal(writes.filter(w => w.path.startsWith("/pages/")).length, 14);
  for (const p of pages.values()) assert.deepEqual(p.properties.Project.multi_select.map(o => o.name), ["Biển", "Vườn"]);
});

test("new assignments during a rename require another preview rather than dropping the tag", async t => {
  const { add } = notion(t);
  const { data } = await call("PATCH", change);
  const extra = add();
  const next = await call("PATCH", data);
  assert.equal(next.data.preview.count, 1);
  assert.equal(extra.properties.Project.multi_select[0].name, "Sao");
  assert.ok((await call("GET")).data.projects.includes("Sao"));
  assert.equal((await call("PATCH", next.data.preview)).data.remaining, 0);
  assert.equal(extra.properties.Project.multi_select[0].name, "Biển");
});

test("a new destination created after preview requires explicit confirmation, and cannot silently absorb a third project", async t => {
  const { writes, add } = notion(t);
  const { data } = await call("PATCH", change);
  await call("POST", { name: change.to });
  const retry = await call("PATCH", data);
  assert.equal(retry.data.preview.existingDestination, true);
  assert.equal(writes.length, 1);
  const unrelated = add();
  unrelated.properties.Project.multi_select = [{ id: "another", name: change.to }];
  assert.equal((await call("PATCH", retry.data.preview)).status, 409);
  assert.equal(writes.length, 1);
});

test("simultaneous project creation in one worker retains both options", async t => {
  notion(t);
  await Promise.all([call("POST", { name: "Tre" }), call("POST", { name: "Trúc" })]);
  assert.deepEqual((await call("GET")).data.projects, ["Sao", "Vườn", "Tre", "Trúc"]);
});
