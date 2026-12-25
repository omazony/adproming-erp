import fs from "node:fs";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
const read = (f) => fs.readFileSync("app/" + f, "utf8");
const tones = Object.fromEntries(
  [...read("badge.tsx").matchAll(/^  "?([^":]+)"?: "(\w+)",$/gm)].map((m) => [
    m[1],
    m[2],
  ]),
);
for (const [, values] of read("schema.ts").matchAll(/Status:([^;"]+)/g)) {
  const states = values.split("|");
  for (const key of states) assert(tones[key], key);
  assert.equal(
    new Set(states.map((k) => tones[k])).size,
    states.length,
    values,
  );
}
const light = (c) =>
  c
    .match(/../g)
    .map((v) => parseInt(v, 16) / 255)
    .reduce(
      (s, v, i) =>
        s +
        [0.2126, 0.7152, 0.0722][i] *
          (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4),
      0,
    );
const palette = [
  ...read("style.css").matchAll(
    /data-tone=([^\]]+)\]\s*\{\s*--ink: #([a-f0-9]+);\s*--tint: #([a-f0-9]+)/g,
  ),
];
assert.equal(palette.length, 8);
for (const [, tone, ink, tint] of palette)
  assert((light(tint) + 0.05) / (light(ink) + 0.05) >= 4.5, tone);
console.log("schema and contrast OK");
const url = "http://127.0.0.1:3478";
const b = await chromium.launch({ channel: "msedge" });
try {
  const p = await b.newPage();
  p.setDefaultTimeout(15000);
  await p.goto(url, { waitUntil: "networkidle" });
  await p.fill("[name=login]", "admin");
  await p.fill("[name=pass]", fs.readFileSync(".local/admin.txt", "utf8"));
  await p.click("button");
  await p.waitForSelector("main");
  for (const width of [320, 360, 390, 430, 768, 900, 1024, 1440]) {
    await p.setViewportSize({ width, height: 850 });
    const hamburger = p.locator(".bar [aria-controls=modules]"),
      bell = p.locator(".bar .bell");
    if (width <= 1024) {
      const l = await bell.boundingBox(),
        r = await hamburger.boundingBox();
      assert(
        l.x < 16 &&
          r.x + r.width >= width - 16 &&
          l.height >= 44 &&
          r.height >= 44,
      );
      await bell.click();
      await p.locator(".bar .alerts header button").click();
      await hamburger.click();
      const drawer = await p.locator("aside.expanded").boundingBox();
      assert(Math.abs(drawer.x + drawer.width - width) < 1);
      await p.locator("aside .close").click();
    } else {
      assert(await p.locator("aside").isVisible());
      assert(await p.locator(".desktopBell .bell").isVisible());
    }
  }
  console.log("navigation + bell OK");
  for (const name of [
    "Zaposleni",
    "Projekti",
    "Partneri",
    "Radni sati",
    "Finansije",
    "Plate",
    "Refundacije",
    "Odsustva",
    "Zapošljavanje",
    "Zadaci",
    "Inventar",
    "Postavke",
    "Dokumenti",
  ]) {
    await p.locator("nav button:not(.group)").filter({ hasText: name }).click();
    await p.locator("tbody .statusBadge").first().waitFor();
    for (const [key, tone] of await p
      .locator(".statusBadge")
      .evaluateAll((nodes) =>
        nodes.map((x) => [x.dataset.status, x.dataset.tone]),
      ))
      assert.equal(tones[key], tone, key);
    if (name === "Finansije") {
      await p.getByRole("button", { name: "Fakture", exact: true }).click();
      await p.locator("tbody .statusBadge").first().waitFor();
    }
    for (const width of [320, 390, 430, 768, 1440]) {
      await p.setViewportSize({ width, height: 840 });
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        name + width,
      );
    }
    console.log(name, "OK");
  }
  const filter = p.locator(".docFilters select").nth(2);
  for (const label of [
    "Austrija",
    "Slovenija",
    "Bosna i Hercegovina",
    "Njemačka",
  ])
    await filter.selectOption({ label });
  await filter.selectOption("");
  await p.getByText("+ Novi zapis", { exact: true }).click();
  const form = p.locator(".overlay form");
  const field = form.locator('select[name="Država izdavanja"]');
  for (const label of ["Bosna i Hercegovina", "Njemačka"]) {
    await field.selectOption({ label });
    assert.equal(
      await form.evaluate((f) => new FormData(f).get("Država izdavanja")),
      label,
    );
  }
  await field.selectOption("__other_country");
  await form.locator('input[name="Država izdavanja"]').fill("Italija");
  assert.equal(
    await form.evaluate((f) => new FormData(f).get("Država izdavanja")),
    "Italija",
  );
  console.log("countries + custom OK");
} finally {
  await b.close();
}
