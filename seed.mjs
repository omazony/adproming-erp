import { fields } from "./app/schema.ts";
export async function seed(db) {
  const date = (n) =>
    new Date(Date.now() + 86400000 * n).toISOString().slice(0, 10);
  async function add(k, ...values) {
    const d = Object.fromEntries(
      fields(k).map(({ name }, i) => [name, String(values[i] ?? "")]),
    );
    return (
      await db.query(
        "insert into records(kind,d,employee,project,partner,seeded) values($1,$2,$3,$4,$5,true) returning id",
        [k, d, d.Radnik || null, d.Projekt || null, d.Naručilac || null],
      )
    ).rows[0].id;
  }
  const names = [
    "Ema Jelavić",
    "Alen Mostić",
    "Lejla Borik",
    "Amir Krilović",
    "Dino Jasik",
    "Una Rovčić",
  ];
  for (let i = 0; i < 3; i++) {
    const country = ["Austrija", "Njemačka", "Slovenija"][i],
      city = ["Graz", "Ulm", "Celje"][i];
    const partner = await add(
      "Partneri",
      ["Nordbrik Bau", "Kranwerk Süd", "Drava Konstrukcije"][i],
      "Naručilac",
      "Kontakt " + (i + 1),
      country,
      "info" + i + "@example.invalid",
      "000 104 20" + i,
      "Aktivan",
    );
    const project = await add(
      "Projekti",
      ["Logistički centar West", "Hala Dunav • Blok B", "Most Savinja"][i],
      partner,
      city,
      country,
      names[i],
      date(-80 + i * 30),
      date(45 + i * 26),
      154000 + i * 32000,
      97000 + i * 21000,
      "Aktivan",
      "Montaža čelične konstrukcije",
    );
    for (const j of [i, i + 3]) {
      const worker = await add(
        "Zaposleni",
        names[j],
        j < 3 ? "Poslovođa" : "Monter",
        "tim" + j + "@example.invalid",
        "000 200 11" + j,
        project,
        date(-385 - j * 48),
        "Aktivan",
      );
      for (let n = 0; n < 5; n++)
        await add(
          "Radni sati",
          date(-n),
          worker,
          project,
          n === 0 ? 2 : 7.5,
          n ? "Redovni" : "Prekovremeni",
          n ? "Odobreno" : "Na čekanju",
          "Montaža nosača",
        );
      await add(
        "Dokumenti",
        j < 3 ? "Potvrda A1" : "Rad na visini",
        j < 3 ? "A1" : "Certifikat",
        worker,
        "",
        date(-330),
        date(j * 15 + 4),
        "Važeći",
      );
      await add(
        "Odsustva",
        date(j * 5 + 1),
        date(j * 5 + 3),
        worker,
        j < 3 ? "Putovanje" : "Godišnji",
        j < 3 ? "Odobreno" : "Na čekanju",
      );
      await add(
        "Inventar",
        j < 3 ? "Kombi L2H2" : "Aku bušilica",
        "AD-20" + j,
        worker,
        date(-35),
        j === 4 ? date(-2) : "",
      );
      await add(
        "Zadaci",
        [
          "Pregled skele",
          "Preuzeti profile",
          "Plan dizanja",
          "Kontrola spojeva",
          "Popis opreme",
          "Završiti ogradu",
        ][j],
        worker,
        project,
        date(j * 2 + 1),
        j < 2 ? "Visok" : "Normalan",
        ["Otvoreno", "U toku", "Završeno"][i],
      );
    }
    for (let j = 0; j < 3; j++)
      await add(
        "Finansije",
        date(-j * 8 - i),
        project,
        j ? "Trošak" : "Prihod",
        [42100, 13000.45, 2400][j] + i * 130,
        ["Plaćeno", "Na čekanju", "Dospjelo"][j],
        "D-" + i + j,
        ["Prva situacija", "Čelični profili", "Najam dizalice"][j],
      );
    await add(
      "Zapošljavanje",
      ["Mia Javorić", "Nedim Lukić", "Sanel Vrbak"][i],
      "kandidat" + i + "@example.invalid",
      "Zavarivač",
      "Preporuka",
      date(-5 - i),
      ["Razgovor", "Prijava", "Ponuda"][i],
    );
  }
  await add("Oznake", "Zadaci", "Otvoreno", "Za početak");
}
