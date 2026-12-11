// registry.js — Unified parametric engine registry for ŘOP2STL (LO vz. 37 A/B/C/D/E + LO vz. 36).
import { computeA180Spec } from '../geometry/lo37-a.js?v=202612110020';
import { buildA180Model } from '../mesh/a180-builder.js?v=202612110020';
import { renderPlanSVG, renderSection1SVG, renderSection2SVG } from '../drawings/svg-a180.js?v=202612110020';

import {
  LO37_C_SWITCHERS, computeLO37CSpec, buildLO37CModel,
  renderLO37CPlanSVG, renderLO37CSection1SVG, renderLO37CSection2SVG,
} from './lo37-c.js?v=202612110800';

import {
  LO37_B_SWITCHERS, computeLO37BSpec, buildLO37BModel,
  renderLO37BPlanSVG, renderLO37BSection1SVG, renderLO37BSection2SVG,
} from './lo37-b.js?v=202612110800';

import {
  LO37_D_SWITCHERS, computeLO37DSpec, buildLO37DModel,
  renderLO37DPlanSVG, renderLO37DSection1SVG, renderLO37DSection2SVG,
} from './lo37-d.js?v=202612110800';

import {
  LO37_E_SWITCHERS, computeLO37ESpec, buildLO37EModel,
  renderLO37EPlanSVG, renderLO37ESection1SVG, renderLO37ESection2SVG,
} from './lo37-e.js?v=202612110800';

import {
  LO36_SWITCHERS, computeLO36Spec, buildLO36Model,
  renderLO36PlanSVG, renderLO36Section1SVG, renderLO36Section2SVG,
} from './lo36.js?v=202612110800';

export const ENGINE_REGISTRY = {
  'lo37-a': {
    id: 'lo37-a',
    computeSpec: computeA180Spec,
    buildModel: buildA180Model,
    renderPlan: renderPlanSVG,
    renderSec1: renderSection1SVG,
    renderSec2: renderSection2SVG,
    switchers: null,
  },
  'lo37-c': {
    id: 'lo37-c',
    computeSpec: computeLO37CSpec,
    buildModel: buildLO37CModel,
    renderPlan: renderLO37CPlanSVG,
    renderSec1: renderLO37CSection1SVG,
    renderSec2: renderLO37CSection2SVG,
    switchers: LO37_C_SWITCHERS,
    defaults: { subVariant: 'C1', roofType: 'plech' },
  },
  'lo37-b': {
    id: 'lo37-b',
    computeSpec: computeLO37BSpec,
    buildModel: buildLO37BModel,
    renderPlan: renderLO37BPlanSVG,
    renderSec1: renderLO37BSection1SVG,
    renderSec2: renderLO37BSection2SVG,
    switchers: LO37_B_SWITCHERS,
    defaults: { side: 'B1', bAngle: 90, provedeni: 'N' },
  },
  'lo37-d': {
    id: 'lo37-d',
    computeSpec: computeLO37DSpec,
    buildModel: buildLO37DModel,
    renderPlan: renderLO37DPlanSVG,
    renderSec1: renderLO37DSection1SVG,
    renderSec2: renderLO37DSection2SVG,
    switchers: LO37_D_SWITCHERS,
    defaults: { side: 'D1', provedeni: 'N' },
  },
  'lo37-e': {
    id: 'lo37-e',
    computeSpec: computeLO37ESpec,
    buildModel: buildLO37EModel,
    renderPlan: renderLO37EPlanSVG,
    renderSec1: renderLO37ESection1SVG,
    renderSec2: renderLO37ESection2SVG,
    switchers: LO37_E_SWITCHERS,
    defaults: { provedeni: 'N' },
  },
  'lo36': {
    id: 'lo36',
    computeSpec: computeLO36Spec,
    buildModel: buildLO36Model,
    renderPlan: renderLO36PlanSVG,
    renderSec1: renderLO36Section1SVG,
    renderSec2: renderLO36Section2SVG,
    switchers: LO36_SWITCHERS,
    defaults: { vz36Type: 'A', grade: 'I' },
  },
};

export function getEngine(engineId) {
  return ENGINE_REGISTRY[engineId] || null;
}
