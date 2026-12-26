<?php
// ŘOP2STL — Registr ŘOPíků (data: data/ropiky-index.json, zdroj ropiky.net)
header("X-Powered-By:");
header("Cache-Control: no-cache, must-revalidate");
header("Pragma: no-cache");
?>
<!doctype html>
<html lang="cs">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Registr ŘOPíků — ŘOP2STL</title>

<meta name="description" content="Databáze 12 695 ŘOPíků (lehké objekty vz. 37) — sled, úsek, provedení N/Z, stav 1938 i dnes; odkazy na ropeiky.net a typové 3D modely STL.">
<meta name="keywords" content="řopík, databáze řopíků, registr ŘOPíků, lehké opevnění LO vz. 37, sled, provedení N Z, typ A-120 až A-220, typ B, C, D, E, ropeiky.net, úsek, armádní sbor, 1937, mapy">
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
<link rel="canonical" href="https://klepeto.kuzelovi.cz/rop/ropiky.php">
<link rel="icon" href="/rop/favicon.ico">
<link rel="icon" href="/rop/favicon-32x32.png" sizes="32x32" type="image/png">
<link rel="icon" href="/rop/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/rop/apple-touch-icon.png">
<meta property="og:type" content="website">
<meta property="og:locale" content="cs_CZ">
<meta property="og:site_name" content="ŘOP2STL">
<meta property="og:url" content="https://klepeto.kuzelovi.cz/rop/ropiky.php">
<meta property="og:title" content="Registr ŘOPíků — databáze 12 695 lehkých objektů vz. 37">
<meta property="og:description" content="Filtry typ/provedení/sbor/stav, vazba cada sledu na typový 3D model STL a kartu ropeiky.net.">
<meta property="og:image" content="https://klepeto.kuzelovi.cz/rop/og-preview.png?v=LATEST">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="Registr ŘOPíků — databáze 12 695 lehkých objektů vz. 37">
<meta name="twitter:description" content="Filtry typ/provedení/sbor/stav, vazba cada sledu na typový 3D model STL a kartu ropeiky.net.">
<meta name="twitter:image" content="https://klepeto.kuzelovi.cz/rop/og-preview.png?v=LATEST">

<meta name="description" content="Databáze ŘOPíků (lehké objekty vz. 37, 1935–1938) — sled, úsek, odolnost, stav 1938 i dnes; odkazy na ropiky.net a typové 3D modely.">
<link rel="stylesheet" href="style.css?v=LATEST">
<style>
#r-tbody tr:hover td{background:#16283a}
#r-tbody tr{transition:background .08s}
#r-tbody tr:nth-child(even) td{background:#0e1a26}
#r-tbody tr:hover td{background:#1a2f42}
</style>
<link rel="icon" href="favicon.ico">
<style>
  .page-subhead{background:#102230;border-bottom:1px solid #24384e;padding:10px 0 12px}
  .page-subhead h1{font-size:1.15rem;margin:0;color:#f3e3c2}
  .page-subhead .sub-desc{font-size:.85rem;color:var(--text-dim);margin:4px 0 0;line-height:1.45}
  .page-subhead .fine{font-size:.78rem;margin:4px 0 0;color:#7792a8}
</style>
</head>
<body>
<header class="site-header">
    <div class="wrap">
      <nav class="main-nav">
      <a href="index.php">Katalog</a>
      <a href="ropiky.php" class="active">Registr ŘOPíků</a>
      <a href="registr-to.php">Registr TO</a>
      <a href="chyby.php">Hlášení chyb</a>
      <a href="navrhy.php">Navržené objekty</a>
    </nav>
    </div>
  </header>
  <div class="page-subhead">
<div class="wrap"><h1>📖 Registr ŘOPíků</h1>
    <p style="color:var(--text-dim);margin:4px 0 0">Vyjmenováno dle databáze <a href="https://www.ropiky.net/" target="_blank" rel="noopener">ropiky.net</a> — sled, úsek, provedení, stav. Modely (3D) existují pro typy, ne pro jednotlivé sledy: klikni na „model ▸“ a generuji přesnou variantu.</p>
    <p id="r-meta" class="fine" style="color:var(--text-dim);font-size:.85rem;margin:6px 0 0"></p></div>
<main>
<section class="wrap" style="margin-top:20px">
  <div class="filter-bar">
    <select id="r-filter-type" aria-label="Filtrovat podle typu"><option value="">Všechny typy</option></select>
    <select id="r-filter-odol" aria-label="Filtrovat podle provedení"><option value="">Nezávislé provedení N/Z/S</option></select>
    <select id="r-filter-sbor" aria-label="Filtrovat podle sboru"><option value="">Všechny sbory</option></select>
    <select id="r-filter-stav" aria-label="Filtrovat podle stavu dnes"><option value="">Nezávisle na stavu dnes</option></select>
    <input type="search" id="r-filter-search" placeholder="Sled číslo, úsek, prostor, typ, celé označení (např. „1037“, „Křelov“, „G3/266/A-120“)…">
  </div>
  <div class="filter-meta">
    <span id="r-count">Načítám registr…</span>
    <span class="fine" style="color:var(--text-dim);font-size:.8rem">Zobrazení s 100 sledy jedné strany.</span>
  </div>
  <div style="overflow-x:auto">
  <table style="border-collapse:collapse;width:100%;font-size:.88rem" class="ropiky-table">
    <thead><tr>
      <th style="border-bottom:1px solid #24384e;padding:6px 9px;text-align:left;color:#d9a441">Objekt</th>
      <th style="border-bottom:1px solid #24384e;padding:6px 9px;text-align:left;color:#d9a441">Sbor · úsek · prostor</th>
      <th style="border-bottom:1px solid #24384e;padding:6px 9px;text-align:left;color:#d9a441">n.m.</th>
      <th style="border-bottom:1px solid #24384e;padding:6px 9px;text-align:left;color:#d9a441">1938 → dnes</th>
      <th style="border-bottom:1px solid #24384e;padding:6px 9px;text-align:left;color:#d9a441">Poloha</th>
      <th style="border-bottom:1px solid #24384e;padding:6px 9px;text-align:left;color:#d9a441">Vazby</th>
    </tr></thead>
    <tbody id="r-tbody"></tbody>
  </table>
  </div>
  <div id="r-pager" style="margin-top:14px;display:flex;gap:10px;align-items:center;flex-wrap:wrap">
    <button type="button" id="r-prev" style="padding:6px 14px;cursor:pointer">← Předchozí</button>
    <span id="r-pageinfo" style="color:var(--text-dim)"></span>
    <button type="button" id="r-next" style="padding:6px 14px;cursor:pointer">Další →</button>
  </div>
</section>
</main>
<footer class="site-footer">
  <div class="wrap">
    <p>ŘOP2STL · <a href="https://klepeto.kuzelovi.cz/rop">klepeto.kuzelovi.cz/rop</a> · data z primárních pramenů · <a href="statistiky.php">📊 Statistiky</a> · <a href="ropiky.php">📖 Registr ŘOPíků</a> · <a href="registr-to.php">🏛️ Registr TO</a> · <a href="navrhy.php">📥 Navržené objekty</a> · <a href="chyby.php">🐞 Hlášení chyb</a> · <a href="mailto:vilem@kuzelovi.cz">✉️ vilem@kuzelovi.cz</a> · <a href="https://github.com/Vilda007/rop2stl" target="_blank" rel="noopener">GitHub</a> · <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank" rel="noopener" title="Creative Commons Attribution-NonCommercial-ShareAlike 4.0">CC BY-NC-SA 4.0</a></p>
    <p class="fine">Historický a modelářský projekt. Všechny výkresy a 3D modely jsou generovány z jednoho parametrického zdroje.</p>
    <p class="fine build-meta">__ROP_BUILD_INFO__</p>
  </div>
</footer>
<script type="module">
  import { initRegistry } from './js/ropiky-registry.js?v=LATEST';
  initRegistry().catch(err => {
    console.error('ŘOP registr init:', err);
    const c = document.getElementById('r-count');
    if (c) c.textContent = 'Registr se nepodařilo načíst — zkus obnovit stránku.';
  });
</script>
</body>
</html>
