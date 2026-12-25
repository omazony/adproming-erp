import { chromium } from "playwright-core";
import fs from "node:fs";
import assert from "node:assert/strict";
const url = "http://127.0.0.1:3478";
const b = await chromium.launch({ channel: "msedge" });
async function login(name) {
  const p = await b.newPage({ viewport: { width: 320, height: 780 } });
  await p.goto(url, { waitUntil: "networkidle" });
  assert(
    await p
      .locator(".login .brand")
      .evaluate((img) => img.naturalWidth === 1200),
  );
  await p.fill("[name=login]", name);
  await p.fill(
    "[name=pass]",
    fs.readFileSync(".local/" + name + ".txt", "utf8"),
  );
  await p.click("button");
  await p.waitForSelector("main");
  return p;
}
try {
  const p = await login("admin");
  const api = async (multipart) =>
    p.request.post(url + "/api", { headers: { Origin: url }, multipart });
  const state = await (await api({ action: "load" })).json();
  const account = state.rows.find(
    (r) => r.kind === "Postavke" && r.d.Korisnik === "radnik",
  );
  const count = state.messages.filter((x) => !x.seen).length;
  assert(count > 0);
  assert((await p.locator("main").innerText()).includes("126.690,00 €"));
  await p.click(".bar .bell");
  await p.locator(".fresh button.soft").first().click();
  await p.waitForLoadState("networkidle");
  await p.reload({ waitUntil: "networkidle" });
  assert.equal(await p.locator(".bar .bell b").innerText(), String(count - 1));
  await p.click(".bar .bell");
  await p.locator(".seen button.soft").first().click();
  await p.waitForLoadState("networkidle");
  await p.locator(".fresh .line").first().click();
  await p.waitForSelector(".vehicle,.scroll");
  console.log("Logo, EUR, admin badge, link, persistence OK");
  if (!account.d.Radnik) {
    const task = state.rows.find(
      (r) => r.kind === "Zadaci" && r.d.Status !== "Završeno",
    );
    const bind = async (Radnik) =>
      api({
        action: "save",
        kind: "Postavke",
        id: String(account.id),
        ...account.d,
        Radnik,
      });
    assert((await bind(task.d.Radnik)).ok());
    try {
      const q = await login("radnik");
      await q.click(".bar .bell");
      assert((await q.locator(".alerts").innerText()).includes(task.d.Zadatak));
      assert(!(await q.locator(".alerts").innerText()).includes("odobrenje"));
      await q.getByText("Sve pročitano").click();
      await q.waitForLoadState("networkidle");
      await q.reload({ waitUntil: "networkidle" });
      assert.equal(await q.locator(".bar .bell b").count(), 0);
      console.log("Worker binding, mark all OK");
    } finally {
      assert((await bind("")).ok());
    }
  }
} finally {
  await b.close();
}
