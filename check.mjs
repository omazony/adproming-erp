import sharp from "sharp";
import { chromium } from "playwright-core";
import fs from "node:fs";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "msedge" });
const url = "http://127.0.0.1:3478";
const tag = "QA " + Date.now();
async function login(user, width = 1440) {
  const p = await b.newPage({ viewport: { width, height: 900 } });
  p.setDefaultTimeout(7000);
  await p.goto(url);
  await p.waitForLoadState("networkidle");
  await p.fill("[name=login]", user);
  await p.fill(
    "[name=pass]",
    fs.readFileSync(".local/" + user + ".txt", "utf8"),
  );
  await p.click("button");
  await p.waitForSelector("main");
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  console.log(user, width, await p.locator("strong").allTextContents());
  return p;
}
const nav = async (p, name) => {
  if (await p.locator(".bar [aria-controls=modules]").isVisible())
    await p.locator(".bar [aria-controls=modules]").click();
  await p.locator("nav button").filter({ hasText: name }).click();
};
const api = (p, fields) =>
  p.request.post(url + "/api", { headers: { Origin: url }, multipart: fields });
try {
  const p = await login("admin");
  await nav(p, "Oznake");
  const row = p
    .locator("tbody tr")
    .filter({ hasText: "Otvoreno" })
    .filter({ hasText: "Zadaci" });
  const original = await row.locator("td").last().innerText();
  const rename = async (value) => {
    await row.getByText("Uredi").click();
    assert((await p.locator("[name=Modul]").getAttribute("readonly")) !== null);
    await p.fill("[name=Prikaz]", value);
    await p.getByText("Sačuvaj").click();
    await row.getByText(value, { exact: true }).waitFor();
  };
  await rename(tag);
  try {
    await p.reload({ waitUntil: "networkidle" });
    await nav(p, "Zadaci");
    await p
      .locator("tbody .statusBadge")
      .filter({ hasText: tag })
      .first()
      .waitFor();
    await p.locator("article header select").selectOption("Otvoreno");
    await p.locator("tbody tr").first().getByText("Uredi").click();
    assert.equal(
      await p.locator("[name=Status] option:checked").innerText(),
      tag,
    );
    assert.equal(await p.locator("[name=Status]").inputValue(), "Otvoreno");
    await p.getByText("Otkaži").click();
    const state = await (await api(p, { action: "load" })).json();
    assert(state.audit.some((a) => a.event.includes(tag)));
    const entry = state.rows.find(
      (r) => r.kind === "Oznake" && r.d.Prikaz === tag,
    );
    assert.equal(
      (
        await api(p, {
          action: "save",
          kind: "Oznake",
          ...entry.d,
          id: String(entry.id),
          revision: String(entry.revision),
          "Izvorni status": "U toku",
        })
      ).status(),
      400,
    );
    console.log("Oznake OK");
  } finally {
    await nav(p, "Oznake");
    await rename(original);
  }
  await nav(p, "Partneri");
  p.on("dialog", (d) => d.accept());
  await p.getByText("Novi zapis", { exact: false }).click();
  await p.fill("[name=Naziv]", tag);
  await p.getByText("Sačuvaj").click();
  await p.getByText(tag).waitFor();
  await p.locator("tr").filter({ hasText: tag }).getByText("Uredi").click();
  await p.fill("[name=Kontakt]", "Provjera");
  await p.getByText("Sačuvaj").click();
  await p.getByText("Provjera").waitFor();
  await p.getByText("Odjava").click();
  await p.waitForSelector("[name=login]");
  assert.equal((await api(p, { action: "load" })).status(), 401);
  const m = await login("admin", 390);
  await nav(m, "Partneri");
  await m.fill('[placeholder="Pretraži evidenciju"]', tag);
  await m.getByText("Provjera").waitFor();
  m.on("dialog", (d) => d.accept());
  await m.getByText("Obriši").click();
  await m.getByText(tag).waitFor({ state: "detached" });
  await nav(m, "Izvještaji");
  const dl = m.waitForEvent("download");
  await m.getByText("CSV ↓").click();
  const csv = fs.readFileSync(await (await dl).path(), "utf8");

  const { rows } = await (await api(m, { action: "load" })).json();
  for (const item of rows.filter((r) =>
    ["Projekti", "Zaposleni"].includes(r.kind),
  )) {
    const project = item.kind === "Projekti",
      ref = project ? "Projekt" : "Radnik",
      name = item.d[project ? "Naziv" : "Ime i prezime"];
    const linked = rows.filter((x) => x.d[ref] === String(item.id));
    const total = (key, filter) =>
      String(
        linked
          .filter(filter)
          .reduce((n, r) => n + Math.round(Number(r.d[key]) * 100), 0) / 100,
      );
    const hours = (x) => x.kind === "Radni sati";
    const cells = [
      ref,
      name,
      total("Sati", hours),
      total("Sati", (x) => hours(x) && x.d.Status === "Odobreno"),
    ];
    if (project) {
      const sums = ["Prihod", "Trošak"].map((t) =>
        total("Iznos EUR", (x) => x.kind === "Finansije" && x.d.Tip === t),
      );
      cells.push(
        ...sums,
        String(Math.round((Number(sums[0]) - Number(sums[1])) * 100) / 100),
        item.d["Vrijednost EUR"],
        item.d["Plan EUR"],
      );
    }
    assert(
      csv.includes(
        cells.map((v) => '"' + v.replaceAll('"', '""') + '"').join(";"),
      ),
      "CSV " + ref + " #" + item.id,
    );
  }
  console.log("CRUD, CSV, persistence OK");
  for (const kind of new Set(rows.map((x) => x.kind))) {
    if (["Postavke", "Oznake"].includes(kind)) continue;
    if (["Plate", "Refundacije"].includes(kind)) continue;
    const row = rows.find((x) => x.kind === kind);
    const data = { action: "save", kind, ...row.d };
    for (const n in data) if (n.startsWith("_")) delete data[n];
    if (kind === "Radni sati") data.Datum = "2016-05-15";
    if (kind === "Finansije") data.Faktura = "QA-" + Date.now();
    if (kind === "Odsustva") Object.assign(data, { Status: "Odbijeno" });
    if (kind === "Inventar")
      Object.assign(data, {
        Oznaka: tag,
        "Serijski broj": tag,
        Registracija: "",
        VIN: "",
      });
    if (kind === "Dokumenti") {
      const file = {
        name: "test.png",
        mimeType: "image/png",
        buffer: await sharp({
          create: { width: 8, height: 8, channels: 3, background: "#1e5185" },
        })
          .png()
          .toBuffer(),
      };
      assert.equal(
        (
          await api(m, { ...data, file: { ...file, name: "bad.pdf" } })
        ).status(),
        400,
      );
      const paper = await b.newPage();
      await paper.setContent("<h1>DEMO QA</h1>");
      const pdf = await paper.pdf({ format: "A4" });
      await paper.close();
      for (const extra of [
        { name: "qa.pdf", mimeType: "application/pdf", buffer: pdf },
        {
          name: "qa.jpg",
          mimeType: "image/jpeg",
          buffer: await sharp(file.buffer).jpeg().toBuffer(),
        },
      ]) {
        const result = await (await api(m, { ...data, file: extra })).json();
        assert(result.id);
        const id = String(result.id);
        try {
          const response = await api(m, { action: "file", id });
          assert.match(response.headers()["cache-control"], /no-store/);
          assert.deepEqual(await response.body(), extra.buffer);
        } finally {
          assert(
            (
              await api(m, {
                action: "delete",
                kind,
                id,
                revision: "1",
                confirm: "DA",
              })
            ).ok(),
          );
        }
      }
      data.file = file;
    }
    const result = await (await api(m, data)).json();
    assert(result.id, kind + JSON.stringify(result));
    const id = String(result.id);
    if (data.file)
      assert.deepEqual(
        await (await api(m, { action: "file", id })).body(),
        data.file.buffer,
      );
    assert((await api(m, { ...data, id, revision: "1" })).ok());
    assert(
      (
        await api(m, {
          action: "delete",
          kind,
          id,
          revision: "2",
          confirm: "DA",
        })
      ).ok(),
    );
    const state = await (await api(m, { action: "load" })).json();
    assert(!state.rows.some((x) => String(x.id) === id && x.kind === kind));
    assert(
      state.audit.filter((x) => x.event.includes(kind + " #" + id)).length >= 3,
    );
    console.log(kind, "CRUD+audit OK");
  }
  const partner = rows.find(
    (r) =>
      r.kind === "Partneri" && rows.some((x) => x.d.Naručilac === String(r.id)),
  );
  assert.equal(
    (
      await api(m, {
        action: "delete",
        kind: partner.kind,
        id: String(partner.id),
        revision: String(partner.revision),
        confirm: "DA",
      })
    ).status(),
    400,
  );
  for (const user of ["demo", "radnik"]) {
    const page = await login(user, 768);
    assert.equal(
      (await api(page, { action: "save", kind: "Partneri" })).status(),
      403,
    );
    const view = await (await api(page, { action: "load" })).json();
    assert(
      !view.rows.some(
        (x) =>
          x.kind === "Postavke" ||
          (user === "radnik" && (x.kind === "Finansije" || x.d["Plan EUR"])),
      ),
    );
  }
  console.log("RBAC OK");
} finally {
  await b.close();
}
