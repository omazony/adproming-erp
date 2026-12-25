export async function mapDemo(db) {
  if ((await db.query("select id from demo_version where id=9")).rows.length)
    return;
  const sites = (
    await db.query("select id,d from records where kind='Projekti' and seeded")
  ).rows;
  for (const { id, d } of sites) {
    const point = {
      Graz: ["47.069", "15.44"],
      Ulm: ["48.40", "9.99"],
      Celje: ["46.24", "15.27"],
    }[d.Mjesto];
    if (point && !d.Širina && !d.Dužina) {
      d.Širina = point[0];
      d.Dužina = point[1];
      await db.query(
        "update records set d=$1,revision=revision+1 where id=$2",
        [d, id],
      );
    }
  }
  if (sites.length) await db.query("insert into demo_version values(9)");
}
