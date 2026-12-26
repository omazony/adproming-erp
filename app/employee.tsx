import { Sections } from "./profile";
import { eur as euro } from "./currency";
import { TaskStats } from "./tasks";
import { AssetBadge, StatusBadge } from "./badge";
import { eur } from "./currency";
import { LeaveBalance } from "./leave-ui";
import { expiry } from "./documents";
import { useState, useEffect } from "react";
import type { Row } from "./schema";
export function Avatar({ row }: { row: Row }) {
  const [src, set] = useState("");
  useEffect(() => {
    if (!row.ext) return;
    let active = true,
      url = "";
    const body = new FormData();
    body.set("action", "photo");
    body.set("id", String(row.id));
    fetch("/api", { method: "POST", body })
      .then(async (r) => {
        if (r.ok) {
          const blob = await r.blob();
          if (active) {
            url = URL.createObjectURL(blob);
            set(url);
          }
        }
      })
      .catch(() => {});
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [row.id, row.revision, row.ext]);
  return row.ext && src ? (
    <img alt="" className="avatar" src={src} />
  ) : (
    <span className="avatar">
      {(row.d["Ime i prezime"] || row.d.Predmet || "AD")
        .split(" ")
        .map((x) => x[0])
        .slice(0, 2)
        .join("")}
    </span>
  );
}
type Props = {
  can: (m: string) => boolean;
  asset: (r: Row) => void;
  row: Row;
  rows: Row[];
  show: (r: Row, n: string) => string;
  back: () => void;
  edit?: (r: Row) => void;
  file: (r: Row) => void;
};
export function Employee({
  can,
  asset,
  row,
  rows,
  show,
  back,
  edit,
  file,
}: Props) {
  const [section, choose] = useState("Sve");
  const active = (n: string) => section === "Sve" || section === n;
  const [from, start] = useState(""),
    [to, end] = useState("");
  const linked = (k: string) =>
    rows.filter((r) => r.kind === k && r.d.Radnik === String(row.id));
  const hours = linked("Radni sati");
  const filtered = hours.filter(
    (r) => (!from || r.d.Datum >= from) && (!to || r.d.Datum <= to),
  );
  const total = (rs: Row[]) =>
    new Intl.NumberFormat("de-DE").format(
      rs.reduce((a, r) => a + Math.round(Number(r.d.Sati) * 100), 0) / 100,
    ) + " h";
  const prior = new Set<string>(JSON.parse(row.d._history || "[]"));
  for (const r of hours)
    if (r.d.Projekt !== row.d.Projekt) prior.add(show(r, "Projekt"));
  return (
    <div className="employee">
      <article>
        <header>
          <button className="soft" onClick={back}>
            ← Zaposleni
          </button>
          {edit && <button onClick={() => edit(row)}>Uredi karton</button>}
        </header>
        <div className="identity">
          <Avatar key={row.revision} row={row} />
          <div>
            <h2>{row.d["Ime i prezime"]}</h2>
            {row.d.Pozicija} ·{" "}
            <StatusBadge status={row.d.Status} text={show(row, "Status")} />
          </div>
        </div>
        <div className="profileKpis">
          <div>
            Trenutno gradilište<b>{show(row, "Projekt")}</b>
          </div>
          {can("Radni sati") && (
            <div>
              Odobreno ukupno
              <b>{total(hours.filter((r) => r.d.Status === "Odobreno"))}</b>
            </div>
          )}
          {can("Inventar") && (
            <div>
              Aktivna zaduženja
              <b>{linked("Inventar").filter((r) => !r.d.Povrat).length}</b>
            </div>
          )}
          {can("Zadaci") && (
            <div>
              Završeni zadaci
              <b>
                {
                  linked("Zadaci").filter((r) => r.d.Status === "Završeno")
                    .length
                }
              </b>
            </div>
          )}
        </div>
        <Sections
          names={[
            "Sve",
            "Profil",
            ...["Radni sati", "Zadaci", "Inventar", "Dokumenti"].filter(can),
            ...(can("Plate") ? ["Isplate"] : []),
          ]}
          active={section}
          choose={choose}
        />
        {active("Profil") && (
          <>
            <div className="facts">
              {[
                "Telefon",
                "E-mail",
                "Zaposlen od",
                "Osnovna mjesečna plata EUR",
                "Satnica EUR",
                "Napomena",
              ]
                .filter((n) => !n.endsWith("EUR") || Object.hasOwn(row.d, n))
                .map((n) => (
                  <div key={n}>
                    {n}
                    <b>{n.endsWith("EUR") ? eur(row.d[n]) : row.d[n] || "—"}</b>
                  </div>
                ))}
            </div>
            {can("Odsustva") && <LeaveBalance worker={row} rows={rows} />}
            <h3>Prethodna gradilišta</h3>
            {[...prior].join(" · ") || "Nema prethodnih angažmana."}
          </>
        )}
        {can("Plate") && active("Isplate") && (
          <>
            {!linked("Plate").length &&
              !linked("Refundacije").length &&
              section === "Isplate" && <p>Nema isplata za prikaz.</p>}
            {[...linked("Plate"), ...linked("Refundacije")].map((r) => (
              <section key={r.id}>
                <h3>
                  {r.kind} · {r.d.Mjesec}
                </h3>
                {r.kind === "Plate" ? (
                  <p>
                    Dogovoreno {euro(r.d["Dogovoreno EUR"])} · Refundacije{" "}
                    {euro(r.d["Refundacije EUR"])} · Ukupno{" "}
                    {euro(r.d["Ukupno EUR"])} · Isplaćeno{" "}
                    {euro(r.d["Isplaćeno EUR"])} {r.d["Datum isplate"]} ·
                    Ostatak {euro(r.d["Ostatak EUR"])} ·{" "}
                    <StatusBadge status={r.d.Isplata} />
                  </p>
                ) : (
                  <p>
                    {r.d.Opis} · {euro(r.d["Iznos EUR"])} ·{" "}
                    <StatusBadge status={r.d.Status} text={show(r, "Status")} />{" "}
                    <button onClick={() => file(r)}>Račun</button>
                  </p>
                )}
              </section>
            ))}
          </>
        )}
      </article>
      {can("Radni sati") && active("Radni sati") && (
        <article>
          <h3>Radni sati</h3>
          <div className="grid">
            <label>
              Od
              <input
                type="date"
                value={from}
                max={to}
                onChange={(e) => start(e.target.value)}
              />
            </label>
            <label>
              Do
              <input
                type="date"
                min={from}
                value={to}
                onChange={(e) => end(e.target.value)}
              />
            </label>
          </div>
          {from && to && from > to ? (
            <p>Provjerite period.</p>
          ) : (
            <>
              <div className="facts">
                {["Ukupno", "Odobreno", "Na čekanju", "Odbijeno"].map(
                  (n, i) => (
                    <div key={n}>
                      {n}
                      <b>
                        {total(
                          i
                            ? filtered.filter((r) => r.d.Status === n)
                            : filtered,
                        )}
                      </b>
                    </div>
                  ),
                )}
              </div>
              {filtered.map((r) => (
                <p key={r.id}>
                  {r.d.Datum} · {show(r, "Projekt")} · {r.d.Sati} h ·{" "}
                  <StatusBadge status={r.d.Status} text={show(r, "Status")} />
                </p>
              ))}
            </>
          )}
        </article>
      )}
      {can("Zadaci") && active("Zadaci") && (
        <article>
          <TaskStats tasks={linked("Zadaci")} from={from} to={to} />
        </article>
      )}
      {can("Inventar") && active("Inventar") && (
        <article className="workerLoans">
          <h3>Aktivna zaduženja</h3>
          {linked("Inventar")
            .filter((r) => !r.d.Povrat)
            .map((r) => (
              <button className="loanRow" key={r.id} onClick={() => asset(r)}>
                <Avatar row={r} />
                <span className="loanInfo">
                  <b>
                    {r.d.Oznaka} · {r.d.Predmet}
                  </b>
                  <span>
                    {[
                      r.d.Grupa,
                      r.d.Registracija || r.d["Serijski broj"],
                      r.d.Predaja &&
                        "Od " +
                          r.d.Predaja.split("-").reverse().join(".") +
                          ".",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </span>
                <span className="loanState">
                  <AssetBadge status={r.d.Status} text={show(r, "Status")} />
                  {edit && r.d["Nabavna cijena EUR"] && (
                    <span>{eur(r.d["Nabavna cijena EUR"])}</span>
                  )}
                </span>
              </button>
            ))}
          {!linked("Inventar").some((r) => !r.d.Povrat) &&
            "Nema aktivnih zaduženja."}
          <h3>Vraćeni predmeti</h3>
          {rows
            .filter((r) => r.kind === "Inventar")
            .flatMap((r) => {
              const past = JSON.parse(r.d._loans || "[]") as {
                worker: string;
                start: string;
                end: string;
              }[];
              if (
                r.d.Povrat &&
                !past.some(
                  (x) => x.worker === r.d.Radnik && x.end === r.d.Povrat,
                )
              )
                past.push({
                  worker: r.d.Radnik,
                  start: r.d.Predaja,
                  end: r.d.Povrat,
                });
              return past
                .filter((x) => x.worker === String(row.id))
                .map((x, i) => (
                  <button
                    className="line"
                    key={r.id + "-" + i}
                    onClick={() => asset(r)}
                  >
                    {r.d.Oznaka} · {r.d.Predmet} · {x.start} → {x.end}
                  </button>
                ));
            })}
        </article>
      )}
      {can("Dokumenti") && active("Dokumenti") && (
        <article>
          <h3>Dokumenti</h3>
          {linked("Dokumenti").map((r) => (
            <div className="line" key={r.id}>
              <span>
                <b>{r.d.Naziv}</b>
                <br />
                {r.d.Tip} ·{" "}
                <StatusBadge status={r.d.Status} text={show(r, "Status")} />
                <br />
                Ističe {r.d.Ističe || "—"} ·{" "}
                <StatusBadge status={expiry(r.d.Ističe)} /> ·{" "}
                {r.d["Država izdavanja"]}
              </span>
              {r.ext && (
                <button onClick={() => file(r)}>Preuzmi {r.ext}</button>
              )}
            </div>
          ))}
          {!linked("Dokumenti").length && "Nema dokumenata."}
        </article>
      )}
    </div>
  );
}
