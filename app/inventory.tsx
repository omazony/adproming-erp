import { AssetBadge, StatusBadge } from "./badge";
import { eur } from "./currency";
import { Avatar } from "./employee";
import { fields, Row } from "./schema";
export const tabs = ["Vozila", "Radna oprema", "Alat"];
export const deadlines = [
  "Istek registracije",
  "Istek osiguranja",
  "Sljedeći servis",
  "Kalibracija",
];
export function Inventory({
  r,
  edit,
  back,
  show,
  rows,
}: {
  r: Row;
  edit?: () => void;
  back: () => void;
  show: (x: Row, n: string) => string;
  rows: Row[];
}) {
  const d = r.d;
  const linked = rows.filter(
    (x) =>
      x.kind === "Finansije" &&
      x.d.Tip === "Trošak" &&
      x.d.Faktura &&
      x.d.Faktura === d["Faktura servisa"] &&
      d.Projekt &&
      d.Projekt === x.d.Projekt,
  );
  return (
    <article className="vehicle">
      <header>
        <button className="soft" onClick={back}>
          ← Inventar
        </button>
        {edit && <button onClick={edit}>Uredi stavku</button>}
      </header>
      <div className="identity">
        <Avatar key={r.revision} row={r} />
        <div>
          <h2>{d.Predmet}</h2>
          {d.Oznaka} · {d.Grupa}
        </div>
      </div>
      <h3>
        {d.Povrat
          ? "Vraćeno " + d.Povrat
          : show(r, "Radnik") || show(r, "Projekt") || "Slobodno"}
      </h3>
      <div className="facts">
        {fields("Inventar")
          .filter((f) => d[f.name])
          .map(({ name }) => (
            <div key={name}>
              {name}
              <b>
                {name === "Status" ? (
                  <AssetBadge status={d.Status} text={show(r, name)} />
                ) : name.endsWith("EUR") ? (
                  eur(d[name])
                ) : (
                  show(r, name)
                )}
              </b>
            </div>
          ))}
      </div>
      <h3>Historija zaduženja i servisa</h3>
      {JSON.parse(d._log || "[]").map((x: string, i: number) => (
        <p key={i}>{x}</p>
      ))}
      {d.Predaja && (
        <p>
          {d.Predaja} · {show(r, "Radnik")} · {show(r, "Projekt")} →{" "}
          {d.Povrat || "u toku"}
        </p>
      )}
      {d["Posljednji servis"] && (
        <p>
          {d["Posljednji servis"]} · {d["Opis servisa"]} ·{" "}
          {eur(d["Servis EUR"])}
        </p>
      )}
      {linked.map((x) => (
        <p key={x.id}>
          Finansije · {x.d.Faktura} · {eur(x.d["Iznos EUR"])} ·{" "}
          <StatusBadge status={x.d.Status} text={show(x, "Status")} />
        </p>
      ))}
    </article>
  );
}
