import { useState } from "react";
import { LockKeyhole, ShieldCheck } from "lucide-react";
import { assignable } from "./schema";
export type Profile = {
  uid: number;
  d: { version: string; rights: Record<string, string> };
};
export function ModulePanel({
  uid,
  profile,
  busy,
  send,
}: {
  uid: number;
  profile?: Profile;
  busy: boolean;
  send: (a: string, f: FormData) => Promise<void>;
}) {
  const [enabled, toggle] = useState(!!profile),
    [rights, set] = useState<Record<string, string>>(profile?.d.rights || {});
  const selected = assignable.filter((n) => rights[n]);
  return (
    <section className="modulePanel">
      <h3>
        <ShieldCheck size={20} /> Pristup po modulima
      </h3>
      <label>
        Način pristupa
        <select
          value={enabled ? "modules" : "standard"}
          onChange={(e) => toggle(e.target.value === "modules")}
        >
          <option value="standard">
            Standard · vlastiti raspored i dodijeljena prava
          </option>
          <option value="modules">Samo odabrani moduli</option>
        </select>
      </label>
      <div className="moduleActions">
        <button
          className="soft"
          onClick={() => {
            toggle(true);
            set({ Inventar: "manage" });
          }}
        >
          Samo inventar · puna prava
        </button>
        {enabled && (
          <button className="soft" onClick={() => set({})}>
            Ukloni sve odabire
          </button>
        )}
      </div>
      {enabled && (
        <>
          <p>
            Ova lista zamjenjuje prava iz rasporeda i projektnih dodjela.
            Upravljanje uključuje pregled, izvoz, unos, izmjenu i dozvoljeno
            brisanje u cijelom modulu.
          </p>
          <div className="moduleGrid">
            {assignable.map((name) => (
              <label key={name} className={rights[name] ? "granted" : ""}>
                {name}
                <select
                  value={rights[name] || ""}
                  onChange={(e) => set({ ...rights, [name]: e.target.value })}
                >
                  <option value="">Bez pristupa</option>
                  <option value="read">Pregled</option>
                  {!["Kontrolna ploča", "Izvještaji"].includes(name) && (
                    <option value="manage">Upravljanje</option>
                  )}
                </select>
              </label>
            ))}
          </div>
          <p>
            <LockKeyhole size={15} /> Postavke, oznake, plate i refundacije
            ostaju zaključane. Povezani zapisi dostupni su samo po nazivu za
            odabir. Ploča i izvještaji koriste podatke iz dozvoljenih modula.
          </p>
          <b>
            {selected.length
              ? selected
                  .map(
                    (n) =>
                      n +
                      " · " +
                      (rights[n] === "manage" ? "upravljanje" : "pregled"),
                  )
                  .join(" / ")
              : "Nijedan modul nije dostupan."}
          </b>
        </>
      )}
      {(enabled || profile) && (
        <button
          className="saveModules"
          disabled={busy}
          onClick={async () => {
            if (
              !confirm(
                "Sačuvati prava za ovaj račun? Korisnik će se morati ponovo prijaviti.",
              )
            )
              return;
            const f = new FormData();
            f.set("uid", String(uid));
            f.set("version", profile?.d.version || "");
            f.set("mode", enabled ? "modules" : "standard");
            for (const name of selected) f.set("right:" + name, rights[name]);
            await send("modules", f);
          }}
        >
          Sačuvaj pristup
        </button>
      )}
      {profile && (
        <p role="status">
          Sačuvano ·{" "}
          {Object.keys(profile.d.rights).join(", ") || "Bez pristupa"}
        </p>
      )}
    </section>
  );
}
