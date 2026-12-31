# Šipky na televizi přes Chromecast

**Aktuálně nasazeno 31. 12. 2026: TV 0.1.41.** Nové úpravy zvuku, vykreslování a čísel Cricketu; [vydání a kontroly](releases/0.1.41.md). Pages workflow úspěšné, všech 389 veřejných souborů shodných SHA256 s ověřeným balíčkem. Windows .38 / Linux .40 beze změny. Po aktualizaci TV odpojte a znovu připojte. Starší údaje níže jsou historie předchozích nasazení.

**Aktuální nasazení 22. 12. 2026: TV přijímač 0.1.39, místní Windows 0.1.38, vydaný Linux 0.1.40.** [Poznámky TV 0.1.39](releases/0.1.39.md), [veřejný receiver](https://nerusilj.github.io/sipky/receiver.html). Obsahuje X01, všech 12 variant Cricketu, Shooter včetně světelné rulety / prstence / odezvy hodu / rozstřelu a Killer. Nasazení prošlo kontrolou SHA256 veřejného HTML / JS / CSS / BUILD.json. Po aktualizaci odpojte a znovu připojte TV. Chrčení a trhání na fyzickém Chromecastu 3 řeší cílené úpravy níže; výsledek musí ověřit uživatel na zařízení. Níže uvedené starší poznámky „bez nasazení“ popisují stav v době příslušné zdrojové úpravy a jsou tímto vydáním překonané.

## Jednotné Web Audio pro krátké hlášky a efekty — pouze zdroje, 30. 12. 2026

Na výslovný pokyn uživatele **jedno řešení bez přepínání přehrávačů**, vycházející z [rešerše Googlu a vývojářské praxe](tv-audio-best-practices.md). Všechny krátké hlášky / jména / efekty používají jeden společný AudioContext. Nevydaný pokus s HTMLAudioElement byl nahrazen; jeho místní doklady `tv-media-audio-20261230/` zůstávají historické. Google uvádí Web Audio pro více souběžných zvukových stop, MDN buffery pro krátké vzorky; nejde o záruku opravy konkrétního fyzického problému.

Uživatel znovu potvrdil trhání v obou režimech. Dosavadní `latencyHint: 'playback'` proto nestačí považovat za vyřešení problému. Přesná fyzická příčina stále není prokázaná.

Původní celý WAV se načte a dekóduje před spuštěním, pak se opakovaně používá AudioBuffer s novým lehkým source node pro každý poslech. LRU cache nejvýše **48 položek / 8 MiB** za PCM a konzervativní cenu klíčů zahrnuje statické soubory i stejný WAV přenášených jmen / pípnutí. Rozpočet je rozhodnutí aplikace, nikoli univerzální limit Googlu; nezahrnuje živé zdroje, dočasné dekódování a jeden buffer kola. Původní WAV / blob se vedle cache neuchovává a nahrávky se neupravují.

Caller, fanfára a wheel se navzájem nepřerušují. Délku klipu řídí zvukové hodiny; dokončení potvrzuje onended, JS hlídač jen ukončuje poruchu. Zrušení / odpojení zastaví a odpojí source, pozdní dekódování / resume starou hlášku neobnoví. Kontext s playback hintem zůstává jeden i po znovupřipojení odesílače; zavře se a vyprázdní až při ukončení celého receiveru. Frekvenci výstupu vybírá zařízení. Kolo se předem připravuje pouze u Shooteru.

Následně optimalizované **TV kopie hlasů**: při exportu se odstraňují pouze přesné digitální nuly na okrajích s 80ms rezervou. **368 hlasů: 57 769 898 → 45 469 948 B, úspora 21,29 %**. Žádný nenulový vzorek ani vnitřní pauza se nemění. Stejná úprava platí pro dynamická jména při přenosu na TV; místní původní WAV / blob a časované herní efekty zůstávají přesné. Jde o úsporu přenosu i dekódovaných dat, ne o prokázanou opravu fyzického chrčení. [Audit a vysvětlení komprese / paměti](tv-audio-best-practices.md).

Následně na pokyn uživatele implementované všechny čtyři další optimalizace: sdílený probíhající fetch / decode (dva běhy, omezená fronta, nezávislé rušení zájemců), postupný tichý preload malé sady a nejvýše osmi jmen sestavy bez botů, sdílený převod živého blobu + reference na potvrzené jméno a lehčí vítězné konfety s přibližně 30Hz kreslením / 60Hz fyzikou. Nová schopnost `audioCache: 1` v potvrzení snímku povolí `audio-prepare` → `ready` a zdroje `wav` s klíčem / `cached`. Vyřazené jméno vrátí `missing`, nativní relay pošle celý WAV se stejným id jednou znovu, po startu se již neopakuje. Starší receiver dál dostává původní WAV po dílech bez preloadu / referencí; nový přijímá i starého sendera. [Přesné limity, kompatibilita a výsledky](tv-audio-best-practices.md).

Kontroly jednotného přehrávání jsou v `outputs/qa/tv-web-audio-20261230/`, optimalizace kopií v `outputs/qa/tv-audio-size-20261230/` a čtyři nové optimalizace v `outputs/qa/tv-four-optimizations-20261230/`. Poslední **614 Node / 36 Rust testů a typová kontrola**, sedm živých fází bez chyb, TV konfety 52 překreslení proti 103 desktopu ve stejném intervalu. Podrobnosti nejnovější `PREDANI.md`. **Bez nového sestavení / nasazení: veřejná TV zůstává .39 s dosavadní implementací.** Pro ověření této změny na TV je nutné nové vydání nejméně .41; přednačítání a reference vyžadují aktualizovanou aplikaci i receiver. Poté odpojit / znovu připojit a poslechnout klidné X01 i Shooter. Místní čisté události nejsou potvrzením opravy slyšitelného trhání.

Další zdrojová úprava **31. 12. 2026** zmenšuje také kopírování uvnitř odesílající aplikace. První připravený WAV se předá JavaScript → Rust celý, další používají krátkou nativní identitu. LRU cache **64 / 8 MiB Base64 dat na PC** sdílí přes Arc původní data i jednou vypočtený hash. Nativní miss před odesláním na TV dovolí jeden plný upload se stejným id; chyba TV / IPC přehrání neopakuje. V sondě opakovaný JSON **128 003 → 192 B (−99,85 %)**, první příprava + tři použití jen jeden plný upload. Jde o velikost serializovaných argumentů, nikoli změřenou rychlost IPC nebo plynulost HDMI. **621 Node / 40 Rust testů a typová kontrola**, doklady `outputs/qa/tv-native-audio-20261230/`. Výměnou za méně kopírování zůstává na PC omezená cache původních dat, TV cache se nemění. Pro tuto samotnou úpravu není nutné měnit receiver; bez buildu / nasazení, [podrobnosti](tv-audio-best-practices.md).

Další zdrojová kontrola **31. 12. 2026** odlehčila vykreslování při zachování vzhledu: TV porovnává skutečně viditelný obsah, nezměněné hráčské karty / tabulky / živý terč / efekty se nevolají znovu, pevná SVG geometrie terče se nepřepočítává při každém hodu. Pivní TV výplň animuje posun ořezu a opačný posun obrázku místo výšky. V kontrolovaných sekvencích **los Shooteru 37 → 2 a odpočet 51 → 7 volání Scoreboard**, X01 12 změn jednoho hráče **96 → 12 karet**. Nejde o procenta CPU ani potvrzení odstranění chrčení. **627 Node / typová kontrola, sedm živých fází před i po, shodná geometrie / animace, 7/7 zvukových klipů bez chyby.** [Audit vykreslování a doklady](tv-rendering.md). Opět bez buildu / nasazení; veřejná .39 se nezměnila.

## TV 0.1.39 — tehdejší společné úpravy, nasazeno 22. 12. 2026

Přijímač z aktuálního pracovního stromu zahrnuje dosavadní opravy společného vzhledu / odolnosti a výkonu všech čtyř her od TV .36. Zachované playback audio a odlehčení kola; nahrávky se nezměnily. Nově potvrzuje receiverVersion .39, kterou Windows .38 zobrazí po připojení. Volby přípravy terče a nastavení zvuku dál ovládá PC.

[Workflow 51047797410](https://github.com/nerusilj/sipky/actions/runs/51047797410) dokončený úspěšně; veřejné HTML / JS / CSS / metadata / textura a osm WAV obou hlasů souhlasí SHA256 s místním balíčkem. Před nasazením 576/576 Node a produkční TV build, skutečný sestavený přijímač v místním prohlížeči: 228 scénářů / 1080 kontrol geometrie a 11 zvukových fází bez failed audio. Podrobnosti a meze [TV .39](releases/0.1.39.md). **Odpojit a znovu připojit TV**, potom poslechnout klidné X01 a vyzkoušet Shooter na Chromecastu 3. Fyzicky čistý zvuk ani plynulost tímto nejsou potvrzené. Starší etapy níže jsou historické.

## Chrčení hlasů na Chromecastu 3 — TV 0.1.35 nasazená 21. 12. 2026

Uživatel hlásí chrčení / trhání na TV i během klidného obrazu, zatímco hlas z počítače zní čistě. Příčina zatím není potvrzená. Receiver přehrává celý předem načtený a dekódovaný WAV; nejde o živý síťový stream.

První cílená úprava vytváří společný AudioContext s `latencyHint: 'playback'`, tedy upřednostněním souvislého přehrávání před minimálním zpožděním výchozího interactive režimu. Jde o požadavek pro prohlížeč, který jej může ignorovat; zvuk může mít větší zpoždění. [Význam režimů Web Audio](https://www.w3.org/TR/2021/REC-webaudio-20210617/#dom-audiocontextlatencycategory-playback).

Změna je nasazená ve veřejné TV **0.1.35**, Windows zůstává **0.1.32**, Linux **0.1.34**. [Workflow 50861388733](https://github.com/nerusilj/sipky/actions/runs/50861388733) prošel, veřejné HTML / JS / CSS / metadata / textura a osm WAV obou hlasů zpětně souhlasí SHA256 s balíčkem. Všech 372 WAV zůstalo shodných s TV .32. Pro vyzkoušení **odpojit a znovu připojit TV**; poslechem ověřit jednotlivá čísla / jména v klidu i během animací. Node testy s náhradou zvukového API slyšitelnou plynulost neověřují. Dočasně lze vypnout samostatný zvuk TV a používat zvuk počítače.

## Odlehčení Shooteru — TV 0.1.36 nasazená 21. 12. 2026

Uživatel hlásí trhání kola na Chromecastu 3. Místní pravidlové testy ani živý průchod obou variant chybu bodování / střídání neukázaly. Nové zdrojové odlehčení vynechává opakované React zpracování stejných stavů animace mezi časovými snímky a připravuje neměnný zvuk cvakání pouze jednou při připojení TV. Rotaci / prstenec dál řídí jejich samostatné animace; fáze, odhalení, nový tah, zásah, přístupné sekundy a červená čtvrtina mají zachované aktualizace. Omezený pohyb má samostatný listener.

515/515 Node testů, kontrola typů a 55 kontrol živého průchodu se skutečnými WAV v místním prohlížeči prošly. Při pěti sekundách se 52 časovými snímky klesly změny atributů prstence z 98 na 10; místní FPS se významně nezměnilo. Na pokyn uživatele změna sestavená a nasazená ve **TV .36**, znovu 63/63 cílených testů a produkční TV build úspěšné. [Workflow 50869141432](https://github.com/nerusilj/sipky/actions/runs/50869141432) success; SHA256 veřejného HTML / JS / CSS / metadat / textury a osmi WAV souhlasí. **TV odpojit a znovu připojit. Není zatím potvrzená příčina ani oprava fyzického trhání Chromecastu.** Rozsah / omezení důkazů v `PREDANI.md` a `outputs/qa/shooter-review-20261221/verification.json`, nasazení `outputs/tv/0.1.36/pages-verification.json`.

Existují [emulátory přijímače pro místní vývoj](https://github.com/ajhsu/chromecast-device-emulator), nikoli zde ověřená emulace výkonu Chromecastu 3. I [novější popis emulace](https://www.redspace.com/blog/simplifying-chromecast-emulation-for-developers) výslovně vyžaduje fyzické zařízení pro konečné ověření výkonu / specifického chování.

## TV Shooter 0.1.26: odezva a levnější záře — nasazeno 20. 12. 2026

Barevná odezva používá čas přijetí na TV a nezávisí na shodě hodin počítače a TV. Meč má zachovaný vzhled v jediné předem rasterizované průhledné textuře, bez živých blur filtrů při losu. TV výseč se přepne bez animovaných filtrů / průhlednosti a časové snímky znovu nevykreslují nezměněné hráče. Podrobnosti [TV 0.1.26](releases/0.1.26.md). Po nasazení stačí odpojit / znovu připojit; současný testovací přístroj Xiaomi TV Box, budoucí Chromecast 3. Fyzický výkon čeká na uživatele.

## Oprava TV Shooteru 0.1.25 — 19. 12. 2026

TV oprava 0.1.25 je nasazená na veřejné adrese receiver.html, ověřená SHA256 HTML / JS / CSS / BUILD.json. Zachovává kompatibilitu s Windows 0.1.24. Panely Shooteru sdílejí výpočet velikosti X01, výška již neroste s volným místem / malým počtem hráčů. Pro 1–8 hráčů zůstávají nejvýše dvě řady, všechny karty viditelné; výška je stejných 270–360 jednotek podle prostoru. Světelná ruleta používá samostatné kompozitní vrstvy terče / světla a jedinou Web Animations animaci na los. Geometrie / filtry se nepřekreslují přes React každý snímek a příchozí zprávy animaci nerestartují. Zachovaný zlatý výsledek, BULL a protisměrný volitelný terč. Prstenec má vlastní animaci bez změny pravidel nebo protokolu. Po nasazení TV odpojit / znovu připojit; výkon fyzického zařízení musí ověřit uživatel. Podrobnosti [TV 0.1.25](releases/0.1.25.md).

## Připojení v Šipkách

1. Zapněte televizi a Chromecast. Notebook a Chromecast připojte ke stejné místní síti.
2. V nativních Šipkách klikněte na **Domů → Připojit k TV**.
3. Vyberte svoji televizi. Chromecast načte televizní obrazovku Šipek a zobrazí aktuální hru nebo čekání na zahájení.
4. Po úspěšném připojení se televize zapamatuje. Při příštím spuštění můžete použít **Připojit k TV – název televize** nebo vybrat jiné zařízení. Přenos ukončíte tlačítkem **Odpojit TV**.

Veřejná TV **0.1.36** vykresluje X01, Cricket, Shooter i Killer včetně podporovaných rozhozů. Vpravo nahoře je při zapnuté integraci živý stav Autodarts. Volba **Živý terč** se promítne také na televizor. Rozložení X01 používá dlaždice pro všech osm hráčů. Poznámka z 7. 12. o chybějícím Shooteru / Killeru platila pro tehdejší veřejný receiver a je nasazením .36 překonaná.

Kontrola 7. 12. 2026: 69 cílených testů a místní `build:cast` prošly. V prohlížeči prošlo 40 scénářů se skutečným receiverem a simulovanými zprávami pro osm hráčů při 720p, Full HD, 1024×768 a 4K. Opravené TV losování Shooteru nyní využívá celý panel; šířka seznamu 5–8 hráčů nepoužívá CSS `:has()`. Ověřené také BULL, odhalení, odpočet, čas, timeout, společný výsledek a varianty Killeru s výběrem čísel / životy / vyřazením / terčem. Fyzický Chromecast, jeho výkon a síťová prodleva tím ověřené nejsou. Nic se při této kontrole nenasazovalo; po budoucím nasazení je potřeba TV odpojit a znovu připojit.

Zdroje od 3. 12. 2026 podporují všech 12 kombinací Cricketu (Body sobě / Body soupeřům / Bez bodů × Klasický / Low / Random / Hidden). Hidden posílá u neodhalených cílů pouze `null`, nikoli tajná čísla či seed. Dřívější receiver měl pevné řádky 15–20; **veřejná TV .36 už nové varianty obsahuje**. Původní zdrojová kontrola z 3. 12. proběhla bez publikace a bez fyzického testu Chromecastu.

Receiver používá plochu **1920 × 1080, 16:9** a přizpůsobí ji ploše, kterou poskytne Chromecast. Velikost okna notebooku do tohoto výpočtu nevstupuje. Chromecast 3 podporuje výstup až 1080p. Rozlišení vykreslování HTML určuje firmware. Pokud receiver dostane plochu 1280 × 720, vykreslí stejný layout v měřítku 2/3. [Specifikace Chromecastu](https://support.google.com/chromecast/answer/3046409) · [Podporovaná média Google Cast](https://developers.google.com/cast/docs/media)

Rozhodující je **CSS viewport receiveru** (`innerWidth` / `innerHeight`), nikoli fyzické rozlišení panelu, `screen.width`, DPR nebo velikost notebookového okna. Google uvádí pro Chromecast grafickou plochu 720p a u některých dalších platforem až 1080p. Aplikace tedy nemůže vynutit 4K rozhraní jen podle připojené 4K TV. Změna dostupné plochy přepočítá měřítko; odlišný poměr stran zachová celý obraz s volnými okraji. [Grafická plocha Web Receiveru](https://developers.google.com/cast/docs/android_tv_receiver/debugging)

## Jednorázové nasazení pro vývojáře

1. V kořeni projektu spusťte `pnpm build:cast`. Výsledkem je samostatný adresář `dist-cast/`.
2. Obsah nasaďte na statický HTTPS hosting dostupný z Chromecastu. Zachovejte relativní cesty k souborům vedle `receiver.html`.
3. V Google Cast SDK Developer Console vytvořte aplikaci typu **Custom Receiver** s HTTPS adresou `receiver.html`. Pro zkoušku před publikováním přidejte testovací Chromecast a počkejte na stav **Ready for Testing**. Po publikování bude receiver dostupný běžným uživatelům. [Google Cast SDK Developer Console](https://cast.google.com/publish/) · [Registrace aplikace a testovacího zařízení](https://developers.google.com/cast/docs/registration)
4. Před spuštěním vývojové verze nebo sestavením aplikace nastavte `VITE_CAST_APP_ID` na přidělené osmimístné ID. Pro místní vývoj stačí řádek `VITE_CAST_APP_ID=1234ABCD` v souboru `.env.local` a restart Vite. V instalační verzi je ID součástí frontendu.

### Nasazení z repozitáře Šipek

Na GitHubu v repozitáři `nerusilj/sipky` vyberte **Settings → Pages → Source → GitHub Actions**. Po nahrání změn do hlavní větve otevřete **Actions → Televizní obrazovka → Run workflow** a zvolte `main`. Úloha sestaví a zveřejní adresář `dist-cast/`. Do Google Cast Console patří adresa `https://nerusilj.github.io/sipky/receiver.html`, pokud GitHub Pages používá výchozí doménu. Stejnou úlohu spusťte při změnách televizní obrazovky nebo protokolu Cast. [Nastavení GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## Přenos skóre

Šipky najdou Chromecast přes mDNS, ověří jeho identitu a spustí na něm vlastní receiver. Rust odesílá nejnovější stav přímo přes místní relaci Cast. Hosting slouží k načtení souborů receiveru. Prověřování identity využívá ověřovací kód z knihovny chromiacast 0.3.1 a důvěryhodné kořeny z projektu Open Screen, viz `public/licenses/cast/`. Zapamatované zařízení poznají Šipky podle ID a otisku jeho ověřeného certifikátu. [Protokol Cast](https://chromium.googlesource.com/openscreen/+/HEAD/cast/docs/protocol_flow.md)

Aktualizace odejde po každém zaznamenaném hodu nebo opravě bez čekání na potvrzení předchozí zprávy. Při rychlé sérii změn se odešle nejnovější snímek a receiver ignoruje zastaralé revize. Po potvrzení prvního snímku ukážou Šipky stav **Připojeno k TV**. [Vlastní zprávy CAF](https://developers.google.com/cast/docs/web_receiver/core_features#custom_messages)

## Ověření na Chromecastu 3

- Připojte televizi před zahájením i uprostřed hry. V obou režimech vyzkoušejte ruční hod, hod z Autodarts, opravu, Zpět, změnu hráče a výsledek. V X01 vyzkoušejte také rozhoz.
- Ověřte **Odpojit TV**, rychlé připojení po restartu Šipek a stav při ztrátě připojení.
- U Full HD televize zkontrolujte její HDMI režim a viewport receiveru. Zpoždění změřte z videa, které současně zachycuje notebook i televizi. [Ladění Web Receiveru](https://developers.google.com/cast/docs/debugging/remote_debugger)

## Killer — zdroje 4. 12. 2026

Nový snapshot `mode: 'killer'` přenáší pravidla, čísla, životy, aktivaci, legy, aktuální hody a jejich výsledek, bez seedu a celé historie. Receiver používá stejné karty, hody a nápovědu jako aplikace. Osm hráčů se vejde bez posouvání: bez terče čtyři sloupce, s terčem tři. Přidělování čísel ukazuje `?`, přijatý výběr a správné aktuální jméno. Validátor odmítá poškozené hodnoty i duplicitní čísla; starší režimy se nemění a protokol zůstává v1.

V reálném IAB ověřené rozložení návrhové Full HD plochy: osm hráčů se sedmi životy, Double s vyřazeným hráčem a živým terčem; Klasický při výběru čísla bez terče. Kontrolní rámec `.test-tmp/killer-tv-20261204.html` používá skutečný receiver a umělé zprávy, konzole bez chyb. **Nejde o fyzický Chromecast. Před použitím Killeru je nutné nasadit nový receiver**; nic se nyní nenasazovalo ani nepublikovalo. Podrobnosti [Killer](killer.md).

## TV aktualizace 24. 11. 2026

Receiver přijímá také volitelnou žlutou přípravu `checkoutSetup` v kartách X01. Zobrazuje jen doporučené hody. Podmínky i vypnutí návrhu určuje aplikace; starší snapshot bez přípravy dál funguje. Po aktualizaci je potřeba TV odpojit a znovu připojit.

Televizní efekty používají odlehčené vykreslení bez CSS filtrů a masek bublinek. Radkovina zachovává obrázky 7, 19, 3 a plnění odspodu pomocí výšky ořezávajícího prvku. Podklady se předem načítají a dekódují při připojení. Ambrožovka používá plný barevný nápis, terč a méně konfet. Časování a protokol zůstávají stejné. Fyzický test na Chromecastu 3 je stále nutný.

### Revize velikostí a rozložení

Zelený dohoz i žlutá příprava používají TV písmo 28–38 px podle šířky karty v návrhové ploše. Nepřebírají již `vw` z fyzického viewportu, takže nedochází ke dvojímu zmenšení. Šipky mají společné TV rozestupy. Větší jsou také hody v kartách, jména a metriky Cricketu. Záhlaví zůstává ve třech sloupcích i při 720p; jeho prvky mají výslovně určené řádky a sloupce. Rozhoz má kompaktní avatary a celý seznam osmi účastníků se vejde bez posouvání. Lokální notebookové styly se touto změnou neupravují.

Pro revizi se používají umělé snapshoty X01 (zelená, žlutá, přehoz, vítěz; 2–8 hráčů, dlouhá jména, živý terč), Cricketu, rozhozu a výsledků i čekací obrazovky. Kontrolují se viewporty 1280 × 720, 1920 × 1080, 1024 × 768 a 3840 × 2160. To ověřuje rozložení v prohlížeči, nikoli výkon nebo firmware fyzického Chromecastu.

## Shooter — dokončení ve zdrojích 4. 12. 2026

Aktualizace 10. 12. 2026: první šipka každého tahu je bez limitu. Fáze `feedback` (`remainingMs: 0`) podrží dosavadní cíl během zvuku hosta; další cíl ani jeho čas se předem neodhalí. Losování a časomíra pokračují až po dokončení zvuku. Vyžaduje aktualizovaný receiver, nyní se nic nenasazovalo.

Navazující fáze `announcing` (`remainingMs: 0`) čeká na celé Hra začíná! a jméno hráče, včetně přípravy jména. TV během hlášení skryje nový cíl / čas a nevykresluje text Připrav se, po dokončení hlášení host teprve začne losovat. Desktopový seznam hráčů od 12. 12. používá dvousloupcové panely vlevo, TV si zachovává dosavadní karty přes `readOnly`. Receiver se nenasazoval.

Aktualizace 6. 12. 2026: společný panel podporuje kruhové losování cíle. Náhodný čas 3/5/8 s se losuje na pozadí bez grafického prstence, ukazatele a měnících se sekund; zobrazí se až společně s výsledným cílem po zastavení kola. Odesílač dál přenáší fázi `drawing`, krok `both` / `reveal` a `score.timeLimits`; původní název kroku `both` zůstává kompatibilní, receiver zobrazuje tentýž los, nezávisle jej neopakuje. Validace zachovává staré snapshoty s pevným časem bez nových polí i předchozí kratší kroky cíl / čas, náhodný čas vyžaduje úplné platné limity podle randomTimeVersion (2 = 3/5/8 s, staré záznamy bez pole = 5/8/10/15 s). Protokol zůstává v1. Změny jsou jen ve zdrojích, receiver se nenasazoval.

TV zobrazuje Klasický i Nový cíl po šipce, BULL a vážené body (+1/2/3, střed +2/4). Úspěšnost používá počet zásahů, nikoli body. Snapshot obsahuje nové `hitCounts`, seed ani historii nepřenáší; původní snapshot bez nových polí je nadále přijímaný jako původní varianta. Validace kontroluje společný cíl Klasického, soulad pravidel a výsledek aktuálních šipek. Protokol zůstává v1. Před použitím nových variant na fyzické TV musí být nasazený nový receiver; nic se nyní nepublikovalo. Podrobnosti [Shooter](shooter.md).

Od 12. 12. 2026 zdrojový receiver sdílí také černý pruh zásahů / úspěšnosti bez popisku Zásahy a počítadlo 1 / N v prvním poli horního pásu před šipkami, stejného systémového písma / řádkování a velikosti 42 px jako horní hody a součet, s jantarovým zvýrazněním a textem Poslední kolo při posledním hraném kole. Vizuálně ověřený zdrojový TV náhled s osmi hráči, bez nasazení receiveru nebo instalačního buildu.

Zdrojová úprava 18. 12. 2026 sdílí v Shooteru kolo s 20 číselnými výsečemi, bez zobáčku a bez BULLu na obvodu. Po odhalení má celá cílová výseč jasný zlatý obrys a číslo tmavý text na plném zlatém políčku, BULL zvýrazní pouze střed. Čísla mají 44 jednotek SVG, limit kola 960 px. Host i zdrojový TV receiver používají tutéž komponentu a CSS; bez změny struktury protokolu nebo nasazení. Dřívější TV náhled z 12. 12. 2026 nepředstavuje vizuální kontrolu této nové verze receiveru.

Navazující zdrojová změna 12. 12. 2026 ponechává velké kolo Shooteru stále na obrazovce i během házení, bez samostatného čísla a běžného terče. Od 18. 12. 2026 je terč standardně pevný, nahoře zůstává 20; schválená světelná ruleta má po obvodu plynulý bod s jantarově zlatou stopou, po směru hodinových ručiček během 3 200 ms zpomalí a skončí na pevné pozici cíle. BULL je pouze uprostřed; v poslední pětině losu se k němu světlo stáhne. Dosavadní 400ms odhalení zůstává. Odpočet / čas / stav přes kolo v rohu nemění jeho velikost. Během feedback se drží právě dohraný cíl, další los navazuje světelným bodem na předchozí pozici. Sdílené komponenty hosta / TV, bez změny protokolu a bez nasazení. Nová volba `rotateBoard` přidává protisměrné otáčení / náhodnou polohu terče při losu a během házení polohu drží; omezený pohyb ji vynechá. Konec se odvozuje z veřejného aktuálního stavu, terč jde vždy proti směru hodinových ručiček a meč po směru, seed se nepřenáší. `targetVersion: 2` povoluje BULL se stejnou vahou i po každé šipce (oba středy za 1 bod), staré záznamy zůstávají beze změny. Validátor porovnává obě nová pole mezi pravidly hry a skóre. Veřejný receiver je pro tyto změny nutné aktualizovat; v této etapě se nenasazoval.

Další zdrojová úprava 12. 12. 2026 přidává mechanické cvakání losování a klapnutí při odhalení cíle. Zvuk vlastní pouze Shooter store hosta, receiver ho nespouští (zabránění dvojímu zvuku); protokol, délka spin / reveal i odpočty se nemění. Střed kola je malý zeleno-červený bull, při odhaleném BULLu větší a zlatý s tmavým nápisem BULL. Bez nasazení veřejného receiveru.

Navazující hlášení vylosovaného cíle (12. 12. 2026, pouze zdroje): po klapnutí a odhalení host vysloví číslo / BULL zvolenou Eliškou / Martinem. Během celé nahrávky TV drží zastavené kolo přes stávající `drawing / reveal / remainingMs: 0`; validace to již podporuje. Odpočet / čas začnou až po hlášení, bez předčasných hodů. Žádná nová fáze ani verze protokolu, žádný zvuk na receiveru a žádná publikace.

Navazující zdrojová změna odstraňuje přípravné 3–2–1 a popisek Připrav se ze Shooteru hosta i společné TV komponenty. První šipka každého tahu zůstává bez limitu; další dostanou ihned po odhalení a dohlášení cíle celý časový limit. Při obnově rovnou celý limit, bez přípravy. Host již nevysílá countdown, validátor jej pro starší snímky přijímá a společný panel jej skryje. Protokol stále v1, bez publikace receiveru.

Nová volba Shooteru `timeFromFirstDart` povoluje časový limit také u první šipky každého tahu. Výchozí / staré záznamy bez pole zachovávají první šipku bez limitu. Hodnota musí souhlasit v pravidlech hry a skóre; běžný čas se předává dosavadní fází running až po losu a dohlášení cíle, bez nové fáze protokolu. Horní timeout sdílí ikonu přeškrtnutých hodin, přístupný popisek a statistiky zachovají ČAS. Desktopové ohraničení panelů podle X01 se na TV readOnly nevztahuje. Protokol stále v1, bez publikace receiveru.


Zdrojová úprava 19. 12. 2026: Shooter nově nabízí pevné limity 3–10 s po jedné sekundě a Náhodný čas ze stejných osmi hodnot. Nové přípravy mají randomTimeVersion: 3; staré záznamy verze 2 dál 3/5/8 s, bez verze 5/8/10/15 s. TV validuje hodnoty podle verze a shodu verze mezi hlavičkou / skóre. Čas na hod zobrazuje pouze ubývající tyrkysový prstenec s červeným závěrem, bez sekund a rámečku. Během losu / hlášení je prstenec skrytý. Protokol stále v1; pouze zdroje, veřejný receiver se nenasazoval.

Zdrojová úprava časového zvuku 19. 12. 2026: časové znamení 3–2–1 přehrává host podle své běžící časomíry, timeout má vlastní 900ms gong místo MIMO. Při zvoleném zvuku na TV oba nové klipy putují existujícím WAV přenosem; na hostu se současně neduplikují. Kanál wheel se při házení používá pro krátká pípnutí (los už skončil), gong jde dosavadním caller kanálem jako ostatní zvuky hodu. Receiver je sám neodvozuje ze snapshotů. Protokol ani allowlist cest se neměnil, fyzická TV / Android přenos v této úpravě nezkoušené a receiver se nenasazoval.

Zdrojová úprava odezvy hodu 19. 12. 2026: ShooterClock má volitelnou prezentační událost shotFeedback (kladné pořadové id, boolean hit, čas at v ms). Zelený / červený 650ms obvod tak funguje ve společné komponentě hosta i zdrojového receiveru, nezávisle na zvuku. Opakované kopie stejného snímku animaci neopakují ani neprodlužují; při připojení / novém připojení komponenta poslední starý hod nepřehrává. Validační kontrola odmítne poškozenou událost, starší snímky bez ní dál platí. Protokol stále v1; bez nasazení receiveru, fyzická TV neověřená.

Shooter od zdrojové úpravy 19. 12. 2026 přenáší i volitelný rozstřel na střed po remíze. Pole bull / result používají stejný projekční tvar a společné komponenty jako X01; přenáší se jen aréna / výsledek remizujících hráčů, nikoli Shooter seed / historie podhry. Validace kontroluje účastníky proti vedoucím hráčům Shooteru, lokální indexy, hody, pořadí a podobu výsledku. Staré snímky bez polí dál platí, protokol stále v1. Zdrojový receiver upravený, veřejný receiver / Android nebyly sestavené ani nasazené a fyzická TV nebyla testovaná.
