import { today } from "./invoices.mjs";
export const goalsTable =
  "annual_goals(period int primary key,d json not null,revision int not null,seeded boolean default false)";
export async function seedGoals(db) {
  if ((await db.query("select id from demo_version where id=11")).rows.length)
    return;
  const year = Number(today().slice(0, 4));
  if (
    !(await db.query("select id from records where seeded limit 1")).rows.length
  )
    return;
  if (
    !(await db.query("select period from annual_goals where period=$1", [year]))
      .rows.length
  )
    await db.query(
      "insert into annual_goals(period,d,revision,seeded) values($1,$2,1,true)",
      [year, { income: "180000", cost: "80000", balance: "100000" }],
    );
  await db.query("insert into demo_version values(11)");
}
export async function saveGoals(q, check, get, actor) {
  const year = get("period"),
    d = {};
  check(/^20\d\d$/.test(year), "Godina mora biti između 2000 i 2099.");
  for (const k of ["income", "cost", "balance"]) {
    const v = get(k).replace(",", ".");
    check(
      /^\d{1,9}(\.\d{1,2})?$/.test(v) && +v > 0,
      "Unesite pozitivan iznos za svaki cilj.",
    );
    d[k] = v;
  }
  await q("begin");
  await q("select pg_advisory_xact_lock(3478,12)");
  const [old] = await q(
    "select d,revision from annual_goals where period=$1 for update",
    [Number(year)],
  );
  check(
    String(old?.revision || 0) === get("revision"),
    "Ciljevi su izmijenjeni. Osvježite stranicu.",
  );
  if (old)
    await q(
      "update annual_goals set d=$1,revision=revision+1,seeded=false where period=$2",
      [d, Number(year)],
    );
  else
    await q("insert into annual_goals(period,d,revision) values($1,$2,1)", [
      Number(year),
      d,
    ]);
  await q("insert into audit(actor,event) values($1,$2)", [
    actor,
    "Godišnji ciljevi " +
      year +
      " · Prihod / budžet / razlika (EUR) · " +
      (old ? Object.values(old.d).join(" / ") + " → " : "") +
      [d.income, d.cost, d.balance].join(" / "),
  ]);
  await q("commit");
}
