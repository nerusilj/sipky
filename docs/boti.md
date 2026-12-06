# Hra s botem

V nastavení nové hry otevřete **Přidat hráče → Bot**. Na výběr jsou tři obtížnosti:

| Obtížnost | Jméno | Chování |
| --- | --- | --- |
| Lehká | Bot začátečník | Větší rozptyl a častější minutí cíle. |
| Střední | Bot soupeř | Přesnější hody, občas mine důležitý hod. |
| Těžká | Bot expert | Nejmenší rozptyl, častější triple a double. |

Každého bota lze do sestavy přidat jednou. Lze je kombinovat s lidskými hráči nebo nechat hrát proti sobě. Celkový limit zůstává osm účastníků. Výběr se pamatuje v sestavě příští hry; boti se nevytvářejí v evidenci skutečných hráčů.

## Tahy a ovládání

Bot hází jednotlivé šipky s krátkou prodlevou a po vyhodnocení automaticky předá tah dalšímu hráči. Nepotřebuje síť ani zprávu o vytažení šipek. Počáteční hláška a jméno mají přednost před prvním hodem; chyba nebo dlouhé generování hlasu nezablokuje hru.

Ruční zadávání a zprávy z fyzického terče během tahu bota nemění jeho skóre. U člověka zůstává stejné ovládání jako dosud: ruční kolo se potvrzuje tlačítkem Další, Autodarts čeká na vytažení šipek.

**Zpět bota pozastaví**, aby neházel během kontroly historie. Tlačítko Další ho znovu spustí. Ukončení hry zruší čekající hody.

## Přesnost a pravidla

Obtížnosti používají stejná pravidla a rozhodování, liší se přesností. Cíl šipky dostává náhodnou dvourozměrnou Gaussovu odchylku 42 / 24 / 11,5 mm podle obtížnosti. Z dopadu se spočítá skutečný segment, včetně sousedních čísel, bullu a netrefy. Průměr není uměle pevně nastavený a bot nepřizpůsobuje výsledky skóre člověka.

V X01 využívá doporučené dohazování, respektuje Double Out / Straight Out, počet zbývajících šipek a rozhoz na střed. V Cricketu respektuje Klasický / Low / Random / Hidden a všechny tři způsoby bodování. Zavírá od vyšších známých čísel a BULL. Při zaostávání v Body sobě boduje na vlastním zavřeném čísle, které má soupeř otevřené; v Body soupeřům míří na nezavřené číslo soupeře s nižším skóre. V Bez bodů se soustředí pouze na zavírání. V Hidden nezná tajná čísla: po zavření známých cílů hledá mezi dosud nevyzkoušenými čísly 1–20. Skutečné zásahy do neherních čísel jsou veřejným důkazem, že se na nich nehraje. Legy a vítězství vyhodnocuje stejný herní engine jako u lidí. Rozšíření Cricketu je zatím jen ve zdrojích, viz `PREDANI.md`.

V Killeru bot nejprve vybere volné číslo (při přidělení hodem), potom míří na vlastní číslo / double podle varianty a po aktivaci na živé soupeře. Upřednostní méně životů, při shodě aktivního Killera. Nemíří na sebe ani na vyřazené. Snadný, Klasický a Double používají tentýž engine jako lidé. Podrobnosti jsou v [Killeru](killer.md); zatím pouze zdroje, bez nových instalačních balíčků.

V Shooteru bot v Klasickém míří na triple aktuálního čísla nebo vnitřní BULL. V Nový cíl po šipce míří na velký single, protože každý zásah dává právě bod. Používá společný rozptyl a čekání na úvodní hlášku; časový limit lidí nepoužívá. Podrobnosti [Shooter](shooter.md).

Logiku cílů a rozptylu obsahuje `src/game/bots.ts`, cílení Killeru `src/game/killer.ts` a Shooteru `src/game/shooter.ts`, časování `src/game/botRunner.ts`. Automatické testy ověřují rozdíly obtížností, vítězství, rozhoz, střídání, Zpět a ignorování vstupů z terče během tahu bota.
