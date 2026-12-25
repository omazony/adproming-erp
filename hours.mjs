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
    };
    if (worker === d.Radnik) own.push(item);
    else if (
      d.Status === "Na čekanju" &&
      (u.role === "Admin" ||
        (worker &&
          (s?.Odgovorni === worker ||
            (permits(access.grants, "hours", d.Projekt, d.Radnik) &&
              access.people.some(
                (p) => String(p.id) === d.Radnik && p.d.Projekt === d.Projekt,
              )))))
    )
      queue.push(item);
  }
  return { worker, project, label: site?.Naziv, own, queue, today: today() };
}
export async function hoursAction(q, u, check, get, action, id) {
  await q("begin");
  await q("select pg_advisory_xact_lock(3478,12)");
  const state = await desk(q, u);
  check(state, "Nedozvoljeno.");
  let event;
  if (action === "submitHours") {
    const { worker, project } = state;
    const Datum = get("Datum"),
      Sati = get("Sati"),
      Opis = get("Opis");
    check(
      project &&
        get("Projekt") === project &&
        (!get("Radnik") || get("Radnik") === worker),
      "Provjerite raspored.",
    );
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
    check(
      !state.own.some((r) => r.date === Datum && r.status !== "Odbijeno"),
      "Sati su već predati za taj dan.",
    );
    const d = {
      Datum,
      Sati,
      Opis,
      Projekt: project,
      Radnik: worker,
      Vrsta: "Redovni",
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
