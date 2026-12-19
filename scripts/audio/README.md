# Zdroj zvuku chyby

Pokud chcete efekt připravit znovu, uložte původní nahrávku [Error / Mistake Sound Effect od Lesiakowera](https://pixabay.com/sound-effects/error-mistake-sound-effect-incorrect-answer-437420/) sem jako `error-source.mp3`. Pro běžné spuštění jsou upravené WAV součástí projektu.

Příprava: `scripts/preview-turn-sounds.py --regenerate`. Výstup: mono 44,1 kHz, 850 ms, plynulý náběh/doznění, RMS −27 dBFS, špička nejvýše −12 dBFS. Výsledek je v `public/sounds/game/bust.wav` a `miss.wav`. Vývojový dekodér `miniaudio` a NumPy jsou potřeba pouze pro přípravu, ne pro přehrávání v aplikaci.

## Tón úspěšného zásahu Shooteru

Zdroj `kenney-confirmation-002.ogg`: **confirmation_002.ogg**, Kenney, [Interface Sounds](https://kenney.nl/assets/interface-sounds), licence [Creative Commons CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Staženo 10. 12. 2026 z [CC0 Sounds mirror](https://cc0-sounds.exi.software/sounds/kenney_interfacesounds/Audio/confirmation_002.ogg); licenci sady potvrzuje původní stránka Kenney.

Obnova: `node scripts/prepare-shooter-hit.mjs` (vyžaduje vývojové FFmpeg). Originál dohraje za přibližně 539 ms, zbytek souboru tvoří tiché doznění do přesných 850 ms shodných s MIMO. Začátek / konec má krátkou obálku, RMS odpovídá MIMO a špička nepřesáhne −12 dBFS. Generátor vytvoří `public/sounds/game/shooter-hit.wav` a shodná vložená data v `src/caller/shooterHitClip.ts`, aby nový tón fungoval i v aktuální nativní dev binárce bez změny Rustu. Plný potlesk při výhře se nemění.

## Časové znamení a gong Shooteru

Vlastní syntéza bez externích nahrávek: `node scripts/prepare-shooter-time.mjs`. Z funkcí v `src/caller/shooterTimeClip.ts` vzniká `shooter-time-pip.wav` (110 ms, čistý 1 kHz tón s měkkým náběhem / koncem) a `shooter-timeout.wav` (900 ms, kovový gong z neharmonických rezonancí s dozněním), mono PCM16 / 24 kHz. Výstup v `public/sounds/game/` a shodné Base64 v `src/caller/shooterTimeEmbedded.ts`. Pípnutí hosta používá předem připravený Web Audio buffer pro pravidelnější rytmus; gong běžnou frontu herních zvuků. Hlavní vypnutí zvuku platí pro oba. Nové klipy jsou při směrování zvuku na TV poslané jako WAV data stávajícím protokolem, bez nových povolených cest / Rustu nebo nutnosti publikovat soubory na receiver.
