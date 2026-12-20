# Návrh dlouhodobých statistik hráčů

20. 12. 2026. Původní návrh podle zdrojového kódu a dohledané dokumentace. Navazující první etapa (SQLite archiv všech her a podrobný profil X01) je nyní implementovaná ve zdrojích; skutečný rozsah a metodika jsou v [statistiky-hracu.md](statistiky-hracu.md). V této etapě bez distribučního buildu; další herní profily zůstávají návrhem.

## Doporučení a současný stav

Jedna společná historie zápasů, samostatné metriky pro X01 / Cricket / Shooter / Killer. SQLite v nativní aplikaci, společné čisté výpočty v TypeScriptu. Uchovat úplný podklad pro opakovaný výpočet včetně oprav a pravidel; samotné průběžně navyšované součty nestačí.

Ověřeno ve zdrojích:

- `src/components/GameStatisticsContent.tsx`: X01 má legy, body, šipky, průměr na tři a průběh aktuálního zápasu. Cricket MPR, zásahy, body, šipky a průběh. Shooter body, pokusy, šipky, úspěšnost a cíle / hody.
- `src/components/KillerStatistics.tsx`: legy, odebrané životy, vyřazení, šipky a průběh aktuálního zápasu.
- Herní logiky dopočítávají stav z historie vstupů; přirozený základ pro přepočet archivu. Náhodné varianty potřebují zachovat seed, verzi pravidel a ideálně skutečně vylosované hodnoty.
- V `src/game/*Store.ts` je herní stav v paměti. Funkce ukončení jej zahazují. Parser starého formátu v `gamePersistence.ts` není archiv; stará rozehraná hra se záměrně odstraňuje.
- `src/players/players.ts` ukládá hráče se stabilními ID přes Rust do `Dokumenty/Sipky/hraci.json`; vývojový prohlížeč používá localStorage. Rust má při nedostupnosti Dokumentů záložní cestu v aplikačních datech.
- `src/recording.ts` zaznamenává diagnostický provoz a metadata. Nejde o spolehlivou náhradu databáze konečných opravených výsledků se stabilními ID.
- V prohlédnutém `package.json` ani `src-tauri/Cargo.toml` není SQLite knihovna.

## Umístění v aplikaci

- Nová položka **Statistiky** v hlavní navigaci: volba hráče a herního režimu, srovnání hráčů a historie zápasů.
- Ze sekce **Hráči** dostupný profil se stejným přehledem. Zachovat názvy Upravit / Podrobnosti a schválenou kompaktní geometrii seznamu.
- Profil: **Přehled / Vývoj / Rekordy / Historie**. První obrazovka jen hlavní výsledky; podrobné tabulky až níže nebo v dalších záložkách.
- Období Celkem / Dnes / 7 dní / 30 dní / Rok / Vlastní a posledních 10 / 50 / 100 dokončených legů. U metrik ukázat velikost vzorku.
- Filtry pravidel, soupeře, hry proti botům, samostatného tréninku a ukončených / nedokončených her. Pro trendy srovnat předchozí stejně dlouhé období nebo předchozí stejný počet legů.
- Kliknutí na rekord vede na zápas, leg a hody. Stávající statistiky přímo ve hře zůstávají zaměřené na aktuální partii.
- Vzhled ze společných komponent a stylu X01; nepřidávat přeplněné statistiky do hráčských panelů během hry.

## X01

| Oblast | Navrhované údaje |
| --- | --- |
| Výsledky | Dokončené zápasy, výhry / prohry / případné remízy, procento výher, odehrané a vyhrané legy, samostatné tréninky |
| Aktivita | Herní dny, evidované fyzické hody, započtené šipky, bodový součet; aktivní čas až po zavedení měření |
| Průměry | Celkový průměr na tři, PPD, průměr prvních devíti šipek, legové průměry a vývoj v čase |
| Legy | Nejlepší / nejhorší zavřený leg podle počtu započtených šipek, průměrný a mediánový počet šipek na vlastní zavření, deset nejlepších legů |
| Náhozy | Nejvyšší nához, počty 60+ / 100+ / 140+ / 170+ / přesně 180, četnost na leg i na 100 návštěv, histogram skóre návštěv |
| Zavírání | Nejvyšší a průměrné zavření, počty zavření 100+, zavření jednou / dvěma / třemi šipkami, příležitosti na zavření a jejich využití |
| Chyby | Počet a podíl BUST návštěv, nulové návštěvy, minutí, rozdělení zaznamenaných zásahů podle segmentů |
| Soupeři | Vzájemná bilance zápasů a legů, průměry proti konkrétnímu soupeři, oddělené výsledky proti botům |

### Definice, které je nutné dodržet

1. **Nejlepší / nejhorší leg** = nejméně / nejvíce započtených šipek do vlastního regulérního zavření. Nezavřený leg do těchto rekordů nevstupuje. Zavření na druhém či dalším místě je vlastní dokončení, ale není to vyhraný leg.
2. **Průměr na tři** = `3 × součet uznaných bodů / součet započtených šipek`. PPD = stejný podíl bez násobení třemi. Dlouhodobý průměr počítat ze součtů, nikoli prostým průměrem zápasových průměrů. BUST přispěje nulou bodů.
3. **Započtené versus skutečné šipky:** nynější X01 přidá za dokončenou nezavírací návštěvu tři šipky, i při dřívějším BUST / předání. Vlastní zavírací kolo podle skutečného počtu. Uchovat oba počty a metodiku verzovat; archiv nesmí potichu změnit stávající herní průměr. Počet zadaných šipek není bez informace o původu vždy zaručený počet fyzických hodů.
4. **Prvních devět:** první tři vlastní návštěvy každého legu, s uznaným skóre a stejným počítáním šipek jako herní průměr. Při dřívějším vlastním zavření jen šipky do zavření. Výsledek přepočítat na tři. Podklad po šipkách i návštěvách umožní definici přezkoumat.
5. **Náhozy:** sloupce se znaménkem + jsou překrývající se prahy. 180 tedy přidá jeden i do 60+, 100+, 140+ a 170+. Histogram naopak má nepřekrývající se intervaly 0–59 / 60–99 / 100–139 / 140–169 / 170–179 / 180. U BUST je uznané skóre 0, ne součet trefených segmentů.
6. **Zavření** je uznané skóre celé závěrečné návštěvy: T20 T20 D20 = zavření 160. Poslední zásah D20 je jiný údaj. Zavření 100+ nezaměňovat s libovolným náhozem 100+.
7. **Úspěšnost příležitostí na zavření** pro Double Out lze odvodit jako počet zavření / počet evidovaných šipek, před nimiž zbývalo 2, 4, …, 40 nebo 50. Jde o výslovně popsanou konvenci podle zůstatku. Samotný zásah neprozradí zamýšlený cíl; nelze tuto metriku vydávat za přesnou úspěšnost úmyslných pokusů o double. Přesné pokusy na konkrétní double vyžadují zaznamenání zamýšleného cíle. Ukázat čitatel i jmenovatel; bez příležitostí pomlčku.
8. **Rozhoz** může určit výhru, ale nevytvoří regulérní zavření ani rekord délky zavřeného legu. Rozhozové šipky nemíchat do průměru X01. Ruční rozhodnutí výsledku obdobně označit.
9. 301 / 501 / další starty a Single Out / Double Out mají oddělené rekordy. Uchovat limit kol, počet dohrávajících, pořadí a nekonečný režim. Kombinovaný přehled viditelně označit jako smíšená pravidla.
10. U nezavřených vlastních legů zobrazit zvlášť zůstatek a průměr při skončení. Nejhorší legový průměr vyhodnocovat v dokončených legech, nikoli po jednom nedokončeném hodu.

Průměr před sestupem do zavírací fáze je vhodný do další etapy: přesně určit mez a zacházení s návštěvou, která ji překročí. U Single Out nemá hranice 170 stejný význam jako u Double Out.

## Ostatní hry

| Hra | Hlavní metriky | Co oddělovat |
| --- | --- | --- |
| Cricket | Zápasy a legy / výhry, MPR, úvodní MPR, návštěvy s 5 / 6 / 7 / 8 / 9 platnými značkami, White Horse, vlastní / rozdané / obdržené body podle režimu, nejrychlejší vlastní dokončení, zásahy podle cíle | Classic / Low / Random / Hidden a Standard / Cut Throat / No Score; skutečná cílová čísla |
| Shooter | Zápasy a výhry včetně sdílených výsledků, body, body na pokus, správné zásahy / všechny pokusy, zvlášť fyzická minutí / vypršení času / vynechání, nejlepší série, úspěšnost podle cíle a limitu | Classic / po šipce, na kola / závod, délka hry a časová pravidla včetně verzí náhodných limitů a spuštění času |
| Killer | Zápasy a legy / výhry, odebrané a ztracené životy, vyřazení soupeřů, vlastní zásahy se ztrátou života, šipky do aktivace, aktivace, účinné útoky na počet šipek po aktivaci | Easy / Classic / Double, 3 / 5 / 7 životů, náhodné přidělení / výběr hodem, počet hráčů |

- Cricket: značka znamená platný zásah potřebný k zavření nebo bodování. White Horse: tři různé platné cíle trefené triplem, na nichž hráč před návštěvou neměl značku. MPR Hidden nesrovnávat bez filtru s běžnou variantou.
- Současný Cricket obdobně počítá předané nezavírací kolo jako tři šipky. NDA popisuje MPR podle skutečně hozených šipek; rozdíl musí být viditelný v metodice. Uchovat oba počty.
- Shooter: timeout nemusí znamenat hozenou šipku. Počet pokusů nesmí přepsat počet fyzických hodů. Rekord celkových bodů jen v rámci stejné délky / pravidel, napříč délkami nabídnout body na pokus. Doplňkový rozhoz oddělit.
- Killer: metriky přizpůsobit našim pravidlům. Autodarts má jinou variantu; získané životy nepřenášet mechanicky. Výběr čísla oddělit od herních šipek. Počet hráčů ovlivňuje délku a počet možných vyřazení.
- Reakční časy, aktivní dobu nebo přesnost cílení neslibovat bez měření. Souřadnice zásahů jsou volitelné; chybějící údaje mají být null, ne nula.

## SQLite a umístění dat

SQLite odpovídá lokální desktopové aplikaci: nepotřebuje samostatně instalovaný databázový server, umí transakce, indexy a dotazy podle hráčů / období / pravidel. JSON nechat pro export a dosavadní seznam hráčů během první etapy; localStorage nevolit pro jedinou kopii dlouhodobé historie.

**Navržená živá databáze:** `app_local_data_dir()/statistiky.sqlite3`, na běžném Windows `%LOCALAPPDATA%/cz.sipky.app/statistiky.sqlite3`. Cestu získat přes Tauri; nevázat ji na složku EXE nebo číslo vydání. Přenosný EXE tak při výměně verze nepřijde o archiv. Vývoj a testy musí mít oddělenou databázi.

Dokumenty mohou být přesměrované do OneDrive či na síť. Proto doporučuji živou databázi v místních aplikačních datech a konzistentní přenosné zálohy v `Dokumenty/Sipky/zalohy`. Společná místní nesynchronizovaná datová složka je možná alternativa po ověření skutečné cesty. Neznamená to automaticky přesouvat stávající uživatelská data.

**Přístup:** úzká vrstva Rust příkazů přes `invoke`, jedna řízená fronta zápisů a SQLite knihovna s přibaleným enginem. Rozhraní pro uložení / výpis / detail zápasu a zálohu; React neřeší cestu souboru a přepis více tabulek.

Oficiální `tauri-plugin-sql` je alternativa s podporou SQLite a migrací. Dokumentace uvádí relativní cestu vůči AppConfig, tedy ne automaticky navrženou AppLocalData. Konkrétní knihovnu, kompatibilitu s Rust toolchainem a výslednou cestu ověřit při implementaci. SQLite zatím nepřidáno.

### Logický model

| Entita | Obsah |
| --- | --- |
| matches | UUID, hra, časy UTC a lokální časový kontext, stav rozehraná / dokončená / ukončená / přerušená pádem, pravidla, verze aplikace / pravidel, aktuální revize |
| match_players | ID ze současného seznamu, pořadí, jméno / avatar při zápase, člověk / bot a obtížnost; historický účastník přežije odstranění profilu |
| match_revisions | Verzovaný úplný podklad pro replay: pravidla, účastníci, seedy, vylosované hodnoty, vstupy / ruční rozhodnutí, opravy a doprovodná metadata |
| legs + player_legs | Stav a důvod konce legu, vlastní zavření / vítěz / rozhoz, umístění a časy |
| visits + darts | Hráč, leg, návštěva, pořadí šipky, zásah, zůstatek, uznané skóre, BUST, cíl, časový limit a timeout / skip, původ vstupu, volitelné souřadnice / čas |
| schema_migrations | Verze schématu a migrace |

Autoritou pro přepočet je úplný verzovaný replay podklad. Tabulky legů / návštěv / šipek jsou jeho dotazovatelné odvozené projekce a při změně revize se aktualizují ve stejné transakci. Oprava nevytvoří další zápas či další 180. Není nutné navždy ukládat kompletní kopii každého úhozu; lze ponechat aktuální úplný podklad a úsporný audit oprav. Časy, původ a identitu hodů začít zachycovat při vstupu, z dnešních polí Dart[] je zpětně přesně nezískáme.

Indexy pro účastníka / zápas, čas / režim a pořadí legů / návštěv / šipek. UUID a unikátní klíče zabrání duplicitám. Revize ochrání před pozdním přepsáním novější opravy starším asynchronním zápisem. Souhrnné cache až při naměřené potřebě a s verzí výpočtu.

### Životní cyklus a spolehlivost

1. Při startu založit UUID a snapshoty hráčů. Označit hru proti botům a samostatný trénink.
2. Ukládat průběžně po přijatém vstupu, potvrzení návštěvy a opravě, nikoli až při výhře. Shooter neukládá každý tick hodin ani snímek TV.
3. Replay a projekce měnit atomicky, zápisy serializovat. Starší revizi po novější odmítnout. Chybu uložení zobrazit a umožnit opakování; nepředstírat úspěch a nezahodit původní databázi.
4. Odveta má nové UUID. Undo, oprava, připojení terče nebo opakovaný callback nesmí duplikovat výsledky. Dokončení i jeho odvolání opravou musí být idempotentní.
5. Uchovat i předčasně ukončené a po pádu nalezené hry. Výchozí bilance zápasů jen z dokončených soutěžních zápasů. Dokončené legy z nekonečné či později ukončené hry mohou patřit do legových statistik s viditelnou metodikou; nedokončený leg výchozí výkonové souhrny neovlivní. Aktivitu skutečných hodů lze ukazovat za všechny stavy samostatně.
6. Nekonečný režim nemá uměle přiděleného vítěze zápasu. Jeden hráč získává tréninkové výsledky, ne automatické soutěžní výhry. Nerozhodnutý / sdílený výsledek neoznačit za prohru.
7. Propojit přes ID hráče, ne jméno či index sestavy. Přejmenování nerozdělí historii; odstranění profilu nesmaže zápasy. První etapa ponechá správu profilů v hraci.json a archivní snapshoty v SQLite, bez druhého editovatelného registru hráčů.
8. Staré diagnostické logy automaticky nevydávat za úplné zápasy: úplnost oprav, identity a pravidel se musí prokázat. V profilu uvést datum začátku spolehlivého sběru.
9. Záloha přes SQLite backup API či jiný ověřený konzistentní postup. Při WAL nestačí libovolně kopírovat jen hlavní soubor za běhu. Automatická záloha před migrací a ruční export / obnova. JSON pro celý podklad, CSV pro přehledy. Import validovat a deduplikovat podle ID; před obnovou ochránit současná data.
10. SQLite samo nesynchronizuje několik počítačů. Budoucí synchronizace potřebuje samostatný návrh konfliktů a identit; TV receiver zůstává zobrazovačem a nevytváří druhý archiv.

## Doporučené pořadí realizace

1. **Archiv všech her:** databáze, migrace, identity / revize, průběžný zápis, výsledky, opravy, záloha a čtení historie. Ve vývojovém prohlížeči izolovaný adaptér pro náhledy.
2. **Profil X01:** bilance, průměry, nejlepší / nejhorší zavřený leg, náhozy, nejvyšší zavření, filtry pravidel a rozkliknutí zápasu.
3. **Další profily a vývoj:** Cricket / Shooter / Killer, trendy, vzájemné bilance a pokročilé zavírání s jasnou metodikou.

Ověřit zejména BUST první šipkou, předčasně předané kolo, zavření jednou šipkou / na dalším místě, konec rozhozem, nekonečné legy, změnu vítěze či odebrání 180 opravou, pád, timeout bez hodu, varianty Cricketu a přejmenování / odstranění profilu. Pro agregace ručně spočítané malé zápasy s různou délkou; pro databázi transakční rollback, migraci, duplicitu, pořadí revizí a obnovu zálohy. Instalační build až na pokyn uživatele a s novou verzí.

## Zdroje

- [Autodarts – Your Statistics Page](https://docs.autodarts.com/statistics/stats-page/): inspirace členěním podle her, X01 průměry / náhozy, Cricket MPR / ocenění a filtrovaná historie. Naše metriky výše jsou návrh přizpůsobený našim pravidlům.
- [Autodarts – Advanced Statistics](https://docs.autodarts.com/statistics/advanced-statistics/): rekordy legů / zavření, vývoj a časové filtry. Jejich pokročilá část je podle dokumentace omezená na 501 a Autodarts Plus; náš návrh toto omezení nepřebírá.
- [NDA – pravidla a Official Skill Rating Procedure](https://ndadarts.com/nda-rules): PPD, MPR, platné značky a skutečně hozené šipky. Elektronické ligové prostředí, nikoli důvod měnit schválená pravidla aplikace.
- [SQLite – Appropriate Uses](https://www.sqlite.org/whentouse.html): lokální desktopová data a analýza.
- [SQLite – Backup API](https://www.sqlite.org/backup.html): konzistentní záloha databáze.
- [Tauri 2 – SQL plugin](https://v2.tauri.app/plugin/sql/): SQLite, migrace a dokumentované relativní umístění databáze.
