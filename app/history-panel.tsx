import { useEffect, useState } from "react";
type Event = {
  id: number;
  uid?: number;
  actor: string;
  at_time: string;
  action: string;
  kind: string;
  legacy?: string;
  diff?: [string, string | null, string | null][];
  record: string;
};
type Result = {
  rows: Event[];
  areas: string[];
  operations: string[];
  more: boolean;
};
export default function History({ latest }: { latest?: number }) {
  const [filters, set] = useState<Record<string, string>>({}),
    [page, go] = useState(0),
    [data, show] = useState<Result>(),
    [error, fail] = useState(false);
  useEffect(() => {
    const c = new AbortController(),
      f = new FormData();
    Object.entries({
      ...filters,
      page: String(page),
      action: "history",
    }).forEach(([k, v]) => f.set(k, v));
    fail(false);
    fetch("/api", { method: "POST", body: f, signal: c.signal })
      .then(async (r) => {
        if (!r.ok) throw Error();
        const d = await r.json();
        if (!c.signal.aborted) show(d);
      })
      .catch(() => {
        if (!c.signal.aborted) {
          show(undefined);
          fail(true);
        }
      });
    return () => c.abort();
  }, [filters, page, latest]);
  return (
    <article className="journal">
      <h3>Dnevnik izmjena</h3>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          set(
            Object.fromEntries(new FormData(e.currentTarget)) as Record<
              string,
              string
            >,
          );
          go(0);
        }}
        onReset={() => {
          go(0);
          set({});
        }}
      >
        <label>
          Modul
          <select name="module">
            <option value="">Svi moduli</option>
            {data?.areas.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <label>
          Radnja
          <select name="operation">
            <option value="">Sve radnje</option>
            {data?.operations.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <label>
          Korisnik
          <input name="actor" placeholder="Korisničko ime" />
        </label>
        <label>
          Od (UTC)
          <input type="date" name="from" />
        </label>
        <label>
          Do (UTC)
          <input type="date" name="to" />
        </label>
        <button>Filtriraj</button>
        <button className="soft" type="reset">
          Poništi
        </button>
      </form>
      {error ? (
        <p role="alert">Dnevnik nije dostupan.</p>
      ) : !data ? (
        <p>Učitavanje…</p>
      ) : (
        <>
          {!data.rows.length && <p>Nema promjena za odabrane filtere.</p>}
          {data.rows.map((r) => (
            <details key={r.id}>
              <summary>
                <strong>
                  {r.legacy || r.action + " · " + r.kind + " #" + r.record}
                </strong>
                <span>
                  {r.actor} {r.uid ? "· #" + r.uid : ""}
                </span>
                <time>
                  {new Date(r.at_time).toLocaleString("bs", {
                    timeZone: "UTC",
                  })}{" "}
                  UTC
                </time>
              </summary>
              {r.diff?.length ? (
                <div>
                  {[["Polje", "Prije", "Poslije"], ...r.diff].map(
                    ([k, a, b], i) => (
                      <div className="diffRow" key={i}>
                        <strong>{k}</strong>
                        <span>{a ?? "—"}</span>
                        <span>{b ?? "—"}</span>
                      </div>
                    ),
                  )}
                </div>
              ) : (
                <p>
                  {r.legacy
                    ? "Raniji zapis bez detalja po poljima."
                    : "Nema vrijednosti za prikaz."}
                </p>
              )}
            </details>
          ))}
          <footer>
            <button
              className="soft"
              disabled={!page}
              onClick={() => go(page - 1)}
            >
              Prethodna
            </button>{" "}
            {page + 1}{" "}
            <button
              className="soft"
              disabled={!data.more}
              onClick={() => go(page + 1)}
            >
              Sljedeća
            </button>
          </footer>
        </>
      )}
    </article>
  );
}
