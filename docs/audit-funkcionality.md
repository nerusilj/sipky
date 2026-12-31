# Audit funkční výbavy a uživatelských cest

## Navazující opravy — pouze zdroje, 22. 12. 2026

Po uživatelově „pokračuj“ implementované konkrétní body FNC01–FNC09. Volitelný backlog níže zůstává návrhem. Původní audit je zachovaný jako historický podklad; jeho řádky odkazují na tehdejší zdroje. Aktuální změny:

| Bod | Výsledek ve zdrojích | Důkaz / hranice |
| --- | --- | --- |
| FNC01 | Vlastní pauza bota po Zpět, odlišná od pauzy pohledu. Shooter má společnou nápovědu a „Pokračovat s botem“. | Nová regrese store a skutečný App průchod: všechny čtyři hry; Shooter navíc 2 varianty × losování ano/ne × limit 0/3 s, dialog / Nastavení / výslovné pokračování. |
| FNC02 | Panel zálohy / náhledu / obnovy profilů a uživatelských voleb v Nastavení, opakované načtení hráčů, ochrana poškozeného registru. Před obnovou záloha originálu a možnost exportu předchozích rozpoznaných profilů / voleb. | Striktní validace, zachování ID, žádné slučování jmen, výslovná volba nahrazení. Historie se dál přenáší samostatně; adresa terče / vazba TV / poslední sestava se nepřenášejí. Browserový file input používá pouze umělý soubor; Rust ověřuje skutečné dočasné soubory. |
| FNC03 | Výchozí profil zahrnuje všechna skóre / zavírání. Jedno „Zrušit filtry“, vysvětlení prázdného výsledku, smíšené metodiky označené. | Platný leg 301 ukáže hned 150,5. Přepnutí pravidel / hráče odstraňuje neplatné skryté vazby výběru. |
| FNC04 | Živý a archivovaný Killer sdílejí `KillerStatisticsContent`. | Stejný uložený případ obnovy +2 životů nyní ukáže „Obnoveno“ v obou pohledech; aktivace a poškození jednotlivých hráčů také. |
| FNC05 | Nabídky osob rozlišují shodná jména označením profil / archiv a ID. | Dvě identity Pavel mají různé stabilní popisky; test pokrývá i shodný prefix ID. |
| FNC06 | Vratné vyřazení / vrácení zápasu s důvodem a uchovanou historií označení. | Souhrny / vývoj / rekordy / porovnání / X01 CSV vyřazené hry vynechají; Historie a úplný JSON je zachovají. Replay a herní revize se nemění. Označení přežije další živou revizi i import staršího exportu. |
| FNC07 | Základ dlouhodobých profilů Cricket / Shooter / Killer: hry / výhry, příslušné legy / MPR / zásahy a pokusy / životy, denní vývoj, varianty / období / boti / sólo, samostatná Historie. | Čisté výpočty proti ručně spočítaným hrám. Výkon jen z dokončených legů nebo dokončeného Shooteru; rozhoz / výběr čísla oddělené, timeout a přeskočení jsou neúspěšné pokusy, sólo není soutěžní výhra. Podrobná obdoba všech rekordů X01 zůstává mimo tento základ. |
| FNC08 | Sdílené rychlé přepnutí zvuku TV / PC v herním menu a u TV na Domů, zobrazení skutečné cesty a posledního převzetí / odmítnutí / zrušení. Podrobnosti TV ukazují verzi receiveru, pokud ji sdělí. | Přepnutí ověřené ve skutečném herním menu s náhradou TV výstupu. Nový receiver sděluje verzi v doplňkovém poli protokolu v1; veřejná .36 zatím verzi neposkytuje, UI řekne neznámou. Potvrzení převzetí není měřením kvality přehrání. Fyzické chrčení / trhání zůstává otevřené. |
| FNC09 | README odpovídá logu Šipky a dnešnímu Nastavení. | Kompatibilní `venueName` zůstává; nevrací se odstraněný editor. |

SQLite přechází na **schéma 2** s nezávislou tabulkou označení. Migrace existujícího schématu 1 nejprve vytvoří konzistentní zálohu vedle databáze; stará aplikace databázi 2 bezpečně odmítne. Pro návrat se používá záloha, nikoli ruční změna čísla schématu. Formát her / metodika projekcí zůstávají 1. Podrobnosti `docs/statistiky-hracu.md`.

Závěrečné výsledky: **550/550 Node**, **31/31 Rust ve Windows**, **pnpm check**, **git diff --check**. Skutečný App / IndexedDB průchod má **25 scénářů a 45/45 vyhodnocení**; vizuální sada **176 záznamů a 248/248 kontrol ve čtyřech velikostech** včetně schválené geometrie 1 / 2 / 4 / 8 hráčů. Další meze v aktuálním `PREDANI.md`.

První diagnostický průchod narazil na chybnou cestu samotné pomůcky (hledal horní Nastavení i uvnitř herní obrazovky); opravený průchod používá skutečné herní menu. Pozdější sonda jmen a první měření karet běžely během načítání archivu; opravené pomůcky čekají na skutečně načtený obsah, požadavky se neoslabovaly. Po načtení se potvrdil posun první karty na y 598 při 800×640; přesun Zrušit filtry do záhlaví jej odstranil a všechny původní vizuální kontroly znovu prošly. Nativní test zachytil a vedl k opravě flush zálohy otevřené jen pro čtení ve Windows. Nová regrese nad IPC prokázala předčasné dokončení bariéry při ruční operaci archivu; nyní se čeká také na označení / import / zálohu a odmítnutí nezablokuje čekající herní hody. Počáteční neúspěchy jsou v důkazech zachované.

Udržovaný průchod `tests/functional/`; důkazy `outputs/qa/functionality-fixes-20261222/` a `.test-tmp/functionality-*`. Požadovaná geometrie se nepřepisovala. Skuteční hráči / archiv zůstali nedotčené. Bez nové verze, distribučního / instalačního buildu, nasazení, commitu či push; dosavadní Windows .32 / Linux .34 / TV .36 změny neobsahují.

## Původní audit — 21. 12. 2026

Stav zdrojů 21. 12. 2026 po opravách F01–F07 a D01–D09. Větev `codex/release-0.1.34`, HEAD `4c62ec725214d71f7db2d064f18b49fff2a41f0c` a existující pracovní změny. Tato etapa **neopravuje aplikační kód, nemění verzi a nic nesestavuje ani nenasazuje**.

## Celkové zhodnocení

Pro místní hospodské hraní má aplikace dostatečně široký herní základ. Nejvyšší přínos další práce je ve spolehlivém ovládání, obnově dat a srozumitelných výsledcích. Rozšiřování o další hry teď nemá stejnou prioritu.

Audit našel **jednu nově potvrzenou chybu živého ovládání**, několik nedokončených návazností a několik skutečných mezer výbavy. Chybějící rozšíření nejsou automaticky vadou pravidel. Doporučení k redukci složitosti a volitelné nové funkce jsou oddělené, aby se z auditu nestal seznam všeho, co by šlo naprogramovat.

## Co je pokryté

| Uživatelská potřeba | Současná výbava | Zhodnocení |
| --- | --- | --- |
| Rychle začít hrát | Čtyři režimy, poslední sestava / pravidla, hledání a založení hráče přímo ve výběru, poslední skutečně spuštěný režim | Zachovat; běžný start nepotřebuje další průvodce. |
| Běžný zápas / trénink | X01, Cricket, Shooter, Killer, boti, více legů / příslušné varianty konce hry, pravidla podle režimu | Základ je široký. Rozdíly pravidel mají význam, nejsou důvodem sjednotit vše na jednu hru. |
| Automatické a záložní zadávání | Lokální Autodarts, ruční jednotlivé šipky, oprava hodu, Zpět, potvrzení prázdného kola | Funkce jsou přítomné; nově zjištěná návaznost Zpět / bot viz FNC01. |
| Hraní na TV a zvuk | Vyhledání / připojení TV, zapamatované zařízení, zvuk z TV nebo PC, hlasy, efekty, ukázky | Doplnit přehled skutečné zvukové cesty a rychlou obsluhu potíží, viz FNC08. |
| Evidence hráčů | Stabilní ID, jméno, avatar, oblíbený double, hledání, ochrana poškozeného souboru | Chybí pohodlné zálohování / obnova celé evidence a rozlišení některých historických identit. |
| Historie a výkonnost | Archiv všech čtyř her, opravené revize, bohatý profil X01, historie ostatních her, JSON / SQLite / X01 CSV | Největší funkční nedotaženosti jsou mezi těmito částmi, viz FNC02–FNC07. |
| Provoz a diagnostika | Stav terče, Start / Stop / Reset / Kalibrovat, volitelné automatiky, DEV inspektor a záznam, aktualizace | Zachovat servisní nástroje; běžné hraní od nich dál oddělovat. |

## Důkazy a rozsah kontroly

Nově proběhlo **devět cílených scénářů se skutečným App / komponentami / herními store / IndexedDB** na odděleném originu `127.0.0.1:1461`. Pouze umělí hráči a hry; skutečný archiv a profily aplikace nebyly otevřeny. Windows UI bylo řízené dovedností computer-use, samotná diagnostická pomůcka provádí opakované kroky a zaznamenává skutečné stavy.

Důkazy: `outputs/qa/functionality-audit-20261221/ui-report.json`, `verification.json`, `review.tsx`, `index.html` a `server.mjs`. `outputs` je ignorovaný Gitem; při přenosu je nutné tyto důkazy přibalit. Pomůcka se spouští z kořene přes `node outputs/qa/functionality-audit-20261221/server.mjs`. Je určená výhradně pro svůj diagnostický origin a přepisuje zde umělé profily.

Devět scénářů znamená devět pozorovaných cest, **nikoli devět bezchybných výsledků**. Neobjevila se chyba běhu pomůcky; právě skutečné změny stavů doložily FNC01. Nativní import / zápis se v této etapě nově fyzicky neprováděl; jeho rozsah je doložen zdroji a browserový scénář ukazuje důsledek oddělené evidence / archivu.

Předchozích **534/534 Node, 28/28 Rust, 248/248 vizuálních kontrol, 11/11 paměťových IPC a 55/55 WAV kontrol** jsou výsledky předcházející etapy, nyní se celé neopakovaly. Nový nález ukazuje mezeru v pokrytí skutečné návaznosti komponent, kterou samotný počet testů nedokládá.

## Konkrétní nálezy a chybějící návaznosti

### FNC01 — P1, potvrzená chyba: Shooter po Zpět sám obnoví bota

**Reprodukce:** Shooter Klasický, zvuk a Autodarts vypnuté, losování vypnuté, bez časového limitu; první hráč Bot začátečník, druhý člověk. Po první šipce bota stisknout skutečné Zpět. Bez dalšího vstupu vyčkat 1,4 sekundy.

Ihned po Zpět je `botPaused = true`, rozehraných šipek 0. Za 1,4 s je `botPaused = false` a bot má znovu jednu šipku. Ve stejném průchodu **X01, Cricket a Killer zůstaly pozastavené, se 0 šipkami**, nápovědou a tlačítkem „Pokračovat s botem“. Shooter navíc ponechává označení „Další hráč“ a nápovědu nemá.

Příčina návaznosti: `undoShooterDart` bota pozastaví, ale efekt viditelného `ShooterBoard` volá automatické pokračování, které obnoví i tuto vědomou pauzu. Zdroj: `src/game/shooterStore.ts:294`, `:326`–`:333`; `src/pages/ShooterPage.tsx:114`–`:116`, `:155`. Rozpor s očekávaným ovládáním popsaným v `docs/boti.md:19`.

**Dopad:** Zpět nedává hráči čas zkontrolovat / opravit tah bota. Vrácený hod se může nahradit dalším automatickým hodem.

**Doporučení:** odlišit vědomou pauzu po Zpět od dočasného zastavení pohledu; automatický návrat nesmí první typ rušit. Sjednotit nápovědu / popisek pokračování s ostatními hrami. Přidat regresi přes skutečný ShooterPage, nejen přes samostatný store, také s losováním / časem a při návratu z dialogu. **V tomto auditu neopraveno.**

### FNC02 — P2, mezera výbavy: přenos a obnova celé evidence nenavazují na zálohu historie

Export / obnova JSON a SQLite backup chrání **archiv her**. Živý registr `hraci.json` a běžné nastavení aplikace mají jiná úložiště. Import archivu nevytváří profily pro příští sestavu a neobnovuje nastavení. Historické snapshoty přitom některé údaje hráče obsahují; problémem je návaznost obnovení registru, nikoli úplná nepřítomnost jmen v exportu.

**Doložení:** po vložení tří platných umělých archivních záznamů a ponechání prázdného registru jsou historické osoby ve Statistikách, ale Hráči mají 0 profilů a výběr do nové hry 0 řádků. Nativní `archive_import` pracuje pouze s databází a její zálohou. Zdroj: `src/statistics/archiveStore.ts:48`–`:56`, `src-tauri/src/statistics.rs:220`–`:231`, `src/players/players.ts:12`–`:17`, globální volby v `src/settings.ts`.

Další přerušená cesta: při poškozeném seznamu se správně blokuje přepis a text žádá obnovu zálohy / opravu `hraci.json`, ale stránka nemá obnovu profilů ani „Znovu načíst“. Čtení proběhne při inicializaci modulu. Zdroj: `src/players/players.ts:32`–`:36`, `src/pages/PlayersPage.tsx:42`. Ruční oprava souboru tedy potřebuje další krok mimo rozhraní.

**Doporučení:** samostatná záloha / obnova profilů a nastavení s náhledem změn, zachováním UUID a bezpečným opakováním načtení. Jasně rozlišit „historie her“ a „celá aplikace“. Automatickou pravidelnou zálohu lze doplnit s omezeným počtem kopií; nyní existuje ruční backup a backup před importem. Ochranu původních dat při chybě zachovat.

### FNC03 — P2, potvrzená mezera použitelnosti: profil hráče může vypadat prázdný kvůli výchozímu 501

Kliknutí na statistiky konkrétního hráče nastaví jeho ID, ale profil začíná pevným filtrem **501 / Double Out**. U umělé Jany s dokončeným legem **301 Double Out, 301 bodů / 6 šipek** ukazoval průměr nejprve **„—“**. Po jediném přepnutí skóre na 301 se zobrazilo správných **150,5**.

Výpočet je správný a souhrn filtrů je nyní viditelný. Chybí vhodný výchozí rozsah pro vstup z profilu a rychlé odstranění všech omezení. Zdroj: `src/App.tsx:157`, `src/pages/StatisticsPage.tsx:49`, `:70`–`:82`.

**Doporučení:** vstup z hráče má otevřít srozumitelný celkový pohled nebo záměrně poslední používaná pravidla; smíšené metodiky dál výslovně označit. Přidat jednu akci „Zrušit filtry“ a v prázdném výsledku vysvětlit, že historie hráče existuje mimo aktuální omezení. Neodstraňovat užitečné filtry ani míchat neporovnatelné rekordy.

### FNC04 — P2, potvrzená mezera obsahu: archiv Killeru neukáže význam některých hodů

Živé statistiky Killeru ukazují aktivaci, komu ubyly životy, obnovu a vyřazení. Archivovaný detail místo stejného obsahu používá obecný seznam návštěv s počtem odebraných životů.

**Reprodukce:** umělý platný Killer s přidělením čísel hodem, aktivací a obnovou **2 životů**. Ve skutečné komponentě živých statistik je „Obnoveno“, v detailu stejného uloženého zápasu tento význam chybí; obnova se tam jeví jen jako návštěva bez odebraných životů. Replay i `extra.restored` jsou uložené, data se neztratila.

Zdroj: `src/pages/StatisticsPage.tsx:213`–`:220`, `src/components/KillerStatistics.tsx:11`–`:16`, `src/statistics/archiveModel.ts:59`–`:67`.

**Doporučení:** sdílet obsah živých a archivovaných statistik Killeru, oddělit jej od modálního obalu. Zachovat význam výběru čísla, aktivace, obnovy, poškozeného soupeře a vyřazení. Je to využití již uložených dat.

### FNC05 — P2, potvrzená mezera rozlišení: dva historičtí hráči stejného jména nejsou rozeznatelní

Registr běžně brání duplicitním jménům. Historie ale správně pracuje s trvalými ID a může obsahovat dvě různé identity stejného jména, například po přenosu / opětovném založení profilu. Ve výběru Statistik se zobrazí jen jméno.

**Doložení:** dvě platné umělé identity `pavel-prvni` a `pavel-druhy` se zobrazily jako dvě shodné volby **Pavel**. ID jsou různá, uživatel jejich rozdíl z popisku nepozná. Zdroj: sestavení mapy osob v `src/pages/StatisticsPage.tsx:59`–`:64`, volby na `:97`.

**Doporučení:** zobrazit vhodný rozlišující údaj, například archivní / živý profil a další identifikaci. Při obnově nabídnout kontrolu vazeb. **Neslučovat automaticky podle jména** — může jít o různé osoby. Přejmenování existujícího UUID má dál držet stejnou historii.

### FNC06 — P2, mezera správy dat: nelze vyřadit jednotlivý zkušební či chybný zápas z výkonových statistik

Zpět a opravy fungují během aktivní hry. Archiv je následně pro prohlížení / export. V detailu ani seznamu není označení „zkušební“, vyloučení jednoho zápasu z výkonnosti nebo opravná cesta po ukončení aktivní relace. Filtry botů / sóla řeší celé skupiny a nenahrazují vyřazení konkrétního chybného zápasu.

Zdroj: `src/pages/StatisticsPage.tsx:204`–`:220`, datový záznam `src/statistics/archiveModel.ts:22`–`:26`; záměr oddělit archiv a aktivní hru je popsaný v `docs/statistiky-hracu.md:36`.

**Dopad:** zkoušení na produkčním zařízení nebo již ukončený chybný zápas mohou zůstat mezi osobními rekordy. Nejde o nově prokázanou chybu výpočtu; chybí nástroj pro věrohodnou správu podkladů.

**Doporučení:** nejprve vratné označení / vyřazení z agregací s viditelným důvodem. Zachovat původní replay a dohledatelnost, upravit souhrny / CSV podle stejné politiky. Nezačínat nenávratným hromadným mazáním nebo ručním přepisováním exportu.

### FNC07 — P2, plánovaná mezera výbavy: dlouhodobý profil má pouze X01

Všechny čtyři hry se archivují, ale Přehled / Vývoj / Rekordy / porovnání a CSV vybraných legů jsou pro X01. Cricket / Shooter / Killer mají historii a detail zápasu. Zdroj: `src/pages/StatisticsPage.tsx:115`–`:129`, `:136`; již přiznaná další etapa v `docs/statistiky-hracu.md:68`.

**Doporučení:** doplnit přiměřený základ ostatních profilů: odehrané hry / legy / výhry, vývoj MPR u Cricketu, zásahy / pokusy Shooteru, výsledky a životy Killeru. Srovnávat stejné varianty pravidel. Není nutné přenést každou metriku X01 do každé hry. Přesný rozsah je produktové rozhodnutí, nikoli oprava matematické závady.

### FNC08 — P2, provozní mezera: cesta při potížích s TV zvukem je zbytečně nepřímá

**Už existuje** přepnutí Zvuk v TV v Nastavení a ukázky hlasů. Vypnutím TV zvuku lze ponechat obraz na TV a zvuk směrovat z PC. Tento základ není potřeba znovu implementovat. Během hry ale rychlé menu nabízí jen hlavní zvuk / hlasatele / efekty, výstup zvuku je až v Nastavení. Karta TV ukazuje připojení, nikoli srozumitelný stav zvukové cesty nebo verzi přijímače.

Zdroj: `src/pages/SettingsPage.tsx:60`–`:68`, `src/components/GameToolbar.tsx:53`–`:58`, `src/components/HomeCast.tsx:10`–`:16`, `src/cast/localCast.ts:189`–`:192`, stavový protokol `src/cast/protocol.ts:212`–`:226`.

**Doporučení:** zpřístupnit existující volbu TV / PC u spojení s TV nebo v rychlém menu a přehledně uvést aktuální výstup. V Podrobnostech doplnit verzi receiveru a poslední výsledek přehrání; využít stávající ukázku, nevytvářet další sadu nesouvisejících přepínačů. Potvrzení přehrání není důkaz čistého zvuku. Rozdílné verze PC / TV samy o sobě nejsou závada.

Uživatelovo chrčení a trhání na Chromecastu 3 zůstávají **samostatné neuzavřené fyzické riziko**. Tento audit neurčil jejich příčinu ani nepotvrdil opravu.

### FNC09 — P3, přebytečný historický slib v návodu: nastavení názvu podniku

README stále tvrdí, že horní lišta zobrazuje název podniku HOLICE a mění se v Nastavení. Současná lišta používá logo Šipky a takové pole v Nastavení není. Zdroj: `README.md:96`, `src/App.tsx:136`–`:142`, `src/pages/SettingsPage.tsx:48`–`:100`.

`venueName` v `src/settings.ts:28`–`:32` a `:165`–`:166` zůstává výslovně kvůli kompatibilitě protokolu v1. **Doporučení:** sladit návod se současným produktem. Samotnou kompatibilní položku neodstraňovat bez ověření starších přijímačů. Chybějící editor názvu není automaticky pokyn jej znovu přidat.

## Co je navíc nebo jde zjednodušit

1. **Další souběžné zvukové volby nepřidávat.** Základní zvuk, hlasatel, zábavné efekty a výstup TV mají odlišný účel. Stejná volba v Nastavení a rychlém ovládání je užitečný přístup ke společnému stavu. Zjednodušení má být v přehledu aktuálního účinku a trase TV / PC, viz FNC08.
2. **Servisní automatiku oddělit od běžného připojení.** Automatický reset zaseknutého vyjímání a kalibrace před každým legem jsou pokročilé funkce. Obě jsou ve výchozím stavu vypnuté (`src/settings.ts:22`–`:23`). Lze je seskupit do pokročilé části Připojení; není doložený důvod je odstranit ani zapínat všem automaticky. Běžné Start / Stop / Reset / Kalibrovat na Domů mají konkrétní servisní význam a mají zůstat dostupné.
3. **Zbyl starý parser aktivní uložené hry.** `parseSavedGame` se z produkčních zdrojů nepoužívá, stále jej používají testy kompatibility; produkce volá `discardSavedGame`. Zdroj `src/game/gamePersistence.ts:21`, `:59`, `src/game/gameStore.ts:13` a `:25`, testy `boardGame.test.ts` a `bullOffRanking.test.ts`. Lze oddělit historickou testovací pomůcku od aktivního ukládání. Jde o nízkou prioritu údržby; výkonový přínos není doložený a staré testy se nesmějí prostě zahodit.
4. **Další herní varianty / hlasy / efekty teď nejsou první priorita.** Pro odstranění stávajícího Cricketu, Killeru, botů nebo schválené rulety nejsou podklady o nevyužívání. Kontrola celé řady hlášení 0–180 má smysl v DEV; do běžného hraní ji nepřesouvat. Nové turnaje, účty, cloud, achievementy nebo editor vlastních her mají čekat na konkrétní potřebu.

## Co může chybět podle dalšího způsobu používání

Tyto body jsou **volitelný backlog**, nikoli potvrzené vady určené k automatickému doplnění:

- **Ruční rozhodnutí remízy bez Autodarts.** Shooter dovoluje sdílené vítězství, ale tlačítko rozstřelu je při vypnutém Autodarts nedostupné (`src/pages/ShooterPage.tsx:138`). Pokud má být ruční režim plnohodnotnou náhradou i při turnajové remíze, doplnit výslovné ruční určení pořadí s označením v archivu. Nevymýšlet údaj o vzdálenosti šipky, který se neměřil. Tento bod není tvrzení, že nefunguje automatický rozhoz X01 při každé kombinaci pravidel; ten se zde nově celý neprocházel.
- **Uložené pojmenované sestavy / rychlé předvolby.** Poslední nastavení a sestava už se pamatují. Další předvolby mají smysl při pravidelném střídání několika skupin; bez této potřeby by přibylo další menu.
- **Jednorázový host.** Hráče lze vytvořit přímo ve výběru a později smazat z registru, historie zůstane. Dočasný host bez dlouhodobého profilu je užitečný při častých návštěvnících; potřebuje jasnou politiku identity / statistik.
- **Krátká kontextová nápověda pro novou obsluhu.** Zaměřit na opravu hodu, Zpět, dokončení neúplného tahu a obnovu spojení. Nedělat povinný průvodce před každou hrou; pravidla a stavové nápovědy už v aplikaci jsou.
- **Klidnější TV animace na přání.** Příprava nabízí otáčení terče, ale ne obecný uživatelský režim omezeného pohybu (`src/pages/ShooterPage.tsx:80`–`:94`). Technická podpora `prefers-reduced-motion` už existuje. Případnou volbu pro Chromecast posoudit až proti fyzickému měření; menší pohyb není potvrzenou opravou chrčení.
- **Zrychlení ručního vstupu klávesnicí.** Priorita stoupá, pokud se bude hrát převážně bez terče. Pouhý součet kola nesmí předstírat znalost jednotlivých šipek a znehodnotit statistiky segmentů / zavírání. Ruční zadání jednotlivých šipek zůstává platný základ.

## Záměrné absence a funkce, které zachovat

- Aktivní hra se po restartu automaticky neobnovuje; zachovává se historie. Jde o popsaný režim sdílené aplikace (`docs/herni-rezim.md:49`, `docs/statistiky-hracu.md:36`), ne nově zjištěné rozbité tlačítko. Případné nouzové pokračování po pádu vyžaduje samostatné rozhodnutí, přestože replay už existuje.
- Hra bez posledního spuštěného režimu otevře výběr her. Tato cesta byla výslovně vyžádaná; audit ji nemá vracet na jinou obrazovku. Viz `PREDANI.md`, „Hra bez historie: výběr režimů v sekci Hra“.
- Boti, jednotlivé opravy a Zpět mají různé účely. Výběr hráčů s hledáním / založením uvnitř je užitečná hotová cesta. Vytažení fyzických šipek a automatické dokončení ručního tahu se liší záměrně.
- Čtyři herní identity a schválené varianty pravidel zachovat. Není potřeba znovu sjednocovat vše do pravidel X01. Schválené vizuální rozměry tento audit neotevírá.

## Doporučené pořadí další práce

1. **Spolehlivost živé hry:** opravit FNC01 a doplnit regresi přes skutečnou stránku. Znovu ověřit související dočasné pauzy / bota po návratu z Nastavení.
2. **Dotažení existujících datových cest:** FNC03, FNC04 a FNC05; přiměřené změny, které zpřístupní již uložené výsledky. FNC09 jako malá dokumentační oprava.
3. **Provoz a obnova:** FNC02 a FNC08. Nejprve přenos / obnova profilů a srozumitelný zvukový výstup. Bez odhadování fyzické příčiny problémů TV.
4. **Nové schopnosti nad archivem:** FNC06 a poté přiměřený rozsah FNC07. Potřebují zvolit pravidla evidence / metodiky a odpovídající testy / migrace. Volitelný backlog řešit až podle skutečného používání.

## Stav dodávky a limity

Audit hodnotí aktuální **zdroje 0.1.36 s nevydanými funkčními a designovými opravami**. Existující Windows .32 již obsahuje základ SQLite archivu / Statistik, ale následné opravy jsou jen ve zdrojích; Linux je .34 a veřejná TV .36. Rozdílné vydané verze jsou záměrné. Nepřítomnost zdrojové funkce ve starém EXE není totéž jako nová chyba implementace; při příštím povoleném vydání je potřeba ověřit skutečnou shodu dodávky.

Fyzický Chromecast, skutečný výpadek sítě / disku, nové nativní EXE, všechny herní varianty / rozhozy a uživatelské využití pokročilých voleb se v této etapě nově neověřovaly. Importní konflikty identit byly simulované platnými umělými archivními záznamy, nikoli provedené nad uživatelskou databází. Doporučení k použitelnosti nejsou měřením četnosti používání.

Při dokončení původního auditu byly všechny nálezy FNC01–FNC09 a produktové návrhy **otevřené**. Aktuální stav navazujících oprav je v tabulce nahoře. Původní audit neměnil aplikační zdroje, schválenou geometrii, verze ani balíčky. Příští distribuční sestavení nejméně 0.1.37 až na pokyn uživatele.
