import {
  LockKeyhole,
  LayoutDashboard,
  Users,
  Building2,
  Handshake,
  Clock3,
  Wallet,
  Files,
  CalendarDays,
  ContactRound,
  ListChecks,
  Package,
  Settings,
  Tags,
  ChartColumn,
  ChevronDown,
} from "lucide-react";
import { useState } from "react";
import type { Row } from "./schema";
const icons: Record<string, typeof Users> = {
  "Kontrolna ploča": LayoutDashboard,
  Zaposleni: Users,
  Projekti: Building2,
  Partneri: Handshake,
  "Radni sati": Clock3,
  Plate: Wallet,
  Refundacije: Wallet,
  Finansije: Wallet,
  Dokumenti: Files,
  Odsustva: CalendarDays,
  Zapošljavanje: ContactRound,
  Zadaci: ListChecks,
  Inventar: Package,
  Postavke: Settings,
  Oznake: Tags,
  Izvještaji: ChartColumn,
};
export function Icon({ name }: { name: string }) {
  const Glyph = icons[name] || LayoutDashboard;
  return <Glyph size={19} strokeWidth={1.8} aria-hidden />;
}
export function Menu({
  locked,
  menu,
  current,
  nav,
}: {
  locked?: (m: string) => boolean;
  menu: string[];
  current: string;
  nav: (m: string) => void;
}) {
  const groups = {
    Pregled: ["Kontrolna ploča", "Izvještaji"],
    Poslovanje: [
      "Projekti",
      "Partneri",
      "Zadaci",
      "Finansije",
      "Plate",
      "Refundacije",
      "Inventar",
    ],
    "Tim i evidencije": [
      "Zaposleni",
      "Radni sati",
      "Odsustva",
      "Dokumenti",
      "Zapošljavanje",
    ],
    Sistem: ["Postavke", "Oznake"],
  };
  const [closed, set] = useState<Record<string, boolean>>({});
  return (
    <nav>
      {Object.entries(groups).map(([title, items]) => {
        const visible = items.filter((m) => menu.includes(m));
        if (!visible.length) return null;
        return (
          <section key={title}>
            <button
              className="group"
              aria-expanded={!closed[title]}
              onClick={() => set({ ...closed, [title]: !closed[title] })}
            >
              {title}
              <ChevronDown size={16} />
            </button>
            {!closed[title] &&
              visible.map((m) => (
                <button
                  className={current === m ? "on" : ""}
                  key={m}
                  onClick={() => nav(m)}
                >
                  {locked?.(m) ? (
                    <LockKeyhole size={18} aria-label="Zaključano" />
                  ) : (
                    <Icon name={m} />
                  )}
                  {m}
                </button>
              ))}
          </section>
        );
      })}
    </nav>
  );
}
export function Charts({
  hours,
  label,
}: {
  hours: Row[];
  label: (m: string, v: string) => string;
}) {
  const sum = (items: Row[]) =>
    items.reduce((a, r) => a + Math.round(+r.d.Sati * 100), 0) / 100;
  const days = [...new Set(hours.map((r) => r.d.Datum))]
    .sort()
    .slice(-7)
    .map((day) => ({ day, h: sum(hours.filter((r) => r.d.Datum === day)) }));
  const max = Math.max(...days.map((d) => d.h), 1),
    total = sum(hours);
  const groups = ["Odobreno", "Na čekanju", "Odbijeno"].map((key, i) => ({
    name: label("Radni sati", key),
    h: sum(hours.filter((r) => r.d.Status === key)),
    color: ["#18844d", "#e4ac1e", "#b21419"][i],
  }));
  const a = (100 * groups[0].h) / (total || 1),
    b = a + (100 * groups[1].h) / (total || 1);
  return (
    <section className="charts">
      <article>
        <h3>Sati po danima</h3>Posljednjih 7 dana s unosom
        <div className="bars">
          {days.map(({ day, h }) => (
            <div key={day} title={day}>
              <b>{h}</b>
              <div style={{ height: (105 * h) / max }} />
              <span>
                {day.slice(8)}.{day.slice(5, 7)}
              </span>
            </div>
          ))}
        </div>
      </article>
      <article>
        <h3>Status radnih sati</h3>
        <div className="distribution">
          <div
            className="ring"
            style={{
              background: total
                ? "conic-gradient(#1e5185 " +
                  a +
                  "%, #91b9df " +
                  a +
                  "% " +
                  b +
                  "%, #b21419 " +
                  b +
                  "%)"
                : "#eaf2fa",
            }}
          >
            <strong>{total} h</strong>
          </div>
          <div>
            {groups.map((g) => (
              <p key={g.name}>
                <span style={{ background: g.color }} />
                {g.name} <b>{g.h} h</b>
              </p>
            ))}
          </div>
        </div>
      </article>
    </section>
  );
}
