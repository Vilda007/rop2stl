<?php
// statistiky.php — stránka „Statistiky“: zobrazení karet + stažení STL (vizualizace).
// Data z api/stats.php?act=s (file-backed JSON, mimo nasazený podstrom). Klepeto · 2026-12-11
header("X-Powered-By:");
// Data čtu přímo z file-backed JSON (stejné umístění jako api/stats.php) — bez HTTP fetch:
// - live: <subdom>/rop-stats/stats-v1.json (nad nasazeným podstromem, přežije rsync/FTP deploy)
$dataDir = getenv('ROP_STATS_DIR') ?: (dirname(__DIR__, 1) . '/rop-stats');
$raw = @file_get_contents($dataDir . '/stats-v1.json');
$st = $raw !== false ? json_decode($raw, true) : null;
$ok = is_array($st) && isset($st['views']);
function rop_view_n(array $st, string $k): int { return (int)($st['views'][$k] ?? 0); }
function cfg_parts(string $k): array {
  $p = explode('|', $k);
  return ['obj' => $p[0] ?? '?', 'piece' => $p[1] ?? '?', 'cfg' => implode('|', array_slice($p, 2)) ?: '?'];
}
?>
<!DOCTYPE html>
<html lang="cs">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Statistiky — zobrazení karet a stažení STL | ŘOP2STL</title>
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
  <p class="stats-fine">Zobrazení karet objektů a stažení STL (varianty × konfigurace měřítka/provedení). Soukromí: počítání je anonymní, bez cookies — žádné osobní údaje se neukládají.</p>

  <?php if (!$ok): ?>
    <div class="err">Statistiky nejsou zatím dostupné (žádná data). Početní záznamy vznikají při návštěvách a staženích.</div>
  <?php else:
    $views = (array)($st['views'] ?? []);
    $dls = (array)($st['dls'] ?? []);
    $tot = (array)($st['totals'] ?? ['views' => 0, 'dls' => 0, 'cards' => 0, 'configs' => 0]);
    // views/dls z raw JSON nejsou int (jsou ['n'=>…,'last'=>…]) — přepočítám na n
    $viewsI = []; foreach ($views as $k => $e) $viewsI[(string)$k] = is_array($e) ? (int)($e['n'] ?? 0) : (int)$e;
    $views = $viewsI;
    $dlsI = []; foreach ($dls as $k => $e) $dlsI[(string)$k] = is_array($e) ? (int)($e['n'] ?? 0) : (int)$e;
    $dls = $dlsI;
    // totals: raw JSON nemá totals → spočítám z views/dls
    $tot = [
      'views' => array_sum($views),
      'dls' => array_sum($dls),
      'cards' => count($views),
      'configs' => count($dls),
    ];
    arsort($views); arsort($dls);
    $maxView = max(1, count($views) ? max($views) : 1);
    // TOP konfigurace = agregace přes obj*piece
    $cfgAgg = $pieceAgg = [];
    foreach ($dls as $k => $n) {
      $p = cfg_parts((string)$k);
      $cfgAgg[$p['cfg']] = ($cfgAgg[$p['cfg']] ?? 0) + $n;
      $pieceAgg[$p['piece']] = ($pieceAgg[$p['piece']] ?? 0) + $n;
    }
    arsort($cfgAgg); arsort($pieceAgg);
    $maxCfg = max(1, $cfgAgg ? max($cfgAgg) : 1);
    $maxPiece = max(1, $pieceAgg ? max($pieceAgg) : 1);
  ?>
  <section>
    <div class="stats-cards">
      <div class="stats-card"><div class="num"><?= number_format((int)$tot['views'], 0, ',', '&nbsp;') ?></div><div class="lbl">zobrazení karet celkem</div></div>
      <div class="stats-card"><div class="num"><?= number_format((int)$tot['dls'], 0, ',', '&nbsp;') ?></div><div class="lbl">stažení STL celkem</div></div>
      <div class="stats-card"><div class="num"><?= number_format((int)$tot['cards'], 0, ',', '&nbsp;') ?></div><div class="lbl">karet objektů</div></div>
      <div class="stats-card"><div class="num"><?= number_format((int)$tot['configs'], 0, ',', '&nbsp;') ?></div><div class="lbl">unikátních konfigurací</div></div>
    </div>
  </section>

  <section class="stats-section">
    <h2>👁 Zobrazení karet — nejnavštěvovanější</h2>
    <table class="stats">
      <tr><th>Objekt</th><th>Zobrazení</th><th class="bar-cell"></th></tr>
      <?php foreach (array_slice($views, 0, 25, true) as $obj => $n): ?>
      <tr>
        <td><a href="objekt.php?id=<?= htmlspecialchars((string)$obj, ENT_QUOTES) ?>"><?= htmlspecialchars((string)$obj, ENT_QUOTES) ?></a></td>
        <td class="num"><?= number_format((int)$n, 0, ',', '&nbsp;') ?></td>
        <td class="bar-cell"><div class="bar" style="width:<?= max(1, (int)round(100 * $n / $maxView)) ?>%"></div></td>
      </tr>
      <?php endforeach; ?>
    </table>
  </section>

  <section class="stats-section">
    <h2>⬇ Stažení STL — podle dílu</h2>
    <table class="stats">
      <tr><th>Díl</th><th>Stažení</th><th class="bar-cell"></th></tr>
      <?php foreach (array_slice($pieceAgg, 0, 20, true) as $piece => $n): ?>
      <tr>
        <td class="piece"><?= htmlspecialchars((string)$piece, ENT_QUOTES) ?></td>
        <td class="num"><?= number_format((int)$n, 0, ',', '&nbsp;') ?></td>
        <td class="bar-cell"><div class="bar amber" style="width:<?= max(1, (int)round(100 * $n / $maxPiece)) ?>%"></div></td>
      </tr>
      <?php endforeach; ?>
    </table>
  </section>

  <section class="stats-section">
    <h2>⬇ Stažení STL — nejčastější konfigurace</h2>
    <?php if (!$dls): ?>
      <p class="stats-fine">Zatím žádná stažení.</p>
    <?php else: ?>
    <table class="stats">
      <tr><th>Konfigurace</th><th>Stažení</th><th class="bar-cell"></th></tr>
      <?php foreach (array_slice($cfgAgg, 0, 25, true) as $cfg => $n): ?>
      <tr>
        <td class="piece"><?= htmlspecialchars((string)$cfg, ENT_QUOTES) ?></td>
        <td class="num"><?= number_format((int)$n, 0, ',', '&nbsp;') ?></td>
        <td class="bar-cell"><div class="bar amber" style="width:<?= max(1, (int)round(100 * $n / $maxCfg)) ?>%"></div></td>
      </tr>
      <?php endforeach; ?>
    </table>
    <p class="stats-fine">Konfigurace = provedení | patro | rozvržení | odolnost | zvony | měřítko | režim — čísla spojují dle nastavení na kartě v momentě stažení.</p>
    <?php endif; ?>
  </section>
  <?php endif; ?>
</main>

<footer class="site-footer">
  <div class="wrap">
    <p>ŘOP2STL · <a href="index.php">Zpět do databáze</a> · <a href="https://github.com/Vilda007/rop2stl" target="_blank" rel="noopener">GitHub</a></p>
    <p class="fine">Geometrie vychází z primárních pramenů Denkschrift OKH 1941 a KST archivu ŘOP 1937.</p>
  </div>
</footer>
</body>
</html>
