import type { Row } from "./schema";
type Values = Record<string, number>;
export function readHours(raw: string | undefined): Values {
  return JSON.parse(raw || "{}");
}
export function validateHours(raw: string, kind: string, d: Row["d"]) {
  const map = readHours(raw);
  if (!map || Array.isArray(map) || typeof map !== "object")
    throw Error("!Provjerite sate.");
  for (const [key, n] of Object.entries(map)) {
    const annual = kind === "Zaposleni";
    const valid = annual
      ? /^[1-9]\d{3}$/.test(key)
      : /^\d{4}-\d\d-\d\d$/.test(key) &&
        Number.isFinite(Date.parse(key)) &&
        new Date(key).toISOString().startsWith(key) &&
        key >= d.Od &&
        key <= d.Do;
    if (
      !valid ||
      typeof n !== "number" ||
      !/^\d+(\.\d{1,2})?$/.test(String(n)) ||
      n > (annual ? 8784 : 24)
    )
      throw Error("!Provjerite datume i broj sati.");
  }
  return map;
}
export function balances(worker: Row, rows: Row[]) {
  const fund = readHours(worker.d._fund);
  const days = rows
    .filter(
      (r) =>
        r.kind === "Odsustva" &&
        r.d.Radnik === String(worker.id) &&
        r.d.Vrsta === "Godišnji" &&
        ["Odobreno", "Na čekanju"].includes(r.d.Status),
    )
    .flatMap((r) =>
      Object.entries(readHours(r.d._days)).map(([day, h]) => ({
        year: day.slice(0, 4),
        approved: r.d.Status === "Odobreno",
        units: Math.round(h * 100),
      })),
    );
  return [...new Set([...Object.keys(fund), ...days.map((x) => x.year)])]
    .sort()
    .map((year) => {
      const count = (approved: boolean) =>
        days
          .filter((x) => x.year === year && x.approved === approved)
          .reduce((s, x) => s + x.units, 0);
      const total = Math.round((fund[year] || 0) * 100);
      return {
        year,
        total: total / 100,
        approved: count(true) / 100,
        pending: count(false) / 100,
        left: (total - count(true)) / 100,
      };
    });
}
export async function guardLeave(
  q: (s: string, a: unknown[]) => Promise<any[]>,
  kind: string,
  id: number,
  d: Row["d"],
  data: FormData,
) {
  const worker = kind === "Zaposleni";
  const who = worker ? id : Number(d.Radnik);
  const prior = who
    ? (
        await q(
          "select id,d from records where id=$1 and kind='Zaposleni' for update",
          [who],
        )
      )[0]
    : null;
  const other = who
    ? await q(
        "select id,kind,d from records where employee=$1 and kind='Odsustva' for update",
        [who],
      )
    : [];
  if (worker) {
    d._fund = JSON.stringify(
      validateHours(
        String(data.get("_fund") || prior?.d._fund || "{}"),
        kind,
        d,
      ),
    );
    if (balances({ id, kind, d, revision: 1 }, other).some((x) => x.left < 0))
      throw Error("!Fond ne može biti manji od odobrenih sati.");
    return;
  }
  const annual = d.Vrsta === "Godišnji";
  const days = annual
    ? validateHours(String(data.get("_days") || "{}"), kind, d)
    : {};
  d._days = JSON.stringify(days);
  if (
    annual &&
    ["Odobreno", "Na čekanju"].includes(d.Status) &&
    !Object.values(days).some((n) => n > 0)
  )
    throw Error("!Upišite sate po radnim danima.");
  if (!["Odobreno", "Na čekanju"].includes(d.Status)) return;
  const others = other.filter((r) => r.id !== id);
  for (const r of others.filter((r) =>
    ["Odobreno", "Na čekanju"].includes(r.d.Status),
  )) {
    const a = r.d;
    const priorDays = readHours(a._days);
    const conflict = annual
      ? Object.keys(days).some(
          (day) =>
            days[day] > 0 &&
            day >= a.Od &&
            day <= a.Do &&
            (a.Vrsta !== "Godišnji" || !a._days || priorDays[day] > 0),
        )
      : a.Vrsta === "Godišnji" && a._days
        ? Object.keys(priorDays).some(
            (day) => priorDays[day] > 0 && day >= d.Od && day <= d.Do,
          )
        : d.Od <= a.Do && d.Do >= a.Od;
    if (conflict)
      throw Error("!Radnik za taj datum već ima odsustvo ili otvoren zahtjev.");
  }
  if (
    annual &&
    d.Status === "Odobreno" &&
    balances(prior, [...others, { id, kind, d, revision: 1 }]).some(
      (x) => x.left < 0,
    )
  )
    throw Error("!Nedovoljan fond godišnjeg odmora za odabranu godinu.");
}
