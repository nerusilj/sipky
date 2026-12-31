# Cricket — bodování a varianty čísel

Aktuální zdroje nabízejí Cricket pro 1–8 hráčů se třemi způsoby bodování a čtyřmi variantami čísel, celkem 12 kombinací. Rozšíření je součástí Linux vydání 0.1.21 z 6. 12. 2026; samostatná Windows EXE 0.1.19 zůstává u původního klasického Cricketu s body sobě.

## Volby před hrou

V **Pravidla hry → Upravit** jsou nezávislé výběry **Bodování**, **Varianta** a **Konec zápasu**. Název Upravit zůstává stejný i po rozbalení. Popis pod pravidly vysvětluje aktuální kombinaci a zůstává viditelný i při zavřeném panelu. Poslední volby se ukládají do `sipky.lastCricketSetup`. Starší sestavy bez nových voleb se načtou jako Klasický / Body sobě.

| Bodování | Body po vlastním zavření čísla | Vítězství |
| --- | --- | --- |
| Body sobě | Body získává hráč, pokud alespoň jeden soupeř nemá číslo zavřené. | Zavřít všechno a mít alespoň tolik bodů jako každý soupeř. |
| Body soupeřům (Cut Throat) | Každý soupeř, který číslo ještě nemá zavřené, dostane jeho hodnotu jako trestné body. | Zavřít všechno a mít nejnižší skóre; shoda stačí. |
| Bez bodů (No Score) | Body se nepřidávají a přesah při zavírání není platný zásah pro MPR. | První zavření všech čísel. |

Cut Throat kontroluje vítězství po každé šipce i u již zavřených hráčů. Hráč tak může vyhrát při soupeřově tahu, když soupeři navzájem zvýší trestné body. Pokud se takto současně kvalifikuje více hráčů se stejným skóre, vyhrává ten, kdo zavřel všechna čísla dříve. Rozhodující hod zůstává v historii skutečnému házejícímu; leg a výsledek patří vítězi.

| Varianta | Cílová čísla |
| --- | --- |
| Klasický | 20, 19, 18, 17, 16, 15 a BULL. |
| Low | 6, 5, 4, 3, 2, 1 a BULL. Odpovídá **Low Pitch Cricket (G07)** z [návodu Karella Premium Silver, str. 10](https://cdn.webshopapp.com/shops/249910/files/432565981/bedienungsanleitung-dartboard-karella-premium-silver.pdf#page=10). |
| Random | Šest různých čísel z 1–20 a BULL. Společný výběr pro všechny hráče, nový pro každý leg. |
| Hidden | Šest náhodných čísel z 1–20 skrytých jako `?`, BULL viditelný. První platný zásah odhalí číslo všem a rovnou se započítá. Bez bonusu za odhalení. |

Random / Hidden vycházejí z jednoho seedu uloženého v zápase (`randomSeed`) a čísla legu. Přepočet, nové zprávy terče, opravy, serializace ani Zpět nelosují znovu; návrat do starého legu obnoví jeho původní čísla. Odveta má nový seed. Náhodné losování může přirozeně zopakovat některá čísla. Hidden řádky nejsou před odhalením seřazené podle hodnoty, takže poloha neprozrazuje číslo. Oprava či Zpět odhalení ruší, pokud v historii nezůstal jiný platný zásah stejného čísla. Bouncer neodhaluje.

Pro všechny kombinace zůstává bez limitu kol, 1–5 vítězných legů nebo hra dokola a střídání začínajícího hráče. V sólo tréninku stačí zavřít všechna čísla.

## Základ klasického Cricketu s body sobě

Hrají se čísla 20, 19, 18, 17, 16, 15 a BULL. Single znamená jeden zásah, double dva, triple tři. Vnější střed je jeden zásah, vnitřní dva.

Tři zásahy číslo zavřou. Zásahy nad tuto hranici přidají jeho hodnotu do vlastního skóre, pokud ho ještě některý soupeř nemá zavřené. Body se přidají i při zavření na stejné šipce: S20 a následně T20 zavře dvacítku a přidá 20 bodů. Po zavření čísla všemi hráči už neboduje.

Leg vyhraje hráč, který zavře všech sedm čísel a má alespoň tolik bodů jako každý soupeř. Shoda bodů stačí. Pokud na body prohrává, pokračuje v bodování. V sólovém tréninku stačí zavřít všechna čísla. Zápas lze nastavit na 1–5 vítězných legů nebo hrát dokola. V dalších lezích se střídá začínající hráč, zásahy i body se vynulují. Počet kol není omezen.

Základ pravidel odpovídá [Cricketu v dokumentaci Autodarts](https://docs.autodarts.com/game-modes/cricket-tactics/).

## Ovládání

Levý seznam cílových čísel včetně BULLu používá po upřesnění 31. 12. 2026 písmo 52 px na desktopu, 48 px v okně vysokém nejvýše 740 px a 80 jednotek TV plochy. Podbarvení vyplňuje celou výšku řádku na desktopu i TV. Stejný vzhled mají Low a skrytá čísla `?`. Nápis Číslo je odstraněný. Změna zatím není ve vydaných balíčcích ani veřejném TV receiveru; aktuální stav a ověření jsou v `PREDANI.md`.

Oranžový sloupec označuje aktivního hráče. Značky /, X a zakroužkované X znamenají jeden, dva a tři zásahy. Společně zavřené řádky jsou ztlumené. Horní pruh obsahuje aktuální šipky a počet platných zásahů; při bodování navíc ukáže i získané body.

- Klávesnice se zapíná spodní ikonou. Zůstane otevřená i při střídání hráčů a nahradí zobrazený terč.
- Kliknutím na kteroukoli už zadanou šipku nahoře lze opravit právě ji. Ostatní šipky zůstanou zachované a celé kolo se přepočítá.
- Ručně zadaný nebo opravený tah se po třetí šipce nebo vítězném hodu automaticky potvrdí po krátkém zobrazení. Výsledek kola se hlasem neoznamuje. Vítězný hod připíše leg a případně vyhlásí vítěze. První dvě šipky bez zavření hráče nepřepnou; kratší tah lze potvrdit tlačítkem Další hráč.
- Čistě fyzický tah bez ručního zásahu čeká na prázdný terč; samotné tři šipky ani zahájení vytahování jej nepotvrdí. Ruční opravy přežijí další snapshoty a další hody se přijímají až do dokončení tahu. Po automatickém předání se zbývající staré šipky nepřevezmou dalšímu hráči; fyzický příjem čeká na vyprázdnění terče.
- Zpět vrací jednotlivé šipky i přes hranici kola, legu a výsledku zápasu. Ruční návrat do předchozího kola přepne vstup do ručního režimu.

## Statistiky

Statistiky vždy patří jedné kombinaci v aktuálním zápase, varianty se neslučují. V režimu Bez bodů se sloupec bodů ani velké skóre nezobrazuje; místo skóre je popsaný počet legů. Cut Throat v souhrnu ukazuje **obdržené body**, zatímco horní pás a historie ukazují **celkově rozdané body** všem příjemcům. Historie navíc vypisuje jednotlivé příjemce a jejich přírůstky. Například 60 bodů dvěma soupeřům znamená 120 rozdaných bodů, ale jen 3 platné zásahy. MPR se počtem soupeřů nenásobí.

V Hidden se do počtu šipek počítá také hledání čísel. Jeho MPR proto není přímo porovnatelné s ostatními variantami.

Hlavička hráče ukazuje body, vyhrané legy, počet hozených šipek aktuálního legu a MPR. MPR je počet platných zásahů přepočtený na tři šipky. Nepočítají se zásahy do čísel zavřených všemi hráči ani nevyužitelný přesah při zavírání posledním hráčem. Předčasně potvrzené nevítězné kolo se pro statistiky počítá jako tři šipky; vítězné kolo podle skutečně potřebných šipek. Rozehrané kolo ukazuje průběžné hodnoty.

Ikona statistik otevírá souhrn celého zápasu a historii kol včetně šipek, zásahů a získaných bodů. Při zahájení hry zazní „Hra začíná!“ před jménem prvního hráče. Hlasatel dále oznamuje dynamická jména hráčů; počty zásahů ani získané body v Cricketu nehlásí. Efekty specifické pro X01, například přehoz nebo Ambrožovka, se na Cricket nepoužijí.

## Ověření

`tests/cricketVariants.test.ts` pokrývá všech 12 kombinací, Low, distribuci a příjem trestných bodů, výhru mimo vlastní tah, No Score MPR, losování a návrat mezi legy, odhalování a opravy Hidden, migraci sestav, neprozrazující TV snapshot, cíle a dokončení botů i vstup Autodarts 2.1 s opravou a jediným potvrzením. Starší testy klasického Cricketu a přehrání skutečných záznamů zůstávají zachované. Přesné poslední výsledky jsou v `PREDANI.md`.

## Boti a TV

Boti respektují skutečná čísla varianty a způsob bodování. V Cut Throat při zaostávání útočí na otevřené číslo soupeře s nižším skóre, v Bez bodů jen zavírají. V Hidden vybírají z odhalených čísel a při hledání používají pouze veřejně známé pokusy; tajný výběr k cílení nepoužívají.

TV snapshot přenáší u neodhalených čísel pouze `null`, nikoli skutečné číslo či seed. Receiver má dynamické řádky, názvy variant a stejné bodování jako aplikace. **Před použitím nových variant na fyzické TV musí být nasazený aktualizovaný receiver.** Starší receiver vykresluje pevnou tabulku 15–20 a nové varianty neumí. V této etapě se nic nepublikuje ani nenasazuje.

Samostatné testy pokrývají pravidla, bodovou shodu, nižší skóre po zavření všech čísel, více hráčů, MPR, vítězství, legy, návrat zpět, ruční i automatické opravy, čekání na vytažení a zpracování rychlých následujících zpráv. Přehrání skutečných záznamů terče ověřuje přesně 41 a 195 potvrzených kol. Živá hra s fyzickým terčem musí být ještě vyzkoušena.
