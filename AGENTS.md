# Šipky — pokyny pro navazující práci

- Komunikuj česky.
- Před prací si přečti `PREDANI.md`; obsahuje aktuální stav, ověřené výsledky a co ještě není v instalačních balíčcích. Podrobnosti jsou v `docs/`.
- Pokračuj v tomto existujícím projektu. Pracovní strom má mnoho dlouhodobých změn a záměrně odstraněných starých hlasů; nevracej je ani nevytvářej čistý checkout přes rozpracovanou práci.
- Instalační build dělej na pokyn uživatele, při každém novém sestavení zvyš verzi. Uživatel preferuje při vývoji více úprav před buildem. Spuštění projektu znamená přednostně nativní aplikaci Windows.
- Ovládání Windows aplikací řiď dostupnou dovedností computer-use. Přímé spouštění WSL bylo v předchozích relacích blokované; neslibuj linuxový build bez ověření logu a výsledných balíčků.
- Zachovávej názvy tlačítek, také při rozbalování (vždy Upravit / Podrobnosti, bez přejmenování podle stavu). Ve výběru hráčů drž schválenou kompaktní geometrii: Přidat / Ve hře / Hotovo shodně **104 × 40 px**, hledání a přepínač **40 px**, základní řádky hráčů **64 px**, avatary **36 px**, jména **16 px**. Nepřepisuj ji plošným pravidlem 44 px ani šířkou podle textu. Pro obdobné desktopové seznamy používej společnou kompaktní variantu, nevymýšlej další rozměry. Posuvník je viditelný při přetečení, tenký, bez šipek a oddělený od akcí. Podrobnosti `docs/vizualni-styl.md`.
- Při předání dalšího chatu aktualizuj `PREDANI.md`, zejména stav zdrojů oproti vydaným balíčkům a poslední provedené kontroly.
- Všechny herní obrazovky graficky sjednocuj podle **X01**. Sdílej písmo číslic `ScoreDisplay`, písmo a velikosti jmen, čitelné statistiky, panely, horní hody, odznaky legů a ovládání přes `src/game-appearance.css` a společné komponenty. Nevytvářej pro Shooter / Cricket / Killer vlastní drobné písmo 10–13 px nebo odlišný font skóre. Barvy her a rozložení nutné pro jejich pravidla (tabulka Cricketu, cíl Shooteru, životy Killeru) zůstávají. Podrobnosti `docs/vizualni-styl.md`.
