# Shooter

Dokončený ve zdrojích 4. 12. 2026. **Shooter je dostupný z Domů a Hra bez DEV.** Verze zdrojů zůstává 0.1.19. Samostatná Windows EXE v `outputs/windows/0.1.19/` ani Linux vydání 0.1.18 tyto nové varianty a zpřístupnění neobsahují; instalační balíčky se nyní nesestavovaly.

## Varianty a podklady

**Klasický** vychází z G09 Shooter v [návodu výrobce Karella Premium Silver](https://www.king-of-sports.de/media/pdf/a7/52/3c/807501_winsport_dartboard-karella-premium-silverQg6vPVjI7ApO3.pdf), str. 14: několik šipek do stejného náhodného cíle, single/double/triple za 1/2/3 body; při vylosovaném středu vnější 2 a vnitřní 4 body. Vyhrává nejvyšší skóre. V aplikaci je jeden společný cíl na celé kolo všech hráčů, každý na něj hází tři šipky. Losuje se 1–20 a BULL; bez bezprostředního opakování mezi koly. Společný los pro všechny hráče, řešení remízy a přesná nabídka délky jsou konkrétní pravidla naší aplikace; starší návod tyto podrobnosti neurčuje.

**Nový cíl po šipce** zachovává původní schválenou hru z 19. 11. 2026: po každém pokusu (i minutí) jiné číslo 1–20, nikdy BULL; libovolný single/double/triple správného čísla dává právě 1 bod. Los je pro každou návštěvu vlastní. Podklady pro Shoot-Out a původní návrh jsou v [průzkumu náhodných cílů](nahodny-cil-vyzkum.md).

Sousední **Trap Shoot (G10)** z návodu je samostatná hra: tři přesně určené segmenty, společný limit 15 sekund a závod na 15 bodů. Není vydáván za variantu Shooteru ani zaměněn za náš limit na jednotlivou šipku.

## Příprava a konec hry

- 1–8 hráčů včetně všech tří obtížností botů, volitelné náhodné pořadí. Sestava se za hry nemění.
- Výchozí nová sestava: **Klasický / 6 kol / bez časového limitu**.
- Obě varianty nabízejí **5 / 6 / 9 / 10 / 12 / 15 kol** nebo **první na 15 bodů**. Nabídka zachovává původních 5/10/15 a přidává 6/9/12. Jde o naše volby délky, nikoli tvrzení, že všechny patří k G09 Premium Silver.
- Při hře na kola odehraje každý stejný počet tahů. Nejvyšší skóre vyhrává, při shodě se vítězství dělí.
- Závod končí při dosažení **alespoň 15 bodů**, i uprostřed tahu. Klasický nemusí trefit přesně 15 a nemusí doházet zbývající šipky.
- Volby času **Bez limitu / 10 / 15 sekund / Náhodný čas** jsou doplněk aplikace, nikoli původní pravidla G09. Nové hry na pokyn uživatele losují **3, 5 nebo 8 sekund na šipku**. Čas běží i bez Autodarts a při běžném zadávání z klávesnice; otevření klávesnice ani nový ruční hod jej nepozastavují. Oprava již zapsané šipky a Zpět čas pozastaví. Boti mají společné tempo hodů a limit nevyužívají, na losování ale počkají.
- Pravidla se upravují společnou sekcí **Pravidla hry → Upravit**, název se při rozbalení nemění. Podrobný popis varianty a podmínky výhry zůstává viditelný i se sbalenou sekcí.
- `sipky.lastShooterSetup` pamatuje pravidla i sestavu, poslední režim se zapíše až při startu. **Starší pravidla bez `variant` zachovají Nový cíl po šipce**, dosavadní kola i čas. Poškozená sestava použije nové výchozí hodnoty. Rozehraná hra se po restartu neobnovuje.

## Body, opravy a statistiky

- Neplatný cíl, MIMO, bouncer, timeout a vynechání dávají nulu. U Klasického střed boduje pouze při cíli BULL. Neexistující triple BULL je neplatný.
- Horní pás má stejný čistý vzhled jako X01: tři velké hody (před hodem ikona šipky) a bodový součet bez drobných popisků cíle, pořadí pokusu, bodů za šipku či slova „body“. Úspěšný zásah je zelený, opravu označuje tužka. Cíl zůstává ve velkém panelu; cíle předchozích pokusů a jejich body jsou v historii i přístupných popiscích hodů. Součet má body, nikoli počet zásahů. U BULLu se zvýrazní střed živého terče.
- Celá rozehraná obrazovka přebírá vzhled X01: stejné písmo číslic pro body i cíl, systémová jména, společné karty, čitelné zásahy / úspěšnost a společný výsledkový panel. Ve velkém panelu je samotné číslo cíle a případný čas se značkou s, bez viditelných popisků Cíl a Čas na šipku; pravidla jsou v přípravě a při hře bez limitu se nevypisuje zbytečný řádek časomíry. Časované stavy a potřebné pokyny zůstávají. Více hráčů má vlastní posuvný seznam se sledováním aktivního hráče; na TV je při 5–8 hráčích dvojice sloupců. Přesné společné rozměry jsou ve [vizuálním stylu](vizualni-styl.md).
- Spodní lišta má Zpět, Klávesnice a Další hráč podle stavu hry. Samostatné MIMO je odstraněné; netrefa se zapisuje tlačítkem MIMO ve společné klávesnici pro zadání hodu.
- Stav připojení Autodarts ukazuje pouze společná spodní lišta; hlavní panel neopakuje hlášku o čekání na připojení. Pokračovat umožňuje obnovit pauzu a timeout také bez terče. S připojeným terčem po timeoutu nebo opravě vyžaduje prázdný terč; při čistě ruční hře se na fyzické vyprázdnění nečeká. Samostatná TV bez spodní lišty si informaci o odpojení zachovává.
- Karty i statistiky oddělují **body, úspěšné zásahy, pokusy a skutečně zapsané šipky**. Úspěšnost = úspěšné zásahy / pokusy, takže triple není 300 %. Timeouty a vynechání patří mezi pokusy, ne mezi skutečné šipky. Historie uvádí cíle, hody, body, ČAS a vynechání.
- Kliknutí na zapsaný pokus otevře opravu, Zpět vrací i přes hranici tahů a přes výsledek. Los zůstává stabilní při opravách, JSON replay i návratu do předchozího kola. Seed se ukládá do hry a záznamu startu.
- Ručně zadaný nebo opravený tah po třetím pokusu automaticky předá hráče; výherní šipka v závodu potvrdí výsledek i dříve. První dvě šipky bez vítězství hráče nepřepnou. **Další hráč** umožňuje předčasné potvrzení s dotazem a doplněním vynechaných pokusů.
- Čistě fyzický tah bez ručního zásahu potvrzuje prázdný terč. Ruční opravy zůstávají platné i při dalších snapshotech a po dokončení tahu spustí automatické předání. Staré šipky se pak nepřevezmou dalšímu hráči, fyzický příjem čeká na vyprázdnění terče. Postupné vytahování skóre nemaže a opakovaný prázdný snapshot nepřepne dvakrát. Další přijaté fyzické šipky po živém vítězství se při zrušení vítězného hodu znovu přepočítají.
- Odveta zachová pravidla a sestavu, otočí začínajícího hráče a vytvoří nový seed.
- Boti v Klasickém cílí triple / vnitřní BULL, v původní variantě velký single; používají společný rozptyl a čekají na začáteční hlášku. Zpět je pozastaví.
- Hlasatel oznamuje začátek hry a jména hráčů. Bodové součty ani náhodná čísla nehlásí. Žádné nové hlasové soubory.

## Časovaný Shooter

Nově připravované hry mají losovací kolo ve stylu šipkového terče přímo v panelu cíle. **Graficky se losuje pouze číslo**: číselný terč se během **1 200 ms** zpomalí a zastaví přesně pod pevným ukazatelem. Náhodný čas 3/5/8 s se vybere na pozadí bez vlastního prstence, ukazatele nebo měnících se sekund. Po zastavení se ve středu zobrazí skutečný cíl a čas na **400 ms**, teprve potom může začít odpočet. Písmo a modrá paleta navazují na společný vzhled X01. V Klasickém se losuje jednou pro celé kolo a všichni hráči mají stejný cíl i čas. V režimu Nový cíl po šipce proběhne nový los před každou šipkou. Pravidla bodování a dosavadní los čísel se nemění. Volba náhodného času se pamatuje se sestavou; starší uložené sestavy zachovají variantu a druh časového limitu, při přípravě nové hry dostanou ruletu a nový los 3/5/8 s. Staré záznamy bez randomTimeVersion zachovají původní 5/8/10/15 s pro stabilní replay, nové sestavy mají randomTimeVersion: 2. Staré herní záznamy bez `roulette` zachovávají původní průběh bez animace.

Cíle i časy se odvozují z uloženého seedu. Zpět, oprava, přerušení animace ani JSON replay nevyrobí výhodnější los. Průběh hry ve statistikách u náhodného času ukazuje také vylosované sekundy. Animace nezobrazuje měnící se čísla čtečce obrazovky a respektuje omezený pohyb.

Kolo vyplňuje dostupnou výšku panelu (šířkový limit 760 px) a přebírá paletu živého terče: krémové / černé single výseče, červené / zelené double a triple prstence, čísla na černém obvodu a světlé dráty. Single výseče pokračují až ke středu, sekundový prstenec je odstraněný; vybraný cíl má modré zvýraznění Shooteru.

1. Po odhalení cíle a času také bez připojeného Autodarts **automaticky následuje velký odpočet 3–2–1**, bez potvrzení Připravit hod. Číslice dočasně zaujmou místo velkého cíle, pod nimi zůstává skutečný cíl s ikonou šipky a náhodný čas bez textových popisků. Potom se vrátí velký cíl a začne celý limit: zbývající sekundy jsou výrazné číslice ScoreDisplay nad ukazatelem průběhu. Během losování ani odpočtu se čas na hod nekrátí. Také další hráč ve společném již vylosovaném kole Klasického dostane automatické 3–2–1. Pouze staré hry bez animace zachovají ruční přípravu hodu.
2. Po přijetí šipky v Klasickém začne celý stejný limit na další šipku. V režimu Nový cíl po šipce nejdřív proběhne nová ruleta a 3–2–1, potom celý nový limit.
3. Timeout spotřebuje právě jeden pokus (**ČAS**), zastaví čas a zachová dřívější body. Pozdní šipky nebodují.
4. Vyprázdněte terč a potvrďte **Pokračovat**. Po novém odpočtu se pokračuje ve zbývajících pokusech téhož tahu; po třetím pokusu přejde hra dál.

Pauza, odpojení právě používaného fyzického vstupu, kalibrace, vytahování, oprava, statistiky, nastavení nebo skrytí stránky ruší odpočet. Samotná nedostupnost Autodarts při zahájení hry jej neblokuje. Běžné ruční hody čas nezastavují; časomíra odmítne nový vstup před začátkem i na hranici / po vypršení limitu. Obnova vyžaduje potvrzení a celý nový limit. Předčasné fyzické šipky během losování, odpočtu nebo pauzy se nepřiřadí dalšímu cíli a čeká se na vyprázdnění terče. To platí i pro ruletu bez časového limitu. Pokud v režimu nového cíle dorazí více nových šipek najednou, přijme se nejvýše první s již odhaleným cílem; ostatní nesmějí přeskočit další losování. Klasický může dál přijmout celý snapshot tří šipek na stejný odhalený cíl. Dřívější body i ruční opravy se při obnově zachovají.

Používá se monotónní čas a **okamžik přijetí rozpoznaného hodu**; příjem přesně na hranici znamená timeout. Nejde o nezávislé měření fyzického dopadu, jeho prodleva na skutečném terči zůstává neověřená.

## TV a ověření

TV sdílí stejné komponenty a zobrazuje variantu, BULL, skutečné body a úspěšnost. Validátor přijímá i původní snapshot bez `variant` a `hitCounts`, nové vážené bodování ale vyžaduje nové počty zásahů. Odmítá poškozené cíle, násobky bodů a nesoulad pravidel. Seed a celá historie se nepřenášejí. Protokol zůstává v1. **Před použitím nových variant na fyzické TV musí být nasazený nový receiver**, v této etapě se nenasazovalo.

Ruleta přenáší fázi `drawing` a krok současného losování `both` / společného odhalení `reveal` ze stejné časomíry jako hlavní aplikace, TV znovu nelosuje. `score.timeLimits` obsahuje tři stabilní limity aktuálního tahu. Náhodná hra vyžaduje platné hodnoty 3/5/8 pro randomTimeVersion: 2 a původní 5/8/10/15 bez tohoto pole, Klasický stejné pro všechny tři šipky; staré snapshoty s pevným časem toto pole mít nemusí. Validátor nadále přijímá i původní kratší kroky `target` / `time` z předchozí zdrojové verze.

Kontroly rulety dokončené 6. 12. 2026: **všech 364 Node testů**, z toho **14 nových testů** rulety / náhodného času, `pnpm check` a `git diff --check`. Ověřená determinističnost a spravedlivé podmínky, přesné hranice losování / odpočtu / timeoutu, předčasné a opakované snapshoty, opravy / Zpět / automatické předání, boti a odpojení, kompatibilita TV. Izolovaný živý náhled skutečné hry ukázal celý 15s limit po losování a odpočtu. V rozměru 1293 × 727 se vejde celý terč i průběh času, při 360 × 800 bez vodorovného přetečení. Nativně ověřená volba Náhodný čas a vylosovaný cíl / sekundy. **Bez nového buildu a změny verze**; fyzický terč a přenos na TV se nezkoušely.

Následná kruhová verze se současným losováním: **všech 365 testů**, cílená sada **15/15**, TypeScript a kontrola diffu. Nový test ověřuje přesné zastavení všech výsečí včetně BULLu / časů v obou směrech a zpomalení, aktualizované jsou hranice společného odhalení a validace TV. Screenshotem ověřené oba prstence / výsledek ve skutečném nativním okně i v izolovaném náhledu; úzké okno 360 × 800 bez vodorovného přetečení. Bez buildu a nasazení TV.

Kontroly 4. 12. 2026: všech **314 Node testů** (z toho 27 Shooter), `pnpm check`, produkční frontend a TV build. Pokrytí: 72 kombinací varianty/konce/kol/času, společný a stabilní los, BULL, násobky, starší sestavy, opravy, Zpět, výsledek/odveta, cílení botů, obě verze Autodarts a časový limit. Reálný průchod rozhraním: S15/D15/T15 = 6 bodů a 100 %, oprava S15 na S14 = 5 bodů a 67 % ve statistikách i historii. Podrobný stav viz `PREDANI.md`.

Fyzický Autodarts a fyzická TV zůstávají neověřené. Zdrojová úprava není nové instalační vydání.
