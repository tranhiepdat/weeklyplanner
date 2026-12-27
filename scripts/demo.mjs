// Local, in-memory preview. A restart resets all edits. Only the built page
// and static assets reach Next. Its production API handlers never run here.
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import { pathToFileURL } from "node:url";
import { advance, dayIndex, PRIORITIES, SESSIONS, TASK_TYPES } from "../lib/catalog.js";
import { vietnamDay } from "../lib/planner-store.js";
import { taskPatchProperties } from "../lib/tasks.js";
import { ApiError } from "../lib/notion.js";
import { parseReply } from "../pages/api/chat.js";
import { planJobs } from "../pages/api/plan.js";
import { VERSES } from "../lib/verses.js";

const [work, parttime, freelance, health, chore, family, fun] = TASK_TYPES;
const [morning, office, evening] = SESSIONS;
const [urgent, important] = PRIORITIES;
const timestamp = () => new Date().toISOString();
const missing = () => new ApiError("Không tìm thấy công việc.", 404);
const key = (name) => name.normalize("NFC").toLocaleLowerCase("vi");

function seed(today, add, moods) {
  add("Chốt bản dựng TVC", work, morning, {
    planTier: "must",
    priority: [urgent, important],
    project: ["KUN"],
  });
  add("Gửi storyboard cho khách", freelance, morning, { priority: [important], project: ["Mây"] });
  add("Đi bộ 20 phút", health, morning);
  add("Duyệt ánh sáng cảnh 03", work, office, { project: ["KUN"] });
  add("Gọi điện cho ba mẹ", family, evening);
  add("Xuất bản xem trước", work, morning, { done: true, priority: [important], project: ["KUN"] });
  add("Giãn cơ 10 phút", health, morning, { done: true });
  moods[today] = 4;

  const studio = [
    "Vẽ phác thảo cảnh mở đầu",
    "Tách lớp phông nền",
    "Chỉnh màu cảnh hoàng hôn",
    "Dựng chuyển động logo",
    "Đồng bộ nhạc nền",
    "Kiểm tra bản render",
    "Gửi bản nháp cho đạo diễn",
  ];
  const personal = [
    ["Đạp xe dọc bờ sông", health],
    ["Đi chợ cho cả nhà", chore],
    ["Chụp ảnh phố đêm", fun],
    ["Lên ý tưởng video ngắn", parttime],
    ["Dọn góc làm việc", chore],
    ["Nấu cơm cùng mẹ", family],
    ["Chạy bộ 3 km", health],
  ];
  for (let i = 28; i > 0; i--) {
    const date = advance(today, -i);
    const weekend = dayIndex(date) >= 5;
    if (!weekend) {
      add(studio[(28 - i) % studio.length], work, office, {
        done: true,
        date,
        project: ["KUN"],
        priority: i % 4 === 0 ? [important] : [],
      });
    }
    if (weekend || i % 3 !== 0) {
      const [name, type] = personal[i % personal.length];
      add(name, type, i % 2 ? morning : evening, {
        done: true,
        date,
        project: type === parttime ? ["Mây"] : [],
      });
    }
    if (i % 5 === 0) add("Chỉnh nhịp chuyển cảnh", parttime, evening, { done: true, date, project: ["Mây"] });
    moods[date] = [5, 4, 3, 4, 2, 3, 5, 4, 4][i % 9];
  }
}

function projectName(value) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > 100 || /[,\p{Cc}]/u.test(value))
    throw new ApiError("Tên dự án cần có 1–100 ký tự và không chứa dấu phẩy hay xuống dòng.", 400);
  return value.trim().normalize("NFC");
}

async function fields(input) {
  const patch = {};
  for (const name of [
    "name",
    "date",
    "session",
    "done",
    "taskType",
    "priority",
    "project",
    "planTier",
    "planOrder",
  ]) {
    if (input[name] !== undefined) patch[name] = input[name];
  }
  await taskPatchProperties(patch);
  if (patch.name) patch.name = patch.name.trim();
  if (patch.project) patch.project = patch.project.map(projectName);
  return patch;
}

export function createDemo(today = vietnamDay()) {
  const tasks = new Map(),
    archived = new Map(),
    moods = {},
    requestIds = new Map(),
    previews = new Map();
  const projects = new Set(["KUN", "Mây", "Showreel"]);
  let verseIndex = VERSES.findIndex((v) => v.ref === "Philippians 4:13");
  const put = (task) => {
    for (const name of task.project) projects.add(name);
    task.lastEditedTime = timestamp();
    tasks.set(task.id, task);
    return task;
  };
  function add(name, taskType, session, extra = {}) {
    return put({
      id: randomUUID(),
      name,
      taskType,
      session,
      icon: "",
      done: false,
      date: today,
      priority: [],
      project: [],
      planTier: null,
      planOrder: tasks.size * 1024,
      ...extra,
    });
  }
  seed(today, add, moods);

  function manageProjects(method, body) {
    const list = () => [...projects];
    const lookup = (name) => list().find((p) => key(p) === key(name));
    if (method === "GET") return { projects: list() };
    if (method === "POST") {
      const name = projectName(body.name);
      projects.add(lookup(name) || name);
      return { projects: list(), name: lookup(name) };
    }
    if (method !== "PATCH") throw new ApiError("Phương thức không hợp lệ.", 405);
    const from = lookup(projectName(body.from)),
      to = projectName(body.to);
    if (!from || lookup(to)) throw new ApiError("Vui lòng kiểm tra lại tên dự án.", 409);
    const affected = [...tasks.values()].filter((t) => t.project.includes(from));
    const signature = JSON.stringify([from, to, affected.map((t) => t.id)]);
    if (body.token === undefined) {
      const token = randomUUID();
      previews.set(token, signature);
      return {
        from,
        to,
        token,
        count: affected.length,
        sample: affected.slice(0, 3).map((t) => t.name),
        resume: false,
      };
    }
    if (previews.get(body.token) !== signature)
      throw new ApiError("Dự án đã thay đổi. Vui lòng xem lại.", 409);
    previews.delete(body.token);
    projects.delete(from);
    projects.add(to);
    for (const t of affected) put({ ...t, project: t.project.map((p) => (p === from ? to : p)) });
    return { changed: affected.length, remaining: 0, projects: list() };
  }

  // A small, explicitly labelled command sandbox exercises the same proposal
  // validation and client-side saves as chat, without sending any data to AI.
  function sampleCommand(body) {
    const raw = body.messages?.at(-1)?.content;
    const message = typeof raw === "string" ? raw.trim() : "";
    const create = /^thêm việc (.+?),\s*dự án (.+)$/iu.exec(message);
    const attach = /^gắn (.+?) vào dự án (.+)$/iu.exec(message);
    const project = /^tạo dự án (.+)$/iu.exec(message);
    const refs = [...tasks.values()];
    const context = { today, refs, projects: [...projects] };
    const proposal = { reply: "Kiểm tra thay đổi trong lịch mẫu.", applyImmediately: true };
    if (create) {
      proposal.tasks = [{ name: create[1], date: body.context?.selectedDate || today, project: [create[2]] }];
    } else if (attach) {
      const ref = refs.findIndex((t) => key(t.name) === key(attach[1])) + 1;
      if (!ref) return { needsClarification: true, reply: "Chưa tìm thấy việc này trong lịch mẫu." };
      proposal.edits = [{ ref, patch: { project: [attach[2]] } }];
    } else if (project) {
      proposal.project = { kind: "create", name: project[1] };
    } else {
      return {
        noKey: true,
        tasks: [],
        edits: [],
        needsClarification: true,
        reply:
          "Demo không kết nối Claude. Thử “Thêm việc Làm poster, dự án Sao Mai” hoặc “Gắn Làm poster vào dự án Mây”.",
      };
    }
    try {
      return parseReply(proposal, context, message);
    } catch {
      throw new ApiError("Hãy kiểm tra tên việc và dự án trong lệnh mẫu.", 400);
    }
  }

  return async function api(path, method, body = {}) {
    if (path === "/api/projects") return manageProjects(method, body);
    switch (method + " " + path) {
      case "GET /api/tasks":
        return { demo: true, tasks: [...tasks.values()], mode: "snapshot", syncedAt: timestamp() };
      case "POST /api/create": {
        const existing = tasks.get(requestIds.get(body.clientRequestId));
        if (existing) return { id: existing.id, task: existing };
        const patch = await fields(body);
        if (!patch.name) throw new ApiError("Vui lòng nhập tên công việc.", 400);
        const task = add(patch.name, patch.taskType || null, patch.session || null, {
          planOrder: null,
          ...patch,
          done: false,
          date: patch.date || null,
          icon: typeof body.icon === "string" ? body.icon : "",
        });
        if (body.clientRequestId) requestIds.set(body.clientRequestId, task.id);
        return { id: task.id, task };
      }
      case "PATCH /api/toggle":
      case "PATCH /api/update": {
        const current = tasks.get(body.id);
        if (!current) throw missing();
        const patch = await fields(path === "/api/toggle" ? { done: body.done } : body);
        return { ok: true, task: put({ ...current, ...patch }) };
      }
      case "DELETE /api/delete":
      case "POST /api/delete":
        if (!tasks.has(body.id)) throw missing();
        archived.set(body.id, tasks.get(body.id));
        tasks.delete(body.id);
        return { ok: true };
      case "PATCH /api/delete": {
        const task = tasks.get(body.id) || archived.get(body.id);
        if (!task) throw missing();
        if (archived.delete(body.id)) put(task);
        return { ok: true, task };
      }
      case "POST /api/plan": {
        const jobs = planJobs(body);
        for (const job of jobs) await taskPatchProperties(job.patch);
        const results = jobs.map(({ id, patch }) => {
          if (!tasks.has(id)) return { id, ok: false, error: missing().message };
          put({ ...tasks.get(id), ...patch });
          return { id, ok: true, patch };
        });
        return { ok: results.every((r) => r.ok), results };
      }
      case "GET /api/mood":
        return { moods };
      case "POST /api/mood":
        if (!body.date || !Number.isInteger(body.score) || body.score < 1 || body.score > 5)
          throw new ApiError("Ngày hoặc mức tâm trạng không hợp lệ.", 400);
        await taskPatchProperties({ date: body.date });
        moods[body.date] = body.score;
        return { ok: true };
      case "GET /api/verse": {
        const verse = VERSES[verseIndex++ % VERSES.length];
        return { ...verse, en: verse.en.join(" ") };
      }
      case "POST /api/chat":
        return sampleCommand(body);
      default:
        throw new ApiError("Không có chức năng này trong bản xem thử.", 404);
    }
  };
}

async function readBody(req) {
  let data = "";
  req.setEncoding("utf8");
  for await (const chunk of req) {
    data += chunk;
    if (data.length > 1024 * 1024) throw new ApiError("Dữ liệu quá lớn.", 413);
  }
  if (!data) return {};
  try {
    return JSON.parse(data);
  } catch {
    throw new ApiError("Dữ liệu không hợp lệ.", 400);
  }
}

async function main() {
  process.env.NEXT_TELEMETRY_DISABLED = "1";
  process.env.NOTION_API_KEY = process.env.ANTHROPIC_API_KEY = "";
  const { default: next } = await import("next");
  const hostname = "0.0.0.0",
    port = Number(process.env.PORT || 3000);
  const app = next({ dev: false, hostname, port });
  await app.prepare();
  const handle = app.getRequestHandler(),
    api = createDemo();
  createServer(async (req, res) => {
    const json = (status, value) => {
      res.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
      });
      res.end(JSON.stringify(value));
    };
    try {
      const { pathname } = new URL(req.url, "http://localhost");
      if (pathname.startsWith("/api/")) {
        const result = await api(pathname, req.method, await readBody(req));
        return json(result.ok === false ? 207 : 200, result);
      }
      // Whitelist the built UI and its assets only. No pass-through API or
      // remote image optimization endpoint is available on this server.
      if (
        ["GET", "HEAD"].includes(req.method) &&
        (pathname === "/" ||
          pathname.startsWith("/_next/static/") ||
          /^\/(?:img|scenes|buddies|ribbons|motifs|skies|orbits|frames)\//.test(pathname) ||
          /^\/[\w-]+\.(?:json|ico|svg|png)$/.test(pathname))
      ) {
        return await handle(req, res);
      }
      json(404, { error: "Không tìm thấy trang." });
    } catch (error) {
      if (!res.headersSent) json(error.status || 500, { error: error.message });
      else res.end();
    }
  }).listen(port, hostname, () => console.log(`Weekly Planner demo on http://${hostname}:${port}`));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
