import fs from "node:fs";
import { chromium } from "playwright-core";
import sharp from "sharp";
import assert from "node:assert/strict";
const url = "http://127.0.0.1:3478";
const b = await chromium.launch({ channel: "msedge" });
try {
  for (const user of ["admin", "demo", "radnik"]) {
    const p = await b.newPage({ viewport: { width: 390, height: 800 } });
    const api = async (multipart) =>
      p.request.post(url + "/api", { headers: { Origin: url }, multipart });
    await p.goto(url, { waitUntil: "networkidle" });
    await p.fill("[name=login]", user);
    await p.fill(
      "[name=pass]",
      fs.readFileSync(".local/" + user + ".txt", "utf8"),
    );
    await p.click("button");
    await p.waitForSelector("main", { timeout: 30000 }).catch(async () => {
      throw Error(await p.locator("[role=alert]").innerText());
    });
    const { rows, u } = await (await api({ action: "load" })).json();
    console.log(user, u.role);
    if (user !== "admin") {
      assert(
        !JSON.stringify(rows).includes("Satnica EUR") &&
          !JSON.stringify(rows).includes("Nabavna cijena EUR"),
      );
      continue;
    }
    const nav = async (name) => {
      if (await p.locator(".bar [aria-controls=modules]").isVisible())
        await p.click(".bar [aria-controls=modules]");
      await p
        .locator("nav button:not(.group)")
        .filter({ hasText: name })
        .click();
    };
    for (const width of [320, 1440]) {
      await p.setViewportSize({ width, height: 800 });
      for (const kind of ["Zaposleni", "Projekti"]) {
        await nav(kind);
        await p.click(".pdf");
        for (const detail of [0, 1]) {
          if (detail)
            await p.locator(".tools select").nth(1).selectOption({ index: 1 });
          for (const input of await p
            .locator(".tools input[type=checkbox]")
            .all())
            if (!(await input.isChecked())) await input.check();
          const text = await p.locator(".paper").innerText();
          const target = detail
            ? await p.locator(".tools select").nth(1).inputValue()
            : "";
          const link = kind === "Zaposleni" ? "Radnik" : "Projekt";
          const ids = new Set(
            rows
              .filter(
                (r) => r.kind === kind && (!target || String(r.id) === target),
              )
              .map((r) => String(r.id)),
          );
          const total =
            rows
              .filter((r) => r.kind === "Radni sati" && ids.has(r.d[link]))
              .reduce((n, r) => n + Math.round(Number(r.d.Sati) * 100), 0) /
            100;
          assert(
            text.includes(new Intl.NumberFormat("de-DE").format(total) + " h"),
            "Neispravan zbir sati",
          );
          assert(
            await p
              .locator(".printing")
              .evaluate((x) => x.scrollWidth <= x.clientWidth),
          );
          const buf = await p.pdf({
            format: "A4",
            preferCSSPageSize: true,
            printBackground: true,
          });
          assert(buf.toString("ascii", 0, 4) === "%PDF" && buf.length > 12000);
          console.log(width, kind, detail, buf.length);
        }
        await p.locator(".tools header button").click();
      }
    }
    await nav("Inventar");
    for (const t of ["Alat", "Radna oprema", "Vozila"]) {
      await p.locator(".tabs button").filter({ hasText: t }).click();
      await p.waitForSelector(".person");
    }
    await p.locator(".person").first().click();
    await p.waitForSelector(".vehicle");
    assert(
      (await p.locator(".vehicle").innerText()).includes("Istek registracije"),
    );
    const workers = rows.filter((r) => r.kind === "Zaposleni");
    const tag = "QA" + Date.now();
    const data = {
      action: "save",
      kind: "Inventar",
      Predmet: tag,
      Grupa: "Vozila",
      Status: "U upotrebi",
      Oznaka: tag,
      "Serijski broj": "S" + tag,
      Registracija: "R" + tag,
      Predaja: "2026-01-01",
      Radnik: String(workers[0].id),
      "Nabavna cijena EUR": "500",
    };
    const race = await Promise.all([
      api(data),
      api({
        ...data,
        Oznaka: tag.toLowerCase(),
        Radnik: String(workers[1].id),
      }),
    ]);
    assert.deepEqual(race.map((x) => x.status()).sort(), [200, 400]);
    const id = String((await race.find((x) => x.ok()).json()).id);
    let rev = 1;
    try {
      for (const field of ["Oznaka", "Serijski broj", "Registracija"]) {
        const bad = {
          ...data,
          Oznaka: "b" + tag,
          "Serijski broj": "c" + tag,
          Registracija: "d" + tag,
          [field]: data[field].toLowerCase() + "-",
        };
        assert.equal((await api(bad)).status(), 400);
      }
      const current = (await (await api({ action: "load" })).json()).rows.find(
        (r) => r.kind === "Inventar" && String(r.id) === id,
      );
      const next = String(
        workers.find((w) => String(w.id) !== current.d.Radnik).id,
      );
      const change = async (extra) =>
        api({ ...data, id, revision: String(rev), ...extra });
      assert.equal((await change({ Radnik: next })).status(), 400);
      assert.equal(
        (
          await change({ Radnik: current.d.Radnik, Povrat: "2026-02-01" })
        ).status(),
        200,
      );
      rev++;
      const photo = {
        name: "demo.png",
        mimeType: "image/png",
        buffer: await sharp({
          create: { width: 24, height: 24, channels: 3, background: "#1e5185" },
        })
          .png()
          .toBuffer(),
      };
      assert.equal(
        (await change({ Radnik: next, Predaja: "2026-03-01", photo })).status(),
        200,
      );
      rev++;
      assert.equal((await api({ action: "photo", id })).status(), 200);
      await p.reload({ waitUntil: "networkidle" });
      await nav("Zaposleni");
      await p
        .locator(".person")
        .filter({
          hasText: workers.find((w) => String(w.id) === next).d[
            "Ime i prezime"
          ],
        })
        .click();
      await p.locator(".employee button").filter({ hasText: tag }).click();
      await p.waitForSelector(".vehicle img");
      console.log("inventory race, return, photo and link OK");
    } finally {
      console.log(
        "cleanup",
        (
          await api({
            action: "delete",
            kind: "Inventar",
            id,
            revision: String(rev),
            confirm: "DA",
          })
        ).status(),
      );
    }
  }
} finally {
  await b.close();
}
