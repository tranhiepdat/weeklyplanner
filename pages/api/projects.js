import { createProject, listProjects, renameProject } from "../../lib/projects.js";
import { respondError } from "../../lib/notion.js";

export const config = { maxDuration: 60 };

// Notion replaces the whole options array. Serialize the read/modify/write
// cycle in each worker so simultaneous edits don't overwrite one another.
let writes = Promise.resolve();
function enqueue(operation) {
  const result = writes.then(operation);
  writes = result.catch(() => {});
  return result;
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  try {
    if (req.method === "GET") return res.status(200).json(await listProjects());
    if (req.method === "POST")
      return res.status(200).json(await enqueue(() => createProject(req.body?.name)));
    if (req.method === "PATCH") {
      const rename = () => renameProject(req.body || {});
      return res.status(200).json(await (req.body?.token === undefined ? rename() : enqueue(rename)));
    }
    return res.status(405).end();
  } catch (error) {
    return respondError(res, error);
  }
}
