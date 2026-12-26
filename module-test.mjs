import { chromium } from "playwright-core";
import fs from "node:fs";
import assert from "node:assert/strict";
const url = "http://127.0.0.1:3478";
const b = await chromium.launch({ channel: "msedge" });
async function login(name, pass) {
  const p = await b.newPage({ viewport: { width: 1440, height: 890 } });
  p.setDefaultTimeout(35000);
  await p.goto(url, { waitUntil: "networkidle" });
  await p.fill("[name=login]", name);
  await p.fill(
    "[name=pass]",
    pass || fs.readFileSync(".local/" + name + ".txt", "utf8"),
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
const fit = async (p) => {
  for (const width of [320, 390, 430, 768, 1440]) {
    await p.setViewportSize({ width, height: 890 });
    assert(
      await p.evaluate(() => {
        const a = document.querySelector(".plusHours").getBoundingClientRect(),
          b = document.querySelector(".plusHours svg").getBoundingClientRect();
        return (
          Math.abs(a.left + a.width / 2 - b.left - b.width / 2) < 0.5 &&
          Math.abs(a.top + a.height / 2 - b.top - b.height / 2) < 0.5 &&
          document.documentElement.scrollWidth <= innerWidth
        );
      }),
    );
  }
};
try {
  const a = await login("admin");
  const qa = "qa13-" + Date.now(),
    pw = crypto.randomUUID();
  const account = {
    kind: "Postavke",
    Korisnik: qa,
    Uloga: "Standard",
    Status: "Aktivan",
    Lozinka: pw,
  };
  const made = await api(a, "save", account);
  assert.equal(made.status(), 200);
  const id = String((await made.json()).id);
  try {
    await a.reload({ waitUntil: "networkidle" });
    const s = await load(a),
      acc = s.rows.find((r) => r.kind === "Postavke" && r.d.Korisnik === qa);

    const uid = String(acc.id);
    await a.locator("nav button").filter({ hasText: "Postavke" }).click();
    await a.locator(".permissions select").first().selectOption(uid);
    await a.locator(".moduleActions button").first().click();
    assert.equal(await a.locator(".moduleGrid .granted").count(), 1);
    await fit(a);
    {
      assert(!s.profiles.some((r) => String(r.uid) === uid));
      const version = async () =>
        (await load(a)).profiles.find((r) => String(r.uid) === uid)?.d
          .version || "";
      const change = async (mode, rights = {}) => {
        const r = await api(a, "modules", {
          uid,
          version: await version(),
          mode,
          ...rights,
        });
        assert.equal(r.status(), 200);
      };
      let created;
      try {
        a.once("dialog", (d) => d.accept());
        await a.locator(".saveModules").click();
        await a.locator(".modulePanel [role=status]").waitFor();
        const w = await login(qa, pw);
        await w.locator("h1").filter({ hasText: "Inventar" }).waitFor();
        const view = await load(w);
        assert(
          view.rows.length > 0 && view.rows.every((r) => r.kind === "Inventar"),
        );
        assert(
          view.refs.length &&
            view.refs.every(
              (r) =>
                ["Zaposleni", "Projekti"].includes(r.kind) &&
                Object.keys(r.d).length === 1,
            ),
        );
        assert(
          !view.quick &&
            !view.audit.length &&
            !view.team.length &&
            !view.goals.length &&
            !view.grants.length &&
            !view.profiles.length,
        );
        assert(view.messages.every((m) => m.kind === "Inventar"));
        assert.equal(await w.locator(".plusHours").count(), 0);
        assert(await w.getByText("+ Novi zapis", { exact: true }).isVisible());
        for (const name of [
          "Zaposleni",
          "Finansije",
          "Postavke",
          "Dokumenti",
          "Projekti",
          "Radni sati",
          "Izvještaji",
          "Kontrolna ploča",
        ]) {
          await w.locator("nav button").filter({ hasText: name }).click();
          await w.locator(".lockedModule").waitFor();
          assert(
            (await w.locator(".lockedModule").innerText()).includes(
              "kontaktirajte administratora",
            ),
          );
          assert.equal(await w.locator("tbody").count(), 0);
        }
        await w.locator("nav button").filter({ hasText: "Inventar" }).click();
        for (const width of [320, 390, 430, 768, 1440]) {
          await w.setViewportSize({ width, height: 840 });
          assert(
            await w.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth,
            ),
          );
        }
        for (const action of [
          "grant",
          "goals",
          "reviewHours",
          "submitHours",
          "assignTask",
          "modules",
          "save",
          "delete",
          "file",
          "siteStatus",
        ]) {
          const r = await api(w, action, { kind: "Postavke", id: "1" });
          assert.equal(r.status(), 403, action);
        }
        assert.equal(await w.locator(".pdf").count(), 0);
        const search = w.locator('input[placeholder^="Pretra"]');
        await search.fill("zz-no-records-qa");
        const dl = w.waitForEvent("download");
        await w.locator("button").filter({ hasText: "CSV" }).click();
        const csv = fs.readFileSync(await (await dl).path(), "utf8");
        assert.equal(csv.trim().split(/\r?\n/).length, 1);
        assert(csv.includes("Oznaka") && !csv.includes("Satnica"));
        await search.fill("");
        for (const kind of ["Dokumenti", "Refundacije", "Plate", "Zaposleni"]) {
          const record = s.rows.find((x) => x.kind === kind);
          if (record)
            assert.equal(
              (await api(w, "file", { id: String(record.id) })).status(),
              403,
            );
        }
        console.log("CSV search, PDF restrictions and private files OK");
        const other = s.rows.find((r) => r.kind === "Zaposleni");
        assert(
          [403, 404].includes(
            (await api(w, "photo", { id: String(other.id) })).status(),
          ),
        );
        const code = "QA-" + Date.now();
        const data = {
          Predmet: "DEMO QA",
          Oznaka: code,
          Grupa: "Alat",
          Status: "Slobodno",
          "Nabavna cijena EUR": "12.50",
          kind: "Inventar",
        };
        const out = await api(w, "save", data);
        assert.equal(out.status(), 200);
        created = String((await out.json()).id);
        const row = async () =>
          (await load(w)).rows.find((r) => String(r.id) === created);
        const assign = async (extra) => {
          const cur = await row();
          const saved = await api(w, "save", {
            ...data,
            ...extra,
            id: created,
            revision: String(cur.revision),
          });
          assert.equal(saved.status(), 200);
        };
        const who = String(other.id);
        assert.equal((await row()).d["Nabavna cijena EUR"], "12.50");
        const img = await (
          await import("sharp")
        )
          .default({
            create: { width: 64, height: 64, channels: 3, background: "#aff" },
          })
          .png()
          .toBuffer();
        await assign({
          Radnik: who,
          Predaja: "2025-01-01",
          photo: { name: "demo.png", mimeType: "image/png", buffer: img },
        });
        assert.equal((await api(w, "photo", { id: created })).status(), 200);
        assert.equal((await row()).d.Radnik, who);
        await assign({
          Radnik: who,
          Predaja: "2025-01-01",
          Povrat: "2025-01-02",
        });
        assert((await row()).d.Povrat);
        assert.equal(
          (
            await api(w, "delete", {
              kind: "Inventar",
              id: created,
              revision: String((await row()).revision),
              confirm: "DA",
            })
          ).status(),
          200,
        );
        created = null;
        await change("modules", { "right:Inventar": "read" });
        assert.equal((await api(w, "load")).status(), 401);
        const ro = await login(qa, pw);
        assert.equal((await api(ro, "save", data)).status(), 403);
        assert(!(await load(ro)).rows.some((r) => r.d["Nabavna cijena EUR"]));
        await change("modules");
        const blank = await login(qa, pw);
        assert.equal((await load(blank)).rows.length, 0);
        assert(await blank.locator(".lockedModule").isVisible());
        console.log(
          "Inventory only, locked modules, ACL, price, CRUD, photo, loan, return, read-only, session revocation and deny all OK",
        );
      } finally {
        if (created) {
          const rec = (await load(a)).rows.find(
            (r) => r.kind === "Inventar" && String(r.id) === created,
          );
          if (rec)
            await api(a, "delete", {
              id: created,
              kind: "Inventar",
              revision: String(rec.revision),
              confirm: "DA",
            });
        }
        await change("standard");
      }
    }
  } finally {
    const cleaned = await api(a, "save", {
      ...account,
      id,
      Lozinka: "",
      Status: "Neaktivan",
    });
    assert.equal(cleaned.status(), 200);
    console.log("QA disabled");
  }
} finally {
  await b.close();
}
