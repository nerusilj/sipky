# Killer

Samostatný režim pro **2–8 různých hráčů**, včetně botů. Je dostupný na Domů i v přípravě Hra bez zapínání DEV. Killer je součástí Linux vydání 0.1.21 i samostatných Windows sestavení. PC i TV používají společné karty podle X01. Od **0.1.32** je aktivační údaj **D12** větší (24 px PC / 32 px TV) a je dostupná volitelná obnova životů. Přesný stav sestavení a vydání je v `PREDANI.md`.

## Pravidla a původ

Základ vychází z **G17 Killer** v [návodu Karella Premium Silver, str. 12–13](https://cdn.webshopapp.com/shops/249910/files/432565981/bedienungsanleitung-dartboard-karella-premium-silver.pdf#page=12): vlastní odlišné číslo, jeden vlastní double pro aktivaci, trvalý stav Killera, útoky na čísla soupeřů, vítězí poslední přeživší. Návod uvádí také přísnější Doubles se 3, 5 a 7 životy. Varianta Snadný a níže výslovně doplněné podrobnosti jsou schválený návrh pro naši aplikaci, nikoli tvrzení o nezdokumentovaném chování fyzické Karelly.

**Revize 20. 12. 2026:** potvrzen základ podle G17; pro nejbližší nastavení Karelly zvolte **Klasický + Hodem**, případně **Double + Hodem** pro přísnější útoky. Výchozí náhodná čísla jsou rozšíření aplikace. Návod neurčuje výslovně účinek násobků na odebrané životy, vlastní zásah po aktivaci ani přesný postup opakování neplatného výběru. V těchto bodech platí níže uvedená schválená pravidla. Podrobné srovnání s aktuálními pravidly Autodarts, DartCounter, Dartly a HomeDarts, zdroje a rozsah kontrol: [revize Killeru](revize-killer-2026-12-20.md).

| Varianta | Aktivace Killera | Útok na soupeře |
| --- | --- | --- |
| Snadný | Jakýkoli platný zásah vlastního čísla. | Jakýkoli platný zásah soupeřova čísla. |
| Klasický | Double vlastního čísla. | Jakýkoli platný zásah soupeřova čísla. |
| Double | Double vlastního čísla. | Double soupeřova čísla. |

- Každý platný útočný zásah ubere **právě jeden život**, také double a triple. Před aktivací vlastní útoky neplatí.
- Aktivace platí do konce legu. Po ní lze rovnou útočit dalšími šipkami stejného tahu.
- Lze napadat i dosud neaktivované soupeře. Při vypnuté obnově vlastní číslo po aktivaci nic nemění. Při zapnuté obnově vrátí vlastní double jeden život (ve Snadném jakýkoli platný zásah vlastního čísla), nejvýše do počátečního počtu 3 / 5 / 7. Násobky obnovu nezvyšují. První aktivační zásah pouze aktivuje, další šipky stejného tahu už mohou obnovovat. Získaná aktivace zůstává i po zranění; vyřazeného hráče nelze oživit.
- Nula životů znamená vyřazení a přeskakování všech dalších tahů hráče v daném legu. Zásahy jeho čísla už nic neodebírají. Střed, minutí, bouncer a číslo, které nikomu nepatří, nemají účinek.
- Poslední přeživší vyhrává leg na rozhodující šipce. Další šipky už výsledek legu nemění. Při opravě dřívějšího hodu se ale celý aktuální tah znovu přepočítá z původních přijatých šipek.
- Bez limitu kol, tři šipky na běžný tah. Hráči se vybírají před zápasem.

## Příprava a čísla

V **Pravidla hry → Upravit** jsou volby **Varianta**, **Životy 3 / 5 / 7**, **Obnova životů Vypnuto / Zapnuto**, **Přidělení čísel Náhodně / Hodem** a **Konec zápasu 1–5 vítězných legů / Dokola**. Výchozí Klasický, 3 životy, obnova vypnutá, náhodná čísla, jeden vítězný leg. Náhodné pořadí používá společný přepínač sestavy; je nezávislé na přidělení čísel. Poslední sestava a pravidla včetně obnovy se ukládají do `sipky.lastKillerSetup`; poslední skutečně zahájený režim podporuje hodnotu `killer`. Starší sestavy / replay bez `restoreLives` se vyhodnocují jako vypnutá obnova.

**Náhodně:** hráči mají různá čísla 1–20. Seed je součástí zápasu a `killer-start` záznamu. Los závisí na seedu a legu; opravy, opakované snapshoty, JSON replay ani Zpět nelosují znovu. Nový leg má nové losování, některá čísla se přirozeně mohou opakovat. Odveta má nový seed.

**Hodem:** před každým legem hráči v pořadí hází po jedné šipce na volné číslo 1–20. Násobek výběru čísla nehraje roli a tento hod neaktivuje Killera. Obsazené číslo, střed, minutí a bouncer se opakují stejným hráčem. Po hodu je nutné šipku vytáhnout před výběrem dalšího hráče, při ručním zadání se pokus po krátkém zobrazení potvrzuje automaticky. Všechny pokusy jsou v historii; neplatným hodem nelze přejít k běžné hře. Po posledním platném výběru začíná první hráč první běžný tah.

Další leg otočí začínajícího hráče o jedno místo v celé sestavě. Všichni znovu získají výchozí životy, zruší se aktivace i vyřazení a přidělí se čísla. Legy se zachovají. Zpět přes hranici legu obnoví předchozí čísla, životy, aktivace a původní tah. Dokola nikdy neuzavře zápas.

## Ovládání a přehled

Hráčské karty ukazují velké vlastní číslo výslovně označené **Tvoje číslo**, životy a vyhrané legy. Dokud hráč není aktivovaný, pod číslem má **Pro aktivaci: DN** (např. **D12**) v Klasickém / Double nebo **Pro aktivaci: Jakýkoli zásah N** ve Snadném. Po aktivaci se místo požadavku zobrazí **Killer aktivní**; vyřazený má **Vyřazen**, před přidělením čísla **Výběr čísla**. PC i TV používají tentýž obsah. Od 0.1.32 má údaj DN velikost 24 px PC / 32 px TV; popisek Pro aktivaci zůstává 16 / 20 px. Od **0.1.31** má požadavek rámeček; pouze aktuálnímu neaktivovanému hráči během rozehraného tahu pomalu pulzuje podklad a obrys (1,8 s). Text zůstává čitelný, po dokončení tahu nebo aktivaci pulzování končí. Při systémové preferenci omezeného pohybu je zvýraznění statické. Neplatný výběr čísla se ukáže přímo na kartě jako **Číslo je obsazené** / **Neplatné číslo**. Aktivní má fialový podklad herní palety Killeru; typografie a společné prvky vycházejí z X01. **Samostatná horní nápověda je odstraněná na PC i TV**; vytažení šipek a ostatní stavy terče hlásí společné ovládání / TV status jako v X01. **Double je úzký vnější prstenec:** v Klasickém / Double se single neaktivuje; Snadný dovoluje libovolnou část vlastního čísla. Při ručním zadání se vybere Double → číslo. Horní pruh obsahuje hody a počet odebraných životů za tah, případně aktivaci.

Desktopové panely používají společné `gamePanelLayout` z X01 a `game-player-list--tiles`: výška **270–360 px**, šířka nejvýše **480 px**. Výška se odvozuje od pracovní plochy, nikoli od počtu hráčů nebo otevřené klávesnice. Delší seznam se posouvá a přisouvá aktivního hráče; v úzkém okně se klávesnice skládá pod panely ve společné posuvné ploše. Černý odznak vyhraných legů je vedle velkého čísla jako v X01, stav a životy pod číslem. Tyto desktopové změny z 20. 12. 2026 jsou ve Windows **0.1.27**, nikoli ve starší 0.1.24. **TV 0.1.29** používá stejné uspořádání a `tvPanelLayout` společné s X01 / Shooterem: výška je také 270–360 návrhových px, nejvýše dvě řady / čtyři sloupce a všichni hráči viditelní bez posouvání, také s terčem. Pro více hráčů může být šířka menší než desktopová, nejvýše však 480 px.

Společná klávesnice dovoluje nové hody i opravu konkrétní šipky kliknutím v horním pruhu. Oprava zachová ostatní šipky a přepočítá aktivaci, životy, vyřazení i vítězství. **Zpět** vrací jednotlivé šipky, výběr čísla, tahy, legy i výsledek zápasu. Po ručním návratu je kolo v ručním režimu. Statistiky obsahují legy, odebrané životy, při zapnuté obnově také obnovené životy, vyřazení a skutečně zadané herní šipky; výběr čísel je v historii, ale do počtu šipek nepatří. Prázdné potvrzené kolo neobsahuje skutečně zadané šipky. Nejde o průměry X01 ani MPR Cricketu.

Autodarts používá stejný `BoardGameInput` jako ostatní hry a oba formáty Board Manageru. Čistě fyzický tah bez ručního zásahu se potvrdí po vyprázdnění terče; samotné tři šipky ani začátek vytahování nestačí. Ručně zadaný nebo opravený tah se po třetí šipce nebo vítězném zásahu potvrdí automaticky po společné prodlevě. Oprava přežije další snapshoty a další fyzické hody se přijímají až do dokončení tahu. Staré šipky se po automatickém předání nepřevezmou dalšímu hráči, fyzický příjem čeká na vyprázdnění. Při běžném předání po vytažení se zachovají rychlé následující hody. Kalibrace a odpojení nepřidávají tah. Kratší ruční tah lze dál potvrdit tlačítkem Další hráč.

Hlasatel oznamuje začátek a jména hráčů; nehlásí bodové součty ani nevytváří nové hlasové soubory. Používají se společné zvuky minutí a konfety. Úprava je součástí společné ochrany rozehrané hry při odchodu a zavření okna. Rozehraný Killer se po restartu aplikace neobnovuje, stejně jako současný Cricket/Shooter; ukládá se pouze příprava.

## Boti a TV

Boti umějí vybrat volné číslo, aktivovat se podle varianty a útočit na živé soupeře. Při zapnuté obnově a jediném zbývajícím životě nejprve míří na vlastní aktivační segment, aby obnovili jeden život; potom zase útočí. Přednost mají soupeři s méně životy, při shodě aktivní Killer; na vyřazené boti nemíří. Hody používají stejný prostorový rozptyl jako ostatní režimy. Cizí ruční i fyzický vstup v botově tahu se ignoruje; Zpět bota pozastaví a společné tlačítko umožní pokračování.

TV přenáší variantu, volbu obnovy, čísla, životy, aktivaci, legy a aktuální hody. Po obnovení ukazuje horní pás také +N životů. Obnova je v replay / aktuálním výsledku i statistické historii; její počet není odebraným životem. Používá stejné prezentační komponenty; žádný seed ani celá historie se nepřenášejí. Osm hráčů zůstává viditelných bez posouvání, také s živým terčem. Protokol zůstává v1, validátor kontroluje typ `killer`, velikost sestavy, čísla, životy a aktuální výsledek. Receiver **0.1.32** přidává větší DN a podporu obnovy; přijímá i starší snímky bez této volby / statistik obnovy. Starší připojenou TV je potřeba odpojit a znovu připojit; poslední ověření publikace viz `PREDANI.md`.

## Ověření

Obnova životů: **17 nových testů** v `tests/killerRecovery.test.ts`, **510/510** celé Node sady a TypeScript prošly. Pokryté všechny varianty / maxima, starší data, aktivace versus obnova, neplatné zásahy, opravy / Zpět, vyřazení / další leg, boti, TV, opakované snímky terče a archivní projekce. UI 336 zdrojových a 48 produkčních TV scénářů bez přetečení. Nativní .32 ověřila novou volbu, první tah a větší D12; podrobnosti v PREDANI.md.

Obnova životů: **17 nových testů** v `tests/killerRecovery.test.ts`, **510/510** celé Node sady a TypeScript prošly. Všech devět kombinací varianty / počátečního maxima, vypnuto / zapnuto / starší data, aktivace versus obnova, násobky / bouncer / střed / minutí, opravy / Zpět, vyřazení / nový leg, boti, TV validace, opakované snímky terče a archivní projekce. UI 336 zdrojových TV scénářů a 48 produkčních TV scénářů, bez přetečení; podrobnosti a nativní kontrola viz PREDANI.


`tests/killer.test.ts` a `tests/killerStore.test.ts`: **31 testů při revizi 20. 12. 2026** zahrnuje všech devět kombinací varianty a životů, obě přidělení, stabilní los, aktivaci a útok v témže tahu, pravidla doublů, násobků a vlastního čísla, vyřazení a kola, opravy a návrat přes hranice, boty, simulovaný Autodarts 2.1, rychlé zprávy, ochranu starých šipek a validaci TV. Dva doplněné testy výslovně ověřují trvalou aktivaci po zranění bez doplňování životů a otočené pořadí jednošipkového výběru ve druhém legu tří hráčů. Přesné poslední kontroly celé sady a rozsah vizuálního ověření jsou v `PREDANI.md`. Při této revizi byla v nativním Windows 0.1.24 ověřena příprava, aktivace, útok a vrácení života po opravě aktivační šipky. Fyzický terč ani fyzická TV se při této revizi netestovaly.
