/**
 * The physics of a cable behind a vehicle. Numbers in newtons and meters, no texts.
 *
 * Dragged cable: each meter adds friction (and skin drag in water), each bend multiplies what is already there
 * (cable pulling equation: straight T = w·L·(μ·cos α + sin α), bend T_out = T_in·e^(μθ)). With the bends spread evenly
 * over the route this becomes dT/dx = a + b·T, so T(L) = (a/b)·(e^(bL) − 1). Where the bends really are matters:
 * all at the start they cost nothing (T = a·L), all at the end they multiply everything (T = a·L·e^(bL)).
 */
import { WATERS } from "./traits.mjs";

const G = 9.80665;
/** Along the cable: 0.01–0.03 is the usual range, https://www.joet.org/journal/view.php?number=3269 */
const SKIN_DRAG = 0.02;
const rad = (degrees) => (degrees * Math.PI) / 180;

/**
 * Friction changes with dirt, water, jacket and pipe: 0.2 to 0.5 in a pipe where 0.35 is the planning value.
 * Pull of a ground robot: half of its weight is usual on firm ground, a third on a wet or dusty floor.
 * Thrust of an ROV: the maker's figure is for a full battery.
 */
export const FRICTION_SPREAD = { cautious: 1.4, usual: 1, best: 0.6 };
export const PULL_SPREAD = { ground: { cautious: 0.7, usual: 1, best: 1.2 }, water: { cautious: 0.8, usual: 1, best: 1 } };

/** Weight per meter in N; negative = the cable floats. */
export function weightPerM({ odMm, gPerM, wetG, cableDensity }, wet, density = WATERS.fresh.density) {
  if (!wet) return (gPerM / 1000) * G;
  // Use specified displacement for finished cables, as in the buoyancy calculator.
  if (cableDensity) return gPerM * (1 - density / (1000 * cableDensity)) * G / 1000;
  const litersPerKm = Math.PI * (odMm / 2) ** 2;
  const known = wetG !== null && wetG !== undefined;
  const grams = known ? wetG - (litersPerKm * (density - WATERS.fresh.density)) / 1000 : gPerM - (litersPerKm * density) / 1000;
  return (grams / 1000) * G;
}

/** Water that moves along the cable, N per meter, with the sign of the speed. */
const skinDrag = (odMm, speedMs, density) => 0.5 * density * SKIN_DRAG * Math.PI * (odMm / 1000) * speedMs * Math.abs(speedMs);
/** Growth per meter from the bends. */
const bendTerm = (friction, bends, angleDeg, lengthM) => (friction * bends * rad(angleDeg)) / lengthM;

/** a = pull added per meter, b = growth per meter from the bends. speedMs: speed of the cable through the water. */
export function pullTerms({ cable, wet, friction, speedMs, lengthM, bends, angleDeg, climbDeg = 0, density = WATERS.fresh.density }) {
  const skin = wet ? skinDrag(cable.odMm, speedMs, density) : 0;
  const weight = weightPerM(cable, wet, density);
  // a floating cable rubs along the roof; a cable that slides down by itself does not push the vehicle
  const a = Math.max(0, friction * Math.abs(weight) * Math.cos(rad(climbDeg)) + weight * Math.sin(rad(climbDeg)) + skin);
  return { a, b: bendTerm(friction, bends, angleDeg, lengthM) };
}

/**
 * Fiber that is already laid does not move, so only the current and its own weight can pull on it, and friction
 * holds it back. Against the vehicle the pull ends up at the vehicle, with the vehicle it ends up at the entrance.
 */
export function laidTerms({ cable, friction, flowMs, lengthM, bends, angleDeg, climbDeg = 0, density = WATERS.fresh.density }) {
  const weight = weightPerM(cable, true, density);
  const along = skinDrag(cable.odMm, flowMs, density) + weight * Math.sin(rad(climbDeg));
  const a = Math.max(0, Math.abs(along) - friction * Math.abs(weight) * Math.cos(rad(climbDeg)));
  // Current and the downslope component can oppose each other.
  return { a, b: bendTerm(friction, bends, angleDeg, lengthM), atEntrance: along < 0 };
}

/** The same without the simplification: legs of { lengthM, bendDeg }, the bend at the end of each leg. */
export const pullAlong = (a, friction, legs) => legs.reduce((pull, leg) => (pull + a * leg.lengthM) * Math.exp(friction * rad(leg.bendDeg)), 0);

export const pullAt = ({ a, b }, lengthM) => (a === 0 ? 0 : b > 0 ? (a / b) * Math.expm1(b * lengthM) : a * lengthM);
/** Distance at which the pull reaches a limit, for the same number of bends per km. */
export const reachFor = ({ a, b }, limitN) => (a <= 0 ? Infinity : b > 0 ? Math.log1p((limitN * b) / a) / b : limitN / a);

/**
 * Pull that is left for a cable. A climb takes part of a ground robot's grip: pull·cos α − weight·sin α.
 * Water takes part of an ROV's thrust: at full speed nothing is left, and drag grows with the square of the speed.
 */
export function pullLeft({ pullN, massKg = 0, climbDeg = 0, fullMs = 0, waterMs = 0 }) {
  const onSlope = massKg > 0 ? Math.min(pullN, pullN * Math.cos(rad(climbDeg)) - massKg * G * Math.sin(rad(climbDeg))) : pullN;
  const inWater = fullMs > 0 ? 1 - (waterMs / fullMs) ** 2 : 1;
  return Math.max(0, onSlope) * Math.max(0, inWater);
}
