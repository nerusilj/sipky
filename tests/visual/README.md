# Kontrola společného vzhledu

Spuštění z kořene projektu: `node tests/visual/server.mjs`. Ve Windows otevřít vypsanou adresu přes computer-use. Vyčkat hlášení **Audit hotov · 4 viewporty** a potom spustit `node tests/visual/verify.mjs`. Nejde o instalační ani distribuční build.

Pomůcka používá skutečné App / herní store / styly a vlastní umělé profily na vyhrazeném originu `127.0.0.1:1460`. Tento origin je určený pouze pro diagnostiku; pomůcka zde při vstupu nastaví umělé hráče a vypne Autodarts / zvuk / efekty. Nespouštět ji na originu s hodnotnými vývojovými daty. Nativní uživatelské soubory neotevírá.

Výsledky jsou v ignorovaném `outputs/qa/design-check/`: `measurements.json` a `ui-verification.json`. Sada pořídí 44 stavů ve čtyřech iframe viewportech včetně 800 × 640 a 586 × 808. Kontroluje výsledný DOM, geometrii hráčů, herní jména, společné formuláře / rozbalování / barvy, přípravy a posouvání. Časovaný Shooter ověřuje cíl / čas po posunu a že se pod dialogem nespotřebuje tah ani po překročení limitu.

Při samotném měření mohou být dialogy otevřené / zavřené a plochy programově posunuté. Jednotlivý stav lze otevřít pomocí `?case=statistics`, `?case=Shooter:game:8` nebo `?frame=Shooter:timed:8&width=800&height=640`. Jednotlivá rozehraná hra má běžnou ochranu proti opuštění stránky; před zavřením ji ukončit přes její ovládání. Celá sada hry na konci ukončí sama.

Pro vizuální posouzení je potřeba také obrazovku prohlédnout. Počet kontrol nepotvrzuje vzhled všech variant, běh na fyzickém Chromecastu ani nativní zápis / dialogy. Důkazy prvního použití a rozsah oprav jsou v `docs/audit-designu.md` a `PREDANI.md`.
