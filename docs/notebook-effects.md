# Radkovina a Ambrožovka na notebooku — 31. 12. 2026

Na žádost uživatele optimalizované oba plné notebookové efekty se zachováním vzhledu, částic a časování. **Pouze zdroje, bez nového buildu / nasazení nebo změny verzí.** TV nadále používá svůj dosavadní odlehčený profil.

Navazující **skutečné měření CPU / GPU před / po** je v [notebook-effects-load.md](notebook-effects-load.md). GPU úspora se nepotvrdila; CPU Radkoviny v průměru nižší s výrazným rozptylem, Ambrožovka bez stabilního poklesu. Níže uvedené počty renderů nejsou procenta celkového vytížení.

## Provedené změny

- `EffectOverlay` i sdílený `EffectVisual` používají React memo. Aktualizace rodičovské aplikace při nezměněném efektu nevolají znovu celý podstrom. Vlastní odběr efektového stavu dál přenese nové spuštění, výměnu i ukončení; stejné `active.key` / pravidla / zvukové fronty.
- Radkovina přednačte a asynchronně dekóduje tři původní PNG také na notebooku při připojení efektové vrstvy, před první oslavou. Přechod do efektu na jejich dokončení nečeká. Pomůcka naměřila tři dokončené přípravy před spuštěním a žádný nový obrázkový resource při první Radkovině. To je přesun práce před efekt, nikoli zmenšení souborů / celkového přenosu.
- `BeerNumber` je memoizovaný. Pevné JSX a stylové objekty bublinek / výstřiků, konfet a prstenců se sdílejí místo opakovaného vytváření. Nový kořen s novým klíčem stále znovu spustí původní CSS animace.
- `BoardSectors` předpočítá a používá **čistou geometrii** Ambrožovky: cesty polí / drátů, souřadnice čísel a zvýraznění. Obsahová LRU cache má nejvýše **osm profilů**, klíč je z hodnot čísel / násobků. Neukládá React elementy, vlákna komponent, herní stav nebo celé stromy aplikace. Běžný podklad 5 / 20 / 1 se připraví předem; při oslavě se neopakují trigonometrické výpočty a tvorba SVG cest. Při jiném obsahu vznikne nový podklad a starší profily se vyřadí.

**Žádné změny `styles.css`, `receiver.css`, PNG ani zvuků.** Notebooková Radkovina zachovává tři čísla, 24 bublinek a 40 kapek, původní masky / záře / stíny. Ambrožovka zachovává 56 konfet, tři prstence, barevný text, výřez terče a animované záře. Rozložení / rozměry / easing / trvání / reduced-motion pravidla zůstávají. Radkovina trvá 5 000 ms, Ambrožovka 3 200 ms; pravidla spouštění a nahrazení hlášení zůstávají původní.

Přednačtení má cenu omezeného dřívějšího uchování obrázků v paměti. Jsou to stále stejné tři podklady 1254 × 1254, žádné další rozlišení / kopie assetů; v původním ověření níže nebyla skutečná spotřeba CPU / GPU měřena (pozdější samostatné měření viz odkaz výše). Dekódovaná paměť se neměřila ani v navazujícím testu. Náročnější filtry plné varianty zůstávají součástí schváleného vzhledu.

## Ověření

Izolované dev stránky se skutečnými komponentami, efektovým stavem a zvuky: uložená původní verze tří komponent na `127.0.0.1:1487`, aktuální na `1488`. Pevné iframe plochy **1280 × 720 a 1366 × 768**; hostitelské okno bylo rozměrově omezené a jeho pracovní běhy nejsou konečným porovnáním.

| Kontrolovaná sekvence | Před | Po |
| --- | ---: | ---: |
| 25 aktualizací rodiče během Radkoviny: vykreslení čísel | 75 | 0 |
| 25 aktualizací rodiče během každého efektu: `EffectVisual` | 25 | 0 |
| Totéž během Ambrožovky: výpočty výsečí `wedge` | 525 | 0 |
| Výpočty výsečí při prvním spuštění Ambrožovky | 21 | 0 při spuštění, připravené předem |

Jsou to **počty zbytečných volání / výpočtů za daných podmínek**, nikoli procenta celkového CPU / GPU nebo hardwarových zvukových výpadků. První viditelné sestavení a skutečné CSS animace samozřejmě probíhají dál.

- **627/627 Node (39,54 s), `pnpm check`, `git diff --check`.** Po konečné úpravě cache na čistá data znovu typová a obě živá porovnání aktuální verze. Rust a zvukové cesty se neměnily, nespouštěl se nový Rust test / aplikační build.
- **32/32 kontrol výsledků**: v každém rozlišení pět živých fází před / po, bez výjimek. Skutečné místní přehrání skóre 29 při Radkovině a hlášky Ambrožovky: **2/2 dohrály bez chyby v každém běhu**.
- **36 porovnaných fází obrazu** (18 v každém rozlišení): přesně shodné DOM včetně SVG / stylových atributů, počty částic, pozice / rozměry a vypočtené barvy / filtry / stíny / masky / ořezy / transformace / animační vlastnosti. Srovnávaný obsah normalizuje pouze odlišný místní origin URL. Vzorky zahrnují oba notebookové efekty i dosavadní TV profily. Notebookové kontrolní snímky obou efektů navíc vizuálně zkontrolované v prohlížeči.
- Ověřené přirozené ukončení 5 / 3,2 s, nové spuštění s novými animacemi, výměna efektu a zrušení bez pozdního ukončení nového efektu starým timerem. Obsahová shoda cache, změna hodnot a vyřazení starého profilu ověřené přímo v browserové pomůcce.
- Doklady **`outputs/qa/notebook-effects-20261231/`**: `before/`, `{before,after}-{1280,1366}.json`, `verification.json`, `{node,check-final}.log`, `index.html`, `frame.html`, `probe.tsx`, `server.mjs`, `verify.mjs`. Zápis reportu používá UTF-8 stream decoder; pracovní poškozený zápis jedné Unicode značky byl nahrazen novým skutečným během, nikoli úpravou výsledků.
- Dočasné karty zavřené, override viewportu resetovaný, oba dev servery zastavené. Neovládala se skutečná TV / terč / uživatelský archiv / preference / systémová hlasitost ani nativní aplikace. Jde o místní prohlížeč, nikoli nově zabalenou aplikaci či fyzický Chromecast.

Zdroje jsou **.40 + nevydané změny**; vydané Windows **.38**, TV **.39**, Linux **.40** tuto novou notebookovou úpravu neobsahují. Příští skutečné sestavení nejméně **.41**, až na pokyn uživatele.
