import { fields, modules } from "./schema";
type Query = (sql: string, args?: unknown[]) => Promise<any[]>;
type Data = Record<string, any>;
type Actor = { id: number; login: string };
const divider = " | AD2 ";
const operations = [
  "Unos",
  "Izmjena",
  "Brisanje",
  "Status",
  "Odobrenje",
  "Odbijanje",
  "Dodjela",
  "Povrat",
  "Predaja",
  "Ovlaštenja",
  "Pristup",
  "Prilog",
  "Lozinka",
];
const areas = [
  ...Object.keys(modules),
  "Ciljevi",
  "Modularna prava",
  "Delegacije",
];
const same = (a: any, b: any) => JSON.stringify(a) === JSON.stringify(b);
function changes(kind: string, a: Data, b: Data) {
  const out = [];
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (
      same(a[key] ?? "", b[key] ?? "") ||
      key === "_audit" ||
      /password|lozinka|token|hash/i.test(key)
    )
      continue;
    const field = fields(kind).find((f) => f.name === key);
    const safe =
      key === "Prilog" ||
      kind === "Modularna prava" ||
      kind === "Delegacije" ||
      kind === "Ciljevi" ||
      (kind === "Postavke" && key !== "Korisnik") ||
      (kind === "Oznake" && key === "Prikaz") ||
      (!!field &&
        (field.type.includes("|") ||
          field.type.startsWith("@") ||
          (![
            "Zaposleni",
            "Dokumenti",
            "Plate",
            "Refundacije",
            "Zaposljavanje",
          ].includes(kind) &&
            ["date", "number"].includes(field.type))));
    const fmt = (v: any) =>
      v == null || v === ""
        ? null
        : safe
          ? String(v).slice(0, 150)
          : "Skriveno";
    out.push([key, fmt(a[key]), fmt(b[key])]);
  }
  return out;
}
export function tracking(raw: Query, u: Actor, action: string): Query {
  const pending = new Map<
    string,
    { kind: string; id: string; a: Data; b: Data; op: string }
  >();
  function add(kind: string, id: any, a: Data, b: Data, op: string) {
    const key = kind + " #" + id;
    pending.set(key, {
      kind,
      id: String(id),
      a: pending.get(key)?.a ?? a,
      b,
      op,
    });
  }
  return async (sql, args = []) => {
    const insert = sql.startsWith("insert"),
      del = sql.startsWith("delete"),
      last = args[args.length - 1];
    if (sql.startsWith("insert into audit")) {
      if (!pending.size && action === "modules") return [];
      if (!pending.size) throw Error("Missing audit target");
      for (const [key, { kind, id, a, b, op }] of pending) {
        const diff = changes(kind, a, b);
        if (!diff.length && id.endsWith("(radnik)")) continue;
        let label = op;
        if (op === "Izmjena") {
          if (a.Status !== b.Status)
            label =
              ({ Odobreno: "Odobrenje", Odbijeno: "Odbijanje" } as Data)[
                b.Status
              ] || "Status";
          if (
            a.Radnik !== b.Radnik ||
            a.Projekt !== b.Projekt ||
            a.Odgovorni !== b.Odgovorni
          )
            label = "Dodjela";
          if (kind === "Inventar" && b.Povrat && b.Povrat !== a.Povrat)
            label = "Povrat";
        }
        await raw("insert into audit(actor,event) values($1,$2)", [
          u.login,
          label +
            " • " +
            key +
            divider +
            JSON.stringify({
              kind,
              record: id,
              action: label,
              uid: u.id,
              diff,
            }),
        ]);
      }
      pending.clear();
      return [];
    }
    if (sql === "commit" && pending.size) throw Error("Incomplete history");
    if (!/^(insert into|delete from|update) /.test(sql)) return raw(sql, args);
    if (sql.includes(" records ") || sql.startsWith("insert into records(")) {
      const [old] = insert
        ? []
        : await raw("select kind,d,ext from records where id=$1 for update", [
            last,
          ]);
      if (del) await permissions("site=$1 or person=$1", args);
      const r = await raw(sql, args);
      const id = insert ? r[0].id : last;
      if (sql.startsWith("update records set attachment")) {
        add(
          old.kind,
          id + " (prilog)",
          { Prilog: old.ext ? "da" : null },
          { Prilog: sql.includes("attachment=null") ? null : "novo" },
          "Prilog",
        );
      } else
        add(
          old?.kind ?? last,
          id,
          old?.d ?? {},
          del ? {} : (args[0] as Data),
          del
            ? "Brisanje"
            : action === "submitHours"
              ? "Predaja"
              : insert
                ? "Unos"
                : "Izmjena",
        );
      return r;
    }
    if (sql.startsWith("update accounts set pass=")) {
      add("Postavke", u.id, {}, {}, "Lozinka");
      return raw(sql, args);
    }
    if (
      sql.startsWith("update accounts") ||
      sql.startsWith("insert into accounts")
    ) {
      const [old] = insert
        ? []
        : await raw(
            "select login,role,active from accounts where id=$1 for update",
            [last],
          );
      const r = await raw(sql, args),
        id = insert ? r[0].id : last;
      const acc = (v: any[]) => ({
        Korisnik: v[0],
        Uloga: v[1],
        Status: v[2] ? "Aktivan" : "Neaktivan",
      });
      add(
        "Postavke",
        id,
        old ? acc([old.login, old.role, old.active]) : {},
        acc(args),
        insert ? "Unos" : "Pristup",
      );
      if (!insert && args[3])
        add("Postavke", id + " (sigurnost)", {}, {}, "Lozinka");
      return r;
    }
    if (sql.includes("module_profiles") || sql.includes("account_worker")) {
      const mod = sql.includes("module_profiles");
      const [old] = insert
        ? []
        : await raw(
            mod
              ? "select d from module_profiles where uid=$1 for update"
              : "select worker from account_worker where uid=$1 for update",
            [args[0]],
          );
      if (old || insert)
        add(
          mod ? "Modularna prava" : "Postavke",
          mod ? args[0] : args[0] + " (radnik)",
          mod ? (old?.d?.rights ?? {}) : { Radnik: old?.worker },
          del ? {} : mod ? (args[1] as Data).rights : { Radnik: args[1] },
          mod ? "Ovlaštenja" : "Dodjela",
        );
    } else if (sql.includes("delegations")) {
      if (del) await permissions(sql.split(" where ")[1], args);
      else add("Delegacije", last, {}, rule(args), "Ovlaštenja");
    } else if (sql.includes("annual_goals")) {
      const [old] = insert
        ? []
        : await raw("select d from annual_goals where period=$1 for update", [
            last,
          ]);
      add(
        "Ciljevi",
        insert ? args[0] : last,
        old?.d ?? {},
        args[insert ? 1 : 0] as Data,
        insert ? "Unos" : "Izmjena",
      );
    }
    return raw(sql, args);
    function rule([uid, site, person, cap]: unknown[]) {
      return { Korisnik: uid, Projekt: site, Radnik: person, Pravo: cap };
    }
    async function permissions(where: string, values: unknown[]) {
      for (const d of await raw(
        "select uid,site,person,cap,scope_key from delegations where " +
          where +
          " for update",
        values,
      ))
        add(
          "Delegacije",
          d.scope_key,
          rule([d.uid, d.site, d.person, d.cap]),
          {},
          "Ovlaštenja",
        );
    }
  };
}
export async function history(q: Query, get: (s: string) => string) {
  const args: unknown[] = [],
    where: string[] = [];
  function filter(sql: string, value: any) {
    args.push(value);
    where.push(sql + " $" + args.length);
  }
  const mod = get("module"),
    op = get("operation");
  if ((mod && !areas.includes(mod)) || (op && !operations.includes(op)))
    throw Error("!Filter nije ispravan.");
  if (mod || op)
    filter(
      "event like",
      (op || "%") + " • " + (mod || "%") + " #%" + divider + "%",
    );
  if (get("actor")) filter("actor=", get("actor"));
  for (const key of ["from", "to"]) {
    const d = get(key);
    if (!d) continue;
    if (!/^\d{4}-\d\d-\d\d$/.test(d) || !Number.isFinite(Date.parse(d)))
      throw Error("!Datum nije ispravan.");
    filter(
      key === "from" ? "at_time>=" : "at_time<",
      new Date(Date.parse(d) + (key === "from" ? 0 : 86400000))
        .toISOString()
        .slice(0, 10),
    );
  }
  const page = Math.max(0, Math.min(1000000, parseInt(get("page")) || 0));
  const rows = await q(
    "select id,at_time,actor,event from audit " +
      (where.length ? "where " + where.join(" and ") : "") +
      " order by id desc limit 21 offset " +
      page * 20,
    args,
  );
  return {
    areas,
    operations,
    more: rows.length > 20,
    rows: rows.slice(0, 20).map(({ event, ...r }) => {
      const i = event.indexOf(divider);
      if (i >= 0 && operations.some((op) => event.startsWith(op + " • ")))
        try {
          const value = JSON.parse(event.slice(i + divider.length));
          if (
            areas.includes(value.kind) &&
            Array.isArray(value.diff) &&
            event.slice(0, i) ===
              value.action + " • " + value.kind + " #" + value.record
          )
            return { ...value, ...r };
        } catch {}
      return {
        ...r,
        legacy: event.split(" • ").slice(0, 2).join(" • ").slice(0, 110),
      };
    }),
  };
}
