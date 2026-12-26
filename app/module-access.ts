import { fields, links, Row } from "./schema";
import { randomUUID } from "node:crypto";
type Query = (sql: string, args?: unknown[]) => Promise<any[]>;
type Profile = { rights: Record<string, string>; version: string };
export async function profile(
  q: Query,
  uid: number,
): Promise<Profile | undefined> {
  return (await q("select d from module_profiles where uid=$1", [uid]))[0]?.d;
}
export async function changeModules(
  q: Query,
  actor: { id: number; login: string },
  get: (k: string) => string,
  check: (v: unknown, message?: string) => void,
  names: string[],
) {
  const uid = Number(get("uid")),
    mode = get("mode");
  check(
    Number.isSafeInteger(uid) &&
      uid > 0 &&
      uid !== actor.id &&
      ["modules", "standard"].includes(mode),
  );
  const rights: Record<string, string> = {};
  for (const name of names) {
    const v = get("right:" + name);
    check(["", "read", "manage"].includes(v));
    if (v) {
      check(!["Kontrolna ploča", "Izvještaji"].includes(name) || v === "read");
      rights[name] = v;
    }
  }
  await q("begin");
  await q("select pg_advisory_xact_lock(3478,12)");
  const [admin] = await q(
    "select role,active from accounts where id=$1 for update",
    [actor.id],
  );
  check(admin?.active && admin.role === "Admin");
  const [target] = await q("select role from accounts where id=$1 for update", [
    uid,
  ]);
  check(
    target?.role === "Standard",
    "Moduli se dodjeljuju računu s ulogom Standard.",
  );
  const before = await profile(q, uid);
  check(
    (before?.version || "") === get("version"),
    "Prava su u međuvremenu izmijenjena. Osvježite prikaz.",
  );
  await q("delete from module_profiles where uid=$1", [uid]);
  if (mode === "modules")
    await q("insert into module_profiles(uid,d) values($1,$2)", [
      uid,
      { rights, version: randomUUID() },
    ]);
  await q("delete from sessions where uid=$1", [uid]);
  const summary = (r?: Record<string, string>) =>
    r
      ? Object.entries(r)
          .map(
            ([name, v]) =>
              name + (v === "manage" ? " (upravljanje)" : " (pregled)"),
          )
          .join(", ") || "Bez pristupa"
      : "Standard";
  await q("insert into audit(actor,event) values($1,$2)", [
    actor.login,
    "Prava modula #" +
      uid +
      " · " +
      summary(before?.rights) +
      " → " +
      summary(mode === "modules" ? rights : undefined),
  ]);
  await q("commit");
}
export async function lookups(
  q: Query,
  rows: Row[],
  rights: Record<string, string>,
) {
  const result: Row[] = [];
  for (const kind of ["Zaposleni", "Projekti", "Partneri"]) {
    if (rights[kind]) continue;
    const keys = Object.keys(rights).flatMap((k) =>
      fields(k)
        .filter((f) => links[f.name] === kind)
        .map((f) => ({ k, n: f.name })),
    );
    if (!keys.length) continue;
    const full = keys.some(({ k }) => rights[k] === "manage");
    const field = fields(kind)[0].name;
    for (const r of await q("select id,d from records where kind=$1", [kind])) {
      if (
        full ||
        keys.some(({ k, n }) =>
          rows.some((x) => x.kind === k && x.d[n] === String(r.id)),
        )
      )
        result.push({
          id: r.id,
          kind,
          revision: 0,
          d: { [field]: r.d[field] },
        });
    }
  }
  return result;
}
