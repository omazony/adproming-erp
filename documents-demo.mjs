import { sample } from "./sample.mjs";
export async function migrateDocs(db) {
  if ((await db.query("select id from demo_version where id=5")).rows.length)
    return;
  const workers = (
    await db.query(
      "select id,d from records where kind='Zaposleni' and seeded order by id",
    )
  ).rows;
  if (!workers.length) return;
  const date = (i) =>
    new Date(Date.now() + 86400000 * i).toISOString().slice(0, 10);
  const types = [
    "Enotna dozvola (Slovenija)",
    "Boravišna dozvola",
    "Aneks",
    "Identifikacijski dokument",
    "Sigurnosna potvrda",
    "Ostalo",
    "Potvrda o upućivanju",
  ];
  for (const [i, Tip] of types.entries()) {
    const w = workers[i % workers.length],
      project = w.d.Projekt || "";
    const d = {
      Naziv: Tip + " · DEMO",
      Tip,
      Radnik: String(w.id),
      Projekt: project,
      "Država izdavanja": i === 5 ? "Austrija" : "Slovenija",
      "Broj dokumenta": "TEST-DOC-" + i,
      Firma: "",
      Izdano: date(-150),
      Ističe: i === 2 ? "" : date([-3, 12, 0, 48, 72, 100, 83][i]),
      Status: i === 0 ? "Istekao" : "Važeći",
      Opis: "Izmišljeni primjer za pregled",
    };
    await db.query(
      "insert into records(kind,d,employee,project,seeded,attachment,ext) values('Dokumenti',$1,$2,$3,true,$4,'pdf')",
      [d, w.id, project || null, sample()],
    );
  }
  await db.query("insert into demo_version values(5)");
}
