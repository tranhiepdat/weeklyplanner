import { notion, respondError } from "../../lib/notion.js";
import { requireTaskPage, taskFromPage } from "../../lib/tasks.js";
export default async function handler(req, res) {
  if (!["POST", "DELETE", "PATCH"].includes(req.method)) return res.status(405).end();
  try {
    const restore = req.method === "PATCH";
    const existing = await requireTaskPage(req.body?.id, { allowArchived: restore });
    if (restore) {
      // Restore the original page, including its relations and child blocks.
      // A lost response can be retried without touching a live page.
      const page = existing.archived || existing.in_trash
        ? await notion(`/pages/${req.body.id}`, { method: "PATCH", body: { archived: false } })
        : existing;
      return res.status(200).json({ ok: true, task: taskFromPage(page) });
    }
    await notion(`/pages/${req.body.id}`, { method: "PATCH", body: { archived: true } });
    return res.status(200).json({ ok: true });
  } catch (e) { return respondError(res, e); }
}
