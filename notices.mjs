import { today } from "./invoices.mjs";
export const noticeTables = [
  "pay_keys(item int primary key,slot varchar(80) unique,receipt char(64) unique,foreign key(item) references records(id) on delete cascade)",
  "account_worker(uid int primary key,worker int not null unique,foreign key(uid) references accounts(id) on delete cascade,foreign key(worker) references records(id))",
  "notice_read(uid int,event_key varchar(120),primary key(uid,event_key),foreign key(uid) references accounts(id) on delete cascade)",
];
export function notices(rows, role, worker, now = today()) {
  const result = [];
  const docLimit = new Date(Date.parse(now) + 60 * 86400000)
    .toISOString()
    .slice(0, 10);
  const threshold = new Date(Date.now() + 90 * 86400000)
    .toISOString()
    .slice(0, 10);
  for (const { kind, id, d, revision } of rows) {
    const add = (title, date, section = 0) =>
      result.push({
        kind,
        id,
        title,
        date,
        key:
          kind === "Dokumenti"
            ? "doc-" + id + "-" + d.Ističe
            : id + "-" + revision + "-" + section,
      });
    if (
      kind === "Zadaci" &&
      d.Status !== "Završeno" &&
      (role === "Admin" || (worker && String(worker) === d.Radnik))
    )
      add("Zadatak · " + d.Zadatak, d.Rok);
    if (
      role === "Admin" &&
      d.Status === "Na čekanju" &&
      ["Odsustva", "Refundacije"].includes(kind)
    )
      add("Za odobrenje · " + (d.Vrsta || kind), d.Od || d.Datum);
    if (role === "Standard") continue;
    if (kind === "Dokumenti" && d.Ističe && d.Ističe <= docLimit)
      add(
        (d.Ističe < now ? "Istekao · " : "Ističe · ") +
          [
            d.Naziv,
            d.Tip,
            rows.find(
              (w) => w.kind === "Zaposleni" && String(w.id) === d.Radnik,
            )?.d["Ime i prezime"] || d.Firma,
          ]
            .filter(Boolean)
            .join(" · "),
        d.Ističe,
      );
    if (kind === "Inventar")
      for (const [i, k] of [
        "Istek registracije",
        "Istek osiguranja",
        "Sljedeći servis",
        "Kalibracija",
      ].entries())
        if (d[k] && d[k] <= threshold) add(k + " · " + d.Oznaka, d[k], i);
  }
  return result.sort((a, b) => a.date.localeCompare(b.date));
}
