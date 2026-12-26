// qa-card-ids.mjs — Nomenklatura ID karet + detekce duplicit + integrita aliasů (Vilda 23.12.2026).
//   1. TO karty: id === 'to-' + slug(označení) (u nejednoznačných generických označení + přípona lokality).
//   2. Žádné dvě karty pro stejný fyzický objekt (stejné označení) — duplicity se slučují.
//   3. LO karty (lo-vz-37, lo-vz-36, atypy): id začíná 'lo-'.
//   4. id-aliases.json ⇔ id-aliases.php ve shodě; každý alias míří na existující kartu; žádný alias není živá karta.
//   5. Všechny odkazy objekt.php?id=… v index.php a sitemap.xml míří na existující kartu.
import fs from 'node:fs';
import path from 'node:path';
import { CREW_POSES } from '../web/js/mesh/crew-library.js';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const W = (p) => path.join(ROOT, 'web', p);
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.error('  FAIL:', m); } };

const slug = (s) => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/ľ/g, 'l').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const designation = (o) => {
  let t = String(o.title || '').trim().replace(/^TO\s+—\s+/, '');
  t = t.split(' — ')[0];
  return t.split(/\s+[„(]/)[0].trim();
};

const cat = JSON.parse(fs.readFileSync(W('data/catalog.json'), 'utf8'));
const objs = cat.objects;
const fileIds = new Set(fs.readdirSync(W('data/objects')).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5)));
const GENERIC = new Set(['to-pechotni-srub', 'to-tvrze-zvony']);

// 1 + 2: TO nomenklatura & duplicity
const bySlug = new Map();
for (const o of objs.filter(x => x.category === 'to' && !GENERIC.has(x.id))) {
  const s = slug(designation(o));
  ok(s && (o.id === 'to-' + s || o.id.startsWith('to-' + s + '-')), `TO ${o.id}: neodpovídá nomenklatuře to-${s}`);
  if (!bySlug.has(s)) bySlug.set(s, []);
  bySlug.get(s).push(o);
}
for (const [s, list] of bySlug) {
  if (list.length < 2) continue;
  // generická označení bez lokality v titulku (S 1, DS …) smí existovat vícekrát jen s různou lokalitou
  const locs = new Set(list.map(o => String(o.subtitle || '')));
  ok(locs.size === list.length, `DUPLICITA karet pro označení "${s}": ${list.map(o => o.id).join(', ')}`);
}
// Známé fyzické duplicity (registr T-St-S ↔ 3D karta T-S) se nesmí vrátit
for (const legacy of ['to-481', 'to-482', 'to-266', 'to-529', 'to-530', 'to-531', 'to-533', 'to-535', 'to-536']) {
  ok(!fileIds.has(legacy) && !objs.some(o => o.id === legacy), `zrušená duplicitní karta ${legacy} existuje`);
}
const engineIds = objs.filter(o => o.engine).map(o => o.id);
ok(new Set(engineIds).size === engineIds.length, 'duplicitní ID 3D karet');
for (const t of ['T-S 27', 'T-S 28', 'K-S 15', 'T-S 71', 'T-S 72', 'T-S 73', 'T-S 75', 'T-S 76a', 'T-S 77']) {
  const hits = objs.filter(o => o.category === 'to' && designation(o).replace(/-St-/, '-') === t);
  ok(hits.length === 1, `objekt ${t} má ${hits.length} karet (očekávána 1): ${hits.map(o => o.id).join(', ')}`);
}

// 3: LO nomenklatura
for (const o of objs.filter(x => ['lo-vz-37', 'lo-vz-36', 'atypy'].includes(x.category))) {
  ok(o.id.startsWith('lo-'), `LO karta ${o.id} nezačíná 'lo-'`);
}
for (const v of ['120', '140', '160', '200', '220']) ok(fileIds.has('lo-vz-37-a-' + v), `chybí variantní karta lo-vz-37-a-${v}`);

// 3b: ČS posádka 1938 (kategorie cs-posadka-1938: 8 unikátních karet, žádné duplicitní pózy)
ok(cat.categories.some(c => c.id === 'cs-posadka-1938' && c.name === 'ČS posádka 1938'), 'chybí kategorie cs-posadka-1938');
const crewCards = objs.filter(x => x.category === 'cs-posadka-1938');
ok(crewCards.length === CREW_POSES.length, `cs-posadka-1938 má ${crewCards.length} karet (očekáváno ${CREW_POSES.length})`);
const seenPoses = new Set();
for (const c of crewCards) {
  ok(/^posadka-1938-[a-z0-9-]+$/.test(c.id), `crew karta ${c.id} neodpovídá vzoru posadka-1938-*`);
  ok(c.engine === 'cs-posadka-1938' && c.status === 'ready', `crew karta ${c.id} musí mít engine=cs-posadka-1938 a status=ready`);
  const pose = c.defaults && c.defaults.crewPose;
  ok(CREW_POSES.includes(pose), `crew karta ${c.id} má neznámou pózu ${pose}`);
  ok(!seenPoses.has(pose), `duplicitní póza ${pose} v kategorii cs-posadka-1938`);
  seenPoses.add(pose);
  ok(c.defaults && c.defaults.details && c.defaults.details.crewAccessory === true, `crew karta ${c.id}: výchozí crewAccessory musí být true`);
}

// 4: aliasy
const aj = JSON.parse(fs.readFileSync(W('data/id-aliases.json'), 'utf8')).aliases;
const php = fs.readFileSync(W('data/id-aliases.php'), 'utf8');
const phpPairs = Object.fromEntries([...php.matchAll(/'([a-z0-9_-]+)'\s*=>\s*'([a-z0-9_-]+)'/g)].map(m => [m[1], m[2]]));
ok(JSON.stringify(Object.keys(aj).sort()) === JSON.stringify(Object.keys(phpPairs).sort()), 'id-aliases.json a .php nejsou ve shodě');
for (const [k, v] of Object.entries(aj)) {
  ok(fileIds.has(v), `alias ${k} → ${v}: cílová karta neexistuje`);
  ok(!fileIds.has(k), `alias ${k} je zároveň živá karta (konflikt)`);
  ok(phpPairs[k] === v, `alias ${k}: PHP ${phpPairs[k]} ≠ JSON ${v}`);
}
ok(aj['to-482'] === 'to-t-s-28' && aj['to-ts-28'] === 'to-t-s-28', 'T-S 28 aliasy (to-482, to-ts-28 → to-t-s-28)');
ok(aj['a-180'] === 'lo-vz-37-a' && aj['lo37-b'] === 'lo-vz-37-b', 'LO aliasy (a-180, lo37-b)');
ok(/HTTP\/1\.1 301/.test(fs.readFileSync(W('objekt.php'), 'utf8')) && /id-aliases\.php/.test(fs.readFileSync(W('objekt.php'), 'utf8')), 'objekt.php: 301 redirect přes id-aliases.php');

// 4b: formular-api.php: regex pro hlášení chyb ($cid) musí přijmout VŠECHNY existující ID karet (vč. posadka-1938-*) a odmítnout traversal/skryté soubory
{
  const fa = fs.readFileSync(W('formular-api.php'), 'utf8');
  const mRx = fa.match(/preg_match\('\/([^']+)\/',\s*\$cid\)/);
  ok(Boolean(mRx), 'formular-api.php: nenalezen preg_match pro $cid');
  if (mRx) {
    const rx = new RegExp(mRx[1]);
    for (const fid of fileIds) {
      ok(rx.test(fid), `formular-api.php: regex $cid odmítá platnou kartu ${fid}`);
    }
    ok(!rx.test('../etc/passwd'), 'formular-api.php: regex $cid musí odmítnout ../etc/passwd');
    ok(!rx.test('.ht-salt'), 'formular-api.php: regex $cid musí odmítnout .ht-salt');
  }
  ok(/'cs-posadka-1938'\s*=>\s*1/.test(fa), 'formular-api.php: kategorie cs-posadka-1938 chybí v $catOK');
}

// 5: odkazy v index.php / sitemap.xml
for (const f of ['index.php', 'sitemap.xml']) {
  const s = fs.readFileSync(W(f), 'utf8');
  for (const m of s.matchAll(/objekt\.php\?id=([a-z0-9_-]+)/g)) ok(fileIds.has(m[1]), `${f}: odkaz na neexistující kartu ${m[1]}`);
}
// registr TO: karta_id
const idx = JSON.parse(fs.readFileSync(W('data/to-index.json'), 'utf8'));
let badIdx = 0;
for (const r of idx.rows) if (!fileIds.has(r[10])) badIdx++;
ok(badIdx === 0, `to-index.json: ${badIdx} řádků míří na neexistující kartu`);

console.log(`QA CARD IDS: PASS=${pass} FAIL=${fail}`);
if (fail) process.exit(1);
