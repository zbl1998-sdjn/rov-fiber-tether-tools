/**
 * Drag a cable behind the vehicle, or let the fiber pay out?
 *
 * Dragged cable: each meter adds friction (and skin drag in water), each bend multiplies what is already there
 * (cable pulling equation: straight T = w·L·(μ·cos α + sin α), bend T_out = T_in·e^(μθ)). With the bends spread evenly
 * over the route this becomes dT/dx = a + b·T, so T(L) = (a/b)·(e^(bL) − 1). Where the bends really are matters:
 * all at the start they cost nothing (T = a·L), all at the end they multiply everything (T = a·L·e^(bL)).
 * pullAlong() works through a route leg by leg. A test compares it with a published example.
 * Fiber from a spool on the vehicle: the laid part lies still, so it adds nothing.
 */
import { CABLES, PULLERS, ROUTES, WATERS } from "./traits.mjs";
import { newtons, optionsOf, quoteHref, round } from "./kit.mjs";
import { aramidSpool, canisters, drySpools, spoolTable } from "./pick.mjs";

const G = 9.80665;
/** Along the cable: 0.01–0.03 is the usual range, https://www.joet.org/journal/view.php?number=3269 */
const SKIN_DRAG = 0.02;
/** Half of the pull stays free for driving and steering. */
const USABLE_PULL = 0.5;

/** Weight per meter in N; negative = the cable floats. */
export function weightPerM({ odMm, gPerM, wetG }, wet, density = WATERS.fresh.density) {
  if (!wet) return (gPerM / 1000) * G;
  const litersPerKm = Math.PI * (odMm / 2) ** 2;
  const known = wetG !== null && wetG !== undefined;
  const grams = known ? wetG - (litersPerKm * (density - WATERS.fresh.density)) / 1000 : gPerM - (litersPerKm * density) / 1000;
  return (grams / 1000) * G;
}

/** a = pull added per meter, b = growth per meter from the bends. */
export function pullTerms({ cable, wet, friction, speedMs, lengthM, bends, angleDeg, climbDeg = 0, density = WATERS.fresh.density }) {
  const skin = wet ? 0.5 * density * SKIN_DRAG * Math.PI * (cable.odMm / 1000) * speedMs * Math.abs(speedMs) : 0;
  const weight = weightPerM(cable, wet, density);
  const climb = (climbDeg * Math.PI) / 180;
  // a floating cable rubs along the roof; a cable that slides down by itself does not push the vehicle
  const a = Math.max(0, friction * Math.abs(weight) * Math.cos(climb) + weight * Math.sin(climb) + skin);
  return { a, b: (friction * bends * angleDeg * Math.PI) / 180 / lengthM };
}

/** The same without the simplification: legs of { lengthM, bendDeg }, the bend at the end of each leg. */
export const pullAlong = (a, friction, legs) => legs.reduce((pull, leg) => (pull + a * leg.lengthM) * Math.exp((friction * leg.bendDeg * Math.PI) / 180), 0);

export const pullAt = ({ a, b }, lengthM) => (b > 1e-12 ? (a / b) * (Math.exp(b * lengthM) - 1) : a * lengthM);
/** Distance at which the pull reaches a limit, for the same number of bends per km. */
export const reachFor = ({ a, b }, limitN) => (a <= 0 ? Infinity : b > 1e-12 ? Math.log(1 + (limitN * b) / a) / b : limitN / a);

function verdict(share, km) {
  if (share <= USABLE_PULL) return { tone: "good", headline: `A dragged cable works for ${km} km` };
  if (share <= 1) return { tone: "warn", headline: "The vehicle would struggle with a dragged cable" };
  return { tone: "bad", headline: "A dragged cable would stop the vehicle" };
}

const spoolsFor = (v, km) => (v.route === "water" ? canisters(km).reverse() : v.walls === "rough" ? [...aramidSpool(km), ...drySpools(km)] : drySpools(km));

function advice({ share, pull, cable, worst, pullN }) {
  const out = [];
  if (worst > pull * 1.15) out.push(`Bends late in the route cost the most: up to ${newtons(worst)} if all of them come at the end.`);
  if (share <= USABLE_PULL && worst / pullN > USABLE_PULL) out.push("So check where the bends are before you decide for the cable.");
  if (share <= USABLE_PULL && cable.fiber) out.push("A thin fiber is light enough to drag, but every edge rubs on it. From a spool on the vehicle it lies still.");
  else if (share <= USABLE_PULL) out.push("If the vehicle needs power from the surface, or you come back to the same place every day, stay with the cable.");
  else out.push("Put the spool on the vehicle. The laid fiber lies still, so bends and distance no longer add pull.", "The vehicle needs its own battery, and a separate line to bring it back.");
  if (cable.limitN && pull > cable.limitN) out.push(`${newtons(pull)} is more than this cable takes (${cable.limitIs} ${cable.limitN} N).`);
  return out;
}

function run(v) {
  const route = ROUTES[v.route];
  const cable = v.cable === "own" ? { ...CABLES.own, odMm: v.ownOdMm, gPerM: v.ownGPerM } : CABLES[v.cable];
  const lengthM = v.lengthKm * 1000;
  const { density } = WATERS[v.water];
  const terms = pullTerms({ cable, wet: route.wet, friction: v.friction, speedMs: v.speedMs + v.flowMs, lengthM, bends: v.bends, angleDeg: v.angleDeg, climbDeg: v.climbDeg, density });
  const pull = pullAt(terms, lengthM);
  const worst = terms.a * lengthM * Math.exp(terms.b * lengthM);
  const share = pull / v.pullN;
  const reachKm = reachFor(terms, v.pullN * USABLE_PULL) / 1000;
  const orderKm = round(v.lengthKm * 1.1, 2);
  const rows = spoolsFor(v, orderKm);
  const [first] = rows;
  const series = first?.series ?? "A";
  return {
    ...verdict(share, v.lengthKm),
    kpis: [
      ["Pull at the vehicle, dragged cable", newtons(pull)],
      ["Share of what the vehicle can pull", share > 10 ? "more than 10 times" : `${Math.round(share * 100)}%`],
      ["Cable reaches about", Number.isFinite(reachKm) ? `${round(reachKm, reachKm < 1 ? 2 : 1)} km` : "no limit found"],
      ["Pull of fiber already laid from a spool", "0 N"],
    ],
    steps: advice({ share, pull, cable, worst, pullN: v.pullN }),
    table: rows.length ? spoolTable(rows) : null,
    note: `Planning estimate: bends spread evenly, friction ${v.friction}, half of the vehicle's pull kept for driving.${PULLERS[v.puller].ground ? " Pull of the robot: half of its weight, on firm ground." : ""} Spools listed for ${orderKm} km, 10% more than the route.`,
    quote: {
      label: share <= USABLE_PULL ? "Compare with a fiber spool" : "Get a quote for the spool",
      href: quoteHref({ series, sku: first?.sku, length: orderKm, od: first?.od, bulkhead: route.wet ? "yes" : "", items: `${route.wet ? "aramid-tether-spool" : "microfiber-spool"},fiber-transceiver`, use: `${route.name}, ${v.lengthKm} km, ${v.bends} bends`, ref: "tool:route-pull" }),
    },
    data: { pullN: round(pull, 1), pullIfBendsComeLastN: round(worst, 1), shareOfVehiclePull: round(share, 2), cableReachKm: Number.isFinite(reachKm) ? round(reachKm, 2) : null, laidFiberPullN: 0, sku: first?.sku ?? "" },
  };
}

const presetOf = (table, pick) => Object.fromEntries(Object.entries(table).map(([id, row]) => [id, pick(row)]));

export const ROUTE_PULL = {
  id: "route-pull",
  page: "/tools/subsea-buoyancy-weight-calculator/",
  mcp: "compare_drag_and_payout",
  title: "Drag a cable, or let the fiber pay out?",
  lead: "Bends multiply the pull of a dragged cable. See how far your vehicle gets with it.",
  ai: "Use this when a robot, crawler or ROV has to go around bends or far into a pipe, mine or tunnel. Estimates the pull of a dragged cable at the vehicle from length, bends, climb, water and flow, how far it gets before it is stuck, and compares it with fiber paid out from a spool on the vehicle.",
  presets: {
    route: presetOf(ROUTES, (r) => ({ friction: r.friction })),
    puller: presetOf(PULLERS, (p) => ({ pullN: p.pullN })),
  },
  fields: [
    { id: "route", label: "Route", options: optionsOf(ROUTES), value: "water" },
    { id: "walls", label: "Walls", options: [["smooth", "Smooth"], ["rough", "Rough or sharp edges"]], value: "smooth", show: { route: ["pipe", "floor"] } },
    { id: "lengthKm", label: "Distance (km, or write miles)", type: "length", min: 0.01, max: 60, value: 2 },
    { id: "bends", label: "Number of bends", max: 500, step: 1, value: 4 },
    { id: "angleDeg", label: "Angle of one bend (degrees)", max: 180, value: 45 },
    { id: "climbDeg", label: "Climb on the way in (degrees), minus = down", min: -90, max: 90, value: 0 },
    { id: "cable", label: "Cable you would drag", options: optionsOf(CABLES), value: "copper-76" },
    { id: "ownOdMm", label: "Cable diameter (mm)", min: 0.1, max: 60, value: 6, show: { cable: ["own"] } },
    { id: "ownGPerM", label: "Cable weight in air (g per m)", min: 0.1, max: 5000, value: 40, show: { cable: ["own"] } },
    { id: "puller", label: "Vehicle", options: optionsOf(PULLERS), value: "bluerov2" },
    { id: "pullN", label: "Pull of the vehicle (N)", min: 1, max: 100000, value: 88, more: true },
    { id: "water", label: "Water", options: optionsOf(WATERS), value: "fresh", show: { route: ["water"] }, more: true },
    { id: "speedMs", label: "Speed (m/s)", max: 5, value: 0.3, show: { route: ["water"] }, more: true },
    { id: "flowMs", label: "Flow against you (m/s), minus = with you", min: -5, max: 5, value: 0, show: { route: ["water"] }, more: true },
    { id: "friction", label: "Friction on the wall", min: 0.05, max: 1.5, value: 0.35, more: true },
  ],
  run,
};
