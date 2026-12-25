import { config, run } from "./cluster.mjs";
import pg from "pg";
import fs from "node:fs";
import assert from "node:assert/strict";
const target = "ad_check_" + Date.now();
const dump = fs
  .readdirSync(".local")
  .filter((f) => /^demo-\d+\.dump$/.test(f))
  .sort()
  .pop();
if (!dump) throw Error("Nedostaje kopija");
run("createdb", [target]);
try {
  run("pg_restore", ["--exit-on-error", "-d", target, ".local/" + dump]);
  const db = new pg.Client({ ...config, database: target });
  await db.connect();
  try {
    const result = await db.query(
      "select kind,count(*) from records group by kind",
    );
    console.table(result.rows);
    assert(result.rows.length >= 10);
    await db.query("begin");
    await db.query("insert into records(kind,d) values('Partneri','{}')");
    const before = (
      await db.query("select count(*) from records where not seeded")
    ).rows[0].count;
    {
      await db.query(
        "delete from asset_keys where item in (select id from records where seeded and kind='Inventar')",
      );
      await db.query("delete from records where seeded");
    }
    assert.equal(
      (await db.query("select count(*) from records")).rows[0].count,
      before,
    );
    await db.query("rollback");
    console.log("Obnova i izdvojeno čišćenje uspješni.");
  } finally {
    await db.end();
  }
} finally {
  run("dropdb", [target]);
}
