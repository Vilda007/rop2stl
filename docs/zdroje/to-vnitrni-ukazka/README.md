# Ukázka vnitřního řešení pěchotního srubu (TO) — podklad od Vildy (11.12.2026 21:14)

Vilda poslal 2 výkresy bez zadání kromě nadpisu „Ukázka vnitřního řešení pěchotního srubu (TO)“
(tvrzový objekt = pěchotní srub). Ingestováno 11.12.2026 ~21:20, **ÚČEL ZATÍM NEOTVŘEN — čeká na otázku.**

## Soubory
| Soubor | Rozměry | Obsah |
|---|---|---|
| `to-vnitrni-01.png` | 1600×1748 | List se DVĚMA plány: horní obdélníkový TO (hloubka ~6,40) + dolní organicky tvarovaný větší TO (celková délka ~22,00). Nápisy „Železobeton“. |
| `to-vnitrni-02.png` | 1600×828 | Široký list — pravděpodobně druhá varianta / přesný půdorys téhož tématu (čtení níže). |

## Čtení [≈] (vision čtení po treťinách, NESPolehlivé čísla — kalibrovat!)
- Místnosti/štítky na plánech: **Mu (×2–4)**, **Mg** (pod Mu), **ZMg**, **Ma (×2–3)**, **G**, **K (×2, vně 4,50×3,64)**, **P**, **F**, **T**, **WC**, **Lü** (Lüftung!), **f**. Německy založené zkratky (Lü/Mg) = vnitřní řešení ve stylu železobetonových pěch. srubů.
- Střílny: na obdélníkovém plánu 2 v zaoblených výčnělcích v nárožích s palebními šipkami; na organickém 6 otvorů, kóty 1,25/1,70/1,70/1,25.
- Kóty (výběr čitelných): celková délka organického **22,00**; hloubka obdélníku **6,40**; místnosti 2,40; pasy 2,55; sekce 7,80 / 2,25 / 4,00; stěny 20/30 [cm?]; schodiště uprostřed mezi Ma; kuchyň/technika neoznačeny jednoznačně.
- Razítko/měřitko/nadpis NEčitelné (crops přes /tmp/to1-c0..c2, /tmp/to2-c0..c2 — uložené crops ve /tmp, při další práci vyrobit znovu z originálu).

## Interpretace — PROČ to Vilda poslal (hypotézy, ROZHODNOUT)
1. **A-180** = pěchotní srub (naš pilotní model, engine je jen korpus+střílny+meziprostor) → ukázka **VNITŘNÍ DISPOZICE** pro budoucí vnitřek A-180.
2. **C-180** (Vranov, souvislá štěrbina — právě stavím) → ukázka vnitřního řešení pro C-180.
3. **T-S 20** (čekající validace v TODO) → podklad pro nový objekt v katalogu.
4. Jen ilustrační „ukázka“ pro kontext tvrzového objektu v repu.

## TODO
1. Otevřít otázku s Vildou: ke kterému objektu podklad patří (A-180 / C-180 / T-S 20?) a jakou úlohu s ním chce (stavit vnitřek? modelovat plán?).
2. Kalibrované čtení kót z originálů (1600px výřezy po 8, crop s 2× zoomem do /tmp).
3. Pokud = A-180/C-180: návrh rozhraní vnitřních prostor v engine (koridor + místnosti + schodiště) PŘED kódem — dle pravidel repo (prameny primární, [≈] čtení s kalibrací).
