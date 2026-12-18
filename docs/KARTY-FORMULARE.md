# Karty, formuláře (hlášení chyb + návrhy objektů) a nomenklatura

Stav 17.12.2026. Vztahuje se na web `/rop` (klepeto.kuzelovi.cz, hosting don.cz, PHP 4.3.8 — viz skill `klepeto-web-deploy`).

## Nomenklatura objektů

- **ID = `<lokalita>-<éra><nn>-<slug>`** pro cizí objekty: `hel-h01…h11` (polské 1920–39), `hel-n01…n09` (německé 1939–45), `hel-v01…v04` (povojenné 1945+).
- **České objekty = oficiální evidenční označení**, kartové ID `to-<id opevneni.cz>` (provenienční, stabilní — např. `to-451` = T-S 1a).
- **Regiony = geografie** (`cs-1935-1938`, `cs-povalecne`, `pl-hel`, `zahranicni` zůstává fallback), **kategorie = typ** (u cizích: `bat-nadbrezne`, `bunkry-stanoviska`, `podpurne-infra`, `moderni-systemy`).
- Status karty: `ready` (3D generátor) → `docs` („Dokumentováno — 3D v přípravě“; informační karta) → `data`/`soon`/`planned` dle dotazu. `readySlugs` v qa-viewer bere POUZE `ready` — informační karty QA neovlivní.

## Registr TO (registr-to.php)

- `web/data/to-index.json` (generátor `tools/to-index.py` ze `data/opevneni-cz-to.json`, **602 objektů**; 355 záznamů bez jmena = navigační uzly ŽSV — NEJSOU objekty a karty z nich se NEgenerují; 355 junk karet smazáno 18.12.2026 repa/mirror/FTP, catalog 1003→648).
- Sloupce: jmeno (T-S…) + odolnost/typ · ŽSV-podúsek · stav (canonical: Nezad n→Nezadáno, Zru en→Zrušeno, Zni en→Zničeno, 'Deska / V ko'→'Deska / Výkop' — zdrojová data mají oříznuté diakritiky) · napojení/tvrz · výkresy (Zoomify `opevneni.cz/asp/vykres.asp?id=`) · vazby: `karta ▸` (to-<id>; 4 výjimky SKIP_MAP → to-ks-14 / to-ts-20 / to-mjs-13a / to-stm-s33).
- Filtry ŽSV/stav/odolnost/S 3D modelem + full-text; stránkování 25; hover highlight.

## Sub-hlavička registrů (18.12.2026, Vilda: „nadpis rozbíjí hlavičku")

- Kanonický pattern: `.site-header` nese JEN nav; h1 + popis + meta (`r-meta`/`t-meta`) v `<div class="page-subhead"><div class="wrap">…` pod headerem (CSS inline v obou stránek) — sub-CSS `.page-subhead` (1.15rem h1, .85rem desc).

## Registr ŘOPíků (ropiky.php)

- `web/ropiky.php` + `web/data/ropiky-index.json` (generátor `tools/ropiky-index.py` ze `data/ropiky-net-objekty-clean.json`, 12 695 sledů).
- Řada karet na vyžádání (Vilda řekne konkrétní sled) — ID konvence `lo-<ropeiky id>` (např. `lo-1075718531`), data file `web/data/objects/lo-<id>.json`, katalog entry region `cs-1935-1938`, kategorie `lo-vz-37`, status `docs`. NEDÁVAT do katalogu hromadně (UX + velikost).
- Modelová vazba: **konkrétní typ** (Vilda 18.12.: „odkaz na model z registru jde na konkrétní model — např. A-160 Z → `objekt.php?id=a-160&prov=Z`“): A-120/140/160/180/200/220 → vlastní karty `a-<size>&prov=<N/Z>`; generické A→a-180 (až s prov); B→lo37-b, C→lo37-c, D→lo37-d, E→lo37-e, vz. 36→lo-vz-36 (prov N/Z dle záznamu); atypika (110-135, 150, (A-xxx), vel.st, Z1/Z2, G/H, ?) → lo37-atypy bez prov. Logika v `modelFor()` client-side (`js/ropiky-registry.js`).

## Generátory karet (opakovatelné, idempotentní)

| databáze | nástroj | výstup |
|---|---|---|
| `data/hel-opevneni.json` | `tools/hel-cards.py` | `web/data/objects/hel-*.json` + catalog entry |
| `data/opevneni-cz-to-clean.json` | `tools/to-cards.py` | `web/data/objects/to-<id>.json` + catalog entry |

Karta bez 3D = `engine: null` + PŮNNÝ `web/data/objects/<id>.json` (title/subtitle/desc/tags/specs/links); katalog entry bez data file = „Objekt nenalezen“ (známá chyba `cs-uz6`).

## Formuláře (hlášení chyb + návrhy)

- **Hlášení chyby** (jen objekty SE 3D modelem): formulář dole na kartě `objekt.php` (PHP vykresluje jen když data file má `"engine": "..."`), JS `js/hlaseni.js` → POST `formular-api.php`.
- **Návrh nového objektu**: modal „+ Přidat objekt“ na indexu; tlačítko **Odeslat návrh ke schválení** POSTuje na `formular-api.php` (lokální uložení zůstává).
- **Výpisy**: `chyby.php` (hlášky: #, objekt, oblast, co/jak, stav) a `navrhy.php` (navržené objekty: # + popis + stav) — obě `noindex`.

## API kontrakt (`formular-api.php`, pouze POST, JSON `{"status":"ok","n":"#NN"}` / `{"status":"err","msg"}`)

- Pole: `action` = `chyba|navrh`, `cid` (pro chybu = ID karty s engine; pro návrh = `navrh`), `token`, `ts0`, honeypot `web`.
- `token` = `substr(md5(salt|action|cid|Ymd), 0, 12)` — dení bucket; salt = `data/.ht-form-salt` (auto-create, `.ht-` prefix = Apache 403, `AllowOverride off`!). Kdyby salt chyběl, tvoří ho i `objekt.php`/`index.php` (jinak token mismatch).
- Validace: ID musí existovat jako data file s enginem (chyba); region/category whitelist (návrh); délky (co 15–3000, jak 5–3000/8 písmen, title 3–160, desc 10–2500); odkazy jen `https?://`, max 3 (injektáž `javascript:`/HTML odfiltrována).
- Anti-spam: honeypot (tichý „ok“ bez uložení), timing 4–86 400 s, rate limit 4 chyby/3 návrhy za 24 h per IP-hash (a 300 global; limity v `data/.ht-form-rl`).
- IP: `X-Real-IP` → `X-Forwarded-For` (první) → `REMOTE_ADDR` (reverse proxy!). Do DB se ukládá jen `substr(md5(salt|ip),0,10)`.

## DB na serveru (runtime, mimo repo!)

- `rop/data/.ht-chyby.ndjson` / `rop/data/.ht-navrhy.ndjson` — **NDJSON, pole oddělená `\x1F`** (jednoduchý parsovatelný formát bez json_encode v PHP 4.3.8), řádek 1 = pořadové číslo #N.
- chyby: `n, ts, iphash, cid, typ, co, jak, kontakt, stav`; návrhy: `n, ts, iphash, title, subtitle, desc, region, category, dims, links, stav`.
- stav: `čeká` → `zpracovává se` → `vyřízeno/opraveno` (chyby) / `zařazeno/zpracováno` (návrhy).

## Zpracovací workflow (redakce mimo web — Vilda/Klepeto, hlášky → issues repa)

1. Vilda: „zpracuj chybu #3“ / „zpracuj nově vložený objekt #5“.
2. Klepeto přes FTP (don/ftp.env) `RETR` odpovídající `.ht-*.ndjson` (lokální záloha dle skillu), najde řádek #N.
3. **Vytvoří issue v repu Vilda007/rop2stl** (REST API přes `git credential fill`, Basic auth — viz lekce lekce GitHub auth v MEMORY): title `Hlášení #N — <cid> — <typ>: <co krácené na ~80 znaků>`, body = kompletní hláška (co/jak/kontakt/datum/odkaz na kartu `https://klepeto.kuzelovi.cz/rop/objekt.php?id=<cid>`; u návrhů celý obsah návrhu). Labels: `web-report` + dle oblasti (`hlaseni-chyby` / `navrh-objektu`, případně `atyp`, `to`…). Issue = pracovní kus: fix commit reference + closed = vyřízeno.
4. Změní `stav` v NDJSON na `issue #<číslo>` (po uzavření issue `vyřízeno/opraveno`, u návrhů `zařazeno` až je objekt v katalogu), `STOR` zpět + SIZE/hash check; do deníku zapíše rozhodnutí.
5. Spam/vymazání: stav `vyřazeno (spam)` + smazat řádek dle situace; issue zavřít jako invalid.
4. Web se nikdy neaktualizuje přímo v data file mimo tento krok (jediné runtime soubory deploye).

## Bezpečnostní pravidla (platí pro OBĚ formuláře)

1. **Escape na výstupu**: vše renderované přes `htmlspecialchars($x, ENT_QUOTES)` (+`nl2br`); v JS `textContent`, nikdy innerHTML cizího textu.
2. **Input sanitizace**: control-bytes + `\x1F` z hodnot odstraněny; délkové limity; whitelisty ID/region/kategorie; odkazy jen http(s).
3. **Anti-spam**: honeypot + timing + denní token + per-IP limit; hlášky se objevují na `chyby.php`/`navrhy.php` — spam lze smazat v kroku zpracování.
4. **Souborová DB**: `.ht-` prefix = veřejně nečitelné (403) — ověřit po deployi; flock při appendu.
- **E-mailová notifikace** (17.12.2026, Vilda: „ať mi přijde hlášení na vilem@kuzelovi.cz“): po úspěšném uložení chyby/návrhu `fa_mail_notify()` — SMTP socket `mail.don.cz:25`, **plaintext AUTH LOGIN** (PHP4 nemá STARTTLS), From `klepeto@kuzelovi.cz`, To `vilem@kuzelovi.cz` (volitelně přepsat v `.ht-form-mail: MAIL_NOTIFY_TO`), Subject base64 UTF-8; best-effort (selhání pošty neblokuje uložení); credentials `data/.ht-form-mail` (MAIL_USER/MAIL_PASS/MAIL_NOTIFY_TO — 403 ověřeno 17.12.). Testovací čísla vymazávat z NDJSON i inboxu.
- **qmail 451 smtplf** (live 17.12.): DATA tělo musí mít VŠUDE CRLF — uživatelovo texty obsahují LF, proto fa_mail_notify normalizuje `str_replace("\r\n","\n") → str_replace("\n","\r\n")` + dot-stuffing. Bez toho mx vrátí `451 See pobox.com/~djb/docs/smtplf.html` (tiché selhání — proto tracer `data/.ht-maillog` do API).
- Doručovací latence z hostingu: mx.don.cz queue ~5–10 min (greylist/queue), 250 při přijetí ≠ doručeno; všechna zkušební čísla po ověření mazat i v `.ht-maillog` případě potřeby.
5. Po jakékoli změně endpointu: kompletní testovací matice (validní, XSS payload, honeypot, špatný token, cizí ID, délky, javascript: odkaz, ratelimit) — viz deník 17.12.2026.
