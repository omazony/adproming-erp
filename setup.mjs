import { moduleTable } from "./module-table.mjs";
import { accessTable } from "./access.mjs";
import { goalsTable, seedGoals } from "./goals.mjs";
import { payDemo } from "./pay.mjs";
import { mapDemo } from "./map-demo.mjs";
import { invoiceDemo } from "./invoices.mjs";
import { taskDemo } from "./task-demo.mjs";
import { noticeTables } from "./notices.mjs";
import { leaveDemo } from "./leave-demo.mjs";
import { migrateDocs } from "./documents-demo.mjs";
import { assetTable, migrateAssets } from "./assets.mjs";
import pg from "pg";
import fs from "node:fs";
import { randomBytes, scryptSync } from "node:crypto";
import { config, run } from "./cluster.mjs";
const c = new pg.Client({ ...config, database: "postgres" });
await c.connect();
if (
  !(await c.query("select 1 from pg_database where datname='adproming_demo'"))
    .rowCount
)
  await c.query("create database adproming_demo");
await c.end();
const db = new pg.Client(config);
await db.connect();
await db.query(fs.readFileSync("001.sql", "utf8").replace(/^\uFEFF/, ""));
if (
  !(await db.query("select 1 from pg_roles where rolname='adweb'")).rowCount
) {
  const key = randomBytes(32).toString("hex");
  fs.writeFileSync(".local/webpass", key, { flag: "wx" });
  await db.query("create role adweb login password '" + key + "'");
}
await db.query(
  "grant select,insert,update,delete on records,accounts,sessions,failures to adweb; grant select,insert on audit to adweb; grant usage on all sequences in schema public to adweb",
);
for (const [name, role] of Object.entries({
  admin: "Admin",
  radnik: "Standard",
  demo: "Pregled",
  ...(fs.existsSync(".local/profiles.json")
    ? JSON.parse(
        fs.readFileSync(".local/profiles.json", "utf8").replace(/^\uFEFF/, ""),
      )
    : {}),
})) {
  if (
    (await db.query("select 1 from accounts where login=$1", [name])).rowCount
  )
    continue;
  if (
    !/^[a-z0-9_-]{3,40}$/.test(name) ||
    !["Admin", "Standard", "Pregled"].includes(role)
  )
    throw Error("Profil");
  const pw = randomBytes(16).toString("base64url"),
    salt = randomBytes(16).toString("hex");
  fs.writeFileSync(".local/" + name + ".txt", pw, { flag: "wx" });
  await db.query("insert into accounts(login,pass,role) values($1,$2,$3)", [
    name,
    salt + ":" + scryptSync(pw, salt, 64).toString("hex"),
    role,
  ]);
}
for (const sql of [...noticeTables, goalsTable, accessTable, moduleTable])
  await db.query("create table if not exists " + sql);
await db.query(
  "grant select,insert,update,delete on account_worker,notice_read,pay_keys,annual_goals,delegations,module_profiles to adweb",
);
const action = process.argv[2];
if (action === "backup") {
  const file = ".local/demo-" + Date.now() + ".dump";
  run("pg_dump", ["-Fc", "-f", file, config.database]);
  run("pg_restore", ["-l", file]);
  console.log(file);
}
await db.query("create table if not exists " + assetTable);
await db.query("grant select,insert,update,delete on asset_keys to adweb");
if (["seed", "clear-demo"].includes(action)) {
  await db.query("begin");
  await db.query("lock table records in exclusive mode");
  await db.query("create table if not exists demo_version(id int primary key)");
  if (action === "clear-demo")
    await db.query(
      "delete from demo_version where id in (2,3,4,5,6,7,8,9,10,11)",
    );
  if (action === "clear-demo") {
    await db.query(
      "delete from asset_keys where item in (select id from records where seeded and kind='Inventar')",
    );
    await db.query("delete from annual_goals where seeded");
    await db.query("delete from records where seeded");
  } else if (!(await db.query("select 1 from records limit 1")).rowCount)
    await (await import("./seed.mjs")).seed(db);
  else console.log("Baza sadrži zapise. Preskačem unos.");
  if (action === "seed")
    await (await import("./employee-demo.mjs")).employeeDemo(db);
  if (action === "seed")
    await (await import("./inventory-demo.mjs")).inventoryDemo(db);
  if (action === "seed") await migrateAssets(db);
  if (action === "seed") await migrateDocs(db);
  if (action === "seed") await leaveDemo(db);
  if (action === "seed") await taskDemo(db);
  if (action === "seed") await invoiceDemo(db);
  if (action === "seed") {
    await mapDemo(db);
    await payDemo(db);
    await seedGoals(db);
  }
  await db.query("insert into audit(actor,event) values($1,$2)", [
    "setup",
    action,
  ]);
  await db.query("commit");
}
if (action === "seed") {
  const { sample } = await import("./sample.mjs");
  await db.query(
    "update records set attachment=$1,ext='pdf' where kind='Dokumenti' and seeded and attachment is null",
    [sample()],
  );
}
await db.end();
