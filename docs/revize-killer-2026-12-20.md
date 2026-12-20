# Revize Killeru — 20. 12. 2026

## Výsledek

V prověřených scénářích nebyla nalezena chyba vyhodnocování schválených pravidel. Klasický a Double odpovídají popsanému základu Karella Premium Silver G17. Úplnou shodu s firmwarem fyzické Karelly nelze z návodu potvrdit: část podrobností návod neurčuje. Herní implementace ani výchozí nastavení se při revizi neměnily.

## Porovnání s Karella Premium Silver

Zdroje: [návod WINSPORT, vydání září 2023, G17 na str. 12](https://r2.kickerkult.de/media/48/5e/bc/1699037152/Premium-Silver-Anleitung-17-10-2023.pdf#page=12) a [starší anglický návod, G17 na str. 12–13, včetně Doubles 3/5/7](https://www.automaten-richter.de/image/data/10-Geraete-Ersatzteile/Geraete-und-Vitrinen/Bedienungsanleitung-Dartautomat-Premium-Silver-ENGLISH.pdf#page=12). Číslování stránek různých vydání se liší.

| Oblast | Návod Karella | Naše aplikace / závěr |
| --- | --- | --- |
| Počet hráčů | Nejméně dva. | 2–8, odpovídá základu; maximum je omezení aplikace. |
| Přidělení čísla | Hodem, každý jiné. | Volba Hodem odpovídá. Náhodně je rozšíření a současná výchozí volba. |
| Aktivace | Vlastní double. | Klasický a Double odpovídají; Snadný je vlastní varianta. |
| Trvání aktivace | Do konce hry. | Do konce legu, zranění aktivaci neruší. |
| Běžný útok | Soupeřovo číslo. | Klasický přijímá single, double i triple. |
| Přísnější varianta | Útoky pouze doublem; starší návod uvádí 3/5/7 životů. | Double odpovídá. |
| Vítěz | Poslední hráč se životy. | Odpovídá; rozhoduje vítězná šipka. |

Pro nejbližší nastavení G17 použít **Klasický + Hodem**, pro přísnější útoky **Double + Hodem**. Náhodná čísla, Snadný a zápasy na více legů jsou rozšíření.

Návod výslovně neřeší počet odebraných životů na double/triple, účinek vlastního zásahu po aktivaci ani přesný postup při neplatném výběru čísla. Platí dosavadní schválené doplnění: jeden útok ubere jeden život, vlastní zásah nic nemění, životy se nedoplňují a neplatný výběr opakuje stejný hráč po vytažení šipky. Tyto podrobnosti nejsou ověřením firmware Karelly.

## Porovnání s dalšími aplikacemi

Pravidla označená Killer nejsou mezi aplikacemi jednotná. Rozdíl proti jiné aplikaci sám o sobě neprokazuje chybu.

- **Autodarts:** podle [aktuální oficiální dokumentace](https://docs.autodarts.com/game-modes/party/killer/) začíná hráč bez životů a získává je vlastním číslem; single/double/triple přidává 1/2/3. Po dosažení nastavené hodnoty získá stav Killera, při ztrátě života jej ztratí. Útoky odebírají 1/2/3 životy a vyřazení nastane až dalším zásahem hráče, který už je na nule. Vlastní zásah aktivního Killera životy ubírá, ale sám jej nevyřadí. Nabízí Random/Throw, Blind Killer, omezení segmentů, Straight Off, ochranu prvního kola a limit kol. Výběr hodem umožňuje až tři pokusy v tahu. Jde o jinou variantu než naše Karella; její přenesení by změnilo základ hry. Použitá oficiální doména docs.autodarts.com; starší kopie na pages.dev popisuje některé volby jinak.
- **DartCounter:** [oficiální představení Killeru](https://dartcounter.net/press/killer) potvrzuje vlastní unikátní segment, nejprve aktivaci, potom útoky a výhru posledního přeživšího; uvádí až 12 hráčů a podporu Omni. Tento veřejný popis neurčuje násobky, účinek vlastního zásahu ani přesný práh aktivace. Nelze z něj poctivě potvrdit úplnou shodu pravidel.
- **Dartly:** [zveřejněná pravidla](https://www.dartly.fun/pages/games/killer.html) používají získání čísla doublem, útoky pouze na double a obnovu života zásahem vlastního doublu do počátečního maxima. Naše aplikace životy neobnovuje. Je to další odlišná varianta.
- **HomeDarts for Autodarts:** [návod Killeru](https://dennis-otto.github.io/homedarts-for-autodarts/games.html#killer) popisuje jednošipkový výběr, trvalou aktivaci vlastním doublem a útoky doublem za jeden život. Vlastní double po aktivaci však ubírá život. Náš Double je v tomto bodě odlišný. Jde o samostatný projekt, nikoli oficiální pravidla Autodarts.

## Kontrola projektu

Pročtené jádro `killer.ts`, integrace `killerStore.ts`, prezentace, příprava a herní stránka, karty, statistiky, styly a validace TV snímku. Cílené testy zahrnují všechny kombinace variant a životů, obě přidělení, násobky, aktivaci a útok ve stejném tahu, přeskakování vyřazených, opravy vítězství, Zpět, legy, boty a simulovaný fyzický vstup.

Doplněné dva regresní testy v `tests/killer.test.ts`:

1. Zranění na jeden život neruší již získanou aktivaci; hráč může útočit bez nové aktivace a vlastní double/triple nevrací ztracené životy. Ověřeno pro všechny tři varianty.
2. Výběr čísel ve druhém legu tří hráčů proběhne v otočeném pořadí 2 → 3 → 1 a vlastní výběrový double nikoho neaktivuje. Nový leg obnoví životy a zachová legové skóre.

**31/31 cílených testů**, `pnpm check` úspěšně. Výsledek celé integrační sady a diff kontroly je v aktuálním `PREDANI.md`. Logy `.test-tmp/killer-review-targeted.log` a `.test-tmp/killer-review-full.log`.

Nativní aplikace **outputs/windows/0.1.24/sipky.exe**, origin `http://tauri.localhost/`, ovládaná dovedností computer-use: příprava Klasický / 3 životy / Náhodně / 1 leg, tři již vybraní hráči. D11 aktivovalo hráče s číslem 11, následující S10 ubralo jeden život neaktivovanému soupeři. Oprava první šipky na S11 zrušila aktivaci a vrátila soupeře z 2/3 na 3/3; druhá šipka zůstala S10. Zkušební partie byla ukončena, aplikace vrácena do stejné přípravy se stejnou sestavou a pravidly. Autodarts ukazovalo Obnovování spojení; fyzické hody, skutečný zvuk, TV ani Karella se nezkoušely.

## Nálezy a doporučení

- **Opravená dokumentace:** `docs/killer.md` uváděl, že Windows Killer neobsahuje a TV receiver není nasazený, popisoval oranžovou aktivní kartu a staré počty testů. Srovnáno s aktuálním předáním (Windows 0.1.24, Linux 0.1.21, TV 0.1.26), fialovou paletou a novými kontrolami.
- **Rozdíl od přísné reprodukce Karelly:** výchozí Náhodně přeskočí výběrové hody; odpovídající volba Hodem už existuje. Dosavadní výchozí nastavení se nemění.
- **Neověřené detaily fyzické Karelly:** před tvrzením o úplné shodě vyzkoušet na přístroji útoky S/D/T, vlastní číslo po aktivaci a chybný výběrový hod. Schválená pravidla se nenahrazují odhadem.
- **Nález vzhledu, následně opravený:** při revizi se desktopové panely Killeru natahovaly podle dostupné výšky (`grid-auto-rows:minmax(210px,1fr)`). Na navazující pokyn uživatele ještě 20. 12. 2026 převedené na společné `gamePanelLayout` a dlaždice X01, výška 270–360 px / šířka nejvýše 480 px. Oprava je zatím ve zdrojích; výsledky samostatné kontroly a stav balíčků jsou v `PREDANI.md`.

Samotná revize přidala testy a dokumentaci; navazující sjednocení panelů a odznaku legů změnilo prezentační komponentu a CSS. Herní pravidla zůstávají beze změny. Na další výslovné pokyny uživatele vytvořené a nativně spuštěné Windows **0.1.27** a následně nasazený sjednocený **TV receiver 0.1.29**. Nový pokyn na TV přímo vysvětluje double jako úzký vnější prstenec; Windows 0.1.27 zatím používá zkratku D15. TV změna prošla 136 produkčními prezentačními kontrolami a celou sadou 472 testů; podrobnosti v `PREDANI.md`. Linux zůstává 0.1.21.
