export const accessTable =
  "delegations(uid int not null,site int not null,person int,cap varchar(16) not null,scope_key varchar(80) primary key,foreign key(uid) references accounts(id) on delete cascade,foreign key(site) references records(id) on delete cascade,foreign key(person) references records(id) on delete cascade)";
export const rights = {
  read: "Pregled projekta",
  site: "Promjena statusa projekta",
  entry: "Unos sati za radnike",
  hours: "Odobravanje i odbijanje sati",
  tasks: "Dodjela zadataka i promjena statusa",
};
export const permits = (grants, cap, site, person) =>
  grants.some(
    (r) =>
      r.cap === cap &&
      String(r.site) === String(site) &&
      (!r.person || String(r.person) === String(person)),
  );
export async function scope(q, u) {
  const all = await q("select id,d from records where kind='Zaposleni'");
  const people = all.filter((r) => r.d.Status === "Aktivan");
  const [account] = await q("select worker from account_worker where uid=$1", [
    u.id,
  ]);
  const me = people.find((p) => p.id === account?.worker);
  const grants =
    u.role === "Admin"
      ? await q("select uid,site,person,cap,scope_key from delegations")
      : me && u.role === "Standard"
        ? await q(
            "select uid,site,person,cap,scope_key from delegations where uid=$1",
            [u.id],
          )
        : [];
  const valid =
    u.role === "Admin"
      ? grants
      : grants.filter(
          (g) =>
            !g.person ||
            people.some(
              (p) => p.id === g.person && p.d.Projekt === String(g.site),
            ),
        );
  const team =
    u.role === "Standard"
      ? people
          .filter((p) => permits(valid, "tasks", p.d.Projekt, p.id))
          .map((p) => ({
            id: p.id,
            site: p.d.Projekt,
            name: p.d["Ime i prezime"],
          }))
      : [];
  return { grants: valid, team, me, people };
}
export function restrict(rows, access) {
  const { me, grants, team } = access;
  const personal = me ? String(me.id) : null;
  const permitted = new Set(grants.map((g) => String(g.site)));
  if (me) permitted.add(me.d.Projekt);
  for (const r of rows)
    if (personal && r.d.Odgovorni === personal && r.kind === "Projekti")
      permitted.add(String(r.id));
  for (let i = rows.length - 1; i >= 0; i--) {
    const { id, d, kind } = rows[i];
    if (kind === "Zadaci") {
      const allowed = team.some(
        (w) => w.site === d.Projekt && String(w.id) === d.Radnik,
      );
      if (allowed) d._manage = "1";
      if (!allowed && (!personal || personal !== d.Radnik)) rows.splice(i, 1);
      else permitted.add(d.Projekt);
    }
  }
  for (let i = rows.length - 1; i >= 0; i--)
    if (rows[i].kind === "Projekti" && !permitted.has(String(rows[i].id)))
      rows.splice(i, 1);
}
export async function delegate(q, u, action, get, check, statusKeys) {
  await q("begin");
  await q("select pg_advisory_xact_lock(3478,12)");
  const [actor] = await q(
    "select role,active from accounts where id=$1 for update",
    [u.id],
  );
  check(actor?.active && actor.role === u.role);
  const { me, people, grants, team } = await scope(q, u);
  let event = "";
  if (action === "grant" || action === "revoke") {
    check(u.role === "Admin");
    if (action === "revoke") {
      const rule = grants.find((g) => g.scope_key === get("key"));
      check(rule, "Pravo više nije aktivno.");
      await q("delete from delegations where scope_key=$1", [rule.scope_key]);
      event = "Ukinuto pravo · " + rule.scope_key;
    } else {
      const uid = Number(get("uid")),
        site = Number(get("site")),
        cap = get("cap"),
        person =
          get("person") === "all"
            ? null
            : get("person")
              ? Number(get("person"))
              : null;
      check(
        Number.isSafeInteger(uid) &&
          Number.isSafeInteger(site) &&
          Object.hasOwn(rights, cap) &&
          (["hours", "entry", "tasks"].includes(cap)
            ? get("person") === "all" ||
              (Number.isSafeInteger(person) && person > 0)
            : !get("person")),
      );
      const [target] = await q(
        "select role,active,worker from accounts left join account_worker on uid=id where id=$1",
        [uid],
      );
      check(
        target?.active &&
          target.role === "Standard" &&
          people.some((p) => p.id === target.worker) &&
          String(target.worker) === get("worker"),
        "Odaberite aktivan standardni račun povezan s aktivnim radnikom.",
      );
      check(
        (
          await q("select id from records where id=$1 and kind='Projekti'", [
            site,
          ])
        ).length,
      );
      check(
        !person ||
          (["tasks", "entry", "hours"].includes(cap) &&
            people.some(
              (p) => p.id === person && p.d.Projekt === String(site),
            ) &&
            !(cap === "hours" && person === target.worker)),
        "Osoba mora biti raspoređena na odabrani projekt. Vlastiti sati se ne mogu odobravati.",
      );
      check(
        !grants.some(
          (g) =>
            g.uid === uid &&
            g.site === site &&
            g.cap === cap &&
            (!person || !g.person || g.person === person),
        ),
        "Pravo već postoji ili se preklapa s ranijom dodjelom.",
      );
      const key = [uid, site, cap, person || "svi"].join("-");
      await q(
        "insert into delegations(uid,site,person,cap,scope_key) values($1,$2,$3,$4,$5)",
        [uid, site, person, cap, key],
      );
      event = "Dodijeljeno pravo · " + key;
    }
  } else {
    check(u.role === "Standard" && me);
    const site = get("site"),
      person = get("person"),
      id = Number(get("id")),
      status = get("Status");
    check(/^[1-9]\d*$/.test(site));
    const [project] = await q(
      "select d,revision from records where id=$1 and kind='Projekti' for update",
      [site],
    );
    check(project);
    if (action === "siteStatus") {
      check(
        permits(grants, "site", site) &&
          statusKeys("Projekti").includes(status) &&
          get("revision") === String(project.revision),
        "Nemate pravo ili je projekt izmijenjen.",
      );
      event = "Projekt #" + site + " · " + project.d.Status + " → " + status;
      project.d.Status = status;
      await q("update records set d=$1,revision=revision+1 where id=$2", [
        project.d,
        site,
      ]);
    } else if (action === "assignTask") {
      const Rok = get("Rok"),
        Zadatak = get("Zadatak"),
        Opis = get("Opis"),
        Prioritet = get("Prioritet");
      check(
        team.some((p) => String(p.id) === person && p.site === site) &&
          Zadatak &&
          Zadatak.length <= 240 &&
          Opis.length <= 500 &&
          ["Normalan", "Visok", "Nizak"].includes(Prioritet) &&
          /^20\d\d-\d\d-\d\d$/.test(Rok) &&
          Number.isFinite(Date.parse(Rok)) &&
          new Date(Rok).toISOString().startsWith(Rok),
        "Provjerite radnika, projekt, zadatak i rok.",
      );
      const d = {
        Zadatak,
        Opis,
        Rok,
        Prioritet,
        Radnik: person,
        Projekt: site,
        Status: "Otvoreno",
        _assigned: new Date().toISOString(),
        _completed: "",
      };
      const [saved] = await q(
        "insert into records(d,employee,project,kind) values($1,$2,$3,$4) returning id",
        [d, person, site, "Zadaci"],
      );
      event =
        "Zadatak #" + saved.id + " · projekt #" + site + " · radnik #" + person;
    } else {
      check(
        action === "taskStatus" &&
          statusKeys("Zadaci").includes(status) &&
          Number.isSafeInteger(id),
      );
      const [r] = await q(
        "select d,revision from records where id=$1 and kind='Zadaci' for update",
        [id],
      );
      check(
        r &&
          r.d.Projekt === site &&
          team.some((p) => String(p.id) === r.d.Radnik && p.site === site) &&
          get("revision") === String(r.revision),
        "Nemate pravo ili je zadatak izmijenjen.",
      );
      event = "Zadatak #" + id + " · " + r.d.Status + " → " + status;
      r.d.Status = status;
      r.d._completed =
        status === "Završeno" ? r.d._completed || new Date().toISOString() : "";
      await q("update records set d=$1,revision=revision+1 where id=$2", [
        r.d,
        id,
      ]);
    }
  }
  await q("insert into audit(actor,event) values($1,$2)", [u.login, event]);
  await q("commit");
}
