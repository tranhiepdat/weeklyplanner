const { test, expect } = require("@playwright/test");

const date = "2026-09-11";
const verse = {
  vi: "Vì chính Ta biết các kế hoạch Ta định làm cho các ngươi, những kế hoạch mang lại bình an chứ không phải tai họa, để ban cho các ngươi một tương lai và một niềm hy vọng.",
  refVi: "Giê-rê-mi-a 29:11",
  en: "For I know the plans I have for you, plans to give you a future and a hope.",
  ref: "Jeremiah 29:11",
};

function sampleTasks() {
  const sessions = ["🌅 Sáng", "🏢 Office (11–7h)", "🌙 Tối"];
  return Array.from({ length: 20 }, (_, i) => ({
    id: "job-" + i,
    date,
    icon: "",
    done: i >= 15,
    name: `Kiểm tra màu và chuyển động của cảnh ${i + 1} trước khi gửi bản dựng cho khách hàng`,
    taskType: i % 2 ? "💼 Works" : "💻 Part-time",
    project: [i % 5 === 0 ? "Canh03_BanKetXuat_ChinhMau_VFX_4K" : "Phim quảng cáo tháng 9"],
    session: sessions[Math.floor(i / 5) % 3],
    priority: i % 3 === 0 ? ["🔴 Urgent", "🟡 Important"] : [],
    planTier: i % 4 ? null : "must",
    planOrder: i * 1024,
  }));
}

async function openPlanner(page, tasks = [], skin = "cutie") {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const syncedAt = date + "T04:00:00Z";
  await page.clock.setFixedTime(new Date(syncedAt));
  await page.addInitScript((skin) => {
    localStorage.setItem("dat-volume", "0");
    localStorage.setItem("dat-theme", skin);
  }, skin);
  await page.route("**/api/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/tasks") return route.fulfill({ json: { tasks, mode: "snapshot", syncedAt } });
    if (path === "/api/verse") return route.fulfill({ json: verse });
    if (path === "/api/mood") return route.fulfill({ json: { moods: {} } });
    if (path === "/api/projects") return route.fulfill({ json: { projects: [] } });
    if (path === "/api/update") {
      const patch = route.request().postDataJSON();
      const task = tasks.find((t) => t.id === patch.id);
      Object.assign(task, patch);
      return route.fulfill({ json: { ok: true, task } });
    }
    errors.push(path);
    return route.fulfill({ status: 404, json: { error: "Unexpected endpoint" } });
  });
  await page.goto("/");
  await expect(page.locator(".agenda .board")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-skin", skin);
  await page.evaluate(() => document.fonts.ready);
  return errors;
}

for (const width of [390, 1440]) {
  test(`full verse and Vietnamese citation fit beneath the compact date at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    const errors = await openPlanner(page, [], "cosmic");
    const banner = page.locator(".banner");
    await expect(banner.locator(".verse-line .quote")).toHaveText("“" + verse.vi + "”");
    await expect(banner.locator(".verse-line cite")).toHaveText(verse.refVi);
    await expect(banner.locator(".verse-line cite")).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const layout = await banner.evaluate((el) => {
      const lines = (selector) => {
        const range = document.createRange();
        range.selectNodeContents(el.querySelector(selector));
        return [...range.getClientRects()].filter((rect) => rect.width && rect.height);
      };
      const heading = el.querySelector("h1");
      const title = lines("h1");
      const quote = lines(".quote");
      const copy = [...quote, ...lines("cite")];
      const box = el.getBoundingClientRect();
      const button = el.querySelector(".verse-line").getBoundingClientRect();
      const art = el.querySelector(".scenery").getBoundingClientRect();
      const progress = el.querySelector(".progress-set").getBoundingClientRect();
      const fits = (r, outer) =>
        r.left >= outer.left - 2 &&
        r.right <= outer.right + 2 &&
        r.top >= outer.top - 3 &&
        r.bottom <= outer.bottom + 3;
      return {
        fontSize: parseFloat(getComputedStyle(heading).fontSize),
        wrapped: quote.some((r) => r.top > quote[0].top + 3),
        clipped: copy.some((r) => !fits(r, box) || !fits(r, button)),
        // The left half of the artwork fades out behind the banner copy.
        clearTitle: title.every(
          (r) => fits(r, box) && r.right <= art.left + art.width / 2 && r.bottom <= button.top + 2,
        ),
        clearProgress: button.bottom <= progress.top + 2 && progress.bottom <= box.bottom + 2,
        overflow: document.documentElement.scrollWidth - innerWidth,
      };
    });
    // The former title used 5.2vw on phones and a 2.9rem cap on desktop.
    expect(layout.fontSize).toBeLessThan(width === 390 ? 20.28 : 46.4);
    expect(layout.wrapped).toBe(true);
    expect(layout.clipped).toBe(false);
    expect(layout.clearTitle).toBe(true);
    expect(layout.clearProgress).toBe(true);
    expect(layout.overflow).toBeLessThanOrEqual(1);
    expect(errors).toEqual([]);
  });
}

// Record very short animations, including those whose target disappears
// immediately when a dialog closes. Capture any legacy particle insertions.
async function observeEffects(page, ids = ["control-release"]) {
  await page.evaluate((ids) => {
    window.feedback = [];
    const native = Element.prototype.animate;
    Element.prototype.animate = function (frames, options) {
      if (ids.includes(options?.id)) {
        window.feedback.push({
          id: options.id,
          button: this.closest("button")?.getAttribute("aria-label"),
          control: this.getAttribute("class"),
          tag: this.tagName,
          frames,
          duration: options.duration,
        });
      }
      return native.apply(this, arguments);
    };
    const particles = ".fx-burst,.fx-hover,.fx-shift,.score-pop";
    new MutationObserver((records) => {
      for (const { addedNodes } of records) {
        for (const node of addedNodes) {
          if (node instanceof Element && (node.matches(particles) || node.querySelector(particles))) {
            window.feedback.push({ tag: "particle" });
          }
        }
      }
    }).observe(document.body, { childList: true, subtree: true });
  }, ids);
}

const effects = (page) => page.evaluate(() => window.feedback);
const sample = (page, skin) => page.locator(`.theme-sample[data-skin="${skin}"]`);

test.describe("phone calendar", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  for (const reducedMotion of ["no-preference", "reduce"]) {
    test(`date, week and add respond to taps with motion set to ${reducedMotion}`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion });
      const errors = await openPlanner(page, sampleTasks().slice(0, 1));
      await observeEffects(page, [
        "day-sweep",
        "date-number",
        "week-turn",
        "control-icon",
        "control-release",
      ]);
      const selected = page.locator('.days button[aria-pressed="true"]');
      const thursday = "Thứ Năm 2026-09-10";
      await page.getByRole("button", { name: thursday, exact: true }).tap();
      await expect(selected).toHaveAttribute("aria-label", thursday);
      await expect(page.locator('[data-row="job-0"]')).toHaveCount(0);

      // Switch again on consecutive frames. The board must follow the most
      // recent press without waiting for the previous animation to finish.
      const selectedDays = await page.locator(".days").evaluate(async (strip) => {
        const labels = [];
        for (const index of [0, 6, 4]) {
          strip.querySelectorAll("button")[index].click();
          await new Promise(requestAnimationFrame);
          labels.push(strip.querySelector('[aria-pressed="true"] b').textContent);
        }
        return labels;
      });
      expect(selectedDays).toEqual(["7", "13", "11"]);
      await expect(page.locator('[data-row="job-0"]')).toBeVisible();
      await page.getByRole("button", { name: "Tuần sau", exact: true }).tap();
      await expect(selected).toHaveAttribute("aria-label", "Thứ Sáu 2026-09-18");
      await page.locator(".cal-top .soft-btn").tap();
      await expect(selected).toHaveAttribute("aria-label", "Thứ Sáu " + date);
      await page.locator(".agenda .add").tap();
      await expect(page.getByRole("dialog", { name: "Thêm việc" })).toBeVisible();

      const seen = await effects(page);
      if (reducedMotion === "reduce") {
        expect(seen).toEqual([]);
      } else {
        const onButton = (name) => seen.filter((e) => e.button === name).map((e) => e.id);
        expect(onButton(thursday)).toEqual(expect.arrayContaining(["day-sweep", "date-number"]));
        expect(seen.filter((e) => e.id === "week-turn").length).toBeGreaterThanOrEqual(2);
        expect(onButton("Thêm việc")).toEqual(expect.arrayContaining(["control-release", "control-icon"]));
        expect(seen.some((e) => e.tag === "particle")).toBe(false);
      }
      expect(errors).toEqual([]);
    });
  }
});

test("mouse and keyboard feedback stays local and idle motion is limited to scenery and task accents", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const errors = await openPlanner(page, sampleTasks());
  await observeEffects(page);
  const palette = page.locator(".palette");
  const resting = await palette.boundingBox();
  await palette.hover();
  expect(await effects(page)).toEqual([]);
  expect(await palette.boundingBox()).toEqual(resting);
  await palette.press("Enter");
  await sample(page, "nature").click();
  await expect(page.locator("html")).toHaveAttribute("data-skin", "nature");
  await page.locator('[data-row="job-1"] .task-title').click();
  await expect(page.locator('.completed-group [data-row="job-1"]')).toBeVisible();
  const seen = await effects(page);
  expect(seen.map((e) => e.tag)).toEqual(["BUTTON", "BUTTON"]);
  expect(seen[0].control).toContain("palette");
  expect(seen[1].control).toContain("theme-sample");
  for (const record of seen) {
    expect(record.frames[0].borderRadius).toBeTruthy();
    expect(record.frames[0].boxShadow).toContain("inset");
    expect(record.duration).toBeLessThan(300);
  }
  const loops = await page.evaluate(() =>
    document
      .getAnimations()
      .filter((a) => a.effect.getTiming().iterations === Infinity)
      .map((a) => [
        a.animationName,
        Boolean(
          a.effect.target.closest(
            ".atmosphere, .daylight, .task-orbit, .task.pinned :is(.pin-sticker, .pin-gradient, .pin-star), .task[data-important] .important .charm",
          ),
        ),
      ]),
  );
  expect(loops.length).toBeGreaterThan(0);
  expect(loops.filter(([, allowed]) => !allowed)).toEqual([]);
  expect(loops.map(([name]) => name)).toEqual(
    expect.arrayContaining(["deliver", "canopy", "far-current", "paint-stroke", "breathe", "buoy"]),
  );
  expect(errors).toEqual([]);
});

test("reduced motion changes skins without inserting any feedback animation", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const errors = await openPlanner(page, [], "nature");
  await observeEffects(page);
  await page.locator(".palette").click();
  await sample(page, "cutie").click();
  await expect(page.locator("html")).toHaveAttribute("data-skin", "cutie");
  await page.locator(".palette").press("Enter");
  await sample(page, "cosmic").press("Space");
  await expect(page.locator("html")).toHaveAttribute("data-skin", "cosmic");
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
  expect(await effects(page)).toEqual([]);
  expect(errors).toEqual([]);
});

test("twenty long tasks stay inside four desktop columns with no horizontal scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 850 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const errors = await openPlanner(page, sampleTasks());
  const columns = page.locator(".board-wide > .board-column");
  await expect(columns).toHaveCount(4);
  await expect(columns.locator("[data-row]")).toHaveCount(20);
  await expect(columns.locator(".type-tag").filter({ hasText: /^Part-time$/ })).toHaveCount(10);
  for (const width of [1100, 1440]) {
    await page.setViewportSize({ width, height: 850 });
    const result = await columns.evaluateAll((cols) => {
      const escaped = [];
      const counts = cols.map((col) => {
        const box = col.getBoundingClientRect();
        const cards = [...col.querySelectorAll("[data-row]")];
        for (const card of cards) {
          const bounds = card.getBoundingClientRect();
          if (bounds.left < box.left - 1 || bounds.right > box.right + 1) escaped.push(card.dataset.row);
          for (const el of card.querySelectorAll(".task-title, .tags > span")) {
            const range = document.createRange();
            range.selectNodeContents(el);
            if (
              [...range.getClientRects()].some((r) => r.left < bounds.left - 1 || r.right > bounds.right + 1)
            )
              escaped.push(el.textContent);
          }
        }
        return cards.length;
      });
      return { counts, escaped, overflow: document.documentElement.scrollWidth - innerWidth };
    });
    expect(result.counts).toEqual([5, 5, 5, 5]);
    expect(result.escaped).toEqual([]);
    expect(result.overflow).toBeLessThanOrEqual(1);
  }
  expect(errors).toEqual([]);
});

test("priority charms and completion seals follow the theme, then leave no effects behind", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const errors = await openPlanner(page, sampleTasks().slice(0, 3), "cosmic");
  const row = page.locator('[data-row="job-0"]');
  await expect(row.locator(".urgent .charm")).toHaveAttribute("data-charm", "cosmic-urgent");
  await page.locator(".palette").click();
  await sample(page, "light").click();
  await expect(row.locator(".important .charm")).toHaveAttribute("data-charm", "light-important");
  const names = await row.evaluate(
    (el) =>
      new Promise((resolve) => {
        const observer = new MutationObserver(() => {
          if (!el.querySelector(".finish-seal")) return;
          observer.disconnect();
          resolve(
            [...el.querySelectorAll(".finish-seal *")].map((node) => getComputedStyle(node).animationName),
          );
        });
        observer.observe(el, { childList: true, subtree: true });
        el.querySelector(".task-title").click();
      }),
  );
  expect(names).toEqual(expect.arrayContaining(["ink-trail", "sheen", "seal-engrave", "draw-seal"]));
  await expect(row).toHaveClass(/completed/);
  await expect(page.locator(".finish-seal")).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await row.locator(".task-title").click();
  await expect(row).not.toHaveClass(/completed/);
  await row.locator(".task-title").click();
  await expect(row).toHaveClass(/completed/);
  await expect(page.locator(".finish-seal")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("theme previews preserve the chosen skin and hovering stays silent", async ({ page }) => {
  const errors = await openPlanner(page);
  await page.evaluate(() => {
    window.attacks = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      window.attacks.push(this.buffer.length);
      return start.apply(this, args);
    };
  });
  await page.locator(".palette").click();
  await expect(page.locator(".listen:disabled")).toHaveCount(13);
  await page.keyboard.press("Escape");
  await page.locator(".tools button[aria-label^='Âm lượng']").click();
  await page.locator(".palette").click();
  const count = () => page.evaluate(() => window.attacks.length);
  for (const title of ["Peach", "Cosmic"]) {
    const listen = page.getByRole("button", { name: "Nghe thử " + title });
    await expect(listen).toBeEnabled();
    const before = await count();
    await listen.click();
    await expect.poll(count).toBeGreaterThan(before + 2);
    await expect(page.locator("html")).toHaveAttribute("data-skin", "cutie");
    await expect(page.getByRole("dialog")).toBeVisible();
  }
  await expect(page.getByRole("checkbox", { name: "Âm khi rê chuột" })).toHaveCount(0);
  await page.getByLabel("Âm nghe thử").selectOption("tap");
  // Wait past the previous hover cooldown so it cannot mask a stray sound.
  await page.waitForTimeout(650);
  const quiet = await count();
  await sample(page, "cutie").hover();
  await sample(page, "nature").hover();
  expect(await count()).toBe(quiet);
  await page.getByRole("button", { name: "Nghe thử Cosmic" }).click();
  await expect.poll(count).toBeGreaterThan(quiet);
  expect(errors).toEqual([]);
});

test("postcards open from the artwork, wrap around and change the theme only on request", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 320, height: 670 });
  const errors = await openPlanner(page);
  const art = page.locator(".scenery");
  const dialog = page.getByRole("dialog", { name: "Thư gửi ngày mai" });
  const picture = dialog.locator("figure > img");
  const pressArt = async () => {
    const { x, y, width, height } = await art.boundingBox();
    await page.mouse.click(x + width * 0.6, y + height * 0.6, { delay: 120 });
    await expect(dialog).toBeVisible();
  };
  await pressArt();
  await expect(picture).toHaveAttribute("src", "/scenes/cutie.svg");
  await page.keyboard.press("ArrowLeft");
  await expect(picture).toHaveAttribute("src", "/scenes/nature.svg");
  await expect(page.locator("html")).toHaveAttribute("data-skin", "cutie");
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  await page.getByRole("button", { name: "Xem tranh Cutie" }).click();
  await expect(picture).toHaveAttribute("src", "/scenes/cutie.svg");
  await dialog.getByRole("button", { name: "Tranh tiếp theo" }).click();
  await expect(picture).toHaveAttribute("src", "/scenes/light.svg");
  await picture.evaluate((img) => img.decode());
  const frame = await picture.boundingBox();
  expect(Math.abs(frame.width - frame.height * 1.5)).toBeLessThan(1);
  expect(await dialog.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
  await dialog.getByRole("button", { name: "Dùng Sacred" }).click();
  await expect(dialog).not.toBeVisible();
  await expect(art.locator("img")).toHaveAttribute("src", "/scenes/light.svg");
  expect(await page.evaluate(() => localStorage.getItem("dat-theme"))).toBe("light");
  await pressArt();
  await expect(picture).toHaveAttribute("src", "/scenes/light.svg");
  expect(errors).toEqual([]);
});

test("Cosmic motion pauses in dialogs, honors the system setting, and remembers a manual pause", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 820 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const errors = await openPlanner(page, sampleTasks(), "cosmic");
  const art = page.locator(".scenery img");
  const toggle = page.getByRole("checkbox", { name: "Chuyển động nền" });
  const loops = () =>
    page.evaluate(
      () => document.getAnimations().filter((a) => a.effect.getTiming().iterations === Infinity).length,
    );
  const orbit = page.locator('[data-row="job-0"] .task-orbit');
  await expect(art).toHaveAttribute("src", "/scenes/cosmic.svg?motion=1#live");
  await expect(orbit).toHaveCSS("pointer-events", "none");
  await expect
    .poll(() => orbit.evaluate((el) => getComputedStyle(el, "::after").animationName))
    .toBe("deliver");
  await expect(page.locator('[data-row="job-1"] .task-orbit, .completed .task-orbit')).toHaveCount(0);
  await expect(orbit.locator(".stroke")).toHaveCSS("animation-name", "paint-stroke");
  await page.locator(".scenery").click();
  await expect(page.locator(".postcard > img")).toHaveAttribute("src", "/scenes/cosmic.svg?motion=1#live");
  await expect(art).toHaveAttribute("src", "/scenes/cosmic.svg");
  await expect.poll(loops).toBe(0);
  await page.keyboard.press("Escape");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(art).toHaveAttribute("src", "/scenes/cosmic.svg");
  await expect.poll(loops).toBe(0);
  await page.locator(".palette").click();
  await expect(toggle).toBeDisabled();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(toggle).toBeChecked();
  await toggle.uncheck();
  await page.keyboard.press("Escape");
  await page.reload();
  await expect(art).toHaveAttribute("src", "/scenes/cosmic.svg");
  await expect.poll(loops).toBe(0);
  await page.locator(".palette").click();
  await expect(toggle).not.toBeChecked();
  await toggle.check();
  await sample(page, "nature").click();
  await expect(art).toHaveAttribute("src", "/scenes/nature.svg?motion=1#live");
  await expect.poll(loops).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test("Cosmic dials counter-rotate only in the live artwork and respect reduced motion", async ({ page }) => {
  // Test the actual document as well as the planner's choice of image URL.
  const rotations = () =>
    page.evaluate(() =>
      document
        .getAnimations()
        .filter((motion) => motion.animationName === "wheel")
        .map((motion) => motion.effect.getTiming().direction),
    );
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/scenes/cosmic.svg");
  expect(await rotations()).toEqual([]);
  await page.goto("/scenes/cosmic.svg?motion=1#live");
  await expect.poll(rotations).toEqual(expect.arrayContaining(["normal", "reverse"]));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => page.evaluate(() => document.getAnimations().length)).toBe(0);
});

test("Cosmic keeps its cards translucent, titles light and selected controls white", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const errors = await openPlanner(page, sampleTasks().slice(0, 2), "cosmic");
  const pinned = page.locator(".agenda .task.pinned");
  const ordinary = page.locator(".agenda .task:not(.pinned)");
  const white = "rgb(255, 255, 255)";
  await expect(pinned).toHaveCSS("border-top-color", white);
  await expect(ordinary).not.toHaveCSS("border-top-color", white);
  await expect(pinned).toHaveCSS("background-image", /linear-gradient/);
  for (const task of [pinned, ordinary]) {
    const surface = await task.evaluate((el) => {
      // Let the browser resolve both rgb() and color(srgb ...) from color-mix.
      const ctx = document.createElement("canvas").getContext("2d");
      const rgba = (color) => {
        ctx.clearRect(0, 0, 1, 1);
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, 1, 1);
        return Array.from(ctx.getImageData(0, 0, 1, 1).data);
      };
      const { backgroundColor, backgroundImage } = getComputedStyle(el);
      const end = backgroundImage.match(/((?:rgba?|color)\([^)]+\))(?: [\d.]+%)?\)$/);
      return { alpha: rgba(backgroundColor)[3], end: end && rgba(end[1]) };
    });
    expect(surface.alpha).toBeLessThan(255);
    if (task === pinned) {
      expect(surface.end).not.toBeNull();
      expect(surface.end.slice(0, 3)).toEqual([0, 0, 0]);
      expect(surface.end[3]).toBeGreaterThan(0);
      expect(surface.end[3]).toBeLessThan(255);
    }
    const title = task.locator(".task-title");
    await expect(title).toHaveCSS("font-family", /^["']?Lora(?: Variable)?["']?,.*serif$/);
    expect(await title.evaluate((el) => Number(getComputedStyle(el).fontWeight))).toBeLessThanOrEqual(500);
  }
  for (const selector of [".agenda .primary.add", ".days button[aria-pressed=true]"]) {
    await expect(page.locator(selector)).toHaveCSS("background-color", white);
    await expect(page.locator(selector)).toHaveCSS("background-image", "none");
  }
  for (const frame of [
    ".banner",
    ".agenda .calendar",
    ".days button[aria-pressed=true]",
    ".agenda .task.pinned",
  ])
    await expect(page.locator(frame)).toHaveCSS("border-radius", "0px");
  expect(errors).toEqual([]);
});

test("a button fills from contact without moving the hit area, then clears its fill", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const errors = await openPlanner(page, sampleTasks().slice(0, 2), "cosmic");
  const button = page.locator(".agenda .add");
  const sampleFill = (target = button) =>
    target.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      el.dispatchEvent(
        new PointerEvent("pointerdown", {
          bubbles: true,
          clientX: rect.x + 10,
          clientY: rect.y + 11,
          button: 0,
        }),
      );
      const wave = el.getAnimations({ subtree: true }).find((a) => a.animationName === "press-fill");
      if (!wave) return null;
      wave.pause();
      const at = (time) => {
        wave.currentTime = time;
        const { clipPath, backgroundImage, backgroundColor, opacity } = getComputedStyle(el, "::before");
        return { clipPath, backgroundImage, backgroundColor, opacity };
      };
      const early = at(30);
      const full = at(285);
      const box = el.getBoundingClientRect();
      wave.finish();
      return {
        early,
        full,
        reach: Math.hypot(Math.max(10, rect.width - 10), Math.max(11, rect.height - 11)),
        hit: getComputedStyle(el, "::before").pointerEvents,
        target: el.contains(document.elementFromPoint(rect.x + 10, rect.y + 11)),
        stable:
          rect.width === box.width && rect.height === box.height && rect.x === box.x && rect.y === box.y,
      };
    });
  const solid = (paint) => {
    expect(paint.backgroundImage).toBe("none");
    expect(paint.backgroundColor).toMatch(/^rgb\(\d+, \d+, \d+\)$/);
    expect(paint.opacity).toBe("1");
  };
  const colors = [];
  for (const target of [button, page.locator(".cal-top .soft-btn")]) {
    await target.scrollIntoViewIfNeeded();
    const fill = await sampleFill(target);
    solid(fill.early);
    solid(fill.full);
    expect(fill.early.backgroundColor).toEqual(fill.full.backgroundColor);
    colors.push(fill.full.backgroundColor);
    expect(fill.early.clipPath).toMatch(/^circle\(.+ at 10px 11px\)$/);
    expect(fill.early.clipPath).not.toEqual(fill.full.clipPath);
    expect(parseFloat(fill.full.clipPath.slice(7))).toBeGreaterThanOrEqual(fill.reach);
    expect(fill.hit).toBe("none");
    expect(fill.target).toBe(true);
    expect(fill.stable).toBe(true);
    await expect(target).not.toHaveAttribute("data-filling", "");
    expect(await target.evaluate((el) => el.style.cssText)).not.toContain("--press-");
  }
  // The toolbar and primary use opposite foreground colors in Cosmic.
  expect(colors[0]).not.toBe(colors[1]);
  const day = await page.locator('.days button[aria-pressed="true"]').evaluate((el) => {
    el.click();
    const light = el.querySelector(".day-light i");
    const sweep = light.getAnimations().find((animation) => animation.id === "day-sweep");
    sweep.pause();
    sweep.currentTime = 280;
    const { backgroundImage, backgroundColor, opacity } = getComputedStyle(light);
    sweep.finish();
    return { backgroundImage, backgroundColor, opacity };
  });
  solid(day);
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await sampleFill()).toBeNull();
  expect(errors).toEqual([]);
});
