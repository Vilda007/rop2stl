<?php
// statistiky.php — stránka „Statistiky": zobrazení karet + stažení STL (vizualice).
// PHP 4.3.8 kompatibilní hosting — žádné ??/?:/type hints/json_*/__DIR__.
// Data čtu přímo z file-backed store (stejné umístění jako api/stats.php) — bez HTTP fetch:
// live: /<site-root>/rop-stats/.ht-stats.pstore (nad nasazeným podstromem, přežije rsync/FTP deploy).
// Klepeto · ŘOP2STL · 2026-12-11
header("X-Powered-By:");
$dataDir = getenv('ROP_STATS_DIR');
if ($dataDir === false || $dataDir === '') $dataDir = dirname(__FILE__) . '/../rop-stats';
$DATA_PATH = $dataDir . '/.ht-stats.pstore';

/* ---- store loader (shodný formát jako api/stats.php) ---- */
function rop_pop_migrate_s(&$st, $dkey, $n) {
    $segs = explode('|', $dkey);
    if (count($segs) >= 2 && ($segs[0] === 'support') && ($segs[1] === 'yes' || $segs[1] === 'no')) {
        $pk = $segs[1];
        if (isset($st['pop'][$pk])) $st['pop'][$pk] = (int)$st['pop'][$pk] + (int)$n;
        else $st['pop'][$pk] = (int)$n;
        return true;
    }
    return false;
}
function loadStoreS() {
    global $DATA_PATH;
    $st = array('views' => array(), 'dls' => array(), 'marks' => array(), 'pop' => array(), 'started' => 0);
    if (!is_file($DATA_PATH)) return $st;
    $fh = @fopen($DATA_PATH, 'rb');
    if (!$fh) return $st;
    while (($line = fgets($fh)) !== false) {
        $line = rtrim($line, "\r\n");
        if ($line === '') continue;
        $p = explode("\t", $line);
        if ($p[0] === 'V' && count($p) >= 3) $st['views'][$p[1]] = (int)$p[2];
        else if ($p[0] === 'D' && count($p) >= 3) {
            /* legacy popup klíče (act=d&obj=support&…, Vilda 25.12.2026) NEJSOU stažení STL */
            if (rop_pop_migrate_s($st, $p[1], (int)$p[2])) continue;
            $st['dls'][$p[1]] = (int)$p[2];
        }
        else if ($p[0] === 'P' && count($p) >= 3) $st['pop'][$p[1]] = (int)$p[2];
        else if ($p[0] === 'M' && count($p) >= 5) { /* dedup značky se na webu nezobrazují */ }
        else if ($p[0] === 'S' && count($p) >= 2) $st['started'] = (int)$p[1];
    }
    fclose($fh);
    return $st;
}
$st = loadStoreS();
$ok = (count($st['views']) > 0) || (count($st['dls']) > 0);
function rop_view_n($st, $k) {
    if (isset($st['views'][$k])) return (int)$st['views'][$k];
    return 0;
}
/* key = obj|piece|cfg → pole(obj, piece, cfg) */
function cfg_parts($k) {
    $p = explode('|', $k);
    $obj = '?'; $piece = '?'; $cfg = '?';
    if (count($p) >= 1 && $p[0] !== '') $obj = $p[0];
    if (count($p) >= 2 && $p[1] !== '') $piece = $p[1];
    if (count($p) >= 3) {
        $rest = $p;
        array_shift($rest); array_shift($rest);
        $cfg = implode('|', $rest);
    }
    return array('obj' => $obj, 'piece' => $piece, 'cfg' => $cfg);
}
/* Doplní název modelu před konfiguraci u starších záznamů bez prefixu (např. a-180 + N|vse|1:48|interior -> A-180|N|vse|1:48|interior). */
function cfg_with_model($obj, $cfg) {
    $segs = explode('|', strval($cfg));
    $first = count($segs) ? $segs[0] : '';
    $legacyFirst = array('N', 'Z', 'X', 'I', 'II', 'III', 'IV', 'n', 'z', 'x', '2', '2 (arab)');
    $isLegacy = false;
    foreach ($legacyFirst as $lf) {
        if ($first === $lf) { $isLegacy = true; break; }
    }
    if ($isLegacy && $obj !== '' && $obj !== '?' && $obj !== 'x') {
        return strtoupper($obj) . '|' . $cfg;
    }
    return $cfg;
}
$views = array();
$dls = array();
foreach ($st['views'] as $k => $n) $views[strval($k)] = (int)$n;
foreach ($st['dls'] as $k => $n) $dls[strval($k)] = (int)$n;
$started = (int)$st['started'];
$tot = array(
    'views' => array_sum($views),
    'dls' => array_sum($dls),
    'cards' => count($views),
    'configs' => count($dls),
);
arsort($views);
arsort($dls);
$maxCfg = 1; $maxPiece = 1; $maxModel = 1;
$cfgAgg = array();
$pieceAgg = array();
$modelAgg = array();
function rop_norm_leco($s) {
    $s = str_replace('LEGO', 'LEČO', strval($s));
    $s = str_replace('LECO', 'LEČO', $s);
    $s = str_replace('Legalizuj', 'Lečalizuj', $s);
    $s = str_replace('legalizuj', 'lecalizuj', $s);
    return $s;
}
foreach ($dls as $k => $n) {
    $q = cfg_parts(strval($k));
    $fullCfg = rop_norm_leco(cfg_with_model($q['obj'], $q['cfg']));
    $pieceLbl = rop_norm_leco($q['piece']);
    $mSegs = explode('|', $fullCfg);
    $modelLbl = (count($mSegs) && $mSegs[0] !== '') ? $mSegs[0] : strtoupper($q['obj']);
    if (isset($cfgAgg[$fullCfg])) $cfgAgg[$fullCfg] = (int)$cfgAgg[$fullCfg] + (int)$n; else $cfgAgg[$fullCfg] = (int)$n;
    if (isset($pieceAgg[$pieceLbl])) $pieceAgg[$pieceLbl] = (int)$pieceAgg[$pieceLbl] + (int)$n; else $pieceAgg[$pieceLbl] = (int)$n;
    if (isset($modelAgg[$modelLbl])) $modelAgg[$modelLbl] = (int)$modelAgg[$modelLbl] + (int)$n; else $modelAgg[$modelLbl] = (int)$n;
}
arsort($cfgAgg);
arsort($pieceAgg);
arsort($modelAgg);
$keys = array_keys($cfgAgg);
if (count($keys) && (int)$cfgAgg[$keys[0]] > 0) $maxCfg = (int)$cfgAgg[$keys[0]];
$keysP = array_keys($pieceAgg);
if (count($keysP) && (int)$pieceAgg[$keysP[0]] > 0) $maxPiece = (int)$pieceAgg[$keysP[0]];
$keysM = array_keys($modelAgg);
if (count($keysM) && (int)$modelAgg[$keysM[0]] > 0) $maxModel = (int)$modelAgg[$keysM[0]];
$keysV = array_keys($views);
$maxView = 1;
if (count($keysV) && (int)$views[$keysV[0]] > 0) $maxView = (int)$views[$keysV[0]];
/* Popup výzvy k podpoře (act=p; dříve chybně logováno jako stažení STL) */
$popYes = isset($st['pop']['yes']) ? (int)$st['pop']['yes'] : 0;
$popNo = isset($st['pop']['no']) ? (int)$st['pop']['no'] : 0;
$popAll = $popYes + $popNo;
$popYesPct = ($popAll > 0) ? (int)round(100 * $popYes / $popAll) : 0;
?>
<!DOCTYPE html>
<html lang="cs">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Statistiky — zobrazení karet a stažení STL | ŘOP2STL</title>

<meta name="description" content="Veřejné statistiky stažení STL/SVG modelů a návštěvnosti karet databáze ŘOP2STL.">
<meta name="keywords" content="statistiky stažení, STL stahování, statistiky 3D modelů opevnění, návštěvnost, ŘOP2STL">
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
<link rel="canonical" href="https://klepeto.kuzelovi.cz/rop/statistiky.php">
<link rel="icon" href="/rop/favicon.ico">
<link rel="icon" href="/rop/favicon-32x32.png" sizes="32x32" type="image/png">
<link rel="icon" href="/rop/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/rop/apple-touch-icon.png">
<meta property="og:type" content="website">
<meta property="og:locale" content="cs_CZ">
<meta property="og:site_name" content="ŘOP2STL">
<meta property="og:url" content="https://klepeto.kuzelovi.cz/rop/statistiky.php">
<meta property="og:title" content="Statistiky — ŘOP2STL">
<meta property="og:description" content="Počítadla stažení a zobrazení 3D modelů objektů ČS opevnění.">
<meta property="og:image" content="https://klepeto.kuzelovi.cz/rop/og-preview.png?v=LATEST">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="Statistiky — ŘOP2STL">
<meta name="twitter:description" content="Počítadla stažení a zobrazení 3D modelů objektů ČS opevnění.">
<meta name="twitter:image" content="https://klepeto.kuzelovi.cz/rop/og-preview.png?v=LATEST">

<meta name="description" content="Statistika návštěvnosti karet objektů a stažení STL modelů (varianty, konfigurace) — katalog 3D modelů meziválečného ČS opevnění.">
<meta name="robots" content="noindex, follow">
<link rel="stylesheet" href="style.css">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<style>
  .stats-wrap { max-width: 1100px; margin: 0 auto; }
  .stats-cards { display: flex; gap: 12px; flex-wrap: wrap; margin: 14px 0 26px; }
  .stats-card { background: #151b23; border: 1px solid #2a3a4d; border-radius: 10px; padding: 14px 18px; min-width: 170px; flex: 1; }
  .stats-card .num { font-size: 30px; font-weight: 700; color: #ffd66e; font-variant-numeric: tabular-nums; }
  .stats-card .lbl { font-size: 12px; color: #9db2c7; margin-top: 4px; }
  .stats-section { margin: 26px 0; }
  .stats-section h2 { margin: 0 0 12px; font-size: 19px; }
  table.stats { width: 100%; border-collapse: collapse; font-size: 14px; }
  table.stats th, table.stats td { text-align: left; padding: 7px 10px; border-bottom: 1px solid #22303f; vertical-align: bottom; }
  table.stats th { color: #9db2c7; font-weight: 600; font-size: 12px; text-transform: uppercase; letter-spacing: .04em; }
  table.stats td.num { text-align: right; font-variant-numeric: tabular-nums; }
  .bar-cell { position: relative; min-width: 200px; }
  .bar { height: 16px; background: linear-gradient(90deg, #2f5d8a, #4ea0d4); border-radius: 4px; min-width: 2px; }
  .bar.amber { background: linear-gradient(90deg, #a2762a, #e2b153); }
  td.piece { color: #9db2c7; font-size: 12.5px; }
  .stats-fine { color: #7f93a8; font-size: 12px; margin-top: 4px; }
  .err { background: #2a1a1a; border: 1px solid #633; color: #eaa; border-radius: 8px; padding: 12px 16px; }
</style>
</head>
<body>
<header class="site-header">
  <div class="wrap">
    <a href="index.php" class="brand">ŘOP<span>2STL</span></a>
    <nav class="main-nav">
      <a href="index.php">← Databáze</a>
    </nav>
  </div>
</header>

<main class="stats-wrap wrap">
  <h1 style="margin-top:26px">📊 Statistiky</h1>
  <p class="stats-fine">Zobrazení karet objektů a stažení STL (varianty × konfigurace měřítka/provedení). Soukromí: počítání je anonymní, bez cookies — žádné osobní údaje se neukládají.</p><?php
  if (!$ok): ?>
    <div class="err">Statistiky nejsou zatím dostupné (žádná data). Početní záznamy vznikají při návštěvách a staženích.</div>
<?php else: ?>
  <section>
    <div class="stats-cards">
      <div class="stats-card"><div class="num"><?php echo number_format((int)$tot['views'], 0, ',', '&nbsp;'); ?></div><div class="lbl">zobrazení karet celkem</div></div>
      <div class="stats-card"><div class="num"><?php echo number_format((int)$tot['dls'], 0, ',', '&nbsp;'); ?></div><div class="lbl">stažení STL celkem</div></div>
      <div class="stats-card"><div class="num"><?php echo number_format((int)$tot['cards'], 0, ',', '&nbsp;'); ?></div><div class="lbl">karet objektů</div></div>
      <div class="stats-card"><div class="num"><?php echo number_format((int)$tot['configs'], 0, ',', '&nbsp;'); ?></div><div class="lbl">unikátních konfigurací</div></div>
    </div>
  </section>

  <section class="stats-section">
    <h2>👁 Zobrazení karet — nejnavštěvovanější</h2>
    <table class="stats">
      <tr><th>Objekt</th><th>Zobrazení</th><th class="bar-cell"></th></tr>
<?php $c = 0; foreach ($views as $obj => $n): if ($c >= 25) break; $c++; ?>
      <tr>
        <td><a href="objekt.php?id=<?php echo htmlspecialchars(strval($obj), ENT_QUOTES); ?>"><?php echo htmlspecialchars(strval($obj), ENT_QUOTES); ?></a></td>
        <td class="num"><?php echo number_format((int)$n, 0, ',', '&nbsp;'); ?></td>
        <td class="bar-cell"><div class="bar" style="width:<?php echo (int)round(100 * $n / $maxView); ?>%"></div></td>
      </tr>
<?php endforeach; ?>
    </table>
  </section>

  <section class="stats-section">
    <h2>⬇ Stažení STL — podle modelu</h2>
<?php if (!count($modelAgg)): ?>
    <p class="stats-fine">Zatím žádná stažení.</p>
<?php else: ?>
    <table class="stats">
      <tr><th>Model</th><th>Stažení</th><th class="bar-cell"></th></tr>
<?php $c = 0; foreach ($modelAgg as $mdl => $n): if ($c >= 25) break; $c++; ?>
      <tr>
        <td><strong><?php echo htmlspecialchars(strval($mdl), ENT_QUOTES); ?></strong></td>
        <td class="num"><?php echo number_format((int)$n, 0, ',', '&nbsp;'); ?></td>
        <td class="bar-cell"><div class="bar amber" style="width:<?php echo max(1, (int)round(100 * $n / max($maxModel, 1))); ?>%"></div></td>
      </tr>
<?php endforeach; ?>
    </table>
<?php endif; ?>
  </section>

  <section class="stats-section">
    <h2>⬇ Stažení STL — podle dílu</h2>
<?php if (!count($pieceAgg)): ?>
    <p class="stats-fine">Zatím žádná stažení.</p>
<?php else: ?>
    <table class="stats">
      <tr><th>Díl</th><th>Stažení</th><th class="bar-cell"></th></tr>
<?php $c = 0; foreach ($pieceAgg as $piece => $n): if ($c >= 20) break; $c++; ?>
      <tr>
        <td class="piece"><?php echo htmlspecialchars(strval($piece), ENT_QUOTES); ?></td>
        <td class="num"><?php echo number_format((int)$n, 0, ',', '&nbsp;'); ?></td>
        <td class="bar-cell"><div class="bar amber" style="width:<?php echo max(1, (int)round(100 * $n / max($maxPiece, 1))); ?>%"></div></td>
      </tr>
<?php endforeach; ?>
    </table>
  </section>

  <section class="stats-section">
    <h2>⬇ Stažení STL — nejčastější konfigurace</h2>
    <table class="stats">
      <tr><th>Konfigurace</th><th>Stažení</th><th class="bar-cell"></th></tr>
<?php $c = 0; foreach ($cfgAgg as $cfg => $n): if ($c >= 25) break; $c++; ?>
      <tr>
        <td class="piece"><?php echo htmlspecialchars(strval($cfg), ENT_QUOTES); ?></td>
        <td class="num"><?php echo number_format((int)$n, 0, ',', '&nbsp;'); ?></td>
        <td class="bar-cell"><div class="bar amber" style="width:<?php echo max(1, (int)round(100 * $n / max($maxCfg, 1))); ?>%"></div></td>
      </tr>
<?php endforeach; ?>
    </table>
    <p class="stats-fine">Konfigurace = model | provedení | patro | rozvržení | odolnost | zvony | měřítko | režim — čísla spojují dle nastavení na kartě v momentě stažení.</p>
<?php endif; ?>
  </section>

<?php if ($popAll > 0): ?>
  <section class="stats-section">
    <h2>❤️ Výzva k podpoře (popup před stažením)</h2>
    <table class="stats">
      <tr><th>Volba návštěvníka</th><th>Počet</th><th class="bar-cell"></th></tr>
      <tr>
        <td>🙏 „Určitě přispěju“</td>
        <td class="num"><?php echo number_format($popYes, 0, ',', '&nbsp;'); ?></td>
        <td class="bar-cell"><div class="bar" style="width:<?php echo max(1, (int)round(100 * $popYes / max($popAll, 1))); ?>%"></div></td>
      </tr>
      <tr>
        <td class="piece">„Kašlu na to“</td>
        <td class="num"><?php echo number_format($popNo, 0, ',', '&nbsp;'); ?></td>
        <td class="bar-cell"><div class="bar amber" style="width:<?php echo max(1, (int)round(100 * $popNo / max($popAll, 1))); ?>%"></div></td>
      </tr>
    </table>
    <p class="stats-fine">Reakce na výzvu k dobrovolnému příspěvku před stažením (odděleně od stažení STL): celkem <?php echo number_format($popAll, 0, ',', '&nbsp;'); ?>× zobrazený popup, <?php echo $popYesPct; ?>&nbsp;% návštěvníků volí příspěvěk.</p>
  </section>
<?php endif; ?>
<?php endif; ?>
</main>

<footer class="site-footer">
  <div class="wrap">
    <p>ŘOP2STL · <a href="https://klepeto.kuzelovi.cz/rop">klepeto.kuzelovi.cz/rop</a> · data z primárních pramenů · <a href="statistiky.php">📊 Statistiky</a> · <a href="ropiky.php">📖 Registr ŘOPíků</a> · <a href="registr-to.php">🏛️ Registr TO</a> · <a href="navrhy.php">📥 Navržené objekty</a> · <a href="chyby.php">🐞 Hlášení chyb</a> · <a href="mailto:vilem@kuzelovi.cz">✉️ vilem@kuzelovi.cz</a> · <a href="https://github.com/Vilda007/rop2stl" target="_blank" rel="noopener">GitHub</a> · <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank" rel="noopener" title="Creative Commons Attribution-NonCommercial-ShareAlike 4.0">CC BY-NC-SA 4.0</a></p>
    <p class="fine">Historický a modelářský projekt. Všechny výkresy a 3D modely jsou generovány z jednoho parametrického zdroje.</p>
    <p class="fine build-meta">__ROP_BUILD_INFO__</p>
  </div>
</footer>
</body>
</html>
