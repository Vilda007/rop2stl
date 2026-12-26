// qa-controls.mjs — QA suite pro ovládací prvky UI, výchozí hodnoty po přechodu na leco-core,
// táhla smršťování (stud / anti-stud), přepínače módů a přímou vazbu objekt.php <-> app-object.js.
// Spouštět VŽDY při změnách v ovládání (nová volba, přepínač, táhlo) a při každé aktualizaci leco-core!

import fs from 'node:fs';
import {
  LEGO_STUD_DIAM_DEFAULT, LEGO_SOCK_DIAM_DEFAULT,
  LEGO_STUD_DIAM_MIN, LEGO_STUD_DIAM_MAX, LEGO_STUD_DIAM_STEP,
  normalizeLegoFit, isLegalizeScaleAllowed,
  buildLegoPartTemplateMm, buildLegoCalibrationPlateMm, legalizeModel,
} from '../web/js/mesh/legalize.js';
import { sliceModelIntoLegoPieces } from '../web/js/mesh/legalize-slice.js';
import { MOLD_DEFAULTS, normalizeMoldOpts, isMoldScaleAllowed } from '../web/js/mesh/mold.js';
import { computeA180Spec } from '../web/js/geometry/lo37-a.js';
import { buildA180Model } from '../web/js/mesh/a180-builder.js';
import { ENGINE_REGISTRY } from '../web/js/engines/registry.js';

let pass = 0, fail = 0;
function ok(name, cond, detail = '') {
  if (cond) {
    pass++;
    console.log(`  \u2713 ${name}${detail ? ': ' + detail : ''}`);
  } else {
    fail++;
    console.error(`  \u2717 FAIL: ${name}${detail ? ' — ' + detail : ''}`);
  }
}

function measureMaxRingDiam(mesh, zMin, zMax) {
  const pts = mesh.verts.filter(([, , z]) => z >= zMin && z <= zMax);
  if (!pts.length) return 0;
  // Filter to interior cylinder vertices (excluding outer 8x8 mm brick corners if present)
  let cx = 0, cy = 0;
  for (const [x, y] of pts) { cx += x; cy += y; }
  cx /= pts.length; cy /= pts.length;
  let maxR = 0;
  for (const [x, y] of pts) {
    const r = Math.hypot(x - cx, y - cy);
    if (r < 3.2 && r > maxR) maxR = r;
  }
  return +(maxR * 2).toFixed(2);
}

console.log('=== 1. LECO-CORE DEFAULT STUD & ANTI-STUD SIZES (incl. null/empty URL params) ===');
ok('LEGO_STUD_DIAM_DEFAULT === 5.00', LEGO_STUD_DIAM_DEFAULT === 5.00, `${LEGO_STUD_DIAM_DEFAULT}`);
ok('LEGO_SOCK_DIAM_DEFAULT === 5.20', LEGO_SOCK_DIAM_DEFAULT === 5.20, `${LEGO_SOCK_DIAM_DEFAULT}`);

for (const [label, input] of [
  ['empty {}', {}],
  ['null params (qp.get missing)', { studDiamMm: null, sockDiamMm: null }],
  ['empty string params', { studDiamMm: '', sockDiamMm: '' }],
  ['undefined params', { studDiamMm: undefined, sockDiamMm: undefined }],
  ['NaN / non-numeric', { studDiamMm: NaN, sockDiamMm: 'abc' }],
]) {
  const fit = normalizeLegoFit(input);
  ok(`normalizeLegoFit(${label}) -> 5.00 / 5.20`,
    fit.studDiamMm === 5.00 && fit.sockDiamMm === 5.20,
    `${fit.studDiamMm} / ${fit.sockDiamMm}`);
}

const clampedLow = normalizeLegoFit({ studDiamMm: 3.0, sockDiamMm: 0 });
ok('normalizeLegoFit clamps low to 4.50', clampedLow.studDiamMm === 4.50 && clampedLow.sockDiamMm === 4.50);
const clampedHigh = normalizeLegoFit({ studDiamMm: 7.0, sockDiamMm: '6.2' });
ok('normalizeLegoFit clamps high to 5.50', clampedHigh.studDiamMm === 5.50 && clampedHigh.sockDiamMm === 5.50);
const snapped = normalizeLegoFit({ studDiamMm: '4.73', sockDiamMm: 5.37 });
ok('normalizeLegoFit snaps 0.05 mm step', snapped.studDiamMm === 4.75 && snapped.sockDiamMm === 5.35,
  `${snapped.studDiamMm} / ${snapped.sockDiamMm}`);

console.log('\n=== 2. STUD / ANTI-STUD SLIDERS ACTUALLY CHANGE 3D GEOMETRY (MODE 1 & MODE 2) ===');
for (const [stud, sock] of [[4.60, 4.80], [5.00, 5.20], [5.40, 5.50]]) {
  const b1 = buildLegoPartTemplateMm('brick', 1, 1, '+y', { studDiamMm: stud, sockDiamMm: sock });
  const q1 = b1.verifyManifold();
  const measStud = measureMaxRingDiam(b1, 9.65, 11.40);
  const measSock = measureMaxRingDiam(b1, 2.05, 2.15);
  ok(`Mode 1 Brick 1x1 (${stud}/${sock}): watertight & measured stud=${measStud}, sock=${measSock}`,
    q1.watertight && q1.boundaryEdges === 0 && q1.nonManifoldEdges === 0 &&
    Math.abs(measStud - stud) < 0.06 && Math.abs(measSock - sock) < 0.06);
}

const a180Spec = computeA180Spec({ angleDeg: 180, provedeni: 'N', mode: 'interior', scaleDenom: 48, details: { grassMound: true, periscopes: true } });
const a180Build = buildA180Model(a180Spec);

const kitM1A = legalizeModel(a180Spec, a180Build.parts, { studDiamMm: 4.65, sockDiamMm: 4.85, roofStuds: false });
const kitM1B = legalizeModel(a180Spec, a180Build.parts, { studDiamMm: 5.35, sockDiamMm: 5.45, roofStuds: true });
ok('Mode 1 legalizeModel propagates studDiamMm/sockDiamMm',
  kitM1A.studDiamMm === 4.65 && kitM1A.sockDiamMm === 4.85 &&
  kitM1B.studDiamMm === 5.35 && kitM1B.sockDiamMm === 5.45);
ok('Mode 1 roofStuds=false vs true toggles grass top studs',
  kitM1A.bricks.some(b => b.mat === 'grass' && b.kind === 'tile') &&
  kitM1B.bricks.some(b => b.mat === 'grass' && b.kind === 'plate'));

const kitM2A = sliceModelIntoLegoPieces(a180Spec, a180Build.parts, { studDiamMm: 4.65, sockDiamMm: 4.85, roofStuds: false });
const kitM2B = sliceModelIntoLegoPieces(a180Spec, a180Build.parts, { studDiamMm: 5.35, sockDiamMm: 5.45, roofStuds: true });
ok('Mode 2 sliceModelIntoLegoPieces propagates studDiamMm/sockDiamMm',
  kitM2A.studDiamMm === 4.65 && kitM2A.sockDiamMm === 4.85 &&
  kitM2B.studDiamMm === 5.35 && kitM2B.sockDiamMm === 5.45);
const grassTopA = kitM2A.pieces.filter(p => p.mat === 'grass').reduce((s, p) => s + (p.topStuds || 0), 0);
const grassTopB = kitM2B.pieces.filter(p => p.mat === 'grass').reduce((s, p) => s + (p.topStuds || 0), 0);
ok('Mode 2 roofStuds=false vs true toggles grass top studs',
  grassTopA === 0 && grassTopB > 0, `false=${grassTopA}, true=${grassTopB}`);
ok('Mode 2 all sliced pieces watertight at custom fit',
  kitM2A.pieces.every(p => p.mesh.verifyManifold().watertight) &&
  kitM2B.pieces.every(p => p.mesh.verifyManifold().watertight));

const calib = buildLegoCalibrationPlateMm();
ok('Calibration plate watertight (22 pcs, 4.5..5.5 mm)',
  calib.count === 22 && calib.mesh.verifyManifold().watertight);

console.log('\n=== 3. MOLD DEFAULTS & SCALE GATING ===');
for (const [label, input] of [
  ['empty {}', {}],
  ['null params', { wallMm: null, clearanceMm: null }],
  ['empty string params', { wallMm: '', clearanceMm: '' }],
]) {
  const m = normalizeMoldOpts(input);
  ok(`normalizeMoldOpts(${label}) -> defaults`,
    m.wallMm === MOLD_DEFAULTS.wallMm && m.clearanceMm === MOLD_DEFAULTS.clearanceMm,
    `${m.wallMm} / ${m.clearanceMm}`);
}
ok('Scale gating <= 1:48 allowed for both Lečalizuj! & Forma',
  isLegalizeScaleAllowed(48) && isLegalizeScaleAllowed(24) && !isLegalizeScaleAllowed(72) &&
  isMoldScaleAllowed(48) && isMoldScaleAllowed(24) && !isMoldScaleAllowed(72));

console.log('\n=== 4. UI CONTROLS CONTRACT (web/objekt.php <-> web/js/app-object.js) ===');
const objektPhp = fs.readFileSync('web/objekt.php', 'utf8');
const appObjectJs = fs.readFileSync('web/js/app-object.js', 'utf8');

ok('objekt.php #leg-stud-slider default value="5.00"',
  /id="leg-stud-slider"[^>]*value="5\.00"/.test(objektPhp));
ok('objekt.php #leg-sock-slider default value="5.20"',
  /id="leg-sock-slider"[^>]*value="5\.20"/.test(objektPhp));
ok('objekt.php #btn-model-3d is active by default',
  /id="btn-model-3d"[^>]*class="[^"]*active/.test(objektPhp));

const requiredControlIds = [
  'btn-model-3d', 'btn-legalize', 'btn-legalize-wrap', 'btn-legalize-exit',
  'legalize-panel',
  'leg-layer-prev', 'leg-layer-slider', 'leg-layer-next', 'leg-layer-val',
  'leg-explode-slider', 'leg-explode-val', 'leg-distinct-colors', 'leg-roof-studs',
  'leg-stud-slider', 'leg-stud-val', 'leg-sock-slider', 'leg-sock-val',
  'leg-tol-hint', 'leg-tol-reset', 'btn-leg-calib',
  'btn-mold', 'btn-mold-wrap', 'btn-mold-exit', 'mold-panel',
  'mold-wall-slider', 'mold-wall-val', 'mold-clear-slider', 'mold-clear-val',
  'mold-explode-slider', 'mold-step-prev', 'mold-step-next', 'mold-play-btn', 'mold-step-status',
  'mold-include-pins', 'mold-include-grass',
  'mold-include-periscopes', 'mold-include-lower-floor', 'mold-show-ghost', 'mold-flip-view',
  'roof-view-controls', 'upper-floor-controls', 'armor-view-controls', 'embrasure-view-controls',
  'det-cooling-grooves', 'det-mound-texture',
  'cam-dims', 'btn-wide-viewer',
  'viewer-parts-row', 'eq-section',
  'det-embrasure-wrap', 'det-separate-embrasures-wrap', 'det-cooling-grooves-wrap',
  'det-chute-wrap', 'det-doors-wrap', 'det-periscopes-wrap',
  'det-curb-wrap', 'det-pins-wrap', 'det-mound-wrap',
  'det-mound-texture-wrap', 'det-minwall-wrap',
  'eq-ventilator-wrap', 'eq-periscopes-wrap', 'eq-periscopes', 'eq-lining-wrap',
  'eq-crates-wrap', 'eq-crew-wrap', 'eq-export-opts',
  'opt-merge-eq-wrap', 'opt-flip-roof-wrap', 'eq-crew-count-badge',
  'mode-group', 'det-crew-accessory', 'det-crew-accessory-wrap', 'det-crew-accessory-label',
];
for (const id of requiredControlIds) {
  const inPhp = objektPhp.includes(`id="${id}"`);
  const inJs  = appObjectJs.includes(`'${id}'`) || appObjectJs.includes(`"${id}"`);
  ok(`Control #${id} present in objekt.php & wired in app-object.js`, inPhp && inJs,
    `php=${inPhp}, js=${inJs}`);
}
for (const id of ['details-group', 'det-grass-wrap', 'eq-tables-wrap']) {
  ok(`Structural container #${id} present in objekt.php`, objektPhp.includes(`id="${id}"`));
}
ok('objekt.php #det-crew-accessory checked by default',
  /id="det-crew-accessory"[^>]*checked/.test(objektPhp));
{
  const cp = ENGINE_REGISTRY['cs-posadka-1938'];
  ok('cs-posadka-1938 registered with default crewAccessory=true',
    Boolean(cp && cp.defaults && cp.defaults.details && cp.defaults.details.crewAccessory === true));
  const spOn = cp.computeSpec({ crewPose: 'sitting_wc', scaleDenom: 35, details: { crewAccessory: true } });
  const spOff = cp.computeSpec({ crewPose: 'sitting_wc', scaleDenom: 35, details: { crewAccessory: false } });
  const bOn = cp.buildModel(spOn), bOff = cp.buildModel(spOff);
  ok('cs-posadka-1938 crewAccessory toggle switches geometry cleanly',
    bOn.parts.exterior.mesh.faces.length > bOff.parts.exterior.mesh.faces.length &&
    Boolean(bOn.parts.postavicka && bOn.parts.prislusenstvi) &&
    !bOff.parts.postavicka &&
    bOn.parts.exterior.qa.watertight && bOff.parts.exterior.qa.watertight);
}
ok('Context-aware gating hooks present in app-object.js',
  appObjectJs.includes('hasCoolingGrooves') &&
  appObjectJs.includes('hasEmbrModel') &&
  appObjectJs.includes('hasMoundTex') &&
  appObjectJs.includes('cfg-subblock'),
  'Missing contextual visibility flags in app-object.js');
ok('data-legmode & data-moldsplit radio groups present & wired',
  objektPhp.includes('data-legmode=') && appObjectJs.includes('data-legmode') &&
  objektPhp.includes('data-moldsplit=') && appObjectJs.includes('data-moldsplit'));

// Verify moundTexture toggle actually changes 3D turf & mound geometry and remains watertight
{
  const s0 = computeA180Spec({ angleDeg: 180, provedeni: 'N', mode: 'interior', scaleDenom: 72, details: { grassMound: true, earthMound: true, moundTexture: false } });
  const s1 = computeA180Spec({ angleDeg: 180, provedeni: 'N', mode: 'interior', scaleDenom: 72, details: { grassMound: true, earthMound: true, moundTexture: true } });
  const b0 = buildA180Model(s0), b1 = buildA180Model(s1);
  ok('det-mound-texture increases grass & mound surface detail and stays watertight',
    b1.parts.grass.mesh.faces.length > b0.parts.grass.mesh.faces.length &&
    b1.parts.mound.mesh.faces.length > b0.parts.mound.mesh.faces.length &&
    b1.parts.grass.qa.watertight && b1.parts.mound.qa.watertight,
    `grass ${b0.parts.grass.mesh.faces.length}->${b1.parts.grass.mesh.faces.length}, mound ${b0.parts.mound.mesh.faces.length}->${b1.parts.mound.mesh.faces.length}`);
}

// Verify equipment.periscopes toggle switches interior R246 periscopes & roof underside sockets cleanly
{
  const sOn = computeA180Spec({ angleDeg: 180, provedeni: 'N', mode: 'interior', scaleDenom: 48, details: { periscopes: true }, equipment: { tables: true, ventilator: true, periscopes: true, crew: true } });
  const sOff = computeA180Spec({ angleDeg: 180, provedeni: 'N', mode: 'interior', scaleDenom: 48, details: { periscopes: true }, equipment: { tables: true, ventilator: true, periscopes: false, crew: true } });
  const bOn = buildA180Model(sOn), bOff = buildA180Model(sOff);
  ok('eq-periscopes toggles parts.interiorPeriscopes & roof sockets cleanly (watertight)',
    Boolean(bOn.parts.interiorPeriscopes) && !bOff.parts.interiorPeriscopes &&
    bOn.parts.interiorPeriscopes.qa.watertight && bOn.parts.strecha.qa.watertight &&
    bOff.parts.strecha.qa.watertight &&
    bOn.parts.strecha.mesh.verts.length > bOff.parts.strecha.mesh.verts.length,
    `strecha verts ${bOff.parts.strecha.mesh.verts.length} -> ${bOn.parts.strecha.mesh.verts.length}`);
}

console.log('\n=== 5. ENGINE REGISTRY SWITCHERS SMOKE CHECK ===');
for (const [engId, eng] of Object.entries(ENGINE_REGISTRY)) {
  const spec = eng.computeSpec({ ...(eng.defaults || {}), mode: 'interior', scaleDenom: 48 });
  const built = eng.buildModel(spec);
  const allWt = Object.values(built.parts).every(p => !p || !p.mesh || p.mesh.verifyManifold().watertight);
  ok(`Engine ${engId} default computeSpec + buildModel watertight`, Boolean(spec && built && allWt));
  if (spec && spec.crew && Array.isArray(spec.crew.positions)) {
    ok(`Engine ${engId} crew parity (positions=${spec.crew.positions.length} === count=${spec.crew.count})`,
      spec.crew.positions.length === spec.crew.count && spec.crew.count > 0);
  }
}

console.log(`\nQA CONTROLS: PASS=${pass} FAIL=${fail}`);
if (fail > 0) process.exit(1);
