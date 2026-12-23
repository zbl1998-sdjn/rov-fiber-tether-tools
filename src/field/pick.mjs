/** From a place and a length to catalog spools, with what sets each series apart. */
import { SERIES_A_TABLE, SERIES_L_TABLE, SERIES_R_TABLE, SERIES_U_ENVELOPES, SERIES_U_LENGTHS, dims, fitWeightG, opticalLengthKm } from "../spool-catalog.mjs";
import { asKm, up } from "./bands.mjs";
import { factoryTime, kg } from "../spool-order.mjs";

const ARAMID_DRY = SERIES_A_TABLE.filter((r) => r.sku === "OPYR-A03-AR");
const GRAY = SERIES_A_TABLE.filter((r) => r.sku !== "OPYR-A03-AR");
/** Our underwater cables by diameter. */
export const U_CABLE = { "0.50": { gPerKm: 248, cableDensity: 1.25, drawingN: 150 }, "0.65": { gPerKm: 430, cableDensity: 1.3, drawingN: 200 } };

const DRY = [
  { series: "R", table: SERIES_R_TABLE, trait: "−40 to +85 °C", made: true },
  { series: "L", table: SERIES_L_TABLE, trait: "Light shell with a cone top, mount it upright", made: false },
  { series: "A", table: GRAY, trait: "−40 to +55 °C, gray shell or bare core", made: true },
];

const dryRow = (series, trait, r, time) => ({ series, sku: r.sku, holdsKm: r.km, litKm: opticalLengthKm(r), fitG: fitWeightG(r), weight: kg(r.weightG, r.weightG), weightG: r.weightG, size: dims(r), trait, time });

/** One row per dry series that holds the length. */
export function drySpools(km, pieces = 1) {
  return DRY.flatMap(({ series, table, trait, made }) => {
    const r = table.find((row) => row.km >= km);
    return r ? [dryRow(series, trait, r, made ? factoryTime({ km: r.km, qty: pieces }) : "Up to 15 working days")] : [];
  });
}

export const LONGEST_SPOOL_KM = 100;
/** Longer than the catalog: the long gray spool up to 100 km, or a spool wound to order. */
const ORDERED = { R: "Black shell up to +85 °C, made to order", A: "Long gray spool, made to order", U: "Longer canister, made to order" };
export const madeToOrder = (series, km) => ({ series, sku: series === "A" && km > 60 && km <= LONGEST_SPOOL_KM ? "OPYR-A-EXT" : "", holdsKm: km, weight: "In your quote", weightG: 0, size: "In your quote", trait: ORDERED[series], time: "In your quote" });

/** The aramid-coated dry spool. Only 3 km is in the catalog; longer ones are made to order. */
export function aramidSpool(km) {
  const [r] = ARAMID_DRY;
  return km <= r.km
    ? [dryRow("A", "Aramid coat for rough walls", r, "In your quote")]
    : [{ series: "A", sku: "", holdsKm: km, weight: "In your quote", weightG: 0, size: "In your quote", trait: "Aramid coat for rough walls, made to order", time: "In your quote" }];
}

/** Underwater canisters for this length, thin and strong cable. */
export function canisters(km) {
  return Object.entries(U_CABLE).map(([od, cable]) => {
    const holds = SERIES_U_LENGTHS[od].find((k) => k >= km);
    const sku = holds ? `OPYR-U${String(holds).padStart(2, "0")}-${od === "0.65" ? "65" : "50"}` : "";
    const envelope = SERIES_U_ENVELOPES.find((e) => e.sku === sku);
    const grams = up((holds ?? km) * cable.gPerKm, 0);
    return { series: "U", od, sku, holdsKm: holds ?? km, weight: `${kg(grams, 10)} cable`, weightG: grams, size: envelope ? `${envelope.sizeMm.join(" × ")} mm` : "In your quote", trait: `${od} mm cable, pull force above ${cable.drawingN} N${holds ? "" : ", made to order"}`, time: "In your quote" };
  });
}

/** What a quote asks for: the spool with its full length, and in words what the job needs. */
export const asked = (row, needKm, ...more) => ({
  sku: row?.sku, length: row?.sku ? row.holdsKm : needKm,
  notes: [...more, row?.sku && row.holdsKm > needKm && `Fiber needed: ${asKm(needKm)}`].filter(Boolean).join(". "),
});

export const STANDARD_OPTICS_KM = 40;

/** Table for the result: the same columns for every series. */
export const spoolTable = (rows) => ({
  head: ["Spool", "Holds", "Weight", "Size", "What sets it apart"],
  rows: rows.map((r) => [r.sku || `Series ${r.series}, to order`, `${r.holdsKm} km`, r.weight, r.size, r.trait]),
});
