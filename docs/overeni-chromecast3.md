# Ověření TV pro Chromecast 3: Shooter a hlasy X01

22. 12. 2026. Cílem je ověřit už provedené přímé úpravy TV, ne znovu zaměnit optimalizaci PC za opravu Chromecastu. Bez nového sestavení, nasazení nebo změny verze. Schválené rozměry a aplikační kód zůstaly zachované.

## Co už obsahuje veřejná TV .36

- **Zvuk všech her, také X01:** `src/cast/receiverAudio.ts` vytváří jeden `AudioContext({latencyHint:'playback'})`. Celý WAV se stáhne a dekóduje před spuštěním; další průběh není živý síťový stream. Přepnutí kanálu / zrušení / odpojení ruší staré přehrávání. Režim `playback` se do veřejné TV dostal v .35 a .36 jej zachovává. Je to požadavek na prohlížeč, ne záruka velikosti fyzického bufferu.
- **Shooter:** jednou připravené vzorky cvakání, předem rasterizovaná světelná textura, samostatné Web Animations rotace / prstence a memoizace viditelných změn místo úplného překreslení každých 100 ms. Volitelné otáčení terče přidává další rotační vrstvu. Tyto přímé optimalizace receiveru jsou již nasazené; poslední V05 navíc šetří hlavně hostitelský počítač a zatím je jen ve zdrojích.
- **Aktuální kontrola veřejné adresy:** HTTP 200 a shodný SHA256 HTML, JS, CSS a osmi WAV (0 / 20 / 60 / 180 pro Elišku i Martina) proti uloženému TV balíčku .36. Ve skutečně nasazeném JS přítomný `latencyHint: playback`; nejde jen o nevydanou zdrojovou úpravu.

Podklady: `src/components/ShooterDrawWheel.tsx`, `src/game/shooterWheelFrame.ts`, `src/shooter.css`, `src/cast/shooterReceiverPresentation.ts`, `src/cast/receiver.tsx`, `src/caller/televisionAudio.ts`, `src/caller/caller.ts`. Historie nasazení a podmínky fyzického ověření jsou v [Chromecastu](chromecast.md).

## Kontrola nahrávek

Všech **374 místních WAV** má podporované PCM 16 bitů, mono 44,1 kHz / stereo 44,1 kHz / mono 24 kHz. Žádný vzorek na maximální nebo minimální digitální hodnotě; nejvyšší absolutní amplituda **0,867676**. Začátek ani konec žádného souboru nepřekračuje absolutní amplitudu 0,01. Samostatná kontrola skutečným browserovým dekodérem při **48 kHz** má maximum přibližně **0,867968**, bez vzorků nad 1.

To nevylučuje chybu přehrávače, zvukového výstupu ani fyzického zařízení. Nejde o analýzu zvuku zachyceného z HDMI / reproduktorů nebo o měření společného součtu všech případných současných efektů. Dynamická nativně syntetizovaná jména nejsou součástí tohoto souborového rozboru.

## Reprodukční průchod

Izolovaná pomůcka na originu `127.0.0.1:1466` používá skutečný receiver a společného hlasatele. Cast transport nahrazuje předáním stejného protokolu, nikoli síť / hardware Chromecastu. Pouze umělí hráči; uživatelský archiv a profily neotevírá.

1. X01, osm osob, **nehybný obraz**, postupně 60 / 100 / 180 / znovu 60, oba hlasy.
2. Shooter, osm osob, oba hlasy, los i pětisekundový prstenec, otáčení vypnuté / zapnuté, stavové snímky po 100 ms. Hlas při losu je úmyslná souběžná zátěžová sonda, nikoli tvrzení, že takto běžně řadí hlášení herní store.
3. Zrušení právě běžícího hlasu, odpojení odesílače, nové připojení a další hlášení.
4. Celé znovu nad **již existujícím vydaným JS / CSS .36**. Nevytváří se nový produkční build. Různé režimy sestavení nelze srovnávat jako totožný výkon studeného startu.

Instrumentace počítá vytvořené kontexty, spuštění / dokončení / zrušení zvuku, dekódování, vytvořené animace a rAF. Dekódované PCM se analyzuje až po živých fázích. rAF ani událost `ended` nejsou potvrzením čistého fyzického poslechu.

Pomůcky / výsledky: `outputs/qa/chromecast3-verification-20261222/` — `public-verification.json`, `wav-analysis.json`, `browser-results.json`, `released-browser-results.json`, `verification.json`, `targeted.log`, `check.log`, `index.html`, `probe.ts`, `server.mjs`. Složka je ignorovaná Gitem; při přenosu přibalit. Spuštění: `node outputs/qa/chromecast3-verification-20261222/server.mjs`, vypsaná adresa / `?released=1`, **Spustit kontrolu**. Obě varianty spouštět postupně, během měření neměnit zdroje a nespouštět další výkonové sondy. Po změně pomůcky v ignorovaném `outputs` restartovat server: tato cesta nemusí vyvolat aktualizaci transformační cache / HMR. Závěrečný běh předem ověřuje, že server skutečně podává `timeFromFirstDart:true` i čítač animací prstence.

První diagnostický pokus měl nesprávnou základní adresu WAV; opravená jen pomůcka. Další nastavení nepouštělo hodiny první šipky, takže kontrola prstence byla doplněna o `timeFromFirstDart:true` a výslovný počet vytvořených animací. Původní nečasovaný výsledek je oddělený v `first-no-timer-browser-results.json`; za konečné ověření prstence se nepovažuje.

## Výsledky konečného průchodu

| Kontrola | Aktuální zdroje | Vydaný TV balíček .36 |
|---|---:|---:|
| Dokončené fáze / výjimky stránky | 11 / 0 | 11 / 0 |
| Spuštěné zvuky | 22 | 22 |
| Dokončeno / záměrně zrušeno / selhalo | 21 / 1 / 0 | 21 / 1 / 0 |
| Zvukové kontexty, včetně nového připojení | 1 | 1 |
| Požadavek při založení kontextu | playback | playback |
| Dekódování souborů při opakovaných hlášeních | 10 | 10 |
| Animace čtyř pětisekundových prstenců | 1 / 1 / 1 / 1 | 1 / 1 / 1 / 1 |
| Rotační animace čtyř losů, střídání bez / s otáčením terče | 1 / 2 / 1 / 2 | 1 / 2 / 1 / 2 |
| WAV dekódované při 48 kHz / vzorky nad 1 | 374 / 0 | 374 / 0 |

Obě varianty používají stejný buffer cvakání mezi losy a stejný kontext po novém připojení. Časové zprávy po 100 ms tedy v této zkoušce nezakládají nové rotační / odpočtové animace. Současné místní kontexty měly 48 kHz a `baseLatency` 20 ms; tyto parametry se nepřenášejí jako tvrzení o Chromecastu.

**36/36 cílených Node testů**, `pnpm check`, `git diff --check`; rozšířená regrese výslovně kontroluje `playback` a jednu přípravu cvakání i po třiceti stavových přípravách. Souhrn **13/13 podpůrných kontrol** v `verification.json`. SHA256 všech 268 sledovaných aplikačních / konfiguračních souborů shodné se stavem před tímto ověřením; stejně tak vydané Windows .32 EXE, Linux .34 DEB a TV .36 JS. Změnily se pouze test / dokumentace a izolované pomůcky.

## Fyzický stav a další ověření

Uživatel 22. 12. výslovně potvrdil, že po veřejné TV **.36 ještě fyzický test neprovedl**. Historické chrčení v klidném X01 proto nelze označit za potvrzené přetrvávání chyby po .36.

Rozhodující zkouška: **odpojit a znovu připojit TV**, nejprve poslechnout čísla v klidném X01 a potom Shooter s otáčením vypnutým / zapnutým. Pokud problém zůstane, zaznamenat použitý hlas, konkrétní číslo / jméno a zda chrčí i X01 bez animace. To rozliší další postup pro společný zvuk od zátěže kola. Žádné nové zeslabení, převzorkování či přepínání zvukového přehrávače není na základě těchto místních výsledků doloženou opravou fyzického zařízení.
