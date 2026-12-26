import { ModulePanel, Profile } from "./module-panel";
import { StatusBadge } from "./badge";
import { useState } from "react";
import { Row, statusKeys } from "./schema";
export type Rule = {
  uid: number;
  site: number;
  person: number | null;
  scope_key: string;
  cap: string;
};
export type Member = { site: string; id: number; name: string };
type Props = {
  rows: Row[];
  grants: Rule[];
  busy: boolean;
  send: (action: string, data: FormData) => Promise<void>;
};
const names: Record<string, string> = {
  read: "Pregled projekta",
  site: "Promjena statusa projekta",
  entry: "Unos sati za radnike",
  hours: "Odobravanje i odbijanje sati",
  tasks: "Dodjela zadataka i promjena statusa",
};
const post = (e: React.FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  return new FormData(e.currentTarget);
};
export function Permissions({
  profiles,
  self,
  rows,
  grants,
  send,
  busy,
  edit,
  uid,
  choose,
}: {
  profiles: Profile[];
  self: number;
  edit: (r: Row) => void;
  uid: string;
  choose: (v: string) => void;
} & Props) {
  const [site, pick] = useState(""),
    [cap, set] = useState("read");
  const accounts = rows.filter((r) => r.kind === "Postavke"),
    projects = rows.filter((r) => r.kind === "Projekti"),
    workers = rows.filter((r) => r.kind === "Zaposleni");
  const user = accounts.find((a) => String(a.id) === uid),
    worker = workers.find((r) => String(r.id) === user?.d.Radnik);
  const rules = grants.filter((r) => String(r.uid) === uid);
  const profile = profiles.find((p) => String(p.uid) === uid);
  const personal = cap === "entry" || cap === "tasks" || cap === "hours";
  const team = workers.filter(
    (r) =>
      r.d.Status === "Aktivan" &&
      r.d.Projekt === site &&
      (cap !== "hours" || worker?.id !== r.id),
  );
  return (
    <section className="permissions">
      <h2>Računi i ovlaštenja</h2>
      <div className="roles">
        <div>
          <b>Standard</b>Vlastiti raspored i zadaci, unos sati i dodijeljena
          prava.
        </div>
        <div>
          <b>Pregled</b>Širok uvid u poslovne podatke, finansije i dokumente,
          bez izmjena.
        </div>
        <div>
          <b>Admin</b>Svi moduli, plate, pristupi i odobrenja.
        </div>
      </div>
      <label>
        1. Odaberite korisnički račun
        <select
          value={uid}
          onChange={(e) => {
            choose(e.target.value);
            pick("");
            set("read");
          }}
        >
          <option value="">Odaberite račun</option>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.d.Korisnik} · {a.d.Uloga} · {a.d.Status}
            </option>
          ))}
        </select>
      </label>
      {user && (
        <>
          <div className="permitRow">
            <span>
              <b>{worker?.d["Ime i prezime"] || "Radnik nije povezan"}</b>
              {worker && (
                <>
                  {" "}
                  · <StatusBadge status={worker.d.Status} />
                </>
              )}
            </span>
            <button
              className="soft"
              disabled={user.id === self}
              onClick={() => edit(user)}
            >
              Uredi račun i vezu
            </button>
          </div>
          {user.d.Uloga === "Standard" && (
            <ModulePanel
              key={uid + (profile?.d.version || "")}
              uid={user.id}
              profile={profile}
              busy={busy}
              send={send}
            />
          )}
          {profile ? (
            <p>
              Projektne dodjele su isključene dok je aktivan pristup po
              modulima.
            </p>
          ) : user.d.Uloga !== "Standard" ? (
            <p>
              Za precizna prava koristite ulogu Standard. Šire uloge imaju
              pristup prema opisu iznad.
            </p>
          ) : user.d.Status !== "Aktivan" || worker?.d.Status !== "Aktivan" ? (
            <p>
              Aktivirajte račun i povežite ga s aktivnim radnikom preko opcije
              „Uredi račun i vezu“.
            </p>
          ) : (
            <>
              <form
                key={uid}
                onSubmit={(e) => {
                  const data = post(e);
                  data.set("uid", uid);
                  data.set("worker", user.d.Radnik);
                  send("grant", data);
                }}
              >
                <div className="grid">
                  <label>
                    2. Projekt
                    <select
                      name="site"
                      value={site}
                      required
                      onChange={(e) => pick(e.target.value)}
                    >
                      <option value="">Odaberite projekt</option>
                      {projects.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.d.Naziv} · {r.d.Mjesto}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    3. Dozvoljena radnja
                    <select
                      name="cap"
                      value={cap}
                      onChange={(e) => set(e.target.value)}
                    >
                      {Object.entries(names).map(([k, v]) => (
                        <option value={k} key={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </label>
                  {personal && (
                    <label>
                      4. Za koga
                      <select
                        key={site + cap}
                        required
                        name="person"
                        defaultValue=""
                      >
                        <option value="" disabled>
                          Odaberite opseg
                        </option>
                        <option value="all">
                          Cijeli tim · sadašnji i budući
                        </option>
                        {team.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.d["Ime i prezime"]}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                </div>
                <p>
                  Svaka dodjela uključuje pregled odabranog projekta. Plate,
                  dokumenti, finansije i postavke ostaju zaključani.
                </p>
                <button disabled={busy || !site}>Dodaj ovlaštenje</button>
              </form>
              <h3>Aktivna prava</h3>
              {projects
                .filter(
                  (p) =>
                    String(p.id) === worker.d.Projekt ||
                    p.d.Odgovorni === String(worker.id),
                )
                .map((p) => (
                  <div key={p.id} className="permitRow">
                    <span>
                      <b>{p.d.Naziv}</b>
                      {p.d.Odgovorni === String(worker.id)
                        ? "Odgovorni projekta · unos i odobravanje sati tima"
                        : "Vlastiti raspored · pregled i unos sati"}
                    </span>
                    <small>Iz rasporeda ili projekta</small>
                  </div>
                ))}
              {!rules.length && <p>Nema dodatnih ovlaštenja.</p>}
              {rules.map((g) => (
                <div className="permitRow" key={g.scope_key}>
                  <span>
                    <b>{projects.find((p) => p.id === g.site)?.d.Naziv}</b>
                    {names[g.cap]}
                    {g.person
                      ? " · " +
                        workers.find((r) => r.id === g.person)?.d[
                          "Ime i prezime"
                        ]
                      : ["tasks", "entry", "hours"].includes(g.cap)
                        ? " · Cijeli tim"
                        : ""}
                  </span>
                  <button
                    className="soft"
                    disabled={busy}
                    onClick={() => {
                      if (confirm("Ukinuti ovo ovlaštenje?")) {
                        const f = new FormData();
                        f.set("key", g.scope_key);
                        send("revoke", f);
                      }
                    }}
                  >
                    Ukini
                  </button>
                </div>
              ))}
            </>
          )}
        </>
      )}
      <h3>Svi računi</h3>
    </section>
  );
}
export function Work({
  rows,
  grants,
  team,
  send,
  busy,
  hours,
}: { team: Member[]; hours: () => void } & Props) {
  const [site, pick] = useState("");
  const projects = rows.filter(
    (r) => r.kind === "Projekti" && grants.some((g) => g.site === r.id),
  );
  const project = projects.find((p) => String(p.id) === site) || projects[0];
  if (!project) return null;
  const rules = grants.filter((g) => g.site === project.id);
  const tasks = rows.filter(
    (r) =>
      r.kind === "Zadaci" && r.d._manage && r.d.Projekt === String(project.id),
  );
  const status = (r: Row, action: string) => (
    <form
      className="permitRow"
      key={r.kind + r.id + ":" + r.revision}
      onSubmit={(e) => {
        const f = post(e);
        f.set("id", String(r.id));
        f.set("site", String(project.id));
        f.set("revision", String(r.revision));
        send(action, f);
      }}
    >
      <label>
        {r.kind === "Projekti"
          ? "Status projekta"
          : r.d.Zadatak + " · " + r.d.Radnik}
        <select name="Status" defaultValue={r.d.Status}>
          {statusKeys(r.kind).map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
      </label>
      <button disabled={busy}>Sačuvaj status</button>
    </form>
  );
  return (
    <article className="permissions">
      <h2>Moja ovlaštenja</h2>
      <label>
        Projekt
        <select value={project.id} onChange={(e) => pick(e.target.value)}>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.d.Naziv} · {p.d.Mjesto}
            </option>
          ))}
        </select>
      </label>
      <p>{[...new Set(rules.map((r) => names[r.cap]))].join(" · ")}</p>
      {rules.some((g) => g.cap === "site") && status(project, "siteStatus")}
      {rules.some((g) => g.cap === "hours") && (
        <button className="soft" onClick={hours}>
          Pregledaj prijave sati
        </button>
      )}
      {rules.some((g) => g.cap === "tasks") && (
        <>
          <details key={project.id}>
            <summary>+ Dodijeli zadatak</summary>
            <form
              onSubmit={async (e) => {
                const form = e.currentTarget;
                const f = post(e);
                f.set("site", String(project.id));
                await send("assignTask", f);
                if (f.has("saved")) form.reset();
              }}
            >
              <div className="grid">
                <label>
                  Radnik
                  <select name="person" required>
                    <option value="">Odaberite osobu</option>
                    {team
                      .filter((p) => p.site === String(project.id))
                      .map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name}
                        </option>
                      ))}
                  </select>
                </label>
                <label>
                  Zadatak
                  <input name="Zadatak" required maxLength={240} />
                </label>
                <label>
                  Rok
                  <input required name="Rok" type="date" />
                </label>
                <label>
                  Prioritet
                  <select name="Prioritet">
                    <option>Normalan</option>
                    <option>Visok</option>
                    <option>Nizak</option>
                  </select>
                </label>
              </div>
              <label>
                Opis
                <input name="Opis" maxLength={500} />
              </label>
              <button disabled={busy}>Dodijeli zadatak</button>
            </form>
          </details>
          {tasks.map((t) => status(t, "taskStatus"))}
        </>
      )}
    </article>
  );
}
