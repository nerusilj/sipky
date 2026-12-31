# Výkonnostní audit Šipek

22. 12. 2026. Aktuální zdroje **0.1.36 + nevydané opravy F01–F07 / D01–D09 / FNC01–FNC09**, větev `codex/release-0.1.34`, HEAD `4c62ec725214d71f7db2d064f18b49fff2a41f0c`. Původní audit níže zachycuje stav před opravami. Navazující opravy z 22. 12. jsou popsané v této úvodní části; nevznikl nový distribuční build ani nasazení. Skutečné profily a archiv se neotevíraly.

## Opravy V01–V05 — nevydané zdroje, 22. 12. 2026

| Nález | Výsledná změna | Ověření |
|---|---|---|
| V01 | Sdílené české `Intl.Collator`, skupiny názvů v řazeném průchodu, množina živých ID. Žádné párové porovnání všech osob. | Přesná shoda původních popisků včetně diakritiky, velikosti písmen, celých ID a přejmenování; výkonová sonda 1000 identit. |
| V02 | Agregace mají stabilní vstupy a memoizaci; X01 se nepočítá v ostatních hrách ani v Historii. Historie vybírá zápasy bez výpočtu výkonu; předchozí období a porovnání jen pro příslušný pohled. CSV z Historie se dopočítá na vyžádání. | Shoda historie s původní agregací pro všechna okna posledních legů / vyřazení a shoda metrik všech čtyř her nad odlehčenými daty. |
| V03 | Samostatný lehký katalog po 50 záznamech, filtrované statistické projekce podle hry / osob / období, úplný replay až pro detail / export. AbortSignal zastaví další stránky a zahodí opožděné výsledky. | SQLite dotazy s filtry / shodným datem / kurzorem / nezávislými označeními; browserová migrace náhledu 1→2 a rušení čtení. |
| V04 | Tracker sdílí své oddělené snímky neměnných vstupů a metadat, rozpozná také obsahově totožné nové objekty. Store předají již odvozený stav. SQLite porovnává projekce a zapisuje pouze změněné řádky, zachovává atomickou revizi a audit. | Všechny čtyři hry: potvrzení / Zpět / nové hody / neměnnost starých snímků, korekce se stejnou identitou vstupu; SQL triggery ověřují skutečný počet změněných řádků. |
| V05 | Slabá cache prezentace podle neměnného stavu a stabilní obsluha výběru hodu. Časové tiky tak neobcházejí memo panelů ani horních hodů. Stávající úplné porovnání skóre TV zůstalo zachované. | 30 časových snímků se stejnou referencí skóre PC i TV; změny obsahových polí aktualizují prezentaci. Znovu živý App a zdrojový receiver. |

Všech pět konkrétních nálezů je opravených ve zdrojích. **Schválené CSS a `panelLayout` se proti začátku auditu nezměnily.** Úplný replay / serializace a agregace celého vybraného období zůstávají lineární; katalog je úplný lehký přehled pro společné filtry a stránkování Historie, nikoli neomezené úložiště s konstantní dobou čtení. Právě běžící nativní dotaz nelze přerušit přes IPC, po zrušení se však další stránka nespustí a výsledek se nepoužije.

Podrobný způsob načítání, náhledová migrace a invarianty zápisu: [Statistiky hráčů](statistiky-hracu.md). Reprodukce a výsledky oprav: `outputs/qa/performance-fixes-20261222/`; aktuální souhrn kontrol v `PREDANI.md`. Původní měření níže jsou historická a nebyla přepsaná čísly z jiné zátěže.

### Výsledky navazujícího ověření

- **562/562 Node, 33/33 Rust ve Windows, pnpm check, git diff --check.** Nových 12 Node regresí a 2 Rust testy, stávající test stránkování rozšířený o nové pohledy. **25 skutečných App scénářů / 45/45 funkčních kontrol**, **176 vizuálních záznamů / 248/248 kontrol**, čtyři viewporty včetně 800×640 a 586×808. Ověřená i schválená geometrie Shooteru 1 / 2 / 4 / 8 osob. Umělá data, žádný nový instalační balíček.
- **49 časových sond / 64 záznamů.** Seznam 1000 osob nyní **2,18 ms** proti auditním 8082,03 ms. Browser 500 osob **7,2 ms** proti 2962,7 ms. Jde o oddělené běhy; algoritmická změna i přesná shoda popisků jsou ověřené samostatně.
- **Párová sonda stejného procesu**, medián 7 vzorků po zahřátí, 5000 návštěv: store derive + capture X01 **109,67 → 35,80 ms**, Cricket **95,18 → 28,59 ms**, Killer **70,67 → 35,21 ms**; projekce shodné. Zahrnuje přípravu snapshotu, ne následnou serializaci celého zápasu / IPC / SQLite diskový zápis. Pro SQL náklad jsou místo odhadu použité skutečné počty změn: pouhá změna stavu **0** návštěv / hráčů, změna jedné návštěvy **1 delete + 1 insert**, Zpět odstraní konec. Autoritativní zápis matches / případný audit se dál provádí.
- Párové X01 při 5000 zápasech: dvě agregace **170,75 ms**, jedna + levná Historie **112,15 ms**. Běžné přepnutí Přehled / Vývoj / Rekordy navíc stejnou agregaci drží; Historie ji nespouští. Absolutní časy odrážejí aktuální zatížení / zahřátí notebooku.
- **16 živých App fází, 0 chyb.** 1005 záznamů: celý podklad 5 512 577 B, katalog 612 483 B (**−88,9 %**); vybraných 24 her 58 695 B; detail 5496 B. Katalog 226,5 ms, celý podklad 226,1 ms, výběr včetně znovunačtení katalogu 263 ms, detail 3,4 ms. U malých záznamů v IndexedDB tedy nelze tvrdit zrychlení každého čtení; prokázaná je menší paměť / přenos a načítání omezeného počtu plných záznamů. Náhledový výběr stále čte katalog; nativní příkaz filtruje přímo v SQLite. Diskový čas skutečné nativní databáze neměřený.
- Shooter osm osob, vývojový React: **61 commitů / 5,77 s, celkem 513,4 ms** proti dřívějším 1353,2 ms (orientačně −62 %), p95 rAF 16,8 ms, maximum 83,2 ms. **TV 6 fází / 0 chyb / 3 skutečné WAV bez selhání**; p95 16,8–16,9 ms, studený los maximum 249,3 ms, opakovaný los bez otáčení 50,1 ms. Stávající cache stejného skóre TV už existovala; nová V05 šetří hlavně host. Tato čísla nejsou fyzické FPS, poslechové potvrzení ani důkaz odstranění záseku / chrčení Chromecastu 3.
- Náhledová migrace IndexedDB **1→2**: zachovaný celý záznam / označení, vytvořený index, **60/60 zrušení bez výjimky**, dalších 30 v App sondě. **30 cyklů všech čtyř store / 300 časovačů / 0 zbývajících**. Nejde o retenční analýzu heapu ani dlouhý soak.

První zkoušky během úprav zachytily závod při rušení již dokončené IDB transakce a přijetí duplicitního legu po změně SQL; obojí opravené a závěrečné sady zopakované. Funkční pomůcka nyní čeká na skutečně načtené metriky a detaily místo pevného krátkého zpoždění. Reprodukční skripty / logy / kontrola vydaných balíčků jsou v adresáři důkazů. Souhrn s přesnými počty a omezeními: `verification.json` a `PREDANI.md`.

## Původní audit — zhodnocení

Největší potvrzená brzda je **sestavení seznamu osob ve Statistikách**: při stovkách identit blokuje hlavní vlákno na sekundy. Další měřitelné náklady jsou opakované agregace, načítání celého archivu a zpracování celé dlouhé hry při každé změně. Shooter už šetří překreslování samotného kola, ale jeho hráčské panely stále dostávají nové props i při pouhé změně hodin.

Běžné krátké hry osmi hráčů v místním browseru měly po úvodním kroku p95 intervalu rAF kolem **16,8 ms**. To není potvrzení stabilních FPS celé aplikace: měřené okno začíná po přípravném kroku, studené starty mají delší úlohy a záznam není měření kompozitoru / GPU ani fyzického Chromecastu. **Příčina uživatelem hlášeného chrčení a trhání na Chromecastu 3 zůstává nepotvrzená.** Archiv a Statistiky navíc běží na hostu; jejich nálezy samy nevysvětlují chrčení TV v klidu.

## Jak se měřilo

- Node **v24.24.0**, Windows, **Intel Core i5-8350U 1,70 GHz**. Čisté produkční funkce, jedno zahřátí a 3–5 vzorků podle případu; tabulky uvádějí medián. Žádné CPU škrcení / vynucený GC. Výpočty na notebooku se nepřevádějí na odhad výkonu Chromecastu.
- Oddělený browserový origin **127.0.0.1:1463**, skutečný App / store / komponenty / IndexedDB, osm umělých hráčů a 1000 umělých krátkých archivních zápasů. React Profiler, rAF, Long Tasks a orientační `performance.memory`. Zdrojový vývojový React, **nikoli produkční build nebo nové EXE**. Výsledky Profileru zahrnují režii vývoje a nelze je vydávat za produkční CPU budget.
- Skutečný **zdrojový receiver** s náhradou CastReceiverContext, 100ms snímky stejného formátu, los / časomíra s otáčením i bez, opakování stejného losu po zahřátí. Přímé zprávy obcházejí fyzickou Cast síť / relay. TV React není obalený Profilerem; nuly jeho polí `commits` neznamenají nulové překreslování. Měří se jeho rAF / dlouhé úlohy.
- Tři přehrání skutečného `eliska/score/180.wav` třídou `ReceiverAudio` v běžném Web Audio. Události `started/ended` a prodleva startu; bez poslechového záznamu, změny hlasitosti či fyzické TV. Samostatný zvukový průchod má svůj AudioContext vedle kontextu rendereru, nejde o sčítání paměti reálné jediné instance receiveru.
- Třicet start/stop cyklů všech čtyř store s botem, skutečné Node časovače instrumentované kolem založení / zrušení. Zvuk a fyzický terč vypnuté. Nejde o úplný DOM / listener / heap leak test.

Důkazy a reprodukce: `outputs/qa/performance-audit-20261222/{bench.ts,node-results.json,node-bench.log,index.html,browser.tsx,server.mjs,browser-results.json,tv-results.json,first-tv-results.json,lifecycle.ts,lifecycle-results.json,audio-assets.json,identity-results.json,verification.json}`. Složka je ignorovaná Gitem; při přenosu je nutné ji přibalit. Node: `node outputs/qa/performance-audit-20261222/bench.ts`. UI: spustit tamní `server.mjs`, otevřít vypsanou adresu a **Spustit měření**; pro receiver `?mode=tv`. Je to výhradně umělý diagnostický origin; opakovaný App běh do něj přidá další syntetické zápasy, pro srovnání velikostí použít nový prázdný origin / evidovat skutečný počet. Nejde o nástroj nad uživatelským archivem.

## Místní receiver — studený a zahřátý průchod

| Zdrojový receiver, 8 osob | p95 intervalu rAF | Nejdelší interval | Dlouhé úlohy v okně včetně úvodu |
| --- | ---: | ---: | --- |
| První los, bez otáčení | 16,8 ms | 266,2 ms | 243 / 251 ms |
| Časomíra, bez otáčení | 16,8 ms | 17,2 ms | žádná |
| Další los, s otáčením | 16,8 ms | 50,0 ms | 53 ms |
| Časomíra, s otáčením | 16,8 ms | 33,2 ms | žádná |
| Opakovaný los, znovu bez otáčení | 16,8 ms | 49,9 ms | žádná |
| Opakovaná časomíra, bez otáčení | 16,8 ms | 17,0 ms | žádná |

Tentýž los bez otáčení měl po zahřátí menší maximální interval. Pořadí měření ale **neumožňuje tvrdit, že zapnutí otáčení zrychluje receiver**. První start obsahuje montáž / inicializaci a podklady. Neizoluje příčinu do SVG, grafického filtru, dekodéru či kompozitoru. Mezi fázemi bylo 465–468 prvků DOM; snímky tedy pracovaly se skutečně vykresleným receiverem. Ve druhém zvukovém průchodu se všechna tři WAV dokončila, prodlevy startu **70,5 / 0,2 / 0,3 ms**. Předchozí pokus je zachovaný v `first-tv-results.json`.

## V01 — P1: kvadratický seznam osob blokuje Statistiky

**Potvrzeno.** `src/statistics/people.ts:11–16` pro každou osobu filtruje celý seznam a opakovaně volá `localeCompare` s novým objektem voleb. Navíc lineárně prohledává živé profily. Náklady rostou přibližně s druhou mocninou počtu identit, nejen počtu současných hráčů.

| Počet profilů | Node medián | Browser, jeden průchod stejné funkce |
| ---: | ---: | ---: |
| 8 | 0,59 ms | samostatně neměřeno |
| 100 | 69,08 ms | 131,7 ms |
| 500 | 1902,54 ms | 2962,7 ms |
| 1000 | 8082,03 ms | samostatně neměřeno |

Browser u 500 profilů zaznamenal dlouhou úlohu **2964 ms** a interval rAF téměř **2981 ms**. Toto je přímá sonda produkční funkce, nikoli nová celá stránka s 500 profily; její volání ze skutečné stránky je `StatisticsPage.tsx:69`. Identita / štítky musejí být hotové před zobrazením nabídky. U běžných osmi profilů tato konkrétní brzda významná nebyla. Velikost skutečné uživatelovy evidence se nezjišťovala.

**Dopad:** vstup / aktualizace Statistik může při větší historii identit působit jako zamrznutí; včetně případů s různými jmény, nejde jen o duplicity.

**Směr opravy:** jeden opakovaně použitý český `Intl.Collator`, seřazení a průchod skupinami ekvivalentních jmen; množina živých ID. Zachovat význam českého porovnání a rozlišení různých ID, neslučovat osoby podle jména. Ověřit 8 / 100 / 500 / 1000 identit, duplicitní jména, shodné prefixy ID a vstup z profilu. Neřešit to odstraněním podpory historických hráčů.

## V02 — P2: agregace se počítají opakovaně i pro neviditelné pohledy

**Potvrzeno zdrojem a měřením.** `src/pages/StatisticsPage.tsx:82–88` volá hlavní `x01Statistics` a další úplný výpočet kvůli Historii při každém renderu, bez cache. Porovnání / předchozí období přidávají další výpočty. Hlavní X01 výpočet běží i při zvoleném Cricketu / Shooteru / Killeru. Tělo agregace `src/statistics/x01Statistics.ts:68` vytváří legy, návštěvy, rekordy, histogramy, segmenty, vývoj a soupeře, i když se použije pouze `.matches`.

| Krátké X01 zápasy | Jeden výpočet, Node | Dva výpočty jako výchozí stránka |
| ---: | ---: | ---: |
| 100 | 1,25 ms | 2,18 ms |
| 1000 | 7,36 ms | 18,00 ms |
| 5000 | 41,21 ms | 77,50 ms |

Data jsou platné kopie malého kontrolního zápasu. CPU sonda sdílí některé vnitřní reference; není to měření heapu nativního archivu. Browser při přepnutí Přehled po 1000 zápasech zaznamenal jeden React render **44,8 ms**, Historie **18,2 ms**, Rekordy **19,2 ms**. To jsou celkové náklady renderu, **ne izolovaná vina samotné agregace**.

**Směr opravy:** oddělit výběr zápasů pro Historii od výkonových agregací, počítat jen potřebný režim, stabilizovat filtry / memoizovat výsledek pro stejná data. Cache musí invalidovat také nezávislé označení `statisticsReview`, opravy / Zpět a metodiku výpočtu; samotná herní revize nestačí. Zachovat vyloučení zkušebních her ze souhrnů a jejich přítomnost v Historii / úplném exportu.

## V03 — P2: 25 řádků Historie neomezuje načtená data

**Potvrzeno.** `src/statistics/archiveStore.ts:33–47` načítá v cyklu všechny nativní stránky po 50 a drží úplné replay / projekce v paměti. `StatisticsPage.tsx:65` nepožaduje režim ani rozsah. Browserová cesta `archiveStorage.ts:53` používá `getAll()`. Rozhraní následně stránkuje až hotové pole. Při opuštění stránky `active = false` zabrání nastavení state, ale nezastaví probíhající čtení všech dalších stránek.

Nově změřené **1004 zápasy / 5 530 000 B JSON**: browserové `readArchive()` **249,8 ms** včetně IndexedDB / validace / řazení, bez následujícího diagnostického JSON přepočtu velikosti. Dlouhá úloha **294 ms** celého diagnostického kroku zahrnuje i tento pomocný přepočet; není to čisté blokování produkčního čtení. **Nativní IPC / SQLite čas nebyl nově změřený.** Backend má stránku 50 (`src-tauri/src/statistics.rs:222`), frontend ji ale celou dočte. Větší / delší zápasy porostou víc než tento malý kontrolní vzorek.

**Směr opravy:** u Historie skutečná databázová stránka, režim / hráč / období v dotazu; přehledy z menších podkladů / samostatných agregací. Zastavit dočítání při opuštění nebo změně dotazu. Úplný replay načítat na detail / výslovný export. Zachovat konzistentní snapshot a bezpečné čekání na zápisy; nezaměňovat načtení první stránky za úplný export.

## V04 — P2: cena každé změny roste s celým rozehraným zápasem

**Potvrzené škálování, největší případy jsou zátěžová sonda.** `src/statistics/archiveTracker.ts:35–59` řetězí celý game pro fingerprint, kopíruje celý replay, znovu promítne všechny návštěvy a projde všechny šipky kvůli metadatům. `archiveStore.ts:19` jej pro nativní zápis ještě serializuje. `src-tauri/src/statistics.rs:175–197` maže odvozené projekce a znovu vkládá návštěvy / šipky, i při přidání jedné šipky.

| 5000 předchozích návštěv, 8 osob, platná pokračující hra bez zásahů | Samotný `capture` v Node | Velikost posledního záznamu |
| --- | ---: | ---: |
| X01 dokola | 41,22 ms | 4,77 MB |
| Cricket dokola | 37,45 ms | 6,23 MB |
| Killer dokola | 33,41 ms | 6,42 MB |

Sonda mění jednu / dvě aktuální šipky. Sink jen převezme objekt, **nezahrnuje nativní serializaci / IPC / SQLite / disk**; je to CPU cena frontendové přípravy. 5000 návštěv je velmi dlouhá hra, nikoli běžný krátký zápas. U Shooteru s nejvýše 25 koly / 8 osobami měla sonda 199 návštěv v nové variantě `derive` **1,30 ms**, `capture` **2,37 ms**; kvadratické opakování výpočtu losů zde nepředstavovalo stejnou prioritu jako V01.

**Směr opravy:** nejprve odstranit duplicitní odvozování / kopie; běžné přidání zpracovat od poslední změněné návštěvy, opravy / Zpět bezpečně přepočítat od změněné části. V SQLite udržovat potřebný rozdíl projekcí v transakci. Ponechat autoritativní replay, idempotenci revizí, kontrolu kolizí a audit oprav. Nezrychlovat za cenu ztráty trvanlivosti zápisu. Ověřit i odpojení / chybu disku a návrat přes hranici legu.

**Důležité rozlišení:** běžné 100ms tiky hodin Shooteru volají `notify`, ne `capture` (`shooterStore.ts:143–162`). Z tohoto nálezu neplyne, že se při každém snímku kola znovu ukládá celá databáze.

## V05 — P2: hodiny Shooteru obcházejí memo hráčských panelů

`src/pages/ShooterPage.tsx:108` vytváří nový `shooterScore(state)` při každém tiknutí, přestože herní `state` zůstává stejný. `ShooterPlayers` je memo (`src/components/ShooterScoreboard.tsx:34`), ale jeho objekt `score` má pokaždé jinou identitu. Totéž platí pro další sdílené části, kterým se předává celý objekt. Zdrojový receiver navíc nastavuje nový snímek po každé přijaté změně hodin (`src/cast/receiver.tsx:218–224`).

Ve skutečném PC App průchodu osmi hráčů: **61 React commitů / 5,83 s**, kumulativní renderová doba **1353,2 ms**, nejdelší **75,6 ms**. Jsou to data vývojového React Profileru pro celý App a počáteční připojení obrazovky, **nikoli systémové vytížení CPU či naměřené rendery TV**. Nejde ani o důkaz, že každá doba připadá pouze kartám.

Deterministická sonda se stejným `ShooterState` a 30 změnami pouze hodin potvrdila **30 nových referencí skóre**, zatímco `sameShooterWheelFrame` všech 30 párů správně vyhodnotil jako ekvivalentní. Dosavadní ochrana samotného kola je tedy užitečná a má zůstat; nechrání ale celý zbytek obrazovky.

**Směr opravy:** stabilizovat prezentaci podle skutečné herní změny, oddělit odběr hodin od statických hráčských panelů. U TV porovnávat správný obsah snímku, ne slepě ignorovat příchozí objekty. Regrese musí zachytit body / zásahy / jména / avatary / hody / pravidla / opravy / Zpět i přesuny hráče. Zachovat schválené panely **270–360 px / max. 480 px**, geometrii 1 / 2 / 4 / 8 osob, typografii i schválený los; nejde o redesign.

## Zvuk, paměť a životní cyklus

- `ReceiverAudio` vytváří kontext / cvakání jednou, soubory drží do **48** položek, `seen` do **256**, současná skládání do **4**; stop ruší přehrávání a čistí skládání (`src/cast/receiverAudio.ts:19–50,85–86`). Nejde o neomezeně rostoucí souborovou cache. Odhad Float32 PCM 48 největších zdrojových WAV při 48 kHz je **19,91 MB**; **není to změřená paměť Chromecastu ani limit celého procesu**. Připočítávají se textury, JS, skládání přenosu, dočasná dekódování atd.
- Tři skutečná přehrání WAV skončila `ended`, bez `failed`. V prvním průchodu prodleva do `started` přibližně **89,1 ms** studeně a **0,4 / 0,2 ms** při opakování. Převážná část `elapsedMs` je délka samotného přehrání, nikoli režie. Dokládá to fungující zahřátou cestu / cache; ne čistotu poslechu. `latencyHint: playback` již existuje, tento audit jej nepřidává ani neprokazuje, že jej fyzický Chromecast respektuje.
- Ve 30 cyklech čtyř her bylo sledováno **300 založených časovačů**, po každém úplném cyklu **0 aktivních** a po závěrečném čekání také 0. Zjištěný výsledek neznačí univerzální absenci úniků: nezahrnuje fyzické spojení, všechny dialogové / zvukové přechody, DOM listenery a několikahodinový běh.
- Browserové orientační heap vzorky byly během jedné App série přibližně **22–44 MB**. Nebyl vynucen GC ani pořízen retenční heap snapshot; z rozdílu vzorků nelze vyvodit paměťový únik ani paměťový rozpočet TV.
- Nativní přednačítání jmen připravuje celý registr (`src/caller/playerSpeech.ts:14–18`), zatímco cache má kapacitu 64 (`playerSpeechCache.ts:19`). Při velké evidenci může vzniknout dlouhá fronta / vyhazování již připravených jmen. Nativní syntéza zde nově změřená není: jde o **riziko k ověření**, ne doloženou příčinu chrčení TV. Běžné hlášení z PC navíc znovu čte statický WAV přes IPC (`src/caller/audioSource.ts:19`, `src-tauri/src/static_audio.rs:23–42`); jeho náklady se na nativním zařízení neměřily.

## Co zůstává neověřené

Fyzický Chromecast 3, jeho CPU / GPU / teplota / reálná volná paměť / audio underruny; skutečná Cast síť / relay / terč; nový nativní WebView2 a diskové časy SQLite; několikahodinový soak / heap retence; všechna zobrazení a grafické efekty, DPI / monitorové frekvence; produkční výkon aktuálních nevydaných změn. Místní rAF není hardwarová emulace Chromecastu. Studený vývojový start receiveru nelze srovnávat se zveřejněným sestaveným JS jako měření totožného startu.

Celých dřívějších **550 Node / 31 Rust / 25 funkčních scénářů / 248 vizuálních kontrol** se nyní znovu neopakovalo; jsou to výsledky předcházející etapy. Nyní se provedly výše popsané výkonnostní sondy. Nevyskytla se výjimka dokončeného App průchodu; to není prohlášení všech herních cest za bezchybné.

## Doporučené pořadí menších oprav

1. **Před dalším vydáním:** V01, české řazení / seskupování identit bez kvadratického porovnávání; zachovat správnou funkční identitu.
2. **Existující Statistiky:** V02 a omezená první část V03 — zbytečné dvojí agregace / jiné režimy, malé podklady pro seznamy, explicitní zastavení dočítání. Samostatně zkontrolovat invalidaci po označení / opravě.
3. **Shooter:** V05; měřit odděleně karty a kolo, ověřit host i receiver. Teprve na fyzickém Chromecastu hodnotit případné další odlehčení grafiky / zvuku. Neměnit schválené rozměry a animaci jen podle domněnky.
4. **Dlouhé hry a velký archiv:** V04 a plné dokončení V03, řízené změny projekcí / dotazů s testy transakcí, revizí, oprav a obnovy. Neprovádět plošný přepis bez srovnání výsledků.

Verze zůstávají záměrně rozdílné: Windows **0.1.32**, Linux **0.1.34**, veřejná TV **0.1.36**. Nový build nejméně **0.1.37** pouze na pokyn uživatele. Během auditu žádná změna aplikačních zdrojů, verzí, distribuce, nasazení, commitu či push.
