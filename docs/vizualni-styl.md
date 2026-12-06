# Vizuální styl ovládání

Šipky přebírají hierarchii akcí, konzistentní rozměry a formulářové stavy z Carbon Design Systemu. Zachovávají vlastní tmavé barvy, tlumenou modrou společného ovládání a barevné akcenty jednotlivých her. Carbon React není přidanou závislostí.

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

**X01 je společný grafický vzor pro všechny hry**, nikoli pouze pro horní pás. `src/game-appearance.css` sdílí herní typografii, velikosti jmen a statistik, rádius panelů i mezery. Výchozí herní jméno má **22 px / 600**, statistika **20 px**, její hodnota **22 px / 750**, pomocný text alespoň **16 px**; kompaktní okno používá jména 20 px a hodnoty 20 px. Velké skóre, vlastní číslo Killeru, body Cricketu i cíl Shooteru používají **ScoreDisplay (Bebas Neue), váha 400**, stejně jako zbytek v X01. Jména a ostatní text sdílejí systémový font. Horní hody si zachovávají výrazné číslice původního pásu X01. Rozměry jsou místní pro rozehranou hru; schválenou geometrii výběru hráčů nemění.

Shooter a Killer používají společné `score-card`, `score-head`, `player-score-line` a odznak legů z X01, stejné neutrální povrchy / 18px rohy a plně barevného aktivního hráče. Shooter má čitelné zásahy a úspěšnost místo drobného textu a slova „bodů“ pod číslem. Jeho hlavní panel ukazuje velké číslo stejným fontem jako skóre X01; popisky Cíl a Čas na šipku jsou odstraněné, čas má jen hodnotu se značkou s; opakovaný výklad pravidel a řádek „Bez časového limitu“ jsou z rozehrané plochy odstraněné. Časomíra a důležité pokyny při časované hře zůstávají. Delší seznam s minimální čitelnou výškou karet se posouvá tenkým společným posuvníkem bez šipek a sleduje aktivního hráče. Na TV se 5–8 hráčů skládá do dvou sloupců.

Po losování časovaného Shooteru následuje i bez připojeného Autodarts automaticky velké **3–2–1** v místě čísla cíle s popiskem Připrav se; samotný cíl zůstává jako číslo s ikonou šipky i zvýraznění na terči. Potom se vrátí velký cíl a běží celý limit s **56px číslicemi ScoreDisplay** (TV 72 px) a pruhem zbývajícího času. Explicitní pauza a oprava již zapsaného hodu automatický start blokují; běžné zadávání z klávesnice ani počáteční offline stav jej neblokuje. Odpočet je společný pro hosta a TV a neopakuje se drobně ve spodním řádku panelu.

Cricket zachovává tabulku potřebnou pro hru, ale jeho záhlaví sdílí font skóre, jména, legové odznaky a čitelné statistiky X01. Aktivní jméno je bílé. Varianty Cricketu a Killeru už nejsou drobným textem uvnitř nadpisu. Killerovy stavy mají 16px text, životy 20px text a 24px srdce. Vítězný Shooter používá společný výsledkový panel X01. Jednotlivé hry si zachovávají barevnou identitu a údaje potřebné pro svá pravidla. V úzkém okně se klávesnice Cricketu skládá pod tabulku a nezmenší ji na nulovou šířku; tabulka má vlastní posun v obou směrech.

TV receiver importuje stejný soubor; jména používají 28 px, statistiky 22 / 24 px a pomocné texty 20 px. Jeho změny se projeví po samostatném nasazení receiveru.

## Horní pás Shooteru — aktualizace 5. 12. 2026

Losovací kolo Shooteru (6. 12. 2026) je součástí hlavního panelu cíle, ne samostatné modální okno. Nahrazuje původní svislý pás a zabírá během losování místo běžného cíle i živého terče. Na další pokyn uživatele zvětšené z limitu **480 → 760 px**, s minimálním odsazením a stavem v levém horním rohu, takže kruh využije dostupnou výšku. V úzkém okně se nadpis skládá nad kolo. Má **stejné krémové / černé single výseče, červeno-zelené double a triple prstence, světlé dráty a čísla na černém vnějším obvodu jako živý terč**. Paletu `DARTBOARD_COLORS` a pořadí `BOARD_NUMBERS` sdílí s živým terčem; jeho dosavadní barvy se nemění. **Graficky se losuje pouze cíl**: terč zpomaluje a po 1 200 ms zastaví pod jediným ukazatelem. Čas se vybere na pozadí; sekundový prstenec, jeho ukazatel i měnící se sekundy jsou odstraněné. Single výseče pokračují ke středovému panelu. Až po zastavení se zobrazí výsledný čas společně s cílem na 400 ms s jemně svítícím obvodem. Modrá Shooteru je vyhrazená ukazateli a zvýraznění výsledku. Číslice kola i středu sdílejí ScoreDisplay s X01, nadpis je 22 px. Terč během losování nepřekrývá kolo ani neodhaluje budoucí zásah. Kolo se přizpůsobí výšce i šířce panelu, v úzkém okně se obsah skládá a dovolí posun. `prefers-reduced-motion` zobrazí během čekání statické kolo s otazníkem a pak společný výsledek bez rotace; délka přípravy zůstává stejná. Měnící se kandidáti jsou skrytí čtečce, zpřístupněný je stav losování cíle a následný výsledek cíle i času. Spodní lišta Shooteru nemá duplicitní MIMO; netrefa se zapisuje společnou komponentou klávesnice.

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

Herní karty obsahují jméno s 36px avatarem, velké vlastní číslo, životy s číslem a srdci, stav a legy. Aktivní má plný fialový podklad, vyřazený tlumený podklad, přeškrtnuté číslo a slovní stav. Stav není vyjádřený jen barvou. Nad hrou je konkrétní nápověda pro aktivaci, útok, výběr i dokončení tahu. Používají se společné hody, klávesnice, spodní ovládání, nabídka a statistický dialog. V úzkém okně se karty a klávesnice posouvají v jedné oblasti, ovládání zůstává dostupné. Posuvníky jsou zapojené do společného `scrollbars.css`: 8px, bez šipek, s fallbackem pro ostatní enginy. TV sdílí stejné komponenty a zvětšenou sazbu, všech osm hráčů zůstává viditelných.

## Rozšíření Cricketu — 3. 12. 2026

Příprava Cricketu používá v existujícím panelu Pravidla hry dvě nezávislé skupiny společného `SegmentedControl`: Bodování (Body sobě / Body soupeřům / Bez bodů) a Varianta (Klasický / Low / Random / Hidden). Konec zápasu zůstává. Akce se vždy jmenuje Upravit, souhrn obsahuje obě volby a pravidla pod panelem jsou viditelná i po zavření. Pod 600 px se pouze tyto skupiny Cricketu skládají: bodování do jednoho sloupce, varianta a konec zápasu do dvou; tlačítka mají stále 44 px. Rozměry hráčských dialogů ani ostatních her to nemění.

Tabulka má stále sedm řádků, jejich obsah určuje varianta. Hidden ukazuje `?` s přístupným popisem Skryté číslo, odhalené číslo se objeví ve stejném řádku pro všechny hráče. Bez bodů nezobrazuje bodové skóre ani bodové statistiky, počet legů má viditelný popisek Legy. Cut Throat odlišuje trestné body ve skóre, celkem rozdané body v pásu kola a příjemce v historii. Stejné komponenty používá TV receiver. Ověřená příprava při 1280×900 / 360×800 bez vodorovného přetečení; podrobné výsledky v `PREDANI.md`.

## Shooter — dokončené varianty, zdroje 4. 12. 2026

Klasický a Nový cíl po šipce mají společnou přípravu s neměnnou akcí Upravit a stále viditelným popisem varianty. V okně do 600 px jsou volby varianty / konce / času v řádcích, šest počtů kol ve třech sloupcích; výška jednotlivé volby je stále 44 px. Týká se pouze přípravy Shooteru, kompaktní hráčské dialogy 104×40 / 64 / 36 / 16 px se nemění. Aktivní karta Shooteru používá plnou modrou svého herního akcentu. Na úzké herní ploše jsou cílové číslo a terč pod sebou; velký BULL má vlastní čitelnou velikost, zvýrazní se střed, body se nezaměňují za zásahy.
