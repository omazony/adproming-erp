import { chromium } from "playwright-core";
import fs from "node:fs";
import assert from "node:assert/strict";
const url = "http://127.0.0.1:3478";
const b = await chromium.launch({ channel: "msedge" });
async function login(name) {
  const p = await b.newPage({ viewport: { width: 1440, height: 890 } });
  p.setDefaultTimeout(15000);
  await p.goto(url, { waitUntil: "networkidle" });
  await p.fill("[name=login]", name);
  await p.fill(
    "[name=pass]",
    fs.readFileSync(".local/" + name + ".txt", "utf8"),
  );
  await p.click("button");
  await p.waitForSelector("main");
  return p;
}
const api = (p, action, data = {}) =>
  p.request.post(url + "/api", {
    headers: { Origin: url },
    multipart: { action, ...data },
  });
const load = async (p) => (await api(p, "load")).json();
try {
  const a = await login("admin");
  const s = await load(a);
  const form = a.locator(".hourForm"),
    close = async () => form.locator("header button").click();
  const option = s.quick.options[0],
    person = option.id,
    site = option.sites[0].id;
  for (const width of [320, 390, 430, 768, 1440]) {
    await a.setViewportSize({ width, height: 800 });
    const plus = await a.locator(".plusHours").boundingBox(),
      queue = await a.locator(".reviewHours").boundingBox();
    assert(plus.x > queue.x + queue.width);
    await a.locator(".plusHours").click();
    await form.locator("[name=Radnik]").selectOption(person);
    await form.locator("[name=Projekt]").selectOption(site);
    await form.locator("[name=Vrsta]").selectOption("Prekovremeni");
    assert.equal(await form.getByText("Odobri", { exact: true }).count(), 0);
    assert(
      await form
        .locator("form")
        .evaluate((f) => f.scrollWidth <= f.clientWidth + 1),
    );
    await close();
    await a.locator(".reviewHours").click();
    assert.equal(await form.locator("[name=Radnik]").count(), 0);
    assert(
      await form
        .locator("form")
        .evaluate((f) => f.scrollWidth <= f.clientWidth + 1),
    );
    await close();
  }
  console.log("Entry and approval separated on 5 widths OK");

  const w = await login("radnik");
  const data = await load(w);
  assert.equal(
    await w.locator(".reviewHours").count(),
    Number(data.quick.canReview),
  );
  await w.locator(".plusHours").click();
  assert.equal(
    await w
      .locator('.hourForm select[name=Radnik] option:not([value=""])')
      .count(),
    data.quick.options.length,
  );
  console.log("Standard permissions OK");
} finally {
  await b.close();
}
