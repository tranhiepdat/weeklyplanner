const { test, expect } = require("@playwright/test");

const day = "2026-09-11";
const name = (page, label) => page.getByRole("button", { name: label, exact: true });
const row = (page, id) => page.locator('[data-row="' + id + '"]');
const active = (page) => page.locator(".agenda [data-group] .task-title");
const initial = () =>
  ["Chuẩn bị bản vẽ", "Chốt TVC", "Xem lại video", "Tưới cây", "Đi bộ"].map((name, i) => ({
    id: String(i),
    name,
    taskType: ["💼 Works", "💻 Parttime", "🧹 Chore", "👨‍👩‍👧 Family", "🏥 Health"][i],
    priority: i === 1 ? ["🔴 Urgent", "🟡 Important"] : [],
    project: [],
    planTier: i === 2 ? "must" : null,
    planOrder: i * 1024,
    date: day,
    session: i === 3 ? "🌙 Tối" : "🌅 Sáng",
    done: i === 4,
  }));
async function setup(page, tasks = initial(), moods = {}) {
  const writes = [],
    updates = [];
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.clock.setFixedTime(new Date(day + "T05:00:00Z"));
  await page.addInitScript(() => localStorage.setItem("dat-volume", "0"));
  await page.route("**/api/**", async (route) => {
    const req = route.request(),
      path = new URL(req.url()).pathname;
    const send = (json) => route.fulfill({ json });
    if (path === "/api/tasks") return send({ tasks, mode: "snapshot", syncedAt: day + "T05:00:00Z" });
    if (path === "/api/verse") return send({ en: "Love", vi: "Hãy làm mọi việc vì yêu thương." });
    if (path === "/api/mood") return send({ moods });
    if (path === "/api/projects") return send({ projects: [] });
    if (path === "/api/update") {
      const body = req.postDataJSON();
      updates.push(body);
      const task = tasks.find((t) => t.id === body.id);
      Object.assign(task, body);
      return send({ ok: true, task });
    }
    if (path === "/api/create") {
      const task = { ...req.postDataJSON(), id: "created", done: false };
      tasks.push(task);
      return send({ id: task.id, task });
    }
    if (path === "/api/plan") {
      const body = req.postDataJSON();
      writes.push(body);
      for (const { id, order } of body.orders) tasks.find((t) => t.id === id).planOrder = order;
      for (const { id, session } of body.sessions) tasks.find((t) => t.id === id).session = session;
      return send({
        ok: true,
        results: [...new Set([...body.orders, ...body.sessions].map((t) => t.id))].map((id) => ({
          id,
          ok: true,
        })),
      });
    }
    errors.push(path);
    return send({});
  });
  await page.goto("/");
  await expect(page.locator(".agenda .board")).toBeVisible();
  await expect(active(page)).toHaveCount(tasks.filter((t) => t.date === day && !t.done).length);
  return { writes, updates, errors };
}

test("ten original themes load on a narrow phone and keep the list in the first viewport", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.setViewportSize({ width: 360, height: 740 });
  const { errors } = await setup(page);
  for (const label of [
    "Cutie",
    "Azure",
    "Signal",
    "Ocean Glass",
    "Vinyl Club",
    "Hội An",
    "Alpine Express",
    "Nature",
    "Sacred",
    "Cozy",
  ]) {
    await name(page, "Đổi giao diện").click();
    await name(page, label).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect
      .poll(() => page.locator(".scenery img").evaluate((img) => img.naturalWidth))
      .toBeGreaterThan(0);
    await expect(page.locator(".scenery img")).toHaveAttribute("src", /^\/scenes\/\w+\.svg\?motion=1#live$/);
    const skin = await page.locator("html").getAttribute("data-skin");
    await expect(page.locator(".horizon")).toHaveCSS(
      "background-image",
      new RegExp("/skies/" + skin + "[.]svg"),
    );
    await expect(row(page, "0").locator(".task-orbit")).toHaveCount(0);
    await expect(row(page, "1").locator(".task-orbit")).toHaveCount(1);
    await expect(row(page, "2").locator(".task-orbit")).toHaveCount(1);
    await expect(page.locator(".completed .task-orbit")).toHaveCount(0);
    await expect(row(page, "2").locator(".thread .stroke")).toHaveCSS("animation-name", "paint-stroke");
    if (skin === "cosmic") {
      const courier = (id) =>
        row(page, id)
          .locator(".task-orbit")
          .evaluate((edge) => getComputedStyle(edge, "::after").backgroundImage);
      await expect.poll(() => courier("1")).toContain("/orbits/star.svg");
      await expect.poll(() => courier("2")).toContain("/orbits/cosmic.svg");
    }
    if (["Ocean Glass", "Vinyl Club", "Hội An"].includes(label)) {
      const frame = await page
        .locator(".banner")
        .evaluate((el) => [
          getComputedStyle(el).backgroundColor,
          getComputedStyle(el.querySelector(".quote")).color,
        ]);
      // Text stays on a solid color, separate from the vector illustration.
      expect(frame[0]).toMatch(/rgb\((6, 53, 84|51, 28, 51|19, 36, 62)\)/);
      expect(frame[1]).toBe("rgb(255, 255, 255)");
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
    await expect(active(page).first()).toBeInViewport();
    expect(
      await page
        .locator(".quote")
        .evaluate((el) => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight),
    ).toBe(true);
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".twinkles,.air,.column-art")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("six new themes keep flat tasks and moving priority icons on phones and desktop", async ({ page }) => {
  test.setTimeout(120000);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.setViewportSize({ width: 360, height: 780 });
  const tasks = initial();
  // Keep the priority icon inside the viewport where its animation is enabled.
  tasks[1].planTier = "must";
  tasks[2].planTier = null;
  const { errors } = await setup(page, tasks);
  const priority = row(page, "1");
  for (const [skin, label] of [
    ["radish", "Apple Picnic"],
    ["apple", "Apple Web"],
    ["meadow", "Meadow"],
    ["ribbon", "Ribbon"],
    ["radar", "Orbit FM"],
    ["flight", "Skyline"],
  ]) {
    await name(page, "Đổi giao diện").click();
    await name(page, label).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.locator("html[data-collection]")).toHaveAttribute("data-skin", skin);
    await expect(page.locator(".scenery img")).toHaveAttribute("src", `/scenes/${skin}.svg?motion=1#live`);
    await page.locator(".scenery img").evaluate((img) => img.decode());
    for (const width of [360, 1230]) {
      await test.step(`${label} at ${width}px`, async () => {
        await page.setViewportSize({ width, height: 780 });
        await expect(page.locator(".board-wide")).toHaveCount(width === 1230 ? 1 : 0);
        await page.evaluate(() => document.fonts.ready);
        await expect(active(page).first()).toBeInViewport();
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
        await expect(priority.locator(".urgent")).toBeVisible();
        await expect(priority.locator(".important")).toBeVisible();
        await expect(priority.locator(".thread")).toHaveCount(skin === "radar" ? 1 : 0);
        const framed = await page.locator(".agenda .task").evaluateAll((cards) =>
          cards
            .filter((card) => {
              const style = getComputedStyle(card);
              return (
                style.borderWidth !== "0px" || style.boxShadow !== "none" || style.outlineStyle !== "none"
              );
            })
            .map((card) => card.dataset.row),
        );
        expect(framed).toEqual([]);
        await expect
          .poll(() =>
            priority.locator(".task-orbit").evaluate((icon) => {
              const style = getComputedStyle(icon, "::after");
              return [style.animationName, style.backgroundImage];
            }),
          )
          .toEqual(["deliver", expect.stringContaining(`/orbits/${skin}.svg`)]);
      });
    }
  }
  expect(errors).toEqual([]);
});

test("daily, monthly and yearly charts count only done tasks and highlight stronger days", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const data = initial();
  data.push({ ...data[0], date: "2026-09-07", id: "5", done: true });
  const { errors } = await setup(page, data);
  await name(page, "Thống kê").click();
  const chart = page.locator("[data-period]");
  await expect(chart.locator("button")).toHaveCount(7);
  await expect(chart.locator("[data-high=true]")).toHaveCount(2);
  await expect(chart.locator("svg")).toHaveCount(0);
  await name(page, "Đã xong").click();
  await expect(chart.locator("b")).toHaveText(["1", "1"]);
  await name(page, "Điểm").click();
  await name(page, "Tháng").click();
  await expect(chart.locator("button")).toHaveCount(30);
  await name(page, "Năm").click();
  await expect(chart.locator("button")).toHaveCount(12);
  await chart.locator("button").nth(8).click();
  await expect(chart).toHaveAttribute("data-period", "month");
  await chart.locator("button").nth(10).click();
  await name(page, "Kế hoạch").click();
  await expect(active(page)).toHaveCount(4);
  expect(errors).toEqual([]);
});

test("only standout scores receive stars, ordinary above-average days keep their color", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const template = initial()[0];
  // Five days at 60, 48, 32, 32, 28 points, for a 40-point average.
  const data = ["Health", "Works", "Works", "Works", "Chore"].flatMap((taskType, i) =>
    Array.from({ length: [4, 3, 2, 2, 2][i] }, (_, j) => ({
      ...template,
      taskType,
      id: i + "-" + j,
      date: "2026-09-" + String(7 + i).padStart(2, "0"),
      priority: ["🟡 Important"],
      done: true,
    })),
  );
  const { errors } = await setup(page, data);
  await name(page, "Thống kê").click();
  const chart = page.locator("[data-period]");
  for (const period of ["Tuần", "Tháng"]) {
    await name(page, period).click();
    await expect(chart.locator("[data-high=true]")).toHaveCount(2);
    await expect(chart.locator("svg")).toHaveCount(1);
    await expect(chart.getByRole("button", { name: /60 điểm, đạt sao/ }).locator("svg")).toBeVisible();
    await expect(chart.getByRole("button", { name: /48 điểm, trên trung bình/ })).toHaveAttribute(
      "data-high",
      "true",
    );
  }
  await name(page, "Năm").click();
  await expect(chart.locator("svg")).toHaveCount(0);
  await name(page, "Tuần").click();
  await name(page, "Đã xong").click();
  await expect(chart.locator("svg")).toHaveCount(0);
  await page.getByText("Cách tính điểm", { exact: true }).click();
  await expect(page.getByText(/150%.*20 điểm/)).toBeVisible();
  expect(errors).toEqual([]);
});

test("today’s 308-point award stays visible across week, month and year against a 280-point baseline", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const template = initial()[0];
  const tasks = Array.from({ length: 74 }, (_, i) => ({
    ...template,
    id: String(i),
    date: i < 35 ? "2026-09-10" : day,
    taskType: i < 72 ? "Works" : "Chore",
    done: true,
  }));
  const { errors } = await setup(page, tasks);
  await name(page, "Thống kê").click();
  for (const period of ["Tuần", "Tháng", "Năm"]) {
    await name(page, period).click();
    const indicator = page.getByText("Hôm nay · 308 điểm", { exact: true });
    await expect(indicator.locator("svg")).toBeVisible();
    await expect(page.locator("[data-period] [data-starred=true]")).toHaveCount(period === "Năm" ? 0 : 1);
  }
  expect(errors).toEqual([]);
});

test("pointer reordering, cancel, cross-session drop and category retention", async ({ page }) => {
  await page.setViewportSize({ width: 1300, height: 1050 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const { writes, updates, errors } = await setup(page);
  await expect(active(page)).toHaveText(["Xem lại video", "Chốt TVC", "Chuẩn bị bản vẽ", "Tưới cây"]);
  await expect(row(page, 1).locator(".urgent")).toBeVisible();
  await expect(row(page, 1).locator(".important")).toBeVisible();
  await expect(row(page, 4).locator(".type-tag")).toHaveText("Sức khỏe");
  await page.getByLabel("Sắp xếp", { exact: true }).selectOption("session");
  const point = async (id) => {
    const r = await row(page, id).locator(".grip").boundingBox();
    return [r.x + 12, r.y + r.height / 2];
  };
  const [x, y] = await point(0);
  const [x2, y2] = await point(1);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x2, y2 + 12, { steps: 4 });
  await expect(page.locator(".flying")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect(page.locator(".flying")).toHaveCount(0);
  expect(writes).toHaveLength(0);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x2, y2 + 12, { steps: 3 });
  await page.mouse.up();
  await expect(active(page).first()).toHaveText("Chốt TVC");
  await expect.poll(() => writes.length).toBe(1);
  expect(writes[0].orders).toHaveLength(1);
  await page.mouse.move(...(await point(0)));
  await page.mouse.down();
  await page.mouse.move(...(await point(3)), { steps: 4 });
  await page.mouse.up();
  await expect.poll(() => writes[1]?.sessions).toEqual([{ id: "0", session: "🌙 Tối" }]);
  expect(updates).toEqual([]);
  expect(errors).toEqual([]);
});

test.describe("touch gestures", () => {
  test.use({ hasTouch: true, isMobile: true });
  test("touch drag keeps a single evening list anchored when empty sessions appear", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const { writes } = await setup(
      page,
      initial().map((t) => ({ ...t, session: "🌙 Tối" })),
    );
    await page.getByLabel("Sắp xếp", { exact: true }).selectOption("session");
    const session = await page.context().newCDPSession(page);
    const touch = async (type, x, y) =>
      session.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
    // Switching to manual order moves the first card from last to first.
    // Use the final coordinates, including on fast CI runners.
    const handle = row(page, 0).locator(".grip");
    await page.evaluate(() => document.fonts.ready);
    await row(page, 0).evaluate(async (el) => {
      await Promise.allSettled(el.getAnimations().map((a) => a.finished));
    });
    await handle.click({ trial: true });
    const r = await handle.boundingBox();
    await touch("touchStart", r.x + 10, r.y + 20);
    await touch("touchMove", r.x + 10, r.y + 45);
    await expect(page.locator(".flying")).toBeVisible();
    await touch("touchEnd");
    await expect(page.locator(".flying")).toHaveCount(0);
    expect(writes).toHaveLength(0);
    // Urgency stickers and wrapped titles change card heights. Cross the
    // actual midpoint of the next card to move below it.
    const target = await row(page, 1).boundingBox();
    await touch("touchStart", r.x + 10, r.y + 20);
    await touch("touchMove", r.x + 10, target.y + target.height * 0.72);
    await touch("touchEnd");
    await expect(active(page).first()).toHaveText("Chốt TVC");
    await expect.poll(() => writes[0]?.sessions).toEqual([]);
  });
});

test("desktop keeps four columns on an empty day and adds a task in the chosen session", async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 1100 });
  const tasks = [];
  const { errors } = await setup(page, tasks);
  const columns = page.locator(".board-wide > .board-column");
  await expect(columns).toHaveCount(4);
  await expect(columns.locator(".column-empty")).toHaveCount(4);
  await expect(columns.locator(".done-summary")).toHaveCount(0);
  const boxes = await columns.evaluateAll((cols) =>
    cols.map((col) => {
      const { left, top, right } = col.getBoundingClientRect();
      return { left, top, right, key: col.dataset.group || "done" };
    }),
  );
  expect(boxes.map((box) => box.key)).toEqual(["0", "1", "2", "done"]);
  for (let i = 1; i < boxes.length; i++) {
    expect(boxes[i].left).toBeGreaterThanOrEqual(boxes[i - 1].right - 1);
    expect(Math.abs(boxes[i].top - boxes[0].top)).toBeLessThan(2);
  }
  await columns.nth(1).locator("button.column-empty").click();
  const editor = page.getByRole("dialog");
  await expect(name(editor, "🏢 Office (11–7h)")).toHaveAttribute("aria-pressed", "true");
  await editor.getByRole("textbox", { name: "Tên công việc" }).fill("Chỉnh màu");
  await name(editor, "Thêm việc").click();
  await expect(columns.nth(1).locator(".task-title")).toHaveText("Chỉnh màu");
  await expect(columns.locator(".done-count")).toHaveText("0/1");
  await expect(columns.locator(".done-percent")).toHaveText("0%");
  expect(tasks[0].session).toBe("🏢 Office (11–7h)");
  await page.setViewportSize({ width: 1099, height: 1100 });
  await expect(page.locator(".board-wide")).toHaveCount(0);
  await expect(page.locator(".agenda [data-group]")).toHaveCount(1);
  expect(errors).toEqual([]);
});

async function dragTo(page, id, target, xFraction = 0.5) {
  const grip = row(page, id).locator(".grip");
  await grip.click({ trial: true });
  const from = await grip.boundingBox();
  const to = await target.boundingBox();
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width * xFraction, to.y + to.height / 2, { steps: 6 });
}

test("desktop drops into empty Office and completes only inside the completed column", async ({ page }) => {
  await page.setViewportSize({ width: 1480, height: 1350 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const { writes, updates, errors } = await setup(page);
  await page.evaluate(() => document.fonts.ready);
  const office = page.locator('.board-wide [data-group="1"]');
  const done = page.locator(".board-wide [data-completed]");
  await expect(row(page, 1)).toHaveAttribute("data-urgent", "true");
  await expect(row(page, 1)).toHaveAttribute("data-important", "true");
  await dragTo(page, 1, office.locator(".column-empty"));
  await expect(office).toHaveClass(/drop-target/);
  await page.mouse.up();
  await expect(office.locator('[data-row="1"]')).toBeVisible();
  await expect.poll(() => writes[0]?.sessions).toEqual([{ id: "1", session: "🏢 Office (11–7h)" }]);

  const afternoon = done.locator('[data-done-session="1"]');
  await expect(afternoon.locator(".done-count")).toHaveText("0/1");
  await expect(done.locator('[data-done-session="0"] .done-percent')).toHaveText("33%");

  // Dropping on the column header is a cancellation, not a completion.
  await dragTo(page, 1, done.locator(".session-title"));
  await page.mouse.up();
  await expect(office.locator('[data-row="1"]')).toBeVisible();
  expect(updates).toEqual([]);
  await dragTo(page, 1, row(page, 4));
  await expect(done).toHaveClass(/drop-target/);
  await page.mouse.up();
  await expect(afternoon.locator('[data-row="1"] .type-tag')).toHaveText("Part-time");
  await expect(afternoon.locator(".done-percent")).toHaveText("100%");
  await expect.poll(() => updates).toEqual([{ id: "1", done: true }]);
  await name(page, "Hoàn tác").click();
  await expect(office.locator('[data-row="1"]')).toBeVisible();
  await expect.poll(() => updates[1]).toEqual({ id: "1", done: false });
  await expect(afternoon.locator(".done-percent")).toHaveText("0%");
  expect(writes).toHaveLength(1);
  expect(errors).toEqual([]);
});

test("unscheduled strip reorders across cells without shifting the source during a drag", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1500 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const tasks = initial().map((t) => ({ ...t, session: null }));
  tasks.push({ ...tasks[0], date: null, id: "undated", name: "Ý tưởng" });
  const { writes, errors } = await setup(page, tasks);
  await page.getByLabel("Sắp xếp", { exact: true }).selectOption("session");
  const strip = page.locator('.board-strip[data-group="-1"]');
  await expect(strip.locator(".task")).toHaveCount(4);
  await expect(page.locator(".board-strip.undated .task-title")).toHaveText("Ý tưởng");
  await page.evaluate(() => document.fonts.ready);
  const before = await row(page, 0).boundingBox();
  await dragTo(page, 0, row(page, 2), 0.8);
  await expect(row(page, 3)).toHaveClass(/insert/);
  const during = await row(page, 0).boundingBox();
  expect(Math.abs(during.y - before.y)).toBeLessThan(2);
  await page.mouse.up();
  await expect(strip.locator(".task-title")).toHaveText([
    "Chốt TVC",
    "Xem lại video",
    "Chuẩn bị bản vẽ",
    "Tưới cây",
  ]);
  await expect.poll(() => writes[0]?.sessions).toEqual([]);
  expect(writes[0].orders).toEqual([{ id: "0", order: 2560 }]);
  expect(errors).toEqual([]);
});

test("completed tasks and progress stay grouped by session on desktop and mobile", async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 1150 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const tasks = initial();
  tasks.push(
    { ...tasks[4], id: "office", name: "Duyệt video", session: "🏢 Office (11–7h)" },
    { ...tasks[4], id: "other", name: "Gọi điện", session: null },
    { ...tasks[4], id: "undated", name: "Đọc sách", date: null },
    { ...tasks[4], id: "previous", name: "Tập yoga", date: "2026-09-10" },
  );
  const { errors } = await setup(page, tasks);
  const done = page.locator(".agenda .completed-group");
  const morning = done.locator('[data-done-session="0"]');
  for (const width of [1100, 360]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(page.locator(".board-wide")).toHaveCount(width >= 1100 ? 1 : 0);
    await expect(page.locator(".agenda [data-group] .done-summary")).toHaveCount(0);
    await expect(done.locator(".done-summary h4")).toHaveText(["Sáng", "Chiều", "Tối", "Chưa xếp buổi"]);
    await expect(done.locator(".done-count")).toHaveText(["1/4", "1/1", "0/1", "1/1"]);
    await expect(done.locator(".done-percent")).toHaveText(["25%", "100%", "0%", "100%"]);
    await expect(done.locator(".task-title")).toHaveText(["Đi bộ", "Duyệt video", "Gọi điện"]);
    await expect(done.locator('[data-done-session="2"] [data-row]')).toHaveCount(0);
    expect(await done.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  }
  await row(page, 0).getByRole("checkbox").click();
  await expect(morning.locator(".done-count")).toHaveText("2/4");
  await expect(morning.locator(".done-percent")).toHaveText("50%");
  await done.locator(".done-toggle").click();
  await expect(done.locator(".done-summary")).toHaveCount(0);
  await done.locator(".done-toggle").click();
  await expect(morning.locator('[data-row="0"]')).toBeVisible();
  expect(errors).toEqual([]);
});

test("Apple Picnic previews a check on hover and row padding toggles without opening edit", async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem("dat-theme", "radish"));
  await page.setViewportSize({ width: 1300, height: 1050 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const { updates, errors } = await setup(page);
  const card = row(page, 1);
  const tick = card.locator(".checkbox svg");
  await card.locator(".pin").hover();
  await expect(tick).toHaveCSS("opacity", "0");
  await card.locator(".task-title").hover();
  const preview = await tick.evaluate((el) => Number(getComputedStyle(el).opacity));
  expect(preview).toBeGreaterThan(0);
  expect(preview).toBeLessThan(1);
  await card.locator(".more").hover();
  await expect(tick).toHaveCSS("opacity", "0");
  expect(updates).toHaveLength(0);
  const box = await card.boundingBox();
  // Top padding is outside the title, grip, and action buttons.
  await page.mouse.click(box.x + box.width / 2, box.y + 4);
  await expect(page.locator('.completed-group [data-row="1"]')).toBeVisible();
  await expect(card.getByRole("checkbox")).toBeChecked();
  await card.locator(".task-title").click();
  await expect(page.locator('.agenda [data-group] [data-row="1"]')).toBeVisible();
  await expect
    .poll(() => updates)
    .toEqual([
      { id: "1", done: true },
      { id: "1", done: false },
    ]);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("wellbeing themes keep day selection usable on mobile and desktop and persist after reload", async ({
  page,
}) => {
  test.setTimeout(150000);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const phone = { width: 390, height: 844 };
  await page.setViewportSize(phone);
  const { errors } = await setup(page);
  const theme = page.locator("html[data-wellbeing]");
  const scene = page.locator(".scenery img");
  const today = name(page, "Thứ Sáu " + day);
  const tomorrow = name(page, "Thứ Bảy 2026-09-12");
  const priority = row(page, "1");
  for (const [skin, label] of [
    ["trail", "Forest Walk"],
    ["tide", "Still Water"],
    ["lime", "Lime"],
    ["haze", "Blue Mist"],
    ["peach", "Peach"],
    ["aura", "Aura"],
  ]) {
    await page.setViewportSize(phone);
    await name(page, "Đổi giao diện").click();
    await name(page, label).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(theme).toHaveAttribute("data-skin", skin);
    expect(await page.evaluate(() => localStorage.getItem("dat-theme"))).toBe(skin);
    await expect(scene).toHaveAttribute("src", `/scenes/${skin}.svg?motion=1#live`);
    await scene.evaluate((img) => img.decode());
    for (const width of [phone.width, 1280]) {
      await test.step(`${label} at ${width}px`, async () => {
        await page.setViewportSize({ width, height: phone.height });
        await page.evaluate(() => document.fonts.ready);
        await expect(page.locator(".agenda .task").first()).toBeInViewport();
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
        await expect(priority).toHaveAttribute("data-important", "true");
        await expect(priority.locator(".thread")).toHaveCount(0);
        await tomorrow.click();
        await expect(tomorrow).toHaveAttribute("aria-pressed", "true");
        await expect(active(page)).toHaveCount(0);
        await today.click();
        await expect(today).toHaveAttribute("aria-pressed", "true");
        await expect(active(page)).toHaveCount(4);
      });
    }
  }
  await page.reload();
  await expect(theme).toHaveAttribute("data-skin", "aura");
  await expect(scene).toHaveAttribute("src", "/scenes/aura.svg?motion=1#live");
  await expect(active(page)).toHaveCount(4);
  expect(errors).toEqual([]);
});

test("Forest Walk, Lime and Aura reflect actual task and mood records", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 360, height: 800 });
  const tasks = initial();
  tasks.push({ ...tasks[4], id: "yesterday", date: "2026-09-10" });
  const { updates, errors } = await setup(page, tasks, {
    "2026-09-04": 2,
    "2026-09-05": 4,
    "2026-09-09": 4,
    [day]: 3,
  });
  const trail = page.getByRole("progressbar", { name: "Hành trình trong ngày" });
  await expect(trail).toHaveAttribute("aria-valuenow", "20");
  const task = row(page, 1);
  await expect(task.locator(".potential")).toHaveText("16");
  await expect(task.locator(".checkbox svg")).toHaveCSS("opacity", "1");
  await expect(task.getByRole("checkbox")).not.toBeChecked();
  await task.locator(".task-title").click();
  await expect(trail).toHaveAttribute("aria-valuenow", "40");
  await expect(task.locator(".potential")).toHaveCount(0);
  await expect(task.locator(".points")).toHaveText("+16");
  await name(page, "Hoàn tác").click();
  await expect(trail).toHaveAttribute("aria-valuenow", "20");
  await expect.poll(() => updates.length).toBe(2);
  const pick = async (label) => {
    await name(page, "Đổi giao diện").click();
    await name(page, label).click();
  };
  await pick("Lime");
  await expect(page.locator(".days [aria-current] .habit-dot")).toHaveText("1/5");
  await expect(page.locator(".habit-dot[data-finished]")).toHaveCount(1);
  await pick("Aura");
  await expect(page.locator(".mood-chosen")).toHaveText("Bình an");
  await name(page, "Thống kê").click();
  await expect(page.locator(".mood-share small")).toHaveText("3 ngày đã ghi");
  await expect(page.locator(".mood-share b")).toHaveText(["67%", "33%"]);
  await expect(page.locator(".mood-share")).not.toContainText("Mỏi mệt");
  expect(errors).toEqual([]);
});
