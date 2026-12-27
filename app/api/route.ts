import { history, tracking } from "../history";
import { profile, changeModules, lookups } from "../module-access";
import { assignable } from "../schema";
import { scope, restrict, delegate } from "../../access.mjs";
import { saveGoals } from "../../goals.mjs";
import { desk, hoursAction } from "../../hours.mjs";
import { balances, indexPay, validatePay } from "../../pay.mjs";
import { invoice, invoiceNotices } from "../../invoices.mjs";
import { notices } from "../../notices.mjs";
import { eur } from "../currency";
import { guardLeave } from "../leave";
import { indexAsset, normalize } from "../../assets.mjs";
import sharp from "sharp";
import { hosted } from "../hosted";
import { NextRequest, NextResponse } from "next/server";
import { Pool } from "pg";
import { readFileSync } from "node:fs";
import {
  randomBytes,
  scryptSync,
  timingSafeEqual,
  createHash,
} from "node:crypto";
import { statusKeys, visible, fields, links } from "../schema";
let pool: Pool;
async function connect() {
  if (process.env.AD_HOSTED === "mysql-demo") return hosted();
  pool ??= new Pool({
    host: "127.0.0.1",
    port: 55478,
    user: "adweb",
    password: readFileSync(".local/webpass", "utf8"),
    database: "adproming_demo",
  });
  return pool.connect();
}
export async function GET() {
  try {
    const db = await connect();
    db.release();
    return NextResponse.json(
      { ok: true },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json({ ok: false }, { status: 503 });
  }
}
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const rand = () => randomBytes(32).toString("hex");
const pass = (s: string) => {
  const salt = rand();
  return salt + ":" + scryptSync(s, salt, 64).toString("hex");
};
function check(ok: unknown, msg = "Provjerite unesene podatke.") {
  if (!ok) throw new Error("!" + msg);
}
export async function POST(req: NextRequest) {
  const origin = process.env.DEMO_ORIGIN || "http://127.0.0.1:3478";
  const error = (message: string, status = 400) =>
    NextResponse.json({ message }, { status });
  if (
    req.headers.get("origin") !== origin ||
    req.headers.get("host") !== new URL(origin).host
  )
    return error("Pristup odbijen", 403);
  if (Number(req.headers.get("content-length") ?? Infinity) > 5500000)
    return error("Prevelik zahtjev");
  const db = await connect().catch(() => null);
  if (!db) return error("Baza nije dostupna.", 503);
  let q: (sql: string, args?: unknown[]) => Promise<any[]> = async (
    sql: string,
    args: unknown[] = [],
  ) => (await db.query(sql, args)).rows;
  try {
    const f = await req.formData(),
      get = (key: string) => String(f.get(key) ?? "").trim();
    const action = get("action"),
      token = hash(req.cookies.get("ad_demo")?.value || "");
    if (action === "login") {
      const login = get("login").toLowerCase().slice(0, 64);
      await q("delete from failures where at_time<now()-interval '10 minutes'");
      if (
        (await q("select 1 from failures where login=$1", [login])).length >= 8
      )
        return error("Pokušajte za 10 minuta.", 429);
      const [a] = await q("select * from accounts where login=$1 and active", [
        login,
      ]);
      const [salt, digest] = (a?.pass || "dummy:").split(":");
      const key = scryptSync(get("pass").slice(0, 128), salt, 64);
      if (!a || !timingSafeEqual(key, Buffer.from(digest, "hex"))) {
        await q("insert into failures(login) values($1)", [login]);
        return error("Pogrešni podaci za prijavu.", 401);
      }
      const raw = rand();
      await q("delete from sessions where token=$1 or expires<now()", [token]);
      await q("insert into sessions(token,uid) values($1,$2)", [
        hash(raw),
        a.id,
      ]);
      const res = NextResponse.json({});
      res.cookies.set("ad_demo", raw, {
        sameSite: "strict",
        httpOnly: true,
        secure: origin.startsWith("https:"),
        maxAge: 28800,
        path: "/",
      });
      return res;
    }
    if (action === "logout") {
      await q("delete from sessions where token=$1", [token]);
      const r = NextResponse.json({});
      r.cookies.delete("ad_demo");
      return r;
    }
    const [u] = await q(
      "select id,role,login from accounts join sessions on uid=id where token=$1 and expires>now() and active",
      [token],
    );
    if (!u) return error("Prijavite se.", 401);
    const modules = u.role === "Standard" ? await profile(q, u.id) : undefined;
    const rights = modules?.rights;
    const allowed = rights
        ? assignable.filter((m) => ["read", "manage"].includes(rights[m]))
        : visible(u.role),
      admin = u.role === "Admin",
      id = Number(get("id")),
      k = get("kind");
    if (action === "history") {
      if (!admin) return error("Samo administrator ima pristup.", 403);
      return NextResponse.json(await history(q, get), {
        headers: { "Cache-Control": "no-store" },
      });
    }
    q = tracking(q, u, action);
    if (action === "modules") {
      if (!admin) return error("Samo administrator uređuje prava.", 403);
      await changeModules(q, u, get, check, assignable);
      return NextResponse.json({});
    }
    if (
      modules &&
      ![
        "load",
        "password",
        "notice",
        "save",
        "delete",
        "file",
        "photo",
      ].includes(action) &&
      !(
        rights?.["Radni sati"] === "manage" &&
        ["reviewHours", "submitHours"].includes(action)
      )
    )
      return error("Modul nije dostupan. Kontaktirajte administratora.", 403);
    if (
      ["grant", "revoke", "siteStatus", "taskStatus", "assignTask"].includes(
        action,
      )
    ) {
      if (["grant", "revoke"].includes(action) ? !admin : u.role !== "Standard")
        return error("Nemate ovlaštenje.", 403);
      await delegate(q, u, action, get, check, statusKeys);
      return NextResponse.json({});
    }
    if (action === "goals") {
      if (!admin) return error("Samo administrator uređuje ciljeve.", 403);
      await saveGoals(q, check, get, u.login);
      return NextResponse.json({});
    }
    if (["submitHours", "reviewHours"].includes(action)) {
      await hoursAction(
        q,
        { ...u, manageHours: rights?.["Radni sati"] === "manage" },
        check,
        get,
        action,
        id,
      );
      return NextResponse.json({});
    }
    if (action === "password") {
      const before = get("current"),
        after = get("next");
      check(
        after.length >= 12 && after.length <= 128 && before !== after,
        "Odaberite novu lozinku od 12 do 128 znakova.",
      );
      const [row] = await q("select pass from accounts where id=$1", [u.id]);
      const [salt, digest] = row.pass.split(":");
      check(
        timingSafeEqual(
          scryptSync(before.slice(0, 128), salt, 64),
          Buffer.from(digest, "hex"),
        ),
        "Trenutna lozinka nije ispravna.",
      );
      await q("begin");
      check(
        (
          await q(
            "update accounts set pass=$1 where id=$2 and pass=$3 returning id",
            [pass(after), u.id, row.pass],
          )
        ).length,
      );
      await q("delete from sessions where uid=$1 and token<>$2", [u.id, token]);
      await q("insert into audit(actor,event) values($1,$2)", [
        u.login,
        "Promjena lozinke",
      ]);
      await q("commit");
      return NextResponse.json({});
    }
    if (action === "load" || action === "notice") {
      const rows = !allowed.length
        ? []
        : await q(
            "select id,kind,d,ext,revision from records where kind=any($1) order by id desc",
            [allowed],
          );
      const access = await scope(q, u);
      const worker = access.me?.id;
      if (!modules && u.role === "Standard") restrict(rows, access);
      const staff =
        u.role === "Standard"
          ? await q("select d from records where kind='Zaposleni'")
          : rows.filter((r) => r.kind === "Zaposleni");
      for (const site of rows.filter((r) => r.kind === "Projekti"))
        site.d._count = String(
          staff.filter(
            (w) => w.d.Status === "Aktivan" && w.d.Projekt === String(site.id),
          ).length,
        );
      if (admin) balances(rows);
      else
        for (const r of rows)
          if (r.kind === "Radni sati")
            for (const key of ["_submit", "_at", "_review"]) delete r.d[key];
      const messages = notices(rows, modules ? "Pregled" : u.role, worker);
      const linked = (
        await q(
          "select worker from account_worker join accounts on uid=id where active",
        )
      ).map((x) => String(x.worker));
      const source =
        !modules && u.role === "Standard" && worker
          ? [
              ...rows,
              ...(await q(
                "select id,kind,d,revision from records where kind='Finansije'",
              )),
            ]
          : rows;
      const quick =
        modules && rights?.["Radni sati"] !== "manage"
          ? null
          : await desk(q, {
              ...u,
              manageHours: rights?.["Radni sati"] === "manage",
            });
      for (const item of quick?.queue || [])
        messages.push({
          id: item.id,
          key: "hours-" + item.id,
          kind: "Prijave",
          date: item.date,
          title:
            "Odobrenje sati · " +
            item.name +
            " · " +
            item.hours +
            " h · " +
            item.site,
        });
      if (!modules || rights?.Finansije)
        messages.push(...invoiceNotices(source, u.role, worker, linked));
      if (action === "notice") {
        const key = get("key");
        const targets = messages.filter((m) => key === "*" || key === m.key);
        check(targets.length);
        await q("begin");
        await q("select id from accounts where id=$1 for update", [u.id]);
        for (const m of targets) {
          await q("delete from notice_read where uid=$1 and event_key=$2", [
            u.id,
            m.key,
          ]);
          if (get("seen") === "1")
            await q("insert into notice_read(uid,event_key) values($1,$2)", [
              u.id,
              m.key,
            ]);
        }
        await q("commit");
        return NextResponse.json({});
      }
      const seen = new Set(
        (await q("select event_key from notice_read where uid=$1", [u.id])).map(
          (r) => r.event_key,
        ),
      );
      if (!admin)
        for (const row of rows)
          if (row.kind === "Inventar" && rights?.Inventar !== "manage") {
            for (const n of [
              "Nabavna cijena EUR",
              "Servis EUR",
              "Faktura servisa",
              "_log",
            ])
              delete row.d[n];
          } else if (row.kind === "Zaposleni") {
            delete row.d["Osnovna mjesečna plata EUR"];
            delete row.d["Satnica EUR"];
          }
      if (admin)
        for (const a of await q(
          "select id,login,role,active,worker from accounts left join account_worker on uid=id order by id",
        ))
          rows.push({
            id: a.id,
            kind: "Postavke",
            d: {
              Korisnik: a.login,
              Radnik: a.worker ? String(a.worker) : "",
              Uloga: a.role,
              Status: a.active ? "Aktivan" : "Neaktivan",
            },
          });
      if (!modules && u.role === "Standard")
        for (const r of rows) {
          if (r.kind === "Projekti")
            for (const n of [
              "Vrijednost EUR",
              "Plan EUR",
              "Naručilac",
              "Odgovorni",
            ])
              delete r.d[n];
          if (r.d.Radnik)
            r.d.Radnik = (
              await q(
                "select d->>'Ime i prezime' as name from records where id=$1",
                [r.d.Radnik],
              )
            )[0]?.name;
        }
      return NextResponse.json({
        u,
        rows,
        quick,
        moduleRights: rights || null,
        profiles: admin ? await q("select uid,d from module_profiles") : [],
        refs: rights ? await lookups(q, rows, rights) : [],
        grants: modules ? [] : access.grants,
        team: modules ? [] : access.team,
        messages: messages.map((m) => ({ ...m, seen: seen.has(m.key) })),
        audit: admin
          ? await q(
              "select id,actor,at_time,event from audit order by id desc limit 60",
            )
          : [],
        goals: allowed.includes("Finansije")
          ? await q("select period,d,revision,seeded from annual_goals")
          : [],
        labels: (await q("select d from records where kind='Oznake'")).filter(
          (x) => !modules || allowed.includes(x.d.Modul),
        ),
      });
    }
    if (
      action === "photo" &&
      (allowed.includes("Zaposleni") || allowed.includes("Inventar"))
    ) {
      const [photo] = await q(
        "select attachment from records where id=$1 and kind=any($2) and ext='webp'",
        [id, allowed.filter((v) => v === "Inventar" || v === "Zaposleni")],
      );
      if (!photo) return error("Nema fotografije", 404);
      return new Response(photo.attachment, {
        headers: {
          "Content-Type": "image/webp",
          "Cache-Control": "private,no-store",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }
    if (action === "file" && allowed.includes("Dokumenti")) {
      const [r] = await q(
        admin
          ? "select attachment,ext from records where id=$1 and kind in ('Dokumenti','Refundacije')"
          : "select attachment,ext from records where id=$1 and kind='Dokumenti'",
        [id],
      );
      check(r?.ext);
      return new Response(r.attachment, {
        headers: {
          "Content-Type": "application/octet-stream",
          "Content-Disposition": "attachment; filename=AD-" + id + "." + r.ext,
          "Cache-Control": "private,no-store",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }
    if ((!admin && rights?.[k] !== "manage") || !allowed.includes(k))
      return error("Nemate pravo izmjene.", 403);
    check(
      ["save", "delete"].includes(action) &&
        Number.isSafeInteger(id) &&
        id >= 0,
    );
    await q("begin");
    if (modules) {
      await q("select pg_advisory_xact_lock(3478,12)");
      check(
        (await profile(q, u.id))?.version === modules.version,
        "Prava su promijenjena.",
      );
    }
    const payroll = ["Plate", "Refundacije"].includes(k);
    if (payroll) check(action === "save", "Koristite storno.");
    let details = "";
    if (
      payroll ||
      [
        "Radni sati",
        "Projekti",
        "Postavke",
        "Oznake",
        "Odsustva",
        "Zaposleni",
      ].includes(k)
    )
      await q("select pg_advisory_xact_lock(3478,12)");
    const previous =
      k === "Oznake" && id
        ? (
            await q("select d from records where id=$1 and kind='Oznake'", [id])
          )[0]?.d
        : null;
    if (previous)
      details =
        " • " +
        previous.Modul +
        " / " +
        previous["Izvorni status"] +
        " • " +
        previous.Prikaz;
    const account = k === "Postavke";
    if (id && !account)
      check(
        (
          await q(
            "select 1 from records where id=$1 and kind=$2 and revision=$3 for update",
            [id, k, get("revision")],
          )
        ).length,
        "Zapis je promijenjen. Osvježite prikaz.",
      );
    let result = id;
    if (action === "delete") {
      check(!account && id && get("confirm") === "DA");
      if (k === "Radni sati")
        check(
          !(await q("select d from records where id=$1", [id]))[0].d._submit,
          "Prijave radnika ostaju evidentirane.",
        );
      await q("delete from records where id=$1", [id]);
    } else {
      const d: Record<string, string> = {};
      for (const { name, type, required } of fields(k)) {
        const v = get(name);
        check(v.length <= 500 && (!required || v), "Provjerite polje " + name);
        if (v) {
          if (type.includes("|")) check(type.split("|").includes(v));
          if (type === "email") check(/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v));
          if (type === "date")
            check(
              /^\d{4}-\d\d-\d\d$/.test(v) &&
                Number.isFinite(Date.parse(v)) &&
                new Date(v).toISOString().startsWith(v),
            );
          if (type === "number")
            check(
              /^\d{1,9}(\.\d{1,2})?$/.test(v) &&
                (name !== "Sati" || (+v > 0 && +v <= 24)),
            );
          if (type.startsWith("@"))
            check(
              /^\d+$/.test(v) &&
                (
                  await q("select 1 from records where id=$1 and kind=$2", [
                    v,
                    links[name],
                  ])
                ).length,
            );
        }
        d[name] = v;
      }
      for (const [a, b] of [
        ["Od", "Do"],
        ["Izdano", "Ističe"],
        ["Predaja", "Povrat"],
        ["Početak", "Završetak"],
      ])
        check(!d[b] || d[b] >= d[a], "Završni datum prethodi početnom.");
      if (k === "Dokumenti")
        check(d.Radnik || d.Firma, "Odaberite radnika ili upišite firmu.");
      if (k === "Oznake") {
        const key = d["Izvorni status"],
          keys = statusKeys(d.Modul);
        check(
          keys.includes(key) &&
            (!id ||
              (previous?.Modul === d.Modul &&
                previous?.["Izvorni status"] === key)),
          "Modul i izvorni status moraju ostati isti.",
        );
        check(
          d.Prikaz.length <= 60 && !/[\u0000-\u001f]/.test(d.Prikaz),
          "Naziv može sadržati najviše 60 znakova u jednom redu.",
        );
        const others = await q(
          "select d from records where kind='Oznake' and d->>'Modul'=$1 and id<>$2",
          [d.Modul, id],
        );
        const fold = (v: string) => v.normalize("NFC").toLocaleLowerCase("bs");
        check(
          !others.some(
            (r) =>
              r.d["Izvorni status"] === key ||
              fold(r.d.Prikaz) === fold(d.Prikaz),
          ) && !keys.some((v) => v !== key && fold(v) === fold(d.Prikaz)),
          "Status ili naziv već postoji u ovom modulu.",
        );
        details = (details || " • " + d.Modul + " / " + key) + " → " + d.Prikaz;
      }
      if (account) {
        const pwd = d.Lozinka,
          login = d.Korisnik.toLowerCase();
        check(
          id !== u.id &&
            /^[a-z0-9._-]{3,40}$/.test(login) &&
            ((id && !pwd) || (pwd.length >= 12 && pwd.length <= 128)),
          "Za drugi račun unesite korisničko ime i lozinku od najmanje 12 znakova. Kod izmjene lozinka može ostati prazna.",
        );
        const args = [
          login,
          d.Uloga,
          d.Status === "Aktivan",
          pwd ? pass(pwd) : null,
        ];
        if (id) {
          check(
            (
              await q(
                "update accounts set login=$1,role=$2,active=$3,pass=coalesce($4,pass) where id=$5 returning id",
                [...args, id],
              )
            ).length,
          );
          await q("delete from sessions where uid=$1", [id]);
        } else
          result = (
            await q(
              "insert into accounts(login,role,active,pass) values($1,$2,$3,$4) returning id",
              args,
            )
          )[0].id;
        if (d.Uloga !== "Standard")
          await q("delete from module_profiles where uid=$1", [result]);
        const [was] = await q(
          "select worker from account_worker where uid=$1",
          [result],
        );
        if (
          !d.Radnik ||
          String(was?.worker) !== d.Radnik ||
          d.Uloga !== "Standard" ||
          d.Status !== "Aktivan"
        ) {
          await q("delete from delegations where uid=$1", [result]);
          if (was) details += " · Ukinuta dodatna prava";
        }
        await q("delete from account_worker where uid=$1", [result]);
        if (d.Radnik)
          await q("insert into account_worker(uid,worker) values($1,$2)", [
            result,
            d.Radnik,
          ]);
      } else {
        if (modules && k === "Projekti") {
          const old = id
            ? (await q("select d from records where id=$1", [id]))[0].d
            : {};
          check(
            (old.Odgovorni || "") === (d.Odgovorni || ""),
            "Odgovornu osobu određuje administrator.",
          );
        }
        if (modules && k === "Zaposleni") {
          const current = id
            ? (await q("select d from records where id=$1", [id]))[0].d
            : {};
          for (const name of ["Osnovna mjesečna plata EUR", "Satnica EUR"]) {
            check(!d[name], "Iznose plate uređuje administrator.");
            d[name] = current[name] || "";
          }
        }
        if (k === "Odsustva" || k === "Zaposleni")
          await guardLeave(q, k, id, d, f);
        if (k === "Projekti" && (d.Širina || d.Dužina)) {
          for (const [field, max] of [
            ["Širina", 90],
            ["Dužina", 180],
          ] as const) {
            d[field] = d[field].replace(",", ".");
            check(
              /^-?\d{1,3}(\.\d{1,8})?$/.test(d[field]) &&
                Math.abs(Number(d[field])) <= max,
              "Upišite ispravnu geografsku širinu i dužinu.",
            );
          }
        }
        if (k === "Finansije") {
          const result = invoice(d);
          check(
            result.paid <= result.total,
            "Plaćeni iznos prelazi iznos stavke.",
          );
          check(
            !d.Dospijeće || d.Dospijeće >= d.Datum,
            "Dospijeće prethodi izdavanju.",
          );
          if (d.Faktura) {
            check(result.total > 0, "Unesite pozitivan iznos fakture.");
            if (d.Status === "Plaćeno") {
              check(
                !result.rest,
                "Za status Plaćeno unesite puni iznos ili ostavite plaćeni iznos prazan.",
              );
              d["Plaćeno EUR"] = d["Iznos EUR"];
            } else if (!result.rest) d.Status = "Plaćeno";
          }
        }
        if (k === "Zadaci") {
          const prior = id
            ? (await q("select d from records where id=$1", [id]))[0].d
            : null;
          const assigned = !prior || prior.Radnik !== d.Radnik;
          const now = new Date().toISOString();
          d._assigned = assigned ? now : prior._assigned || "";
          d._completed =
            d.Status !== "Završeno"
              ? ""
              : assigned || prior.Status !== "Završeno"
                ? now
                : prior._completed || "";
        }
        if (k === "Inventar") {
          check(!d.Radnik || d.Predaja, "Unesite datum zaduženja.");
          check(
            !d.Količina || +d.Količina === 1,
            "Svaki komad zahtijeva zasebnu šifru.",
          );
          d.Količina = "1";
          d.VIN = normalize(d.VIN) || "";
          if (d.Radnik && !d.Povrat && d.Status === "Slobodno")
            d.Status = "U upotrebi";
          if (
            (d.Povrat || (!d.Radnik && !d.Projekt)) &&
            d.Status === "U upotrebi"
          )
            d.Status = "Slobodno";
          check(!d.Povrat || d.Predaja, "Upišite datum predaje.");
          check(
            !d.VIN || /^[A-HJ-NPR-Z0-9]{17}$/i.test(d.VIN),
            "VIN treba imati 17 dozvoljenih znakova.",
          );
          for (const key of [
            "Godina",
            "Kilometraža",
            "Interval km",
            "Količina",
          ])
            check(
              !d[key] || Number.isInteger(+d[key]),
              "Upišite cijeli broj za " + key,
            );
          check(
            !d.Godina ||
              (+d.Godina >= 1886 && +d.Godina <= new Date().getFullYear() + 1),
            "Provjerite godinu.",
          );
          check(!d.Količina || +d.Količina > 0, "Provjerite količinu.");
          for (const [a, b] of [
            ["Registrovano", "Istek registracije"],
            ["Posljednji servis", "Sljedeći servis"],
          ])
            check(!d[b] || !d[a] || d[b] >= d[a], "Provjerite datume.");
          if (id) {
            const old = (await q("select d from records where id=$1", [id]))[0]
              .d;
            check(old.Grupa === d.Grupa, "Grupa mora ostati ista.");
            const loans = JSON.parse(old._loans || "[]");
            if (old.Radnik && !old.Povrat) {
              check(
                d.Radnik === old.Radnik && d.Predaja === old.Predaja,
                "Stavka je zadužena. Prvo sačuvajte povrat za trenutnog radnika.",
              );
              if (d.Povrat)
                loans.push({
                  worker: old.Radnik,
                  start: old.Predaja,
                  end: d.Povrat,
                });
            }
            if (old.Povrat && old.Radnik) {
              if (
                !loans.some(
                  (x: any) => x.worker === old.Radnik && x.end === old.Povrat,
                )
              )
                loans.push({
                  worker: old.Radnik,
                  start: old.Predaja,
                  end: old.Povrat,
                });
              if (d.Radnik !== old.Radnik || !d.Povrat)
                check(
                  !d.Radnik || (!d.Povrat && d.Predaja >= old.Povrat),
                  "Obrišite datum povrata i unesite novu predaju nakon prethodnog povrata.",
                );
            }
            d._loans = JSON.stringify(loans);
            const log = JSON.parse(old._log || "[]");
            if (
              ["Predaja", "Radnik", "Projekt", "Povrat"].some(
                (n) => old[n] !== d[n],
              ) &&
              (old.Radnik || old.Projekt)
            ) {
              const who = old.Radnik
                ? (
                    await q("select d from records where id=$1", [old.Radnik])
                  )[0]?.d["Ime i prezime"]
                : "";
              const site = old.Projekt
                ? (
                    await q("select d from records where id=$1", [old.Projekt])
                  )[0]?.d.Naziv
                : "";
              log.push(
                [old.Predaja, who, site, old.Povrat || "prethodno zaduženje"]
                  .filter(Boolean)
                  .join(" · "),
              );
            }
            if (
              old["Posljednji servis"] &&
              [
                "Posljednji servis",
                "Opis servisa",
                "Servis EUR",
                "Faktura servisa",
              ].some((n) => old[n] !== d[n])
            )
              log.push(
                [
                  old["Posljednji servis"],
                  old["Opis servisa"],
                  old["Servis EUR"] && eur(old["Servis EUR"]),
                  old["Faktura servisa"],
                ]
                  .filter(Boolean)
                  .join(" · "),
              );
            d._log = JSON.stringify(log);
          }
        }
        if (k === "Zaposleni" && id) {
          const [before] = await q("select d from records where id=$1", [id]);
          if (before.d.Projekt !== d.Projekt || d.Status !== "Aktivan")
            await q("delete from delegations where person=$1", [id]);
          if (d.Status !== "Aktivan")
            await q(
              "delete from delegations where uid in (select uid from account_worker where worker=$1)",
              [id],
            );
        }
        if (k === "Zaposleni" && id) {
          const [old] = await q("select d from records where id=$1", [id]);
          const history = new Set<string>(JSON.parse(old.d._history || "[]"));
          if (old.d.Projekt && old.d.Projekt !== d.Projekt) {
            const [project] = await q("select d from records where id=$1", [
              old.d.Projekt,
            ]);
            if (project) history.add(project.d.Naziv);
          }
          d._history = JSON.stringify([...history]);
        }
        if (k === "Radni sati" && id) {
          const [{ d: old }] = await q("select d from records where id=$1", [
            id,
          ]);
          if (old._submit) {
            check(
              old.Radnik === d.Radnik &&
                old.Projekt === d.Projekt &&
                d.Datum === old.Datum &&
                d.Sati === old.Sati &&
                d.Status === old.Status,
              "Odluku donesite preko ikone za odobravanje sati.",
            );
            for (const field of ["_submit", "_at", "_review"])
              if (old[field]) d[field] = old[field];
          }
        }
        if (payroll)
          await validatePay(q, check, k, id, d, f.get("file"), u.login);
        const args = [
          d,
          d.Radnik || d.Odgovorni || null,
          d.Projekt || null,
          d.Naručilac || d.Partner || null,
        ];
        if (id)
          await q(
            "update records set d=$1,employee=$2,project=$3,partner=$4,revision=revision+1 where id=$5",
            [...args, id],
          );
        else
          result = (
            await q(
              "insert into records(d,employee,project,partner,kind) values($1,$2,$3,$4,$5) returning id",
              [...args, k],
            )
          )[0].id;
        if (k === "Inventar") await indexAsset(db, result, d);
        if (k === "Zaposleni" || k === "Inventar") {
          const photo = f.get("photo");
          if (photo instanceof File && photo.size) {
            check(
              photo.size <= 2097152 && /\.(png|jpe?g|webp)$/i.test(photo.name),
              "Odaberite PNG, JPEG ili WebP do 2 MB.",
            );
            const img = sharp(Buffer.from(await photo.arrayBuffer()), {
              limitInputPixels: 16000000,
            });
            const meta = await img.metadata();
            check(
              ["png", "jpeg", "webp"].includes(meta.format || "") &&
                photo.type === "image/" + meta.format,
              "Neispravna slika.",
            );
            const bytes = await img
              .rotate()
              .resize(384, 384, { fit: "cover" })
              .webp()
              .toBuffer();
            await q("update records set attachment=$1,ext='webp' where id=$2", [
              bytes,
              result,
            ]);
          } else if (get("removePhoto") === "on")
            await q("update records set attachment=null,ext=null where id=$1", [
              result,
            ]);
        }
        const file = f.get("file");
        if (!id && k === "Plate") await indexPay(q, result, k, d, null);
        if (
          (k === "Dokumenti" || k === "Refundacije") &&
          file instanceof File &&
          file.size
        ) {
          const buf = Buffer.from(await file.arrayBuffer()),
            ext = file.name.split(".").pop()?.toLowerCase() || "";
          const sig: Record<string, string> = {
            pdf: "255044462d",
            jpg: "ffd8ff",
            jpeg: "ffd8ff",
            png: "89504e470d0a1a0a",
          };
          check(
            file.size <= 5242880 &&
              Object.hasOwn(sig, ext) &&
              buf.toString("hex", 0, 8).startsWith(sig[ext]),
            "Dozvoljen je PDF, JPG ili PNG do 5 MB.",
          );
          if (ext === "pdf")
            check(buf.subarray(-2048).includes("%%EOF"), "Neispravan PDF.");
          else {
            const image = sharp(buf, { limitInputPixels: 25000000 });
            const meta = await image.metadata();
            check(
              meta.format === (ext === "png" ? "png" : "jpeg"),
              "Neispravna slika.",
            );
            await image.resize(8, 8).toBuffer();
          }
          if (k === "Refundacije") await indexPay(q, result, k, d, buf);
          await q("update records set attachment=$1,ext=$2 where id=$3", [
            buf,
            ext,
            result,
          ]);
        }
      }
    }
    await q("insert into audit(actor,event) values($1,$2)", [
      u.login,
      (action === "delete" ? "Brisanje" : id ? "Izmjena" : "Unos") +
        " • " +
        k +
        " #" +
        result +
        details,
    ]);
    await q("commit");
    return NextResponse.json({ id: result });
  } catch (e: any) {
    await db.query("rollback");
    return error(
      e.code === "23503"
        ? "Zapis ima povezane evidencije."
        : e.code === "23505"
          ? "Račun, mjesečna isplata, naziv, šifra, serijski broj, registracija ili VIN već postoji."
          : e.message.startsWith("!")
            ? e.message.slice(1)
            : "Provjerite podatke i vezu s bazom.",
    );
  } finally {
    db.release();
  }
}
