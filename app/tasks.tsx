import { StatusBadge } from "./badge";
import type { Row } from "./schema";
export function stamp(v: string) {
  return v
    ? new Date(v).toLocaleString("bs-BA", {
        dateStyle: "short",
        timeStyle: "short",
      })
    : "Nije evidentirano";
}
export function duration(r: Row) {
  const start = Date.parse(r.d._assigned),
    end = r.d.Status === "Završeno" ? Date.parse(r.d._completed) : Date.now();
  if (!Number.isFinite(start + end) || end < start) return "Nije evidentirano";
  const m = Math.floor((end - start) / 60000);
  return m < 1
    ? "< 1 min"
    : (m >= 1440 ? Math.floor(m / 1440) + " d " : "") +
        (m >= 60 ? Math.floor((m % 1440) / 60) + " h " : "") +
        (m % 60) +
        " min";
}
export function TaskStats({
  tasks,
  name,
  from = "",
  to = "",
}: {
  tasks: Row[];
  name?: (r: Row) => string;
  from?: string;
  to?: string;
}) {
  const chosen = tasks.filter((r) => {
    const day = r.d._assigned?.slice(0, 10);
    return (!from || day >= from) && (!to || day <= to);
  });
  const groups = name ? [...new Set(chosen.map((r) => r.d.Radnik))] : [""];
  const now = new Date().toISOString().slice(0, 10);
  return (
    <section className="taskStats">
      <h3>Zadaci po datumu dodjele</h3>
      {groups.map((g) => {
        const rows = g ? chosen.filter((r) => r.d.Radnik === g) : chosen;
        const active = rows.filter((r) => r.d.Status !== "Završeno");
        return (
          <div key={g}>
            <b>{name ? name(rows[0]) : "Ukupno"}</b> · Završeni{" "}
            {rows.length - active.length} · Otvoreni {active.length} · Od toga
            kasne {active.filter((r) => r.d.Rok < now).length}
          </div>
        );
      })}
      {!name &&
        chosen.map((r) => (
          <p key={r.id}>
            <b>{r.d.Zadatak}</b> · <StatusBadge status={r.d.Status} /> · Rok{" "}
            {r.d.Rok}
            <br />
            Dodjela {stamp(r.d._assigned)} · Proteklo {duration(r)}
            {r.d.Status === "Završeno" &&
              " · Završetak " + stamp(r.d._completed)}
          </p>
        ))}
    </section>
  );
}
