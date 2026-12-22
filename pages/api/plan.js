import { ApiError, notion, respondError } from "../../lib/notion.js";
import { ensureTaskSchema, requireTaskPage, taskPatchProperties, validateTaskId } from "../../lib/tasks.js";

export const config = { maxDuration: 60 };

export function planJobs(body) {
  const jobs = new Map();
  const add = (id, patch) => {
    validateTaskId(id);
    if (Object.values(patch).some(v => v === undefined)) throw new ApiError("Missing plan value", 400);
    jobs.set(id, { ...jobs.get(id), ...patch });
  };
  for (const list of [body.tiers, body.orders, body.sessions]) {
    if (list !== undefined && !Array.isArray(list)) throw new ApiError("Invalid plan batch", 400);
  }
  if (body.id) add(body.id, { planTier: body.tier === "normal" ? null : body.tier });
  for (const row of body.tiers || []) add(row?.id, { planTier: row?.tier === "normal" ? null : row?.tier });
  for (const row of body.orders || []) add(row?.id, { planOrder: row?.order });
  for (const row of body.sessions || []) add(row?.id, { session: row?.session === "" ? null : row?.session });
  if (!jobs.size || jobs.size > 25) throw new ApiError("Send between 1 and 25 tasks per batch", 400);
  return [...jobs].map(([id, patch]) => ({ id, patch }));
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).end();
  try {
    const jobs = planJobs(req.body || {});
    // Reject malformed values before any write. The Notion client paces requests
    // and limits concurrency while independent pages can succeed or fail.
    for (const job of jobs) job.properties = await taskPatchProperties(job.patch);
    await ensureTaskSchema();
    const results = await Promise.all(jobs.map(async ({ id, patch, properties }) => {
      try {
        await requireTaskPage(id);
        await notion(`/pages/${id}`, { method: "PATCH", body: { properties } });
        return { id, ok: true, patch };
      } catch (error) {
        return { id, ok: false, error: error.message };
      }
    }));
    const ok = results.every(r => r.ok);
    return res.status(ok ? 200 : 207).json({ ok, results });
  } catch (e) { return respondError(res, e); }
}
