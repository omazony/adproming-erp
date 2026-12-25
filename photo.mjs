import fs from "node:fs";
import { chromium } from "playwright-core";
import sharp from "sharp";
import assert from "node:assert/strict";
const url = "http://127.0.0.1:3478";
const b = await chromium.launch({ channel: "msedge" });
const p = await b.newPage({ viewport: { width: 360, height: 720 } });
const request = async (fields) =>
  p.request.post(url + "/api", { headers: { Origin: url }, multipart: fields });
let id;
try {
  await p.goto(url, { waitUntil: "networkidle" });
  await p.fill("[name=login]", "admin");
  await p.fill("[name=pass]", fs.readFileSync(".local/" + "admin.txt", "utf8"));
  await p.click("button");
  await p.waitForSelector("main");
  const rows = (await (await request({ action: "load" })).json()).rows;
  const project = rows.find((r) => r.kind === "Projekti");
  const name = "QA " + Date.now();
  const d = {
    "Ime i prezime": name,
    Pozicija: "Monter",
    "Zaposlen od": "2026-01-01",
    Status: "Aktivan",
    Projekt: String(project.id),
  };
  id = String(
    (await (await request({ action: "save", kind: "Zaposleni", ...d })).json())
      .id,
  );
  await p.reload({ waitUntil: "networkidle" });
  await p.locator(".bar [aria-controls=modules]").click();
  await p.locator("nav button").filter({ hasText: "Zaposleni" }).click();
  await p.locator(".person").filter({ hasText: name }).click();
  for (const format of ["png", "jpeg", "webp", "remove"]) {
    await p.getByText("Uredi karton").click();
    if (format === "remove") await p.check("[name=removePhoto]");
    else {
      const buffer = await sharp({
        create: {
          width: 48,
          height: 48,
          channels: 3,
          background: format === "png" ? "#1e5185" : "#b21419",
        },
      })
        .toFormat(format)
        .toBuffer();
      await p.setInputFiles("[name=photo]", {
        buffer,
        mimeType: "image/" + format,
        name: "avatar." + format,
      });
    }
    if (format === "png") await p.selectOption("[name=Projekt]", "");
    if (format === "webp")
      await p.selectOption("[name=Projekt]", String(project.id));
    await p.locator("footer button").first().click();
    await p.waitForSelector("footer", { state: "detached", timeout: 10000 });
    if (format === "png")
      assert(
        (await p.locator(".employee").innerText()).includes("Nije raspoređen"),
      );
    if (format !== "remove") await p.waitForSelector(".employee img");
    const response = await request({ action: "photo", id });
    assert.equal(response.status(), format === "remove" ? 404 : 200);
    console.log(format, "OK");
  }
} finally {
  if (id) {
    const row = (await (await request({ action: "load" })).json()).rows.find(
      (r) => r.kind === "Zaposleni" && String(r.id) === id,
    );
    if (row && row.d["Ime i prezime"].startsWith("QA "))
      console.log(
        "cleanup",
        (
          await request({
            action: "delete",
            kind: "Zaposleni",
            id,
            revision: String(row.revision),
            confirm: "DA",
          })
        ).status(),
      );
  }
  await b.close();
}
