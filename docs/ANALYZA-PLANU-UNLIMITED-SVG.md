# Analýza plánů objektů: automatická lokální vektorizace skenů (Unlimited-SVG)

> Doplněk k ručním přepisům plánů v [`docs/plany/`](plany/). Tato metoda **nahrazuje ruční překreslování liniové podložky** — sken/foto plánu se lokálně převede na editovatelné SVG (linie + texty), které pak člověk projede, opraví rozměry a texty a použije jako pracovní podklad. Nejde o měřitelný finální podklad: vždy končí lidskou kontrolou nad měřítkem.

## Princip

- Model **[baidu/Unlimited-SVG](https://github.com/baidu/Unlimited-SVG)** (architektura DeepSeek-OCR; 3,3 B parametrů celkem, ~0,5 B aktivních/token; MIT licence). Vstup je jeden obrázek do 2048×2048, výstup strukturované SVG (paths + texty).
- Běží **kompletně lokálně** přes llama.cpp s kvantizovanými GGUF modely (komunitní konverze [Xylolabs/Unlimited-SVG-GGUF](https://huggingface.co/Xylolabs/Unlimited-SVG-GGUF)): textový model Q8_0 ≈ 3,1 GB, vision projector (mmproj) Q8_0 0,5 GB / BF16 0,9 GB.
- Oficiální (transformers/vLLM) cesta vyžaduje NVIDIA BF16 GPU; na ostatním hardwaru funguje cesta přes llama.cpp (AMD → Vulkan backend, bez GPU → CPU).
- Modely nejsou součástí repa; stahují se z HF poprvé (~3,6 GB) a dál se cachují.

## Kdy to dává smysl

- Rychlá vektorizace stěn, otvorů a hlavních linií plánu pro digitalizaci (`docs/plany/…`) a vizualizaci.
- Extrakt textů/labelů z plánu jako kontrolní vrstva pro ručně přepisovanou verzi.
- **Nikdy** jako definitivní měrový podklad — výstup není ve měřítku, rozměry ber z originálu.

## Postup

1. **Používej originální (nekrájenou) fotku celé desky.** Na krájených výřezech selhává automatická detekce okrajů a vyrovnání rotace (husté linie výkresu pletou detekci linií; ověřeno — šumové úhly i 40–90°).
2. **Normalizace** (nepovinná, ale výrazně pomáhá):
   - rovnání rotace: dominantní linie (OpenCV `HoughLinesP` + median úhlu) nad celým snímkem, pořád s vizuální kontrolou před/po,
   - perspektiva (keystone): detekovat quad papíru desky (`approxPolyDP`) → `warpPerspective` na obdélník; kropnění objektivu se koriguje pouze odhadem parametrů k, nebo správně přes `cv2.undistort` s kalibrační fotkou — bez kalibrace jen mírná korekce.
3. **Prep vstupu:** nejdelší strana na 2048 px (bicubic), doplnění na plátno 2048×2048 v šedé rgb(127,127,127); průhlednost složit na bílou, EXIF rotaci aplikovat.
4. **Inference** (GPU/CPU jeden příkaz; detailní build a cesty ve workspace-skillu `unlimited-svg`):

```sh
llama-mtmd-cli -m Unlimited-SVG-Q8_0.gguf --mmproj mmproj-Unlimited-SVG-BF16.gguf \
  --image in-2048.png -p " SVG:" --chat-template deepseek-ocr --temp 0 \
  -n 30000 -c 32768 --flash-attn off -ngl 99 > output.svg
```

5. **Kontrola výstupu:** XML validace, render (chromium / rsvg) a vizuální porovnání s předlohou.
6. **Chybí linie?** a) BF16 mmproj místo Q8_0, b) rozdělit plán na půlky s ~40 px překryvem (model pak vidí tu plochu s ~2× rozlišením — u hustých plánů velký rozdíl), c) texty opravovat ručně.

## Benchmark (25.12.2026, sken plánu 1536×2048)

| Host / backend | Kvanty | Čas | Výstup |
|---|---|---|---|
| GPU (AMD RX 7900 GRE, Vulkan, vše na GPU) | Q8_0 + BF16 mmproj | **45 s** (vision 14 s) | kompletní validní SVG 22 kB (~120 paths, ~70 textů), přirozené ukončení |
| GPU (totéž, Q8 mmproj) | Q8_0 | 46 s (vision 12 s) | 21 kB, 165 paths |
| CPU (arm64, 4 jádra) | Q4_K_M | vision ~10 min, ~20 tok/s | ⚠️ greedy režim se u hustého plánu zacyklí — Q4 jen pro test; pro CPU běh spíš Q6_K |

## Omezení a zkušenosti

- **Texty jsou slabina modelu** (v oficiálním benchmarku attributes ~60,8 %): některé labels rozbité (třeba „osa střílny" se přečte jako „osa stíhly"), drobný text se objevuje po znacích. Měřítka a čísla bývají lepší. Text vždy přepíše člověk z originálního skenu.
- Chybějící linie nejsou bug, ale vlastnost komprese celého plánu na ~1024 vision tokenů → řešit BF16 mmproj, splitem půlky, nebo doplněním ručně.
- Deterministický režim (temp 0) je pro výkresy správná volba; při zacyklení zvýšit temp na 0,2–0,3.
- Výstup se nikdy nekonsumuje „naslepo“: vždy s kontrolou nad měřítkem, rozměry a posunem os.

## Souvislosti

- Vektorizovaný plán slouží jako pracovní podklad pro ruční digitalizaci (`docs/plany/…`), ne jako automatický vstup do geometrie modelů — rozměrovou pravdou zůstávají JSON specifikace v `web/data/objects/*` (ty jsou zdrojem geometrie, plány jsou vizuální doklad).
- Provozní runbook (build na více strojích, kvanty, RAM/VRAM limity) je v lokálním skillu `unlimited-svg`; cesty mimo repo tak do repa netečou.
