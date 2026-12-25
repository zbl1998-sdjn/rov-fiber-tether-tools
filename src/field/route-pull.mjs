/**
 * Drag a cable behind the vehicle, or let the fiber pay out? The physics sits in cable-pull.mjs.
 * Fiber from a spool on the vehicle: current and slope can load the stationary part.
 */
import { CABLES, PULLERS, ROUTES, WATERS } from "./traits.mjs";
import { bandScale } from "../draw/band-scale.mjs";
import { pullChart } from "../draw/pull-chart.mjs";
import { stack } from "../draw/svg.mjs";
import { asKm, certainty, covers, down, inBands, kmDown, up } from "./bands.mjs";
import { availableN, isGiven, newtons, optionsOf, quoteHref, round, thousands } from "./kit.mjs";
import { FRICTION_SPREAD, PULL_SPREAD, laidTerms, pullAt, pullLeft, pullTerms, reachFor } from "./cable-pull.mjs";
import { U_CABLE, aramidSpool, asked, canisters, drySpools, spoolTable } from "./pick.mjs";
import { planningLimitN } from "./planning-limit.mjs";

/** Half of the pull stays free for driving and steering. */
const USABLE_PULL = 0.5;
const USUAL_VEHICLE = { pipe: "crawler", floor: "husky", water: "bluerov2" };

const fitsRoute = (puller, route) => PULLERS[puller].place === "both" || (PULLERS[puller].place === "water") === ROUTES[route].wet;

const spoolsFor = (v, km) => (v.route === "water" ? canisters(km).reverse() : v.walls === "rough" ? [...aramidSpool(km), ...drySpools(km)] : drySpools(km));

const cableOf = (v) => (v.cable === "own" ? { ...CABLES.own, odMm: v.ownOdMm, gPerM: v.ownGPerM } : CABLES[v.cable]);

/** Pull that a ground robot has left on the way back, when the way in goes down. Infinity: nothing to climb on the way back. */
const leftOnReturn = ({ puller, pullN, climbDeg }) => {
  const { massKg } = PULLERS[puller];
  return massKg && climbDeg < 0 ? pullLeft({ pullN, massKg, climbDeg: -climbDeg }) : Infinity;
};

/** Dragged cable with a cautious, usual or best-case friction and pull. */
function dragged(v, common, band) {
  const route = ROUTES[v.route];
  const { massKg } = PULLERS[v.puller];
  const waterMs = route.wet ? v.speedMs + v.flowMs : 0;
  const cable = cableOf(v);
  const terms = pullTerms({ ...common, friction: v.friction * FRICTION_SPREAD[band], cable, wet: route.wet, speedMs: waterMs });
  const left = pullLeft({ pullN: v.pullN * PULL_SPREAD[!route.wet || massKg ? "ground" : "water"][band], massKg, climbDeg: v.climbDeg, fullMs: route.wet ? v.fullMs : 0, waterMs });
  const cableLimit = cable.fiber ? planningLimitN(cable.limitN) : cable.limitN || Infinity;
  const limit = Math.min(left * USABLE_PULL, cableLimit);
  return { terms, left, reachKm: limit > 0 ? reachFor(terms, limit) / 1000 : 0 };
}

/** All numbers of the comparison. The single values are the usual ones; bands holds all three. */
function compare(v, spool) {
  const route = ROUTES[v.route];
  const cable = cableOf(v);
  const lengthM = v.lengthKm * 1000;
  const common = { friction: v.friction, lengthM, bends: v.bends, angleDeg: v.angleDeg, climbDeg: v.climbDeg, density: WATERS[v.water].density };
  const bands = inBands((band) => dragged(v, common, band));
  const { terms, left } = bands.usual;
  const pull = pullAt(terms, lengthM);
  const fiber = route.wet ? { odMm: Number(spool.od), gPerM: U_CABLE[spool.od].gPerKm / 1000, cableDensity: U_CABLE[spool.od].cableDensity } : null;
  // Friction can hold the laid cable back and amplify tension at bends.
  // Screen against the largest load of all three friction scenarios.
  const laidBy = fiber ? Object.values(FRICTION_SPREAD)
    .map((k) => laidTerms({ ...common, friction: common.friction * k, cable: fiber, flowMs: v.flowMs }))
    .reduce((x, y) => pullAt(x, lengthM) >= pullAt(y, lengthM) ? x : y) : { a: 0, b: 0 };
  const laid = pullAt(laidBy, lengthM);
  return {
    terms, laidBy, lengthM, bands,
    reach: inBands((band) => bands[band].reachKm),
    cable, pull, left, laid,
    worst: terms.a === 0 ? 0 : terms.a * lengthM * Math.exp(terms.b * lengthM),
    share: left > 0 ? pull / left : Infinity,
    fiberLimitN: fiber ? planningLimitN(U_CABLE[spool.od].drawingN) : 0,
    fiberHolds: !fiber || (laid < planningLimitN(U_CABLE[spool.od].drawingN) && (laidBy.atEntrance || laid <= bands.cautious.left * USABLE_PULL)),
  };
}

/** Breaking load, or no value at all: nobody has told us what this cable may carry at work. */
const loadUnknown = (cable) => Boolean(cable.unconfirmedWorkingLoad || !cable.limitN);

function verdict(v, { share, left, fiberHolds, reach, cable }) {
  if (!fitsRoute(v.puller, v.route)) return { tone: "warn", headline: "This vehicle does not fit the route" };
  if (left <= 0) return { tone: "bad", headline: ROUTES[v.route].wet && !PULLERS[v.puller].massKg ? "The current is as strong as the vehicle" : "Too steep for this robot" };
  if (leftOnReturn(v) <= 0) return { tone: "bad", headline: "It gets down, but not back up by itself" };
  const sure = certainty(v.lengthKm, reach);
  if (sure === "sure" && !fiberHolds) return { tone: "warn", headline: "A dragged cable may work. Check the laid fiber load." };
  if (sure === "sure" && (loadUnknown(cable) || cable.fiber)) return { tone: "warn", headline: "Pull is available. Confirm the cable working load." };
  if (sure === "sure" && ROUTES[v.route].wet && (PULLERS[v.puller].massKg || !v.fullMs)) return { tone: "warn", headline: "Check available pull under water" };
  if (sure === "sure") return { tone: "good", headline: `Estimated pull is enough for ${asKm(v.lengthKm)}` };
  if (sure === "likely") return { tone: "warn", headline: `A dragged cable may work. Count on ${kmDown(reach.cautious)} km` };
  if (!fiberHolds) return { tone: "bad", headline: "Too much current, for a cable and for fiber" };
  if (share <= 1) return { tone: "warn", headline: "The vehicle would struggle with a dragged cable" };
  return { tone: "bad", headline: "A dragged cable would stop the vehicle" };
}

function warnings(v, { left, laid, fiberHolds, fiberLimitN }) {
  const { place, massKg, name } = PULLERS[v.puller];
  const { wet } = ROUTES[v.route];
  const out = [];
  if (!fitsRoute(v.puller, v.route)) out.push(place === "water" ? `${name.split(",")[0]} drives only in water. Choose a ground robot or a crawler.` : `${name.split(",")[0]} is made for dry ground. Choose an ROV or a crawler that may go under water.`);
  else if (left <= 0) out.push(massKg ? "It would slip before it pulls anything. Go in from the other end, or let it down on a winch." : "Wait for less water, or start from the other end.");
  const back = leftOnReturn(v);
  if (back <= 0) out.push("On the way back this slope is steeper than the robot can climb. Plan a rope and a winch, or enter from below.");
  else if (back < v.pullN / 2) out.push(`Going down is the easy way. On the climb back the robot has ${newtons(back)} left of ${newtons(v.pullN)}.`);
  if (wet && massKg) out.push("Under water a crawler weighs less and grips less. Enter the pull that you measured there.");
  if (wet && v.flowMs > 0 && !massKg && !v.fullMs) out.push("Enter the full speed of the vehicle: the current takes part of its pull.");
  if (!fiberHolds) out.push(`Estimated load on laid fiber up to ${newtons(laid)}. Check both vehicle thrust and the ${fiberLimitN} N straight-glass planning limit. Reduce flow or split the route.`);
  return out;
}

function advice(v, sums) {
  const { share, pull, left, worst, cable, laid, fiberHolds, reach } = sums;
  const works = covers(reach.cautious, v.lengthKm);
  const out = warnings(v, sums);
  if (left <= 0 || !fitsRoute(v.puller, v.route)) return out;
  if (share <= 1 && worst > pull * 1.15) out.push(`Bends late in the route cost the most: up to ${newtons(worst)} if all of them come at the end.`);
  if (works && worst / left > USABLE_PULL) out.push("So check where the bends are before you decide for the cable.");
  if (loadUnknown(cable)) out.push("Confirm the allowable working load of the cable and both terminations before pulling.");
  if (works && cable.fiber) out.push("Check sustained load and abrasion with the cable maker. A vehicle spool leaves the fiber in place.");
  else if (works) out.push("If the vehicle needs power from the surface, or you come back to the same place every day, stay with the cable.");
  else if (fiberHolds) out.push(`Put the spool on the vehicle. The laid fiber lies still${laid > 0 ? ", but current and slope can still load it" : ", so bends and distance no longer add pull"}.`, "The vehicle needs its own battery, and a separate line to bring it back.");
  if (cable.fiber && pull >= planningLimitN(cable.limitN)) out.push("Dragged fiber reaches the straight-glass planning limit. Check the assembly before use.");
  if (!cable.fiber && cable.limitN && pull > cable.limitN) out.push(`${newtons(pull)} exceeds the listed ${cable.limitIs} of ${thousands(cable.limitN)} N.`);
  return out;
}

const demandN = (n) => Number.isFinite(n) ? up(n, 2) : null;
const kmText = (km) => (Number.isFinite(km) ? `${kmDown(km)} km` : "no limit found");
const kmData = (km) => (Number.isFinite(km) ? down(km, 2) : null);
const percent = (share) => (share > 10 ? "more than 10 times" : `${up(share * 100, 0)}%`);

function run(v) {
  const orderKm = up(v.lengthKm * 1.1, 2);
  const rows = spoolsFor(v, orderKm);
  const [first] = rows;
  const route = ROUTES[v.route];
  const sums = compare(v, first);
  const { pull, left, laid, share, reach, worst } = sums;
  const massKg = PULLERS[v.puller].massKg ?? 0;
  const curves = { cable: (m) => pullAt(sums.terms, m), between: [sums.bands.best, sums.bands.cautious].map(({ terms }) => (m) => pullAt(terms, m)), fiber: (m) => pullAt(sums.laidBy, m), leftN: left, half: USABLE_PULL };
  const friction = inBands((band) => round(v.friction * FRICTION_SPREAD[band], 2));
  return {
    ...verdict(v, sums),
    picture: stack([
      bandScale({ title: "A dragged cable gets this far", bands: reach, planned: v.lengthKm }),
      ...(Number.isFinite(pull) && Number.isFinite(laid) && pull < 1e9 && laid < 1e9 ? [pullChart({ ...curves, lengthM: sums.lengthM })] : []),
    ]),
    draw: { ...curves, reach },
    kpis: [
      ["Pull at the vehicle, dragged cable", newtons(pull), true],
      ["Pull that the vehicle has left", availableN(left), left > 0],
      ["Share that the cable takes", percent(share)],
      ["Dragged cable reaches, cautious", kmText(reach.cautious), true],
      ["Usual", kmText(reach.usual), true],
      ["Best case", kmText(reach.best), true],
      [`Pull of the laid fiber${sums.laidBy.atEntrance ? ", at the entrance" : ""}`, laid > 0 ? `up to ${newtons(laid)}` : "0 N", true],
    ],
    steps: advice(v, sums),
    table: rows.length ? spoolTable(rows) : null,
    note: `Planning estimate: bends spread evenly, friction ${friction.best} to ${friction.cautious}, half of the pull kept for driving.${massKg ? " Pull of the robot: about half of its weight on firm ground, less on a climb." : ""} Spools listed for ${orderKm} km, 10% more than the route.`,
    quote: {
      label: covers(reach.cautious, v.lengthKm) ? "Compare with a fiber spool" : "Get a quote for the spool",
      href: quoteHref({ series: first?.series ?? "A", ...asked(first, orderKm), od: first?.od, items: route.wet ? "aramid-tether-spool" : "microfiber-spool", ref: "tool:route-pull" }),
      use: [["route", route.name], ["lengthKm", `Route: ${asKm(v.lengthKm)}`], ["bends", `Bends: ${v.bends}`], ["puller", `Vehicle: ${PULLERS[v.puller].name}`]],
    },
    data: { pullN: demandN(pull), pullIfBendsComeLastN: demandN(worst), vehiclePullLeftN: down(left, 1), shareOfVehiclePull: Number.isFinite(share) ? up(share, 2) : null, cableReachKm: kmData(reach.cautious), cableReachKmUsual: kmData(reach.usual), cableReachKmBestCase: kmData(reach.best), laidFiberPullN: demandN(laid), fiberHolds: sums.fiberHolds, planningLimitN: sums.fiberLimitN, sku: first?.sku ?? "" },
  };
}

/** The route brings its friction, and a usual vehicle if the chosen one cannot work there. */
const routePresets = Object.fromEntries(Object.entries(ROUTES).map(([id, r]) => [id, (values) => ({ friction: r.friction, ...(!fitsRoute(values.puller, id) && { puller: USUAL_VEHICLE[id] }) })]));
const pullerPresets = Object.fromEntries(Object.entries(PULLERS).map(([id, p]) => [id, { pullN: p.pullN, fullMs: p.fullMs ?? 0 }]));

export const ROUTE_PULL = {
  id: "route-pull",
  page: "/tools/cable-pull-calculator/",
  mcp: "compare_drag_and_payout",
  title: "Drag a cable, or let the fiber pay out?",
  lead: "Bends multiply the pull of a dragged cable. See how far your vehicle gets with it.",
  ai: "Use this when a robot, crawler or ROV has to go around bends or far into a pipe, mine or tunnel. Estimates the pull of a dragged cable at the vehicle from length, bends, climb, water and flow, what the vehicle can still pull on that climb or in that current, how far it gets before it is stuck as a cautious, a usual and a best-case distance, and compares it with fiber paid out from a spool on the vehicle.",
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
