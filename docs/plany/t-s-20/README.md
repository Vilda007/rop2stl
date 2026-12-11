# Plán T-S 20 "Pláň" — původní nákresy (dokumentace)

Zdroj: nákresy zaslané Vildou 11. 12. 2026 (zdrojový web OPEVNENI.CZ, dle vodoznaku). Uložil Klepeto.
Objekt katalogu: `data/opevneni-cz-to-clean.json` id=472 (T-S 20, Izolovaný pěchotní srub oboustranný, odolnost II, ŽSV V. Náchod / podúsek Zbečník, gps_wpt T20; objekt „Pláň").

## Uložené nákresy

| Soubor | Rozměry | Obsah |
|---|---|---|
| `horni-patro.png` | 834×587 | Půdorys horního (bojového) patra — list 205, měřítko 1:100, 21.1.2007 (kreslil L. Čermák); re-drawn z vzorového výkresu (archiv 1937), doplněno podle vlastního měření (T 205) |
| `dolni-patro.png` | 1113×746 | Půdorys dolního patra — list 206, měřítko 1:100, 24.11.2007 (kreslil L. Čermák); doplněno podle vlastního měření z vzorového výkresu P-9 (22.11.1937) |
| `rezy.png` | 978×471 | ŘEZ I–I' a ŘEZ II–II' — list P 13, měřítko 1:100, kreslil Gregar (archivní, 1990) |

## Přepis z výkresů (view_image, 11. 12. 2026; NEČITELNÉ = vyžaduje podklad ve vyšším rozlišení)

- Horní patro (zkratky): Zp, Upd2, Svd(Sv4), N3, Zk, Md4, N4, SV, T/SAS; kóty střílen: 2× 15/10, 4× 12/15, 2× 15/20, 10/20 (šířky/výšky střílen; 15×20 cm = standard kulometné střílny, 10×20 = LK); 3 zvonové konstrukce (Zk/Zp/Zk), střední schodiště.
- Dolní patro (zkratky): Gr, A, F, B, L, WC, Tz+R, Up6/pd3/mch1, Umch14, 0, P; bez kót (šířky jen graficky v měřítku).
- Řezy (nadmořské kóty): terén 574,17–574,44; koruna betonu ~572,57; vnitřní úrovně 571,43 / 565,77 / 564,17 / 560,53 → objekt ~3,6 m pod terénem; úhly střílen NEČITELNÉ.
- Poznámka: uvedené zkratky a číslice čten z nákresu modelou (vision), nikoliv z kalibrovaného měření — pro geometrii je potřeba ověření ve vyšším rozlišení.

## Vázba na model

Odpovídající engine: `web/js/engines/to-srub.js` (TO pěchotní srub, dvoupatrový — půdorysy obou pater v SVG výkresu od commitu této zprávy).
