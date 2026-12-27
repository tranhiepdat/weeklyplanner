import test from "node:test";
import assert from "node:assert/strict";
import { analyzeDay, compareDay, periodStats, shiftPeriod, taskBaseScore } from "../lib/analytics.js";
import moodHandler from "../pages/api/mood.js";

const task = (date, taskType = "💼 Works", done = true, priority = []) => ({
  date,
  taskType,
  done,
  priority,
});

test("Health scores on its own and Part-time keeps legacy Personal points", () => {
  const day = analyzeDay([
    task(null, "🏥 Health"),
    task(null, "🏥 Health", false),
    task(null, "🧍 Personal"),
    task(null, "Parttime"),
    task(null, "Part-time"),
    task(null, "Family"),
    task(null, "Entertainment"),
    task(null, "Vacation"),
    task(null, "Chore"),
    task(null),
  ]);
  assert.deepEqual(day.cats, { health: 7, parttime: 24, freelance: 0, care: 18, chore: 6, work: 8 });
  assert.equal(day.done, 9);
  assert.equal(day.total, 10);
  assert.equal(day.earned, 63);
});

test("FREELANCE has a separate total and the same base and bonuses as work", () => {
  const date = "2026-04-08";
  const tasks = [
    task(date, "🎨 FREELANCE"),
    task(date, "Freelance", true, ["🟡 Important"]),
    task(date, "free-lance", true, ["🔴 Urgent"]),
    task(date, "FREELANCE", false),
    task(date, "Part-time"),
    task(date, "💼 Works"),
  ];
  for (const period of ["week", "month", "year"]) {
    const stats = periodStats(tasks, date, period, date);
    assert.equal(stats.cats.freelance, 8 + 16 + 13);
    assert.equal(stats.cats.work, 8);
    assert.equal(stats.cats.parttime, 8);
    assert.equal(stats.cats.care, 0);
    assert.equal(stats.earned, 53);
  }
});

test("Important earns 8, Urgent earns 5 and bonuses never stack", () => {
  const important = "🟡 Important",
    urgent = "🔴 Urgent";
  const score = (...priority) => taskBaseScore(task(null, "Health", true, priority));
  assert.equal(score(important), 15);
  assert.equal(score(urgent), 12);
  assert.equal(score(urgent, important), 15);
  assert.equal(score(important, urgent), 15);
  assert.equal(taskBaseScore({ ...task(null, "Health"), planTier: "must" }), 7);
});

test("priority bonuses agree across the daily comparison and period totals", () => {
  const today = "2026-04-08";
  const tasks = [
    task("2026-04-07", "Personal", true, ["🔴 Urgent"]),
    task(today, "Part-time", true, ["🟡 Important"]),
    task(today, "Health", false, ["🟡 Important"]),
  ];
  assert.deepEqual(compareDay(tasks, today), { average: 13, earned: 16, days: 1 });
  for (const range of ["week", "month", "year"]) {
    const stats = periodStats(tasks, today, range, today);
    assert.equal(stats.earned, 29);
    assert.equal(stats.cats.parttime, 29);
    assert.equal(stats.average, 14.5);
  }
});

test("compare with the previous 28 full days including rest days, excluding prehistory", () => {
  const tasks = [
    task("2024-02-01"),
    task("2024-02-02"),
    task("2024-02-29", "Health", false),
    task("2024-03-01", "Chore"),
    task("2024-03-02"),
    task("2024-02-30"),
    task(null),
  ];
  assert.deepEqual(compareDay(tasks, "2024-02-01"), { average: null, earned: 8, days: 0 });
  assert.deepEqual(compareDay(tasks, "2024-02-03"), { average: 8, earned: 0, days: 2 });
  assert.deepEqual(compareDay(tasks, "2024-03-01"), { average: 8 / 28, earned: 6, days: 28 });
});

test("week starts on Monday, counts only completed dated tasks up through today", () => {
  const tasks = [
    task("2024-12-31"),
    task("2025-01-02", "Health", false),
    task("2025-01-03", "Health"),
    task("2025-01-05"),
    task(null),
  ];
  const week = periodStats(tasks, "2025-01-05", "week", "2025-01-03", {
    "2024-12-30": 5,
    "2025-01-02": 3,
    "2025-01-05": 2,
  });
  assert.equal(week.start, "2024-12-30");
  assert.equal(week.end, "2025-01-05");
  assert.deepEqual(
    week.buckets.map((d) => d.done),
    [0, 1, 0, 0, 1, 0, 0],
  );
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

const points = (date, amount) =>
  Array.from({ length: Math.floor(amount / 5) }, (_, i) => task(date, i < amount % 5 ? "Chore" : "Vacation"));

test("the first tracked day's fallback is independent of the week or month being viewed", () => {
  const day = "2026-09-07",
    next = "2026-09-08";
  for (const range of ["week", "month"]) {
    for (const [first, second, starred] of [
      [60, 20, true], // exactly 150% of 40 and exactly 20 points higher
      [30, 10, false], // 150% of 20, only 10 points higher
      [70, 30, false], // 20 points higher, only 140% of 50
      [65, 15, true],
      [0, 0, false],
    ]) {
      const tasks = [...points(day, first), ...points(next, second)];
      const { buckets } = periodStats(tasks, day, range, next);
      assert.equal(buckets.find((b) => b.date === day).starred, starred);
      assert.equal(buckets.find((b) => b.date === next).starred, false);
      assert.equal(buckets.at(-1).starred, false);
    }
  }
});

test("Monday stars use prior days across calendar boundaries, with no self-inflation", () => {
  // A Monday that is also the first of a month and year.
  const today = "2024-01-01";
  for (const [score, previous, starred] of [
    [308, 250, true],
    [308, 280, true],
    [308, 288, true],
    [308, 289, false],
    [308, 305, false],
    [308, 307, false],
    [300, 280, true],
    [299, 279, false],
    [220, 170, true],
    [219, 170, false],
    [60, 40, true],
    [59, 40, false],
    [30, 20, false],
  ]) {
    const tasks = [...points("2023-12-31", previous), ...points(today, score)];
    for (const range of ["week", "month", "year"]) {
      const stats = periodStats(tasks, today, range, today);
      assert.equal(stats.comparison.average, previous);
      assert.equal(stats.average, score);
      assert.equal(stats.todayAward, starred ? score : null, range + ": " + score + " vs " + previous);
      // A monthly average equal to its yearly average gets no separate monthly star.
      assert.equal(stats.buckets[0].starred, range !== "year" && starred);
    }
  }
});

test("a lone 308 never earns a star without another tracked date", () => {
  const today = "2026-09-11";
  const tasks = [...points(today, 308), ...points("2026-09-12", 100), ...points(null, 100)];
  for (const range of ["week", "month", "year"]) {
    const stats = periodStats(tasks, today, range, today);
    assert.equal(stats.todayAward, null);
    assert.equal(stats.comparison.average, null);
    assert.ok(stats.buckets.every((b) => !b.starred));
  }
});

test("daily stars keep the same rolling baseline when browsing history", () => {
  const tasks = [...points("2026-09-30", 280), ...points("2026-10-01", 308), ...points("2026-10-02", 450)];
  for (const range of ["week", "month"]) {
    const stats = periodStats(tasks, "2026-10-01", range, "2026-10-02");
    assert.equal(stats.buckets.find((b) => b.date === "2026-10-01").starred, true);
    assert.equal(stats.todayAward, 450);
  }
  assert.equal(periodStats(tasks, "2026-09-30", "month", "2026-10-02").todayAward, null);
});

test("annual stars compare monthly and annual daily means, never the monthly point total", () => {
  const today = "2026-02-01";
  const year = (amount) =>
    periodStats([...points("2026-01-30", amount), ...points("2026-01-31", amount)], today, "year", today);
  assert.equal(year(60).buckets[0].starred, true);
  // 70 total points over 2 days is 35/day, only 11.67 above the annual mean.
  assert.equal(year(35).buckets[0].starred, false);
  assert.equal(year(60).buckets[1].starred, false);
});

test("month/year navigation clamps end-of-month dates", () => {
  assert.equal(shiftPeriod("2024-03-31", "month", -1), "2024-02-29");
  assert.equal(shiftPeriod("2024-02-29", "year", 1), "2025-02-28");
  assert.equal(shiftPeriod("2024-12-31", "week", 1), "2025-01-07");
});

async function moodResponse(req) {
  const res = {
    setHeader() {},
    status(status) {
      this.code = status;
      return this;
    },
    json(data) {
      this.data = data;
    },
  };
  await moodHandler(req, res);
  return res;
}
const row = (date, score) => ({
  properties: {
    Day: { title: [{ plain_text: date }] },
    "Mood Score": { number: score },
  },
});

test("mood history loads all pages and keeps the newest entry across page boundaries", async (t) => {
  process.env.NOTION_API_KEY = "fixture";
  const fetcher = t.mock.method(global, "fetch", async (_, options) => {
    const { start_cursor } = JSON.parse(options.body);
    return Response.json(
      start_cursor === "next"
        ? {
            results: [row("2025-01-01", 2), row("2024-03-03", 4)],
          }
        : { results: [row("2025-01-01", 5)], has_more: true, next_cursor: "next" },
    );
  });
  const res = await moodResponse({ method: "GET" });
  assert.equal(fetcher.mock.callCount(), 2);
  assert.deepEqual(res.data.moods, { "2025-01-01": 5, "2024-03-03": 4 });
});

test("invalid moods and failed lookups do not create a duplicate row", async (t) => {
  process.env.NOTION_API_KEY = "fixture";
  const fetcher = t.mock.method(global, "fetch", async () =>
    Response.json({ message: "Unavailable" }, { status: 503 }),
  );
  const post = (date, score) => moodResponse({ method: "POST", body: { date, score } });
  assert.equal((await post("2024-02-30", 5)).code, 400);
  assert.equal((await post("2024-02-29", 6)).code, 400);
  assert.equal((await post("2024-02-29", 2)).code, 503);
  assert.equal(fetcher.mock.callCount(), 1);
});

const repeated = (month, firstDay, count, score) =>
  Array.from({ length: count }, (_, i) =>
    points(month + "-" + String(firstDay + i).padStart(2, "0"), score),
  ).flat();

test("the personal range needs seven scored days in the previous 28, never today's own score", () => {
  const today = "2026-03-01";
  const sample = [
    ...points("2026-01-31", 500), // just outside the window
    ...repeated("2026-02", 19, 6, 40),
    task("2026-02-28", "Health", false),
    ...points(today, 65),
    ...points("2026-03-02", 700),
  ];
  for (const period of ["week", "month"]) {
    const bucket = (tasks) => periodStats(tasks, today, period, today).buckets.find((b) => b.date === today);
    assert.deepEqual(bucket(sample).reference, { days: 6, average: 40, range: null });
    assert.equal(bucket(sample).level, null);
    const ready = bucket([...sample, ...points("2026-02-01", 40)]);
    assert.deepEqual(ready.reference, { days: 7, average: 40, range: { low: 35, high: 45 } });
    assert.equal(ready.level, "above");
    assert.equal(ready.starred, true);
    assert.equal(periodStats(sample, today, "month", today).buckets[1].reference, null);
  }
});

test("the normal band includes both edges, and a high day must still be exceptional to earn a star", () => {
  const today = "2026-04-09";
  const history = repeated("2026-04", 1, 8, 40);
  for (const [score, level, star] of [
    [0, null, false],
    [34, "below", false],
    [35, "normal", false],
    [40, "normal", false],
    [45, "normal", false],
    [46, "above", false],
    [60, "above", true],
  ]) {
    const stats = periodStats([...history, ...points(today, score)], today, "month", today);
    const bucket = stats.buckets[8];
    assert.equal(bucket.level, level);
    assert.equal(bucket.starred, star);
    assert.equal(stats.todayAward, star ? score : null);
    assert.equal(bucket.score, score || null);
  }
});

test("the band reflects actual variation and normal days never get exceptional stars", () => {
  const today = "2026-05-09";
  const tasks = [...repeated("2026-05", 1, 4, 10), ...repeated("2026-05", 5, 4, 70), ...points(today, 65)];
  const stats = periodStats(tasks, today, "month", today);
  assert.deepEqual(stats.buckets[8].reference.range, { low: 10, high: 70 });
  assert.equal(stats.buckets[8].level, "normal");
  assert.equal(stats.buckets[8].starred, false);
  assert.equal(stats.todayAward, null);
});

test("gaps and incomplete tasks do not create fake lows or a zero baseline for stars", () => {
  const today = "2026-09-11";
  const tasks = [...points("2026-08-01", 300), task("2026-09-09", "Works", false), ...points(today, 100)];
  const stats = periodStats(tasks, today, "week", today);
  assert.equal(stats.buckets[2].score, null);
  assert.equal(stats.buckets[2].level, null);
  assert.equal(stats.buckets[4].reference.average, null);
  assert.equal(stats.todayAward, null);
});

test("a month compares active-day means with the four weeks before its start and needs enough days", () => {
  const history = repeated("2025-12", 21, 7, 40);
  const jan = (n) =>
    periodStats([...history, ...repeated("2026-01", 1, n, 48)], "2026-01-15", "year", "2026-01-15")
      .buckets[0];
  assert.equal(jan(6).level, null);
  assert.equal(jan(6).starred, false);
  assert.equal(jan(7).score, 48);
  assert.equal(jan(7).average, (48 * 7) / 15);
  assert.equal(jan(7).level, "above");
  assert.deepEqual(jan(7).reference.range, { low: 35, high: 45 });
  assert.equal(jan(7).starred, false);
});
