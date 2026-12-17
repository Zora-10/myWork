import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
let server = null;
const errors = [];
async function device(width) {
  const page = await browser.newPage({ viewport: { width, height: 840 } });
  page.setDefaultTimeout(25000);
  page.on("dialog", (d) => d.accept());
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("https://*.supabase.co/**", async (route) => {
    const req = route.request(),
      path = new URL(req.url()).pathname;
    let json = {};
    if (path.endsWith("/token")) {
      const user = { id: "demo", email: "demo@example.test" };
      const exp = Math.floor(Date.now() / 1000) + 3600;
      const token = ["{}", JSON.stringify({ sub: user.id, exp }), "test"]
        .map((x) => Buffer.from(x).toString("base64url"))
        .join(".");
      json = {
        access_token: token,
        refresh_token: crypto.randomUUID(),
        token_type: "bearer",
        expires_in: 3600,
        user,
      };
    } else if (path.endsWith("/mywork_v1")) json = server ? [server] : [];
    else if (path.endsWith("/mywork_save")) {
      const { snapshot, expected } = req.postDataJSON();
      if (JSON.stringify(snapshot).includes("PRIVATE"))
        errors.push("privacy leak");
      server = { payload: snapshot, revision: expected + 1 };
      json = server.revision;
    }
    await route.fulfill({ json });
  });
  await page.goto("http://localhost:8000/");
  return page;
}
async function nav(p, name) {
  await p
    .locator('[data-page="' + name + '"]')
    .first()
    .evaluate((b) => b.click());
}
async function create(p, title, hidden = false) {
  await p.click("#add");
  await p.fill("#taskForm [name=title]", title);
  if (hidden) await p.check("#taskForm [name=private]");
  await p.locator("#taskForm").evaluate((f) => f.requestSubmit());
}
async function connect(p) {
  await nav(p, "Settings");
  await p.fill("#cloudLogin [name=key]", "sb_publishable_test");
  await p.fill("#cloudLogin [name=email]", "demo@example.test");
  await p.fill("#cloudLogin [name=password]", crypto.randomUUID());
  await p.click("#cloudLogin .primary");
  await p.click("#enableSync");
  await p.waitForFunction(() =>
    document.querySelector("#syncStatus")?.textContent.includes("Synced"),
  );
}
const read = (p) =>
  p.evaluate(() => JSON.parse(localStorage.getItem("mywork.v1")));
try {
  const p = await device(1280);
  await create(p, "PRIVATE", true);
  await create(p, "shared");
  await nav(p, "Projects");
  await p.click("#newProject");
  await p.fill("dialog [name=name]", "Design");
  await p.locator("dialog form").evaluate((f) => f.requestSubmit());
  for (const kind of ["Meetings", "Notes"]) {
    await nav(p, kind);
    await p.click("#newEntry");
    await p.fill("dialog [name=title]", kind + " test");
    await p.fill("dialog [name=body]", "test content");
    await p.locator("dialog form").evaluate((f) => f.requestSubmit());
  }
  assert.equal((await read(p)).entries.length, 2);
  for (const name of [
    "Tasks",
    "Follow-ups",
    "Calendar",
    "Analytics",
    "Reports",
    "Notifications",
  ]) {
    await nav(p, name);
    if (name === "Reports")
      assert.ok(!(await p.locator("main").innerText()).includes("PRIVATE"));
  }
  await nav(p, "Settings");
  const password = crypto.randomUUID();
  await p.click("#encryptBackup");
  await p.fill("dialog [name=password]", password);
  await p.fill("dialog [name=confirm]", password);
  const download = p.waitForEvent("download");
  await p.click("dialog .primary");
  const file = await (await download).path();
  await p.click("#decryptBackup");
  await p.setInputFiles("dialog [name=file]", file);
  await p.fill("dialog [name=password]", password);
  await p.click("dialog .primary");
  await p.waitForSelector("dialog[open]", { state: "hidden" });
  assert.equal((await read(p)).tasks.length, 2);
  console.log("PASS encrypted backup round trip");
  await connect(p);
  assert.equal(server.payload.tasks.length, 1);
  assert.equal(server.payload.projects.length, 1);
  const q = await device(375);
  await connect(q);
  assert.equal((await read(q)).tasks[0].title, "shared");
  await q.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await q.context().setOffline(true);
  await q.reload();
  await create(q, "offline edit");
  assert.equal((await read(q)).tasks.length, 2);
  await q.context().setOffline(false);
  await q.waitForFunction(() =>
    document.querySelector("#connectionStatus")?.textContent.includes("Synced"),
  );
  await p.click("#syncNow");
  await p.waitForFunction(
    () => JSON.parse(localStorage["mywork.v1"]).tasks.length === 3,
  );
  await p.click("#add");
  await p.fill("#taskForm [name=title]", "unfinished edit");
  const revision = server.revision;
  await p.locator("#syncNow").evaluate((button) => button.click());
  assert.equal(await p.inputValue("#taskForm [name=title]"), "unfinished edit");
  await p.click("#cancel");
  await p.waitForFunction(() =>
    document.querySelector("#connectionStatus")?.textContent.includes("Synced"),
  );
  assert.equal(server.revision, revision);
  await create(q, "follow up");
  await nav(q, "Tasks");
  await q.locator("[data-edit]").filter({ visible: true }).last().click();
  await q.locator("#taskForm summary").click();
  await q.fill("#taskForm [name=nextFollow]", "2026-01-01");
  await q.locator("#taskForm").evaluate((f) => f.requestSubmit());
  await nav(q, "Follow-ups");
  assert.equal(await q.locator("[data-follow]").count(), 1);
  console.log("PASS open editor and scheduled follow-up on active task");
  assert.deepEqual(errors, []);
  console.log(
    "PASS desktop/mobile creation, report privacy, offline reload, reconnect and two-context sync (mock Supabase)",
  );
} finally {
  console.log(errors);
  await browser.close();
}
