import { chromium } from "playwright-core";
import fs from "node:fs";
import assert from "node:assert/strict";
const url = "http://127.0.0.1:3478";
const b = await chromium.launch({ channel: "msedge" });
try {
  for (const user of ["demo", "radnik"]) {
    const p = await b.newPage({ viewport: { width: 320, height: 720 } });
    await p.goto(url, { waitUntil: "networkidle" });
    await p.fill("[name=login]", user);
    await p.fill(
      "[name=pass]",
      fs.readFileSync(".local/" + user + ".txt", "utf8"),
    );
    await p.click("button");
    await p.waitForSelector("main");
    const call = async (multipart) =>
      p.request.post(url + "/api", { headers: { Origin: url }, multipart });
    if (user === "radnik") {
      assert(
        !(await (await call({ action: "load" })).json()).rows.some(
          (r) => r.kind === "Dokumenti",
        ),
      );
      assert.equal((await call({ action: "file", id: "1" })).status(), 403);
      console.log("Protected");
      continue;
    }
    await p.click(".bar [aria-controls=modules]");
    await p.locator("nav button").filter({ hasText: "Dokumenti" }).click();
    const tabs = p.locator(".docTabs button");
    assert.equal(await tabs.count(), 8);
    for (const tab of await tabs.all()) {
      await tab.click();
      assert((await p.locator("tbody tr").count()) > 0);
      assert(
        await p.evaluate(() => document.documentElement.scrollWidth <= 320),
      );
    }
    await tabs.first().click();
    const filters = p.locator(".docFilters select");
    for (const select of await filters.all()) {
      await select.selectOption({ index: 1 });
      assert((await p.locator("tbody tr").count()) > 0);
      await select.selectOption({ index: 0 });
    }
    await filters.nth(3).selectOption({ label: "Istekao" });
    assert((await p.locator("tbody").innerText()).includes("Enotna"));
    await p.locator(".docFilters input").first().fill("2099-01-01");
    assert.equal(await p.locator("tbody tr").count(), 0);
    await p.getByText("Poništi filtere").click();
    await p.fill('[placeholder="Pretraži evidenciju"]', "Enotna");
    await p.locator("tbody .soft").first().click();
    await p.waitForSelector(".employee");
    assert((await p.locator(".employee").innerText()).includes("Enotna"));
    console.log("Tabs, filters, expiry, profile OK");
  }
} finally {
  await b.close();
}
