export async function taskDemo(db) {
  if ((await db.query("select id from demo_version where id=7")).rows.length)
    return;
  const rows = (
    await db.query(
      "select id,d from records where kind='Zadaci' and seeded order by id",
    )
  ).rows;
  if (!rows.length) return;
  for (const [i, { id, d }] of rows.entries()) {
    if (d._assigned !== undefined) continue;
    d._assigned = new Date(Date.now() - (i + 2) * 86400000).toISOString();
    d._completed =
      d.Status === "Završeno"
        ? new Date(Date.now() - 86400000).toISOString()
        : "";
    await db.query("update records set d=$1,revision=revision+1 where id=$2", [
      d,
      id,
    ]);
  }
  await db.query("insert into demo_version values(7)");
}
