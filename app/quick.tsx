import { StatusBadge } from "./badge";
type Entry = {
  id: number;
  date: string;
  site: string;
  name: string;
  status: string;
  hours: string;
  note: string;
};
export type Desk = {
  worker: string;
  project: string;
  label: string;
  own: Entry[];
  queue: Entry[];
  today: string;
};
export function Quick({
  desk: d,
  busy,
  err,
  send,
  close,
}: {
  desk: Desk;
  busy: boolean;
  err: string;
  send: (a: string, f: FormData) => Promise<void>;
  close: () => void;
}) {
  return (
    <div className="overlay">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send("submitHours", new FormData(e.currentTarget));
        }}
      >
        <header>
          <h2>Radni sati</h2>
          <button type="button" className="soft" onClick={close}>
            Zatvori
          </button>
        </header>
        {err && <p role="alert">{err}</p>}
        {d.project ? (
          <>
            <label>
              Gradilište
              <select name="Projekt">
                <option value={d.project}>{d.label}</option>
              </select>
            </label>
            <label>
              Datum
              <input
                required
                type="date"
                name="Datum"
                defaultValue={d.today}
                max={d.today}
              />
            </label>
            <label>
              Redovni sati
              <input
                required
                name="Sati"
                type="number"
                min=".01"
                step=".01"
                max="24"
              />
            </label>
            <label>
              Napomena
              <input name="Opis" maxLength={500} />
            </label>
            <button disabled={busy}>Predaj na odobrenje</button>
          </>
        ) : (
          <p>
            Za unos sati administrator treba povezati račun s aktivnim radnikom
            u Postavkama i dodijeliti aktivno gradilište.
          </p>
        )}
        {[d.queue, d.own].map((list, i) => (
          <div key={i}>
            <h3>
              {i ? "Moje prijave" : "Za odobrenje"} ({list.length})
            </h3>
            {list.map((r) => (
              <section key={r.id}>
                <b>
                  {r.name} · {r.hours} h
                </b>
                <p>
                  {r.site} · {r.date} · <StatusBadge status={r.status} />
                </p>
                <p>{r.note}</p>
                {!i &&
                  ["Odobreno", "Odbijeno"].map((v, j) => (
                    <button
                      disabled={busy}
                      className={j ? "soft" : ""}
                      key={v}
                      type="button"
                      onClick={() => {
                        const f = new FormData();
                        f.set("id", String(r.id));
                        f.set("Status", v);
                        send("reviewHours", f);
                      }}
                    >
                      {j ? "Odbij" : "Odobri"}
                    </button>
                  ))}
              </section>
            ))}
          </div>
        ))}
      </form>
    </div>
  );
}
