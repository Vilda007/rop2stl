<?php
// ŘOP2STL — Registr TO (data: data/to-index.json, zdroj opevneni.cz)
header("X-Powered-By:");
header("Cache-Control: no-cache, must-revalidate");
header("Pragma: no-cache");
?>
<!doctype html>
<html lang="cs">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Registr TO (opevneni.cz) — ŘOP2STL</title>

<meta name="description" content="Databáze 602 objektů těžkého opevnění (TO 1935–1938) z opevneni.cz — úsek/podúsek, odolnost, stav, napojení, výkresy (Zoomify) a karty objektů s 3D modely.">
<meta name="keywords" content="registr TO, těžké opevnění, pěchotní srub, T-S, K-S, tvrz, ŽSV, odolnost I IV, opevneni.cz, výkresy Zoomify, pěchotní sruby a dělostřelecké tvrzi 1935 1938">
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
<link rel="canonical" href="https://klepeto.kuzelovi.cz/rop/registr-to.php">
<link rel="icon" href="/rop/favicon.ico">
<link rel="icon" href="/rop/favicon-32x32.png" sizes="32x32" type="image/png">
<link rel="icon" href="/rop/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/rop/apple-touch-icon.png">
<meta property="og:type" content="website">
<meta property="og:locale" content="cs_CZ">
<meta property="og:site_name" content="ŘOP2STL">
<meta property="og:url" content="https://klepeto.kuzelovi.cz/rop/registr-to.php">
<meta property="og:title" content="Registr TO — databáze 602 objektů těžkého opevnění">
<meta property="og:description" content="Filtry ŽSV/stav/odolnost/S 3D modelem, výkresy opevneni.cz a vlastní 3D karty.">
<meta property="og:image" content="https://klepeto.kuzelovi.cz/rop/og-preview.png?v=LATEST">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="Registr TO — databáze 602 objektů těžkého opevnění">
<meta name="twitter:description" content="Filtry ŽSV/stav/odolnost/S 3D modelem, výkresy opevneni.cz a vlastní 3D karty.">
<meta name="twitter:image" content="https://klepeto.kuzelovi.cz/rop/og-preview.png?v=LATEST">

<meta name="description" content="Databáze objektů těžkého opevnění (TO 1935–1938) — úsek/podúsek, odolnost, stav, napojení, výkresy; odkazy na opevneni.cz a karty objektů.">
<link rel="stylesheet" href="style.css?v=LATEST">
<style>
#t-tbody tr:hover td{background:#16283a}
#t-tbody tr{transition:background .08s}
#t-tbody tr:nth-child(even) td{background:#0e1a26}
#t-tbody tr:hover td{background:#1a2f42}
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
      <a href="ropiky.php">Registr ŘOPíků</a>
      <a href="registr-to.php" class="active">Registr TO</a>
      <a href="chyby.php">Hlášení chyb</a>
      <a href="navrhy.php">Navržené objekty</a>
    </nav>
    </div>
  </header>
  <div class="page-subhead">
<div class="wrap"><h1>🏛️ Registr TO</h1>
    <p style="color:var(--text-dim);margin:4px 0 0">Vyjmenováno dle <a href="https://www.opevneni.cz/" target="_blank" rel="noopener">opevneni.cz</a> — úsek/podúsek, odolnost, stav, výkresy. Klikni na „karta ▸“ či „🧱 3D ▸“ u objektů s modelem.</p>
    <p id="r-meta" class="fine" style="color:var(--text-dim);font-size:.85rem;margin:6px 0 0"></p></div>
<main>
<section class="wrap" style="margin-top:20px">
  <div class="filter-bar">
    
    <select id="t-filter-zsv" aria-label="Filtrovat podle ŽSV/úseku"><option value="">Všechny ŽSV/úseky</option></select>
    <select id="t-filter-odol" aria-label="Filtrovat podle odolnosti"><option value="">Nezávisle na odolnosti</option></select>
    <select id="t-filter-stav" aria-label="Filtrovat podle stavu"><option value="">Nezávisle na stavu</option></select>
    <select id="t-filter-model" aria-label="Filtrovat podle 3D modelu">
      <option value="">S modelem i bez něj</option>
      <option value="yes">S 3D modelem</option>
      <option value="no">Bez 3D modelu</option>
    </select>
    <input type="search" id="t-filter-search" placeholder="Objekt, typ, podúsek, tvrz (např. „T-S 1a“, „Zbečník“)…">
  </div>
  <div class="filter-meta">
    <span id="t-count">Načítám registr…</span>
    <span class="fine" style="color:var(--text-dim);font-size:.8rem">Zobrazení 25 objektů na stranu.</span>
  </div>
  <div style="overflow-x:auto">
  <table style="border-collapse:collapse;width:100%;font-size:.88rem" class="ropiky-table">
    <thead><tr>
      <th style="border-bottom:1px solid #24384e;padding:6px 9px;text-align:left;color:#d9a441">Objekt</th>
      <th style="border-bottom:1px solid #24384e;padding:6px 9px;text-align:left;color:#d9a441">ŽSV · podúsek</th>
      <th style="border-bottom:1px solid #24384e;padding:6px 9px;text-align:left;color:#d9a441">Stav</th>
      <th style="border-bottom:1px solid #24384e;padding:6px 9px;text-align:left;color:#d9a441">Napojení / tvrz</th>
      <th style="border-bottom:1px solid #24384e;padding:6px 9px;text-align:left;color:#d9a441">Poloha</th>
      <th style="border-bottom:1px solid #24384e;padding:6px 9px;text-align:left;color:#d9a441">Výkresy</th>
      <th style="border-bottom:1px solid #24384e;padding:6px 9px;text-align:left;color:#d9a441">Vazby</th>
    </tr></thead>
    <tbody id="t-tbody"></tbody>
  </table>
  </div>
  <div id="t-pager" style="margin-top:14px;display:flex;gap:10px;align-items:center;flex-wrap:wrap">
    <button type="button" id="t-prev" style="padding:6px 14px;cursor:pointer">← Předchozí</button>
    <span id="t-pageinfo" style="color:var(--text-dim)"></span>
    <button type="button" id="t-next" style="padding:6px 14px;cursor:pointer">Další →</button>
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
  import { initToRegistry } from './js/to-registry.js?v=LATEST';
  initToRegistry().catch(err => {
    console.error('ŘOP registr init:', err);
    const c = document.getElementById('r-count');
    if (c) c.textContent = 'Registr se nepodařilo načíst — zkus obnovit stránku.';
  });
</script>
</body>
</html>
