# Printables ingest (12.12.2026) — hotové modely opevnění k analýze

**Účel:** lokální studium/analýza reálných fortifikací (proportionalita, detaily, topologie).
**Data NIKDY do repa** — `data/printables-modely*/` + `data/mos-modely/` = gitignored. Licence 3D modelů vyžadují jen osobní analýzu; **autoři citovat** v DB metadatech (`data/printables-modely-opevneni.json`).

## Datová sada (stav 12.12.2026)

- `data/printables-modely-opevneni.json` — registr **57 items, 45 stažených**:
  - vlna 1 (tag `bunkr`): 36 modelů — ŘOP/SO vz.36/37, sruby tvrzí, atp. (35 zipů + K2)
  - vlna 2 (searchy: `maginot`/`atlantic wall`/`westwall`/`pillbox`/`casemate`/`tobruk`/`bunker`…): +16, reálné: Westwall dragon teeth (historické), Normandy gun emplacement (Atlantický val), Německý WW2 bunker, STM-30 (SK), polský field bunker, US army shelter, einmannbunker, generické 28mm
  - Manuálně doplněno (Vilda, 13.13): **12266** (řopík, fotogrammetrický scan objektu {A(2)}/326/A od Davida Týře — `texturedmesh.3mf` 546 MB + `ropik_repaired.stl` 100 MB + base STL/gcode) a **1620423** (dragon teeth 1:35 + 1:87)
- `data/printables-modely-raw/<id>.detail.json` — 52 detailů (title/author/licence/fotky/href; v22 crawl přes CDP)
- STL/3MF archivy: `data/printables-modely/<id>/` (~1,1 GB)

**Poznámka Maginot:** na Printables prakticky neexistuje (jen sci-fi loď USCSS Maginot z Alien). Reálné Maginot modely = Cults3D (placené)/Thingiverse.
**Wargame-generika** (28mm/stylizované) = jen detail-orientace, NIKDY negeometrický pramen pro ŘOP typy.

## Pipeline (tools/)

| script | účel |
|---|---|
| `printables-crawl.mjs` | CDP crawler: `list <url>` (tag/search page scroll), `detail <modelUrl>` (title/author/licence/fotky), `cookies` |
| `printables-batch.mjs` | batch detailů ze souboru URL do `data/printables-modely-raw/` (+ pokusy o stahovací kliky, viz níže) |
| `printables-download.mjs <url.txt> <outRoot>` | batch **downloadů**: /model/<id>/files → trusted klik `[data-testid="download-all-model"]` → zip do `<outRoot>/<id>/` |

WS endpoint: `~/.config/chromium` běží s `--remote-debugging-port=9222` (profil Vildy, přihlášené Printables); `BROWSER_WS` čten z `/tmp/printables-ver.json`.

## KLÍČOVÁ LEKCE: chromium download bez "user activation" nejde

`element.click()` z JS = NEtrusted → Chromium blokuje zahájení downloadu (dl=0, žádný event).
**Řešení:** `CDP Input.dispatchMouseEvent` (mouseMoved/mousePressed/mouseReleased na souřadnice `getBoundingClientRect`) = **trusted** → download proběhne. Zachytávání: `Browser.setDownloadBehavior {behavior:'allowAndName', downloadPath, eventsEnabled:true}` na browser-level connection; hotový soubor = nove UUID soubory ve složce.

## Etiketa (Vilda 12.12.: „Máš moc otevřených Chrome oken!“)

Po crawlu zavřít VŠECHNY otevřené taby (přes `/json/close/<id>`), nechat userův newtab. Gapy = ruční handover: `PUT /json/new?<url>` → Vilda klikne sám → soubory z `~/Downloads` přesunout/označit v registru.
