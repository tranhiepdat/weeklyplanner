import { createHmac, timingSafeEqual } from "node:crypto";
import { ApiError, TASKS_DB_ID, notion, plainText, queryAll } from "./notion.js";
import { requireTaskPage } from "./tasks.js";

const route = `/databases/${TASKS_DB_ID}`;
const batchSize = 10;
const key = (value) => value.normalize("NFC").toLocaleLowerCase("vi");
const findOption = (options, name) => options.find((o) => key(o.name) === key(name));
const names = (options) => options.map((o) => o.name);
const stale = () => new ApiError("Dự án đã thay đổi. Hãy xem lại danh sách trước khi đổi tên.", 409);

function validName(value) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > 100 || /[,\p{Cc}]/u.test(value)) {
    throw new ApiError("Tên dự án cần có 1–100 ký tự và không chứa dấu phẩy hay xuống dòng.", 400);
  }
  return value.trim().normalize("NFC");
}

function readOptions(database) {
  const field = database.properties?.Project;
  if (field?.type !== "multi_select" || !Array.isArray(field.multi_select?.options)) {
    throw new ApiError("Cột Project trong Notion phải là Multi-select.", 409);
  }
  return field.multi_select.options;
}

async function options() {
  return readOptions(await notion(route));
}

// Notion replaces the complete option list. Carry the IDs of all retained
// options to preserve their original spelling, colors and page associations.
async function writeOptions(keep, add) {
  const entries = keep.map((o) => ({ id: o.id }));
  if (add) entries.push(add);
  const db = await notion(route, {
    method: "PATCH",
    body: {
      properties: { Project: { multi_select: { options: entries } } },
    },
  });
  return readOptions(db);
}

export async function listProjects() {
  return { projects: names(await options()) };
}

export async function createProject(input) {
  const name = validName(input);
  let current = await options();
  if (!findOption(current, name)) current = await writeOptions(current, { name });
  const saved = findOption(current, name);
  if (!saved) throw stale();
  return { projects: names(current), name: saved.name };
}

// Bind the preview to its exact source option, destination and affected task
// IDs. A requester cannot expand a confirmed rename by supplying other IDs.
function sign(data) {
  if (!process.env.NOTION_API_KEY) throw new ApiError("Thiếu cấu hình Notion.", 503);
  return createHmac("sha256", process.env.NOTION_API_KEY).update(`rename:${TASKS_DB_ID}:${data}`).digest();
}
function ticket(payload) {
  const data = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${data}.${sign(data).toString("base64url")}`;
}
function verify(token, from, to) {
  const parts = typeof token === "string" ? token.split(".") : [];
  if (parts.length !== 2) throw stale();
  const [data, code] = parts;
  const mac = Buffer.from(code || "", "base64url");
  if (!data || mac.length !== 32 || !timingSafeEqual(sign(data), mac)) throw stale();
  const payload = JSON.parse(Buffer.from(data, "base64url"));
  if (payload.from !== from || payload.to !== to) throw stale();
  return payload;
}

function affected(name) {
  return queryAll(TASKS_DB_ID, { filter: { property: "Project", multi_select: { contains: name } } });
}

async function preview(source, to, destinationId, existingDestination = false) {
  const pages = await affected(source.name);
  const ids = pages.map((page) => page.id);
  return {
    from: source.name,
    to,
    count: ids.length,
    existingDestination,
    sample: pages.slice(0, 3).map((page) => plainText(page.properties.Task)),
    token: ticket({
      from: source.name,
      to,
      sourceId: source.id,
      destinationId,
      existingDestination,
      ids,
      expires: Date.now() + 86400000,
    }),
  };
}

// Notion doesn't support renaming a multi-select option in place. Move the
// associations in small, replayable batches, preserving unrelated projects.
export async function renameProject(input) {
  const from = validName(input.from),
    to = validName(input.to);
  if (key(from) === key(to)) throw new ApiError("Hãy chọn tên dự án khác.", 400);
  const job = input.token === undefined ? null : verify(input.token, from, to);
  let current = await options();
  const source = findOption(current, from);
  let destination = findOption(current, to);
  if (!job) {
    if (!source) throw new ApiError("Không tìm thấy dự án cần đổi tên.", 404);
    if (destination) throw new ApiError("Tên dự án này đã tồn tại.", 409);
    return preview(source, to);
  }
  if (job.destinationId && job.destinationId !== destination?.id) throw stale();
  // A previous response might have been lost after the final schema write.
  if (!source && destination) return { changed: 0, remaining: 0, projects: names(current) };
  if (source?.id !== job.sourceId || source.name !== from) throw stale();
  if (destination && (!job.destinationId || job.existingDestination)) {
    // First-chunk retry is safe if only previewed tasks have been moved.
    // Don't merge a different project created while the preview was open.
    const approved = new Set(job.ids);
    const assigned = await affected(to);
    if (
      assigned.some(
        (p) => !approved.has(p.id) || p.properties.Project.multi_select.some((o) => o.id === source.id),
      )
    )
      throw stale();
    if (!assigned.length && !job.destinationId) {
      // This may be a retry following an interrupted option creation, or
      // another device just created the same name. Ask before reusing it.
      const fresh = await preview(source, to, destination.id, true);
      return { changed: 0, remaining: fresh.count, preview: fresh };
    }
  }
  if (job.expires < Date.now()) {
    const fresh = await preview(source, to, destination?.id);
    return { changed: 0, remaining: fresh.count, preview: fresh };
  }
  if (!destination) {
    current = await writeOptions(current, { name: to, color: source.color });
    destination = findOption(current, to);
  }
  if (!destination || destination.name !== to) throw stale();

  let changed = 0;
  for (const id of job.ids.slice(0, batchSize)) {
    let page;
    try {
      page = await requireTaskPage(id);
    } catch (error) {
      if (error.status === 410 || error.status === 404) continue;
      throw error;
    }
    const tags = page.properties.Project?.multi_select;
    if (!tags?.some((tag) => tag.id === source.id)) continue;
    const ids = new Set(tags.map((tag) => (tag.id === source.id ? destination.id : tag.id)));
    await notion(`/pages/${id}`, {
      method: "PATCH",
      body: {
        properties: { Project: { multi_select: [...ids].map((id) => ({ id })) } },
      },
    });
    changed++;
  }
  const ids = job.ids.slice(batchSize);
  if (ids.length)
    return {
      changed,
      remaining: ids.length,
      token: ticket({ ...job, destinationId: destination.id, existingDestination: false, ids }),
    };

  // Refuse to drop the original option while a task still references it.
  // Concurrent additions require a fresh, explicitly confirmed preview.
  const extra = await preview(source, to, destination.id);
  if (extra.count) return { changed, remaining: extra.count, preview: extra };
  current = await options();
  if (findOption(current, to)?.id !== destination.id || findOption(current, from)?.id !== source.id)
    throw stale();
  current = await writeOptions(current.filter((o) => o.id !== source.id));
  return { changed, remaining: 0, projects: names(current) };
}
