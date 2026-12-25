export const today = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Sarajevo" }).format(
    new Date(),
  );
export function invoice(d, now = today()) {
  const total = Math.round(Number(d["Iznos EUR"] || 0) * 100);
  const paid = d["Plaćeno EUR"]
    ? Math.round(Number(d["Plaćeno EUR"]) * 100)
    : d.Status === "Plaćeno"
      ? total
      : 0;
  const days = Math.floor((Date.parse(now) - Date.parse(d.Datum)) / 86400000);
  const rest = total - paid;
  return {
    total,
    paid,
    rest,
    days,
    late: days > 30 && rest > 0,
    status: !rest ? "Plaćeno" : paid ? "Djelimično plaćeno" : "Neplaćeno",
  };
}
export function invoiceNotices(rows, role, worker, linked) {
  const projects = new Map(
    rows.filter((r) => r.kind === "Projekti").map((r) => [String(r.id), r]),
  );
  return rows
    .filter((r) => r.kind === "Finansije" && r.d.Faktura && invoice(r.d).late)
    .flatMap((r) => {
      const site = projects.get(r.d.Projekt);
      if (!site) return [];
      const owner = site.d.Odgovorni;
      const assigned = linked.includes(owner);
      if (role !== "Admin" && (!worker || String(worker) !== owner)) return [];
      const restricted = role === "Standard";
      return [
        {
          kind: restricted ? "Projekti" : "Finansije",
          id: restricted ? site.id : r.id,
          title: restricted
            ? "Provjerite obavezu projekta · " + site.d.Naziv
            : "Faktura " +
              r.d.Faktura +
              " · " +
              site.d.Naziv +
              (assigned ? "" : " · Odgovorni nema povezan račun"),
          date: r.d.Datum,
          key: "invoice-" + r.id + "-" + r.d.Datum,
        },
      ];
    });
}
export async function invoiceDemo(db) {
  if ((await db.query("select id from demo_version where id=8")).rows.length)
    return;
  const sites = (
    await db.query("select id,d from records where kind='Projekti' and seeded")
  ).rows;
  if (!sites.length) return;
  for (const site of sites) {
    const [worker] = (
      await db.query(
        "select id from records where kind='Zaposleni' and seeded and project=$1 order by id",
        [site.id],
      )
    ).rows;
    if (worker && !site.d.Odgovorni) {
      site.d.Odgovorni = String(worker.id);
      await db.query(
        "update records set d=$1,employee=$2,revision=revision+1 where id=$3",
        [site.d, worker.id, site.id],
      );
    }
  }
  for (const { id, d } of (
    await db.query(
      "select id,d from records where kind='Finansije' and seeded order by id",
    )
  ).rows) {
    if (!d.Faktura || d["Plaćeno EUR"] !== undefined) continue;
    const site = sites.find((s) => String(s.id) === d.Projekt);
    d.Partner = site?.d.Naručilac || "";
    d["Plaćeno EUR"] =
      d.Status === "Plaćeno"
        ? d["Iznos EUR"]
        : d.Status === "Dospjelo"
          ? "300"
          : "0";
    if (d.Status === "Dospjelo")
      d.Datum = new Date(Date.parse(today()) - 40 * 86400000)
        .toISOString()
        .slice(0, 10);
    d["Dospijeće"] = new Date(Date.parse(d.Datum) + 28 * 86400000)
      .toISOString()
      .slice(0, 10);
    await db.query(
      "update records set d=$1,partner=$2,revision=revision+1 where id=$3",
      [d, d.Partner || null, id],
    );
  }
  await db.query("insert into demo_version values(8)");
}
