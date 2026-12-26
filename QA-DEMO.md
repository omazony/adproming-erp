# Provjera dema a755677

Prolaz se odnosi na navedene provjere sa sintetičkim podacima. CRUD uključuje unos, čitanje, izmjenu i potvrđeno brisanje probnog zapisa.

| Modul | Rezultat | Provjereno |
|---|---|---|
| Kontrolna ploča | Prolaz | KPI u EUR, sati i zvonce |
| Zaposleni | Prolaz | CRUD, karton, period, zaduženja i A4 |
| Projekti | Prolaz | CRUD, partner, mapa i zumiranje, A4 |
| Radni sati | Prolaz | CRUD, radnik i projekt, prijava, odobrenje, zabrana samoodobravanja |
| Partneri | Prolaz | CRUD, ponovna prijava, zaštita povezanih zapisa |
| Finansije | Prolaz | CRUD, projektni zbirovi i razlika u EUR, 30/31 dan |
| Dokumenti | Prolaz | CRUD, filteri, rokovi, privatni PDF/JPG/PNG i pogrešna ekstenzija |
| Odsustva | Prolaz | CRUD, godišnji fond, dvije godine, poništenje, konkurentni zahtjevi |
| Zapošljavanje | Prolaz | CRUD kandidata i statusi |
| Zadaci | Prolaz | CRUD, dodjela, vrijeme i rokovi |
| Izvještaji | Prolaz | CSV prema satima i iznosima iz evidencije, četiri vrste A4 na 320 i 1440 px |
| Postavke | Prolaz | Oznake, osnovni dnevnik, uloge, opoziv sesije i deaktivacija |
| Inventar | Prolaz | CRUD, istovremeni unos, fotografija, povrat i ponovna dodjela |

Na lokalnim PostgreSQL i MariaDB bazama prošao je check.mjs za deset modula s CRUD-om, audit, priloge, pristup, trajnost i CSV. MariaDB test koristio je lokalnu kopiju testa s portom 3479 umjesto 3478.

Na PostgreSQL-u je coverage.mjs otvorio 16, 12 i 3 prikaza prema ulozi na 320, 360, 390, 430, 768 i 1440 px u Edgeu. Provjereni su naslovi, širina stranice i visina prikazanih kontrola. Na 390 px provjereni su pretraga i CSV prije i poslije filtera bez rezultata na 15 lista.

Uključeni su prethodni testovi iste verzije za modularne uloge, prijavu sati i zvonce. Testove s izmjenama pokretati samo na izoliranom demu. Dnevnik zadržava trag testova.

Javna provjera u ovom krugu obuhvatila je samo HTTPS početnu stranicu i API, oba HTTP 200. Nisu ponovo provjereni cijeli tokovi isplata i refundacija. Prije primopredaje ostaju provjere fizičkih uređaja, Safarija, štampača, opterećenja i oporavka na zasebnoj bazi. Ovo nije potvrda produkcijske spremnosti.

## Dopunska provjera izoliranih kopija

Na verziji b70e4a4 na Windowsu korišteni su lokalni portovi 3484 i 3485, PostgreSQL kopija obnovljena pomoću pg_restore te zasebna MariaDB instanca. MariaDB dump sa --single-transaction i --hex-blob obnovljen je u praznu bazu na drugom portu. Prije brisanja sesija iz kopije potvrđeni su identični skupovi SHA-256 sažetaka svih redova po tabeli, uključujući binarna polja. Prošlo je 13 tabela, 716 redova i 31 prilog. Hostinger backup nije testiran.

Na obje kopije prošli su obavezni račun, privatno čitanje, istovremeni duplikat, zabrana ponovnog korištenja u drugom mjesecu, odbijanje i odobrenje, zabrana duple plate, prekoračenje za cent, zastarjela revizija, storno i ograničenja za Standard i Pregled. Dogovoreno 1.000,00 € uz odobrenih 21,35 € dalo je ukupno 1.021,35 €. Poslije 500,00 € ostalo je 521,35 €, nakon pune isplate 0,00 €. Iznos je provjeren i u Edgeu na 390 px. Broj finansijskih stavki ostao je isti.

### Ograničeno lokalno mjerenje

Dodano je 1.800 sintetičkih evidencija sati za šest radnika u svaku kopiju. Poslije zagrijavanja mjeren je POST load kroz Playwright, s čitanjem JSON-a, po deset zahtjeva po administratorskoj sesiji. Svaka sesija šalje sljedeći upit po završetku prethodnog. Bez grešaka u 100 mjerenja.

| Baza i broj zapisa | Sesije | Zahtjevi | p50 ms | p95 ms | Maks. ms | Zahtjeva/s |
|---|---:|---:|---:|---:|---:|---:|
| PostgreSQL 1.909 | 1 | 10 | 108 | 117 | 117 | 9,8 |
| PostgreSQL 1.909 | 4 | 40 | 381 | 498 | 514 | 10,4 |
| MariaDB 1.912 | 1 | 10 | 99 | 112 | 112 | 10,4 |
| MariaDB 1.912 | 4 | 40 | 197 | 243 | 266 | 19,8 |

Kratki uzorak uključuje trošak klijenta. Nisu mjereni upisi pod opterećenjem, renderiranje, vanjska mreža, dugotrajna stabilnost ni kapacitet hostinga. Fizički iPhone, Safari i štampač ostaju neprovjereni. Pogledati [administratorsko uputstvo](ADMIN-DEMO.md).
