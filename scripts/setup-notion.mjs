import { ensureTaskSchema } from "../lib/tasks.js";

// Only add missing planner properties. Existing task pages stay untouched.
try {
  if (!process.env.NOTION_API_KEY) throw new Error("Set NOTION_API_KEY for the planner integration.");
  await ensureTaskSchema();
  console.log("Task planning properties verified.");
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
