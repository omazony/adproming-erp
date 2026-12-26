import { StatusBadge } from "./badge";
import { invoice } from "../invoices.mjs";
import { TaskStats } from "./tasks";
import { eur } from "./currency";
import { LeaveBalance } from "./leave-ui";
import { useState } from "react";
import { createPortal } from "react-dom";
import type { Row } from "./schema";
type Props = {
  can: (m: string) => boolean;
  rows: Row[];
  kind: string;
  id?: number;
  admin: boolean;
  limited: boolean;
  show: (r: Row, n: string) => string;
  close: () => void;
};
export function PrintReport({
  rows,
  kind,
  id,
  admin,
  limited,
  can,
  show,
  close,
}: Props) {
  const [group, setGroup] = useState(
      kind === "Zaposleni" || !can("Projekti") ? "Zaposleni" : "Projekti",
    ),
    [key, choose] = useState(id || 0),
    [from, start] = useState(""),
    [to, end] = useState(""),
    [pay, wages] = useState(false),
    [docs, documents] = useState(false),
    [finance, amounts] = useState(false);
  const worker = group === "Zaposleni",
    ref = worker ? "Radnik" : "Projekt";
  const all = (k: string) => rows.filter((r) => r.kind === k);
  const options = all(group),
    items = options.filter((r) => !key || r.id === key);
  const relevant = (r: Row) => items.some((x) => String(x.id) === r.d[ref]);
  const inDate = (r: Row) =>
    (!from || r.d.Datum >= from) && (!to || r.d.Datum <= to);
  const hours = all("Radni sati").filter(relevant).filter(inDate);
  const money = all("Finansije").filter(relevant).filter(inDate);
  const sum = (list: Row[], n = "Sati") =>
    (n.endsWith("EUR")
      ? eur
      : (v: number) => new Intl.NumberFormat("de-DE").format(v))(
      list.reduce((s, r) => s + Math.round(Number(r.d[n] || 0) * 100), 0) / 100,
    );
  const name = (r: Row) => r.d[worker ? "Ime i prezime" : "Naziv"];
  const assigned = (r: Row) =>
    all("Zaposleni").filter(
      (w) => w.d.Status === "Aktivan" && w.d.Projekt === String(r.id),
    );
  const title = key
    ? worker
      ? "Karton zaposlenog"
      : "Pregled projekta"
    : worker
      ? "Svi zaposleni"
      : "Svi projekti";
  const canFinance = !worker && can("Finansije") && finance;
  const allowedHours = can("Radni sati");
  const table = (headers: string[], lines: React.ReactNode[][]) => (
    <div className="reportTable">
      <table>
        <thead>
          <tr>
            {headers.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {lines.map((line, i) => (
            <tr key={i}>
              {line.map((cell, j) => (
                <td key={j}>{cell || "—"}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
  const totals = (rs: Row[]) =>
    ["Prihod", "Trošak"].map((t) =>
      sum(
        rs.filter((r) => r.d.Tip === t),
        "Iznos EUR",
      ),
    );
  return createPortal(
    <div className="printing" role="dialog" aria-label="Priprema ispisa">
      <section className="tools">
        <header>
          <h2>PDF / Štampaj</h2>
          <button className="soft" onClick={close}>
            Zatvori
          </button>
        </header>
        <div className="grid">
          <label>
            Izvještaj
            <select
              value={group}
              onChange={(e) => {
                setGroup(e.target.value);
                choose(0);
                wages(false);
                documents(false);
                amounts(false);
              }}
            >
              {can("Projekti") && <option>Projekti</option>}
              {can("Zaposleni") && <option>Zaposleni</option>}
            </select>
          </label>
          <label>
            Odabir
            <select
              value={key}
              onChange={(e) => {
                choose(+e.target.value);
                wages(false);
                documents(false);
              }}
            >
              <option value={0}>Svi</option>
              {options.map((r) => (
                <option key={r.id} value={r.id}>
                  {name(r)}
                </option>
              ))}
            </select>
          </label>
          {allowedHours && (
            <>
              <label>
                Od
                <input
                  type="date"
                  value={from}
                  onChange={(e) => start(e.target.value)}
                />
              </label>
              <label>
                Do
                <input
                  type="date"
                  value={to}
                  onChange={(e) => end(e.target.value)}
                />
              </label>
            </>
          )}
        </div>
        {worker && !!key && admin && (
          <label className="tick">
            <input
              type="checkbox"
              checked={pay}
              onChange={(e) => wages(e.target.checked)}
            />
            Plata i satnica
          </label>
        )}
        {worker && !!key && can("Dokumenti") && (
          <label className="tick">
            <input
              type="checkbox"
              checked={docs}
              onChange={(e) => documents(e.target.checked)}
            />
            Dokumenti i rokovi
          </label>
        )}
        {!worker && can("Finansije") && (
          <label className="tick">
            <input
              type="checkbox"
              checked={finance}
              onChange={(e) => amounts(e.target.checked)}
            />
            Finansije
          </label>
        )}
        {from && to && from > to ? (
          <p>Provjerite datume.</p>
        ) : (
          <button className="printNow" onClick={() => window.print()}>
            Štampaj / Sačuvaj PDF
          </button>
        )}
      </section>
      <div className="paper">
        <div className="mast">
          <img className="brand" src="/ad-proming.png" alt="AD Proming" /> DEMO{" "}
          <span>{new Date().toLocaleDateString("bs")}</span>
        </div>
        <h1>{title}</h1>
        {allowedHours && (
          <p>
            Period evidencije · {from || "Od početka"} —{" "}
            {to || "bez završnog datuma"}
          </p>
        )}
        <h3>
          {group} · {items.length}
          {allowedHours &&
            "  /  Ukupno " +
              sum(hours) +
              " h  /  Odobreno " +
              sum(hours.filter((r) => r.d.Status === "Odobreno")) +
              " h"}
        </h3>
        {table(
          [
            worker ? "Zaposleni" : "Projekt",
            "Status",
            ...(worker
              ? ["Trenutno gradilište"]
              : ["Planirani kraj", ...(limited ? [] : ["Radnici"])]),
            ...(allowedHours ? ["Sati"] : []),
          ],
          items.map((r) => [
            name(r),
            <StatusBadge status={r.d.Status} text={show(r, "Status")} />,
            ...(worker
              ? [show(r, "Projekt")]
              : [
                  r.d["Završetak"],
                  ...(limited ? [] : [String(assigned(r).length)]),
                ]),
            ...(allowedHours
              ? [sum(hours.filter((h) => h.d[ref] === String(r.id)))]
              : []),
          ]),
        )}
        {key !== 0 &&
          items.map((r) => (
            <section key={r.id}>
              {worker ? (
                <>
                  <h3>
                    {r.d.Pozicija} · Zaposlen od {r.d["Zaposlen od"]}
                  </h3>
                  <TaskStats
                    tasks={all("Zadaci").filter(relevant)}
                    from={from}
                    to={to}
                  />
                  <LeaveBalance worker={r} rows={rows} />
                  {pay && admin && (
                    <p>
                      Osnovna mjesečna plata{" "}
                      {eur(r.d["Osnovna mjesečna plata EUR"])} · Satnica{" "}
                      {eur(r.d["Satnica EUR"])}
                    </p>
                  )}
                  {pay &&
                    admin &&
                    all("Plate")
                      .filter(
                        (x) =>
                          x.d.Radnik === String(r.id) &&
                          (!from || x.d.Mjesec >= from.slice(0, 7)) &&
                          (!to || x.d.Mjesec <= to.slice(0, 7)),
                      )
                      .map((x) => (
                        <p key={x.id}>
                          {x.d.Mjesec} · <StatusBadge status={x.d.Isplata} /> ·
                          Dogovoreno {eur(x.d["Dogovoreno EUR"])} · Refundacije{" "}
                          {eur(x.d["Refundacije EUR"])} · Isplaćeno{" "}
                          {eur(x.d["Isplaćeno EUR"])} · Ostatak{" "}
                          {eur(x.d["Ostatak EUR"])}
                        </p>
                      ))}
                  {docs && can("Dokumenti") && (
                    <>
                      <h3>Dokumenti i rokovi</h3>
                      {table(
                        ["Naziv", "Tip", "Ističe", "Status"],
                        all("Dokumenti")
                          .filter(relevant)
                          .map((x) => [
                            x.d.Naziv,
                            x.d.Tip,
                            x.d.Ističe,
                            <StatusBadge
                              status={x.d.Status}
                              text={show(x, "Status")}
                            />,
                          ]),
                      )}
                    </>
                  )}
                </>
              ) : (
                <>
                  <h3>
                    {r.d.Mjesto} · {r.d.Država} · Raspoređeni {r.d._count}
                  </h3>
                  <p>
                    Voditelj · {r.d.Voditelj || "—"} · Početak {r.d.Početak}
                  </p>
                  {!limited && (
                    <p>
                      Trenutno dodijeljeni ·{" "}
                      {assigned(r)
                        .map((w) => w.d["Ime i prezime"])
                        .join(", ") || "—"}
                    </p>
                  )}
                </>
              )}
              {allowedHours && (
                <>
                  <h3>Radni sati po periodu</h3>
                  {table(
                    [
                      "Datum",
                      worker ? "Projekt" : "Radnik",
                      "Vrsta",
                      "Sati",
                      "Status",
                    ],
                    hours.map((x) => [
                      x.d.Datum,
                      show(x, worker ? "Projekt" : "Radnik"),
                      x.d.Vrsta,
                      x.d.Sati,
                      <StatusBadge
                        status={x.d.Status}
                        text={show(x, "Status")}
                      />,
                    ]),
                  )}
                </>
              )}
            </section>
          ))}
        {canFinance && (
          <>
            <h3>Fakture</h3>
            {table(
              ["Faktura", "Izdano", "Dospijeće", "Dana", "Plaćeno", "Ostatak"],
              money
                .filter((r) => r.d.Faktura)
                .map((r) => [
                  r.d.Faktura,
                  r.d.Datum,
                  r.d.Dospijeće,
                  String(invoice(r.d).days),
                  eur(invoice(r.d).paid / 100),
                  eur(invoice(r.d).rest / 100),
                ]),
            )}
            <h3>Finansije u EUR</h3>
            {table(
              ["Projekt", "Ugovoreno", "Plan troškova", "Prihod", "Trošak"],
              [
                ...items.map((r) => [
                  name(r),
                  eur(r.d["Vrijednost EUR"]),
                  eur(r.d["Plan EUR"]),
                  ...totals(money.filter((m) => m.d.Projekt === String(r.id))),
                ]),
                [
                  "Ukupno",
                  sum(items, "Vrijednost EUR"),
                  sum(items, "Plan EUR"),
                  ...totals(money),
                ],
              ],
            )}
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
