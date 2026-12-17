import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const p = await browser.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(12000);
  await p.goto("http://localhost:8000/");
  await p.waitForSelector("#add");
  await p.evaluate(() => {
    const date = new Date();
    const day = (i) =>
      new Date(
        date.getFullYear(),
        date.getMonth(),
        date.getDate() + i,
        12,
      ).toLocaleDateString("sv-SE");
    const projects = [
      "Spring collection",
      "Design studio",
      "Product launch",
    ].map((name, i) => ({ id: "p" + i, name }));
    const tasks = [
      "Review color samples",
      "Book the design review",
      "Send feedback to Mira",
      "Prepare the weekly update",
      "Collect references",
      "Sketch new ideas",
    ].map((title, i) => ({
      id: "t" + i,
      title,
      private: false,
      created: day(-i),
      date: day(i * 2 - 4),
      due: day(i - 2),
      status: [
        "To Do",
        "Waiting",
        "In Progress",
        "Completed",
        "Completed",
        "To Do",
      ][i],
      priority: ["High", "Urgent", "Medium", "Low"][i % 4],
      project: "p" + (i % 3),
      contact: "Mira",
      nextFollow: i === 1 ? day(0) : "",
    }));
    const entries = [
      "Design principles",
      "Studio wishlist",
      "Launch checklist",
      "Team check-in",
    ].map((title, i) => ({
      id: "e" + i,
      day: day(i - 1),
      title,
      kind: i === 3 ? "Meetings" : "Notes",
      favorite: i === 0,
      private: false,
      project: "p0",
      extra: "",
      body: [
        "Soft edges, warm tones and clear contrast.",
        "Sample swatches and sketchbooks.",
        "Confirm the launch date with the team.",
        "Discuss next steps.",
      ][i],
    }));
    localStorage.setItem(
      "mywork.v1",
      JSON.stringify({
        version: 1,
        lang: "en",
        dark: false,
        tasks,
        projects,
        entries,
      }),
    );
  });
  await p.reload();
  const nav = (name) =>
    p.locator('aside [data-page="' + name + '"]').evaluate((b) => b.click());
  for (const width of [1280, 390, 320]) {
    await p.setViewportSize({ width, height: 900 });
    for (const name of await p
      .locator("aside button[data-page]")
      .evaluateAll((bs) => bs.map((b) => b.dataset.page))) {
      await nav(name);
      const w = await p.evaluate(() => document.documentElement.scrollWidth);
      if (w > width)
        errors.push([
          name,
          width,
          w,
          await p.evaluate(() =>
            [...document.querySelectorAll("main *")]
              .filter((x) => x.getBoundingClientRect().right > innerWidth)
              .map((x) => [x.tagName, x.id, x.className])
              .slice(0, 5),
          ),
        ]);
      if (
        width > 320 &&
        [
          "Tasks",
          "Notes",
          "Projects",
          "Calendar",
          "Analytics",
          "Follow-ups",
          "Settings",
        ].includes(name)
      )
        await p.screenshot({ path: "build/" + name + width + ".png" });
    }
  }
  await nav("Settings");
  await p.check("#dark");
  await nav("Tasks");
  await p.screenshot({ path: "build/tasks-dark.png" });
  await nav("Calendar");
  const date = await p
    .locator("[data-agenda]")
    .first()
    .getAttribute("data-agenda");
  await p.locator("[data-agenda]").first().click();
  await p.click("[data-plan]");
  assert.equal(await p.inputValue("[name=date]"), date);
  await p.click("#cancel");
  await nav("Notes");
  await p.fill("#entrySearch input", "swatches");
  await p.press("#entrySearch input", "Enter");
  await p.waitForFunction(
    () => document.querySelectorAll(".record").length === 1,
  );
  await nav("Meetings");
  assert.equal(await p.locator(".record").count(), 1);
  await nav("Tasks");
  assert.equal(await p.locator("#bulkTrash").count(), 0);
  await p.click("#selectMode");
  await p.locator("[data-select]").first().check();
  await p.waitForSelector("#bulkTrash");
  await p.click("#switchView");
  assert.equal(await p.locator(".boardcard").count(), 6);
  await nav("Projects");
  await p.locator("[data-project-detail]").first().click();
  await p.waitForSelector("#editProject");
  assert.deepEqual(errors, []);
  console.log(
    "PASS workspace widths, calendar scheduling, body search, bulk actions, board, projects",
  );
} finally {
  await browser.close();
}
