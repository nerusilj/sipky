# Odlehčení TV vykreslování, 31. 12. 2026

Na žádost uživatele zkontrolované vykreslování receiveru kvůli trhání zvuku. Úpravy jsou **pouze ve zdrojích, bez aplikačního / TV / instalačního buildu, nasazení nebo změny verze**. Netvrdíme, že místní test prokázal odstranění chrčení na fyzickém Chromecastu.

## Zjištění a provedené změny

Receiver dříve při každém novém síťovém snímku volal celý `Scoreboard`, přestože se změnilo pouze místo, stav Autodarts nebo desetina odpočtu. Shooter už sdílel stejný score objekt a samotné kolo mělo memo / vlastní Web Animations, ale rodičovská TV obrazovka, `ShooterTarget`, značka a efektový podstrom se dál vracely do Reactu. V X01 se při jediném změněném hráči volalo všech osm karet; Cricket / Killer a živý terč se vracely do Reactu i při změně pouze stavového textu Autodarts.

- **`src/cast/displayFrame.ts` a TV memo hranice v `receiver.tsx`:** přesné porovnání malých JSON projekcí bez další serializace / uložené kopie. Porovnává čísla, pole, pořadí, odebrané klíče, jména, souřadnice i výsledky. Maximální hloubka porovnání 16; hlubší neznámé tvary se raději znovu vykreslí. Pro vlastnictví klíčů použité kompatibilní `Object.prototype.hasOwnProperty.call`, nikoli novější `Object.hasOwn`, protože Cast cíl zůstává Chrome 87.
- **Celá TV výsledková tabule** ignoruje jen metadata, která vůbec nezobrazuje (venue / effect / lastEffect / celebration); receiver dál zpracuje a potvrdí každý snímek, spustí efekty a zvuk po původní cestě. Stav Autodarts, zapnutí terče, změna hry / pravidel / skóre / výsledku se neztratí. U Shooteru porovnání používá stejné hranice jako `sameShooterWheelFrame`: fáze / odhalení / shot feedback / přístupná sekunda / poslední čtvrtina / nula. Kolo a prstenec běží vlastní animací mezi snímky; žádné nové čekání na konec hlasu ani omezení příjmu zpráv.
- **Dílčí TV komponenty**: obsahově memoizované X01 karty, tabulka Cricketu, hráči Killeru a živý terč. Stavová lišta se může změnit bez přepočtu herních podstromů. Značka, vítězné konfety a `EffectVisual` se při nezměněných props nevolají znovu. X01 ResizeObserver nepřidává nový stav, pokud se rozměry nezměnily. Tyto memo hranice jsou lokální pro TV; desktopové komponenty a jejich props kontrakty se nemění.
- **`Dartboard.tsx`:** pevná SVG lůžka, dráty a čísla vzniknou jednou při načtení modulu a používají stejné JSX / souřadnice / pořadí. Při hodu se dopočítají jen skutečné zásahy / cíl. Sdílený statický podklad pomůže i nativní aplikaci bez změny vzhledu nebo pravidel.
- **TV pivní výplň**: `tv-beer-fill` mění transformaci ořezávajícího kontejneru, vnořený obrázek dostává přesně opačný posun. Výška zůstává po celou dobu stejná, obraz stojí na původním místě a viditelná plocha roste odspodu stejně jako dřív. Žádné per-frame změny `height`; pouze transform keyframes. Zachované zpoždění / trvání / easing / rozměry, pravidlo reduced-motion zahrnuje i nový pohyb obrázku. Desktopový efekt zůstává původní.

Zkontrolované také styly X01 / Shooter / Cricket / Killer a efektové cesty. TV už nemá těžké filtry hlavních oslav / rulety, vítězné konfety jsou od minulé úpravy omezené a kolo má rasterizovanou zář. Drobné časově omezené efekty zásahu a pulz aktivace Killeru se neruší bez měření na zařízení. Klidné X01 nemá novou trvalou JS animační smyčku; toto není určení příčiny chrčení právě tam.

## Porovnání před / po

Samostatné Vite **dev servery**, nikoli build: uložená původní verze tří dotčených souborů na `127.0.0.1:1486`, aktuální zdroje na `127.0.0.1:1485`. Stejná pomůcka / čerstvé stránky, skutečné JSON kopie příchozích Cast snímků, umělí hráči, náhrada jen Cast transportu. Instrumentace počítá volání komponent a geometrických funkcí v QA pluginu; **v produkčním zdroji nejsou čítače ani profiling hooky**.

| Scénář | Před | Po |
| --- | ---: | ---: |
| 25 obsahově stejných X01 snímků: karty hráčů | 200 | 0 |
| Totéž: výpočty `ringSector` | 1 500 | 0 |
| 12 změn hodu jednoho hráče X01: karty | 96 | 12 (−87,5 %) |
| Totéž: výpočty výsečí včetně skutečných zásahů | 736 | 16 |
| 25 změn jen lišty Autodarts: tabulka Cricketu / hráči Killeru | 25 / 25 | 0 / 0 |
| Celý los Shooteru po 100 ms: `Scoreboard` / `ShooterTarget` | 37 / 37 | 2 / 2 |
| Pětisekundový prstenec po 100 ms: `Scoreboard` / `ShooterTarget` | 51 / 51 | 7 / 7 |
| 25 změn místa během Radkoviny: čísla pivního efektu | 75 | 0 |

Nula v tabulce znamená žádné **další** volání v dané sekvenci nad již vykresleným obsahem; první zobrazení / načtení podkladu samozřejmě proběhne. Jsou to počty komponent / výpočtů, **nikoli procenta celkového CPU, GPU, skutečných browser paintů nebo plynulosti zvuku**. Časové údaje z dev desktopového prohlížeče nejsou hardwarový profil Chromecastu.

## Ověření a omezení

- **627/627 Node**, včetně šesti nových regresí porovnání TV: všechny čtyři režimy, přesný obsah / souřadnice / pořadí, metadata, hod / oprava / návrat, prahy časovače / odhalení / pauza / feedback, Cricket marks / body / jméno a Killer životy / aktivace / číslo / výsledek. Po konečné kontrole kompatibility znovu 6/6 cílených a `pnpm check`; `git diff --check`. Rust se v této grafické úpravě neměnil a jeho testy se znovu nespouštěly.
- Sedm živých fází před i po, **po úpravě 7 started / 7 ended / 0 failed / 0 výjimek, jeden AudioContext / 7 source / 7 disconnect**. Skutečné optimalizované WAV / Web Audio zněly souběžně s každou sekvencí. Jde o dokončení přehrání v místním prohlížeči, nikoli fyzický HDMI poslech / underruny.
- Obě verze mají shodně jeden 3 200ms sweep + jednu 3 200ms rotaci terče na celý los a jeden 5 000ms prstenec; bez restartů po 100 ms. Začátek prstence má hodnotu 5 / viditelný kruh, konec 0 / žádný zbylý kruh.
- Shodné DOM rozměry / pozice panelů Shooteru pro 1 / 2 / 4 / 8 hráčů a X01 s osmi hráči / terčem. Přesně shodné SVG atributy podkladu terče před / po. Žádné změny hráčské geometrie, pravidel ani textů ovládání.
- Výplň všech tří pivních čísel porovnaná při 0 / 25 / 50 / 75 / 100 % času animace: stejné obrazové rozměry a poloha, viditelný výřez shodný s tolerancí 0,05 CSS px. Výška nové vrstvy konstantní; keyframes pouze `transform`. Nejde o měření skutečné kompozice / paměti GPU na Castu.
- Doklady **`outputs/qa/tv-rendering-20261231/`**: `before/`, `before-results.json`, `after-results.json`, `verification.json` (22/22 kontrol), `{node-final,check-final,display-frame-final,targeted}.log`, `index.html`, `probe.ts`, `server.mjs`, `verify.mjs`. Konečné porovnání provedeno až po novém spuštění dev serverů, aby obě stránky použily aktuální stejnou QA pomůcku včetně povoleného času první šipky. Dřívější pracovní běhy nejsou konečným porovnáním.
- Dočasné karty zavřené, oba místní servery zastavené. Skutečná TV, terč, archiv, preference, systémová hlasitost a nativní aplikace se neovládaly. Veřejná TV zůstává **.39**, Windows **.38**, Linux **.40**, zdroje **.40 + nevydané změny**; příští skutečné sestavení nejméně **.41**, až na pokyn uživatele.

Další krok pro posouzení trhání je po budoucím vydání krátké měření / poslech na konkrétním modelu v klidném X01 a Shooteru, také bez debuggeru. Obecné zásady a dosavadní zvukové úpravy viz [TV audio best practices](tv-audio-best-practices.md).

Navazující úprava 31. 12. optimalizovala také [plné notebookové efekty Radkoviny a Ambrožovky](notebook-effects.md): memo, příprava obrázků / čisté SVG geometrie a sdílení pevných částic. Plný vzhled notebooku zůstal zachovaný; TV profily byly při porovnání zahrnuté do regresí. Starší věta o nezměněném desktopu výše popisuje původní etapu tohoto auditu, nikoli absenci pozdější notebookové optimalizace. Nadále bez buildu / nasazení.
