# CPU a GPU notebookových efektů před / po — 31. 12. 2026

**Skutečné systémové měření na tomto notebooku, bez nového aplikačního / instalačního / TV buildu.** Původní tři komponenty z uložené kopie se porovnávaly s aktuálními zdroji v místním Microsoft Edge. Měření neprokázalo stabilní výrazné snížení celkové zátěže obou efektů. Odstranění opakovaných React / geometrických výpočtů z předchozího ověření platí dál, ale nelze je převádět na procenta CPU / GPU.

## Naměřené hodnoty

Hodnoty jsou procenta kapacity celého CPU / využití nejvytíženějšího GPU enginu, nikoli procenta jednoho jádra. Každá buňka je průměr tří průměrů běhů; jednotlivé běhy jsou vážené skutečnou délkou vzorkovacích intervalů. Rozdíl procentních bodů není relativní procentní úspora.

| Stav | CPU notebooku před → po | GPU notebooku před → po | CPU procesů Edge před → po | GPU procesů Edge před → po |
| --- | ---: | ---: | ---: | ---: |
| Klid, stejné aktualizace rodiče | 12,24 → 13,31 % | 33,87 → 33,82 % | 0,00 → 0,00 % | 0,00 → 0,00 % |
| Radkovina | **36,78 → 26,09 %** | **65,51 → 65,38 %** | 18,08 → 16,58 % | 32,90 → 33,62 % |
| Ambrožovka | **43,82 → 42,93 %** | **77,22 → 77,87 %** | 29,16 → 30,65 % | 43,89 → 44,95 % |

Radkovina: celkové CPU bylo v průměru nižší o 10,69 procentního bodu (29,1 % relativně), **to však není prokázaná 29% úspora způsobená úpravou**. CPU samotného Edge kleslo v průměru jen o 1,49 bodu (8,3 % relativně), v posledním páru naopak vzrostlo. Rozdíly CPU Edge po minus před v párech byly **−4,90 / −0,87 / +1,28 bodu**. Ostatní systémová práce výrazně kolísala; nelze jí připsat stejný efekt jako odstranění React volání.

Ambrožovka: celkové CPU téměř stejné, CPU Edge v tomto měření v průměru vyšší o 1,49 bodu (5,1 % relativně). Párové rozdíly **−2,72 / +4,18 / +3,00 bodu** mění směr. **Měřitelný stabilní pokles CPU se nepotvrdil.** Není to důkaz trvalé regrese, tři krátké opakované série mají výrazný rozptyl.

**GPU úspora se nepotvrdila ani u jednoho efektu.** Celkový rozdíl −0,13 / +0,64 bodu a mírně vyšší podíl GPU Edge neopravňují tvrdit snížení GPU zátěže. Zůstaly plné animace, filtry / záře / masky / částice; předchozí úpravy zasahovaly hlavně přípravu a opakovanou práci JavaScriptu.

### Všechny jednotlivé běhy

Pořadí v druhé sérii bylo obrácené. Následující tabulka je pro čtení seskupená podle efektu a varianty, nikoli pořadí spuštění.

| Efekt / varianta | CPU notebooku: série 1 / 2 / 3 | GPU notebooku: série 1 / 2 / 3 | CPU Edge: série 1 / 2 / 3 |
| --- | ---: | ---: | ---: |
| Klid před | 12,66 / 12,53 / 11,52 | 33,87 / 33,91 / 33,82 | 0 / 0 / 0 |
| Klid po | 11,73 / 10,62 / 17,59 | 33,74 / 33,76 / 33,97 | 0 / 0 / 0 |
| Radkovina před | 36,68 / 45,24 / 28,41 | 65,20 / 66,41 / 64,91 | 18,08 / 17,87 / 18,29 |
| Radkovina po | 23,13 / 27,46 / 27,67 | 65,15 / 65,44 / 65,55 | 13,18 / 17,00 / 19,57 |
| Ambrožovka před | 47,45 / 39,89 / 44,13 | 79,60 / 76,02 / 76,05 | 31,94 / 27,43 / 28,10 |
| Ambrožovka po | 37,47 / 52,41 / 38,92 | 79,67 / 77,39 / 76,55 | 29,22 / 31,62 / 31,10 |

Všechny hodnoty v této tabulce jsou %. Přesná data, p95 jednotlivých vzorků, minima / maxima a párové rozdíly jsou v `summary.json`.

## Podmínky a sběr

- **Intel Core i5-8350U, 4 jádra / 8 logických procesorů; Intel UHD Graphics 620**, ovladač 31.0.101.2134. Microsoft Edge **159.0.4402.78**, WebGL renderer skutečně **ANGLE / Intel UHD 620 / Direct3D11**. Na baterii, **67 → 63 %**, bez změny napájení / hlasitosti / systémových nastavení. Průměrná frekvence CPU mezi běhy přibližně 1,52–1,60 GHz, bez pevného uzamčení frekvence.
- Samostatné vlastní okno místního Edge v popředí, režim celé obrazovky. Stejná **1280 × 720 CSS px** plocha, DPR **1,25**; tedy 1600 × 900 fyzických pixelů obsahu. Aktivní jediný iframe; druhá verze bez efektu a bez intervalových aktualizací. Stejné pozadí, **10 aktualizací rodiče/s**. Není to celá herní obrazovka s osmi hráči / terčem / Shooterem.
- Skutečný `EffectOverlay`, efektový stav / trigger / délky a všechny původní CSS animace. Radkovina 5 s, Ambrožovka 3,2 s, opakování s novým klíčem. **Bez přehrávání zvuku**, aby test oddělil zatížení vykreslováním; systémová hlasitost se neměnila. Nejde o změnu produkčních pravidel ani vypnutí zvuku v aplikaci.
- Původní komponenty z `outputs/qa/notebook-effects-20261231/before/`, aktuální přímo ze `src/components/`. Shodné ostatní zdroje / CSS / PNG. **Žádné čítače komponent / instrumentační transformace** z předchozí QA pomůcky. Hashy tří komponent v `source-hashes.json` ověřené po doběhnutí.
- Nejdřív rozehřátí obou variant / obou efektů, následně před každým úsekem příprava: Radkovina 10 s, Ambrožovka 6,4 s, klid 3 s. Každý měřený úsek Radkoviny / klidu **20 s**, Ambrožovky **19,2 s**. **Tři série, v každé klid + dva efekty před / po; pořadí před–po / po–před / před–po**, celkem 18 úseků, plánovaných 355,2 s měření.
- PowerShell `Get-Counter` přibližně **1 Hz**: `Informace o procesoru(_Total)\% času procesoru`, frekvence CPU a `GPU Engine(*)\Utilization Percentage`. Reálný průměr intervalů **1,063 s**, maximum použitých 1,132 s. Sběr uložený bez zaokrouhlení v JSONL. **581 vzorků celkem, 315 úplně uvnitř měřených úseků**, 17–18 na úsek; **0 neplatných counter statusů**. Přechodové intervaly / warmup nejsou ve výsledném průměru. Vzorky nebyly vybírané podle toho, zda ukazují zlepšení.
- CPU Edge: součet přírůstků `TotalProcessorTime` všech živých `msedge` PID, dělený skutečným časem a osmi logickými procesory. GPU: součet PID ve stejném adapteru / fyzickém enginu, potom **maximum přes enginy**, zvlášť celkový a pro PID Edge. **Nesčítají se procenta různých GPU enginů.** Nulový podíl Edge v klidu je výstup této metody / rozlišení časování, nikoli tvrzení, že browser nepotřebuje žádnou energii.

Microsoft používá pro celkové procento GPU nejvytíženější engine, protože prostý průměr nebo součet rozdílných enginů není vhodné celkové využití. [Microsoft: GPUs in the Task Manager](https://devblogs.microsoft.com/directx/gpus-in-the-task-manager/). Zvolená přibližně sekundová perioda odpovídá účelu těchto systémových čítačů; není to profiler jednotlivých snímků / audio callbacků. [Microsoft: About Performance Counters](https://learn.microsoft.com/en-us/windows/win32/perfctrs/about-performance-counters).

## Omezení a doklady

Absolutní hodnoty zahrnují běžící systém, DWM, prostředí vzdáleného ovládání / zachycení obrazu a sběrač. **Už v klidu GPU kolem 34 %**, CPU kolem 11–18 %; nevydávat celé celkové procento za cenu efektu. Ostatní procesy nebyly vypnuté. Jedna kontrola obrazu Radkoviny proběhla i v prvním měřeném úseku; data nejsou vydávaná za laboratorně tiché měření. Dev React / Vite, běžné řízení frekvencí na baterii a synchronizace sekundových vzorků s krátkými CSS cykly přidávají rozptyl. Průměry tří běhů samy nedokládají statisticky přesné procento způsobené úpravou.

První viewport metadata browser reportu pocházejí z načtení stránky před F11 / ze skrytých iframe (0 × 0), **nejsou rozlišením měřeného obsahu**. Celá viditelná plocha byla prohlédnutá při běhu Radkoviny a po sběru zvlášť změřená totožným stylem: `geometry-check.json` **4/4 viditelné plochy 1280 × 720**, žádné oříznutí hostitelem 1536 × 864. Plná Radkovina **3 čísla / 24 bublinek / 40 kapek / 80 běžících animací**, Ambrožovka **56 konfet / 3 prstence / 68 animací**, před / po stejné. V obou skutečných měřicích framech **0 JS chyb, žádné přepnutí karty do hidden**; žádný ukazatel FPS / DevTools během měření.

Doklady **`outputs/qa/notebook-effects-load-20261231/`**: `hardware.json`, `battery-end.json`, `source-hashes.json`, `samples.jsonl`, `browser-results.json`, `summary.json`, `geometry-check.json`, `verification.json`; opakovatelná QA pomůcka `server.mjs`, `index.html`, `frame.html`, `probe.tsx`, `sample.ps1`, `analyze.mjs`, `verify.mjs`, `validate.html`. Příprava SVG / PNG před prvním efektem byla ověřená už dříve, zde se měřila opakovaná zahřátá zátěž; nikoli celková cena startu nebo RAM GPU.

**7/7 závěrečných kontrol** dat / počtu běhů / čítačů / geometrie / částic / hashů, `git diff --check` prošel. Sběrač a oba místní Vite servery zastavené, vlastní testovací okno Edge zavřené po obnovení běžného režimu okna. Aplikační testy / typová kontrola se neopakovaly, produkční soubory se v tomto úkolu neměnily.

Tento výsledek **není benchmark vydané nativní aplikace .38, nového WebView balíčku ani fyzické TV**, a nedokládá odstranění audio underrunů. Největší zbývající náklad plných efektů je nutné dál lokalizovat profilem vykreslování, pokud má následovat další optimalizace při přesném zachování vzhledu; v tomto úkolu se aplikace znovu neměnila.

Bez buildu / změny verze / nasazení / commitu / push. Zdroje nadále **.40 + nevydané změny**, vydané Windows **.38 / TV .39 / Linux .40**. Následující nový build nejméně **.41**, pouze na pokyn uživatele.
