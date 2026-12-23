/**
 * Pure engineering calculation functions shared by browser calculators and Node unit tests.
 */

export const LINK_PRESETS = {
  typical: {
    label: "Typical Bench / Field (OTDR + Low-Loss Connectors)",
    rate1310: 0.336,
    rate1550: 0.19,
    connDb: 0.3,
    spliceDb: 0.05,
    bulkheadDb: 0.5,
    forjDb: 1.5,
    bend1550Db: 0.5,
    bend1310Db: 0.25,
  },
  worst: {
    label: "Conservative limits (ANSI/TIA-568.3 component ceilings 0.75 / 0.30 dB + factory fiber limit 0.35 / 0.25 dB/km)",
    rate1310: 0.35,
    rate1550: 0.25,
    connDb: 0.75,
    spliceDb: 0.3,
    bulkheadDb: 0.75,
    forjDb: 2.0,
    bend1550Db: 0.5,
    bend1310Db: 0.25,
  },
};

/** Our made-to-order long-range pair. */
export const LONG_RANGE_DB = 24;

/** True when the long-range pair closes a link that this budget does not. */
export const longRangeHelps = ({ budgetDb, loss1310, loss1550, marginTargetDb }) => budgetDb < LONG_RANGE_DB && Math.max(loss1310, loss1550) + marginTargetDb <= LONG_RANGE_DB;

/** Group index of G.657A2 at 1550 nm, from the fiber data sheet. */
const GROUP_INDEX_1550 = 1.4688;

const positive = (v) => (v !== undefined && v !== "" && Number(v) > 0 ? Number(v) : undefined);

export function calculateLinkBudget({
  distanceKm,
  connectors = 3,
  splices = 2,
  bulkheads = 0,
  forj = 0,
  budgetDb = 18,
  txPowerDbm,
  rxSensitivityDbm,
  rxOverloadDbm,
  profile,
  preset,
  forjLossDb,
  bulkheadLossDb,
  bendAllowanceDb,
  connectorLossDb,
  spliceLossDb,
  rate1310: ownRate1310,
  rate1550: ownRate1550,
  extraLossDb = 0,
  marginTargetDb = 3,
}) {
  const resolvedPreset = preset === "worst" || (!preset && profile === "spec") ? "worst" : "typical";
  const p = LINK_PRESETS[resolvedPreset];

  const dist = Math.max(0.1, Number(distanceKm) || 1);
  const connCount = Math.max(0, Number(connectors) || 0);
  const spliceCount = Math.max(0, Number(splices) || 0);
  const bhCount = Math.max(0, Number(bulkheads) || 0);
  const forjCount = Math.max(0, Number(forj) || 0);
  const bhUnit = bulkheadLossDb !== undefined ? Math.max(0, Number(bulkheadLossDb) || 0) : p.bulkheadDb;
  const forjUnit = forjLossDb !== undefined ? Math.max(0, Number(forjLossDb) || 0) : p.forjDb;
  const bend1550 = bendAllowanceDb !== undefined ? Math.max(0, Number(bendAllowanceDb) || 0) : p.bend1550Db;
  const bend1310 = Number((bend1550 * 0.5).toFixed(2));
  const rate1310 = positive(ownRate1310) ?? (profile === "otdr" ? 0.336 : profile === "spec" ? 0.35 : p.rate1310);
  const rate1550 = positive(ownRate1550) ?? (profile === "otdr" ? 0.19 : profile === "spec" ? 0.25 : p.rate1550);
  const extraLoss = Math.max(0, Number(extraLossDb) || 0);

  const hasTxRx = Number.isFinite(Number(txPowerDbm)) && txPowerDbm !== "" && txPowerDbm !== null &&
    Number.isFinite(Number(rxSensitivityDbm)) && rxSensitivityDbm !== "" && rxSensitivityDbm !== null;
  const effectiveBudget = hasTxRx ? Number((Number(txPowerDbm) - Number(rxSensitivityDbm)).toFixed(2)) : Number(budgetDb);

  // Legacy explicit profile ("otdr" | "spec") without new physical terms omits bend/bulkhead/forj unless >0
  const useBend = preset !== undefined || bhCount > 0 || forjCount > 0 || bendAllowanceDb !== undefined;
  const b13 = useBend ? bend1310 : 0;
  const b15 = useBend ? bend1550 : 0;
  const cUnit = connectorLossDb !== undefined ? Math.max(0, Number(connectorLossDb) || 0) : profile === "spec" && !preset ? 0.3 : profile === "otdr" && !preset ? 0.3 : p.connDb;
  const sUnit = spliceLossDb !== undefined ? Math.max(0, Number(spliceLossDb) || 0) : profile === "spec" && !preset ? 0.05 : profile === "otdr" && !preset ? 0.05 : p.spliceDb;

  const fiber1310 = Number((dist * rate1310).toFixed(2));
  const fiber1550 = Number((dist * rate1550).toFixed(2));
  const connLoss = Number((connCount * cUnit).toFixed(2));
  const spliceLoss = Number((spliceCount * sUnit).toFixed(2));
  const bhLoss = Number((bhCount * bhUnit).toFixed(2));
  const forjLoss = Number((forjCount * forjUnit).toFixed(2));

  const loss1310 = Number((fiber1310 + connLoss + spliceLoss + bhLoss + forjLoss + extraLoss + b13).toFixed(2));
  const loss1550 = Number((fiber1550 + connLoss + spliceLoss + bhLoss + forjLoss + extraLoss + b15).toFixed(2));
  const margin1310 = Number((effectiveBudget - loss1310).toFixed(2));
  const margin1550 = Number((effectiveBudget - loss1550).toFixed(2));
  const target = Math.max(0, Number(marginTargetDb) || 0);

  let overloadWarning = false;
  let overloadMessage = "";
  const hasOverload = Number.isFinite(Number(rxOverloadDbm)) && rxOverloadDbm !== "" && rxOverloadDbm !== null &&
    Number.isFinite(Number(txPowerDbm)) && txPowerDbm !== "" && txPowerDbm !== null;
  if (hasOverload) {
    const minLoss = Math.min(loss1310, loss1550);
    const estRxMax = Number((Number(txPowerDbm) - minLoss).toFixed(2));
    if (estRxMax > Number(rxOverloadDbm)) {
      overloadWarning = true;
      overloadMessage = `Too much light for the receiver (about ${estRxMax} dBm, limit ${Number(rxOverloadDbm)} dBm). Add an attenuator or use short-range optics.`;
    }
  }

  let status = "PASS";
  if (margin1550 < 0 || margin1310 < 0) status = "EXCEEDS_STANDARD_BUDGET";
  else if (margin1310 < target || margin1550 < target) status = "LOW_MARGIN";

  // Longest fiber that still keeps the safety margin, with every other part unchanged
  const reach = (loss, fiber, rate) => Math.max(0, Math.floor(((effectiveBudget - target - (loss - fiber)) / rate) * 10) / 10);
  const maxReach1310Km = reach(loss1310, fiber1310, rate1310);
  const maxReach1550Km = reach(loss1550, fiber1550, rate1550);

  return {
    distanceKm: dist,
    maxReach1310Km,
    maxReach1550Km,
    maxReachKm: Math.min(maxReach1310Km, maxReach1550Km),
    delayUs: Number(((dist * GROUP_INDEX_1550) / 0.299792458).toFixed(1)),
    preset: resolvedPreset,
    budgetDb: effectiveBudget,
    marginTargetDb: target,
    loss1310,
    loss1550,
    margin1310,
    margin1550,
    status,
    overloadWarning,
    overloadMessage,
    assumptions: {
      rate1310,
      rate1550,
      connectorDb: cUnit,
      spliceDb: sUnit,
      bulkheadDb: bhUnit,
      forjDb: forjUnit,
      bend1310Db: b13,
      bend1550Db: b15,
      source: resolvedPreset === "worst" ? "calculated-conservative-limits" : "calculated-from-otdr-typical-attenuation",
    },
    breakdown: {
      fiber1310,
      fiber1550,
      connectors: connLoss,
      splices: spliceLoss,
      bulkheads: bhLoss,
      forj: forjLoss,
      extra: extraLoss,
      bend1310: b13,
      bend1550: b15,
    },
  };
}

const SERIES_U_CABLES = {
  "0.50": { odMm: 0.5, gPerKm: 248, cableDensity: 1.25, tensile: "> 150 N", tensileN: 150 },
  "0.65": { odMm: 0.65, gPerKm: 430, cableDensity: 1.3, tensile: "> 200 N", tensileN: 200 },
};

/** Buyer's own cable: density follows from its diameter and mass per km. */
function ownCable(odMm, gPerKm) {
  const od = Math.max(0.1, Number(odMm) || 1);
  const mass = Math.max(1, Number(gPerKm) || 1000);
  return { odMm: od, gPerKm: mass, cableDensity: mass / (Math.PI * (od / 2) ** 2 * 1000), tensile: "See its data sheet", tensileN: 0 };
}

export function calculateSubseaBuoyancy({ variant = "0.50", lengthKm = 5, waterDensity = 1.025, copperOdMm = 7.6, customOdMm, customGPerKm }) {
  const cable = variant === "custom" ? ownCable(customOdMm, customGPerKm) : SERIES_U_CABLES[String(variant)] ?? SERIES_U_CABLES["0.50"];
  const { odMm, gPerKm, cableDensity, tensile, tensileN } = cable;

  const dist = Math.max(0.1, Number(lengthKm) || 1);
  const wDens = Number(waterDensity) || 1.025;
  const air = (gPerKm * dist) / 1000;
  const airKg = Number(air.toFixed(3));
  const wetKg = Number((air * (1 - wDens / cableDensity)).toFixed(3));
  const refCopper = Math.max(odMm, Number(copperOdMm) || 7.6);
  const widthReductionPct = Number((((refCopper - odMm) / refCopper) * 100).toFixed(1));

  return {
    odMm,
    gPerKm,
    cableDensity: Number(cableDensity.toFixed(3)), // rounded for reading only, never before the weight in water
    tensile,
    tensileN,
    airKg,
    wetKg,
    widthReductionPct,
    buoyancyState: variant === "custom" ? (wetKg > 0 ? "Your cable sinks in this water" : "Your cable floats in this water") : wetKg > 0 ? "The cable sinks slowly" : "The cable floats",
  };
}
