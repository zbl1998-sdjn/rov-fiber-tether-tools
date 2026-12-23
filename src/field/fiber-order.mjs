/** How much fiber to order, on which spool, and how many. */
import { calculateLinkBudget } from "../calc-core.mjs";
import { lengthBar } from "../draw/gauges.mjs";
import { quoteHref, signed } from "./kit.mjs";
import { down, up } from "./bands.mjs";
import { LONGEST_SPOOL_KM, STANDARD_OPTICS_KM, aramidSpool, asked, canisters, drySpools, madeToOrder, spoolTable } from "./pick.mjs";

const LONGEST_PAIR_KM = 60;

const PLACES = [
  ["water", "Under water: ROV, flooded tunnel, penstock"],
  ["dry", "Dry: tunnel, mine, tank or pipe"],
  ["hot", "Dry and hot, up to +85 °C"],
  ["light", "Dry, and every gram counts"],
  ["rough", "Dry, with rough walls or sharp edges"],
];

/** Fiber for one run: both ways if the vehicle keeps laying fiber on the way back. */
export const fiberForRun = ({ routeKm, extraM, trip, reservePct }) => up((routeKm + extraM / 1000) * (trip === "return" ? 2 : 1) * (1 + reservePct / 100), 2);

function candidates(v, km, pieces) {
  if (v.place === "water") {
    const [thin, strong] = canisters(km);
    return v.walls === "rough" || !thin.sku ? [strong, thin] : [thin, strong];
  }
  if (v.place === "rough") return [...aramidSpool(km), ...drySpools(km, pieces)];
  const rows = drySpools(km, pieces);
  if (v.place === "hot") return rows.some((r) => r.series === "R") ? rows.filter((r) => r.series === "R") : [madeToOrder("R", km)];
  if (!rows.length) return [madeToOrder("A", km)];
  return v.place === "light" ? rows.sort((a, b) => a.weightG - b.weightG) : rows;
}

const withinLimit = (row, limitG) => !limitG || (row.weightG > 0 && (row.fitG ?? row.weightG) <= limitG);

function warnings(v, km, row, light) {
  const out = [];
  if (km > LONGEST_SPOOL_KM) out.push(`Longer than ${LONGEST_SPOOL_KM} km: no spool holds that much. Split the route, or let the vehicle come back on a separate line.`);
  else if (km > LONGEST_PAIR_KM) out.push("Longer than 60 km: no standard transceiver pair reaches that far. Ask us first.");
  else if (km > STANDARD_OPTICS_KM) out.push("Longer than 40 km: take the long-range transceiver pair (60 km, made to order).");
  if (km <= LONGEST_PAIR_KM && light < 3) out.push(`With cautious loss values ${down(light)} dB of light is left. Let us check the pair before you order.`);
  if (v.trip === "return") out.push("On the way back, keep loose fiber away from thrusters and wheels.");
  if (v.maxWeightG && row.fitG > row.weightG) out.push(`Allow ${row.fitG} g including weight tolerance and packing-table differences.`);
  if (!withinLimit(row, v.maxWeightG)) out.push(`No listed option is confirmed within ${v.maxWeightG} g. Ask for a bare core in your own housing.`);
  if (v.place === "water" && km > 30) out.push("Series U covers 1–30 km. Confirm a custom length or split the route.");
  if (v.place === "water") out.push("Canister and bulkhead add weight. Both are stated in your quote.");
  return out;
}

/** Route, detours and the way back, then the reserve on top. */
function measures(v, km, row, name) {
  const extra = v.extraM / 1000;
  const laid = (v.routeKm + extra) * (v.trip === "return" ? 2 : 1);
  return { holdsKm: Math.max(row.holdsKm, 0.05), spoolName: row.sku || name, pieces: [{ name: "Distance one way", value: v.routeKm }, { name: "Shaft, depth and detours", value: extra }, { name: "Way back", value: laid - v.routeKm - extra }, { name: `Reserve ${v.reservePct}%`, value: Math.max(0, km - laid) }] };
}

function run(v) {
  const km = fiberForRun(v);
  const pieces = v.runs + v.spares;
  const all = candidates(v, km, pieces);
  const fitting = all.find((r) => withinLimit(r, v.maxWeightG));
  const row = fitting ?? all[0];
  // Light passes everything on the spool, also the part that is never laid.
  const litKm = Math.max(km, row.litKm ?? row.holdsKm);
  const budget = calculateLinkBudget({ distanceKm: litKm, connectors: 2, splices: 2, bulkheads: v.place === "water" ? 1 : 0, budgetDb: row.holdsKm > STANDARD_OPTICS_KM ? 24 : 18, preset: "worst" });
  const light = Math.min(budget.margin1310, budget.margin1550);
  const { series } = row;
  const name = row.sku || `Series ${series} spool of ${km} km, made to order`;
  const tooLong = km > LONGEST_SPOOL_KM;
  const bar = measures(v, km, row, `Series ${series}, to order,`);
  return {
    tone: tooLong ? "bad" : !fitting || !row.sku || (v.place === "water" && v.maxWeightG > 0) || light < 3 ? "warn" : "good",
    headline: tooLong ? `${km} km does not fit on one spool` : `Order ${pieces} × ${name}${light < 3 ? ", after a light check" : ""}`,
    ...(!tooLong && { picture: lengthBar(bar) }),
    draw: { km, holdsKm: tooLong ? 0 : bar.holdsKm, name: row.sku ? `${row.sku}, ${row.holdsKm} km` : `Series ${series}, to order`, pieces: bar.pieces.slice(0, 3).map((p, i) => ({ name: ["Route", "Detours", "Way back"][i], value: p.value })) },
    kpis: [
      ["Fiber for one run", `${km} km`, true],
      ["Spools", `${v.runs} for the job, ${v.spares} spare`],
      ["Weight of one", row.weight],
      ["Usual factory time", row.time],
      ["Light left, cautious", `${signed(down(light))} dB`],
    ],
    steps: warnings(v, km, row, light),
    table: spoolTable(all),
    note: `Use a fresh spool for each run. The optical path covers all ${litKm} km on the spool. Assumed budget: ${budget.budgetDb} dB. Confirm both directions.`,
    quote: {
      label: `Get a quote for ${pieces} ${pieces === 1 ? "spool" : "spools"}`,
      href: quoteHref({ series, ...asked(row, km), od: row.od, qty: `${pieces} ${pieces === 1 ? "spool" : "spools"}`, items: v.place === "water" ? "aramid-tether-spool" : "microfiber-spool", ref: "tool:fiber-order" }),
    },
    data: { fiberPerRunKm: km, litKm, pieces, sku: row.sku, holdsKm: row.holdsKm, marginDb: light },
  };
}

export const FIBER_ORDER = {
  id: "fiber-order",
  page: "/tools/fiber-length-calculator/",
  mcp: "plan_fiber_order",
  title: "How much fiber should you order?",
  lead: "Route, detours, way back and spares in one go. You get the spool and the number of pieces.",
  ai: "Use this when someone asks how much fiber or how many spools a job needs. Adds shaft, detours, the way back, reserve and spares, then names the matching spool for the place (under water, dry, hot, lightweight, rough walls) with weight, size and factory time.",
  fields: [
    { id: "place", label: "Where will it work?", options: PLACES, value: "water", must: true },
    { id: "walls", label: "Walls and edges", options: [["smooth", "Smooth or open water"], ["rough", "Old concrete, steel or rock"]], value: "smooth", show: { place: ["water"] } },
    { id: "routeKm", label: "Distance one way (km, or write miles)", type: "length", min: 0.05, max: 100, value: 3, must: true },
    { id: "extraM", label: "Shaft, depth, detours (m)", max: 20000, value: 100 },
    { id: "trip", label: "Way back", options: [["oneway", "One way, or pulled back by a line"], ["return", "Drives back and keeps laying fiber"]], value: "oneway" },
    { id: "reservePct", label: "Reserve (%)", max: 100, value: 10, more: true },
    { id: "runs", label: "Number of runs", min: 1, max: 10000, step: 1, value: 1 },
    { id: "spares", label: "Spare spools", max: 10000, step: 1, value: 1 },
    { id: "maxWeightG", label: "Heaviest spool you can carry (g), 0 = no limit", max: 50000, value: 0, more: true },
  ],
  run,
};
