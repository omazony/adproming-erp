import { useState, type ReactNode } from "react";
import { Building2 } from "lucide-react";
import type { Row } from "./schema";
import { StatusBadge } from "./badge";
import { eur } from "./currency";
import { duration } from "./tasks";

export function Sections({
  names,
  active,
  choose,
}: {
  names: string[];
  active: string;
  choose: (n: string) => void;
}) {
  return (
    <div className="sections" role="group" aria-label="Sadržaj kartona">
      {names.map((name) => (
        <button
          key={name}
          aria-pressed={active === name}
          onClick={() => choose(name)}
        >
          {name}
        </button>
      ))}
    </div>
  );
}
export function RecordFrame({
  list,
  current,
  name,
  choose,
  children,
}: {
  list: Row[];
  current: Row;
  name: (r: Row) => string;
  choose: (id: number) => void;
  children: ReactNode;
}) {
  return (
    <div className="recordFrame">
      <div className="recordRail">
        <b>
          {current.kind} · {list.length}
        </b>
        {list.map((row) => (
          <button
            key={row.id}
            aria-current={row.id === current.id ? "true" : undefined}
            onClick={() => choose(row.id)}
          >
            {name(row)}
            <span>{row.d.Pozicija || row.d.Mjesto}</span>
          </button>
        ))}
      </div>
      <div className="recordDetail">{children}</div>
    </div>
  );
}
export function ProjectCard({
  row,
  rows,
  show,
  can,
  back,
  edit,
}: {
  row: Row;
  rows: Row[];
  show: (r: Row, n: string) => string;
  can: (k: string) => boolean;
  back: () => void;
  edit?: () => void;
}) {
  const [section, choose] = useState("Pregled");
  const linked = (k: string) =>
    rows.filter((r) => r.kind === k && r.d.Projekt === String(row.id));
  const workers = linked("Zaposleni").filter((r) => r.d.Status === "Aktivan");
  const hours = linked("Radni sati"),
    tasks = linked("Zadaci"),
    money = linked("Finansije");
  const sum = (items: Row[], key: string) =>
    items.reduce((n, r) => n + Math.round(Number(r.d[key] || 0) * 100), 0) /
    100;
  const names = [
    "Pregled",
    ...["Zaposleni", "Radni sati", "Zadaci", "Finansije"].filter(can),
  ];
  const items = section === "Zaposleni" ? workers : linked(section);
  return (
    <article className="projectCard">
      <header>
        <button className="soft" onClick={back}>
          ← Projekti
        </button>
        {edit && <button onClick={edit}>Uredi projekt</button>}
      </header>
      <div className="identity">
        <Building2 size={40} aria-hidden />
        <div>
          <h2>{row.d.Naziv}</h2>
          {row.d.Mjesto} · {row.d.Država}{" "}
          <StatusBadge status={row.d.Status} text={show(row, "Status")} />
        </div>
      </div>
      <div className="profileKpis">
        <div>
          Raspoređeni<b>{row.d._count ?? workers.length}</b>
        </div>
        {can("Radni sati") && (
          <div>
            Evidentirano<b>{sum(hours, "Sati").toLocaleString("bs")} h</b>
          </div>
        )}
        {can("Zadaci") && (
          <div>
            Otvoreni zadaci
            <b>{tasks.filter((r) => r.d.Status !== "Završeno").length}</b>
          </div>
        )}
        <div>
          Planirani završetak<b>{row.d.Završetak || "—"}</b>
        </div>
      </div>
      <Sections names={names} active={section} choose={choose} />
      {section === "Pregled" ? (
        <div className="facts">
          {[
            "Naručilac",
            "Voditelj",
            "Odgovorni",
            "Početak",
            "Završetak",
            "Opis",
            ...(can("Finansije") ? ["Vrijednost EUR", "Plan EUR"] : []),
          ]
            .filter((n) => Object.hasOwn(row.d, n))
            .map((n) => (
              <div key={n}>
                {n}
                <b>{n.endsWith("EUR") ? eur(row.d[n]) : show(row, n) || "—"}</b>
              </div>
            ))}
        </div>
      ) : (
        <>
          {section === "Finansije" && (
            <p>
              {["Prihod", "Trošak"].map((t) => (
                <strong key={t}>
                  {t} ·{" "}
                  {eur(
                    sum(
                      money.filter((r) => r.d.Tip === t),
                      "Iznos EUR",
                    ),
                  )}
                </strong>
              ))}
            </p>
          )}
          {section === "Radni sati" && (
            <p>
              Odobreno ·{" "}
              {sum(
                hours.filter((r) => r.d.Status === "Odobreno"),
                "Sati",
              ).toLocaleString("bs")}{" "}
              h
            </p>
          )}
          {!items.length && <p>Nema zapisa za prikaz.</p>}
          {items.map((r) => (
            <div key={r.id} className="detailLine">
              <span>
                {section === "Zaposleni"
                  ? r.d["Ime i prezime"] + " · " + r.d.Pozicija
                  : section === "Radni sati"
                    ? r.d.Datum +
                      " · " +
                      show(r, "Radnik") +
                      " · " +
                      r.d.Sati +
                      " h"
                    : section === "Zadaci"
                      ? [
                          r.d.Zadatak,
                          show(r, "Radnik"),
                          r.d.Prioritet,
                          r.d.Rok,
                          duration(r),
                        ].join(" · ")
                      : [r.d.Datum, r.d.Faktura, r.d.Tip, eur(r.d["Iznos EUR"])]
                          .filter(Boolean)
                          .join(" · ")}
              </span>
              <StatusBadge status={r.d.Status} text={show(r, "Status")} />
            </div>
          ))}
        </>
      )}
    </article>
  );
}
