const { test, expect } = require("@playwright/test");

test.use({ hasTouch: true, isMobile: true });

const today = "2026-09-11";
const button = (scope, name) => scope.getByRole("button", { name, exact: true });

async function openPlanner(page, width, height) {
  const tasks = Array.from({ length: 24 }, (_, i) => ({
    id: "clip-" + i,
    name: "Chỉnh màu cảnh " + (i + 1),
    date: today,
    session: ["🌅 Sáng", "🏢 Office (11–7h)", "🌙 Tối"][Math.floor(i / 8)],
    taskType: "💼 Works",
    priority: [],
    project: ["TVC"],
    done: i >= 22,
    planOrder: i * 1024,
  }));
  const syncedAt = today + "T04:00:00Z";
  await page.setViewportSize({ width, height });
  await page.clock.setFixedTime(new Date(syncedAt));
  await page.addInitScript(() => localStorage.setItem("dat-volume", "0"));
  await page.route("**/api/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    const send = (json) => route.fulfill({ json });
    if (path === "/api/tasks") return send({ tasks, mode: "snapshot", syncedAt });
    if (path === "/api/mood") return send({ moods: {} });
    if (path === "/api/verse") return send({ vi: "Hãy làm mọi việc vì yêu thương.", en: "Love." });
    if (path === "/api/projects") return send({ projects: ["TVC"] });
    throw new Error("Unexpected request to " + path);
  });
  await page.goto("/");
  await expect(page.locator(".agenda [data-row]")).toHaveCount(tasks.length);
  await page.evaluate(() => document.fonts.ready);
}

async function checkDock(page) {
  const nav = page.getByRole("navigation", { name: "Điều hướng" });
  await expect(nav).toHaveCSS("position", "fixed");
  await expect(nav.getByRole("button")).toHaveText([
    "Kế hoạch",
    "Thống kê",
    "Lời Chúa",
    "Giao diện",
    "Hỏi AI",
  ]);
  await expect(page.locator("button.ask")).toHaveCount(1);
  await expect(page.locator("button.palette")).toHaveCount(1);
  await expect(nav.locator(".palette-sticker")).toBeVisible();
  await expect(nav.locator(".assistant-sticker img")).toBeVisible();
  await expect(nav.getByText("Hỏi AI", { exact: true })).toBeVisible();
  await expect(nav.getByText("Giao diện", { exact: true })).toBeVisible();

  // A locator can auto-scroll before tapping. Check the actual hit targets at
  // the current scroll position first, including the icon and text areas.
  for (const label of ["Đổi giao diện", "Hỏi AI"]) {
    const target = button(nav, label);
    await expect(target).toBeInViewport({ ratio: 1 });
    const tappable = await target.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const samples = [0.22, 0.5, 0.78];
      return (
        r.width >= 44 &&
        r.height >= 44 &&
        samples.every((x) =>
          samples.every((y) => el.contains(document.elementFromPoint(r.x + x * r.width, r.y + y * r.height))),
        )
      );
    });
    expect(tappable, label).toBe(true);
  }
}

for (const [width, height] of [
  [320, 640],
  [390, 844],
]) {
  test(`the mobile dock opens AI and Star Cosmic over a scrolled task list at ${width}px`, async ({
    page,
  }) => {
    await openPlanner(page, width, height);
    const nav = page.locator(".top nav");
    await checkDock(page);
    const row = page.locator('[data-row="clip-17"]');
    await row.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await expect(row).toBeInViewport();
    await expect(page.locator("button.brand")).not.toBeInViewport();
    await checkDock(page);

    await button(nav, "Hỏi AI").tap();
    const chat = page.getByRole("dialog", { name: "Trợ lý AI" });
    await expect(chat.getByRole("textbox", { name: "Nhắn trợ lý" })).toBeVisible();
    await button(chat, "Đóng").tap();
    await expect(chat).toHaveCount(0);
    await expect(page.locator("button.brand")).not.toBeInViewport();

    await button(nav, "Đổi giao diện").tap();
    const themes = page.getByRole("dialog", { name: "Chọn giao diện" });
    await button(themes, "Star Cosmic").tap();
    await expect(themes).toHaveCount(0);
    await expect(page.locator("html")).toHaveAttribute("data-skin", "cosmic");
    await expect(nav.locator(".assistant-sticker img")).toHaveAttribute("src", "/buddies/cosmic.svg");
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await checkDock(page);
    await button(nav, "Hỏi AI").tap();
    await expect(chat).toBeVisible();
  });
}

test("resizing moves the two controls to the desktop toolbar and back without duplicates", async ({
  page,
}) => {
  await openPlanner(page, 390, 844);
  await checkDock(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  const tools = page.locator(".top .tools");
  await expect(page.locator(".top nav button")).toHaveCount(3);
  await expect(page.locator(".dock-tool")).toHaveCount(0);
  for (const label of ["Hỏi AI", "Đổi giao diện"]) {
    await expect(button(page, label)).toHaveCount(1);
    await expect(button(tools, label)).toBeInViewport();
  }
  await button(tools, "Đổi giao diện").tap();
  await button(page.getByRole("dialog"), "Star Cosmic").tap();
  await expect(button(tools, "Đổi giao diện")).toHaveText("Star Cosmic");
  await page.setViewportSize({ width: 390, height: 844 });
  await checkDock(page);
  await expect(page.locator("html")).toHaveAttribute("data-skin", "cosmic");
});
