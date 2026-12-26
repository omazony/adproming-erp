import { moduleTable } from "../module-table.mjs";
import { accessTable } from "../access.mjs";
import { goalsTable, seedGoals } from "../goals.mjs";
import { payDemo } from "../pay.mjs";
import { mapDemo } from "../map-demo.mjs";
import { invoiceDemo } from "../invoices.mjs";
import { taskDemo } from "../task-demo.mjs";
import { noticeTables } from "../notices.mjs";
import { leaveDemo } from "../leave-demo.mjs";
import { migrateDocs } from "../documents-demo.mjs";
import { assetTable, migrateAssets } from "../assets.mjs";
import { inventoryDemo } from "../inventory-demo.mjs";
import { employeeDemo } from "../employee-demo.mjs";
import mysql, { PoolConnection } from "mysql2/promise";
import { seed } from "../seed.mjs";
import { sample } from "../sample.mjs";
import { randomBytes, scryptSync } from "node:crypto";
const env = process.env;
const tables = [
  "accounts(id int auto_increment primary key, login varchar(64) unique not null, pass varchar(256) not null, role varchar(20) not null, active boolean default true)",
  "sessions(token char(64) primary key, uid int, expires datetime default (current_timestamp + interval 8 hour), foreign key(uid) references accounts(id) on delete cascade)",
  "failures(at_time datetime default current_timestamp,login varchar(64))",
  "records(id int auto_increment primary key,kind varchar(64) not null,d json not null,employee int,project int,partner int,attachment longblob,ext varchar(8),seeded boolean default false,revision int default 1,foreign key(employee) references records(id),foreign key(project) references records(id),foreign key(partner) references records(id))",
  "audit(id int auto_increment primary key,at_time datetime default current_timestamp,actor varchar(64),event text)",
  "demo_version(id int primary key)",
  assetTable,
  ...noticeTables,
  goalsTable,
  accessTable,
  moduleTable,
];
function adapter(c: PoolConnection) {
  return {
    release: () => c.release(),
    async query(sql: string, args: unknown[] = []): Promise<{ rows: any[] }> {
      const returning = sql.endsWith(" returning id");
      const values: any[] = [];
      const statement = sql
        .replace(" returning id", "")
        .replace("interval '10 minutes'", "interval 10 minute")
        .replace(
          "select pg_advisory_xact_lock(3478,12)",
          "select id from demo_version where id=1 for update",
        )
        .replace("kind=any($1)", "kind in ($1)")
        .replace("kind=any($2)", "kind in ($2)")
        .replace(
          "d->>'Ime i prezime'",
          `json_unquote(json_extract(d,'$."Ime i prezime"'))`,
        )
        .replace("d->>'Modul'", `json_unquote(json_extract(d,'$.Modul'))`)
        .replace(/\$(\d+)/g, (_, i) => {
          const value = args[Number(i) - 1];
          if (Array.isArray(value)) {
            values.push(...value);
            return value.map(() => "?").join(",");
          }
          values.push(
            value && typeof value === "object" && !Buffer.isBuffer(value)
              ? JSON.stringify(value)
              : value,
          );
          return "?";
        });
      try {
        const [result] = await c.execute(statement, values);
        if (Array.isArray(result))
          return {
            rows: result.map((r: any) =>
              typeof r.d === "string" ? { ...r, d: JSON.parse(r.d) } : r,
            ),
          };
        return {
          rows:
            returning && result.affectedRows
              ? [{ id: result.insertId || values.at(-1) }]
              : [],
        };
      } catch (e: any) {
        if (e.errno === 1451) e.code = "23503";
        if (e.errno === 1062) e.code = "23505";
        throw e;
      }
    },
  };
}
let pool: mysql.Pool, ready: Promise<void> | undefined;
async function initialize() {
  const c = await pool.getConnection();
  try {
    const [locks] = await c.query<any[]>(
      "select get_lock(concat(database(),'-setup'),30) as acquired",
    );
    if (!locks[0].acquired) throw Error("Setup busy");
    for (const table of tables)
      await c.query(
        "create table if not exists " +
          table +
          " engine=InnoDB default charset=utf8mb4 collate=utf8mb4_bin",
      );
    await c.beginTransaction();
    const db = adapter(c);
    if (
      !(await db.query("select id from demo_version where id=1")).rows.length
    ) {
      for (const [login, role, key] of [
        ["admin", "Admin", "DEMO_ADMIN"],
        ["demo", "Pregled", "DEMO_VIEW"],
        ["radnik", "Standard", "DEMO_STANDARD"],
      ]) {
        const secret = env[key];
        if (!secret || secret.length < 20) throw Error("Missing configuration");
        const salt = randomBytes(32).toString("hex");
        await db.query(
          "insert into accounts(login,role,pass) values($1,$2,$3)",
          [
            login,
            role,
            salt + ":" + scryptSync(secret, salt, 64).toString("hex"),
          ],
        );
      }
      await seed(db);
      await db.query(
        "update records set attachment=$1,ext='pdf' where kind='Dokumenti' and seeded",
        [sample()],
      );
      await c.query("insert into demo_version values(1)");
    }
    await employeeDemo(db);
    await inventoryDemo(db);
    await migrateAssets(db);
    await migrateDocs(db);
    await leaveDemo(db);
    await taskDemo(db);
    await invoiceDemo(db);
    await mapDemo(db);
    await payDemo(db);
    await seedGoals(db);
    await c.commit();
  } catch (e) {
    await c.rollback();
    throw e;
  } finally {
    c.destroy();
  }
}
export async function hosted() {
  if (
    !env.DEMO_ORIGIN ||
    !env.MYSQL_DATABASE ||
    !env.MYSQL_PASSWORD ||
    !env.MYSQL_USER
  )
    throw Error("Incomplete demo configuration");
  pool ??= mysql.createPool({
    host: "127.0.0.1",
    port: Number(env.MYSQL_PORT || 3306),
    database: env.MYSQL_DATABASE,
    user: env.MYSQL_USER,
    password: env.MYSQL_PASSWORD,
    connectionLimit: 4,
    charset: "utf8mb4",
  });
  ready ??= initialize().catch((e) => {
    ready = undefined;
    throw e;
  });
  await ready;
  return adapter(await pool.getConnection());
}
