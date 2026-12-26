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
