<?php
// api/stats.php — počítadlo zobrazení karet + statistiky stažení STL + volby popupu výzvy k podpoře.
// PHP 4.3.8 kompatibilní hosting (klepeto.kuzelovi.cz) — žádné ??/?:/type hints/json_*.
// File-backed plain-text store (tab-separated lines), data dir OUTSIDE the deployed
// subtree (survives rsync/FTP deploys); soubor .ht-* je na Apache nedosažitelný (403).
// Klepeto · ŘOP2STL · 2026-12-11 · 2026-12-25 (act=p + migrace legacy popup klíčů)
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('Content-Type: application/json; charset=utf-8');

// data dir: repo: <root>/rop-stats · live: /<site-root>/rop-stats (sibling of deployed rop/)
// env override possible: putenv('ROP_STATS_DIR=...') → getenv('ROP_STATS_DIR')
$dataDir = getenv('ROP_STATS_DIR');
if ($dataDir === false || $dataDir === '') $dataDir = dirname(__FILE__) . '/../../rop-stats';
$DATA_PATH = $dataDir . '/.ht-stats.pstore';
$VIEW_WINDOW = 30;      // s — opakované zobrazení stejné IP se nepočítá
$DL_WINDOW = 10;        // s — opakované stažení stejné konfigurace se nepočítá
$MARK_KEEP = 86400;     // s — dedup značky starší než 24 h se zahazují

if (!is_dir($dataDir)) { @mkdir($dataDir, 0777); }

/* ---- hand-built JSON (PHP4-safe, pattern z heligonka/db.php) ---- */
function jt_esc($s) {
    $s = str_replace('\\', '\\\\', $s);
    $s = str_replace('"', '\\"', $s);
    $s = str_replace("\r", '\\r', $s);
    $s = str_replace("\n", '\\n', $s);
    $s = str_replace('</', '<\\/', $s);
    $out = ''; $len = strlen($s);
    for ($i = 0; $i < $len; $i++) {
        $c = ord($s[$i]);
        if ($c < 32) $out .= sprintf('\\u%04x', $c); else $out .= $s[$i];
    }
    return $out;
}
function jt_json($v) {
    if (is_null($v)) return 'null';
    if (is_bool($v)) return $v ? 'true' : 'false';
    if (is_int($v) || is_float($v)) return strval($v);
    if (is_string($v)) return '"' . jt_esc($v) . '"';
    if (is_array($v)) {
        $isList = true; $i = 0;
        foreach (array_keys($v) as $k) { if ($k !== $i) { $isList = false; break; } $i++; }
        $parts = array();
        if ($isList) {
            foreach ($v as $item) $parts[] = jt_json($item);
            return '[' . implode(',', $parts) . ']';
        }
        foreach ($v as $k => $item) $parts[] = '"' . jt_esc(strval($k)) . '":' . jt_json($item);
        return '{' . implode(',', $parts) . '}';
    }
    return 'null';
}
function jresp($j) { echo jt_json($j); exit; }
function jbad($why) {
    header('HTTP/1.0 400 Bad Request');
    $err = array('ok' => 0, 'err' => $why);
    echo jt_json($err);
    exit;
}

/* Anonymní klíč návštěvníka: hash reálné IP + User-Agent (proxy-aware: X-Real-IP → XFF → REMOTE_ADDR). */
function rop_client_ip() {
    if (!empty($_SERVER['HTTP_X_REAL_IP']) && trim($_SERVER['HTTP_X_REAL_IP']) !== '') return trim($_SERVER['HTTP_X_REAL_IP']);
    if (!empty($_SERVER['HTTP_X_FORWARDED_FOR'])) {
        $parts = explode(',', $_SERVER['HTTP_X_FORWARDED_FOR']);
        $ip = trim($parts[0]);
        if ($ip !== '') return $ip;
    }
    if (isset($_SERVER['REMOTE_ADDR']) && $_SERVER['REMOTE_ADDR'] !== '') return $_SERVER['REMOTE_ADDR'];
    return '0.0.0.0';
}
$ipv = rop_client_ip();
$ua = isset($_SERVER['HTTP_USER_AGENT']) ? $_SERVER['HTTP_USER_AGENT'] : '';
$visitKey = sha1($ipv . '|' . $ua);

$act = isset($_GET['act']) ? strval($_GET['act']) : '';
if ($act === '' && isset($_GET['a'])) $act = strval($_GET['a']);
if ($act === '' && isset($_GET['op'])) $act = strval($_GET['op']);
if ($act === 'v' || $act === 'view') $act = 'v';
if ($act === 'd' || $act === 'dl' || $act === 'download') $act = 'd';
if ($act === 'p' || $act === 'popup' || $act === 'support') $act = 'p';
if ($act === 's' || $act === 'summary' || $act === 'stats') $act = 's';
if ($act === 't' || $act === 'totals') $act = 't';
if ($act !== 'v' && $act !== 'd' && $act !== 'p' && $act !== 's' && $act !== 't')
    jbad('act in {v=view, d=download, p=support-popup, s=summary, t=totals}');

/* klíče objektů: [a-z0-9_-]; piece/cfg: bezpečná podmnožina */
function clampKey($v, $re, $def) {
    if (preg_match('/^(' . $re . ')$/', $v)) return $v;
    if (strlen($v) > 200) return 'x';
    $s = preg_replace('/[^' . str_replace('/', '', $re) . ']/', '', $v);
    if (empty($s)) $s = $def;
    return substr($s, 0, 120);
}

/* ---- store: tab-separated plain text ----
   V\t<obj>\t<n>                       — zobrazení karty objektu
   D\t<obj|piece|cfg>\t<n>             — stažení konkrétní konfigurace dílu
   P\t<yes|no>\t<n>                   — volba v popupu výzvy k podpoře (act=p)
   M\t<v|d|p>\t<iphash>\t<vkey>\t<ts> — dedup značka (poslední ping daného návštěvníka)
   S\t<ts>                             — začátek počítání
   POZOR (Vilda 25.12.2026): staré app-object.js logovalo popup výzvy k platbě jako
   act=d&obj=support&piece=yes|no&cfg=popup → znečišťovalo statistiku stažení STL.
   loadStore() tyto klíče TRVALE migruje do samostatného počítadla 'pop', takže
   i cacheované staré klienty se započítají správně a store se při prvním zápisu vyčistí. */
function storeKey($s, $iphash, $vkey) { return $s . "\x01" . $iphash . "\x01" . $vkey; }
function rop_pop_migrate(&$st, $dkey, $n) {
    $segs = explode('|', $dkey);
    if (count($segs) >= 2 && ($segs[0] === 'support') && ($segs[1] === 'yes' || $segs[1] === 'no')) {
        $pk = $segs[1];
        if (isset($st['pop'][$pk])) $st['pop'][$pk] = (int)$st['pop'][$pk] + (int)$n;
        else $st['pop'][$pk] = (int)$n;
        return true;
    }
    return false;
}
function loadStore() {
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
            if (rop_pop_migrate($st, $p[1], (int)$p[2])) continue; /* legacy popup → pop */
            $st['dls'][$p[1]] = (int)$p[2];
        }
        else if ($p[0] === 'P' && count($p) >= 3) $st['pop'][$p[1]] = (int)$p[2];
        else if ($p[0] === 'M' && count($p) >= 5) $st['marks'][storeKey($p[1], $p[2], $p[3])] = (int)$p[4];
        else if ($p[0] === 'S' && count($p) >= 2) $st['started'] = (int)$p[1];
    }
    fclose($fh);
    return $st;
}
function saveStore($st) {
    global $DATA_PATH;
    $out = '';
    foreach ($st['views'] as $k => $n) $out .= 'V' . "\t" . $k . "\t" . (int)$n . "\n";
    foreach ($st['dls'] as $k => $n) $out .= 'D' . "\t" . $k . "\t" . (int)$n . "\n";
    foreach ($st['pop'] as $k => $n) $out .= 'P' . "\t" . $k . "\t" . (int)$n . "\n";
    foreach ($st['marks'] as $k => $ts) {
        $m = explode("\x01", $k);
        if (count($m) !== 3) continue;
        $out .= 'M' . "\t" . $m[0] . "\t" . $m[1] . "\t" . $m[2] . "\t" . (int)$ts . "\n";
    }
    $out .= 'S' . "\t" . (int)$st['started'] . "\n";
    $tmp = $DATA_PATH . '.tmp';
    $fh = @fopen($tmp, 'w');
    if (!$fh) return;
    @flock($fh, LOCK_EX);
    @fwrite($fh, $out);
    @fflush($fh);
    @flock($fh, LOCK_UN);
    @fclose($fh);
    @rename($tmp, $DATA_PATH);
}

$reObj = '[a-z0-9][a-z0-9_-]{0,47}';

/* act=p: volba v popupu výzvy k podpoře (yes|no) — NEJSOU to stažení STL! */
if ($act === 'p') {
    $c = isset($_GET['c']) ? strval($_GET['c']) : '';
    if ($c === '' && isset($_GET['piece'])) $c = strval($_GET['piece']);
    if ($c === '' && isset($_GET['choice'])) $c = strval($_GET['choice']);
    if ($c !== 'yes' && $c !== 'no') jbad('c in {yes, no}');
    $lockFh = @fopen($DATA_PATH . '.lock', 'w');
    if ($lockFh) @flock($lockFh, LOCK_EX);
    $st = loadStore();
    $now = time();
    $mkey = storeKey('p', $visitKey, $c);
    $lastTs = isset($st['marks'][$mkey]) ? (int)$st['marks'][$mkey] : 0;
    if ($now - $lastTs >= $DL_WINDOW) {
        if (!isset($st['pop'][$c])) $st['pop'][$c] = 0;
        $st['pop'][$c] = (int)$st['pop'][$c] + 1;
        $st['marks'][$mkey] = $now;
        if ($st['started'] === 0) $st['started'] = $now;
    }
    $purged = array();
    foreach ($st['marks'] as $k => $ts) if ($now - (int)$ts <= $MARK_KEEP) $purged[$k] = $ts;
    $st['marks'] = $purged;
    saveStore($st);
    if ($lockFh) { @flock($lockFh, LOCK_UN); @fclose($lockFh); }
    $r = array('ok' => 1, 'n' => (isset($st['pop'][$c]) ? (int)$st['pop'][$c] : 0));
    jresp($r);
}

if ($act === 'v' || $act === 'd') {
    $obj = clampKey(empty($_GET['obj']) ? 'x' : strval($_GET['obj']), $reObj, 'x');
    $lockFh = @fopen($DATA_PATH . '.lock', 'w');
    if ($lockFh) @flock($lockFh, LOCK_EX);
    $st = loadStore();
    $now = time();
    if ($act === 'v') {
        $mkey = storeKey('v', $visitKey, $obj);
        $lastTs = isset($st['marks'][$mkey]) ? (int)$st['marks'][$mkey] : 0;
        if ($now - $lastTs >= $VIEW_WINDOW) {
            if (!isset($st['views'][$obj])) $st['views'][$obj] = 0;
            $st['views'][$obj] = (int)$st['views'][$obj] + 1;
            $st['marks'][$mkey] = $now;
            if ($st['started'] === 0) $st['started'] = $now;
        }
        $n = isset($st['views'][$obj]) ? (int)$st['views'][$obj] : 0;
    } else {
        $piece = clampKey(empty($_GET['piece']) ? 'x' : strval($_GET['piece']), '[a-z0-9_-]{1,24}', 'x');
        $cfg = clampKey(empty($_GET['cfg']) ? 'x' : strval($_GET['cfg']), '[A-Za-z0-9|=\-._:]{0,160}', 'x');
        $key = $obj . '|' . $piece . '|' . $cfg;
        if ($key !== 'x|x|x') {
            $mkey = storeKey('d', $visitKey, $key);
            $lastTs = isset($st['marks'][$mkey]) ? (int)$st['marks'][$mkey] : 0;
            if ($now - $lastTs >= $DL_WINDOW) {
                if (!isset($st['dls'][$key])) $st['dls'][$key] = 0;
                $st['dls'][$key] = (int)$st['dls'][$key] + 1;
                $st['marks'][$mkey] = $now;
                if ($st['started'] === 0) $st['started'] = $now;
            }
            $n = isset($st['dls'][$key]) ? (int)$st['dls'][$key] : 0;
        } else { $n = 0; }
    }
    // purge starých dedup značek (> 24 h)
    $purged = array();
    foreach ($st['marks'] as $k => $ts) if ($now - (int)$ts <= $MARK_KEEP) $purged[$k] = $ts;
    $st['marks'] = $purged;
    saveStore($st);
    if ($lockFh) { @flock($lockFh, LOCK_UN); @fclose($lockFh); }
    $r = array('ok' => 1, 'n' => $n);
    jresp($r);
}

$st = loadStore();
if ($act === 't') {
    $tv = 0; foreach ($st['views'] as $n) $tv += (int)$n;
    $td = 0; foreach ($st['dls'] as $n) $td += (int)$n;
    $tp = 0; foreach ($st['pop'] as $n) $tp += (int)$n;
    $r = array('ok' => 1, 'views' => $tv, 'dls' => $td, 'popups' => $tp, 'started' => ($st['started'] === 0 ? null : (int)$st['started']));
    jresp($r);
}

/* act === 's': plný výpis (bez dedup značek) */
$tv = 0; foreach ($st['views'] as $n) $tv += (int)$n;
$td = 0; foreach ($st['dls'] as $n) $td += (int)$n;
$tp = 0; foreach ($st['pop'] as $n) $tp += (int)$n;
$r = array(
    'ok' => 1,
    'started' => ($st['started'] === 0 ? null : (int)$st['started']),
    'views' => $st['views'],
    'dls' => $st['dls'],
    'pop' => $st['pop'],
    'totals' => array('views' => $tv, 'dls' => $td, 'popups' => $tp, 'cards' => count($st['views']), 'configs' => count($st['dls'])),
);
jresp($r);
