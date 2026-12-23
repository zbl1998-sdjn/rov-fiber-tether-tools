/**
 * Pure engineering calculation functions shared by browser calculators and Node unit tests.
 */

import { down, kmDown, up } from "./field/bands.mjs";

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

/** Planning scenario only. Confirm both directions against the actual optics. */
export const LONG_RANGE_DB = 24;

/** True when the long-range pair closes a link that this budget does not. */
export const longRangeHelps = ({ budgetDb, loss1310, loss1550, marginTargetDb }) => budgetDb < LONG_RANGE_DB && Math.max(loss1310, loss1550) + marginTargetDb <= LONG_RANGE_DB;

/** Group index of G.657A2 at 1550 nm, from the fiber data sheet. */
const GROUP_INDEX_1550 = 1.4688;

const given = (v) => (typeof v === "string" || typeof v === "number") && String(v).trim() !== "" && Number.isFinite(Number(v));
const value = (v, fallback) => given(v) && Number(v) >= 0 ? Number(v) : fallback;
const rate = (v, fallback) => given(v) && Number(v) > 0 ? Number(v) : fallback;

function assumptions(i, preset, legacy) {
  const p = LINK_PRESETS[preset];
  const hasBend = !legacy || i.bulkheads > 0 || i.forj > 0 || given(i.bendAllowanceDb);
  const bend = hasBend ? value(i.bendAllowanceDb, p.bend1550Db) : 0;
  return {
    rate1310: rate(i.rate1310, p.rate1310),
    rate1550: rate(i.rate1550, p.rate1550),
    connectorDb: value(i.connectorLossDb, legacy ? 0.3 : p.connDb),
    spliceDb: value(i.spliceLossDb, legacy ? 0.05 : p.spliceDb),
    bulkheadDb: value(i.bulkheadLossDb, p.bulkheadDb),
    forjDb: value(i.forjLossDb, p.forjDb),
    bend1310Db: bend / 2,
    bend1550Db: bend,
    source: preset === "worst" ? "calculated-conservative-limits" : "calculated-from-otdr-typical-attenuation",
  };
}

// Design allowances are not guaranteed minimum losses. Unless a lower bound has
// been measured, a passive path can deliver up to the full launch power.
function overload(i) {
  const tx = given(i.txMaxDbm) ? i.txMaxDbm : i.txPowerDbm;
  const loss = value(i.minLossDb, 0);
  const peak = Number((Number(tx) - loss).toFixed(12));
  const overloadWarning = given(tx) && given(i.rxOverloadDbm) && peak > Number(i.rxOverloadDbm);
  const overloadMessage = overloadWarning
    ? `Too much light is possible. With ${loss} dB minimum loss the receiver could see ${up(peak, 3)} dBm (limit ${Number(i.rxOverloadDbm)} dBm). Check maximum launch power and measure loss before adding an attenuator.`
    : "";
  return { overloadWarning, overloadMessage };
}

export function calculateLinkBudget(i = {}) {
  const legacy = !i.preset && ["spec", "otdr"].includes(i.profile);
  const preset = i.preset === "typical" || (legacy && i.profile === "otdr") ? "typical" : "worst";
  const p = assumptions(i, preset, legacy);
  const distanceKm = value(i.distanceKm, 1);
  const marginTargetDb = value(i.marginTargetDb, 3);
  const budgetDb = given(i.txPowerDbm) && given(i.rxSensitivityDbm)
    ? Number(i.txPowerDbm) - Number(i.rxSensitivityDbm) : value(i.budgetDb, 18);
  const parts = {
    connectors: Math.ceil(value(i.connectors, legacy ? 3 : 2)) * p.connectorDb,
    splices: Math.ceil(value(i.splices, 2)) * p.spliceDb,
    bulkheads: Math.ceil(value(i.bulkheads, legacy ? 0 : 1)) * p.bulkheadDb,
    forj: Math.ceil(value(i.forj, 0)) * p.forjDb,
    extra: value(i.extraLossDb, 0),
  };
  const common = Object.values(parts).reduce((a, b) => a + b, 0);
  // Decide on the full path before rounding any individual loss. Remove only
  // floating-point noise at equality, including a reserve of exactly zero.
  const channel = (slope, bend) => {
    const fixed = common + bend;
    const fiber = distanceKm * slope;
    const loss = fixed + fiber;
    const margin = Number((budgetDb - loss).toFixed(12));
    const tolerance = 16 * Number.EPSILON * Math.max(1, Math.abs(budgetDb), loss);
    const reach = kmDown(Math.max(0, Number((budgetDb - marginTargetDb - fixed).toFixed(12)) / slope));
    return { fiber, loss: up(loss, 2), margin: down(Math.abs(margin) <= tolerance ? 0 : margin, 2),
      reach, exceeds: margin < -tolerance, low: margin < marginTargetDb - tolerance };
  };
  const a = channel(p.rate1310, p.bend1310Db);
  const b = channel(p.rate1550, p.bend1550Db);
  return {
    distanceKm, maxReach1310Km: a.reach, maxReach1550Km: b.reach, maxReachKm: Math.min(a.reach, b.reach),
    delayUs: Number(((distanceKm * GROUP_INDEX_1550) / 0.299792458).toFixed(1)),
    preset, budgetDb, marginTargetDb,
    loss1310: a.loss, loss1550: b.loss, margin1310: a.margin, margin1550: b.margin,
    status: a.exceeds || b.exceeds ? "EXCEEDS_STANDARD_BUDGET" : a.low || b.low ? "LOW_MARGIN" : "PASS",
    ...overload(i), assumptions: p,
    breakdown: { fiber1310: a.fiber, fiber1550: b.fiber, ...parts, bend1310: p.bend1310Db, bend1550: p.bend1550Db },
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

  const dist = value(lengthKm, 5);
  const wDens = rate(waterDensity, 1.025);
  const air = (gPerKm * dist) / 1000;
  const airKg = Number(air.toPrecision(15));
  const wet = air * (1 - wDens / cableDensity);
  const wetKg = Math.abs(wet) <= 1e-14 * air ? 0 : Number(wet.toPrecision(15));
  const refCopper = rate(copperOdMm, 7.6);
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
    buoyancyState: wetKg === 0 ? "Neutral buoyancy" : wet > 0 ? "The cable sinks" : "The cable floats",
  };
}
