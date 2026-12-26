import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, Settings2 } from "lucide-react";
import type { Row } from "./schema";

type View = { hidden: string[]; sort: string; desc: boolean };
export const defaults: View = { hidden: [], sort: "", desc: false };
export function nextSort(view: View, name: string): View {
  return {
    ...view,
    sort: view.sort === name && view.desc ? "" : name,
    desc: view.sort === name && !view.desc,
  };
}
export function SortTitle({
  name,
  title,
  view,
  change,
}: {
  name: string;
  title: string;
  view: View;
  change: (v: View) => void;
}) {
  const active = view.sort === name;
  const Glyph = active ? (view.desc ? ArrowDown : ArrowUp) : ArrowUpDown;
  return (
    <th aria-sort={active ? (view.desc ? "descending" : "ascending") : "none"}>
      <button type="button" onClick={() => change(nextSort(view, name))}>
        {title}
        <Glyph size={14} aria-hidden />
      </button>
    </th>
  );
}
const collator = new Intl.Collator("bs", {
  numeric: true,
  sensitivity: "base",
});
export function orderRows(
  rows: Row[],
  v: View,
  cols: string[],
  show: (r: Row, n: string) => string,
) {
  if (!v.sort || !cols.includes(v.sort)) return;
  const key = v.sort;
  const now = Date.now();
  const value = (r: Row) => {
    if (key === "Dodijeljeno") return r.d._assigned || "";
    if (key === "Završeno") return r.d._completed || "";
    if (key === "Proteklo")
      return r.d._assigned
        ? String(
            (Date.parse(r.d._completed || "") || now) -
              Date.parse(r.d._assigned),
          )
        : "";
    return String(show(r, key) ?? "");
  };
  const values = new Map(rows.map((r) => [r, value(r)]));
  rows.sort((a, b) => {
    const x = values.get(a)!,
      y = values.get(b)!;
    if (!x || !y) return Number(!x) - Number(!y);
    return (
      (v.desc ? -1 : 1) *
      (Number.isFinite(+x) && Number.isFinite(+y)
        ? +x - +y
        : collator.compare(x, y))
    );
  });
}
type Props = {
  cols: string[];
  view: View;
  change: (v: View) => void;
  storeKey: string;
  statuses: string[];
  label: (t: string) => string;
  status: string;
  filter: (s: string) => void;
};
export function ViewControls({
  cols,
  view,
  change,
  storeKey,
  statuses,
  label,
  status,
  filter,
}: Props) {
  const [saved, setSaved] = useState(""),
    [message, note] = useState("");
  useEffect(() => {
    try {
      setSaved(localStorage.getItem(storeKey) || "");
    } catch {
      note("Pohrana nije dostupna.");
    }
  }, [storeKey]);
  function save(value: string) {
    try {
      if (value) localStorage.setItem(storeKey, value);
      else localStorage.removeItem(storeKey);
      setSaved(value);
      note(
        value
          ? "Status je spremljen na ovom uređaju."
          : "Spremljeni status je uklonjen.",
      );
    } catch {
      note("Pohrana nije dostupna.");
    }
  }
  const shown = cols.filter((n) => !view.hidden.includes(n));
  return (
    <details className="viewTools">
      <summary>
        <Settings2 size={16} aria-hidden />
        Prikaz{" "}
        {shown.length !== cols.length &&
          "(" + shown.length + "/" + cols.length + ")"}
        {view.sort && " · " + view.sort + (view.desc ? " ↓" : " ↑")}
      </summary>
      <div className="viewBody">
        <label>
          Poredaj po
          <select
            value={view.sort}
            onChange={(e) =>
              change({ ...view, sort: e.target.value, desc: false })
            }
          >
            <option value="">Zadani redoslijed</option>
            {shown.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        {view.sort && (
          <button
            className="soft"
            onClick={() => change({ ...view, desc: !view.desc })}
          >
            {view.desc ? "Silazno ↓" : "Uzlazno ↑"}
          </button>
        )}
        <button className="soft" onClick={() => change(defaults)}>
          Vrati prikaz
        </button>
        {statuses.length > 0 && (
          <div className="savedStatus">
            <button
              className="soft"
              disabled={!status}
              onClick={() => save(status)}
            >
              Zapamti odabrani status
            </button>
            {statuses.includes(saved) && (
              <>
                <button onClick={() => filter(saved)}>
                  Primijeni · {label(saved)}
                </button>
                <button className="soft" onClick={() => save("")}>
                  Ukloni spremljeni status
                </button>
              </>
            )}
            <span role="status">{message}</span>
          </div>
        )}
        <fieldset>
          <legend>Kolone u prikazu i CSV izvozu</legend>
          {cols.map((n, i) => (
            <label key={n}>
              <input
                type="checkbox"
                checked={shown.includes(n)}
                disabled={i === 0}
                onChange={() =>
                  change({
                    ...view,
                    sort: view.sort === n ? "" : view.sort,
                    hidden: shown.includes(n)
                      ? [...view.hidden, n]
                      : view.hidden.filter((x) => x !== n),
                  })
                }
              />
              {n}
            </label>
          ))}
        </fieldset>
      </div>
    </details>
  );
}
