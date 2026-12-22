<?php
// ŘOP2STL — detail jednoho hlášení chyby (PHP 4.3.8; data: data/.ht-chyby.ndjson, \x1F-delimited)
header('Content-Type: text/html; charset=utf-8');
header('X-Robots-Tag: noindex, nofollow');

function c_esc($s) {
  return htmlspecialchars((string)$s, ENT_QUOTES);
}

function c_unesc_field($s) {
  return strtr((string)$s, array('\\\\' => '\\', '\\n' => "\n"));
}

function c_md_inline($line) {
  $s = c_esc($line);
  // Inline code `...` -> placeholders so bold/italic/links don't touch code contents
  $codes = array();
  $parts = explode('`', $s);
  if (count($parts) >= 3) {
    $rebuilt = '';
    for ($i = 0; $i < count($parts); $i++) {
      if (($i % 2) === 1 && $i < count($parts) - 1) {
        $idx = count($codes);
        $codes[$idx] = '<code>' . $parts[$i] . '</code>';
        $rebuilt .= "\x01CODE" . $idx . "\x02";
      } else {
        $rebuilt .= ($i % 2 === 1 ? '`' : '') . $parts[$i];
      }
    }
    $s = $rebuilt;
  }
  // Markdown links [label](https://...)
  $s = preg_replace('/\[([^\]]+)\]\((https?:\/\/[^\s\)]+)\)/i', '<a class="back" href="$2" target="_blank" rel="noopener">$1 ↗</a>', $s);
  // Bare URLs not already inside href="..."
  $s = preg_replace('/(?<!href="|">)(https?:\/\/[^\s<]+)/i', '<a class="back" href="$1" target="_blank" rel="noopener">$1 ↗</a>', $s);
  // Bold **...** and italic *...*
  $s = preg_replace('/\*\*([^*]+)\*\*/', '<strong>$1</strong>', $s);
  $s = preg_replace('/\*([^*]+)\*/', '<em>$1</em>', $s);
  // Restore code placeholders
  for ($i = 0; $i < count($codes); $i++) {
    $s = str_replace("\x01CODE" . $i . "\x02", $codes[$i], $s);
  }
  return $s;
}

function c_render_md($raw) {
  $text = str_replace(array("\r\n", "\r"), "\n", c_unesc_field($raw));
  $lines = explode("\n", $text);
  $html = '';
  $inCode = false;
  $codeBuf = '';
  $inUl = false;
  $inOl = false;
  $paraBuf = array();

  $n = count($lines);
  for ($i = 0; $i < $n; $i++) {
    $line = $lines[$i];
    if (preg_match('/^```/', trim($line))) {
      if ($paraBuf) { $html .= '<p>' . implode("<br>\n", $paraBuf) . "</p>\n"; $paraBuf = array(); }
      if ($inUl) { $html .= "</ul>\n"; $inUl = false; }
      if ($inOl) { $html .= "</ol>\n"; $inOl = false; }
      if ($inCode) {
        $html .= '<pre class="md-pre"><code>' . c_esc($codeBuf) . "</code></pre>\n";
        $inCode = false;
        $codeBuf = '';
      } else {
        $inCode = true;
        $codeBuf = '';
      }
      continue;
    }
    if ($inCode) {
      $codeBuf .= ($codeBuf === '' ? '' : "\n") . $line;
      continue;
    }
    $tr = trim($line);
    if ($tr === '') {
      if ($paraBuf) { $html .= '<p>' . implode("<br>\n", $paraBuf) . "</p>\n"; $paraBuf = array(); }
      if ($inUl) { $html .= "</ul>\n"; $inUl = false; }
      if ($inOl) { $html .= "</ol>\n"; $inOl = false; }
      continue;
    }
    if (preg_match('/^(#{1,3})\s+(.+)$/', $tr, $mh)) {
      if ($paraBuf) { $html .= '<p>' . implode("<br>\n", $paraBuf) . "</p>\n"; $paraBuf = array(); }
      if ($inUl) { $html .= "</ul>\n"; $inUl = false; }
      if ($inOl) { $html .= "</ol>\n"; $inOl = false; }
      $lvl = strlen($mh[1]) + 2; // h3..h5 inside detail card
      $html .= '<h' . $lvl . ' class="md-h">' . c_md_inline($mh[2]) . '</h' . $lvl . ">\n";
      continue;
    }
    if (preg_match('/^>\s?(.*)$/', $tr, $mq)) {
      if ($paraBuf) { $html .= '<p>' . implode("<br>\n", $paraBuf) . "</p>\n"; $paraBuf = array(); }
      if ($inUl) { $html .= "</ul>\n"; $inUl = false; }
      if ($inOl) { $html .= "</ol>\n"; $inOl = false; }
      $html .= '<blockquote class="md-q">' . c_md_inline($mq[1]) . "</blockquote>\n";
      continue;
    }
    if (preg_match('/^[-*]\s+(.+)$/', $tr, $mu)) {
      if ($paraBuf) { $html .= '<p>' . implode("<br>\n", $paraBuf) . "</p>\n"; $paraBuf = array(); }
      if ($inOl) { $html .= "</ol>\n"; $inOl = false; }
      if (!$inUl) { $html .= "<ul class=\"md-list\">\n"; $inUl = true; }
      $html .= '<li>' . c_md_inline($mu[1]) . "</li>\n";
      continue;
    }
    if (preg_match('/^\d+\.\s+(.+)$/', $tr, $mo)) {
      if ($paraBuf) { $html .= '<p>' . implode("<br>\n", $paraBuf) . "</p>\n"; $paraBuf = array(); }
      if ($inUl) { $html .= "</ul>\n"; $inUl = false; }
      if (!$inOl) { $html .= "<ol class=\"md-list\">\n"; $inOl = true; }
      $html .= '<li>' . c_md_inline($mo[1]) . "</li>\n";
      continue;
    }
    if ($inUl) { $html .= "</ul>\n"; $inUl = false; }
    if ($inOl) { $html .= "</ol>\n"; $inOl = false; }
    $paraBuf[] = c_md_inline($line);
  }
  if ($inCode) {
    $html .= '<pre class="md-pre"><code>' . c_esc($codeBuf) . "</code></pre>\n";
  }
  if ($paraBuf) { $html .= '<p>' . implode("<br>\n", $paraBuf) . "</p>\n"; }
  if ($inUl) { $html .= "</ul>\n"; }
  if ($inOl) { $html .= "</ol>\n"; }
  return $html;
}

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

$reqId = isset($_GET['id']) ? trim((string)$_GET['id']) : '';
$foundIdx = -1;
for ($i = 0; $i < count($rows); $i++) {
  if ($rows[$i][0] === $reqId) { $foundIdx = $i; break; }
}
$row = ($foundIdx >= 0) ? $rows[$foundIdx] : null;
$prevRow = ($foundIdx > 0) ? $rows[$foundIdx - 1] : null;
$nextRow = ($foundIdx >= 0 && $foundIdx + 1 < count($rows)) ? $rows[$foundIdx + 1] : null;
$pageTitle = $row ? ('Hlášení #' . $row[0] . ' (' . $row[3] . ') — ŘOP2STL') : 'Detail hlášení — ŘOP2STL';
?>
<!doctype html>
<html lang="cs">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title><?php echo c_esc($pageTitle); ?></title>
<link rel="icon" href="/rop/favicon.ico">
<link rel="icon" href="/rop/favicon-32x32.png" sizes="32x32" type="image/png">
<link rel="icon" href="/rop/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/rop/apple-touch-icon.png">
<style>
body{font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;margin:0;background:#0b1622;color:#e8e4d8;line-height:1.55}
.wrap{max-width:960px;margin:0 auto;padding:24px 16px 60px}
h1{color:#d9a441;margin:0 0 6px}
.fine{color:#8ea3b5;font-size:.88rem}
.back{color:#7fb2e0;text-decoration:none}
.back:hover{text-decoration:underline}
.nav-bar{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin:14px 0;padding:10px 14px;background:#132433;border:1px solid #24384e;border-radius:8px;font-size:.92rem}
.card{background:#101c29;border:1px solid #24384e;border-radius:10px;padding:18px 20px;margin-top:16px}
.meta-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px 18px;font-size:.92rem}
.meta-item small{display:block;color:#8ea3b5;font-size:.78rem;text-transform:uppercase;letter-spacing:.03em}
.sec-title{color:#d9a441;font-size:1.05rem;margin:0 0 10px;border-bottom:1px solid #24384e;padding-bottom:6px}
.b-wait{display:inline-block;padding:2px 8px;border-radius:10px;background:#3a3a1e;color:#e8d574;font-size:.82rem}
.b-done{display:inline-block;padding:2px 8px;border-radius:10px;background:#1e3a24;color:#8fdc9c;font-size:.82rem}
.md-body p{margin:0 0 10px}
.md-body p:last-child{margin-bottom:0}
.md-h{color:#e8d574;margin:12px 0 6px}
.md-pre{background:#0b1622;border:1px solid #24384e;border-radius:6px;padding:10px 12px;overflow-x:auto;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:.86rem}
.md-body code{background:#132433;padding:1px 5px;border-radius:4px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:.88em}
.md-pre code{background:transparent;padding:0}
.md-q{margin:8px 0;padding:6px 12px;border-left:3px solid #d9a441;background:#132433;color:#cfd9e3}
.md-list{margin:6px 0 10px 20px;padding:0}
.shots{display:flex;gap:12px;flex-wrap:wrap;margin-top:8px}
.shots img{max-width:280px;max-height:220px;border:1px solid #24384e;border-radius:6px}
.site-footer{background:#101c29;border-top:1px solid #24384e;padding:18px 0;margin-top:30px}
.site-footer a{color:#7fb2e0}
.site-footer .build-meta{font-size:.78rem;opacity:.82;margin-top:.3rem}
.site-footer .build-meta code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:.95em}
</style>
</head>
<body><div class="wrap">
<?php
if (!$row) {
  echo '<h1>Hlášení nenalezeno</h1>';
  echo '<p class="fine">Požadované hlášení nebylo v záznamu nalezeno.</p>';
  echo '<p><a class="back" href="chyby.php">← Zpět na přehled hlášení chyb</a></p>';
} else {
  $stav = $row[8];
  $stavCls = ($stav != 'nové' && $stav != 'nove' && $stav != '') ? 'b-done' : 'b-wait';
  $issueIds = array();
  if (preg_match('/^issue #(\d+)$/i', trim($stav), $mI)) {
    $issueIds[$mI[1]] = true;
  }
  $mAll = array();
  if (preg_match_all('/(?:issue\s*#|github\.com\/Vilda007\/rop2stl\/issues\/)(\d+)/i', $row[5] . "\n" . $row[6] . "\n" . $stav, $mAll)) {
    for ($mi = 0; $mi < count($mAll[1]); $mi++) {
      $issueIds[$mAll[1][$mi]] = true;
    }
  }
  $stavHtml = '';
  if (preg_match('/^issue #(\d+)$/i', trim($stav), $mMain)) {
    $stavHtml = '<a class="back" href="https://github.com/Vilda007/rop2stl/issues/' . $mMain[1] . '" target="_blank" rel="noopener">issue #' . $mMain[1] . ' ↗</a>';
  } else {
    $stavHtml = '<span class="' . $stavCls . '">' . c_esc($stav) . '</span>';
  }

  $navHtml = '<div class="nav-bar">'
    . '<span>' . ($prevRow ? '<a class="back" href="chyba.php?id=' . urlencode($prevRow[0]) . '">← Předchozí chyba (#' . c_esc($prevRow[0]) . ')</a>' : '<span class="fine">← První hlášení</span>') . '</span>'
    . '<span><a class="back" href="chyby.php">Přehled všech chyb</a></span>'
    . '<span>' . ($nextRow ? '<a class="back" href="chyba.php?id=' . urlencode($nextRow[0]) . '">Další chyba (#' . c_esc($nextRow[0]) . ') →</a>' : '<span class="fine">Poslední hlášení →</span>') . '</span>'
    . '</div>';

  echo '<h1>Detail hlášení #' . c_esc($row[0]) . '</h1>';
  echo '<p class="fine">Detailní záznam chyby nahlášené na webu ŘOP2STL.</p>';
  echo $navHtml;

  echo '<div class="card"><div class="meta-grid">'
     . '<div class="meta-item"><small>Objekt</small><a class="back" href="objekt.php?id=' . c_esc($row[3]) . '">' . c_esc($row[3]) . '</a></div>'
     . '<div class="meta-item"><small>Oblast</small>' . c_esc($row[4]) . '</div>'
     . '<div class="meta-item"><small>Stav</small>' . $stavHtml . '</div>'
     . '<div class="meta-item"><small>Datum</small>' . c_esc($row[1]) . '</div>'
     . '<div class="meta-item"><small>Kontakt (e-mail)</small>' . ($row[7] !== '' ? '<span class="b-done">Ano (skrytý)</span>' : '<span class="b-wait">Ne</span>') . '</div>';
  if (count($row) >= 10 && trim($row[9]) !== '') {
    echo '<div class="meta-item"><small>Build</small>' . c_esc($row[9]) . '</div>';
  }
  echo '</div>';
  if (count($issueIds) > 0) {
    $issLinks = array();
    foreach ($issueIds as $iid => $flag) {
      $issLinks[] = '<a class="back" href="https://github.com/Vilda007/rop2stl/issues/' . c_esc($iid) . '" target="_blank" rel="noopener">GitHub Issue #' . c_esc($iid) . ' ↗</a>';
    }
    echo '<div style="margin-top:12px;padding-top:10px;border-top:1px solid #24384e;font-size:.92rem"><strong>Odkazy na Issues:</strong> ' . implode(' · ', $issLinks) . '</div>';
  }
  echo '</div>';

  echo '<div class="card"><h2 class="sec-title">Co je špatně</h2><div class="md-body">' . c_render_md($row[5]) . '</div></div>';
  echo '<div class="card"><h2 class="sec-title">Jak to má být správně</h2><div class="md-body">' . c_render_md($row[6]) . '</div></div>';

  if (count($row) >= 11 && trim($row[10]) !== '') {
    $imgList = explode(',', trim($row[10]));
    $shots = '';
    for ($ii = 0; $ii < count($imgList); $ii++) {
      $fn = trim($imgList[$ii]);
      if (preg_match('/^chyba-\d+-[1-3]\.(jpg|png)$/', $fn)) {
        $url = 'data/chyby-img/' . $fn;
        $shots .= '<a href="' . c_esc($url) . '" target="_blank" rel="noopener"><img src="' . c_esc($url) . '" alt="Screenshot"></a>';
      }
    }
    if ($shots !== '') {
      echo '<div class="card"><h2 class="sec-title">Přiložené screenshoty</h2><div class="shots">' . $shots . '</div></div>';
    }
  }

  echo $navHtml;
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
