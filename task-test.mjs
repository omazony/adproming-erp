import { chromium } from "playwright-core";
import fs from "node:fs";
import assert from "node:assert/strict";
const url = "http://127.0.0.1:3478";
const b = await chromium.launch({ channel: "msedge" });
const p = await b.newPage({ viewport: { width: 390, height: 800 } });
const api = async (multipart) =>
  p.request.post(url + "/api", { headers: { Origin: url }, multipart });
const tag = "QA" + Date.now(),
  ids = [];
const rows = async () => (await (await api({ action: "load" })).json()).rows;
const nav = async (name) => {
  await p.click(".bar [aria-controls=modules]");
  await p.locator("nav button:not(.group)").filter({ hasText: name }).click();
};
try {
  await p.goto(url, { waitUntil: "networkidle" });
  await p.fill("[name=login]", "admin");
  await p.fill("[name=pass]", fs.readFileSync(".local/" + "admin.txt", "utf8"));
  await p.click("button");
  await p.waitForSelector("main");
  const state = await rows();
  const task = state.find((r) => r.kind === "Zadaci");
  const data = {
    ...task.d,
    kind: "Zadaci",
    action: "save",
    Status: "Otvoreno",
    Zadatak: tag,
    Rok: "2020-01-01",
  };
  const id = String((await (await api(data)).json()).id);
  ids.push(id);
  const get = async () =>
    (await rows()).find((x) => x.kind === "Zadaci" && String(x.id) === id).d;
  const start = await get();
  assert(start._assigned && !start._completed);
  await p.reload({ waitUntil: "networkidle" });
  await nav("Zadaci");
  await p.fill('[placeholder="Pretraži evidenciju"]', tag);
  assert((await p.locator(".taskStats").innerText()).includes("kasne 1"));
  assert((await api({ ...data, id, revision: "1", Status: "Završeno" })).ok());
  const done = await get();
  assert(done._completed && done._assigned === start._assigned);
  assert(
    (
      await api({
        ...data,
        id,
        revision: "2",
        Radnik: String(
          state.find(
            (x) => x.kind === "Zaposleni" && String(x.id) !== task.d.Radnik,
          ).id,
        ),
      })
    ).ok(),
  );
  const reassigned = await get();
  assert(!reassigned._completed && reassigned._assigned !== start._assigned);
  for (const [i, Status] of [
    "U upotrebi",
    "Slobodno",
    "Van upotrebe",
  ].entries()) {
    const item = {
      kind: "Inventar",
      action: "save",
      Grupa: "Alat",
      Status,
      Predmet: tag + i,
      Oznaka: tag + i,
      Radnik: i ? "" : task.d.Radnik,
      Predaja: i ? "" : "2020-01-01",
    };
    const res = await api(item);
    assert(res.ok());
    ids.push(String((await res.json()).id));
  }
  await p.reload({ waitUntil: "networkidle" });
  await nav("Inventar");
  await p.locator(".tabs button").filter({ hasText: "Alat" }).click();
  await p.fill('[placeholder="Pretraži evidenciju"]', tag);
  const colors = await p
    .locator(".assetBadge")
    .evaluateAll((nodes) =>
      nodes.map((el) => getComputedStyle(el).backgroundColor),
    );
  assert.equal(new Set(colors).size, 3);
  await p.locator("tbody").screenshot({ path: ".local/badges.png" });
  console.log("Assignment timestamps, deadline and 3 badges OK");
} finally {
  for (const r of (await rows()).filter(
    (x) =>
      ids.includes(String(x.id)) && ["Zadaci", "Inventar"].includes(x.kind),
  ))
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
  await b.close();
}
