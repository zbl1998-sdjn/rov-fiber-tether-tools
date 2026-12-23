/**
 * Does the battery last there and back? Fiber carries no power, so this decides the job.
 * The sums are in battery-energy.mjs. Here are the questions, the words and the picture.
 */
import { BATTERY_COLD, GROUNDS, VEHICLES } from "./traits.mjs";
import { batteryBar } from "../draw/gauges.mjs";
import { bandScale } from "../draw/band-scale.mjs";
import { stack } from "../draw/svg.mjs";
import { asKm, certainty, covers, down, inBands, kmDown, up } from "./bands.mjs";
import { energyPlan, reachBands } from "./battery-energy.mjs";
import { optionsOf, quoteHref } from "./kit.mjs";
import { fiberForRun } from "./fiber-order.mjs";
import { asked, canisters, drySpools, madeToOrder, spoolTable } from "./pick.mjs";

// Re-export the original calculation entry points for existing consumers.
export { energyPlan, longestKm, rangePower, waterPower, wheelPower } from "./battery-energy.mjs";

const TONE = { sure: "good", likely: "warn", lucky: "warn", no: "bad" };

function verdict(plan, reach, v) {
  if (plan.stuck === "speed") return { tone: "bad", headline: "Cruise speed exceeds full speed" };
  if (plan.stuck === "hold") return { tone: "bad", headline: "No thrust left to hold position" };
  if (!plan.possible) return { tone: "bad", headline: plan.stuck === "out" ? "The current is as fast as the vehicle" : "It gets in with the current, but not back out" };
  const sure = certainty(v.routeKm, reach);
  const job = `${asKm(v.routeKm)}${v.comeBack === "drive" ? " and back" : ""}`;
  const count = `Count on ${kmDown(reach.cautious)} km`;
  return { tone: TONE[sure], headline: { sure: `The battery lasts for ${job}`, likely: `Probably enough for ${job}. ${count}`, lucky: `Only enough in the best case. ${count}`, no: `Not enough for ${job}. ${count}` }[sure] };
}

// Avoid displaying a larger need than the available energy on a passing run.
function amounts(plan, need) {
  let digits = plan.unit === "h" ? 1 : 0;
  if (covers(plan.usable, need)) {
    while (digits < 10 && up(need, digits) > down(plan.usable, digits)) digits++;
    if (up(need, digits) > down(plan.usable, digits)) return { needed: plan.usable, usable: plan.usable };
  }
  return { needed: up(need, digits), usable: down(plan.usable, digits) };
}

function advice(plan, need, v) {
  if (plan.stuck === "speed" || plan.stuck === "hold") return ["Check full speed, cruise speed and current before sizing the battery."];
  if (!plan.possible) return [plan.stuck === "out" ? "Drive faster, wait for slack water, or start from the other end." : "Start from the other end, so that the current helps on the way back. Or have the vehicle pulled back by a line."];
  const test = "Test it once near the entrance with your real load, and note how much battery one kilometer takes.";
  if (covers(plan.usable, need)) return [test];
  const more = plan.unit === "h" ? `Allow at least ${up(need)} h of usable time` : `To be safe, take ${up(need / (((100 - v.keepPct) / 100) * BATTERY_COLD[v.cold].left), 0)} Wh on board`;
  return [`${more}, or pull the vehicle back with a separate line.`, v.comeBack === "drive" ? "A second entrance halves the distance: start from both ends." : "Less light and fewer sensors also give you more distance.", test];
}

const EXPLAIN = {
  hours: "Speed is a starting value: enter yours. Check the duty cycle. A published time range uses its short end for planning.",
  range: "The best case is the maker's distance on flat, hard ground without load. Turning, soft ground, slope and slow driving take more.",
  water: "Drive power grows with the cube of the speed: half the speed needs one eighth.",
  wheels: "Estimated from weight, terrain, slope and an allowance for turning. Check against a loaded run.",
  watts: "Tracks and crawlers differ too much for a formula, so enter the power you measured.",
};

/** Which figures of a named vehicle come from its data sheet. */
const FROM_MAKER = { hours: "Run time", range: "Distance and battery", water: "Battery and full speed" };

function numbers(plans, reach, need, orderKm, v) {
  const plan = plans.cautious;
  const fiber = ["Fiber to order", `${orderKm} km`];
  if (!plan.possible) return [fiber];
  const { needed, usable } = amounts(plan, need);
  return [
    ["Longest distance one way, cautious", `${kmDown(reach.cautious)} km`, true],
    ["Usual", `${kmDown(reach.usual)} km`, true],
    ["Best case", `${kmDown(reach.best)} km`, true],
    ["Your route needs, cautious", `${needed} of ${usable} ${plan.unit}`, true],
    plan.driveW ? ["Drive power", `${up(plans.best.driveW, 0)} to ${up(plan.driveW, 0)} W`] : ["Speed", `${v.speedMs} m/s`],
    ["Time for the job", `${up(plan.hours(v.routeKm))} h`],
    fiber,
  ];
}

const battery = (plan, v) => batteryBar({ unit: plan.unit, usable: plan.usable, total: plan.total, note: "cautious", pieces: [{ name: "Way in", value: plan.outPerKm * v.routeKm }, { name: "Work at the far end", value: plan.work }, { name: "Way back", value: (plan.perKm - plan.outPerKm) * v.routeKm }] });
const picture = (plan, reach, v) => stack([bandScale({ title: "Distance one way", bands: reach, planned: v.routeKm }), battery(plan, v)]);

function run(v) {
  const vehicle = VEHICLES[v.vehicle];
  const plans = inBands((band) => energyPlan(v, band));
  const plan = plans.cautious;
  const reach = reachBands(v);
  const need = plan.possible ? plan.perKm * v.routeKm + plan.work : 0;
  const orderKm = fiberForRun({ routeKm: v.routeKm, extraM: 0, trip: v.comeBack === "drive" ? "return" : "oneway", reservePct: 10 });
  const underwater = vehicle.wet || (vehicle.submersible === true && v.place === "water");
  // crawlers scrape along the wall, so they get the stronger cable
  const suited = !underwater ? drySpools(orderKm) : vehicle.submersible ? canisters(orderKm).reverse() : canisters(orderKm);
  const spool = suited.find((r) => r.sku) ?? madeToOrder(underwater ? "U" : "A", orderKm);
  return {
    ...verdict(plan, reach, v),
    ...(plan.possible && { picture: picture(plan, reach, v) }),
    draw: { wet: Boolean(VEHICLES[v.vehicle].wet), underwater, possible: plan.possible, reach, ...(plan.possible && { pieces: [plan.outPerKm * v.routeKm, plan.work, (plan.perKm - plan.outPerKm) * v.routeKm], usable: plan.usable, total: plan.total, unit: plan.unit }) },
    kpis: numbers(plans, reach, need, orderKm, v),
    steps: advice(plan, need, v),
    table: suited.length ? spoolTable(suited) : null,
    note: [EXPLAIN[vehicle.method], vehicle.say, `${v.keepPct}% stays in reserve.`, vehicle.source ? `${FROM_MAKER[vehicle.method]} from the linked specifications. Check your configuration.` : "Starting values are examples."].filter(Boolean).join(" "),
    source: vehicle.source,
    quote: {
      label: spool.sku ? `Get a quote for ${spool.sku}` : `Get a quote for ${orderKm} km of fiber`,
      href: quoteHref({ series: spool.series, ...asked(spool, orderKm), od: spool.od, items: underwater ? "aramid-tether-spool" : "microfiber-spool", ref: "tool:battery-range" }),
      use: [["vehicle", `Vehicle: ${vehicle.name}`]],
    },
    data: {
      maxOneWayKm: down(reach.cautious, 2), maxOneWayKmUsual: down(reach.usual, 2), maxOneWayKmBestCase: down(reach.best, 2),
      enough: plan.possible && covers(reach.cautious, v.routeKm), fiberKm: orderKm, sku: spool.sku,
      ...(plan.possible && { ...amounts(plan, need), unit: plan.unit }),
    },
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
  ai: "Use this when someone plans a long run with a battery vehicle on a fiber tether: BlueROV2, Boxfish, Blueye X3, CHASING M2 PRO, FIFISH V6, Deep Trekker ROVs and crawlers, Clearpath Jackal, Husky or Warthog, AgileX Scout, Hunter or Bunker, Husarion Panther or Lynx, Robotnik RB-SUMMIT, DEEP Robotics X30, Boston Dynamics Spot, Unitree A2, B2, B2-W or Go2, or any other ROV, wheeled or tracked robot. Estimates the longest distance out and back as a cautious, a usual and a best-case value, what the planned route needs, and how much fiber to order. Water current, slope, ground, cold and work time are included. Tell the person the cautious value first.",
  presets: { vehicle: vehiclePresets },
  /** A place that another tool has asked for: a vehicle that cannot work there gives way to a usual one. */
  forPlace: (wet, { vehicle }) => (VEHICLES[vehicle].submersible || VEHICLES[vehicle].wet === (wet === "yes") ? {} : { vehicle: wet === "yes" ? "bluerov2" : "husky" }),
  fields: [
    { id: "vehicle", label: "Vehicle", options: optionsOf(VEHICLES), value: "bluerov2", must: true },
    { id: "place", label: "Where will it work?", options: [["water", "Under water"], ["dry", "Dry"]], value: "water", show: having((row) => row.submersible) },
    { id: "routeKm", label: "Distance one way (km, or write miles)", type: "length", min: 0.01, max: 60, value: 1, must: true },
    { id: "comeBack", label: "Way back", options: [["drive", "Drives back"], ["line", "Pulled back by a line, or collected"]], value: "drive" },
    { id: "runHours", label: "Run time of the vehicle (h)", min: 0.1, max: 200, value: 4, show: by("hours"), must: isOwn },
    { id: "batteryWh", label: "Battery (Wh = volts × amp-hours)", min: 1, max: 1000000, value: 266, show: by("water", "wheels", "watts", "range"), must: isOwn },
    { id: "speedMs", label: "Speed, through the water or on the ground (m/s)", min: 0.01, max: 10, value: 0.5 },
    { id: "currentMs", label: "Current against you on the way in (m/s), minus = with you", min: -5, max: 5, value: 0, show: having((row) => row.wet) },
    { id: "knownW", label: "Drive power at full speed, without onboard loads (W)", min: 1, max: 100000, value: 600, show: by("water"), more: true, must: isOwn },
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
