import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import fs from "node:fs";
const browser = await chromium.launch({ channel: "msedge" });
try {
  for (const port of [3484, 3485]) {
    const url = "http://127.0.0.1:" + port;
    for (const user of ["radnik", "admin"]) {
      const p = await browser.newPage();
      p.setDefaultTimeout(10000);
      await p.goto(url, { waitUntil: "networkidle" });
      await p.fill("[name=login]", user);
      await p.fill(
        "[name=pass]",
        fs.readFileSync(".local/" + user + ".txt", "utf8"),
      );
      await p.click("button");
      await p.waitForSelector("main");
      const post = (action, f = {}) =>
        p.request.post(url + "/api", {
          headers: { Origin: url },
          multipart: { action, ...f },
        });
      const log = async (f = {}) => {
        const r = await post("history", f);
        assert.equal(r.status(), 200);
        return (await r.json()).rows;
      };
      if (user !== "admin") {
        assert.equal((await post("history")).status(), 403);
        await p.close();
        continue;
      }
      const newest = (await log())[0]?.id;
      const fake = "QA-PRIVATE-" + Date.now();
      const bad = await post("save", {
        kind: "Dokumenti",
        Naziv: fake,
        Tip: "Ostalo",
        Firma: "QA",
        Izdano: "2026-01-01",
        Status: "Vazeci",
        file: {
          name: "qa.pdf",
          mimeType: "application/pdf",
          buffer: Buffer.from("bad"),
        },
      });
      assert.equal(bad.status(), 400);
      assert.equal((await log())[0]?.id, newest);
      assert(
        !(await (await post("load")).json()).rows.some(
          (r) => r.d.Naziv === fake,
        ),
      );
      const kind = "Partneri",
        payload = { kind, Naziv: fake, Tip: "Ostalo", Status: "Aktivan" };
      const first = await post("save", payload);
      if (!first.ok())
        throw Error(
          "insert " + first.status() + " " + (await first.json()).message,
        );
      const id = String((await first.json()).id);
      assert(
        (
          await post("save", {
            ...payload,
            id,
            revision: "1",
            Status: "Neaktivan",
          })
        ).ok(),
      );
      assert(
        (await post("delete", { kind, id, revision: "2", confirm: "DA" })).ok(),
      );
      const rows = (await log({ module: kind, actor: user })).filter(
        (r) => r.record === id,
      );
      assert.deepEqual(
        rows.map((r) => r.action),
        ["Brisanje", "Status", "Unos"],
      );
      assert.deepEqual(
        rows[1].diff.find((a) => a[0] === "Status"),
        ["Status", "Aktivan", "Neaktivan"],
      );
      assert(!JSON.stringify(rows).includes(fake));
      assert.equal(
        (await log({ module: kind, operation: "Status" }))[0].record,
        id,
      );
      assert(!(await log({ from: "2099-01-01" })).length);
      assert(
        !(await post("delete", { kind: "audit", id, confirm: "DA" })).ok(),
      );
      console.log(
        port,
        "CRUD diff, redaction, denied, filters, invalid attachment rollback OK",
      );
      await p
        .locator("nav button:not(.group)")
        .filter({ hasText: "Postavke" })
        .click();
      for (const width of [320, 390, 430, 768, 1440]) {
        await p.setViewportSize({ width, height: 850 });
        await p.locator(".journal summary").first().click();
        await p.locator(".journal summary").first().scrollIntoViewIfNeeded();
        assert(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          "overflow " + width,
        );
        await p.screenshot({
          path: ".local/history-" + port + "-" + width + ".png",
        });
      }
      const firstRow = await p.locator(".journal summary").first().innerText();
      await p.locator(".journal footer button").last().click();
      await p.waitForFunction(
        (t) => document.querySelector(".journal summary")?.innerText !== t,
        firstRow,
      );
      await p.locator(".journal summary").first().waitFor();
      console.log(port, "UI pagination OK");
      await p.close();
    }
  }
} finally {
  await browser.close();
}
