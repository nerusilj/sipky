# Vizuální styl ovládání

Šipky přebírají hierarchii akcí, konzistentní rozměry a formulářové stavy z Carbon Design Systemu. Zachovávají vlastní tmavé barvy, tlumenou modrou a oranžové spuštění hry. Carbon React není přidanou závislostí.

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
- `primary-orange`: oranžové spuštění hry, s bílým textem.
- Bez další varianty: obrysová méně výrazná samostatná akce.
- `secondary`: neutrální vyplněná doprovodná akce, použitá pro Zrušit ve formuláři hráče.
- `text-button`: lehká akce bez viditelného rámečku.
- `danger`: červené potvrzení smazání; ikona mazání a ukončení rozehrané hry mají jemnější červenou podobu.
- Všechny varianty mají hover, aktivní stav, klávesnicový fokus a společné ztlumení při nedostupnosti. Respektují omezený pohyb.

Názvy tlačítek se při rozbalování nemění. Podrobnosti a Upravit nadále používají samostatný lehký `disclosure-action`; stav ukazuje šipka a podbarvení. Herní klávesnice, interaktivní skóre, výběrové přepínače, avatary, dlaždice režimů a navigace mají účelově vlastní geometrii.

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
