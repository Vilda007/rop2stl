// svg-a180.js — Technical CAD-style SVG blueprint generator for LO vz. 37 A-180 (v13).
// Reads directly from computeA180Spec(opts) (Single Source of Truth with 3D model!).
// Generates:
//   1. renderPlanSVG(spec)     — Půdorys (čelo NAHOŘE, týl DOLE, 5-stupňové střílny, 4 čepy, skluz C + poklop)
//   2. renderSection1SVG(spec) — Podélný řez I–I' (recesní obruba 1:3, polokoule R246, lapače zplodin, volitelný zához)
//   3. renderSection2SVG(spec) — Příčný řez II–II' (snížená chodbička + práh ven i dovnitř, schodková R241A, 1:3 zához)

import { svgCoolingGrooves } from '../mesh/lo-shared.js?v=LATEST';

function fmtM(v) {
  return v.toFixed(2).replace('.', ',');
}

function fmtDual(vM, spec) {
  const mm = vM * spec.mmPerM;
  return `${fmtM(vM)} m (${mm.toFixed(1)} mm)`;
}

function ptsToPath(pts, mapPt) {
  return 'M ' + pts.map(p => {
    const [sx, sy] = mapPt(p[0], p[1]);
    return `${sx.toFixed(1)},${sy.toFixed(1)}`;
  }).join(' L ') + ' Z';
}

function dimLineH(x1, x2, y, label, extFromY = null, color = '#d9a441') {
  const parts = [];
  if (extFromY !== null) {
    const dy = y > extFromY ? 4 : -4;
    parts.push(`<line x1="${x1.toFixed(1)}" y1="${extFromY.toFixed(1)}" x2="${x1.toFixed(1)}" y2="${(y + dy).toFixed(1)}" stroke="${color}" stroke-width="0.7" opacity="0.55"/>`);
    parts.push(`<line x1="${x2.toFixed(1)}" y1="${extFromY.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${(y + dy).toFixed(1)}" stroke="${color}" stroke-width="0.7" opacity="0.55"/>`);
  }
  parts.push(`<line x1="${x1.toFixed(1)}" y1="${y.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y.toFixed(1)}" stroke="${color}" stroke-width="1"/>`);
  for (const x of [x1, x2]) {
    parts.push(`<line x1="${(x - 3).toFixed(1)}" y1="${(y + 3).toFixed(1)}" x2="${(x + 3).toFixed(1)}" y2="${(y - 3).toFixed(1)}" stroke="${color}" stroke-width="1.2"/>`);
  }
  const mx = (x1 + x2) / 2;
  parts.push(`<rect x="${(mx - label.length * 3.1 - 4).toFixed(1)}" y="${(y - 13).toFixed(1)}" width="${(label.length * 6.2 + 8).toFixed(1)}" height="12" rx="2" fill="#13171d" opacity="0.88"/>`);
  parts.push(`<text x="${mx.toFixed(1)}" y="${(y - 4).toFixed(1)}" text-anchor="middle" fill="${color}" font-size="10" font-family="JetBrains Mono, monospace">${label}</text>`);
  return parts.join('\n');
}

function dimLineV(x, y1, y2, label, extFromX = null, color = '#6b9ac4') {
  const parts = [];
  if (extFromX !== null) {
    const dx = x > extFromX ? 4 : -4;
    parts.push(`<line x1="${extFromX.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${(x + dx).toFixed(1)}" y2="${y1.toFixed(1)}" stroke="${color}" stroke-width="0.7" opacity="0.55"/>`);
    parts.push(`<line x1="${extFromX.toFixed(1)}" y1="${y2.toFixed(1)}" x2="${(x + dx).toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${color}" stroke-width="0.7" opacity="0.55"/>`);
  }
  parts.push(`<line x1="${x.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${color}" stroke-width="1"/>`);
  for (const y of [y1, y2]) {
    parts.push(`<line x1="${(x - 3).toFixed(1)}" y1="${(y + 3).toFixed(1)}" x2="${(x + 3).toFixed(1)}" y2="${(y - 3).toFixed(1)}" stroke="${color}" stroke-width="1.2"/>`);
  }
  const my = (y1 + y2) / 2;
  parts.push(`<text x="${(x + 12).toFixed(1)}" y="${my.toFixed(1)}" text-anchor="middle" fill="${color}" font-size="10" font-family="JetBrains Mono, monospace" transform="rotate(-90 ${(x + 12).toFixed(1)} ${my.toFixed(1)})">${label}</text>`);
  return parts.join('\n');
}

function svgDefs(uid) {
  return `<defs>
    <pattern id="hatch-${uid}" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="8" height="8" fill="#232a34"/>
      <line x1="0" y1="0" x2="0" y2="8" stroke="#536070" stroke-width="1.4"/>
    </pattern>
    <pattern id="grid-${uid}" width="20" height="20" patternUnits="userSpaceOnUse">
      <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#1e242d" stroke-width="0.6"/>
    </pattern>
  </defs>`;
}

/**
 * Build a stepped 2D plan/section cutout polygon for a stepped embrasure.
 */
function steppedCutoutPts(xOut, xIn, cMid, steps, innerSize, sideSign, swapXZ = false) {
  const t = Math.abs(xOut - xIn);
  const topPts = [];
  const botPts = [];
  for (let i = 0; i < steps.length; i++) {
    const st = steps[i];
    const x = xOut - sideSign * t * st.d;
    const h = (swapXZ ? st.h : st.w) / 2;
    if (i > 0) {
      const prevH = (swapXZ ? steps[i - 1].h : steps[i - 1].w) / 2;
      topPts.push([x, cMid + prevH]);
      botPts.push([x, cMid - prevH]);
    }
    topPts.push([x, cMid + h]);
    botPts.push([x, cMid - h]);
  }
  // Throat exit & inner splay
  const last = steps[steps.length - 1];
  const xThEnd = xOut - sideSign * t * Math.min(0.84, last.d + 0.08);
  const hLast = (swapXZ ? last.h : last.w) / 2;
  topPts.push([xThEnd, cMid + hLast]);
  botPts.push([xThEnd, cMid - hLast]);
  topPts.push([xIn, cMid + innerSize / 2]);
  botPts.push([xIn, cMid - innerSize / 2]);
  return [...topPts, ...botPts.reverse()];
}

/**
 * Build a stepped 2D plan cutout polygon oriented along ANY angled wing frame (embrOutXY, embrInXY, u, w).
 */
function steppedCutoutWingPts(embrOutXY, embrInXY, u, w, steps, innerSize) {
  const t = Math.hypot(embrOutXY[0] - embrInXY[0], embrOutXY[1] - embrInXY[1]);
  const pt = (dFromOut, alongW) => [
    embrOutXY[0] - u[0] * dFromOut + w[0] * alongW,
    embrOutXY[1] - u[1] * dFromOut + w[1] * alongW,
  ];
  const topPts = [];
  const botPts = [];
  for (let i = 0; i < steps.length; i++) {
    const st = steps[i];
    const d = t * st.d;
    const h = st.w / 2;
    if (i > 0) {
      const prevH = steps[i - 1].w / 2;
      topPts.push(pt(d, +prevH));
      botPts.push(pt(d, -prevH));
    }
    topPts.push(pt(d, +h));
    botPts.push(pt(d, -h));
  }
  const last = steps[steps.length - 1];
  const dThEnd = t * Math.min(0.84, last.d + 0.08);
  const hLast = last.w / 2;
  topPts.push(pt(dThEnd, +hLast));
  botPts.push(pt(dThEnd, -hLast));
  topPts.push(pt(t, +innerSize / 2));
  botPts.push(pt(t, -innerSize / 2));
  return [...topPts, ...botPts.reverse()];
}

/**
 * 1. PŮDORYS (Floor Plan) — Čelo (+Y) NAHOŘE, Týl (-Y) DOLE!
 */
export function renderPlanSVG(spec) {
  const W = 760, H = 470;
  let yMaxOuter = 0;
  for (const p of spec.outerRing) if (p[1] > yMaxOuter) yMaxOuter = p[1];
  const s = 52;
  const cx = W / 2 - 10;
  const cyFront = 112 + Math.max(0, yMaxOuter) * s;
  const sl = spec.variant && spec.variant.slope;
  const isLom = Boolean(sl && sl.isLomeny);
  const isLP = Boolean(sl && sl.isLP);
  const map = (x, y) => [cx + x * s, cyFront - y * s];

  const { wEars, wBody, wInt, dTotal, dInt, tFront, tSide, tRear, yEmbrAxis, doorOuterW, doorInnerW } = spec.dimsM;
  const { halfWEars, halfWBody, halfWInt, yFrontOut, yFrontIn, yRearIn, yRearOut, yVestFront, yBaffleFront, yWingFront, vestHalfW, pierHalfW } = spec.coords;
  const { embrasure, entrEmbr, grenadeChute, periscopes } = spec;
  const eq = spec.opts.equipment;
  const det = spec.opts.details;
  const angleDeg = (spec.variant && spec.variant.angleDeg) || 180;
  const wL = (spec.variant && spec.variant.wings && spec.variant.wings.left)  || { side: -1, u: [-1, 0], w: [0, -1], embrInXY: [-halfWInt, yEmbrAxis], embrOutXY: [-halfWBody, yEmbrAxis], frontInXY: [-halfWInt, yFrontIn], sideEndInXY: spec.coords.leftBevelInStart };
  const wR = (spec.variant && spec.variant.wings && spec.variant.wings.right) || { side: +1, u: [+1, 0], w: [0, -1], embrInXY: [+halfWInt, yEmbrAxis], embrOutXY: [+halfWBody, yEmbrAxis], frontInXY: [+halfWInt, yFrontIn], sideEndInXY: spec.coords.rightBevelInStart };

  const dOuter = ptsToPath(spec.outerRing, map);
  const dRoom  = ptsToPath(spec.roomPolyCCW, map);
  const dVest  = ptsToPath(spec.vestibulePolyCCW, map);

  const elements = [];
  elements.push(`<rect width="${W}" height="${H}" fill="#12161c"/>`);
  elements.push(`<rect width="${W}" height="${H}" fill="url(#grid-plan)"/>`);

  const slopeTitle = isLom ? ` · ${sl.label}` : '';
  elements.push(`<text x="18" y="24" fill="#e8e6e3" font-size="13" font-weight="600" font-family="Inter, system-ui, sans-serif">PŮDORYS — ${spec.name}${slopeTitle}</text>`);
  elements.push(`<text x="18" y="40" fill="#8f9aa8" font-size="10" font-family="JetBrains Mono, monospace">Měřítko 1:${spec.scaleDenom} · 1 m = ${spec.mmPerM.toFixed(2)} mm · ${isLom ? `Svahová varianta: skok −1,00 m · 4×25/25 cm · [KST 1938]` : `Prameny: [DENK 1941] + [KST 1937]`}</text>`);
  elements.push(`<text x="${cx}" y="62" text-anchor="middle" fill="#d97762" font-size="10.5" font-weight="600" font-family="Inter, sans-serif">▲ SMĚR K NEPŘÍTELI (ČELO) ▲</text>`);

  // Concrete walls (hatched)
  elements.push(`<path d="${dOuter} ${dRoom} ${dVest}" fill="url(#hatch-plan)" fill-rule="evenodd" stroke="#d9a441" stroke-width="1.8" stroke-linejoin="round"/>`);
  elements.push(`<path d="${dRoom}" fill="#171c24" fill-opacity="0.78" stroke="${eq.lining ? '#c9964c' : '#8a95a5'}" stroke-width="${eq.lining ? '2.4' : '1.1'}"/>`);
  elements.push(`<path d="${dVest}" fill="#171c24" fill-opacity="0.78" stroke="#8a95a5" stroke-width="1.1"/>`);

  // Lomený stairs (4 × 25/25 cm -> 5 riser lines along sl.stairDir) & chamber elevation labels (±0,00 vs −1,00 m)
  if (isLom) {
    const ySt0 = yWingFront + 0.03;
    const isChev = spec.variant && spec.variant.frontMode === 'wings_back';
    const ySt1 = yFrontIn - (isChev ? 0.14 : 0.03);
    const dir = sl.stairDir || -1;
    for (let i = 0; i <= sl.stairSteps; i++) {
      const xStep = sl.stairStartX + dir * i * sl.stairStepW;
      const [sx0, sy0] = map(xStep, ySt0);
      const [, sy1] = map(xStep, ySt1);
      elements.push(`<line x1="${sx0.toFixed(1)}" y1="${sy0.toFixed(1)}" x2="${sx0.toFixed(1)}" y2="${sy1.toFixed(1)}" stroke="#d9a441" stroke-width="1.2" opacity="0.85"/>`);
    }
    const yArr = (ySt0 + ySt1) / 2;
    const [ax0, ay0] = map(sl.stairStartX - dir * 0.05, yArr);
    const [ax1] = map(sl.stairEndX + dir * 0.05, yArr);
    const dirA = ax1 > ax0 ? 1 : -1;
    elements.push(`<line x1="${ax0.toFixed(1)}" y1="${ay0.toFixed(1)}" x2="${ax1.toFixed(1)}" y2="${ay0.toFixed(1)}" stroke="#d9a441" stroke-width="1.3"/>`);
    elements.push(`<polyline points="${(ax1 - dirA * 5).toFixed(1)},${(ay0 - 3.5).toFixed(1)} ${ax1.toFixed(1)},${ay0.toFixed(1)} ${(ax1 - dirA * 5).toFixed(1)},${(ay0 + 3.5).toFixed(1)}" fill="none" stroke="#d9a441" stroke-width="1.3"/>`);
    const [lblStX, lblStY] = map((sl.stairStartX + sl.stairEndX) / 2, ySt1 + 0.14);
    elements.push(`<text x="${lblStX.toFixed(1)}" y="${(lblStY + 3).toFixed(1)}" text-anchor="middle" fill="#d9a441" font-size="8" font-family="JetBrains Mono, monospace">4×25/25</text>`);
    // Chamber level markers (±0,00 on upper chamber, −1,00 on lower chamber)
    const [upX, upY] = map(isLP ? -1.42 : +1.42, yRearIn + 0.42);
    const [loX, loY] = map(isLP ? +1.42 : -1.42, yRearIn + 0.42);
    elements.push(`<text x="${upX.toFixed(1)}" y="${upY.toFixed(1)}" text-anchor="middle" fill="#7ec699" font-size="9" font-weight="600" font-family="JetBrains Mono, monospace">±0,00</text>`);
    elements.push(`<text x="${loX.toFixed(1)}" y="${loY.toFixed(1)}" text-anchor="middle" fill="#e07a5f" font-size="9" font-weight="600" font-family="JetBrains Mono, monospace">−1,00</text>`);
  }

  // 5-step historically faithful main embrasures R245 + 60° firing cones along true A-XXX axes!
  for (const wg of [wL, wR]) {
    const poly = steppedCutoutWingPts(wg.embrOutXY, wg.embrInXY, wg.u, wg.w, embrasure.steps, embrasure.innerW);
    elements.push(`<path d="${ptsToPath(poly, map)}" fill="#12161c" stroke="#6b9ac4" stroke-width="1.1"/>`);

    const thrXY = [
      wg.embrOutXY[0] - wg.u[0] * tSide * embrasure.dThroat,
      wg.embrOutXY[1] - wg.u[1] * tSide * embrasure.dThroat,
    ];
    const [tx, ty] = map(thrXY[0], thrXY[1]);
    const coneLen = 2.55 * s;
    const axisAng = Math.atan2(wg.u[1], wg.u[0]);
    const a1 = axisAng - Math.PI / 6;
    const a2 = axisAng + Math.PI / 6;
    const x1 = tx + coneLen * Math.cos(a1), y1 = ty - coneLen * Math.sin(a1);
    const x2 = tx + coneLen * Math.cos(a2), y2 = ty - coneLen * Math.sin(a2);
    elements.push(`<path d="M ${tx.toFixed(1)},${ty.toFixed(1)} L ${x1.toFixed(1)},${y1.toFixed(1)} A ${coneLen.toFixed(1)},${coneLen.toFixed(1)} 0 0,0 ${x2.toFixed(1)},${y2.toFixed(1)} Z" fill="rgba(107,154,196,0.08)" stroke="#6b9ac4" stroke-width="0.9" stroke-dasharray="4,3"/>`);
    const [lx, ly] = map(wg.embrOutXY[0] + wg.u[0] * 1.45, wg.embrOutXY[1] + wg.u[1] * 1.45 + 0.14);
    elements.push(`<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle" fill="#6b9ac4" font-size="9.5" font-family="JetBrains Mono, monospace">60°</text>`);
  }

  // Firing axes (180° collinear or true A-XXX intersecting axes + angle arc!)
  if (angleDeg === 180) {
    const [axL, ayL] = map(-halfWEars - 0.65, yEmbrAxis);
    const [axR]      = map(+halfWEars + 0.65, yEmbrAxis);
    elements.push(`<line x1="${Math.min(axL, axR).toFixed(1)}" y1="${ayL.toFixed(1)}" x2="${Math.max(axL, axR).toFixed(1)}" y2="${ayL.toFixed(1)}" stroke="#6b9ac4" stroke-width="0.9" stroke-dasharray="10,4,2,4"/>`);
    elements.push(`<text x="${cx}" y="${(ayL - 5).toFixed(1)}" text-anchor="middle" fill="#6b9ac4" font-size="9.5" font-family="JetBrains Mono, monospace">← OSA STŘÍLEN 180° →</text>`);
  } else {
    // Intersection of left and right firing axes on X = 0:
    const tInt = -wR.embrInXY[0] / wR.u[0];
    const yApex = wR.embrInXY[1] + tInt * wR.u[1];
    const [ix, iy] = map(0, yApex);
    for (const wg of [wL, wR]) {
      const pEnd = [wg.embrOutXY[0] + wg.u[0] * 2.1, wg.embrOutXY[1] + wg.u[1] * 2.1];
      const [ex, ey] = map(pEnd[0], pEnd[1]);
      elements.push(`<line x1="${ix.toFixed(1)}" y1="${iy.toFixed(1)}" x2="${ex.toFixed(1)}" y2="${ey.toFixed(1)}" stroke="#6b9ac4" stroke-width="0.95" stroke-dasharray="10,4,2,4"/>`);
    }
    const rArc = 34;
    const angR = Math.atan2(wR.u[1], wR.u[0]);
    const angL = Math.atan2(wL.u[1], wL.u[0]);
    const ax1 = ix + rArc * Math.cos(angR), ay1 = iy - rArc * Math.sin(angR);
    const ax2 = ix + rArc * Math.cos(angL), ay2 = iy - rArc * Math.sin(angL);
    const largeArc = angleDeg > 180 ? 1 : 0;
    elements.push(`<path d="M ${ax1.toFixed(1)},${ay1.toFixed(1)} A ${rArc},${rArc} 0 ${largeArc},0 ${ax2.toFixed(1)},${ay2.toFixed(1)}" fill="none" stroke="#6b9ac4" stroke-width="1.1"/>`);
    elements.push(`<text x="${ix.toFixed(1)}" y="${(iy - rArc - 5).toFixed(1)}" text-anchor="middle" fill="#6b9ac4" font-size="9.5" font-weight="600" font-family="JetBrains Mono, monospace">OSY STŘÍLEN ${angleDeg}°</text>`);
  }

  // Outer entrance door R238 + threshold line (práh ven)
  const [dRawL, dBot] = map(-doorOuterW / 2, yRearOut);
  const [dRawR, dTop] = map(+doorOuterW / 2, yRearIn);
  const dL = Math.min(dRawL, dRawR), dR = Math.max(dRawL, dRawR);
  elements.push(`<rect x="${dL.toFixed(1)}" y="${dTop.toFixed(1)}" width="${(dR - dL).toFixed(1)}" height="${(dBot - dTop).toFixed(1)}" fill="#12161c" stroke="#8a95a5" stroke-width="1"/>`);
  // Threshold highlight line at outer wall
  elements.push(`<line x1="${dL.toFixed(1)}" y1="${(dBot - 3).toFixed(1)}" x2="${dR.toFixed(1)}" y2="${(dBot - 3).toFixed(1)}" stroke="#d9a441" stroke-width="1.6"/>`);
  const rDoorPx = doorOuterW * s;
  const r238HingeX = dRawL, r238SwingX = dRawR;
  elements.push(`<path d="M ${r238SwingX.toFixed(1)},${dTop.toFixed(1)} A ${rDoorPx.toFixed(1)},${rDoorPx.toFixed(1)} 0 0,0 ${r238HingeX.toFixed(1)},${(dTop - rDoorPx).toFixed(1)}" fill="none" stroke="#e8e6e3" stroke-width="0.9" stroke-dasharray="3,2"/>`);
  elements.push(`<line x1="${r238HingeX.toFixed(1)}" y1="${dTop.toFixed(1)}" x2="${r238HingeX.toFixed(1)}" y2="${(dTop - rDoorPx).toFixed(1)}" stroke="#e8e6e3" stroke-width="1.4"/>`);

  // Inner armored door R239 (left for lp from -vestRecessX..-r239RoomX, right for rovny/ll from +vestHalfW..+r239RoomX)
  const yDoorMid = (yRearIn + yVestFront) / 2;
  const doorSign = isLP ? -1 : +1;
  const xVestDoor = isLP ? -spec.coords.vestRecessX : +vestHalfW;
  const [r239RawL, r239Top] = map(xVestDoor, yDoorMid + doorInnerW / 2);
  const [r239RawR, r239Bot] = map(doorSign * spec.coords.r239RoomX, yDoorMid - doorInnerW / 2);
  const r239MinX = Math.min(r239RawL, r239RawR);
  elements.push(`<rect x="${r239MinX.toFixed(1)}" y="${r239Top.toFixed(1)}" width="${Math.abs(r239RawR - r239RawL).toFixed(1)}" height="${(r239Bot - r239Top).toFixed(1)}" fill="#171c24" stroke="#8a95a5" stroke-width="1"/>`);
  elements.push(`<line x1="${(r239RawL + 2 * doorSign).toFixed(1)}" y1="${r239Top.toFixed(1)}" x2="${(r239RawL + 2 * doorSign).toFixed(1)}" y2="${r239Bot.toFixed(1)}" stroke="#d9a441" stroke-width="1.4"/>`);
  const rInnerPx = doorInnerW * s;
  elements.push(`<line x1="${r239RawR.toFixed(1)}" y1="${r239Bot.toFixed(1)}" x2="${(r239RawR + doorSign * rInnerPx).toFixed(1)}" y2="${r239Bot.toFixed(1)}" stroke="#e8e6e3" stroke-width="1.3"/>`);
  elements.push(`<path d="M ${r239RawR.toFixed(1)},${r239Top.toFixed(1)} A ${rInnerPx.toFixed(1)},${rInnerPx.toFixed(1)} 0 0,${isLP ? 0 : 1} ${(r239RawR + doorSign * rInnerPx).toFixed(1)},${r239Bot.toFixed(1)}" fill="none" stroke="#e8e6e3" stroke-width="0.8" stroke-dasharray="3,2"/>`);

  // Truly ASYMMETRIC stepped entrance embrasure R241A (RIGHT of baffle: right cheek straight, left cheek widely stepped!)
  const bafT = Math.abs(yBaffleFront - yVestFront);
  const r241Left = [], r241Right = [];
  for (let i = 0; i < entrEmbr.steps.length; i++) {
    const st = entrEmbr.steps[i];
    const y = yVestFront + bafT * st.d;
    const xL = entrEmbr.xVest + st.xL;
    const xR = entrEmbr.xVest + st.xR;
    if (i > 0) {
      const pSt = entrEmbr.steps[i - 1];
      r241Left.push([entrEmbr.xVest + pSt.xL, y]);
      r241Right.push([entrEmbr.xVest + pSt.xR, y]);
    }
    r241Left.push([xL, y]);
    r241Right.push([xR, y]);
  }
  r241Left.push([entrEmbr.xRoom - entrEmbr.innerW / 2, yBaffleFront]);
  r241Right.push([entrEmbr.xRoom + entrEmbr.innerW / 2, yBaffleFront]);
  elements.push(`<path d="${ptsToPath([...r241Left, ...r241Right.reverse()], map)}" fill="#171c24" stroke="#6b9ac4" stroke-width="1"/>`);

  // Ventilator intake pipe & grille (LEFT of R241A, per a-180n.png!)
  const vi = spec.ventIntake;
  const [viRawL, viTop] = map(vi.x - 0.07, yBaffleFront);
  const [viRawR, viBot] = map(vi.x + 0.07, yVestFront);
  elements.push(`<rect x="${Math.min(viRawL, viRawR).toFixed(1)}" y="${viTop.toFixed(1)}" width="${Math.abs(viRawR - viRawL).toFixed(1)}" height="${(viBot - viTop).toFixed(1)}" fill="#2a323c" stroke="#8c97a4" stroke-width="1"/>`);

  // Two FLUSH exterior exhaust vents (`výdechy ventilace` lícující s vnější fasádou na obou zadních zkoseních!)
  for (const ev of spec.exhaustVents) {
    const [eoX, eoY] = map(ev.outXY[0], ev.outXY[1]);
    const [eiX, eiY] = map(ev.inXY[0], ev.inXY[1]);
    const dx = eoX - eiX, dy = eoY - eiY, dl = Math.hypot(dx, dy) || 1;
    const tx = -dy / dl * 6, ty = dx / dl * 6;
    elements.push(`<line x1="${eiX.toFixed(1)}" y1="${eiY.toFixed(1)}" x2="${eoX.toFixed(1)}" y2="${eoY.toFixed(1)}" stroke="#8c97a4" stroke-width="3" stroke-dasharray="3,2"/>`);
    elements.push(`<line x1="${(eoX - tx).toFixed(1)}" y1="${(eoY - ty).toFixed(1)}" x2="${(eoX + tx).toFixed(1)}" y2="${(eoY + ty).toFixed(1)}" stroke="#d9a441" stroke-width="2.6"/>`);
  }

  // Circular steep grenade chute C + protruding inner cast-iron pipe & lid (poklop)
  if (det.grenadeChute) {
    const [coX, coY] = map(grenadeChute.outXY[0], grenadeChute.outXY[1]);
    const [ciX, ciY] = map(grenadeChute.inXY[0], grenadeChute.inXY[1]);
    const dx = ciX - coX, dy = ciY - coY, dl = Math.hypot(dx, dy) || 1;
    const tipX = ciX + (dx / dl) * (grenadeChute.protrudeIn * s);
    const tipY = ciY + (dy / dl) * (grenadeChute.protrudeIn * s);
    elements.push(`<line x1="${coX.toFixed(1)}" y1="${coY.toFixed(1)}" x2="${tipX.toFixed(1)}" y2="${tipY.toFixed(1)}" stroke="#e07a5f" stroke-width="5" stroke-linecap="round"/>`);
    elements.push(`<circle cx="${tipX.toFixed(1)}" cy="${tipY.toFixed(1)}" r="4.5" fill="#434b54" stroke="#e07a5f" stroke-width="1.2"/>`);
    const chAnchor = isLP ? 'start' : 'end';
    elements.push(`<text x="${(coX + (isLP ? +18 : -18)).toFixed(1)}" y="${(coY + 14).toFixed(1)}" text-anchor="${chAnchor}" fill="#e07a5f" font-size="9" font-family="JetBrains Mono, monospace">skluz C (Ø16 + poklop)</text>`);
  }

  // 4 Alignment pins (čepy) shown in perimeter walls when interior + roofPins enabled
  if (spec.opts.mode === 'interior' && det.roofPins) {
    for (const pin of spec.pins.list) {
      const [px, py] = map(pin.x, pin.y);
      elements.push(`<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="4" fill="#d9a441" stroke="#12161c" stroke-width="1"/>`);
    }
  }

  // R 410 barrel-cooling floor grooves (85 × 15 cm along left & right rear beveled walls)
  if (det.coolingGrooves && spec.coolingGrooves) {
    elements.push(svgCoolingGrooves(spec.coolingGrooves, map));
  }

  // Periscopes R246
  if (det.periscopes) {
    for (const p of periscopes) {
      const [px, py] = map(p.x, p.y);
      elements.push(`<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${Math.max(4.5, p.r * s).toFixed(1)}" fill="none" stroke="#d9a441" stroke-width="1.2" stroke-dasharray="2,2"/>`);
      elements.push(`<text x="${px.toFixed(1)}" y="${(py - 8).toFixed(1)}" text-anchor="middle" fill="#d9a441" font-size="8" font-family="JetBrains Mono, monospace">R246</text>`);
    }
  }

  // Optional interior equipment overlay (semantic colors!)
  if (spec.opts.mode === 'interior') {
    if (eq.tables) {
      for (const wg of [wL, wR]) {
        const ptL = (dIn, dFwd) => [
          wg.embrInXY[0] - dIn * wg.u[0] - dFwd * wg.w[0],
          wg.embrInXY[1] - dIn * wg.u[1] - dFwd * wg.w[1],
        ];
        const tblPoly = [ptL(0, -0.48), ptL(0.56, -0.48), ptL(0.56, +0.48), ptL(0, +0.48)];
        elements.push(`<path d="${ptsToPath(tblPoly, map)}" fill="rgba(125,83,50,0.45)" stroke="#a3724b" stroke-width="1"/>`);
        const [g1x, g1y] = map(...ptL(0.62, 0));
        const [g2x, g2y] = map(...ptL(-0.25, 0));
        elements.push(`<line x1="${g1x.toFixed(1)}" y1="${g1y.toFixed(1)}" x2="${g2x.toFixed(1)}" y2="${g2y.toFixed(1)}" stroke="#8c97a4" stroke-width="2.4"/>`);
      }
    }
    if (eq.ventilator) {
      const [vx, vy] = map(spec.ventIntake.x, yBaffleFront + 0.16);
      elements.push(`<rect x="${(vx - 8).toFixed(1)}" y="${(vy - 9).toFixed(1)}" width="16" height="18" rx="2" fill="rgba(90,104,120,0.55)" stroke="#8c97a4" stroke-width="1.1"/>`);
      elements.push(`<line x1="${vx.toFixed(1)}" y1="${(vy - 9).toFixed(1)}" x2="${vx.toFixed(1)}" y2="${(vy - 24).toFixed(1)}" stroke="#d9a441" stroke-width="2"/>`);
      elements.push(`<text x="${(vx - 11).toFixed(1)}" y="${(vy + 3).toFixed(1)}" text-anchor="end" fill="#9aa5b4" font-size="8" font-family="JetBrains Mono, monospace">R244</text>`);
      for (const ev of spec.exhaustVents) {
        const wg = ev.side < 0 ? wL : wR;
        const pF = wg.frontInXY, pR = wg.sideEndInXY;
        const segLen = Math.hypot(pR[0] - pF[0], pR[1] - pF[1]) || 1;
        const tx = (pF[0] - pR[0]) / segLen, ty = (pF[1] - pR[1]) / segLen;
        const sRear = 0.10, sFront = Math.max(sRear + 0.40, segLen - 0.14);
        const sMid = (sRear + sFront) / 2, halfSpan = (sFront - sRear) / 2;
        const midXY = [pR[0] + tx * sMid, pR[1] + ty * sMid];
        const depth = 0.36;
        const arcPts = [];
        for (let k = 0; k <= 10; k++) {
          const a = -Math.PI / 2 + (Math.PI * k) / 10;
          const d = depth * Math.pow(Math.max(0, Math.cos(a)), 0.75);
          const sp = halfSpan * Math.sin(a);
          const [sx, sy] = map(midXY[0] + tx * sp - wg.u[0] * d, midXY[1] + ty * sp - wg.u[1] * d);
          arcPts.push(`${sx.toFixed(1)},${sy.toFixed(1)}`);
        }
        elements.push(`<polyline points="${arcPts.join(' ')}" fill="none" stroke="#8c97a4" stroke-width="2" stroke-dasharray="3,2"/>`);
        const [pInX, pInY] = map(pR[0] + tx * (sRear + 0.24) - wg.u[0] * 0.16, pR[1] + ty * (sRear + 0.24) - wg.u[1] * 0.16);
        const [wInX, wInY] = map(ev.inXY[0], ev.inXY[1]);
        elements.push(`<line x1="${pInX.toFixed(1)}" y1="${pInY.toFixed(1)}" x2="${wInX.toFixed(1)}" y2="${wInY.toFixed(1)}" stroke="#8c97a4" stroke-width="2.4"/>`);
      }
    }
    if (eq.crates) {
      const isAngled = angleDeg !== 180;
      const fx0 = isAngled ? -1.45 : -2.22;
      const fx1 = isAngled ? -1.05 : -1.78;
      const fyShift = (spec.variant && spec.variant.frontMode === 'wings_back') ? -0.18 : 0;
      const rxAbs0 = isAngled ? 1.38 : 1.58;
      const rxAbs1 = isAngled ? 1.80 : 2.04;
      const crateList = isLom
        ? (isLP ? [[-rxAbs1, yRearIn + 0.42, -rxAbs0, yRearIn + 0.72]] : [[rxAbs0, yRearIn + 0.42, rxAbs1, yRearIn + 0.72]])
        : [[-1.62, yRearIn + 0.26, -1.16, yRearIn + 0.56], [fx0, yFrontIn - 0.40 + fyShift, fx1, yFrontIn - 0.08 + fyShift], [rxAbs0, yRearIn + 0.42, rxAbs1, yRearIn + 0.72]];
      for (const [x0, y0, x1, y1] of crateList) {
        const [bx1, by1] = map(x0, y1);
        const [bx2, by2] = map(x1, y0);
        elements.push(`<rect x="${Math.min(bx1, bx2).toFixed(1)}" y="${by1.toFixed(1)}" width="${Math.abs(bx2 - bx1).toFixed(1)}" height="${(by2 - by1).toFixed(1)}" fill="rgba(125,83,50,0.55)" stroke="#b37f52" stroke-width="0.9"/>`);
      }
    }
    if (eq.crew) {
      // Osádka z SSOT (spec.crew.positions) — v19: všech 7 mužů (pravidlo Vildy 8.12.2026).
      // Rozlišení dle pose: střelci (lafeta) tmavý, velitel/svědek (periskop) světlý okraj, ostatní střední.
      // Pozice v SSOT jsou relativní k yEmbrAxis/yFrontIn → platí pro provedení N i Z.
      const crewList = (spec.crew && Array.isArray(spec.crew.positions)) ? spec.crew.positions : [];
      if (crewList.length !== spec.crew.count) {
        // ochrana od v19: půdorys nesmí ukazovat neúplnou osádku
        elements.push(`<g data-crew-warning="crew ${crewList.length}/${spec.crew.count}"/>`);
      }
      for (const p of crewList) {
        const px = (typeof p.x === 'number') ? p.x : 0;
        const py = (typeof p.y === 'number') ? p.y : 0;
        const [sx, sy] = map(px, py);
        const style = (p.pose === 'commander')
          ? { fill: 'rgba(108,142,86,0.70)', stroke: '#cfe0be' }
          : (p.pose === 'gunner')
          ? { fill: 'rgba(64,84,52,0.85)',  stroke: '#8eb372' }
          : { fill: 'rgba(85,107,69,0.60)', stroke: '#a6c68f' };
        elements.push(`<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="6" fill="${style.fill}" stroke="${style.stroke}" stroke-width="1.1" data-crew-role="${(p.role || '').replace(/"/g, '&quot;')}"/>`);
      }
    }
  }

  // Section cut lines I-I' and II-II'
  const [s1RawL, s1Y] = map(-halfWEars - 0.5, yEmbrAxis);
  const [s1RawR]      = map(+halfWEars + 0.5, yEmbrAxis);
  const s1L = Math.min(s1RawL, s1RawR), s1R = Math.max(s1RawL, s1RawR);
  elements.push(`<text x="${(s1L - 10).toFixed(1)}" y="${(s1Y + 4).toFixed(1)}" text-anchor="end" fill="#e8e6e3" font-size="11" font-weight="700">I</text>`);
  elements.push(`<text x="${(s1R + 10).toFixed(1)}" y="${(s1Y + 4).toFixed(1)}" text-anchor="start" fill="#e8e6e3" font-size="11" font-weight="700">I'</text>`);

  const [s2X, s2Top] = map(0, yFrontOut + 0.42);
  const [, s2Bot]    = map(0, yRearOut - 0.45);
  elements.push(`<line x1="${s2X.toFixed(1)}" y1="${s2Top.toFixed(1)}" x2="${s2X.toFixed(1)}" y2="${s2Bot.toFixed(1)}" stroke="#e8e6e3" stroke-width="0.8" stroke-dasharray="8,4,2,4" opacity="0.5"/>`);
  elements.push(`<text x="${(s2X + 6).toFixed(1)}" y="${(s2Top + 8).toFixed(1)}" fill="#e8e6e3" font-size="10.5" font-weight="700">II</text>`);
  elements.push(`<text x="${(s2X + 6).toFixed(1)}" y="${(s2Bot - 2).toFixed(1)}" fill="#e8e6e3" font-size="10.5" font-weight="700">II'</text>`);

  // Dimension lines (always ordered left->right on canvas even when lomený pravý mirrors X!)
  const [earRawL, frontY] = map(-halfWEars, yFrontOut);
  const [earRawR]         = map(+halfWEars, yFrontOut);
  const earL = Math.min(earRawL, earRawR), earR = Math.max(earRawL, earRawR);
  const [, topY]          = map(0, Math.max(yFrontOut, yMaxOuter));
  const [bodyRawL, rearY] = map(-halfWBody, yRearOut);
  const [bodyRawR]        = map(+halfWBody, yRearOut);
  const bodyL = Math.min(bodyRawL, bodyRawR), bodyR = Math.max(bodyRawL, bodyRawR);
  const [, frontInY]      = map(0, yFrontIn);
  const [, rearInY]       = map(0, yRearIn);

  elements.push(dimLineH(earL, earR, topY - 22, fmtDual(wEars, spec), topY));
  elements.push(dimLineH(dL, dR, rearY + 24, `vchod ${fmtM(doorOuterW)} m`, rearY, '#e8e6e3'));
  elements.push(dimLineH(bodyL, bodyR, rearY + 52, `tělo ${fmtDual(wBody, spec)} (interiér ${fmtM(wInt)} m)`, rearY, '#6b9ac4'));

  const xDim1 = earR + 24;
  const xDim2 = earR + 54;
  elements.push(dimLineV(xDim1, frontY, frontInY, fmtM(tFront), earR, '#9aa5b4'));
  elements.push(dimLineV(xDim1, frontInY, rearInY, fmtM(dInt), bodyR, '#9aa5b4'));
  elements.push(dimLineV(xDim1, rearInY, rearY, fmtM(tRear), bodyR, '#9aa5b4'));
  elements.push(dimLineV(xDim2, frontY, rearY, fmtDual(dTotal, spec), earR, '#d9a441'));

  elements.push(`<text x="18" y="${H - 14}" fill="#8f9aa8" font-size="9.5" font-family="Inter, sans-serif">Stěny: čelo ${fmtM(tFront)} · boky ${fmtM(tSide)} · týl ${fmtM(tRear)} m · 5-stupňové střílny R245 · 4 čepy stropnice (zlaté tečky)</text>`);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Půdorys ${spec.name}">
${svgDefs('plan')}
${elements.join('\n')}
</svg>`;
}

/**
 * 2. PODÉLNÝ ŘEZ I–I' (Longitudinal section through both 5-step embrasures, exhaust hoods, periscope domes & recessed roof basin)
 */
export function renderSection1SVG(spec) {
  const sl = spec.variant && spec.variant.slope;
  if (sl && sl.isLomeny) return renderSection1LomenySVG(spec, sl);

  const W = 760, H = 390;
  const s = 54;
  const cx = W / 2 - 15;
  const yGround = 308;
  const map = (x, z) => [cx + x * s, yGround - z * s];

  const { wEars, wBody, wInt, hFloor, hInt, hRoof, hKorpus, hTotal, rRoof, zEmbrAxis, tSide } = spec.dimsM;
  const { halfWEars, halfWBody, halfWInt, pierHalfW, vestHalfW } = spec.coords;
  const { embrasure, periscopes, curb } = spec;
  const det = spec.opts.details;
  const eq = spec.opts.equipment;

  const elements = [];
  elements.push(`<rect width="${W}" height="${H}" fill="#12161c"/>`);
  elements.push(`<rect width="${W}" height="${H}" fill="url(#grid-sec1)"/>`);

  const secAng = (spec.variant && spec.variant.angleDeg) || 180;
  const secTitle = secAng !== 180 ? `LOMENÝ PODÉLNÝ ŘEZ I–I' OSAMI STŘÍLEN` : `PODÉLNÝ ŘEZ I–I'`;
  elements.push(`<text x="18" y="24" fill="#e8e6e3" font-size="13" font-weight="600" font-family="Inter, system-ui, sans-serif">${secTitle} — ${spec.name}</text>`);
  elements.push(`<text x="18" y="40" fill="#8f9aa8" font-size="10" font-family="JetBrains Mono, monospace">Řez osami střílen (${secAng}°) · Obruba stropu 1:3 · Polokulové periskopy R246 · [KST A140Z_rezy.pdf]</text>`);

  elements.push(`<line x1="20" y1="${yGround}" x2="${W - 20}" y2="${yGround}" stroke="#4e5968" stroke-width="1" stroke-dasharray="6,3"/>`);

  // Optional grass mound silhouette over top of roof
  const [bLx, zTopY] = map(-halfWBody, hTotal);
  const [bRx]        = map(+halfWBody, hTotal);
  const [eLx, eTop]  = map(-halfWEars, hTotal - rRoof);
  const [eRx, eBot]  = map(+halfWEars, 0);
  const rPx = rRoof * s;

  if (det.grassMound) {
    const [, yCrown] = map(0, hTotal + 0.16);
    const [, yBasin] = map(0, hTotal - curb.drop);
    const gPath = `M ${(bLx + rPx).toFixed(1)},${zTopY.toFixed(1)} Q ${cx},${(yCrown - 8).toFixed(1)} ${(bRx - rPx).toFixed(1)},${zTopY.toFixed(1)} L ${(bRx - rPx - curb.rimW * s - curb.slopeRun * s).toFixed(1)},${yBasin.toFixed(1)} L ${(bLx + rPx + curb.rimW * s + curb.slopeRun * s).toFixed(1)},${yBasin.toFixed(1)} Z`;
    elements.push(`<path d="${gPath}" fill="rgba(110,163,84,0.42)" stroke="#6ea354" stroke-width="1.5"/>`);
  }

  // Protective ears behind cut plane
  const earPath = [
    `M ${eLx.toFixed(1)},${eBot.toFixed(1)} L ${eLx.toFixed(1)},${eTop.toFixed(1)}`,
    `A ${rPx.toFixed(1)},${rPx.toFixed(1)} 0 0,1 ${(eLx + rPx).toFixed(1)},${zTopY.toFixed(1)}`,
    `L ${(eRx - rPx).toFixed(1)},${zTopY.toFixed(1)}`,
    `A ${rPx.toFixed(1)},${rPx.toFixed(1)} 0 0,1 ${eRx.toFixed(1)},${eTop.toFixed(1)}`,
    `L ${eRx.toFixed(1)},${eBot.toFixed(1)} Z`,
  ].join(' ');
  elements.push(`<path d="${earPath}" fill="#1a2029" stroke="#536070" stroke-width="1.2" stroke-dasharray="5,3"/>`);

  // Main cut concrete profile WITH historically accurate recessed 1:3 roof basin (obruba záhozu stropu)!
  const rimPx = curb.rimW * s;
  const slopePx = curb.slopeRun * s;
  const dropPx = curb.drop * s;
  const topSegment = det.roofCurb
    ? `L ${(bLx + rPx + rimPx).toFixed(1)},${zTopY.toFixed(1)} L ${(bLx + rPx + rimPx + slopePx).toFixed(1)},${(zTopY + dropPx).toFixed(1)} L ${(bRx - rPx - rimPx - slopePx).toFixed(1)},${(zTopY + dropPx).toFixed(1)} L ${(bRx - rPx - rimPx).toFixed(1)},${zTopY.toFixed(1)}`
    : '';
  const mainBodyPath = [
    `M ${bLx.toFixed(1)},${eBot.toFixed(1)} L ${bLx.toFixed(1)},${eTop.toFixed(1)}`,
    `A ${rPx.toFixed(1)},${rPx.toFixed(1)} 0 0,1 ${(bLx + rPx).toFixed(1)},${zTopY.toFixed(1)}`,
    topSegment,
    `L ${(bRx - rPx).toFixed(1)},${zTopY.toFixed(1)}`,
    `A ${rPx.toFixed(1)},${rPx.toFixed(1)} 0 0,1 ${bRx.toFixed(1)},${eTop.toFixed(1)}`,
    `L ${bRx.toFixed(1)},${eBot.toFixed(1)} Z`,
  ].join(' ');
  elements.push(`<path d="${mainBodyPath}" fill="url(#hatch-sec1)" stroke="#d9a441" stroke-width="1.8"/>`);

  // Removable roof separation line (smooth underside, held by 4 pins!)
  const [, yCeil] = map(0, hKorpus);
  const [, yFloor] = map(0, hFloor);
  if (spec.opts.mode === 'interior') {
    elements.push(`<line x1="${(eLx - 6).toFixed(1)}" y1="${yCeil.toFixed(1)}" x2="${(eRx + 6).toFixed(1)}" y2="${yCeil.toFixed(1)}" stroke="#e07a5f" stroke-width="1.2" stroke-dasharray="6,3"/>`);
    elements.push(`<text x="${(eLx - 10).toFixed(1)}" y="${(yCeil + 3).toFixed(1)}" text-anchor="end" fill="#e07a5f" font-size="8.5" font-family="JetBrains Mono, monospace">spára (4 čepy)</text>`);
  }

  // Interior room cutout (+ ochre timber lining border on walls & ceiling if enabled)
  const [inLx] = map(-halfWInt, hFloor);
  const [inRx] = map(+halfWInt, hFloor);
  elements.push(`<rect x="${inLx.toFixed(1)}" y="${yCeil.toFixed(1)}" width="${(inRx - inLx).toFixed(1)}" height="${(yFloor - yCeil).toFixed(1)}" fill="#141920" stroke="#8a95a5" stroke-width="1.1"/>`);
  if (spec.opts.mode === 'interior' && eq.lining) {
    elements.push(`<path d="M ${inLx.toFixed(1)},${yFloor.toFixed(1)} L ${inLx.toFixed(1)},${yCeil.toFixed(1)} L ${inRx.toFixed(1)},${yCeil.toFixed(1)} L ${inRx.toFixed(1)},${yFloor.toFixed(1)}" fill="none" stroke="#c9964c" stroke-width="3"/>`);
  }

  // Central baffle piers + R241A
  const [pLx] = map(-pierHalfW, hFloor);
  const [pRx] = map(+pierHalfW, hFloor);
  const [vLx] = map(-vestHalfW, hFloor);
  const [vRx] = map(+vestHalfW, hFloor);
  elements.push(`<rect x="${pLx.toFixed(1)}" y="${yCeil.toFixed(1)}" width="${(vLx - pLx).toFixed(1)}" height="${(yFloor - yCeil).toFixed(1)}" fill="rgba(45,54,67,0.65)" stroke="#687689" stroke-width="1"/>`);
  elements.push(`<rect x="${vRx.toFixed(1)}" y="${yCeil.toFixed(1)}" width="${(pRx - vRx).toFixed(1)}" height="${(yFloor - yCeil).toFixed(1)}" fill="rgba(45,54,67,0.65)" stroke="#687689" stroke-width="1"/>`);

  // 5-step main embrasures R245
  for (const side of [-1, +1]) {
    const poly = steppedCutoutPts(side * halfWBody, side * halfWInt, zEmbrAxis, embrasure.steps, embrasure.innerH, side, true);
    elements.push(`<path d="${ptsToPath(poly, map)}" fill="#12161c" stroke="#6b9ac4" stroke-width="1.1"/>`);
  }

  // Embrasure axis
  const [eaL, eaY] = map(-halfWEars - 0.35, zEmbrAxis);
  const [eaR]      = map(+halfWEars + 0.35, zEmbrAxis);
  elements.push(`<line x1="${eaL.toFixed(1)}" y1="${eaY.toFixed(1)}" x2="${eaR.toFixed(1)}" y2="${eaY.toFixed(1)}" stroke="#6b9ac4" stroke-width="0.9" stroke-dasharray="10,4,2,4"/>`);

  // Periscope tubes R246 ending in hemispherical mushroom dome (polokoule / hříbek!)
  if (det.periscopes) {
    const rise = det.grassMound ? 0.34 : 0.22;
    for (const p of periscopes) {
      const [px1, pyDomeBase] = map(p.x - p.r, hTotal + rise);
      const [px2]             = map(p.x + p.r, hKorpus);
      const pmx = (px1 + px2) / 2;
      const domeR = (px2 - px1) * 0.72;
      elements.push(`<rect x="${px1.toFixed(1)}" y="${pyDomeBase.toFixed(1)}" width="${(px2 - px1).toFixed(1)}" height="${(yCeil - pyDomeBase).toFixed(1)}" fill="#2a323c" stroke="#d9a441" stroke-width="1.1"/>`);
      elements.push(`<path d="M ${(pmx - domeR).toFixed(1)},${pyDomeBase.toFixed(1)} A ${domeR.toFixed(1)},${domeR.toFixed(1)} 0 0,1 ${(pmx + domeR).toFixed(1)},${pyDomeBase.toFixed(1)} Z" fill="#434b54" stroke="#d9a441" stroke-width="1.2"/>`);
      elements.push(`<text x="${pmx.toFixed(1)}" y="${(pyDomeBase - domeR - 4).toFixed(1)}" text-anchor="middle" fill="#d9a441" font-size="8.5" font-family="JetBrains Mono, monospace">R246</text>`);
    }
  }

  // Optional interior tables, TK vz. 37, and exhaust fume hoods (lapače zplodin!)
  if (spec.opts.mode === 'interior') {
    for (const side of [-1, +1]) {
      if (eq.tables) {
        const xA = side > 0 ? halfWInt - 0.56 : -halfWInt;
        const xB = side > 0 ? halfWInt : -halfWInt + 0.56;
        const [tx1, ty1] = map(xA, hFloor + 0.90);
        const [tx2]      = map(xB, hFloor);
        elements.push(`<rect x="${tx1.toFixed(1)}" y="${ty1.toFixed(1)}" width="${(tx2 - tx1).toFixed(1)}" height="5" fill="#7d5332"/>`);
      }
      if (eq.ventilator) {
        // Sheet-metal fume extractor hood (lapač zplodin) over each MG
        const hx = side * (halfWInt - 0.34);
        const [h1x, h1y] = map(hx - 0.24, hFloor + 1.60);
        const [h2x]      = map(hx + 0.24, hFloor + 1.60);
        const [h3x, h3y] = map(hx + 0.08, hFloor + 1.80);
        const [h4x]      = map(hx - 0.08, hFloor + 1.80);
        elements.push(`<polygon points="${h1x.toFixed(1)},${h1y.toFixed(1)} ${h2x.toFixed(1)},${h1y.toFixed(1)} ${h3x.toFixed(1)},${h3y.toFixed(1)} ${h4x.toFixed(1)},${h3y.toFixed(1)}" fill="#434b54" stroke="#8c97a4" stroke-width="0.9"/>`);
      }
    }
  }

  // Dimensions
  const xD1 = eRx + 22;
  const xD2 = eRx + 52;
  elements.push(dimLineV(xD1, yFloor, eBot, fmtM(hFloor), bRx, '#9aa5b4'));
  elements.push(dimLineV(xD1, yCeil, yFloor, fmtM(hInt), bRx, '#9aa5b4'));
  elements.push(dimLineV(xD1, zTopY, yCeil, fmtM(hRoof), bRx, '#9aa5b4'));
  elements.push(dimLineV(xD2, zTopY, eBot, fmtDual(hTotal, spec), bRx, '#d9a441'));
  elements.push(dimLineV(eLx - 22, eaY, yFloor, `osa ${fmtM(1.30)} m`, bLx, '#6b9ac4'));

  elements.push(dimLineH(bLx, bRx, yGround + 26, `tělo ${fmtDual(wBody, spec)} (stěny ${fmtM(tSide)} + interiér ${fmtM(wInt)})`, yGround, '#6b9ac4'));
  elements.push(dimLineH(eLx, eRx, yGround + 54, `přes uši ${fmtDual(wEars, spec)} · obruba r=${Math.round(rRoof * 100)} cm + 1:3 vana`, yGround, '#d9a441'));

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Podélný řez I-I' ${spec.name}">
${svgDefs('sec1')}
${elements.join('\n')}
</svg>`;
}

/**
 * 2b. PODÉLNÝ ŘEZ I–I' PRO LOMENOU (SVAHOVOU) VARIANTU (`ll` / `lp`) — přesně dle KST A160Z_ll & A200N_lp!
 */
function renderSection1LomenySVG(spec, sl) {
  const W = 760, H = 410;
  const s = 46;
  const cx = W / 2 - 14;
  const yGround = 322;
  const isLP = Boolean(sl.isLP);
  const lowSign  = isLP ? +1 : -1; // Nižší místnost (-1,00 m): vpravo pro lp, vlevo pro ll
  const highSign = -lowSign;       // Vyšší místnost (±0,00 m): vlevo pro lp, vpravo pro ll
  const map = (x, z) => [cx + x * s, yGround - z * s];

  const { wEars, wBody, wInt, hFloor, hInt, hRoof, hKorpus, hTotal, rRoof, zEmbrAxis, tSide } = spec.dimsM;
  const { halfWEars, halfWBody, halfWInt, pierHalfW, vestHalfW } = spec.coords;
  const { embrasure, periscopes, curb } = spec;
  const det = spec.opts.details;
  const eq = spec.opts.equipment;
  const drop = sl.dropM;
  const hTotalMax = hTotal + drop;

  const dzAt = (x) => {
    if (isLP) {
      if (x <= sl.xRampHigh) return drop;
      if (x >= sl.xRampLow)  return 0;
      return drop * (sl.xRampLow - x) / (sl.xRampLow - sl.xRampHigh);
    }
    if (x <= sl.xRampLow) return 0;
    if (x >= sl.xRampHigh) return drop;
    return drop * (x - sl.xRampLow) / (sl.xRampHigh - sl.xRampLow);
  };

  const elements = [];
  elements.push(`<rect width="${W}" height="${H}" fill="#12161c"/>`);
  elements.push(`<rect width="${W}" height="${H}" fill="url(#grid-sec1)"/>`);

  const secAng = (spec.variant && spec.variant.angleDeg) || 180;
  const secTitle = secAng !== 180 ? `LOMENÝ PODÉLNÝ ŘEZ I–I' OSAMI STŘÍLEN` : `PODÉLNÝ ŘEZ I–I'`;
  elements.push(`<text x="18" y="24" fill="#e8e6e3" font-size="13" font-weight="600" font-family="Inter, system-ui, sans-serif">${secTitle} — ${spec.name} (${sl.baseLabel})</text>`);
  elements.push(`<text x="18" y="40" fill="#8f9aa8" font-size="10" font-family="JetBrains Mono, monospace">Svahová varianta (${secAng}°) · Výškový skok −1,00 m · 4 schody 25/25 cm · [KST A160Z_ll / A200N_lp]</text>`);

  // Model flat base line Z = 0 + natural terrain slope indicator
  elements.push(`<line x1="20" y1="${yGround}" x2="${W - 20}" y2="${yGround}" stroke="#4e5968" stroke-width="1" stroke-dasharray="6,3"/>`);
  const [trL, trLY]   = map(lowSign  * (halfWEars + 0.65), 0.04);
  const [trM1, trM1Y] = map(sl.xRampLow, 0.04);
  const [trM2, trM2Y] = map(sl.xRampHigh, drop + 0.04);
  const [trR, trRY]   = map(highSign * (halfWEars + 0.65), drop + 0.04);
  elements.push(`<polyline points="${trL.toFixed(1)},${trLY.toFixed(1)} ${trM1.toFixed(1)},${trM1Y.toFixed(1)} ${trM2.toFixed(1)},${trM2Y.toFixed(1)} ${trR.toFixed(1)},${trRY.toFixed(1)}" fill="none" stroke="#6ea354" stroke-width="1.1" stroke-dasharray="4,3" opacity="0.7"/>`);

  // Stepped protective ears behind cut plane (stepped foundation vs unified flat Z=0 base!)
  const xBaseLo = sl.xBaseLow != null ? sl.xBaseLow : sl.xRampLow;
  const xBaseHi = sl.xBaseHigh != null ? sl.xBaseHigh : sl.xRampHigh;
  const earPoly = [
    [lowSign * halfWEars, 0],
    [lowSign * halfWEars, hTotal - rRoof],
    [lowSign * (halfWEars - rRoof), hTotal],
    [sl.xRampLow, hTotal],
    [sl.xRampHigh, hTotalMax],
    [highSign * (halfWEars - rRoof), hTotalMax],
    [highSign * halfWEars, hTotalMax - rRoof],
    ...(sl.steppedBase
      ? [[highSign * halfWEars, drop], [xBaseHi, drop], [xBaseLo, 0]]
      : [[highSign * halfWEars, 0]]),
  ];
  elements.push(`<path d="${ptsToPath(earPoly, map)}" fill="#1a2029" stroke="#536070" stroke-width="1.2" stroke-dasharray="5,3"/>`);

  // Optional stepped grass turf cap on roof
  if (det.grassMound) {
    const zBas = det.roofCurb ? (hTotal - curb.drop) : hTotal;
    const gPts = [
      [lowSign * (halfWBody - rRoof - curb.rimW), hTotal],
      [lowSign * (halfWBody - rRoof - 0.35), hTotal + 0.14],
      [sl.xRampLow, hTotal + 0.14],
      [sl.xRampHigh, hTotalMax + 0.14],
      [highSign * (halfWBody - rRoof - 0.35), hTotalMax + 0.14],
      [highSign * (halfWBody - rRoof - curb.rimW), hTotalMax],
      [highSign * (halfWBody - rRoof - curb.rimW - curb.slopeRun), zBas + drop],
      [sl.xRampHigh, zBas + drop],
      [sl.xRampLow, zBas],
      [lowSign * (halfWBody - rRoof - curb.rimW - curb.slopeRun), zBas],
    ];
    elements.push(`<path d="${ptsToPath(gPts, map)}" fill="rgba(110,163,84,0.42)" stroke="#6ea354" stroke-width="1.5"/>`);
  }

  // Main cut concrete stepped profile
  const zBasLow = det.roofCurb ? (hTotal - curb.drop) : hTotal;
  const bodyPoly = [
    [lowSign * halfWBody, 0],
    [lowSign * halfWBody, hTotal - rRoof],
    [lowSign * (halfWBody - rRoof * 0.30), hTotal - rRoof * 0.30],
    [lowSign * (halfWBody - rRoof), hTotal],
  ];
  if (det.roofCurb) {
    bodyPoly.push([lowSign * (halfWBody - rRoof - curb.rimW), hTotal]);
    bodyPoly.push([lowSign * (halfWBody - rRoof - curb.rimW - curb.slopeRun), zBasLow]);
    bodyPoly.push([sl.xRampLow, zBasLow]);
    bodyPoly.push([sl.xRampHigh, zBasLow + drop]);
    bodyPoly.push([highSign * (halfWBody - rRoof - curb.rimW - curb.slopeRun), zBasLow + drop]);
    bodyPoly.push([highSign * (halfWBody - rRoof - curb.rimW), hTotalMax]);
  } else {
    bodyPoly.push([sl.xRampLow, hTotal]);
    bodyPoly.push([sl.xRampHigh, hTotalMax]);
  }
  bodyPoly.push([highSign * (halfWBody - rRoof), hTotalMax]);
  bodyPoly.push([highSign * (halfWBody - rRoof * 0.30), hTotalMax - rRoof * 0.30]);
  bodyPoly.push([highSign * halfWBody, hTotalMax - rRoof]);
  if (sl.steppedBase) {
    bodyPoly.push([highSign * halfWBody, drop]);
    bodyPoly.push([xBaseHi, drop]);
    bodyPoly.push([xBaseLo, 0]);
  } else {
    bodyPoly.push([highSign * halfWBody, 0]);
  }
  elements.push(`<path d="${ptsToPath(bodyPoly, map)}" fill="url(#hatch-sec1)" stroke="#d9a441" stroke-width="1.8" stroke-linejoin="round"/>`);

  // Stepped interior room cavity + 4 risers / 3 treads (4 × 25/25 cm descending along sl.stairDir)
  const dir = sl.stairDir || -1;
  const roomSec = [
    [lowSign * halfWInt, hFloor],
    [lowSign * halfWInt, hKorpus],
    [sl.xRampLow, hKorpus],
    [sl.xRampHigh, hKorpus + drop],
    [highSign * halfWInt, hKorpus + drop],
    [highSign * halfWInt, hFloor + drop],
    [sl.stairStartX, hFloor + drop],
  ];
  for (let i = 0; i < sl.stairSteps - 1; i++) {
    const xA = sl.stairStartX + dir * i * sl.stairStepW;
    const xB = sl.stairStartX + dir * (i + 1) * sl.stairStepW;
    const zNext = hFloor + drop - (i + 1) * sl.stairStepH;
    roomSec.push([xA, zNext]);
    roomSec.push([xB, zNext]);
  }
  roomSec.push([sl.stairEndX, hFloor]);
  elements.push(`<path d="${ptsToPath(roomSec, map)}" fill="#141920" stroke="${spec.opts.mode === 'interior' && eq.lining ? '#c9964c' : '#8a95a5'}" stroke-width="${spec.opts.mode === 'interior' && eq.lining ? '2.4' : '1.1'}"/>`);

  // Central baffle piers on UPPER (±0) level
  const [p1x, pTopY] = map(-pierHalfW, hKorpus + drop);
  const [v1x, pBotY] = map(-vestHalfW, hFloor + drop);
  const [v2x] = map(+vestHalfW, hFloor + drop);
  const [p2x] = map(+pierHalfW, hFloor + drop);
  elements.push(`<rect x="${Math.min(p1x, v1x).toFixed(1)}" y="${pTopY.toFixed(1)}" width="${Math.abs(v1x - p1x).toFixed(1)}" height="${(pBotY - pTopY).toFixed(1)}" fill="rgba(45,54,67,0.65)" stroke="#687689" stroke-width="1"/>`);
  elements.push(`<rect x="${Math.min(v2x, p2x).toFixed(1)}" y="${pTopY.toFixed(1)}" width="${Math.abs(p2x - v2x).toFixed(1)}" height="${(pBotY - pTopY).toFixed(1)}" fill="rgba(45,54,67,0.65)" stroke="#687689" stroke-width="1"/>`);

  // Removable stepped roof separation line
  if (spec.opts.mode === 'interior') {
    const sepPts = [
      map(lowSign * (halfWEars + 0.12), hKorpus),
      map(sl.xRampLow, hKorpus),
      map(sl.xRampHigh, hKorpus + drop),
      map(highSign * (halfWEars + 0.12), hKorpus + drop),
    ].map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
    elements.push(`<polyline points="${sepPts}" fill="none" stroke="#e07a5f" stroke-width="1.2" stroke-dasharray="6,3"/>`);
  }

  // Both stepped 5-step main embrasures R245 (lower at zEmbrAxis, upper at zEmbrAxis + drop!)
  for (const side of [-1, +1]) {
    const zAxis = zEmbrAxis + (side === highSign ? drop : 0);
    const poly = steppedCutoutPts(side * halfWBody, side * halfWInt, zAxis, embrasure.steps, embrasure.innerH, side, true);
    elements.push(`<path d="${ptsToPath(poly, map)}" fill="#12161c" stroke="#6b9ac4" stroke-width="1.1"/>`);
    const [a0x, aY] = map(side * (halfWEars + 0.35), zAxis);
    const [a1x] = map(side * (halfWInt - 0.65), zAxis);
    elements.push(`<line x1="${a0x.toFixed(1)}" y1="${aY.toFixed(1)}" x2="${a1x.toFixed(1)}" y2="${aY.toFixed(1)}" stroke="#6b9ac4" stroke-width="0.9" stroke-dasharray="8,4,2,4"/>`);
  }

  // Elevation labels (±0,00 and −1,00 m) + stairs callout
  const [lbLoX, lbLoY] = map(lowSign * (halfWInt - 0.55), hFloor + 0.28);
  const [lbUpX, lbUpY] = map(highSign * (halfWInt - 0.55), hFloor + drop + 0.28);
  elements.push(`<text x="${lbLoX.toFixed(1)}" y="${lbLoY.toFixed(1)}" text-anchor="middle" fill="#e07a5f" font-size="9.5" font-weight="600" font-family="JetBrains Mono, monospace">−1,00 m</text>`);
  elements.push(`<text x="${lbUpX.toFixed(1)}" y="${lbUpY.toFixed(1)}" text-anchor="middle" fill="#7ec699" font-size="9.5" font-weight="600" font-family="JetBrains Mono, monospace">±0,00</text>`);
  const [stLX, stLY] = map((sl.stairStartX + sl.stairEndX) / 2, hFloor + drop * 0.45 - 0.35);
  elements.push(`<text x="${stLX.toFixed(1)}" y="${stLY.toFixed(1)}" text-anchor="middle" fill="#d9a441" font-size="8.5" font-family="JetBrains Mono, monospace">4×25/25</text>`);

  // Vertical periscope tubes R246 at exact stepped roof height!
  if (det.periscopes) {
    const rise = det.grassMound ? 0.34 : 0.22;
    for (const p of periscopes) {
      const dzP = dzAt(p.x);
      const [px1, pyDomeBase] = map(p.x - p.r, hTotal + dzP + rise);
      const [px2, pyCeilP]    = map(p.x + p.r, hKorpus + dzP);
      const xMin = Math.min(px1, px2), wP = Math.abs(px2 - px1), pmx = (px1 + px2) / 2;
      const domeR = wP * 0.72;
      elements.push(`<rect x="${xMin.toFixed(1)}" y="${pyDomeBase.toFixed(1)}" width="${wP.toFixed(1)}" height="${(pyCeilP - pyDomeBase).toFixed(1)}" fill="#2a323c" stroke="#d9a441" stroke-width="1.1"/>`);
      elements.push(`<path d="M ${(pmx - domeR).toFixed(1)},${pyDomeBase.toFixed(1)} A ${domeR.toFixed(1)},${domeR.toFixed(1)} 0 0,1 ${(pmx + domeR).toFixed(1)},${pyDomeBase.toFixed(1)} Z" fill="#434b54" stroke="#d9a441" stroke-width="1.2"/>`);
      elements.push(`<text x="${pmx.toFixed(1)}" y="${(pyDomeBase - domeR - 4).toFixed(1)}" text-anchor="middle" fill="#d9a441" font-size="8.5" font-family="JetBrains Mono, monospace">R246</text>`);
    }
  }

  // Optional stepped interior tables & fume extractor hoods
  if (spec.opts.mode === 'interior') {
    for (const side of [-1, +1]) {
      const hFl = hFloor + (side === highSign ? drop : 0);
      if (eq.tables) {
        const xA = side > 0 ? halfWInt - 0.56 : -halfWInt;
        const xB = side > 0 ? halfWInt : -halfWInt + 0.56;
        const [tx1, ty1] = map(xA, hFl + 0.90);
        const [tx2]      = map(xB, hFl);
        elements.push(`<rect x="${Math.min(tx1, tx2).toFixed(1)}" y="${ty1.toFixed(1)}" width="${Math.abs(tx2 - tx1).toFixed(1)}" height="4.5" fill="#7d5332"/>`);
      }
      if (eq.ventilator) {
        const hx = side * (halfWInt - 0.34);
        const [h1x, h1y] = map(hx - 0.24, hFl + 1.60);
        const [h2x]      = map(hx + 0.24, hFl + 1.60);
        const [h3x, h3y] = map(hx + 0.08, hFl + 1.80);
        const [h4x]      = map(hx - 0.08, hFl + 1.80);
        elements.push(`<polygon points="${h1x.toFixed(1)},${h1y.toFixed(1)} ${h2x.toFixed(1)},${h1y.toFixed(1)} ${h3x.toFixed(1)},${h3y.toFixed(1)} ${h4x.toFixed(1)},${h3y.toFixed(1)}" fill="#434b54" stroke="#8c97a4" stroke-width="0.9"/>`);
      }
    }
  }

  // Dimensions (always cleanly placed outside left/right edges!)
  const [eRawL] = map(-halfWEars, 0);
  const [eRawR] = map(+halfWEars, 0);
  const eL = Math.min(eRawL, eRawR), eR = Math.max(eRawL, eRawR);
  const [bRawL] = map(-halfWBody, 0);
  const [bRawR] = map(+halfWBody, 0);
  const bL = Math.min(bRawL, bRawR), bR = Math.max(bRawL, bRawR);
  const [, yTopLow] = map(0, hTotal);
  const [, yTopHigh] = map(0, hTotalMax);

  elements.push(dimLineV(eL - 22, yTopLow, yGround, fmtDual(hTotal, spec), eL, '#6b9ac4'));
  elements.push(dimLineV(eR + 22, yTopHigh, yTopLow, `Δ ${fmtM(drop)} m`, eR, '#e07a5f'));
  elements.push(dimLineV(eR + 54, yTopHigh, yGround, fmtDual(hTotalMax, spec), eR, '#d9a441'));

  elements.push(dimLineH(bL, bR, yGround + 26, `tělo ${fmtDual(wBody, spec)} (stěny ${fmtM(tSide)} + interiér ${fmtM(wInt)})`, yGround, '#6b9ac4'));
  elements.push(dimLineH(eL, eR, yGround + 54, `přes uši ${fmtDual(wEars, spec)} · ${sl.label} · 4 schody 25/25 cm`, yGround, '#d9a441'));

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Podélný řez I-I' ${spec.name} ${sl.label}">
${svgDefs('sec1')}
${elements.join('\n')}
</svg>`;
}

/**
 * 3. PŘÍČNÝ ŘEZ II–II' (Cross section: front -> corridor -> stepped R241A -> sunken vestibule + outer threshold -> rear)
 */
export function renderSection2SVG(spec) {
  const W = 760, H = 390;
  const s = 68;
  const xFront = 210;
  const yGround = 298;
  const map = (yModel, z) => [xFront + (-yModel) * s, yGround - z * s];

  const { dTotal, tFront, tRear, hFloor, hInt, hRoof, hKorpus, hTotal, rRoof, doorOuterH, doorOuterSillZ } = spec.dimsM;
  const { yFrontOut, yFrontIn, yRearIn, yRearOut, yVestFront, yBaffleFront } = spec.coords;
  const { entrEmbr, curb } = spec;
  const det = spec.opts.details;

  const elements = [];
  elements.push(`<rect width="${W}" height="${H}" fill="#12161c"/>`);
  elements.push(`<rect width="${W}" height="${H}" fill="url(#grid-sec2)"/>`);

  const sl2 = spec.variant && spec.variant.slope;
  const sl2Note = (sl2 && sl2.isLomeny) ? ` · ${sl2.label} (horní úroveň ±0,00)` : '';
  elements.push(`<text x="18" y="24" fill="#e8e6e3" font-size="13" font-weight="600" font-family="Inter, system-ui, sans-serif">PŘÍČNÝ ŘEZ II–II' — ${spec.name}${sl2Note}</text>`);
  elements.push(`<text x="18" y="40" fill="#8f9aa8" font-size="10" font-family="JetBrains Mono, monospace">Čelo → chodba → schodková R241A → snížená vstupní chodbička s prahem · [KST A140Z_rezy.pdf]</text>`);

  const [xRear] = map(yRearOut, 0);
  elements.push(`<text x="${xFront - 28}" y="170" text-anchor="end" fill="#d97762" font-size="10.5" font-weight="600">◀ NEPŘÍTEL</text>`);
  elements.push(`<text x="${xFront - 28}" y="184" text-anchor="end" fill="#8f9aa8" font-size="9">(čelo ${fmtM(tFront)} m)</text>`);
  elements.push(`<text x="${(xRear + 96).toFixed(1)}" y="170" text-anchor="start" fill="#6b9ac4" font-size="10.5" font-weight="600">TÝL / VCHOD ▶</text>`);

  elements.push(`<line x1="20" y1="${yGround}" x2="${W - 20}" y2="${yGround}" stroke="#4e5968" stroke-width="1" stroke-dasharray="6,3"/>`);

  const [, yTop] = map(0, hTotal);
  const [, yFillet] = map(0, hTotal - rRoof);
  const rPx = rRoof * s;

  // Optional grass mound profile: roof turf if `grassMound`; front slope (mound) if `earthMound` — both independent of mode (issue #1)
  if (det.grassMound || det.earthMound) {
    const [, yCrown] = map(0, hTotal + 0.14);
    const [, yFlat]  = map(0, det.roofCurb ? hTotal - curb.drop : hTotal);
    if (det.earthMound) {
      const [xSlopeFoot] = map(+(hTotal - 0.02) * 2.55, 0);
      const gPath = `M ${Math.max(24, xSlopeFoot).toFixed(1)},${yGround.toFixed(1)} L ${(xFront + rPx).toFixed(1)},${yFlat.toFixed(1)} Q ${((xFront + xRear) / 2).toFixed(1)},${(yCrown - 4).toFixed(1)} ${(xRear - rPx - curb.rimW * s).toFixed(1)},${yTop.toFixed(1)} L ${(xRear - rPx - curb.rimW * s - curb.slopeRun * s).toFixed(1)},${yFlat.toFixed(1)} L ${xFront.toFixed(1)},${yFlat.toFixed(1)} L ${xFront.toFixed(1)},${yGround.toFixed(1)} Z`;
      elements.push(`<path d="${gPath}" fill="rgba(110,163,84,0.36)" stroke="#6ea354" stroke-width="1.5"/>`);
      elements.push(`<text x="${Math.max(55, xFront - 80).toFixed(1)}" y="${(yGround - 18).toFixed(1)}" text-anchor="middle" fill="#6ea354" font-size="9" font-family="JetBrains Mono, monospace">zához 1:3 (uši odkryté)</text>`);
    } else {
      const gRoof = `M ${(xFront + rPx).toFixed(1)},${yFlat.toFixed(1)} Q ${((xFront + xRear) / 2).toFixed(1)},${(yCrown - 4).toFixed(1)} ${(xRear - rPx - curb.rimW * s).toFixed(1)},${yTop.toFixed(1)} L ${(xRear - rPx - curb.rimW * s - curb.slopeRun * s).toFixed(1)},${yFlat.toFixed(1)} Z`;
      elements.push(`<path d="${gRoof}" fill="rgba(110,163,84,0.42)" stroke="#6ea354" stroke-width="1.5"/>`);
    }
  }

  // Outer cut shell WITH OPEN-FRONT roof obruba (front open at z = hTotal - 0.10 so water drains forward; ONLY rear has 10 cm rim + 1:3 slope!)
  const rimPx = curb.rimW * s;
  const slopePx = curb.slopeRun * s;
  const dropPx = curb.drop * s;
  const yFlatRoof = det.roofCurb ? (yTop + dropPx) : yTop;
  const yFilletFront = yFlatRoof + rPx;
  const topSeg = det.roofCurb
    ? `L ${(xRear - rPx - rimPx - slopePx).toFixed(1)},${yFlatRoof.toFixed(1)} L ${(xRear - rPx - rimPx).toFixed(1)},${yTop.toFixed(1)} L ${(xRear - rPx).toFixed(1)},${yTop.toFixed(1)}`
    : `L ${(xRear - rPx).toFixed(1)},${yTop.toFixed(1)}`;
  const outerPath = [
    `M ${xFront.toFixed(1)},${yGround.toFixed(1)} L ${xFront.toFixed(1)},${yFilletFront.toFixed(1)}`,
    `A ${rPx.toFixed(1)},${rPx.toFixed(1)} 0 0,1 ${(xFront + rPx).toFixed(1)},${yFlatRoof.toFixed(1)}`,
    topSeg,
    `A ${rPx.toFixed(1)},${rPx.toFixed(1)} 0 0,1 ${xRear.toFixed(1)},${yFillet.toFixed(1)}`,
    `L ${xRear.toFixed(1)},${yGround.toFixed(1)} Z`,
  ].join(' ');
  elements.push(`<path d="${outerPath}" fill="url(#hatch-sec2)" stroke="#d9a441" stroke-width="1.8"/>`);

  const [, yCeil] = map(0, hKorpus);
  const [, yFloor] = map(0, hFloor);
  if (spec.opts.mode === 'interior') {
    elements.push(`<line x1="${(xFront - 6).toFixed(1)}" y1="${yCeil.toFixed(1)}" x2="${(xRear + 6).toFixed(1)}" y2="${yCeil.toFixed(1)}" stroke="#e07a5f" stroke-width="1.2" stroke-dasharray="6,3"/>`);
  }

  const [xFIn] = map(yFrontIn, 0);
  const [xBafF] = map(yBaffleFront, 0);
  const [xVestF] = map(yVestFront, 0);
  const [xRIn] = map(yRearIn, 0);

  // Front corridor & sunken vestibule (EXACT SAME floor level yFloor = hFloor!)
  elements.push(`<rect x="${xFIn.toFixed(1)}" y="${yCeil.toFixed(1)}" width="${(xBafF - xFIn).toFixed(1)}" height="${(yFloor - yCeil).toFixed(1)}" fill="#141920" stroke="#8a95a5" stroke-width="1.1"/>`);
  elements.push(`<rect x="${xVestF.toFixed(1)}" y="${yCeil.toFixed(1)}" width="${(xRIn - xVestF).toFixed(1)}" height="${(yFloor - yCeil).toFixed(1)}" fill="#141920" stroke="#8a95a5" stroke-width="1.1"/>`);

  // 3-step entrance embrasure R241A piercing baffle wall (schodky směrem do chodbičky!)
  const bafT = Math.abs(yBaffleFront - yVestFront);
  const eTopPts = [], eBotPts = [];
  for (let i = 0; i < entrEmbr.steps.length; i++) {
    const st = entrEmbr.steps[i];
    const ym = yVestFront + bafT * st.d;
    const hh = st.h / 2;
    if (i > 0) {
      const phh = entrEmbr.steps[i - 1].h / 2;
      eTopPts.push([ym, entrEmbr.z + phh]); eBotPts.push([ym, entrEmbr.z - phh]);
    }
    eTopPts.push([ym, entrEmbr.z + hh]); eBotPts.push([ym, entrEmbr.z - hh]);
  }
  eTopPts.push([yBaffleFront, entrEmbr.z + entrEmbr.innerH / 2]);
  eBotPts.push([yBaffleFront, entrEmbr.z - entrEmbr.innerH / 2]);
  elements.push(`<path d="${ptsToPath([...eTopPts, ...eBotPts.reverse()], map)}" fill="#141920" stroke="#6b9ac4" stroke-width="1.1"/>`);
  elements.push(`<text x="${((xBafF + xVestF) / 2).toFixed(1)}" y="${(map(0, entrEmbr.z + 0.25)[1]).toFixed(1)}" text-anchor="middle" fill="#6b9ac4" font-size="8.5" font-family="JetBrains Mono, monospace">R241A</text>`);

  // Outer entrance doorway R238 ABOVE raised 18 cm threshold (práh ven!)
  const [, yDoorTop]  = map(0, doorOuterSillZ + doorOuterH);
  const [, yDoorSill] = map(0, doorOuterSillZ);
  elements.push(`<rect x="${xRIn.toFixed(1)}" y="${yDoorTop.toFixed(1)}" width="${(xRear - xRIn).toFixed(1)}" height="${(yDoorSill - yDoorTop).toFixed(1)}" fill="#141920" stroke="#e8e6e3" stroke-width="1.2"/>`);
  elements.push(`<text x="${((xRIn + xRear) / 2).toFixed(1)}" y="${(yDoorSill + 10).toFixed(1)}" text-anchor="middle" fill="#d9a441" font-size="7.5" font-family="JetBrains Mono, monospace">práh</text>`);

  // Horizontal chain dimensions
  const yD1 = yGround + 24;
  const yD2 = yGround + 54;
  elements.push(dimLineH(xFront, xFIn, yD1, fmtM(tFront), yGround, '#9aa5b4'));
  elements.push(dimLineH(xFIn, xBafF, yD1, '1,00', yGround, '#9aa5b4'));
  elements.push(dimLineH(xBafF, xVestF, yD1, '0,45', yGround, '#9aa5b4'));
  elements.push(dimLineH(xVestF, xRIn, yD1, '0,70', yGround, '#9aa5b4'));
  elements.push(dimLineH(xRIn, xRear, yD1, fmtM(tRear), yGround, '#9aa5b4'));
  elements.push(dimLineH(xFront, xRear, yD2, `celková hloubka ${fmtDual(dTotal, spec)}`, yGround, '#d9a441'));

  // Vertical dimensions
  const xV1 = xRear + 22;
  const xV2 = xRear + 54;
  elements.push(dimLineV(xV1, yFloor, yGround, fmtM(hFloor), xRear, '#9aa5b4'));
  elements.push(dimLineV(xV1, yDoorTop, yDoorSill, fmtM(doorOuterH), xRear, '#e8e6e3'));
  elements.push(dimLineV(xV1, yTop, yCeil, fmtM(hRoof), xRear, '#9aa5b4'));
  elements.push(dimLineV(xV2, yTop, yGround, fmtDual(hTotal, spec), xRear, '#d9a441'));

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Příčný řez II-II' ${spec.name}">
${svgDefs('sec2')}
${elements.join('\n')}
</svg>`;
}
