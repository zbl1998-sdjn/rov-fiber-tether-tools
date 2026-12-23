/**
 * Drag a cable behind the vehicle, or let the fiber pay out? The physics sits in cable-pull.mjs.
 * Fiber from a spool on the vehicle: the laid part lies still, so only a current can pull on it.
 */
import { CABLES, PULLERS, ROUTES, WATERS } from "./traits.mjs";
import { pullChart } from "../draw/pull-chart.mjs";
import { isGiven, newtons, optionsOf, quoteHref, round, thousands } from "./kit.mjs";
import { laidTerms, pullAt, pullLeft, pullTerms, reachFor } from "./cable-pull.mjs";
import { U_CABLE, aramidSpool, canisters, drySpools, spoolTable } from "./pick.mjs";

/** Half of the pull stays free for driving and steering. */
const USABLE_PULL = 0.5;
/** Cautious share of the breaking load for a fiber that has to stay whole. */
const FIBER_SHARE = 0.25;
const USUAL_VEHICLE = { pipe: "crawler", floor: "husky", water: "bluerov2" };

const fitsRoute = (puller, route) => PULLERS[puller].place === "both" || (PULLERS[puller].place === "water") === ROUTES[route].wet;

const spoolsFor = (v, km) => (v.route === "water" ? canisters(km).reverse() : v.walls === "rough" ? [...aramidSpool(km), ...drySpools(km)] : drySpools(km));

/** All numbers of the comparison. */
function compare(v, spool) {
  const route = ROUTES[v.route];
  const cable = v.cable === "own" ? { ...CABLES.own, odMm: v.ownOdMm, gPerM: v.ownGPerM } : CABLES[v.cable];
  const lengthM = v.lengthKm * 1000;
  const common = { friction: v.friction, lengthM, bends: v.bends, angleDeg: v.angleDeg, climbDeg: v.climbDeg, density: WATERS[v.water].density };
  const waterMs = route.wet ? v.speedMs + v.flowMs : 0;
  const terms = pullTerms({ ...common, cable, wet: route.wet, speedMs: waterMs });
  const pull = pullAt(terms, lengthM);
  const left = pullLeft({ pullN: v.pullN, massKg: PULLERS[v.puller].massKg, climbDeg: v.climbDeg, fullMs: route.wet ? v.fullMs : 0, waterMs });
  const fiber = route.wet ? { odMm: Number(spool.od), gPerM: U_CABLE[spool.od].gPerKm / 1000 } : null;
  const laidBy = fiber ? laidTerms({ ...common, cable: fiber, flowMs: v.flowMs }) : { a: 0, b: 0 };
  const laid = pullAt(laidBy, lengthM);
  return {
    terms, laidBy, lengthM,
    cable, pull, left, laid,
    worst: terms.a * lengthM * Math.exp(terms.b * lengthM),
    share: left > 0 ? pull / left : Infinity,
    reachKm: left > 0 ? reachFor(terms, left * USABLE_PULL) / 1000 : 0,
    fiberBreaksN: fiber ? U_CABLE[spool.od].breaksN : 0,
    fiberHolds: !fiber || (laid <= U_CABLE[spool.od].breaksN * FIBER_SHARE && (v.flowMs < 0 || laid <= left * USABLE_PULL)),
  };
}

function verdict(v, { share, left, fiberHolds }) {
  if (!fitsRoute(v.puller, v.route)) return { tone: "warn", headline: "This vehicle does not fit the route" };
  if (left <= 0) return { tone: "bad", headline: ROUTES[v.route].wet && !PULLERS[v.puller].massKg ? "The current is as strong as the vehicle" : "Too steep for this robot" };
  if (share <= USABLE_PULL) return { tone: "good", headline: `A dragged cable works for ${v.lengthKm} km` };
  if (!fiberHolds) return { tone: "bad", headline: "Too much current, for a cable and for fiber" };
  if (share <= 1) return { tone: "warn", headline: "The vehicle would struggle with a dragged cable" };
  return { tone: "bad", headline: "A dragged cable would stop the vehicle" };
}

function warnings(v, { left, laid, fiberHolds, fiberBreaksN }) {
  const { place, massKg, name } = PULLERS[v.puller];
  const { wet } = ROUTES[v.route];
  const out = [];
  if (!fitsRoute(v.puller, v.route)) out.push(place === "water" ? `${name.split(",")[0]} drives only in water. Choose a ground robot or a crawler.` : `${name.split(",")[0]} is made for dry ground. Choose an ROV or a crawler that may go under water.`);
  else if (left <= 0) out.push(massKg ? "It would slip before it pulls anything. Go in from the other end, or let it down on a winch." : "Wait for less water, or start from the other end.");
  if (wet && massKg) out.push("Under water a crawler weighs less and grips less. Enter the pull that you measured there.");
  if (wet && v.flowMs > 0 && !massKg && !v.fullMs) out.push("Enter the full speed of the vehicle: the current takes part of its pull.");
  if (!fiberHolds) out.push(`The current can pull on the laid fiber with up to ${newtons(laid)}. Our cable breaks above ${fiberBreaksN} N; stay below a quarter of that. Wait for less water, or split the route.`);
  return out;
}

function advice(v, sums) {
  const { share, pull, left, worst, cable, laid, fiberHolds } = sums;
  const out = warnings(v, sums);
  if (left <= 0 || !fitsRoute(v.puller, v.route)) return out;
  if (share <= 1 && worst > pull * 1.15) out.push(`Bends late in the route cost the most: up to ${newtons(worst)} if all of them come at the end.`);
  if (share <= USABLE_PULL && worst / left > USABLE_PULL) out.push("So check where the bends are before you decide for the cable.");
  if (share <= USABLE_PULL && cable.fiber) out.push("A thin fiber is light enough to drag, but every edge rubs on it. From a spool on the vehicle it lies still.");
  else if (share <= USABLE_PULL) out.push("If the vehicle needs power from the surface, or you come back to the same place every day, stay with the cable.");
  else if (fiberHolds) out.push(`Put the spool on the vehicle. The laid fiber lies still${laid > 0 ? ", only the current pulls on it" : ", so bends and distance no longer add pull"}.`, "The vehicle needs its own battery, and a separate line to bring it back.");
  if (cable.limitN && pull > cable.limitN) out.push(`${newtons(pull)} is more than this cable takes (${cable.limitIs} ${thousands(cable.limitN)} N).`);
  return out;
}

const percent = (share) => (share > 10 ? "more than 10 times" : `${Math.round(share * 100)}%`);

function run(v) {
  const orderKm = round(v.lengthKm * 1.1, 2);
  const rows = spoolsFor(v, orderKm);
  const [first] = rows;
  const route = ROUTES[v.route];
  const sums = compare(v, first);
  const { pull, left, laid, share, reachKm, worst } = sums;
  const massKg = PULLERS[v.puller].massKg ?? 0;
  return {
    ...verdict(v, sums),
    picture: pullChart({ cable: (m) => pullAt(sums.terms, m), fiber: (m) => pullAt(sums.laidBy, m), lengthM: sums.lengthM, leftN: left, half: USABLE_PULL }),
    kpis: [
      ["Pull at the vehicle, dragged cable", newtons(pull), true],
      ["Pull that the vehicle has left", newtons(left), left > 0],
      ["Share that the cable takes", percent(share)],
      ["Cable reaches about", Number.isFinite(reachKm) ? `${round(reachKm, reachKm < 1 ? 2 : 1)} km` : "no limit found"],
      [`Pull of the laid fiber${v.flowMs < 0 && route.wet ? ", at the entrance" : ""}`, laid > 0 ? `up to ${newtons(laid)}` : "0 N", true],
    ],
    steps: advice(v, sums),
    table: rows.length ? spoolTable(rows) : null,
    note: `Planning estimate: bends spread evenly, friction ${v.friction}, half of the pull kept for driving.${massKg ? " Pull of the robot: half of its weight on firm ground, less on a climb." : ""} Spools listed for ${orderKm} km, 10% more than the route.`,
    quote: {
      label: share <= USABLE_PULL ? "Compare with a fiber spool" : "Get a quote for the spool",
      href: quoteHref({ series: first?.series ?? "A", sku: first?.sku, length: orderKm, od: first?.od, bulkhead: route.wet ? "yes" : "", items: `${route.wet ? "aramid-tether-spool" : "microfiber-spool"},fiber-transceiver`, use: `${route.name}, ${v.lengthKm} km, ${v.bends} bends`, ref: "tool:route-pull" }),
    },
    data: { pullN: round(pull, 1), pullIfBendsComeLastN: round(worst, 1), vehiclePullLeftN: round(left, 1), shareOfVehiclePull: Number.isFinite(share) ? round(share, 2) : null, cableReachKm: Number.isFinite(reachKm) ? round(reachKm, 2) : null, laidFiberPullN: round(laid, 1), sku: first?.sku ?? "" },
  };
}

/** The route brings its friction, and a usual vehicle if the chosen one cannot work there. */
const routePresets = Object.fromEntries(Object.entries(ROUTES).map(([id, r]) => [id, (values) => ({ friction: r.friction, ...(!fitsRoute(values.puller, id) && { puller: USUAL_VEHICLE[id] }) })]));
const pullerPresets = Object.fromEntries(Object.entries(PULLERS).map(([id, p]) => [id, { pullN: p.pullN, fullMs: p.fullMs ?? 0 }]));

export const ROUTE_PULL = {
  id: "route-pull",
  page: "/tools/subsea-buoyancy-weight-calculator/",
  mcp: "compare_drag_and_payout",
  title: "Drag a cable, or let the fiber pay out?",
  lead: "Bends multiply the pull of a dragged cable. See how far your vehicle gets with it.",
  ai: "Use this when a robot, crawler or ROV has to go around bends or far into a pipe, mine or tunnel. Estimates the pull of a dragged cable at the vehicle from length, bends, climb, water and flow, what the vehicle can still pull on that climb or in that current, how far it gets before it is stuck, and compares it with fiber paid out from a spool on the vehicle.",
  presets: { route: routePresets, puller: pullerPresets },
  complete: (input) => (isGiven(input.pullN) && !isGiven(input.puller) ? { puller: "own" } : {}),
  fields: [
    { id: "route", label: "Route", options: optionsOf(ROUTES), value: "water", must: true },
    { id: "walls", label: "Walls", options: [["smooth", "Smooth"], ["rough", "Rough or sharp edges"]], value: "smooth", show: { route: ["pipe", "floor"] } },
    { id: "lengthKm", label: "Distance (km, or write miles)", type: "length", min: 0.01, max: 60, value: 2, must: true },
    { id: "bends", label: "Number of bends", max: 500, step: 1, value: 4 },
    { id: "angleDeg", label: "Angle of one bend (degrees)", max: 180, value: 45 },
    { id: "climbDeg", label: "Climb on the way in (degrees), minus = down", min: -90, max: 90, value: 0 },
    { id: "cable", label: "Cable you would drag", options: optionsOf(CABLES), value: "copper-76" },
    { id: "ownOdMm", label: "Cable diameter (mm)", min: 0.1, max: 60, value: 6, show: { cable: ["own"] }, must: true },
    { id: "ownGPerM", label: "Cable weight in air (g per m)", min: 0.1, max: 5000, value: 40, show: { cable: ["own"] }, must: true },
    { id: "puller", label: "Vehicle", options: optionsOf(PULLERS), value: "bluerov2" },
    { id: "pullN", label: "Pull of the vehicle on level ground or in still water (N)", min: 1, max: 100000, value: 88, more: true, must: (v) => v.puller === "own" },
    { id: "water", label: "Water", options: optionsOf(WATERS), value: "fresh", show: { route: ["water"] }, more: true },
    { id: "speedMs", label: "Speed (m/s)", max: 5, value: 0.3, show: { route: ["water"] }, more: true },
    { id: "fullMs", label: "Full speed without cable (m/s), 0 = not known", max: 10, value: 1.5, show: { route: ["water"] }, more: true },
    { id: "flowMs", label: "Flow against you (m/s), minus = with you", min: -5, max: 5, value: 0, show: { route: ["water"] }, more: true },
    { id: "friction", label: "Friction on the wall", min: 0.05, max: 1.5, value: 0.35, more: true },
  ],
  run,
};
