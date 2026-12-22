# Archiv her a statistiky hráčů

Implementace ve zdrojích, aktualizováno 22. 12. 2026. Tato etapa nevytváří distribuční build ani nemění verzi. Výchozí návrh: [navrh-statistik-hracu.md](navrh-statistik-hracu.md).

## Co je hotové

- Průběžný archiv **X01, Cricketu, Shooteru a Killeru** v nativní SQLite, včetně rozpracovaných / předčasně ukončených her, pravidel, sestavy a náhodných seedů.
- Stabilní UUID zápasů, samostatná ID odvet, revize, opravy / Zpět, znovuotevření dříve dokončené hry opravou a ochrana před duplicitními / opožděnými zápisy.
- Samostatné časy prvního přijetí a poslední změny jednotlivých vstupů a jejich ID; původ terč / ruční / bot, nebo výslovně neznámý původ. Potvrzení návštěvy tyto identity zachovává.
- Sekce **Statistiky** a vstup z ikony statistik ve správě konkrétního hráče. Společný profil se záložkami Přehled / Vývoj / Rekordy / Historie pro X01. Ostatní režimy mají základní dlouhodobý Přehled s denním vývojem, Historii a rozkliknutí zápasu.
- X01: odehrané / vyhrané / prohrané zápasy, legy, tréninky a aktivita; vážené průměry na jednu / tři šipky a prvních devět; vlastní nejlepší / nejhorší zavřené legy, průměr / medián šipek do zavření; náhozy, histogram, 180; zavření a využití příležitostí Double Out; BUST, nulové návštěvy, minutí, segmenty; denní vývoj, předchozí období, soupeři a porovnání dvou hráčů.
- Filtry startovního skóre, zavírání, limitu kol, dohrávajících, soupeře, samostatného tréninku a botů; období a posledních 10 / 50 / 100 dokončených legů. Historie navíc filtruje stav a stránkuje po 25 hrách.
- Rekord vede na konkrétní archivovaný leg a jeho hody. Doplňková historie X01 zpřístupňuje rozhozy, zrušení, ruční rozhodnutí a potvrzené opravy pořadí. Tyto události nezkreslují herní průměry.
- Úplný export historie všech her do JSON, ověřený slučovací import v nativní aplikaci s automatickou zálohou před změnou, konzistentní SQLite záloha a CSV export právě vybraných legů X01.

## Uložení a ochrana dat

Živá databáze je `app_local_data_dir()/statistiky.sqlite3`, na běžném Windows `%LOCALAPPDATA%/cz.sipky.app/statistiky.sqlite3`. Tauri **dev** používá podadresář `development`; rozlišení přes `tauri::is_dev()`, nikoli přes `debug_assertions`, protože dosavadní přenosná distribuční EXE jsou debug sestavení s vloženým produkčním frontendem. Skutečná cesta je viditelná v sekci Historie a zálohy.

Dosavadní `Dokumenty/Sipky/hraci.json` zůstává registrem profilů. Archiv má vlastní snapshot účastníků a propojení přes stabilní ID. Přejmenování neslučuje / nerozděluje výsledky; odstranění živého profilu nekaskáduje do historie. Odstraněný hráč zůstane dostupný v archivním výběru.

Rust používá `rusqlite 0.32.1` s `bundled` a `backup`. SQLite se přibaluje do nativní aplikace, uživatel neinstaluje databázový server. Schéma **2**, formát záznamu **1**, metodika projekcí **1**. Tabulky:

- `matches`: celý autoritativní replay i konečná aktuální projekce, pravidla, verze, ID / relace, revize, časy a stav.
- `match_players`: historické snapshoty, pořadí a index podle ID hráče.
- `legs`, `visits`, `darts`: dotazovatelné odvozené projekce s cizími klíči; rozhozové vstupy a rozhodnutí jsou zachované také v úplném replay, který je pro obnovu autoritativní.
- `match_changes`: úsporný audit nahrazených / odebraných vstupů a změn stavu mezi revizemi, které dosáhly databáze; běžné přidání šipky nekopíruje celý starý zápas. Při sloučení čekajících revizí se mezilehlé neuložené revize neuchovávají.
- `match_reviews`: vratné označení zápasu pro výkonnostní statistiky, včetně důvodů a historie událostí; nezávislé na revizi hry.
- `schema_migrations`: provedené migrace. Novější neznámé schéma se odmítne bez přepsání; migrace jsou atomické. Před změnou existujícího schématu 1 na 2 se vytváří konzistentní záloha.

Jedna backendová connection pod mutexem, zápisy mimo hlavní vlákno přes `spawn_blocking`, SQLite WAL / synchronous FULL / foreign_keys ON / busy timeout. Celá revize a přepis projekcí jsou v jedné transakci. Shodná revize se neopakuje; starší nepřepíše novější; kolize identity nebo jiný obsah stejné revize hlásí chybu. Režim existujícího zápasu nejde přepsat.

Frontend má společnou frontu. Zachová poslední neuloženou revizi každého zápasu a při chybě zobrazí oznámení s možností opakovat zápis. Nepřepisuje databázi prázdnou historií. Běžící hra si zachovává potvrzení ukončení. Hodiny / animace Shooteru ani TV snapshoty nejsou důvodem k zápisu.

Ve zdrojích po auditu z 21. 12. 2026 zavření čeká na profily hráčů, archiv i celou frontu diagnostického JSONL, včetně právě rozpracované dávky. Konec zápasu se pro archiv připraví vratně: při chybě zápisu nebo destrukce okna zůstane skutečná aktivní hra dostupná a novější aktivní revize nahradí připravené ukončení. Desetisekundový limit uvolní neúspěšné zavírání; pozdní dokončení starého zápisu okno samo nezavře. Tyto navazující opravy ještě nejsou v novém distribučním balíčku.

Archiv zůstává historií; tato etapa automaticky neobnovuje rozehraný zápas do aktivní hry. Záznam rozehrané hry z jiné relace je označen **Nedokončeno v jiné relaci**, nikoli bez důkazu jako prohra nebo jistý pád. Více současně otevřených aplikací si navzájem nemaže rozehrané zápasy.

## Metodika X01

Výkonové agregace jsou z dokončených legů, i pokud šlo o nekonečnou nebo později ukončenou hru. Bilance zápasů zahrnuje jen dokončené hry více hráčů. Aktivita evidovaných hodů zahrnuje také nedokončené legy; zadaný ruční hod není důkaz fyzického hodu. Samostatné tréninky mají vlastní počet a nevytvářejí výhry v bilanci zápasů.

Průměr na tři = uznané body / započtené šipky × 3. Zůstává stávající herní konvence: potvrzená nezavírací návštěva se počítá třemi šipkami, včetně předčasného BUST / předání; vlastní zavírací návštěva skutečným počtem. Počet skutečně evidovaných vstupů je oddělený. Celkový průměr je vážený přes šipky, nikoli průměr průměrů zápasů. Prvních devět znamená první tři vlastní návštěvy, případně méně při dřívějším zavření.

Nejlepší / nejhorší zavřený leg vyžaduje vlastní regulérní checkout. Druhý dohrávající může mít vlastní rekord zavření, ale není vítězem legu. Rozhoz může určit výhru, nikoli vytvořit checkout či rekord šipek do zavření. Nejlepší / nejslabší legový průměr zahrnuje vlastní výkon v dokončených legech i bez vlastního zavření; chybějící návštěvy nemají uměle nulový průměr.

Sloupce 60+ / 100+ / 140+ / 170+ se překrývají, přesně 180 je samostatný nejvyšší práh. Histogram má nepřekrývající se pásma. BUST má uznané skóre 0. Zavření je součet závěrečné návštěvy, ne hodnota posledního doublu.

Příležitost Double Out = evidovaná šipka se zůstatkem 2, 4, …, 40 nebo 50 před hodem. Jde o transparentní konvenci podle zůstatku, nikoli o odhad zamýšleného cíle. Ukazuje se počet zavření i příležitostí; bez příležitostí pomlčka. Při Single Out nebo smíšeném zavírání se toto procento nezobrazuje.

Rekordy pro porovnatelnost filtrovat podle stejných pravidel; smíšený výběr je označen. Den vývoje odpovídá začátku zápasu, protože přesné aktivní trvání / dělení zápasu přes půlnoc tato etapa neměří. Počet hráčů, boti a soupeř zůstávají dohledatelní v sestavě.

## Zálohy a přenos

Ve zdrojích od 22. 12. 2026 je oddělená **Záloha hráčů a nastavení** v Nastavení. Přenáší ID / profily a uživatelské volby zvuku, zobrazení a automatiky; nenahrazuje export historie. Adresa terče, připojení TV a poslední sestava se nastavují na novém počítači zvlášť. Obnova ukáže náhled přidaných / změněných / odebraných profilů, různá ID podle jména neslučuje. Ve výchozím stavu slučuje podle ID; nahrazení celé evidence je výslovná volba a při poškozeném registru povinná. Před obnovou se původní `hraci.json` včetně poškozeného obsahu ukládá do `zalohy`; chyba zálohy změnu zastaví. Předchozí rozpoznané profily / volby lze následně exportovat z panelu. Obnova během hry je zablokovaná. „Znovu načíst hráče“ umožňuje opakovat načtení po vnější opravě souboru bez restartu.

- **Exportovat historii**: JSON se všemi čtyřmi režimy a úplným podkladem. **Exportovat vybrané legy CSV**: filtrované dokončené legy X01 pro tabulkový procesor, s českými desetinnými čísly a ošetřením textu proti interpretaci jako vzorce.
- **Obnovit z JSON**: dostupné v nativní aplikaci. Nejprve frontend ověří formát, pravidla, hráče, hody a shodu projekce s replay. Backend udělá zálohu současné databáze a celý slučovací import provede v jedné transakci. Existující zápasy nezmizí; stejná ID / revize se neduplikují. Konflikt import odvolá. Limit importu 128 MiB, jednoho záznamu 32 MiB.
- **Vytvořit zálohu SQLite**: konzistentní online backup do `Dokumenty/Sipky/zalohy` (dev do `development`). Název s UUID nepřepisuje starší zálohy. Zkopírování samotného živého souboru při WAL není doporučený způsob zálohy.
- Úplná SQLite záloha je pro ruční obnovu při zavřené aplikaci: nejprve bezpečně zachovat současnou databázi včetně případných WAL / SHM, teprve potom umístit zvolenou ověřenou kopii do cesty zobrazené aplikací. Pohodlná obnova v rozhraní používá JSON. SQLite nesynchronizuje několik počítačů automaticky.
- Původní diagnostické logy se neimportují jako úplné zápasy. Historie se sbírá od zavedení této funkce; starší výsledky nevzniknou zpětně.

## Prohlížeč a ověření

Vývojový prohlížeč má samostatný IndexedDB archiv `sipky.statistics.preview.v1` a jasné oznámení o oddělení od Windows dat. Nativní aplikace nikdy tiše nepřejde na localStorage / IndexedDB při chybě SQLite. Node testy bez DOM mají izolované paměťové úložiště.

Automatické kontroly: `pnpm check`, `pnpm test`, `cargo test --offline --lib --manifest-path src-tauri/Cargo.toml` a `git diff --check`. Výsledky posledního běhu a meze nativní kontroly jsou v `PREDANI.md`. `tests/statistics.test.ts` pokrývá ručně spočítané zápasy, BUST, prázdné návštěvy, další dohrávající, rozhozy, opravy, filtry, okna legů, retry a export. `tests/fixtures/statistics-archive.json` je sdílený skutečný TypeScript payload všech čtyř her pro ověření Rust / SQLite roundtripu.

Nativní jednotkové testy používají vlastní dočasné databáze; skutečná uživatelská data se při nich neotevírají. Izolovaný prohlížeč ověřuje skutečné zdrojové komponenty nad kontrolní historií, nikoli nově sestavené EXE. Bez distribučního buildu nelze tuto kontrolu vydávat za ověření nového rozhraní v běžící nativní aplikaci.

## Načítání a zápis po výkonnostním auditu — pouze zdroje, 22. 12. 2026

- Statistiky nejprve čtou po 50 malých katalogových záznamech: hráče, pravidla, výsledky a označení, bez šipek / replaye / vstupních metadat. Katalog slouží společnému výběru identit, variant, období a stránkám Historie po 25 řádcích. Historie tak nevyžaduje načíst úplné zápasy. Katalog je úplný, jeho velikost dále roste s počtem zápasů.
- Agregace si vyžádá projekce pouze vybrané hry / identity a časového rozsahu. X01 zahrne také období potřebné pro předchozí srovnání a případného druhého hráče. Úplný replay se čte podle ID až pro Podrobnosti; JSON export záměrně čte vše. Přepnutí filtrů / režimu / odchod zruší další stránky čtení; rozpracovaný nativní dotaz může doběhnout, jeho výsledek se už nezobrazí. Čtení zachovává bariéru neuložených zápisů.
- Agregace jsou navázané na své vstupní podklady a filtry, nikoli každé překreslení stránky. Historie používá samostatný výběr bez výpočtu výkonu, včetně oken posledních legů a vyřazených her. Označení obnoví katalog i statistické podklady nezávisle na revizi hry. CSV je dostupné i z Historie a dopočítá vybranou výkonnost až na vyžádání.
- SQLite dál používá schéma **2**; nové filtrované dotazy využívají stávající indexy. Zápis atomicky aktualizuje úplný replay / revizi / audit, ale ponechá stejné projekční řádky a zapisuje pouze změněné či přidané návštěvy / šipky / legy / hráče. Zpět odstraní chybějící konec, oprava porovnává i ovlivněné pozdější výsledky. Stejná revize zůstává idempotentní, konflikt se odmítne.
- Pouze oddělený **browserový náhled IndexedDB** přechází z verze 1 na 2: při jediné transakci přidá katalog a index data, původní záznamy ponechá. Nové hry a označení aktualizují katalog současně s plným záznamem. Toto není změna uživatelské SQLite databáze.
- Herní API vytváří neměnné verze hry. Tracker využívá tento kontrakt pro opakované snímky potvrzených vstupů a metadat; UI mu předává již spočtený stav. Starší archivní snímky zůstávají oddělené od živých vstupů. Úplný replay / jeho serializace a výpočet velmi dlouhé hry stále mají lineární náklady; nejde o nekonečně velký archiv s konstantní dobou zpracování.

## Další etapa (rozšíření statistik)

Podrobnější rekordy a porovnání Cricket / Shooter / Killer, aktivní čas hry a reakční časy, zamýšlené cíle pro přesnou úspěšnost doublů a případná synchronizace zařízení. Rozšíření schématu / výpočtů musí mít migraci / verzi a respektovat uložené historické podklady.

## Dotažení funkčního auditu — pouze zdroje, 22. 12. 2026

- Profil začíná celkovým výběrem skóre / zavírání. „Zrušit filtry“ odstraní omezení pravidel / období / soupeře / botů; smíšené metodiky jsou dál označené. Stejnojmenné identity mají v nabídkách rozlišující označení a ID. Nejde o slučování historie.
- Archiv Killeru používá stejný obsah jako živé statistiky: výběr čísla, aktivaci, poškození jednotlivých soupeřů, obnovu životů i vyřazení.
- Detail všech čtyř her umožňuje **vratné vyřazení z výkonnosti** s důvodem a vrácení. Historie označení je oddělená od revizí hry, takže nové hody / Zpět ji nesmažou. Původní replay se nemění. Čtení a bezpečné zavírání čeká také na ruční označení / import / zálohu; odmítnutá ruční operace neodstaví mezitím přijaté herní hody. Zápas zůstává v Historii i úplném JSON; souhrny, vývoj, rekordy, porovnání a CSV výkonnosti ho vynechají. Obnova staršího exportu nemaže novější označení; import slučuje události podle ID, konflikt obsahu odmítne.
- SQLite má **schéma 2** s tabulkou `match_reviews`. Před migrací existující databáze 1 se vytvoří konzistentní `pred-migraci-v2-<UUID>.sqlite3` vedle databáze. Chyba zálohy migraci zastaví. Starší aplikace, která zná pouze schéma 1, databázi 2 odmítne; pro návrat se používá zachovaná záloha, nikoli ruční snížení `user_version`. Formát her a výpočtů zůstává 1; označení je volitelný doplněk exportu.
- Cricket / Shooter / Killer mají základ dlouhodobého profilu: hry, soutěžní výhry, dokončené legy podle režimu, denní vývoj, filtr variant / období / botů / sóla a samostatnou Historii. MPR Cricketu je vážený přes značky a započtené šipky dokončených legů; Killer počítá životy, obnovu a vyřazení z dokončených legů bez výběru čísla. Shooter používá zásahy / všechny pokusy dokončených her včetně timeoutu a přeskočení; rozstřel není pokusem na cíl. Sólo nevytváří soutěžní výhry, sdílené výhry jsou označené. Různé varianty pravidel je pro srovnání nutné filtrovat.

Podrobné ověření a limity viz aktuální `PREDANI.md` a `docs/audit-funkcionality.md`. Toto není údaj o schopnostech starého Windows .32 EXE ani oznámení nového vydání.
