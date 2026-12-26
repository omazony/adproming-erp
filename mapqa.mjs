import fs from "node:fs";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const url = "http://127.0.0.1:3478";
const b = await chromium.launch({ channel: "msedge" });
try {
  for (const login of ["admin", "demo"]) {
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

    const external = [];
    p.on("request", (r) => {
      if (!r.url().startsWith(url) && r.url().startsWith("http"))
        external.push(true);
    });
    p.on("pageerror", (e) =>
      console.log("page error", e.name, e.message.slice(0, 70)),
    );
    await p.locator("nav button").filter({ hasText: "Projekti" }).click();
    const map = p.locator(".realMap");
    await p.waitForSelector(".projectPlace");
    const count = await p.locator(".sitePin").count();
    assert.equal(
      count,
      s.rows.filter((r) => r.kind === "Projekti" && r.d.Širina).length,
    );
    for (const width of [1440, 768, 430, 390, 320]) {
      await p.setViewportSize({ width, height: 840 });
      await p.getByText("Sva gradilišta", { exact: true }).click();
      await p.waitForTimeout(400);
      await map.scrollIntoViewIfNeeded();
      const gap = async () =>
        p
          .locator(".sitePin")
          .evaluateAll(
            (nodes) =>
              Math.max(...nodes.map((n) => n.getBoundingClientRect().x)) -
              Math.min(...nodes.map((n) => n.getBoundingClientRect().x)),
          );
      const dist = await gap();
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      console.log(width, await p.locator(".projectPlace").count(), "labels");
      if (login !== "demo" && [320, 1440, 390].includes(width))
        await map.screenshot({ path: ".local/project" + width + ".png" });
      await p.locator(".leaflet-control-zoom-in").click();
      await p.waitForTimeout(450);
      assert((await gap()) > dist * 1.5);
      await p.locator(".leaflet-control-zoom-out").click();
      await p.waitForTimeout(450);
      assert(Math.abs((await gap()) - dist) < 5);
    }
    await p.locator(".siteLine .soft").first().click();
    await p.waitForTimeout(550);
    assert((await p.locator(".placeLabel").count()) > 0);
    if (login !== "demo") {
      await p.getByText("Uredi", { exact: true }).first().click();
      await p.locator("[name=Mjesto]").fill("Graz");
      await p.locator(".cityPick button").first().click();
      await p
        .locator(".cityPick button")
        .filter({ hasText: "Graz · AT" })
        .first()
        .click();
      assert.equal(await p.locator("[name=Širina]").inputValue(), "47.06733");
      await p.getByText("Otkaži", { exact: true }).click();
    }
    await p.getByText("Sva gradilišta", { exact: true }).click();
    await p.waitForTimeout(500);
    await p.locator(".sitePin").first().click({ timeout: 3500 });
    await p.waitForSelector(".projectCard");
    await p.locator(".pdf").click();
    await p.waitForSelector(".printing input[type=date]");
    assert(!external.length);
    console.log(s.u.role, "zoom +/-, city, local layers, click OK");
  }
} finally {
  await b.close();
}
