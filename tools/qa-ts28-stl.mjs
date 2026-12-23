// qa-ts28-stl.mjs — regrese geometrie T-S 28 odměřené z přesného STL (T-S28-boj_patro.stl + T-S28-strecha.stl, 12/2026)
// Hlídá: obálku 15,97 × 11,77 m, výšky (strop 2,10 · stropnice 3,60 · zvony +1,08), 2× M + 5× N, 2 zvony,
// krakorce stropnice nad oběma M, jámy (diamantové příkopy) před M, 22 mužů, vodotěsnost všech režimů.
import { computeTOKonkretniSpec, buildTOKonkretniModel } from '../web/js/engines/to-konkretni.js';

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.error('  FAIL:', m); } };
const near = (a, b, tol) => Math.abs(a - b) <= tol;
const inPoly = (x, y, P) => { let s = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) s = !s; } return s; };

const s = computeTOKonkretniSpec({ toObject: 'ts-28', scaleDenom: 100, mode: 'interior' });
ok(near(s.dimsM.wBody, 15.97, 0.05), `šířka ${s.dimsM.wBody.toFixed(2)} ≠ 15,97 m (STL)`);
ok(near(s.dimsM.dTotal, 11.77, 0.05), `hloubka ${s.dimsM.dTotal.toFixed(2)} ≠ 11,77 m (STL)`);
ok(s.dimsM.hKorpus === 2.10 && s.dimsM.hTotal === 3.60, `výšky korpus ${s.dimsM.hKorpus} / stropnice ${s.dimsM.hTotal} (STL 2,10 / 3,60)`);
const ids = s.embrasures.map(e => e.id).sort().join(',');
ok(ids === 'M-L,M-R,N1-L,N2-L,N3-E,N4-E,N5-R', `střílny ${ids}`);
ok(s.embrasures.filter(e => e.kind === 'TK').length === 2 && s.embrasures.filter(e => e.kind === 'LK').length === 5, '2× M (TK) + 5× N (LK)');
for (const e of s.embrasures) ok(e.z >= 1.15 && e.z <= 1.25, `${e.id}: osa ${e.z} mimo 1,15–1,25 m (STL řezy 0,95–1,55)`);
ok(s.bells.length === 2 && s.bells.every(b => near(b.hExposed, 1.08, 0.01)), 'zvony Zp + Z LK, vyčnívání 1,08 m');
ok(near(s.bells[0].x, -5.225, 0.03) && near(s.bells[1].x, 5.294, 0.03), 'středy zvonů dle STL');
for (const b of s.bells) ok(inPoly(b.x, b.y, s.roomPolyCCW), `zvon ${b.kind} uvnitř obálky`);
// krakorce: stropnice přesahuje vnější líc výklenku obou M
const roof = s.cfg.roofRawOuter;
for (const id of ['M-L', 'M-R']) {
  const e = s.embrasures.find(q => q.id === id);
  const px = e.outXY[0] + e.fireDir[0] * 0.30, py = e.outXY[1] + e.fireDir[1] * 0.30;
  ok(inPoly(px, py, roof), `${id}: stropnice nepřekrývá výklenek (krakorec chybí)`);
  ok(!inPoly(px, py, s.outerRing), `${id}: bod před střílnou leží ve zdi`);
}
ok(s.cfg.angledDitches.length === 2, 'jámy (diamantové příkopy) před oběma M');
ok(s.crew.count === 22 && s.crew.positions.length === 22, 'osádka 22 mužů');
ok(s.cfg.twoStory && s.cfg.twoStory.kind === 'ladder', 'průlez Žv (žebřík) do dolního patra');
ok(s.cfg.interiorWalls.some(w => w.doors.some(d => d.armored)), 'pancéřové dveře E → pravá S');
ok(!!s.cfg.grenadeChute, 'granátový skluz v týlu levé S');

// Topologie stropnice & proporce zvonů (10 cm řezy T-S28-strecha.stl):
// - zvon bez velkých vnějších výstupků (všechny ocelové vrcholy u zvonů v r <= rOuter + 0,02 m)
// - plynulý betonový nálitek za oběma zvony (betonové vrcholy v z > 3,90 m v ose nálitku 1,0–1,8 m za zvonem)
// - snížená vana stropnice 3,48 m oproti obrubě 3,60 m
{
  const mRef = buildTOKonkretniModel(s);
  const roofMesh = mRef.parts.strecha.mesh;
  const subMetal = mRef.parts.strecha.submeshes.find(sm => sm.key === 'metal');
  const subConc = mRef.parts.strecha.submeshes.find(sm => sm.key === 'concreteRoof');
  ok(!!subMetal && !!subConc, 'stropnice má oddělené submeshe concreteRoof + metal');
  // 1) Bell outer radius bound: no giant protruding slit boxes on steel bells (above z=3.85 m)
  let maxBellExcess = 0;
  for (let i = 0; i < subMetal.positionsMm.length; i += 3) {
    const x = subMetal.positionsMm[i] / s.mmPerM;
    const y = subMetal.positionsMm[i + 1] / s.mmPerM;
    const z = subMetal.positionsMm[i + 2] / s.mmPerM;
    if (z < 3.85) continue;
    const d0 = Math.hypot(x - s.bells[0].x, y - s.bells[0].y) - s.bells[0].rOuter;
    const d1 = Math.hypot(x - s.bells[1].x, y - s.bells[1].y) - s.bells[1].rOuter;
    const dMin = Math.min(d0, d1);
    if (dMin > maxBellExcess) maxBellExcess = dMin;
  }
  ok(maxBellExcess <= 0.02, `zvon má nepřípustný výstupek +${(maxBellExcess * 100).toFixed(1)} cm > 2 cm`);
  // 2) Concrete tail ramps (`nálitek betonu`) behind both bells
  for (const b of s.bells) {
    const ang = b.rampAngleRad;
    const ux = Math.cos(ang), uy = Math.sin(ang);
    let maxRampZ = 0;
    for (let i = 0; i < subConc.positionsMm.length; i += 3) {
      const x = subConc.positionsMm[i] / s.mmPerM;
      const y = subConc.positionsMm[i + 1] / s.mmPerM;
      const z = subConc.positionsMm[i + 2] / s.mmPerM;
      const proj = (x - b.x) * ux + (y - b.y) * uy;
      const perp = Math.abs(-(x - b.x) * uy + (y - b.y) * ux);
      if (proj >= 1.10 && proj <= 1.70 && perp <= 0.40 && z > maxRampZ) maxRampZ = z;
    }
    ok(maxRampZ >= 4.00 && maxRampZ <= 4.35, `${b.kind}: nálitek betonu 1,1–1,7 m za zvonem má výšku ${maxRampZ.toFixed(2)} m (oček. 4,00–4,35 m)`);
  }
  // 3) Recessed roof deck basin at 3.48 m (below 3.60 m perimeter rim)
  let nDeck348 = 0;
  for (const v of roofMesh.verts) {
    if (near(v[2], 3.48, 0.015)) nDeck348++;
  }
  ok(nDeck348 >= 20, `stropnice má sníženou vanu pro zához v z = 3,48 m (vrcholů=${nDeck348})`);

  // 4) All 7 embrasures default to dark cast-steel (no concreteSteps: true) + separate printable at 1:48
  ok(s.embrasures.every(e => !e.concreteSteps), 'všechny střílny T-S 28 jsou výchozí ocelolitinové (ne betonové)');
  const spSep = computeTOKonkretniSpec({ toObject: 'ts-28', scaleDenom: 48, mode: 'interior', details: { separateEmbrasures: true } });
  const mSep = buildTOKonkretniModel(spSep);
  ok(mSep.parts.embrasures && mSep.parts.embrasures.count === 7, `samostatné střílny T-S 28: ${mSep.parts.embrasures?.count} (oček. 7)`);

  // 5) grassMound vs earthMound NOT swapped on TO
  for (const mode of ['interior', 'exterior']) {
    const mGrassOnly = buildTOKonkretniModel(computeTOKonkretniSpec({ toObject: 'ts-28', scaleDenom: 100, mode, details: { grassMound: true, earthMound: false } }));
    ok(Boolean(mGrassOnly.parts.grass) && !mGrassOnly.parts.mound, `T-S 28 ${mode}: grassMound=true -> parts.grass (a NE mound)`);
    const mMoundOnly = buildTOKonkretniModel(computeTOKonkretniSpec({ toObject: 'ts-28', scaleDenom: 100, mode, details: { grassMound: false, earthMound: true } }));
    ok(Boolean(mMoundOnly.parts.mound) && !mMoundOnly.parts.grass, `T-S 28 ${mode}: earthMound=true -> parts.mound (a NE grass)`);
    ok(mMoundOnly.parts.mound.qa.watertight && mMoundOnly.parts.mound.qa.boundaryEdges === 0 && mMoundOnly.parts.mound.qa.nonManifoldEdges === 0, `T-S 28 ${mode}: parts.mound je watertight`);
  }
}

let bad = 0;
for (const [lbl, det, lego, sd] of [
  ['plain', {}, false, 100], ['pins', { roofPins: true }, false, 100],
  ['grass+armor+peri', { grassMound: true, removableArmor: true, periscopes: true, roofPins: true }, false, 100],
  ['embr-sep', { separateEmbrasures: true, embrasureSteps: true }, false, 48],
  ['lego', { grassMound: true }, true, 48],
]) for (const mode of ['interior', 'exterior']) {
  const sp = computeTOKonkretniSpec({ toObject: 'ts-28', scaleDenom: sd, mode, details: det, lego, equipment: { tables: true, crates: true, crew: true } });
  for (const [k, p] of Object.entries(buildTOKonkretniModel(sp).parts)) {
    if (!p || !p.qa) continue;
    const w = p.qa.watertight && p.qa.boundaryEdges === 0 && p.qa.nonManifoldEdges === 0 && (!p.combinedQa || p.combinedQa.watertight);
    ok(w, `${lbl}/${mode}/${k}: bnd=${p.qa.boundaryEdges} nm=${p.qa.nonManifoldEdges}`);
    if (!w) bad++;
  }
}
console.log(`QA T-S 28 (STL): PASS=${pass} FAIL=${fail}`);
if (fail) process.exit(1);
