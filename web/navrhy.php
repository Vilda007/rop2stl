<?php
// ŘOP2STL — přehled navržených (vložených) objektů (PHP 4.3.8; data: data/.ht-navrhy.ndjson)
header('Content-Type: text/html; charset=utf-8');
header('X-Robots-Tag: noindex, nofollow');

function n_esc($s) {
  return htmlspecialchars($s, ENT_QUOTES);
}
?>
<!doctype html>
<html lang="cs">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Navržené objekty — ŘOP2STL</title>

<meta name="description" content="Návrhy nových objektů opevnění zaslané návštěvníky — stav zařazení do databáze.">
<meta name="keywords" content="návžené objekty, návrhy objektů opevnění, add object, databáze opevnění, schválení">
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
<link rel="canonical" href="https://klepeto.kuzelovi.cz/rop/navrhy.php">
<link rel="icon" href="/rop/favicon.ico">
<link rel="icon" href="/rop/favicon-32x32.png" sizes="32x32" type="image/png">
<link rel="icon" href="/rop/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/rop/apple-touch-icon.png">
<meta property="og:type" content="website">
<meta property="og:locale" content="cs_CZ">
<meta property="og:site_name" content="ŘOP2STL">
<meta property="og:url" content="https://klepeto.kuzelovi.cz/rop/navrhy.php">
<meta property="og:title" content="Návžené objekty — ŘOP2STL">
<meta property="og:description" content="Seznam návžených objektů a jejich stavů (zařazeno/čeká).">
<meta property="og:image" content="https://klepeto.kuzelovi.cz/rop/og-preview.png?v=LATEST">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="Návžené objekty — ŘOP2STL">
<meta name="twitter:description" content="Seznam návžených objektů a jejich stavů (zařazeno/čeká).">
<meta name="twitter:image" content="https://klepeto.kuzelovi.cz/rop/og-preview.png?v=LATEST">

<style>
body{font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;margin:0;background:#0b1622;color:#e8e4d8}
.wrap{max-width:1100px;margin:0 auto;padding:24px 16px 60px}
h1{color:#d9a441;margin:0 0 6px}.fine{color:#8ea3b5;font-size:.88rem}
.obj{border:1px solid #24384e;border-radius:10px;padding:14px 16px;margin-top:14px;background:#101c29}
.obj h3{margin:0 0 4px;color:#e8e4d8}#popis{margin:0}
.desc{margin:6px 0 0;line-height:1.55;color:#cfd8e0}
.mline{color:#8ea3b5;font-size:.86rem;margin-top:8px}
.b-wait{display:inline-block;padding:2px 8px;border-radius:10px;background:#3a3a1e;color:#e8d574;font-size:.8rem}
.b-done{display:inline-block;padding:2px 8px;border-radius:10px;background:#1e3a24;color:#8fdc9c;font-size:.8rem}
.back{color:#7fb2e0}
.site-footer{background:#101c29;border-top:1px solid #24384e;padding:18px 0;margin-top:30px}
.site-footer a{color:#7fb2e0}
.site-footer .build-meta{font-size:.78rem;opacity:.82;margin-top:.3rem}
.site-footer .build-meta code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:.95em}
.fine{color:#8ea3b5;font-size:.88rem}
</style>
</head>
<body><div class="wrap">
<h1>Vložené (navržené) objekty</h1>
<p class="fine">Objekty vložené čtenáři formulářem „Přidat objekt → Odeslat návrh ke schválení“. Zpracování řídí redakce mimo web — schválené objekty přibývá do katalogu se statusem dle rozvrhu.</p>
<p><a class="back" href="index.php">← Zpět do katalogu</a></p>
<?php
// (Vilda 19.12. 12:10) stránkování po 10 + hledání + filtr stavu (PHP4-safe)
$file = dirname(__FILE__) . '/data/.ht-navrhy.ndjson';
$rows = array();
if (is_file($file)) {
  foreach (file($file) as $l) {
    $l = trim($l);
    if ($l === '') continue;
    $parts = explode(chr(31), $l);
    if (count($parts) == 11) $rows[] = $parts;
  }
}
$rows = array_reverse($rows);

$perPage = 10;
$q = '';
$stavF = 'vse';
if (isset($_GET['q'])) { $q = trim($_GET['q']); }
if (isset($_GET['stav']) && $_GET['stav'] != '') { $stavF = $_GET['stav']; }
if ($stavF != 'ceka' && $stavF != 'zarazeno') { $stavF = 'vse'; }

$filtered = array();
for ($i = 0; $i < count($rows); $i++) {
  $p = $rows[$i];
  $ok = true;
  $ceka = ($p[10] == 'nové' || $p[10] == 'nove' || $p[10] == '');
  if ($ok && $stavF == 'ceka') { $ok = $ceka; }
  if ($ok && $stavF == 'zarazeno') { $ok = !$ceka; }
  if ($ok && $q != '') {
    $hay = $p[0] . ' ' . $p[1] . ' ' . $p[3] . ' ' . $p[4] . ' ' . $p[5] . ' ' . $p[6] . ' ' . $p[7] . ' ' . $p[8] . ' ' . $p[9] . ' ' . $p[10];
    $ok = (stristr($hay, $q) !== false);
  }
  if ($ok) { $filtered[] = $p; }
}

$qs = 'q=' . urlencode($q) . '&stav=' . urlencode($stavF);
$total = count($filtered);
$pages = ($total > 0) ? ceil($total / $perPage) : 1;
if ($pages < 1) { $pages = 1; }
$page = (isset($_GET['p']) && intval($_GET['p']) > 0) ? intval($_GET['p']) : 1;
if ($page > $pages) { $page = $pages; }
$from = ($page - 1) * $perPage;
$pageRows = array_slice($filtered, $from, $perPage);

if (!count($rows)) {
  echo '<p>Zatím žádné navrhy. Objekt můžeš navrhnout tlačítkem „+ Přidat objekt“ v katalogu (odeslat návrh ke schválení).</p>';
} else {
  echo '<form method="get" action="navrhy.php" style="margin:14px 0;display:flex;gap:8px;flex-wrap:wrap;align-items:center">'
     . '<input type="text" name="q" value="' . n_esc($q) . '" placeholder="Hledat v návrzích…" style="flex:1;min-width:170px;padding:7px 9px;background:#132433;border:1px solid #24384e;color:#e8e4d8;border-radius:6px">'
     . '<select name="stav" style="padding:7px;background:#132433;border:1px solid #24384e;color:#e8e4d8;border-radius:6px">'
     . '<option value="vse"' . ($stavF == 'vse' ? ' selected' : '') . '>Všechny stavy</option>'
     . '<option value="ceka"' . ($stavF == 'ceka' ? ' selected' : '') . '>Čeká na schválení</option>'
     . '<option value="zarazeno"' . ($stavF == 'zarazeno' ? ' selected' : '') . '>Zařazeno / zpracováno</option>'
     . '</select>'
     . '<button type="submit" style="padding:7px 14px;background:#d9a441;color:#0b1622;border:0;border-radius:6px;font-weight:600;cursor:pointer">Hledat</button>'
     . ($q != '' || $stavF != 'vse' ? '<a class="back fine" href="navrhy.php">✕ Zrušit filtry</a>' : '')
     . '</form>';

  if (!count($pageRows)) {
    echo '<p>Žádné návrhy neodpovídají filtru.</p>';
  } else {
    foreach ($pageRows as $p) {
      $stav = $p[10];
      $stavCls = ($stav != 'nové' && $stav != 'nove' && $stav != '') ? 'b-done' : 'b-wait';
      $reg = $p[6];
      $kat = $p[7];
      echo '<div class="obj">'
         . '<h3>#' . n_esc($p[0]) . ' · ' . n_esc($p[3]) . '</h3>'
         . '<p class="fine" style="margin:0">' . n_esc($p[4]) . '</p>'
         . '<p class="desc">' . nl2br(n_esc($p[5])) . '</p>'
         . '<p class="mline">Oblast: ' . n_esc($reg) . ' · Kategorie: ' . n_esc($kat)
         . ($p[8] !== '' ? ' · Rozměry: ' . n_esc($p[8]) : '')
         . '</p>';
      if ($p[9] !== '') echo '<p class="mline">Odkazy: ' . n_esc($p[9]) . '</p>';
      echo '<p class="mline">Stav: <span class="' . $stavCls . '">' . n_esc($stav) . '</span> · ' . n_esc($p[1]) . '</p>'
         . '</div>';
    }

    if ($pages > 1) {
      echo '<p class="fine" style="margin-top:14px">';
      if ($page > 1) { echo '<a class="back" href="navrhy.php?p=' . ($page - 1) . '&' . $qs . '">← Předchozí</a> · '; }
      echo 'Strana ' . $page . ' z ' . $pages;
      if ($page < $pages) { echo ' · <a class="back" href="navrhy.php?p=' . ($page + 1) . '&' . $qs . '">Další →</a>'; }
      echo '</p>';
    }
  }
  echo '<p class="fine">Zobrazeno ' . count($pageRows) . ' z ' . $total . ' návrhů' . ($total != count($rows) ? ' (filtrováno z ' . count($rows) . ')' : '') . '.</p>';
}
?>
</div>
<footer class="site-footer">
  <div class="wrap">
    <p>ŘOP2STL · <a href="https://klepeto.kuzelovi.cz/rop">klepeto.kuzelovi.cz/rop</a> · data z primárních pramenů · <a href="statistiky.php">📊 Statistiky</a> · <a href="ropiky.php">📖 Registr ŘOPíků</a> · <a href="registr-to.php">🏛️ Registr TO</a> · <a href="navrhy.php">📥 Navržené objekty</a> · <a href="chyby.php">🐞 Hlášení chyb</a> · <a href="mailto:vilem@kuzelovi.cz">✉️ vilem@kuzelovi.cz</a> · <a href="https://github.com/Vilda007/rop2stl" target="_blank" rel="noopener">GitHub</a> · <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank" rel="noopener" title="Creative Commons Attribution-NonCommercial-ShareAlike 4.0">CC BY-NC-SA 4.0</a></p>
    <p class="fine">Historický a modelářský projekt. Všechny výkresy a 3D modely jsou generovány z jednoho parametrického zdroje.</p>
    <p class="fine build-meta">__ROP_BUILD_INFO__</p>
  </div>
</footer>
</body></html>
