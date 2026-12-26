<?php
// ŘOP2STL — chyba-reporting list (PHP 4.3.8; data: data/.ht-chyby.ndjson, \x1F-delimited)
header('Content-Type: text/html; charset=utf-8');
header('X-Robots-Tag: noindex, nofollow');

function f_esc($s) {
  return htmlspecialchars($s, ENT_QUOTES);
}
function f_unesc_field($s) {
  return strtr((string)$s, array('\\\\' => '\\', '\\n' => "\n"));
}
function f_preview($s, $limit) {
  $s = f_unesc_field($s);
  $s = preg_replace('/\s+/u', ' ', trim($s));
  if ($s === '') return '';
  $m = array();
  if (preg_match('/^(.{0,' . intval($limit) . '})(.*)$/us', $s, $m)) {
    if ($m[2] !== '') return rtrim($m[1]) . '…';
    return $m[1];
  }
  if (strlen($s) > $limit) return substr($s, 0, $limit) . '…';
  return $s;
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
<meta property="og:image" content="https://klepeto.kuzelovi.cz/rop/og-preview.png?v=LATEST">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="Hlášení chyb — ŘOP2STL">
<meta name="twitter:description" content="Přehled hlášení chyb (rozměry, výkresy, data) a jejich stavů oprav.">
<meta name="twitter:image" content="https://klepeto.kuzelovi.cz/rop/og-preview.png?v=LATEST">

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
.site-footer .build-meta{font-size:.78rem;opacity:.82;margin-top:.3rem}
.site-footer .build-meta code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:.95em}
.fine{color:#8ea3b5;font-size:.88rem}
</style>
</head>
<body><div class="wrap">
<h1>Hlášení chyb a oprav</h1>
<p class="fine">Přehled nahlášených chyb k 3D modelům a výkresům. Zpracování řídí redakce mimo web; opravy se propisují do karet a modelů. Aktuální stav vždy ve sloupci „Stav“.</p>
<p><a class="back" href="index.php">← Zpět do katalogu</a></p>
<?php
// (Vilda 19.12. 12:10) stránkování po 10 + hledání + filtr stavu (PHP4-safe)
$file = dirname(__FILE__) . '/data/.ht-chyby.ndjson';
$rows = array();
if (is_file($file)) {
  foreach (file($file) as $l) {
    $l = trim($l);
    if ($l === '') continue;
    $parts = explode(chr(31), $l);
    if (count($parts) >= 9) $rows[] = $parts;
  }
}
$rows = array_reverse($rows);

$perPage = 10;
$q = '';
$stavF = 'vse';
if (isset($_GET['q'])) { $q = trim($_GET['q']); }
if (isset($_GET['stav']) && $_GET['stav'] != '') { $stavF = $_GET['stav']; }
if ($stavF != 'ceka' && $stavF != 'vyrizeno') { $stavF = 'vse'; }

$filtered = array();
for ($i = 0; $i < count($rows); $i++) {
  $p = $rows[$i];
  $ok = true;
  // PHP 4.3 + ne-UTF-8 locale: strtolower mrví UTF-8 bajty (0xC4→0xE4) — strip diakritiky NEJDRÍV, pak ASCII strtolower.
  $s8raw = trim((string)$p[8]);
  $s8n = strtr($s8raw, array('č'=>'c','ě'=>'e','š'=>'s','ř'=>'r','ž'=>'z','ý'=>'y','á'=>'a','í'=>'i','é'=>'e','ů'=>'u','ú'=>'u','ť'=>'t','ď'=>'d','ň'=>'n','ó'=>'o'));
  $s8n = strtolower($s8n);
  $isCeka = ($s8n === '' || $s8n === 'nove' || $s8n === 'ceka' || substr($s8n, 0, 5) === 'issue');
  if ($stavF == 'ceka') { $ok = $isCeka; }
  if ($ok && $stavF == 'vyrizeno') { $ok = !$isCeka; }
  if ($ok && $q != '') {
    $buildCol = (count($p) >= 10) ? $p[9] : '';
    $hay = $p[0] . ' ' . $p[1] . ' ' . $p[3] . ' ' . $p[4] . ' ' . $p[5] . ' ' . $p[6] . ' ' . $p[8] . ' ' . $buildCol;
    $ok = (stristr($hay, $q) !== false);
  }
  if ($ok) { $filtered[] = $p; }
}

$qUrl = urlencode($q);
$qs = 'q=' . $qUrl . '&stav=' . urlencode($stavF);
$total = count($filtered);
$pages = ($total > 0) ? ceil($total / $perPage) : 1;
if ($pages < 1) { $pages = 1; }
$page = (isset($_GET['p']) && intval($_GET['p']) > 0) ? intval($_GET['p']) : 1;
if ($page > $pages) { $page = $pages; }
$from = ($page - 1) * $perPage;
$pageRows = array_slice($filtered, $from, $perPage);

if (!count($rows)) {
  echo '<p>Zatím nejsou žádná hlášení. Našli jste chybu? Použijte formulář „Nahlásit chybu“ na kartě objektu s 3D modelem.</p>';
} else {
  echo '<form method="get" action="chyby.php" style="margin:14px 0;display:flex;gap:8px;flex-wrap:wrap;align-items:center">'
     . '<input type="text" name="q" value="' . f_esc($q) . '" placeholder="Hledat v hlášeních…" style="flex:1;min-width:170px;padding:7px 9px;background:#132433;border:1px solid #24384e;color:#e8e4d8;border-radius:6px">'
     . '<select name="stav" style="padding:7px;background:#132433;border:1px solid #24384e;color:#e8e4d8;border-radius:6px">'
     . '<option value="vse"' . ($stavF == 'vse' ? ' selected' : '') . '>Všechny stavy</option>'
     . '<option value="ceka"' . ($stavF == 'ceka' ? ' selected' : '') . '>Čeká na vyřízení</option>'
     . '<option value="vyrizeno"' . ($stavF == 'vyrizeno' ? ' selected' : '') . '>Vyřízeno / opraveno</option>'
     . '</select>'
     . '<button type="submit" style="padding:7px 14px;background:#d9a441;color:#0b1622;border:0;border-radius:6px;font-weight:600;cursor:pointer">Hledat</button>'
     . ($q != '' || $stavF != 'vse' ? '<a class="back fine" href="chyby.php">✕ Zrušit filtry</a>' : '')
     . '</form>';

  if (!count($pageRows)) {
    echo '<p>Žádná hlášení neodpovídají filtru.</p>';
  } else {
    echo '<table><thead><tr><th>#</th><th>Objekt</th><th>Oblast</th><th>Co je špatně</th><th>Jak to má být správně</th><th>Kontakt (e-mail)?</th><th>Stav</th><th>Datum</th></tr></thead><tbody>';
    foreach ($pageRows as $p) {
      $stav = $p[8];
      $stavCls = ($stav != 'nové' && $stav != 'nove' && $stav != '') ? 'b-done' : 'b-wait';
      $stvMatch = '';
      if (preg_match('/^issue #(\\d+)$/', $stav, $mIssue)) { $stvMatch = $mIssue[1]; }
      $stavHtml = $stvMatch !== ''
        ? '<a class="back" href="https://github.com/Vilda007/rop2stl/issues/' . $stvMatch . '" target="_blank" rel="noopener">issue #' . $stvMatch . ' ↗</a>'
        : '<span class="' . $stavCls . '">' . f_esc($stav) . '</span>';
      $buildCol = (count($p) >= 10 && $p[9] !== '') ? '<br><small>' . f_esc($p[9]) . '</small>' : '';
      $imgsHtml = '';
      if (count($p) >= 11 && trim($p[10]) !== '') {
        $imgList = explode(',', trim($p[10]));
        $thumbs = '';
        for ($ii = 0; $ii < count($imgList); $ii++) {
          $fn = trim($imgList[$ii]);
          if (preg_match('/^chyba-\d+-[1-3]\.(jpg|png)$/', $fn)) {
            $url = 'data/chyby-img/' . $fn;
            $thumbs .= '<a href="' . f_esc($url) . '" target="_blank" rel="noopener" style="display:inline-block;margin:4px 6px 0 0"><img src="' . f_esc($url) . '" alt="Screenshot" style="max-width:92px;max-height:68px;border:1px solid #24384e;border-radius:4px;vertical-align:middle"></a>';
          }
        }
        if ($thumbs !== '') $imgsHtml = '<div style="margin-top:4px">' . $thumbs . '</div>';
      }
      $idUrl = 'chyba.php?id=' . urlencode($p[0]);
      $coPrev = f_preview($p[5], 150);
      $jakPrev = f_preview($p[6], 150);
      echo '<tr><td><a class="back" href="' . f_esc($idUrl) . '">#' . f_esc($p[0]) . '</a></td>'
         . '<td><a class="back" href="objekt.php?id=' . f_esc($p[3]) . '">' . f_esc($p[3]) . '</a></td>'
         . '<td>' . f_esc($p[4]) . '</td>'
         . '<td>' . f_esc($coPrev) . ' <a class="back" href="' . f_esc($idUrl) . '" style="white-space:nowrap">Detail →</a>' . $imgsHtml . '</td>'
         . '<td>' . f_esc($jakPrev) . ' <a class="back" href="' . f_esc($idUrl) . '" style="white-space:nowrap">Detail →</a></td>'
         . '<td>' . ($p[7] !== '' ? '<span class="b-done">Ano</span>' : '<span class="b-wait">Ne</span>') . '</td>'
         . '<td>' . $stavHtml . '</td>'
         . '<td><small>' . f_esc($p[1]) . '</small>' . $buildCol . '</td></tr>';
    }
    echo '</tbody></table>';

    if ($pages > 1) {
      echo '<p class="fine" style="margin-top:14px">';
      if ($page > 1) { echo '<a class="back" href="chyby.php?p=' . ($page - 1) . '&' . $qs . '">← Předchozí</a> · '; }
      echo 'Strana ' . $page . ' z ' . $pages;
      if ($page < $pages) { echo ' · <a class="back" href="chyby.php?p=' . ($page + 1) . '&' . $qs . '">Další →</a>'; }
      echo '</p>';
    }
  }
  echo '<p class="fine">Zobrazeno ' . count($pageRows) . ' z ' . $total . ' hlášení' . ($total != count($rows) ? ' (filtrováno z ' . count($rows) . ')' : '') . '.</p>';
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
