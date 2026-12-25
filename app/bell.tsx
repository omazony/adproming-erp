import { Bell } from "lucide-react";
import { useState } from "react";
export type Notice = {
  id: number;
  kind: string;
  key: string;
  date: string;
  title: string;
  seen: boolean;
};
export function Notifications({
  items,
  mark,
  visit,
}: {
  items: Notice[];
  mark: (key: string, seen: boolean) => Promise<void>;
  visit: (n: Notice) => void;
}) {
  const [open, set] = useState(false);
  const count = items.filter((n) => !n.seen).length;
  return (
    <>
      <button
        className="bell"
        aria-label={"Obavijesti · " + count}
        aria-expanded={open}
        onClick={() => set(!open)}
      >
        <Bell size={23} />
        {count > 0 && <b>{count}</b>}
      </button>
      {open && (
        <div className="overlay alerts">
          <form onSubmit={(e) => e.preventDefault()}>
            <header>
              <h2>Obavijesti · {count}</h2>
              <button className="soft" onClick={() => set(false)}>
                Zatvori
              </button>
            </header>
            <button disabled={!count} onClick={() => mark("*", true)}>
              Sve pročitano
            </button>
            {!items.length && <p>Nema novih obaveza.</p>}
            {items.map((n) => (
              <section key={n.key} className={n.seen ? "seen" : "fresh"}>
                <button
                  className="line"
                  onClick={async () => {
                    if (!n.seen) await mark(n.key, true);
                    set(false);
                    visit(n);
                  }}
                >
                  <b>{n.title.split(" · ")[0]}</b>
                  <span>
                    {n.title.split(" · ").slice(1).join(" · ") || n.kind}
                  </span>
                  <time>{n.date}</time>
                </button>
                <button className="soft" onClick={() => mark(n.key, !n.seen)}>
                  {n.seen ? "Označi nepročitano" : "Označi pročitano"}
                </button>
              </section>
            ))}
          </form>
        </div>
      )}
    </>
  );
}
