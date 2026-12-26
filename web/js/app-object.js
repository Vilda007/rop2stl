// app-object.js — Interactive object detail card:
//   - Live Three.js 3D preview (OrbitControls, roof lift/hide, camera presets, 3D dimension lines)
//   - Live Parametric STL Generator (scale presets + free 1:X scale, N/Z, exterior vs interior+roof, details & equipment)
//   - Live Synchronized CAD SVG Blueprints (Půdorys, Řez I-I', Řez II-II', SVG download)
//   - Provenance-tagged dimensions table + web links

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';

import { SCALE_PRESETS, DEFAULT_OPTIONS } from './geometry/lo37-a.js?v=LATEST';
import { getEngine } from './engines/registry.js?v=LATEST';
import { meshToBinarySTL, triggerDownload as rawTriggerDownload } from './mesh/stl-exporter.js?v=LATEST';
import { buildEquipmentPartsZip } from './mesh/equipment-export.js?v=LATEST';
import {
  isLegalizeScaleAllowed, LEGO_PALETTE, LEGO_PLATE_H,
  LEGO_STUD_DIAM_DEFAULT, LEGO_SOCK_DIAM_DEFAULT, normalizeLegoFit,
  buildLegoPartTemplateMm, buildLegoCalibrationPlateMm, formatPartLabel, sortTypeKeys, legalizeModel,
  buildBrickPrintPlate, buildBrickPrintPlates, buildBrickLayerMesh, buildLegalizeZip, buildPartsOnlyZip,
} from './mesh/legalize.js?v=LATEST';
import {
  sliceModelIntoLegoPieces, buildSlicedPrintPlate, buildSlicedPrintPlates,
  buildSlicedLayerMesh, buildSlicedZip, buildSlicedPartsOnlyZip,
} from './mesh/legalize-slice.js?v=LATEST';
import {
  isMoldScaleAllowed, hasMoldSubterraneanLowerFloor, MOLD_DEFAULTS, normalizeMoldOpts,
  generateCastingMold, evaluateMoldExplodeAt, exportMoldHalfSTL, exportMoldPartSTL, exportPinSTL, exportPinsPlateSTL, buildMoldZip,
} from './mesh/mold.js?v=LATEST';
import {
  loadManifold, computePrintablePartsMetrics, computeApproxMeshMetrics, estimateFilamentFromVolumeAndArea,
} from './mesh/csg-manifold.js?v=LATEST';
import { isSeparateEmbrasuresScaleAllowed } from './mesh/separate-embrasures.js?v=LATEST';

const STORAGE_KEY = 'rop2stl_custom_objects_v1';

let pendingSupportDl = null;
function triggerDownload(data, filename, mimeType = 'application/octet-stream') {
  const modal = document.getElementById('support-modal');
  if (modal && typeof modal.showModal === 'function') {
    pendingSupportDl = () => rawTriggerDownload(data, filename, mimeType);
    if (!modal.open) modal.showModal();
    return;
  }
  rawTriggerDownload(data, filename, mimeType);
}

(function wireSupportModal() {
  const modal = document.getElementById('support-modal');
  if (!modal) return;
  const finish = (choice) => {
    // Vilda 25.12.2026: volba v popupu podpory se loguje jako act=p (vlastní počítadlo),
    // NE jako act=d — dřívější varianty znečišťovaly statistiku „Stažení STL — konfigurace“.
    try {
      fetch(`api/stats.php?act=p&c=${choice}`, { keepalive: true }).catch(() => {});
    } catch (_) {}
    if (modal.open) modal.close();
    if (pendingSupportDl) {
      const fn = pendingSupportDl;
      pendingSupportDl = null;
      fn();
    }
  };
  const yesBtn = document.getElementById('support-yes');
  const noBtn = document.getElementById('support-no');
  if (yesBtn) yesBtn.addEventListener('click', () => finish('yes'));
  if (noBtn) noBtn.addEventListener('click', () => finish('no'));
})();

// ==== Statistiky: počítadlo zobrazení karty + stažení STL/SVG (api/stats.php, file-backed, anonymní) ====
const STATS_API = 'api/stats.php';

function resolveStatModelCode(spec) {
  const o = spec.opts || {};
  if (spec.engine === 'lo37-a') {
    const base = (spec.variant && spec.variant.id) || `A-${o.angleDeg || 180}`;
    const sl = spec.variant && spec.variant.slope;
    const slTag = (sl && sl.isLomeny) ? `-${sl.shortCode}${sl.steppedBase ? '-stup' : ''}` : '';
    return `${base}${slTag}`;
  }
  if (spec.engine === 'lo37-atyp') {
    if (spec.atypType === 'A-dvoupatrovy') return 'LI27-A140Z';
    if (spec.atypType === 'A-160X') return '5-1242-A160X';
    return String(spec.atypType || 'LO37-Atyp');
  }
  if (spec.engine === 'to-srub') return 'TO-Srub';
  if (spec.engine === 'to-konkretni' && spec.code) return String(spec.code).replace(/\s+/g, '-');
  if (spec.engine === 'to-tvrz') return `TO-${(spec.variant && spec.variant.id) || spec.tvrzObject || 'Tvrz'}`;
  if (spec.engine === 'lo36') return `LO36-${spec.vz36Type || 'A'}-${spec.grade || 'I'}`;
  if (spec.variant && spec.variant.id) return String(spec.variant.id).replace(/\s+/g, '-');
  return String(spec.id || 'a-180').toUpperCase();
}

function statParams(spec, piece) {
  const o = spec.opts || {};
  const d = o.details || {};
  const modelCode = resolveStatModelCode(spec).replace(/[^A-Za-z0-9._-]/g, '');
  const parts = [
    modelCode,
    o.provedeni || 'X',
    o.podlazi || 'vse',
    o.layout || '',
    o.odolnost && o.odolnost !== o.provedeni ? o.odolnost : '',
    o.zvony || '',
    '1:' + (spec.scaleDenom || '?'),
    o.mode || 'interior',
    o.lego ? 'LECO' : '',
    d.removableArmor ? 'pancir' : '',
    (d.separateEmbrasures && isSeparateEmbrasuresScaleAllowed(spec.scaleDenom)) ? 'strilny' : '',
    (d.doorsGrille && spec.doorsRecommended && o.mode === 'interior') ? 'panty' : '',
  ].filter(Boolean);
  return {
    obj: String(spec.id || 'a-180'),
    piece,
    cfg: parts.join('|'),
  };
}

function trackDl(spec, piece) {
  try {
    const p = new URLSearchParams({ act: 'd', ...statParams(spec, piece) });
    fetch(`${STATS_API}?${p.toString()}`, { method: 'POST', cache: 'no-store', keepalive: true }).catch(() => {});
  } catch { /* ignore */ }
}

async function initViewCounter(id) {
  const el = document.getElementById('obj-views');
  if (!el) return;
  try {
    const r = await fetch(`${STATS_API}?act=v&obj=${encodeURIComponent(id)}`, { method: 'POST', cache: 'no-store' });
    if (!r.ok) throw 0;
    const j = await r.json();
    if (typeof j.n === 'number') el.textContent = `👁 ${Number(j.n).toLocaleString('cs-CZ')}`;
  } catch { /* silent */ }
}

function esc(s) {
  return String(s || '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function fmtM(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n.toFixed(2).replace('.', ',') : '—';
}

// Staré ID karet → kanonická nomenklatura (to-<označení> / lo-vz-37-<typ>); generuje tools/migrate-card-ids.py
async function resolveCardAlias(id) {
  try {
    const res = await fetch('data/id-aliases.json?v=LATEST', { cache: 'no-cache' });
    if (res.ok) {
      const j = await res.json();
      if (j && j.aliases && j.aliases[id]) return j.aliases[id];
    }
  } catch { /* ignore */ }
  return id;
}

async function loadObjectData(id) {
  try {
    const res = await fetch(`data/objects/${encodeURIComponent(id)}.json`, { cache: 'no-cache' });
    if (res.ok) return await res.json();
    const canonId = await resolveCardAlias(id);
    if (canonId !== id) {
      const res2 = await fetch(`data/objects/${encodeURIComponent(canonId)}.json`, { cache: 'no-cache' });
      if (res2.ok) return await res2.json();
    }
  } catch { /* fallback to custom */ }
  try {
    const custom = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    const found = custom.find(o => o.id === id);
    if (found) return found;
  } catch { /* ignore */ }
  return null;
}

export async function initObjectPage({ fullscreenViewer = false } = {}) {
  const qp = new URLSearchParams(location.search);
  const rawId = qp.get('id') || 'lo-vz-37-a';
  const id = (rawId === 'lo37-a' || rawId === 'a-variants' || rawId === 'a-180') ? 'lo-vz-37-a' : rawId;

  // ==== ROP DIAG — dočasná diagnostika mobilního 3D (?) (?diag=1) ====
  if (qp.get('diag') === '1') {
    const entries = [];
    const flush = () => { const el = document.getElementById('rop-diag'); if (el) el.textContent = entries.join('\n'); };
    const push = (t) => { entries.push(String(t).slice(0, 300)); flush(); };
    window.__ropDiag = push;
    const install = () => {
      const ov = document.createElement('div');
      ov.style.cssText = 'position:fixed;bottom:0;left:0;right:0;z-index:99999;background:rgba(0,26,51,.92);color:#cfe;color:rgb(204,255,238);margin:0;padding:10px;font-family:monospace;font-size:11px;white-space:pre-wrap;max-height:42vh;overflow:auto;border-top:2px solid #39506e';
      ov.innerHTML = '<b style="color:#ffd66e">ROP DIAG</b> <button id="rop-diag-copy" style="margin-left:8px;padding:2px 10px">Kopírovat</button><pre id="rop-diag" style="margin:6px 0 0"></pre>';
      document.body.appendChild(ov);
      ov.querySelector('#rop-diag-copy').onclick = () => { try { navigator.clipboard?.writeText(entries.join('\n')); } catch (e) {} };
      flush();
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install); else install();
    window.addEventListener('error', (e) => push('ERR ' + (e.message || '') + ' @' + String(e.filename || '').split('/').pop() + ':' + e.lineno));
    window.addEventListener('unhandledrejection', (e) => push('REJ ' + ((e.reason && (e.reason.message || e.reason)) || e.reason)));
    push('UA ' + navigator.userAgent);
    push('DPR ' + (window.devicePixelRatio || 1) + ' VP ' + innerWidth + 'x' + innerHeight + ' ' + (screen.width + 'x' + screen.height));
    const glprobe = (() => { try { const t = document.createElement('canvas'); return JSON.stringify({ g2: !!t.getContext('webgl2'), g1: !!t.getContext('webgl') }); } catch (e) { return 'ERR ' + e.message; } })();
    push('GLPROBE ' + glprobe);
    setTimeout(() => {
      const box = document.getElementById('scene-3d');
      const c = box?.querySelector('canvas');
      push('SCENE ' + (box ? box.clientWidth + 'x' + box.clientHeight : 'CHYBÍ'));
      push('CANVAS ' + (c ? c.width + 'x' + c.height : 'NEEXISTUJE'));
      flush();
    }, 7000);
  }

  const objData = await loadObjectData(id);
  if (!objData) {
    const main = document.querySelector('main');
    if (main) main.innerHTML = `<div class="wrap" style="padding:60px 20px"><h1>Objekt „${esc(id)}“ nenalezen</h1><p style="margin-top:12px"><a href="index.php">← Zpět do katalogu</a></p></div>`;
    return;
  }

  // počítadlo zobrazení karty (asynchronní, neblokuje render)
  initViewCounter(id);

  // All LO vz. 37 typ A variants (A-120..A-220) now render full angled 3D geometry + synchronized CAD SVG from SSOT lo37-a.js.

  let baseObjData = objData;
  const engine = getEngine(objData.engine);

  // (Vilda 18.12. 17:02) Neblokující přednačtení CSG WASM modulu na pozadí:
  // první 3D render proběhne okamžitě; po načtení WASM se bez přerušení doplní
  // přesný CSG objem / hmotnost PLA a pro objekty s CSG sokety (lo37-c plech) se
  // přepočte model se slepými sokety čepů.
  let socketCsg = null;
  let volumeMetricsTimer = null;
  let volumeMetricsReqId = 0;

  function collectPrintablePartsForMetrics(spec, parts) {
    const entries = [];
    if (!spec || !parts) return entries;
    const isExt = spec.opts && spec.opts.mode === 'exterior';
    if (spec.engine === 'cs-posadka-1938') {
      return parts.exterior?.mesh
        ? [{
            key: 'exterior',
            label: (spec.opts.details && spec.opts.details.crewAccessory) ? 'Postavička + příslušenství' : 'Samotná postavička',
            mesh: parts.exterior.mesh,
          }]
        : [];
    }
    const hasUpper = !isExt && Boolean(parts.horniPatro);
    if (isExt) {
      if (parts.exterior?.mesh) entries.push({ key: 'exterior', label: 'Exteriér', mesh: parts.exterior.mesh });
      if (parts.poklop?.mesh)      entries.push({ key: 'poklop',     label: 'Poklop PAO', mesh: parts.poklop.mesh });
      if (parts.pancir?.mesh)      entries.push({ key: 'pancir',     label: 'Pancíře', mesh: parts.pancir.mesh });
      if (parts.embrasures?.mesh)  entries.push({ key: 'embrasures', label: 'Střílny', mesh: parts.embrasures.mesh });
      if (parts.grass?.mesh)       entries.push({ key: 'grass',      label: 'Zához', mesh: parts.grass.mesh });
      if (parts.mound?.mesh)       entries.push({ key: 'mound',      label: 'Násep', mesh: parts.mound.mesh });
      return entries;
    }
    if (hasUpper) {
      const korpMesh = (parts.equipmentLower && mergeEquipmentInKorpus && parts.korpus?.combinedMesh)
        ? parts.korpus.combinedMesh : parts.korpus?.mesh;
      const horniMesh = (parts.equipment && mergeEquipmentInKorpus && parts.horniPatro?.combinedMesh)
        ? parts.horniPatro.combinedMesh : parts.horniPatro?.mesh;
      if (korpMesh) entries.push({ key: 'korpus', label: '1. Dolní patro', mesh: korpMesh });
      if (horniMesh) entries.push({ key: 'horniPatro', label: '2. Horní patro', mesh: horniMesh });
      if (parts.strecha?.mesh) entries.push({ key: 'strecha', label: '3. Stropnice', mesh: parts.strecha.mesh });
      if (parts.equipmentLower?.mesh && !mergeEquipmentInKorpus) {
        entries.push({ key: 'equipmentLower', label: 'Vybavení 1. p.', mesh: parts.equipmentLower.mesh });
      }
      if (parts.equipment?.mesh && !mergeEquipmentInKorpus) {
        entries.push({ key: 'equipment', label: 'Výzbroj 2. p.', mesh: parts.equipment.mesh });
      }
    } else {
      const korpMesh = (parts.equipment && mergeEquipmentInKorpus && parts.korpus?.combinedMesh)
        ? parts.korpus.combinedMesh : parts.korpus?.mesh;
      if (korpMesh) entries.push({ key: 'korpus', label: 'Korpus', mesh: korpMesh });
      if (parts.strecha?.mesh) entries.push({ key: 'strecha', label: 'Střecha', mesh: parts.strecha.mesh });
      if (parts.equipment?.mesh && !mergeEquipmentInKorpus) {
        entries.push({ key: 'equipment', label: 'Vybavení', mesh: parts.equipment.mesh });
      }
    }
    if (parts.pancir?.mesh)      entries.push({ key: 'pancir',      label: 'Pancíře', mesh: parts.pancir.mesh });
    if (parts.embrasures?.mesh)  entries.push({ key: 'embrasures',  label: 'Střílny', mesh: parts.embrasures.mesh });
    if (parts.doorsGrille?.mesh) entries.push({ key: 'doorsGrille', label: 'Mříž + dveře', mesh: parts.doorsGrille.mesh });
    if (parts.poklop?.mesh)      entries.push({ key: 'poklop',      label: 'Poklop PAO', mesh: parts.poklop.mesh });
    if (parts.grass?.mesh)       entries.push({ key: 'grass',       label: 'Zához', mesh: parts.grass.mesh });
    if (parts.mound?.mesh)       entries.push({ key: 'mound',       label: 'Násep', mesh: parts.mound.mesh });
    return entries;
  }

  function formatVolumePill(metrics) {
    const fmtCz = (v, dec) => v.toFixed(dec).replace('.', ',');
    const volDec = metrics.volumeCm3 >= 100 ? 0 : 1;
    const gDec = metrics.plaGrams >= 10 ? 0 : 1;
    const approxPrefix = metrics.exact ? '' : '~';
    const volTxt = `${approxPrefix}${fmtCz(metrics.volumeCm3, volDec)} cm³`;
    const plaTxt = `~${fmtCz(metrics.plaGrams, gDec)} g`;
    const partLines = metrics.parts.map(p =>
      `${p.label}: ${fmtCz(p.volumeCm3, p.volumeCm3 >= 100 ? 0 : 1)} cm³ (~${fmtCz(p.plaGrams, p.plaGrams >= 10 ? 0 : 1)} g PLA)`
    );
    const titleLines = [
      metrics.exact
        ? `Přesný 3D CSG objem (bez dvojitého započtení překryvů): ${fmtCz(metrics.volumeCm3, 1)} cm³ (= ml pro SLA resin)`
        : `Orientační objem (WASM se načítá / nedostupné): ~${fmtCz(metrics.volumeCm3, 1)} cm³`,
      `Povrch: ${fmtCz(metrics.surfaceAreaCm2, 1)} cm²`,
      `Odhad FDM PLA (${metrics.infillPct} % výplň, ~1,2 mm stěny): ~${fmtCz(metrics.plaGrams, 1)} g (~${fmtCz(metrics.filamentMeters, 1)} m filamentu 1,75 mm; 100 % plný tisk: ${fmtCz(metrics.solidPlaGrams, 1)} g)`,
    ];
    if (partLines.length > 1) titleLines.push(`Díly: ${partLines.join(' · ')}`);
    return {
      html: `Objem: <strong>${volTxt}</strong> · PLA <strong>${plaTxt}</strong>`,
      title: titleLines.join('\n'),
    };
  }

  function scheduleVolumeMetricsUpdate(spec, parts) {
    if (volumeMetricsTimer) {
      clearTimeout(volumeMetricsTimer);
      volumeMetricsTimer = null;
    }
    const reqId = ++volumeMetricsReqId;
    if (!socketCsg || !spec || !parts) return;
    volumeMetricsTimer = setTimeout(() => {
      volumeMetricsTimer = null;
      if (reqId !== volumeMetricsReqId || !socketCsg) return;
      const pill = document.getElementById('qa-volume-pill');
      if (!pill) return;
      const entries = collectPrintablePartsForMetrics(spec, parts);
      const exactMetrics = computePrintablePartsMetrics(socketCsg, entries, spec.mmPerM);
      if (reqId !== volumeMetricsReqId) return;
      const fmt = formatVolumePill(exactMetrics);
      pill.innerHTML = fmt.html;
      pill.title = fmt.title;
    }, 80);
  }

  loadManifold().then((wasm) => {
    socketCsg = wasm;
    if (!currentBuild) return;
    const sp = currentBuild.spec;
    const needsCsgRebuild = (
      engine && engine.id === 'lo37-c' &&
      sp && sp.isCorrugated && sp.opts && sp.opts.mode === 'interior' &&
      sp.opts.details && sp.opts.details.roofPins
    ) || (
      engine && engine.id === 'to-konkretni' &&
      sp && sp.opts && sp.opts.mode === 'interior' &&
      sp.opts.details && sp.opts.details.earthMound
    );
    if (needsCsgRebuild) {
      rebuildAll();
    } else {
      scheduleVolumeMetricsUpdate(sp, currentBuild.parts);
      if (legalizeActive && legalizeMode === 'slice' && legalizeKit && !legalizeKit.usedWasm) {
        rebuildLegalizeSceneAndUI();
      }
    }
  }).catch((e) => {
    console.warn('manifold CSG modul nedostupný — sokety čepů střechy se negenerují, objem je orientační.', e);
  });

  // Helper: fill static header / metadata + dynamic adaptation for active variant/resistance/slope/roof!
  function applyObjectMetadata(data, spec = null) {
    if (fullscreenViewer || !data) return;
    let title = data.title || '';
    let subtitle = data.subtitle || '';
    let desc = data.desc || '';
    let tags = Array.isArray(data.tags) ? data.tags.slice() : [];
    let specs = Array.isArray(data.specs) ? data.specs.slice() : [];

    const toAlert = document.getElementById('to-wip-alert');
    if (toAlert) toAlert.style.display = (data.category === 'to') ? '' : 'none';

    if (spec && data.preserveMetadata) {
      const m = spec.dimsM;
      const scaleRow = {
        k: `Model (1:${spec.scaleDenom})`,
        v: `${spec.dimsMm.wEars} × ${spec.dimsMm.dTotal} × ${spec.dimsMm.hTotal} mm (reál ${fmtM(m.wEars)} × ${fmtM(m.dTotal)} × ${fmtM(m.hTotal)} m)`,
      };
      const idx = specs.findIndex(s => String(s.k).startsWith('Model (1:'));
      if (idx >= 0) specs[idx] = scaleRow; else specs.push(scaleRow);
    } else if (spec) {
      const m = spec.dimsM;
      if (engine && engine.id === 'lo37-a') {
        const ang = (spec.variant && spec.variant.angleDeg) || 180;
        const provLabel = spec.isZ ? 'zesílený Z' : 'normální N';
        const sl = spec.variant && spec.variant.slope;
        const isLom = Boolean(sl && sl.isLomeny);
        const code = `A-${ang}${spec.isZ ? 'Z' : 'N'}${isLom ? ` ${sl.shortCode}` : ''}`;
        title = `LO vz. 37 — typ ${code}`;
        const beta = (spec.variant && spec.variant.betaDeg) || 0;
        const tiltTxt = beta > 0 ? `+${beta}° vpřed` : (beta < 0 ? `${beta}° vzad` : 'v přímce 180°');
        subtitle = `Oboustranný řopík · osy střílen ${ang}° (${tiltTxt}) · ${provLabel}` +
          (isLom ? ` · ${sl.label} (−1,00 m · ${sl.baseLabel})` : ' · rovný');

        const wallNote = spec.isZ
          ? 'Zesílené provedení (Z): čelní stěna 120 cm, boční a týlní stěny 80 cm, stropnice 100 cm (zaoblení r = 60 cm).'
          : 'Normální provedení (N): čelní stěna 80 cm, boční stěny 60 cm, týlní stěna 50 cm, stropnice 60 cm (zaoblení r = 40 cm).';
        let slopeNote = '';
        if (isLom) {
          const dirTxt = sl.isLP
            ? 'Lomený pravý (lp) do svahu: pravá střelecká místnost je snížena o −1,00 m (4 schody 25/25 cm, granátový skluz vpravo), zatímco levá místnost a vchod leží na horní úrovni ±0,00; pancéřové dveře R239 se otevírají doleva a středový pilíř s R241A a ventilátorem R244 zůstává v původní nezrcadlené orientaci (KST A200N_lp).'
            : 'Lomený levý (ll) do svahu: levá střelecká místnost je snížena o −1,00 m (4 schody 25/25 cm, granátový skluz vlevo), zatímco pravá místnost a vchod leží na horní úrovni ±0,00; dveře R239 se otevírají doprava (KST A160Z_ll).';
          const baseTxt = sl.steppedBase
            ? 'Stupňovitý základ kopíruje skutečný sklon svahu (při zapnutí náspu je pod zvýšenou částí vymodelován svahový terén).'
            : 'Jednotný rovný základ (Z = 0) umožňuje přímý 3D tisk na podložce bez podpor.';
          slopeNote = ` ${dirTxt} ${baseTxt}`;
        }
        desc = `${data.desc || ''} ${wallNote}${slopeNote}`.trim();

        tags = [
          'LO vz. 37',
          `Typ ${code}`,
          `Osy střílen ${ang}°`,
          spec.isZ ? 'Zesílené (Z)' : 'Normální (N)',
          ...(isLom ? [sl.label, sl.baseLabel] : ['Rovný']),
        ];
        const hStr = isLom ? `${fmtM(m.hTotal)} / ${fmtM(sl.hTotalMaxM)} m` : `${fmtM(m.hTotal)} m`;
        specs = [
          { k: 'Aktivní varianta', v: `${code} (${isLom ? sl.label : 'rovný'})` },
          { k: 'Rozměry (š × h × v)', v: `${fmtM(m.wEars)} × ${fmtM(m.dTotal)} × ${hStr}` },
          { k: 'Stěny / strop', v: `čelo ${Math.round(m.tFront * 100)} · boky ${Math.round(m.tSide * 100)} · týl ${Math.round(m.tRear * 100)} · strop ${Math.round(m.hRoof * 100)} cm` },
          { k: 'Výzbroj & osádka', v: '2× TK vz. 37 (lafeta) · R241A · 7 mužů' },
        ];
      } else if (engine && engine.id === 'lo37-c') {
        title = spec.name;
        const sideTxt = spec.subVariant === 'C1'
          ? 'otevřená vstupní šachta vlevo pod zkosením 60 cm'
          : 'otevřená vstupní šachta vpravo, čelní zkosení 50 cm';
        const roofTxt = spec.isCorrugated
          ? 'Původní projekt ŘOP se střechou z obloukového vlnitého plechu zasypaného zeminou (bez periskopu a ventilace).'
          : 'Realizace z roku 1938 s tenkou železobetonovou stropní deskou o tloušťce 22 cm (místo vlnitého plechu; volitelný periskop R246).';
        subtitle = `Jednostřílnový čelní objekt · LK vz. 26 (60°) · ${spec.isCorrugated ? 'obloukový vlnitý plech' : 'betonová deska 22 cm'} · ${sideTxt}`;
        desc = `Nejmenší objekt LO vz. 37 pro čelní palbu lehkým kulometem LK vz. 26 (posádka 2 muži). Varianta ${spec.subVariant}: ${sideTxt}, bez pancéřových dveří — vstup vede otevřenou šachtou přes zvýšený práh ze zákopu a 4 sestupné betonové schody přímo do střelecké místnosti. ${roofTxt}`;
        tags = ['LO vz. 37', `Typ ${spec.subVariant}`, '1× LK vz. 26 (60°)', spec.isCorrugated ? 'Obloukový vlnitý plech' : 'Betonová deska 22 cm'];
        specs = [
          { k: 'Rozměry těla', v: `${fmtM(m.wBody)} × ${fmtM(m.dBody)} m (se šachtou ${fmtM(m.dTotal)} m)` },
          { k: 'Interiér', v: `${fmtM(m.wInt)} × ${fmtM(m.dInt)} × ${fmtM(m.hInt)} m` },
          { k: 'Stěny / střecha', v: `čelo 50 · zkosení ${Math.round(m.tBevel * 100)} · boky 40 cm · ${spec.isCorrugated ? 'vlnitý plech' : 'beton 22 cm'}` },
          { k: 'Vstup & posádka', v: 'otevřená šachta (4 schody, bez dveří) · 2 muži' },
        ];
      } else if (engine && engine.id === 'lo37-atyp') {
        title = spec.name;
        const provLabel = spec.opts && spec.opts.provedeni === 'Z' ? 'Zesílené (Z)' : 'Normální (N)';
        if (spec.atypType === 'A-sikmy') {
          subtitle = `Šikmý řopík do svahu · plynulý sklon stropu a dna 10 % (Δ +${fmtM(spec.slopeRiseM)} m) · výnos ŘOP čj. 30.984/1937 · ${provLabel}`;
          desc = `Atypický objekt A-180 navržený dle směrnice ŘOP čj. 30.984/1937 z 16. 9. 1937 pro mírnější svahy do sklonu 10 %. Podlaha i stropnice plynule stoupají pod úhlem 10 % při prodloužené spodní základové stěně na dolní straně svahu (model zachovává rovnou tiskovou základnu Z = 0).`;
          tags = ['LO vz. 37', 'A-180 šikmý (10 %)', provLabel, 'Výnos 30.984/1937'];
        } else if (spec.atypType === 'C-180') {
          subtitle = 'Půlkruhový D-objekt (5/1201 Oslnovice · Vranov / ZVV Brno) · nepřerušovaná 180° štěrbinová střílna · TK vz. 7/24';
          desc = 'Unikátní půlkruhový objekt budovaný ve stavebním úseku 5 (Vranov nad Dyjí / ZVV Brno, zaměření 5/1201 Oslnovice — V. Pažourek 2007). Čelní půlkruhový plášť (R = 1,75 m, stěny 40 cm) nese jedinou souvislou 180° horizontální štěrbinovou střílnu (310 mm uvnitř, spádované nadpraží s okapní hranou a schůdkový parapetní ozub 40 mm). Uvnitř je vyložená půlkruhová betonová střelecká rampa (hloubka 800 mm) obložená segmentovými dřevěnými prkny pro těžký kulomet TK vz. 7/24 na polní trojnožce (střední výška palby 450 mm). Vstup je přímým týlovým otvorem 70 × 142 cm bez zalomené krycí zídky a bez periskopů.';
          tags = ['LO vz. 37', 'Atyp C-180 (Vranov)', '180° štěrbinová střílna', 'TK vz. 7/24'];
        } else if (spec.atypType === 'A-dvoupatrovy') {
          subtitle = `Konkrétní dvoupatrový inundační atyp LI/27/A-140Z (most přes Moravu · Devínská Nová Ves) · 4× střílna K · 3 díly (dolní + horní patro + stropnice) · ${provLabel}`;
          desc = `Jedinečný dvoupatrový objekt LO vz. 37 bez uší z inundačního území pod železničním mostem přes Moravu (zaměření T. Svoboda 1992). Vstup je výhradně v horním patře přes vysunutou inundační šachtu (130×135 cm): za mříží R238 (panty vlevo) leží vstupní chodbička s vchodovou střílnou R241A a nasáváním ventilátoru R244 naproti vchodu a pancéřovými dveřmi R239 vpravo (panty vpravo). Do dolního bojového patra (2× střílna K, bez vchodu) vede podlahový průlez 65×80 cm s ocelovým žebříkem v levé střelecké místnosti. Model se vertikálně dělí na 3 samostatné tiskové díly (1. dolní patro, 2. horní patro vč. mezipatrové desky, 3. stropnice).`;
          tags = ['LO vz. 37', 'LI/27/A-140Z (2 patra)', provLabel, '4× střílna K · 3 díly'];
        } else if (spec.atypType === 'H-40-A120' || spec.atypType === 'H-40-A120-PAO') {
          const isPao = spec.atypType === 'H-40-A120-PAO';
          subtitle = isPao
            ? 'A-120N (120°) · štola 80/180 cm · svislá výstupní šachta PAO zakrytá otočným ocelovým poklopem na 2 pantech'
            : (data.subtitle || 'A-120N (120°) · tříúseková štola 80/180 cm vpravo podél týlu a boku končí prostým otvorem vedle pravé střílny');
          desc = isPao
            ? 'Poválečná úprava (PAO) atypického objektu H-40/16/A-120 nad cestou ze Sušice do Kašperských Hor: štola 80/180 cm je zakončena svislou šachtou 80 × 80 cm u pravé střílny se zapuštěným betonovým osazením a samostatným vodorovným ocelovým poklopem otevíratelným na 2 pantech podél jedné stěny (plus žebřík, dveře a větrací trubka).'
            : (data.desc || 'Atypický dvoustřílnový řopík H-40/16/A-120 nad cestou ze Sušice do Kašperských Hor u Annína s tříúsekovou přístupovou štolou 80/180 cm vedenou od týlového vchodu doprava podél týlu a pravého boku, která v celém průřezu 80 × 180 cm ústí prostým otvorem vedle pravé střílny.');
          tags = isPao
            ? ['LO vz. 37', 'H-40/16/A-120 PAO', 'Šachta + poklop na pantech', 'Sušice–Kašperské Hory']
            : (Array.isArray(data.tags) && data.tags.length ? data.tags.slice() : ['LO vz. 37', 'H-40/16/A-120', 'Štola 80/180', 'Sušice–Kašperské Hory']);
        } else if (spec.atypType === 'A-160X') {
          subtitle = 'Konkrétní dvoupatrový atyp 5/1242/A-160 X (Vranov nad Dyjí) · zeslabená odolnost · vstup pod levou střílnou · sání ventilátoru na stropnici';
          desc = 'Unikátní dvoupatrový objekt LO vz. 37 typ A-160 v zeslabeném provedení (X / Y) ze stavebního úseku 5 (Vranov nad Dyjí, pod státním zámkem v prudkém svahu, zaměření Ludvík & Špinar 1991). Nemá týlový vchod ani vchodovou střílnu — vstup vede zleva přímo pod levou hlavní střílnou do dolního patra (1,90 m) s komorou "K" a středovou schodišťovou šachtou (127×60 cm) s žebříkem do horního bojového patra (2,00 m, 2× střílna 160° pro lafetu 38, 2× R246, 2× jímka). Nasávání ventilátoru je vyvedeno atypicky přímo na stropnici.';
          tags = ['LO vz. 37', '5/1242/A-160 X', 'Vranov nad Dyjí', '2 patra · 3 díly'];
        } else if (spec.atypType === 'G-kpuv') {
          subtitle = 'Jediný realizovaný objekt typu G (ŽSV IV/9/GZ, Malé Hoštice) · čelní 50° střílna pro 3,7cm KPÚV vz. 36';
          desc = 'Unikátní lehký objekt typu G z opavského úseku ŽSV IV (9/GZ, Malé Hoštice), jediný vybetonovaný exemplář tohoto vzoru. Široká čelní 50° schodková střílna pro protitankový kanón vz. 36 ráže 3,7 cm v kasematě je doplněna periskopem a šikmým týlovým vchodem s prostornou vstupní šíjí.';
          tags = ['LO vz. 37', 'Typ G (ŽSV IV/9/GZ)', 'Malé Hoštice', '3,7cm KPÚV'];
        } else if (spec.atypType === 'H-bs2') {
          subtitle = 'Unikátní úkryt LO typu H pro polní KPÚV (ŽS 21/B-S-II/H, Petržalka) · garáž + Um3 + Md3 · VÚA 1:25';
          desc = 'Zvláštní zesílený objekt typu H z bratislavského předmostí Petržalka (B-S-II/H, archivní výkresy VÚA Praha fond ŘOP 1:25). Jedná se o pasivní železobetonový úkryt pro 3,7cm polní protitankový kanón KPÚV se světlou výškou 130 cm — bez bojových střílen, s 150cm garážovým portálem pro dělo, chodbou a komorami Um3 pro 4člennou obsluhu a Md3 pro munici.';
          tags = ['LO vz. 37', 'Typ H (B-S-II/H)', 'Petržalka', 'Úkryt KPÚV'];
        } else if (spec.atypType === 'Z1-24a') {
          subtitle = 'Atypický objekt A-1/24a/Z1 (Sazená – Váha) · zalomený týlový blok · 2× hlavní střílna';
          desc = 'Jedinečný atypický objekt úseku A-1 Sazená (24a/Z1 u Váhy) se zalomeným půdorysem bojové a vstupní části, zesíleným čelem a dvojicí střílen hlavních zbraní doplněných vchodovou střílnou a samostatným periskopem.';
          tags = ['LO vz. 37', 'A-1/24a/Z1', 'Sazená – Váha', 'Atyp'];
        } else if (spec.atypType === 'Z2-25a') {
          subtitle = 'Atypický objekt A-1/25a/Z2 (Sazená – Mlýn) · asymetrický půdorys · vstup s lomenou chodbou';
          desc = 'Jedinečný atypický objekt úseku A-1 Sazená (25a/Z2 u Mlýna) s asymetrickým uspořádáním předprsní a zalomenou vstupní chodbou navazující na prostor u mlýnského náhonu.';
          tags = ['LO vz. 37', 'A-1/25a/Z2', 'Sazená – Mlýn', 'Atyp'];
        } else {
          subtitle = 'Atypická velitelská pozorovatelna LO · 3 široké pozorovací průzory (180°) · 2× periskop R246';
          desc = 'Pětiboký lehký objekt určený pro velitele úseku nebo dělostřeleckého pozorovatele v linii LO vz. 37. Místo kulometných střílen nese 3 široké stupňovité pozorovací průzory pokrývající 180° horizontu, dva stropní periskopy R246 a vnitřní mapový a pozorovací stolek.';
          tags = ['LO vz. 37', 'Pozorovatelna LO', '3 průzory (180°)', '2× R246'];
        }
        specs = [
          { k: 'Aktivní atyp', v: spec.variant ? spec.variant.id : spec.atypType },
          { k: 'Rozměry (š × h × v)', v: `${fmtM(m.wEars)} × ${fmtM(m.dTotal)} × ${fmtM(m.hTotal)} m` },
          { k: 'Stěny / strop', v: `čelo ${Math.round(m.tFront * 100)} · boky ${Math.round(m.tSide * 100)} · týl ${Math.round(m.tRear * 100)} · strop ${Math.round(m.hRoof * 100)} cm` },
          { k: 'Měřítko modelu', v: `1:${spec.scaleDenom} (${spec.dimsMm.wEars} × ${spec.dimsMm.dTotal} × ${spec.dimsMm.hTotal} mm)` },
        ];
      } else if (engine && engine.id === 'to-srub') {
        title = spec.name;
        const gi = spec.gradeInfo;
        subtitle = `Těžké opevnění ČSR · ${spec.layoutLabel} · odolnost ${gi.label} (proti ${gi.against}) · ${spec.bellLabel}`;
        desc = `Dvoupatrový samostatný železobetonový pěchotní srub (${spec.layoutLabel}) v ${gi.label} odolnosti ŘOP: bojové patro (čelo ${fmtM(m.tFront)} m, stropnice ${fmtM(m.hRoof)} m, pancíře ${gi.armorMm}, cca ${gi.concreteM3} m³ betonu) se střeleckými místnostmi pro 4cm protitankový kanón vz. 36 (L1) a dvojčate těžkých kulometů TK vz. 37, kryté bočními uchy, železobetonovým krakorcem (+${fmtM(m.overhangW)} m) a diamantovým příkopem (${fmtM(m.ditchW)} m); pod terénem dolní patro — ubikace, strojovna, filtrovna a studna — přístup do vchodu a šachtu ke zvonům. Stropnici doplňuje sestava ${spec.bellLabel}.`;
        tags = ['TO', `Odolnost ${spec.odolnost}`, spec.layoutLabel, spec.bellLabel, 'L1 + TK vz. 37'];
        specs = [
          { k: 'Odolnost ŘOP', v: `${gi.label} (proti ${gi.against} · pancíř ${gi.armorMm})` },
          { k: 'Rozměry (nad terénem)', v: `${fmtM(m.wEars)} × ${fmtM(m.dTotal)} × ${fmtM(m.hTotal)} m (+ zvony 1,02 m)` },
          { k: 'Dvě podlaží', v: `bojové ${fmtM(m.hInt)} m · dolní ${fmtM(m.hLower)} m pod terénem (strop ${fmtM(m.tSlabLow)} m, základová deska 0,50 m)` },
          { k: 'Stěny / stropnice', v: `čelo ${fmtM(m.tFront)} · boky ${fmtM(m.tSide)} · týl ${fmtM(m.tRear)} · strop ${fmtM(m.hRoof)} m` },
          { k: 'Pancéřové prvky', v: `${spec.bellLabel} · krakorec +${fmtM(m.overhangW)} m · příkop ${fmtM(m.ditchW)} m` },
        ];
      } else if (engine && engine.id === 'to-tvrz') {
        title = spec.name;
        if (spec.tvrzObject === 'vez-ro') {
          subtitle = `Tvrzový objekt pro otočnou výsuvnou dělostřeleckou věž RO · odolnost IV (3,50 m) · ${spec.isRaised ? 'vysunutá (palebná)' : 'zasunutá (krytá)'}`;
          desc = `Nejtěžší a nejdražší bojový objekt československých dělostřeleckých tvrzí (odolnost IV proti 420 mm, obvodové stěny a strop 3,50 m). V ocelovém předpancíři Ø 6,4 m je uložena otočná a výsuvná pancéřová věž RO s dvojčetem 10cm houfnic vz. 38 pro 360° kruhovou palbu (${spec.isRaised ? 'aktuálně ve vysunuté palebné poloze' : 'aktuálně v zasunuté kryté poloze'}), doplněná pozorovacím zvonem AJ/N.`;
          tags = ['TO Tvrz', 'Věž RO', 'Odolnost IV (3,50 m)', spec.isRaised ? 'Vysunutá' : 'Zasunutá'];
        } else if (spec.tvrzObject === 'del-srub') {
          subtitle = 'Tvrzový dělostřelecký srub · 3× 10cm houfnice vz. 38 · odolnost IV (3,50 m) · 2× zvon AJ/N';
          desc = 'Monumentální tvrzový dělostřelecký srub (odolnost IV, cca 5 500 m³ betonu) určený k boční přehradné palbě třemi 10cm pevnostními houfnicemi vz. 38 do sousedních intervalů. Všechny tři dělové střílny kryje souvislý železobetonový krakorec (+1,60 m) a hluboký diamantový příkop; na stropnici jsou osazeny dva pozorovací zvony AJ/N.';
          tags = ['TO Tvrz', 'Dělostřelecký srub', '3× 10cm houfnice', 'Odolnost IV'];
        } else if (spec.tvrzObject === 'vchodovy') {
          subtitle = 'Vchodový objekt dělostřelecké tvrze (typ Bouda K-S 22a Krok) · vjezd 3,70 m · překladiště 600 mm';
          desc = 'Logistická brána dělostřelecké tvrze budovaná na týlovém svahu kopce mimo dohled nepřítele (vzor K-S 22a Krok na Boudě). Vjezd pro nákladní automobily šířky 3,70 m chrání mřížová vrata, 4tunová posuvná pancéřová vrata, dvojice obranných střílen, opěrné křídlové zdi a stropní zvon AJ/N; uvnitř navazuje překladiště s 600mm pevnostní dráhou.';
          tags = ['TO Tvrz', 'Vchodový objekt', 'K-S 22a Krok', 'Vjezd 3,70 m'];
        } else {
          subtitle = `Pancéřový pozorovací a kulometný zvon AJ/N · Ø 2,10 m · legovaná ocel 30 cm · ${spec.isEmbedded ? 'v betonovém límci' : 'samostatný ocelový odlitek'}`;
          desc = `Detailní sběratelský a dioramový model československého pevnostního pancéřového zvonu AJ/N (vnější průměr 2,10 m, tloušťka ocelolitinové stěny 30 cm, 4 pozorovací/střelecké průzory). ${spec.isEmbedded ? 'Zapuštěný v betonovém stropním límci s úkosem proti střepinám.' : 'Zobrazen jako kompletní samostatný ocelový odlitek včetně spodní kotevní suknice a příruby.'}`;
          tags = ['TO', 'Zvon AJ/N', 'Ø 2,10 m · ocel 30 cm', spec.isEmbedded ? 'S betonovým límcem' : 'Samostatný odlitek'];
        }
        specs = [
          { k: 'Aktivní tvrzový objekt', v: spec.variant ? spec.variant.id : spec.tvrzObject },
          { k: 'Rozměry (š × h × v)', v: `${fmtM(m.wEars)} × ${fmtM(m.dTotal)} × ${fmtM(m.hTotal)} m` },
          { k: 'Stěny / strop', v: `stěny ${fmtM(m.tFront)} m · strop/kopule ${fmtM(m.hRoof)} m` },
          { k: 'Model (1:' + spec.scaleDenom + ')', v: `${spec.dimsMm.wEars} × ${spec.dimsMm.dTotal} × ${spec.dimsMm.hTotal} mm` },
        ];
      } else if (spec.name) {
        title = spec.name;
        const provTxt = spec.opts && spec.opts.provedeni === 'Z' ? 'Zesílené provedení (Z)' : (spec.opts && spec.opts.grade ? `Třída odolnosti ${spec.opts.grade}` : 'Normální provedení (N)');
        subtitle = `${data.subtitle || ''} · aktivní: ${spec.name}`;
        tags = [tags[0] || 'Opevnění', spec.variant && spec.variant.id ? spec.variant.id : spec.name, provTxt, ...(tags.slice(3))];
      }
    }

    document.title = `${title} — 3D STL model a výkresy | ŘOP2STL`;
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc && desc) metaDesc.setAttribute('content', desc.length > 180 ? `${desc.slice(0, 177).trim()}…` : desc);
    if (engine && engine.id === 'lo37-a' && spec && spec.variant && spec.variant.angleDeg) {
      const canon = document.querySelector('link[rel="canonical"]');
      const aDeg = Number(spec.variant.angleDeg);
      if (canon) canon.setAttribute('href', `https://klepeto.kuzelovi.cz/rop/objekt.php?id=${aDeg === 180 ? 'lo-vz-37-a' : `lo-vz-37-a-${aDeg}`}`);
    }
    setText('obj-title', title);
    setText('obj-subtitle', subtitle);
    setText('obj-crumb', title);
    setText('obj-desc', desc);
    setText('obj-provenance', data.provenance || '');

    const tagsEl = document.getElementById('obj-tags');
    if (tagsEl && tags.length) {
      tagsEl.innerHTML = tags.map((t, idx) =>
        `<span class="tag${idx === 2 ? ' tag-accent' : ''}">${esc(t)}</span>`
      ).join('');
    }
    const specsEl = document.getElementById('obj-specs');
    if (specsEl && specs.length) {
      specsEl.innerHTML = specs.map(s =>
        `<div class="spec"><div class="k">${esc(s.k)}</div><div class="v">${esc(s.v)}</div></div>`
      ).join('');
    }
    const varHead = document.getElementById('obj-variants-heading');
    if (varHead && engine) {
      varHead.innerHTML = engine.id === 'lo37-a'
        ? 'Varianty typu A <span class="hint">— úhel os protilehlých střílen (A-120 až A-220)</span>'
        : 'Varianty objektu <span class="hint">— přehled typových provedení</span>';
    }
    const varEl = document.getElementById('obj-variants');
    if (varEl && data.variants) {
      const activeCode = spec && spec.variant && spec.variant.id ? String(spec.variant.id) : null;
      varEl.innerHTML = `<tr><th>Varianta</th><th>Rozměr</th><th>Poznámka</th></tr>` +
        data.variants.map(v => {
          const isHl = activeCode ? String(v.code).toUpperCase().startsWith(activeCode.toUpperCase()) : Boolean(v.active);
          return `<tr${isHl ? ' class="hl"' : ''}><td>${esc(v.code)}</td><td class="num">${esc(v.wN)}</td><td style="color:var(--text-dim);font-size:.82rem">${esc(v.note)}</td></tr>`;
        }).join('');
    }
    const linksEl = document.getElementById('obj-links');
    if (linksEl) {
      const links = data.links || [];
      linksEl.innerHTML = links.length
        ? links.map(l => `<li><a href="${esc(l.url)}" target="_blank" rel="noopener">↗ ${esc(l.label)}</a>${l.desc ? `<div class="link-desc">${esc(l.desc)}</div>` : ''}</li>`).join('')
        : '<li style="color:var(--text-dim)">Žádné externí odkazy zatím nepřidány.</li>';
    }
  }
  applyObjectMetadata(objData);

  if (!engine) {
    const swPanel = document.getElementById('variant-switcher-panel');
    if (swPanel) swPanel.style.display = 'none';
    const genSec = document.getElementById('generator-section');
    if (genSec) genSec.innerHTML = `<div class="panel"><h2>3D generátor a technické výkresy</h2><p style="color:var(--text-dim)">Parametrický 3D generátor pro tento objekt se připravuje. Plně dostupné jsou všechny objekty ČS opevnění (LO vz. 37 A–E, Atypy LO, LO vz. 36, TO Pěchotní srub a TO Tvrze, věže a zvony).</p></div>`;
    return;
  }
  const isEngineA = engine.id === 'lo37-a';
  const isCrewEngine = engine.id === 'cs-posadka-1938';

  // =====================================================================
  // STATE for Parametric Engine
  // =====================================================================
  const state = structuredClone(DEFAULT_OPTIONS);
  if (engine.defaults) Object.assign(state, structuredClone(engine.defaults));
  if (objData && objData.defaults) Object.assign(state, structuredClone(objData.defaults));
  const hiddenSwitchers = new Set(Array.isArray(objData && objData.hideSwitchers) ? objData.hideSwitchers : []);
  const allowedMap = (objData && objData.allowedSwitcherValues) || {};
  const visibleSwitchers = (engine.switchers || [])
    .filter(sw => !hiddenSwitchers.has(sw.key))
    .map(sw => {
      const allow = allowedMap[sw.key];
      if (!Array.isArray(allow) || !allow.length) return sw;
      const allowSet = new Set(allow.map(String));
      return { ...sw, options: sw.options.filter(o => allowSet.has(String(o.value))) };
    })
    .filter(sw => sw.options.length > 0);
  state.details.earthMound = false;
  state.details.moundTexture = qp.get('textura') === '1';
  state.details.removableArmor = qp.get('pancir') === '1';
  state.details.separateEmbrasures = qp.get('strilny') === '1';
  if (isCrewEngine) {
    state.crewPose = qp.get('pose') || state.crewPose || 'gunner';
    state.details.crewAccessory = qp.get('prislusenstvi') === '0'
      ? false
      : ((objData?.defaults?.details && typeof objData.defaults.details.crewAccessory === 'boolean')
        ? objData.defaults.details.crewAccessory
        : (engine.defaults?.details?.crewAccessory !== false));
  }
  state.angleDeg = 180;
  if (objData && objData.generator) {
    const g = objData.generator;
    if (Number.isFinite(Number(g.angleDeg))) state.angleDeg = Math.round(Number(g.angleDeg));
    if (g.crewPlaced === false) state.equipment.crew = false;
  }
  if (qp.get('scale')) state.scaleDenom = Math.max(5, Number(qp.get('scale')) || 48);
  if (qp.get('prov') === 'Z') state.provedeni = 'Z';
  if (qp.get('mode') === 'exterior') state.mode = 'exterior';
  state.lego = (qp.get('leco') || qp.get('lego')) === '1'; // LEČO podlahy (studs pro figurky)
  const slopeParam = (qp.get('slope') || '').toLowerCase();
  state.slopeMode = (slopeParam === 'll' || slopeParam === 'lomeny_levy')
    ? 'lomeny_levy'
    : ((slopeParam === 'lp' || slopeParam === 'lomeny_pravy') ? 'lomeny_pravy' : 'rovny');
  state.baseMode = (qp.get('base') || '').toLowerCase() === 'stepped' ? 'stepped' : 'flat';
  // Parse generic engine switcher params from URL (e.g. ?subVariant=C2, ?side=B2, ?grade=II)
  if (visibleSwitchers.length) {
    for (const sw of visibleSwitchers) {
      const v = qp.get(sw.key);
      if (v && sw.options.some(o => String(o.value) === v)) {
        state[sw.key] = isNaN(Number(v)) || sw.stringValues ? v : Number(v);
      }
    }
  }

  function syncUrlParams() {
    try {
      const next = new URLSearchParams(location.search);
      if (isEngineA) {
        next.set('id', `a-${state.angleDeg}`);
        if (state.provedeni === 'Z') next.set('prov', 'Z'); else next.delete('prov');
        if (state.slopeMode === 'lomeny_levy') next.set('slope', 'll');
        else if (state.slopeMode === 'lomeny_pravy') next.set('slope', 'lp');
        else next.delete('slope');
        if (state.slopeMode !== 'rovny' && state.baseMode === 'stepped') next.set('base', 'stepped');
        else next.delete('base');
      } else if (visibleSwitchers.length) {
        for (const sw of visibleSwitchers) {
          if (state[sw.key] != null) next.set(sw.key, String(state[sw.key]));
        }
      }
      const qs = next.toString();
      history.replaceState(null, '', qs ? `${location.pathname}?${qs}` : location.pathname);
    } catch { /* ignore history restrictions */ }
  }

  // Render dynamic variant switcher panel for non-A engines (C, B, D, E, vz. 36, TO)
  if (!isEngineA) {
    const swPanel = document.getElementById('variant-switcher-panel');
    const syncConditionalSwitchers = () => {
      if (!swPanel) return;
      for (const sw of visibleSwitchers) {
        const grp = swPanel.querySelector(`[data-sw-group="${sw.key}"]`);
        if (grp && typeof sw.showWhen === 'function') {
          grp.style.display = sw.showWhen(state) ? '' : 'none';
        }
      }
    };
    if (swPanel && visibleSwitchers.length) {
      swPanel.innerHTML = `<div class="variant-switcher-grid">${visibleSwitchers.map(sw => `
        <div class="vs-group${sw.conditional ? ' vs-group-base' : ''}" data-sw-group="${esc(sw.key)}">
          <span class="cfg-label">${esc(sw.label)}</span>
          <div class="btn-row">${sw.options.map(o =>
            `<button type="button" data-sw-key="${esc(sw.key)}" data-sw-val="${esc(o.value)}"${String(state[sw.key]) === String(o.value) ? ' class="active"' : ''}>${esc(o.label)}</button>`
          ).join('')}</div>
        </div>`).join('')}</div>`;
      syncConditionalSwitchers();
      swPanel.querySelectorAll('[data-sw-key]').forEach(btn => {
        btn.onclick = () => {
          const k = btn.dataset.swKey;
          const raw = btn.dataset.swVal;
          const swDef = visibleSwitchers.find(s => s.key === k);
          state[k] = (swDef && swDef.numeric) ? Number(raw) : raw;
          swPanel.querySelectorAll(`[data-sw-key="${k}"]`).forEach(b => b.classList.toggle('active', b === btn));
          syncConditionalSwitchers();
          syncUrlParams();
          rebuildAll();
        };
      });
    } else if (swPanel) {
      swPanel.style.display = 'none';
    }
  }

  let roofViewMode = qp.get('viewroof') || 'assembled'; // 'assembled' | 'open' | 'hidden'
  let upperViewMode = qp.get('viewupper') || 'assembled'; // 'assembled' | 'open' | 'hidden'
  let armorViewMode = qp.get('viewarmor') || 'assembled'; // 'assembled' | 'open' | 'hidden'
  let embrasureViewMode = qp.get('viewembr') || 'assembled'; // 'assembled' | 'open' | 'hidden'
  let show3DDims = qp.get('koty') === '1';
  let activeDrawingTab = 'plan'; // 'plan' | 'sec1' | 'sec2' | 'all'
  let mergeEquipmentInKorpus = true;
  let flipRoofForPrint = false;
  let currentBuild = null;

  // "Lečalizuj!" stavebnice LEČO & přesný LEČO řez (všechna měřítka <= 1:48)
  const lecalizParam = (qp.get('lecalizuj') || qp.get('legalizuj')) === '1';
  const lecmodeParam = qp.get('lecmode') || qp.get('legmode');
  const lecstudyParam = (qp.get('lecstudy') || qp.get('legstudy')) === '1';
  let legalizeActive = lecalizParam && isLegalizeScaleAllowed(state.scaleDenom);
  let legalizeMode = lecmodeParam === 'bricks' ? 'bricks' : 'slice'; // 'slice' | 'bricks'
  let legalizeKit = null;
  let legalizeLayerMax = 999;
  let legalizeExplodePct = lecalizParam ? (Number(qp.get('explode')) || 0) : 0;
  let legalizeDistinctColors = true;
  // Výchozí rozměry spojů LEČO: study 5,00 mm / anti-study 5,20 mm (volitelný override přes ?stud= / ?sock=).
  const initFit = normalizeLegoFit({
    studDiamMm: qp.get('stud') ?? undefined,
    sockDiamMm: qp.get('sock') ?? undefined,
  });
  let legalizeStudDiamMm = initFit.studDiamMm;
  let legalizeSockDiamMm = initFit.sockDiamMm;
  const legoRoofStudsInit = lecstudyParam;
  let legoRoofStuds = legoRoofStudsInit;
  const legoRoofStudsChk = document.getElementById('leg-roof-studs');
  const getLegalizeFit = () => ({ studDiamMm: legalizeStudDiamMm, sockDiamMm: legalizeSockDiamMm, roofStuds: !!legoRoofStuds });
  const legoBrickGeomCache = new Map();
  const legalizeGroup = new THREE.Group();

  // "Forma na odlévání" — 2-piece silicone casting mold + modular stepped embrasure pins (<= 1:48)
  const formaParam = (qp.get('forma') || qp.get('mold')) === '1';
  let moldActive = !legalizeActive && formaParam && isMoldScaleAllowed(state.scaleDenom);
  let moldKit = null;
  let moldReqId = 0;
  let moldExplodePct = formaParam && qp.get('explode') !== null ? (Number(qp.get('explode')) || 0) : 100;
  let moldPlayRaf = 0;
  let moldPlayDir = 1; // +1 = deconstruct (0->100), -1 = assemble (100->0)
  let moldPlayLastTs = 0;
  let moldShowGhost = true;
  let moldFlipView = false;
  const moldOpts = normalizeMoldOpts({
    wallMm: qp.get('moldwall') ?? MOLD_DEFAULTS.wallMm,
    clearanceMm: qp.get('moldclear') ?? MOLD_DEFAULTS.clearanceMm,
    includePins: qp.get('moldpins') !== '0',
    includeGrass: qp.get('moldgrass') === '1',
    includePeriscopes: qp.get('moldperi') === '1',
    includeLowerFloor: qp.get('moldlow') === '1',
    splitAxis: qp.get('moldsplit') || 'auto',
  });
  const moldGroup = new THREE.Group();
  const legalizeReport = (kit, mode) => {
    if (!window.__ropDiag) return;
    const ia = kit.interlockAudit;
    const iaTxt = mode === 'slice' && ia ? `, napojení ${ia.unresolved ? '⚠ ' + ia.unresolved : '✓' + (ia.repaired ? ' (' + ia.repaired + ' oprav)' : '')}` : '';
    const n = mode === 'slice'
      ? `dílky=${kit.totalPieces} top-study=${(kit.pieces || []).reduce((a, p) => a + (p.topStuds || 0), 0)}`
      : `dílků=${kit.totalBricks} zelených=${(kit.bricks || []).filter(b => b.mat === 'grass').length}`;
    window.__ropDiag(`lečalizace (${mode}): ${n}, vrstvy=${mode === 'slice' ? kit.nLayers : kit.grid.nz}, stud${mode === 'slice' ? (legoRoofStuds ? ' ✓' : ' ✗') : ' (stavebnice)'}${iaTxt}`);
  };

  // =====================================================================
  // THREE.JS 3D SCENE SETUP
  // =====================================================================
  const sceneBox = document.getElementById('scene-3d');
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x11151b);

  const camera = new THREE.PerspectiveCamera(42, Math.max(1, sceneBox.clientWidth) / Math.max(1, sceneBox.clientHeight), 0.1, 10000);
  // WebGL may fail on some mobile browsers (Android Chrome context creation / GPU limits).
  // Never let it kill the whole object page: try decreasing settings, then fall back gracefully.
  const mkRenderer = (opts) => {
    try { return new THREE.WebGLRenderer(opts); }
    catch (e) { window.__ropDiag?.('renderer pokus selhal: ' + (e.message || e)); return null; }
  };
  const makeNoGLNote = () => {
    const note = document.createElement('div');
    note.style.cssText = 'position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:24px;text-align:center;color:#dbe4ef;z-index:5';
    note.innerHTML = `
      <div style="font-size:1.05rem;font-weight:700">3D prohlížeč se na tomto zařízení nepodařilo spustit (WebGL nedostupné).</div>
      <div style="font-size:.9rem;color:#9fb0c3;max-width:34ch">Technické výkresy, rozměry i STL soubory níže na kartě fungují dál normálně.</div>
      <a href="preview-a180.html?id=${encodeURIComponent(id)}" style="display:inline-block;padding:10px 18px;border:1px solid #39506e;border-radius:8px;color:#dbe4ef;text-decoration:none;font-size:.95rem">Zkusit 3D ve fullscreen →</a>`;
    return note;
  };
  let renderer = mkRenderer({ antialias: true, preserveDrawingBuffer: true })
    || mkRenderer({ antialias: false, preserveDrawingBuffer: true })
    || mkRenderer({ antialias: false, preserveDrawingBuffer: false, powerPreference: 'low-power' });
  const noGL = !renderer;
  window.__ropDiag?.('renderer: ' + (noGL ? 'NULL — fallback' : 'OK three r' + THREE.REVISION));
  if (noGL) {
    sceneBox.appendChild(makeNoGLNote());
  } else {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(sceneBox.clientWidth, sceneBox.clientHeight);
    renderer.shadowMap.enabled = true;
    sceneBox.appendChild(renderer.domElement);
    renderer.domElement.addEventListener('webglcontextlost', (ev) => {
      ev.preventDefault();
      try { renderer.dispose(); } catch (e) {}
      renderer = null;
      window.__ropDiag?.('webglcontextlost → fallback');
      sceneBox.innerHTML = '';
      sceneBox.appendChild(makeNoGLNote());
    });
  }

  const labelRenderer = new CSS2DRenderer();
  labelRenderer.setSize(sceneBox.clientWidth, sceneBox.clientHeight);
  labelRenderer.domElement.style.position = 'absolute';
  labelRenderer.domElement.style.top = '0';
  labelRenderer.domElement.style.left = '0';
  labelRenderer.domElement.style.pointerEvents = 'none';
  sceneBox.appendChild(labelRenderer.domElement);

  // Studio lights (including soft underside fill light so bottom & debossed stamp never render pitch-black!)
  scene.add(new THREE.HemisphereLight(0xf6f8fc, 0x627082, 1.38));
  const keyLight = new THREE.DirectionalLight(0xfff6e5, 0.95);
  keyLight.position.set(160, 260, 180);
  scene.add(keyLight);
  const rimLight = new THREE.DirectionalLight(0x88b4e6, 0.45);
  rimLight.position.set(-180, 120, -160);
  scene.add(rimLight);
  const bottomFill = new THREE.DirectionalLight(0xd2e0f4, 0.52);
  bottomFill.position.set(60, -220, -90);
  scene.add(bottomFill);

  // Subtle build-plate grid slightly below Y = 0 so it never z-fights through the flat bottom face!
  const gridHelper = new THREE.GridHelper(240, 24, 0x3b4554, 0x1e242e);
  gridHelper.position.y = -0.25;
  scene.add(gridHelper);

  const controls = noGL ? null : new OrbitControls(camera, renderer.domElement);
  if (controls) {
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
  }
  // Ochrana proti patologickému dolly (Chrome/pointer quirky): kamera nesmí
  // vlézt dovnitř modelu ani odletět do nezmizitelné dálky.
  let lastOrbitSpan = 0;
  const clampOrbitDistance = () => {
    if (!currentBuild || !controls) return;
    const s = currentBuild.spec.dimsMm;
    const span = Math.max(s.wEars, s.dTotal, s.hTotal, 1);
    controls.minDistance = isCrewEngine ? Math.max(2.5, span * 0.22) : Math.max(8, span * 0.25);
    controls.maxDistance = Math.max(span * 14, 2500);
    const neededFar = Math.max(10000, span * 30);
    if (camera.far !== neededFar) {
      camera.far = neededFar;
      camera.updateProjectionMatrix();
    }
  };

  // Root holds model in Z-up architectural coordinates, rotated -90 deg around X into Three.js Y-up
  const root = new THREE.Group();
  root.rotation.x = -Math.PI / 2;
  scene.add(root);

  const meshGroup = new THREE.Group();
  const dimsGroup = new THREE.Group();
  root.add(meshGroup, legalizeGroup, moldGroup, dimsGroup);

  let strechaObj = null;
  let horniPatroObj = null;
  let equipUpperObj = null;
  let doorsGrilleObj = null;
  let pancirObj = null;
  let embrasureObj = null;
  let cameraInitialized = false;

  function makeThreeGroup(submeshes, offsetXY) {
    const grp = new THREE.Group();
    const expanded = [];
    for (const sm of submeshes) {
      if (Array.isArray(sm.renderSubmeshes) && sm.renderSubmeshes.length > 0) {
        for (const rsm of sm.renderSubmeshes) {
          expanded.push({
            ...rsm,
            ...(sm.explodeDir ? { explodeDir: sm.explodeDir } : {}),
            ...(sm.attachedToUpper ? { attachedToUpper: sm.attachedToUpper } : {}),
          });
        }
      } else {
        expanded.push(sm);
      }
    }
    for (const sm of expanded) {
      if (!sm.positionsMm || sm.positionsMm.length === 0) continue;
      const geom = new THREE.BufferGeometry();
      geom.setAttribute('position', new THREE.BufferAttribute(sm.positionsMm, 3));
      geom.computeVertexNormals();
      const isMetal = sm.key === 'metal' || sm.key === 'periscope_metal';
      const isGrass = sm.key === 'grass';
      const isCeramic = sm.key === 'ceramic';
      const mat = new THREE.MeshStandardMaterial({
        color: sm.color,
        roughness: isMetal ? 0.45 : isGrass ? 0.92 : isCeramic ? 0.55 : 0.80,
        metalness: isMetal ? 0.45 : 0.04,
      });
      const mesh = new THREE.Mesh(geom, mat);
      mesh.position.set(-offsetXY[0], -offsetXY[1], 0);
      mesh.userData.basePos = [-offsetXY[0], -offsetXY[1], 0];
      if (sm.explodeDir) mesh.userData.explodeDir = sm.explodeDir;
      if (sm.attachedToUpper) mesh.userData.attachedToUpper = true;
      grp.add(mesh);
    }
    return grp;
  }

  function addDimLine3D(p1, p2, labelText, cls = 'lbl') {
    const geo = new THREE.BufferGeometry().setFromPoints([p1, p2]);
    const mat = new THREE.LineBasicMaterial({ color: cls.includes('blue') ? 0x6b9ac4 : 0xd9a441 });
    dimsGroup.add(new THREE.Line(geo, mat));
    const el = document.createElement('div');
    el.className = cls;
    el.textContent = labelText;
    const obj = new CSS2DObject(el);
    obj.position.set((p1.x + p2.x) / 2, (p1.y + p2.y) / 2, (p1.z + p2.z) / 2);
    dimsGroup.add(obj);
  }

  function clearGroup(group) {
    while (group.children.length > 0) {
      const ch = group.children[0];
      group.remove(ch);
      ch.traverse(o => {
        if (o.geometry && !(o.userData && o.userData.sharedGeom)) o.geometry.dispose();
        if (o.material) o.material.dispose();
        if (o.element && o.element.parentNode) o.element.parentNode.removeChild(o.element);
      });
    }
  }

  function getSharedBrickGeom(b) {
    const key = `${b.kind}_${b.sx}x${b.sy}_${b.dir || ''}_${legalizeStudDiamMm.toFixed(2)}_${legalizeSockDiamMm.toFixed(2)}`;
    if (legoBrickGeomCache.has(key)) return legoBrickGeomCache.get(key);
    const tpl = buildLegoPartTemplateMm(b.kind, b.sx, b.sy, b.dir, getLegalizeFit());
    const pos = tpl.toPositionArray(1.0);
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geom.computeVertexNormals();
    legoBrickGeomCache.set(key, geom);
    return geom;
  }

  function applyLegalizeViewTransform() {
    if (!legalizeActive || !legalizeKit) return;
    const isSlice = legalizeKit.mode === 'slice';
    const totalLayers = isSlice ? legalizeKit.nLayers : legalizeKit.grid.nz;
    const t = Math.max(0, Math.min(1, legalizeExplodePct / 100));
    const activeLayer = legalizeLayerMax - 1;
    const showAllLayers = legalizeLayerMax >= totalLayers;

    if (isSlice) {
      const midX = (legalizeKit.bbox.minX + legalizeKit.bbox.maxX) / 2;
      const midY = (legalizeKit.bbox.minY + legalizeKit.bbox.maxY) / 2;
      const minZ = legalizeKit.bbox.minZ;
      const radScale = t * 0.55;
      const layerLift = t * Math.max(8, legalizeKit.dzMm * 0.95);
      for (const ch of legalizeGroup.children) {
        const p = ch.userData.piece;
        if (!p) continue;
        const vis = p.iz <= activeLayer;
        ch.visible = vis;
        if (!vis) continue;
        const radialX = (p.cxMm - midX) * radScale;
        const radialY = (p.cyMm - midY) * radScale;
        const liftZ = p.iz * layerLift;
        if (p.role === 'periscope' && p.periscopeWorldMm) {
          const pw = p.periscopeWorldMm;
          ch.position.set(pw.x - midX + radialX, pw.y - midY + radialY, (pw.zSlotTop - pw.pegLen) - minZ + liftZ);
        } else if (p.role === 'hatch' && p.hatchWorldMm) {
          const hw = p.hatchWorldMm;
          ch.position.set(hw.x - midX + radialX, hw.y - midY + radialY, hw.zBot - minZ + liftZ);
        } else if (p.role === 'embrasure') {
          const ed = p.explodeDir || [0, 0, 0];
          const emPush = t * 28;
          ch.position.set(-midX + radialX + ed[0] * emPush, -midY + radialY + ed[1] * emPush, -minZ + liftZ + ed[2] * emPush);
        } else {
          ch.position.set(-midX + radialX, -midY + radialY, -minZ + liftZ);
        }
        if (ch.material && ch.material.emissive) {
          const isCurrentStep = !showAllLayers && p.iz === activeLayer;
          ch.material.emissive.setHex(isCurrentStep ? 0x3b2c0c : 0x000000);
          ch.material.emissiveIntensity = isCurrentStep ? 0.65 : 0;
        }
      }
    } else {
      for (const ch of legalizeGroup.children) {
        const b = ch.userData.brick;
        if (!b) continue;
        const vis = b.step <= activeLayer;
        ch.visible = vis;
        if (!vis) continue;
        // Radial XY expansion + proportional vertical separation across plate/brick/slope heights!
        const radScale = t * 0.55;
        const liftZ = b.iz * t * (LEGO_PLATE_H * 1.35);
        const radialX = b.cxMm * radScale;
        const radialY = b.cyMm * radScale;
        ch.position.set(b.xMm + radialX, b.yMm + radialY, b.zMm + liftZ);

        // Gently highlight the active top build step when stepping through instructions
        if (ch.material && ch.material.emissive) {
          const isCurrentStep = !showAllLayers && b.step === activeLayer;
          ch.material.emissive.setHex(isCurrentStep ? 0x3b2c0c : 0x000000);
          ch.material.emissiveIntensity = isCurrentStep ? 0.65 : 0;
        }
      }
    }

    const layerValEl = document.getElementById('leg-layer-val');
    if (layerValEl) {
      layerValEl.textContent = showAllLayers
        ? `${legalizeLayerMax} / ${totalLayers} (vše)`
        : `${legalizeLayerMax} / ${totalLayers}`;
    }
    const layerInfoEl = document.getElementById('leg-layer-info');
    if (layerInfoEl) {
      const cnt = legalizeKit.layerCounts[activeLayer] || 0;
      if (isSlice) {
        const lp = legalizeKit.pieces.filter(p => p.iz === activeLayer);
        const shown = lp.slice(0, 6).map(p => p.code).join(', ');
        const more = lp.length > 6 ? ` +${lp.length - 6} dalších` : '';
        layerInfoEl.textContent = `Vrstva ${legalizeLayerMax}: ${cnt} dílků${shown ? ' — ' + shown + more : ''}`;
      } else {
        const lm = legalizeKit.layerBom[activeLayer];
        const pieces = lm
          ? [...lm.keys()].sort(sortTypeKeys).map(k => `${lm.get(k)}× ${formatPartLabel(k)}`).join(', ')
          : '';
        layerInfoEl.textContent = `Krok ${legalizeLayerMax}: ${cnt} dílků${pieces ? ' — ' + pieces : ''}`;
      }
    }
    const expValEl = document.getElementById('leg-explode-val');
    if (expValEl) expValEl.textContent = `${Math.round(legalizeExplodePct)} %`;
    const expBtn = document.getElementById('leg-explode-toggle');
    if (expBtn) {
      expBtn.textContent = legalizeExplodePct > 0 ? '🧲 Složit' : '💥 Rozstřel';
      expBtn.classList.toggle('active', legalizeExplodePct > 0);
    }
    const dlLayerBtn = document.getElementById('dl-leg-layer');
    if (dlLayerBtn) {
      dlLayerBtn.textContent = `⬇ Stáhnout vrstvu ${legalizeLayerMax} STL (${legalizeKit.layerCounts[activeLayer] || 0} ks)`;
    }
  }

  function formatLegalizeStatsText(kit) {
    if (!kit) return '';
    const fitTag = `stud Ø ${legalizeStudDiamMm.toFixed(2).replace('.', ',')} / anti-stud Ø ${legalizeSockDiamMm.toFixed(2).replace('.', ',')} mm`;
    let volCm3 = 0, areaCm2 = 0;
    if (kit.mode === 'slice') {
      for (const p of (kit.pieces || [])) {
        if (!p.mesh) continue;
        const m = computeApproxMeshMetrics(p.mesh, 1.0);
        volCm3 += m.volumeCm3;
        areaCm2 += m.surfaceAreaCm2;
      }
      const fdm = estimateFilamentFromVolumeAndArea(volCm3, areaCm2);
      const plaTag = volCm3 > 0 ? ` · ~${fdm.plaGrams.toFixed(fdm.plaGrams >= 10 ? 0 : 1).replace('.', ',')} g PLA` : '';
      const ia = kit.interlockAudit;
      const iaTxt = ia && ia.unresolved ? ` · ⚠ napojení: ${ia.unresolved}` : ' · napojení ✓';
      const periTxt = kit.periscopeCount ? ` · ${kit.periscopeCount} samostatných periskopů` : '';
      const csgTag = kit.usedWasm ? ' · 3D CSG ✓' : '';
      return `${kit.totalPieces} dílků · ${kit.nLayers} vrstev (~${kit.dzMm} mm) · ${kit.totalStuds} LEČO spojů (${fitTag})${periTxt}${iaTxt}${plaTag}${csgTag}`;
    }
    const tplMetricCache = new Map();
    const fit = getLegalizeFit();
    for (const b of (kit.bricks || [])) {
      const tk = `${b.kind}_${b.sx}x${b.sy}_${b.dir || ''}`;
      let m = tplMetricCache.get(tk);
      if (!m) {
        const tpl = buildLegoPartTemplateMm(b.kind, b.sx, b.sy, b.dir, fit);
        m = computeApproxMeshMetrics(tpl, 1.0);
        tplMetricCache.set(tk, m);
      }
      volCm3 += m.volumeCm3;
      areaCm2 += m.surfaceAreaCm2;
    }
    const fdm = estimateFilamentFromVolumeAndArea(volCm3, areaCm2);
    const plaTag = volCm3 > 0 ? ` · ~${fdm.plaGrams.toFixed(fdm.plaGrams >= 10 ? 0 : 1).replace('.', ',')} g PLA` : '';
    const kc = kit.kindCounts || {};
    const bricks = (kc.brick || 0) + (kc.brick_smooth || 0);
    const plates = (kc.plate || 0) + (kc.tile || 0);
    const slopes = (kc.slope45 || 0) + (kc.slope45_smooth || 0) + (kc.slope2 || 0) + (kc.slope1 || 0);
    return `${kit.totalBricks} dílků (${bricks} kostek, ${plates} destiček, ${slopes} klínů · ${kit.uniqueTypes.length} typů) · ${fitTag}${plaTag}`;
  }

  function syncViewModeToggleUI() {
    const btn3d = document.getElementById('btn-model-3d');
    if (btn3d) btn3d.classList.toggle('active', !legalizeActive && !moldActive);
  }

  function rebuildLegalizeSceneAndUI() {
    const allowed = isLegalizeScaleAllowed(state.scaleDenom);
    if (!allowed) legalizeActive = false;
    syncViewModeToggleUI();

    const btnLeg = document.getElementById('btn-legalize');
    const btnLegWrap = document.getElementById('btn-legalize-wrap');
    const panelLeg = document.getElementById('legalize-panel');
    const legTooltip = 'funguje pouze od měřítka 1:48 a výše';
    if (btnLeg) {
      btnLeg.disabled = !allowed;
      btnLeg.classList.toggle('active', legalizeActive);
      btnLeg.title = legTooltip;
    }
    if (btnLegWrap) {
      btnLegWrap.classList.toggle('is-disabled', !allowed);
      btnLegWrap.title = legTooltip;
    }
    document.querySelectorAll('[data-legmode]').forEach(b => {
      b.classList.toggle('active', b.dataset.legmode === legalizeMode);
    });

    const roofBtns = document.getElementById('roof-view-controls');
    const upperBtns = document.getElementById('upper-floor-controls');
    const armorBtns = document.getElementById('armor-view-controls');
    const embrBtns = document.getElementById('embrasure-view-controls');
    if (legalizeActive || moldActive) {
      if (roofBtns) roofBtns.style.display = 'none';
      if (upperBtns) upperBtns.style.display = 'none';
      if (armorBtns) armorBtns.style.display = 'none';
      if (embrBtns) embrBtns.style.display = 'none';
    } else if (currentBuild) {
      const s = currentBuild.spec, p = currentBuild.parts, isI = s.opts.mode === 'interior';
      if (roofBtns) roofBtns.style.display = (isI && Boolean(p.strecha)) ? 'flex' : 'none';
      if (upperBtns) upperBtns.style.display = (isI && Boolean(p.horniPatro)) ? 'flex' : 'none';
      if (armorBtns) armorBtns.style.display = Boolean(p.pancir) ? 'flex' : 'none';
      if (embrBtns) embrBtns.style.display = Boolean(p.embrasures) ? 'flex' : 'none';
    }

    clearGroup(legalizeGroup);
    if (!legalizeActive || !currentBuild) {
      legalizeKit = null;
      meshGroup.visible = !moldActive;
      if (panelLeg) panelLeg.style.display = 'none';
      return;
    }

    const isSlice = legalizeMode === 'slice';
    // In Mode 1 (bricks), fuse embrasures into walls; in Mode 2 (exact slice), preserve separateEmbrasures as standalone metal parts!
    const legBuild = (!isSlice && state.details.separateEmbrasures && currentBuild.parts && currentBuild.parts.embrasures)
      ? engine.buildModel(engine.computeSpec({ ...state, details: { ...state.details, separateEmbrasures: false } }), socketCsg)
      : currentBuild;
    const { spec, parts } = legBuild;
    const fitOpts = getLegalizeFit();
    legalizeKit = isSlice
      ? sliceModelIntoLegoPieces(spec, parts, { ...fitOpts, csg: socketCsg })
      : legalizeModel(spec, parts, fitOpts);
    legalizeReport(legalizeKit, isSlice ? 'slice' : 'bricks');
    const hasItems = isSlice
      ? (legalizeKit && legalizeKit.totalPieces > 0)
      : (legalizeKit && legalizeKit.totalBricks > 0);
    if (!hasItems) {
      legalizeActive = false;
      meshGroup.visible = true;
      if (panelLeg) panelLeg.style.display = 'none';
      return;
    }

    meshGroup.visible = false;
    if (panelLeg) panelLeg.style.display = '';

    const baseColorTmp = new THREE.Color();
    if (isSlice) {
      // Exact sliced pieces with interlocking LEGO studs & blind sockets
      for (const p of legalizeKit.pieces) {
        const geomSrc = (p.role === 'embrasure' && p.assembledMeshMm) ? p.assembledMeshMm : p.mesh;
        const pos = geomSrc.toPositionArray(1.0);
        const geom = new THREE.BufferGeometry();
        geom.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        geom.computeVertexNormals();
        const pal = LEGO_PALETTE[p.mat] || LEGO_PALETTE.concrete;
        baseColorTmp.setHex(pal.color);
        if (legalizeDistinctColors) {
          const hash = ((p.id * 2654435761) >>> 0) % 1000;
          const lShift = ((hash % 11) - 5) * 0.022;
          const hShift = (((hash >> 4) % 7) - 3) * 0.005;
          baseColorTmp.offsetHSL(hShift, 0, lShift);
        }
        const mat = new THREE.MeshStandardMaterial({
          color: baseColorTmp.clone(),
          roughness: p.mat === 'metal' ? 0.38 : p.mat === 'grass' ? 0.72 : 0.56,
          metalness: p.mat === 'metal' ? 0.28 : 0.05,
        });
        const mesh = new THREE.Mesh(geom, mat);
        mesh.userData = { piece: p };
        legalizeGroup.add(mesh);
      }
    } else {
      // Build 3D parts sharing canonical BufferGeometries (bricks, plates, 45° & low slopes!)
      for (const b of legalizeKit.bricks) {
        const geom = getSharedBrickGeom(b);
        const pal = LEGO_PALETTE[b.mat] || LEGO_PALETTE.concrete;
        baseColorTmp.setHex(pal.color);
        if (legalizeDistinctColors) {
          // Subtle deterministic luminance/hue jitter per brick so adjacent same-color bricks read cleanly!
          const hash = ((b.id * 2654435761) >>> 0) % 1000;
          const lShift = ((hash % 11) - 5) * 0.018;
          const hShift = (((hash >> 4) % 7) - 3) * 0.004;
          baseColorTmp.offsetHSL(hShift, 0, lShift);
        }
        const mat = new THREE.MeshStandardMaterial({
          color: baseColorTmp.clone(),
          roughness: b.mat === 'metal' ? 0.35 : 0.42, // glossy ABS plastic look!
          metalness: b.mat === 'metal' ? 0.25 : 0.05,
        });
        const mesh = new THREE.Mesh(geom, mat);
        mesh.userData = { sharedGeom: true, brick: b };
        legalizeGroup.add(mesh);
      }
    }

    // Configure layer slider
    const nz = isSlice ? legalizeKit.nLayers : legalizeKit.grid.nz;
    legalizeLayerMax = Math.max(1, Math.min(nz, legalizeLayerMax));
    const lSlider = document.getElementById('leg-layer-slider');
    if (lSlider) {
      lSlider.min = '1';
      lSlider.max = String(nz);
      lSlider.value = String(legalizeLayerMax);
    }
    const eSlider = document.getElementById('leg-explode-slider');
    if (eSlider) eSlider.value = String(legalizeExplodePct);

    // Populate stats & BOM
    const statsEl = document.getElementById('legalize-stats');
    if (statsEl) {
      statsEl.textContent = formatLegalizeStatsText(legalizeKit);
    }
    const bomEl = document.getElementById('legalize-bom');
    if (bomEl) {
      if (isSlice) {
        const layerChips = [];
        for (let iz = 0; iz < nz; iz++) {
          layerChips.push(`<span class="legalize-bom-chip"><strong>V${String(iz + 1).padStart(2, '0')}:</strong> ${legalizeKit.layerCounts[iz]} dílků</span>`);
        }
        const matChips = ['concrete', 'metal', 'grass']
          .map(k => ({ k, cnt: legalizeKit.pieces.filter(p => p.mat === k).length }))
          .filter(x => x.cnt > 0)
          .map(({ k, cnt }) => {
            const pal = LEGO_PALETTE[k];
            const hex = '#' + pal.color.toString(16).padStart(6, '0');
            return `<span class="legalize-bom-mat"><i style="display:inline-block;width:10px;height:10px;border-radius:2px;background:${hex}"></i>${esc(pal.name)}: ${cnt} ks</span>`;
          }).join('');
        bomEl.innerHTML = `<div class="legalize-bom-group">${matChips}${layerChips.join('')}</div>`;
      } else {
        const rows = [];
        for (const mKey of ['concrete', 'metal', 'grass']) {
          const m = legalizeKit.bomByMat[mKey];
          if (!m || !m.size) continue;
          let sum = 0;
          for (const v of m.values()) sum += v;
          const pal = LEGO_PALETTE[mKey];
          const hex = '#' + pal.color.toString(16).padStart(6, '0');
          const chips = [...m.keys()].sort(sortTypeKeys).map(tk =>
            `<span class="legalize-bom-chip"><strong>${m.get(tk)}×</strong> ${esc(formatPartLabel(tk))}</span>`
          ).join('');
          rows.push(`<div class="legalize-bom-group"><span class="legalize-bom-mat"><i style="display:inline-block;width:10px;height:10px;border-radius:2px;background:${hex}"></i>${esc(pal.name)} (${sum} ks):</span>${chips}</div>`);
        }
        bomEl.innerHTML = rows.join('');
      }
    }

    // Wire Lečalizuj STL & ZIP downloads
    const dlBox = document.getElementById('legalize-downloads');
    if (dlBox) {
      const code = (spec.id || 'a-180').replace('-', '');
      const tag = `${code}-${(spec.opts.provedeni || 'n').toLowerCase()}-1_${spec.scaleDenom}-${isSlice ? 'leco-rez' : 'lecalizuj'}`;
      if (isSlice) {
        const activeMats = ['concrete', 'metal', 'grass'].filter(k => legalizeKit.pieces.some(p => p.mat === k));
        dlBox.innerHTML = `
          <button class="btn-primary btn-amber" id="dl-leg-zip">⬇ Kompletní rozřezaná LEČO stavebnice ZIP (desky 205×205 + dílky + vrstvy + BOM)</button>
          <button class="btn-primary" id="dl-leg-parts-zip">⬇ Jednotlivé dílky zvlášť ZIP (${legalizeKit.totalPieces} samostatných STL)</button>
          ${activeMats.length > 1 ? activeMats.map(mKey => {
            const cnt = legalizeKit.pieces.filter(p => p.mat === mKey).length;
            return `<button class="btn-secondary" data-leg-mat="${mKey}">⬇ Deska: ${esc(LEGO_PALETTE[mKey].name)} (${cnt} ks)</button>`;
          }).join('') : ''}
          <button class="btn-secondary" id="dl-leg-layer">⬇ Stáhnout vrstvu ${legalizeLayerMax} STL</button>
        `;
        document.getElementById('dl-leg-zip').onclick = () => {
          const zipBytes = buildSlicedZip(legalizeKit, tag);
          triggerDownload(zipBytes, `${tag}-stavebnice.zip`, 'application/zip');
          trackDl(spec, 'lecalizuj-rez-zip');
        };
        document.getElementById('dl-leg-parts-zip').onclick = () => {
          const zipBytes = buildSlicedPartsOnlyZip(legalizeKit, tag);
          triggerDownload(zipBytes, `${tag}-dily.zip`, 'application/zip');
          trackDl(spec, 'lecalizuj-rez-dily-zip');
        };
        dlBox.querySelectorAll('[data-leg-mat]').forEach(btn => {
          btn.onclick = () => {
            const mKey = btn.dataset.legMat;
            const sub = legalizeKit.pieces.filter(p => p.mat === mKey);
            const plates = buildSlicedPrintPlates(sub, { maxW: 205, maxD: 205 });
            plates.forEach((p, idx) => {
              const suf = plates.length > 1 ? `-p${idx + 1}` : '';
              const stl = meshToBinarySTL(p.mesh, 1.0, { headerText: `rop2stl lecalizuj-slice ${tag} ${mKey}${suf}` });
              triggerDownload(stl, `${tag}-deska-${LEGO_PALETTE[mKey].slug}${suf}.stl`);
            });
            trackDl(spec, `lecalizuj-rez-${LEGO_PALETTE[mKey].slug}`);
          };
        });
        document.getElementById('dl-leg-layer').onclick = () => {
          const iz = legalizeLayerMax - 1;
          const layer = buildSlicedLayerMesh(legalizeKit, iz);
          if (!layer.count) return;
          const n2 = String(legalizeLayerMax).padStart(2, '0');
          const stl = meshToBinarySTL(layer.mesh, 1.0, { headerText: `rop2stl lecalizuj-slice ${tag} layer-${n2}` });
          triggerDownload(stl, `${tag}-vrstva-${n2}.stl`);
          trackDl(spec, `lecalizuj-rez-vrstva-${n2}`);
        };
      } else {
        const activeMats = ['concrete', 'metal', 'grass'].filter(k => legalizeKit.bomByMat[k] && legalizeKit.bomByMat[k].size);
        dlBox.innerHTML = `
          <button class="btn-primary btn-amber" id="dl-leg-zip">⬇ Kompletní LEČO stavebnice ZIP (desky 205×205 + dílky + vrstvy + BOM návod)</button>
          <button class="btn-primary" id="dl-leg-parts-zip">⬇ Jednotlivé díly zvlášť ZIP (${legalizeKit.uniqueTypes.length} typů STL · ${legalizeKit.totalBricks} ks)</button>
          ${activeMats.length > 1 ? activeMats.map(mKey => {
            const cnt = legalizeKit.bricks.filter(b => b.mat === mKey).length;
            return `<button class="btn-secondary" data-leg-mat="${mKey}">⬇ Deska: ${esc(LEGO_PALETTE[mKey].name)} (${cnt} ks)</button>`;
          }).join('') : ''}
          <button class="btn-secondary" id="dl-leg-layer">⬇ Stáhnout vrstvu ${legalizeLayerMax} STL</button>
        `;
        document.getElementById('dl-leg-zip').onclick = () => {
          const zipBytes = buildLegalizeZip(legalizeKit, tag);
          triggerDownload(zipBytes, `${tag}-stavebnice.zip`, 'application/zip');
          trackDl(spec, 'lecalizuj-zip');
        };
        document.getElementById('dl-leg-parts-zip').onclick = () => {
          const zipBytes = buildPartsOnlyZip(legalizeKit, tag);
          triggerDownload(zipBytes, `${tag}-dily.zip`, 'application/zip');
          trackDl(spec, 'lecalizuj-dily-zip');
        };
        dlBox.querySelectorAll('[data-leg-mat]').forEach(btn => {
          btn.onclick = () => {
            const mKey = btn.dataset.legMat;
            const sub = legalizeKit.bricks.filter(b => b.mat === mKey);
            const plates = buildBrickPrintPlates(sub, { maxW: 205, maxD: 205, ...getLegalizeFit() });
            plates.forEach((p, idx) => {
              const suf = plates.length > 1 ? `-p${idx + 1}` : '';
              const stl = meshToBinarySTL(p.mesh, 1.0, { headerText: `rop2stl lecalizuj ${tag} ${mKey}${suf}` });
              triggerDownload(stl, `${tag}-deska-${LEGO_PALETTE[mKey].slug}${suf}.stl`);
            });
            trackDl(spec, `lecalizuj-${LEGO_PALETTE[mKey].slug}`);
          };
        });
        document.getElementById('dl-leg-layer').onclick = () => {
          const iz = legalizeLayerMax - 1;
          const layer = buildBrickLayerMesh(legalizeKit, iz, getLegalizeFit());
          if (!layer.count) return;
          const n2 = String(legalizeLayerMax).padStart(2, '0');
          const stl = meshToBinarySTL(layer.mesh, 1.0, { headerText: `rop2stl lecalizuj ${tag} layer-${n2}` });
          triggerDownload(stl, `${tag}-vrstva-${n2}.stl`);
          trackDl(spec, `lecalizuj-vrstva-${n2}`);
        };
      }
    }

    applyLegalizeViewTransform();
  }

  function stopMoldPlayback() {
    if (moldPlayRaf) {
      cancelAnimationFrame(moldPlayRaf);
      moldPlayRaf = 0;
    }
    moldPlayLastTs = 0;
    const playBtn = document.getElementById('mold-play-btn');
    if (playBtn) {
      playBtn.textContent = moldExplodePct >= 99.5 ? '◀ Sestavit' : '▶ Rozebrat';
      playBtn.classList.remove('active');
    }
  }

  function applyMoldViewTransform() {
    if (!moldActive || !moldKit) return;
    const t = Math.max(0, Math.min(1, moldExplodePct / 100));
    const mb = moldKit.moldBbox;
    const midX = (mb.minX + mb.maxX) * 0.5;
    const midY = (mb.minY + mb.maxY) * 0.5;
    const minZ = mb.minZ;

    // Flip whole moldGroup 180° around X when user toggles "Poloha pro lití (dnem nahoru)"
    moldGroup.rotation.x = moldFlipView ? Math.PI : 0;
    moldGroup.position.z = moldFlipView ? (mb.maxZ - minZ) : 0;

    // Single source of truth: sequential, collision-free part-by-part trajectories!
    const ev = evaluateMoldExplodeAt(moldKit.explodePlan, t, { smooth: true });
    for (const ch of moldGroup.children) {
      const role = ch.userData && ch.userData.moldRole;
      if (role === 'part') {
        const off = ev.offsets.get(`part:${ch.userData.partId}`) || [0, 0, 0];
        ch.position.set(-midX + off[0], -midY + off[1], -minZ + off[2]);
      } else if (role === 'pin') {
        const off = ev.offsets.get(`pin:${ch.userData.pinId}`) || [0, 0, 0];
        ch.position.set(-midX + off[0], -midY + off[1], -minZ + off[2]);
      } else if (role === 'ghost') {
        ch.visible = moldShowGhost;
        ch.position.set(-midX, -midY, -minZ);
      }
    }

    const expValEl = document.getElementById('mold-explode-val');
    if (expValEl) expValEl.textContent = `${Math.round(moldExplodePct)} %`;
    const expSl = document.getElementById('mold-explode-slider');
    if (expSl && Number(expSl.value) !== moldExplodePct) expSl.value = String(moldExplodePct);
    const expBtn = document.getElementById('mold-explode-toggle');
    if (expBtn) {
      expBtn.textContent = moldExplodePct > 0 ? '🧲 Složit' : '💥 Rozložit';
      expBtn.classList.toggle('active', moldExplodePct > 0);
    }
    const playBtn = document.getElementById('mold-play-btn');
    if (playBtn && !moldPlayRaf) {
      playBtn.textContent = moldExplodePct >= 99.5 ? '◀ Sestavit' : '▶ Rozebrat';
    }
    const statusEl = document.getElementById('mold-step-status');
    if (statusEl) {
      if (t <= 0.001) {
        statusEl.textContent = `Složeno (0 / ${ev.totalSteps} kroků)`;
      } else if (t >= 0.999) {
        statusEl.textContent = `Rozebráno (${ev.totalSteps} / ${ev.totalSteps} kroků) · bez kolizí ✓`;
      } else if (ev.activeStep) {
        const st = ev.activeStep;
        const cleanLbl = st.label.replace(/\s*\(díl \d+\)$/, '');
        statusEl.textContent = `Krok ${st.stepNumber}/${ev.totalSteps}: ${cleanLbl} (${st.pullLabel})`;
      } else {
        statusEl.textContent = `Krok ${ev.completedCount}/${ev.totalSteps} dokončen`;
      }
    }
    document.querySelectorAll('#mold-pins-info [data-mold-step-idx]').forEach(chip => {
      const idx = Number(chip.dataset.moldStepIdx);
      const isActive = idx === ev.activeStepIdx;
      const isDone = idx < ev.completedCount;
      chip.style.borderColor = isActive ? '#4ecdc4' : (isDone ? 'rgba(78,205,196,.45)' : '');
      chip.style.background = isActive ? 'rgba(78,205,196,.18)' : '';
    });
  }

  function syncMoldControlsUI() {
    const allowed = isMoldScaleAllowed(state.scaleDenom);
    if (!allowed) moldActive = false;
    syncViewModeToggleUI();
    const tip = 'funguje pouze od měřítka 1:48 a výše';
    const btnM = document.getElementById('btn-mold');
    const btnMWrap = document.getElementById('btn-mold-wrap');
    if (btnM) {
      btnM.disabled = !allowed;
      btnM.classList.toggle('active', moldActive);
      btnM.title = tip;
    }
    if (btnMWrap) {
      btnMWrap.classList.toggle('is-disabled', !allowed);
      btnMWrap.title = tip;
    }
    document.querySelectorAll('[data-moldsplit]').forEach(b => {
      b.classList.toggle('active', b.dataset.moldsplit === moldOpts.splitAxis);
    });
    const wallSl = document.getElementById('mold-wall-slider');
    const wallVal = document.getElementById('mold-wall-val');
    if (wallSl) wallSl.value = moldOpts.wallMm.toFixed(1);
    if (wallVal) wallVal.textContent = `${moldOpts.wallMm.toFixed(1).replace('.', ',')} mm`;
    const clrSl = document.getElementById('mold-clear-slider');
    const clrVal = document.getElementById('mold-clear-val');
    if (clrSl) clrSl.value = moldOpts.clearanceMm.toFixed(2);
    if (clrVal) clrVal.textContent = `${moldOpts.clearanceMm.toFixed(2).replace('.', ',')} mm`;
    const expSl = document.getElementById('mold-explode-slider');
    if (expSl) expSl.value = String(moldExplodePct);
    const pChk = document.getElementById('mold-include-pins');
    if (pChk) pChk.checked = moldOpts.includePins;
    const gChk = document.getElementById('mold-include-grass');
    if (gChk) gChk.checked = moldOpts.includeGrass;
    const peChk = document.getElementById('mold-include-periscopes');
    if (peChk) peChk.checked = moldOpts.includePeriscopes;
    const lfWrap = document.getElementById('mold-lower-floor-wrap');
    const lfChk = document.getElementById('mold-include-lower-floor');
    const supportsLowerFloor = hasMoldSubterraneanLowerFloor(currentBuild && currentBuild.spec);
    if (lfWrap) lfWrap.style.display = supportsLowerFloor ? 'inline-flex' : 'none';
    if (lfChk) lfChk.checked = moldOpts.includeLowerFloor;
    const ghChk = document.getElementById('mold-show-ghost');
    if (ghChk) ghChk.checked = moldShowGhost;
    const flChk = document.getElementById('mold-flip-view');
    if (flChk) flChk.checked = moldFlipView;
  }

  async function rebuildMoldSceneAndUI() {
    syncMoldControlsUI();
    const panelM = document.getElementById('mold-panel');
    const statsEl = document.getElementById('mold-stats');
    const pinsInfoEl = document.getElementById('mold-pins-info');
    const dlBox = document.getElementById('mold-downloads');

    const roofBtns = document.getElementById('roof-view-controls');
    const upperBtns = document.getElementById('upper-floor-controls');
    const armorBtns = document.getElementById('armor-view-controls');
    const embrBtns = document.getElementById('embrasure-view-controls');
    if (moldActive || legalizeActive) {
      if (roofBtns) roofBtns.style.display = 'none';
      if (upperBtns) upperBtns.style.display = 'none';
      if (armorBtns) armorBtns.style.display = 'none';
      if (embrBtns) embrBtns.style.display = 'none';
    } else if (currentBuild) {
      const s = currentBuild.spec, p = currentBuild.parts, isI = s.opts.mode === 'interior';
      if (roofBtns) roofBtns.style.display = (isI && Boolean(p.strecha)) ? 'flex' : 'none';
      if (upperBtns) upperBtns.style.display = (isI && Boolean(p.horniPatro)) ? 'flex' : 'none';
      if (armorBtns) armorBtns.style.display = Boolean(p.pancir) ? 'flex' : 'none';
      if (embrBtns) embrBtns.style.display = Boolean(p.embrasures) ? 'flex' : 'none';
    }

    if (!moldActive || !currentBuild) {
      stopMoldPlayback();
      moldReqId++;
      clearGroup(moldGroup);
      moldKit = null;
      meshGroup.visible = !legalizeActive;
      if (panelM) panelM.style.display = 'none';
      return;
    }

    stopMoldPlayback();
    meshGroup.visible = false;
    if (panelM) panelM.style.display = '';
    if (statsEl) statsEl.textContent = '⏳ Generuji rozebíratelnou vícedílnou 3D formu (CSG WASM)…';
    if (dlBox) dlBox.innerHTML = '';

    const reqId = ++moldReqId;
    try {
      const kit = await generateCastingMold(engine, state, moldOpts);
      if (reqId !== moldReqId || !moldActive) return; // stale request
      moldKit = kit;

      clearGroup(moldGroup);
      const addPartMesh = (mb, matOpts, userData) => {
        const pos = mb.toPositionArray(1.0);
        const geom = new THREE.BufferGeometry();
        geom.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        geom.computeVertexNormals();
        const mat = new THREE.MeshStandardMaterial(matOpts);
        const mesh = new THREE.Mesh(geom, mat);
        mesh.userData = userData;
        moldGroup.add(mesh);
      };

      // Render every interlocked mold piece in its distinct color along its physical withdrawal path
      const moldParts = Array.isArray(kit.parts) && kit.parts.length ? kit.parts : [kit.halfA, kit.halfB];
      for (const part of moldParts) {
        addPartMesh(
          part.mesh,
          { color: part.color || 0x4d82a8, roughness: 0.48, metalness: 0.08 },
          {
            moldRole: 'part',
            partId: part.id,
            partRole: part.role,
            pullDir: part.pullDir || [1, 0, 0],
            lPath: part.lPath || null,
            stepOrder: part.stepOrder || 1,
          }
        );
      }

      // Modular stepped embrasure pins (warm amber-gold so steps read clearly!)
      for (const p of kit.pins) {
        addPartMesh(
          p.assembledMesh,
          { color: 0xe5a93c, roughness: 0.36, metalness: 0.16 },
          {
            moldRole: 'pin',
            fireDir: p.fireDir,
            pinId: p.id,
            hostPartId: p.hostPartId || null,
            hostPartWeights: p.hostPartWeights || [],
          }
        );
      }

      // Optional translucent cast preview inside the mold cavity (shows exact castable geometry!)
      addPartMesh(
        kit.castForMoldGhost || kit.bunkerGhost,
        { color: 0xd8eaf6, roughness: 0.35, metalness: 0.02, transparent: true, opacity: 0.40, depthWrite: false },
        { moldRole: 'ghost' }
      );

      applyMoldViewTransform();

      // Stats & extraction-order chips
      const qaOk = moldParts.every(p => p.qa.watertight) && kit.pins.every(p => p.qa.watertight);
      const stratTxt = kit.strategyLabel || (kit.splitAxis === 'x' ? 'X (L/P)' : 'Y (Z/P)');
      if (statsEl) {
        const plaInfo = kit.moldPlaGrams ? ` · forma ~${kit.moldPlaGrams} g PLA` : '';
        const il = kit.interlockStats;
        const lockTxt = il && il.rails > 0
          ? `${il.pegs}× kolík + ${il.rails}× rybina`
          : `${kit.keyCount}× kolík`;
        statsEl.textContent =
          `${kit.moldBbox.w} × ${kit.moldBbox.d} × ${kit.moldBbox.h} mm · ${stratTxt} (${lockTxt}) · ` +
          `dutina ~${kit.bunkerVolumeCm3} ml${plaInfo} · ${kit.pins.length}× čep střílen · ` +
          `${qaOk ? '100% vodotěsné ✓' : '⚠ chyba sítě'} (${kit.buildMs} ms)`;
      }

      if (pinsInfoEl) {
        const partById = new Map(moldParts.map(mp => [mp.id, mp]));
        const pinById = new Map(kit.pins.map(p => [p.id, p]));
        const steps = (kit.explodePlan && kit.explodePlan.steps) || [];
        const chips = [];
        for (const st of steps) {
          const hex = `#${((st.color || 0x4d82a8) >>> 0).toString(16).padStart(6, '0')}`;
          const obj = st.kind === 'pin' ? pinById.get(st.id) : partById.get(st.id);
          const szTxt = obj && obj.sizeMm ? ` ${obj.sizeMm.x}×${obj.sizeMm.y}×${obj.sizeMm.z} mm` : '';
          const cleanLbl = st.label.replace(/\s*\(díl \d+\)$/, '');
          const pullTxt = st.pullLabel ? ` · ${st.pullLabel}` : '';
          chips.push(
            `<span class="legalize-bom-chip" data-mold-step-idx="${st.stepIdx}" style="cursor:pointer" title="Kliknutím zobrazíte dokončení kroku ${st.stepNumber}">` +
            `<i style="display:inline-block;width:9px;height:9px;border-radius:2px;background:${hex};margin-right:5px;vertical-align:middle"></i>` +
            `<strong>${st.stepNumber}. ${esc(cleanLbl)}:</strong>${szTxt}${esc(pullTxt)}</span>`
          );
        }
        const notesArr = [...(kit.notes || []), ...(kit.warnings || [])];
        const warnHtml = notesArr.length
          ? notesArr.map(w => `<div class="warn-item" style="margin-top:6px">ℹ ${esc(w)}</div>`).join('')
          : '';
        pinsInfoEl.innerHTML = `<div class="legalize-bom-group">${chips.join('')}</div>${warnHtml}`;
        pinsInfoEl.querySelectorAll('[data-mold-step-idx]').forEach(chip => {
          chip.onclick = () => {
            if (!moldKit || !moldKit.explodePlan) return;
            stopMoldPlayback();
            const st = moldKit.explodePlan.steps[Number(chip.dataset.moldStepIdx)];
            if (!st) return;
            moldExplodePct = +(st.t1 * 100).toFixed(1);
            applyMoldViewTransform();
          };
        });
        applyMoldViewTransform();
      }

      if (dlBox) {
        const spec = kit.spec;
        const varCode = resolveStatModelCode(spec).toLowerCase().replace(/[^a-z0-9._-]+/g, '-');
        const tag = `${varCode}-1-${spec.scaleDenom}-forma`;
        const partBtnsHtml = moldParts.map((mp, idx) =>
          `<button type="button" class="btn-secondary" data-dl-mold-idx="${idx}">⬇ ${idx + 1}. ${esc(mp.label)} (.stl)</button>`
        ).join('\n          ');
        dlBox.innerHTML = `
          <button type="button" class="btn-primary" id="dl-mold-zip">📦 Stáhnout vše v ZIP (${moldParts.length} dílů formy${kit.pins.length ? ` + ${kit.pins.length}× čep` : ''} + návod)</button>
          ${partBtnsHtml}
          ${kit.pinsPlate ? `<button type="button" class="btn-secondary" id="dl-mold-pins">⬇ Plát čepů střílen (${kit.pins.length} ks, .stl)</button>` : ''}
        `;
        document.getElementById('dl-mold-zip').onclick = () => {
          const zipBytes = buildMoldZip(kit, tag);
          triggerDownload(zipBytes, `${tag}.zip`, 'application/zip');
          trackDl(spec, 'forma-zip');
        };
        dlBox.querySelectorAll('[data-dl-mold-idx]').forEach(btn => {
          btn.onclick = () => {
            const idx = Number(btn.dataset.dlMoldIdx);
            const mp = moldParts[idx];
            if (!mp) return;
            const num = String(idx + 1).padStart(2, '0');
            const stl = exportMoldPartSTL(mp, `rop2stl ${tag} ${num}-${mp.id}`);
            triggerDownload(stl, `${tag}-${num}-${mp.id}.stl`);
            trackDl(spec, `forma-${mp.id}`);
          };
        });
        const pinsBtn = document.getElementById('dl-mold-pins');
        if (pinsBtn) {
          pinsBtn.onclick = () => {
            const stl = exportPinsPlateSTL(kit, `rop2stl ${tag} cepy-plat`);
            if (!stl) return;
            triggerDownload(stl, `${tag}-cepy-strilen-plat.stl`);
            trackDl(spec, 'forma-cepy');
          };
        }
      }
    } catch (err) {
      if (reqId !== moldReqId) return;
      console.error('Mold generation failed:', err);
      if (statsEl) statsEl.textContent = `⚠ Chyba generování formy: ${err && err.message ? err.message : String(err)}`;
    }
  }

  function setCameraPreset(preset) {
    if (!currentBuild) return;
    const s = currentBuild.spec;
    const w = s.dimsMm.wEars;
    const d = s.dimsMm.dTotal;
    const h = s.dimsMm.hTotal;
    const dist = Math.max(w, d, h) * 1.45;
    const midY = h * 0.45;

    if (preset === '3d')     camera.position.set(dist * 0.75, dist * 0.55, (s.frontHeroCamera ? -1 : 1) * dist * 0.85);
    if (preset === 'top')    camera.position.set(0, dist * 1.35, 0.01);
    if (preset === 'rear')   camera.position.set(0, dist * 0.35, dist * 1.15);
    if (preset === 'front')  camera.position.set(0, dist * 0.35, -dist * 1.15);
    if (preset === 'side')   camera.position.set(dist * 1.25, dist * 0.35, 0);
    camera.up.set(0, 1, 0);
    clampOrbitDistance();
    controls?.target.set(0, midY, 0);
    controls?.update();
  }

  function applyRoofMode() {
    if (!currentBuild) return;
    const s = currentBuild.spec;
    const hasUpper = Boolean(horniPatroObj);
    const liftStep = Math.max(22, Math.min(s.dimsMm.hKorpus * 0.78, 60));

    const upperHidden = hasUpper && upperViewMode === 'hidden';
    const upperLift = (hasUpper && upperViewMode === 'open') ? liftStep : 0;

    if (horniPatroObj) {
      horniPatroObj.visible = !upperHidden;
      horniPatroObj.position.z = upperLift;
    }
    if (equipUpperObj) {
      equipUpperObj.visible = !upperHidden;
      equipUpperObj.position.z = upperLift;
    }
    if (doorsGrilleObj) {
      doorsGrilleObj.visible = !upperHidden;
      doorsGrilleObj.position.z = upperLift;
    }

    const roofHidden = upperHidden || roofViewMode === 'hidden';
    const roofLift = upperLift + (roofViewMode === 'open' ? liftStep : 0);
    if (strechaObj) {
      strechaObj.visible = !roofHidden;
      strechaObj.position.z = roofLift;
    }

    if (pancirObj) {
      const armorHidden = (s.opts.mode === 'interior' && roofHidden) || armorViewMode === 'hidden';
      const baseZ = (s.opts.mode === 'interior' && strechaObj) ? strechaObj.position.z : 0;
      pancirObj.visible = !armorHidden;
      pancirObj.position.z = baseZ + (armorViewMode === 'open' ? liftStep * 0.80 : 0);
    }

    if (embrasureObj) {
      const embrHidden = embrasureViewMode === 'hidden';
      const explodeDist = embrasureViewMode === 'open' ? Math.max(18, Math.min(48, s.mmPerM * 0.95)) : 0;
      embrasureObj.visible = !embrHidden;
      for (const ch of embrasureObj.children) {
        const bp = ch.userData.basePos || [0, 0, 0];
        const ed = ch.userData.explodeDir || [0, 0, 0];
        const onUpper = Boolean(ch.userData.attachedToUpper) && hasUpper;
        ch.visible = !embrHidden && (!onUpper || !upperHidden);
        ch.position.set(
          bp[0] + ed[0] * explodeDist,
          bp[1] + ed[1] * explodeDist,
          bp[2] + (onUpper ? upperLift : 0)
        );
      }
    }

    const grassGrp = meshGroup.getObjectByName('grassMound');
    if (grassGrp) grassGrp.visible = (!upperHidden && roofViewMode === 'assembled');

    const expBtn = document.getElementById('btn-explode-3');
    if (expBtn) expBtn.classList.toggle('active', hasUpper && upperViewMode === 'open' && roofViewMode === 'open');
  }

  function applyDimsVisibility() {
    dimsGroup.traverse(o => { o.visible = show3DDims; });
    const btn = document.getElementById('cam-dims');
    if (btn) btn.classList.toggle('active', show3DDims);
  }

  // =====================================================================
  // REBUILD PIPELINE (Spec -> 3D Meshes -> SVG Drawings -> Dimensions Table -> QA)
  // =====================================================================
  function rebuildAll() {
    const spec = engine.computeSpec(state);
    // (Vilda 18.12. 17:02) univerzální pravidlo přesných soketů na čepy (0,2 mm vůle):
    // CSG wasm modul přednačtený v initObjectPage; engine bez něj fallback na plnou střechu.
    currentBuild = engine.buildModel(spec, socketCsg);
    const { parts } = currentBuild;

    // 1. Rebuild 3D meshes
    clearGroup(meshGroup);
    clearGroup(dimsGroup);
    strechaObj = null;
    horniPatroObj = null;
    equipUpperObj = null;
    doorsGrilleObj = null;
    pancirObj = null;
    embrasureObj = null;

    // Center X=0, Y=-dTotal/2 so model sits centered on build plate
    const centerXY = [0, -spec.dimsMm.dTotal / 2];

    if (spec.opts.mode === 'exterior') {
      meshGroup.add(makeThreeGroup(parts.exterior.submeshes, centerXY));
      if (parts.pancir) {
        pancirObj = makeThreeGroup(parts.pancir.submeshes, centerXY);
        meshGroup.add(pancirObj);
      }
      if (parts.embrasures) {
        embrasureObj = makeThreeGroup(parts.embrasures.submeshes, centerXY);
        meshGroup.add(embrasureObj);
      }
      applyRoofMode();
    } else {
      meshGroup.add(makeThreeGroup(parts.korpus.submeshes, centerXY));
      if (parts.equipmentLower) {
        meshGroup.add(makeThreeGroup(parts.equipmentLower.submeshes, centerXY));
      }
      if (parts.horniPatro) {
        horniPatroObj = makeThreeGroup(parts.horniPatro.submeshes, centerXY);
        meshGroup.add(horniPatroObj);
      }
      if (parts.equipment) {
        if (parts.horniPatro) {
          equipUpperObj = makeThreeGroup(parts.equipment.submeshes, centerXY);
          meshGroup.add(equipUpperObj);
        } else {
          meshGroup.add(makeThreeGroup(parts.equipment.submeshes, centerXY));
        }
      }
      if (parts.strecha) {
        strechaObj = makeThreeGroup(parts.strecha.submeshes, centerXY);
        meshGroup.add(strechaObj);
      }
      if (parts.pancir) {
        pancirObj = makeThreeGroup(parts.pancir.submeshes, centerXY);
        meshGroup.add(pancirObj);
      }
      if (parts.embrasures) {
        embrasureObj = makeThreeGroup(parts.embrasures.submeshes, centerXY);
        meshGroup.add(embrasureObj);
      }
      if (parts.doorsGrille) {
        if (parts.horniPatro && !parts.doorsGrille.attachedToLower) {
          doorsGrilleObj = makeThreeGroup(parts.doorsGrille.submeshes, centerXY);
          meshGroup.add(doorsGrilleObj);
        } else {
          meshGroup.add(makeThreeGroup(parts.doorsGrille.submeshes, centerXY));
        }
      }
      applyRoofMode();
    }
    if (parts.poklop) {
      meshGroup.add(makeThreeGroup(parts.poklop.submeshes, centerXY));
    }
    if (parts.grass && !parts.grass.attachedToRoof) {
      const grassGrp = makeThreeGroup(parts.grass.submeshes, centerXY);
      grassGrp.name = 'grassMound';
      meshGroup.add(grassGrp);
    }
    if (parts.mound) {
      const moundGrp = makeThreeGroup(parts.mound.submeshes, centerXY);
      moundGrp.name = 'earthMound';
      meshGroup.add(moundGrp);
    }

    // Adapt ground grid to model size
    const span = Math.max(spec.dimsMm.wEars, spec.dimsMm.dTotal);
    const gridScale = Math.max(0.4, span / 110);
    gridHelper.scale.set(gridScale, 1, gridScale);

    // 3D Dimension Lines
    const hw = spec.dimsMm.wEars / 2;
    const hd = spec.dimsMm.dTotal / 2;
    const sl = spec.variant && spec.variant.slope;
    const hMaxM = (sl && sl.isLomeny) ? sl.hTotalMaxM : spec.dimsM.hTotal;
    const hTot = +(hMaxM * spec.mmPerM).toFixed(1);
    const pad = Math.max(4, span * 0.08);
    addDimLine3D(
      new THREE.Vector3(-hw, hd + pad, 1),
      new THREE.Vector3(+hw, hd + pad, 1),
      `Šířka ${fmtM(spec.dimsM.wEars)} m (${spec.dimsMm.wEars} mm)`
    );
    addDimLine3D(
      new THREE.Vector3(hw + pad, -hd, 1),
      new THREE.Vector3(hw + pad, +hd, 1),
      `Hloubka ${fmtM(spec.dimsM.dTotal)} m (${spec.dimsMm.dTotal} mm)`,
      'lbl lbl-blue'
    );
    addDimLine3D(
      new THREE.Vector3(-hw - pad, -hd, 0),
      new THREE.Vector3(-hw - pad, -hd, hTot),
      `Výška ${fmtM(hMaxM)} m (${hTot} mm)`
    );
    applyDimsVisibility();

    const newSpan = Math.max(spec.dimsMm.wEars, spec.dimsMm.dTotal, spec.dimsMm.hTotal, 1);
    if (!cameraInitialized) {
      setCameraPreset(qp.get('view') || '3d');
      cameraInitialized = true;
      lastOrbitSpan = newSpan;
    } else {
      clampOrbitDistance();
      if (controls && lastOrbitSpan > 0 && Math.abs(newSpan - lastOrbitSpan) / lastOrbitSpan > 0.01) {
        const ratio = newSpan / lastOrbitSpan;
        const offset = camera.position.clone().sub(controls.target).multiplyScalar(ratio);
        controls.target.y = spec.dimsMm.hTotal * 0.45;
        camera.position.copy(controls.target).add(offset);
        controls.update();
      }
      lastOrbitSpan = newSpan;
    }

    // 2. Update QA & Size Readout + Printability Warnings
    updateQAAndDownloads(spec, parts);

    // 3. Update Live SVG Technical Drawings, Dimensions & Dynamic Variant Metadata (unless fullscreen viewer)
    if (!fullscreenViewer) {
      applyObjectMetadata(baseObjData, spec);
      renderDrawings(spec);
      renderDimsTable(spec);
    }

    // 4. Context-aware UI control visibility — hide nonsensical options for active engine/spec/mode
    const isInt = !isCrewEngine && spec.opts.mode === 'interior';
    const hasUpperFloor = isInt && Boolean(parts.horniPatro);
    const hasPancir = !isCrewEngine && Boolean(parts.pancir);
    const hasEmbrasuresPart = !isCrewEngine && Boolean(parts.embrasures);
    const hasEmbrModel = !isCrewEngine && Boolean((spec.embrasures && spec.embrasures.length > 0) || spec.embrasure || (spec.slits && spec.slits.length > 0));
    const hasChute = !isCrewEngine && Boolean(spec.grenadeChute || (spec.cfg && spec.cfg.grenadeChute) || (spec.chutes && spec.chutes.length > 0));
    const hasCoolingGrooves = isInt && Boolean(spec.coolingGrooves && spec.coolingGrooves.length > 0);
    const hasPeriscopes = !isCrewEngine && Boolean(
      (spec.periscopes && spec.periscopes.length > 0)
      || (spec.vents && spec.vents.length > 0)
      || (spec.cfg && spec.cfg.vents && spec.cfg.vents.length > 0)
    );
    const hasCurb = !isCrewEngine && !(
      engine.id === 'lo36'
      || engine.id === 'lo37-c'
      || (engine.id === 'to-tvrz' && spec.tvrzObject === 'zvon')
      || Boolean(spec.cfg && spec.cfg.steppedUpperTier)
      || (engine.id === 'lo37-atyp' && !['A-sikmy', 'A-dvoupatrovy', 'A-160X', 'K-pozorovatelna'].includes(spec.atypType))
    );
    const hasPins = isInt && spec.tvrzObject !== 'zvon' && Boolean(parts.strecha);
    const hasDoorsSupport = isInt && Boolean(
      spec.doorsRecommended
      || ['lo37-a', 'lo37-b', 'lo37-d', 'lo37-e'].includes(engine.id)
      || (engine.id === 'lo37-atyp' && spec.atypType === 'A-sikmy')
    );
    const hasMoundSupport = !isCrewEngine && spec.tvrzObject !== 'zvon';
    const hasMoundTex = hasMoundSupport && (Boolean(state.details.grassMound) || Boolean(state.details.earthMound));
    const hasMinWall = !isCrewEngine && (['lo37-a', 'lo37-b', 'lo37-c', 'lo37-d', 'lo37-e'].includes(engine.id) || spec.provedeni === 'N' || spec.grade === 'I');
    const hasVentilator = isInt && !['lo37-c', 'lo36', 'to-konkretni', 'to-tvrz'].includes(engine.id)
      && !(engine.id === 'lo37-atyp' && ['C-180', 'H-bs2'].includes(spec.atypType));
    const hasLining = isInt && (
      ['lo37-a', 'lo37-b', 'lo37-c', 'lo37-d', 'lo37-e'].includes(engine.id)
      || (engine.id === 'lo37-atyp' && ['A-sikmy', 'A-dvoupatrovy', 'A-160X', 'K-pozorovatelna'].includes(spec.atypType))
    );
    const hasCrates = isInt && engine.id !== 'lo37-c' && spec.tvrzObject !== 'zvon';
    const hasCrew = isInt && Boolean((spec.crew && spec.crew.positions && spec.crew.positions.length > 0) || spec.tvrzObject === 'zvon');
    const isTOEngine = !isCrewEngine && ['to-srub', 'to-konkretni', 'to-tvrz'].includes(engine.id) && spec.tvrzObject !== 'zvon';
    const supportsSepEmbr = hasEmbrModel
      && engine.id !== 'lo36'
      && !(engine.id === 'to-tvrz' && (spec.tvrzObject === 'zvon' || spec.tvrzObject === 'vez-ro'))
      && !(engine.id === 'lo37-atyp' && spec.atypType === 'C-180');
    const sepEmbrAllowed = supportsSepEmbr && isSeparateEmbrasuresScaleAllowed(spec.scaleDenom);

    const setShown = (id, show, displayVal = '') => {
      const el = document.getElementById(id);
      if (el) el.style.display = show ? displayVal : 'none';
    };

    setShown('mode-group', !isCrewEngine);
    setShown('btn-legalize-wrap', !isCrewEngine, 'inline-flex');
    setShown('btn-mold-wrap', !isCrewEngine, 'inline-flex');
    setShown('lego-studs-wrap', !isCrewEngine);
    setShown('det-grass-wrap', !isCrewEngine);
    setShown('det-crew-accessory-wrap', isCrewEngine);
    const accLbl = document.getElementById('det-crew-accessory-label');
    if (accLbl && isCrewEngine) {
      accLbl.textContent = spec.accessoryNameCz
        ? `Vykreslit příslušenství (${spec.accessoryNameCz})`
        : 'Vykreslit příslušenství';
    }
    const tabPlan = document.querySelector('[data-drawtab="plan"]');
    const tabSec1 = document.querySelector('[data-drawtab="sec1"]');
    const tabSec2 = document.querySelector('[data-drawtab="sec2"]');
    if (tabPlan) tabPlan.textContent = isCrewEngine ? 'Půdorys (shora)' : 'Půdorys horního patra';
    if (tabSec1) tabSec1.textContent = isCrewEngine ? 'Nárys (zpředu)' : 'Podélný řez I–I\'';
    if (tabSec2) tabSec2.textContent = isCrewEngine ? 'Bokorys (z boku)' : 'Příčný řez II–II\'';

    document.querySelectorAll('.interior-only').forEach(el => {
      el.classList.toggle('disabled-group', !isInt);
    });
    const showRoofBtns = isInt && Boolean(parts.strecha);
    setShown('roof-view-controls', showRoofBtns, 'flex');
    setShown('upper-floor-controls', hasUpperFloor, 'flex');
    setShown('armor-view-controls', hasPancir, 'flex');
    setShown('embrasure-view-controls', hasEmbrasuresPart, 'flex');
    setShown('viewer-parts-row', showRoofBtns || hasUpperFloor || hasPancir || hasEmbrasuresPart, 'flex');

    setShown('det-embrasure-wrap', hasEmbrModel);
    setShown('det-chute-wrap', hasChute);
    setShown('det-cooling-grooves-wrap', hasCoolingGrooves);
    setShown('det-periscopes-wrap', hasPeriscopes);
    setShown('det-curb-wrap', hasCurb);
    setShown('det-pins-wrap', hasPins);
    setShown('det-removable-armor-wrap', isTOEngine);
    setShown('det-mound-wrap', hasMoundSupport);
    setShown('det-mound-texture-wrap', hasMoundTex);
    setShown('det-minwall-wrap', hasMinWall);

    const sepEmbrWrap = document.getElementById('det-separate-embrasures-wrap');
    const sepEmbrChk = document.getElementById('det-separate-embrasures');
    const sepEmbrHint = document.getElementById('separate-embrasures-hint');
    if (sepEmbrWrap) {
      sepEmbrWrap.style.display = supportsSepEmbr ? '' : 'none';
      sepEmbrWrap.classList.toggle('disabled-group', !sepEmbrAllowed);
      sepEmbrWrap.title = sepEmbrAllowed
        ? 'Tisk ocelolitinových střílen zvlášť z jiného filamentu (čelem vzhůru na Z=0 bez podpor). Uchycení: vůle 0,20 mm + 4 třecí žebírka + 2 boční 45° západky + zadní doraz.'
        : 'Dostupné pouze od měřítka 1:48 a výše (1:48, 1:35, 1:24…)';
    }
    if (sepEmbrChk) {
      sepEmbrChk.disabled = !sepEmbrAllowed;
      sepEmbrChk.checked = sepEmbrAllowed && Boolean(state.details.separateEmbrasures);
    }
    if (sepEmbrHint) {
      sepEmbrHint.style.display = (sepEmbrAllowed && hasEmbrasuresPart) ? '' : 'none';
    }
    const intModeBtn = document.querySelector('[data-mode="interior"]');
    if (intModeBtn) {
      intModeBtn.textContent = hasUpperFloor
        ? 'Oddělávací patra + střecha (3 díly)'
        : 'Oddělávací střecha + interiér (2 díly)';
    }

    const doorsAllowed = hasDoorsSupport && Boolean(spec.doorsRecommended);
    const doorsChk = document.getElementById('det-doors');
    const doorsWrap = document.getElementById('det-doors-wrap');
    const doorsAngleRow = document.getElementById('door-angle-row');
    if (doorsChk) {
      doorsChk.disabled = !doorsAllowed;
      doorsChk.checked = doorsAllowed && state.details.doorsGrille;
    }
    if (doorsWrap) {
      doorsWrap.style.display = hasDoorsSupport ? '' : 'none';
      doorsWrap.classList.toggle('disabled-group', !doorsAllowed);
      doorsWrap.title = doorsAllowed
        ? 'Otočná vstupní mříž R238 a pancéřové dveře R239 na čepech (export na plocho bez podpor)'
        : 'Dostupné od měřítka 1:100 výše (H0, 1:72, 1:48, 1:35)';
    }
    if (doorsAngleRow) {
      doorsAngleRow.style.display = (doorsAllowed && state.details.doorsGrille) ? 'flex' : 'none';
    }

    // Hide empty sub-blocks inside Section 3
    document.querySelectorAll('#details-group .cfg-subblock').forEach(blk => {
      const hasVisible = Array.from(blk.querySelectorAll('.check-item')).some(it => it.style.display !== 'none');
      blk.style.display = hasVisible ? '' : 'none';
    });

    // Section 4: Interior equipment (hidden completely in exterior mode!)
    setShown('eq-section', isInt);
    setShown('eq-ventilator-wrap', hasVentilator);
    setShown('eq-periscopes-wrap', hasPeriscopes && state.details.periscopes);
    setShown('eq-lining-wrap', hasLining);
    setShown('eq-crates-wrap', hasCrates);
    setShown('eq-crew-wrap', hasCrew);
    const crewBadge = document.getElementById('eq-crew-count-badge');
    if (crewBadge) {
      const nCrew = (spec.crew && spec.crew.positions) ? spec.crew.positions.length : (spec.tvrzObject === 'zvon' ? 1 : 0);
      crewBadge.textContent = nCrew > 0 ? `(${nCrew})` : '';
    }
    const showMergeEq = isInt && Boolean(parts.equipment || parts.equipmentLower);
    const showFlipRoof = isInt && Boolean(parts.strecha);
    setShown('opt-merge-eq-wrap', showMergeEq);
    setShown('opt-flip-roof-wrap', showFlipRoof);
    setShown('eq-export-opts', showMergeEq || showFlipRoof, 'grid');

    const baseGroup = document.getElementById('base-mode-group');
    if (baseGroup) {
      baseGroup.style.display = (state.slopeMode !== 'rovny') ? '' : 'none';
    }
    if (!isEngineA && engine.switchers) {
      for (const sw of engine.switchers) {
        if (sw.showWhen) {
          const grp = document.querySelector(`[data-sw-group="${sw.key}"]`);
          if (grp) grp.style.display = sw.showWhen(state) ? '' : 'none';
        }
      }
    }

    // 5. Update "Legalizuj!" LEČO mode & "Forma" casting mold mode (strictly <= 1:48)
    rebuildLegalizeSceneAndUI();
    rebuildMoldSceneAndUI();
  }

  function updateQAAndDownloads(spec, parts) {
    const qaEl = document.getElementById('qa-summary');
    const warnEl = document.getElementById('print-warnings');
    const dlEl = document.getElementById('stl-downloads');

    const partList = Object.values(parts);
    const allWatertight = partList.every(p => p.qa.watertight && (!p.assembledQa || p.assembledQa.watertight));
    const totalTris = partList.reduce((acc, p) => acc + p.qa.triangles, 0);

    const sl = spec.variant && spec.variant.slope;
    const isLom = Boolean(sl && sl.isLomeny);
    const hDispMm = isLom ? +(sl.hTotalMaxM * spec.mmPerM).toFixed(1) : spec.dimsMm.hTotal;

    if (qaEl) {
      const approxEntries = collectPrintablePartsForMetrics(spec, parts);
      const fastMetrics = computePrintablePartsMetrics(null, approxEntries, spec.mmPerM);
      const fastFmt = formatVolumePill(fastMetrics);
      qaEl.innerHTML = `
        <span class="qa-pill ${allWatertight ? 'qa-ok' : 'qa-err'}">${allWatertight ? '✓ Vodotěsný STL (0 děr)' : '✗ Chyba sítě'}</span>
        <span class="qa-pill">Měřítko <strong>1:${spec.scaleDenom}</strong></span>
        <span class="qa-pill">Rozměr: <strong>${spec.dimsMm.wEars} × ${spec.dimsMm.dTotal} × ${hDispMm} mm</strong></span>
        ${isLom ? `<span class="qa-pill">Svah: <strong>${esc(sl.label)} · ${esc(sl.baseLabel)}</strong></span>` : ''}
        <span class="qa-pill" id="qa-volume-pill" title="${esc(fastFmt.title)}">${fastFmt.html}</span>
        <span class="qa-pill">${totalTris.toLocaleString('cs-CZ')} trojúhelníků</span>
      `;
      scheduleVolumeMetricsUpdate(spec, parts);
    }

    const hf = document.getElementById('hlaseni-form');
    if (hf) hf.dataset.scaleDenom = String(spec.scaleDenom || '');

    if (warnEl) {
      warnEl.innerHTML = spec.warnings.length
        ? spec.warnings.map(w => `<div class="warn-item">⚠ ${esc(w)}</div>`).join('')
        : '';
    }

    if (dlEl) {
      const code = (spec.id || 'a-180').replace('-', '');
      const baseTag = (isLom && sl.steppedBase) ? '-stup' : '';
      const slopeTag = isLom ? `-${sl.shortCode}${baseTag}` : '';
      const slopeHdr = isLom ? ` ${sl.shortCode.toUpperCase()}${sl.steppedBase ? ' STEP' : ''}` : '';
      const varId = `${(spec.variant && spec.variant.id) || 'A-180'}${slopeHdr}`;
      const tag = `${code}${slopeTag}-${spec.opts.provedeni.toLowerCase()}-1_${spec.scaleDenom}`;
      const hasGrass = Boolean(parts.grass);
      const hasMound = Boolean(parts.mound);
      const hasDoors = Boolean(parts.doorsGrille);
      const hasPoklop = Boolean(parts.poklop);
      const hasPancir = Boolean(parts.pancir);
      const hasEmbrasures = Boolean(parts.embrasures);
      const embrBtnHtml = hasEmbrasures
        ? `<button class="btn-secondary" id="dl-embrasures">⬇ Samostatné střílny STL (${parts.embrasures.count || ''} ks · na plocho čelem vzhůru)</button>`
        : '';
      const hasIntPeris = Boolean(parts.interiorPeriscopes && parts.interiorPeriscopes.mesh);
      const intPeriBtnHtml = hasIntPeris
        ? `<button class="btn-secondary" id="dl-periscopes">⬇ Vnitřní periskopy R246 STL (${parts.interiorPeriscopes.count}× do slotů ve stropnici)</button>`
        : '';
      const hasUpper = Boolean(parts.horniPatro);
      const hasEquipLow = Boolean(parts.equipmentLower);
      if (spec.engine === 'cs-posadka-1938') {
        const hasAcc = Boolean(spec.opts.details && spec.opts.details.crewAccessory && parts.postavicka && parts.prislusenstvi);
        const crewTag = `${code}-1_${spec.scaleDenom}`;
        dlEl.innerHTML = `
          <button class="btn-primary" id="dl-exterior">${hasAcc
            ? `⬇ Stáhnout celek s příslušenstvím STL (${spec.dimsMm.wEars}×${spec.dimsMm.dTotal}×${spec.dimsMm.hTotal} mm)`
            : `⬇ Stáhnout samotnou postavičku STL (${spec.dimsMm.wEars}×${spec.dimsMm.dTotal}×${spec.dimsMm.hTotal} mm)`}</button>
          ${hasAcc ? `<button class="btn-secondary" id="dl-crew-only">⬇ Samotná postavička STL (bez příslušenství)</button>` : ''}
          ${hasAcc ? `<button class="btn-secondary" id="dl-acc-only">⬇ Pouze příslušenství STL (${esc(spec.accessoryNameCz)})</button>` : ''}
        `;
        document.getElementById('dl-exterior').onclick = () => {
          const stl = meshToBinarySTL(parts.exterior.mesh, spec.mmPerM, {
            headerText: `rop2stl ${varId} ${hasAcc ? 'celek' : 'postavicka'} 1:${spec.scaleDenom}`,
          });
          triggerDownload(stl, `${crewTag}-${hasAcc ? 'celek' : 'postavicka'}.stl`);
          trackDl(spec, hasAcc ? 'posadka-celek' : 'posadka-postavicka');
        };
        if (hasAcc) {
          document.getElementById('dl-crew-only').onclick = () => {
            const stl = meshToBinarySTL(parts.postavicka.mesh, spec.mmPerM, {
              headerText: `rop2stl ${varId} postavicka 1:${spec.scaleDenom}`,
            });
            triggerDownload(stl, `${crewTag}-postavicka.stl`);
            trackDl(spec, 'posadka-postavicka');
          };
          document.getElementById('dl-acc-only').onclick = () => {
            const stl = meshToBinarySTL(parts.prislusenstvi.mesh, spec.mmPerM, {
              headerText: `rop2stl ${varId} prislusenstvi 1:${spec.scaleDenom}`,
            });
            triggerDownload(stl, `${crewTag}-prislusenstvi.stl`);
            trackDl(spec, 'posadka-prislusenstvi');
          };
        }
      } else if (spec.opts.mode === 'exterior') {
        dlEl.innerHTML = `
          <button class="btn-primary" id="dl-exterior">⬇ Stáhnout Exteriér STL (1 díl · ${spec.dimsMm.wEars}×${spec.dimsMm.dTotal} mm)</button>
          ${embrBtnHtml}
          ${hasPoklop ? `<button class="btn-secondary" id="dl-poklop">⬇ Ocelový poklop šachty PAO STL (otočný na 2 pantech, na plocho)</button>` : ''}
          ${hasPancir ? `<button class="btn-primary btn-amber" id="dl-pancir">⬇ Stáhnout Pancéřové prvky STL (zvony/kopule)</button>` : ''}
          ${hasGrass ? `<button class="btn-secondary" id="dl-grass">⬇ Stáhnout Zához / tráva STL</button>` : ''}
          ${hasMound ? `<button class="btn-secondary" id="dl-mound">⬇ Stáhnout Násep STL (oblý, samostatný díl)</button>` : ''}
        `;
        document.getElementById('dl-exterior').onclick = () => {
          const stl = meshToBinarySTL(parts.exterior.mesh, spec.mmPerM, {
            headerText: `rop2stl ${varId} ${spec.opts.provedeni} exterior 1:${spec.scaleDenom}`,
          });
          triggerDownload(stl, `${tag}-exterier.stl`);
          trackDl(spec, 'exterier');
        };
      } else if (hasUpper) {
        const hasEquip = Boolean(parts.equipment);
        const hasStrechaP = Boolean(parts.strecha);
        dlEl.innerHTML = `
          <button class="btn-primary" id="dl-korpus">⬇ Stáhnout 1. DOLNÍ PATRO STL${hasEquipLow && mergeEquipmentInKorpus ? ' (+ vybavení)' : ''}</button>
          <button class="btn-primary" id="dl-horni">⬇ Stáhnout 2. HORNÍ PATRO STL${hasDoors ? ' (+ panty)' : ''}${hasEquip && mergeEquipmentInKorpus ? ' (+ výzbroj)' : ''}</button>
          ${hasStrechaP ? `<button class="btn-primary btn-amber" id="dl-strecha">⬇ Stáhnout 3. STROPNICI STL${flipRoofForPrint ? ' (vzhůru nohama)' : ''}</button>` : ''}
          ${embrBtnHtml}
          ${hasPancir ? `<button class="btn-secondary" id="dl-pancir">⬇ Stáhnout Pancéřové prvky STL (zvony/kopule)</button>` : ''}
          ${hasDoors ? `<button class="btn-secondary" id="dl-doors">⬇ Otočná mříž R238 + dveře R239 STL (na plocho)</button>` : ''}
          ${intPeriBtnHtml}
          ${hasEquipLow ? `<button class="btn-secondary" id="dl-equip-low">⬇ Vybavení dolního patra zvlášť (ZIP po dílech)</button>` : ''}
          ${hasEquip ? `<button class="btn-secondary" id="dl-equip">⬇ Výzbroj horního patra zvlášť (ZIP po dílech)</button>` : ''}
          ${hasGrass ? `<button class="btn-secondary" id="dl-grass">⬇ Zához / tráva STL</button>` : ''}
          ${hasMound ? `<button class="btn-secondary" id="dl-mound">⬇ Stáhnout Násep STL (oblý, samostatný díl)</button>` : ''}
        `;
        document.getElementById('dl-korpus').onclick = () => {
          const srcMesh = (hasEquipLow && mergeEquipmentInKorpus && parts.korpus.combinedMesh) ? parts.korpus.combinedMesh : parts.korpus.mesh;
          const stl = meshToBinarySTL(srcMesh, spec.mmPerM, {
            headerText: `rop2stl ${varId} ${spec.opts.provedeni} 1-dolni-patro 1:${spec.scaleDenom}`,
          });
          triggerDownload(stl, `${tag}-1-dolni-patro.stl`);
          trackDl(spec, 'dolni-patro');
        };
        document.getElementById('dl-horni').onclick = () => {
          const srcMesh = (hasEquip && mergeEquipmentInKorpus && parts.horniPatro.combinedMesh) ? parts.horniPatro.combinedMesh : parts.horniPatro.mesh;
          const stl = meshToBinarySTL(srcMesh, spec.mmPerM, {
            headerText: `rop2stl ${varId} ${spec.opts.provedeni} 2-horni-patro 1:${spec.scaleDenom}`,
          });
          triggerDownload(stl, `${tag}-2-horni-patro.stl`);
          trackDl(spec, 'horni-patro');
        };
        if (hasStrechaP) document.getElementById('dl-strecha').onclick = () => {
          const stl = meshToBinarySTL(parts.strecha.mesh, spec.mmPerM, {
            headerText: `rop2stl ${varId} ${spec.opts.provedeni} 3-stropnice 1:${spec.scaleDenom}`,
            flipUpsideDown: flipRoofForPrint,
          });
          triggerDownload(stl, `${tag}-3-stropnice.stl`);
          trackDl(spec, 'strecha');
        };
        if (hasEquipLow) document.getElementById('dl-equip-low').onclick = () => {
          const { zipBytes } = buildEquipmentPartsZip(parts.equipmentLower, {
            varId, provedeni: spec.opts.provedeni, scaleDenom: spec.scaleDenom, section: 'vybaveni-dolni',
          });
          triggerDownload(zipBytes, `${tag}-vybaveni-dolni.zip`);
          trackDl(spec, 'vybaveni-dolni');
        };
        if (hasEquip) document.getElementById('dl-equip').onclick = () => {
          const { zipBytes } = buildEquipmentPartsZip(parts.equipment, {
            varId, provedeni: spec.opts.provedeni, scaleDenom: spec.scaleDenom, section: 'vybaveni-horni',
          });
          triggerDownload(zipBytes, `${tag}-vybaveni-horni.zip`);
          trackDl(spec, 'vybaveni');
        };
      } else {
        const hasEquip = Boolean(parts.equipment);
        const hasStrechaP = Boolean(parts.strecha);
        const podlazi = spec.opts.podlazi || 'vse';
        const podKorpusLabel = podlazi === 'dolni' ? '⬇ Stáhnout Dolní patro STL (čepy nahoře)'
          : podlazi === 'horni' ? '⬇ Stáhnout Bojové patro STL (sazebníky dole)'
          : `⬇ Stáhnout Korpus STL${hasDoors ? ' (+ panty)' : ''}${hasEquip && mergeEquipmentInKorpus ? ' (+ vybavení)' : ''}`;
        dlEl.innerHTML = `
          <button class="btn-primary" id="dl-korpus">${podKorpusLabel}</button>
          ${hasStrechaP ? `<button class="btn-primary btn-amber" id="dl-strecha">⬇ Stáhnout Střecha STL${flipRoofForPrint ? ' (vzhůru nohama)' : ''}</button>` : ''}
          ${embrBtnHtml}
          ${hasPancir ? `<button class="btn-secondary" id="dl-pancir">⬇ Stáhnout Pancéřové prvky STL (zvony/kopule)</button>` : ''}
          ${hasDoors ? `<button class="btn-secondary" id="dl-doors">⬇ Otočná mříž R238 + dveře R239 STL (na plocho)</button>` : ''}
          ${hasPoklop ? `<button class="btn-secondary" id="dl-poklop">⬇ Ocelový poklop šachty PAO STL (otočný na 2 pantech, na plocho)</button>` : ''}
          ${intPeriBtnHtml}
          ${hasEquip ? `<button class="btn-secondary" id="dl-equip">⬇ Vybavení zvlášť (ZIP po dílech)</button>` : ''}
          ${hasGrass ? `<button class="btn-secondary" id="dl-grass">⬇ Zához / tráva STL</button>` : ''}
          ${hasMound ? `<button class="btn-secondary" id="dl-mound">⬇ Stáhnout Násep STL (oblý, samostatný díl)</button>` : ''}
        `;
        document.getElementById('dl-korpus').onclick = () => {
          const srcMesh = (hasEquip && mergeEquipmentInKorpus) ? parts.korpus.combinedMesh : parts.korpus.mesh;
          const podTag = podlazi === 'vse' ? '' : `-${podlazi}-patro`;
          const stl = meshToBinarySTL(srcMesh, spec.mmPerM, {
            headerText: `rop2stl ${varId} ${spec.opts.provedeni} korpus${podTag} 1:${spec.scaleDenom}`,
          });
          triggerDownload(stl, `${tag}${podTag}-korpus.stl`);
          trackDl(spec, 'korpus');
        };
        if (hasStrechaP) document.getElementById('dl-strecha').onclick = () => {
          const stl = meshToBinarySTL(parts.strecha.mesh, spec.mmPerM, {
            headerText: `rop2stl ${varId} ${spec.opts.provedeni} strecha 1:${spec.scaleDenom}`,
            flipUpsideDown: flipRoofForPrint,
          });
          triggerDownload(stl, `${tag}-strecha.stl`);
          trackDl(spec, 'strecha');
        };
        if (hasEquip) {
          document.getElementById('dl-equip').onclick = () => {
            const { zipBytes } = buildEquipmentPartsZip(parts.equipment, {
              varId, provedeni: spec.opts.provedeni, scaleDenom: spec.scaleDenom, section: 'vybaveni',
            });
            triggerDownload(zipBytes, `${tag}-vybaveni.zip`);
            trackDl(spec, 'vybaveni');
          };
        }
      }
      if (hasIntPeris) {
        const pBtn = document.getElementById('dl-periscopes');
        if (pBtn) {
          pBtn.onclick = () => {
            const stl = meshToBinarySTL(parts.interiorPeriscopes.mesh, spec.mmPerM, {
              headerText: `rop2stl ${varId} ${spec.opts.provedeni} periskopy-r246 1:${spec.scaleDenom}`,
            });
            triggerDownload(stl, `${tag}-periskopy-r246.stl`);
            trackDl(spec, 'periskopy');
          };
        }
      }
      if (hasEmbrasures) {
        const eBtn = document.getElementById('dl-embrasures');
        if (eBtn) {
          eBtn.onclick = () => {
            const stl = meshToBinarySTL(parts.embrasures.mesh, spec.mmPerM, {
              headerText: `rop2stl ${varId} ${spec.opts.provedeni} strilny 1:${spec.scaleDenom}`,
            });
            triggerDownload(stl, `${tag}-strilny.stl`);
            trackDl(spec, 'strilny');
          };
        }
      }
      if (hasDoors) {
        const dBtn = document.getElementById('dl-doors');
        if (dBtn) {
          dBtn.onclick = () => {
            const stl = meshToBinarySTL(parts.doorsGrille.mesh, spec.mmPerM, {
              headerText: `rop2stl ${varId} ${spec.opts.provedeni} mriz-dvere 1:${spec.scaleDenom}`,
            });
            triggerDownload(stl, `${tag}-mriz-dvere.stl`);
            trackDl(spec, 'mriz-dvere');
          };
        }
      }
      if (hasPoklop) {
        const pkBtn = document.getElementById('dl-poklop');
        if (pkBtn) {
          pkBtn.onclick = () => {
            const stl = meshToBinarySTL(parts.poklop.mesh, spec.mmPerM, {
              headerText: `rop2stl ${varId} poklop-pao 1:${spec.scaleDenom}`,
            });
            triggerDownload(stl, `${tag}-poklop-pao.stl`);
            trackDl(spec, 'poklop');
          };
        }
      }
      if (hasPancir) {
        const pBtn = document.getElementById('dl-pancir');
        if (pBtn) {
          pBtn.onclick = () => {
            const stl = meshToBinarySTL(parts.pancir.mesh, spec.mmPerM, {
              headerText: `rop2stl ${varId} ${spec.opts.provedeni} pancire 1:${spec.scaleDenom}`,
            });
            triggerDownload(stl, `${tag}-pancire.stl`);
            trackDl(spec, 'pancire');
          };
        }
      }
      if (hasGrass) {
        const gBtn = document.getElementById('dl-grass');
        if (gBtn) {
          gBtn.onclick = () => {
            const stl = meshToBinarySTL(parts.grass.mesh, spec.mmPerM, {
              headerText: `rop2stl ${varId} ${spec.opts.provedeni} zahoz 1:${spec.scaleDenom}`,
            });
            triggerDownload(stl, `${tag}-zahoz-trava.stl`);
            trackDl(spec, 'zahoz');
          };
        }
      }
      if (hasMound) {
        const mBtn = document.getElementById('dl-mound');
        if (mBtn) {
          mBtn.onclick = () => {
            const stl = meshToBinarySTL(parts.mound.mesh, spec.mmPerM, {
              headerText: `rop2stl ${varId} ${spec.opts.provedeni} nasep 1:${spec.scaleDenom}`,
            });
            triggerDownload(stl, `${tag}-nasep.stl`);
            trackDl(spec, 'nasep');
          };
        }
      }
    }
  }

  function renderDrawings(spec) {
    const container = document.getElementById('svg-drawings-container');
    if (!container) return;
    const planSvg = engine.renderPlan(spec);
    const planlowBtn = document.querySelector('[data-drawtab="planlow"]');
    const hasLower = typeof engine.renderPlanLower === 'function';
    if (planlowBtn) planlowBtn.hidden = !hasLower;
    if (activeDrawingTab === 'planlow' && !hasLower) activeDrawingTab = 'plan';
    if (activeDrawingTab === 'plan') {
      container.innerHTML = planSvg;
    } else if (activeDrawingTab === 'planlow') {
      container.innerHTML = engine.renderPlanLower(spec);
    } else if (activeDrawingTab === 'sec1') {
      container.innerHTML = engine.renderSec1(spec);
    } else if (activeDrawingTab === 'sec2') {
      container.innerHTML = engine.renderSec2(spec);
    } else {
      const lowSvg = hasLower ? engine.renderPlanLower(spec) : '';
      container.innerHTML = `<div class="all-svgs">${planSvg}${lowSvg}${engine.renderSec1(spec)}${engine.renderSec2(spec)}</div>`;
    }
  }

  function renderDimsTable(spec) {
    const tb = document.getElementById('live-dims-table');
    if (!tb) return;
    const m = spec.dimsM, mm = spec.dimsMm;
    const sl = spec.variant && spec.variant.slope;
    const isLom = Boolean(sl && sl.isLomeny);
    const angleDeg = (spec.variant && spec.variant.angleDeg) || 180;
    const hMaxMm = isLom ? +(sl.hTotalMaxM * spec.mmPerM).toFixed(1) : mm.hTotal;
    if (spec.engine === 'cs-posadka-1938') {
      const figH = Number(spec.figureHeightM || m.hTotal);
      const figHMm = +(figH * spec.mmPerM).toFixed(1);
      const hasAcc = Boolean(spec.opts.details && spec.opts.details.crewAccessory);
      const crewRows = [
        ['Role / postava', spec.roleNameCz || 'Voják ČS armády 1938', '—', '[ČS armáda 1938]'],
        ['Výstroj a výzbroj', 'Stejnokroj vz. 30, střevíce vz. 27, ovinky, opasek + řemení', '—', '[MNO 1938]'],
        ['Příslušenství', hasAcc ? (spec.accessoryNameCz || '—') : 'Vypnuto (samotná postavička)', '—', '[ŘOP2STL]'],
        ['Celková šířka × hloubka', `${fmtM(m.wEars)} × ${fmtM(m.dTotal)} m`, `${mm.wEars} × ${mm.dTotal} mm`, '[3D model]'],
        ['Celková výška sestavy', `${fmtM(m.hTotal)} m`, `${mm.hTotal} mm`, '[3D model]'],
        ['Výška samotné postavy', `${fmtM(figH)} m`, `${figHMm} mm`, '[norma 175 cm]'],
        ['Doporučená měřítka', '1:35 · 1:48 · 1:72 · H0 (1:87)', 'SLA / 0,2 mm tryska FDM', '[modelářství]'],
      ];
      tb.innerHTML = `<tr><th>Parametr</th><th>Reál (1:1)</th><th>Model (1:${spec.scaleDenom})</th><th>Pramen</th></tr>` +
        crewRows.map(([k, v1, v2, src]) =>
          `<tr><td>${k}</td><td class="num">${v1}</td><td class="num" style="color:var(--blue)">${v2}</td><td style="color:var(--text-dim);font-size:.78rem">${src}</td></tr>`
        ).join('');
      return;
    }
    const rows = isEngineA ? [
      ['Celková šířka přes uši', `${fmtM(m.wEars)} m`, `${mm.wEars} mm`, spec.isZ ? '[KST Z výpočet]' : '[DENK 8,70]'],
      ['Šířka hlavního těla', `${fmtM(m.wBody)} m`, `${mm.wBody} mm`, '[KST: 4,65 + 2×stěna]'],
      ['Vnitřní šířka místností', `${fmtM(m.wInt)} m`, `${mm.wInt} mm`, '[KST A140Z: 150+50+65+50+150]'],
      ['Celková hloubka (čelo→týl)', `${fmtM(m.dTotal)} m`, `${mm.dTotal} mm`, spec.isZ ? '[KST A140Z 4,15]' : '[DENK 3,45]'],
      ['Vnitřní hloubka komory', `${fmtM(m.dInt)} m`, `${mm.dInt} mm`, '[DENK & KST 2,15]'],
      ['Tloušťka čelní stěny / uší', `${fmtM(m.tFront)} m`, `${mm.tFront} mm`, spec.isZ ? '[KST Z 1,20]' : '[DENK N 0,80]'],
      ['Boční / týlní stěna', `${fmtM(m.tSide)} / ${fmtM(m.tRear)} m`, `${mm.tSide} / ${mm.tRear} mm`, spec.isZ ? '[KST Z 0,80]' : '[KST/DENK 0,60 / 0,50]'],
      ['Celková výška (bez periskopu)', isLom ? `${fmtM(m.hTotal)} / ${fmtM(sl.hTotalMaxM)} m` : `${fmtM(m.hTotal)} m`, isLom ? `${mm.hTotal} / ${hMaxMm} mm` : `${mm.hTotal} mm`, isLom ? `[KST lomený: +${fmtM(sl.dropM)} m]` : `[KST: ${fmtM(m.hFloor)}+${fmtM(m.hInt)}+${fmtM(m.hRoof)}]`],
      ...(isLom ? [['Svahový skok & základ', `−${fmtM(sl.dropM)} m · 4×25/25 cm · ${sl.baseLabel}`, `${(sl.dropM * spec.mmPerM).toFixed(1)} mm`, '[KST A160Z_ll / A200N_lp]']] : []),
      ['Světlá výška interiéru', `${fmtM(m.hInt)} m`, `${mm.hInt} mm`, '[KST A140Z 2,00]'],
      ['Strop + obruba (zaoblení)', `${fmtM(m.hRoof)} m (r=${Math.round(m.rRoof * 100)} cm)`, `${mm.hRoof} mm`, '[KST Pril-37-detaily-a]'],
      ['Boční střílny R245', `2× osa ${fmtM(1.30)} m (${angleDeg}°)${isLom ? ' · skok 1,00 m' : ''}`, `osa ${(1.30 * spec.mmPerM).toFixed(1)} mm`, '[KST & DENK 60°]'],
      ['Vchod R238 / dveře R239', `${fmtM(m.doorOuterW)}×${fmtM(m.doorOuterH)} m${isLom ? ' (úroveň ±0)' : ''}`, `${mm.doorOuterW}×${mm.doorOuterH} mm`, '[DENK 0,65 & KST 1,60]'],
    ] : [
      ['Celková šířka', `${fmtM(m.wEars)} m`, `${mm.wEars} mm`, '[Denkschrift 1941]'],
      ...(m.wBody !== m.wEars ? [['Šířka hlavního těla', `${fmtM(m.wBody)} m`, `${mm.wBody} mm`, '[Denkschrift 1941]']] : []),
      ['Vnitřní šířka × hloubka', `${fmtM(m.wInt)} × ${fmtM(m.dInt)} m`, `${mm.wInt} × ${mm.dInt} mm`, '[Denkschrift / KST]'],
      ['Celková hloubka', `${fmtM(m.dTotal)} m`, `${mm.dTotal} mm`, '[Denkschrift 1941]'],
      ['Tloušťky stěn (čelo / bok / týl)', `${fmtM(m.tFront)} / ${fmtM(m.tSide)} / ${fmtM(m.tRear)} m`, `${mm.tFront} / ${mm.tSide} / ${mm.tRear} mm`, '[Denkschrift / KST]'],
      ['Celková výška (bez periskopu)', isLom ? `${fmtM(m.hTotal)} / ${fmtM(sl.hTotalMaxM)} m` : `${fmtM(m.hTotal)} m`, isLom ? `${mm.hTotal} / ${hMaxMm} mm` : `${mm.hTotal} mm`, `[${fmtM(m.hFloor)}+${fmtM(m.hInt)}+${fmtM(m.hRoof)} m]`],
      ['Světlá výška interiéru', `${fmtM(m.hInt)} m`, `${mm.hInt} mm`, '[KST]'],
      ['Strop / střecha', spec.isCorrugated ? `Obloukový vlnitý plech (+${Math.round(m.archRise * 100)} cm oblouk)` : `${fmtM(m.hRoof)} m (r=${Math.round(m.rRoof * 100)} cm)`, `${mm.hRoof} mm`, spec.isCorrugated ? '[ŘOP 1937 / ropiky.net]' : '[KST]'],
      ['Vchod', spec.engine === 'lo37-c' ? `Otevřená šachta se 4 schody (${fmtM(m.doorOuterW)}×${fmtM(m.doorOuterH)} m, bez dveří)` : (spec.tvrzObject === 'vchodovy' ? `Vjezdový portál ${fmtM(m.doorOuterW)} × ${fmtM(m.doorOuterH)} m` : `${fmtM(m.doorOuterW)} × ${fmtM(m.doorOuterH)} m`), `${mm.doorOuterW} × ${mm.doorOuterH} mm`, '[Denkschrift / ŘOP]'],
    ];
    tb.innerHTML = `<tr><th>Parametr</th><th>Reál (1:1)</th><th>Model (1:${spec.scaleDenom})</th><th>Pramen</th></tr>` +
      rows.map(([k, v1, v2, src]) =>
        `<tr><td>${k}</td><td class="num">${v1}</td><td class="num" style="color:var(--blue)">${v2}</td><td style="color:var(--text-dim);font-size:.78rem">${src}</td></tr>`
      ).join('');
  }

  // =====================================================================
  // WIRE UP CONTROLS
  // =====================================================================
  const scalePresetBox = document.getElementById('scale-presets');
  const customScaleInp = document.getElementById('scale-custom');

  function syncScaleUI() {
    if (customScaleInp) customScaleInp.value = state.scaleDenom;
    if (scalePresetBox) {
      scalePresetBox.querySelectorAll('button').forEach(b => {
        b.classList.toggle('active', Number(b.dataset.denom) === state.scaleDenom);
      });
    }
  }

  if (scalePresetBox) {
    scalePresetBox.innerHTML = SCALE_PRESETS.map(p =>
      `<button type="button" data-denom="${p.denom}">${p.label}</button>`
    ).join('');
    scalePresetBox.querySelectorAll('button').forEach(btn => {
      btn.onclick = () => {
        state.scaleDenom = Number(btn.dataset.denom);
        if (state.scaleDenom > 100) state.details.doorsGrille = false;
        syncScaleUI();
        rebuildAll();
      };
    });
  }
  if (customScaleInp) {
    customScaleInp.addEventListener('change', () => {
      const v = Number(customScaleInp.value);
      if (v >= 5 && v <= 1000) {
        state.scaleDenom = v;
        if (state.scaleDenom > 100) state.details.doorsGrille = false;
        syncScaleUI();
        rebuildAll();
      }
    });
  }
  syncScaleUI();

  // Angle variant (A-120 .. A-220)
  document.querySelectorAll('[data-angle]').forEach(btn => {
    btn.classList.toggle('active', Number(btn.dataset.angle) === state.angleDeg);
    btn.onclick = async () => {
      const nextAngle = Number(btn.dataset.angle);
      if (!Number.isFinite(nextAngle)) return;
      state.angleDeg = nextAngle;
      document.querySelectorAll('[data-angle]').forEach(b => b.classList.toggle('active', b === btn));
      syncUrlParams();
      rebuildAll();
      const nextData = await loadObjectData(`a-${nextAngle}`);
      if (nextData) {
        baseObjData = nextData;
        applyObjectMetadata(baseObjData, currentBuild ? currentBuild.spec : null);
      }
    };
  });

  // Resistance (N / Z)
  document.querySelectorAll('[data-prov]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.prov === state.provedeni);
    btn.onclick = () => {
      state.provedeni = btn.dataset.prov;
      document.querySelectorAll('[data-prov]').forEach(b => b.classList.toggle('active', b === btn));
      syncUrlParams();
      rebuildAll();
    };
  });

  // Slope mode (rovný / lomený levý ll / lomený pravý lp)
  document.querySelectorAll('[data-slope]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.slope === state.slopeMode);
    btn.onclick = () => {
      state.slopeMode = btn.dataset.slope;
      document.querySelectorAll('[data-slope]').forEach(b => b.classList.toggle('active', b === btn));
      syncUrlParams();
      rebuildAll();
    };
  });

  // Base mode for lomený (jednotný základ Z=0 vs stupňovitý základ do svahu)
  document.querySelectorAll('[data-base]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.base === state.baseMode);
    btn.onclick = () => {
      state.baseMode = btn.dataset.base;
      document.querySelectorAll('[data-base]').forEach(b => b.classList.toggle('active', b === btn));
      syncUrlParams();
      rebuildAll();
    };
  });

  // Model mode (exterior vs interior)
  document.querySelectorAll('[data-mode]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.mode === state.mode);
    btn.onclick = () => {
      state.mode = btn.dataset.mode;
      document.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('active', b === btn));
      rebuildAll();
    };
  });

  // Roof, upper-floor & removable-armor preview positions
  document.querySelectorAll('[data-roofview]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.roofview === roofViewMode);
    btn.onclick = () => {
      roofViewMode = btn.dataset.roofview;
      document.querySelectorAll('[data-roofview]').forEach(b => b.classList.toggle('active', b === btn));
      applyRoofMode();
    };
  });
  document.querySelectorAll('[data-upperview]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.upperview === upperViewMode);
    btn.onclick = () => {
      upperViewMode = btn.dataset.upperview;
      document.querySelectorAll('[data-upperview]').forEach(b => b.classList.toggle('active', b === btn));
      applyRoofMode();
    };
  });
  const explode3Btn = document.getElementById('btn-explode-3');
  if (explode3Btn) {
    explode3Btn.onclick = () => {
      const already = (upperViewMode === 'open' && roofViewMode === 'open');
      upperViewMode = already ? 'assembled' : 'open';
      roofViewMode  = already ? 'assembled' : 'open';
      document.querySelectorAll('[data-upperview]').forEach(b => b.classList.toggle('active', b.dataset.upperview === upperViewMode));
      document.querySelectorAll('[data-roofview]').forEach(b => b.classList.toggle('active', b.dataset.roofview === roofViewMode));
      explode3Btn.classList.toggle('active', !already);
      applyRoofMode();
    };
  }
  document.querySelectorAll('[data-armorview]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.armorview === armorViewMode);
    btn.onclick = () => {
      armorViewMode = btn.dataset.armorview;
      document.querySelectorAll('[data-armorview]').forEach(b => b.classList.toggle('active', b === btn));
      applyRoofMode();
    };
  });
  document.querySelectorAll('[data-embrview]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.embrview === embrasureViewMode);
    btn.onclick = () => {
      embrasureViewMode = btn.dataset.embrview;
      document.querySelectorAll('[data-embrview]').forEach(b => b.classList.toggle('active', b === btn));
      applyRoofMode();
    };
  });

  // Camera buttons
  document.querySelectorAll('[data-cam]').forEach(btn => {
    btn.onclick = () => {
      setCameraPreset(btn.dataset.cam);
      document.querySelectorAll('[data-cam]').forEach(b => b.classList.toggle('active', b === btn));
    };
  });
  const dimsBtn = document.getElementById('cam-dims');
  if (dimsBtn) {
    dimsBtn.onclick = () => {
      show3DDims = !show3DDims;
      applyDimsVisibility();
    };
  }
  const wideBtn = document.getElementById('btn-wide-viewer');
  if (wideBtn) {
    wideBtn.onclick = () => {
      const isWide = document.body.classList.toggle('viewer-wide');
      wideBtn.classList.toggle('active', isWide);
      wideBtn.textContent = isWide ? '⤡ Normální šířka' : '⤢ Celá šířka';
      wideBtn.title = isWide
        ? 'Vrátit 3D prohlížeč do standardního dvousloupcového rozložení'
        : 'Zvětšit 3D prohlížeč na celou šířku stránky';
      onResize();
    };
  }

  // 3-way mode toggle: "3D model" (default) / "Lečalizuj!" / "Forma"
  const model3dBtn = document.getElementById('btn-model-3d');
  if (model3dBtn) {
    model3dBtn.onclick = () => {
      if (!legalizeActive && !moldActive) return;
      legalizeActive = false;
      moldActive = false;
      rebuildMoldSceneAndUI();
      rebuildLegalizeSceneAndUI();
    };
  }

  // "Legalizuj!" toolbar & panel controls (all scales <= 1:48, incl. custom)
  const legBtn = document.getElementById('btn-legalize');
  if (legBtn) {
    legBtn.onclick = () => {
      if (!isLegalizeScaleAllowed(state.scaleDenom) || legalizeActive) return;
      legalizeActive = true;
      legalizeLayerMax = 999; // default to showing all layers
      if (moldActive) {
        moldActive = false;
        rebuildMoldSceneAndUI();
      }
      rebuildLegalizeSceneAndUI();
    };
  }
  const legExitBtn = document.getElementById('btn-legalize-exit');
  if (legExitBtn) {
    legExitBtn.onclick = () => {
      legalizeActive = false;
      rebuildLegalizeSceneAndUI();
    };
  }
  document.querySelectorAll('[data-legmode]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.legmode === legalizeMode);
    btn.onclick = () => {
      const m = btn.dataset.legmode === 'slice' ? 'slice' : 'bricks';
      if (legalizeMode === m) return;
      legalizeMode = m;
      legalizeLayerMax = 999;
      rebuildLegalizeSceneAndUI();
    };
  });
  const legLayerSlider = document.getElementById('leg-layer-slider');
  if (legLayerSlider) {
    legLayerSlider.addEventListener('input', () => {
      legalizeLayerMax = Math.max(1, Number(legLayerSlider.value) || 1);
      applyLegalizeViewTransform();
    });
  }
  const legPrevBtn = document.getElementById('leg-layer-prev');
  if (legPrevBtn) {
    legPrevBtn.onclick = () => {
      if (!legalizeKit) return;
      legalizeLayerMax = Math.max(1, legalizeLayerMax - 1);
      if (legLayerSlider) legLayerSlider.value = String(legalizeLayerMax);
      applyLegalizeViewTransform();
    };
  }
  const legNextBtn = document.getElementById('leg-layer-next');
  if (legNextBtn) {
    legNextBtn.onclick = () => {
      if (!legalizeKit) return;
      const maxL = legalizeKit.mode === 'slice' ? legalizeKit.nLayers : legalizeKit.grid.nz;
      legalizeLayerMax = Math.min(maxL, legalizeLayerMax + 1);
      if (legLayerSlider) legLayerSlider.value = String(legalizeLayerMax);
      applyLegalizeViewTransform();
    };
  }
  const legExplodeSlider = document.getElementById('leg-explode-slider');
  if (legExplodeSlider) {
    legExplodeSlider.addEventListener('input', () => {
      legalizeExplodePct = Number(legExplodeSlider.value) || 0;
      applyLegalizeViewTransform();
    });
  }
  const legExplodeToggle = document.getElementById('leg-explode-toggle');
  if (legExplodeToggle) {
    legExplodeToggle.onclick = () => {
      legalizeExplodePct = legalizeExplodePct > 0 ? 0 : 55;
      if (legExplodeSlider) legExplodeSlider.value = String(legalizeExplodePct);
      applyLegalizeViewTransform();
    };
  }
  const legDistinctChk = document.getElementById('leg-distinct-colors');
  if (legDistinctChk) {
    legDistinctChk.checked = legalizeDistinctColors;
    legDistinctChk.addEventListener('change', () => {
      legalizeDistinctColors = legDistinctChk.checked;
      rebuildLegalizeSceneAndUI();
    });
  }

  // LEGO shrinkage-compensation sliders (stud & anti-stud diameters, 4.50..5.50 mm step 0.05 mm) + calibration plate
  const legStudSlider = document.getElementById('leg-stud-slider');
  const legStudVal    = document.getElementById('leg-stud-val');
  const legSockSlider = document.getElementById('leg-sock-slider');
  const legSockVal    = document.getElementById('leg-sock-val');
  const legTolHint    = document.getElementById('leg-tol-hint');
  const legTolReset   = document.getElementById('leg-tol-reset');
  const legCalibBtn   = document.getElementById('btn-leg-calib');

  const syncLegoTolUI = () => {
    const fCz = v => `${v.toFixed(2).replace('.', ',')} mm`;
    if (legStudSlider) legStudSlider.value = legalizeStudDiamMm.toFixed(2);
    if (legStudVal)    legStudVal.textContent = fCz(legalizeStudDiamMm);
    if (legSockSlider) legSockSlider.value = legalizeSockDiamMm.toFixed(2);
    if (legSockVal)    legSockVal.textContent = fCz(legalizeSockDiamMm);
    if (legoRoofStudsChk) legoRoofStudsChk.checked = !!legoRoofStuds;
    if (legTolHint) {
      const diff = +(legalizeSockDiamMm - legalizeStudDiamMm).toFixed(2);
      const sign = diff >= 0 ? '+' : '−';
      const absStr = Math.abs(diff).toFixed(2).replace('.', ',');
      legTolHint.textContent = `Kompenzace smršťování · vůle spoje (dírka − čuplík): ${sign}${absStr} mm` +
        (diff <= 0 ? ' (těsný/přesahový spoj)' : '');
      legTolHint.style.color = diff <= 0 ? '#f6ce74' : 'var(--text-dim)';
    }
  };
  const saveLegoTol = () => {
    try {
      window.localStorage.setItem('rop2stl_lego_stud_mm_v2', legalizeStudDiamMm.toFixed(2));
      window.localStorage.setItem('rop2stl_lego_sock_mm_v2', legalizeSockDiamMm.toFixed(2));
    } catch (_) {}
  };
  const applyLegoTolChange = (fromInputEvent) => {
    const next = normalizeLegoFit({
      studDiamMm: legStudSlider ? legStudSlider.value : legalizeStudDiamMm,
      sockDiamMm: legSockSlider ? legSockSlider.value : legalizeSockDiamMm,
    });
    legalizeStudDiamMm = next.studDiamMm;
    legalizeSockDiamMm = next.sockDiamMm;
    syncLegoTolUI();
    saveLegoTol();
    if (!legalizeActive || !legalizeKit) return;
    // In Mode 1 (bricks), swap shared BufferGeometries live in <10 ms without re-voxelizing!
    if (legalizeKit.mode === 'bricks') {
      legalizeKit.studDiamMm = legalizeStudDiamMm;
      legalizeKit.sockDiamMm = legalizeSockDiamMm;
      for (const ch of legalizeGroup.children) {
        if (ch.userData && ch.userData.brick) {
          ch.geometry = getSharedBrickGeom(ch.userData.brick);
        }
      }
      const statsEl = document.getElementById('legalize-stats');
      if (statsEl) {
        statsEl.textContent = formatLegalizeStatsText(legalizeKit);
      }
      return;
    }
    // In Mode 2 (exact slice), re-slice on slider release (change) to keep dragging silky smooth
    if (!fromInputEvent) {
      rebuildLegalizeSceneAndUI();
    }
  };
  syncLegoTolUI();
  if (legStudSlider) {
    legStudSlider.addEventListener('input',  () => applyLegoTolChange(true));
    legStudSlider.addEventListener('change', () => applyLegoTolChange(false));
  }
  if (legSockSlider) {
    legSockSlider.addEventListener('input',  () => applyLegoTolChange(true));
    legSockSlider.addEventListener('change', () => applyLegoTolChange(false));
  }
  if (legoRoofStudsChk) {
    legoRoofStudsChk.checked = legoRoofStudsInit;
    legoRoofStudsChk.addEventListener('change', () => {
      legoRoofStuds = legoRoofStudsChk.checked;
      rebuildLegalizeSceneAndUI();
    });
  }
  if (legTolReset) {
    legTolReset.onclick = () => {
      legalizeStudDiamMm = LEGO_STUD_DIAM_DEFAULT;
      legalizeSockDiamMm = LEGO_SOCK_DIAM_DEFAULT;
      syncLegoTolUI();
      saveLegoTol();
      if (legalizeActive) rebuildLegalizeSceneAndUI();
    };
  }
  if (legCalibBtn) {
    legCalibBtn.onclick = () => {
      const plate = buildLegoCalibrationPlateMm();
      const stl = meshToBinarySTL(plate.mesh, 1.0, {
        headerText: `rop2stl LECO calibration plate 2x2 studs+antistuds 4.5-5.5mm (${plate.count} pcs, h=3.2mm)`,
      });
      triggerDownload(stl, 'rop2stl-leco-kalibracni-sada-4_5-5_5mm.stl');
      if (currentBuild && currentBuild.spec) trackDl(currentBuild.spec, 'lecalizuj-kalibrace');
    };
  }

  // "Forma na odlévání" toolbar & panel controls (all scales <= 1:48, incl. custom)
  const moldBtn = document.getElementById('btn-mold');
  if (moldBtn) {
    moldBtn.onclick = () => {
      if (!isMoldScaleAllowed(state.scaleDenom) || moldActive) return;
      moldActive = true;
      if (legalizeActive) {
        legalizeActive = false;
        rebuildLegalizeSceneAndUI();
      }
      rebuildMoldSceneAndUI();
    };
  }
  const moldExitBtn = document.getElementById('btn-mold-exit');
  if (moldExitBtn) {
    moldExitBtn.onclick = () => {
      moldActive = false;
      rebuildMoldSceneAndUI();
    };
  }
  document.querySelectorAll('[data-moldsplit]').forEach(btn => {
    btn.onclick = () => {
      const ax = btn.dataset.moldsplit === 'x' ? 'x' : (btn.dataset.moldsplit === 'y' ? 'y' : 'auto');
      if (moldOpts.splitAxis === ax) return;
      moldOpts.splitAxis = ax;
      rebuildMoldSceneAndUI();
    };
  });
  const moldExplodeSlider = document.getElementById('mold-explode-slider');
  if (moldExplodeSlider) {
    moldExplodeSlider.addEventListener('input', () => {
      stopMoldPlayback();
      moldExplodePct = Number(moldExplodeSlider.value) || 0;
      applyMoldViewTransform();
    });
  }
  const moldStepPrev = document.getElementById('mold-step-prev');
  if (moldStepPrev) {
    moldStepPrev.onclick = () => {
      if (!moldKit || !moldKit.explodePlan) return;
      stopMoldPlayback();
      const stops = [0, ...moldKit.explodePlan.steps.map(s => +(s.t1 * 100).toFixed(2))];
      const cur = moldExplodePct;
      let prev = 0;
      for (const p of stops) { if (p < cur - 0.6) prev = p; }
      moldExplodePct = prev;
      applyMoldViewTransform();
    };
  }
  const moldStepNext = document.getElementById('mold-step-next');
  if (moldStepNext) {
    moldStepNext.onclick = () => {
      if (!moldKit || !moldKit.explodePlan) return;
      stopMoldPlayback();
      const stops = [0, ...moldKit.explodePlan.steps.map(s => +(s.t1 * 100).toFixed(2))];
      const cur = moldExplodePct;
      let next = 100;
      for (const p of stops) { if (p > cur + 0.6) { next = p; break; } }
      moldExplodePct = next;
      applyMoldViewTransform();
    };
  }
  const moldPlayBtn = document.getElementById('mold-play-btn');
  if (moldPlayBtn) {
    moldPlayBtn.onclick = () => {
      if (!moldActive || !moldKit || !moldKit.explodePlan) return;
      if (moldPlayRaf) {
        stopMoldPlayback();
        return;
      }
      moldPlayDir = moldExplodePct >= 99.5 ? -1 : 1;
      moldPlayLastTs = 0;
      moldPlayBtn.textContent = '⏸ Pauza';
      moldPlayBtn.classList.add('active');
      const totalDurationMs = Math.max(3200, moldKit.explodePlan.totalSteps * 1150);
      const tick = (ts) => {
        if (!moldActive || !moldKit) { stopMoldPlayback(); return; }
        if (!moldPlayLastTs) moldPlayLastTs = ts;
        const dt = Math.min(80, Math.max(0, ts - moldPlayLastTs));
        moldPlayLastTs = ts;
        moldExplodePct = Math.max(0, Math.min(100, moldExplodePct + moldPlayDir * (dt / totalDurationMs) * 100));
        applyMoldViewTransform();
        if ((moldPlayDir > 0 && moldExplodePct >= 100) || (moldPlayDir < 0 && moldExplodePct <= 0)) {
          stopMoldPlayback();
          return;
        }
        moldPlayRaf = requestAnimationFrame(tick);
      };
      moldPlayRaf = requestAnimationFrame(tick);
    };
  }
  const moldExplodeToggle = document.getElementById('mold-explode-toggle');
  if (moldExplodeToggle) {
    moldExplodeToggle.onclick = () => {
      stopMoldPlayback();
      moldExplodePct = moldExplodePct > 0 ? 0 : 100;
      applyMoldViewTransform();
    };
  }
  const moldGhostChk = document.getElementById('mold-show-ghost');
  if (moldGhostChk) {
    moldGhostChk.addEventListener('change', () => {
      moldShowGhost = moldGhostChk.checked;
      applyMoldViewTransform();
    });
  }
  const moldFlipChk = document.getElementById('mold-flip-view');
  if (moldFlipChk) {
    moldFlipChk.addEventListener('change', () => {
      moldFlipView = moldFlipChk.checked;
      applyMoldViewTransform();
    });
  }
  const moldPinsChk = document.getElementById('mold-include-pins');
  if (moldPinsChk) {
    moldPinsChk.addEventListener('change', () => {
      moldOpts.includePins = moldPinsChk.checked;
      rebuildMoldSceneAndUI();
    });
  }
  const moldGrassChk = document.getElementById('mold-include-grass');
  if (moldGrassChk) {
    moldGrassChk.addEventListener('change', () => {
      moldOpts.includeGrass = moldGrassChk.checked;
      rebuildMoldSceneAndUI();
    });
  }
  const moldPeriChk = document.getElementById('mold-include-periscopes');
  if (moldPeriChk) {
    moldPeriChk.addEventListener('change', () => {
      moldOpts.includePeriscopes = moldPeriChk.checked;
      rebuildMoldSceneAndUI();
    });
  }
  const moldLowerFloorChk = document.getElementById('mold-include-lower-floor');
  if (moldLowerFloorChk) {
    moldLowerFloorChk.addEventListener('change', () => {
      moldOpts.includeLowerFloor = moldLowerFloorChk.checked;
      rebuildMoldSceneAndUI();
    });
  }
  const moldWallSlider = document.getElementById('mold-wall-slider');
  if (moldWallSlider) {
    moldWallSlider.addEventListener('input', () => {
      moldOpts.wallMm = Number(moldWallSlider.value) || MOLD_DEFAULTS.wallMm;
      syncMoldControlsUI();
    });
    moldWallSlider.addEventListener('change', () => {
      moldOpts.wallMm = Number(moldWallSlider.value) || MOLD_DEFAULTS.wallMm;
      rebuildMoldSceneAndUI();
    });
  }
  const moldClearSlider = document.getElementById('mold-clear-slider');
  if (moldClearSlider) {
    moldClearSlider.addEventListener('input', () => {
      moldOpts.clearanceMm = Number(moldClearSlider.value) || MOLD_DEFAULTS.clearanceMm;
      syncMoldControlsUI();
    });
    moldClearSlider.addEventListener('change', () => {
      moldOpts.clearanceMm = Number(moldClearSlider.value) || MOLD_DEFAULTS.clearanceMm;
      rebuildMoldSceneAndUI();
    });
  }

  // Detail & equipment checkboxes
  const bindCheck = (id, getter, setter) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.checked = getter();
    el.addEventListener('change', () => { setter(el.checked); rebuildAll(); });
  };
  bindCheck('det-embrasure', () => state.details.embrasureSteps, v => { state.details.embrasureSteps = v; });
  bindCheck('det-separate-embrasures', () => Boolean(state.details.separateEmbrasures), v => { state.details.separateEmbrasures = v; });
  bindCheck('det-chute',     () => state.details.grenadeChute,   v => { state.details.grenadeChute = v; });
  bindCheck('det-cooling-grooves', () => Boolean(state.details.coolingGrooves), v => { state.details.coolingGrooves = v; });
  bindCheck('det-periscopes',() => state.details.periscopes,     v => { state.details.periscopes = v; });
  bindCheck('det-curb',      () => state.details.roofCurb,       v => { state.details.roofCurb = v; });
  bindCheck('det-pins',      () => state.details.roofPins,       v => { state.details.roofPins = v; });
  bindCheck('det-doors',     () => state.details.doorsGrille,    v => {
    state.details.doorsGrille = v;
    if (v && state.grilleOpenDeg === 0 && state.doorOpenDeg === 0) {
      state.grilleOpenDeg = 35;
      state.doorOpenDeg = 45;
      const slG = document.getElementById('grille-angle-slider');
      const lbG = document.getElementById('grille-angle-val');
      const slD = document.getElementById('door-angle-slider');
      const lbD = document.getElementById('door-angle-val');
      if (slG) slG.value = '35'; if (lbG) lbG.textContent = '35°';
      if (slD) slD.value = '45'; if (lbD) lbD.textContent = '45°';
    }
  });
  const grilleSlider = document.getElementById('grille-angle-slider');
  const grilleValEl  = document.getElementById('grille-angle-val');
  if (grilleSlider) {
    grilleSlider.value = String(state.grilleOpenDeg || 0);
    if (grilleValEl) grilleValEl.textContent = `${grilleSlider.value}°`;
    grilleSlider.addEventListener('input', () => {
      state.grilleOpenDeg = Number(grilleSlider.value) || 0;
      if (grilleValEl) grilleValEl.textContent = `${state.grilleOpenDeg}°`;
      rebuildAll();
    });
  }
  const doorSlider = document.getElementById('door-angle-slider');
  const doorValEl  = document.getElementById('door-angle-val');
  if (doorSlider) {
    doorSlider.value = String(state.doorOpenDeg || 0);
    if (doorValEl) doorValEl.textContent = `${doorSlider.value}°`;
    doorSlider.addEventListener('input', () => {
      state.doorOpenDeg = Number(doorSlider.value) || 0;
      if (doorValEl) doorValEl.textContent = `${state.doorOpenDeg}°`;
      rebuildAll();
    });
  }
  bindCheck('det-grass',     () => state.details.grassMound,     v => { state.details.grassMound = v; });
  bindCheck('det-mound',     () => state.details.earthMound,      v => { state.details.earthMound = v; });   // issue #1
  bindCheck('det-mound-texture', () => Boolean(state.details.moundTexture), v => { state.details.moundTexture = v; });
  bindCheck('det-removable-armor', () => state.details.removableArmor, v => { state.details.removableArmor = v; });
  bindCheck('det-crew-accessory', () => state.details.crewAccessory !== false, v => { state.details.crewAccessory = v; });
  bindCheck('lego-studs', () => state.lego, v => { state.lego = v; });
    bindCheck('det-minwall',   () => state.minWallProtect,         v => { state.minWallProtect = v; });

  bindCheck('eq-tables',     () => state.equipment.tables,       v => { state.equipment.tables = v; });
  bindCheck('eq-ventilator', () => state.equipment.ventilator,   v => { state.equipment.ventilator = v; });
  bindCheck('eq-periscopes', () => state.equipment.periscopes !== false, v => { state.equipment.periscopes = v; });
  bindCheck('eq-lining',     () => state.equipment.lining,       v => { state.equipment.lining = v; });
  bindCheck('eq-crates',     () => state.equipment.crates,       v => { state.equipment.crates = v; });
  bindCheck('eq-crew',       () => state.equipment.crew,         v => { state.equipment.crew = v; });
  bindCheck('opt-merge-eq',  () => mergeEquipmentInKorpus,       v => { mergeEquipmentInKorpus = v; });
  bindCheck('opt-flip-roof', () => flipRoofForPrint,             v => { flipRoofForPrint = v; });

  // Drawing tabs & SVG download
  document.querySelectorAll('[data-drawtab]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.drawtab === activeDrawingTab);
    btn.onclick = () => {
      activeDrawingTab = btn.dataset.drawtab;
      document.querySelectorAll('[data-drawtab]').forEach(b => b.classList.toggle('active', b === btn));
      if (currentBuild) renderDrawings(currentBuild.spec);
    };
  });
  const dlSvgBtn = document.getElementById('dl-svg');
  if (dlSvgBtn) {
    dlSvgBtn.onclick = () => {
      if (!currentBuild) return;
      const spec = currentBuild.spec;
      const tab = activeDrawingTab === 'all' ? 'plan' : activeDrawingTab;
      const svgStr = tab === 'plan' ? engine.renderPlan(spec)
                   : tab === 'planlow' ? engine.renderPlanLower(spec)
                   : tab === 'sec1' ? engine.renderSec1(spec)
                   : engine.renderSec2(spec);
      const code = (spec.id || 'a-180').replace('-', '');
      const slSvg = spec.variant && spec.variant.slope;
      const baseSvgTag = (slSvg && slSvg.isLomeny && slSvg.steppedBase) ? '-stup' : '';
      const slopeTag = (slSvg && slSvg.isLomeny) ? `-${slSvg.shortCode}${baseSvgTag}` : '';
      const base = `${code}${slopeTag}-${spec.opts.provedeni.toLowerCase()}-1_${spec.scaleDenom}`;
      triggerDownload(svgStr, `${base}-${tab}.svg`, 'image/svg+xml');
      trackDl(spec, `svg-${tab}`);
    };
  }

  // Resize & render loop
  const onResize = () => {
    const w = Math.max(1, sceneBox.clientWidth);
    const h = Math.max(1, sceneBox.clientHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (renderer) renderer.setSize(w, h);
    labelRenderer.setSize(w, h);
  };
  window.addEventListener('resize', onResize);
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(onResize).observe(sceneBox);
  }

  function animate() {
    if (!renderer) return; // no WebGL: fallback UI stays, render loop not needed
    requestAnimationFrame(animate);
    controls.update();
    renderer.render(scene, camera);
    labelRenderer.render(scene, camera);
  }

  rebuildAll();
  animate();
}

function setText(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val;
}
