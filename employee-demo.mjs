import { sample } from "./sample.mjs";
export async function employeeDemo(db) {
  if ((await db.query("select id from demo_version where id=2")).rows.length)
    return;
  const workers = (
    await db.query(
      "select id,d from records where kind='Zaposleni' and seeded order by id",
    )
  ).rows;
  const date = (n) =>
    new Date(Date.now() + 86400000 * n).toISOString().slice(0, 10);
  for (const [i, { id, d }] of workers.entries()) {
    d["Osnovna mjesečna plata EUR"] ||= String(2150 + i * 90);
    d["Satnica EUR"] ||= String(13 + i * 0.5);
    await db.query("update records set d=$1,revision=revision+1 where id=$2", [
      d,
      id,
    ]);
    for (const type of [
      "Radna dozvola",
      "Ugovor",
      ...(i % 2 ? [] : ["Radna viza"]),
    ]) {
      const doc = {
        Naziv: type + " • DEMO",
        Tip: type,
        Radnik: String(id),
        Firma: "",
        Izdano: date(-150),
        Ističe:
          type === "Ugovor"
            ? ""
            : date(95 + i * 20 + (type === "Radna viza" ? 40 : 0)),
        Status: "Važeći",
        Opis: "Ogledni dokument",
      };
      await db.query(
        "insert into records(kind,d,employee,seeded,attachment,ext) values('Dokumenti',$1,$2,true,$3,'pdf')",
        [doc, id, sample()],
      );
    }
  }
  if (workers.length) await db.query("insert into demo_version values(2)");
}
