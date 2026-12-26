# AD Proming ERP · lokalni DEMO

Interna web aplikacija na bosanskom. Samo izmišljeni podaci. Nema objavljenog servisa. Ne unositi stvarne podatke ili ugovore.

## Pokretanje na Windowsu

Koristite Node.js 24, npm i instalirani PostgreSQL 17 u C:\Program Files\PostgreSQL\17\bin. Pokrenite iz korijena projekta pod običnim Windows računom. Na novom checkoutu prvo izvršite `npm.cmd ci --cache .local/npm`. Pokrenite `start-demo.cmd` i otvorite http://127.0.0.1:3478. Koristite tačno ovu adresu zbog provjere porijekla zahtjeva. Nakon promjene koda ugasite aplikaciju sa Ctrl+C i pokrenite `npm.cmd run build` prije ponovnog starta. Razvojno pokretanje nakon setupa je `npm.cmd run dev`. Zaustavljanje izdvojenog PostgreSQL klastera nakon gašenja aplikacije je `node cluster.mjs stop`.

Skripta pokreće izdvojeni klaster na 127.0.0.1 port 55478, kreira adproming_demo, primjenjuje 001.sql i puni praznu bazu. Next.js i TypeScript koriste PostgreSQL putem pg. Aplikacijska uloga adweb ima ograničene dozvole. Administratorski DB ključ koristi samo lokalni alat za postavljanje i održavanje. Polja u app/schema.ts određuju obrasce i serverske provjere. JSONB pohranjuje vrijednosti, a strani ključevi štite veze. Nove migracije dodavati redom nakon 001.sql u setup.mjs i prethodno testirati na obnovljenoj kopiji.

## Računi

Početne nasumične lozinke nalaze se u .local/IME.txt samo na računaru gdje je izvršeno postavljanje. Ograničite pristup direktoriju na vlasnika. Promijenite početnu lozinku kroz Moja lozinka i uklonite njen lokalni zapis nakon sigurnog spremanja. Testovi pretpostavljaju originalne generičke demo račune.

- admin ima uređivanje, odobrenja i upravljanje drugim računima.
- radnik ima pregled kontrolne ploče, projekata bez iznosa i zadataka. Prikazani su svi zadaci.
- demo ima pregled poslovnih podataka, priloge i izvoz. Namijenjen je isključivo izolovanoj demonstraciji.
- Opcioni .local/profiles.json sadrži JSON mapu korisničkih imena na Admin, Standard ili Pregled. Setup dodaje samo nepostojeće račune. U Postavkama drugi administrator može promijeniti ulogu, resetovati lozinku ili deaktivirati račun. Aktivne sesije tada se poništavaju.

## Funkcije po fazama

| Faza | Modul | Implementirani lokalni obim |
|---|---|---|
|1|Kontrolna ploča|Aktivni projekti i zaposleni, svi sati, prihodi i troškovi bez obzira na plaćanje, razlika, otvorene stavke, rokovi i prečice|
|1|Zaposleni|Kontakt, radni odnos, pozicija i dodjela projektu|
|1|Projekti|Lokacija, voditelj kao tekst, naručilac iz partnera, rokovi, vrijednost i plan troškova|
|1|Partneri|Tip saradnje, kontakti i status|
|1|Inventar|Oznaka, radnik, predaja i povrat po zaduženju|
|2|Radni sati|Vrsta i sati, administrator bira status kroz Uredi, odvojeni ukupni i odobreni sati|
|2|Finansije|Ručne EUR stavke i broj fakture, iznosi sabrani u centima, filtrirani zbirovi|
|2|Dokumenti|Radnik ili firma, istek, jedan privatni PDF/JPG/PNG do 5 MiB u bazi, zamjena i preuzimanje|
|2|Odsustva|Raspon datuma, vrsta i status, sedmodnevni pregled i lista|
|3|Zapošljavanje|Kandidati, izvor, bilješke i selekcija|
|3|Zadaci|Osoba, projekt, rok, prioritet i kolone po statusu. Promjena statusa kroz uređivanje|
|3|Izvještaji|Zbirovi sati za radnike i projekte, finansije i plan za projekte, CSV|
|3|Postavke|Računi, uloge i prava po modulima, pregled posljednjih 60 izmjena, ekran Oznake za promjenu naziva postojećih statusa|

Počnite s partnerom, zatim projektom i zaposlenim. Pretražite tabelu po vrijednosti polja ili imenu povezanog zapisa. CSV izvozi prikazane redove s razdjelnikom tačka-zarez. Prije brisanja potvrdite izbor. Zaštićeni zapis prvo odvežite u povezanim evidencijama. Kopije i privremene lozinke nikad ne dodavati u Git.

## Testiranje i podaci

Na čistom demo skupu pokrenite `npm.cmd test` uz aktivan server i Microsoft Edge. Test koristi zasebne kontekste preglednika, kreira i briše probne redove te ostavlja audit. Provjerava CSV, CRUD, ograničenja uloga i binarni prilog. Početni očekivani zbir je 192 sata (180 odobrenih), 126.690 EUR prihoda i 46.981,35 EUR troškova.

`node setup.mjs seed` puni samo praznu evidenciju i dopunjava prazne priloge generisanih dokumenata. `node setup.mjs clear-demo` u transakciji briše samo označene seed zapise, uključujući njihove izmjene. Ručni zapisi ostaju. Ako su povezani, brisanje se poništava. Ne briše korisnike ni dnevnik. Za potpuno nov skup koristite praznu izdvojenu instalaciju.

## Kopije i obnova

1. Pokrenite `node setup.mjs backup`. Kopija .local/demo-*.dump uključuje evidencije, priloge, račune, sesije i audit. Zaštitite je kao povjerljivu. Čuvajte šifrovanu kopiju van računara.
2. `node restore-check.mjs` obnavlja posljednju kopiju u novu privremenu bazu, ispisuje broj redova po tipu, provjerava čišćenje u transakciji, pa uklanja isključivo tu privremenu bazu. Očekuje popunjen demo.
3. Za trajnu obnovu zaustavite web servis, sačuvajte trenutnu kopiju, pripremite zaseban klaster s ulogama adlocal i adweb i praznu bazu. Koristite pg_restore --exit-on-error -d adproming_demo uz odabranu kopiju i zaštićeni pristup novom klasteru. Poništite obnovljene sesije, provjerite logine, dozvole, broj zapisa, finansijske zbirove i preuzimanje priloga prije zamjene. Stari klaster čuvajte za povrat.

## Hostinger i primopredaja · plan bez objave

- Nakon odobrenja provjeriti paket, regiju i podršku za Node i PostgreSQL. Planirati zaseban VPS ili servis, domenu, izolovanu bazu i privatne tajne. Windows skripta ne radi na Linuxu. Tamo zasebno pripremiti PostgreSQL 17 na lokalnom portu 55478, prilagoditi cluster.mjs putanjama i upravljanju servisom ili izvršiti migraciju i kreiranje uloga odvojeno.
- Graditi iz provjerenog commita. Postaviti privatni ključ za adweb izvan javnog korijena kao .local/webpass. Node servis vezati za loopback, postaviti DEMO_ORIGIN na tačan HTTPS origin bez završne kose crte. Preko obrnutog proxyja sačuvati Host, nametnuti HTTPS, ograničiti veličinu zahtjeva, učestalost prijava i pristup. Koristiti nove lozinke i čisti seed. Nikad ne prenositi lokalni .local na hosting.
- Prije pregleda provjeriti izolaciju, privatnost priloga, sigurnosne zaglavlja i kolačiće, dvije fizičke jedinice, istek sesije i oporavak. Uključiti automatski dnevni backup, nadzor i redovnu probu obnove. Za pregled dati samo zaseban račun Pregled po odobrenju.
- Za produkciju odvojiti instalaciju bez seeda i generičkih računa. Ukloniti demo pretpostavke u kodu, usaglasiti prava i zaštitu podataka, provjeriti skeniranje priloga, ograničenja i performanse većih evidencija, nezavisno testirati sigurnost. Predati administratorski pristup sigurnim kanalom, uputstvo, izvoz, podatke o hostingu i zapisnik obnove. Bez računovodstva, obračuna plata, PDV-a ili vanjskih integracija.

## Oznake i automatizovana kopija

U Oznakama administrator bira Novi zapis, modul i postojeći status te upisuje naziv do 60 znakova. Za već podešen status koristi Uredi. Brisanje vraća izvorni naziv. Interni ključ ostaje isti u obrascima i obračunima. Novi naziv se vidi u listama, filterima i CSV-u nakon učitavanja. Postavke prikazuju dnevnik promjena.

backup.cron.example je neaktivni primjer za Linux. Nakon odobrenja hostinga prilagodite putanje i sat servera. Kreirajte zasebnog sistemskog korisnika adbackup s privatnim direktorijem za kopije (0700), istoimeni PostgreSQL račun s pristupom samo za čitanje svih tabela i sekvenci demo baze, te njegov privatni PGPASSFILE (0600). Provjerite da pg_dump i pg_restore odgovaraju verziji PostgreSQL servera. Probno izvršite backup-hosted.mjs pod tim korisnikom s varijablama iz primjera i provjerite obnovu u zasebnoj bazi. Tek potom instalirajte primjer kao /etc/cron.d/adproming-demo (root, 0644, LF). Plan je dnevno u 02:15 po satu servera. Nadzirati neuspješne poslove i slobodan prostor, dogovoriti rok čuvanja i šifrovanu vanjsku kopiju. Skripta provjerava sadržaj arhive prije završnog preimenovanja. Ne uklanja stare kopije.

## Izdvojeni MySQL demo

AD_HOSTED=mysql-demo uključuje zasebnu MySQL/MariaDB bazu na 127.0.0.1. Postavite DEMO_ORIGIN na tačan HTTPS origin, MYSQL_DATABASE, MYSQL_USER, MYSQL_PASSWORD i tri različite nasumične tajne DEMO_ADMIN, DEMO_STANDARD i DEMO_VIEW od najmanje 20 znakova. Koristite isključivo praznu namjensku bazu i Node 24. GET /api pokreće jednokratnu inicijalizaciju i vraća dostupnost. Početne tajne se koriste samo pri inicijalizaciji. Lozinke se zatim mijenjaju u aplikaciji. Podaci i prilozi ostaju u MySQL preko ponovnih objava. Za kopije ove baze koristite zasebne MySQL kopije providera i provjerite obnovu prije korištenja. PostgreSQL skripte služe samo PostgreSQL instalaciji. Lokalni start bez AD_HOSTED ostaje na 3478.

## Kartoni, izvještaji i inventar

Otvorite ime radnika za dodijeljeno gradilište, ranija gradilišta po evidentiranim satima ili izmjenama, sate po periodu, dokumente i imovinu. Plata i satnica su ručni informativni iznosi dostupni administratoru. Odabir PDF / Štampaj omogućava A4 prikaz liste ili pojedinačnog radnika i projekta. U dijalogu preglednika izaberite čuvanje PDF-a. Dodatne osjetljive sekcije su isključene po zadanim postavkama.

U Inventaru svaka stavka predstavlja jedan fizički predmet. Unesite zasebnu šifru za svaki komad. Za promjenu zaduženog radnika prvo spremite datum povrata. Zatim ponovo otvorite Uredi stavku, promijenite radnika i datum predaje te ispraznite datum povrata. Nabavne i servisne iznose vidi administrator. Broj fakture servisa povezuje stavku s već unesenim troškom na istom projektu. Evidentiranje cijene ne kreira novi rashod.

Na izolovanom demo skupu pokrenite node coverage.mjs, node photo.mjs i node reports-test.mjs uz standardni lokalni server. Testovi koriste privremene zapise. Fotografije su ograničene na JPEG, PNG ili WebP do 2 MB i 16 megapiksela, server ih pretvara u privatne WebP slike. Izvršite node setup.mjs seed prije nadogradnje lokalne baze. Hosted MySQL inicijalizacija primjenjuje verzionirane dopune pri prvom pristupu.

## Dokumenti i godišnji odmor

U Dokumentima izaberite kategoriju pa filtrirajte po radniku, izričito dodijeljenom projektu dokumenta, državi izdavanja, važenju ili rasponu isteka. Važenje se računa iz datuma u pregledniku, odvojeno od ručnog statusa. Kategorije su samo organizacijske. Klik na ime otvara karton. Test na lokalnom demo skupu je node documents-test.mjs.

Uredi karton omogućava administratoru da odredi fond u satima za svaku godinu. Primjer od 160 sati je izmišljen podatak. U Odsustvima izaberite Godišnji, upišite period do 366 dana po zahtjevu i sate za svaki dan koji se koristi. Prazno je nula. Nema automatskog odbitka vikenda ili praznika. U zahtjevu koji prelazi u sljedeću godinu sati pripadaju godini upisanog dana. Zahtjev na čekanju se prikazuje zasebno. Samo Odobreno smanjuje fond. Odbijeno i Poništeno oslobađaju ga. Konfliktne dane prvo razriješite uređivanjem prethodnog zahtjeva. Test odobrenja, perioda i konkurentnih promjena je node annual-test.mjs.

## Obavijesti

Administrator može u Postavkama preko Uredi povezati račun s jednim radnikom. Standardnom računu prikazuju se obavijesti samo za njegove otvorene zadatke nakon izričitog povezivanja. Administrator vidi otvorene zadatke i zahtjeve za odobrenje. Korisnici s pristupom dokumentima i inventaru vide prošle rokove i rokove u narednih 90 dana. Zvonce prati aktivne stavke, a izmjena zapisa stvara novu verziju obavijesti. Stanje čitanja je odvojeno za svaki račun. Otvoreni ekran osvježava se jednom u minuti kad nema uređivanja. Test node bell-test.mjs pokrećite samo na izdvojenom lokalnom testnom skupu. Privremeno povezuje račun radnik, zatim uklanja vezu.

## Demo v8

- Pokrenite `node setup.mjs seed` za lokalni PostgreSQL nakon sigurnosne kopije. Hosted MySQL izvršava idempotentne migracije pri pokretanju. Provjere uključuju `node flows.test.mjs`, `node check.mjs` i `node coverage.mjs`. Testove koji mijenjaju podatke pokrećite samo nad izdvojenom testnom bazom.
- Finansije → Fakture prikazuje već unesene stavke s brojem fakture. Za djelimično plaćanje unesite plaćeni dio uz status Na čekanju ili Dospjelo. Za potpuno plaćanje izaberite Plaćeno i unesite puni iznos. Obavijest nastaje 31. dan od izdavanja ako postoji dug. Odgovorni radnik s povezanim računom i administrator vide obavezu. Standard vidi samo podsjetnik za projekt.
- Plate i Refundacije dostupne su administratoru. Za radnika i mjesec unesite jednu isplatu s kumulativno isplaćenim iznosom i datumom zadnje isplate. Za refundaciju priložite privatni račun do 5 MB. Samo odobrene stavke u istom mjesecu ulaze u obavezu uz platu. Isti sadržaj datoteke može se evidentirati jednom. Za poništenje prvo korigujte isplaćeni iznos. Storno zadržava historiju u bazi. Nema automatskog knjiženja, obračuna poreza niti prenosa novca.
- U Postavkama povežite standardni račun s radnikom. Dodijelite mu aktivni projekt na kartonu. U projektu izaberite odgovornog radnika s povezanim računom. Crveni + služi unosu sati. Standardni korisnik unosi svoje sate na dodijeljenom gradilištu, odgovorni može unositi i za svoj tim, a administrator za sve aktivne radnike i aktivne projekte. Za dodatni unos u Postavkama izaberite Unos sati za radnike. Plava ikona otvara zahtjeve samo ovlaštenim osobama. Nije moguće odlučiti o vlastitim satima ili prijavi koju ste predali. Za svaki datum, projekt i vrstu dozvoljena je jedna neodbijena prijava do ukupno 24 sata dnevno. Pregled je uloga za pregled demo podataka i nema pristup isplatama.
- Karta koristi lokalne granice Natural Earth iz world-atlas i unesene koordinate. Brojevi su aktivne dodjele. Dokumenti s datumom isteka ulaze u zvonce od 60. dana prije isteka. Stanje čitanja je zasebno po računu, dokumentu i roku. Obavijesti se osvježavaju pri učitavanju i na aktivnoj stranici, bez e-maila.

## Godišnji pregled i regionalna karta

Na vrhu kontrolne ploče odaberite godinu. Administrator može unijeti tri pozitivna iznosa u EUR, cilj prihoda, budžet troškova i zaseban cilj razlike. Za početnu godinu demo ima ilustrativne ciljeve. Izmjene ulaze u dnevnik. Podaci se računaju po datumu evidentirane finansijske stavke, uključujući neplaćene račune. Mjeseci bez unosa ostaju prazni. Klik na mjesec prikazuje iznose.

U projektu unesite mjesto, izaberite **Pronađi grad na karti** i provjerite državu. Izbor prenosi koordinate centra grada. Za precizno gradilište unesite njegovu geografsku širinu i dužinu. Zumiranje radi preko +/−, točkića i dva prsta. **Sva gradilišta** vraća pregled. Brojevi na oznakama prikazuju aktivne dodjele, bez GPS praćenja.

Podloga koristi lokalne podatke. `public/regional-v1.json` sadrži pojednostavljene geometrije iz [Natural Earth](https://www.naturalearthdata.com/) (javno dobro, 1:10m, glavne ceste, vode i granice u evropskoj regiji) i izdvojen popis gradova [GeoNames cities5000](https://download.geonames.org/export/dump/) prema [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Zadržani su naziv, koordinate, populacija i oznaka države. Izvan Evrope podloga je ograničena na kopno i veće gradove. Karta služi regionalnom pregledu. Nema ulične navigacije ni vanjskih poziva geokoderu.

Provjera u pregledniku na lokalnom demu nakon migracije i pokretanja: `node annualqa.mjs` i `node mapqa.mjs`.

## Postavke → Računi i ovlaštenja

1. Odaberite račun. Koristite **Standard** za ograničen pristup. Preko **Uredi račun i vezu** povežite ga s aktivnim radnikom. Pregled je široka čitalačka uloga koja uključuje finansije i dokumente. Admin upravlja svim podacima.
2. Odaberite projekt i pravo za pregled, promjenu statusa projekta, odobravanje sati ili dodjelu zadataka i promjenu statusa zadataka. Za sate i zadatke odaberite konkretnu osobu ili cijeli tim uključujući buduće aktivne radnike. Ponovite za druga prava. Za ukidanje koristite **Ukini**.
3. Uloga Standard vidi projekte svojih zadataka i rasporeda, projekte koje vodi te izričito dodijeljene projekte. Odgovorni na projektu već odobrava sate drugih osoba za cijeli projekt. To ovlaštenje mijenja se na kartonu projekta. Dodatna prava su u odjeljku **Moja ovlaštenja**. Bez veze s aktivnim radnikom standardni račun nema pristup poslovnim evidencijama.
4. Zaštita na serveru provjerava prava za svaku radnju, uključujući aktivni raspored člana tima. Deaktivacija računa ili promjena povezanog radnika briše dodatna prava. Pri promjeni projekta radnika uklanjaju se specifične dodjele za tu osobu. Administrativne promjene upisuju se u dnevnik.

### Pristup po modulima

U Postavkama odaberite aktivan račun uloge Standard. Opcija **Samo odabrani moduli** zamjenjuje uobičajena prava po osobi i projektu. Stare dodjele se ne primjenjuju dok je ovaj režim uključen. Pregled omogućava čitanje i CSV dostupnih zapisa. Upravljanje vrijedi za cijeli modul i uključuje dozvoljene izmjene. Ploča i izvještaji koriste samo odobrene izvore. Postavke, oznake, plate i refundacije nisu dostupne preko ovog režima.

Za skladištara izaberite **Samo inventar**, provjerite da je upravljanje označeno samo uz Inventar, zatim sačuvajte. Imena radnika i nazivi projekata služe za zaduženja. Nedostupni moduli prikazuju uputu da se korisnik obrati administratoru. Prazan izbor zaključava sve module. Promjena prava prekida postojeće sesije. Za vraćanje na redovna prava odaberite Standard i sačuvajte.

Lokalna provjera na testnoj bazi nakon migracije i pokretanja aplikacije koristi `node module-test.mjs`. Test kreira privremeni Standard račun, provjerava pristup i na kraju ga deaktivira. Administrativni trag ostaje sačuvan.
