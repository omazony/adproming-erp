export async function inventoryDemo(db) {
  if ((await db.query("select id from demo_version where id=3")).rows.length)
    return;
  const items = (
    await db.query(
      "select id,d,seeded from records where kind='Inventar' order by id",
    )
  ).rows;
  const date = (n) =>
    new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
  const workers = (
    await db.query(
      "select id,d from records where kind='Zaposleni' and seeded order by id",
    )
  ).rows;
  for (const [i, { id, d, seeded }] of items.entries()) {
    const van = d.Predmet.startsWith("Kombi");
    const defaults = {
      Grupa: van ? "Vozila" : "Alat",
      Status: "U upotrebi",
      Stanje: "Dobro",
      Količina: "1",
    };
    const details = seeded
      ? van
        ? {
            Marka: ["Ford", "Renault", "Volkswagen"][i % 3],
            Model: ["Transit", "Master", "Crafter"][i % 3],
            Godina: String(2020 + (i % 4)),
            Registracija: "DEMO-" + (100 + i),
            VIN: "TEST000000000000" + i,
            Tip: "Kombi",
            Pogon: "Prednji",
            Gorivo: "Dizel",
            Kilometraža: String(56200 + i * 1120),
            "Datum očitanja": date(-4),
            Registrovano: date(-330),
            "Istek registracije": date(35 + i * 15),
            Osiguranje: "DEMO polisa " + i,
            "Istek osiguranja": date(35 + i * 15),
            "Interval km": "15000",
            "Posljednji servis": date(-155),
            "Sljedeći servis": date(9 + i * 7),
            "Opis servisa": "Zamjena ulja i filtera",
            "Servis EUR": "180",
          }
        : {
            Kategorija: "Električni alat",
            "Serijski broj": "TEST-" + id,
            Kalibracija: date(90 + i),
          }
      : {};
    const project =
      workers.find((w) => String(w.id) === d.Radnik)?.d.Projekt || "";
    const data = {
      ...defaults,
      ...details,
      ...d,
      Projekt: seeded ? project : d.Projekt || "",
    };
    await db.query(
      "update records set d=$1,project=$2,revision=revision+1 where id=$3",
      [data, data.Projekt || null, id],
    );
  }
  for (const [i, w] of workers.slice(0, 3).entries()) {
    const d = {
      Predmet: ["Zaštitna kaciga", "Pojas za visinu", "Reflektirajući prsluk"][
        i
      ],
      Oznaka: "DEMO-R" + i,
      Grupa: "Radna oprema",
      Kategorija: "Zaštita",
      Količina: "1",
      Radnik: String(w.id),
      Projekt: w.d.Projekt,
      Predaja: date(-27),
      Povrat: "",
      Stanje: "Novo",
      Status: "U upotrebi",
      "Serijski broj": "DEMO-" + i,
      Lokacija: "Gradilište",
    };
    await db.query(
      "insert into records(kind,d,employee,project,seeded) values('Inventar',$1,$2,$3,true)",
      [d, w.id, w.d.Projekt || null],
    );
  }
  if (items.length || workers.length)
    await db.query("insert into demo_version values(3)");
}
