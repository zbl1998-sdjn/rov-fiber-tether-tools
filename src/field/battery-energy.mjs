/**
 * Energy of a battery run, without texts. Five methods, see VEHICLES in traits.mjs, each worked out three times:
 * cautious, usual and best case. The spreads say how far they lie apart and why.
 */
import { BATTERY_COLD, GROUNDS, VEHICLES } from "./traits.mjs";
import { inBands } from "./bands.mjs";

const G = 9.80665;

/**
 * Run time and distance: makers measure "up to" with light use. Blue Robotics gives 4 h light and 2 h normal use.
 * Half of an "up to" figure is a planning scenario, not a measured lower bound.
 * average: the maker calls it average, nominal or normal use, or states the load. known: the person measured it.
 */
const TIME_SPREAD = {
  upTo: { cautious: 0.5, usual: 0.75, best: 1 },
  average: { cautious: 0.7, usual: 1, best: 1.2 },
  known: { cautious: 0.8, usual: 1, best: 1.1 },
};
/** Power at full speed: 600 W for a BlueROV2 becomes 810 W (thruster tables of its maker) or 390 W (reading of an owner). */
const WATER_SPREAD = { cautious: 1.35, usual: 1, best: 0.65 };
/**
 * Holding depth and heading, as a share of the full power. With it a BlueROV2 at 0.5 m/s takes 64 to 110 W. Its maker's
 * run times with 231 Wh say 58 W for light and 115 W for normal use.
 */
const HOLDING = { cautious: 0.05, usual: 0.02, best: 0 };
const KNOWN_POWER_SPREAD = { cautious: 1.25, usual: 1, best: 0.9 };
/** Motor, gearbox and controller together. */
const DRIVE_EFFICIENCY = { cautious: 0.4, usual: 0.5, best: 0.6 };
/**
 * Turning and starting are estimated as extra work per unit distance divided by weight.
 * On hard ground this gives a usual total of 0.05 / 0.5 + 0.15 = 0.25. Check against a loaded run.
 */
const TURNING = { cautious: 0.28, usual: 0.15, best: 0 };

/** Thrusters: drag grows with the square of the speed, power with the cube. */
export const waterPower = ({ knownW, knownMs, speedMs }) => knownW * (speedMs / knownMs) ** 3;

/** Wheels: rolling resistance, turning and slope. Downhill counts as level ground, because the motors still run. */
export function wheelPower({ massKg, rolling, slopePct, speedMs }, band = "usual") {
  const angle = Math.atan(Math.max(0, slopePct) / 100);
  const pull = (rolling * Math.cos(angle) + Math.max(0, Math.sin(angle))) / DRIVE_EFFICIENCY[band] + TURNING[band];
  return massKg * G * pull * speedMs;
}

/** The makers do not say how fast they drove for their distance. This is our assumption. */
const MAKER_TEST_MS = 1;

/**
 * Power that belongs to the maker's distance on one battery (flat, hard ground, no load), plus what load, soft ground
 * and slope cost on top. Driving costs the same energy per km at any speed, but the computer on board runs by the hour:
 * at half the speed it costs twice as much per km.
 * maker = the row in VEHICLES, so a bigger battery or a heavier robot does not change the starting point.
 */
export function rangePower(maker, { massKg, rolling, slopePct, speedMs }, band = "best") {
  const perKm = maker.batteryWh / (maker.rangeKm * TIME_SPREAD.upTo[band]);
  const drivePerKm = perKm - maker.onboardW / (MAKER_TEST_MS * 3.6);
  const flat = Math.max(perKm * speedMs * 3.6, drivePerKm * speedMs * 3.6 + maker.onboardW); // never further than the maker says
  const asTested = wheelPower({ massKg: maker.massKg, rolling: GROUNDS.hard.rolling, slopePct: 0, speedMs }, band);
  return flat + Math.max(0, wheelPower({ massKg, rolling, slopePct, speedMs }, band) - asTested);
}

const METHODS = {
  // the maker's distance already contains the computer on board, so it is taken off here and added again by energyPlan
  range: (v, band) => {
    const maker = VEHICLES[v.vehicle];
    const { rolling } = GROUNDS[v.ground];
    const drive = (slopePct) => rangePower(maker, { ...v, rolling, slopePct }, band) - maker.onboardW;
    return { outW: drive(v.slopePct), backW: drive(-v.slopePct), holdW: 0 };
  },
  water: (v, band) => {
    const k = (VEHICLES[v.vehicle].source ? WATER_SPREAD : KNOWN_POWER_SPREAD)[band];
    const at = (speedMs) => k * waterPower({ ...v, speedMs }) + HOLDING[band] * v.knownW;
    return { outW: at(v.speedMs), backW: at(v.speedMs), holdW: at(Math.abs(v.currentMs)) };
  },
  wheels: (v, band) => {
    const { rolling } = GROUNDS[v.ground];
    return { outW: wheelPower({ ...v, rolling }, band), backW: wheelPower({ ...v, rolling, slopePct: -v.slopePct }, band), holdW: 0 };
  },
  watts: (v, band) => ({ outW: v.driveW * KNOWN_POWER_SPREAD[band], backW: v.driveW * KNOWN_POWER_SPREAD[band], holdW: 0 }),
};

/** Hours to plan with. A maker's span (1–4 h) is used as it stands, everything else by its spread. */
function hoursIn(v, band) {
  const row = VEHICLES[v.vehicle];
  const asPublished = Boolean(row.source) && v.runHours === row.runHours;
  if (asPublished && row.span) return { cautious: row.span[0], usual: (row.span[0] + row.span[1]) / 2, best: row.span[1] }[band];
  return v.runHours * TIME_SPREAD[asPublished ? row.stated ?? "upTo" : "known"][band];
}

/**
 * Longest distance one way, and what the planned route needs. With a maker's run time the unit is hours,
 * otherwise watt-hours; the reserve comes off first either way.
 */
export function energyPlan(v, band = "cautious") {
  const { method, wet } = VEHICLES[v.vehicle];
  const current = wet ? v.currentMs : 0;
  if (method === "water" && v.speedMs > v.knownMs) return { possible: false, stuck: "speed" };
  if (method === "water" && v.workMin > 0 && Math.abs(current) >= v.knownMs) return { possible: false, stuck: "hold" };
  const outMs = v.speedMs - current;
  const backMs = v.speedMs + current;
  const drives = v.comeBack === "drive";
  if (outMs <= 0 || (drives && backMs <= 0)) return { possible: false, stuck: outMs <= 0 ? "out" : "back" };
  const hoursOut = 1 / (outMs * 3.6);
  const hoursBack = drives ? 1 / (backMs * 3.6) : 0;
  const workH = v.workMin / 60;
  const keep = ((100 - v.keepPct) / 100) * BATTERY_COLD[v.cold].left;
  const hours = (km) => km * (hoursOut + hoursBack) + workH;
  if (method === "hours") {
    const total = hoursIn(v, band);
    return { possible: true, unit: "h", perKm: hoursOut + hoursBack, outPerKm: hoursOut, work: workH, total, usable: total * keep, hours, driveW: 0 };
  }
  const { outW, backW, holdW } = METHODS[method](v, band);
  const outPerKm = hoursOut * (outW + v.onboardW);
  return { possible: true, unit: "Wh", perKm: outPerKm + hoursBack * (backW + v.onboardW), outPerKm, total: v.batteryWh, work: workH * (v.onboardW + holdW), usable: v.batteryWh * keep, hours, driveW: drives ? Math.max(outW, backW) : outW };
}

export const longestKm = (plan) => (plan.possible ? Math.max(0, (plan.usable - plan.work) / plan.perKm) : 0);
/** Longest distance one way: { cautious, usual, best } in km. */
export const reachBands = (v) => inBands((band) => longestKm(energyPlan(v, band)));
