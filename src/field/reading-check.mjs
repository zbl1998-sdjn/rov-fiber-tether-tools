/** Is a loss reading normal for this fiber and length? Works for an OTDR, a light source with power meter, or plain dB. */
import { asKm } from "./bands.mjs";
import { FIBERS, GROUP_INDEX, PART_LIMITS } from "./traits.mjs";
import { readingGauge } from "../draw/gauges.mjs";
import { isGiven, optionsOf, quoteHref } from "./kit.mjs";

// Clean decimal arithmetic noise without rounding to the instrument display.
const measuredDb = (x) => Number(x.toPrecision(14));
const WAVES = [1310, 1550];
/** Clearly below what the glass itself loses: the setup of the measurement is wrong, not the fiber too good. */
const TOO_GOOD = 0.8;
/** Length difference that is still measuring error and winding tolerance. */
const LENGTH_TOLERANCE = 0.02;
const DIRTY_UP_TO_DB = 3;
/** A tester is not better than this, so shorter fibers are not called "too good". */
const TESTER_DB = 0.2;
/**
 * A bend costs clearly more at 1550 nm than at 1310 nm, a dirty plug costs about the same at both.
 * A wound spool may lose a little more at 1550 nm over its whole length, so the allowed gap grows with the length.
 */
const BEND_GAP_DB = 0.5;
const allowedGap = (fiber, km) => BEND_GAP_DB + Math.max(0, (fiber.limit1550 - fiber.typical1550 - (fiber.limit1310 - fiber.typical1310)) * km);
/** Glass itself loses less at 1550 nm than at 1310 nm. So the two readings can be compared even when only the limits of a fiber are known. */
const allowedLead = (fiber, km) => BEND_GAP_DB + Math.max(0, (fiber.limit1550 - fiber.limit1310) * km);

function limitsOf(v) {
  const fiber = FIBERS[v.fiber];
  return fiber.ownLimits ? { ...fiber, limit1310: v.own1310, limit1550: v.own1550 } : fiber;
}

/** Expected range for one wavelength, in dB. */
export function expected(fiber, nm, { lengthKm, connectors, splices }) {
  const parts = connectors * PART_LIMITS.connectorDb + splices * PART_LIMITS.spliceDb;
  const base = fiber.unknownTypical ? 0 : fiber[`typical${nm}`] * lengthKm;
  return {
    low: fiber.unknownTypical ? 0 : measuredDb(Math.max(0, base * TOO_GOOD - TESTER_DB)),
    typical: fiber.unknownTypical ? null : measuredDb(base + connectors * 0.3 + splices * 0.05),
    high: measuredDb(fiber[`limit${nm}`] * lengthKm + parts),
  };
}

/** The selected wavelengths determine which readings to use. Zero loss is a valid reading. */
function measured(v, nm) {
  if (v.method === "meter") {
    const sent = v[`sent${nm}`];
    const got = v[`got${nm}`];
    return v.waves === "both" || v.waves === String(nm) ? measuredDb(sent - got) : 0;
  }
  return v.waves === "both" || v.waves === String(nm) ? v[`loss${nm}`] : 0;
}

const CASES = {
  short: { tone: "bad", headline: "The fiber seems to end too early", steps: ["Check the group index in the OTDR first.", "Check for a high-loss event, a short pulse range or a break. Repeat from the other end."] },
  nolight: { tone: "bad", headline: "Almost no light gets through", steps: ["Clean both plugs and measure again.", "Check the light source. Test the fiber from both ends with an OTDR."] },
  long: { tone: "warn", headline: "The fiber looks longer than it should", steps: ["Compare the length on the label.", "Check the group index and subtract launch and receive leads."] },
  watch: { tone: "warn", headline: "Within the limit. Check for a bend", steps: ["Excess loss is higher at 1550 nm. A bend or pinch can cause this.", "Look at the outlet, the gland and every clamp, then measure again."] },
  low: { tone: "warn", headline: "Check the measurement reference", steps: ["Check the source, reference and fiber length.", "With a power meter: set the reference again with the same patch cord."] },
  bend: { tone: "warn", headline: "Probably a tight bend or a pinched spot", steps: ["Look at the outlet, the gland and every clamp. The loss is much higher at 1550 nm, and that points to a bend.", "Loosen it, then measure again at 1550 nm."] },
  dirty: { tone: "warn", headline: "A little too high: clean the plugs first", steps: ["Clean both plugs with a dry click cleaner and measure again.", "Do not connect green (APC) to blue (UPC) plugs."] },
  bad: { tone: "bad", headline: "Too high for this fiber", steps: ["Clean the plugs and measure from both ends.", "Still too high? Look for a sharp bend, a damaged plug or a bad splice. An OTDR shows the spot."] },
  good: { tone: "good", headline: "This reading is normal", steps: ["Save it with date, length and wavelength. After the job you can compare."] },
};

function judge(v, rows, fiber) {
  if (v.method === "otdr" && v.seenKm > 0 && v.seenKm < v.lengthKm * (1 - LENGTH_TOLERANCE)) return "short";
  if (v.method === "otdr" && v.seenKm > v.lengthKm * (1 + LENGTH_TOLERANCE) + 0.05) return "long";
  const over = rows.map((r) => r.loss - r.high);
  const worst = Math.max(...over);
  if (rows.some((r) => r.loss > r.high + 15)) return "nolight";
  if (rows.some((r) => r.loss < 0) || worst <= 0 && rows.some((r) => r.loss < r.low)) return "low";
  const [at1310, at1550] = WAVES.map((nm) => rows.find((r) => r.nm === nm));
  const bent = at1310 && at1550 && (fiber.unknownTypical
    ? at1550.loss - at1310.loss > allowedLead(fiber, v.lengthKm)
    : at1550.loss - at1550.typical - (at1310.loss - at1310.typical) > allowedGap(fiber, v.lengthKm));
  if (worst <= 0) return bent && !fiber.unknownTypical ? "watch" : "good";
  if (bent) return "bend";
  return worst <= DIRTY_UP_TO_DB ? "dirty" : "bad";
}

function run(v) {
  const fiber = limitsOf(v);
  const rows = WAVES.map((nm) => ({ nm, loss: measured(v, nm), ...expected(fiber, nm, v) })).filter((r) => v.waves === "both" || v.waves === String(r.nm));
  const kind = judge(v, rows, fiber);
  const { tone, headline, steps } = CASES[kind];
  const ours = !["G652D", "TIAOUT", "TIAIN", "OWN"].includes(v.fiber);
  const lost = ["short", "nolight", "bad"].includes(kind);
  const series = { U: "U", R: "R", L: "L", RAW: "A" }[v.fiber] ?? "A";
  const record = rows.map((r) => `${r.loss} dB at ${r.nm} nm`).join(", ");
  return {
    tone,
    headline: kind === "short" ? `${headline}: at ${asKm(v.seenKm)}` : kind === "good" && fiber.unknownTypical ? "Within the selected limit" : headline,
    picture: readingGauge(rows),
    draw: { rows },
    kpis: rows.flatMap((r) => [[`Your loss at ${r.nm} nm`, `${r.loss} dB`, true], [`Limit at ${r.nm} nm`, `${r.high} dB`, true]]),
    steps: ["short", "long"].includes(kind) ? [ours ? `Check the group index against ${GROUP_INDEX[1310]} at 1310 nm or ${GROUP_INDEX[1550]} at 1550 nm.` : "Use the group index on your fiber data sheet.", steps[1]] : steps,
    table: { head: ["Wavelength", "You measured", "Usual", "Limit"], rows: rows.map((r) => [`${r.nm} nm`, `${r.loss} dB`, fiber.unknownTypical ? "Unknown" : `about ${r.typical} dB`, `${r.high} dB`]) },
    note: `${fiber.name}: ${rows.map((r) => `${fiber[`limit${r.nm}`]} dB/km at ${r.nm} nm`).join(" and ")}. Plugs count up to ${PART_LIMITS.connectorDb} dB a pair, splices up to ${PART_LIMITS.spliceDb} dB (ANSI/TIA-568.3).`,
    quote: {
      label: lost ? "Get a quote for a replacement" : ours ? "Send us the reading" : "Compare with our fiber",
      href: quoteHref({ series, length: v.lengthKm, notes: `Reading: ${record}, ${asKm(v.lengthKm)}, ${fiber.name}. Result: ${headline}.`, ref: "tool:reading-check" }),
    },
    data: { finding: kind, readings: rows.map(({ nm, loss, typical, high }) => ({ wavelengthNm: nm, lossDb: loss, usualDb: fiber.unknownTypical ? null : typical, limitDb: high })) },
  };
}

const wave = (nm) => ({ waves: ["both", String(nm)] });
const readAt = (input, nm) => [`loss${nm}`, `sent${nm}`, `got${nm}`].some((id) => isGiven(input[id]));

/** Readings at one wavelength only: judge that one. Our example must never stand in for a reading. */
function onlyMeasured(input) {
  const [at1310, at1550] = WAVES.map((nm) => readAt(input, nm));
  return at1310 === at1550 ? {} : { waves: at1310 ? "1310" : "1550" };
}

export const READING_CHECK = {
  id: "reading-check",
  page: "/tools/fiber-loss-checker/",
  mcp: "check_fiber_reading",
  title: "Is your loss reading normal?",
  lead: "Check a new spool on the day it arrives, or a fiber that went through a job.",
  ai: "Use this when someone has measured a fiber and wants to know whether the loss is normal. Takes an OTDR result, power meter values in dBm or a loss in dB, compares them with the limit for that fiber and length, and suggests checks for plugs, bends and breaks.",
  presets: {},
  complete: onlyMeasured,
  fields: [
    { id: "fiber", label: "Fiber", options: optionsOf(FIBERS), value: "U", must: true },
    { id: "own1310", label: "Limit at 1310 nm (dB/km)", min: 0.1, max: 5, value: 0.4, show: { fiber: ["OWN", "G652D"], ...wave(1310) }, must: true },
    { id: "own1550", label: "Limit at 1550 nm (dB/km)", min: 0.1, max: 5, value: 0.3, show: { fiber: ["OWN", "G652D"], ...wave(1550) }, must: true },
    { id: "method", label: "Measured with", options: [["otdr", "OTDR"], ["loss", "Loss tester, result in dB"], ["meter", "Light source and power meter, in dBm"]], value: "otdr" },
    { id: "waves", label: "Wavelength", options: [["both", "1310 and 1550 nm"], ["1310", "1310 nm only"], ["1550", "1550 nm only"]], value: "both" },
    { id: "lengthKm", label: "Fiber length (km, or write miles)", type: "length", min: 0.01, max: 200, value: 10, must: true },
    { id: "loss1310", label: "Total loss at 1310 nm (dB)", max: 100, value: 3.9, show: { method: ["otdr", "loss"], ...wave(1310) }, must: true },
    { id: "loss1550", label: "Total loss at 1550 nm (dB)", max: 100, value: 2.4, show: { method: ["otdr", "loss"], ...wave(1550) }, must: true },
    { id: "sent1310", label: "Reference at 1310 nm (dBm)", min: -70, max: 30, value: -5, show: { method: ["meter"], ...wave(1310) }, must: true },
    { id: "got1310", label: "Received at 1310 nm (dBm)", min: -100, max: 30, value: -8.9, show: { method: ["meter"], ...wave(1310) }, must: true },
    { id: "sent1550", label: "Reference at 1550 nm (dBm)", min: -70, max: 30, value: -5, show: { method: ["meter"], ...wave(1550) }, must: true },
    { id: "got1550", label: "Received at 1550 nm (dBm)", min: -100, max: 30, value: -7.4, show: { method: ["meter"], ...wave(1550) }, must: true },
    { id: "seenKm", label: "End of the fiber in the OTDR (km), 0 = not noted", max: 200, value: 0, show: { method: ["otdr"] }, more: true },
    { id: "connectors", label: "Plug pairs in the measurement", max: 20, step: 1, value: 1, more: true },
    { id: "splices", label: "Splices", max: 100, step: 1, value: 0, more: true },
  ],
  run,
};
