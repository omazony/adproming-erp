export const noticeTables = [
  "account_worker(uid int primary key,worker int not null unique,foreign key(uid) references accounts(id) on delete cascade,foreign key(worker) references records(id))",
  "notice_read(uid int,event_key varchar(120),primary key(uid,event_key),foreign key(uid) references accounts(id) on delete cascade)",
];
export function notices(rows, role, worker) {
  const result = [];
  const now = new Date().toISOString().slice(0, 10);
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
        key: id + "-" + revision + "-" + section,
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
      ["Odsustva", "Radni sati"].includes(kind)
    )
      add("Za odobrenje · " + (d.Vrsta || kind), d.Od || d.Datum);
    if (role === "Standard") continue;
    if (kind === "Dokumenti" && d.Ističe && d.Ističe <= threshold)
      add((d.Ističe < now ? "Istekao · " : "Ističe · ") + d.Naziv, d.Ističe);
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
