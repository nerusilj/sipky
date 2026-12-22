# Audit designu Šipek

## Následný nález: panel zvuku TV — 22. 12. 2026

Uživatel ve Windows .37 doložil neodsazený blok **Zvuk v TV** na základní ploše panelu Televize. Při následné kontrole spuštění byl tento viditelný nedostatek přehlédnutý. Podle výslovného upřesnění uživatele zvuk patří do **Podrobností**. Opravené ve zdrojích a zahrnuté do Windows .38: přesun existující komponenty v `src/components/HomeCast.tsx`, společné mezery v `src/controls.css` a odstup následujícího obsahu v `src/styles.css`; schválené rozměry zachované. Nejde o nový návrh obrazovky.

Živá izolovaná kontrola skutečných komponent: **18 scénářů / 276 kontrol** na šesti šířkách **1772 / 1440 / 1024 / 800 / 586 / 360 px**, včetně rozbalení / sbalení, zapamatované / připojené / dosud nevybrané TV, ovládání zvuku a herní podnabídky. Vizuálně posouzené široké a úzké okno. `pnpm check` a `git diff --check` prošly. Doklady `outputs/qa/tv-panel-20261222/verification.json` a `ui-report.json`; umělá TV, žádné fyzické připojení. Opravu nyní obsahuje místní Windows .38, včetně ověření přímo v běžícím EXE; původní .37 zůstala zachovaná. Další nové sestavení nejméně .39. Podrobný stav v PREDANI.md.

## Stav po opravách — 21. 12. 2026, pouze zdroje

**D01–D09 jsou opravené / doporučené sjednocení je provedené ve zdrojích.** Původní audit níže zůstává historickým podkladem; jeho reprodukce a odkazy na tehdejší řádky popisují stav před opravami. Větev a rozpracované funkční opravy F01–F07 jsou zachované. Bez změny verze, distribučního / instalačního buildu, nasazení nebo push.

| Bod | Výsledná změna | Ověření |
| --- | --- | --- |
| D01 | Shooter má do 800 px šířky stálý přehled cíle / běžícího času nad posuvnou pracovní plochou. Los se neprozradí před odhalením, zvuk ponechá právě dohraný cíl. Široký desktop a TV další přehled nemají. | Živé časované tahy, posun na konec plochy, pauza statistik, cíle / čas; karty 1 / 2 / 4 / 8 s klávesnicí i bez ve všech čtyřech velikostech. Dvě nové Node regrese pro odhalení / zvuk / pauzu. |
| D02 | `statistics-scroll` je místním obsahujícím blokem skrytého caption. Zachovaný popisek i posuvný obsah. | Statistiky / otevřené filtry / dlouhý obsah / statistické dialogy; rozsah dokumentu odpovídá viewportu. Na 800 × 640 již 640 px, místo původních 1974 px. |
| D03 | Obě sekce Statistik používají `DisclosureSection`. | Stejné záhlaví, šipka, fokus a otevřený stav, výška nejméně 56 px; hodnoty přežijí zavření. |
| D04 | Statistiky používají společné `form-controls` + `compact-controls`, odstraněné vlastní styly polí a přebývající styly importní akce. | Pole 40 px, rádius 8 px, stejný povrch / spodní hrana / fokus / deaktivace; profil dál 44 px a hráčský dialog 104 × 40 / 64 / 36 / 16. |
| D05 | X01 používá `game-player-name`, velikost a aktivní barvu vlastní společný herní styl. | Všechny čtyři hry 22 px, pod 760 px 20 px, aktivní bílá; také X01 řádky a aktivní pohled s osmi hráči. ScoreDisplay a avatary zachované. |
| D06 | Obecná podtržená varianta odvozuje barvu od `--accent`. | Přehled Statistik a ruční násobky mají společný modrý akcent, herní pravidla dál své místní barvy. |
| D07 | Jediné `GameSetupHeading` v App; odstraněné čtyři menší nadpisy příprav. Názvy her přebírá existující mapa, vysvětlení používají stejné oslovení. | Jediné h1 a jediné vysvětlení konkrétní přípravy u všech čtyř her, zachované kompaktní přepínání režimů. |
| D08 | Podrobné filtry jsou při vstupu zavřené a jejich záhlaví ukazuje skutečná omezení. Hráč / Hra / Období zůstávají dostupné. | Změna 501 → 301 přežije zavření a je ve shrnutí. Na 800 × 640 první karty začínají přibližně na y = 542 px, dříve 793 px; hodnoty jsou dostupné bez posunu. |
| D09 | Jeden obecný základ jména, herní písmo v `game-appearance.css`, společná pole v `controls.css`, pryč překonané velikosti nadpisů. Příprava má výslovný místní radius 10 px, společný ovladač 8 px. Přidaná opakovatelná DOM sada v `tests/visual/`. | Výsledné styly a geometrie se kontrolují přes skutečné App ve čtyřech iframe viewportech. Není provedený plošný přepis CSS. |

**Kontroly po opravách:** 534/534 Node testů, `pnpm check`, 28/28 Rust ve Windows. Zdrojové UI: 44 stavů × 4 viewporty = **176 záznamů, 248/248 kontrol**, bez výjimek stránky. Nejprve diagnostika vyžadovala pouze fázi `paused`; bez Autodarts má pozastavená hodina záměrně fázi `offline`. Opravená diagnostika ověřuje obě varianty, nulový běh a nezměněný tah i po překročení limitu pod skutečně otevřeným dialogem. První výsledek je zachovaný v `first-measurements.json`; nejde o opravovanou vadu aplikace.

Dále zopakované funkční průchody: **11/11** se skutečným App a paměťovou náhradou Tauri IPC (chyba archivu zachová aktivní hru / další hod, čekání na profily a záznam při zavření); **55/55** se skutečnými WAV, **80 zvukových výsledků bez selhání**, zdrojový receiver a Web Audio. Relay je přímým předáním stejného protokolu, jména bez nativní syntézy. Celá vizuální sada úspěšně zopakovaná i z udržované kopie na originu 1460: **176 záznamů, 248/248 kontrol**.

Důkazy této etapy: `outputs/qa/design-fixes-20261221/` (logy Node / Rust / TypeScriptu, `measurements.json`, `ui-verification.json`, `native-report.json`, `audio-report.json` a souhrn `verification.json`). Udržovaná pomůcka: [tests/visual/README.md](../tests/visual/README.md), její druhé výsledky `outputs/qa/design-check/`. Nové schválené zdrojové chování a vlastníci stylů jsou na začátku [vizuálního stylu](vizualni-styl.md). Tyto kontroly nejsou fyzickým měřením Chromecastu 3 ani novým EXE; další limity původního auditu zůstávají relevantní.

## Původní audit před opravami

Stav k 21. 12. 2026 před designovými opravami. Audit zdrojů po funkčních opravách F01–F07, větev `codex/release-0.1.34`, HEAD `4c62ec725214d71f7db2d064f18b49fff2a41f0c` a existující pracovní změny. Původní etapa níže vzhled ani aplikační kód neměnila. Aktuální stav oprav je v tabulce výše. Schválená pravidla dál určuje [vizuální styl](vizualni-styl.md).

## Celkové zhodnocení

Aplikace už má dobrý společný základ: tmavé povrchy, čtyři srozumitelné herní barvy, sdílené ovládání, čitelné velké skóre, dialogy, stavové zprávy a kompaktní hráčské seznamy. Přínos další práce je hlavně v dotažení existujících prvků a jejich dostupnosti v malém okně. Plošný redesign není potřeba.

Nejdůležitější jsou dva praktické problémy: **Shooter v úzkém okně schová cíl pod hráče** a **Statistiky vytvářejí druhý svislý posuvník**. Vizuálně nejvíce vystupují vlastní formuláře / rozbalování Statistik, rozdílná velikost herních jmen a oranžová barva ve společných přepínačích. Příprava her by získala přehlednější hierarchii nadpisů.

## Jak bylo ověřováno

- Skutečné zdrojové `App`, stránky, komponenty a styly v místním Chromu; ovládání Windows přes dovednost computer-use. Izolovaný origin `127.0.0.1:1443`, výhradně umělí hráči a vývojová historie. Skutečné profily a archiv aplikace nebyly otevřeny.
- **32 stavů ve čtyřech skutečných iframe viewportech: 1440 × 900, 1024 × 768, 800 × 640 a 586 × 808 CSS px; celkem 128 záznamů.** Domů, Hráči, nový profil, otevřené Nastavení, Statistiky, základní DEV; přípravy všech čtyř her; výběr hráčů; rozehrané hry se dvěma / osmi hráči, jejich statistiky, klávesnice a nabídky; navíc Shooter s jedním hráčem. Pouhá změna šířky obalu by pro kontrolu media queries nestačila.
- Výsledné rozměry a styly z DOM, vizuální pozorování a odkazy do zdrojů. Finální průchod načítá `App` před společnými CSS jako `src/main.tsx`; ověřeno také pořadí vložených stylů. Starší měření s dynamickým importem App jsou zachovaná odděleně a nejsou konečným podkladem. První běh navíc skončil chybou selektoru diagnostické pomůcky; tato chyba není nález aplikace.
- **128 záznamů není 128 důkazů bezchybnosti.** Průchod nezachytil výjimky stránky ani vodorovné přetečení celého dokumentu, ale odhalil níže uvedené vady vzhledu a posouvání.
- Nově spuštěno **6/6 Node testů** `panelLayout.test.ts` a `castLayout.test.ts`, 309 ms. Ověřují výpočty rozložení, nikoli viditelnost cíle v hotové stránce. Celá funkční sada 532/532 z předchozí etapy se kvůli dokumentačnímu auditu neopakovala.

Důkazy a reprodukovatelné pomůcky jsou v `outputs/qa/design-audit-20261221/`: `measurements.json`, `verification.json`, `geometry-summary.json`, `shooter-800-8-probe.json`, `statistics-scroll-probe.json`, `statistics-color-probe.json`, `picker-probe.json`, `design.tsx`, `index.html`, `server.mjs` a doplňkové sondy. `outputs` je ignorovaný Gitem; při přenosu je nutné důkazy přibalit. Místní náhled spustí `node outputs/qa/design-audit-20261221/server.mjs`; URL vypíše server.

## Nálezy a doporučení

Priority znamenají pořadí další práce: **P1** ovlivňuje sledování hry, **P2** ovládání nebo výraznou shodu, **P3** dotažení stylu / udržovatelnosti. U každého bodu je rozlišena chyba, odchylka a návrh UX.

### D01 — P1: Shooter v malém okně schová hlavní cíl

**Potvrzená chyba rozložení.** Při 800 × 640, osmi hráčích, Klasickém Shooteru bez limitu a bez otevřené klávesnice má herní pracovní plocha rozsah **y = 148–530,4 px**. Seznam hráčů má výšku **680 px** a cíl začíná až na **y = 842 px**, končí na 1162 px. Hráč po spuštění cíl vůbec nevidí; musí posouvat vnější pracovní plochu, vedle toho existuje posun hráčů. Nejde pouze o oříznuté jméno. Vizuálně potvrzeno v živém náhledu. Časovaný tah v této konkrétní sondě nebyl spuštěn; stejné umístění času uvnitř cíle představuje navazující riziko.

Zdroj: `src/shooter.css:148`, `src/shooter.css:157`–`161` (sloupcové řazení, seznam až 680 px, pořadí hráči → cíl → klávesnice), `src/pages/ShooterPage.tsx:142`, `src/components/ShooterScoreboard.tsx:110`. Číselné minimum okna je v `src-tauri/tauri.conf.json:14`; měřena byla browserová plocha, nikoli nové nativní EXE.

**Směr opravy:** v úzké ploše dát cíli přednost nebo zachovat jeho stálý čitelný souhrn s časem při posunu hráčů. Zachovat výšky karet 270–360 px a maximální šířku 480 px. Řešení ověřit s 1 / 2 / 4 / 8 hráči, při losování, běžícím čase, přechodu hráče a s klávesnicí. Neřešit zmenšením všech karet pod schválenou geometrii.

### D02 — P2: Statistiky mají dva svislé posuvníky

**Potvrzená chyba posouvání, příčina ověřena izolovaným pokusem.** Na 800 × 640 má dokument rozsah **1974 px**, přestože shell i jeho hlavní oblast mají pevně vyhrazenou plochu a obsah už vlastní posuvník. Skrytý `caption` „Četnost náhozů“ je absolutně umístěný na y ≈ 1973,3 px a uniká mimo posuvný kontext tabulky. Druhý posuvník byl vidět i na obrazovce.

Dočasné pravidlo **pouze v diagnostickém DOM** `.statistics-scroll { position: relative }` snížilo rozsah dokumentu **1974 → 640 px**; rozsah hlavního obsahu zůstal **3186 px**. Po odstranění pravidla se dokument vrátil na 1974 px. Obsah se tedy neztratil. Podobné přetečení dokumentu bylo naměřeno ve všech čtyřech velikostech.

Zdroj: `src/components/StatisticsTable.tsx:7`–`8`, `src/tables.css:2`, `src/styles.css:588` (`.sr-only` bez místního obsahujícího bloku). Důkaz `statistics-scroll-probe.json` včetně pořadí CSS.

**Směr opravy:** místně ukotvit skrytý popisek tabulky a ověřit, že se posouvá hlavní obsah a vodorovně pouze široká tabulka. Zachovat popisek pro čtečku. Globální skrytí přetečení by příčinu pouze překrylo. Prověřit i dlouhé tabulky a dialogy se stejnou komponentou.

### D03 — P2: Rozbalování Statistik obchází společný vzhled

**Potvrzená odchylka.** „Filtry X01“ a „Jak se statistiky počítají“ jsou vlastní `details/summary`. Klikací řádek má **18,4 px**, text **14 px / 650**, nativní trojúhelník a nemá společné zvýraznění otevřené hlavičky. Pravidla her a Nastavení používají `DisclosureSection`, nejméně **56px** záhlaví, **16px / 600**, společnou šipku a fokus. Rozdíl není jen v jiné délce textu.

Zdroj: `src/pages/StatisticsPage.tsx:97`, `src/pages/StatisticsPage.tsx:118`, `src/statistics/statistics.css:1`; společný vzor `src/components/DisclosureSection.tsx:6`, `src/disclosures.css:3` a `:15`.

**Směr sjednocení:** převést obě sekce na existující společnou komponentu. Pro hustší statistický obsah použít pojmenovanou společnou variantu, pokud bude potřebná; zachovat nativní ovládání klávesnicí a čitelnost otevřeného stavu.

### D04 — P3: Filtry Statistik mají vlastní formulářový systém

**Potvrzená odchylka.** Filtry mají výšku **40 px**, rádius **7 px**, povrch `#0f1216` a celý rámeček. Profilový formulář má **44 px**, rádius **8 px**, povrch `#191e25` a zvýrazněnou spodní hranu. Statistiky navíc odděleně definují mezery 7 / 14 px, jiné než sdílené formulářové mezery. Výška 40 px sama o sobě není chyba — aplikace kompaktní hustotu výslovně podporuje.

Zdroj: `src/statistics/statistics.css:1`, `src/pages/StatisticsPage.tsx:87`; společná pole `src/controls.css:66` a kompaktní hustota `src/controls.css:11`.

**Směr sjednocení:** rozšířit společná pole o kompaktní variantu a použít stejné povrchy, hrany, fokus a deaktivovaný stav. Hustotu filtrů lze zachovat 40 px. Nepřepisovat kvůli tomu schválený dialog hráčů na 44 px.

### D05 — P2: Herní jména nejsou úplně sjednocená podle společných tokenů

**Potvrzená odchylka výsledných stylů.** Při šířkách 800 / 1024 / 1440 px mají jména v X01 **20 px**, zatímco Cricket / Shooter / Killer **22 px**. Do 760 px mají všechny měřené hry 20 px. Aktivní jméno X01 je navíc `rgb(247,238,233)`, ostatní používají bílou. Velká skóre správně používají ScoreDisplay; problém není v hlavních číslicích.

X01 předává `PlayerName` pouze třídu `plain`, ostatní hry `game-player-name`. Pozdější globální `.player-tag.plain` nastaví X01 20 px a obejde herní token. Zdroj: `src/components/X01Scoreboard.tsx:48`, `src/styles.css:589`, `src/game-appearance.css:5` a `:14`, `src/components/ShooterScoreboard.tsx:58`, `src/components/CricketScoreboard.tsx:25`, pravidlo 22 / 20 px v `docs/vizualni-styl.md:26`.

**Směr sjednocení:** zapojit X01 do stejné herní role jména a sjednotit velikost / váhu / aktivní barvu na jednom místě. Ověřit i řádky a zobrazení aktivního hráče, aby místní výjimky dávaly smysl. Rozdíl avatarů **52 px v X01 versus 40 px v ostatních hrách** je samostatná možnost úpravy hustoty, nikoli sám o sobě potvrzená chyba; plošná změna avatarů není nutná pro opravu jmen.

### D06 — P3: Společná podtržená volba má natvrdo oranžovou X01

**Potvrzená odchylka barevných rolí.** Záložka „Přehled“ ve Statistikách používá `--choice-color: #ee5836`, skutečná čára má `rgb(238,88,54)`, přestože společný akcent je `#86b9d6`. Tatáž varianta slouží přepínači Single / Double / Triple všech her. Herní barva tak uniká do společného ovládání přes obecný styl.

Zdroj: `src/styles.css:17` a `:21`, `src/pages/StatisticsPage.tsx:109`, `src/components/ThrowKeypad.tsx:19`. Naměřeno v `statistics-color-probe.json`. Rozlišení herních a společných barev je v `docs/vizualni-styl.md:18`, místní herní barvy voleb nastavuje `src/game-themes.css:30`.

**Směr sjednocení:** základ podtržené varianty odvodit ze společného akcentu, herní barvu přiřadit pouze výslovné herní roli. Zachovat schválenou oranžovou X01 na jeho hlavních akcích a aktivním hráči.

### D07 — P3: Příprava hry má dvojí nadpis a rozdílnou velikost vysvětlení

**Potvrzená hierarchie; doporučení UX.** Po výběru režimu zůstává nahoře obecné „Hra“ s 15px vysvětlením, následuje přepínač režimů a potom „Nová hra …“ s dalším **12px** vysvětlením. Důležité konkrétní nastavení se tím odsouvá níže a pokyn ke konkrétní hře je drobnější než obecný pokyn. Nadpis konkrétní přípravy je 24 px, v úzkém okně 20 px; ostatní stránky mají hlavní 32px nadpis.

Zdroj: `src/App.tsx:152`, `src/pages/GamePage.tsx:85`, `src/pages/CricketPage.tsx:60`, `src/pages/ShooterPage.tsx:70`, `src/pages/KillerPage.tsx:54`, `src/styles.css:376`–`378` a `:396`. Texty také střídají „Vyberte / Staňte se“ a „Zasáhni“; jde o redakční rozdíl, nikoli chybu hry.

**Směr sjednocení:** obecné záhlaví ponechat pro výběr bez režimu, po výběru vytvořit jeden zřetelný hlavní nadpis konkrétní přípravy. Zachovat možnost přepnutí hry a schválenou geometrii dlaždic. Vysvětlení přípravy dát do společné role běžného textu a sjednotit způsob oslovování; technické metadata mohou zůstat menší.

### D08 — P2: Před prvním výsledkem Statistik je příliš mnoho ovládání

**Naměřený stav; doporučení UX, nikoli chyba výpočtu.** Na 800 × 640 jsou filtry X01 ve výchozím stavu otevřené, zabírají přibližně **292 px**; záložky přehledu začínají na y ≈ **728 px**, první souhrnné karty na y ≈ **793 px**. První obrazovka Statistik tak neukáže žádný výsledek. Náhled zde obsahuje informační zprávu o oddělené browserové historii; nativní aplikace ji nemá, proto tyto souřadnice nelze přenést beze změny do EXE.

Zdroj: `src/pages/StatisticsPage.tsx:87`–`109`, zejména výchozí `<details ... open>` na řádku 97, `src/statistics/statistics.css:1`. Důkaz `measurements.json`, stav `statistics`, viewport 800 × 640.

**Směr sjednocení:** hlavní trojici Hráč / Hra / Období ponechat dostupnou, podrobné filtry nabídnout jako společnou rozbalovací sekci se stručným souhrnem aktivních omezení. Posunout přehled výsledků výše. Před změnou výchozího otevření ověřit, že uživatel stále pozná, jaká pravidla jsou vybraná.

### D09 — P3: Vlastnictví společného vzhledu je rozdělené mezi více vrstev CSS

**Zdrojově doložené riziko údržby.** `styles.css` obsahuje původní styly a další následné vrstvy stejných prvků. Například `.player-tag.plain` je na řádcích 406 a 589, velikosti nadpisů her na 163 / 376 / 396 a následně v `game-appearance.css`. Existují také dva podobně pojmenované tokeny `--radius-control` a `--control-radius`. Různé rádiusy panelu a tlačítka mají smysl; problém je nejasné místo, kde se má měnit konkrétní role. D05 ukazuje skutečný následek, takže nejde jen o počet řádků CSS.

Zdroj: `src/styles.css:406`, `:578`, `:589`, `src/controls.css:3`, `src/game-appearance.css:3`, pořadí importů `src/main.tsx:3`–`14`.

**Směr údržby:** při dílčích opravách stanovit jediného vlastníka každé role: ovládání v `controls.css`, dialogy v `dialogs.css`, herní typografie v `game-appearance.css`, barvy v `game-themes.css`. Odstraňovat pouze prokazatelně nahrazená pravidla v právě upravované části. Přidat malou sadu výsledných vizuálních kontrol; samotné testy výpočtu rozložení neodhalí kaskádu písma nebo skrytý cíl.

## Co zachovat

| Oblast | Ověřený / schválený základ |
| --- | --- |
| Hráčské seznamy | Přidat / Ve hře / Hotovo **104 × 40 px**, řádky **64 px**, avatary **36 px**, jména **16 px**, hledání **40 px**. V aktuálním průchodu ověřeny oba stavy přidání, Hotovo i rozměry řádků / avatarů. |
| Panely Shooteru | **270–360 px**, nejvýše **480 px** na šířku. Nově měřené výšky podle viewportu **340 / 270 / 270 / 277 px**, shodné pro 1 / 2 / 8 hráčů a při kontrole klávesnice se dvěma hráči. Problém D01 se týká dostupnosti cíle, nikoli těchto mezí. |
| Herní identita | X01 oranžová, Cricket zelená, Shooter modrá, Killer fialová; neutrální okolí a společná modrá pro systémové ovládání. Nižší kontrast schválené oranžové X01 je již výslovně zaznamenanou volbou uživatele, nikoli novým požadavkem na změnu palety. |
| Typografie | ScoreDisplay pro velké herní číslice, systémový font pro jména a běžný text. Horní pás hodů má vlastní schválenou výraznou typografii; není potřeba převést každé číslo v aplikaci na ScoreDisplay. |
| Společné prvky | DialogHeader / DialogFooter, ui-button, Toggle, SegmentedControl, InlineNotice, ContentState a StatisticsTable už existují. Doplňovat jejich použití před vytvářením další místní varianty. |
| Význam her | Tabulka Cricketu, cíl Shooteru a životy / aktivace Killeru zůstávají odlišné podle pravidel. Není cílem překreslit je na stejnou mřížku X01. Názvy Upravit / Podrobnosti se nemění. |

## Menší skupiny následné práce

1. **Dostupnost při hraní:** D01 samostatně, D02 samostatně. U D01 kontrolovat viditelnost cíle / času za běhu; u D02 jeden vnější svislý kontext a zachovaný přístupný popisek. To má větší přínos než kosmetika.
2. **Společné Statistiky:** D03 + D04 + D06, následně D08. Sjednotit existující komponenty, povrchy a barvy; potom ověřit první obrazovku s prázdným i naplněným archivem, dlouhými jmény a vlastními daty období.
3. **Typografie a příprava:** D05 + D07. Jeden zdroj herního jména a hlavního nadpisu přípravy; zachovat dlaždice, karty, legové odznaky a společná tlačítka.
4. **Průběžná údržba:** D09 v dotčených částech. Bez plošného přepisu architektury nebo CSS. Kontroly hotového DOM doplnit o výsledky her, rozhozy a řádkové / aktivní zobrazení.

## Limity a další možnosti ověření

- Čerstvě nebyly vizuálně projety všechny výsledky / remízy / rozhozy, všechny varianty pravidel, všechna alternativní zobrazení hráčů, DEV s živým připojením a nativní dialogy importu / aktualizace. Jejich sdílené komponenty byly zkontrolovány ve zdroji; to není úplné potvrzení jejich vzhledu.
- Testovací archiv obsahuje pouze syntetické hry z diagnostiky. Přehled se skutečně dlouhou historií, mnoho podobných jmen, chybové stavy všech souborových operací a uživatelské zvětšení textu vyžadují další cílený vizuální průchod.
- Dlouhá jména byla zahrnuta, v kartách se místy zkracují. `PlayerName` ponechává úplné jméno v `title`. Bez samostatného ověření čtečkou / dotykem nelze prohlásit všechny zkrácené údaje za stejně dobře dostupné.
- TV má záměrně jiné měřítko a geometrii. Tento audit zahrnul její sdílené zdroje a testy výpočtů; **nový vizuální průchod fyzické TV / Chromecastu 3 neproběhl**. Z náhledu na PC nelze odvodit čitelnost z gauče ani potvrdit odstranění chrčení a trhání Shooteru.
- Nebyl proveden úplný audit přístupnosti, čtečky ani kontrastu všech kombinací. Současné kontrolované výsledky nejsou důvodem označit neověřené oblasti za bezchybné.

## Stav zdrojů a vydání

Původní audit přidal jen dokumentaci a izolované důkazy; následné zdrojové opravy D01–D09 jsou popsané nahoře. Předchozí funkční opravy zůstávají zachované. **Žádná změna verze, instalační ani distribuční build, nasazení, commit nebo push.** Zdroje zůstávají 0.1.36 s nevydanými funkčními i designovými opravami; Windows 0.1.32, vydaný Linux 0.1.34 a veřejná TV 0.1.36. Příští sestavení nejméně 0.1.37 až na pokyn uživatele.
