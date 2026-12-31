# Lokální Board Manager: zdroj dat pro v0.1

Od 4. října 2026 je zdrojem v0.1 **pouze lokální Board Manager**. Cloud Autodarts (OAuth, `play.ws.autodarts.com`) se nepoužívá; dřívější výzkum je archivovaný v [autodarts-protocol.md](autodarts-protocol.md).

## Ověřeno na skutečném zařízení (4. 10. 2026)

Board Manager **2.0.2** (headless), Windows, port 3180.

| Požadavek | Výsledek |
|---|---|
| `GET /api/version` | `200 text/plain`, `2.0.2` |
| `GET /api/state` | `200 application/json`, `{"connected":true,"event":"Starting","numThrows":0,"running":true,"status":"Starting"}` |
| CORS | `Access-Control-Allow-Origin: *` |
| `ws://127.0.0.1:3180/api/events` | Připojení bez přihlášení a bez úvodní zprávy. Bez kamer a bez změny stavu nepřišla za 10 s žádná zpráva. |
| `discover.autodarts.com` | Vrací terče ve stejné veřejné síti včetně lokální IP a verze. |

Pozor: `/api/state` z tohoto zařízení neobsahuje klíč `throws`, pokud nejsou šipky.

## Spojení s terčem

- Aplikace poslouchá `ws://<host>:<port>/api/events`. Po připojení volá `GET /api/version` a `GET /api/state`. Počáteční stav se ignoruje, pokud mezitím přišla novější živá zpráva. Slouží k obnovení již zapíchnutých šipek. Verze se zobrazí, pokud vypadá jako číslo verze.
- Nikdy nevolá `/api/config` ani `/api/system`: vracejí API klíč terče a TLS klíč.
- Úvodní řádek Autodarts nabízí Stop nebo Start podle stavu detekce, samostatný Reset a Kalibrovat. Reset je v X01 a Cricketu dostupný také ikonou uvnitř spodního panelu herního ovládání. Po stisku tlačítka odešlou Šipky místní HTTP požadavek. Po přijetí příkazu si znovu načtou stav detekce. Rozehraná hra dál zpracovává živé zprávy.

## Formát zpráv a záznamy skutečného terče

Zdroj: [HACSAutodarts](https://github.com/Dennis-Otto/HACSAutodarts), hlavně `custom_components/autodarts/local_api.py`, `tests/e2e/board_mock.py` a `tests/e2e/scenario.py`. Oficiální dokumentace lokálního API ani oficiální simulátor neexistují.

Obálka je textový JSON `{"type": <druh>, "data": {...}}`. Známé druhy jsou `state`, `motion_state`, `cam_state`, `stats` a `cam_stats`. Board Manager 2 podle autora integrace posílá kamerové zprávy zřídka nebo vůbec. Klient neposílá žádnou zprávu ani odběr.

`state` posílá vždy celý stav, ne rozdíl:

```json
{"type":"state","data":{"connected":true,"running":true,"status":"Throw","event":"Throw detected","numThrows":1,
 "throws":[{"segment":{"name":"T20","number":20,"multiplier":3,"bed":"Triple"},"coords":{"x":0.0123,"y":0.5981}}]}}
```

Průběh jednoho kola podle komunitního scénáře:

1. `event: "Throw detected"`, postupně 1–3 šipky v `throws`.
2. Případně `event: "Dart corrected"`.
3. `status: "Takeout in progress"`, `event: "Takeout started"`.
4. `status: "Throw"`, `event: "Takeout finished"`, `throws: []`.

Souřadnice jsou normalizované k vnějšímu okraji double (170 mm), x doprava a y k sektoru 20. Netrefa je `{"name":"M","number":0,"multiplier":0}`, vnější bull `{"name":"25","number":25,"multiplier":1}`.

Záznamy z 11. 10. 2026 potvrzují obálku `state`, celé pole `throws`, zásahy, 25, Bull i netrefy `M<number>` s násobitelem 0. Odražené šipky mají `bouncer: true`, `Miss`, číslo a násobitel 0 a souřadnice 0,0. Tyto souřadnice proto nesmějí vyhrát rozhoz.

Potvrzený průběh je `Throw detected` (1–3), třetí hod se stavem `Takeout`, `Takeout started` / `Takeout in progress`, následně `Takeout finished` s `numThrows: 0` **bez pole throws**. Často následuje ještě `Manual reset` s nulou; nesmí vytvořit druhé kolo. V záznamu jsou i návštěvy s jednou / dvěma šipkami a prázdná vytažení. Hra průběžně přebírá snapshoty, ale hráče přepne až na prázdném terči. Rozbor a regresní ověření viz [herní režim](herni-rezim.md).

`Dart corrected` se v těchto záznamech nevyskytl; jeho zpracování je ověřené syntetickými regresními případy. Kamerové kanály a metadata původních her tyto soubory neobsahují. Inspektor nadále ukládá zprávy beze změny; interpretace probíhá samostatně ve hře.


## Kompatibilita s Board Managerem 2.1.0 (ověřeno 2. 11. 2026)

Produkční záznam `2026-10-27_18-07-12.jsonl` uvádí na řádku 5 verzi **2.0.2**.
V `2026-11-01_17-25-38.jsonl` je na řádku 5 stále 2.0.2, ale po obnovení spojení na řádku 9 již **2.1.0** (`2026-11-01T16:34:12.748Z`, tedy 17:34:12 SEČ).
První následující WebSocket zpráva na řádku 10 už má nový formát. Pozdější nedělní relace také uvádějí 2.1.0.
Záznam potvrzuje změnu běžící verze; neříká, jakým způsobem byla aktualizace spuštěna.

| Údaj | 2.0.2 | 2.1.0 |
|---|---|---|
| Zásah | `throws[i].segment.number / multiplier / name` | `throws[i].segmentNumber / multiplier / segmentName` |
| Souřadnice | `throws[i].coords.x / y` | `throws[i].coordsX / coordsY` |
| Počet šipek | `numThrows` | délka pole `throws`, `numThrows` chybí |
| Začátek vytažení | `Takeout started`, `Takeout in progress` | `takeoutStarted`, `takeoutInProgress` |
| Konec vytažení | `Takeout finished` | `takeoutFinished` |

Původní parser vyžadoval vnořené `segment`, proto odmítal všechny nedělní ploché zásahy. Inspektor ukládá celé zprávy před interpretací a dál fungoval; ve hře se žádné nové hody nezapsaly. To také vysvětluje, proč návrat ke starší aplikaci se stejným parserem problém neodstranil. Bez záznamu z úspěšné windowsové relace nelze určit tehdejší verzi Board Manageru ve Windows.

Oprava čte obě struktury zásahu i souřadnic a rozpoznává názvy událostí s mezerami i camelCase. Počáteční `GET /api/state` přijme také pole `throws` bez `numThrows`. Původní obsah zpráv v Dev a na disku zůstává beze změny. Pokud je počet přítomen, musí souhlasit s polem šipek; neplatný nebo chybějící obsah se nepovažuje za vyprázdnění terče.

Hráč se stále střídá pouze na skutečně prázdném terči. Samotný název `takeoutFinished` nestačí: v reálných zprávách 2.1.0 se objevuje i se zapíchnutou první šipkou dalšího kola. Průběžné ubývání šipek při `takeoutInProgress` nesmaže skóre. Bouncer se nikdy nepoužije jako zásah středu se souřadnicemi 0,0.

Regresní fixture `tests/fixtures/board-manager-2.1-sessions.json` obsahuje 522 původních stavů terče z devíti nedělních relací (včetně jednoho počátečního snapshotu), bez osobních údajů hráčů. Před opravou vytvořil parser při přehrání těchto relací nula kol. Očekávání byla před změnou parseru odvozena původním enginem nad explicitním převodem nových zpráv do starého formátu. Po opravě se shodují počty všech 90 potvrzených kol, jejich bodové výsledky, zbytky i rozehrané šipky. Další testy ověřují skutečný vstup do X01 i Cricketu, neúplné vytažení a počáteční snapshot. Původní regresní replay z 11. října zůstává zachovaný; v úterním produkčním záznamu nový parser přečte všech 3 149 uložených výskytů šipek bez odmítnutí.

## Stav a ovládání detekce

Šipky zobrazují `status` z `GET /api/state` a z živých zpráv `type: "state"`. Přednost má novější živý stav. V podrobnostech je původní text, v přehledu a ve spodním ovládání X01 i Cricketu český popis a barevná tečka. Podle dokumentace Autodarts znamená zelená `Throw` nebo čekání na vytažení `Takeout`, žlutá `Takeout in progress`, oranžová `Stopped` a fialová `Calibrating`. Neznámý text zobrazíme v neutrální barvě. `takeoutFinished` je událost, po vytažení se stav běžně vrátí na `Throw`. [Autodarts Desktop – What the board is doing](https://docs.autodarts.com/getting-started/detection/autodarts-desktop/#what-the-board-is-doing)

HomeDarts uvádí také `starting`, `stopping`, `offline` a `error`. V našich záznamech z 2.1.0 se vyskytují `Starting`, `throw`, `takeout`, `takeoutInProgress` a `calibrating`. [Přehled stavů HomeDarts](https://dennis-otto.github.io/homedarts-for-autodarts/entities.html#live-visit)

Lokální příkazy používá komunitní klient darts-caller a ovládání na Board Manageru 2 popisuje také integrace HomeDarts. [Zdrojový kód darts-caller](https://github.com/lbormann/darts-caller/blob/master/darts-caller.py#L911-L932) · [Ovládání HomeDarts](https://dennis-otto.github.io/homedarts-for-autodarts/entities.html#controls)

| Akce | Požadavek | Účinek |
|---|---|---|
| Start | `PUT /api/detection/start` | Zapne detekci hodů. |
| Stop | `PUT /api/detection/stop` | Vypne detekci hodů. |
| Reset | `POST /api/reset` | Vyčistí zjištěné šipky a vrátí detekci do stavu připraveného k hodu. |
| Kalibrovat | `POST /api/config/calibration/auto` | Spustí automatickou kalibraci všech kamer terče. |

Kalibraci používá také [autodarts-caller](https://github.com/kevinbevers/autodarts-caller/blob/master/autodarts-caller.py) (`calibrate_board`); význam ovladače popisuje [oficiální dokumentace Autodarts Desktop](https://docs.autodarts.com/getting-started/detection/autodarts-desktop/#the-home-page). Šipky mají Kalibrovat přímo vedle Resetu. Všechny příkazy jsou nedostupné bez spojení, mimo nativní aplikaci a během odesílání jiného příkazu. Kalibrovat je navíc neaktivní, dokud terč hlásí `Calibrating` / `calibrating`; stejnou ochranu má společná vrstva spojení. Přijetí HTTP příkazu není potvrzením dokončené kalibrace, její průběh ukazuje živý stav **Probíhá kalibrace**. Chyba se zobrazí stejně jako u Resetu a dovoluje opakování. Tento příkaz nečte konfiguraci ani klíče a nevyžaduje cloud. Skutečný účinek kalibrace z nového tlačítka na fyzickém terči zatím není ověřený.

HomeDarts popisuje reset zaseknutého vytažení na 2.0.2 a restart detekce přes Stop a Start na 2.1. Při zkoušce resetu na cílovém terči mimo zápas sledujte HTTP odpověď, následný `status`, prázdný seznam zásahů a rozpoznání další šipky. V rozehraných Šipkách může prázdný stav z resetu potvrdit dosavadní kolo. Ověření ovládání ze Šipek na fyzickém terči zbývá provést. [Popsaná ověření HomeDarts](https://dennis-otto.github.io/homedarts-for-autodarts/entities.html#a-takeout-the-board-never-finishes)

## Volitelný reset a kalibrace před každou hrou a legem

**Nevydané zdroje, 22. 12. 2026:** doplněná celá sekvence **Reset → Kalibrovat → uvolnit hru**. Starší vydaná Windows .32 nadále obsahuje pouze původní volitelnou kalibraci; bez nového sestavení se v ní tato úprava neprojeví. Místní vyčištění vstupů nové hry není hardwarový reset a nyní jej nenahrazuje: posílá se skutečný `reset` (`POST /api/reset`) a potom `calibrate` (`POST /api/config/calibration/auto`). Servisní reset zaseknutého vyjímání zůstává jiná volba a během celé přípravy je potlačený.

V **Nastavení → Připojení / Autodarts** je přepínač **Resetovat a kalibrovat před každou hrou a legem**. Od místní Windows .38 je také v **Domů → Autodarts → Podrobnosti**; obě místa používají jednu komponentu a stejnou uloženou hodnotu. Výchozí stav je vypnuto, volba se pamatuje po restartu. Zachovaný klíč `sipky.legAutoCalibrationEnabled` zajišťuje kompatibilitu uložených voleb / profilových záloh; dřívější zapnutá volba nyní znamená oba kroky. Funguje v nativní aplikaci při zapnutém Autodarts. Při vypnutém Autodarts ani ve webovém náhledu přípravu nevynucuje. Uživatelská volba se při vývoji neměnila.

Po zapnutí čeká nový zápas a odveta ve všech čtyřech režimech na oba kroky. **X01, Cricket a Killer** celou přípravu spustí také při automatickém přechodu do dalšího legu, včetně hry dokola. Shooter má jeden leg, připravuje tedy terč při novém zápase / odvetě. Běžné střídání hráčů, nové kolo, Killerův výběr čísel, oprava či Zpět přípravu nespouštějí. Po rozhozu s přehledem výsledků čeká X01 až na potvrzení výsledku a pokračování do dalšího legu. Po vítězství v celém zápase se příprava nespouští.

Společná brána `src/game/legCalibration.ts` nejprve vyžaduje **prázdný terč se stavem Throw**, bez vyjímání a s platným snapshotem. Dokud jsou šipky v terči nebo běží jiný příkaz, reset neodesílá. Po úspěchu resetu vyžaduje **nový platný prázdný Throw po jeho zahájení** a volný příkazový kanál; starý údaj o prázdném terči neposune přípravu ke kalibraci. Nový stav může přijít i před HTTP odpovědí resetu, ale další krok čeká na obě potvrzení. Potom odešle kalibraci. **Její HTTP přijetí není dokončení**: brána musí vidět `Calibrating` / `calibrating` a následný platný prázdný `Throw`. Kalibrace pozorovaná před tímto druhým příkazem se nepočítá. Pokud už kalibrace při startu běží, vyčká její dokončení a až pak provede vlastní reset a kalibraci. Neúplný snapshot, zastavená detekce či neplatné šipky připravenost nepotvrzují. Stav se čte ze živých zpráv a z platného obnovení GET po příkazu; opožděný GET dál nesmí přepsat novější živý stav. Pokud velmi rychlá kalibrace nepošle rozpoznatelný přechod, aplikace dokončení neodhaduje a nabídne pokračování po vypršení limitu.

Dialog zobrazuje reset, čekání na nový stav a kalibraci zvlášť. **Hody z terče, ruční zadání, boti, úvodní hláška a časomíra Shooteru** do uvolnění čekají; fyzický stav se dál sleduje, staré šipky se nepřebírají. Po chybě příkazu, odpojení nebo **30 sekundách celkového čekání** zůstane volba **Zkusit znovu** / **Pokračovat bez přípravy**, bez automatického opakování. Opakování začne znovu resetem; po odmítnutém resetu nevyžaduje zbytečnou novou událost k opakování příkazu, ale jeho dokončení opět vyžaduje čerstvý stav. Přeskočení nezastaví již odeslaný reset nebo kalibraci. Zrušený / přeskočený / opožděný reset ale **nesmí dodatečně spustit kalibraci**. Ukončení / nahrazení hry ruší čekající přípravu a opožděné odpovědi nesmějí obnovit starou hru. Vypnutí volby nebo Autodarts uvolní čekání.

Nově ověřeno **33/33 cílených, 576/576 všech Node testů, pnpm check**, **110/110 UI kontrol** skutečných komponent ConnectionPanel / LegCalibrationDialog v pěti iframe viewportech (1440×900, 1024×768, 800×640, 586×808, 360×800). Přímé pořadí reset / kalibrace přes společnou vrstvu spojení, starty / odvety všech her, nové legy, chybějící stav, chyby / timeouty, opakování / zrušení / odpojení a staré odpovědi. Náhrada Tauri / terče; **žádný skutečný reset ani kalibrace nebyly provedené**. Důkazy `outputs/qa/board-preparation-20261222/`, udržovaný UI průchod `tests/board-preparation/`. Bez nového instalačního / distribučního buildu nebo nasazení.

Historické ověření z 5. 12. se týkalo původní samostatné kalibrace bez resetu: dialog v IAB, přepínač také v nativním Windows okně a následně Linux .21. Společná příprava z 22. 12. je zahrnutá v místní Windows .37 a její volba byla vidět při skutečném nativním spuštění. Následné doplnění stejné volby do Podrobností Autodarts na Domů už obsahuje místní Windows .38; **12 scénářů / 468 UI kontrol** na šesti velikostech ověřilo oba směry synchronizace s Nastavením a obnovení uložených hodnot (`outputs/qa/autodarts-panel-20261222/`). **Skutečné trvání a průběh obou kroků na fyzickém terči zbývá ověřit.**

## Volitelný automatický reset při zaseknutém vyjímání

V **Nastavení → Připojení / Autodarts** je přepínač **Automatický reset při zaseknutém vyjímání šipek**. Od místní Windows .38 je dostupný také v **Domů → Autodarts → Podrobnosti**, sdílený s Nastavením; starší Windows .37 druhé umístění ještě nemá. Výchozí stav je vypnuto, volba se pamatuje i po restartu aplikace (`sipky.takeoutAutoResetEnabled`). Nejde o restart procesu Board Manageru.

Při zapnuté funkci se po 5 sekundách souvislého stavu **Vyjímání šipek** (`Takeout in progress` / `takeoutInProgress`) odešle stejný `POST /api/reset` jako při ručním resetu. Stav **Vyjměte šipky** (`Takeout`), ve kterém se pouze čeká na příchod hráče k terči, odpočet nespouští. Pojistka funguje v celé aplikaci včetně hry a načítá i stav z počátečního GET. Opakované zprávy stejného stavu čas neprodlužují.

Pro jedno souvislé vyjímání se odešlou nejvýše **tři automatické resety**. Pokud vyjímání trvá i po dokončení příkazu a načtení stavu, začne další 5sekundový odpočet. Opakování tedy závisí na stavu terče, ne pouze na úspěchu HTTP odpovědi; při chybě se rovněž pokračuje do limitu tří pokusů. Příkazy se nepřekrývají. Po třetím pokusu se další reset pro stejné zaseknutí neposílá.

Další vyjímání po změně stavu může spustit nové tři pokusy. Vypnutí pojistky či Autodarts, změna stavu, odpojení i připojení k jiné adrese ruší původní odpočet. Ruční Start / Stop / Reset má přednost a potlačí zbývající automatické pokusy pro probíhající vyjímání. Každý automatický pokus se zapisuje jako `meta: "board-auto-reset"` s důvodem `takeout-timeout`, limitem 5000 ms a pořadím `attempt` / maximem `maxAttempts: 3`.

Jde o reset terče, nikoli restart služby Board Manageru ani posloupnost Stop / Start. Samotné odeslání příkazu nepřepíná hráče a nemaže skóre; prázdná zpráva z terče se nadále zpracuje běžnou herní cestou a může potvrdit odehrané kolo. Účinek na zaseknutí konkrétního fyzického terče je nutné ověřit při hře; automatické testy používají simulované spojení a příkazy Tauri.
