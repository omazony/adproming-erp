import { chromium } from "playwright-core";
import fs from "node:fs";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "msedge" });
const url = "http://127.0.0.1:3478";
try {
  for (const user of ["admin", "demo", "radnik"]) {
    const p = await b.newPage();
    p.setDefaultTimeout(10000);
    await p.goto(url, { waitUntil: "networkidle" });
    await p.fill("[name=login]", user);
    await p.fill(
      "[name=pass]",
      fs.readFileSync(".local/" + user + ".txt", "utf8"),
    );
    await p.click("button");
    await p.waitForSelector("main");
    const names = await p.locator("nav button:not(.group)").allTextContents();
    for (const width of [320, 360, 390, 430, 768, 1440]) {
      await p.setViewportSize({ width, height: 800 });
      for (const name of names) {
        if (width <= 900)
          await p.locator(".bar [aria-controls=modules]").click();
        await p
          .locator("nav button:not(.group)")
          .filter({ hasText: name })
          .click();
        await p
          .getByRole("heading", { level: 1, name: name.trim(), exact: true })
          .waitFor();
        if (user === "admin" && width === 390 && !name.includes("Kontrolna")) {
          const search = p.locator('input[placeholder^="Pretra"]').first();
          const csv = async () => {
            const dl = p.waitForEvent("download");
            await p
              .locator("button")
              .filter({ hasText: "CSV" })
              .first()
              .click();
            return fs
              .readFileSync(await (await dl).path(), "utf8")
              .trim()
              .split("\r\n");
          };
          const full = await csv();
          await search.fill("zz-QA-no-results-" + Date.now());
          const empty = await csv();
          await search.fill("");
          assert(
            full.length > 1 && empty.length === 1 && full[0] === empty[0],
            name,
          );
        }
        const check = async () => {
          const bad = await p.evaluate(() => [
            document.documentElement.scrollWidth - innerWidth,
            ...Array.from(document.querySelectorAll("button,input,select"))
              .filter((e) => e.offsetHeight && e.offsetHeight < 44)
              .map((e) => e.outerHTML.slice(0, 35)),
          ]);
          assert.deepEqual(bad, [0], JSON.stringify({ bad, width, name }));
        };
        await check();
        if (
          user === "admin" &&
          [320, 1440].includes(width) &&
          name.includes("Kontrolna")
        )
          await p.screenshot({ path: ".local/dash" + width + ".png" });
        if (name === "Zaposleni") {
          await p.locator(".person").first().click();
          await p.waitForSelector(".employee");
          await check();
          if (width === 390) await p.screenshot({ path: ".local/card.png" });
          await p.locator(".employee input").first().fill("2099-01-01");
          assert((await p.locator(".employee").innerText()).includes("0 h"));
          if (user === "admin") {
            await p.getByText("Uredi karton").click();
            await check();
            await p.getByText("Otkaži").click();
          }
        }
      }
      console.log(user, width, names.length);
    }
    if (user === "radnik") {
      for (const action of ["photo", "file"]) {
        const res = await p.request.post(url + "/api", {
          headers: { Origin: url },
          multipart: { action, id: "1" },
        });
        assert.equal(res.status(), 403);
      }
    }
  }
} finally {
  await b.close();
}
