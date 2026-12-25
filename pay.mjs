import { createHash } from "node:crypto";
import { today } from "./invoices.mjs";
const cents = (v) => Math.round(Number(v || 0) * 100);
export function balances(rows) {
  for (const { kind, d } of rows)
    if (kind === "Plate") {
      const refunds = rows
        .filter(
          (r) =>
            r.kind === "Refundacije" &&
            r.d.Radnik === d.Radnik &&
            r.d.Mjesec === d.Mjesec &&
            r.d.Status === "Odobreno",
        )
        .reduce((s, r) => s + cents(r.d["Iznos EUR"]), 0);
      const total = cents(d["Dogovoreno EUR"]) + refunds;
      d["Refundacije EUR"] = String(refunds / 100);
      d["Ukupno EUR"] = String(total / 100);
      d["Ostatak EUR"] = String((total - cents(d["Isplaćeno EUR"])) / 100);
      d.Isplata =
        d.Status === "Stornirano"
          ? "Stornirano"
          : !+d["Ostatak EUR"]
            ? "Isplaćeno"
            : +d["Isplaćeno EUR"]
              ? "Djelimično"
              : "Neisplaćeno";
    }
}
export async function validatePay(q, check, k, id, d, file, actor) {
  const rows = await q(
    "select id,kind,d from records where kind in ('Plate','Refundacije') for update",
  );
  const old = rows.find((r) => r.id === id)?.d;
  check(
    /^20\d\d-(0[1-9]|1[012])$/.test(d.Mjesec) &&
      (!old || (old.Radnik === d.Radnik && old.Mjesec === d.Mjesec)),
    "Provjerite radnika i mjesec.",
  );
  if (k === "Plate") {
    check(
      !rows.some(
        (r) =>
          r.kind === k &&
          r.id !== id &&
          r.d.Radnik === d.Radnik &&
          r.d.Mjesec === d.Mjesec,
      ),
      "Uredite postojeću isplatu za taj mjesec.",
    );
    check(
      !+d["Isplaćeno EUR"] ||
        (d.Status !== "Stornirano" &&
          d["Datum isplate"] &&
          d["Datum isplate"] <= today()),
      "Za isplatu unesite datum. Za storno vratite isplaćeno na nulu.",
    );
  } else {
    check(
      +d["Iznos EUR"] > 0 &&
        d.Datum <= today() &&
        (id ? !file?.size : file?.size > 0),
      "Obavezan je račun, pozitivan iznos i ispravan datum.",
    );
    check(
      !old ||
        ["Iznos EUR", "Datum", "Projekt", "Opis"].every((n) => old[n] === d[n]),
      "Za izmjenu podataka računa potreban je storno.",
    );
  }
  if (old) {
    const { _audit, ...before } = old;
    d._audit = JSON.stringify([
      ...JSON.parse(_audit || "[]"),
      { actor, at: new Date().toISOString(), before },
    ]);
  }
  const next = [...rows.filter((r) => r.id !== id), { kind: k, d }];
  balances(next);
  check(
    !next.some((r) => r.kind === "Plate" && +r.d["Ostatak EUR"] < 0),
    "Isplaćeno prelazi dogovorenu platu i odobrene refundacije.",
  );
}
export async function indexPay(q, id, k, d, buf) {
  await q("insert into pay_keys(item,slot,receipt) values($1,$2,$3)", [
    id,
    k === "Plate" ? d.Radnik + "-" + d.Mjesec : null,
    buf ? createHash("sha256").update(buf).digest("hex") : null,
  ]);
}
export async function payDemo(db) {
  const q = async (...args) => (await db.query(...args)).rows;
  if ((await q("select id from demo_version where id=10")).length) return;
  const workers = await q(
    "select id,d from records where kind='Zaposleni' and seeded order by id limit 2",
  );
  if (!workers.length) return;
  for (const [i, w] of workers.entries()) {
    const common = { Radnik: String(w.id), Mjesec: today().slice(0, 7) };
    for (const kind of ["Plate", "Refundacije"]) {
      const pay = kind === "Plate";
      const d = pay
        ? {
            ...common,
            "Dogovoreno EUR": w.d["Osnovna mjesečna plata EUR"] || "1850",
            "Isplaćeno EUR": i ? "0" : "500",
            "Datum isplate": i ? "" : today(),
            Status: "Aktivno",
            Napomena: "DEMO",
          }
        : {
            ...common,
            "Iznos EUR": "45.50",
            Status: i ? "Na čekanju" : "Odobreno",
            Opis: "DEMO • parking " + (i + 1),
            Datum: today(),
            Projekt: "",
          };
      const buf = pay
        ? null
        : await (
            await import("sharp")
          )
            .default(
              Buffer.from(
                '<svg width="400" height="140"><rect width="400" height="140" fill="white"/><text x="20" y="65" font-size="18">DEMO ' +
                  (i + 1) +
                  " / Parking / 45,50 EUR</text></svg>",
              ),
            )
            .png()
            .toBuffer();
      const [r] = await q(
        "insert into records(kind,d,employee,seeded,attachment,ext) values($1,$2,$3,true,$4,$5) returning id",
        [kind, d, w.id, buf, pay ? null : "png"],
      );
      await indexPay(q, r.id, kind, d, buf);
    }
  }
  await q("insert into demo_version values(10)");
}
