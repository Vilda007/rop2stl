// ŘOP2STL — Registr ŘOPíků (klient ropiky-index.json; filtry + stránkování)
const PAGE = 100;
let DATA = null;
let state = { page: 0 };

function fmtRow(r, modelMap, modelFallback, typeFam) {
  let modelId = modelMap[r[10]] || modelFallback;
  const atypRow = ['(A-160)', '(A-120)', '(A-180)', '(A-140)', '(D1)', 'vel.st', 'Z1', 'Z2', '?', 'G', 'H'].indexOf(r[10]) >= 0;
  if (atypRow) modelId = 'lo37-atypy';
  const ropiky = 'https://www.ropiky.net/' + 'dbase_objekt.php?id=' + encodeURIComponent(r[0]);
  const tr = document.createElement('tr');
  const td1 = document.createElement('td');
  td1.textContent = (r[3] || '') + ' ' + (r[1] || '') + (r[2] ? ' ' + r[2] : '');
  const td2 = document.createElement('td');
  const usekTxt = (r[5] ? 'úsek ' + r[5] : '') + (r[6] ? ' · ' + r[6] : '') + (r[4] ? ' · ' + r[4] : '');
  td2.textContent = usekTxt;
  const td3 = document.createElement('td');
  td3.textContent = r[7] || '—';
  const td4 = document.createElement('td');
  td4.textContent = (r[8] || '—') + ' → ' + (r[9] || 'neznámý');
  const td5 = document.createElement('td');
  const a1 = document.createElement('a');
  a1.href = ropiky; a1.textContent = 'data ↗'; a1.rel = 'noopener'; a1.target = '_blank';
  td5.appendChild(a1);
  if (modelId) {
    const sep = document.createElement('span'); sep.textContent = ' · ';
    td5.appendChild(sep);
    const a2 = document.createElement('a');
    a2.href = 'objekt.php?id=' + encodeURIComponent(modelId);
    a2.textContent = 'model ▸';
    td5.appendChild(a2);
  }
  for (const td of [td1, td2, td3, td4, td5]) tr.appendChild(td);
  return tr;
}

function applyFilters() {
  if (!DATA) return [];
  const typ = document.getElementById('r-filter-type').value;
  const od = document.getElementById('r-filter-odol').value;
  const sbor = document.getElementById('r-filter-sbor').value;
  const stav = document.getElementById('r-filter-stav').value;
  const q = document.getElementById('r-filter-search').value.trim().toLowerCase();
  const rows = DATA.rows;
  const out = [];
  const qDigits = q.replace(/\s+/g, '');
  for (const r of rows) {
    if (typ && r[1] !== typ) continue;
    if (od && r[2] !== od) continue;
    if (sbor && r[4] !== sbor) continue;
    if (stav && r[9] !== (stav === '—' ? '' : stav)) continue;
    if (q) {
      let hit = false;
      if (qDigits.length > 0) {
        if (String(r[0]).includes(qDigits) || qDigits.indexOf(r[3].toLowerCase()) === 0) hit = true;
        if (String(r[5]).toLowerCase() === qDigits || String(r[6]).toLowerCase() === qDigits) hit = true;
      }
      if (!hit && ((r[5] + ' ' + r[6] + ' ' + r[4]).toLowerCase().indexOf(q) === 0 || (r[5] + ' ' + r[6]).toLowerCase().indexOf(q) >= 0)) hit = true;
      if (!hit && r[1].toLowerCase().indexOf(q) === 0) hit = true;
      if (!hit) continue;
    }
    out.push(r);
  }
  return out;
}

function render() {
  const items = applyFilters();
  const pages = Math.max(1, Math.ceil(items.length / PAGE));
  state.page = Math.min(state.page, pages - 1);
  const tbody = document.getElementById('r-tbody');
  const count = document.getElementById('r-count');
  count.textContent = 'Nalezeno ' + items.length + ' z ' + DATA.total + ' ŘOPíků · strana ' + (state.page + 1) + '/' + pages;
  tbody.textContent = '';
  const slice = items.slice(state.page * PAGE, (state.page + 1) * PAGE);
  for (const r of slice) {
    tbody.appendChild(fmtRow(r, DATA.model_map, DATA.model_fallback, DATA.type_fam));
  }
  const pager = document.getElementById('r-pager');
  pager.style.display = items.length > PAGE ? '' : 'none';
  document.getElementById('r-pageinfo').textContent = 'Strana ' + (state.page + 1) + ' z ' + pages;
}

async function initRegistry() {
  const res = await fetch('data/ropiky-index.json?v=LATEST', { cache: 'no-cache' });
  DATA = await res.json();
  const typeSel = document.getElementById('r-filter-type');
  for (const [t, fam] of Object.entries(DATA.type_fam)) {
    if (DATA.rodiny[fam] !== undefined && DATA.rodiny[fam] < 2 && t !== '?') {
      // malé atypické typy i tak zobrazit — bez filtru specifického
    }
    const opt = document.createElement('option');
    opt.value = t;
    opt.textContent = t + ' (' + (DATA.rodiny[fam] || '—') + ')';
    typeSel.appendChild(opt);
  }
  const odSel = document.getElementById('r-filter-odol');
  for (const o of ['N', 'Z', 'S', '?', 'X', '0']) {
    const opt = document.createElement('option'); opt.value = o; opt.textContent = (o === '?' ? '—' : o); odSel.appendChild(opt);
  }
  const sborSet = Array.from(new Set(DATA.rows.map(r => r[4]))).filter(Boolean);
  const sborSel = document.getElementById('r-filter-sbor');
  for (const s of sborSet) { const opt = document.createElement('option'); opt.value = s; opt.textContent = s; sborSel.appendChild(opt); }
  const stavSel = document.getElementById('r-filter-stav');
  for (const s of ['dochován', 'zahlazen', 'zničen', 'rozvalen', 'poškozen', '—']) {
    const opt = document.createElement('option'); opt.value = s; opt.textContent = s; stavSel.appendChild(opt);
  }
  for (const id of ['r-filter-type', 'r-filter-odol', 'r-filter-sbor', 'r-filter-stav', 'r-filter-search']) {
    document.getElementById(id).addEventListener('change', () => { state.page = 0; render(); });
    document.getElementById(id).addEventListener('input', () => { state.page = 0; render(); });
  }
  document.getElementById('r-prev').onclick = () => { if (state.page > 0) { state.page--; render(); } };
  document.getElementById('r-next').onclick = () => { state.page++; render(); };
  document.getElementById('r-meta').textContent =
    DATA.zdroj_nazev + ' — ' + DATA.total + ' objektů; hlavní rodiny: ' +
    Object.entries(DATA.rodiny).slice(0, 6).map(([f, n]) => f + ' ' + n).join(', ');
  render();
}

export { initRegistry };
