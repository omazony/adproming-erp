# AD Proming ERP · Administratorsko uputstvo za demo

Koristite samo izmišljene zapise i probne račune. Zaštitite lozinke i priloge. Ne unosite stvarne pasoše, račune ni platne podatke. Nakon rada odjavite se i uklonite lokalne izvoze s dijeljenih uređaja.

## Računi i prava

1. U Postavkama kreirajte zaseban račun. Admin upravlja svim evidencijama. Pregled daje širok uvid u poslovne evidencije. Za ograničen pristup odaberite Standard.
2. Za vlastite sate povežite račun s odgovarajućim aktivnim radnikom i dodijelite gradilište. Prava za druge osobe, unos sati, odobrenja i zadatke dodijelite za konkretan projekt i osobu ili cijeli tim.
3. Za isključivo modularni pristup odaberite **Samo odabrani moduli**. Prava zamjenjuju redovne dodjele. Pregled uključuje izvoz. Upravljanje vrijedi za cijeli modul. Za skladištara izaberite **Samo inventar**, pregledajte sažetak i sačuvajte. Promjena prekida postojeću sesiju. Provjerite pristup ponovnom prijavom.
4. Po prestanku pristupa deaktivirajte račun. Provjerite osnovni dnevnik izmjena u Postavkama. Nazive statusa uređujte u Oznakama.

## Svakodnevni rad

- Na kontrolnoj ploči provjerite godinu, ciljeve, otvorene obaveze i zvonce. Klik na logo vraća na ploču ako je dostupna. Označavanje poruke pročitanom ne odobrava zahtjev.
- Unesite partnera, zatim projekt i zaposlenog. Provjerite raspored na kartonu. Broj na karti označava raspoređene radnike. Za inventar unesite jedinstvenu šifru po komadu i evidentirajte povrat prije nove predaje.
- Crvenim plusom prijavite sate. Odgovorna osoba zasebnom ikonom pregleda prijave drugih osoba. Provjerite datume, projekt i sate prije odluke. Prije odobrenja godišnjeg provjerite fond i raspored po godinama. Nakon odluke provjerite preostale sate.
- Dokumentu dodajte vrstu, radnika, zemlju, datume i privatni PDF, JPG ili PNG do 5 MB. Obnovite datum isteka kad primite novi dokument. Provjerite upozorenja u aplikaciji.
- U Finansijama evidentirajte prihod ili trošak samo jednom. U Fakturama provjerite preostali iznos i starost. Refundaciji priložite jedinstven račun i provjerite mjesec i radnika. Tek odobreni iznos ulazi u ukupnu obavezu u Platama. Unesite kumulativno isplaćeno i datum. Kod greške prvo uskladite isplaćeni iznos, a zatim stornirajte pogrešan zapis. Aplikacija ne izvršava bankovne naloge ni obračun poreza.
- Za CSV provjerite aktivni filter. Za A4 odaberite radnika ili projekt, period i potrebne sekcije, zatim PDF / Štampaj. Provjerite iznose i primatelja prije dijeljenja.

## Odvajanje produkcije i oporavak

Prije stvarnog rada pripremite odvojeni hostname, bazu, privatno skladište, servisni račun, HTTPS i nove tajne. Izostavite demo seed, probne račune i sesije. Potvrdite prava i plan povratka na staru verziju. Ne pokrećite demo inicijalizaciju na produkcijskim podacima.

1. Dogovorite rok čuvanja, prihvatljiv gubitak podataka i vrijeme oporavka. Čuvajte šifrovane kopije van web korijena i na zasebnoj lokaciji. Provjeravajte uspjeh svakog posla.
2. Za PostgreSQL koristite pg_dump -Fc i pg_restore --exit-on-error u novu praznu bazu. Za lokalni MariaDB koristite mariadb-dump --single-transaction --hex-blob bez opcije --databases, a zatim klijent mariadb s eksplicitnim imenom nove baze. Koristite sigurnu konfiguraciju klijenta. Prilozi su u bazi. Za vanjsko skladište zasebno kopirajte i datoteke.
3. Izolirajte odredište. Uporedite tabele, redove, iznose, veze i bajtove priloga. Poništite obnovljene sesije prije pristupa. Provjerite prijavu, ovlaštenja i čitanje dokumenata. Zapišite rezultat. Prebacivanje stvarnog prometa zahtijeva zasebno odobrenje.
4. Na Hostingeru posebno potvrdite dostupnost, učestalost i sadržaj kopija te postupak obnove u odvojeno okruženje. Lokalna proba ne potvrđuje oporavak hostinga.
