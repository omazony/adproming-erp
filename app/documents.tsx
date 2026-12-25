import { useState } from "react";
import type { Row } from "./schema";

const countryField = "Država izdavanja";
function countries(docs: Row[]) {
  return Array.from(
    new Set([
      "Austrija",
      "Bosna i Hercegovina",
      "Njemačka",
      "Slovenija",
      ...docs.map((r) => r.d[countryField]).filter(Boolean),
    ]),
  ).sort((a, b) => a.localeCompare(b, "bs"));
}
export function CountryField({ docs, value }: { docs: Row[]; value: string }) {
  const [country, choose] = useState(value || "");
  const custom = country === "__other_country";
  return (
    <div>
      <label>
        {countryField}
        <select
          name={custom ? undefined : countryField}
          value={country}
          onChange={(e) => choose(e.target.value)}
        >
          <option value="">Odaberi državu</option>
          {countries(docs).map((c) => (
            <option key={c}>{c}</option>
          ))}
          <option value="__other_country">Druga država…</option>
        </select>
      </label>
      {custom && (
        <label>
          Naziv države
          <input name={countryField} required maxLength={500} />
        </label>
      )}
    </div>
  );
}
export const groups: Record<string, string[]> = {
  Dozvole: ["Radna dozvola", "Boravišna dozvola", "Enotna dozvola (Slovenija)"],
  Vize: ["Radna viza", "Viza"],
  "Ugovori i aneksi": ["Ugovor", "Aneks"],
  Identifikacija: ["Pasoš", "Lična karta", "Identifikacijski dokument"],
  "A1 i upućivanje": ["A1", "ZKO3", "Potvrda o upućivanju"],
  "Stručne i sigurnosne potvrde": [
    "Certifikat",
    "Stručna potvrda",
    "Sigurnosna potvrda",
  ],
};
export const categories = ["Svi", ...Object.keys(groups), "Ostalo"];
export const category = (type: string) =>
  Object.keys(groups).find((k) => groups[k].includes(type)) || "Ostalo";
export function expiry(date: string) {
  if (!date) return "Bez datuma";
  const now = new Date();
  const days =
    (Date.parse(date) -
      Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) /
    86400000;
  return days < 0
    ? "Istekao"
    : days <= 30
      ? "Ističe do 30 dana"
      : days <= 60
        ? "Ističe za 31–60 dana"
        : days <= 90
          ? "Ističe za 61–90 dana"
          : "Važeći";
}
export function matches(r: Row, f: Record<string, string>) {
  return (
    (!f.tab || f.tab === "Svi" || category(r.d.Tip) === f.tab) &&
    ["Radnik", "Projekt", "Država izdavanja"].every(
      (key) => !f[key] || r.d[key] === f[key],
    ) &&
    (!f.rok || expiry(r.d.Ističe) === f.rok) &&
    (!f.od || r.d.Ističe >= f.od) &&
    (!f.do || (!!r.d.Ističe && r.d.Ističe <= f.do))
  );
}
export function DocumentFilters({
  docs,
  show,
  f,
  set,
}: {
  docs: Row[];
  show: (r: Row, n: string) => string;
  f: Record<string, string>;
  set: (value: Record<string, string>) => void;
}) {
  return (
    <>
      <div className="tabs docTabs">
        {categories.map((t) => (
          <button
            key={t}
            aria-pressed={(f.tab || "Svi") === t}
            className={(f.tab || "Svi") === t ? "" : "soft"}
            onClick={() => set({ ...f, tab: t })}
          >
            {t}
          </button>
        ))}
      </div>
      <div className="docFilters">
        {["Radnik", "Projekt", "Država izdavanja", "rok"].map((n) => (
          <label key={n}>
            {n === "rok" ? "Važenje" : n}
            <select
              value={f[n] || ""}
              onChange={(e) => set({ ...f, [n]: e.target.value })}
            >
              <option value="">Sve</option>
              {n === countryField
                ? countries(docs).map((c) => <option key={c}>{c}</option>)
                : n === "rok"
                  ? [
                      "Važeći",
                      "Ističe do 30 dana",
                      "Ističe za 31–60 dana",
                      "Ističe za 61–90 dana",
                      "Istekao",
                      "Bez datuma",
                    ].map((x) => <option key={x}>{x}</option>)
                  : [
                      ...new Map(
                        docs
                          .filter((r) => r.d[n])
                          .map((r) => [r.d[n], show(r, n)]),
                      ),
                    ].map(([value, name]) => (
                      <option key={value} value={value}>
                        {name}
                      </option>
                    ))}
            </select>
          </label>
        ))}
        {["od", "do"].map((n) => (
          <label key={n}>
            Istek {n}
            <input
              type="date"
              value={f[n] || ""}
              onChange={(e) => set({ ...f, [n]: e.target.value })}
            />
          </label>
        ))}
        <button className="soft" onClick={() => set({})}>
          Poništi filtere
        </button>
      </div>
    </>
  );
}
