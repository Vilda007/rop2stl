<?php
header("X-Powered-By:");
header("Cache-Control: no-cache, must-revalidate");
header("Pragma: no-cache");
function rop_json_str($s) {
  $s = str_replace("\\", "\\\\", $s);
  $s = str_replace("\"", "\\\"", $s);
  $s = str_replace("</", "<\\/", $s);
  $s = str_replace(array("\r", "\n", "\t"), array(" ", " ", " "), $s);
  return $s;
}
function rop_trim_desc($s, $maxLen) {
  $s = trim(preg_replace('/\s+/', ' ', $s));
  if (strlen($s) <= $maxLen) return $s;
  $cut = substr($s, 0, $maxLen);
  $sp = strrpos($cut, ' ');
  if ($sp !== false && $sp > 80) $cut = substr($cut, 0, $sp);
  return rtrim($cut, '.,;: ') . '…';
}
$rawId = isset($_GET['id']) ? $_GET['id'] : 'lo-vz-37-a';
$objId = preg_replace('/[^a-z0-9_-]/i', '', $rawId);
if ($objId === '' || $objId === 'lo37-a' || $objId === 'a-variants') {
  $objId = 'lo-vz-37-a';
}
// Jednotná nomenklatura karet (to-<označení> / lo-vz-37-<typ>): staré ID => 301 na kanonické ID
$ROP_ID_ALIASES = array();
$aliasFile = dirname(__FILE__) . '/data/id-aliases.php';
if (is_file($aliasFile)) {
  include($aliasFile);
}
if (isset($ROP_ID_ALIASES[$objId])) {
  $qs = '';
  foreach ($_GET as $qk => $qv) {
    if ($qk === 'id' || is_array($qv)) continue;
    $qs .= '&' . rawurlencode($qk) . '=' . rawurlencode($qv);
  }
  header('HTTP/1.1 301 Moved Permanently');
  header('Location: objekt.php?id=' . rawurlencode($ROP_ID_ALIASES[$objId]) . $qs);
  exit;
}
$baseTitle = 'Karta objektu';
$ogTitle = 'Karta objektu — ŘOP2STL';
$ogDesc  = 'Karta pevnostního objektu s technickými výkresy SVG, rozměry z primárních pramenů a online generátorem 3D STL modelů v libovolném měřítku.';
$kwList  = array('ŘOP', 'řopík', 'československé opevnění', '3D tisk', 'STL model', 'H0 1:87', 'TT 1:120', 'N 1:160', '1:72', '1:35', 'technické výkresy SVG');
$objExists = false;
$isTO = false;
$objFile = dirname(__FILE__) . '/data/objects/' . $objId . '.json';
if (is_file($objFile)) {
  $objExists = true;
  $rawJson = @file_get_contents($objFile);
  if ($rawJson !== false) {
    if (preg_match('/"category"\s*:\s*"to"/', $rawJson)) {
      $isTO = true;
    }
    if (preg_match('/"title"\s*:\s*"([^"]+)"/', $rawJson, $mTitle)) {
      $baseTitle = $mTitle[1];
      $ogTitle = $baseTitle . ' — 3D STL model a výkresy | ŘOP2STL';
      array_unshift($kwList, $baseTitle);
    }
    if (preg_match('/"desc"\s*:\s*"([^"]+)"/', $rawJson, $mDesc)) {
      $ogDesc = rop_trim_desc($mDesc[1], 185);
    }
    $objHasEngine = false;
    if (preg_match('/"engine"\s*:\s*"([a-z0-9_-]+)"/', $rawJson)) {
      $objHasEngine = true;
    }
    if (preg_match('/"tags"\s*:\s*\[([^\]]+)\]/', $rawJson, $mTags)) {
      if (preg_match_all('/"([^"]+)"/', $mTags[1], $mTagItems)) {
        for ($ti = 0; $ti < count($mTagItems[1]); $ti++) {
          $kwList[] = $mTagItems[1][$ti];
        }
      }
    }
  }
}
$ogKeywords = implode(', ', array_unique($kwList));
$ogRobots = $objExists ? 'index, follow, max-image-preview:large, max-snippet:-1' : 'noindex, follow';
$ogUrl  = 'https://klepeto.kuzelovi.cz/rop/objekt.php?id=' . rawurlencode($objId);
$eTitle = htmlspecialchars($ogTitle, ENT_QUOTES);
$eDesc  = htmlspecialchars($ogDesc, ENT_QUOTES);
$eKw    = htmlspecialchars($ogKeywords, ENT_QUOTES);
$eUrl   = htmlspecialchars($ogUrl, ENT_QUOTES);
$jTitle = rop_json_str($baseTitle);
$jDesc  = rop_json_str($ogDesc);
$jUrl   = rop_json_str($ogUrl);
?>
<!DOCTYPE html>
<html lang="cs">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title><?php echo $eTitle; ?></title>
<meta name="description" content="<?php echo $eDesc; ?>">
<meta name="keywords" content="<?php echo $eKw; ?>">
<meta name="robots" content="<?php echo $ogRobots; ?>">
<meta name="author" content="ŘOP2STL · Klepeto">
<meta name="language" content="cs">
<link rel="canonical" href="<?php echo $eUrl; ?>">
<link rel="sitemap" type="application/xml" title="Sitemap" href="https://klepeto.kuzelovi.cz/rop/sitemap.xml">
<meta property="og:type" content="website">
<meta property="og:locale" content="cs_CZ">
<meta property="og:site_name" content="ŘOP2STL">
<meta property="og:url" content="<?php echo $eUrl; ?>">
<meta property="og:title" content="<?php echo $eTitle; ?>">
<meta property="og:description" content="<?php echo $eDesc; ?>">
<meta property="og:image" content="https://klepeto.kuzelovi.cz/rop/og-preview.png?v=LATEST">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="<?php echo htmlspecialchars($baseTitle . ' — 3D STL model a technické výkresy ŘOP2STL', ENT_QUOTES); ?>">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="<?php echo $eTitle; ?>">
<meta name="twitter:description" content="<?php echo $eDesc; ?>">
<meta name="twitter:image" content="https://klepeto.kuzelovi.cz/rop/og-preview.png?v=LATEST">
<meta name="twitter:image:alt" content="<?php echo htmlspecialchars($baseTitle . ' — 3D STL model a technické výkresy ŘOP2STL', ENT_QUOTES); ?>">
<meta name="theme-color" content="#11151b">
<link rel="stylesheet" href="style.css?v=LATEST">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<link rel="icon" href="favicon.ico" sizes="any">
<link rel="icon" href="favicon-32x32.png" type="image/png" sizes="32x32">
<link rel="apple-touch-icon" href="apple-touch-icon.png" sizes="180x180">
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "BreadcrumbList",
      "itemListElement": [
        { "@type": "ListItem", "position": 1, "name": "Databáze objektů ŘOP2STL", "item": "https://klepeto.kuzelovi.cz/rop/" },
        { "@type": "ListItem", "position": 2, "name": "<?php echo $jTitle; ?>", "item": "<?php echo $jUrl; ?>" }
      ]
    },
    {
      "@type": "WebPage",
      "name": "<?php echo $jTitle; ?>",
      "url": "<?php echo $jUrl; ?>",
      "inLanguage": "cs",
      "description": "<?php echo $jDesc; ?>",
      "primaryImageOfPage": "https://klepeto.kuzelovi.cz/rop/og-preview.png?v=LATEST"
    }
  ]
}
</script>
<script type="importmap">
{
  "imports": {
    "three": "https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js",
    "three/addons/": "https://cdn.jsdelivr.net/npm/three@0.187.0/examples/jsm/"
  }
}
</script>
</head>
<body>
<header class="site-header">
  <div class="wrap">
    <a href="index.php" class="brand">ŘOP<span>2STL</span></a>
    <nav class="main-nav">
      <a href="index.php">← Databáze</a>
      <a href="#generator-section">3D Generátor</a>
      <a href="#vykresy-section">Technické výkresy</a>
      <a href="#rozmery-section">Rozměry &amp; odkazy</a>
      <a href="preview-a180.html">3D na celou obrazovku ↗</a>
    </nav>
  </div>
</header>

<main>
<section class="obj-hero">
  <div class="wrap">
    <p class="crumb"><a href="index.php">Databáze</a> / <strong id="obj-crumb">Načítám…</strong><span id="obj-views" title="Počet zobrazení této karty (anonymní)" style="float:right;color:#9db2c7;font-variant-numeric:tabular-nums"></span></p>
    <h1 id="obj-title">LO vz. 37 — typ A, varianta A-180</h1>
    <p class="subtitle" id="obj-subtitle"></p>
    <div class="obj-tags" id="obj-tags"></div>
  </div>
</section>

<div class="wrap">

  <!-- ============ UPOZORNĚNÍ PRO KARTY TĚŽKÉHO OPEVNĚNÍ (TO) ============ -->
  <div id="to-wip-alert" class="to-wip-alert" role="status"<?php if (!$isTO) echo ' style="display:none"'; ?>>
    <span class="to-wip-ico" aria-hidden="true">🚧</span>
    <div class="to-wip-body">
      <strong>Výstavba objektu probíhá…</strong>
      <span>Těžké opevnění (TO) je v aktivním vývoji — geometrie, dispozice interiérů, pancéřové prvky i výkresy se průběžně zpřesňují podle archivních plánů.</span>
    </div>
  </div>

  <!-- ============ PANEL PŘEPÍNAČŮ VARIANTY (ÚHEL · N/Z · LOMENÍ · ZÁKLAD) ============ -->
  <section id="variant-switcher-panel" class="panel variant-switcher-panel">
    <div class="variant-switcher-grid">
      <div class="vs-group">
        <span class="cfg-label">Úhel střílen (varianta A-XXX)</span>
        <div class="btn-row">
          <button type="button" data-angle="120">A-120</button>
          <button type="button" data-angle="140">A-140</button>
          <button type="button" data-angle="160">A-160</button>
          <button type="button" data-angle="180" class="active">A-180</button>
          <button type="button" data-angle="200">A-200</button>
          <button type="button" data-angle="220">A-220</button>
        </div>
      </div>

      <div class="vs-group">
        <span class="cfg-label">Odolnost (stěny &amp; strop)</span>
        <div class="btn-row">
          <button type="button" data-prov="N" class="active">Normální (N)</button>
          <button type="button" data-prov="Z">Zesílený (Z)</button>
        </div>
      </div>

      <div class="vs-group">
        <span class="cfg-label">Lomení (svah · −1,00 m · 4 schody)</span>
        <div class="btn-row">
          <button type="button" data-slope="rovny" class="active">Rovný</button>
          <button type="button" data-slope="lomeny_levy">Lomený levý (ll)</button>
          <button type="button" data-slope="lomeny_pravy">Lomený pravý (lp)</button>
        </div>
      </div>

      <div class="vs-group vs-group-base" id="base-mode-group" style="display:none">
        <span class="cfg-label">Základ (lomená varianta)</span>
        <div class="btn-row">
          <button type="button" data-base="flat" class="active" title="Společná rovná podstava na Z=0 (snadný 3D tisk bez podpor)">Jednotný základ (Z=0)</button>
          <button type="button" data-base="stepped" title="Reálný stupňovitý základ do svahu — horní místnost je o 1 m výše ve vzduchu">Stupňovitý základ (svah)</button>
        </div>
      </div>
    </div>
  </section>

  <!-- ============ 3D NÁHLED & PARAMETRICKÝ GENERÁTOR STL ============ -->
  <section id="generator-section" class="workbench">

    <!-- LEVÁ ČÁST: INTERAKTIVNÍ 3D SCÉNA -->
    <div class="panel">
      <h2>Interaktivní 3D náhled <span class="hint">— otáčej myší, kolečkem přibližuj</span></h2>

      <div class="viewer-toolbar">
        <div class="viewer-bar-row viewer-bar-main">
          <div class="viewer-bar-group">
            <span class="viewer-bar-lbl">Kamera</span>
            <button type="button" data-cam="3d" class="active">3D</button>
            <button type="button" data-cam="top">Shora</button>
            <button type="button" data-cam="front">Z čela</button>
            <button type="button" data-cam="rear">Z týlu</button>
            <button type="button" data-cam="side">Z boku</button>
            <button type="button" id="cam-dims">Kóty</button>
          </div>
          <div class="viewer-bar-group viewer-bar-modes">
            <button type="button" id="btn-model-3d" class="btn-model-3d active" title="Klasický 3D model objektu">🧊 3D model</button>
            <span id="btn-legalize-wrap" class="btn-legalize-wrap is-disabled" title="funguje pouze od měřítka 1:48 a výše">
              <button type="button" id="btn-legalize" class="btn-legalize" disabled title="funguje pouze od měřítka 1:48 a výše">🧱 Lečalizuj!</button>
            </span>
            <span id="btn-mold-wrap" class="btn-mold-wrap is-disabled" title="funguje pouze od měřítka 1:48 a výše">
              <button type="button" id="btn-mold" class="btn-mold" disabled title="funguje pouze od měřítka 1:48 a výše">🫧 Forma</button>
            </span>
            <button type="button" id="btn-wide-viewer" title="Zvětšit 3D prohlížeč na celou šířku stránky">⤢ Celá šířka</button>
          </div>
        </div>
        <div class="viewer-bar-row viewer-bar-parts" id="viewer-parts-row">
          <div id="roof-view-controls" class="viewer-bar-group" style="display:flex">
            <button type="button" data-roofview="assembled" class="active">Střecha na</button>
            <button type="button" data-roofview="open">Zvednutá střecha</button>
            <button type="button" data-roofview="hidden">Bez střechy</button>
          </div>
          <div id="upper-floor-controls" class="viewer-bar-group" style="display:none">
            <button type="button" data-upperview="assembled" class="active">Horní patro na</button>
            <button type="button" data-upperview="open">Zvednuté horní patro</button>
            <button type="button" data-upperview="hidden">Bez horního patra</button>
            <button type="button" id="btn-explode-3" title="Zvedne najednou horní patro i stropnici (rozstřel všech 3 dílů)">Rozstřel (3 díly)</button>
          </div>
          <div id="armor-view-controls" class="viewer-bar-group" style="display:none">
            <button type="button" data-armorview="assembled" class="active">Pancíře na</button>
            <button type="button" data-armorview="open">Zvednuté pancíře</button>
            <button type="button" data-armorview="hidden">Bez pancířů</button>
          </div>
          <div id="embrasure-view-controls" class="viewer-bar-group" style="display:none">
            <button type="button" data-embrview="assembled" class="active">Střílny na</button>
            <button type="button" data-embrview="open">Vysunuté střílny</button>
            <button type="button" data-embrview="hidden">Bez střílen</button>
          </div>
        </div>
      </div>

      <div id="scene-3d"></div>
      <div id="legalize-panel" class="legalize-panel" style="display:none">
        <div class="legalize-head">
          <div>
            <strong>🧱 Lečalizuj! — stavebnice LEČO</strong>
            <div id="legalize-stats" class="legalize-stats"></div>
          </div>
          <button type="button" id="btn-legalize-exit" class="btn-secondary" style="padding:5px 10px;font-size:.8rem">✕ Zpět na klasický model</button>
        </div>
        <div class="btn-row" id="legalize-mode-row" style="margin-bottom:10px">
          <button type="button" data-legmode="slice" class="active">✂ Přesný tvar rozřezaný na LEČO dílky</button>
          <button type="button" data-legmode="bricks">🧱 Stavebnice LEČO (kostky, destičky, klíny)</button>
        </div>
        <div class="legalize-controls">
          <div class="legalize-row">
            <span style="min-width:118px;font-weight:600">Návod po vrstvách:</span>
            <button type="button" id="leg-layer-prev" style="padding:3px 9px">◀</button>
            <input type="range" id="leg-layer-slider" min="1" max="1" step="1" value="1">
            <button type="button" id="leg-layer-next" style="padding:3px 9px">▶</button>
            <strong id="leg-layer-val" style="min-width:84px;text-align:right;font-family:var(--mono)">1 / 1</strong>
          </div>
          <div id="leg-layer-info" class="legalize-layer-info"></div>          <div class="legalize-row">
            <span style="min-width:118px;font-weight:600">Rozstřel dílků:</span>
            <input type="range" id="leg-explode-slider" min="0" max="100" step="2" value="0">
            <strong id="leg-explode-val" style="min-width:44px;text-align:right;font-family:var(--mono)">0 %</strong>
            <button type="button" id="leg-explode-toggle" style="padding:4px 10px;font-size:.8rem">💥 Rozstřel</button>
            <label style="display:inline-flex;align-items:center;gap:5px;font-size:.8rem;color:var(--text-dim);cursor:pointer;margin-left:auto">
              <input type="checkbox" id="leg-distinct-colors" checked> Odlišit sousední kostky
            </label>
          </div>
          <div class="legalize-row">
            <label style="display:inline-flex;align-items:center;gap:7px;font-size:.85rem;cursor:pointer">
              <input type="checkbox" id="leg-roof-studs" title="Stud na stropnici: se trávou slouží na nacvaknutí trávníku; bez trávy zůstává stropnice připravená na stavbu další vrstvy">
              <strong>Study na střeše</strong>
              <span style="font-size:.78rem;color:var(--text-dim)">— nahoře na stropnici / trávě (se trávou drží trávník vždy)</span>
            </label>
          </div>
          <div class="legalize-row" style="border-top:1px dashed rgba(217,164,65,.28);padding-top:8px;margin-top:4px">
            <span style="min-width:154px;font-weight:600" title="Kompenzace smršťování materiálu: průměr horního LEČO čuplíku (studu)">Průměr studu (čuplík):</span>
            <input type="range" id="leg-stud-slider" min="4.50" max="5.50" step="0.05" value="5.00">
            <strong id="leg-stud-val" style="min-width:64px;text-align:right;font-family:var(--mono)">5,00 mm</strong>
          </div>
          <div class="legalize-row">
            <span style="min-width:154px;font-weight:600" title="Kompenzace smršťování materiálu: průměr spodního otvoru (anti-studu / dírky)">Průměr anti-studu (dírka):</span>
            <input type="range" id="leg-sock-slider" min="4.50" max="5.50" step="0.05" value="5.20">
            <strong id="leg-sock-val" style="min-width:64px;text-align:right;font-family:var(--mono)">5,20 mm</strong>
          </div>
          <div class="legalize-row" style="justify-content:space-between;flex-wrap:wrap;gap:6px">
            <span id="leg-tol-hint" style="font-size:.78rem;color:var(--text-dim)">Kompenzace smršťování · vůle spoje (dírka − čuplík): +0,10 mm</span>
            <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
              <button type="button" id="leg-tol-reset" style="padding:4px 9px;font-size:.78rem" title="Vrátit výchozí průměry 5,00 / 5,20 mm">↺ Výchozí (5,00 / 5,20)</button>
              <button type="button" id="btn-leg-calib" class="btn-secondary" style="padding:4px 10px;font-size:.8rem" title="Stáhnout zkušební plát 22 LEČO kostiček 2×2 (11× study + 11× anti-study Ø 4,5–5,5 mm, výška 3,2 mm, zespodu značené)">🧪 Kalibrační LEČO sada kostiček</button>
            </div>
          </div>
        </div>
        <div id="legalize-bom" class="legalize-bom"></div>
        <div id="legalize-downloads" class="dl-actions"></div>
      </div>
      <div id="mold-panel" class="mold-panel" style="display:none">
        <div class="mold-head">
          <div>
            <strong>🫧 Forma na odlévání (silikon / sádra / pryskyřice) — rozebíratelná + čepy střílen</strong>
            <div id="mold-stats" class="legalize-stats"></div>
          </div>
          <button type="button" id="btn-mold-exit" class="btn-secondary" style="padding:5px 10px;font-size:.8rem">✕ Zpět na klasický model</button>
        </div>
        <div class="btn-row" id="mold-split-row" style="margin-bottom:10px">
          <button type="button" data-moldsplit="auto" class="active">⚙ Auto vícedílná</button>
          <button type="button" data-moldsplit="x">↔ 2dílná X (silikon)</button>
          <button type="button" data-moldsplit="y">↕ 2dílná Y (silikon)</button>
        </div>
        <div class="legalize-controls">
          <div class="legalize-row" style="flex-wrap:nowrap">
            <span style="flex:0 0 auto;font-weight:600;white-space:nowrap">Rozstřel krok po kroku:</span>
            <button type="button" id="mold-step-prev" title="Předchozí krok" style="flex:0 0 auto;padding:4px 8px;font-size:.8rem">◀</button>
            <input type="range" id="mold-explode-slider" min="0" max="100" step="0.5" value="100" style="flex:1 1 auto;min-width:60px">
            <button type="button" id="mold-step-next" title="Další krok" style="flex:0 0 auto;padding:4px 8px;font-size:.8rem">▶</button>
            <strong id="mold-explode-val" style="flex:0 0 48px;width:48px;text-align:right;font-family:var(--mono);font-variant-numeric:tabular-nums">100 %</strong>
          </div>
          <div class="legalize-row" style="padding-top:2px;font-size:.8rem;color:var(--text-dim)">
            <button type="button" id="mold-play-btn" title="Přehrát postupné rozebrání / složení formy" style="min-width:98px;text-align:center;padding:4px 10px;font-size:.8rem">◀ Sestavit</button>
            <button type="button" id="mold-explode-toggle" style="min-width:94px;text-align:center;padding:4px 10px;font-size:.8rem">🧲 Složit</button>
            <span id="mold-step-status" style="font-weight:600;color:var(--text)"></span>
            <label style="display:inline-flex;align-items:center;gap:5px;font-size:.8rem;color:var(--text-dim);cursor:pointer;margin-left:auto">
              <input type="checkbox" id="mold-show-ghost" checked> Odlitek uvnitř
            </label>
            <label style="display:inline-flex;align-items:center;gap:5px;font-size:.8rem;color:var(--text-dim);cursor:pointer">
              <input type="checkbox" id="mold-flip-view"> Poloha pro lití (dnem nahoru)
            </label>
          </div>
          <div class="legalize-row">
            <label style="display:inline-flex;align-items:center;gap:7px;font-size:.84rem;cursor:pointer">
              <input type="checkbox" id="mold-include-pins" checked>
              <strong>Modulární schodkové čepy střílen (propojka)</strong>
            </label>
            <label style="display:inline-flex;align-items:center;gap:6px;font-size:.8rem;color:var(--text-dim);cursor:pointer;margin-left:8px">
              <input type="checkbox" id="mold-include-grass"> Trávník
            </label>
            <label style="display:inline-flex;align-items:center;gap:6px;font-size:.8rem;color:var(--text-dim);cursor:pointer">
              <input type="checkbox" id="mold-include-periscopes"> Periskopy R246
            </label>
            <label id="mold-lower-floor-wrap" style="display:none;align-items:center;gap:6px;font-size:.8rem;color:var(--text-dim);cursor:pointer" title="Přidá 2 samostatné zaklapávací díly podzemního nástavce (horní složité díly formy zůstávají kompaktní a lze odlévat s podzemím i bez něj)">
              <input type="checkbox" id="mold-include-lower-floor"> Volitelný podzemní nástavec (+2 díly)
            </label>
          </div>
          <div class="legalize-row" style="border-top:1px dashed rgba(78,205,196,.28);padding-top:8px;margin-top:4px">
            <span style="min-width:154px;font-weight:600">Tloušťka stěny formy:</span>
            <input type="range" id="mold-wall-slider" min="3.5" max="10.0" step="0.5" value="5.0">
            <strong id="mold-wall-val" style="min-width:64px;text-align:right;font-family:var(--mono)">5,0 mm</strong>
          </div>
          <div class="legalize-row">
            <span style="min-width:154px;font-weight:600" title="Radiální vůle pro hladké zasouvání schodkových čepů a lícovacích kolíků">Vůle čepů a kolíků:</span>
            <input type="range" id="mold-clear-slider" min="0.10" max="0.40" step="0.02" value="0.22">
            <strong id="mold-clear-val" style="min-width:64px;text-align:right;font-family:var(--mono)">0,22 mm</strong>
          </div>
        </div>
        <div id="mold-pins-info" class="legalize-bom"></div>
        <div id="mold-downloads" class="dl-actions"></div>
      </div>
      <div class="qa-bar" id="qa-summary"></div>
      <div class="qa-bar" style="margin-top:6px;gap:8px;font-size:.74rem;color:var(--text-dim)">
        <span><i style="display:inline-block;width:10px;height:10px;border-radius:2px;background:#8e969f;vertical-align:middle;margin-right:4px"></i>Beton</span>
        <span><i style="display:inline-block;width:10px;height:10px;border-radius:2px;background:#c9964c;vertical-align:middle;margin-right:4px"></i>Výdřeva</span>
        <span><i style="display:inline-block;width:10px;height:10px;border-radius:2px;background:#7d5332;vertical-align:middle;margin-right:4px"></i>Stolky &amp; bedny</span>
        <span><i style="display:inline-block;width:10px;height:10px;border-radius:2px;background:#434b54;border:1px solid #6b7684;vertical-align:middle;margin-right:4px"></i>Zbraně, odsavače &amp; kov</span>
        <span><i style="display:inline-block;width:10px;height:10px;border-radius:2px;background:#556b45;vertical-align:middle;margin-right:4px"></i>Osádka</span>
        <span><i style="display:inline-block;width:10px;height:10px;border-radius:2px;background:#6ea354;vertical-align:middle;margin-right:4px"></i>Zához (tráva)</span>
      </div>
      <div id="print-warnings"></div>
    </div>

    <!-- PRAVÁ ČÁST: KONFIGURÁTOR MĚŘÍTKA, REŽIMU A DETAILŮ -->
    <div class="panel">
      <h2>Parametrický generátor STL <span class="hint">— okamžitý export</span></h2>

      <div class="cfg-group">
        <span class="cfg-label">1. Měřítko modelu</span>
        <div class="btn-row" id="scale-presets"></div>
        <div class="custom-scale-row">
          <label for="scale-custom">Volné měřítko:</label>
          <strong>1 :</strong>
          <input type="number" id="scale-custom" min="5" max="1000" step="1" value="48">
        </div>
      </div>

      <div class="cfg-group" id="mode-group">
        <span class="cfg-label">2. Režim 3D modelu</span>
        <div class="btn-row">
          <button type="button" data-mode="interior" class="active">Oddělávací střecha + interiér (2 díly)</button>
          <button type="button" data-mode="exterior">Pouze exteriér (1 kus pro tisk)</button>
        </div>
      </div>

      <div class="cfg-group" id="details-group">
        <span class="cfg-label">3. Konstrukční detaily a tisk</span>
        <div class="cfg-subblock" data-subblock="crew-figure" style="display:none">
          <span class="cfg-sublabel">Zobrazení figurky a vybavení</span>
          <div class="check-grid">
            <label class="check-item" id="det-crew-accessory-wrap" title="Vykreslit a exportovat postavičku společně s jejím historickým příslušenstvím; po vypnutí zůstane pouze samotná postavička"><input type="checkbox" id="det-crew-accessory" checked> <span id="det-crew-accessory-label">Vykreslit příslušenství</span></label>
          </div>
        </div>
        <div class="cfg-subblock" data-subblock="structure">
          <span class="cfg-sublabel">Prvky objektu &amp; otvory</span>
          <div class="check-grid">
            <label class="check-item" id="det-embrasure-wrap" title="Ocelolitinové střílny R245 (úzká štěrbina) + asymetrická vchodová R241A / schodkové střílny"><input type="checkbox" id="det-embrasure" checked> Stupňovité střílny &amp; vložky</label>
            <label class="check-item" id="det-separate-embrasures-wrap" title="Tisknout střílny samostatně z jiného filamentu se západkami a třecími žebírky (od 1:48 výše)"><input type="checkbox" id="det-separate-embrasures"> Tisknout střílny samostatně</label>
            <label class="check-item" id="det-chute-wrap" title="Kulatý granátový skluz C (~50° sklon vedle vchodu) + poklop"><input type="checkbox" id="det-chute" checked> Granátový skluz (~50°)</label>
            <label class="check-item interior-only" id="det-cooling-grooves-wrap" title="Zapuštěné žlábky R 410 v podlaze na odtok chladicí vody hlavní (LO zesílené Z)"><input type="checkbox" id="det-cooling-grooves"> Žlábky chlazení hlavní (R 410)</label>
            <label class="check-item" id="det-periscopes-wrap" title="Periskopové / ventilační hlavice na stropnici"><input type="checkbox" id="det-periscopes" checked> Periskopy &amp; hlavice na stropě</label>
            <label class="check-item interior-only" id="det-doors-wrap" title="Otočná vstupní mříž R238 + pancéřové dveře R239 na čepech (od 1:100 výše)"><input type="checkbox" id="det-doors"> Otočná mříž R238 + dveře R239</label>
            <label class="check-item" id="det-removable-armor-wrap" style="display:none" title="Oddělávací pancéřové zvony / kopule vytažitelné ze šachet ve stropnici"><input type="checkbox" id="det-removable-armor"> Vytahovací pancéřové zvony / kopule</label>
          </div>
        </div>
        <div class="cfg-subblock" data-subblock="terrain">
          <span class="cfg-sublabel">Stropnice &amp; zemní zához</span>
          <div class="check-grid">
            <label class="check-item" id="det-curb-wrap" title="Zapuštěná obruba pro uchycení zemního záhozu stropu"><input type="checkbox" id="det-curb" checked> Zapuštěná obruba záhozu stropu</label>
            <label class="check-item interior-only" id="det-pins-wrap" title="4 spojovací čepy stropnice (samec/samice pro přesné sesazení dílů)"><input type="checkbox" id="det-pins" checked> Spojovací čepy stropnice</label>
            <label class="check-item" id="det-grass-wrap" title="Zához (tráva) na stropnici — plynule navazuje na boční násep"><input type="checkbox" id="det-grass"> Trávník na stropnici</label>
            <label class="check-item" id="det-mound-wrap" title="Zemní zához před čelem / boky jako samostatný díl pro tisk"><input type="checkbox" id="det-mound"> Zemní násep (boční / týlový zához)</label>
            <label class="check-item" id="det-mound-texture-wrap" title="Přirozené terénní nerovnosti drnů a hlíny místo hladké plochy"><input type="checkbox" id="det-mound-texture"> Organická textura hlíny a drnů</label>
          </div>
        </div>
        <div class="cfg-subblock" data-subblock="print">
          <span class="cfg-sublabel">Tisk &amp; kompatibilita</span>
          <div class="check-grid">
            <label class="check-item" id="lego-studs-wrap" title="Výstupky a dutiny kompatibilní se stavebnicovým systémem LEČO na podlahách, střeše i trávě"><input type="checkbox" id="lego-studs"> 🧱 LEČO systém (stud/anti-stud spoje)</label>
            <label class="check-item" id="det-minwall-wrap" title="Automatické zesílení tenkých přepážek pro spolehlivý FDM tisk v malých měřítkách"><input type="checkbox" id="det-minwall" checked> Ochrana min. tloušťky stěn (N/TT)</label>
          </div>
        </div>
        <div id="separate-embrasures-hint" style="display:none;font-size:.76rem;color:var(--text-dim);line-height:1.35;margin-top:6px">💡 Samostatné střílny: zasunutí zvenku do osazení s vůlí 0,20 mm, 4 třecími žebírky (nahoře/dole), 2 bočními 45° západkami do svislých drážek a zadním dorazem. STL plát leží zádí na Z=0 čelem vzhůru (0 podpor).</div>
        <div id="door-angle-row" style="display:none;flex-direction:column;gap:6px;margin-top:8px">
          <div style="font-size:.76rem;color:var(--text-dim);line-height:1.35">💡 Uchycení pantů v korpusu: spodní miska na soklu + horní průchozí objímka (45° náběh). Bez střechy zasuň delší horní čep nahoru do objímky a kratší spodní čep spusť do misky — střecha čep shora zajistí.</div>
          <div class="custom-scale-row">
            <label for="grille-angle-slider" style="min-width:165px">Otevření mříže R238:</label>
            <input type="range" id="grille-angle-slider" min="0" max="90" step="5" value="0" style="flex:1">
            <strong id="grille-angle-val" style="min-width:34px;text-align:right">0°</strong>
          </div>
          <div class="custom-scale-row">
            <label for="door-angle-slider" style="min-width:165px">Otevření dveří R239:</label>
            <input type="range" id="door-angle-slider" min="0" max="90" step="5" value="0" style="flex:1">
            <strong id="door-angle-val" style="min-width:34px;text-align:right">0°</strong>
          </div>
        </div>
      </div>

      <div class="cfg-group interior-only" id="eq-section">
        <span class="cfg-label">4. Volitelné vnitřní vybavení</span>
        <div class="check-grid">
          <label class="check-item" id="eq-tables-wrap" title="Střelecké stolky, lafety kulometů, kanóny L1 / houfnice a technologické pulty"><input type="checkbox" id="eq-tables" checked> Výzbroj, stolky &amp; lafety</label>
          <label class="check-item" id="eq-ventilator-wrap" title="Ruční ventilátor R244 s lapačem a výdechy"><input type="checkbox" id="eq-ventilator" checked> Ventilátor R244 &amp; vzduchotechnika</label>
          <label class="check-item" id="eq-periscopes-wrap" title="Vnitřní zrcadlové tubusy stropních periskopů R246 (zasouvací čep do slotu ve stropnici + optická hlava s rukojeťmi)"><input type="checkbox" id="eq-periscopes" checked> Vnitřní periskopy R246</label>
          <label class="check-item" id="eq-lining-wrap" title="Protiotřesová dřevěná výdřeva stěn a stropu střelecké místnosti"><input type="checkbox" id="eq-lining"> Výdřeva stěn i stropu</label>
          <label class="check-item" id="eq-crates-wrap" title="Muniční bedny, zásobníky, palandy v ubikacích, WC a umývárna"><input type="checkbox" id="eq-crates"> Bedny, palandy, WC &amp; umývárna</label>
          <label class="check-item" id="eq-crew-wrap" title="Historická osádka v měřítkové výšce 175 cm (obsluha zbraní, odpočinek na palandách, WC, umývárna)"><input type="checkbox" id="eq-crew"> Osádka ČS 1938 <span id="eq-crew-count-badge" class="crew-count-badge"></span></label>
        </div>
        <div class="check-grid" id="eq-export-opts" style="margin-top:8px;padding-top:8px;border-top:1px dashed var(--line)">
          <label class="check-item" id="opt-merge-eq-wrap"><input type="checkbox" id="opt-merge-eq" checked> Sloučit vybavení do korpusu</label>
          <label class="check-item" id="opt-flip-roof-wrap"><input type="checkbox" id="opt-flip-roof"> Exportovat střechu vzhůru nohama</label>
        </div>
      </div>

      <div class="cfg-group">
        <span class="cfg-label">5. Stažení vodotěsných STL (připraveno na Z=0 podložku)</span>
        <div class="dl-actions" id="stl-downloads"></div>
        <div class="podpora">
          <img src="podpora-qr.jpg" alt="QR platba — podpora vývoje ŘOP2STL (100 Kč, Air Bank)" width="150" height="177" loading="lazy">
          <div>
            <p>Dobrovolný příspěvek 100 Kč (nebo jiná libovolná částka podle vlastního uvážení) na vývoj ŘOP2STL – stačí naskenovat QR kód, nebo poslat ručně:</p>
            <p class="podpora-ucet">Air Bank&nbsp;3301332010/3030 &nbsp;·&nbsp; zpráva pro příjemce: <code>ROP2STL</code></p>
            <p class="hint">Příspěvky jdou na provoz serveru, tokeny pro AI a kafe pro mě — děkuje Vilém Kužel.</p>
          </div>
        </div>
      </div>
    </div>
  </section>

  <!-- ============ TECHNICKÉ VÝKRESY SVG ============ -->
  <section id="vykresy-section" class="panel drawings-panel">
    <h2>Technické výkresy <span class="hint">— generované živě ze stejného modelu (půdorysy obou pater, řezy I–I' a II–II')</span></h2>
    <div class="drawing-tabs">
      <button type="button" data-drawtab="plan" class="active">Půdorys horního patra</button>
      <button type="button" data-drawtab="planlow" hidden>Dolní patro</button>
      <button type="button" data-drawtab="sec1">Podélný řez I–I'</button>
      <button type="button" data-drawtab="sec2">Příčný řez II–II'</button>
      <button type="button" data-drawtab="all">Všechny najednou</button>
      <span class="sep"></span>
      <button type="button" id="dl-svg" class="btn-secondary" style="padding:6px 11px;font-size:.82rem">⬇ Stáhnout SVG výkres</button>
    </div>
    <div id="svg-drawings-container"></div>
  </section>

  <!-- ============ POPIS, ROZMĚRY, VARIANTY, ODKAZY ============ -->
  <section id="rozmery-section" class="obj-layout">
    <div style="display:flex;flex-direction:column;gap:18px">
      <div class="panel">
        <h2>Rozměry objektu <span class="hint">— reál 1:1 i zvolené měřítko</span></h2>
        <table class="dims" id="live-dims-table"></table>
        <p class="dim-note" id="obj-provenance"></p>
      </div>

      <div class="panel">
        <h2>Popis objektu</h2>
        <p id="obj-desc" style="color:var(--text-dim);font-size:.93rem"></p>
        <div class="spec-grid" id="obj-specs"></div>
      </div>
    </div>

    <div style="display:flex;flex-direction:column;gap:18px">
      <div class="panel">
        <h2>Odkazy na web a prameny</h2>
        <ul class="web-links" id="obj-links"></ul>
      </div>

      <div class="panel">
        <h2 id="obj-variants-heading">Varianty objektu <span class="hint">— přehled typových provedení</span></h2>
        <table class="variants" id="obj-variants"></table>
      </div>

      <div class="panel">
        <h2>Lokální export (OpenSCAD / CLI)</h2>
        <p style="color:var(--text-dim);font-size:.85rem">Stejnou geometrii lze generovat i lokálně z příkazové řádky:</p>
        <div class="print-cmd"># Node.js QA &amp; batch export STL + SVG
node tools/qa-a180.mjs

# OpenSCAD parametrický export (měřítko, provedení N/Z, díl)
openscad -o a180-h0.stl -D 'scale_denom=87' -D 'provedeni="N"' -D 'part="korpus"' scad/ropik-a.scad</div>
      </div>
    </div>
  </section>

<?php if (true) { // (Vilda 18.12.) formulář hlášení na ALL kartách (i bez 3D modelu)
  $faSaltFile = dirname(__FILE__) . '/data/.ht-form-salt';
  $faSalt = (is_file($faSaltFile)) ? trim(@file_get_contents($faSaltFile)) : '';
  if (strlen($faSalt) < 20) {
    $faSalt = substr(md5(uniqid(mt_rand())), 0, 32);
    $fpSalt = @fopen($faSaltFile, 'w');
    if ($fpSalt) { fwrite($fpSalt, $faSalt); fclose($fpSalt); @chmod($faSaltFile, 0644); }
  }
  $faTok = substr(md5($faSalt . '|chyba|' . $objId . '|' . date('Ymd')), 0, 12);
?>
  <section id="hlaseni-section" class="workbench" style="margin-top:22px">
    <div class="panel">
      <h2 style="color:#d9a441">🐞 Nahlásit chybu v objektu</h2>
      <p style="font-size:.9rem;color:var(--text-dim);line-height:1.55;margin:8px 0 0">
        Našli jste v modelu, výkresu nebo datech chybu? Napište <strong>co nejpřesnější slovní popis</strong>:
        <strong>(1) co je špatně</strong> — kde přesně v objektu (místnost, střílna, zbrojník, úroveň), v jaké variantě/měřítku a co přesně nesedí (rozměr, tvar, počet, chybný odkaz);
        <strong>(2) jak by to mělo být správně</strong> — správné rozměry/poměry/tvar, ideálně s odkazem na pramen (kniha, web, fotografie). Čím přesnější popis, tím rychlejší oprava.
      </p>
      <form id="hlaseni-form" style="margin-top:12px" novalidate enctype="multipart/form-data" data-obj-id="<?php echo htmlspecialchars($objId, ENT_QUOTES); ?>">
        <input type="hidden" name="cid" value="<?php echo htmlspecialchars($objId, ENT_QUOTES); ?>">
        <input type="hidden" name="token" value="<?php echo htmlspecialchars($faTok, ENT_QUOTES); ?>">
        <input type="hidden" name="ts0" value="<?php echo time(); ?>">
        <input type="hidden" name="build" value="__ROP_BUILD_INFO_PLAIN__">
        <input type="text" name="web" value="" style="position:absolute;left:-9999px" tabindex="-1" autocomplete="off" aria-hidden="true">
        <label style="display:block;font-size:.9rem;margin-top:8px"><strong>Typ hlášeného problému</strong>
          <select name="typ" style="width:100%;max-width:420px">
            <option value="rozmery-geometrie">Rozměry / geometrie 3D modelu</option>
            <option value="vykresy">Technické výkresy (SVG)</option>
            <option value="data-text">Data / popis na kartě</option>
            <option value="gps-poloha">GPS poloha</option>
            <option value="odkazy">Chybné odkazy</option>
            <option value="jina">Jiná chyba</option>
          </select>
        </label>
        <label style="display:block;font-size:.9rem;margin-top:10px"><strong>Co je špatně (přesný popis, kde a v čem — podporován i Markdown) *</strong>
          <textarea name="co" rows="6" maxlength="20000" required style="width:100%" placeholder="např.: V variantě 1:87, provedení Z, je stropnice bojového patra silná 65 mm místo deklarovaných. Výkres dolního patra vypadá správně."></textarea>
        </label>
        <label style="display:block;font-size:.9rem;margin-top:10px"><strong>Jak by to mělo být správně (včetně pramenů, pokud je znáte — podporován i Markdown) *</strong>
          <textarea name="jak" rows="5" maxlength="20000" required style="width:100%" placeholder="např.: Podle publikace X na str. 43 je stropnice 100 mm; doloženo i vykresem č. 1234 v E-databázi."></textarea>
        </label>
        <label style="display:block;font-size:.9rem;margin-top:10px">Kontakt (nepovinné — e-mail, jen pokud si přejete odpověď)
          <input type="text" name="kontakt" maxlength="120" style="width:100%;max-width:420px">
        </label>
        <label style="display:block;font-size:.9rem;margin-top:10px">Screenshoty / obrázky (nepovinné — až 3 soubory JPG nebo PNG, max. 5 MB / soubor)
          <input type="file" name="obrazky[]" id="hlaseni-files" accept=".jpg,.jpeg,.png,image/jpeg,image/png" multiple style="display:block;margin-top:4px;font-size:.86rem">
        </label>
        <div id="hlaseni-files-info" style="font-size:.82rem;color:#8ea3b5;margin-top:4px"></div>
        <div style="margin-top:12px;display:flex;gap:12px;align-items:center;flex-wrap:wrap">
          <button type="submit" class="btn-primary">Odeslat hlášení</button>
          <span id="hlaseni-status" style="font-size:.9rem;color:var(--text-dim)"></span>
        </div>
        <p style="font-size:.78rem;color:#8ea3b5;margin:10px 0 0">Přehled hlášení a stavů oprav: <a href="chyby.php">chyby.php</a>. Hlášení obsahující spam, reklamy nebo nebezpečný kód budou vymazána.</p>
      </form>
    </div>
  </section>
<?php } ?>

</div>
</main>

<footer class="site-footer">
  <div class="wrap">
    <p>ŘOP2STL · <a href="https://klepeto.kuzelovi.cz/rop">klepeto.kuzelovi.cz/rop</a> · data z primárních pramenů · <a href="statistiky.php">📊 Statistiky</a> · <a href="ropiky.php">📖 Registr ŘOPíků</a> · <a href="registr-to.php">🏛️ Registr TO</a> · <a href="navrhy.php">📥 Navržené objekty</a> · <a href="chyby.php">🐞 Hlášení chyb</a> · <a href="mailto:vilem@kuzelovi.cz">✉️ vilem@kuzelovi.cz</a> · <a href="https://github.com/Vilda007/rop2stl" target="_blank" rel="noopener">GitHub</a> · <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank" rel="noopener" title="Creative Commons Attribution-NonCommercial-ShareAlike 4.0">CC BY-NC-SA 4.0</a></p>
    <p class="fine">Historický a modelářský projekt. Všechny výkresy a 3D modely jsou generovány z jednoho parametrického zdroje.</p>
    <p class="fine build-meta">__ROP_BUILD_INFO__</p>
  </div>
</footer>

<dialog id="support-modal" class="support-modal">
  <h3 style="margin:0 0 6px;color:#d9a441">Vidím, že vás aplikace zaujala!</h3>
  <p style="margin:0;color:var(--text-dim);font-size:.92rem">Zvažte prosím podporu dalšího vývoje a provozu serveru ŘOP2STL dobrovolným příspěvkem.</p>
  <div class="support-modal-body">
    <img src="podpora-qr.jpg" alt="QR platba — podpora vývoje ŘOP2STL" width="140" height="165" style="border-radius:8px;flex-shrink:0">
    <div style="font-size:.86rem;line-height:1.5">
      <strong>CZK účet:</strong> <code>3301332010/3030</code> (Air Bank)<br>
      <strong>IBAN:</strong> <code>CZ18 3030 0000 0033 0133 2010</code><br>
      <strong>BIC:</strong> <code>AIRACZPP</code> · Zpráva: <code>ROP2STL</code>
    </div>
  </div>
  <div class="modal-actions" style="display:flex;gap:10px;justify-content:flex-end;margin-top:12px">
    <button type="button" id="support-no">Kašlu na to</button>
    <button type="button" id="support-yes" class="btn-primary">Určitě přispěju</button>
  </div>
</dialog>

<script type="module">
  import('./js/app-object.js?v=LATEST')
    .then(m => m.initObjectPage())
    .catch(err => {
      console.error('ŘOP2STL 3D init error:', err);
      const box = document.getElementById('scene-3d');
      if (box) {
        const msg = String((err && err.message) || err).replace(/</g, '&lt;');
        box.innerHTML = '<div style="padding:24px;color:#f4a261;font-family:monospace;font-size:.88rem;line-height:1.5">Nepodařilo se spustit 3D prohlížeč:<br><strong>' + msg + '</strong><br><button type="button" onclick="location.reload()" style="margin-top:12px;padding:7px 14px;cursor:pointer">↻ Obnovit stránku</button></div>';
      }
    });
  import('./js/hlaseni.js?v=LATEST').then(m => m.initHlaseni()).catch(err => console.error('hlaseni init:', err));
</script>
</body>
</html>
