import { chromium } from "playwright-core";
import fs from "node:fs";
import assert from "node:assert/strict";
const url = "http://127.0.0.1:3478";
const b = await chromium.launch({ channel: "msedge" });
const p = await b.newPage({ viewport: { width: 360, height: 720 } });
const api = async (multipart) =>
  p.request.post(url + "/api", { headers: { Origin: url }, multipart });
const tag = "QA " + Date.now();
let id;
try {
  await p.goto(url, { waitUntil: "networkidle" });
  await p.fill("[name=login]", "admin");
  await p.fill("[name=pass]", fs.readFileSync(".local/" + "admin.txt", "utf8"));
  await p.click("button");
  await p.waitForSelector("main");
  id = String(
    (
      await (
        await api({
          action: "save",
          kind: "Zaposleni",
          "Ime i prezime": tag,
          "Zaposlen od": "2025-01-01",
          Pozicija: "Test",
          Status: "Aktivan",
          _fund: '{"2030":8,"2031":4}',
        })
      ).json()
    ).id,
  );
  const row = {
    action: "save",
    kind: "Odsustva",
    Radnik: id,
    Vrsta: "Godišnji",
    Od: "2030-12-31",
    Do: "2031-01-01",
    Status: "Odobreno",
    _days: '{"2030-12-31":8,"2031-01-01":2.5}',
  };
  const create = async (day) =>
    api({ ...row, Od: day, Do: day, _days: JSON.stringify({ [day]: 8 }) });
  const saved = await api(row);
  assert.equal(saved.status(), 200);
  const change = async (revision, Status) =>
    api({
      ...row,
      id: String((await saved.json()).id),
      revision: String(revision),
      Status,
    });
  assert.equal((await change(1, "Odobreno")).status(), 200);
  assert.equal((await create("2030-11-01")).status(), 400);
  assert.equal((await api(row)).status(), 400);
  await p.reload({ waitUntil: "networkidle" });
  await p.click(".bar [aria-controls=modules]");
  await p.locator("nav button").filter({ hasText: "Zaposleni" }).click();
  await p.locator(".person").filter({ hasText: tag }).click();
  const text = await p.locator(".employee").innerText();
  assert(
    text.includes("2030 · Preostalo 0 h") &&
      text.includes("2031 · Preostalo 1.5 h"),
  );
  assert.equal((await change(2, "Odbijeno")).status(), 200);
  assert.equal((await change(3, "Odobreno")).status(), 200);
  assert.equal((await change(4, "Poništeno")).status(), 200);
  assert.deepEqual(
    (await Promise.all([create("2030-11-01"), create("2030-11-02")]))
      .map((r) => r.status())
      .sort(),
    [200, 400],
  );
  console.log("Annual balance, year split, cancellation, concurrency OK");
} finally {
  if (id) {
    const rows = (await (await api({ action: "load" })).json()).rows;
    for (const r of rows
      .filter(
        (r) =>
          (r.kind === "Odsustva" && r.d.Radnik === id) ||
          (r.kind === "Zaposleni" && r.d["Ime i prezime"] === tag),
      )
      .sort((x, y) => y.id - x.id))
      assert(
        (
          await api({
            action: "delete",
            kind: r.kind,
            id: String(r.id),
            revision: String(r.revision),
            confirm: "DA",
          })
        ).ok(),
      );
  }
  await b.close();
}
