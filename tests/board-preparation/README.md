# Kontrola přípravy terče

Spuštění z kořene: `node tests/board-preparation/server.mjs`, vypsaná adresa v testovacím prohlížeči. Výsledek `outputs/qa/board-preparation-20261222/ui-report.json`.

Skutečné komponenty ConnectionPanel / LegCalibrationDialog a preference, řízená náhrada příkazů terče. Žádné skutečné připojení / reset / kalibrace. Origin 1467 je vyhrazený pouze umělým testům. Pět iframe viewportů včetně 800×640 / 586×808 / 360×800; nastavení, reset, čekání na nový stav, kalibrace, zrušení, chyba a opakování. Rodič vždy čeká na dokončení dítěte; jednotlivý krok má osm sekund na připravené UI. Nejde o nový build ani fyzické ověření Board Manageru.
