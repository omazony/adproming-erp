export type Row = {
  id: number;
  kind: string;
  d: Record<string, string>;
  revision: number;
  ext?: string;
};
export const modules: Record<string, string> = {
  Zaposleni:
    "Ime i prezime*;Pozicija*;E-mail:email;Telefon;Projekt:@Projekti;Zaposlen od*:date;Status:Aktivan|Neaktivan;Napomena;Osnovna mjesečna plata EUR:number;Satnica EUR:number",
  Projekti:
    "Naziv*;Naručilac*:@Partneri;Mjesto*;Država*;Širina;Dužina;Voditelj;Odgovorni:@Zaposleni;Početak*:date;Završetak:date;Vrijednost EUR*:number;Plan EUR*:number;Status:Aktivan|U pripremi|Završen|Obustavljen;Opis",
  Partneri:
    "Naziv*;Tip:Naručilac|Dobavljač|Kooperant|Ostalo;Kontakt;Država;E-mail:email;Telefon;Status:Aktivan|Neaktivan;Napomena",
  "Radni sati":
    "Datum*:date;Radnik*:@Zaposleni;Projekt*:@Projekti;Sati*:number;Vrsta:Redovni|Prekovremeni|Noćni|Vikend;Status:Na čekanju|Odobreno|Odbijeno;Opis",
  Plate:
    "Mjesec*:month;Radnik*:@Zaposleni;Dogovoreno EUR*:number;Isplaćeno EUR*:number;Datum isplate:date;Status:Aktivno|Stornirano;Napomena",
  Refundacije:
    "Mjesec*:month;Radnik*:@Zaposleni;Datum*:date;Projekt:@Projekti;Iznos EUR*:number;Opis*;Status:Na čekanju|Odobreno|Odbijeno|Stornirano",
  Finansije:
    "Datum*:date;Projekt*:@Projekti;Tip:Prihod|Trošak;Iznos EUR*:number;Status:Plaćeno|Na čekanju|Dospjelo;Faktura;Partner:@Partneri;Dospijeće:date;Plaćeno EUR:number;Opis",
  Dokumenti:
    "Naziv*;Tip:Ugovor|Radna viza|Radna dozvola|Certifikat|A1|ZKO3|Boravišna dozvola|Enotna dozvola (Slovenija)|Viza|Aneks|Pasoš|Lična karta|Identifikacijski dokument|Potvrda o upućivanju|Stručna potvrda|Sigurnosna potvrda|Ostalo;Radnik:@Zaposleni;Projekt:@Projekti;Broj dokumenta;Država izdavanja;Firma;Izdano*:date;Ističe:date;Status:Važeći|U pripremi|Istekao;Opis",
  Odsustva:
    "Od*:date;Do*:date;Radnik*:@Zaposleni;Vrsta:Godišnji|Bolovanje|Slobodni dan|Putovanje;Status:Na čekanju|Odobreno|Odbijeno|Poništeno",
  Zapošljavanje:
    "Ime i prezime*;Kontakt*;Pozicija*;Izvor;Datum*:date;Status:Prijava|Razgovor|Ponuda|Primljen|Odbijen;Napomena",
  Zadaci:
    "Zadatak*;Radnik*:@Zaposleni;Projekt*:@Projekti;Rok*:date;Prioritet:Normalan|Visok|Nizak;Status:Otvoreno|U toku|Završeno;Opis",
  Inventar:
    "Predmet*;Oznaka*;Nabavna cijena EUR:number;Datum nabavke:date;Grupa:Vozila|Radna oprema|Alat;Status:U upotrebi|Slobodno|Van upotrebe|Na servisu|Otpisano;Stanje;Radnik:@Zaposleni;Projekt:@Projekti;Predaja:date;Povrat:date;Lokacija;Kategorija;Serijski broj;Količina:number;Kalibracija:date;Marka;Model;Godina:number;Registracija;VIN;Tip;Pogon;Gorivo;Kilometraža:number;Datum očitanja:date;Registrovano:date;Istek registracije:date;Osiguranje;Istek osiguranja:date;Interval km:number;Posljednji servis:date;Sljedeći servis:date;Opis servisa;Servis EUR:number;Faktura servisa;Napomena",
  Postavke:
    "Korisnik*;Radnik:@Zaposleni;Uloga:Standard|Pregled|Admin;Status:Aktivan|Neaktivan;Lozinka:password",
  Oznake: "Modul*;Izvorni status*;Prikaz*",
};
export function fields(k: string) {
  return (modules[k] || "").split(";").map((x) => {
    const [name, type = "text"] = x.split(":");
    return {
      name: name.replace("*", ""),
      type,
      required: name.includes("*") || type.includes("|"),
    };
  });
}
export const links: Record<string, string> = {
  Radnik: "Zaposleni",
  Odgovorni: "Zaposleni",
  Partner: "Partneri",
  Projekt: "Projekti",
  Naručilac: "Partneri",
};
export const visible = (role: string) =>
  Object.keys(modules).filter(
    (k) =>
      role === "Admin" ||
      (role === "Pregled"
        ? !["Postavke", "Oznake", "Plate", "Refundacije"].includes(k)
        : ["Projekti", "Zadaci"].includes(k)),
  );

export function statusKeys(mod: string) {
  return Object.hasOwn(modules, mod)
    ? fields(mod)
        .find((f) => f.name === "Status")
        ?.type.split("|") || []
    : [];
}

export const assignable = [
  "Kontrolna ploča",
  "Izvještaji",
  ...Object.keys(modules).filter(
    (k) => !["Postavke", "Oznake", "Plate", "Refundacije"].includes(k),
  ),
];
