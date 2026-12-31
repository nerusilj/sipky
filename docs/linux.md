# Sestavení pro Xubuntu x86_64

## Vydání 0.1.42 — 31. 12. 2026

Nejnovější stabilní **[vydání 0.1.42](https://github.com/nerusilj/sipky/releases/tag/v0.1.42)** obsahuje dokončené změny od .40: úpravy zvuku a přenosu jmen na TV, násobky Shooteru, čitelnější cíle Cricketu a odlehčené vykreslování terče / notebookových efektů. [Poznámky vydání](releases/0.1.42.md). **[GitHub Actions 52992471099](https://github.com/nerusilj/sipky/actions/runs/52992471099) success**, Ubuntu 24.04, **627/627 Node a 41/41 Rust**, typová kontrola / produkční frontend a kontrola DEB. Zdroj `f8e627a3b86e70f8fd3b73ad04de170e0795f394`, tag `v0.1.42`, větev `codex/release-0.1.42`. Bez WSL.

Aplikace má **11 487 742 B**, SHA256 `7d58708cb5ec3f89ff450e02c3652b6b25961ea37a283d7500449e373f43fa3c`. Všechny tři nové přílohy stažené a ověřené proti GitHub digestům / `SHA256SUMS.txt`; manifest, metadata / závislosti DEB, skutečný ELF x86_64, desktopový spouštěč a oddělení zvuků / hlasatele souhlasí. Doklady `outputs/linux/0.1.42/`, stav **COMPLETE**. **Zvuky 1.0.3 z v0.1.34** a **hlasatel 1.0.0 z v0.1.21** zůstávají stejné, jejich zdroje i dostupnost ověřené.

S kompatibilními doplňky stačí aktualizátor v Nastavení → Systém nebo [DEB aplikace](https://github.com/nerusilj/sipky/releases/download/v0.1.42/sipky_0.1.42_amd64.deb):

```bash
sudo apt install ./sipky_0.1.42_amd64.deb
```

Pro první instalaci stáhněte také [zvuky 1.0.3](https://github.com/nerusilj/sipky/releases/download/v0.1.34/sipky-zvuky_1.0.3_all.deb) a [hlasatele 1.0.0](https://github.com/nerusilj/sipky/releases/download/v0.1.21/sipky-hlasatel_1.0.0_amd64.deb) a nainstalujte všechny tři DEB společně. Archiv zůstává ve schématu 2. Windows **.38** a TV **.41** beze změny. Fyzická instalace / terč / poslech na cílovém Linuxu zbývá; starší etapy níže jsou historické.

## Vydání 0.1.40 — 22. 12. 2026

Nejnovější stabilní **[vydání 0.1.40](https://github.com/nerusilj/sipky/releases/tag/v0.1.40)** obsahuje všechny dosavadní opravy celkového / designového / funkčního / výkonnostního auditu, archiv / profilové zálohy a poslední volby přípravy terče v Podrobnostech i Nastavení. [Poznámky vydání](releases/0.1.40.md). **[GitHub Actions 51053328670](https://github.com/nerusilj/sipky/actions/runs/51053328670) success**, Ubuntu 24.04, **576/576 Node a 34/34 Rust testů**, TypeScript / produkční frontend a kontrola DEB. Zdrojový commit `c358a0eacb3084ff982776c640c5c7207fc4dbd3`, tag `v0.1.40`, větev `codex/release-0.1.40`. Bez WSL.

Nově vydaná aplikace má **11 494 362 B**, SHA256 `7618bec2125967503869948c8f4fb0e12899d86451919f0a3b10d95353549ee0`. **Zvuky 1.0.3 z v0.1.34** a **hlasatel 1.0.0 z v0.1.21** se přebírají beze změny. Všechny 3 nové přílohy stažené do `outputs/linux/0.1.40/`; velikosti / GitHub digesty / SHA256SUMS i manifest souhlasí. Nezávisle zkontrolované metadata DEB, skutečný ELF x86_64 / desktopový spouštěč a nepřítomnost Windows runtime nebo přibalených oddělených zvuků. `github-release-verification.json`, `payload-verification.json`, stav `build-status.txt` **COMPLETE**. Dostupnost obou přebíraných doplňků ověřená, nová syntéza hlasů se v tomto vydání neopakovala.

Při běžné aktualizaci s kompatibilními doplňky použijte aktualizátor v Nastavení → Systém, nebo stáhněte [nový DEB aplikace](https://github.com/nerusilj/sipky/releases/download/v0.1.40/sipky_0.1.40_amd64.deb):

```bash
sudo apt install ./sipky_0.1.40_amd64.deb
```

Pro první instalaci stáhněte navíc [zvuky 1.0.3](https://github.com/nerusilj/sipky/releases/download/v0.1.34/sipky-zvuky_1.0.3_all.deb) a [hlasatele 1.0.0](https://github.com/nerusilj/sipky/releases/download/v0.1.21/sipky-hlasatel_1.0.0_amd64.deb) a přidejte je do příkazu apt.

Archiv ze schématu 1 přejde na 2; před migrací vznikne původní záloha vedle databáze. Pro návrat k .34 je nutná tato původní záloha při zavřené aplikaci. Instalace / slyšitelný zvuk / fyzický terč na cílovém Xubuntu touto kontrolou nejsou potvrzené. Windows **.38** a TV **.39** zůstávají beze změny. Starší etapy níže jsou historické.

## Vydání 0.1.34 — 20. 12. 2026

Nejnovější stabilní **[vydání 0.1.34](https://github.com/nerusilj/sipky/releases/tag/v0.1.34)** obsahuje SQLite archiv všech her, profil X01, obnovu životů Killeru a úpravy Shooteru / společného vzhledu. [Poznámky vydání](releases/0.1.34.md). **[GitHub Actions 50631777006](https://github.com/nerusilj/sipky/actions/runs/50631777006) success**, Ubuntu 24.04, **510 Node / 29 Rust testů**, produkční frontend a kontroly obou DEB. Zdrojový commit `ff05000d663009f52793deb3756aa0e0ecc13257`, větev `codex/release-0.1.34`, tag `v0.1.34`. WSL se nepoužilo.

Vydaná aplikace **0.1.34** má **11 434 672 B**, zvuky **1.0.3** mají **26 995 948 B**. Hlasatel **1.0.0 z v0.1.21** se přebírá beze změny. Při aktualizaci aplikace stáhne nové zvuky a kompatibilního hlasatele zachová. Verze zvuků přeskočila 1.0.2, protože ta byla historicky použita ve v0.1.15; pokus 0.1.33 byl proto zrušený před publikací.

V aplikaci zvolte **Nastavení → Systém → Pokročilé a informace o aplikaci → Zkontrolovat aktualizace**, poté **Aktualizovat** a po dokončení aplikaci restartujte. Pro ruční aktualizaci s nainstalovaným kompatibilním hlasatelem stáhněte dva nové DEB ze stejného vydání:

```bash
sudo apt install ./sipky_0.1.34_amd64.deb ./sipky-zvuky_1.0.3_all.deb
```

Pro první instalaci stáhněte také [hlasatele 1.0.0](https://github.com/nerusilj/sipky/releases/download/v0.1.21/sipky-hlasatel_1.0.0_amd64.deb) a přidejte ho do příkazu apt. Všechny čtyři nové přílohy jsou stažené do `outputs/linux/0.1.34/`, SHA256 / velikosti i metadata obou DEB nezávisle ověřené. Důkaz `github-release-verification.json`, stav `build-status.txt` **COMPLETE**. Fyzická instalace, zvuk a terč na cílovém Xubuntu zbývají. Windows / veřejná TV zůstávají **0.1.32**.

## Vydání 0.1.21 — 6. 12. 2026

Předchozí stabilní vydání **[0.1.21](https://github.com/nerusilj/sipky/releases/tag/v0.1.21)** obsahuje dokončený Shooter s velkým losovacím terčem, automatickým odpočtem a časem 3 / 5 / 8 sekund na šipku, Killer, 12 kombinací Cricketu, společný vzhled podle X01 a nové ovládání / kalibraci Autodarts. [Poznámky vydání](releases/0.1.21.md).

[GitHub Actions 47655250557](https://github.com/nerusilj/sipky/actions/runs/47655250557) na Ubuntu 24.04 provedl **370 Node a 13 Rust testů**, produkční frontend, sestavení a kontrolu všech tří DEB včetně skutečné syntézy obou hlasů. Zdrojový commit `d94f58e`, tag `v0.1.21`, větev `codex/release-0.1.21`. WSL se nepoužilo.

Všechny potřebné balíčky jsou přímo u tohoto vydání: aplikace **9 866 002 B**, zvuky 1.0.1 **26 843 608 B** a hlasatel 1.0.0 **434 933 792 B**, doplněné manifestem a kontrolními součty. Původní starší Releases doplňků již nejsou dostupné, proto byly doplňky sestavené z nezměněných zdrojů a připnutých modelů přímo pro tento release. Jejich verze zůstávají stejné a již nainstalované kompatibilní doplňky se znovu nestahují.

Pro aktualizaci s kompatibilními doplňky stačí:

```bash
sudo apt install ./sipky_0.1.21_amd64.deb
```

Při první instalaci stáhněte všechny tři DEB ze stejného vydání a nainstalujte je společně. GitHub digesty všech příloh odpovídají publikovanému SHA256SUMS. Lokálně v `outputs/linux/0.1.21/` jsou manifest, součty, instalační poznámky a `github-release-verification.json`; kvůli timeoutům hostového připojení zde nejsou úplné DEB. Stav `PUBLISHED_VERIFIED_IN_CI` výslovně odlišuje úspěšné sestavení / ověření na Linux runneru od místní kopie a od fyzické instalace na cílovém Linuxu. Windows balíček zůstává 0.1.19, TV hosting se neaktualizoval.

## Vydání 0.1.18 — 29. 11. 2026

Historické stabilní vydání **[0.1.18](https://github.com/nerusilj/sipky/releases/tag/v0.1.18)**. Zahrnuje sjednocené ovládání, dialogy, formuláře, přepínače, stavové zprávy, rozbalovací sekce a tabulky statistik podle principů Carbonu. Přehled je v [poznámkách vydání](releases/0.1.18.md). [GitHub Actions 46266079075](https://github.com/nerusilj/sipky/actions/runs/46266079075) úspěšně dokončil sestavení, 13 Rust testů, 241 Node testů, produkční frontend a kontrolu DEB. Zdrojový commit `eea90c4`, tag `v0.1.18`, větev `codex/release-0.1.18`. WSL se nepoužilo.

Aplikace má **9 858 568 B** (přibližně 9,9 MB). Stažený DEB, manifest a kontrolní součty v `outputs/linux/0.1.18/` mají ověřené SHA-256 proti GitHubu i SHA256SUMS, metadata DEB a závislosti. Důkaz `github-release-verification.json`, stav `build-status.txt` COMPLETE. Fyzická instalace na cílovém Linuxu zbývá.

Zvuky 1.0.1 / v0.1.10 a hlasatel 1.0.0 / v0.1.8 zůstávají stejné. Pro aktualizaci instalace s kompatibilními doplňky stačí nový DEB aplikace. Windows instalátor a nasazení TV nejsou součástí tohoto vydání.

```bash
sudo apt install ./sipky_0.1.18_amd64.deb
```

## Vydání 0.1.16 — oprava zbytečné aktualizace doplňků

Vydání [0.1.16](https://github.com/nerusilj/sipky/releases/tag/v0.1.16) bylo zveřejněné 19. 11. 2026. [GitHub Actions 44602195704](https://github.com/nerusilj/sipky/actions/runs/44602195704) sestavil pouze aplikaci (DEB 9 854 216 B) a aktualizační metadata. WSL se nepoužilo. Zdroj: commit `8a1d0e0`, tag `v0.1.16`, větev `codex/release-0.1.16`.

Verze 0.1.15 zbytečně aktualizovala doplňky kvůli dvěma již nepoužívaným nahrávkám Radkoviny a úpravě enginu pro jejich rychlost. V 0.1.16 jsou tyto pozůstatky odstraněné. Aplikace opět používá původní **zvuky 1.0.1 z v0.1.10** a **hlasatel 1.0.0 z v0.1.8**. Zdroje doplňků přesně odpovídají původním tagům. Radkovina dál zobrazuje pivní animaci a hlasatel oznámí 29.

Pokud už máte nainstalované doplňky z 0.1.14 nebo 0.1.15, aktualizuje se pouze aplikace. Při ruční aktualizaci stačí:

```bash
sudo apt install ./sipky_0.1.16_amd64.deb
```

Vyšší již nainstalované kompatibilní verze zvuků 1.0.2 a hlasatele 1.0.1 se neodinstalovávají ani nestahují znovu. Při první instalaci doplňky stáhněte z odkazů uvedených ve vydání. Původní zvuky mají 26 843 588 B (26,8 MB), hlasatel 434 736 092 B.

Prošlo 233 Node testů, 13 Rust testů v Linuxu, frontend a kontrola DEB. Stažená aplikace, manifest i kontrolní součty jsou v `outputs/linux/0.1.16`; metadata DEB a SHA-256 jsou nezávisle ověřené v `github-release-verification.json`, stav `build-status.txt` je COMPLETE. Fyzická instalace na cílovém Xubuntu zůstává následnou kontrolou.

## Vydání 0.1.15 — 19. 11. 2026

[Šipky 0.1.15](https://github.com/nerusilj/sipky/releases/tag/v0.1.15) jsou zveřejněné jako nejnovější stabilní vydání. Sestavil je [GitHub Actions](https://github.com/nerusilj/sipky/actions/runs/44593827227) na Ubuntu 24.04 z commitu `ca8e37b`, bez WSL. Zdroj je na tagu `v0.1.15` a větvi `codex/release-0.1.15`; hlavní vzdálená větev dosud tento commit neobsahuje.

Toto vydání aktualizuje **všechny tři balíčky**: aplikaci 0.1.15, zvuky 1.0.3 a hlasatel 1.0.1. Model a hlasy Eliška/Martin jsou stejné; změnil se pracovní skript a obsah zvukového balíčku. Aktualizátor převezme nové doplňky podle zveřejněného manifestu. Pro ruční aktualizaci stáhněte tři DEB a spusťte ze stejného adresáře:

```bash
sudo apt install ./sipky_0.1.15_amd64.deb ./sipky-zvuky_1.0.2_all.deb ./sipky-hlasatel_1.0.1_amd64.deb
```

Linuxové CI ověřilo 233 Node testů, 13 Rust testů, frontend, obsah DEB a syntézu obou hlasů z rozbaleného balíčku. Stažené soubory v `outputs/linux/0.1.15` mají ověřené SHA-256, velikosti, metadata DEB a závislosti; důkaz je `github-release-verification.json`, stav `build-status.txt` je COMPLETE. Shooter je ve vydání úmyslně neaktivní s označením PŘIPRAVUJEME. Fyzická instalace, zvuk a terč na cílovém Xubuntu jsou následnou kontrolou.

## Vydávání od 0.1.8

Na GitHubu vyvolá tag `vX.Y.Z` sestavení a publikaci linuxových DEB. Číslo tagu musí odpovídat `package.json`, konfiguraci Tauri a balíčku `sipky` v souborech Cargo. Vydání obsahuje nový DEB aplikace, kontrolní součty a odkazy na odpovídající zvuky a offline hlasatel. Nové verze doplňkových balíčků jsou přiložené jen při jejich vydání.

Pro běžnou opravu ponechte `scripts/linux-components.json` beze změny. Při změně WAV upravte verzi a tag položky `zvuky`. Při změně hlasového workeru, modelu nebo jeho závislostí upravte `hlasatel`. Tag u položky určuje vydání, ke kterému se daný DEB přiloží. Workflow ověřuje, že u převzatého balíčku existuje soubor v odkazovaném vydání a jeho zdrojové vstupy se nezměnily. Hlavní verze doplňku vymezuje kompatibilitu.

V prvním vydání po 0.1.8 s panelem **Verze aplikace** bude potřeba jednou nainstalovat nový DEB ručně. Panel potom kontroluje nejnovější stabilní vydání přímo v `nerusilj/sipky`. Tlačítko **Aktualizovat** je dostupné v nainstalované dělené verzi DEB pro x86_64. Vydání poskytuje `linux-components.json`, podle kterého aplikace dohledá chybějící nebo nekompatibilní zvuky a hlasatel. Stažené soubory ověří podle SHA-256 z GitHubu a předá je APT po potvrzení systémového dialogu. Po úspěšné instalaci aplikaci restartujte. Windows a AppImage zobrazují stav verze a odkaz na dostupné vydání.

Ve zdrojích od 4. 12. 2026 je ruční **Zkontrolovat aktualizace** v **Nastavení → Systém → Pokročilé a informace o aplikaci** spolu s úplným stavem aktualizací a případným odkazem na vydání. Domů ukazuje panel pouze při nalezené nové verzi a neobsahuje odkaz na GitHub. Automatická kontrola po spuštění zůstává. Tato změna je součástí Linux vydání 0.1.21; Windows balíček 0.1.19 zůstává starší.

Po odeslání commitu na GitHub označte stejný commit tagem a odešlete tag. Pro první vydání je postup následující.

```sh
git tag -a v0.1.8 -m 'Šipky 0.1.8'
git push origin v0.1.8
```

Na Xubuntu stáhněte při přechodu z 0.1.7 aplikaci i oba doplňky do stejné složky a spusťte `sudo apt install ./sipky_0.1.8_amd64.deb ./sipky-zvuky_1.0.0_all.deb ./sipky-hlasatel_1.0.0_amd64.deb`. Při běžné další aktualizaci nainstalujte nový DEB aplikace. Systémové závislosti řeší `apt`. Po instalaci funguje hlasatel offline.

Místní sestavení stejných DEB spustí `pnpm install --frozen-lockfile` a `bash scripts/release-linux.sh` na Linuxu s nástroji uvedenými níže, Node.js 24, pnpm, Cargo a `uv`. Výstup je v `outputs/linux/<verze>/`. Pro přenosnou kompletní AppImage použijte postup níže.

## Kompletní přenosný balíček a historie sestavení

Cíle: instalační `.deb` a přenositelný `.AppImage`, včetně lokálního hlasatele (celý linuxový Python, ONNX knihovny, společný model a profily F1/M1). Windows Python se do linuxového balíčku nepoužívá. Hotové nahrávky a zvuky jsou přibalené ve frontendu.

## Stav

Sestavení 21. 10. 2026 na Ubuntu 26.04 ve WSL vytvořilo oba balíčky: DEB 489,18 MiB a AppImage 529,44 MiB. Prošlo 102 testů, TypeScript i produkční sestavení frontendu. Oba linuxové hlasy skutečně vygenerovaly řeč. Kontrola výsledného DEB potvrdila Linux x86_64, kompletní Python, ONNX knihovny, modely, oba profily a licence; AppImage má správný formát typu 2 x86_64. Kontrolní součty SHA-256 obou zkopírovaných balíčků souhlasí. Závěrečný test scripts/check-linux-build.sh úspěšně ověřil syntézu obou hlasů z rozbaleného DEB a 12 sekund běhu AppImage bez okamžitého pádu ve WSL. Jde o test startu, nikoli úplnou vizuální a zvukovou kontrolu na cílovém počítači. Fyzický terč na cílovém Xubuntu nebyl ověřen.

## Příprava Ubuntu ve WSL

Aktuální cílový počítač uživatele: Xubuntu 26.04 x86_64; sestavovací prostředí Ubuntu 26.04 ve WSL. `scripts/build-linux.sh` chybějící systémové závislosti instaluje přes sudo a celý průběh zapisuje do `outputs/linux/build.log`.

Pro nejširší kompatibilitu sestavujte na Ubuntu 22.04. Sestavení na novějším Ubuntu může vyžadovat stejně nový systém i na cílovém PC. Tauri používá systémový WebKitGTK 4.1.

```bash
sudo apt-get update
sudo apt-get install -y build-essential pkg-config curl wget file patchelf libwebkit2gtk-4.1-dev libssl-dev librsvg2-dev libayatana-appindicator3-dev python3-venv
```

Po klonování projektu spusťte v Ubuntu následující příkazy z kořene repozitáře.

```bash
mkdir -p .tools
python3 scripts/prepare-supertonic-preview.py
DARTS_SPEECH_ASSETS="$PWD/.tools/supertonic-3/assets" bash scripts/build-linux.sh
```

Skript vytvoří samostatnou pracovní kopii v `/var/tmp`; Windows závislosti ani výsledný EXE nepřepisuje. Stáhne ověřený Node 22.18.0, pnpm 11.25.0, uv a přenositelný Python 3.12; chybějící Rust připraví přes rustup. Závislosti se stahují jen při sestavování. Model převezme z `src-tauri/tts-runtime/assets`, případně z adresáře nastaveného přes `DARTS_SPEECH_ASSETS`.

Před balením provede testy a skutečnou syntézu jména v izolovaném přibaleném Pythonu. Výsledky uloží do `outputs/linux/`: `.deb`, `.AppImage`, kontrolní součty SHA-256 a informace o systému, na kterém build proběhl. Pracovní kopii ponechá pro diagnostiku.

Po sestavení ověřte na cílovém Xubuntu spuštění, zvuk, generování nového jména, připojení terče a obnovení hry. Pro instalaci použijte `sudo apt install ./nazev-balicku.deb`; pro AppImage nastavte právo spuštění. Hraní a generování jmen potom nepotřebují internet.

Pokud apt hlásí `Release file ... is not valid yet`, zkontrolujte skutečný čas, nejen shodu Windows a WSL. Při chybných hodinách Windows kvůli dual bootu nepomůže samotný restart WSL. Volba `bash scripts/build-linux.sh --sync-clock` jednorázově nastaví hodiny Ubuntu podle čerstvé hlavičky Date ze zabezpečeného serveru Ubuntu a pokračuje sestavením; nemění nastavení Windows ani RTC. Sudo se případně zeptá na heslo v Ubuntu. Časové ověřování repozitářů zůstává zapnuté.

Podklady: [Tauri – Linux prerequisites](https://v2.tauri.app/start/prerequisites/#linux), [Debian balení](https://v2.tauri.app/distribute/debian/), [uv – managed Python](https://docs.astral.sh/uv/guides/install-python/).

Aktualizace 21. 10. 2026: desktop přehrává statické WAV přes načtený Blob stejně jako generovaná jména (oprava linuxového přehrávání čísel). Prošlo 105 testů při linuxovém sestavení. Metadata DEB se po balení automaticky opravují na ASCII Package: sipky; viditelný název Šipky zůstává. Kontrola nově odmítá neplatné technické názvy balíčků. Upravený archiv prošel kontrolou obsahu, skutečné přehrání čísel a instalaci aktualizace je třeba potvrdit na cílovém Linuxu.

Verze 0.1.1 (22. 10. 2026): úspěšně sestavena do outputs/linux/0.1.1. Statické zvuky používají příkaz static_audio a binární IPC stejně jako jména, nikoli fetch interní adresy. Prošlo 105 JS testů, 2 Rust testy (včetně všech 368 skutečných WAV), TypeScript, kontrola přibalených WAV a runtime v DEB, názvu Package: sipky a Version: 0.1.1, syntéza obou hlasů z rozbaleného DEB a 12sekundový test spuštění AppImage ve WSL. SHA-256 zkopírovaných souborů souhlasí. Skutečné slyšitelné přehrání čísel a efektů na cílovém Xubuntu zatím nepotvrzeno. Verze je vidět v Nastavení. DEB 516,10 MiB; AppImage 554,80 MiB.

Vývoj po verzi 0.1.1: sdílená aplikace při startu vždy otevírá Domů, neobnovuje hru mezi spuštěními a odstraňuje pouze starý klíč sipky.currentGame. Hra nyní existuje jen v paměti. Při zavření okna během zápasu je vyžadováno potvrzení, bez zápasu se okno zavře přímo. Nová hra během zápasu vyžaduje potvrzení zrušení. Data hráčů a nastavení se nemění. Prošlo 108 testů a TypeScript; nativní obsluha zavření zatím nebyla interaktivně ověřena v novém instalačním balíčku.


## Sestavení 0.1.5 (1. 11. 2026)

Aktuální zdroje zahrnují boty, hlášení „Hraje“, nové avatary a ikonu, jednotné přepínače, BUST, medaile a rozhoz na střed s automatickým vstupem Autodarts. Verze je sjednocená v package.json, Cargo.toml, Cargo.lock a konfiguraci Tauri.

Zdrojový archiv připraví `python scripts/prepare-linux-release.py`; obsahuje zdroje, testy, nahrávky a ikony, vynechává Windows runtime i buildové cache. Z Ubuntu 26.04 ve WSL se spouští:

```bash
bash scripts/build-linux-0.1.5.sh
```

Skript použije linuxový runtime a nástroje z existující pracovní složky, spustí testy, vytvoří DEB/AppImage a ověří verzi DEB, obsah, oba hlasy i start AppImage při dostupném grafickém prostředí. Výsledky a logy ukládá do `outputs/linux/0.1.5`. Připravený archiv ještě není hotový instalační balíček; dokončení potvrzuje teprve `build-status.txt` s hodnotou `COMPLETE` a úspěšný `verification.log`.


Dokončeno 1. 11. 2026: verze **0.1.5** byla úspěšně sestavena na Ubuntu 26.04.1 x86_64 ve WSL. Prošlo 177 JS testů, 7 Rust testů, TypeScript a produkční frontend. DEB má Package: sipky a Version: 0.1.5, obsahuje kompletní linuxový runtime a 370 platných statických WAV. Oba hlasy skutečně vygenerovaly řeč z rozbaleného DEB. AppImage prošel 12sekundovým startem bez okamžitého pádu. Nezávislá kontrola SHA-256 z Windows souhlasí u obou výsledků. DEB: 516,39 MiB; AppImage: 555,08 MiB. Výstupy, instalační návod, kontrolní součty a logy jsou v `outputs/linux/0.1.5`. Kontrola skutečného zvukového výstupu a fyzického terče zůstává na cílovém Xubuntu.


## Sestavení 0.1.6

Přehoz používá pouze krátký tlumený zvuk jako MIMO; hlasové nahrávky BUST jsou odstraněné. Verze je zvýšená na 0.1.6 a kontrola balíčků nově odmítá zbytky těchto dvou nahrávek. Očekává 368 ostatních WAV. Zdrojový archiv připravuje `scripts/prepare-linux-release.py`, sestavení v Ubuntu 26.04 spouští `scripts/build-linux-0.1.6.sh`. Hotové balíčky a logy jsou v `outputs/linux/0.1.6`; dokončení potvrzuje stav `COMPLETE`.

## Vydání 0.1.7 — 5. 11. 2026

Dokončeno v Ubuntu 26.04.1 x86_64 ve WSL skriptem `scripts/build-linux-0.1.7.sh`. Nové balíčky obsahují podporu zpráv Board Manageru 2.1, okamžité oslavy zavření, samostatný rozhoz na střed, jeho zrušení bez ukončení hry, ruční MIMO a sjednocené spodní ovládání. Sestavu hráčů lze měnit před zápasem.

Výsledky v `outputs/linux/0.1.7`: DEB **516,22 MiB** a AppImage **554,92 MiB**, zdrojový archiv a manifest, instalační návod, seznam změn, kontrolní součty a logy. `build-status.txt` obsahuje `COMPLETE`. Prošlo 197 Node testů, 7 Rust testů, TypeScript a produkční frontend. DEB má Package: sipky, Version: 0.1.7, kompletní linuxový runtime a 368 platných WAV. Oba hlasy vytvořily řeč z rozbaleného DEB. AppImage prošel 12sekundovým startem bez okamžitého pádu, bez chybového výstupu. SHA-256 obou zkopírovaných balíčků byl nezávisle ověřen ve Windows.

Přímé WSL v sandboxu vracelo E_ACCESSDENIED, mimo sandbox fungovalo. Build nepoužil automatizaci terminálu. Instalaci, slyšitelné přehrání a fyzický terč na cílovém Xubuntu je stále potřeba potvrdit při hře; start AppImage ve WSL tuto kontrolu nenahrazuje.
