import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { TASKS_DB_ID, plainText } from "../lib/notion.js";
import { taskSchema } from "../lib/tasks.js";
import tasksHandler from "../pages/api/tasks.js";
import updateHandler from "../pages/api/update.js";
import createHandler from "../pages/api/create.js";
import planHandler from "../pages/api/plan.js";
import deleteHandler from "../pages/api/delete.js";

process.env.NOTION_API_KEY = "fixture-key";

function memoryNotion() {
  const pages = new Map(), requests = [], failures = [];
  const schema = definition => Object.fromEntries(Object.entries(definition).map(([name, body]) => [name, { ...body, type: Object.keys(body)[0] }]));
  const databases = new Map([[TASKS_DB_ID, { properties: schema({ Task: { title: {} }, Done: { checkbox: {} }, ...taskSchema() }) }]]);
  const add = (db, properties, id = randomUUID()) => {
    const page = { id, parent: { database_id: db }, properties, created_time: new Date().toISOString(), last_edited_time: new Date().toISOString() };
    pages.set(id, page); return page;
  };
  const task = () => add(TASKS_DB_ID, { Task:{title:[{text:{content:"Task"}}]}, Done:{checkbox:false}, Plan:{select:null}, "Plan Order":{number:null} });
  const respond = (data,status=200) => new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json","Retry-After":"0"}});
  function matches(page,filter) {
    if(!filter) return true;
    if(filter.and) return filter.and.every(f=>matches(page,f));
    if(filter.timestamp) return page.last_edited_time>=filter.last_edited_time.on_or_after;
    const property=page.properties[filter.property];
    if(filter.rich_text) return plainText(property)===filter.rich_text.equals;
    if(filter.select?.does_not_equal) return property?.select?.name!==filter.select.does_not_equal;
    return true;
  }
  const fetcher=async (url,options={})=>{
    const path=new URL(url).pathname.replace('/v1',''),body=options.body?JSON.parse(options.body):{},method=options.method||"GET";
    requests.push({path,method,body});
    const index=failures.findIndex(f=>f.match({path,method,body}));
    if(index>=0) { const [failure]=failures.splice(index,1); return respond({message:failure.message||"Injected failure"},failure.status||500); }
    const parts=path.split('/').filter(Boolean),id=parts[1];
    if(parts[0]==='databases') {
      if(parts[2]==='query') {
        const all=[...pages.values()].filter(p=>p.parent.database_id===id&&!p.archived&&matches(p,body.filter));
        const start=Number(body.start_cursor||0),end=Math.min(start+100,all.length);
        return respond({results:all.slice(start,end),has_more:end<all.length,next_cursor:end<all.length?String(end):null});
      }
      if(!databases.has(id)) return respond({message:"Missing database"},404);
      if(method==='PATCH') Object.assign(databases.get(id).properties,schema(body.properties));
      return respond(databases.get(id));
    }
    if(parts[0]==='pages') {
      if(method==='POST') {
        const p=add(body.parent.database_id,body.properties); p.children=body.children||[]; return respond(p);
      }
      const page=pages.get(id);if(!page)return respond({message:"Missing page"},404);
      if(method==='PATCH') { Object.assign(page.properties,body.properties||{}); if(body.archived!==undefined)page.archived=body.archived;page.last_edited_time=new Date().toISOString(); }
      return respond(page);
    }
    return respond({message:`Unexpected path ${path}`},500);
  };
  return {pages,requests,failures,add,task,fetcher};
}
async function call(handler,body={},method="POST",query={}) {
  let status=200,data,headers={};
  const res={ setHeader(k,v){headers[k]=v;},status(s){status=s;return this;},json(d){data=d;return this;},end(){return this;} };
  await handler({method,body,query,cookies:{}},res);return {status,data,headers};
}

test("an editor save uses one membership read for schema and conflicts, even on cold start", async () => {
  const n = memoryNotion();
  global.fetch = n.fetcher;
  const page = n.task();
  page.properties.Done.checkbox = true;
  page.properties.Project = { multi_select: [{ name: "KUN" }] };
  const edit = {
    id: page.id, name: "First cut", planOrder: 42, project: ["Mây"],
    expected: { name: "Task", planOrder: null, project: ["KUN"] },
  };
  const first = await call(updateHandler, edit, "PATCH");
  assert.equal(first.status, 200);
  assert.equal(first.data.task.done, true);
  assert.deepEqual(n.requests.map(r => [r.method, r.path]), [
    ["GET", `/pages/${page.id}`], ["PATCH", `/pages/${page.id}`],
  ]);
  assert.deepEqual(Object.keys(n.requests[1].body.properties).sort(), ["Plan Order", "Project", "Task"]);
  // A lost response can be retried safely. A different edit cannot overwrite
  // the newer fields, even if both saves are inside the same Notion minute.
  const retry = await call(updateHandler, edit, "PATCH");
  assert.deepEqual(retry.data, first.data);
  const stale = await call(updateHandler, { ...edit, name: "Other cut" }, "PATCH");
  assert.equal(stale.status, 409);
  assert.deepEqual(stale.data.current, first.data.task);
  assert.equal(n.requests.filter(r => r.method === "PATCH").length, 1);
  const staleTags = await call(updateHandler, { id: page.id, project: [], expected: { project: ["KUN"] } }, "PATCH");
  assert.equal(staleTags.status, 409);
  assert.deepEqual(staleTags.data.current.project, ["Mây"]);
  assert.equal(n.requests.filter(r => r.method === "PATCH").length, 1);
});

test("task creation is idempotent and sync reads only tasks, preserving historical relations", async () => {
  const n = memoryNotion();
  global.fetch = n.fetcher;
  const draft = {
    name: "Created", clientRequestId: "request-one", project: ["Design", "Motion"],
    planOrder: 0, priority: ["🔴 Urgent", "🟡 Important"], taskType: "💻 Parttime",
  };
  const created = await call(createHandler, draft);
  assert.equal(created.status, 200);
  const { task } = created.data;
  assert.deepEqual(task.project, draft.project);
  assert.deepEqual(task.priority, draft.priority);
  assert.equal(task.taskType, draft.taskType);
  assert.equal(task.planOrder, 0);
  const repeated = await call(createHandler, draft);
  assert.equal(repeated.data.id, task.id);
  assert.equal(n.pages.size, 1);
  const props = n.pages.get(task.id).properties;
  props.Goal = { relation: [{ id: "legacy" }] };
  const start = n.requests.length;
  const updated = await call(updateHandler, { id: task.id, done: true }, "PATCH");
  assert.equal(updated.data.task.done, true);
  assert.equal("goalId" in updated.data.task, false);
  assert.deepEqual(props.Goal.relation, [{ id: "legacy" }]);
  assert.deepEqual(n.requests.slice(start).map(r => r.path), [`/pages/${task.id}`, `/pages/${task.id}`]);
  const read = await call(tasksHandler, {}, "GET");
  assert.equal(read.data.mode, "snapshot");
  assert.equal(read.data.tasks.length, 1);
  assert.equal(read.headers["Cache-Control"], "no-store");
  const delta = await call(tasksHandler, {}, "GET", { since: read.data.syncedAt });
  assert.equal(delta.data.mode, "delta");
  assert.equal(delta.data.tasks[0].done, true);
  assert.deepEqual(n.requests.slice(start + 2).map(r => r.path), Array(2).fill(`/databases/${TASKS_DB_ID}/query`));
});

test("plan API combines session and order in one PATCH and reports partial failures", async () => {
  const n = memoryNotion();
  global.fetch = n.fetcher;
  const a = n.task(), b = n.task();
  n.failures.push({ match: r => r.path === `/pages/${b.id}` && r.method === "PATCH" });
  const response = await call(planHandler, {
    tiers: [{ id: a.id, tier: "must" }, { id: b.id, tier: "optional" }],
    orders: [{ id: a.id, order: 0 }], sessions: [{ id: a.id, session: "🌙 Tối" }],
  });
  assert.equal(response.status, 207);
  assert.deepEqual(response.data.results.map(r => r.ok), [true, false]);
  assert.equal(n.requests.filter(r => r.method === "PATCH" && r.path === `/pages/${a.id}`).length, 1);
  assert.equal(a.properties.Plan.select.name, "🔥 Bắt buộc");
  assert.equal(a.properties["Plan Order"].number, 0);
  assert.equal(a.properties["Buổi"].select.name, "🌙 Tối");
  assert.equal(b.properties.Plan.select, null);
});

test("an invalid session in a batch blocks all writes", async () => {
  const n = memoryNotion();
  global.fetch = n.fetcher;
  const response = await call(planHandler, {
    orders: [{ id: n.task().id, order: 1 }], sessions: [{ id: n.task().id, session: 2 }],
  });
  assert.equal(response.status, 400);
  assert.equal(n.requests.length, 0);
});

test("edit, archive and plan reject trashed and unrelated pages, but still save valid jobs", async () => {
  const n = memoryNotion();
  global.fetch = n.fetcher;
  const deleted = n.task(), unrelated = n.add("different-database", {}), valid = n.task();
  deleted.archived = true;
  for (const [page, status] of [[deleted, 410], [unrelated, 404]]) {
    assert.equal((await call(updateHandler, { id: page.id, name: "stale draft" }, "PATCH")).status, status);
    assert.equal((await call(deleteHandler, { id: page.id })).status, status);
  }
  const batch = await call(planHandler, {
    orders: [deleted, unrelated, valid].map(({ id }, order) => ({ id, order })),
  });
  assert.equal(batch.status, 207);
  assert.deepEqual(batch.data.results.map(r => r.ok), [false, false, true]);
  assert.equal(valid.properties["Plan Order"].number, 2);
  assert.deepEqual(n.requests.filter(r => r.method === "PATCH").map(r => r.path), [`/pages/${valid.id}`]);
  assert.equal((await call(deleteHandler, { id: valid.id })).status, 200);
  assert.equal(valid.archived, true);
});

test("undo archive restores the same page and verifies database membership", async () => {
  const n = memoryNotion();
  global.fetch = n.fetcher;
  const original = n.task(), foreign = n.add("another-database", {});
  original.properties.Done.checkbox = true;
  original.properties.Project = { multi_select: [{ name: "KUN" }] };
  foreign.archived = true;
  assert.equal((await call(deleteHandler, { id: original.id })).status, 200);
  const restore = id => call(deleteHandler, { id }, "PATCH");
  assert.equal((await restore(foreign.id)).status, 404);
  assert.equal(foreign.archived, true);
  const { status, data } = await restore(original.id);
  assert.equal(status, 200);
  assert.equal(original.archived, false);
  assert.equal(data.task.id, original.id);
  assert.equal(data.task.done, true);
  assert.deepEqual(data.task.project, ["KUN"]);
  assert.equal((await restore(original.id)).status, 200);
  assert.deepEqual(n.requests.filter(r => r.method === "PATCH").map(r => r.body),
    [{ archived: true }, { archived: false }]);
});
