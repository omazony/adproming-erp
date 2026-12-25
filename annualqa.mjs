import fs from "node:fs";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const url = "http://127.0.0.1:3478";
const b = await chromium.launch({ channel: "msedge" });
try {
  for (const login of ["admin", "demo", "radnik"]) {
    const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
    p.setDefaultTimeout(16000);
    await p.goto(url, { waitUntil: "networkidle" });
    await p.fill("[name=login]", login);
    await p.fill(
      "[name=pass]",
      fs.readFileSync(".local/" + login + ".txt", "utf8"),
    );
    await p.click("button");
    await p.waitForSelector("main");
    const s = await (
      await p.request.post(url + "/api", {
        headers: { Origin: url },
        multipart: { action: "load" },
      })
    ).json();

    const post = (fields) =>
      p.request.post(url + "/api", {
        headers: { Origin: url },
        multipart: fields,
      });
    const goalAction = {
      action: "goals",
      period: String(new Date().getFullYear()),
      revision: "0",
      income: "40000",
      cost: "10000",
      balance: "30000",
    };
    if (s.u.role !== "Admin")
      assert.equal((await post(goalAction)).status(), 403);
    if (s.u.role === "Standard") {
      assert(!s.goals.length);
      assert.equal(await p.locator(".annual").count(), 0);
      console.log("standard ACL OK");
      continue;
    }
    const year = await p.locator(".annualHead select").inputValue();
    const sum = (t) =>
      s.rows
        .filter(
          (r) =>
            r.kind === "Finansije" &&
            r.d.Tip === t &&
            r.d.Datum.startsWith(year + "-"),
        )
        .reduce((a, r) => a + Math.round(+r.d["Iznos EUR"] * 100), 0);
    const income = sum("Prihod"),
      cost = sum("Trošak");
    const fmt = (c) =>
      (c / 100).toLocaleString("de-DE", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }) + " €";
    assert.deepEqual(
      await p.locator(".goalGrid strong").allTextContents(),
      [income, cost, income - cost].map(fmt),
    );
    assert.equal(await p.locator(".goalDial").count(), 3);
    await p.locator(".monthBars button").last().click();
    assert((await p.locator(".monthDetail").innerText()).includes("Dec"));
    for (const width of [1440, 768, 430, 390, 320]) {
      await p.setViewportSize({ width, height: 960 });
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      if (login !== "demo" && [320, 1440].includes(width))
        await p.screenshot({ path: ".local/annual" + width + ".png" });
    }

    console.log(s.u.role, "year totals, months, 5 sizes OK");
  }
} finally {
  await b.close();
}
