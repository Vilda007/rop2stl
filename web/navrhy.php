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
<meta property="og:image" content="https://klepeto.kuzelovi.cz/rop/og-preview.png">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="Návžené objekty — ŘOP2STL">
<meta name="twitter:description" content="Seznam návžených objektů a jejich stavů (zařazeno/čeká).">
<meta name="twitter:image" content="https://klepeto.kuzelovi.cz/rop/og-preview.png">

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
.fine{color:#8ea3b5;font-size:.88rem}
</style>
</head>
<body><div class="wrap">
<h1>Vložené (navržené) objekty</h1>
<p class="fine">Objekty vložené čtenáři formulářem „Přidat objekt → Odeslat návrh ke schválení“. Zpracování řídí redakce mimo web — schválené objekty přibývá do katalogu se statusem dle rozvrhu.</p>
<p><a class="back" href="index.php">← Zpět do katalogu</a></p>
<?php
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
if (!count($rows)) {
  echo '<p>Zatím žádné navrhy. Objekt můžeš navrhnout tlačítkem „+ Přidat objekt“ v katalogu (odeslat návrh ke schválení).</p>';
} else {
  $rows = array_reverse($rows);
  foreach ($rows as $p) {
    $stav = $p[10];
    $stavCls = ($stav == 'zařazeno' || $stav == 'zpracováno') ? 'b-done' : 'b-wait';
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
  echo '<p class="fine">Celkem ' . count($rows) . ' návrhů.</p>';
}
?>
</div>
<footer class="site-footer">
  <div class="wrap">
    <p>ŘOP2STL · <a href="https://klepeto.kuzelovi.cz/rop">klepeto.kuzelovi.cz/rop</a> · data z primárních pramenů · <a href="statistiky.php">📊 Statistiky</a> · <a href="ropiky.php">📖 Registr ŘOPíků</a> · <a href="registr-to.php">🏛️ Registr TO</a> · <a href="navrhy.php">📥 Navržené objekty</a> · <a href="chyby.php">🐞 Hlášení chyb</a> · <a href="https://github.com/Vilda007/rop2stl" target="_blank" rel="noopener">GitHub</a> · <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank" rel="noopener" title="Creative Commons Attribution-NonCommercial-ShareAlike 4.0">CC BY-NC-SA 4.0</a></p>
    <p class="fine">Historický a modelářský projekt. Všechny výkresy a 3D modely jsou generovány z jednoho parametrického zdroje.</p>
  </div>
</footer>
</body></html>
