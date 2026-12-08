#!/usr/bin/env node
// check-lo37-a-baseline.mjs — deterministický snapshot spec pro A-180 (N/Z) pro diff.
// Použití: node tools/check-lo37-a-baseline.mjs [--save /tmp/lo37-a-baseline2.json] [--compare /tmp/lo37-a-baseline2.json]
import fs from 'node:fs';
import crypto from 'node:crypto';
import { computeA180Spec } from '../web/js/geometry/lo37-a.js';

const CONFIGS = [
  { provedeni: 'N', mode: 'exterior', scaleDenom: 87, angleDeg: 180 },
  { provedeni: 'N', mode: 'interior', scaleDenom: 87, angleDeg: 180 },
  { provedeni: 'Z', mode: 'exterior', scaleDenom: 160, angleDeg: 180 },
  { provedeni: 'Z', mode: 'interior', scaleDenom: 87, angleDeg: 180 },
  { provedeni: 'N', mode: 'interior', scaleDenom: 35, angleDeg: 180 },
];

function serialize(spec) {
  const out = {};
  for (const [k, v] of Object.entries(spec)) {
    if (typeof v === 'function') continue;
    if (k === 'variant') continue; // metadata (frontWingTiltDeg) — hash testuje GEOMETRII, ne popisky
    out[k] = v;
  }
  return out;
}

const report = { configs: [] };
for (const c of CONFIGS) {
  const spec = computeA180Spec({
    ...c,
    details: { embrasureSteps: true, grenadeChute: true, periscopes: true, roofCurb: true, roofPins: true, grassMound: false, doorsGrille: true },
    equipment: { tables: true, ventilator: true, lining: false, crates: false, crew: false },
  });
  const json = JSON.stringify(serialize(spec));
  report.configs.push({
    label: `${c.provedeni}-${c.mode}-1${c.scaleDenom}`,
    hash: crypto.createHash('sha256').update(json).digest('hex'),
    outerRingLen: spec.outerRing.length,
    outerRingHash: crypto.createHash('sha256').update(JSON.stringify(spec.outerRing)).digest('hex'),
    frontWingTiltDeg: spec.variant.frontWingTiltDeg,
  });
}
report.combined = crypto.createHash('sha256')
  .update(report.configs.map((c) => c.hash).join('|')).digest('hex');
const text = JSON.stringify(report, null, 2);

const argv = process.argv.slice(2);
if (argv.includes('--save')) {
  fs.writeFileSync(argv[argv.indexOf('--save') + 1], text);
  console.log('saved:', report.combined);
} else if (argv.includes('--compare')) {
  const old = JSON.parse(fs.readFileSync(argv[argv.indexOf('--compare') + 1], 'utf8'));
  if (old.combined === report.combined) {
    console.log('BASELINE OK (A-180 bit-identicky):', report.combined.slice(0, 16));
  } else {
    console.error('BASELINE DIFF!');
    for (let i = 0; i < Math.max(old.configs.length, report.configs.length); i++) {
      const a = old.configs[i], b = report.configs[i];
      if (!a || !b || a.hash !== b.hash) console.error(`  DIFF: ${a?.label} vs ${b?.label}`);
    }
    process.exit(1);
  }
} else {
  console.log(text);
}
