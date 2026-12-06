<?php header("X-Powered-By:"); ?>
<?php
// Detail karta objektu — data v11 (SDD specs/a-180-v11/) — profil z scad/ropik-a.scad
$objects_db = array(
  'a-180' => array(
    'title' => 'LO vz. 37 — typ A, varianta A-180',
    'subtitle' => '„řopík" · lehké opevnění nového typu · 1937–1938',
    'tags' => array('LO vz. 37', 'typ A', 'A-180', 'odolnost I', 'boční palba', 'v11'),
    'status' => 'ready',
    'desc' => 'Nejrozšířenější československý pevnostní objekt — cca 85 % všech postavených řopíků patří k typu A. Dvě střelecké místnosti s bočními střílnami pro těžký kulomet vz. 37 (ZB-53); palba vede podél linie, nikoli čelně. Číslo varianty = rozevření os střílen (A-180 = 180°, osy kolineární).',
    'posadka' => '7 mužů (velitel, 2 střelci, 2 nabíječi, 2 pozorovatelé/spojaři)',
    'vyzbroj' => '2× TK vz. 37 (ZB-53), LK vz. 26, pušky vz. 24',
    'variants' => array(
      array('A-120', '7,70', '', false),
      array('A-140', '6,95', '', false),
      array('A-160', '7,40', 'KST: 6,93', false),
      array('A-180', '8,70', 'tento model (v11)', true),
      array('A-200', '8,40', '', false),
      array('A-220', '8,70', '', false),
    ),
    'dims' => array(
      array('Čelo — rovná část', '6,00 m', 'mezi rohovými ústími [ZDENK-vid ≈]'),
      array('Rozsah přes rohová ústí', '8,70 m', 'kótováno na výkresu [DENK]; tipy ústí ~0,6 m za čelem [ZDENK-px]'),
      array('Hloubka bloku (čelo→týl)', '3,45 m', '[DENK] — konflikt: REF tiskovka 5,30 m (deformovaná), ropiky.cz schemat 6,5 m — uváděny'),
      array('Týlní stěna', '7,40 m', '[ZDENK-px ≈] — konflikt: REF „rovný týl" 3,98 m (tvar kotvovky)'),
      array('Výška celkem', '3,45 m', '0,50 + 2,15 + 0,80 [DENK výkres]; REF model 2,76 m = zploštělá podoba'),
      array('Podkladní deska', '0,50 m', '[DENK; KST 0,60 ≈]'),
      array('Světla výška interiéru', '2,15 m', '[DENK]'),
      array('Strop (oddělávací deska)', '0,80 m', 'provedení: zeslabené 0,60 / normální 0,80 / zesílené 1,20 m [DENK]'),
      array('Vchod', '0,65 × 1,40 m průchod', '[DENK] v meziprostoru (koridor 0,65 × 0,50 vysunutý za týl)'),
      array('Střílny', '2× 0,30×0,30 m, spodek 1,00 m nad podlahou', 'v bočnicích y=1,95 od čela; osy kolineární (180°), kužel 60° hor. / ±20° vert. [≈; KST 0,20×0,20 — konflikt]'),
      array('Napojení střechy', 'bullnose: skok 3,45→3,11 m přes 0,85 m', 'zaoblené, bez ostré hrany [ZREF poměr 0,27/2,76; KST r=60 cm ≈]'),
    ),
    'provenance' => 'Prameny v11: (1) Denkschrift OKH 1941 — plán A-180 s rozměry (čelo 8,70 /
    hloubka 3,45 / stěny / vchod), pixlově měřen a kalibrován; (2) typový list s řezy
    (lehke-opevneni-vsemily.cz) — půdorys, řezy, kužely 60°/±20°; (3) KST A140Z rezy — střecha
    zaoblená (r=60), interiér 2,15; (4) referenční STL makerworld 769524 — POUZE poměr bullnose
    střechy (tvar zploštělý a hloubkově deformovaný, jinak nevalidní pro půdorys). Katalogová
    označení [ZDENK]/[ZDENK-px]/[ZKST]/[ZREF] podle původu; konflikty uváděny, nevybírány.
    Korekci v10→v11 zadal Vilda 6.12.2026 (půdorys A-180 = osy střílen 180°; střecha bez ostré hrany).',
  ),
  // další objekty později
);
$id = isset($_GET['id']) ? $_GET['id'] : 'a-180';
$obj = isset($objects_db[$id]) ? $objects_db[$id] : null;
if (!$obj) { http_response_code(404); echo "<h1>404 — objekt nenalezen</h1>"; exit; }
$obj['svg'] = <<<SVG
      <svg viewBox="0 0 320 268" role="img" aria-label="Půdorys A-180 v11 — dle Denkschriftu (osy střílen 180°)">
        <path d="M249.7,218.0 L282.0,214.9 L285.0,211.8 L287.9,208.6 L289.3,205.5 L289.9,202.4 L290.0,199.3 L289.7,196.1 L289.3,193.0 L285.9,189.9 L280.8,186.8 L275.3,183.6 L272.4,180.5 L271.7,177.4 L271.8,174.2 L273.4,171.1 L273.4,168.0 L273.5,164.9 L273.9,161.7 L273.7,158.6 L273.3,155.5 L272.6,152.4 L271.6,149.2 L270.1,146.1 L270.4,143.0 L270.6,139.8 L270.6,136.7 L270.6,133.6 L270.6,130.5 L270.6,127.3 L270.6,124.2 L270.6,121.1 L270.6,118.0 L270.6,114.8 L49.4,118.0 L49.4,121.1 L49.4,124.2 L49.4,127.3 L49.4,130.5 L49.4,133.6 L49.4,136.7 L49.4,139.8 L49.6,143.0 L49.9,146.1 L48.4,149.2 L47.4,152.4 L46.7,155.5 L46.3,158.6 L46.1,161.7 L46.5,164.9 L46.6,168.0 L46.6,171.1 L48.2,174.2 L48.3,177.4 L47.6,180.5 L44.7,183.6 L39.2,186.8 L34.1,189.9 L30.7,193.0 L30.3,196.1 L30.0,199.3 L30.1,202.4 L30.7,205.5 L32.1,208.6 L35.0,211.8 L38.0,214.9 Z" fill="rgba(217,164,65,.08)" stroke="#d9a441" stroke-width="2.5" stroke-linejoin="round"/>
        <!-- meziprostor (vchodový koridor) vysunutý za týlní stěnu -->
        <rect x="150.3" y="114.8" width="19.4" height="15.4" fill="rgba(217,164,65,.08)" stroke="#d9a441" stroke-width="2"/>
        <!-- střílny v bočnicích, y=1,95 m od čela; osy kolmé = 180° -->
        <rect x="269.9" y="164.2" width="5" height="-9.0" fill="#12151a" stroke="#6b8cae" stroke-width="1.2"/>
        <rect x="45.1" y="164.2" width="5" height="-9.0" fill="#12151a" stroke="#6b8cae" stroke-width="1.2"/>
        <!-- osy střílen: kolineární (180°), vějíř 60° -->
        <line x1="274" y1="160" x2="314" y2="160" stroke="#6b8cae" stroke-width="1" stroke-dasharray="4,3"/>
        <line x1="46" y1="160" x2="6" y2="160" stroke="#6b8cae" stroke-width="1" stroke-dasharray="4,3"/>
        <text x="316" y="157" text-anchor="end" fill="#6b8cae" font-size="9">osa 60°→</text>
        <text x="160" y="154" text-anchor="middle" fill="#6b8cae" font-size="10">← 180° →</text>
        <!-- vchodové dveře v tílní stěně -->
        <rect x="150.3" y="109.8" width="19.4" height="5" fill="#12151a" stroke="#e8e6e3" stroke-width="1.2"/>
        <text x="160" y="20" text-anchor="middle" fill="#c96a5a" font-size="11">▼ NEPŘÍTEL — čelo 8,70 m (rovná část 6,0 + rohové ústí R 1,35)</text>
        <text x="290" y="199.462" text-anchor="middle" fill="#d9a441" font-size="9" transform="rotate(90 290 199.462)">ÚSTÍ — 8,70 m (tipy ~0,6 m za čelem) [ZDENK]</text>
        <text x="160" y="248" text-anchor="middle" fill="#9aa3af" font-size="11">TÝL 7,40 m [ZDENK-px] · MEZIPROSTOR 0,65×0,50 · VCHOD 0,65×1,40</text>
        <text x="160" y="262" text-anchor="middle" fill="#9aa3af" font-size="11">hloubka bloku 3,45 m [DENK] · střílny y=1,95 (≈1,5 od týlu), spodek 1,00 m nad podlahou [≈]</text>
      </svg>
      <p class="plan-cap">Půdorys v11 — čten z Denkschriftu A-180 (rozměry na výkresu: čelo 8,70 /
      hloubka 3,45 / stěny 0,80+0,50 / vchod 0,65), pixlově měřen a vyhlazen (tools/gen-profile2.py).
      Oproti v10: tvar dle výkresu (ne „kotel" tiskovky), střílny v bočnicích s kolineárními osami
      (180°), meziprostor vysunut, střecha se zaobleným napojením (bullnose).</p>
SVG;
?>
<!DOCTYPE html>
<html lang="cs">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title><?php echo $obj['title']; ?> — ŘOP Katalog</title>
<meta name="description" content="<?php echo $obj['subtitle']; ?> — rozměry dle Denkschriftu 1941 s proveniencí, půdorys v11 (osy střílen 180°), interaktivní 3D náhled a parametrický model pro 3D tisk.">
<link rel="stylesheet" href="style.css">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
</head>
<body>
<header class="site-header">
  <div class="wrap">
    <a href="index.php" class="brand">ŘOP<span>Katalog</span></a>
    <nav class="main-nav">
      <a href="index.php">Katalog</a>
      <a href="index.php#o-katalogu">O katalogu</a>
      <a href="preview-a180.html">3D náhled ↗</a>
      <a href="https://github.com/Vilda007/rop2stl" target="_blank" rel="noopener">GitHub ↗</a>
    </nav>
  </div>
</header>

<main>
<section class="obj-hero">
  <div class="wrap">
    <p class="crumb"><a href="index.php">Katalog</a> / LO vz. 37 / typ A / <strong>A-180</strong></p>
    <h1><?php echo $obj['title']; ?></h1>
    <p class="subtitle"><?php echo $obj['subtitle']; ?></p>
    <div class="obj-tags">
      <?php foreach ($obj['tags'] as $t):
        $accent = ($t === 'A-180') ? ' tag-accent' : ''; ?>
        <span class="tag<?php echo $accent; ?>"><?php echo $t; ?></span>
      <?php endforeach; ?>
    </div>
  </div>
</section>

<div class="wrap obj-layout">

  <!-- LEVÝ SLOUPEC -->
  <div>
    <div class="panel">
      <h2>Rozměry <span class="hint">— primární prameny + provenience</span></h2>
      <table class="dims">
        <tr><th>Parametr</th><th>Hodnota</th><th>Poznámka</th></tr>
        <?php foreach ($obj['dims'] as $d): ?>
        <tr>
          <td><?php echo $d[0]; ?></td>
          <td class="num"><?php echo $d[1]; ?></td>
          <td style="color:var(--text-dim);font-size:.82rem"><?php echo $d[2]; ?></td>
        </tr>
        <?php endforeach; ?>
      </table>
      <p class="dim-note">⚖ <?php echo $obj['provenance']; ?></p>
    </div>

    <div class="panel" style="margin-top:22px">
      <h2>Varianty typu A <span class="hint">— rozevření os střílen</span></h2>
      <table class="variants">
        <tr><th>Varianta</th><th>Šířka v ústí</th><th></th></tr>
        <?php foreach ($obj['variants'] as $v): ?>
        <tr<?php if ($v[3]) echo ' class="hl"'; ?>>
          <td><?php echo $v[0]; ?></td>
          <td class="num"><?php echo $v[1]; ?> m</td>
          <td style="color:var(--text-dim);font-size:.82rem"><?php echo $v[2]; ?></td>
        </tr>
        <?php endforeach; ?>
      </table>
      <p class="dim-note">Číslo varianty = úhel mezi osami střílen. Šířky dle Denkschriftu (max.
      přes ústi); konflikt A-160 uváděn. Profil měřen na A-180; ostatní varianty = laterální poměr [≈].</p>
    </div>

    <div class="panel" style="margin-top:22px">
      <h2>Popis objektu</h2>
      <p style="color:var(--text-dim);font-size:.95rem"><?php echo $obj['desc']; ?></p>
      <div class="spec-grid" style="margin-top:1rem">
        <div class="spec"><div class="k">Posádka</div><div class="v">7 mužů</div></div>
        <div class="spec"><div class="k">Vybudováno</div><div class="v num">9 632</div></div>
        <div class="spec"><div class="k">Výzbroj</div><div class="v" style="font-size:.85rem">2× TK ZB-53<br>LK vz. 26</div></div>
        <div class="spec"><div class="k">Betonáž</div><div class="v" style="font-size:.85rem">monolitická<br>24–30 h</div></div>
        <div class="spec"><div class="k">Cena (1938)</div><div class="v num">120–150 tis.</div></div>
      </div>
      <p class="dim-note"><?php echo $obj['posadka']; ?> · <?php echo $obj['vyzbroj']; ?></p>
    </div>
  </div>

  <!-- PRAVÝ SLOUPEC -->
  <div>
    <div class="panel plan-box">
      <h2>Půdorys <span class="hint">— v11, dle Denkschriftu</span></h2>
<?php echo $obj['svg']; ?>
    </div>

    <div class="panel" style="margin-top:22px">
      <h2>Interaktivní 3D náhled <span class="hint">— otáčej, kóty, oddělávací střecha</span></h2>
      <iframe src="preview-a180.html" loading="lazy" style="width:100%;height:480px;border:1px solid #2a3038;border-radius:10px;background:#12151a" title="3D náhled A-180"></iframe>
      <p class="dim-note">V plné obrazovce: <a href="preview-a180.html" style="color:var(--accent)">preview-a180.html ↗</a> · model 1:87, kóty s proveniencí, režimy složeno/prohlídka/střecha mimo.</p>
    </div>

    <div class="panel" style="margin-top:22px">
      <h2>Model pro 3D tisk <span class="hint">— generovaný, watertight</span></h2>
      <p style="color:var(--text-dim);font-size:.92rem">
        Korpus (stěny+dutina, otvory) ze SCAD; střecha = bullnose loft (gen-profile2).
        Ready-to-print 1:87 bez podpor (printcheck OK, bridge ≤ 16 mm):
      </p>
      <div class="print-cmd"><span class="c"># korpus A-180 1:87</span>
openscad -o renders/korpus-v11.stl -D 'part="korpus"' scad/ropik-a.scad
python3 tools/gen-profile2.py roof   <span class="c"># střecha (loft zaoblené hrany)</span></div>
      <p style="color:var(--text-dim);font-size:.85rem">
        Měřítka: <span class="tag">1:87 H0</span> <span class="tag">1:144 N</span>
        <span class="tag">1:72</span> <span class="tag">1:48</span> <span class="tag">1:35</span>
      </p>
      <ul class="dl-list">
        <a href="ropik-a.scad" download>⬇ ropik-a.scad (v11 — parametry + profil)</a>
        <a href="korpus-a180-1_87.stl" download>⬇ korpus-a180-1_87.stl (1:87, hotové k tisku)</a>
        <a href="strecha-a180-1_87.stl" download>⬇ strecha-a180-1_87.stl (bullnose, oddělávací)</a>
        <a href="https://github.com/Vilda007/rop2stl" target="_blank" rel="noopener">⟶ GitHub repozitář (privátní)</a>
      </ul>
    </div>

    <div class="panel" style="margin-top:22px">
      <h2>Historie modelu <span class="hint">— tvarové iterace</span></h2>
      <table class="variants">
        <tr><th>Verze</th><th>Tvar</th><th>Zdroj opravy</th></tr>
        <tr><td class="num">v1–v3</td><td>lichoběžník</td><td>ropiky.cz SVG (schemat)</td></tr>
        <tr><td class="num">v4–v5.2</td><td>chevron + křídla</td><td>KST A160Z</td></tr>
        <tr><td class="num">v7</td><td>wide-arrow</td><td>fotodok. Vilda (8 snímků)</td></tr>
        <tr><td class="num">v8.3</td><td>fit na REF STL</td><td>řezová analýza (0,33 m)</td></tr>
        <tr><td class="num">v8.4–v8.5</td><td>čelo s ušima, úzký týl</td><td>Vilda 10:59 / 11:22</td></tr>
        <tr class="hl"><td class="num">v9</td><td>půdorys-kotel</td><td>Vilda 20:41 (bottom view)</td></tr>
        <tr class="hl"><td class="num">v10</td><td>kotel — profil z REF STL</td><td>deterministická měření, odchylka 0,02 m</td></tr>
        <tr class="hl"><td class="num">v11</td><td>Denkschrift půdorys + bullnose střecha</td><td>Vilda 6.12. korekce (osy 180°, výkresy DENK+KST)</td></tr>
      </table>
    </div>

    <div class="panel" style="margin-top:22px">
      <h2>Ovládání a výcvik</h2>
      <p style="color:var(--text-dim);font-size:.9rem">
        Cvičení posádek probíhalo zpravidla jednou měsíčně; ve zvýšené pohotovosti (od května 1938)
        byly posádky v kritických úsecích trvale ubytovány v objektech. Při palbě z TK vz. 37
        překračoval hluk uvnitř <strong>140 dB</strong>; bez komínku na odvod prachových plynů
        by obsluha rychle ochlásly.
      </p>
    </div>
  </div>
</div>
</main>

<footer class="site-footer">
  <div class="wrap">
    <p>ŘOP Katalog · <a href="https://klepeto.kuzelovi.cz">klepeto.kuzelovi.cz</a> · data z dobových pramenů · <a href="https://github.com/Vilda007/rop2stl">GitHub</a></p>
    <p class="fine">Historický a technický projekt — modely nejsou hračky. Používání dat s uvedením pramenů.</p>
  </div>
</footer>
</body>
</html>
