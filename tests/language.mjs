import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(12000);
  await p.goto("http://localhost:8000/");
  const nav = (name) =>
    p
      .locator('[data-page="' + name + '"]')
      .first()
      .evaluate((b) => b.click());
  async function scan(name) {
    const bad = await p.evaluate(() => {
      const content = [
        document.querySelector("#app").textContent,
        ...Array.from(
          document.querySelectorAll("[aria-label],[placeholder]"),
          (el) => el.getAttribute("aria-label") || el.placeholder,
        ),
      ];
      return content
        .join(" ")
        .replace(
          /myWork|Supabase|Google|JSON|CSV|ChatGPT|Markdown|report\}|v[01]\.\d|DemoTitle/g,
          "",
        )
        .match(/[A-Za-z]{2,}/g);
    });
    if (bad) errors.push([name, bad]);
  }
  await nav("Settings");
  await p.selectOption("#lang", "cn");
  await p.reload();
  await p.waitForSelector(".welcome");
  assert.equal(await p.getAttribute("html", "lang"), "zh-CN");
  await p.click("#add");
  await scan("new task");
  await p.locator("#taskForm").evaluate((f) => f.requestSubmit());
  assert.match(
    await p
      .locator("#taskForm [name=title]")
      .evaluate((input) => input.validationMessage),
    /请填写/,
  );

  await p.fill("[name=title]", "DemoTitle");
  await p.selectOption("[name=status]", "Waiting");
  await p.selectOption("[name=priority]", "High");
  await p.locator("#taskForm").evaluate((f) => f.requestSubmit());
  assert.equal(await p.locator("#toast").innerText(), "任务已创建");
  await p.waitForSelector("#toast.show", { state: "hidden" });
  const pages = await p
    .locator("aside button")
    .evaluateAll((nodes) => nodes.map((n) => n.dataset.page));
  for (const name of [...pages, "More"]) {
    await nav(name);
    await scan(name);
    if (["Tasks", "Calendar", "Settings"].includes(name))
      await p.screenshot({ path: "build/cn-" + name + ".png" });
    if (name === "Tasks") {
      assert.equal(
        await p.locator(".state-tag").first().innerText(),
        "等待回复",
      );
      await p.click("#switchView");
      await scan("board");
      await p.click("#switchView");
      await p.click("[data-edit]");
      await scan("edit");
      await p.click("#cancel");
    }
    if (["Meetings", "Notes", "Glossary"].includes(name)) {
      await p.click("#newEntry");
      await scan(name + " form");
      await p.click("#cancelEntry");
    }
    if (name === "Reports")
      assert.match(await p.inputValue("#reportText"), /等待确认：/);
    if (name === "Settings") {
      await p.click("#encryptBackup");
      await scan("encrypt");
      await p.click("#closeBackup");
    }
    if (name === "Follow-ups") {
      await p.click("[data-follow]");
      await scan("follow-up dialog");
      await p.click("#closeFollow");
    }
    if (name === "Projects") {
      await p.click("#newProject");
      await scan("project editor");
      await p.click("#cancelProject");
    }
  }
  await nav("Settings");
  await p.selectOption("#lang", "en");
  await nav("Tasks");
  assert.equal(await p.locator(".state-tag").first().innerText(), "Waiting");
  const task = await p.evaluate(
    () => JSON.parse(localStorage["mywork.v1"]).tasks[0],
  );
  assert.deepEqual(
    [task.title, task.status, task.priority],
    ["DemoTitle", "Waiting", "High"],
  );
  assert.deepEqual(errors, []);
  console.log(
    "PASS Chinese screens, dialogs, persisted locale, English round-trip and unmodified task data",
  );
} finally {
  await browser.close();
}
