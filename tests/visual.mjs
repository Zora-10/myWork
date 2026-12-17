import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const p = await browser.newPage();
  p.on("pageerror", (e) => console.error(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") console.error(m.text().slice(0, 120));
  });
  await p.route("**/*", (r) =>
    r.request().isNavigationRequest()
      ? r.fulfill({ path: "build/myWork.html", contentType: "text/html" })
      : r.abort(),
  );
  await p.goto("http://localhost:8000/myWork.html");
  await p.waitForSelector(".welcome");
  for (const width of [1366, 390, 320]) {
    await p.setViewportSize({ width, height: 890 });
    await p.screenshot({ path: "build/home-" + width + ".png" });
    assert.equal(
      await p.evaluate(() => document.documentElement.scrollWidth),
      width,
    );
  }
  await p.click("[data-focus-task]");
  assert.ok(await p.isChecked("[name=focus]"));
  await p.fill("#taskForm [name=title]", "Morning walk");
  await p.locator("#taskForm").evaluate((f) => f.requestSubmit());
  await p.reload();
  await p.waitForSelector(".focus .task");
  await p.check(".agenda [data-toggle]");
  await p.waitForSelector(".agenda .done");
  assert.equal(await p.innerText(".meter strong"), "100%");
  console.log(
    "PASS self-contained HTML, three widths, priority, persistence and completion",
  );
} finally {
  await browser.close();
}
