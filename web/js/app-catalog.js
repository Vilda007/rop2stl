// app-catalog.js — Interactive multi-region fortification database & catalog controller.

const STORAGE_KEY = 'rop2stl_custom_objects_v1';

const STATUS_LABELS = {
  ready:   '3D generátor + výkresy →',
  data:    'Rozměrová data hotová',
  soon:    'V přípravě',
  planned: 'Plánováno',
  docs:    'Dokumentováno — 3D v přípravě',
};

function loadCustomObjects() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  } catch {
    return [];
  }
}

function saveCustomObjects(list) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
}

function esc(s) {
  return String(s || '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export async function initCatalog() {
  const res = await fetch('data/catalog.json', { cache: 'no-cache' });
  const db = await res.json();

  const regionSel = document.getElementById('filter-region');
  const catSel    = document.getElementById('filter-category');
  const modelSel  = document.getElementById('filter-model');
  const searchInp = document.getElementById('filter-search');
  const gridEl    = document.getElementById('catalog-grid');
  const countEl   = document.getElementById('catalog-count');

  // Populate filter selects
  for (const r of db.regions) {
    const opt = document.createElement('option');
    opt.value = r.id;
    opt.textContent = `${r.flag || ''} ${r.name}`.trim();
    regionSel.appendChild(opt);
  }
  for (const c of db.categories) {
    const opt = document.createElement('option');
    opt.value = c.id;
    opt.textContent = c.name;
    catSel.appendChild(opt);
  }

  const regionMap = Object.fromEntries(db.regions.map(r => [r.id, r]));
  const catMap    = Object.fromEntries(db.categories.map(c => [c.id, c]));
  const PAGE_SIZE = 25;
  let catPage = 0;

  function allObjects() {
    return [...db.objects, ...loadCustomObjects()];
  }

  function render() {
    const reg = regionSel.value;
    const cat = catSel.value;
    const mdl = modelSel ? modelSel.value : '';
    const q   = searchInp.value.trim().toLowerCase();

    const items = allObjects().filter(o => {
      if (reg && o.region !== reg) return false;
      if (cat && o.category !== cat) return false;
      if (mdl === 'yes' && !o.engine) return false;
      if (mdl === 'no' && o.engine) return false;
      if (q) {
        const hay = `${o.title} ${o.subtitle} ${o.desc} ${(o.meta || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) {
          // Kompletní označení řopíku ("G3/266/A-120"): kombinovaný dotaz ≥2 surových segmentů —
          // stačí, aby některý z segmentů (≥4 zn.) zasáhl kartu (typ) (Vilda 25.12.)
          const raw = q.split(/[\s\/,]+/).filter(Boolean);
          const segs = raw.filter(sg => sg.length >= 4);
          if (!(raw.length > 1 && segs.some(sg => hay.includes(sg)))) return false;
        }
      }
      return true;
    });

    const pages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
    if (catPage >= pages) catPage = pages - 1;
    const slice = items.slice(catPage * PAGE_SIZE, (catPage + 1) * PAGE_SIZE);
    countEl.textContent = `Nalezeno ${items.length} z ${allObjects().length} záznamů · strana ${catPage + 1}/${pages}`;

    if (!items.length) {
      gridEl.innerHTML = `<div class="panel" style="grid-column:1/-1;text-align:center;color:var(--text-dim)">Žádný objekt neodpovídá zvolenému filtru.</div>`;
      const pager = document.getElementById('catalog-pager');
      if (pager) pager.style.display = 'none';
      return;
    }
    const gridPager = document.getElementById('catalog-pager');
    if (gridPager) gridPager.style.display = items.length > PAGE_SIZE ? '' : 'none';
    const pinfo = document.getElementById('cat-pageinfo');
    if (pinfo) pinfo.textContent = 'Strana ' + (catPage + 1) + ' z ' + pages + ' (max ' + PAGE_SIZE + ' objektů/strana)';
    const prevB = document.getElementById('cat-prev');
    const nextB = document.getElementById('cat-next');
    if (prevB) prevB.disabled = catPage === 0;
    if (nextB) nextB.disabled = catPage >= pages - 1;

    gridEl.innerHTML = slice.map(o => {
      const clickable = o.status === 'ready' || o.custom;
      const tag = clickable ? 'a' : 'div';
      const targetHref = o.href || `objekt.php?id=${encodeURIComponent(o.id)}`;
      const href = clickable ? ` href="${esc(targetHref)}"` : '';
      const regName = regionMap[o.region]?.name || o.region;
      const catName = catMap[o.category]?.name || o.category;
      const metaHtml = (o.meta || []).map(m => `<li>${esc(m)}</li>`).join('');
      const badge = o.badge ? `<span class="card-badge">${esc(o.badge)}</span>` : '';
      const statusText = STATUS_LABELS[o.status] || o.status;
      return `<${tag} class="card card-${esc(o.status)}"${href}>
        ${badge}
        <div class="card-crumb">${esc(catName)} · ${esc(regName)}</div>
        <h3>${esc(o.title)}</h3>
        <p class="card-sub">${esc(o.subtitle)}</p>
        <p class="card-desc">${esc(o.desc)}</p>
        <ul class="card-meta">${metaHtml}</ul>
        <span class="card-status">${esc(statusText)}</span>
      </${tag}>`;
    }).join('');
  }

  regionSel.addEventListener('change', () => { catPage = 0; render(); });
  catSel.addEventListener('change', () => { catPage = 0; render(); });
  if (modelSel) modelSel.addEventListener('change', () => { catPage = 0; render(); });
  searchInp.addEventListener('input', () => { catPage = 0; render(); });
  const catPrev = document.getElementById('cat-prev');
  const catNext = document.getElementById('cat-next');
  if (catPrev) catPrev.addEventListener('click', () => { if (catPage > 0) { catPage--; render(); } });
  if (catNext) catNext.addEventListener('click', () => { catPage++; render(); });

  // --- "Odeslat návrh ke schválení" (serverový formulář — hlídání spamu/injektáže na serveru) ---
  const navrhBtn = document.getElementById('btn-send-navrh');
  const navrhRes = document.getElementById('navrh-result');
  const navrhForm = document.getElementById('add-object-form');
  if (navrhBtn && navrhForm && navrhRes) {
    navrhBtn.addEventListener('click', async () => {
      navrhBtn.disabled = true;
      navrhRes.textContent = '… odesílám návrh';
      try {
        const fd = new FormData(navrhForm);
        const body = new URLSearchParams();
        body.append('action', 'navrh');
        body.append('ts0', String(fd.get('navrh-ts0') || ''));
        body.append('token', String(fd.get('navrh-token') || ''));
        body.append('web', String(fd.get('web') || ''));
        body.append('cid', 'navrh');
        body.append('title', String(fd.get('title') || ''));
        body.append('subtitle', String(fd.get('subtitle') || ''));
        body.append('desc', String(fd.get('desc') || ''));
        body.append('region', String(fd.get('region') || 'zahranicni'));
        body.append('category', String(fd.get('category') || 'jine'));
        body.append('dims', String(fd.get('dims') || ''));
        body.append('links', String(fd.get('links') || ''));
        const res = await fetch('formular-api.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=utf-8' },
          body: body.toString(),
        });
        const data = await res.json();
        if (data && data.status === 'ok') {
          navrhRes.textContent = '✅ Návrh odeslán — číslo #' + data.n + '. Přehled i stav: /navrhy.php';
        } else {
          navrhRes.textContent = '⚠️ ' + ((data && data.msg) || 'Odeslání se nepovedlo.');
        }
      } catch (e) {
        navrhRes.textContent = '⚠️ Síťová chyba — zkus to prosím později.';
      } finally {
        navrhBtn.disabled = false;
      }
    });
  }

  // --- Add Custom Object modal (supports adding objects from ANY fortification region/era) ---
  const openBtn  = document.getElementById('btn-add-object');
  const modal    = document.getElementById('add-modal');
  const closeBtn = document.getElementById('btn-close-modal');
  const form     = document.getElementById('add-object-form');
  const expBtn   = document.getElementById('btn-export-custom');

  if (openBtn && modal) {
    openBtn.addEventListener('click', () => modal.showModal());
    closeBtn?.addEventListener('click', () => modal.close());

    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const fd = new FormData(form);
      const title = String(fd.get('title') || '').trim();
      if (!title) return;
      const slug = title.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || ('obj-' + Date.now());
      const linksRaw = String(fd.get('links') || '').split('\n').map(l => l.trim()).filter(Boolean);
      const links = linksRaw.map(line => {
        const [label, url] = line.includes('|') ? line.split('|').map(s => s.trim()) : [line, line];
        return { label, url };
      });
      const entry = {
        id: slug,
        region: String(fd.get('region') || 'zahranicni'),
        category: String(fd.get('category') || 'jine'),
        badge: 'VLASTNÍ',
        title,
        subtitle: String(fd.get('subtitle') || '').trim() || 'Uživatelský záznam',
        desc: String(fd.get('desc') || '').trim(),
        status: 'data',
        engine: null,
        custom: true,
        meta: [String(fd.get('dims') || '').trim()].filter(Boolean),
        links,
      };
      const list = loadCustomObjects();
      list.push(entry);
      saveCustomObjects(list);
      form.reset();
      modal.close();
      render();
    });

    expBtn?.addEventListener('click', () => {
      const list = loadCustomObjects();
      const blob = new Blob([JSON.stringify(list, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'rop2stl-vlastni-objekty.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 100);
    });
  }

  render();
}
