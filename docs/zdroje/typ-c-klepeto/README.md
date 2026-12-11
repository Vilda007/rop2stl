# LO vz.36/vz.37 typ C (C1/C2/C3) — podklady od Vildy (11.12.2026 21:08)

Vilda poslal 3 soubory bez textu („Typ C -“) = architektonický list se 3 řezy + 2 fotky
realného objektu. Ingestováno 11.12.2026 ~21:20, zatím NEVYHODNOCENA definitivní oprava.

## Soubory
| Soubor | Rozměry | Obsah ([≈] read modelem) |
|---|---|---|
| `typ-c-01.png` | 1600×1706 | List „řezy C1, C2, C3“: C1/C2 = zrcadlená dvojice svislých řezů se šikmou stěnou a kónickou 60° střílnou nahoře; C3 = širší čelní (transversální) řež celé objektu. Razítko/měřitko NEčitelné. |
| `typ-c-02.png` | 1100×731 | Foto: betonový objekt v lese, **JEDNA úzká VYSOKÁ svislá střílna** v čele (LO vz.36/37 typ C). |
| `typ-c-03.png` | 1100×731 | Foto: tentýž/obdobný objekt z jiného uhlu — vchod/prohlédnutelný prostor. |

## Čtení listu (2× nezávislé; [≈] — vize na kótách nespolehlivá)
**Řezy C1/C2 (zrcadla):** 3,10 (výška/„levá“) · 2,30 (vnitřní/„pravá“) · 1,80 (šířka vnitřního) · 0,40 (tloušťky stěn ×2) · 0,50/0,60 (zkosení/rozměry kroku) · 60° (střílna) · střílna nahoře profilu, 2 kroky. Vchod: C1 vlevo / C2 vpravo (odpovídá našim C1/C2!).
**Řež C3 (přes objekt):** ~4,75×3,85 · stropnice 0,60–0,90 · boční stěny 0,80 · vnitřní výška ~2,95 · podlaha/práh 0,50–0,65 · střílna 2 kroky s 60°.
**Pixel-tělesa (numpy):** C3 bbox 582 px š. × 494 px v.; C1 šířka 492 px (nejširší řádek = vějíř 60° nahoře). Kalibrace k C1 (3,10 = vodorovně → 159 px/m) dává C3 ≈ **3,66 m** š. × 3,11 m v. — kóty 4,75/3,85 se tedy nekalibrují na shodné měřítko; buď má C3 jiné měřítko, nebo [≈] čtení přehání. **Nezlepeno — vyžaduje kalibrované čtení.**

## Srovnání s naším modelem (web/js/engines/lo37-c.js)
Naše typ C [DENK lo37-typ-c-d.jpg + ropiky + prazskacara]: wBody **2,60** × dBody 2,30 × dTotal **3,10** · wInt **1,80** × dInt **1,40** · hFloor 0,40 · hInt **1,95** · hTotal 2,74 · střílna: 60° cone, 4 kroky (0,64/0,48→0,17/0,15), z = 1,68, outerW 0,72 × outerH 0,56 → **PLOCHO-ŠIROKÝ krokovaný profil**.
Rozpory k listu/fotkám:
1. **C3 řež: ~2,9–3,0 m vnitřní / ~3,7×3,1–4,75×3,85 celkové** vs. naše 2,60×2,30×3,10 (vnitřní 1,80×1,40) → **náš typ C je zjevně menší než objekt na listu** (nebo C3 = jiná varianta/typ; vize nejde rozhodnout).
2. **Střílna na fotkách = úzká VYSOKÁ svislá štěrbina**, náš model = široká plochá 0,72×0,56 → **tvar střílny pravděpodobně špatně** (má odpovídat kónickým 60° řežům na listu).
3. C1/C2 kóty 3,10/2,30/1,80/0,40 odpovídají našemu engine ✓ (vchod vlevo/vpravo ✓).

## Archivní kontext
VUA karton 587 (LO vz.36): 587-01 C1 + 587-02 C2 = **JEN armaturní listy 0816–0824** (vrstvy „a“–„n“, řezové tabulky; 0818a/b/c + 0819–0824 ověřeno: tabulky/schéma ohybů, č. A.12–A.16, razítko „Velitelství III. sboru“, 1937/1939). **Pólotní plán/rezy s kótami v archivním stažení nejsou** — výkres od Vildy = zjevně ten chybějící architektonický list. Foto objektu = realný vz.36/37 typ C (úzká vysoká střílna) — jiný objekt než C-180 (Vranov, široká panóramová štěrbina) i jiný než C-1/C-2 malý čelní z ropiky.

## TODO
1. Kalibrované čtení kót z listu (cíl: C3 – celková šířka/ výška, tloušťky, výška otvoru, profil střílny).
2. Ověřit proti fotkám: výška střílny nade podlahou, tvar (úzká vysoká), počet kroků.
3. Rozhodnout s Vildou: přepis lo37-c.js (tvar střílny + rozměry) — zásah po pokynu, QA qa-lo-all (obsazuje LO37-C?).
