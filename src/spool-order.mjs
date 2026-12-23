/** Picks a dry-use spool, its set and the factory time. Pure: used by the build, the browser and the tests. */
import { SERIES_A_TABLE, SERIES_L_TABLE, SERIES_R_TABLE, dims } from "./spool-catalog.mjs";
import { inches, miles, pounds } from "./units.mjs";

export const LENGTHS = SERIES_R_TABLE.map((r) => r.km);
export const IN_QUOTE = "In your quote";
const STANDARD_OPTICS_KM = 40;

export const SHELLS = {
  R: { name: "Black", note: "−40 to +85 °C", table: SERIES_R_TABLE },
  L: { name: "Black, lighter", note: "bracket from 10 km", table: SERIES_L_TABLE, time: "Up to 15 working days" },
  // The 3 km Series A spool has a black shell and an aramid coat, so it is not a gray option.
  A: { name: "Gray", note: "−40 to +55 °C", table: SERIES_A_TABLE.filter((r) => r.sku !== "OPYR-A03-AR") },
};

/** addG: what the set adds on the vehicle (35 g board, 9 g camera). */
export const SETS = {
  spool: { name: "Spool", note: "with both pipes", items: "microfiber-spool", addG: 0 },
  link: { name: "+ Transceivers", note: "and cables", items: "microfiber-spool,fiber-transceiver", addG: 35 },
  camera: { name: "+ Camera", note: "complete set", items: "microfiber-spool,fiber-transceiver,lowlight-camera", addG: 44 },
};

/** Two decimals; three where the factory gives single grams for the spool. */
export const kg = (g, spoolG = g) => (g < 1000 ? `${g} g` : `${(g / 1000).toFixed(g % 10 || spoolG % 10 ? 3 : 2)} kg`);
export const setByItems = (items) => Object.keys(SETS).find((id) => SETS[id].items === items) ?? "spool";

/** The factory counts spools up to 30 km in pieces and longer ones in kilometers, with the same three steps. */
const COUNTED_IN_PIECES_KM = 30;
const STEPS = [[5, 5], [50, 7], [500, 10]];
const TRANSCEIVER_DAYS = 7;

/** Factory time after the first payment, as published by the factory. Anything outside these ranges is stated in the quote. */
export function factoryTime({ km, qty = 1, set = "spool" }) {
  const n = Math.max(1, Math.ceil(Number(qty)) || 1);
  if (!(km > 0) || set === "camera" || (set !== "spool" && km > STANDARD_OPTICS_KM)) return IN_QUOTE;
  const amount = km <= COUNTED_IN_PIECES_KM ? n : km * n;
  const days = STEPS.find(([max]) => amount <= max)?.[1];
  if (!days) return IN_QUOTE;
  return `${set === "spool" ? days : Math.max(days, TRANSCEIVER_DAYS)} days`;
}

export const ALL_BOXES = "/downloads/OPTYRON-Spool-Outer-Boxes-STEP.zip";

/** The 3D outline of one spool. Two shells for one order code, and the gray spools, are in the ZIP with all of them. */
export function boxFile(row) {
  if (!row || row.other || row.sku.startsWith("OPYR-A")) return ALL_BOXES;
  return `/downloads/step/${row.sku}-outer-box-${row.odMm}x${row.odMm}x${row.lengthMm}mm.step`;
}

export function pickSpool({ km, series = "R", set = "spool", qty = 1 }) {
  const shell = SHELLS[series];
  const row = shell.table.find((r) => r.km === Number(km));
  const time = row ? factoryTime({ km: Number(km), qty, set }) : IN_QUOTE;
  const optics = Number(km) > STANDARD_OPTICS_KM ? { topside: "OPYR-T-HD80" } : { topside: "OPYR-T-B", vehicle: "OPYR-T-A" };
  const standardWeight = set === "spool" || Number(km) <= STANDARD_OPTICS_KM;
  return {
    sku: row?.sku ?? "Made to order",
    weight: row && standardWeight ? kg(row.weightG + SETS[set].addG, row.weightG) : IN_QUOTE,
    size: row ? dims(row) : IN_QUOTE,
    box: boxFile(row),
    time: time === IN_QUOTE ? time : shell.time ?? time,
    us: [miles(km), row && standardWeight && pounds(row.weightG + SETS[set].addG), row && [row, row.other].filter(Boolean).map((s) => `${inches(s.odMm)} × ${inches(s.lengthMm)} in`).join(" or ")].filter(Boolean).join(" · "),
    link: { ...(row && { sku: row.sku }), ...(set !== "spool" && optics), ...(set === "camera" && { camera: "OPYR-C-1500IR" }) },
  };
}

/** The shortest standard spool that holds this length, or undefined when it has to be made to order. */
export const shortestThatFits = (series, km) => SHELLS[series].table.map((r) => r.km).sort((a, b) => a - b).find((k) => k >= km);

/** Query of a /quote/ link that opens the form with this choice, for the chat widget and the assistants. */
export function spoolQuoteQuery({ series, km, set, qty, ref }) {
  const holds = shortestThatFits(series, km);
  const link = holds ? pickSpool({ km: holds, series, set, qty }).link : {};
  return new URLSearchParams({ series, length: String(km), items: SETS[set].items, qty: String(qty), ...link, ref }).toString();
}
