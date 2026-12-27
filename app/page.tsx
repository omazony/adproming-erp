"use client";
import History from "./history-panel";
import { ProjectCard, RecordFrame, Sections } from "./profile";
import { defaults, orderRows, SortTitle, ViewControls } from "./grid-view";
import {
  LockKeyhole,
  ClipboardCheck,
  Plus,
  Menu as MenuIcon,
} from "lucide-react";
import { ProjectMap, CityPicker } from "./map";
import { invoice } from "../invoices.mjs";
import { TaskStats, duration, stamp } from "./tasks";
import { StatusBadge } from "./badge";
import { eur } from "./currency";
import { Notifications, Notice } from "./bell";
import { Fund, Days } from "./leave-ui";
import { expiry, matches, DocumentFilters, CountryField } from "./documents";
import { Inventory, tabs, deadlines } from "./inventory";
import { PrintReport } from "./print";
import { Charts, Menu, Icon } from "./charts";
import { Avatar, Employee } from "./employee";
import { Fragment, useEffect, useRef, useState } from "react";
import { statusKeys, fields, visible, links, Row } from "./schema";
import { Quick, Desk } from "./quick";
import { Goal, Annual } from "./annual";
import { Rule, Member, Permissions, Work } from "./permissions";
import type { Profile } from "./module-panel";
type State = {
  moduleRights: Record<string, string> | null;
  refs: Row[];
  profiles: Profile[];
  grants: Rule[];
  team: Member[];
  goals: Goal[];
  quick: Desk | null;
  messages: Notice[];
  rows: Row[];
  u: { id: number; login: string; role: string };
  labels: Row[];
  audit: { id: number; actor: string; event: string; at_time: string }[];
};
const home = "Kontrolna ploča",
  report = "Izvještaji";
const today = new Date().toISOString().slice(0, 10);
const fmt = (n: number) =>
  new Intl.NumberFormat("de-DE", { maximumFractionDigits: 2 }).format(n / 100);
const money = (n: number) => eur(n / 100);
const first = (r: Row) => r.d[fields(r.kind)[0].name] || "";
const brand = <img className="brand" alt="AD Proming" src="/ad-proming.png" />;
export default function Page() {
  const listPosition = useRef({ y: 0, top: 0, left: 0 });
  const [kanban, boardMode] = useState(false);
  const [bills, billMode] = useState(false),
    [paid, payment] = useState("");
  const [focus, focusOn] = useState(0);
  const [docFilters, setDocs] = useState<Record<string, string>>({});
  const [tab, setTab] = useState("Vozila");
  const [target, choose] = useState(0);
  const [accountId, chooseAccount] = useState("");
  const [quick, setQuick] = useState<false | "entry" | "review">(false);
  const [printing, printId] = useState<number | null>(null);
  const [person, selectPerson] = useState(0);
  const [drawer, toggle] = useState(false);
  const [s, set] = useState<State>(),
    [k, go] = useState(home),
    [query, search] = useState(""),
    [edit, open] = useState<Row>(),
    [err, msg] = useState(""),
    [password, changePassword] = useState(false),
    [busy, lock] = useState(false),
    [status, filter] = useState("");
  const [view, changeView] = useState(defaults),
    [expanded, expand] = useState(0);
  function nav(m: string) {
    boardMode(false);
    printId(null);
    listPosition.current = { y: 0, top: 0, left: 0 };
    changeView(defaults);
    expand(0);
    setQuick(false);
    changePassword(false);
    billMode(false);
    payment("");
    focusOn(0);
    setDocs({});
    selectPerson(0);
    toggle(false);
    go(m);
    window.scrollTo(0, 0);
    search("");
    filter("");
    open(undefined);
    msg("");
  }
  async function send(action: string, data = new FormData(), r?: Row) {
    if (
      action === "delete" &&
      !confirm("Trajno obrisati zapis „" + first(r!) + "“?")
    )
      return;
    lock(true);
    msg("");
    if (r) {
      data.set("id", String(r.id));
      data.set("revision", String(r.revision));
      data.set("kind", r.kind);
    }
    if (action === "delete") data.set("confirm", "DA");
    try {
      data.set("action", action);
      const res = await fetch("/api", { method: "POST", body: data });
      if (!res.ok) {
        if (res.status === 401) {
          set(undefined);
          nav(home);
        }
        if (action !== "load" || res.status !== 401)
          msg((await res.json()).message);
        return;
      }
      if (
        action === "submitHours" ||
        action === "reviewHours" ||
        action === "goals" ||
        action === "assignTask"
      )
        data.set("saved", "1");
      if (action === "file") {
        download(await res.blob(), "AD-" + r!.id + "." + r!.ext);
        return;
      }
      if (action === "load") {
        const next: State = await res.json();
        set(next);
        if (!s && next.moduleRights)
          nav(Object.keys(next.moduleRights)[0] || home);
      } else if (action === "logout") {
        set(undefined);
        nav(home);
      } else {
        open(undefined);
        changePassword(false);
        await send("load");
      }
    } catch {
      msg("Veza sa serverom nije dostupna.");
    } finally {
      lock(false);
    }
  }
  useEffect(() => {
    void send("load");
  }, []);
  useEffect(() => {
    if (!s || busy || edit || password || printing !== null) return;
    const refresh = setInterval(() => {
      if (!document.hidden) void send("load");
    }, 60000);
    return () => clearInterval(refresh);
  }, [s, busy, edit, password, printing]);
  function download(blob: Blob, name: string) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  }
  if (!s)
    return (
      <section className="login">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send("login", new FormData(e.currentTarget));
          }}
        >
          {brand}
          <small>DEMO · TESTNI PODACI</small>
          <h1>Prijava u ERP</h1>
          <label>
            Korisnik
            <input name="login" required autoComplete="username" />
          </label>
          <label>
            Lozinka
            <input
              name="pass"
              type="password"
              required
              autoComplete="current-password"
            />
          </label>
          <p role="alert">{err}</p>
          <button disabled={busy}>Prijava</button>
        </form>
      </section>
    );
  const { rows, u } = s,
    admin = u.role === "Admin",
    limited = u.role === "Standard" && !s.moduleRights;
  const locked = (m: string) => Boolean(s.moduleRights && !s.moduleRights[m]);
  const denied = locked(k),
    canEdit = admin || s.moduleRights?.[k] === "manage";
  const item =
    k === "Inventar"
      ? rows.find((r) => r.kind === k && r.id === person)
      : undefined;
  const selected = ["Zaposleni", "Projekti"].includes(k)
    ? rows.find((r) => r.kind === k && r.id === person)
    : undefined;
  const can = (m: string) =>
    !locked(m) &&
    visible(
      u.role === "Standard" && s.moduleRights ? "Admin" : u.role,
    ).includes(m) &&
    (!["Plate", "Refundacije"].includes(m) || admin);
  function detail(id: number) {
    const grid = document.querySelector(".recordGrid");
    if (!person)
      listPosition.current = {
        y: window.scrollY,
        top: grid?.scrollTop || 0,
        left: grid?.scrollLeft || 0,
      };
    selectPerson(id);
    window.scrollTo(0, 0);
  }
  function returnToList() {
    selectPerson(0);
    requestAnimationFrame(() => {
      const { y, top, left } = listPosition.current;
      document.querySelector(".recordGrid")?.scrollTo(left, top);
      window.scrollTo(0, y);
    });
  }
  const bell = (
    <Notifications
      items={s.messages}
      mark={async (key, seen) => {
        const f = new FormData();
        f.set("key", key);
        f.set("seen", seen ? "1" : "0");
        await send("notice", f);
      }}
      visit={(n) => {
        if (n.kind === "Prijave") {
          choose(n.id);
          msg("");
          setQuick("review");
          return;
        }
        nav(n.kind);
        const r = rows.find((x) => x.kind === n.kind && x.id === n.id);
        if (!r) return;
        if (n.kind === "Inventar") {
          setTab(r.d.Grupa);
          selectPerson(r.id);
        } else {
          if (n.kind === "Finansije") billMode(true);
          focusOn(n.id);
        }
      }}
    />
  );
  const menu = s.moduleRights
    ? [home, ...visible("Admin"), report]
    : [home, ...visible(u.role), ...(limited ? [] : [report])];
  const all = (m: string) => rows.filter((r) => r.kind === m);
  const ref = (kind: string, id: string) =>
    [...all(kind), ...s.refs.filter((r) => r.kind === kind)].find(
      (r) => String(r.id) === id,
    );
  const label = (mod: string, key: string) =>
    s.labels.find((l) => l.d.Modul === mod && l.d["Izvorni status"] === key)?.d
      .Prikaz || key;
  const show = (r: Row, n: string) => {
    if (n === "Sati" && r.kind === "Odsustva")
      return r.d.Vrsta === "Godišnji"
        ? String(
            Math.round(
              (Object.values(JSON.parse(r.d._days || "{}")) as number[]).reduce(
                (a, b) => a + b,
                0,
              ) * 100,
            ) / 100,
          )
        : "—";
    if (r.kind === "Finansije" && r.d.Faktura) {
      const x = invoice(r.d);
      if (n === "Plaćeno EUR") return String(x.paid / 100);
      if (n === "Ostatak EUR") return String(x.rest / 100);
      if (n === "Plaćanje") return x.status;
      if (n === "Dana od izdavanja") return String(x.days);
    }
    if (r.kind === "Zadaci") {
      if (n === "Dodijeljeno") return stamp(r.d._assigned);
      if (n === "Završeno")
        return r.d.Status === "Završeno" ? stamp(r.d._completed) : "—";
      if (n === "Proteklo") return duration(r);
    }
    if (n === "Važenje") return expiry(r.d.Ističe);
    if (r.kind === "Zaposleni" && n === "Projekt" && !r.d.Projekt)
      return "Nije raspoređen";
    if (r.kind === "Inventar" && n === "Radnik" && (r.d.Povrat || !r.d.Radnik))
      return "Nije zaduženo";
    const v = r.d[n],
      target = links[n] && ref(links[n], v);
    return target ? first(target) : n === "Status" ? label(r.kind, v) : v || "";
  };
  const sum = (rs: Row[], n: string) =>
    rs.reduce((a, r) => a + Math.round(Number(r.d[n] || 0) * 100), 0);
  const hours = all("Radni sati"),
    finance = all("Finansije"),
    projects = all("Projekti"),
    workers = all("Zaposleni");
  const amount = (type: string, rs = finance) =>
    sum(
      rs.filter((r) => r.d.Tip === type),
      "Iznos EUR",
    );
  const income = amount("Prihod"),
    cost = amount("Trošak");
  const active = (rs: Row[]) =>
    rs.filter((r) => r.d.Status === "Aktivan").length;
  const stats = [
    ["Aktivni projekti", active(projects), "Projekti"],
    ["Aktivni zaposleni", active(workers), "Zaposleni"],
    ["Evidentirani sati", fmt(sum(hours, "Sati")), "Radni sati"],
    ["Prihodi", money(income), "Finansije"],
    ["Troškovi", money(cost), "Finansije"],
    ["Razlika", money(income - cost), report],
  ];
  const reports: Row[] = [...projects, ...workers].map((r) => {
    const project = r.kind === "Projekti",
      key = project ? "Projekt" : "Radnik";
    const match = (x: Row) => x.d[key] === String(r.id),
      hs = hours.filter(match),
      fs = finance.filter(match);
    const a = amount("Prihod", fs),
      b = amount("Trošak", fs);
    const d: Record<string, string> = {
      Grupa: key,
      Naziv: first(r),
      Sati: String(sum(hs, "Sati") / 100),
      Odobreno: String(
        sum(
          hs.filter((x) => x.d.Status === "Odobreno"),
          "Sati",
        ) / 100,
      ),
    };
    if (project)
      Object.assign(d, {
        "Prihod EUR": String(a / 100),
        "Trošak EUR": String(b / 100),
        "Razlika EUR": String((a - b) / 100),
        "Vrijednost EUR": r.d["Vrijednost EUR"],
        "Plan EUR": r.d["Plan EUR"],
      });
    return { ...r, d };
  });
  const records =
    k === report
      ? reports
      : all(k).filter((r) => k !== "Inventar" || r.d.Grupa === tab);
  const available =
    k === "Finansije" && bills
      ? [
          "Faktura",
          "Projekt",
          "Partner",
          "Datum",
          "Dospijeće",
          "Dana od izdavanja",
          "Tip",
          "Iznos EUR",
          "Plaćeno EUR",
          "Ostatak EUR",
          "Plaćanje",
          "Opis",
        ]
      : k === report
        ? [
            "Grupa",
            "Naziv",
            "Sati",
            "Odobreno",
            "Prihod EUR",
            "Trošak EUR",
            "Razlika EUR",
            "Vrijednost EUR",
            "Plan EUR",
          ]
        : fields(k)
            .map((f) => f.name)
            .filter(
              (n) =>
                n !== "Lozinka" &&
                (k !== "Inventar" ||
                  [
                    "Predmet",
                    "Oznaka",
                    "Registracija",
                    "Serijski broj",
                    ...(canEdit ? ["Nabavna cijena EUR"] : []),
                    "Radnik",
                    "Projekt",
                    "Povrat",
                    "Status",
                    "Stanje",
                    "Sljedeći servis",
                    "Kalibracija",
                  ].includes(n)) &&
                (k !== "Zaposleni" ||
                  ["Ime i prezime", "Projekt", "Pozicija", "Status"].includes(
                    n,
                  )) &&
                (!limited ||
                  ![
                    "Vrijednost EUR",
                    "Plan EUR",
                    "Naručilac",
                    "Odgovorni",
                  ].includes(n)),
            );
  if (k === "Zadaci") available.push("Dodijeljeno", "Završeno", "Proteklo");
  if (k === "Plate")
    available.push("Refundacije EUR", "Ukupno EUR", "Ostatak EUR", "Isplata");
  if (k === "Odsustva") available.push("Sati");
  if (k === "Dokumenti") available.splice(2, 0, "Važenje");
  const choices = available.filter(
    (n) =>
      k !== report ||
      ((!n.endsWith("EUR") || !locked("Finansije")) &&
        (!["Sati", "Odobreno"].includes(n) || !locked("Radni sati"))),
  );
  const cols = choices.filter((n) => !view.hidden.includes(n));
  const compact = new Set([
    cols[0],
    ...cols.filter((n) =>
      [
        "Status",
        "Radnik",
        "Projekt",
        "Iznos EUR",
        "Datum",
        "Rok",
        "Ističe",
        "Sati",
        "Oznaka",
        "Plaćanje",
        "Pozicija",
        "Mjesto",
        "Tip",
        "Uloga",
      ].includes(n),
    ),
  ]);
  for (const n of cols.slice(0, 3)) if (compact.size < 4) compact.add(n);
  const list = records.filter(
    (r) =>
      (!focus || focus === r.id) &&
      (!bills ||
        k !== "Finansije" ||
        (!!r.d.Faktura && (!paid || paid === invoice(r.d).status))) &&
      (k !== "Dokumenti" || matches(r, docFilters)) &&
      (!status || status === r.d.Status) &&
      cols.some((n) => show(r, n).toLowerCase().includes(query.toLowerCase())),
  );
  if (["Odsustva", "Zadaci", "Dokumenti"].includes(k)) {
    const n = (
      { Odsustva: "Od", Zadaci: "Rok", Dokumenti: "Ističe" } as Record<
        string,
        string
      >
    )[k];
    list.sort((a, b) => a.d[n].localeCompare(b.d[n]));
  }
  orderRows(list, view, cols, show);
  function csv() {
    if (denied) return;
    const quote = (v: string) =>
      '"' +
      (/^[\s]*[=+@-]/.test(v) && !/^-[0-9.,]+$/.test(v) ? "'" : "") +
      v.replaceAll('"', '""') +
      '"';
    download(
      new Blob(
        [
          "\ufeff" +
            [
              cols,
              ...list.map((r) => cols.map((n) => String(show(r, n) ?? ""))),
            ]
              .map((line) => line.map(quote).join(";"))
              .join("\r\n"),
        ],
        { type: "text/csv;charset=utf-8" },
      ),
      "DEMO-" + k + ".csv",
    );
  }
  const overdue = finance.filter((r) => r.d.Faktura && invoice(r.d).late);
  const upcoming = [
    ...all("Inventar").flatMap((r) =>
      deadlines
        .filter((n) => r.d[n])
        .map((n) => ({ ...r, d: { ...r.d, Rok: r.d[n], obaveza: n } })),
    ),
    ...all("Zadaci").filter((r) => r.d.Status !== "Završeno"),
    ...all("Dokumenti").filter((r) => r.d.Ističe),
    ...finance.filter((r) => r.d.Status !== "Plaćeno"),
  ];
  const due = (r: Row) => r.d.Rok || r.d.Ističe || r.d.Datum;
  const shortcut = (r: Row) => (
    <button
      className="line"
      key={r.id + String(r.d.obaveza || "")}
      onClick={() => {
        nav(r.kind);
        if (r.kind === "Inventar") {
          setTab(r.d.Grupa);
          selectPerson(r.id);
        }
        search(first(r));
      }}
    >
      <span>
        <b>
          {r.d.obaveza
            ? r.d.Predmet + " · " + r.d.obaveza
            : r.d.Faktura || first(r)}
        </b>
        <br />
        {show(r, "Radnik") || show(r, "Projekt")} · {r.kind}{" "}
        {r.kind === "Dokumenti" ? (
          <StatusBadge status={expiry(r.d.Ističe)} />
        ) : (
          r.d.Status && (
            <StatusBadge status={r.d.Status} text={show(r, "Status")} />
          )
        )}
      </span>
      <em className={due(r) < today ? "late" : ""}>{due(r)}</em>
    </button>
  );
  const dashboardTasks = all("Zadaci").filter((r) => r.d.Status !== "Završeno");
  const sites = projects.filter((p) => p.d.Status === "Aktivan");
  const siteCrew = new Map(
    sites.map((p) => [String(p.id), Number(p.d._count || 0)]),
  );
  const homeLogo = (
    <button
      type="button"
      aria-label={home}
      disabled={locked(home)}
      onClick={() => nav(home)}
      style={{
        display: "block",
        minHeight: 44,
        minWidth: 0,
        padding: 0,
        background: "transparent",
      }}
    >
      <img className="brand outlineLogo" src="/outline.png" alt="AD Proming" />
    </button>
  );
  return (
    <div className="shell">
      <div className="bar">
        {bell}
        {homeLogo}
        <small>DEMO</small>
        <button
          aria-expanded={drawer}
          aria-controls="modules"
          onClick={() => toggle(true)}
        >
          <MenuIcon size={20} aria-hidden="true" /> Meni
        </button>
      </div>
      {drawer && (
        <button
          aria-label="Zatvori meni"
          className="shade"
          onClick={() => toggle(false)}
        />
      )}
      <aside id="modules" className={drawer ? "expanded" : ""}>
        <button className="close" onClick={() => toggle(false)}>
          Zatvori ×
        </button>
        {homeLogo}
        <small>DEMO · TESTNI PODACI</small>
        <Menu locked={locked} menu={menu} current={k} nav={nav} />
      </aside>
      <main>
        {s.quick && (
          <>
            <button
              className="plusHours"
              aria-label="Unos radnih sati"
              title="Unos radnih sati"
              onClick={() => {
                choose(0);
                msg("");
                setQuick("entry");
              }}
            >
              <Plus size={26} strokeWidth={2.6} aria-hidden="true" />
            </button>
            {s.quick.canReview && (
              <button
                className="reviewHours"
                title="Odobravanje sati"
                aria-label={"Odobravanje sati · " + s.quick.queue.length}
                onClick={() => {
                  choose(0);
                  msg("");
                  setQuick("review");
                }}
              >
                <ClipboardCheck size={25} aria-hidden="true" />
                {s.quick.queue.length > 0 && <b>{s.quick.queue.length}</b>}
              </button>
            )}
            {quick && (
              <Quick
                mode={quick}
                key={quick}
                desk={{
                  ...s.quick,
                  queue: [...s.quick.queue].sort(
                    (a, b) => Number(b.id === target) - Number(a.id === target),
                  ),
                }}
                err={err}
                send={send}
                busy={busy}
                close={() => {
                  setQuick(false);
                  msg("");
                }}
              />
            )}
          </>
        )}
        <header>
          <div>
            <small className="crumb">
              AD PROMING /{" "}
              {k === home
                ? "ERP"
                : k === report
                  ? "Pregled"
                  : ["Postavke", "Oznake"].includes(k)
                    ? "Sistem"
                    : [
                          "Zaposleni",
                          "Dokumenti",
                          "Radni sati",
                          "Odsustva",
                          "Zapošljavanje",
                        ].includes(k)
                      ? "Tim i evidencije"
                      : "Poslovanje"}
            </small>
            <h1>{k}</h1>
            {!denied &&
              !limited &&
              !locked(report) &&
              (can("Projekti") || can("Zaposleni")) &&
              [report, "Zaposleni", "Projekti"].includes(k) && (
                <button
                  className="soft pdf"
                  onClick={() => printId(selected?.id || 0)}
                >
                  PDF / Štampaj
                </button>
              )}
          </div>
          <div>
            <span className="desktopBell">{bell}</span>
            {u.login} · {u.role}{" "}
            <button
              className="soft"
              onClick={() => {
                msg("");
                changePassword(true);
              }}
            >
              Moja lozinka
            </button>
            {password && (
              <div className="overlay">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    send("password", new FormData(e.currentTarget));
                  }}
                >
                  <h2>Promjena lozinke</h2>
                  <label>
                    Trenutna lozinka
                    <input
                      type="password"
                      name="current"
                      autoComplete="current-password"
                      required
                    />
                  </label>
                  <label>
                    Nova lozinka
                    <input
                      type="password"
                      name="next"
                      autoComplete="new-password"
                      minLength={12}
                      maxLength={128}
                      required
                    />
                  </label>
                  <p role="alert">{err}</p>
                  <button disabled={busy}>Sačuvaj</button>
                  <button
                    className="soft"
                    type="button"
                    onClick={() => {
                      msg("");
                      changePassword(false);
                    }}
                  >
                    Otkaži
                  </button>
                </form>
              </div>
            )}
            <button className="soft" onClick={() => send("logout")}>
              Odjava
            </button>
          </div>
        </header>
        {err && !edit && <p role="alert">{err}</p>}
        {denied ? (
          <article className="lockedModule">
            <LockKeyhole size={36} />
            <h2>Modul nije dostupan</h2>
            <p>
              Nemate pristup modulu „{k}“. Za pristup kontaktirajte
              administratora.
            </p>
            {Object.keys(s.moduleRights || {}).map((m) => (
              <button key={m} className="soft" onClick={() => nav(m)}>
                Otvori · {m}
              </button>
            ))}
          </article>
        ) : (
          <>
            {k === home && (limited || s.moduleRights) && (
              <article className="workSummary">
                <h3>Moj pregled</h3>
                <div className="profileKpis">
                  {["Projekti", "Zadaci", "Inventar", "Dokumenti"]
                    .filter(can)
                    .map((m) => (
                      <button className="soft" key={m} onClick={() => nav(m)}>
                        {m === "Zadaci" ? "Otvoreni zadaci" : m}
                        <b>
                          {m === "Zadaci"
                            ? dashboardTasks.length
                            : all(m).length}
                        </b>
                      </button>
                    ))}
                  {!!s.quick?.queue.length && (
                    <button
                      onClick={() => {
                        choose(0);
                        setQuick("review");
                      }}
                    >
                      Čeka odobrenje<b>{s.quick.queue.length}</b>
                    </button>
                  )}
                </div>
                {can("Zadaci") &&
                  dashboardTasks
                    .slice()
                    .sort((a, b) => a.d.Rok.localeCompare(b.d.Rok))
                    .slice(0, 3)
                    .map(shortcut)}
              </article>
            )}
            {limited &&
              !selected &&
              [home, "Projekti", "Zadaci"].includes(k) && (
                <Work
                  rows={rows}
                  grants={s.grants}
                  team={s.team}
                  send={send}
                  busy={busy}
                  hours={() => {
                    choose(0);
                    setQuick("review");
                  }}
                />
              )}
            {k === home && !limited && can("Projekti") && can("Zaposleni") && (
              <section className="fieldOps" aria-label="Raspored gradilišta">
                <div>
                  <b>Na gradilištima</b>
                  <span>
                    {sites.reduce(
                      (n, p) => n + (siteCrew.get(String(p.id)) || 0),
                      0,
                    )}{" "}
                    raspoređenih · {sites.length} aktivnih projekata
                  </span>
                </div>
                {sites
                  .slice()
                  .sort(
                    (a, b) =>
                      (siteCrew.get(String(b.id)) || 0) -
                      (siteCrew.get(String(a.id)) || 0),
                  )
                  .slice(0, 3)
                  .map((p) => (
                    <button
                      key={p.id}
                      onClick={() => {
                        nav("Projekti");
                        selectPerson(p.id);
                      }}
                    >
                      <span>
                        {p.d.Naziv}
                        <small>{p.d.Mjesto}</small>
                      </span>
                      <b aria-label="Raspoređeni">
                        {siteCrew.get(String(p.id)) || 0}
                      </b>
                    </button>
                  ))}
                <button className="allSites" onClick={() => nav("Projekti")}>
                  Svi projekti →
                </button>
              </section>
            )}
            {!limited && !locked("Finansije") && k === home && (
              <Annual
                rows={finance}
                goals={s.goals}
                admin={admin}
                send={send}
                err={err}
                busy={busy}
                details={() => nav("Finansije")}
              />
            )}
            {!limited &&
              [home, report, "Finansije", "Radni sati"].includes(k) && (
                <div className="stats">
                  {(k === home ? stats.slice(0, 3) : stats)
                    .filter((x) => !locked(String(x[2])))
                    .map(([title, value, m]) => (
                      <button key={title} onClick={() => nav(String(m))}>
                        <Icon name={String(m)} />
                        {title}
                        <strong>{value}</strong>
                      </button>
                    ))}
                </div>
              )}
            {item ? (
              <Inventory
                rows={rows}
                r={item}
                show={show}
                back={() => selectPerson(0)}
                edit={canEdit ? () => open(item) : undefined}
              />
            ) : selected ? (
              <RecordFrame
                list={list}
                current={selected}
                name={first}
                choose={detail}
              >
                {k === "Projekti" ? (
                  <ProjectCard
                    key={selected.id}
                    row={selected}
                    rows={rows}
                    can={can}
                    show={show}
                    back={returnToList}
                    edit={canEdit ? () => open(selected) : undefined}
                  />
                ) : (
                  <Employee
                    key={selected.id}
                    can={can}
                    row={selected}
                    asset={(r) => {
                      nav("Inventar");
                      setTab(r.d.Grupa);
                      selectPerson(r.id);
                    }}
                    rows={rows}
                    show={show}
                    back={returnToList}
                    edit={canEdit ? open : undefined}
                    file={(r) => send("file", undefined, r)}
                  />
                )}
              </RecordFrame>
            ) : k === home ? (
              <div className="panels">
                {!!s.quick?.own.length && (
                  <article className="hourHistory">
                    <h3>Moje prijave sati</h3>
                    {s.quick.own.map((r) => (
                      <p key={r.id}>
                        {r.date} · {r.name} · {r.site} · {r.type} · {r.hours} h{" "}
                        <StatusBadge status={r.status} />
                      </p>
                    ))}
                  </article>
                )}
                {!limited && !locked("Radni sati") && (
                  <Charts hours={hours} label={label} />
                )}
                <article>
                  {can("Projekti") && <h3>Pregled gradilišta</h3>}
                  {projects.map((r) => (
                    <button
                      key={r.id}
                      className="line"
                      onClick={() => {
                        nav("Projekti");
                        search(first(r));
                      }}
                    >
                      <span>
                        <b>{first(r)}</b>
                        <br />
                        {r.d.Mjesto} · {r.d.Država}
                      </span>
                      <em>
                        {limited ? (
                          <StatusBadge
                            status={r.d.Status}
                            text={show(r, "Status")}
                          />
                        ) : (
                          fmt(
                            sum(
                              hours.filter((x) => x.d.Projekt === String(r.id)),
                              "Sati",
                            ),
                          ) + " h"
                        )}
                      </em>
                    </button>
                  ))}
                  <h3>Prečice</h3>
                  {menu
                    .filter((m) => !locked(m))
                    .slice(1, 6)
                    .map((m) => (
                      <button key={m} className="soft" onClick={() => nav(m)}>
                        {m} →
                      </button>
                    ))}
                </article>
                <article>
                  <h3>Otvorene obaveze · {upcoming.length}</h3>
                  {upcoming
                    .filter((r) => r.kind !== "Dokumenti")
                    .sort((a, b) => due(a).localeCompare(due(b)))
                    .map(shortcut)}
                </article>
                {can("Dokumenti") && (
                  <article>
                    <h3>Isticanje dokumenata</h3>
                    {upcoming
                      .filter((r) => r.kind === "Dokumenti")
                      .sort((a, b) => due(a).localeCompare(due(b)))
                      .map(shortcut)}
                  </article>
                )}
              </div>
            ) : (
              <>
                <article>
                  <header>
                    <input
                      aria-label="Pretraži evidenciju"
                      placeholder="Pretraži evidenciju"
                      value={query}
                      onChange={(e) => search(e.target.value)}
                    />
                    {choices.includes("Status") && (
                      <select
                        aria-label="Filter statusa"
                        value={status}
                        onChange={(e) => filter(e.target.value)}
                      >
                        <option value="">Svi statusi</option>
                        {[...new Set(records.map((r) => r.d.Status))].map(
                          (t) => (
                            <option key={t} value={t}>
                              {label(k, t)}
                            </option>
                          ),
                        )}
                      </select>
                    )}
                    <span>{list.length} zapisa</span>
                    <button className="soft" onClick={csv}>
                      CSV ↓
                    </button>
                    {canEdit && k !== report && (
                      <button
                        onClick={() => {
                          msg("");
                          open({
                            id: 0,
                            d: k === "Inventar" ? { Grupa: tab } : {},
                            kind: k,
                            revision: 0,
                          });
                        }}
                      >
                        + Novi zapis
                      </button>
                    )}
                  </header>
                  <ViewControls
                    key={k + tab + String(bills) + u.id}
                    cols={choices}
                    view={view}
                    change={changeView}
                    storeKey={[
                      "ad.status",
                      u.id,
                      u.role,
                      k,
                      k === "Inventar" ? tab : "",
                    ].join(".")}
                    statuses={
                      choices.includes("Status")
                        ? [
                            ...new Set(
                              records.map((r) => r.d.Status).filter(Boolean),
                            ),
                          ]
                        : []
                    }
                    label={(t) => label(k, t)}
                    status={status}
                    filter={filter}
                  />
                  {admin && k === "Postavke" && (
                    <Permissions
                      profiles={s.profiles}
                      self={u.id}
                      rows={rows}
                      uid={accountId}
                      choose={chooseAccount}
                      grants={s.grants}
                      send={send}
                      busy={busy}
                      edit={open}
                    />
                  )}
                  {k === "Projekti" && (
                    <ProjectMap sites={list} show={show} open={detail} />
                  )}
                  {admin &&
                    ["Finansije", "Plate", "Refundacije"].includes(k) && (
                      <div>
                        {["Finansije", "Plate", "Refundacije"].map((m) => (
                          <button
                            key={m}
                            className={k === m ? "" : "soft"}
                            onClick={() => nav(m)}
                          >
                            {m}
                          </button>
                        ))}
                      </div>
                    )}
                  {k === "Finansije" && (
                    <>
                      <div className="tabs">
                        <button
                          className={bills ? "soft" : ""}
                          onClick={() => nav(k)}
                        >
                          Promet
                        </button>
                        <button
                          className={bills ? "" : "soft"}
                          onClick={() => {
                            nav(k);
                            billMode(true);
                          }}
                        >
                          Fakture
                        </button>
                      </div>
                      <div className="invoiceAlert">
                        <b>
                          {overdue.length} · Neplaćene fakture starije od 30
                          dana
                        </b>
                        <p>
                          Za preostali iznos nakon 30 dana šalje se obavijest u
                          aplikaciji povezanom odgovornom korisniku projekta.
                        </p>
                        {admin &&
                          s.messages
                            .filter(
                              (m) =>
                                m.key.startsWith("invoice-") &&
                                m.title.includes("nema povezan"),
                            )
                            .map((m) => <div key={m.key}>{m.title}</div>)}
                      </div>
                      {bills && (
                        <>
                          <label>
                            Plaćanje
                            <select
                              value={paid}
                              onChange={(e) => payment(e.target.value)}
                            >
                              <option value="">Sve</option>
                              {[
                                "Neplaćeno",
                                "Djelimično plaćeno",
                                "Plaćeno",
                              ].map((t) => (
                                <option key={t}>{t}</option>
                              ))}
                            </select>
                          </label>
                          <p>
                            Fakturisano {money(sum(list, "Iznos EUR"))} ·
                            Plaćeno{" "}
                            {money(
                              list.reduce((a, r) => a + invoice(r.d).paid, 0),
                            )}{" "}
                            · Ostatak{" "}
                            {money(
                              list.reduce((a, r) => a + invoice(r.d).rest, 0),
                            )}
                          </p>
                        </>
                      )}
                    </>
                  )}
                  {focus !== 0 && (
                    <button onClick={() => focusOn(0)}>Prikaži sve</button>
                  )}
                  {k === "Dokumenti" && (
                    <DocumentFilters
                      docs={records}
                      show={show}
                      f={docFilters}
                      set={(f) => {
                        setDocs(f);
                        search("");
                        filter("");
                      }}
                    />
                  )}
                  {k === "Inventar" && (
                    <div className="tabs">
                      {tabs.map((t) => (
                        <button
                          key={t}
                          className={tab === t ? "" : "soft"}
                          aria-pressed={tab === t}
                          onClick={() => {
                            setTab(t);
                            changeView(defaults);
                            expand(0);
                            filter("");
                            search("");
                          }}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                  )}
                  {k === "Radni sati" && (
                    <p>Odabrano · {fmt(sum(list, "Sati"))} h</p>
                  )}
                  {k === "Finansije" && (
                    <p>
                      Odabrano · Prihod {money(amount("Prihod", list))} · Trošak{" "}
                      {money(amount("Trošak", list))} · Razlika{" "}
                      {money(amount("Prihod", list) - amount("Trošak", list))}
                    </p>
                  )}
                  {k === "Zadaci" && (
                    <>
                      <Sections
                        names={["Lista", "Kanban"]}
                        active={kanban ? "Kanban" : "Lista"}
                        choose={(n) => boardMode(n === "Kanban")}
                      />
                      {kanban ? (
                        <details className="teamSummary">
                          <summary>Učinak po radniku</summary>
                          <TaskStats
                            tasks={list}
                            name={(r) => show(r, "Radnik")}
                          />
                        </details>
                      ) : (
                        <TaskStats
                          tasks={list}
                          name={(r) => show(r, "Radnik")}
                        />
                      )}
                    </>
                  )}
                  {k === "Zadaci" && kanban && (
                    <div className="board kanban">
                      {["Otvoreno", "U toku", "Završeno"].map((st) => (
                        <section key={st}>
                          <div className="lane">
                            <StatusBadge status={st} text={label(k, st)} />
                            <b>
                              {list.filter((r) => r.d.Status === st).length}
                            </b>
                          </div>
                          {list
                            .filter((r) => r.d.Status === st)
                            .map((r) => (
                              <button
                                key={r.id}
                                className="line"
                                onClick={() =>
                                  canEdit
                                    ? open(r)
                                    : (boardMode(false), search(first(r)))
                                }
                              >
                                <span>
                                  <b>{first(r)}</b>
                                  <br />
                                  {show(r, "Radnik")} · {r.d.Prioritet}
                                  <br />
                                  {show(r, "Projekt")}
                                </span>
                                <em
                                  className={
                                    st !== "Završeno" && r.d.Rok < today
                                      ? "late"
                                      : ""
                                  }
                                >
                                  Rok {r.d.Rok} · Proteklo {duration(r)}
                                </em>
                              </button>
                            ))}
                        </section>
                      ))}
                    </div>
                  )}
                  {k === "Odsustva" && (
                    <div className="board">
                      {Array.from({ length: 7 }, (_, i) =>
                        new Date(Date.now() + 86400000 * i)
                          .toISOString()
                          .slice(0, 10),
                      ).map((day) => (
                        <section key={day}>
                          <b>{day}</b>
                          {list
                            .filter(
                              (r) =>
                                r.d.Od <= day &&
                                r.d.Do >= day &&
                                !["Odbijeno", "Poništeno"].includes(r.d.Status),
                            )
                            .map((r) => (
                              <p key={r.id}>
                                {show(r, "Radnik")} · {r.d.Vrsta} (
                                <StatusBadge
                                  status={r.d.Status}
                                  text={show(r, "Status")}
                                />
                                )
                              </p>
                            ))}
                        </section>
                      ))}
                    </div>
                  )}
                  <div
                    hidden={k === "Zadaci" && kanban}
                    className="scroll recordGrid"
                    tabIndex={0}
                    role="region"
                    aria-label={k}
                  >
                    <table>
                      <thead>
                        <tr>
                          {canEdit && k !== report && <th>Radnje</th>}
                          {cols.map((n) => (
                            <SortTitle
                              key={n}
                              name={n}
                              title={
                                k === "Zaposleni" && n === "Projekt"
                                  ? "Trenutno gradilište"
                                  : n
                              }
                              view={view}
                              change={changeView}
                            />
                          ))}
                          {["Dokumenti", "Refundacije"].includes(k) && (
                            <th>Prilog</th>
                          )}
                        </tr>
                      </thead>
                      <tbody>
                        {list.map((r) => (
                          <tr
                            key={r.id}
                            className={expanded === r.id ? "expandedRow" : ""}
                          >
                            {canEdit && k !== report && (
                              <td>
                                {r.d._submit ? (
                                  s.quick?.queue.some((x) => x.id === r.id) ? (
                                    <button
                                      className="soft"
                                      onClick={() => {
                                        choose(r.id);
                                        setQuick("review");
                                      }}
                                    >
                                      {r.d.Status === "Na čekanju"
                                        ? "Pregledaj"
                                        : "Prijave"}
                                    </button>
                                  ) : null
                                ) : (
                                  (k !== "Postavke" || r.id !== u.id) && (
                                    <button
                                      className="soft"
                                      onClick={() => {
                                        msg("");
                                        open(r);
                                      }}
                                    >
                                      Uredi
                                    </button>
                                  )
                                )}
                                {!r.d._submit &&
                                  ![
                                    "Postavke",
                                    "Plate",
                                    "Refundacije",
                                  ].includes(k) && (
                                    <button
                                      disabled={busy}
                                      className="remove"
                                      onClick={() =>
                                        send("delete", undefined, r)
                                      }
                                    >
                                      Obriši
                                    </button>
                                  )}
                              </td>
                            )}
                            {cols.map((n) => (
                              <td
                                key={n}
                                className={
                                  compact.has(n) ? "" : "secondaryCell"
                                }
                                data-label={
                                  k === "Zaposleni" && n === "Projekt"
                                    ? "Gradilište"
                                    : n
                                }
                              >
                                {k === "Dokumenti" &&
                                !locked("Zaposleni") &&
                                n === "Radnik" &&
                                r.d.Radnik ? (
                                  <button
                                    className="soft"
                                    onClick={() => {
                                      nav("Zaposleni");
                                      selectPerson(+r.d.Radnik);
                                    }}
                                  >
                                    {show(r, n)}
                                  </button>
                                ) : k === "Inventar" && n === "Predmet" ? (
                                  <button
                                    className="person"
                                    onClick={() => {
                                      detail(r.id);
                                    }}
                                  >
                                    <Avatar row={r} />
                                    {r.d.Predmet}
                                  </button>
                                ) : k === "Projekti" && n === "Naziv" ? (
                                  <button
                                    className="person"
                                    onClick={() => detail(r.id)}
                                  >
                                    {first(r)} ↗
                                  </button>
                                ) : k === "Zaposleni" &&
                                  n === "Ime i prezime" ? (
                                  <button
                                    className="person"
                                    onClick={() => {
                                      detail(r.id);
                                    }}
                                  >
                                    <Avatar row={r} />
                                    {first(r)}
                                  </button>
                                ) : [
                                    "Status",
                                    "Plaćanje",
                                    "Važenje",
                                    "Isplata",
                                    "Izvorni status",
                                  ].includes(n) ? (
                                  <StatusBadge
                                    asset={k === "Inventar"}
                                    status={
                                      n === "Status" ? r.d.Status : show(r, n)
                                    }
                                    text={show(r, n)}
                                  />
                                ) : n.endsWith("EUR") ? (
                                  eur(show(r, n))
                                ) : (
                                  show(r, n) || "—"
                                )}
                              </td>
                            ))}
                            {["Dokumenti", "Refundacije"].includes(k) && (
                              <td>
                                {r.ext && (
                                  <button
                                    onClick={() => send("file", undefined, r)}
                                  >
                                    Preuzmi {r.ext}
                                  </button>
                                )}
                              </td>
                            )}
                            {cols.some((n) => !compact.has(n)) && (
                              <td className="expandRow">
                                <button
                                  className="soft"
                                  aria-expanded={expanded === r.id}
                                  onClick={() =>
                                    expand(expanded === r.id ? 0 : r.id)
                                  }
                                >
                                  {expanded === r.id
                                    ? "Prikaži manje"
                                    : "Više podataka"}
                                </button>
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {!list.length && <p>Nema zapisa za prikaz.</p>}
                </article>
                {k === "Postavke" && <History latest={s.audit[0]?.id} />}
              </>
            )}
            {edit && (
              <div className="overlay">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    send("save", new FormData(e.currentTarget), edit);
                  }}
                >
                  <h2>
                    {edit.id ? "Uredi" : "Novi zapis"} · {k}
                  </h2>
                  {k === "Postavke" && (
                    <p>
                      Standard omogućava pojedinačne dodjele. Promjena povezanog
                      radnika, deaktiviranje ili prelazak na širu ulogu uklanja
                      dodatna prava. Admin ima pun pristup, a Pregled čita i
                      poslovne dokumente.
                    </p>
                  )}
                  <div className="grid">
                    {fields(k).map(({ name, type, required }) => {
                      if (!admin && k === "Projekti" && name === "Odgovorni")
                        return (
                          <input
                            key={name}
                            name={name}
                            type="hidden"
                            value={edit.d[name] || ""}
                          />
                        );
                      if (!admin && k === "Zaposleni" && name.endsWith("EUR"))
                        return null;
                      if (
                        k === "Odsustva" &&
                        ["Od", "Do", "Vrsta"].includes(name)
                      )
                        return null;
                      if (k === "Inventar") {
                        if (name === "Količina")
                          return (
                            <input
                              type="hidden"
                              key={name}
                              name={name}
                              value="1"
                            />
                          );
                        if (name === "Grupa")
                          return (
                            <input
                              type="hidden"
                              key={name}
                              name={name}
                              value={tab}
                            />
                          );
                        if (
                          tab !== "Vozila" &&
                          [
                            "Marka",
                            "Model",
                            "Godina",
                            "Registracija",
                            "VIN",
                            "Tip",
                            "Pogon",
                            "Gorivo",
                            "Kilometraža",
                            "Datum očitanja",
                            "Registrovano",
                            "Istek registracije",
                            "Osiguranje",
                            "Istek osiguranja",
                            "Interval km",
                          ].includes(name)
                        )
                          return null;
                      }
                      if (k === "Oznake" && name !== "Prikaz") {
                        if (edit.id)
                          return (
                            <label key={name}>
                              {name}
                              <input
                                readOnly
                                name={name}
                                value={edit.d[name]}
                              />
                            </label>
                          );
                        if (name === "Modul")
                          return (
                            <label key={name}>
                              Modul
                              <select
                                required
                                name={name}
                                value={edit.d.Modul || ""}
                                onChange={(e) =>
                                  open({
                                    ...edit,
                                    d: { ...edit.d, Modul: e.target.value },
                                  })
                                }
                              >
                                <option value="">Odaberi</option>
                                {menu
                                  .filter((m) => statusKeys(m).length)
                                  .map((m) => (
                                    <option key={m}>{m}</option>
                                  ))}
                              </select>
                            </label>
                          );
                        return (
                          <label key={name}>
                            Izvorni status
                            <select key={edit.d.Modul} required name={name}>
                              <option value="">Odaberi</option>
                              {statusKeys(edit.d.Modul || "").map((t) => (
                                <option
                                  key={t}
                                  disabled={s.labels.some(
                                    (l) =>
                                      l.d.Modul === edit.d.Modul &&
                                      l.d[name] === t,
                                  )}
                                >
                                  {t}
                                </option>
                              ))}
                            </select>
                          </label>
                        );
                      }
                      if (k === "Dokumenti" && name === "Država izdavanja")
                        return (
                          <CountryField
                            key={name}
                            docs={records}
                            value={edit.d[name]}
                          />
                        );
                      const props = {
                        name,
                        required:
                          required ||
                          (k === "Finansije" && bills && name === "Faktura"),
                        defaultValue:
                          edit.d[name] ||
                          (k === "Finansije" && name === "Status"
                            ? "Na čekanju"
                            : ""),
                      };
                      return (
                        <Fragment key={name}>
                          <label>
                            {k === "Finansije" && name === "Datum"
                              ? "Datum izdavanja / stavke"
                              : k === "Finansije" && name === "Plaćeno EUR"
                                ? "Plaćeno EUR (za djelimičnu uplatu izaberite Na čekanju ili Dospjelo)"
                                : name}
                            {required ? " *" : ""}
                            {type.startsWith("@") ? (
                              <select {...props}>
                                <option value="">Odaberi</option>
                                {[
                                  ...all(type.slice(1)),
                                  ...s.refs.filter(
                                    (r) => r.kind === type.slice(1),
                                  ),
                                ].map((r) => (
                                  <option key={r.id} value={r.id}>
                                    {first(r)}
                                  </option>
                                ))}
                              </select>
                            ) : type.includes("|") ? (
                              <select {...props}>
                                {type.split("|").map((t) => (
                                  <option key={t} value={t}>
                                    {name === "Status" ? label(k, t) : t}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <input
                                {...props}
                                type={type}
                                step={type === "number" ? "0.01" : undefined}
                                maxLength={500}
                              />
                            )}
                          </label>
                          {k === "Projekti" && name === "Mjesto" && (
                            <CityPicker />
                          )}
                        </Fragment>
                      );
                    })}
                    {(k === "Zaposleni" || k === "Inventar") && (
                      <>
                        <label>
                          Fotografija do 2 MB
                          <input
                            name="photo"
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                          />
                        </label>
                        {edit.ext && (
                          <label>
                            Ukloni fotografiju
                            <input type="checkbox" name="removePhoto" />
                          </label>
                        )}
                      </>
                    )}
                    {(k === "Dokumenti" ||
                      (k === "Refundacije" && !edit.id)) && (
                      <label>
                        Prilog do 5 MB
                        <input
                          type="file"
                          accept=".jpg,.jpeg,.png,.pdf"
                          name="file"
                          required={k === "Refundacije"}
                        />
                      </label>
                    )}
                  </div>
                  <p role="alert">{err}</p>
                  {k === "Zaposleni" && <Fund r={edit} />}
                  {k === "Odsustva" && <Days r={edit} />}
                  <footer>
                    <button disabled={busy}>Sačuvaj</button>{" "}
                    <button
                      type="button"
                      className="soft"
                      onClick={() => {
                        open(undefined);
                        msg("");
                      }}
                    >
                      Otkaži
                    </button>
                  </footer>
                </form>
              </div>
            )}
            {printing !== null && !denied && !limited && !locked(report) && (
              <PrintReport
                kind={k}
                rows={rows}
                id={printing}
                show={show}
                admin={admin}
                can={can}
                limited={!can("Zaposleni")}
                close={() => printId(null)}
              />
            )}
          </>
        )}{" "}
      </main>
    </div>
  );
}
