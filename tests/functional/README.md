# Funkční průchod zdrojové aplikace

Spuštění z kořene: `node tests/functional/server.mjs`, v dostupném odděleném prohlížeči otevřít vypsanou adresu **127.0.0.1:1462**. Pokud je server uvnitř síťově odděleného sandboxu, desktopový prohlížeč k němu nemusí mít přístup. Nevystavovat Vite do veřejné sítě. Po dokončení se na Domů zobrazí JSON s `errors: []`; běh trvá přibližně dvě minuty podle throttlingu neaktivních karet.

Potom `node tests/functional/verify.mjs`. Zapisuje `ui-verification.json` vedle `outputs/qa/functionality-fixes-20261222/ui-report.json`. Cestu jiného reportu lze předat jako argument. Datum v názvu složky označuje vznik sady; skutečný čas každého průchodu je v reportu.

Sada má 25 scénářů nad skutečnými App / store / komponentami / IndexedDB: 301 profil, identity stejného jména, živý / archivní Killer, vratné vyřazení zápasu, Zpět všech čtyř botů a osm kombinací Shooteru včetně dialogu / Nastavení / tlačítka pokračování, validace / obnova / ochrana profilů, rychlá cesta TV–PC a základní dlouhodobé přehledy ostatních her. Většina kroků běží uvnitř pomůcky; nejde o jednotlivé fyzické kliknutí na každý krok.

Origin je výhradně diagnostický. Při vstupu přepisuje zdejší profily umělými daty a vypíná Autodarts / zvuk / efekty. Používá svůj IndexedDB archiv, nikoli uživatelské soubory Windows. Umělý soubor obnovy se vytváří pomocí `File` / `DataTransfer`; nejde o test nativního souborového dialogu. TV výstup posledního scénáře je náhrada, nikoli připojení k fyzickému zařízení.

Na konci se všechny umělé hry ukončí a zůstane Domů. Před případným zavřením během běhu je potřeba aktuální hru ukončit. Pro úplnou geometrii slouží samostatná sada `tests/visual/`. Výpočty dokončených her a chyby úložiště pokrývají Node / Rust testy.
