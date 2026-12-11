<?php
// stats.php — počítadlo zobrazení karet + statistiky stažení STL.
// File-backed JSON, data dir OUTSIDE the deployed subtree (survives rsync/FTP deploys).
// Klepeto · ŘOP2STL · 2026-12-11
declare(strict_types=1);
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('Content-Type: application/json; charset=utf-8');

// data dir: repo: <root>/rop-stats · live: <subdom>/rop-stats (sibling of deployed rop/)
// env override possible: putenv('ROP_STATS_DIR=...') → getenv('ROP_STATS_DIR')
$dataDir = getenv('ROP_STATS_DIR') ?: (dirname(__DIR__, 2) . '/rop-stats');
$DATA_PATH = $dataDir . '/stats-v1.json';
$VIEW_WINDOW = 30;      // s — opakované zobrazení stejné IP se nepočítá
$DL_WINDOW = 10;        // s — opakované stažení stejné konfigurace se nepočítá

if (!is_dir($dataDir)) { @mkdir($dataDir, 0755, true); }

function respond(array $j): void {
  echo json_encode($j, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
  exit;
}
function bad(string $why): void {
  http_response_code(400);
  respond(['ok' => 0, 'err' => $why]);
}

// Anonimní klíč návštěvníka: hash IP + User-Agent — do dat nikdy necpu raw IP/UA.
$visitKey = hash('sha256', ($_SERVER['REMOTE_ADDR'] ?? '0.0.0.0') . '|' . ($_SERVER['HTTP_USER_AGENT'] ?? ''));

$act = '';
foreach (['act', 'a', 'op'] as $k) { $act = (string)($_GET[$k] ?? ''); if ($act !== '') break; }
switch ($act) {
  case 'v': case 'view': $act = 'v'; break;
  case 'd': case 'dl': case 'download': $act = 'd'; break;
  case 's': case 'summary': case 'stats': $act = 's'; break;
  case 't': case 'totals': $act = 't'; break;
  default:
    bad('act ∈ {v=view, d=download, s=summary, t=totals}');
}

// klíče objektů: id souboru [a-z0-9_-]; piece, cfg: bezpečná podmnožina
function clampKey(string $v, string $re, string $def = 'x'): string {
  if (preg_match('/^(' . $re . ')$/', $v)) return $v;
  if (strlen($v) > 200) return 'x';
  $s = preg_replace('/[^' . str_replace('/', '', $re) . ']/', '', $v);
  return ($s === '') ? $def : substr($s, 0, 120);
}

// load & save (atomicky, flock)
function loadStats(): array {
  global $DATA_PATH;
  $j = ['views' => [], 'dls' => [], 'meta' => ['started' => null]];
  if (!is_file($DATA_PATH)) return $j;
  $raw = @file_get_contents($DATA_PATH);
  if ($raw === false) return $j;
  $o = json_decode($raw, true);
  return is_array($o) ? $o : $j;
}
function saveStats(array $st): void {
  global $DATA_PATH;
  $tmp = $DATA_PATH . '.tmp';
  $json = json_encode($st, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
  if ($json === false) return;
  $fh = fopen($tmp, 'c');
  if (!$fh) return;
  flock($fh, LOCK_EX);
  ftruncate($fh, 0);
  fwrite($fh, $json);
  fflush($fh);
  flock($fh, LOCK_UN);
  fclose($fh);
  @rename($tmp, $DATA_PATH);
}

$reObj = '[a-z0-9][a-z0-9_-]{0,47}';

if ($act === 'v' || $act === 'd') {
  $obj = clampKey((string)($_GET['obj'] ?? 'x'), $reObj);
  // open file with exclusive lock to avoid lost updates
  $lockFp = fopen($DATA_PATH . '.lock', 'c');
  if ($lockFp) flock($lockFp, LOCK_EX);
  $st = loadStats();
  $now = time();
  if ($act === 'v') {
    if (!isset($st['views'][$obj])) $st['views'][$obj] = ['n' => 0, 'last' => []];
    $last = (array)($st['views'][$obj]['last'] ?? []);
    $ts = (int)($last[$visitKey] ?? 0);
    if ($now - $ts >= $VIEW_WINDOW) {
      $st['views'][$obj]['n'] = (int)$st['views'][$obj]['n'] + 1;
      $last[$visitKey] = $now;
      // purge staré klíče (> 24 h) aby soubor rostl pomalu
      foreach ($last as $k => $t) if ($now - (int)$t > 86400) unset($last[$k]);
      $st['views'][$obj]['last'] = $last;
      if ($st['meta']['started'] === null) $st['meta']['started'] = $now;
    }
    $n = (int)$st['views'][$obj]['n'];
  } else {
    $piece = clampKey((string)($_GET['piece'] ?? 'x'), '[a-z0-9_-]{1,24}');
    $cfg = clampKey((string)($_GET['cfg'] ?? 'x'), '[a-z0-9|=\\-._:]{0,160}');
    $key = $obj . '|' . $piece . '|' . $cfg;
    if ($key !== 'x|x|x') {
      if (!isset($st['dls'][$key])) $st['dls'][$key] = ['n' => 0, 'last' => []];
      $last = (array)($st['dls'][$key]['last'] ?? []);
      $ts = (int)($last[$visitKey] ?? 0);
      if ($now - $ts >= $DL_WINDOW) {
        $st['dls'][$key]['n'] = (int)$st['dls'][$key]['n'] + 1;
        $last[$visitKey] = $now;
        foreach ($last as $k => $t) if ($now - (int)$t > 86400) unset($last[$k]);
        $st['dls'][$key]['last'] = $last;
        if ($st['meta']['started'] === null) $st['meta']['started'] = $now;
      }
      $n = (int)$st['dls'][$key]['n'];
    } else { $n = 0; }
  }
  saveStats($st);
  if ($lockFp) { flock($lockFp, LOCK_UN); fclose($lockFp); }
  respond(['ok' => 1, 'n' => $n]);
}

$st = loadStats();
if ($act === 't') {
  $tv = 0; foreach ($st['views'] as $o) $tv += (int)($o['n'] ?? 0);
  $td = 0; foreach ($st['dls'] as $e) $td += (int)($e['n'] ?? 0);
  respond(['ok' => 1, 'views' => $tv, 'dls' => $td, 'started' => $st['meta']['started'] ?? null]);
}

// act === 's': plný výpis bez IP-hash klíčů 'last'
$views = [];
foreach (($st['views'] ?? []) as $obj => $e) $views[(string)$obj] = (int)($e['n'] ?? 0);
$dls = [];
foreach (($st['dls'] ?? []) as $key => $e) $dls[(string)$key] = (int)($e['n'] ?? 0);
respond([
  'ok' => 1,
  'started' => $st['meta']['started'] ?? null,
  'views' => $views,
  'dls' => $dls,
  'totals' => [
    'views' => array_sum($views),
    'dls' => array_sum($dls),
    'cards' => count($views),
    'configs' => count($dls),
  ],
]);
