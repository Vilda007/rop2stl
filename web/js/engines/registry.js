// registry.js — Unified parametric engine registry for ŘOP2STL (LO vz. 37 A/B/C/D/E + Atypy + LO vz. 36 + TO Srub & Tvrze).
import { computeA180Spec } from '../geometry/lo37-a.js?v=202612120001';
import { buildA180Model } from '../mesh/a180-builder.js?v=202612120001';
import { renderPlanSVG, renderSection1SVG, renderSection2SVG } from '../drawings/svg-a180.js?v=202612120001';

import {
  LO37_C_SWITCHERS, computeLO37CSpec, buildLO37CModel,
  renderLO37CPlanSVG, renderLO37CSection1SVG, renderLO37CSection2SVG,
} from './lo37-c.js?v=202612120001';

import {
  LO37_B_SWITCHERS, computeLO37BSpec, buildLO37BModel,
  renderLO37BPlanSVG, renderLO37BSection1SVG, renderLO37BSection2SVG,
} from './lo37-b.js?v=202612120001';

import {
  LO37_D_SWITCHERS, computeLO37DSpec, buildLO37DModel,
  renderLO37DPlanSVG, renderLO37DSection1SVG, renderLO37DSection2SVG,
} from './lo37-d.js?v=202612120001';

import {
  LO37_E_SWITCHERS, computeLO37ESpec, buildLO37EModel,
  renderLO37EPlanSVG, renderLO37ESection1SVG, renderLO37ESection2SVG,
} from './lo37-e.js?v=202612120001';

import {
  LO36_SWITCHERS, computeLO36Spec, buildLO36Model,
  renderLO36PlanSVG, renderLO36Section1SVG, renderLO36Section2SVG,
} from './lo36.js?v=202612120001';

import {
  LO37_ATYP_SWITCHERS, computeLO37AtypSpec, buildLO37AtypModel,
  renderLO37AtypPlanSVG, renderLO37AtypSection1SVG, renderLO37AtypSection2SVG,
} from './lo37-atyp.js?v=202612120025';

import {
  TO_SRUB_SWITCHERS, computeTOSrubSpec, buildTOSrubModel,
  renderTOSrubPlanSVG, renderTOSrubPlanLowerSVG, renderTOSrubSection1SVG, renderTOSrubSection2SVG,
} from './to-srub.js?v=202612120001';

import {
  TO_TVRZ_SWITCHERS, computeTOTvrzSpec, buildTOTvrzModel,
  renderTOTvrzPlanSVG, renderTOTvrzSection1SVG, renderTOTvrzSection2SVG,
} from './to-tvrz.js?v=202612120001';

import {
  TO_KONKRETNI_SWITCHERS, computeTOKonkretniSpec, buildTOKonkretniModel,
  renderTOKonkretniPlanSVG, renderTOKonkretniSection1SVG, renderTOKonkretniSection2SVG,
} from './to-konkretni.js?v=202612120001';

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
  'lo37-atyp': {
    id: 'lo37-atyp',
    computeSpec: computeLO37AtypSpec,
    buildModel: buildLO37AtypModel,
    renderPlan: renderLO37AtypPlanSVG,
    renderSec1: renderLO37AtypSection1SVG,
    renderSec2: renderLO37AtypSection2SVG,
    switchers: LO37_ATYP_SWITCHERS,
    defaults: { atypType: 'A-sikmy', provedeni: 'N' },
  },
  'to-srub': {
    id: 'to-srub',
    computeSpec: computeTOSrubSpec,
    buildModel: buildTOSrubModel,
    renderPlan: renderTOSrubPlanSVG,
    renderPlanLower: renderTOSrubPlanLowerSVG,
    renderSec1: renderTOSrubSection1SVG,
    renderSec2: renderTOSrubSection2SVG,
    switchers: TO_SRUB_SWITCHERS,
    defaults: { layout: 'oboustranny', odolnost: 'II', zvony: '2z', podlazi: 'vse', scaleDenom: 160 },
  },
  'to-tvrz': {
    id: 'to-tvrz',
    computeSpec: computeTOTvrzSpec,
    buildModel: buildTOTvrzModel,
    renderPlan: renderTOTvrzPlanSVG,
    renderSec1: renderTOTvrzSection1SVG,
    renderSec2: renderTOTvrzSection2SVG,
    switchers: TO_TVRZ_SWITCHERS,
    defaults: { tvrzObject: 'vez-ro', turretPos: 'vysunuta', zvonMount: 's-betonem', scaleDenom: 160 },
  },
  'to-konkretni': {
    id: 'to-konkretni',
    computeSpec: computeTOKonkretniSpec,
    buildModel: buildTOKonkretniModel,
    renderPlan: renderTOKonkretniPlanSVG,
    renderSec1: renderTOKonkretniSection1SVG,
    renderSec2: renderTOKonkretniSection2SVG,
    switchers: TO_KONKRETNI_SWITCHERS,
    defaults: { toObject: 'ts-20', turretPos: 'vysunuta', scaleDenom: 160 },
  },
};

export function getEngine(engineId) {
  return ENGINE_REGISTRY[engineId] || null;
}
