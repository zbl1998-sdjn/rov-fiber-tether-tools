/**
 * Does the battery last there and back? Fiber carries no power, so this decides the job.
 * Five ways to work it out, by vehicle: see VEHICLES in traits.mjs.
 */
import { BATTERY_COLD, GROUNDS, VEHICLES } from "./traits.mjs";
import { batteryBar } from "../draw/gauges.mjs";
import { optionsOf, quoteHref, round } from "./kit.mjs";
import { fiberForRun } from "./fiber-order.mjs";
import { canisters, drySpools, madeToOrder, spoolTable } from "./pick.mjs";

const G = 9.80665;
/** Motor, gearbox and controller together. Small robots are often between 40 and 60%. */
const DRIVE_EFFICIENCY = 0.5;

/** Thrusters: drag grows with the square of the speed, power with the cube. */
export const waterPower = ({ knownW, knownMs, speedMs }) => knownW * (speedMs / knownMs) ** 3;

/** Wheels: rolling resistance and slope. Downhill counts as level ground, because the motors still run. */
export function wheelPower({ massKg, rolling, slopePct, speedMs }) {
  const angle = Math.atan(slopePct / 100);
  return (massKg * G * (rolling * Math.cos(angle) + Math.max(0, Math.sin(angle))) * speedMs) / DRIVE_EFFICIENCY;
}

/** The makers do not say how fast they drove for their distance. This is our assumption. */
const MAKER_TEST_MS = 1;

/**
 * Power that belongs to the maker's distance on one battery (flat, hard ground, no load), plus what load, soft ground
 * and slope cost on top. Driving costs the same energy per km at any speed, but the computer on board runs by the hour:
 * at half the speed it costs twice as much per km.
 * maker = the row in VEHICLES, so a bigger battery or a heavier robot does not change the starting point.
 */
export function rangePower(maker, { massKg, rolling, slopePct, speedMs }) {
  const perKm = maker.batteryWh / maker.rangeKm;
  const drivePerKm = perKm - maker.onboardW / (MAKER_TEST_MS * 3.6);
  const flat = Math.max(perKm * speedMs * 3.6, drivePerKm * speedMs * 3.6 + maker.onboardW); // never further than the maker says
  const asTested = wheelPower({ massKg: maker.massKg, rolling: GROUNDS.hard.rolling, slopePct: 0, speedMs });
  return flat + Math.max(0, wheelPower({ massKg, rolling, slopePct, speedMs }) - asTested);
}

const METHODS = {
  // the maker's distance already contains the computer on board, so it is taken off here and added again by energyPlan
  range: (v) => {
    const maker = VEHICLES[v.vehicle];
    const { rolling } = GROUNDS[v.ground];
    const drive = (slopePct) => rangePower(maker, { ...v, rolling, slopePct }) - maker.onboardW;
    return { outW: drive(v.slopePct), backW: drive(-v.slopePct), holdW: 0 };
  },
  water: (v) => ({ outW: waterPower(v), backW: waterPower(v), holdW: waterPower({ ...v, speedMs: Math.abs(v.currentMs) }) }),
  wheels: (v) => {
    const { rolling } = GROUNDS[v.ground];
    return { outW: wheelPower({ ...v, rolling }), backW: wheelPower({ ...v, rolling, slopePct: -v.slopePct }), holdW: 0 };
  },
  watts: (v) => ({ outW: v.driveW, backW: v.driveW, holdW: 0 }),
};

/**
 * Longest distance one way, and what the planned route needs. With a maker's run time the unit is hours,
 * otherwise watt-hours; the reserve comes off first either way.
 */
export function energyPlan(v) {
  const { method, wet } = VEHICLES[v.vehicle];
  const current = wet ? v.currentMs : 0;
  const outMs = v.speedMs - current;
  const backMs = v.speedMs + current;
  const drives = v.comeBack === "drive";
  if (outMs <= 0 || (drives && backMs <= 0)) return { possible: false, stuck: outMs <= 0 ? "out" : "back" };
  const hoursOut = 1 / (outMs * 3.6);
  const hoursBack = drives ? 1 / (backMs * 3.6) : 0;
  const workH = v.workMin / 60;
  const keep = ((100 - v.keepPct) / 100) * BATTERY_COLD[v.cold].left;
  const hours = (km) => km * (hoursOut + hoursBack) + workH;
  if (method === "hours") return { possible: true, unit: "h", perKm: hoursOut + hoursBack, outPerKm: hoursOut, work: workH, total: v.runHours, usable: v.runHours * keep, hours, driveW: 0 };
  const { outW, backW, holdW } = METHODS[method](v);
  const outPerKm = hoursOut * (outW + v.onboardW);
  return { possible: true, unit: "Wh", perKm: outPerKm + hoursBack * (backW + v.onboardW), outPerKm, total: v.batteryWh, work: workH * (v.onboardW + holdW), usable: v.batteryWh * keep, hours, driveW: Math.max(outW, backW) };
}

export const longestKm = (plan) => (plan.possible ? Math.max(0, (plan.usable - plan.work) / plan.perKm) : 0);

function verdict(plan, v) {
  if (!plan.possible) return { tone: "bad", headline: plan.stuck === "out" ? "The current is as fast as the vehicle" : "It gets in with the current, but not back out" };
  const max = longestKm(plan);
  if (max >= v.routeKm) return { tone: "good", headline: `The battery lasts for ${v.routeKm} km${v.comeBack === "drive" ? " and back" : ""}` };
  return { tone: "bad", headline: `The battery lasts for about ${round(max, 1)} km, not ${v.routeKm} km` };
}

const amount = (n, unit) => (unit === "h" ? round(n, 1) : Math.round(n));

function advice(plan, need, v) {
  if (!plan.possible) return [plan.stuck === "out" ? "Drive faster, wait for slack water, or start from the other end." : "Start from the other end, so that the current helps on the way back. Or have the vehicle pulled back by a line."];
  if (need <= plan.usable) return ["Test it once near the entrance with your real load, and note how much battery one kilometer takes."];
  const more = plan.unit === "h" ? "Take a larger or a second battery" : `Take at least ${Math.ceil(need / (((100 - v.keepPct) / 100) * BATTERY_COLD[v.cold].left))} Wh on board`;
  return [`${more}, or pull the vehicle back with a separate line.`, v.comeBack === "drive" ? "A second entrance halves the distance: start from both ends." : "Less light and fewer sensors also give you more distance."];
}

const EXPLAIN = {
  hours: "Speed is a starting value: enter yours. Load, lights and current shorten the run time.",
  range: "From the maker's distance on one battery. Soft ground, slope and slow driving take more.",
  water: "Drive power grows with the cube of the speed: half the speed needs one eighth.",
  wheels: "From weight, ground and slope, with half of the energy lost in motor and gears.",
  watts: "Tracks and crawlers differ too much for a formula, so enter the power you measured.",
};

/** Which figures of a named vehicle come from its data sheet. */
const FROM_MAKER = { hours: "Run time", range: "Distance and battery", water: "Battery and full speed" };

function numbers(plan, need, orderKm, v) {
  if (!plan.possible) return [["Fiber to order", `${orderKm} km`]];
  return [
    ["Longest distance one way", `${round(longestKm(plan), 1)} km`],
    ["Your route needs", `${amount(need, plan.unit)} of ${amount(plan.usable, plan.unit)} ${plan.unit}`, true],
    plan.driveW ? ["Drive power", `${Math.round(plan.driveW)} W`] : ["Speed", `${v.speedMs} m/s`],
    ["Time for the job", `${round(plan.hours(v.routeKm), 1)} h`],
    ["Fiber to order", `${orderKm} km`],
  ];
}

const picture = (plan, v) => batteryBar({ unit: plan.unit, usable: plan.usable, total: plan.total, pieces: [{ name: "Way in", value: plan.outPerKm * v.routeKm }, { name: "Work at the far end", value: plan.work }, { name: "Way back", value: (plan.perKm - plan.outPerKm) * v.routeKm }] });

function run(v) {
  const vehicle = VEHICLES[v.vehicle];
  const plan = energyPlan(v);
  const need = plan.possible ? plan.perKm * v.routeKm + plan.work : 0;
  const orderKm = fiberForRun({ routeKm: v.routeKm, extraM: 0, trip: v.comeBack === "drive" ? "return" : "oneway", reservePct: 10 });
  const underwater = vehicle.wet || vehicle.submersible === true;
  // crawlers scrape along the wall, so they get the stronger cable
  const suited = !underwater ? drySpools(orderKm) : vehicle.submersible ? canisters(orderKm).reverse() : canisters(orderKm);
  const spool = suited.find((r) => r.sku) ?? madeToOrder(underwater ? "U" : "A", orderKm);
  return {
    ...verdict(plan, v),
    ...(plan.possible && { picture: picture(plan, v) }),
    kpis: numbers(plan, need, orderKm, v),
    steps: advice(plan, need, v),
    table: suited.length ? spoolTable(suited) : null,
    note: [EXPLAIN[vehicle.method], vehicle.say, `${v.keepPct}% stays in reserve.`, vehicle.source ? `${FROM_MAKER[vehicle.method]} from the maker, with whom we have no business link.` : "Starting values are examples."].filter(Boolean).join(" "),
    source: vehicle.source,
    quote: {
      label: `Get a quote for ${orderKm} km of fiber`,
      href: quoteHref({ series: spool.series, sku: spool.sku, length: orderKm, od: spool.od, bulkhead: underwater ? "yes" : "", items: `${underwater ? "aramid-tether-spool" : "microfiber-spool"},fiber-transceiver`, notes: `Vehicle: ${vehicle.name}`, ref: "tool:battery-range" }),
    },
    data: { maxOneWayKm: round(longestKm(plan), 2), enough: longestKm(plan) >= v.routeKm, fiberKm: orderKm, sku: spool.sku, ...(plan.possible && { needed: amount(need, plan.unit), usable: amount(plan.usable, plan.unit), unit: plan.unit }) },
  };
}

const BROUGHT = ["runHours", "batteryWh", "knownW", "knownMs", "massKg", "driveW", "onboardW", "speedMs"];
const vehiclePresets = Object.fromEntries(Object.entries(VEHICLES).map(([id, row]) => [id, { ...(row.method === "range" && { ground: "hard" }), ...Object.fromEntries(BROUGHT.filter((k) => row[k] !== undefined).map((k) => [k, row[k]])) }]));
const having = (test) => ({ vehicle: Object.keys(VEHICLES).filter((id) => test(VEHICLES[id])) });
/** A vehicle without a data sheet: its figures have to come from the person. */
const isOwn = (v) => !VEHICLES[v.vehicle].source;
const by = (...methods) => having((row) => methods.includes(row.method));

export const BATTERY_RANGE = {
  id: "battery-range",
  page: "/tools/rov-battery-life-calculator/",
  mcp: "estimate_battery_range",
  title: "Will the battery last there and back?",
  lead: "Fiber carries no power. Choose your vehicle, and its own numbers are filled in.",
  ai: "Use this when someone plans a long run with a battery vehicle on a fiber tether: BlueROV2, Boxfish, Blueye X3, CHASING M2 PRO, FIFISH V6, Deep Trekker ROVs and crawlers, Clearpath Jackal, Husky or Warthog, AgileX Scout, Hunter or Bunker, Husarion Panther or Lynx, Robotnik RB-SUMMIT, DEEP Robotics X30, Boston Dynamics Spot, Unitree A2, B2, B2-W or Go2, or any other ROV, wheeled or tracked robot. Estimates the longest distance out and back, what the planned route needs, and how much fiber to order. Water current, slope, ground, cold and work time are included.",
  presets: { vehicle: vehiclePresets },
  fields: [
    { id: "vehicle", label: "Vehicle", options: optionsOf(VEHICLES), value: "bluerov2", must: true },
    { id: "routeKm", label: "Distance one way (km, or write miles)", type: "length", min: 0.01, max: 60, value: 2, must: true },
    { id: "comeBack", label: "Way back", options: [["drive", "Drives back"], ["line", "Pulled back by a line, or collected"]], value: "drive" },
    { id: "runHours", label: "Run time of the vehicle (h)", min: 0.1, max: 200, value: 4, show: by("hours"), must: isOwn },
    { id: "batteryWh", label: "Battery (Wh = volts × amp-hours)", min: 1, max: 1000000, value: 266, show: by("water", "wheels", "watts", "range"), must: isOwn },
    { id: "speedMs", label: "Speed, through the water or on the ground (m/s)", min: 0.01, max: 10, value: 0.5 },
    { id: "currentMs", label: "Current against you on the way in (m/s), minus = with you", min: -5, max: 5, value: 0, show: having((row) => row.wet) },
    { id: "knownW", label: "Power at full speed (W)", min: 1, max: 100000, value: 380, show: by("water"), more: true, must: isOwn },
    { id: "knownMs", label: "Full speed (m/s)", min: 0.1, max: 10, value: 1.5, show: by("water"), more: true, must: isOwn },
    { id: "massKg", label: "Weight of the robot with its load (kg)", min: 0.5, max: 20000, value: 40, show: by("wheels", "range"), must: isOwn },
    { id: "ground", label: "Ground", options: optionsOf(GROUNDS), value: "gravel", show: by("wheels", "range") },
    { id: "slopePct", label: "Slope on the way in (%), minus = down", min: -60, max: 60, value: 0, show: by("wheels", "range") },
    { id: "driveW", label: "Drive power you measured (W)", min: 1, max: 100000, value: 150, show: by("watts"), must: isOwn },
    { id: "onboardW", label: "Lights, camera, computer (W)", max: 100000, value: 40, show: by("water", "wheels", "watts", "range"), more: true },
    { id: "workMin", label: "Work at the far end (minutes)", max: 2880, value: 15, more: true },
    { id: "cold", label: "Battery temperature", options: optionsOf(BATTERY_COLD), value: "warm", more: true },
    { id: "keepPct", label: "Battery to keep in reserve (%)", max: 90, value: 25, more: true },
  ],
  run,
};
