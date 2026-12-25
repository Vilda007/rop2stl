#!/usr/bin/env node
// qa-search-designations.mjs — QA pro vyhledávání kompletních označení řopíků (Vilda 25.12.2026)
// Regression: "G3/266/A-120" musí najít řádek G3/266/A-120 (opiky id 1075724000) + kartu modelu A-120.
import { readFileSync } from 'node:fs';

let total = 0, fails = 0;
function assert(label, ok) {
  total++;
  if (ok) console.log(`  PASS ${label}`);
  else { fails++; console.log(`  FAIL ${label}`); }
}

// 1) Registry matcher: vytažení funkce z ropiky-registry.js + eval
const src = readFileSync(new URL('../web/js/ropiky-registry.js', import.meta.url), 'utf8');
const m = src.match(/function rowMatchesQuery\(r, qRaw\) \{[\s\S]*?\n\} \/\/ rowMatchesQuery:END/);
if (!m) { console.log('FATAL: rowMatchesQuery není extrahovatelná'); process.exit(1); }
// eslint-disable-next-line no-new-func
const rowMatchesQuery = new Function(`const smoothstep=0;\n${m[0]};\nreturn rowMatchesQuery;`)();

const row266 = [1075724000, 'A-120', 'N', '266', 'II. sbor', 'G3', 'Babí', '570', 'postaven', 'dochován', 'A', '50.61386,15.92373'];
const row1037 = [1075726212, 'A-160', 'N', '1037', 'III. sbor', '1', 'Slavonice', '626', 'postaven', 'dochován', 'A', '49.00755,15.2898'];
const rowOther120 = [1075723954, 'A-160', 'N', '47', 'II. sbor', 'G3', 'Babí', '808', 'postaven', 'zničen', 'A', '50.63996,15.8876'];

assert('G3/266/A-120 → 266 hit', rowMatchesQuery(row266, 'G3/266/A-120'));
assert('G3/266/A-120 → NE jiný G3/Babí (47/A-160)', !rowMatchesQuery(rowOther120, 'G3/266/A-120'));
assert('266/A-120 → 266 hit', rowMatchesQuery(row266, '266/A-120'));
assert('G3 266 A-120 (mezery) → hit', rowMatchesQuery(row266, 'G3 266 A-120'));
assert('G3/266 → hit', rowMatchesQuery(row266, 'G3/266'));
assert('holé 266 → hit (regrese žádná)', rowMatchesQuery(row266, '266'));
assert('holé 1037 → 1037 hit (regrese)', rowMatchesQuery(row1037, '1037'));
assert('Slavonice → 1037 hit (regrese obec)', rowMatchesQuery(row1037, 'Slavonice'));
assert('A-120 → 266 hit i jako typ (regrese typ)', rowMatchesQuery(row266, 'A-120'));
assert('babí → G3/266 hit (regrese obec)', rowMatchesQuery(row266, 'babí') || rowMatchesQuery(rowOther120, 'babí'));
assert('neexistující kombinace G1/266 nehituje 266/266', rowMatchesQuery(row266, 'G1/266/A-180') ? false : true);

// 2) Katalog segment fallback: kombinovaný dotaz ≥2 surových segmentů, any-hit na segmentu ≥4 znaků
function catalogMatch(hay, q) {
  q = q.trim().toLowerCase();
  if (hay.includes(q)) return true;
  const raw = q.split(/[\s/]+/).filter(Boolean);
  const segs = raw.filter(sg => sg.length >= 4);
  return raw.length > 1 && segs.some(sg => hay.includes(sg));
}
const cardHay = 'LO vz. 37 model A-120 lehký objekt ... a-120 ...'.toLowerCase();
assert('katalog: G3/266/A-120 → karta A-120', catalogMatch(cardHay, 'G3/266/A-120'));
assert('katalog: 266/A-120 → karta A-120', catalogMatch(cardHay, '266/A-120'));
assert('katalog: a-180 nehituje a-120', !catalogMatch(cardHay, 'a-180'));
assert('katalog: bare "A-180" stále substring (regrese)', catalogMatch('reglebau a-180 srub', 'A-180'));

console.log(fails ? `\n=== vyhledávání označení: ${fails}/${total} FAIL ===` : `\n=== vyhledávání označení: ALL PASS (${total}) ===`);
process.exit(fails ? 1 : 0);
