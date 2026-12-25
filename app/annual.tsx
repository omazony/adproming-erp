import { useState } from "react";
import { eur } from "./currency";
import { today } from "../invoices.mjs";
import type { Row } from "./schema";
export type Goal = {
  period: number;
  revision: number;
  d: Record<string, string>;
  seeded: boolean;
};
const current = Number(today().slice(0, 4));
const money = (c: number) => eur(c / 100);
const months = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Maj",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Okt",
  "Nov",
  "Dec",
];
const names = ["Prihodi", "Troškovi", "Razlika"];
const labels = ["Cilj prihoda", "Budžet troškova", "Cilj razlike"];
const keys = ["income", "cost", "balance"];
export function Annual({
  rows,
  goals,
  admin,
  send,
  err,
  busy,
  details,
}: {
  rows: Row[];
  goals: Goal[];
  admin: boolean;
  send: (a: string, f: FormData) => Promise<void>;
  err: string;
  busy: boolean;
  details: () => void;
}) {
  const [year, choose] = useState(current),
    [editing, edit] = useState<number | null>(null),
    [month, set] = useState<number | null>(null);
  const goal = goals.find((g) => g.period === year);
  const years = Array.from(
    new Set([
      current - 1,
      current,
      current + 1,
      ...goals.map((g) => g.period),
      ...rows.map((r) => Number(r.d.Datum.slice(0, 4))),
    ]),
  ).sort((a, b) => b - a);
  const data = months.map(() => [0, 0]);
  for (const { d } of rows)
    if (d.Datum.startsWith(year + "-"))
      data[Number(d.Datum.slice(5, 7)) - 1][d.Tip === "Prihod" ? 0 : 1] +=
        Math.round(+d["Iznos EUR"] * 100);
  const [income, cost] = [0, 1].map((i) => data.reduce((a, m) => a + m[i], 0));
  const max = Math.max(1, ...data.flat());
  return (
    <section className="annual">
      <div className="annualHead">
        <h2>Godišnji pregled</h2>
        <div>
          <select
            aria-label="Godina izvještaja"
            value={year}
            onChange={(e) => {
              choose(+e.target.value);
              set(null);
            }}
          >
            {years.map((y) => (
              <option key={y}>{y}</option>
            ))}
          </select>
          {admin && (
            <button onClick={() => edit(goal?.revision || 0)}>
              {goal ? "Uredi ciljeve" : "Postavi ciljeve"}
            </button>
          )}
        </div>
      </div>
      <div className="goalGrid">
        {[income, cost, income - cost].map((v, i) => {
          const target = goal ? Math.round(+goal.d[keys[i]] * 100) : 0;
          const pct = target ? (100 * v) / target : 0;
          const color =
            i === 1
              ? v > target && goal
                ? "#b21419"
                : "#b46210"
              : v < 0
                ? "#b21419"
                : i
                  ? "#087860"
                  : "#1e5185";
          const diff = target - v;
          return (
            <article key={i}>
              <div className="goalTop">
                <div>
                  <h3>{names[i]}</h3>
                  <strong>{money(v)}</strong>
                </div>
                {goal && (
                  <div
                    className="goalDial"
                    style={{
                      background:
                        "conic-gradient(" +
                        color +
                        " " +
                        Math.max(0, Math.min(pct, 100)) +
                        "%,#e7edf4 0)",
                    }}
                  >
                    <b>
                      {pct > 999
                        ? "999+"
                        : pct.toLocaleString("de-DE", {
                            maximumFractionDigits: 1,
                          })}
                      %
                    </b>
                  </div>
                )}
              </div>
              {goal ? (
                <>
                  <div>
                    {labels[i]} · {money(target)}
                  </div>
                  <div className="variance" style={{ color }}>
                    {i === 1
                      ? diff >= 0
                        ? "Preostali budžet"
                        : "Prekoračenje"
                      : diff > 0
                        ? "Do cilja"
                        : diff === 0
                          ? "Cilj ostvaren"
                          : "Iznad cilja"}{" "}
                    · {money(Math.abs(diff))}
                  </div>
                </>
              ) : (
                <div>Cilj nije postavljen za {year}.</div>
              )}
            </article>
          );
        })}
      </div>
      <article className="monthCard">
        <div className="annualHead">
          <h3>Prihodi i troškovi po mjesecima</h3>
          <button className="soft" onClick={details}>
            Finansije →
          </button>
        </div>
        <div className="monthKey">
          <span>Prihodi</span>
          <span>Troškovi</span>
        </div>
        <div className="monthBars">
          {data.map(([a, b], j) => (
            <button
              aria-pressed={month === j}
              key={j}
              aria-label={
                months[j] + " · Prihodi " + money(a) + " · Troškovi " + money(b)
              }
              onClick={() => set(month === j ? null : j)}
            >
              <span>
                <i style={{ height: (100 * a) / max + "%" }} />
                <i style={{ height: (100 * b) / max + "%" }} />
              </span>
              {months[j]}
            </button>
          ))}
        </div>
        <div aria-live="polite" className="monthDetail">
          {month === null
            ? "Odaberite mjesec za iznose."
            : months[month] +
              " " +
              year +
              " · Prihodi " +
              money(data[month][0]) +
              " · Troškovi " +
              money(data[month][1]) +
              " · Razlika " +
              money(data[month][0] - data[month][1])}
        </div>
        <div className="basis">
          Po datumu evidentirane stavke, uključujući neplaćene fakture. Razlika
          je prihod umanjen za troškove.
          {goal?.seeded ? " Ciljevi su demo primjeri." : ""}
        </div>
      </article>
      {editing !== null && (
        <div className="overlay">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              f.set("period", String(year));
              f.set("revision", String(editing));
              await send("goals", f);
              if (f.has("saved")) edit(null);
            }}
          >
            <h2>Godišnji ciljevi · {year}</h2>
            {keys.map((k, i) => (
              <label key={k}>
                {labels[i]} (EUR)
                <input
                  type="number"
                  step="0.01"
                  min=".01"
                  max="999999999.99"
                  required
                  name={k}
                  defaultValue={goal?.d[k]}
                />
              </label>
            ))}
            <p>
              Cilj razlike postavlja se zasebno. Budžet je gornja granica
              planiranih troškova.
            </p>
            {err && <p role="alert">{err}</p>}
            <button disabled={busy}>Sačuvaj ciljeve</button>{" "}
            <button type="button" className="soft" onClick={() => edit(null)}>
              Otkaži
            </button>
          </form>
        </div>
      )}
    </section>
  );
}
