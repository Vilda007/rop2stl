// ŘOP2STL — Registr TO (klient to-index.json; filtry + stránkování; poloha: gps jako waypoint, souřadné zjišťováno na opyvneni.cz později)
const PAGE = 25;
let DATA = null;
let state = { page: 0 };

function applyFilters() {
  if (!DATA) return [];
  const zsv = document.getElementById('t-filter-zsv').value;
  const stav = document.getElementById('t-filter-stav').value;
  const od = document.getElementById('t-filter-odol').value;
  const mdl = document.getElementById('t-filter-model').value;
  const q = document.getElementById('t-filter-search').value.trim().toLowerCase();
  const out = [];
  for (const r of DATA.rows) {
    if (zsv && r[4] !== (zsv === '—' ? '' : zsv)) continue;
    if (stav && r[6] !== (stav === '—' ? '' : stav)) continue;
    if (od && r[3] !== (od === '—' ? '' : od)) continue;
    if (mdl === 'yes' && !r[11]) continue;
    if (mdl === 'no' && r[11]) continue;
    if (q) {
      const hay = (r[1] + ' ' + r[2] + ' ' + r[5] + ' ' + r[7] + ' ' + r[8] + ' ' + r[4]).toLowerCase();
      if (hay.indexOf(q) < 0) continue;
    }
    out.push(r);
  }
  return out;
}

function fmtRow(r) {
  const a = document.createElement('tr');
  const td1 = document.createElement('td');
  const n = document.createElement('strong');
  n.textContent = r[1];
  td1.appendChild(n);
  const sp = document.createElement('span');
  sp.textContent = r[3] ? ' · ' + r[3] : '';
  td1.appendChild(sp);
  const small = document.createElement('small');
  small.textContent = ' ' + r[2];
  small.style.display = 'block';
  small.style.color = '#8ea3b5';
  td1.appendChild(small);
  const td2 = document.createElement('td');
  td2.textContent = ((r[4] || '—') + (r[5] ? ' · ' + r[5] : ''));
  const td3 = document.createElement('td');
  td3.textContent = r[6];
  const td4 = document.createElement('td');
  td4.textContent = r[7] || r[8] || '—';
  const td5 = document.createElement('td');
  if (r[9] > 0 && r[12]) {
    const av = document.createElement('a');
    av.href = 'https://www.opevneni.cz/asp/vykres.asp?id=' + encodeURIComponent(r[12]);
    av.rel = 'noopener'; av.target = '_blank';
    av.textContent = '📐 ' + r[9] + ' ↗';
    td5.appendChild(av);
  } else {
    td5.textContent = '—';
  }
  const td7 = document.createElement('td');
  if (r[13]) {
    const parts = r[13].split(',');
    const am = document.createElement('a');
    am.rel = 'noopener'; am.target = '_blank';
    am.href = 'https://mapy.com/cs/zakladni?source=coor&id=' + encodeURIComponent(parts[1] + ',' + parts[0]) + '&x=' + encodeURIComponent(parts[1]) + '&y=' + encodeURIComponent(parts[0]) + '&z=19'; + encodeURIComponent(parts[1]) + '&y=' + encodeURIComponent(parts[0]) + '&z=17';
    am.textContent = '📍 mapy ↗';
    td7.appendChild(am);
  } else {
    td7.textContent = '—';
  }
  const td6 = document.createElement('td');
  const a2 = document.createElement('a');
  a2.href = 'objekt.php?id=' + encodeURIComponent(r[10]);
  a2.textContent = r[11] ? '🧱 3D ▸' : 'karta ▸';
  td6.appendChild(a2);
  for (const td of [td1, td2, td3, td4, td5, td7, td6]) a.appendChild(td);
  return a;
}

function render() {
  const items = applyFilters();
  const pages = Math.max(1, Math.ceil(items.length / PAGE));
  state.page = Math.min(state.page, pages - 1);
  const tbody = document.getElementById('t-tbody');
  tbody.textContent = '';
  for (const r of items.slice(state.page * PAGE, (state.page + 1) * PAGE)) tbody.appendChild(fmtRow(r));
  document.getElementById('t-count').textContent = 'Nalezeno ' + items.length + ' z ' + DATA.total + ' objektů · strana ' + (state.page + 1) + '/' + pages;
  const pager = document.getElementById('t-pager');
  pager.style.display = items.length > PAGE ? '' : 'none';
  document.getElementById('t-pageinfo').textContent = 'Strana ' + (state.page + 1) + ' z ' + pages;
  document.getElementById('t-prev').disabled = state.page === 0;
  document.getElementById('t-next').disabled = state.page >= pages - 1;
}

async function initToRegistry() {
  const res = await fetch('data/to-index.json?v=LATEST', { cache: 'no-cache' });
  DATA = await res.json();
  const zsvSel = document.getElementById('t-filter-zsv');
  const stavSel = document.getElementById('t-filter-stav');
  const odSel = document.getElementById('t-filter-odol');
  const seen = { zsv: new Set(), stav: new Set(), od: new Set() };
  for (const r of DATA.rows) {
    if (r[4] && !seen.zsv.has(r[4])) { seen.zsv.add(r[4]); const o = document.createElement('option'); o.value = r[4]; o.textContent = r[4]; zsvSel.appendChild(o); }
    if (r[6] && r[6] !== '—' && !seen.stav.has(r[6])) { seen.stav.add(r[6]); const o = document.createElement('option'); o.value = r[6]; o.textContent = r[6]; stavSel.appendChild(o); }
    if (r[3] && !seen.od.has(r[3])) { seen.od.add(r[3]); const o = document.createElement('option'); o.value = r[3]; o.textContent = r[3]; odSel.appendChild(o); }
  }
  document.getElementById('r-meta').textContent =
    'opevneni.cz — E-databáze TO · ' + DATA.total + ' objektů (s 3D modelem: ' + DATA.rows.filter(r => r[11]).length + ')';
  const opts = ['t-filter-zsv', 't-filter-stav', 't-filter-odol', 't-filter-model', 't-filter-search'];
  for (const id of opts) document.getElementById(id).addEventListener('change', () => { state.page = 0; render(); });
  for (const id of opts) document.getElementById(id).addEventListener('input', () => { state.page = 0; render(); });
  document.getElementById('t-prev').onclick = () => { if (state.page > 0) { state.page--; render(); } };
  document.getElementById('t-next').onclick = () => { state.page++; render(); };
  render();
}

export { initToRegistry };
