const { test, expect } = require("@playwright/test");
const today = "2026-09-11";
const choice = (page, name) => page.getByRole("button", { name, exact: true });
const scored = (month, day, count = 5) =>
  Array.from({ length: count }, (_, i) => ({
    name: "Bản vẽ số " + (i + 1),
    id: [month, day, i].join("-"),
    date: month + "-" + String(day).padStart(2, "0"),
    project: [],
    priority: [],
    done: true,
    taskType: "💼 Works",
    session: "🌅 Sáng",
  }));

async function setup(page, tasks, width) {
  await page.setViewportSize({ width, height: 900 });
  await page.clock.setFixedTime(new Date(today + "T05:00:00Z"));
  await page.route("**/api/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    const data = {
      "/api/tasks": { tasks, mode: "snapshot", syncedAt: today + "T05:00:00Z" },
      "/api/mood": { moods: { [today]: 4 } },
      "/api/verse": { vi: "Bình an." },
      "/api/projects": { projects: [] },
    };
    return route.fulfill({ json: data[path] || {} });
  });
  await page.goto("/");
  await choice(page, "Thống kê").click();
  const stats = page.getByRole("region", { name: "Năng suất" });
  await expect(stats).toBeVisible();
  return stats;
}

const september = (day, n) => scored("2026-09", day, n);

test("daily typical range, highs, lows and exceptional stars follow the focused date and metric", async ({
  page,
}) => {
  const data = [
    ...Array.from({ length: 7 }, (_, i) => scored("2026-08", 24 + i)).flat(),
    ...Array.from({ length: 6 }, (_, i) => september(1 + i)).flat(),
    ...september(7, 4),
    ...september(8, 6),
    ...september(9),
    ...september(11, 8),
  ];
  const stats = await setup(page, data, 360);
  const chart = stats.locator("[data-period]");
  const columns = chart.locator("button");
  await expect(stats.getByText("Bình thường · 35–45 điểm", { exact: true })).toBeVisible();
  await expect(columns.nth(0)).toHaveAttribute("data-level", "below");
  await expect(columns.nth(1)).toHaveAttribute("data-level", "above");
  await expect(columns.nth(2)).toHaveAttribute("data-level", "normal");
  await expect(columns.nth(3)).not.toHaveAttribute("data-level", /.+/);
  await expect(columns.nth(5)).not.toHaveAttribute("data-level", /.+/);
  await expect(chart.locator("[data-starred=true]")).toHaveCount(1);
  await expect(columns.nth(4)).toHaveAttribute("data-starred", "true");
  await columns.nth(1).focus();
  await expect(stats.getByText("Cao hơn bình thường", { exact: true })).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(stats.getByText("Bình thường", { exact: true })).toBeVisible();
  await choice(stats, "Tháng").click();
  await expect(columns.nth(10)).toHaveAttribute("data-level", "above");
  await choice(stats, "Năm").click();
  await expect(columns.nth(8)).toHaveAttribute("data-level", "normal");
  await expect(stats.getByText("Bình thường · 35–45 điểm/ngày", { exact: true })).toBeVisible();
  await choice(stats, "Đã xong").click();
  await expect(chart.locator("[data-level], svg")).toHaveCount(0);
  await choice(stats, "Tâm trạng").click();
  await expect(chart.locator("[data-level], svg")).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
});

test("a sparse desktop history shows progress without inventing a typical range or zeroes", async ({
  page,
}) => {
  const data = [...september(1), ...september(9), { ...september(11)[0], done: false }];
  const stats = await setup(page, data, 1340);
  await expect(stats.getByText(/2\/7 ngày có điểm trong 28 ngày/)).toBeVisible();
  await expect(stats.locator("[data-period] [data-level]")).toHaveCount(0);
  await expect(stats.locator("[data-period] b")).toHaveText(["40"]);
  await expect(stats.getByText("11/09 · Chưa có điểm", { exact: true })).toBeVisible();
  await choice(stats, "Tuần trước").click();
  await expect(stats.getByText(/1\/7 ngày có điểm trong 28 ngày/)).toBeVisible();
});
