# Revize projektu Šipky

## Stav po navazujících opravách 21. 12. 2026

**Všech sedm konkrétních nálezů F01–F07 je opraveno ve zdrojích.** Následující původní audit popisuje stav před opravami na uvedeném commitu; jeho staré odkazy na řádky se vztahují k tomuto základu. Verze zůstala 0.1.36. Nový instalační ani distribuční build, nasazení nebo push se neprováděl; vydané Windows .32 / Linux .34 / TV .36 tyto navazující opravy ještě neobsahují.

| Nález | Provedená oprava | Nové ověření |
| --- | --- | --- |
| F01 | `pausedByView` v Shooter store odděluje pauzu dialogu / Nastavení od interního zastavení po opravě. Potvrzení fyzického tahu za pauzy čeká na návrat do hry. | Obě varianty, další člověk i bot, zvuk třetí šipky, zachované původní opravy / automatické předání; skutečný dialog statistik v App bez timeoutu a následný celý limit. |
| F02 | `inspectPlayers` hlásí vynechané položky a duplicity. Store je při ztrátovém čtení pouze pro čtení; originál se nepřepíše. Kompatibilní staré profily se dál načítají. | Izolované native IPC s poškozeným polem: platný hráč je viditelný, další editace je blokovaná a počet zápisů je nula. |
| F03 | Fronta profilů zachová neuložený seznam, nabízí `flushPlayerWrites` a stav čekání. Zavření čeká na potvrzený zápis a chybu lze opakovat. | Pomalý zápis, novější seznam během zápisu, odmítnutí / retry; také skutečný App s paměťovým Tauri IPC. |
| F04 | Hlasová hlášení mají samostatné rušení a platnost vůči hlasu / přepínači; ruší se i čekající syntéza jména. Zrušení TV přehrávání dořeší Promise bez čekání na pozdní potvrzení. Herní efekty zůstávají oddělené. | Aktivní / čekající skóre na PC, změna hlasu, zachování MIMO efektu, zrušení syntézy a pozdní TV potvrzení bez fallbacku na PC. |
| F05 | `Recorder.drain()` vyčká rozepsanou dávku a uloží celou frontu; zavírání zapisuje i závěrečné `app-close`. Chyba se propaguje do zavírání. | Více než dvě dávky v pořadí, poslední metadatová událost, chyba a retry bez duplikace; potvrzení před destrukcí v App s paměťovým IPC. |
| F06 | README a herní návod nyní rozlišují skutečné verze komponent, historii od obnovení aktivní hry a zvuk BUST od mluveného hlášení. Doplněné chování ukládání a zavírání. | Kontrola textů a odkazů proti zdrojům, předání a nezměněným artefaktům. |
| F07 | Zavření připraví vratnou závěrečnou archivní revizi. Aktivní hra se před úspěchem nezruší; při selhání zápisu, timeoutu nebo destrukce se archiv vrátí novější aktivní revizí. UI po dobu ukládání nepřijímá nové akce. | Chyba archivu, pokračování ve hře, další přijatý hod během neúspěšného zavírání, chyba destrukce, timeout a pozdní dokončení; také skutečný App s paměťovým IPC. |

Nově přidané regrese jsou v [applicationShutdown.test.ts](../tests/applicationShutdown.test.ts), [playerStorageProtection.test.ts](../tests/playerStorageProtection.test.ts) a rozšířených sadách [shooterAutoContinue](../tests/shooterAutoContinue.test.ts), [recorder](../tests/recorder.test.ts), [tvAudio](../tests/tvAudio.test.ts). Poslední úplná Node sada má **532/532**, kontrola TypeScriptu prošla, Rust ve Windows **28/28**. Záznamy nového běhu a pomůcky jsou odděleně v [outputs/qa/audit-fixes-20261221](../outputs/qa/audit-fixes-20261221/); původní důkazy auditu zůstávají zachované. Konečný souhrn dalších živých kontrol je v předání a `verification.json` této nové složky.

Rizika R1–R4 níže zůstávají odlišená od opravených chyb. Zejména bez fyzického Chromecastu nelze potvrdit příčinu ani odstranění jeho chrčení a trhání. Tento úkol nezavedl odhadovanou změnu zvukového formátu ani přepis archivní architektury.

## Původní audit

Audit dokončen 21. 12. 2026. Posuzovaný základ: větev `codex/release-0.1.34`, commit `4c62ec725214d71f7db2d064f18b49fff2a41f0c`, čistý pracovní strom při zahájení. Nezměnil se aplikační kód, verze ani vydané soubory. Vznikla pouze tato zpráva, doplnění předání a izolované diagnostické pomůcky.

## Zhodnocení

Projekt má dobře oddělené herní enginy, společný příjem Autodarts, přehratelné podklady zápasů a rozsáhlou regresní sadu. SQLite archiv má transakce, ochranu revizí, slučovací import a konzistentní zálohy. Sdílené komponenty a výsledná geometrie Shooteru odpovídají směru sjednocení podle X01. Audit nedává důvod k přepisování celé architektury.

Nejvážnější nově potvrzená chyba je **obejití pauzy Shooteru fyzickým vytažením šipek**. Další hráč může dostat timeout pod stále otevřenými statistikami. Celkem sedm nálezů se dále týká ochrany profilů hráčů, dokončení zápisů při zavírání, zrušení hry před neúspěšným zavřením, rušení hlasatele a nesouladu návodů. Počet úspěšných testů tyto konkrétní mezery nevylučuje.

**Chrčení hlasů v klidu a trhání na fyzickém Chromecastu 3 zůstávají nevyřešeným provozním problémem.** Nebyla potvrzena jeho příčina ani účinnost TV .36 na zařízení. Nález pauzy není důkazem příčiny chrčení nebo grafického trhání.

Závažnost: **P1** = přednostní oprava chyby měnící průběh hry; **P2** = významná ochrana dat nebo ovládání za uvedených podmínek; **P3** = diagnostika a dokumentace. Nejde o odhad četnosti výskytu.

## Konkrétní nálezy

### F01 · P1 · Vytažení šipek zruší pauzu Shooteru a pustí čas za dialogem

- **Místa:** [src/game/shooterStore.ts:246](../src/game/shooterStore.ts#L246), [řádek 300](../src/game/shooterStore.ts#L300), [řádek 361](../src/game/shooterStore.ts#L361); otevření statistik a nastavení v [src/pages/ShooterPage.tsx:132](../src/pages/ShooterPage.tsx#L132).
- **Reprodukce:** Klasický Shooter, dva lidé, limit 3 s, zapnutý čas od první šipky, vypnutý zvuk. Po losu přijmout tři fyzické šipky. Otevřít Statistiky. Potom poslat prázdný snapshot terče, tedy vytažení šipek. `feedShooterFromBoard` zavolá `finish(previous)`, které bez ohledu na pauzu nastaví `hold = 'ready'`. U druhého hráče začne běžet první limit. Po jeho vypršení vznikne ČAS, přestože dialog zůstal otevřený. Při zapnutém zvuku je příslušná cesta dostupná po dohrání odezvy třetí šipky; tento audit přes UI výslovně reprodukoval variantu bez zvuku.
- **Důkaz:** [diagnostics.ts](../outputs/qa/project-audit-20261221/diagnostics.ts), [diagnostics.json](../outputs/qa/project-audit-20261221/diagnostics.json). Také skutečné `App` a `ShooterPage` v místním Chromu: [browser-report.json](../outputs/qa/project-audit-20261221/browser-report.json), `pauseFinding`: `modalBefore=true`, `modalStillOpen=true`, `phase=running`, `hiddenTimeout=true`. Zprávy terče jsou umělé; hranice času byla posunuta veřejnou diagnostickou funkcí `tickShooterClock`, bez změny zdrojů.
- **Dopad:** nezasloužený nulový pokus dalšího hráče. Stejná cesta potvrzení může proběhnout po odchodu do Nastavení, kde je ShooterPage odpojená; samostatná UI reprodukce se soustředila na Statistiky.
- **Směr opravy:** uchovat důvod pozastavení odděleně od dokončení tahu. Vytažení smí aktualizovat fyzický stav a případně dokončit starý tah, ale nesmí samo povolit nový los nebo deadline. Povolení musí přijít až z viditelné hry po zavření dialogu. Přidat regresi třetí fyzická šipka → pauza → prázdný terč → čekání delší než limit → návrat. Prověřit také přechod do tahu bota.
- **Mezera testů:** [tests/shooterAutoContinue.test.ts:26](../tests/shooterAutoContinue.test.ts#L26) ověřuje pauzu a návrat, ale ne právě potvrzení dokončeného fyzického tahu během pauzy.

### F02 · P2 · Částečně poškozený seznam hráčů lze tiše přepsat ochuzeným seznamem

- **Místa:** [src-tauri/src/lib.rs:54](../src-tauri/src/lib.rs#L54), [src/players/playerList.ts:99](../src/players/playerList.ts#L99), [src/players/players.ts:31](../src/players/players.ts#L31).
- **Reprodukce:** čitelný `hraci.json` je platné pole a obsahuje jeden platný profil a například profil `{ "id": "recoverable", "name": 123 }`. Backend přijme pole jako celek. `parsePlayers` neplatnou položku vynechá a store nastaví `readOnly: false`. Přidání nebo úprava jiného hráče uloží už jen zredukovaný seznam.
- **Důkaz:** sekce F02 v [diagnostics.json](../outputs/qa/project-audit-20261221/diagnostics.json) obsahuje původní pole, přijatý seznam a obsah dalšího zápisu. Diagnostika pracuje jen s umělým JSON v paměti. Chybný JSON a chyba čtení mají jinou, správně blokovanou cestu; problém je uvnitř syntakticky platného pole.
- **Dopad:** ztráta původní odmítnuté položky při běžné editaci jiného profilu. Předpokladem je už poškozený nebo ručně změněný obsah; audit neprokázal vznik takového obsahu běžnou hrou. Stejný princip se týká vynechaných duplicitních ID.
- **Směr opravy:** parser má vedle přijatých položek vracet informaci o odmítnutých datech. Při ztrátové interpretaci zachovat originál a do vyřešení zablokovat přepis nebo výslovně nabídnout obnovu se zálohou. Samotné doplnění výchozí barvy u starého kompatibilního profilu není důvodem k blokaci.
- **Mezera testů:** testy parseru považují vynechání za dovolené chování; chybí ochrana původního souboru při následném uložení přes store.

### F03 · P2 · Zavření mimo hru nečeká na zápis profilů hráčů

- **Místa:** [src/players/players.ts:37](../src/players/players.ts#L37), [src/App.tsx:97](../src/App.tsx#L97), [src/windowClose.ts:13](../src/windowClose.ts#L13).
- **Reprodukce:** přidat či přejmenovat hráče, nechat `save_players` čekat a zavřít okno bez rozehrané hry a bez čekajícího archivu. Profil se v UI projeví okamžitě, zápis běží v privátní Promise `saving`. Zavírací obsluha sleduje pouze hru a `archiveQueue`; nemá informaci o tomto zápisu a zavření nepozastaví.
- **Důkaz:** [pending-players.ts](../outputs/qa/project-audit-20261221/pending-players.ts) nahrazuje Tauri IPC řízenou Promise, skutečné soubory neotevírá. [pending-players.json](../outputs/qa/project-audit-20261221/pending-players.json): `saveStarted=true`, `saveFinished=false`, `closePrevented=false`. Statická kontrola App potvrzuje, že její dodatečná ochrana prázdného archivu tuto situaci nepokrývá.
- **Dopad:** při ukončení procesu během pomalého zápisu může poslední změna profilu chybět při dalším startu. **Není zde doložená skutečná ztráta na fyzickém disku**, nýbrž průkazně chybějící čekání na nedokončený zápis. Atomický soubor chrání před neúplným obsahem, sám negarantuje dokončení poslední změny.
- **Směr opravy:** zpřístupnit stav a vyčkání fronty hráčů a zahrnout je do společného řízeného zavření. Při chybě ponechat okno otevřené a nabídnout opakování. Přidat test zavření při pomalém a odmítnutém `save_players`.

### F04 · P2 · Vypnutí hlasatele nezruší čekající hlášení skóre

- **Místa:** [src/caller/caller.ts:60](../src/caller/caller.ts#L60), [řádek 158](../src/caller/caller.ts#L158), [řádek 236](../src/caller/caller.ts#L236); skutečný přepínač v [src/pages/SettingsPage.tsx:65](../src/pages/SettingsPage.tsx#L65).
- **Reprodukce:** zařadit hlášení 60 a za něj 100, během prvního vypnout Zapnout hlasatele, potom nechat první skončit. První se vypnutím nezastaví a druhé začne až po vypnutí. `handle(..., true)` vloží skóre bez podmínky další platnosti; změna přepínače ruší jen Shooter target.
- **Důkaz:** [caller-cancellation.ts](../outputs/qa/project-audit-20261221/caller-cancellation.ts), [caller-cancellation.json](../outputs/qa/project-audit-20261221/caller-cancellation.json): `stoppedOnDisable=false`, `queuedPlayedAfterDisable=true`. Použitá náhrada Audio umožňuje řídit konec klipu; nejde o poslechovou zkoušku. Stejná změna nastavení v kódu neruší ani rozběhnuté hlášení hráče. Hlavní vypínač zvuku má jinou obsluhu a zastavování již řeší.
- **Dopad:** přepínač neodpovídá čekajícím a rozběhnutým hlasovým operacím; opožděné hlášení může zaznít po rozhodnutí hlasatele vypnout. Nejvýraznější při frontě či pomalém TV přehrávání.
- **Směr opravy:** odlišit verbální hlášení od herních efektů a při vypnutí zrušit jejich aktivní i čekající operace včetně dořešení Promise. Efekty MIMO, zásah, gong či fanfára mají nadále vlastní pravidla. Doplnit testy vypnutí a změny hlasu během fronty na PC i TV.

### F05 · P3 · Řízené zavření nedokončí závěr diagnostického JSONL

- **Místa:** [src/recording.ts:8](../src/recording.ts#L8), [src/inspector/recorder.ts:51](../src/inspector/recorder.ts#L51), [src/App.tsx:99](../src/App.tsx#L99).
- **Důkaz:** recorder zapisuje jen intervalem 250 ms, maximálně jednu dávku 2 000 řádků na `flush`. Zavření čeká na archiv, nikoli recorder. `endAnyGame` přitom právě vytváří závěrečné `*-end` události. Izolovaná kontrola v [pending-players.json](../outputs/qa/project-audit-20261221/pending-players.json) ponechala po závěrečné metadatové události `pending=1`, `writes=0`; zavírací cesta jej nesleduje.
- **Dopad:** poslední část záznamu může při normálním zavření chybět, zejména poslední hod, ukončení a kontext chyby. Nejde o totéž co SQLite archiv výsledků, jeho čekání existuje. Při dlouhé chybě zápisu může chybět i větší fronta.
- **Směr opravy:** závěrečné vyprázdnění celé fronty se sdílením právě běžícího zápisu, omezeným čekáním a viditelnou chybou. Jedno volání současného `flush()` nestačí jako záruka prázdné fronty. Přidat zavírací test s probíhajícím zápisem i více dávkami.

### F06 · P3 · Uživatelské návody současně popisují různé aktuální chování

- **Místa:** [README.md:1](../README.md#L1), [README.md:34](../README.md#L34), [docs/herni-rezim.md:49](herni-rezim.md#L49), [řádek 53](herni-rezim.md#L53), [řádek 55](herni-rezim.md#L55).
- **Důkaz:** README má v titulku TV .32 a za nejnovější Windows sestavení označuje .24, zatímco předání a existující artefakty uvádějí Windows .32 / TV .36. Herní návod slibuje automatické obnovení rozehrané hry do sekce Hra; App začíná na Domů a starý save se zahazuje. Návod také na jednom místě stále slibuje mluvený BUST a jinde správně říká, že byl odstraněn. Zmínka, že se nezavádí dlouhodobý archiv, je překonaná SQLite implementací.
- **Dopad:** uživatel může spustit starou sestavu, očekávat neexistující obnovu nebo považovat rozdíl za chybu aplikace. Některé kapitoly jsou užitečná historie, ale u běžného návodu to není zřetelně oddělené.
- **Směr opravy:** jeden stručný aktuální přehled vydaných komponent a skutečného ukládání; historické texty přesunout či označit. Neměnit kvůli tomu verze aplikace. Při dalším vydání zahrnout kontrolu těchto vstupních návodů.

### F07 · P2 · Selhání archivu při zavírání ponechá okno, ale zruší rozehranou hru

- **Místa:** [src/App.tsx:99](../src/App.tsx#L99), [src/windowClose.ts:20](../src/windowClose.ts#L20), [src/App.tsx:162](../src/App.tsx#L162).
- **Reprodukce:** rozehrát X01 a zapsat S20. Potvrdit zavření aplikace a nechat archivní zápis selhat. Callback nejprve provede `endAnyGame()`, čímž odstraní aktivní hru a vytvoří závěrečnou archivní revizi. Teprve potom čeká na `archiveQueue.flush()`. Při odmítnutí se `destroy()` neprovede, ale stav hry je již odstraněný. Zavření dialogu přes Pokračovat ve hře ho neobnoví.
- **Důkaz:** [failed-close.ts](../outputs/qa/project-audit-20261221/failed-close.ts) používá skutečné store / archivní frontu / WindowCloseGuard a přesnou sekvenci callbacku App. Jen zapisovač je nahrazen řízenou chybou. [failed-close.json](../outputs/qa/project-audit-20261221/failed-close.json): předtím `running=true` a S20; potom `destroyed=false`, `gameExists=false`, `archivePending=1`; po zrušení dialogu stále žádná aktivní hra. Je to izolovaná simulace chyby, nikoli pokus na skutečném uživatelském archivu.
- **Dopad:** z rozehraného zápasu nelze pokračovat, přestože se kvůli chybě aplikaci nepodařilo zavřít. Podklady mohou zůstat v archivu / čekající frontě; není to důkaz ztráty celého archivního replay. Aplikace ale obnovení tohoto replay do aktivní hry nenabízí.
- **Směr opravy:** připravit a uložit závěrečnou revizi při zachování obnovitelného aktivního stavu; runtime odstranit až po úspěšném dokončení zavírání, případně stav při selhání obnovit. Doplnit regresi odmítnutý zápis → okno zůstane → Pokračovat ve hře zachová hody a možnost pokračovat. Pohlídat i boty a čekající hlášení.

## Výsledky kontrol a rozsah důkazů

Všechny nové důkazy jsou v [outputs/qa/project-audit-20261221](../outputs/qa/project-audit-20261221/). Tato složka je podle stávajících pravidel Git ignorovaná; při předávání jinam přibalit důkazy samostatně. Diagnostiky nejsou přidané do běžné sady `tests/` a záměrně ověřují současné chybné chování. Po opravě je vhodné vytvořit skutečné regresní testy s opačným očekáváním.

| Kontrola v tomto auditu | Výsledek a meze |
| --- | --- |
| `node --test tests/*.test.ts` | **515/515**, bez přeskočených testů, 37,33 s; 61 testovacích souborů. [node-tests.log](../outputs/qa/project-audit-20261221/node-tests.log). |
| `pnpm check` | Úspěch. [check.log](../outputs/qa/project-audit-20261221/check.log). |
| `cargo test --offline --lib --manifest-path src-tauri/Cargo.toml` | **28/28** ve Windows, běh testů 6,58 s po kompilaci testovací knihovny. SQLite používá izolované databáze; žádné distribuční sestavení. Linuxových historických 29 testů není výsledek tohoto běhu; odlišná platforma má jiné podmíněné části. [rust-tests.log](../outputs/qa/project-audit-20261221/rust-tests.log). |
| UI skutečného `App` v Chromu | **26/26** kontrol na hlavní stránce a **25/25** v samostatném skutečném viewportu iframe **586 × 808**. Čísla zahrnují úspěšnou reprodukci F01; neznamenají 51 bezchybných funkcí. [browser-report.json](../outputs/qa/project-audit-20261221/browser-report.json). |
| Co UI průchod dělal | Ve všech čtyřech hrách zobrazení ručního hodu, kliknutí Zpět, cesta do Nastavení a návrat; kompaktní dialog hráčů; Shooter 1 / 2 / 4 / 8 hráčů s klávesnicí i bez; F01 s otevřeným skutečným dialogem. Nešlo o kompletní dohrání všech variant pomocí UI. |
| Shooter geometrie | V hlavním běhu karty **270 px**, v úzkém viewportu **277 px**; při stejném prostoru výška nezávisela na 1 / 2 / 4 / 8 hráčích ani klávesnici, šířka nejvýše **480 px**. Naměřený `font-family` skóre obsahoval `ScoreDisplay`. Hlavní skutečný viewport **1536 × 695**, testovací obal 1280 × 900; není to kontrola nativního Full HD okna. |
| Dialog hráčů | Naměřené Přidat / Hotovo **104 × 40**, osm základních řádků **64**, jména **16**, hledání **40 px**, i v úzkém viewportu. Ve hře sdílí stejné pravidlo `ui-button--fixed`; stav již přidaného hráče zde nebyl zvlášť překliknutý. Velikost avatarů 36 px potvrzena ve společném zdroji, nikoli samostatnou metrikou tohoto průchodu. |
| JSON roundtrip | Nová izolovaná kontrola všech čtyř aktuálních typů hry přes `MatchTracker` → exportní obálka → `decodeArchiveImport`. Rozsáhlejší opravy, revize a slučování ověřují stávající Node a Rust testy. |
| Izolované diagnostiky | F01, F02, čekající zápis hráčů / recorder, rušení hlasatele a selhání archivu při zavření F07 reprodukované samostatnými skripty uvedenými výše. Skutečné hráče ani uživatelský archiv neotevřely. |
| Existující balíčky | Znovu spočtené SHA256 Windows .32 EXE, Linux .34 DEB a TV .36 JS souhlasí s předáním: [artifact-hashes.json](../outputs/qa/project-audit-20261221/artifact-hashes.json). Žádný nový balíček ani nasazení. |
| Úklid | Vlastní QA karta zavřená a Vite na 1441 zastavený. Původní karty uživatele zachované. Bez změny Windows nastavení nebo uživatelských dat. |

Pomůcky: [diagnostics.ts](../outputs/qa/project-audit-20261221/diagnostics.ts), [pending-players.ts](../outputs/qa/project-audit-20261221/pending-players.ts), [caller-cancellation.ts](../outputs/qa/project-audit-20261221/caller-cancellation.ts), [failed-close.ts](../outputs/qa/project-audit-20261221/failed-close.ts), [browser.tsx](../outputs/qa/project-audit-20261221/browser.tsx), [audit-server.mjs](../outputs/qa/project-audit-20261221/audit-server.mjs). Server je jen místní vývojová pomůcka na `127.0.0.1:1441`, bez přenosu dat mimo počítač. První pokus uvnitř sandboxu nebyl z Chromu dostupný; ověřený běh použil povolený server mimo sandbox. První dílčí report `browser-report-observed.json` je historický, rozhodující je poslední `browser-report.json`.

## Pokrytí her a odolnosti

| Oblast | Co bylo prověřeno | Co z toho nelze vyvozovat |
| --- | --- | --- |
| X01 | Replay a bodování v `x01.ts`; BUST, zavření, dohrávající, další leg, rozhoz / opravy pořadí; `gameStore`, společný fyzický vstup, ruční dokončení, Zpět a boti. Testy zahrnují fixture reálných Board Manager 2.0 / 2.1 zpráv. Základní živý UI průchod nově zopakován. | Nebyla odehrána nová fyzická partie ani celý nový nativní UI zápas. |
| Cricket | `cricket.ts`, 3 bodování × 4 varianty, Cut Throat vítěz mimo vlastní tah, Hidden a botí cílení podle veřejných informací; store a rychlé navazující zprávy. Stávající sady znovu prošly. | Každá z 12 kombinací nebyla znovu ručně dohrána přes celé UI s TV. |
| Shooter | Losy, váhy bodů a BULL, pevné / náhodné limity, první šipka, pozdní vstup, timeout / feedback, opravy, Zpět, rozstřel; rušení a povolování časovačů. F01 potvrzena navíc. Geometrie nově včetně skutečného úzkého viewportu. | Místní úspěch nepotvrzuje výkon Cast hardwaru. F01 ukazuje mezeru mezi izolovaným testem návratu z pauzy a skutečným souběhem s terčem. |
| Killer | Varianty aktivace / útoku, přidělení čísla, 3 / 5 / 7 životů, obnova, vyřazení, střídání, otočení dalšího legu, opravy / Zpět, boti a TV projekce. Znovu celé příslušné sady včetně recovery; kontrola společných komponent. | Zůstává bez nové fyzické hry na terči a bez nového nativního UI dohrání zápasu. |
| Připojení | `LocalBoardClient`, epochy GET snapshotů ve `connection.ts`, detekce kalibrace a prázdného terče, stavové brány a buffery store. Stávající testy duplicit, oprav, reconnect a rychlých dalších hodů prošly. | Syntetické zprávy nenahrazují vytažení napájení terče ani přerušení skutečné Cast sítě. Nelze doplnit ztracené fyzické hody, které terč nikdy neodeslal. |
| PC–TV audio | Fronta Caller, zrušení / fallback přes `televisionAudio`, sestavení WAV a odvolání fetch / decode v `ReceiverAudio`, potvrzení `started` / konec a timeouty Rust relay. Testy znovu prošly, F04 doložena navíc. | Náhrady AudioContext neměří slyšitelnou plynulost nebo skutečnou latenci. |
| Data | Výpočty X01, kompletní replay čtyř her, revize a identita, retry fronty, transakční import, export, backup / reopen a oddělení náhledu od produkce. F02/F03/F05 ukazují mezery mimo hlavní archivní frontu, F07 její návaznost na zavření. | Reálný zaplněný disk, odpojený disk nebo usmrcení procesu při zápisu nebyly vyvolané. Test vrácené chyby není zkouška těchto poruch na skutečném OS. |

## Rizika a dosud neověřené oblasti

### R1 · Fyzický Chromecast 3: chrčení v klidu a trhání rulety

Jde o uživatelsky hlášený problém, nikoli místně reprodukovanou příčinu. Kód TV .36 stále načte / sestaví a dekóduje celý WAV před `node.start`; stahování samo o sobě tedy není průběžný stream uvnitř už spuštěného klipu. `ReceiverAudio` žádá `latencyHint: 'playback'`, cacheuje soubory a připravuje cvakání jednou. [src/cast/receiverAudio.ts:15](../src/cast/receiverAudio.ts#L15), [řádek 73](../src/cast/receiverAudio.ts#L73).

Starší důkaz [shooter-review/verification.json](../outputs/qa/shooter-review-20261221/verification.json) uvádí 55 místních kontrol se skutečnými WAV a změnu počtu aktualizací prstence 98 → 10. **Tento audit tato starší měření znovu neprovedl** a nevydává je za nový poslech TV. Kontrola lokálního artefaktu .36 nepotvrzuje, kterou verzi má dosud otevřenou fyzická relace.

Další fyzická zkouška má porovnat stejné číslo / jméno obou hlasů v klidu a při losování, zaznamenat přesnou sestavu host/receiver, čas události a pokud možno souběžný obraz a zvuk PC/TV. Odděleně sledovat prodlevu před klipem, výpadky uvnitř klipu a obraz. Místní prohlížeč ani receiver emulátor nemá být vydáván za výkonnostní model Chromecastu 3. Před tímto důkazem nedoporučuji další změnu vzorkování či zvukové architektury naslepo.

### R2 · Cena zachycení archivu roste s celým zápasem

`MatchTracker.capture` synchronně serializuje hru, kopíruje replay, přepočte projekci a projde všechny historické vstupy. [src/statistics/archiveTracker.ts:30](../src/statistics/archiveTracker.ts#L30). Backend následně pro každou přijatou revizi přepisuje projekční řádky: [src-tauri/src/statistics.rs:125](../src-tauri/src/statistics.rs#L125). UI statistik navíc načítá celý archiv po stránkách do paměti, i když historie na obrazovce má stránky po 25: [src/statistics/archiveStore.ts:29](../src/statistics/archiveStore.ts#L29).

Izolovaný Node benchmark zachycení jedné změny X01 po předchozím naplnění trackeru, 7 vzorků na délku, bez SQLite a UI:

| Potvrzených návštěv | Medián `capture` |
| --- | ---: |
| 100 | 2,52 ms |
| 1 000 | 15,61 ms |
| 5 000 | 102,80 ms |

Podklad a všechny vzorky: [diagnostics.json](../outputs/qa/project-audit-20261221/diagnostics.json). Záměrně dlouhá umělá partie samých minutí je platná, ale není reprezentativní běžný zápas. Časy jsou **místní Node**, nikoli Chrome / WebView / TV FPS. Dokládají škálování synchronní práce; nedokládají příčinu současného chrčení TV. Před optimalizací změřit běžně dlouhé a celovečerní zápasy v nativním hostu. Menší následná změna může oddělit dávkování trvalého zápisu a opakované odvození nezměněných historických částí, při zachování oprav a Zpět.

### R3 · Chybí opakovatelná úplná zkouška vydaných aplikací

Node a Rust mají silné pravidlové pokrytí, ale nejsou automatickým průchodem kompletní nativní aplikace, fyzického terče a veřejného receiveru. Nový průchod tohoto auditu ověřil zdrojový React v Chromu se skutečným DOM a několika simulovanými vstupy; nespustil aktuální zdroje uvnitř nového EXE. Dostupná okna Windows při zahájení neobsahovala Šipky. Existující produkční EXE nebylo použito pro umělé zápasy, aby se nesáhlo na skutečný archiv a profily.

Pro další opravy uchovat malou přenositelnou sadu se scénáři: všechny hry ručně i fyzickými snapshoty → oprava poslední šipky → Zpět přes tah / leg → dialog / návrat → boti → výsledek / odveta; speciálně F01. Odděleně fyzická zkouška rozpojení TV a terče během hlášení. Současné dočasné pomůcky v `.test-tmp` a `outputs` nejsou samy CI bránou.

### R4 · Udržovatelnost a vydávání

Replay enginy, `BoardGameInput`, `VisitCompletion`, `BotRunner`, sdílené scoreboardy a `game-appearance.css` jsou dobrý základ. Ve čtyřech store ale zůstávají různé kombinace rušení, bufferování, pauz a hlášení. F01 a F04 doporučuji nejdřív opravit lokálně s konkrétní regresí; teprve poté případně sjednotit malý společný mechanismus. Není podklad pro hromadný redesign nebo výměnu enginů.

Závislosti mají JS i Cargo lockfile; v tomto auditu se nic neaktualizovalo ani neinstalovalo. **Nebyla provedena živá kontrola aktuálních bezpečnostních advisories ani úplný bezpečnostní audit.** Windows testy neposuzují linuxovou větev aktualizátoru. Linuxový release skript spouští Rust a Node kontroly; TV workflow při zdrojovém sestavení dělá `build:cast` a u připraveného artefaktu kontroluje checksumy, nikoli celou funkční sadu. Přidání malé TV regresní brány je vhodná následná úloha. [release-linux.sh:9](../scripts/release-linux.sh#L9), [cast-pages.yml:27](../.github/workflows/cast-pages.yml#L27).

## Stav zdrojů vůči balíčkům

- **Zdroje 0.1.36**, všechna verzovací místa package / Tauri / Cargo / položka sipky v Cargo.lock / HTML souhlasí. Audit je nezměnil.
- **Místní Windows 0.1.32** a **vydaný Linux 0.1.34** jsou záměrně starší než TV. SHA256 existujícího EXE a DEB znovu souhlasí s předáním. Starší Windows .32 podle předání neobsahuje později přidaný SQLite archiv; test této archivní implementace zde proběhl ve zdrojích / testovací knihovně.
- **TV 0.1.36**: místní JS artefakt znovu ověřen; veřejné nasazení bylo naposledy doloženo předchozí relací v [pages-verification.json](../outputs/tv/0.1.36/pages-verification.json) a [source-handoff.json](../outputs/tv/0.1.36/source-handoff.json). Audit nyní znovu neověřoval internetové nasazení ani fyzickou relaci zařízení.
- Nebyl proveden instalační ani distribuční build, nasazení, push, tag nebo změna verze. Kompilace Rust testovací knihovny není nové vydání. Případné další sestavení musí mít nejméně **0.1.37** a samostatný pokyn uživatele.

## Doporučené malé skupiny následných oprav

1. **Pauza Shooteru (F01):** oprava brány, automatická regrese na úrovni store i UI; statistiky, Nastavení, potvrzení odchodu, člověk → člověk / bot. Zachovat délku limitů, geometrii a společné vykreslení.
2. **Ochrana profilů a zavírání (F02, F03, F05, F07):** ztrátový parser a zachování originálu; společné vyčkání na profily, archiv a diagnostický závěr, při neúspěchu zachování aktivní hry. Testy pomalého / odmítnutého zápisu a více dávek; bez testování na skutečných hráčích.
3. **Rušení hlasových operací (F04):** oddělit hlas od efektů, vyřešit aktivní i čekající Promise na PC / TV, pozdní dokončení po vypnutí a změnu hlasu. Fyzickou příčinu chrčení řešit samostatným měřením R1.
4. **Návody a opakovatelnost (F06, R3, R4):** opravit aktuální stav README / herního návodu, vybrané diagnostické scénáře přenést do trvalého testování, doplnit malou TV CI bránu.
5. **Výkon dlouhé relace (R2):** nejprve nativní profilování s realistickými daty, poté omezená optimalizace archivních projekcí. Samostatně měřit fyzický Chromecast; neodvozovat jeho FPS z tohoto benchmarku.

Tyto skupiny lze vyvíjet a ověřovat postupně bez průběžného balení. Tento audit žádnou z uvedených oprav neprovedl.
