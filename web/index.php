<?php header("X-Powered-By:"); ?>
<!DOCTYPE html>
<html lang="cs">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>ŘOP2STL — Katalog a 3D generátor pevnostních objektů</title>
<meta name="description" content="Databáze pevnostních objektů meziválečného ČS opevnění (LO, TO, atypy) i dalších linií s technickými výkresy a online generátorem 3D STL modelů v libovolném měřítku.">
<meta property="og:type" content="website">
<meta property="og:locale" content="cs_CZ">
<meta property="og:site_name" content="ŘOP2STL">
<meta property="og:url" content="https://klepeto.kuzelovi.cz/rop/">
<meta property="og:title" content="ŘOP2STL — Katalog a 3D generátor pevnostních objektů">
<meta property="og:description" content="Databáze objektů meziválečného ČS opevnění (LO vz. 36, LO vz. 37, TO) s technickými výkresy SVG a online generátorem vodotěsných 3D STL modelů v libovolném měřítku.">
<meta property="og:image" content="https://klepeto.kuzelovi.cz/rop/og-preview.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="ŘOP2STL — 3D model lehkého objektu LO vz. 37 A-180 s oddělávací střechou a interiérem">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="ŘOP2STL — Katalog a 3D generátor pevnostních objektů">
<meta name="twitter:description" content="Online generátor vodotěsných 3D STL modelů a technických výkresů SVG objektů ČS opevnění v libovolném měřítku.">
<meta name="twitter:image" content="https://klepeto.kuzelovi.cz/rop/og-preview.png">
<meta name="theme-color" content="#11151b">
<link rel="stylesheet" href="style.css">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<link rel="icon" href="favicon.ico" sizes="any">
<link rel="icon" href="favicon-32x32.png" type="image/png" sizes="32x32">
<link rel="apple-touch-icon" href="apple-touch-icon.png" sizes="180x180">
</head>
<body>
<header class="site-header">
  <div class="wrap">
    <a href="index.php" class="brand">ŘOP<span>2STL</span></a>
    <nav class="main-nav">
      <a href="index.php" class="active">Databáze objektů</a>
      <a href="objekt.php?id=a-180">Pilot A-180</a>
      <a href="#o-katalogu">O projektu</a>
      <a href="https://github.com/Vilda007/rop2stl" target="_blank" rel="noopener">GitHub ↗</a>
    </nav>
  </div>
</header>

<main>
<section class="hero">
  <div class="wrap">
    <h1>Generátor 3D modelů pevnostních objektů<br><em>pro modeláře v libovolném měřítku</em></h1>
    <p class="lead">Databáze objektů meziválečného československého opevnění (LO vz. 36, LO vz. 37, TO, atypy) s možností rozšiřování o další oblasti a éry. Ke každému objektu karta s technickými výkresy, odkazy a generátorem vodotěsných STL (exteriér i oddělávací střecha s interiérem).</p>
    <div class="hero-badges">
      <span class="badge">Pilot: LO vz. 37 A-180 (N &amp; Z)</span>
      <span class="badge badge-blue">N (1:160) · TT (1:120) · H0 (1:87) · 1:72 · volné 1:X</span>
      <span class="badge badge-dim">Exteriér / Oddělávací střecha + interiér</span>
    </div>
  </div>
</section>

<section class="wrap" id="katalog" style="margin-top:28px">
  <h2>Databáze pevnostních objektů</h2>

  <div class="filter-bar">
    <select id="filter-region" aria-label="Filtrovat podle oblasti">
      <option value="">Všechny oblasti / éry</option>
    </select>
    <select id="filter-category" aria-label="Filtrovat podle kategorie">
      <option value="">Všechny kategorie</option>
    </select>
    <input type="search" id="filter-search" placeholder="Hledat typ, označení, popis (např. A-180, srub, Regelbau)…">
    <button type="button" id="btn-add-object" class="btn-amber">+ Přidat objekt</button>
  </div>

  <div class="filter-meta">
    <span id="catalog-count">Načítám databázi…</span>
    <button type="button" id="btn-export-custom" style="font-size:.78rem;padding:4px 9px">⬇ Exportovat vlastní objekty (JSON)</button>
  </div>

  <div class="grid" id="catalog-grid"></div>
</section>

<section class="wrap" id="o-katalogu">
  <h2>O projektu ŘOP2STL</h2>
  <div class="about">
    <div>
      <h3>1. Tvarová pravda z primárních pramenů</h3>
      <p>Rozměry a řezy vycházejí z originálních stavebních výkresů ŘOP 1:25 (KST archiv) a publikace <em>Denkschrift über die tschecho-slowakische Landesbefestigung</em> (1941). Jediný parametrický zdroj generuje 3D model i technické výkresy SVG.</p>
    </div>
    <div>
      <h3>2. Generování STL v libovolném měřítku</h3>
      <p>Modeláři mohou jedním klikem vygenerovat vodotěsné STL pro měřítka <strong>N (1:160), 1:144, TT (1:120), H0 (1:87), 1:72, 1:48, 1:35</strong> nebo libovolné vlastní <code>1:X</code> — buď jako jednodílný exteriér, nebo s oddělávací střechou a vybaveným interiérem.</p>
    </div>
    <div>
      <h3>3. Otevřená databáze všech objektů</h3>
      <p>Postupně odladíme pilotní objekt <strong>A-180</strong> a stejným systémem doplníme další LO (A–E, vz. 36, atypy), těžké objekty (sruby, tvrze, zvony) i objekty z jiných období a zahraničních opevnění.</p>
    </div>
  </div>
</section>
</main>

<dialog class="modal" id="add-modal">
  <h3>Přidat nový objekt do databáze</h3>
  <p class="dim-note" style="margin-top:4px">Záznam se uloží lokálně v prohlížeči a můžete ho exportovat do JSON pro zařazení do <code>web/data/catalog.json</code>.</p>
  <form class="modal-form" id="add-object-form">
    <label>Název objektu *
      <input type="text" name="title" required placeholder="např. Regelbau 667 — kasemata 5 cm KwK">
    </label>
    <label>Podtitul / varianty
      <input type="text" name="subtitle" placeholder="např. Atlantický val · 1942–1944">
    </label>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
      <label>Oblast / éra
        <select name="region">
          <option value="cs-1935-1938">ČS předválečné (1935–1938)</option>
          <option value="cs-povalecne">ČS poválečné</option>
          <option value="zahranicni" selected>Zahraniční opevnění</option>
        </select>
      </label>
      <label>Kategorie
        <select name="category">
          <option value="lo-vz-37">LO vz. 37</option>
          <option value="lo-vz-36">LO vz. 36</option>
          <option value="to">Těžké opevnění (TO)</option>
          <option value="atypy">Atypy</option>
          <option value="jine" selected>Jiné oblasti / vlastní</option>
        </select>
      </label>
    </div>
    <label>Stručný popis
      <textarea name="desc" rows="3" placeholder="Popis konstrukce, výzbroje, odolnosti…"></textarea>
    </label>
    <label>Hlavní rozměry (volitelné)
      <input type="text" name="dims" placeholder="např. 8,20 × 6,40 × 3,80 m">
    </label>
    <label>Odkazy na web (jeden na řádek, formát: Popis | https://…)
      <textarea name="links" rows="2" placeholder="Wikipedia | https://cs.wikipedia.org/…"></textarea>
    </label>
    <div class="modal-actions">
      <button type="button" id="btn-close-modal">Zrušit</button>
      <button type="submit" class="btn-primary">Uložit do katalogu</button>
    </div>
  </form>
</dialog>

<footer class="site-footer">
  <div class="wrap">
    <p>ŘOP2STL · <a href="https://klepeto.kuzelovi.cz/rop">klepeto.kuzelovi.cz/rop</a> · data z primárních pramenů · <a href="https://github.com/Vilda007/rop2stl" target="_blank" rel="noopener">GitHub</a></p>
    <p class="fine">Historický a modelářský projekt. Všechny výkresy a 3D modely jsou generovány z jednoho parametrického zdroje.</p>
  </div>
</footer>

<script type="module">
  import { initCatalog } from './js/app-catalog.js?v=202612102310';
  initCatalog();
</script>
</body>
</html>
