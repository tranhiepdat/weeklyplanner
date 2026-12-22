import test from "node:test";
import assert from "node:assert/strict";
import { analyzeDay, compareDay, periodStats, shiftPeriod, taskBaseScore } from "../lib/analytics.js";
import moodHandler from "../pages/api/mood.js";

const task = (date, taskType = "💼 Works", done = true, priority = []) =>
  ({ date, taskType, done, priority });

test("Health scores on its own and Parttime keeps legacy Personal points", () => {
  const day = analyzeDay([
    task(null, "🏥 Health"), task(null, "🏥 Health", false), task(null, "🧍 Personal"),
    task(null, "Parttime"), task(null, "Part-time"), task(null, "Family"),
    task(null, "Entertainment"), task(null, "Vacation"), task(null, "Chore"), task(null),
  ]);
  assert.deepEqual(day.cats, { health: 7, parttime: 24, care: 18, chore: 6, work: 8 });
  assert.equal(day.done, 9);
  assert.equal(day.total, 10);
  assert.equal(day.earned, 63);
  assert.equal(taskBaseScore(task(null, "Health", true, ["🟡 Important"])), 12);
  assert.equal(taskBaseScore(task(null, "Health", true, ["🔴 Urgent", "🟡 Important"])), 15);
});

test("compare with the previous 28 full days including rest days, excluding prehistory", () => {
  const tasks = [task("2024-02-01"), task("2024-02-02"), task("2024-02-29", "Health", false),
    task("2024-03-01", "Chore"), task("2024-03-02"), task("2024-02-30"), task(null)];
  assert.deepEqual(compareDay(tasks, "2024-02-01"), { average: null, earned: 8, days: 0 });
  assert.deepEqual(compareDay(tasks, "2024-02-03"), { average: 8, earned: 0, days: 2 });
  assert.deepEqual(compareDay(tasks, "2024-03-01"), { average: 8 / 28, earned: 6, days: 28 });
});

test("week starts on Monday, counts only completed dated tasks up through today", () => {
  const tasks = [task("2024-12-31"), task("2025-01-02", "Health", false),
    task("2025-01-03", "Health"), task("2025-01-05"), task(null)];
  const week = periodStats(tasks, "2025-01-05", "week", "2025-01-03", {
    "2024-12-30": 5, "2025-01-02": 3, "2025-01-05": 2,
  });
  assert.equal(week.start, "2024-12-30");
  assert.equal(week.end, "2025-01-05");
  assert.deepEqual(week.buckets.map(d => d.done), [0, 1, 0, 0, 1, 0, 0]);
  assert.equal(week.days, 4);
  assert.equal(week.total, 3);
  assert.equal(week.earned, 15);
  assert.equal(week.average, 15 / 4);
  assert.equal(week.mood, 4);
  assert.equal(week.buckets[5].mood, null);
});

test("year uses monthly daily means, weighted across tracked days", () => {
  const tasks = [task("2023-12-25"), task("2024-02-29"), task("2024-03-01", "Health")];
  const year = periodStats(tasks, "2024-02-01", "year", "2024-03-02");
  assert.equal(year.buckets.length, 12);
  assert.equal(year.buckets[1].average, 8 / 29);
  assert.equal(year.buckets[2].average, 7 / 2);
  assert.equal(year.buckets[3].average, null);
  assert.equal(year.average, 15 / 62);
  assert.equal(year.cats.health, 7);
  assert.equal(year.done, 2);
  assert.equal(periodStats(tasks, "2024-02-01", "month", "2024-03-02").buckets.length, 29);
  assert.equal(periodStats([], "2025-02-01", "month", "2025-03-02").average, null);
});

test("month/year navigation clamps end-of-month dates", () => {
  assert.equal(shiftPeriod("2024-03-31", "month", -1), "2024-02-29");
  assert.equal(shiftPeriod("2024-02-29", "year", 1), "2025-02-28");
  assert.equal(shiftPeriod("2024-12-31", "week", 1), "2025-01-07");
});

async function moodResponse(req) {
  const res = { setHeader() {}, status(status) { this.code = status; return this; }, json(data) { this.data = data; } };
  await moodHandler(req, res);
  return res;
}
const row = (date, score) => ({ properties: {
  Day: { title: [{ plain_text: date }] }, "Mood Score": { number: score },
} });

test("mood history loads all pages and keeps the newest entry across page boundaries", async t => {
  process.env.NOTION_API_KEY = "fixture";
  const fetcher = t.mock.method(global, "fetch", async (_, options) => {
    const { start_cursor } = JSON.parse(options.body);
    return Response.json(start_cursor === "next" ? {
      results: [row("2025-01-01", 2), row("2024-03-03", 4)],
    } : { results: [row("2025-01-01", 5)], has_more: true, next_cursor: "next" });
  });
  const res = await moodResponse({ method: "GET" });
  assert.equal(fetcher.mock.callCount(), 2);
  assert.deepEqual(res.data.moods, { "2025-01-01": 5, "2024-03-03": 4 });
});

test("invalid moods and failed lookups do not create a duplicate row", async t => {
  process.env.NOTION_API_KEY = "fixture";
  const fetcher = t.mock.method(global, "fetch", async () => Response.json({ message: "Unavailable" }, { status: 503 }));
  const post = (date, score) => moodResponse({ method: "POST", body: { date, score } });
  assert.equal((await post("2024-02-30", 5)).code, 400);
  assert.equal((await post("2024-02-29", 6)).code, 400);
  assert.equal((await post("2024-02-29", 2)).code, 503);
  assert.equal(fetcher.mock.callCount(), 1);
});
