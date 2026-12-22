<?php
// ŘOP2STL — formular-api.php · (c) projektní záznam, bez third-party
// Příjem hlášení chyb (action=chyba) a návrhů nových objektů (action=navrh).
// Bezpečnost: honeypot + timing + per-day token (salt mimo webroot-nazev .ht-*) +
// rate-limit per IP + whitelisty + length caps; data jako NDJSON (oddělovač \x1F).
// PHP 4.3.8-kompatibilní (array syntax, žádné elvis `?:`, žádné explode()[0], JSON ručně).

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

function fa_out($status, $msg, $n) {
  $m = str_replace('\\', '\\\\', $msg);
  $m = str_replace('"', '\\"', $m);
  $m = str_replace(array("\r", "\n", "\t"), array(' ', ' ', ' '), $m);
  $m = str_replace('</', '<\\/', $m);
  if ($status === 'ok') {
    echo '{"status":"ok","n":' . intval($n) . '}';
  } else {
    echo '{"status":"err","msg":"' . $m . '"}';
  }
  exit;
}

function fa_client_ip() {
  if (isset($_SERVER['HTTP_X_REAL_IP'])) return $_SERVER['HTTP_X_REAL_IP'];
  if (isset($_SERVER['HTTP_X_FORWARDED_FOR'])) {
    $xff = $_SERVER['HTTP_X_FORWARDED_FOR'];
    $p = strpos($xff, ',');
    if ($p !== false) return trim(substr($xff, 0, $p));
    return trim($xff);
  }
  return isset($_SERVER['REMOTE_ADDR']) ? $_SERVER['REMOTE_ADDR'] : 'unknown';
}

function fa_read_salt($dataDir) {
  $f = $dataDir . '/.ht-form-salt';
  if (is_file($f)) {
    $s = trim(@file_get_contents($f));
    if (strlen($s) >= 20) return $s;
  }
  $s = substr(md5(uniqid(mt_rand())), 0, 32);
  $fp = @fopen($f, 'w');
  if (!$fp) fa_out('err', 'server: nepodařilo se uložit salt', 0);
  fwrite($fp, $s);
  fclose($fp);
  @chmod($f, 0644);
  return $s;
}

function fa_text($name, $minLen, $maxLen, $lettersMin) {
  if (!isset($_POST[$name])) return false;
  $t = $_POST[$name];
  $t = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/', ' ', $t);
  $t = str_replace(chr(31), ' ', $t);
  $t = trim($t);
  if (strlen($t) < $minLen) return false;
  if (strlen($t) > $maxLen) $t = substr($t, 0, $maxLen);
  $mLetters = array();
  preg_match_all('/[a-z0-9ěščřžýáíéúůťďňó]/i', $t, $mLetters);
  $letters = count($mLetters[0]);
  if ($letters < $lettersMin) return false;
  return $t;
}

function fa_row_esc($v) {
  $v = (string)$v;
  $v = str_replace(array("\r\n", "\r"), "\n", $v);
  $v = str_replace('\\', '\\\\', $v);
  $v = str_replace("\n", '\\n', $v);
  $v = str_replace(chr(31), ';', $v);
  return $v;
}

function fa_line_append($path, $line) {
  $fp = @fopen($path, 'a');
  if (!$fp) return false;
  if (!flock($fp, LOCK_EX)) { fclose($fp); return false; }
  fwrite($fp, $line . "\n");
  fflush($fp);
  flock($fp, LOCK_UN);
  fclose($fp);
  return true;
}

function fa_smtp_read($fp) {
  $out = '';
  while (($l = fgets($fp, 512)) !== false) {
    $out .= $l;
    if (strlen($l) >= 4 && $l[3] === ' ') break;
  }
  return $out;
}

// notifikace e-mailem (best-effort; platí: nechtí zlomit ukládání hlášení)
function fa_mlog($dataDir, $msg) {
  $fp = @fopen($dataDir . '/.ht-maillog', 'a');
  if ($fp) { fwrite($fp, date('Y-m-d H:i:s') . ' ' . $msg . "\n"); fclose($fp); }
}

function fa_mail_notify($dataDir, $subjectText, $bodyText) {
  fa_mlog($dataDir, 'start ' . substr(str_replace(chr(10), ' ', $subjectText), 0, 60));
  $credFile = $dataDir . '/.ht-form-mail';
  if (!is_file($credFile)) { fa_mlog($dataDir, 'no-cred'); return; }
  $user = '';
  $pass = '';
  $to = 'vilem@kuzelovi.cz';
  foreach (file($credFile) as $l) {
    $l = trim($l);
    $p = strpos($l, '=');
    if ($p === false) continue;
    $k = substr($l, 0, $p);
    $v = substr($l, $p + 1);
    if ($k === 'MAIL_USER') $user = $v;
    if ($k === 'MAIL_PASS') $pass = $v;
    if ($k === 'MAIL_NOTIFY_TO') $to = $v;
  }
  if ($user === '' || $pass === '' || $to === '') { fa_mlog($dataDir, 'parse-fail'); return; }
  $fp = @fsockopen('mail.don.cz', 25, $eN, $eS, 12);
  if (!$fp) { fa_mlog($dataDir, 'sock-fail ' . $eN . ' ' . $eS); return; }
  fa_smtp_read($fp);
  fputs($fp, "EHLO formular-api.kuzelovi.cz\r\n");
  fa_smtp_read($fp);
  fputs($fp, "AUTH LOGIN\r\n");
  fa_smtp_read($fp);
  fputs($fp, base64_encode($user) . "\r\n");
  fa_smtp_read($fp);
  fputs($fp, base64_encode($pass) . "\r\n");
  $auth = fa_smtp_read($fp);
  if (strpos($auth, '235') !== 0) { fa_mlog($dataDir, 'auth-fail ' . substr($auth, 0, 20)); fclose($fp); return; }
  fputs($fp, 'MAIL FROM:<' . $user . ">\r\n");
  fa_smtp_read($fp);
  fputs($fp, 'RCPT TO:<' . $to . ">\r\n");
  $m2 = fa_smtp_read($fp);
  if (strpos($m2, '250') === false) { fa_mlog($dataDir, 'rcpt-fail ' . substr($m2, 0, 25)); fclose($fp); return; }
  fputs($fp, "DATA\r\n");
  fa_smtp_read($fp);
  $subjEnc = '=?UTF-8?B?' . base64_encode($subjectText) . '?=';
  $hdr = 'From: Klepeto formular <' . $user . ">\r\n"
       . 'To: <' . $to . ">\r\n"
       . 'Subject: ' . $subjEnc . "\r\n"
       . "MIME-Version: 1.0\r\n"
       . "Content-Type: text/plain; charset=UTF-8\r\n\r\n";
  $body = str_replace("\r\n", "\n", $bodyText);
  $body = str_replace("\n", "\r\n", $body);
  $body = preg_replace('/^\./m', '..', $body);
  fputs($fp, $hdr . $body . "\r\n.\r\n");
  $dataResp = fa_smtp_read($fp);
  fa_mlog($dataDir, 'data ' . preg_replace('/[^\x20-\x7E]/', '?', $dataResp));
  fputs($fp, "QUIT\r\n");
  fa_smtp_read($fp);
  fclose($fp);
}

function fa_count_lines($path) {
  if (!is_file($path)) return 0;
  $n = 0;
  $fh = @fopen($path, 'r');
  if (!$fh) return 0;
  while (!feof($fh)) { $l = fgets($fh); if ($l !== false && trim($l) !== '') $n++; }
  fclose($fh);
  return $n;
}

function fa_rl_check($dataDir, $ipHash, $action) {
  $f = $dataDir . '/.ht-form-rl';
  $now = time();
  $lines = array();
  if (is_file($f)) {
    foreach (file($f) as $l) {
      $l = trim($l);
      if ($l === '') continue;
      $parts = explode(' ', $l);
      if (count($parts) != 3) continue;
      if (intval($parts[1]) < $now - 86400) continue;
      $lines[] = $l;
    }
  }
  $perIp = 0; $global = 0;
  $capIp = ($action === 'chyba') ? 4 : 3;
  foreach ($lines as $l) {
    $global++;
    $b = explode(' ', $l);
    if (count($b) == 3 && $b[0] === $ipHash && ($b[2] === 'chyba' || $b[2] === 'navrh')) {
      if ($b[2] === $action) $perIp++;
    }
  }
  if ($perIp >= $capIp) { fa_out('err', 'příliš mnoho hlášení z téže sítě — zkus to zítra', 0); }
  if ($global >= 300) { fa_out('err', 'server zatížen — zkus to později', 0); }
  $lines[] = $ipHash . ' ' . $now . ' ' . $action;
  if (count($lines) > 400) { $lines = array_slice($lines, -400); }
  $fp = @fopen($f, 'w');
  if ($fp) { fwrite($fp, implode("\n", $lines) . "\n"); fclose($fp); }
}

// ---------- MAIN ----------
if ($_SERVER['REQUEST_METHOD'] !== 'POST') { fa_out('err', 'pouze POST', 0); }
$root = dirname(__FILE__);
$dataDir = $root . '/data';

$action = isset($_POST['action']) ? $_POST['action'] : '';
if ($action !== 'chyba' && $action !== 'navrh') { fa_out('err', 'neznámá akce', 0); }

$salt = fa_read_salt($dataDir);
$ip = fa_client_ip();
$ipHash = substr(md5($salt . '|' . $ip), 0, 10);

// honeypot + timing (tiché odmítnutí — botům vracíme "ok", neukládáme nic)
if (isset($_POST['web']) && $_POST['web'] !== '') { fa_out('ok', '', 0); }
if (!isset($_POST['ts0']) || !preg_match('/^\d{1,12}$/', $_POST['ts0'])) { fa_out('err', 'chybí kontrolní pole', 0); }
$delta = time() - intval($_POST['ts0']);
if ($delta < 4 || $delta > 86400) { fa_out('err', 'formulář je starý nebo byl odeslán příliš rychle — načti stránku znovu', 0); }

$cid = isset($_POST['cid']) ? preg_replace('/[^a-z0-9_-]/', '', $_POST['cid']) : '';

// token: substr(md5(salt|action|cid|Ymd),0,12) — kontrola proti naivním botům
$tok = isset($_POST['token']) ? preg_replace('/[^a-z0-9]/', '', $_POST['token']) : '';
if ($tok !== substr(md5($salt . '|' . $action . '|' . $cid . '|' . date('Ymd')), 0, 12)) {
  fa_out('err', 'neplatný kontrolní token — načti stránku znovu', 0);
}

fa_rl_check($dataDir, $ipHash, $action);

if ($action === 'chyba') {
  if (!preg_match('/^(a-|lo37|lo-vz|to-|h-40|5-|hel-)[a-z0-9_-]{1,60}$/', $cid)) { fa_out('err', 'neznámé ID objektu', 0); }
  $objFile = $dataDir . '/objects/' . $cid . '.json';
  $raw = '';
  if (is_file($objFile)) $raw = @file_get_contents($objFile);
  if (!$raw) { fa_out('err', 'neznámé ID objektu', 0); }
  $typ = '';
  if (isset($_POST['typ'])) $typ = substr(preg_replace('/[^a-z-]/', '', $_POST['typ']), 0, 20);
  $co = fa_text('co', 15, 20000, 15);
  if ($co === false) { fa_out('err', 'popis „co je špatně" je povinný (alespoň 15 znaků)', 0); }
  $jak = fa_text('jak', 5, 20000, 8);
  if ($jak === false) { fa_out('err', 'popis „jak to má být správně" je povinný (alespoň 8 písmen)', 0); }
  $kontakt = '';
  if (isset($_POST['kontakt'])) $kontakt = substr(trim(preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/', ' ', $_POST['kontakt'])), 0, 120);
  $build = '';
  if (isset($_POST['build'])) {
    $build = substr(trim(preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/', ' ', $_POST['build'])), 0, 200);
    if (strpos($build, '__ROP_BUILD_') === 0) $build = '';
  }
  $file = $dataDir . '/.ht-chyby.ndjson';
  $n = fa_count_lines($file) + 1;

  // Volitelné přílohy: až 3 obrázky JPG nebo PNG (max 5 MB / soubor)
  $savedImgs = array();
  if (isset($_FILES['obrazky']) && is_array($_FILES['obrazky']['tmp_name'])) {
    $tmpNames = $_FILES['obrazky']['tmp_name'];
    $errors = $_FILES['obrazky']['error'];
    $sizes = $_FILES['obrazky']['size'];
    $imgCount = 0;
    for ($fi = 0; $fi < count($tmpNames); $fi++) {
      $err = isset($errors[$fi]) ? intval($errors[$fi]) : UPLOAD_ERR_NO_FILE;
      if ($err === UPLOAD_ERR_NO_FILE) continue;
      if ($err !== UPLOAD_ERR_OK) { fa_out('err', 'chyba při nahrávání obrázku #' . ($fi + 1), 0); }
      $imgCount++;
      if ($imgCount > 3) { fa_out('err', 'lze přiložit nejvýše 3 obrázky', 0); }
      $tmp = $tmpNames[$fi];
      $sz = isset($sizes[$fi]) ? intval($sizes[$fi]) : 0;
      if ($sz <= 0 || $sz > 5 * 1024 * 1024) { fa_out('err', 'obrázek #' . $imgCount . ' musí mít nejvýše 5 MB', 0); }
      if (!is_uploaded_file($tmp)) { fa_out('err', 'neplatný nahraný soubor', 0); }
      $info = @getimagesize($tmp);
      if (!$info || ($info[2] != 2 && $info[2] != 3)) { fa_out('err', 'povoleny jsou pouze obrázky JPG nebo PNG', 0); }
      $ext = ($info[2] == 3) ? 'png' : 'jpg';
      $imgDir = $dataDir . '/chyby-img';
      if (!is_dir($imgDir)) { @mkdir($imgDir, 0755); }
      $fname = 'chyba-' . $n . '-' . $imgCount . '.' . $ext;
      if (!@move_uploaded_file($tmp, $imgDir . '/' . $fname)) { fa_out('err', 'server: uložení obrázku se nepovedlo', 0); }
      @chmod($imgDir . '/' . $fname, 0644);
      $savedImgs[] = $fname;
    }
  }
  $imgsCol = implode(',', $savedImgs);

  $row = implode(chr(31), array(
    strval($n),
    date('Y-m-d H:i') . ' (' . date('T') . ')',
    $ipHash,
    fa_row_esc($cid),
    fa_row_esc($typ),
    fa_row_esc($co),
    fa_row_esc($jak),
    fa_row_esc($kontakt),
    'čeká',
    fa_row_esc($build),
    fa_row_esc($imgsCol)
  ));
  if (!fa_line_append($file, $row)) { fa_out('err', 'server: zápis se nepovedl', 0); }
  $imgMail = '';
  if (count($savedImgs) > 0) {
    $imgMail = "Přiložené obrázky:\r\n";
    for ($si = 0; $si < count($savedImgs); $si++) {
      $imgMail .= "  https://klepeto.kuzelovi.cz/rop/data/chyby-img/" . $savedImgs[$si] . "\r\n";
    }
    $imgMail .= "\r\n";
  }
  fa_mail_notify($dataDir,
    'ŘOP2STL: Hlášení #' . $n . ' — ' . $cid . ' (' . $typ . ')',
    "Nové hlášení chyby #" . $n . "\r\n"
    . "Objekt: " . $cid . "\r\n"
    . "Typ: " . $typ . "\r\n"
    . ($build === '' ? '' : "Verze: " . $build . "\r\n")
    . "Co je špatně:\r\n" . $co . "\n\r\n"
    . "Jak by to mělo být správně:\r\n" . $jak . "\n\r\n"
    . $imgMail
    . "Kontakt: " . ($kontakt === '' ? '—' : $kontakt) . "\n\r\n"
    . "Karta: https://klepeto.kuzelovi.cz/rop/objekt.php?id=" . $cid . "\r\n"
    . "Sekce: https://klepeto.kuzelovi.cz/rop/chyby.php\r\n");
  fa_out('ok', '', $n);
  exit;
}

// action === 'navrh'
$fTitle = fa_text('title', 3, 160, 8);
if ($fTitle === false) { fa_out('err', 'název objektu je povinný (3–160 znaků)', 0); }
$fSub = '';
if (isset($_POST['subtitle'])) $fSub = substr(trim(preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/', ' ', $_POST['subtitle'])), 0, 160);
$fDesc = fa_text('desc', 10, 2500, 25);
if ($fDesc === false) { fa_out('err', 'popis objektu je povinný (alespoň 25 písmen)', 0); }
$fRegion = '';
if (isset($_POST['region'])) $fRegion = substr(preg_replace('/[^a-z0-9-]/', '', $_POST['region']), 0, 32);
$regOK = array('cs-1935-1938' => 1, 'cs-povalecne' => 1, 'zahranicni' => 1, 'pl-hel' => 1);
if (!isset($regOK[$fRegion])) { fa_out('err', 'neznámá oblast', 0); }
$fCat = '';
if (isset($_POST['category'])) $fCat = substr(preg_replace('/[^a-z0-9-]/', '', $_POST['category']), 0, 32);
$catOK = array('lo-vz-37' => 1, 'lo-vz-36' => 1, 'to' => 1, 'atypy' => 1, 'jine' => 1, 'bat-nadbrezne' => 1, 'bunkry-stanoviska' => 1, 'podpurne-infra' => 1, 'moderni-systemy' => 1);
if (!isset($catOK[$fCat])) { fa_out('err', 'neznámá kategorie', 0); }
$fDims = '';
if (isset($_POST['dims'])) $fDims = substr(trim(preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/', ' ', $_POST['dims'])), 0, 80);
$fLinks = array();
if (isset($_POST['links'])) {
  $rawLinks = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/', ' ', $_POST['links']);
  $linesL = preg_split('/[\r\n]+/', $rawLinks);
  foreach ($linesL as $l) {
    $l = trim($l);
    if ($l === '') continue;
    if (count($fLinks) >= 3) break;
    $u = '';
    $lbl = $l;
    $pipe = strpos($l, '|');
    if ($pipe !== false) {
      $lbl = trim(substr($l, 0, $pipe));
      $u = trim(substr($l, $pipe + 1));
    } else {
      $pos = strpos($l, 'http');
      if ($pos !== false) { $lbl = trim(substr($l, 0, $pos)); $u = trim(substr($l, $pos)); }
      else { $u = $l; }
    }
    if (strlen($u) > 300) $u = '';
    if (!preg_match('#^https?://[^\s"\'<>]{1,280}$#i', $u)) continue;
    if (strlen($lbl) > 80) $lbl = substr($lbl, 0, 80);
    if ($lbl === '') $lbl = $u;
    $fLinks[] = $lbl . ' — ' . $u;
  }
  $fLinks = implode(' • ', $fLinks);
} else {
  $fLinks = '';
}
$file = $dataDir . '/.ht-navrhy.ndjson';
$n = fa_count_lines($file) + 1;
$row = implode(chr(31), array(
  strval($n),
  date('Y-m-d H:i') . ' (' . date('T') . ')',
  $ipHash,
  fa_row_esc($fTitle),
  fa_row_esc($fSub),
  fa_row_esc($fDesc),
  fa_row_esc($fRegion),
  fa_row_esc($fCat),
  fa_row_esc($fDims),
  fa_row_esc($fLinks),
  'čeká'
));
if (!fa_line_append($file, $row)) { fa_out('err', 'server: zápis se nepovedl', 0); }
  fa_mail_notify($dataDir,
    'ŘOP2STL: Nový objekt #' . $n . ' — ' . $fTitle,
    "Nový navržený objekt #" . $n . "\r\n"
    . "Název: " . $fTitle . "\r\n"
    . "Podtitul: " . ($fSub === '' ? '—' : $fSub) . "\r\n"
    . "Popis:\r\n" . $fDesc . "\n\r\n"
    . "Oblast: " . $fRegion . " · Kategorie: " . $fCat
    . ($fDims === '' ? '' : " · Rozměry: " . $fDims) . "\r\n"
    . ($fLinks === '' ? '' : "Odkazy: " . $fLinks . "\r\n") . "\r\n"
    . "Sekce: https://klepeto.kuzelovi.cz/rop/navrhy.php\r\n");
  fa_out('ok', '', $n);
exit;
