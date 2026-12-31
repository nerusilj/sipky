# Šipky · Windows 0.1.38 / TV 0.1.41 / Linux 0.1.42

Linux **[0.1.42](https://github.com/nerusilj/sipky/releases/tag/v0.1.42)** zahrnuje všechny dokončené změny zvuku / TV, násobků Shooteru, čitelnosti Cricketu a vykreslování od .40. Sestavení na Ubuntu 24.04, **627 Node / 41 Rust testů**, frontend i kontrola DEB prošly; stažené přílohy a jejich SHA256 ověřené. [Poznámky](docs/releases/0.1.42.md), [instalace](docs/linux.md). Aktualizuje se aplikace; kompatibilní doplňky zůstávají. Starší údaje o aktuálním Linuxu níže jsou historie předchozích vydání.

TV **0.1.41** přináší úpravy přehrávání / přípravy zvuků, omezení zbytečných překreslení a větší cílová čísla Cricketu. [Poznámky a stav vydání](docs/releases/0.1.41.md). Windows .38 zatím novější zdrojové úpravy neobsahuje; Linux .42 je již zahrnuje. Starší údaje o aktuální TV níže popisují předchozí vydání.

Lokální šipkařská aplikace pro naši hospodu. Spustitelný soubor je `sipky` (Windows `sipky.exe`). Repozitář obsahuje zdroje, testy a návody k sestavení. Linuxové DEB aplikace, zvuků a hlasatele sestavuje a zveřejňuje GitHub Actions při označení vydání tagem.

Linuxové vydání **0.1.40** zahrnuje všechny dosavadní opravy auditů, optimalizace statistik / her, profilové zálohy, revize archivu a společné volby automatické přípravy terče v Podrobnostech i Nastavení. Aktualizuje aplikaci; zvuky 1.0.3 z v0.1.34 a hlasatel 1.0.0 z v0.1.21 zůstávají kompatibilní. [Poznámky vydání](docs/releases/0.1.40.md), [instalace a stav ověření](docs/linux.md). Historické odkazy na starší balíčky níže zůstávají pro původní distribuované sestavy; aktuální stav shrnuje [PREDANI.md](PREDANI.md).

Lokální aplikace v Tauri 2, Reactu, TypeScriptu a Vite. Rozhraní je česky, tmavé s barevnou identitou her. Obsahuje X01, Cricket, Shooter, Killer, správu hráčů a inspektor událostí terče. Cricket podporuje 12 kombinací bodování a čísel, [Killer](docs/killer.md) tři varianty pro 2–8 hráčů a [Shooter](docs/shooter.md) losovací terč s volitelným časem 3–10 sekund. Windows **0.1.38** zahrnuje dosavadní opravy auditů, volitelnou přípravu terče i poslední úpravy Podrobností Autodarts a TV; [poznámky sestavení](docs/releases/0.1.38.md). Veřejná TV je .39 a Linux .40. Rozdílné vydané verze jednotlivých komponent jsou záměrné.

**Stav: hry automaticky zpracovávají lokální Autodarts Board Manager (`ws://<host>:3180/api/events`).** Zpracování je ověřené záznamy 1 167 skutečných událostí z 11. 10. 2026 i přehráním přes WebSocket v prohlížeči. Účet Autodarts ani cloud nejsou potřeba. Windows aplikace se sestavuje včetně místního hlasatele. Podrobný návod a rozsah najdete v [herním režimu](docs/herni-rezim.md).

TV přijímač **0.1.39** obsahuje všechny aktuální společné úpravy her a vzhledu, odlehčené zpracování rulety / zvuku a potvrzení verze přijímače; [poznámky vydání](docs/releases/0.1.39.md). Po aktualizaci odpojte a znovu připojte TV. Výkon a chrčení fyzického Chromecastu 3 zůstávají předmětem ověření na zařízení, viz [Chromecast](docs/chromecast.md).

Windows **.38** už obsahuje ovládání zvuku TV uvnitř **Podrobností** se společným odsazením i volby automatického resetu a resetu s kalibrací v **Podrobnostech Autodarts**, sdílené s Nastavením. Podrobnosti a poslední ověření v [PREDANI.md](PREDANI.md). Zdroje jsou .40, další nové sestavení nejméně .41.

## Předpoklady

- Node.js 22.18+ nebo 24 LTS; pnpm 11 (doporučeno), případně npm.
- Rust stable s Cargo; na Windows toolchain `stable-x86_64-pc-windows-msvc`.
- Windows: Microsoft C++ Build Tools s workloadem **Desktop development with C++**, Windows SDK a Microsoft Edge WebView2 Runtime.
- Linux: nativní knihovny WebKitGTK 4.1, GTK 3, OpenSSL a další balíčky dle distribuce. Přesné příkazy uvádí [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/).

## Práce na dalším počítači

```sh
git clone https://github.com/nerusilj/sipky.git
cd sipky
pnpm install --frozen-lockfile
pnpm check
pnpm test
```

Rozpracované změny a stav vydání shrnuje [PREDANI.md](PREDANI.md). Postup pro Linux je v [návodu k sestavení](docs/linux.md).

## Spuštění na Windows

Nejnovější místní samostatné zkušební sestavení je **0.1.38** ve složce `outputs/windows/0.1.38/`. Spouští se přes její `sipky.exe`, při běhu nepotřebuje Node.js ani Vite. Pro přenos zachovejte celou složku včetně `tts` a `sounds`; potřebný je Microsoft Edge WebView2 Runtime. Jde o debug sestavení s vloženým produkčním rozhraním, bez instalátoru. Windows .32 již obsahovala SQLite archiv; od .37 používá schéma archivu 2 s automatickou zálohou původního schématu před migrací. [Veřejný Windows ZIP 0.1.24](https://github.com/nerusilj/sipky/releases/download/tv-v0.1.24/sipky-0.1.24-windows-x64.zip) je starší historická sestava. Původní EXE v `outputs/windows/` a zástupce na ploše rovněž zůstávají starší.

Po instalaci závislostí připravte lokální hlasový runtime podle [návodu k hlasateli](docs/hlasatel.md). V adresáři projektu potom spusťte aplikaci z PowerShellu.

```powershell
pnpm tauri:dev
```

Pro samotné rozhraní v prohlížeči: `pnpm dev`, potom `http://127.0.0.1:1420`. Nativní ukládání je dostupné pouze v Tauri.

Zástupce `Šipky` na ploše otevírá přímo `outputs/windows/sipky.exe`. Jde o Windows sestavení se zabaleným rozhraním, které nepotřebuje Node.js, PowerShell ani vývojový server při spuštění. Vedle EXE musí zůstat složka `tts` s přenositelným lokálním hlasatelem a českými modely (přibližně 496 MiB; jeden model pro oba hlasy); při přenosu kopírujte celou složku `outputs/windows`. Kopie zástupce je také v `outputs/Šipky.lnk`. Aplikace používá nainstalovaný WebView2 Runtime. Otevírá se pouze její okno, bez konzole.

Po změnách zdrojového kódu je potřeba zavřít okno aplikace a samostatnou verzi znovu sestavit a zkopírovat na stejnou cestu (zástupce se pak nemění):

```powershell
.\.tools\supertonic-runtime\Scripts\python.exe scripts/prepare-speech-runtime.py
pnpm tauri build --debug --no-bundle
New-Item -ItemType Directory -Force outputs/windows | Out-Null
Copy-Item -LiteralPath src-tauri/target/debug/sipky.exe -Destination outputs/windows/sipky.exe
Copy-Item -LiteralPath src-tauri/target/debug/tts -Destination outputs/windows -Recurse -Force
```

Příprava hlasatele používá prostředí `.tools/supertonic-runtime` s NumPy a ONNX Runtime a model `.tools/supertonic-3/assets`. Složka `.tools` může být v projektu nebo nad ním. Jiné cesty lze zadat přes `--speech-env` a `--assets`. Po změně workeru nebo enginu připravte runtime znovu. Postup instalace, licence i generování čísel popisuje [hlasatel](docs/hlasatel.md).

Pro průběžný vývoj s automatickými změnami rozhraní zůstává k dispozici `pnpm tauri:dev`.

```powershell
pnpm tauri:build
```

Balíčky jsou v `src-tauri/target/release/bundle/`. Stejný zdrojový kód se sestavuje na Linuxu; sestavení používá nativní toolchain cílového systému.

Alternativa s npm:

```powershell
npm install
npm test
npm run build
npm run tauri:dev -- --config '{"build":{"beforeDevCommand":"npm run dev"}}'
npm run tauri:build -- --config '{"build":{"beforeBuildCommand":"npm run build"}}'
```

Používejte jeden správce balíčků. Součástí dodávky je `pnpm-lock.yaml`.

## Co funguje v základu

- Horní lišta se stavem Autodarts a menu Domů, Hra, Hráči, Nastavení a volitelné DEV. Turnaje zatím nejsou součástí aplikace.
- Domů nabízí hry X01, Cricket, Shooter, Killer a stav připojení terče. Shooter je dostupný bez DEV: Klasický podle Karella Premium Silver (stejný cíl na celé kolo, S/D/T za 1/2/3 a střed 2/4) i původní Nový cíl po šipce. Kola nebo závod na 15 bodů, volitelný čas, opravy, boti a TV; podrobnosti [Shooter](docs/shooter.md). Světelnou ruletu, časové znamení a volitelný rozstřel obsahují nynější Windows .38, TV .39 a Linux .40; následné opravy auditů jsou v místní Windows .38.
- **X01 (rychlá volba 301/501, další 101/201/401/601/701)** (dlaždice na Domů nebo sekce Hra):
  - Nastavení: až 8 hráčů, náhodné / zvolené pořadí, 1–5 vítězných legů nebo hra dokola, Double / Straight Out, pořadí dalšího legu, limit kol a počet hráčů, kteří musí zavřít.
  - Přehoz pod nulou, při Double Out i zbytek 1 a nula bez doublu. Po limitu kol rozhoduje rozhoz na střed se souřadnicemi terče a opakováním při shodě.
  - Živé snapshoty průběžně přepočítají všechny šipky, včetně oprav třetí šipky, přehozu či zavření. Běžné kolo potvrdí prázdný terč. Duplicitní reset ani prázdné vytažení nepřidají kolo. U rozhozu se mimo střed tah předá automaticky, u BULLu a 25 se čeká na vytažení příslušné šipky.
  - Zpět odebírá šipky i přes hranici kola a legu. Stav hry se dopočítává z odehraných kol (`src/game/x01.ts`).
  - Nad kartami je společný pás tří šipek a oranžový součet aktuálního kola. Karty ukazují zbytek a checkout. Průměry, body, počty šipek a průběh všech legů se otevírají ikonou Statistiky. Dole uprostřed jsou Zpět, Klávesnice a Další hráč podle stavu hry. Kliknutím na hod v horním pásu lze šipku opravit.
  - Ručně zadaný nebo opravený tah po dokončení (tři šipky, přehoz nebo zavření) automaticky předá hráče po zobrazení a doznění hlášení. Čistě fyzický tah bez ručního zásahu dál čeká na vytažení šipek. Kliknutím na hod v horním pruhu lze opravit konkrétní šipku. Zpět zruší čekající předání a funguje i po konci zápasu. Kratší či prázdný ruční tah lze dál potvrdit tlačítkem Další hráč.
  - Během hry hlasatel hlásí body vyhodnoceného kola. Přehoz má jen krátký tlumený signál a text BUST, bez mluveného BUST či nuly. Efekty reagují na vyhodnocená kola.
  - Aplikace je sdílená: po spuštění se otevře Domů, rozehraný zápas se neobnovuje. Zavření okna nebo zahájení nové hry při běžícím zápase vyžaduje potvrzení. Pamatují se hráči a sestava pro příští hru. Aktuální zdroje a Linux .34 mají navíc SQLite historii všech her a profilové statistiky X01; archiv není obnovením aktivní hry. Viz [archiv a zálohy](docs/statistiky-hracu.md).
- **Cricket:** nezávislé volby **Body sobě / Body soupeřům / Bez bodů** a **Klasický (15–20) / Low (1–6) / Random / Hidden**, vždy s BULLem. 1–8 hráčů, zápas na 1–5 legů nebo dokola, společná tabulka zásahů, MPR, historie, klávesnice, opravy, terč a hlášení jména bez výsledku kola. Hidden odhaluje čísla zásahem všem; boti tajná čísla neznají. Podrobnosti a rozdíl zdrojů oproti vydání popisuje [Cricket](docs/cricket.md). Aktualizovaný TV receiver byl nasazený s verzí 0.1.24 dne 19. 12. 2026.
- **Ukončení legu rozhozem:** během X01 použijte tlačítko **Rozhoz na střed** v horní liště. Mezi koly lze nechat všechny nezavřené hráče hodit jednu šipku. BULL a 25 mají přednost, u ostatních zásahů rozhoduje vzdálenost. Shodné skupiny se rozstřelují samostatně. Lze zapsat nezachycené MIMO, opravit zásah i konečné pořadí nebo zrušit rozhoz a vrátit se do legu. Dříve zavření si ponechají pořadí a další leg začne až po potvrzení. Podrobnosti jsou v [návodu k rozhozu](docs/rozhoz-na-stred.md).
- **Hra s botem:** v nové hře zvolte Přidat hráče → Bot. Lehká, střední a těžká obtížnost fungují v X01 i Cricketu a lze je kombinovat s lidmi do celkového limitu osmi účastníků. Bot hází a předává tah automaticky; Zpět ho pozastaví, Další obnoví. Boti se nezapisují do evidence hráčů. Podrobnosti: [Boti](docs/boti.md).
- **Hráči:** přidání, přejmenování a smazání (s potvrzením). Hráč má jméno a přidělenou barvu avataru. Jména se nesmí opakovat, bez ohledu na velikost písmen a diakritiku. Desktopová aplikace ukládá hráče do `Dokumenty/Sipky/hraci.json` bezpečně přes dočasný soubor a přejmenování. Když se soubor nepodaří načíst, úpravy se zablokují, aby se nepřepsal. Při vývoji v prohlížeči jsou hráči jen v localStorage.
- Aplikace se po spuštění sama připojí na uloženou adresu terče. Adresa se mění v Nastavení.
- V horní liště je logo Šipky. Editor názvu podniku ani výběr dekorativní šipky se v Nastavení nenabízí.
- Systémové ovládání má jednotný tlumený modrý akcent (`#86b9d6`), bez výběru barvy v Nastavení. Aktivní hráč si zachovává oranžový panel (`#ee5836`).
- V nové hře se hráči přidávají v dialogu s hledáním (i bez diakritiky) a možností vytvořit nového hráče. Po přidání zůstává dialog otevřený pro další výběr, zobrazuje stav „Ve hře“ a hlídá limit osmi hráčů. Zavře se přes Hotovo, křížek nebo Escape.
- Ve hře je vedle Nastavení ikona reproduktoru: vypne či zapne všechna hlášení a zvuky efektů, při ztišení zastaví právě přehrávaný zvuk. Volba se pamatuje i po restartu; nastavení hlasatele a jednotlivých efektů zůstává zachováno.
- **Dynamická jména:** při načtení, přidání nebo přejmenování hráčů se na pozadí připraví „Hraje …“ ve zvoleném hlasu. WAV se atomicky ukládá do `Dokumenty/Sipky/hlaseni-hracu/<hlas>/<hash>.wav`. Klíč obsahuje normalizované jméno, hlas a verzi hlášky, nikoli ID hráče. Odebrání hráče ze sestavy ani smazání z evidence nahrávku nesmaže; nové přidání stejného jména ji využije. Změna hlasu připraví vlastní variantu. Hra oznámí prvního hráče a dalšího po dokončení skóre, nikoli po konci zápasu. Opožděná příprava nepřehraje staré jméno po změně tahu, opravě nebo ukončení hry. Ztišení i vypnutí hlasatele platí i pro jména. Generování běží offline v desktopové aplikaci; samotný prohlížečový náhled hlásí pouze předem připravené součty.
- Lokální hlasatel používá jediný **Supertonic 3** pro čísla, efekty i jména. **Eliška (F1)** je ženský hlas, **Martin (M1)** mužský. Model je společný, mění se jen hlasový profil. Licence modelu OpenRAIL-M a kódu MIT i licence Pythonu a knihoven jsou ve složce `tts`; přehled obsahuje `tts/CREDITS.txt`.
- **Průběžný bezztrátový záznam na disk** (jen desktopová aplikace): každé spuštění zapisuje do `Dokumenty/Sipky/zaznamy/RRRR-MM-DD_HH-MM-SS.jsonl`. Zapisuje se každá přijatá zpráva (stejný formát jako export) a události aplikace s polem `meta` (`start`, `connect`, `state`, `version`, `disconnect`). Zápis probíhá v dávkách po 250 ms. Při chybě disku řádky čekají ve frontě a zápis se opakuje. Stav záznamu je vidět v DEV.
- **Hlasatel v češtině:** během hry hlásí vyhodnocené kolo a jméno hráče, při přehozu zazní pouze tlumený signál; mimo hru jsou volné hody bez hlášení a efektů, příjem i záznam zpráv pokračují. Hlas a vypnutí se volí v Nastavení; DEV nabízí ukázky, efekty a seznam hlášení. Vypnutí hlasatele nebo změna hlasu v aktuálních zdrojích zruší i čekající hlasová hlášení; herní signály řídí hlavní vypínač zvuku. Události jsou beze změny ukládány jako `state`, odvozená kola navíc jako `meta: "visit"` a herní vyhodnocení jako `meta: "game-visit"`.
- **Zábavné efekty:** pravidla jsou v `src/effects/effectRules.ts` a každé spouští hlášku a animaci přes celou obrazovku (`EffectOverlay`, asi 3 s, kliknutím jde zavřít dřív). První efekt je **Ambrožovka**: kolo S1, S20 a S5 v libovolném pořadí. Zazní „Ambrožovka!“ místo součtu a ukáže se velký nápis s konfetami. Efekty jdou zapnout a vypnout celkově i jednotlivě v Nastavení. Vyzkoušet je jde v DEV. Zvuky se řadí do fronty, takže se hlášky a součty nepřekřikují. Spuštěné efekty se zapisují do záznamu (`meta: "effect"`).
- **Nahrávky hlášení:** `public/sounds/cs/eliska/` a `public/sounds/cs/martin/`, soubory `score/0.wav` až `score/180.wav` a `fun/ambrozovina.wav`, `fun/bust.wav`. Hlas a zapnutí hlasatele se volí v Nastavení a DEV. Celá sada se generuje místně příkazem `node scripts/generate-voice.mjs`; volitelně `--voice eliska|martin`, `--only score|fun`, `--force`. Hraní ani přehrávání nepotřebuje síť. Generátor používá stejný engine, model a profily jako jména. Parametry a postup jsou v [dokumentaci hlasatele](docs/hlasatel.md).
- **Samostatný záznamník** `tools/zaznamnik.html`: jeden HTML soubor bez závislostí pro sběr událostí u terče bez této aplikace. Otevírá se jako soubor v Chrome/Edge na počítači nebo v mobilu, připojí se na `ws://<adresa>:3180/api/events` a zapisuje stejný JSONL jako aplikace. Na počítači umí průběžně zapisovat do souboru, všude umí kopírovat do schránky a stahovat (volitelně automaticky každé 2 minuty).
- DEV je inspektor událostí:
  - Připojení k Board Manageru na nastavitelné adrese (výchozí `127.0.0.1:3180`, zapamatuje se). Pouze naslouchá, nic neodesílá. Při výpadku se spojení obnovuje s rostoucím odstupem 1–30 s.
  - Čitelné rozhraní inspektoru, viditelný stav připojení, typ/kanál zprávy, detail formátovaného JSON a přepnutí na přesný raw text.
  - Filtrace podle typu, směru a obsahu. Nejnovější zprávy první, nejvýše 100 řádků najednou.
  - Kruhový buffer nejvýše 10 000 zpráv a hrubý textový rozpočet 32 MiB. Odhad není měření skutečného heapu. Jeden raw rámec smí mít nejvýše 2 Mi znaků; větší se nezachová a započítá se jako vyřazený.
  - Pozastavení zmrazí snapshot UI; přidávání do úložiště pokračuje nezávisle. Vymazat odstraní buffer i snapshot a vynuluje počítadla.
  - Export JSONL přes nativní Tauri dialog; ukládá celý aktuální buffer, nikoli jen filtr nebo zmrazený pohled. Žádné indexy vyhledávání v exportu. Časy ISO 8601 UTC s milisekundami (`Z`); seznam používá místní čas.
  - Parser zachová celé obálky, neznámá pole, chyby odběru i neplatný JSON. Nedělá závěry o hodech či skóre.

## Chromecast

Živé skóre odešlete na Chromecast přes **Domů → Připojit k TV**. Nasazení vlastního televizního receiveru popisuje [Chromecast](docs/chromecast.md).

## Závislosti a struktura

Runtime JS: pouze React, React DOM a `@tauri-apps/api` pro IPC. Vývoj: TypeScript, Vite, typy Reactu, Tauri CLI. Rust: Tauri, build helper, `tauri-plugin-dialog` pro nativní dialog a `serde_json` pro kontrolu exportu. Žádná UI knihovna ani testovací framework; čistá logika používá vestavěný Node test runner.

`src/connection.ts` drží jediné spojení s terčem pro celou aplikaci. `src/pages/` obsahuje sekce, `src/components/Icons.tsx` vlastní SVG ikony (žádná knihovna ikon). `src/autodarts/` obsahuje klienta lokálního Board Manageru (`LocalBoardClient`), sestavení adresy (`boardAddress`) a parser obálky. `src/inspector/` spravuje obecné zachycené zprávy. React komponenty neinterpretují Autodarts payloady. Rust zatím jen spouští Tauri a ukládá uživatelem vybraný soubor. WebSocket běží přímo ve WebView; CSP proto povoluje `ws:`.

## Omezení a další krok

- Inspektor otevírá jen `/api/events`. Nevolá `/api/config` ani `/api/system`, které obsahují klíče terče, ani žádné ovládací endpointy (start, stop, kalibrace…).
- Bez kamer Board Manager žádné události hodů neposílá. Oficiální simulátor neexistuje.
- Formáty Board Manageru 2.0.2 a 2.1.0 jsou ověřené přehráním skutečných zpráv. Úvodní přehled ukazuje verzi připojeného terče a stav ověření.
- Cloud Autodarts se v0.1 nepoužívá. Důvody a archivovaný výzkum jsou v [docs/autodarts-protocol.md](docs/autodarts-protocol.md).

Lokální API a pravidla: [docs/board-manager-local.md](docs/board-manager-local.md). Výsledky provedených kontrol: [docs/validation.md](docs/validation.md).

## Automatická příprava Windows

Součástí projektu je `scripts/Install-Prerequisites.ps1`. Stahuje oficiální Rust/MSVC instalátory, ověřuje SHA-256 Rustu a podpis Microsoftu, instaluje C++ Build Tools s Windows SDK a Rust stable MSVC, poté spouští testy a frontend build. Přepínač `-RunDev` následně spustí Tauri. Existující vývojové nástroje využije; potvrzení správce Windows je případně nutné provést přímo v systému.

```powershell
.\scripts\Install-Prerequisites.ps1 -RunDev
```

Historická poznámka k první přípravě 3. 10. 2026: skript byl syntakticky ověřený, tehdejší instalaci nástrojů ale blokovalo prostředí. Tato poznámka nepopisuje dnešní stav nástrojů; následná sestavení a kontroly jsou uvedené v PREDANI.md.

Skóre na herních dlaždicích používá lokálně přibalené písmo Bebas Neue (Dharma Type, SIL Open Font License 1.1). Jméno na dlaždici je běžným systémovým písmem bez černého podkladu. Štítky jmen ve zbytku aplikace používají Barlow Condensed Bold (The Barlow Project Authors, SIL Open Font License 1.1). Soubory obou písem a úplné licence jsou v `public/fonts/`; písma fungují i bez internetu.
