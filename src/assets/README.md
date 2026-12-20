# Světelná ruleta

shooter-sweep.png je vlastní průhledná RGBA textura 1120×1120, vytvořená z původní vektorové záře Shooteru (zdrojový commit ae1ea4488b2128654eec54c8b208e13ea9dc6884, Sweep v src/components/ShooterDrawWheel.tsx) při měřítku 2 na jednotku SVG. Obsahuje původní zlatý paprsek, bílé jádro, šestnáct dílů stopy a oba Gaussian blur průchody. Runtime používá jen hotovou texturu přes img a animuje její HTML vrstvu; žádné výpočty rozmazání při hře.

Při exportu byly styly fill / stroke / opacity / linecap původního SVG rozřešené na konkrétní hodnoty a SVG bylo jednou rasterizované přes Canvas do PNG. Pomůcka této relace: .test-tmp/export-shooter-texture.{html,tsx}. Pro obnovu stačí stejným způsobem rasterizovat původní Sweep s paletou #ffca50 / #fffef8, viewBox -40 -40 560 560, velikostí 1120×1120 a průhledným pozadím.
