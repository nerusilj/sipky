# Killer

Nový samostatný režim pro **2–8 různých hráčů**, včetně botů. Je dostupný na Domů i v přípravě Hra bez zapínání DEV. Změna ze 4. 12. 2026 je pouze ve zdrojích; samostatná Windows EXE 0.1.19 a Linux vydání 0.1.18 Killer neobsahují.

## Pravidla a původ

Základ vychází z **G17 Killer** v [návodu Karella Premium Silver, str. 12–13](https://cdn.webshopapp.com/shops/249910/files/432565981/bedienungsanleitung-dartboard-karella-premium-silver.pdf#page=12): vlastní odlišné číslo, jeden vlastní double pro aktivaci, trvalý stav Killera, útoky na čísla soupeřů, vítězí poslední přeživší. Návod uvádí také přísnější Doubles se 3, 5 a 7 životy. Varianta Snadný a níže výslovně doplněné podrobnosti jsou schválený návrh pro naši aplikaci, nikoli tvrzení o nezdokumentovaném chování fyzické Karelly.

| Varianta | Aktivace Killera | Útok na soupeře |
| --- | --- | --- |
| Snadný | Jakýkoli platný zásah vlastního čísla. | Jakýkoli platný zásah soupeřova čísla. |
| Klasický | Double vlastního čísla. | Jakýkoli platný zásah soupeřova čísla. |
| Double | Double vlastního čísla. | Double soupeřova čísla. |

- Každý platný útočný zásah ubere **právě jeden život**, také double a triple. Před aktivací vlastní útoky neplatí.
- Aktivace platí do konce legu. Po ní lze rovnou útočit dalšími šipkami stejného tahu.
- Lze napadat i dosud neaktivované soupeře. Vlastní číslo po aktivaci nic nemění; životy se nedoplňují a neztrácí se za vlastní zásah.
- Nula životů znamená vyřazení a přeskakování všech dalších tahů hráče v daném legu. Zásahy jeho čísla už nic neodebírají. Střed, minutí, bouncer a číslo, které nikomu nepatří, nemají účinek.
- Poslední přeživší vyhrává leg na rozhodující šipce. Další šipky už výsledek legu nemění. Při opravě dřívějšího hodu se ale celý aktuální tah znovu přepočítá z původních přijatých šipek.
- Bez limitu kol, tři šipky na běžný tah. Hráči se vybírají před zápasem.

## Příprava a čísla

V **Pravidla hry → Upravit** jsou volby **Varianta**, **Životy 3 / 5 / 7**, **Přidělení čísel Náhodně / Hodem** a **Konec zápasu 1–5 vítězných legů / Dokola**. Výchozí Klasický, 3 životy, náhodná čísla, jeden vítězný leg. Náhodné pořadí používá společný přepínač sestavy; je nezávislé na přidělení čísel. Poslední sestava a pravidla se ukládají do `sipky.lastKillerSetup`; poslední skutečně zahájený režim podporuje hodnotu `killer`.

**Náhodně:** hráči mají různá čísla 1–20. Seed je součástí zápasu a `killer-start` záznamu. Los závisí na seedu a legu; opravy, opakované snapshoty, JSON replay ani Zpět nelosují znovu. Nový leg má nové losování, některá čísla se přirozeně mohou opakovat. Odveta má nový seed.

**Hodem:** před každým legem hráči v pořadí hází po jedné šipce na volné číslo 1–20. Násobek výběru čísla nehraje roli a tento hod neaktivuje Killera. Obsazené číslo, střed, minutí a bouncer se opakují stejným hráčem. Po hodu je nutné šipku vytáhnout před výběrem dalšího hráče, při ručním zadání se pokus po krátkém zobrazení potvrzuje automaticky. Všechny pokusy jsou v historii; neplatným hodem nelze přejít k běžné hře. Po posledním platném výběru začíná první hráč první běžný tah.

Další leg otočí začínajícího hráče o jedno místo v celé sestavě. Všichni znovu získají výchozí životy, zruší se aktivace i vyřazení a přidělí se čísla. Legy se zachovají. Zpět přes hranici legu obnoví předchozí čísla, životy, aktivace a původní tah. Dokola nikdy neuzavře zápas.

## Ovládání a přehled

Hráčské karty ukazují vlastní číslo, životy, vyhrané legy a stav **Výběr čísla / Čeká na aktivaci / Killer / Vyřazen**. Aktivní má společný oranžový podklad. Průběžná nápověda popisuje konkrétní aktivaci (např. D12), platné útoky a dokončení tahu; soupeřova útočná čísla jsou vypsaná. Horní pruh obsahuje hody a počet odebraných životů za tah, případně aktivaci.

Společná klávesnice dovoluje nové hody i opravu konkrétní šipky kliknutím v horním pruhu. Oprava zachová ostatní šipky a přepočítá aktivaci, životy, vyřazení i vítězství. **Zpět** vrací jednotlivé šipky, výběr čísla, tahy, legy i výsledek zápasu. Po ručním návratu je kolo v ručním režimu. Statistiky obsahují legy, odebrané životy, vyřazení a skutečně zadané herní šipky; výběr čísel je v historii, ale do počtu šipek nepatří. Prázdné potvrzené kolo neobsahuje skutečně zadané šipky. Nejde o průměry X01 ani MPR Cricketu.

Autodarts používá stejný `BoardGameInput` jako ostatní hry a oba formáty Board Manageru. Čistě fyzický tah bez ručního zásahu se potvrdí po vyprázdnění terče; samotné tři šipky ani začátek vytahování nestačí. Ručně zadaný nebo opravený tah se po třetí šipce nebo vítězném zásahu potvrdí automaticky po společné prodlevě. Oprava přežije další snapshoty a další fyzické hody se přijímají až do dokončení tahu. Staré šipky se po automatickém předání nepřevezmou dalšímu hráči, fyzický příjem čeká na vyprázdnění. Při běžném předání po vytažení se zachovají rychlé následující hody. Kalibrace a odpojení nepřidávají tah. Kratší ruční tah lze dál potvrdit tlačítkem Další hráč.

Hlasatel oznamuje začátek a jména hráčů; nehlásí bodové součty ani nevytváří nové hlasové soubory. Používají se společné zvuky minutí a konfety. Úprava je součástí společné ochrany rozehrané hry při odchodu a zavření okna. Rozehraný Killer se po restartu aplikace neobnovuje, stejně jako současný Cricket/Shooter; ukládá se pouze příprava.

## Boti a TV

Boti umějí vybrat volné číslo, aktivovat se podle varianty a útočit na živé soupeře. Přednost mají soupeři s méně životy, při shodě aktivní Killer; boti nemíří na sebe ani na vyřazené. Hody používají stejný prostorový rozptyl jako ostatní režimy. Cizí ruční i fyzický vstup v botově tahu se ignoruje; Zpět bota pozastaví a společné tlačítko umožní pokračování.

TV přenáší variantu, čísla, životy, aktivaci, legy a aktuální hody. Používá stejné prezentační komponenty; žádný seed ani celá historie se nepřenášejí. Osm hráčů zůstává viditelných bez posouvání, také s živým terčem. Protokol zůstává v1, validátor kontroluje nový typ `killer`, velikost sestavy, čísla, životy a aktuální výsledek. **Před použitím Killeru na fyzické TV musí být nasazený nový receiver.** V této etapě se nic nepublikovalo ani nenasazovalo.

## Ověření

`tests/killer.test.ts` a `tests/killerStore.test.ts`: 29 testů zahrnuje všech devět kombinací varianty a životů, obě přidělení, stabilní los, aktivaci a útok v témže tahu, pravidla doublů, násobků a vlastního čísla, vyřazení a kola, opravy a návrat přes hranice, boty, simulovaný Autodarts 2.1, rychlé zprávy, ochranu starých šipek a validaci TV. Celá sada má 302 úspěšných testů. Přesné poslední kontroly a rozsah vizuálního ověření jsou v `PREDANI.md`. Hra na fyzickém terči a fyzickém Chromecastu zůstává neověřená.
