<?php header("X-Powered-By:"); ?>
<?php
// Detail karta objektu — data v10 (SDD specs/a-180-v10/) — profil z scad/ropik-a.scad
$objects_db = array(
  'a-180' => array(
    'title' => 'LO vz. 37 — typ A, varianta A-180',
    'subtitle' => '„řopík" · lehké opevnění nového typu · 1937–1938',
    'tags' => array('LO vz. 37', 'typ A', 'A-180', 'odolnost I', 'boční palba', 'v10'),
    'status' => 'ready',
    'desc' => 'Nejrozšířenější československý pevnostní objekt — cca 85 % všech postavených řopíků patří k typu A. Dvě střelecké místnosti s bočními střílnami pro těžký kulomet vz. 37 (ZB-53); palba vede podél linie, nikoli čelně. Číslo varianty = rozevření os střílen (A-180 = 180°).',
    'posadka' => '7 mužů (velitel, 2 střelci, 2 nabíječi, 2 pozorovatelé/spojaři)',
    'vyzbroj' => '2× TK vz. 37 (ZB-53), LK vz. 26, pušky vz. 24',
    'variants' => array(
      array('A-120', '7,70', '', false),
      array('A-140', '6,95', '', false),
      array('A-160', '7,40', 'KST: 6,93', false),
      array('A-180', '8,70', 'tento model (v10)', true),
      array('A-200', '8,40', '', false),
      array('A-220', '8,70', '', false),
    ),
    'dims' => array(
      array('Čelní okraj (zaoblený)', '7,56 m', 'šířka přes čelo na předním kraji [REF; stylizace makerworld]'),
      array('Kupola uší (max šířka)', '8,70 m @88 % hloubky', 'peak kupole; šířky variant [DENK]'),
      array('Rozvíření k ramenům', '7,44 m @30 %', 'konvexní rozvíření z týlu [REF]'),
      array('Zúžení těla', '6,72 m @72 %', 'plynulé kotle-úzké místo [REF]'),
      array('Týl (rovná hrana + vchod)', '3,98 m', 'ploché týlní cello; kotel se zužuje k základně [REF; Vilda 20:41]'),
      array('Hloubka', '5,30 m', '[REF] — konflikt: Denkschrift 3,45 m [DENK] vs ropiky.cz 6,5 m [ROPIKY.CZ] — uvádíme všechny tři'),
      array('Podlahová deska', '0,29 m', '[REF]'),
      array('Světla výška interiéru', '2,00 m', '[≈ REF 1,99; KST rezy k dotažení]'),
      array('Strop (oddělávací deska)', '0,80 m', 'provedení: zeslabené 0,60 / normální 0,80 / zesílené 1,20 m [DENK]'),
      array('Vchod', '0,65 × 1,40 m průchod', 'portálek 0,50 [DENK × W; REF top 1,37 ≈]'),
      array('Střílny', '0,30 × 0,28 m, spodek 1,00 m', 'za ušima, palba podél linie [≈; Vilda 11:22; REF stylizace ~0,5×0,55]'),
      array('Celková výška (s deskou)', '3,09 m', '0,29+2,00+0,80 [DENK složky]; REF model 2,76 m = stylizace'),
    ),
    'provenance' => 'Tvar doložen čtyřmi prameny: (1) referenční STL (Vilda/makerworld 769524) —
    řezová analýza, profil 0,02 m prům. odchylka; (2) fotodokumentace reálného objektu (Vilda,
    8 snímků 24.10.2026); (3) Denkschrift OKH 1941 (šířky variant); (4) KST AIVO03 typové výkresy
    (A160Z, A140Z ŘEZY 1-1′/11-11′). Konflikty pramenů jsou uváděné, ne vybráním: hloubka (5,30
    [REF] vs 3,45 [DENK] vs 6,5 [ropiky.cz schemat]); A-160 šířka (7,40 [DENK] vs 6,93 [KST]).
    Dřívější tvary (chevron v4/v5.2, wide-arrow křídla u předních rohů v7, konstantní tělo v8.x)
    korigovany — finální „kotel" potvrdil Vildův pohled zespodu (24.10., 20:41) a REF měření.',
  ),
  // další objekty později
);
$id = isset($_GET['id']) ? $_GET['id'] : 'a-180';
$obj = isset($objects_db[$id]) ? $objects_db[$id] : null;
if (!$obj) { http_response_code(404); echo "<h1>404 — objekt nenalezen</h1>"; exit; }
$obj['svg'] = <<<SVG
      <svg viewBox="0 0 320 260" role="img" aria-label="Půdorys A-180 v10 — tvar kotle (profil z REF STL)">
        <path d="M219.5,218.0 L219.4,214.8 L233.9,208.6 L247.6,202.4 L256.7,196.2 L262.5,190.0 L267.2,183.8 L270.3,177.6 L271.3,171.4 L271.1,165.2 L270.4,159.0 L269.3,152.8 L268.2,146.6 L267.1,140.3 L266.0,134.1 L264.9,127.9 L263.8,121.7 L262.7,115.5 L261.6,109.3 L260.5,103.1 L273.9,96.9 L285.0,90.7 L288.9,84.5 L290.0,78.3 L289.0,72.1 L285.3,65.9 L273.0,59.7 L47.0,59.7 L34.7,65.9 L31.0,72.1 L30.0,78.3 L31.1,84.5 L35.0,90.7 L46.1,96.9 L59.5,103.1 L58.4,109.3 L57.3,115.5 L56.2,121.7 L55.1,127.9 L54.0,134.1 L52.9,140.3 L51.8,146.6 L50.7,152.8 L49.6,159.0 L48.9,165.2 L48.7,171.4 L49.7,177.6 L52.8,183.8 L57.5,190.0 L63.3,196.2 L72.4,202.4 L86.1,208.6 L100.6,214.8 Z" fill="rgba(217,164,65,.08)" stroke="#d9a441" stroke-width="2.5" stroke-linejoin="round"/>
        <!-- střílny — otvory ve stěně ZA ušima (palba podél linie) -->
        <rect x="71.8" y="107.4" width="6" height="9.0" fill="#12151a" stroke="#6b8cae" stroke-width="1.2"/>
        <rect x="248.2" y="107.4" width="6" height="9.0" fill="#12151a" stroke="#6b8cae" stroke-width="1.2"/>
        <!-- vchod + portálek v týlu -->
        <rect x="150.3" y="212.0" width="19.4" height="9.5" fill="#12151a" stroke="#e8e6e3" stroke-width="1.2"/>
        <text x="160" y="20" text-anchor="middle" fill="#c96a5a" font-size="11">▼ NEPŘÍTEL — čelní okraj (zaoblený) + kupola UŠÍ</text>
        <text x="290" y="78.36700000000002" text-anchor="middle" fill="#d9a441" font-size="9" transform="rotate(90 290 78.36700000000002)">UŠI — max 8,70 m [DENK]</text>
        <text x="160" y="236" text-anchor="middle" fill="#9aa3af" font-size="11">TÝL 3,98 m [REF] · VCHOD 0,65×1,40 + portálek 0,50</text>
        <text x="318" y="189.595" fill="#6b8cae" font-size="9" transform="rotate(90 318 189.595)">rozvíření 7,44 @30% → zúžení 6,72 @72% [REF]</text>
      </svg>
      <p class="plan-cap">Půdorys v10 „kotel" — profil DETERMINISTICKY generován z REF STL
      (tools/gen-profile.py; řezová odchylka 0,02 m). Kuželovité rozvíření po ramena,
      plynulé zúžení, kupole uší u čelo s max 8,70 m; rovný týl 3,98 m s vchodem.
      Profil je měřený na A-180; ostatní varianty = laterální poměr dle Denkschriftu [≈].</p>
SVG;
?>
<!DOCTYPE html>
<html lang="cs">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title><?php echo $obj['title']; ?> — ŘOP Katalog</title>
<meta name="description" content="<?php echo $obj['subtitle']; ?> — rozměry s proveniencí, půdorys-kotel, interaktivní 3D náhled a parametrický model pro 3D tisk.">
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
        <tr><th>Varianta</th><th>Šířka v ústí (ušima)</th><th></th></tr>
        <?php foreach ($obj['variants'] as $v): ?>
        <tr<?php if ($v[3]) echo ' class="hl"'; ?>>
          <td><?php echo $v[0]; ?></td>
          <td class="num"><?php echo $v[1]; ?> m</td>
          <td style="color:var(--text-dim);font-size:.82rem"><?php echo $v[2]; ?></td>
        </tr>
        <?php endforeach; ?>
      </table>
      <p class="dim-note">Číslo varianty = úhel mezi osami střílen. Šířky dle Denkschriftu (max. přes uši);
      konflikt A-160 uváděn. Profil měřený na A-180; ostatní varianty = laterální poměr [≈].</p>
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
      <h2>Půdorys <span class="hint">— v10, profil z REF STL</span></h2>
<?php echo $obj['svg']; ?>
    </div>

    <div class="panel" style="margin-top:22px">
      <h2>Interaktivní 3D náhled <span class="hint">— otáčej, kóty, oddělávací střecha</span></h2>
      <iframe src="preview-a180.html" loading="lazy" style="width:100%;height:480px;border:1px solid #2a3038;border-radius:10px;background:#12151a" title="3D náhled A-180"></iframe>
      <p class="dim-note">V plné obrazovce: <a href="preview-a180.html" style="color:var(--accent)">preview-a180.html ↗</a> · model v měřítku 1:87, kóty s proveniencí, režimy složeno/prohlídka/střecha mimo.</p>
    </div>

    <div class="panel" style="margin-top:22px">
      <h2>Model pro 3D tisk <span class="hint">— OpenSCAD, parametrický</span></h2>
      <p style="color:var(--text-dim);font-size:.92rem">
        Oddělávací střecha (prohlídka interiéru), varianta/měřitko/provedení parametry.
        Ready-to-print 1:87 bez podpor (printcheck OK):
      </p>
      <div class="print-cmd"><span class="c"># korpus A-180 1:87</span>
openscad -o korpus-a180-1_87.stl \
  -D "scale_denom=87" -D "part=0" -D "variant=180" ropik-a.scad

<span class="c"># střecha A-180 1:87</span>
openscad -o strecha-a180-1_87.stl \
  -D "scale_denom=87" -D "part=1" -D "variant=180" ropik-a.scad</div>
      <p style="color:var(--text-dim);font-size:.85rem">
        Měřítka: <span class="tag">1:87 H0</span> <span class="tag">1:144 N</span>
        <span class="tag">1:72</span> <span class="tag">1:48</span> <span class="tag">1:35</span>
        · Provedení: zeslabené / normální / zesílené
      </p>
      <ul class="dl-list">
        <a href="ropik-a.scad" download>⬇ ropik-a.scad (v10 — celý typ A, volitelná varianta)</a>
        <a href="korpus-a180-1_87.stl" download>⬇ korpus-a180-1_87.stl (1:87, hotové k tisku)</a>
        <a href="strecha-a180-1_87.stl" download>⬇ strecha-a180-1_87.stl (oddělávací deska)</a>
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
      </table>
    </div>

    <div class="panel" style="margin-top:22px">
      <h2>Ovládání a výcvik</h2>
      <p style="color:var(--text-dim);font-size:.9rem">
        Cvičení posádek probíhalo zpravidla jednou měsíčně; ve zvýšené pohotovosti (od května 1938)
        byly posádky v kritických úsecích trvale ubytovány v objektech. Při palbě z TK vz. 37
        překračoval hluk uvnitř <strong>140 dB</strong>; bez komínku na odvod prachových plynů
        by obsluha rychle ochrásła.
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
