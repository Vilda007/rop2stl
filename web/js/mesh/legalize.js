// legalize.js — ŘOP2STL fortification adapter for Lečalizuj! Mode 1 (Multi-Part LEČO).
// Generic voxelizer, LEČO part templates, plate packers, and ZIP builder live in ../leco-core/legalize-core.js.

export * from '../leco-core/legalize-core.js?v=LATEST';
import { normalizeMatGroup, legalizeVoxelGroups } from '../leco-core/legalize-core.js?v=LATEST';

function collectStructuralSubmeshes(spec, parts) {
  const groups = { concrete: [], metal: [], grass: [] };
  const addPart = (p, skipGrass = false) => {
    if (!p || !p.submeshes) return;
    for (const sm of p.submeshes) {
      if (!sm.positionsMm || !sm.positionsMm.length) continue;
      if (skipGrass && sm.key === 'grass') continue;
      const g = normalizeMatGroup(sm.key);
      groups[g].push(sm.positionsMm);
    }
  };
  if (spec.opts.mode === 'exterior') {
    addPart(parts.exterior);
    addPart(parts.pancir);
    addPart(parts.grass);
    addPart(parts.mound);
  } else {
    addPart(parts.korpus);
    addPart(parts.horniPatro);
    // Tráva (zához stropnice): enginy ji v interiéru vystavují DVAKRÁT — jako submesh
    // uvnitř strecha PART i jako samostatný parts.grass attachedToRoof. Duplicitní plochy
    // rozdvojí každý ray-hit (toggle ×4 → vždy „venku") a voxelfill tím celý dome zahodí.
    // Proto grass ve strecha přeskočíme, když je k dispozici vlastní parts.grass, a jednou
    // ho přidáme explicitně níže (Vilda 12.12.2026: zához legalizujeme VŽDY).
    addPart(parts.strecha, parts.grass != null);
    addPart(parts.pancir);
    if (parts.grass) addPart(parts.grass);
    addPart(parts.mound);
  }
  return groups;
}

export function legalizeModel(spec, parts, fitOpts = {}) {
  const groups = collectStructuralSubmeshes(spec, parts);
  const periscopeCirclesMm = (spec.opts?.details?.periscopes !== false && Array.isArray(spec.periscopes))
    ? spec.periscopes.map(p => ({
        x: (spec.mirrored ? -p.x : p.x) * spec.mmPerM,
        y: p.y * spec.mmPerM,
        r: Math.max(2.2, p.r * 1.38 * spec.mmPerM),
      }))
    : [];

  return legalizeVoxelGroups(groups, {
    ...fitOpts,
    spec,
    hollowCore: spec.opts.mode === 'exterior',
    periscopeCirclesMm,
    meta: {
      appTitle: 'ŘOP2STL',
      scaleLabel: ` 1:${spec.scaleDenom}`,
      objectLabel: spec.name || spec.id,
      webUrl: 'https://klepeto.kuzelovi.cz/rop/',
    },
  });
}
