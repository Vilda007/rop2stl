// ŘOP2STL — Registr ŘOPíků (klient ropiky-index.json; filtry + stránkování)
const PAGE = 100;
let DATA = null;
let state = { page: 0 };

// model = KONKRÉTNÍ typ z záznamu (A-120..A-220 má vlastní kartu; B/C/D/E rodinné karty; prov dle provedení)
const BRNO_36_TYPES_SET = new Set([
  'A 90', 'A 110', 'A 110-135', 'A 150', 'A 200-220',
  'B 110', 'B 110-135', 'B 150', 'B 200-220', 'B d', 'B 4',
  'C 160', 'C 180-200', 'D',
]);
function modelFor(r) {
  const typ = r[1] || '';
  const zvv = r[4] || '';
  const fam = r[10] || '';
  const od = r[2] || '';
  const hasProv = (od === 'N' || od === 'Z');
  const normTyp = typ.replace(/^\((.+)\)$/, '$1').replace(/\?$/, '');
  const m = normTyp.match(/^A-(120|140|160|180|200|220)$/);
  if (m) return { id: m[1] === '180' ? 'lo-vz-37-a' : 'lo-vz-37-a-' + m[1], prov: hasProv ? od : '' };           // přesné rozměry → vlastní karty
  if (fam === 'A' && /^A(-\d+)?$/.test(normTyp)) return { id: 'lo-vz-37-a', prov: hasProv ? od : '' };   // generické A / A?
  if (fam === 'B' && /^(B|B[12]-?(80|90|100))$/.test(normTyp)) return { id: 'lo-vz-37-b', prov: hasProv ? od : '' };
  if (typ === 'C-180') return { id: 'lo-vz-37-atypy', prov: '', qs: '&atypType=C-180' };
  if (fam === 'C' && /^(C|C1|C2)$/.test(normTyp)) return { id: 'lo-vz-37-c', prov: hasProv ? od : '' };
  if ((fam === 'D' || fam === '(D1)') && /^(D1|D2)$/.test(normTyp)) return { id: 'lo-vz-37-d', prov: hasProv ? od : '' };
  if (fam === 'E' && /^(E|E1)$/.test(normTyp)) return { id: 'lo-vz-37-e', prov: hasProv ? od : '' };
  if (typ === 'G') return { id: 'lo-typ-g', prov: '' };
  if (typ === 'H') return { id: 'lo-typ-h', prov: '' };
  if (typ === 'Z1') return { id: 'lo-z1-24a', prov: '' };
  if (typ === 'Z2') return { id: 'lo-z2-25a', prov: '' };
  if (typ === '36-B' || typ === '36-C1' || typ === '36-C2') {
    return { id: 'lo-vz-36-bratislava', prov: '', qs: '&vz36Type=' + typ };
  }
  if ((zvv === 'ZVV Brno' || typ !== 'D') && BRNO_36_TYPES_SET.has(typ)) {
    return { id: 'lo-vz-36-brno', prov: '', qs: '&vz36Type=Brno-' + typ.replace(/\s+/g, '-') };
  }
  if (fam === 'vz. 36') return { id: 'lo-vz-36', prov: hasProv ? od : '' };
  if (typ === 'vel.st' || typ === '?' || !typ) return { id: '', prov: '' };   // chybí kótovaná výkresová dokumentace
  return { id: 'lo-vz-37-atypy', prov: '' };
}

function fmtRow(r, modelMap, modelFallback, typeFam) {
  const typ = r[1] || '';
  const mdl = modelFor(r);
  const modelId = mdl.id;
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
    a2.href = 'objekt.php?id=' + encodeURIComponent(modelId)
      + (mdl.prov ? '&prov=' + encodeURIComponent(mdl.prov) : '')
      + (mdl.qs || '');
    a2.textContent = 'model ▸ ' + typ + (mdl.prov ? ' ' + mdl.prov : '');
    td5.appendChild(a2);
  }
  const td6 = document.createElement('td');
  if (r[11]) {
    const parts = r[11].split(',');
    const a3 = document.createElement('a');
    a3.rel = 'noopener'; a3.target = '_blank';
    a3.href = 'https://mapy.com/cs/zakladni?source=coor&id=' + encodeURIComponent(parts[1] + ',' + parts[0]) + '&x=' + encodeURIComponent(parts[1]) + '&y=' + encodeURIComponent(parts[0]) + '&z=19'; + encodeURIComponent(parts[1]) + '&y=' + encodeURIComponent(parts[0]) + '&z=17';
    a3.textContent = '📍 ' + parts[0].slice(0, 8) + ', ' + parts[1].slice(0, 8);
    td6.appendChild(a3);
  } else {
    td6.textContent = '—';
  }
  for (const td of [td1, td2, td3, td4, td5, td6]) tr.appendChild(td);
  return tr;
}

function rowMatchesQuery(r, qRaw) { // rowMatchesQuery:BEGIN (pure, testovatelné node QA)
  const q = String(qRaw || '').trim().toLowerCase();
  if (!q) return true;
  const qDigits = q.replace(/\s+/g, '');
  let hit = false;
  if (qDigits.length > 0) {
    if (String(r[0]).includes(qDigits) || qDigits.indexOf(r[3].toLowerCase()) === 0) hit = true;
    if (String(r[5]).toLowerCase() === qDigits || String(r[6]).toLowerCase() === qDigits) hit = true;
  }
  if (!hit && ((r[5] + ' ' + r[6] + ' ' + r[4]).toLowerCase().indexOf(q) === 0 || (r[5] + ' ' + r[6]).toLowerCase().indexOf(q) >= 0)) hit = true;
  if (!hit && r[1].toLowerCase().indexOf(q) === 0) hit = true;
  if (!hit) {
    // Kompletní označení ("G3/266/A-120", "266/A-120", "G3 266"): segmenty = stavitel / sled číslo / typ / obec (Vilda 25.12.)
    const segs = q.split(/[\s\/,]+/).filter(Boolean);
    if (segs.length > 1) {
      const tokens = new Set();
      for (const v of [r[5], r[3], r[1], r[6], r[4]]) tokens.add(String(v ?? '').toLowerCase());
      hit = segs.every(sg => {
        if (tokens.has(sg)) return true;
        if (sg.length >= 4) return Array.from(tokens).some(t => t && t.indexOf(sg) === 0);
        return false;
      });
    }
  }
  return hit;
} // rowMatchesQuery:END

function applyFilters() {
  if (!DATA) return [];
  const typ = document.getElementById('r-filter-type').value;
  const od = document.getElementById('r-filter-odol').value;
  const sbor = document.getElementById('r-filter-sbor').value;
  const stav = document.getElementById('r-filter-stav').value;
  const q = document.getElementById('r-filter-search').value.trim().toLowerCase();
  const rows = DATA.rows;
  const out = [];
  for (const r of rows) {
    if (typ && r[1] !== typ) continue;
    if (od && r[2] !== od) continue;
    if (sbor && r[4] !== sbor) continue;
    if (stav && r[9] !== (stav === '—' ? '' : stav)) continue;
    if (q && !rowMatchesQuery(r, q)) continue;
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
