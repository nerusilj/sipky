# Vizuální styl ovládání

Šipky přebírají hierarchii akcí, konzistentní rozměry a formulářové stavy z Carbon Design Systemu. Zachovávají vlastní tmavé barvy, tlumenou modrou společného ovládání a barevné akcenty jednotlivých her. Carbon React není přidanou závislostí.

## Panel Televize na Domů — 22. 12. 2026

Základní řádek obsahuje název, stav, připojení / odpojení a **Podrobnosti**. **Zvuk v TV**, jeho skutečný výstup a informace o přijímači patří do rozbalených **Podrobností** společně s vyhledáním zařízení. Zvuk nesmí být samostatně viditelný pod sbaleným řádkem ani přilepený k okrajům karty. Využívá společné odsazení Podrobností **20 px**, do 760 px **16 px**, a stávající Toggle **44×26 px**. Název Podrobnosti se po rozbalení nemění. Stejná komponenta zvuku zůstává také v podnabídce hry. Tuto následnou opravu obsahuje místní Windows .38; ve starší .37 ještě není.

Podobně **Podrobnosti Autodarts** obsahují sdílené `BoardAutomationControls`: automatický reset při zaseknutém vyjímání a reset s kalibrací před hrou / legem. Obě volby mají přesně stejné názvy, vysvětlení, stav a původní přepínače jako Nastavení → Připojení / Autodarts. Při sbalení nejsou viditelné, zachovávají vnitřní odsazení panelu a mezi sebou 14px mezeru. Základní řádek a schválené herní rozměry se nemění. Také toto následné doplnění obsahuje místní Windows .38.

## Dotažení podle auditu designu — zdroje 21. 12. 2026

- Přípravy mají jediné společné hlavní záhlaví `GameSetupHeading`: po výběru **Nová hra X01 / Cricket / Shooter / Killer**, pod ním běžné 15px vysvětlení a stávající kompaktní přepínač her. Obecné Hra se zobrazuje jen před výběrem režimu. Další menší nadpis přípravy uvnitř stránky je odstraněný; geometrie dlaždic a hráčů zůstává.
- Jména všech her včetně X01 používají `game-player-name`, **22 px / 600**, do 760 px šířky **20 px**, na TV herní token 28 px. Aktivní jméno je bílé. Číslice dál ScoreDisplay, avatary X01 52 px / ostatní herní panely 40 px se tím nemění. Herní typografii vlastní `game-appearance.css`; obecné neherní jméno má jediný základ v `styles.css`.
- **Shooter do 800 px šířky PC:** nad posuvnou pracovní plochou zůstává přehled cíle a běžícího času, s 56px číslicemi ScoreDisplay a nejméně 16px popiskem. Cíl se neprozradí před odhalením losu a během dohrání zvuku zůstává právě dohraný. Přehled se neposouvá s hráči ani klávesnicí; plné kolo zůstává v pracovní ploše. Výška karet dál výhradně z `gamePanelLayout` **270–360 px**, šířka nejvýše **480 px**, nezávisle na počtu hráčů / klávesnici. Jde o výjimku úzké PC plochy, na širokém desktopu a TV přehled není přidaný. Toto nahrazuje starší zákaz opakovaného údaje cíle / času pouze v tomto úzkém kontextu.
- Statistiky sdílejí `DisclosureSection` pro Filtry X01 i vysvětlení výpočtů. Filtry jsou při vstupu zavřené; záhlaví ukazuje skutečně zvolené skóre, zavírání, druh hry, boty a případná další omezení. Zavření zachovává hodnoty. Hráč / Hra / Období zůstávají přímo přístupné.
- Statistická pole používají společné `.form-controls` v `controls.css` s hustotou `.compact-controls`: **40 px**, rádius **8 px**, stejný povrch, spodní hrana, fokus a deaktivovaný stav jako ostatní pole. Vlastní období má tutéž variantu. Výběr hráčů dál **104 × 40 / 64 / 36 / 16 px**; profilový formulář dál 44 px.
- Podtržené společné volby, včetně přehledu Statistik a Single / Double / Triple, přebírají společný modrý akcent. Herní barva se přiřazuje místně pouze herním pravidlům a akcím. Schválená oranžová X01 se nemění.
- `StatisticsTable` místně ukotvuje skrytý caption, aby nevytvářel druhý svislý posuvník celé stránky. Zůstává popisek pro čtečku i vodorovný posun široké tabulky; dlouhý obsah se svisle posouvá v hlavní ploše / těle dialogu.
- Vlastníci stylů: běžné ovládání / pole `controls.css`, dialogy `dialogs.css`, rozbalování `disclosures.css`, tabulky `tables.css`, herní písmo `game-appearance.css`, herní paleta `game-themes.css`. Příprava má pojmenovanou místní výjimku `--setup-control-radius: 10px`; společný ovladač používá `--control-radius: 8px`. Není to pokyn k plošnému přepisu ostatních CSS.

Jde o nevydané zdrojové úpravy po auditu v `docs/audit-designu.md`. Windows .32 / Linux .34 / veřejná TV .36 je zatím neobsahují; tato etapa nemění verzi a neprovádí nové sestavení ani nasazení.

## Barevná identita her — aktualizace 5. 12. 2026

Jedna paleta v `src/game-themes.css` propojuje dlaždice na Domů, vybraný režim v přípravě a samotnou hru včetně TV receiveru. Barva je přiřazená přes místní `data-game-mode`; nemění globální `--accent` společného ovládání. Každá hra má výrazný akcent, světlou barvu textu a hran, plnou kontrastní barvu a její hover, tlumenou plochu a barvy domovské dlaždice.

| Hra | Akcent dlaždice a voleb | Plný podklad | Hover hlavní akce | Kontrast bílého textu na podkladu / hoveru |
| --- | --- | --- | --- | --- |
| X01 | `#ff7a2a` | `#ee5836` | `#d94b2c` | 3,45 / 4,21 : 1 |
| Cricket | `#2fcf8a` | `#147d52` | `#106943` | 5,14 / 6,72 : 1 |
| Shooter | `#5b8fe0` | `#386bb6` | `#2e5999` | 5,32 / 6,99 : 1 |
| Killer | `#c08ef4` | `#8050b4` | `#6b409a` | 5,64 / 7,43 : 1 |

Herní akcent používají nadpis přípravy / hry, vybrané herní volby včetně počátečního skóre X01, Začít hru, aktivní hráč, souhrn aktuálního tahu a značka opravy hodu. Cricket má jemně zeleně podbarvený aktivní sloupec, Shooter modrý cíl včetně zvýraznění čísla / BULLu na terči a průběhu časomíry, Killer fialovou nápovědu a životy. Bílý text na plných plochách Cricketu, Shooteru a Killeru dosahuje alespoň 4,5 : 1; X01 na výslovný pokyn uživatele z 5. 12. 2026 znovu používá původní jasnější oranžovou `#ee5836`, také na tlačítku Začít hru. Její kontrast s bílou je 3,45 : 1 (hover 4,21 : 1). Tmavý text na výrazných vybraných volbách má kontrast 5,43–8,77 : 1.

Neaktivní karty a velké okolní plochy jsou neutrální. Uložit, Hotovo, Přidat, Hráči/Bot, přepínače, fokus, navigace a společné herní ovládání zůstávají tlumeně modré. Zelený úspěšný zásah / zavření, žluté upozornění, červená chyba / timeout a stav připojení mají původní význam a text / ikonu. Přehoz zůstává neutrálně rozbitý s textem BUST; barvy segmentů fyzického terče se nepřebarvují. Názvy Upravit / Podrobnosti, rozměry a chování ovládání se nemění.

Jde o vlastní adaptaci principů [barevných rolí Carbonu](https://www.carbondesignsystem.com/building-blocks/foundations/color/overview), se společnými rolemi a místní identitou režimů. Není to přechod na výchozí IBM téma ani nová uživatelská volba vzhledu.

## Všechny hry podle X01 — aktualizace 5. 12. 2026

**Killer PC + TV:** vlastní velké číslo má výslovný popisek **Tvoje číslo**, vedle zůstává černý odznak legů. Pod číslem je **Pro aktivaci: DN** (např. **D12**) nebo ve Snadném **Pro aktivaci: Jakýkoli zásah N**, po aktivaci **Killer aktivní**, při vyřazení **Vyřazen** a před přidělením čísla **Výběr čísla**. Od 0.1.32 má samotný aktivační údaj DN velikost **24 px PC / 32 px TV**, ostatní popisky zůstávají 16 / 20 px. Stejná komponenta pro PC i TV. Popisky používají společné `--game-label-size` (16 px PC / 20 px TV), požadovaný zásah tučně a zvětšený; bez drobného nového písma a bez změny rozměrů panelu / písma velkých číslic. Ověřeno i při 270px desktopové kartě a osmi TV hráčích se sedmi životy.

**X01 je společný grafický vzor pro všechny hry**, nikoli pouze pro horní pás. `src/game-appearance.css` sdílí herní typografii, velikosti jmen a statistik, rádius panelů i mezery. Výchozí herní jméno má **22 px / 600**, statistika **20 px**, její hodnota **22 px / 750**, pomocný text alespoň **16 px**; kompaktní okno používá jména 20 px a hodnoty 20 px. Velké skóre, vlastní číslo Killeru, body Cricketu i cíl Shooteru používají **ScoreDisplay (Bebas Neue), váha 400**, stejně jako zbytek v X01. Jména a ostatní text sdílejí systémový font. Horní hody si zachovávají výrazné číslice původního pásu X01. Rozměry jsou místní pro rozehranou hru; schválenou geometrii výběru hráčů nemění.

Shooter a Killer používají společné `score-card`, `score-head`, `player-score-line` a odznak legů z X01, stejné neutrální povrchy / 18px rohy a plně barevného aktivního hráče. Shooter má čitelné zásahy a úspěšnost místo drobného textu a slova „bodů“ pod číslem. Jeho hlavní panel ukazuje velké číslo stejným fontem jako skóre X01; popisky Cíl a Čas na šipku jsou odstraněné, čas má jen hodnotu se značkou s; opakovaný výklad pravidel a řádek „Bez časového limitu“ jsou z rozehrané plochy odstraněné. Časomíra a důležité pokyny při časované hře zůstávají. Delší seznam s minimální čitelnou výškou karet se posouvá tenkým společným posuvníkem bez šipek a sleduje aktivního hráče. Na TV se 5–8 hráčů skládá do dvou sloupců.

Od 20. 12. 2026 také desktopové panely Killeru používají `gamePanelLayout` a společnou variantu `game-player-list--tiles`: **270–360 px** na výšku a nejvýše **480 px** na šířku, bez natahování řádků na celou plochu. Výška vychází z celé pracovní plochy a nemění se podle počtu hráčů ani otevření klávesnice. Dostupná šířka seznamu určuje počet sloupců. Při přetečení se seznam posouvá a aktivní hráč zůstává dosažitelný; do 850 px šířky jsou panely i klávesnice ve společné posuvné ploše. Počet legů je v černém odznaku vedle velkého čísla ve společné `player-score-line`, jako v X01; jméno má samostatný horní řádek, stav a životy jsou pod číslem. Změna je součástí Windows sestavení **0.1.27**. **TV 0.1.29** přebírá stejné uspořádání i společné `tvPanelLayout` z X01 / Shooteru: 270–360 návrhových px, nejvýše čtyři sloupce / dvě řady, šířka nejvýše 480 px a žádné ruční posouvání, také s živým terčem. Zachované velké TV písmo, typografie a fialová paleta; odznak legů je nově také vedle čísla.

Ve výchozím stavu první šipka každého tahu Shooteru čeká po losování bez odpočtu a bez limitu; náhodný čas se u ní nezobrazuje. Volba Čas od první šipky zapne po losu a hlášení celý zvolený limit i u ní. Přepínač je společný Toggle v pravidlech Shooteru a je neaktivní při Bez limitu. Po přijetí hodu zůstává během dohrání zvuku dosavadní cíl na místě, další losování ani časomíra ještě neběží. Teprve po zvuku se pro druhou a třetí šipku v režimu Nový cíl po šipce losuje a po dohlášení cíle ihned běží celý časový limit s **56px číslicemi ScoreDisplay** (TV 72 px) a pruhem zbývajícího času. Není žádná příprava 3–2–1 ani text Připrav se, také při hlášení hráče nebo návratu z dialogu. Zvýrazněný cíl zůstává na velkém terči. Klasický po zvuku spustí limit na stejný cíl bez dalšího losu. Otevřený dialog a rozpracovaná oprava již zapsaného hodu automatický start blokují; po jejich zavření se hra sama obnoví. Hlavní plocha nemá ovladače pauzy / pokračování ani nápis Pozastaveno; běžné zadávání z klávesnice ani počáteční offline stav jej neblokuje. Odpočet je společný pro hosta a TV a neopakuje se drobně ve spodním řádku panelu.

Cricket zachovává tabulku potřebnou pro hru, ale jeho záhlaví sdílí font skóre, jména, legové odznaky a čitelné statistiky X01. Aktivní jméno je bílé. Varianty Cricketu a Killeru už nejsou drobným textem uvnitř nadpisu. Killerovy stavy mají 16px text, životy 20px text a 24px srdce. Vítězný Shooter používá společný výsledkový panel X01. Jednotlivé hry si zachovávají barevnou identitu a údaje potřebné pro svá pravidla. V úzkém okně se klávesnice Cricketu skládá pod tabulku a nezmenší ji na nulovou šířku; tabulka má vlastní posun v obou směrech.

TV receiver importuje stejný soubor; jména používají 28 px, statistiky 22 / 24 px a pomocné texty 20 px. Jeho změny se projeví po samostatném nasazení receiveru.

## Horní pás Shooteru — aktualizace 5. 12. 2026

Aktualizace 12. 12. 2026 nahrazuje předchozí 64px řádky: **hráči jsou vlevo v panelech ve dvou sloupcích podle X01**, cíl / terč vpravo. Sdílená varianta `game-player-list--tiles` v `game-appearance.css` používá pevné výšky panelů **270–360 px** z funkce `gamePanelLayout` X01 a maximální šířku **480 px**, 40px avatary, společná jména / statistiky, 96px ScoreDisplay a 18px rohy. Nahoře je jméno s avatarem, uprostřed skóre, dole zásahy a úspěšnost. Statistiky jsou ve společném černém pruhu `game-player-stat-strip` podle X01 (`#090e11`, 8px rohy, nejméně 40 px) jako 0 / 0 · 0 %, bez slova Zásahy; význam je v nápovědě a přístupném popisku. Hlavní skóre zůstává u všech hráčů stejně velké. Aktivní hráč má nadále plný modrý podklad Shooteru `#386bb6`.

Cílem jsou čtyři nebo šest celých viditelných hráčů podle dostupné výšky; pro osm hráčů se používá vlastní tenký posuvník bez šipek, ne zmenšení písma. Nanejvýš tři celé řady se roztáhnou do dostupné výšky. Seznam dál sleduje aktivního hráče. Klávesnice je na širokém monitoru dále vpravo, do 1280 px pod cílem; hráči zůstávají vlevo přes celou výšku. Pod 801 px se plochy skládají s hráči jako prvními, do 600 px je seznam jednosloupcový. Výběr hráčů a TV si zachovávají dosavadní geometrii. Společná 64px varianta řádků zůstává dostupná pro jiné seznamy, Shooter již neovlivňuje. Průběh Shooteru je prvním polem horního pásu: 1 / 10 vlevo před šipkami, přes společný ShooterProgress v ShooterVisit. Přesně stejná typografie jako horní hody a součet X01: zděděné systémové písmo, váha 850, řádkování 1, rozestup −1 px a stejná velikost (18–36 px, TV 42 px); štítek pod názvem je odstraněný. Poslední právě hrané kolo má jantarové pozadí #e5ad4a s tmavým textem a nápisem Poslední kolo (16 px / TV 20 px), po dokončení se zvýraznění vypne. Závod ukazuje aktuální kolo a Do 15 bodů bez posledního kola. Na úzkém displeji je tužka opravy pod hodnotou, aby nezakrývala BULL. Před losem dohraje celý úvod a jméno; mezitím se nový cíl ani čas neodhalí, bez přípravného textu.

Losovací kolo Shooteru (aktualizace 18. 12. 2026) je součástí hlavního panelu cíle, ne samostatné modální okno. Při vypnuté volbě Otáčení terče při losování zůstávají terč i čísla pevné, nahoře je vždy 20; po směru hodinových ručiček plynule obíhá jasný bod s krátkou jantarově zlatou stopou a slabým světelným paprskem. Po obvodu je jemný prstenec s 60 drobnými světly. Světelný meč má výraznou jantarovou #ffca50 a bílé jádro #fffef8: radiální paprsek od r=24 až po r=238 má 4 SVG jádro ve 14 SVG zlatém obalu při 85 % jasu. Dvojitá záře (blur 4,5 / 1,8 SVG) je společná pro meč i stopu, nevykresluje se dvakrát. Stopu tvoří 16 slábnoucích dílů přes čtvrt obvodu, bílá hlava má r=4,5 ve zlatém obalu r=7,5. Během losu jsou plochy výsečí na 85 % a čísla na 90 %. Jas se nemění blikáním. Při BULLu se světlo stáhne do středu a při odhalení zmizí. Zachovává limit šířky **960 px** a čísla **44 jednotek SVG** na černém obvodu. Má vždy **20 číselných výsečí**, bez zobáčku a bez políčka BULL na obvodu. Střed tvoří malý zeleno-červený bull (poloměry 20 / 8 SVG, mírně tlumená sytost); při odhaleném cíli BULL se zvětší na 54 / 24 SVG, přebarví zlatě a zobrazí tmavé BULL písmem ScoreDisplay (38 SVG). Výrazný střed je jen pro BULL, při číslech zůstává nenápadný bez textu; při vylosovaném BULLu se v poslední pětině losu světelná stopa stáhne do středu a poté se bull zvýrazní. Kolo drží krémové / černé single, červeno-zelené double / triple prstence, světlé dráty a původní pořadí čísel. Paletu `DARTBOARD_COLORS` a pořadí `BOARD_NUMBERS` sdílí s živým terčem. Čtvercový viewBox −40 −40 560 560 dává prostor zvětšené výseči, číslu a stínu bez ořezu; světelný prstenec má poloměr 238 SVG a lem 244 SVG; střed terče a bullu zůstává 240 / 240. Výsledná výseč nově 115 %; její číselné políčko má poloměry 182 / 234 SVG (dříve 184 / 229), číslo je na r=204 (běžná čísla zůstávají r=209). Tím má číslo více místa od vnějšího okraje políčka i panelu.

Graficky se losuje pouze cíl: po 3 200 ms zpomalení podle kubické křivky výběr zastaví, následuje dosavadní 400ms odhalení. Číselný cíl zůstane ve svém směru a celá jeho výseč včetně čísla se při odhalení plynule během 240 ms zvětší na 115 % kolem středu 240 / 240, dostane jemný stín a vykreslí se nad sousedy. Toto zvětšení zůstává až do dalšího losu bez pulzování. Výsledek má tmavé tělo #3d2c12, souvislý světlý obrys 3,2 SVG #fff0b0 a plné zlaté políčko #ffd66b s tmavým číslem #211807. Ostatní výseče při odhalení plynule klesnou na 80 % opacity, aby výsledek vystoupil. BULL používá stejnou zlatou s tmavým nápisem. Zlatý obrys zvýrazní celou výseč, triple / double mají jantarovou výplň, číslo tmavý text na plném zlatém políčku; BULL zvýrazní pouze střed. Při odhalení proběhne jeden jemný 600ms pulz obvodu, potom zůstává zvýrazněný jen cíl. Výsledek zůstává zvýrazněný i při házení, velké kolo má stále stejné rozměry až do dalšího losu. Duplicitní velké číslo ve středu je odstraněné. Čas na hod zobrazuje samostatný ubývající prstenec r=274 / tloušťka 6 SVG kolem terče, vně zvětšené výseče. Průměr zůstává stejný, prázdná část roste od horního bodu po směru hodinových ručiček. Tyrkysová #43dbe5 přejde v poslední čtvrtině do červené #ff6a6a, bez blikání. Prstenec se objeví pouze při running s kladným limitem; po skutečném vypršení nezůstane barevná tečka. Bez viditelných sekund, rámečku odpočtu i lineárního progressu. Při losu / hlášení, bez limitu a při pozastavení se nezobrazuje. Čísla kola sdílejí ScoreDisplay s X01. Samostatné cílové číslo ani běžný terč se po losu nezobrazují. Další los navazuje výběrem na předchozí pozici; během zvuku / po třetím hodu zůstane dohraný cíl a během hlášení hráče se nový neodhalí. Pouze potřebné textové stavy zůstávají v pravém dolním rohu; čas je v prstenci a rozměry kola se nemění. Jen Shooter skrývá volbu Zobrazit terč přes boardOption=false v GameToolbar; ostatní hry ani společný Dartboard se nemění.

Volba **Otáčení terče při losování** používá společný Toggle v pravidlech Shooteru, výchozí stav vypnuto. Číselné výseče a čísla se při losu společně otočí 2–4 oběhy proti směru hodinových ručiček s kubickým zpomalením do jiné polohy. Světelný meč obíhá po směru hodinových ručiček nezávisle na protisměrném pohybu terče a skončí u vylosovaného cíle v jeho konečné poloze; vnější světelný prstenec zůstává pevný. Po zastavení drží terč polohu včetně celé zvětšené výseče. BULL se neotáčí a zůstává čitelný. Při omezeném pohybu je terč pevný i při zapnuté volbě. Host / zdrojový TV receiver používají tutéž vizuální funkci.

Kolo se přizpůsobuje dostupné ploše včetně úzkého okna. `prefers-reduced-motion` ponechá před odhalením statické tlumené kolo a potom zvýrazněný výsledek na jeho pevné pozici. Při omezeném pohybu se světelná stopa ani výsledkový pulz neanimují; zvětšená výseč se ukáže rovnou bez přechodu. Délka přípravy / zvukové brány / odpočet a časové limity se nemění. Pohyb světla se nehlásí čtečce; stav Losuji cíl a následné Vylosováno: cíl … zůstávají přístupné. Stejnou komponentu používá zdrojový TV receiver, veřejný receiver se v této etapě nenasazoval.

Horní pás hodů Shooteru používá stejnou geometrii a velikost hodů jako X01: tři pole s ikonou nehozené šipky nebo velkým zápisem hodu a modrý bodový součet bez drobných popisků. Cíl, pořadí pokusu, body za jednotlivou šipku ani slovo „body“ se v pásu nevypisují; cíl zůstává ve velkém herním panelu, podrobnosti v historii a přístupných popiscích. Úspěšný zásah zůstává zelený a vybranou opravu označuje společná tužka. Stejnou komponentu používá TV receiver.

## Rámec stránek a zarovnání

Domů, Hráči, DEV a Nastavení sdílejí rámec `.page` se stejnou maximální šířkou **1500 px**, levým zarovnáním a jednotnou geometrií záhlaví. Horní odstup nad nadpisem je **24 px**, v okně do 760 px **16 px**. Boční okraje jsou **40 px**, do 1100 px **24 px**, do 760 px **16 px**. Záhlaví má pod sebou 24px mezeru; nadpis nemá dodatečný horní okraj a má společnou výšku řádku 1,25. Dekorativní řádky nad nadpisy Hráčů a DEV byly odstraněné, aby všechny čtyři nadpisy začínaly na stejné výšce. Nastavení nemají vlastní užší limit.

Panely vyplňují stejnou šířku obsahové mřížky v zavřeném i otevřeném stavu. Hlavní obsah má stabilně rezervované místo pro tenký posuvník, takže rozbalení dlouhé kategorie nezmění pravou hranu panelů. Karta **Hra** má nad výběrem režimů vlastní hlavní nadpis `h1`, stejných 32 px a stejný horní odstup jako ostatní stránky. Kompaktní výběr režimu sdílí maximální šířku a boční okraje; názvy **Nová hra X01 / Cricket / Shooter** navazují pod volbou jako podnadpisy `h2`, nadále 24 px / v úzkém okně 20 px. Celoobrazovková hra si zachovává vlastní rozložení.

Princip vychází ze společných zarovnávacích linií a pevných okrajů [2x Grid Carbonu](https://www.carbondesignsystem.com/building-blocks/foundations/2x-grid/overview) a z jeho [stupnice mezer](https://www.carbondesignsystem.com/building-blocks/foundations/spacing/overview). Limit 1500 px a konkrétní zvolené odstupy jsou aplikací těchto principů na schválenou geometrii Šipek.

## Popisky levé navigace

Popisky mají **13 px / řez 600**, včetně okna do 760 px. Názvy si zachovávají velké počáteční písmeno (Domů, Hra, Hráči); zkratka DEV zůstává verzálkami. Carbon doporučuje pro navigaci sentence case a ve své standardní boční navigaci 14 px / 600; naše kompaktní varianta používá 13 px. Rozměry položek, ikony a barevné stavy zůstávají zachované. Zdroj: [Carbon — UI shell left panel, Typography](https://www.carbondesignsystem.com/building-blocks/core/components/ui-shell-left-panel/specifications).

## Karty her na Domů a v přípravě

Domovské karty X01 / Cricket / Shooter / Killer mají výšku **128 px** (původně 170 px, poté 140 px), do šířky okna 760 px **116 px**. Boky jsou zkosené o **12°**, rohy mají poloměr 8 px. Text je v jedné společné vrstvě s opačným sklonem, takže názvy i popisy zůstávají rovné; dekorativní terč také zachovává původní perspektivu. Mřížka má 14px boční rezervu pro sklon. Barevné motivy a klávesnicový obrys zůstávají zachované. Kompaktní přepínače v přípravě používají stejný sklon 12° a 8px rohy, 9px boční rezervu, jejich výšky zůstávají **82 / 76 / 64 px** podle šířky okna. Vybraný režim je dál barevný a ostatní šedé.

## Tlačítka

### Schválená kompaktní varianta desktopu

Uživatel 28. 11. 2026 výslovně potvrdil kompaktnější podobu výběru hráčů a požaduje se jí držet. Má přednost před starší plošnou 44px variantou v této části aplikace:

- **Přidat / Ve hře / Hotovo: shodně 104 × 40 px**, písmo 14 px, stejný rozměr i v neaktivním stavu. Výška i šířka jsou pevné, nikoli odvozené z délky textu.
- **Hledání a celý přepínač Hráči/Bot: 40 px** na výšku; přepínač má celkovou šířku 224 px, dvě stejně široké volby, bez dodatečného vnějšího polštáře. Mezery mezi ovládáním jsou 12 px.
- **Základní řádek hráče: 64 px**, avatar **36 px**, jméno **16 px**. U botů může řádek růst podle potřebného zalomení vysvětlujícího popisu.
- **Posuvník: 8 px** v Chromium/WebKit, jinde standardní tenká varianta. Tlumený šedý jezdec na průhledném podkladu, jasnější při najetí, bez systémových šipek. Od tlačítek je oddělen 12px odsazením. Objeví se při přetečení; stabilní rezervované místo brání poskakování obsahu. Seznam zůstává ovladatelný kolečkem, tažením i klávesnicí a má přístupně pojmenovanou oblast.

Sdílená `compact-controls` v `controls.css` nastavuje hustotu ovládání a `ui-button--fixed` zajišťuje shodnou šířku akcí. Pro další obdobné desktopové seznamy používat tyto společné styly. Nevracet místní 44px minima nebo automatické šířky pro tyto tři akce bez nového pokynu uživatele. Jiné dlouhé akce, např. Vytvořit a přidat, mohou využít šířku podle obsahu. Globální pravidlo minimální výšky tlačítek respektuje místní proměnnou hustoty.

### Běžné akce mimo kompaktní seznam

Společný styl `ui-button` je v `src/controls.css`, načteném za základními styly v `src/main.tsx`. Používají jej běžné textové akce na Domů, v Nastavení, správě hráčů, přípravách a dialozích her i DEV.

- Základ: alespoň 44 px, písmo 14 px / 600, odsazení 10 × 16 px, mezera 8 px, zaoblení 8 px a ikony 18 px. Delší názvy se mohou zalomit, aby ovládání nepřetékalo.
- `primary`: modrá hlavní akce, např. Uložit nebo Hotovo. Ve výběru do hry jsou jednotlivá Přidat obrysová, Hotovo je hlavní.
- `primary-game`: spuštění hry v barvě daného režimu, s bílým textem. Starší `primary-orange` zůstává dostupnou společnou variantou.
- Bez další varianty: obrysová méně výrazná samostatná akce.
- `secondary`: neutrální vyplněná doprovodná akce, použitá pro Zrušit ve formuláři hráče.
- `text-button`: lehká akce bez viditelného rámečku.
- `danger`: červené potvrzení smazání; ikona mazání a ukončení rozehrané hry mají jemnější červenou podobu.
- Všechny varianty mají hover, aktivní stav, klávesnicový fokus a společné ztlumení při nedostupnosti. Respektují omezený pohyb.

Názvy tlačítek se při rozbalování nemění. Podrobnosti a Upravit nadále používají samostatný lehký `disclosure-action`; stav ukazuje šipka a podbarvení. Herní klávesnice, interaktivní skóre, výběrové přepínače, avatary, dlaždice režimů a navigace mají účelově vlastní geometrii.

## Ikonové ovládání Autodarts na Domů

Start / Stop, Reset a Kalibrovat jsou stejně velká **44 × 44 px** čtvercová tlačítka se společným 8px zaoblením a **18px ikonami**. Akce mají jemně tónovaný podklad a světlou ikonu: Start i Reset shodně tlumeně zelenou, Stop tlumeně červenou a Kalibrovat modrou. Hover a stisk zachovávají významovou barvu, klávesnicový fokus zůstává společný dobře viditelný modrý obrys. Nedostupné akce mají jednotné šedé pozadí, hranu a ikonu. Ikony se liší také tvarem, význam tedy nestojí jen na barvě.

Textový název je v `aria-label`; nápověda po najetí obsahuje stejný název i vysvětlení účinku. Během odesílání je příslušné tlačítko označené `aria-busy`. Podrobnosti zůstávají textové a stejných názvů, logika příkazů se nemění. Tato místní úprava nemění kompaktní geometrii hráčských seznamů ani herní ovládání.

## Formulář hráče

Založení a úprava sdílejí `PlayerNameField` v `PlayersPage.tsx`: stálý popisek nad vstupem, nápověda s limitem 24 znaků a případná chyba přímo pod polem. `aria-invalid` a `aria-describedby` propojují stav s polem. Oblíbený double má vlastní popisek a propojenou nápovědu Volitelné. Pravidla validace a ukládání se neměnila.

Vstup i select mají výšku 44 px, stejné pozadí, spodní hranu a fokus. Vyhledávání hráčů sdílí stejný povrch. Formuláře používají mezery 8 / 12 / 16 / 24 px, společné spodní akce a v malém okně přirozené zalomení. Existující avatary a maximální šířka formuláře 760 px zůstávají zachované.

## Přepínače a připojení

Sdílený `Toggle.tsx` má pevný popisek a dráhu 44 × 26 px, jezdec 20 px, ovládací plochu nejméně 44 px. Zapnutý stav ukazuje poloha, modrá barva i malé zatržítko v jezdci; vypnutý je šedý. Fokus má viditelný obrys, hover zřetelnější hranu. Neaktivní stav používá vlastní šedé barvy bez opakovaného snižování průhlednosti celého řádku. Animace respektuje omezený pohyb.

Volitelný popis je součástí stejného klikacího řádku. `aria-labelledby` odkazuje pouze na název, `aria-describedby` na vysvětlení. Nativní checkbox s rolí switch zůstává ovladatelný mezerníkem. Seznam efektů má 14px názvy a 12px popisy, minimálně 44px řádky s jemnými oddělovači; dlouhý popis řádek přirozeně zvětší. Tato geometrie nemění schválený kompaktní dialog hráčů.

Adresa terče sdílí 44px pole, spodní hranu, podklad, fokus a chybovou barvu s formulářem hráče. Stálý popisek a nápověda vysvětlují formát. Chyba je uvnitř panelu přímo pod polem, propojená přes `aria-describedby` a `aria-invalid`; při editaci se předchozí chyba odstraní, vlastní ověření adresy zůstává při Připojit. Tlačítka a jejich názvy se nemění. Ukázky hlasů se při nedostatku šířky skládají pod sebe, aby se názvy nelámaly po slabikách.

## Rozbalovací sekce

Pravidla X01 / Cricketu, Technické podrobnosti a Pokročilé a informace o aplikaci sdílejí `DisclosureSection.tsx` a `disclosures.css`. Zůstávají nativními `details` / `summary`: celé záhlaví reaguje na kliknutí, Enter a mezerník, více sekcí lze otevřít současně. Obsah zůstává připojený, zavření tedy nemaže rozpracované hodnoty formuláře. Nejde o nové modální ovládání.

Záhlaví má minimálně 56 px, odsazení 8 × 24 px (do 600 px šířky 8 × 16 px), titul 16 px / 600 a 18px šipku vpravo. Vložená technická sekce používá 12px boční odsazení a 14px titul. Delší názvy a souhrny výšku přirozeně zvětší. U pravidel zůstává neměnná akce **Upravit**, v úzkém okně může přejít pod souhrn. Na Domů nadále zůstávají samostatná **Podrobnosti**, bez změny názvu nebo rozměrů.

Otevřený stav má jemné modré pozadí a šipku nahoru, zavřený šipku dolů; hover zvýrazní plochu. Klávesnicový fokus je jeden vnitřní obrys celého záhlaví, nikoli současně další obrys akce. Oddělovač navazuje na obsah s odsazením 16 × 24 px (16 px v úzkém okně), u technického textu 12 px. Pravidla mají mezi skupinami 24 px. Posouvá se stránka, nevzniká další svislý posuvník uvnitř sekce. Přechody respektují omezený pohyb. Tituly mají odpovídající úroveň nadpisu, vnořená Sekce DEV používá `h3`.

## Tabulky statistik

Souhrny a průběhy X01 / Cricketu / Shooteru používají `StatisticsTable.tsx` a `tables.css`. Zobrazení dat je v `GameStatisticsContent.tsx`, otevírání a zavírání dialogů zůstává u jednotlivých her. Výpočty, pořadí hráčů i pořadí historie jsou zachované; X01 dál umožňuje vybrat leg a řadí jeho kola od nejnovějšího.

Jednořádkové záhlaví a řádky mají **40 px**, text **14 px**, portréty **24 px**, boční odsazení **12 px**. Víceřádkové hody v X01 výšku přirozeně zvětší. Záhlaví má tlumený odlišný povrch, řádky jemné oddělovače a hover pro snazší čtení. Jména jsou vlevo, čísla a odpovídající názvy sloupců vpravo. `tabular-nums` drží stejně široké číslice. Legy / průměr, MPR a body / úspěšnost jsou podle hry zvýrazněné řezem 600 a tlumenou modrou. Přehoz dál obsahuje text BUST a červenou barvu, zavření zelenou a doplňující text pro čtečku. Hody mají 12px monospace, jména nejsou zkracovaná trojtečkou.

Každá tabulka má popisek pro čtečku, sloupcové i řádkové hlavičky `scope` a pojmenovanou oblast dostupnou přes Tab. Široká tabulka se posouvá uvnitř této oblasti, také šipkami klávesnice; celý dialog vodorovně nepřetéká. Posuvník sdílí 8px vzhled bez šipek. Svisle se dál posouvá tělo dialogu, jeho záhlaví a zavření zůstávají dostupné. Výběr legu má 40px select se stejným povrchem a fokusem jako ostatní formuláře. Prázdná historie má ve všech třech hrách stejné kompaktní sdělení, bez nových akcí. Tabulky nemají nefunkční třídicí ani výběrové ovládání.

Inspirace pro hustotu řádků, záhlaví a hover: [tabulky Carbonu](https://www.carbondesignsystem.com/building-blocks/core/components/data-table/guidelines).

## Kategorie Nastavení

Nastavení tvoří čtyři samostatné rozbalovací panely: **Připojení / Autodarts**, **Zvuk / Zvuk a hlasatel**, **Zábava / Zábavné efekty** a **Systém / Pokročilé a informace o aplikaci**. Při vstupu jsou zavřené a jejich záhlaví ukazují aktuální stav. Kategorie má 12px popisek, panel 16px nadpis a běžné záhlaví nejméně 88 px; delší obsah přirozeně roste. Odstup panelů je 12 px. Stav je kompaktní, s ikonou a barvou, pokročilá sekce ukazuje verzi a dostupnost DEV.

Všechny panely používají `DisclosureSection`. Celé záhlaví ovládá rozbalení myší, Enterem i mezerníkem a může být otevřeno více kategorií současně. Přepínače jsou uvnitř obsahu, samostatně od rozbalovacího záhlaví. Zavření ponechá obsah připojený a zachová rozepsané hodnoty. Technické podrobnosti zůstávají vnořené pod Autodarts. Obsah má společné mezery 16 px a svisle se posouvá stránka. Chyba připojení a příprava či chyba hlášení jmen jsou rozpoznatelné i v zavřeném záhlaví. Názvy ovládání a pravidla ukládání zůstávají zachované.

## Načítání a prázdný obsah

`ContentState.tsx` a `content-states.css` sjednocují načítání hráčů, nenalezené hráče a televize, prázdné statistiky, seznam i detail zpráv a historii hlasatele. Prázdný obsah má klidný neutrální povrch, 14px vysvětlení a podle kontextu 16px nadpis a dekorativní ikonu. Běžné odsazení je 24 px, v úzkém okně 16 px; kompaktní varianta používá 12 px, ve statistikách 16 px. Zachovává dosavadní text a dostupné akce v okolí. Chyba načtení má přednost před výzvou k založení prvního hráče. Prázdný seznam zpráv nemá neúčelné stránkování.

Načítání má 18px indikátor a vždy čitelný text, `role="status"` a minimální výšku 64 px; vložená varianta má 40 px. Omezený pohyb zastaví otáčení, text zůstává. Změny výsledků hledání mají zdvořilé oznámení pro čtečku. Indikátory a ilustrativní ikony jsou dekorativní, nevytvářejí další fokus. Nevznikají nové celostránkové blokující vrstvy.

Inspirace: [prázdné stavy Carbonu](https://www.carbondesignsystem.com/building-blocks/core/patterns/empty-states) a [načítání](https://www.carbondesignsystem.com/building-blocks/core/patterns/loading).

## Dokončení společného ovládání

Filtry DEV a pole hlasatele sdílejí 44px výšku, podklad, spodní hranu a fokus s ostatními formuláři. Součet kola má stálý popisek a propojenou nápovědu. Rychlé ukázky mají běžný `ui-button` včetně fokusu. Filtry se v úzkém okně skládají pod sebe. Správa hráčů používá `compact-controls`, základní řádky 64 px, ikony akcí 40 px, portréty 36 px a jména 16 px; doplňující preference se v úzkém okně přesune pod jméno a řádek přirozeně roste. Profilový formulář dál používá 44px ovládání.

Hlavní herní akce a aktivní hráč používají plnou barvu příslušné hry z `game-themes.css`. X01 na pokyn uživatele znovu používá původní `#ee5836` pro aktivního hráče, souhrn tahu, značku opravy i tlačítko Začít hru; při hoveru hlavní akce `#d94b2c`. Shooter používá stejnou rozbalovací sekci pravidel s akcí **Upravit** jako ostatní hry.

Názvy X01, Cricket, Shooter a Killer mají jednotnou světlou barvu, bez tónování podle hry. Platí pro dlaždice na Domů, nadpisy přípravy i rozehrané hry v aplikaci a TV receiveru. Příprava a hra používají `#f3f4f5`, názvy dlaždic bílou. Barevné podklady a významové stavové prvky se tím nemění.

`scrollbars.css` rozšiřuje tenký 8px posuvník bez šipek také na stránky, navigaci, DEV, hlasatele a herní oblasti. Seznam zpráv s obsahem a detail JSON / původního textu mají pojmenovanou oblast, fokus a ovládání klávesnicí. Existující geometrie a rezervované místo posuvníků v dialogu hráčů zůstávají zachované.

Při přechodu mezi stránkami či přípravami se hlavní obsah vrací nahoru. Vedlejší terč v X01 zůstává součástí rozložení i do 1100 px; do 760 px se skládá pod panely do společné posuvné oblasti. Úzké zobrazení aktivního hráče řadí ostatní pod něj v přirozeně vysokých řádcích.

## Dialogy

Všechny dialogy používají `app-dialog` a společné záhlaví `DialogHeader` z `DialogLayout.tsx`. Spodní akce sdílí `DialogFooter`. Styly jsou v `src/dialogs.css`, načteném za společným ovládáním. Vlastní otevírání přes `showModal`, Escape, obsluhy a počáteční fokus zůstávají u jednotlivých dialogů.

Záhlaví má nadpis 24 px (20 px v malém okně), případný drobný název režimu a křížek s 44px plochou. Odsazení je 24 px, v menším okně 16 px; zaoblení 16 px a společné tlumení pozadí. Výběr hráčů používá šířku 700 px, statistiky 940 px, potvrzení 440 px a oprava zásahu 380 px, vždy omezené oknem.

Posouvá se obsahová část, záhlaví a spodní akce zůstávají dostupné. Ve výběru hráčů jsou při běžné výšce pevné také přepínače a hledání. V okně do 480 px výšky se posouvá celá obsahová část včetně hledání, aby byl přístupný i samotný seznam. Statistiky mají vlastní posuvné obaly širokých tabulek; svislé posouvání dlouhého obsahu řídí tělo dialogu.

Hlavní akce je vpravo. U potvrzení ukončení zůstává hlavní bezpečné **Pokračovat ve hře**, které má také počáteční fokus; **Ukončit hru** je vlevo. U rozhozu je vpravo **Spustit rozhoz**, vlevo **Zpět do hry** s dosavadním počátečním fokusem. Do šířky 480 px se dvojice přirozeně skládá pod sebe. Texty se nemění.

## Stavové a chybové zprávy

`InlineNotice.tsx`, `StatusIcon.tsx` a `src/notices.css` sjednocují systémovou zpětnou vazbu. Krátká zpráva má výšku 40 px, písmo 14 px, odsazení 8 × 12 px, 18px ikonu a jemný podklad s barevným levým okrajem. Delší zpráva roste podle textu a zalamuje i dlouhé cesty k souborům.

- Informace a probíhající operace: modrá `#9cc9f4`, informace má symbol i, probíhající stav hodiny.
- Úspěch: zelená `#84d9a9`, kruh se zatržítkem.
- Upozornění: žlutá `#f2ce73`, trojúhelník s vykřičníkem.
- Chyba: červená `#ffb4ab`, kruh s křížkem.
- Neutrální stav: šedá `#a9b5c6`, kruh s pomlčkou.

Text zprávy zůstává světlý; význam se rozlišuje ikonou i barvou. Chyby mají `role="alert"`, ostatní zprávy `role="status"`. Ikony jsou dekorativní pro čtečku, aby neopakovaly již srozumitelný text. Volitelné zavření zachovává název **Zavřít oznámení** a má 40px plochu. Zprávy se samy neschovávají; křížek se přidává jen tam, kde už bylo zavření dostupné.

Zpráva patří k místu, kde vznikla: chyba adresy je přímo pod polem v panelu Autodarts, odpověď Start/Stop/Reset pod příslušným panelem Domů, chyba aktualizace v jeho podrobnostech, chyba práce s hráči v daném formuláři nebo dialogu. Výjimkou jsou systémové chyby zavření a fullscreen, které mají společnou plovoucí oblast. Drobné validační chyby jednotlivých polí zůstávají přímo pod polem, s dosavadním zvýrazněním a propojením.

Malé stavy `HomeStatus` na Domů a v připojení Nastavení používají stejnou paletu a 14px ikony. Zachovávají kompaktní 12px text. Obnovování spojení je upozornění, běžné připojování nebo kontrola aktualizací průběžný stav. Potvrzení přidání do sestavy má jen drobnou zelenou ikonu v existujícím footeru, dosažený limit žlutou; tlačítka Přidat / Ve hře / Hotovo dál přesně 104 × 40 px.

Inspirace: [tlačítka](https://www.carbondesignsystem.com/building-blocks/core/components/button/guidelines), [vstupy](https://www.carbondesignsystem.com/building-blocks/core/components/text-input/guidelines), [přepínače](https://www.carbondesignsystem.com/building-blocks/core/components/toggle/guidelines), [rozbalovací sekce](https://www.carbondesignsystem.com/building-blocks/core/components/accordion/guidelines), [mezery](https://www.carbondesignsystem.com/building-blocks/foundations/spacing/overview), [dialogy](https://www.carbondesignsystem.com/building-blocks/core/components/modal/guidelines), [oznámení](https://www.carbondesignsystem.com/building-blocks/core/components/notification/guidelines).

## Killer — 4. 12. 2026

Čtvrtá dlaždice Killer používá stávající motiv terče a vlastní fialový akcent. Kompaktní přepínač na desktopu má čtyři sloupce; vybraný režim zůstává barevný a ostatní šedé. Nová příprava používá společné hráče, Pravidla hry / Upravit a `SegmentedControl`. Rozměry Přidat / Ve hře / Hotovo (104×40), řádků, avatarů ani názvy akcí se nemění. Pod 600 px se pouze volby Killeru skládají do řádků při zachované ovládací výšce.

Herní karty obsahují jméno s avatarem, velké vlastní číslo, životy s číslem a srdci, stav a legy. Aktivní má plný fialový podklad, vyřazený tlumený podklad, přeškrtnuté číslo a slovní stav. Stav není vyjádřený jen barvou. Od **0.1.31** je samostatná horní nápověda odstraněná na PC i TV; stavy terče včetně vytažení šipek používají společné hlášení jako X01. Aktivační požadavek má rámeček pouze před aktivací; aktuálnímu neaktivovanému hráči během otevřeného tahu pomalu pulzuje podklad a obrys (1,8 s), text nemizí. Po aktivaci / dokončení tahu nebliká, při `prefers-reduced-motion` zůstává statické zvýraznění. Používají se společné hody, klávesnice, spodní ovládání, nabídka a statistický dialog. V úzkém okně se karty a klávesnice posouvají v jedné oblasti, ovládání zůstává dostupné. Posuvníky jsou zapojené do společného `scrollbars.css`: 8px, bez šipek, s fallbackem pro ostatní enginy. TV sdílí stejné komponenty a zvětšenou sazbu, všech osm hráčů zůstává viditelných.

## Rozšíření Cricketu — 3. 12. 2026

Poslední upřesnění 31. 12.: nad levým sloupcem není viditelný nápis Číslo (jen přístupný název hlavičky). Na desktopu i TV podbarvení cíle vyplňuje celou výšku řádku, s bočním odsazením 8 px a 8px rohy. Sdílený podklad je pseudo-element sticky buňky, nezávislý na výšce textu. Ztlumení zavřených čísel je stejné v obou případech.

Levý seznam má po navazující připomínce 31. 12. sjednocené jemné grafitové podklady čísel `#1a222b` s 8px rohy a optickým posunem textu .06em dolů; uzavřená čísla mají podklad `#151a20` a původní ztlumený text. Podklady nejsou tlačítka. Vodorovné čáry jsou v levém sloupci potlačené, pravá hrana má jemný oddělovač. Řádky, velikosti čísel a hráčské sloupce zůstávají stejné. Vlastní vzhled je v `game-appearance.css`, oba režimy používají `cricket-target-label` ze společné komponenty.

Po upřesnění 31. 12. mají cíle v levém sloupci ScoreDisplay **52 px**, v desktopovém okně do 740 px výšky **48 px**, na TV **80 jednotek** pevné plochy 1920 × 1080. Nahrazuje to původně zvětšených 64 / 56 px na notebooku, které uživatel vyhodnotil jako příliš velké. Platí také pro BULL, Low a skryté `?`. Velikost a šířku sloupce **128 / TV 152 px** sdílí tokeny `--game-cricket-target-size` / `--game-cricket-target-width` v `game-appearance.css`; stejná šířka vstupuje do minima celé tabulky. Kompaktní řádkování .75 a nulové svislé odsazení cílových buněk nechávají místo všem sedmi cílům na notebooku. Nízké desktopové okno má hlavičku 166 px s 8px svislým odsazením. TV už cíle nezmenšuje na 32 px. Barvy a zavřené řádky se nemění.

Příprava Cricketu používá v existujícím panelu Pravidla hry dvě nezávislé skupiny společného `SegmentedControl`: Bodování (Body sobě / Body soupeřům / Bez bodů) a Varianta (Klasický / Low / Random / Hidden). Konec zápasu zůstává. Akce se vždy jmenuje Upravit, souhrn obsahuje obě volby a pravidla pod panelem jsou viditelná i po zavření. Pod 600 px se pouze tyto skupiny Cricketu skládají: bodování do jednoho sloupce, varianta a konec zápasu do dvou; tlačítka mají stále 44 px. Rozměry hráčských dialogů ani ostatních her to nemění.

Tabulka má stále sedm řádků, jejich obsah určuje varianta. Hidden ukazuje `?` s přístupným popisem Skryté číslo, odhalené číslo se objeví ve stejném řádku pro všechny hráče. Bez bodů nezobrazuje bodové skóre ani bodové statistiky, počet legů má viditelný popisek Legy. Cut Throat odlišuje trestné body ve skóre, celkem rozdané body v pásu kola a příjemce v historii. Stejné komponenty používá TV receiver. Ověřená příprava při 1280×900 / 360×800 bez vodorovného přetečení; podrobné výsledky v `PREDANI.md`.

## Shooter — dokončené varianty, zdroje 4. 12. 2026

Klasický a Nový cíl po šipce mají společnou přípravu s neměnnou akcí Upravit a stále viditelným popisem varianty. V okně do 600 px jsou volby varianty / konce / času v řádcích, osm počtů kol (5 / 6 / 9 / 10 / 12 / 15 / 20 / 25) ve čtyřech sloupcích, stejně jako na desktopu; výška jednotlivé volby je stále 44 px. Týká se pouze přípravy Shooteru, kompaktní hráčské dialogy 104×40 / 64 / 36 / 16 px se nemění. Aktivní karta Shooteru používá plnou modrou svého herního akcentu. Na úzké herní ploše jsou cílové číslo a terč pod sebou; velký BULL má vlastní čitelnou velikost, zvýrazní se střed, body se nezaměňují za zásahy.

Panel Shooteru se nikdy neroztahuje na celou výšku okna podle počtu hráčů. Výšku určuje společný výpočet X01 z dostupné plochy, s maximem 360 px; při přetečení se posouvá seznam. Jeden hráč má jeden panel široký nejvýše 480 px. Výška při stejné ploše zůstává stejná pro 1–8 hráčů i při otevření klávesnice. TV přes readOnly si zachovává vlastní rozložení. Timeout v horním pásu má ikonu přeškrtnutých hodin: 1em podle společného písma hodnot hodů (desktop 36 px / TV 42 px / úzké okno 18 px), bez vlastní drobné typografie. ČAS zůstává v historii / přístupném názvu a nápověda vysvětluje Čas vypršel. MIMO v horním pásu nově zobrazuje ikona šipky míjející terč: malý terč nad vodorovnou letící šipkou, podle schváleného návrhu. Sdílí stejné rozměry a barvu se symbolem timeoutu; při opravě se vejde vedle tužky. Přístupný popisek zachová MIMO a tooltip říká Mimo terč, historie / statistiky zůstávají textové.

Shooter od zdrojové úpravy 19. 12. 2026 přidává po skutečném hodu jednorázové zelené / červené rozsvícení vnějšího okraje, samostatnou SVG vrstvu nad časovým prstencem. r=274, měkký široký obrys 10 SVG / opacity .25 a jasný obrys 5 SVG, zelená #24cb82 při bodovaném zásahu / červená #ff6a6a při netrefě. Jeden 650ms průběh bez změny velikosti nebo blikající smyčky. Zlatý vybraný cíl i jeho číslo a standardní barvy terče zůstávají. V režimu omezeného pohybu stálá opacity .8 po stejnou krátkou dobu. Hráčské panely a typografie beze změny.

Rozstřel při remíze Shooteru používá přímo BullOffArena / BullOffResults z X01, bez vlastní geometrie nebo menšího písma. Běžné karty / ruleta se během rozstřelu nahradí touto společnou arénou; horní tři hody Shooteru jsou skryté. Výsledky mají označení SHOOTER · ROZHOZ NA STŘED a tlačítko Zobrazit výsledek hry; X01 ponechává své dosavadní popisky.

## TV Shooter: výška panelů a pohyb rulety — 19. 12. 2026

Shooter sdílí s X01 tvPanelLayout a společné game-player-list--tiles. TV používá pevné vypočtené řádky 270–360 jednotek, nejvýše dvě řady a podle potřeby více sloupců; jedna karta nikdy nezaplní celou výšku okna. Terč a světlo jsou samostatné statické SVG v HTML vrstvách. Rotace přes Web Animations API používá původní cubic ease-out 3200 ms, meč po směru / volitelný terč proti směru, bílé jádro / zlatý obal a výsledek zůstávají. Žádné React setState v rAF; světlo ani terč se při každém TV snapshotu nerestartují.
