export async function leaveDemo(db) {
  if ((await db.query("select id from demo_version where id=6")).rows.length)
    return;
  const year = new Date().getFullYear();
  const requests = (
    await db.query("select id,d from records where kind='Odsustva' and seeded")
  ).rows;
  for (const { id, d } of (
    await db.query("select id,d from records where kind='Zaposleni' and seeded")
  ).rows) {
    d._fund = JSON.stringify({
      [year]: 160,
      [year + 1]: 160,
      ...JSON.parse(d._fund || "{}"),
    });
    await db.query("update records set d=$1,revision=revision+1 where id=$2", [
      d,
      id,
    ]);
  }
  for (const { id, d } of requests)
    if (d.Vrsta === "Godišnji" && !d._days) {
      d._days = JSON.stringify({ [d.Od]: 8, [d.Do]: 4 });
      await db.query(
        "update records set d=$1,revision=revision+1 where id=$2",
        [d, id],
      );
    }
  await db.query("insert into demo_version values(6)");
}
