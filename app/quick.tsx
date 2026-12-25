import { useState } from "react";
import { StatusBadge } from "./badge";
type Entry = {
  id: number;
  date: string;
  site: string;
  name: string;
  status: string;
  hours: string;
  note: string;
  type: string;
};
export type Desk = {
  worker: string;
  project: string;
  own: Entry[];
  queue: Entry[];
  today: string;
  canReview: boolean;
  options: {
    id: string;
    name: string;
    assigned: string;
    sites: { id: string; name: string }[];
  }[];
};
export function Quick({
  desk: d,
  mode,
  busy,
  err,
  send,
  close,
}: {
  desk: Desk;
  mode: "entry" | "review";
  busy: boolean;
  err: string;
  send: (a: string, f: FormData) => Promise<void>;
  close: () => void;
}) {
  const [person, pick] = useState(
      d.options.find((p) => p.id === d.worker)?.id || "",
    ),
    [feedback, tell] = useState("");
  const selected = d.options.find((p) => p.id === person);
  const review = mode === "review";
  async function act(action: string, f: FormData, done: string) {
    tell("");
    await send(action, f);
    if (f.has("saved")) tell(done);
  }
  return (
    <div
      className="overlay hourForm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hoursTitle"
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (review || busy) return;
          const form = e.currentTarget,
            f = new FormData(form);
          await act(
            "submitHours",
            f,
            "Predato na odobrenje · " +
              selected?.name +
              " · " +
              f.get("Sati") +
              " h",
          );
          if (f.has("saved")) {
            for (const k of ["Sati", "Opis"])
              (form.elements.namedItem(k) as HTMLInputElement).value = "";
          }
        }}
      >
        <header>
          <h2 id="hoursTitle">
            {review ? "Odobravanje sati" : "Unos radnih sati"}
          </h2>
          <button type="button" className="soft" onClick={close}>
            Zatvori
          </button>
        </header>
        {err && <p role="alert">{err}</p>}
        {feedback && <p role="status">{feedback}</p>}
        {review ? (
          <>
            <p>Na čekanju · {d.queue.length}</p>
            {!d.queue.length && <p>Nema prijava za odobravanje.</p>}
            {d.queue.map((r) => (
              <section key={r.id}>
                <b>
                  {r.name} · {r.hours} h
                </b>
                <p>
                  {r.site} · {r.date} · {r.type}
                </p>
                <StatusBadge status={r.status} />
                <p>{r.note}</p>
                {["Odobreno", "Odbijeno"].map((v, j) => (
                  <button
                    type="button"
                    className={j ? "soft" : ""}
                    key={v}
                    disabled={busy}
                    onClick={() => {
                      const f = new FormData();
                      f.set("id", String(r.id));
                      f.set("Status", v);
                      act(
                        "reviewHours",
                        f,
                        v + " · " + r.name + " · " + r.hours + " h",
                      );
                    }}
                  >
                    {j ? "Odbij" : "Odobri"}
                  </button>
                ))}
              </section>
            ))}
          </>
        ) : d.options.length ? (
          <>
            <div className="grid">
              <label>
                Radnik
                <select
                  name="Radnik"
                  required
                  value={person}
                  onChange={(e) => {
                    pick(e.target.value);
                    tell("");
                  }}
                >
                  <option value="">Odaberite radnika</option>
                  {d.options.map((p) => (
                    <option value={p.id} key={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Projekt / gradilište
                <select
                  key={person}
                  name="Projekt"
                  required
                  disabled={!selected}
                  defaultValue={
                    selected?.sites.find((s) => s.id === selected.assigned)
                      ?.id || ""
                  }
                >
                  <option value="">Odaberite projekt</option>
                  {selected?.sites.map((s) => (
                    <option value={s.id} key={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Datum
                <input
                  required
                  name="Datum"
                  type="date"
                  defaultValue={d.today}
                  max={d.today}
                />
              </label>
              <label>
                Broj sati
                <input
                  name="Sati"
                  required
                  type="number"
                  inputMode="decimal"
                  min=".01"
                  step=".01"
                  max="24"
                  placeholder="8"
                />
              </label>
              <label>
                Vrsta sati
                <select name="Vrsta">
                  {["Redovni", "Prekovremeni", "Noćni", "Vikend"].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
              <label>
                Napomena
                <input name="Opis" maxLength={500} />
              </label>
            </div>
            <button disabled={busy || !selected}>Predaj na odobrenje</button>
          </>
        ) : (
          <p>
            Za unos sati administrator treba povezati račun s aktivnim radnikom
            i dodijeliti aktivan projekt ili ovlaštenje za unos.
          </p>
        )}
      </form>
    </div>
  );
}
