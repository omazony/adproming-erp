import { scope, permits } from "./access.mjs";
import { today } from "./invoices.mjs";
export async function desk(q, u) {
  if (u.role === "Pregled") return null;
  const access = await scope(q, u);
  const [link] = await q("select worker from account_worker where uid=$1", [
    u.id,
  ]);
  const rows = await q(
    "select id,kind,d from records where kind in ('Zaposleni','Projekti','Radni sati') order by id desc",
  );
  const find = (k, id) =>
    rows.find((r) => r.kind === k && String(r.id) === String(id))?.d;
  const who = find("Zaposleni", link?.worker);
  const worker = who?.Status === "Aktivan" ? String(link.worker) : "";
  const site = worker && find("Projekti", who.Projekt);
  const project = site?.Status === "Aktivan" ? who.Projekt : "";

  const sites = rows.filter(
    (r) => r.kind === "Projekti" && r.d.Status === "Aktivan",
  );
  const lead = (s) => !!worker && s.d.Odgovorni === worker;
  const canReview =
    u.role === "Admin" ||
    u.manageHours ||
    rows.some((r) => r.kind === "Projekti" && lead(r)) ||
    access.grants.some((g) => g.cap === "hours");
  const options = access.people
    .map((p) => ({
      id: String(p.id),
      name: p.d["Ime i prezime"],
      assigned: p.d.Projekt,
      sites: sites
        .filter(
          (s) =>
            u.role === "Admin" ||
            u.manageHours ||
            (p.d.Projekt === String(s.id) &&
              (String(p.id) === worker ||
                lead(s) ||
                permits(access.grants, "entry", s.id, p.id))),
        )
        .map((s) => ({ id: String(s.id), name: s.d.Naziv })),
    }))
    .filter((p) => p.sites.length)
    .sort((a, b) => a.name.localeCompare(b.name, "bs"));
  const own = [],
    queue = [];
  for (const { id, d, kind } of rows) {
    if (kind !== "Radni sati") continue;
    const s = find("Projekti", d.Projekt);
    const item = {
      id,
      date: d.Datum,
      hours: d.Sati,
      status: d.Status,
      site: s?.Naziv,
      name: find("Zaposleni", d.Radnik)?.["Ime i prezime"],
      note: d.Opis,
      type: d.Vrsta,
    };
    if (worker === d.Radnik) own.push(item);
    else if (d._submit === String(u.id)) {
      if (
        u.role === "Admin" ||
        u.manageHours ||
        options.some(
          (p) =>
            p.id === d.Radnik && p.sites.some((site) => site.id === d.Projekt),
        )
      )
        own.push(item);
    } else if (
      d.Status === "Na čekanju" &&
      (u.role === "Admin" ||
        u.manageHours ||
        (worker &&
          (s?.Odgovorni === worker ||
            (permits(access.grants, "hours", d.Projekt, d.Radnik) &&
              access.people.some(
                (p) => String(p.id) === d.Radnik && p.d.Projekt === d.Projekt,
              )))))
    )
      queue.push(item);
  }
  return {
    options,
    canReview,
    worker,
    project,
    label: site?.Naziv,
    own,
    queue,
    today: today(),
  };
}
export async function hoursAction(q, u, check, get, action, id) {
  await q("begin");
  await q("select pg_advisory_xact_lock(3478,12)");
  const state = await desk(q, u);
  check(state, "Nedozvoljeno.");
  let event;
  if (action === "submitHours") {
    const worker = get("Radnik") || state.worker,
      project = get("Projekt"),
      Vrsta = get("Vrsta") || "Redovni";
    check(
      state.options.some(
        (p) => p.id === worker && p.sites.some((s) => s.id === project),
      ),
      "Nemate pravo unosa za tog radnika i projekt.",
    );
    check(["Redovni", "Prekovremeni", "Noćni", "Vikend"].includes(Vrsta));
    const Datum = get("Datum"),
      Sati = get("Sati"),
      Opis = get("Opis");

    check(
      /^20\d\d-\d\d-\d\d$/.test(Datum) &&
        Number.isFinite(Date.parse(Datum)) &&
        new Date(Datum).toISOString().startsWith(Datum) &&
        Datum <= today() &&
        /^\d{1,2}(\.\d{1,2})?$/.test(Sati) &&
        +Sati > 0 &&
        +Sati <= 24 &&
        Opis.length <= 500,
      "Provjerite datum, sate i opis.",
    );

    const day = (
      await q(
        "select d from records where kind='Radni sati' and employee=$1 for update",
        [worker],
      )
    )
      .map((r) => r.d)
      .filter((d) => d.Datum === Datum && d.Status !== "Odbijeno");
    check(
      !day.some((d) => d.Projekt === project && d.Vrsta === Vrsta),
      "Za taj datum, projekt i vrstu sati prijava već postoji.",
    );
    check(
      day.reduce(
        (n, d) => n + Math.round(Number(d.Sati) * 100),
        Math.round(+Sati * 100),
      ) <= 2400,
      "Ukupan broj sati radnika za dan prelazi 24.",
    );
    const d = {
      Datum,
      Sati,
      Opis,
      Projekt: project,
      Radnik: worker,
      Vrsta,
      Status: "Na čekanju",
      _submit: String(u.id),
    };
    id = (
      await q(
        "insert into records(d,employee,project,kind) values($1,$2,$3,$4) returning id",
        [d, worker, project, "Radni sati"],
      )
    )[0].id;
    event = "Predato";
  } else {
    event = get("Status");
    check(
      state.queue.some((r) => r.id === id) &&
        ["Odobreno", "Odbijeno"].includes(event),
      "Zahtjev nije dostupan.",
    );
    const [{ d }] = await q("select d from records where id=$1 for update", [
      id,
    ]);
    check(d.Status === "Na čekanju" && d._submit !== String(u.id));
    Object.assign(d, {
      Status: event,
      _review: String(u.id),
      _at: new Date().toISOString(),
    });
    await q("update records set d=$1,revision=revision+1 where id=$2", [d, id]);
  }
  await q("insert into audit(actor,event) values($1,$2)", [
    u.login,
    event + " · Radni sati #" + id,
  ]);
  await q("commit");
}
