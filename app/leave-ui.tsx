import { useState } from "react";
import { balances, readHours } from "./leave";
import type { Row } from "./schema";
export function LeaveBalance({ worker, rows }: { worker: Row; rows: Row[] }) {
  const data = balances(worker, rows);
  return (
    <section>
      <h3>Godišnji odmor · sati</h3>
      {!data.length && <p>Fond nije unesen.</p>}
      {data.map((x) => (
        <p key={x.year}>
          <b>
            {x.year} · Preostalo {x.left} h
          </b>
          <br />
          Fond {x.total} h · Odobreno {x.approved} h · Na čekanju {x.pending} h
        </p>
      ))}
    </section>
  );
}
export function Fund({ r }: { r: Row }) {
  const [map, set] = useState(readHours(r.d._fund));
  const [year, select] = useState(String(new Date().getFullYear()));
  return (
    <section>
      <h3>Fond godišnjeg odmora · sati</h3>
      <input type="hidden" name="_fund" value={JSON.stringify(map)} />
      <label>
        Godina
        <input
          type="number"
          min="1000"
          max="9999"
          value={year}
          onChange={(e) => select(e.target.value)}
        />
      </label>
      {[...new Set([...Object.keys(map), year])]
        .sort()
        .filter((y) => /^\d{4}$/.test(y))
        .map((y) => (
          <label key={y}>
            Fond za {y}
            <input
              type="number"
              step="0.01"
              min="0"
              max="8784"
              value={map[y] ?? ""}
              onChange={(e) => set({ ...map, [y]: Number(e.target.value) })}
            />
          </label>
        ))}
    </section>
  );
}
export function Days({ r }: { r: Row }) {
  const [from, start] = useState(r.d.Od || ""),
    [to, end] = useState(r.d.Do || ""),
    [type, choose] = useState(r.d.Vrsta || "Godišnji"),
    [map, set] = useState(readHours(r.d._days));
  const length = 1 + (Date.parse(to) - Date.parse(from)) / 86400000;
  const dates =
    length > 0 && length <= 366
      ? Array.from({ length }, (_, i) =>
          new Date(Date.parse(from) + i * 86400000).toISOString().slice(0, 10),
        )
      : [];
  const values = Object.fromEntries(
    dates.filter((d) => map[d] > 0).map((d) => [d, map[d]]),
  );
  return (
    <section>
      <div className="grid">
        <label>
          Od *
          <input
            required
            name="Od"
            type="date"
            value={from}
            onChange={(e) => start(e.target.value)}
          />
        </label>
        <label>
          Do *
          <input
            required
            name="Do"
            type="date"
            value={to}
            onChange={(e) => end(e.target.value)}
          />
        </label>
        <label>
          Vrsta
          <select
            name="Vrsta"
            value={type}
            onChange={(e) => choose(e.target.value)}
          >
            {["Godišnji", "Bolovanje", "Slobodni dan", "Putovanje"].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
      </div>
      {type === "Godišnji" && (
        <>
          <p>
            Unesite sate za svaki radni dan. Prazno znači 0 h. Praznici se ne
            izuzimaju automatski.
          </p>
          {length > 366 && <p>Podijelite zahtjev na periode do 366 dana.</p>}
          <input type="hidden" name="_days" value={JSON.stringify(values)} />
          <div className="grid">
            {dates.map((d) => (
              <label key={d}>
                {d} ·{" "}
                {new Date(d).toLocaleDateString("bs", {
                  weekday: "short",
                  timeZone: "UTC",
                })}
                <input
                  aria-label={d}
                  type="number"
                  min="0"
                  max="24"
                  step="0.01"
                  value={map[d] ?? ""}
                  onChange={(e) => set({ ...map, [d]: Number(e.target.value) })}
                />
              </label>
            ))}
          </div>
          <b>
            Ukupno{" "}
            {Math.round(
              Object.values(values).reduce((a, b) => a + b, 0) * 100,
            ) / 100}{" "}
            h
          </b>
        </>
      )}
    </section>
  );
}
