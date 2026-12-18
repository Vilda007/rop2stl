<?php
// ŘOP2STL — chyba-reporting list (PHP 4.3.8; data: data/.ht-chyby.ndjson, \x1F-delimited)
header('Content-Type: text/html; charset=utf-8');
header('X-Robots-Tag: noindex, nofollow');

function f_esc($s) {
  return htmlspecialchars($s, ENT_QUOTES);
}
function f_render_field($s) {
  return nl2br(f_esc($s));
}
?>
<!doctype html>
<html lang="cs">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Hlášení chyb — ŘOP2STL</title>

<meta name="description" content="Veřejný přehled hlášení chyb z webu ŘOP2STL — stav oprav, objekt, typ hlášení.">
<meta name="keywords" content="hlášení chyb, chyby 3D modelů opevnění, bug report ŘOP, stav oprav">
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
<link rel="canonical" href="https://klepeto.kuzelovi.cz/rop/chyby.php">
<link rel="icon" href="/rop/favicon.ico">
<link rel="icon" href="/rop/favicon-32x32.png" sizes="32x32" type="image/png">
<link rel="icon" href="/rop/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/rop/apple-touch-icon.png">
<meta property="og:type" content="website">
<meta property="og:locale" content="cs_CZ">
<meta property="og:site_name" content="ŘOP2STL">
<meta property="og:url" content="https://klepeto.kuzelovi.cz/rop/chyby.php">
<meta property="og:title" content="Hlášení chyb — ŘOP2STL">
<meta property="og:description" content="Přehled hlášení chyb (rozměry, výkresy, data) a jejich stavů oprav.">
<meta property="og:image" content="https://klepeto.kuzelovi.cz/rop/og-preview.png">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="Hlášení chyb — ŘOP2STL">
<meta name="twitter:description" content="Přehled hlášení chyb (rozměry, výkresy, data) a jejich stavů oprav.">
<meta name="twitter:image" content="https://klepeto.kuzelovi.cz/rop/og-preview.png">

<style>
body{font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;margin:0;background:#0b1622;color:#e8e4d8}
.wrap{max-width:1100px;margin:0 auto;padding:24px 16px 60px}
h1{color:#d9a441;margin:0 0 6px}.fine{color:#8ea3b5;font-size:.88rem}
table{border-collapse:collapse;width:100%;margin-top:18px;font-size:.92rem}
th,td{border:1px solid #24384e;padding:7px 9px;text-align:left;vertical-align:top}
th{background:#132433;color:#d9a441;font-size:.85rem}
td small{color:#8ea3b5}
.b-wait{display:inline-block;padding:2px 8px;border-radius:10px;background:#3a3a1e;color:#e8d574;font-size:.8rem}
.b-done{display:inline-block;padding:2px 8px;border-radius:10px;background:#1e3a24;color:#8fdc9c;font-size:.8rem}
.back{color:#7fb2e0}
@media(max-width:640px){table{font-size:.82rem}td,th{padding:5px 6px}}
.site-footer{background:#101c29;border-top:1px solid #24384e;padding:18px 0;margin-top:30px}
.site-footer a{color:#7fb2e0}
.fine{color:#8ea3b5;font-size:.88rem}
</style>
</head>
<body><div class="wrap">
<h1>Hlášení chyb a oprav</h1>
<p class="fine">Přehled nahlášených chyb k 3D modelům a výkresům. Zpracování řídí redakce mimo web; opravy se propisují do karet a modelů. Aktuální stav vždy ve sloupci „Stav“.</p>
<p><a class="back" href="index.php">← Zpět do katalogu</a></p>
<?php
$file = dirname(__FILE__) . '/data/.ht-chyby.ndjson';
$rows = array();
if (is_file($file)) {
  foreach (file($file) as $l) {
    $l = trim($l);
    if ($l === '') continue;
    $parts = explode(chr(31), $l);
    if (count($parts) == 9) $rows[] = $parts;
  }
}
if (!count($rows)) {
  echo '<p>Zatím nejsou žádná hlášení. Našli jste chybu? Použijte formulář „Nahlásit chybu“ na kartě objektu s 3D modelem.</p>';
} else {
  echo '<table><thead><tr><th>#</th><th>Objekt</th><th>Oblast</th><th>Co je špatně</th><th>Jak to má být správně</th><th>Kontakt (e-mail)?</th><th>Stav</th><th>Datum</th></tr></thead><tbody>';
  $rows = array_reverse($rows);
  $n = 1;
  foreach ($rows as $p) {
    $stav = $p[8];
    $stavCls = ($stav == 'vyřízeno' || $stav == 'opraveno') ? 'b-done' : 'b-wait';
    $stvMatch = '';
    if (preg_match('/^issue #(\\d+)$/', $stav, $mIssue)) { $stvMatch = $mIssue[1]; }
    $stavHtml = $stvMatch !== ''
      ? '<a class="back" href="https://github.com/Vilda007/rop2stl/issues/' . $stvMatch . '" target="_blank" rel="noopener">issue #' . $stvMatch . ' ↗</a>'
      : '<span class="' . $stavCls . '">' . f_esc($stav) . '</span>';
    echo '<tr><td>' . f_esc($p[0]) . '</td>'
       . '<td><a class="back" href="objekt.php?id=' . f_esc($p[3]) . '">' . f_esc($p[3]) . '</a></td>'
       . '<td>' . f_esc($p[4]) . '</td>'
       . '<td>' . f_render_field($p[5]) . '</td>'
       . '<td>' . f_render_field($p[6]) . '</td>'
       . '<td>' . ($p[7] !== '' ? '<span class="b-done">Ano</span>' : '<span class="b-wait">Ne</span>') . '</td>'
       . '<td>' . $stavHtml . '</td>'
       . '<td><small>' . f_esc($p[1]) . '</small></td></tr>';
    $n++;
  }
  echo '</tbody></table>';
  echo '<p class="fine">Celkem ' . count($rows) . ' hlášení.</p>';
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
