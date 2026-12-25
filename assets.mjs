export const assetTable =
  "asset_keys(item int primary key,code varchar(100) unique not null,serial_no varchar(100) unique,plate varchar(100) unique,vin varchar(17) unique,holder int,foreign key(item) references records(id) on delete cascade,foreign key(holder) references records(id))";
export function normalize(value) {
  return (
    value
      ?.normalize("NFKC")
      .toUpperCase()
      .replace(/[\s.\-/]+/gu, "") || null
  );
}
export async function indexAsset(db, id, d) {
  const keys = ["Oznaka", "Serijski broj", "Registracija", "VIN"].map((n) =>
    normalize(d[n]),
  );
  if (!keys[0] || keys.some((x) => x && x.length > 100))
    throw Error("!Provjerite šifru ili serijski broj.");
  await db.query("delete from asset_keys where item=$1", [id]);
  await db.query(
    "insert into asset_keys(item,code,serial_no,plate,vin,holder) values($1,$2,$3,$4,$5,$6)",
    [id, ...keys, d.Povrat ? null : d.Radnik || null],
  );
}
export async function migrateAssets(db) {
  if ((await db.query("select id from demo_version where id=4")).rows.length)
    return;
  const items = (
    await db.query(
      "select id,d,seeded from records where kind='Inventar' order by id",
    )
  ).rows;
  for (const [i, { id, d, seeded }] of items.entries()) {
    if (seeded) {
      d["Nabavna cijena EUR"] ||= String(
        ({ Vozila: 24000, Alat: 340, "Radna oprema": 55 }[d.Grupa] || 50) +
          i * 5,
      );
      d["Datum nabavke"] ||= new Date(Date.now() - 86400000 * (600 + i))
        .toISOString()
        .slice(0, 10);
      if (d.Povrat) d.Status = "Slobodno";
      await db.query(
        "update records set d=$1,revision=revision+1 where id=$2",
        [d, id],
      );
    }
    await indexAsset(db, id, d);
  }
  await db.query("insert into demo_version values(4)");
}
