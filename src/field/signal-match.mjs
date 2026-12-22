/** Which transceiver pair carries these signals? Checks every pair and says why one does not fit. */
import { calculateLinkBudget } from "../calc-core.mjs";
import { CAMERAS, PAIRS, SENSORS, SUPPLY_VOLTS } from "./traits.mjs";
import { optionsOf, quoteHref, round } from "./kit.mjs";

const LINE_MBPS = 100;
/** Planning limit for a 100 Mbit/s line that also carries control data. */
const USABLE_MBPS = 70;

const SERIAL = { none: "", sbus: "SBUS or CRSF", ttl: "UART or TTL", rs485: "RS485 or Modbus RTU", rs232: "RS232" };
const VIDEO = { none: "", ahd: "AHD camera", hdmi: "HDMI", sdi: "SDI" };

const demand = (v) => ({ mbps: round(v.ipCams * v.camMbps + v.dataMbps, 1), network: v.ipCams > 0 || v.dataMbps > 0 });

/** no = cannot do it; ask = we confirm it first. */
export function judgePair(pair, v) {
  const { network, mbps } = demand(v);
  const no = [];
  const ask = [];
  if (network && pair.ethernet === "no") no.push("no network port");
  if (network && pair.ethernet === "option") ask.push("network port is an option");
  if (network && pair.ethernet !== "no" && mbps > LINE_MBPS) no.push(`${LINE_MBPS} Mbit/s line`);
  else if (network && pair.ethernet !== "no" && mbps > USABLE_MBPS) ask.push("network almost full");
  if (v.analogCams > pair.analog) no.push(`${pair.analog} analog camera at most`);
  if (network && v.analogCams > 0 && pair.together === "ask") ask.push("network and analog video at the same time");
  if (v.serial !== "none" && !pair.serial.includes(v.serial)) (pair.serialOption?.includes(v.serial) ? ask : no).push(pair.serialOption?.includes(v.serial) ? `${SERIAL[v.serial]} is an option` : `no ${SERIAL[v.serial]}`);
  if (v.distanceKm > pair.rangeKm) no.push(`rated for ${pair.rangeKm} km`);
  if (v.maxBoardG > 0 && pair.boardG && pair.boardG > v.maxBoardG) no.push(`board weighs ${pair.boardG} g`);
  if (v.maxBoardG > 0 && !pair.boardG) ask.push("board weight");
  if (pair.custom) ask.push("made to order");
  return { no, ask };
}

/** A network port nobody needs counts a little against a pair, a missing one counts extra. */
const portCost = (pair, network) => (network ? (pair.ethernet === "no" ? 50 : 0) : pair.ethernet === "yes" ? 0.5 : 0);
/** Fewest problems first, then fewest open points. */
const score = ({ no, ask, pair }, network) => no.length * 100 + ask.length + portCost(pair, network);

/** Light left with the highest loss that our fiber may have: two connectors, two splices. */
const lightLeft = (pair, distanceKm) => calculateLinkBudget({ distanceKm, connectors: 2, splices: 2, bulkheads: 0, budgetDb: pair.budgetDb, preset: "worst" }).margin1310;

function extras(v, mbps) {
  const out = [];
  if (mbps > USABLE_MBPS) out.push(`${mbps} Mbit/s is too much for one 100 Mbit/s line. Lower the bit rate of the cameras, or use your own gigabit BiDi converters (single-mode, 1310/1550 nm) with our fiber.`);
  if (v.video === "hdmi" || v.video === "sdi") out.push(`${VIDEO[v.video]} is not standard. Turn it into network video with an encoder, or use your own ${VIDEO[v.video]} converter with our fiber.`);
  if (v.video === "ahd") out.push("AHD is not the same as analog CVBS. Tell us the camera model, and we confirm the input first.");
  if (v.volts < SUPPLY_VOLTS.min || v.volts > SUPPLY_VOLTS.max) out.push(`Our units take DC ${SUPPLY_VOLTS.min}–${SUPPLY_VOLTS.max} V. Your ${v.volts} V supply needs a converter in between.`);
  return out;
}

const listed = (v) => [
  v.ipCams && `${v.ipCams} IP camera${v.ipCams > 1 ? "s" : ""}`,
  v.dataMbps && `${v.dataMbps} Mbit/s network data`,
  v.analogCams && `${v.analogCams} analog camera${v.analogCams > 1 ? "s" : ""}`,
  SERIAL[v.serial],
  VIDEO[v.video],
].filter(Boolean).join(", ");

function verdict(best, blocked) {
  if (best.no.length || blocked) return { tone: "warn", headline: best.no.length ? "No standard pair does all of this" : "Possible, with a change" };
  return best.ask.length ? { tone: "warn", headline: `${best.pair.name}, after a check` } : { tone: "good", headline: `Take the ${best.pair.name.toLowerCase()}` };
}

const answer = ({ no, ask }) => (no.length ? `No: ${no.join(", ")}` : ask.length ? `We confirm first: ${ask.join(", ")}` : "Fits");

function run(v) {
  const { mbps, network } = demand(v);
  const judged = Object.values(PAIRS).map((pair) => ({ pair, ...judgePair(pair, v) })).sort((a, b) => score(a, network) - score(b, network));
  const [best] = judged;
  const more = extras(v, mbps);
  const light = lightLeft(best.pair, v.distanceKm);
  const signals = listed(v) || "no signals yet";
  const head = verdict(best, more.length > 0);
  return {
    ...head,
    kpis: [
      ["Vehicle side", best.pair.vehicle || best.pair.topside],
      ["Surface side", best.pair.topside],
      ["Board", best.pair.boardG ? `${best.pair.boardG} g, ${best.pair.board}` : best.pair.board],
      ["Network load", mbps ? `${mbps} of ${LINE_MBPS} Mbit/s` : "none"],
      ["Light left, cautious", `${round(light, 1)} dB`],
      ["Range of the pair", `${best.pair.rangeKm} km`],
    ],
    steps: [...more, ...(light < 3 && !best.no.length ? ["Little light is left at this distance. Tell us how many plugs are in the line, and we check it."] : []), ...(best.no.length ? ["Send us the list. We work out a board with your ports."] : [])],
    table: { head: ["Pair", "Your signals", "What sets it apart"], rows: judged.map((j) => [j.pair.name, answer(j), j.pair.trait]) },
    note: `Checked: ${signals}, ${v.distanceKm} km. Plan with up to ${USABLE_MBPS} Mbit/s, so that control data always gets through.`,
    quote: {
      label: "Get a quote for this pair",
      href: quoteHref({ series: "T", topside: best.pair.topside, vehicle: best.pair.vehicle, length: v.distanceKm, items: "fiber-transceiver", "p.signals": signals, ref: "tool:signal-match" }),
    },
    data: { pair: best.pair.name, topside: best.pair.topside, vehicle: best.pair.vehicle, networkMbps: mbps, marginDb: round(light, 1), fits: !best.no.length && !more.length, confirm: best.ask, problems: best.no },
  };
}

export const SIGNAL_MATCH = {
  id: "signal-match",
  page: "/products/industrial-optical-transceivers/",
  mcp: "match_transceivers",
  title: "Which transceiver pair fits your signals?",
  lead: "Enter what goes in at the vehicle. Every pair is checked, with the reason if one does not fit.",
  ai: "Use this when someone lists cameras, sonar or control signals and wants to know which fiber transceiver or media converter pair carries them. Knows the network load of common cameras, sonars and LiDARs (Ping360, Livox Mid-360, VLP-16, Ouster OS1). Checks network load, light budget, analog video, serial type, distance, supply voltage and board weight for each pair.",
  presets: {
    camera: Object.fromEntries(Object.entries(CAMERAS).map(([id, c]) => [id, { camMbps: c.mbps }])),
    sensor: Object.fromEntries(Object.entries(SENSORS).map(([id, c]) => [id, { dataMbps: c.mbps }])),
  },
  foldRest: true,
  fields: [
    { id: "ipCams", label: "IP cameras", max: 50, step: 1, value: 1 },
    { id: "camera", label: "Picture of each camera", options: optionsOf(CAMERAS), value: "hd" },
    { id: "camMbps", label: "Bit rate per camera (Mbit/s)", max: 1000, value: 8 },
    { id: "sensor", label: "Sonar or LiDAR", options: optionsOf(SENSORS), value: "none" },
    { id: "dataMbps", label: "Its network data (Mbit/s)", max: 10000, value: 0 },
    { id: "analogCams", label: "Analog cameras (CVBS)", max: 20, step: 1, value: 0 },
    { id: "serial", label: "Control or sensor data", options: [["none", "None, or over the network"], ["sbus", "SBUS or CRSF"], ["ttl", "UART or TTL"], ["rs485", "RS485 or Modbus RTU"], ["rs232", "RS232"]], value: "none" },
    { id: "video", label: "Other video", options: [["none", "None"], ["ahd", "AHD"], ["hdmi", "HDMI"], ["sdi", "SDI"]], value: "none" },
    { id: "distanceKm", label: "Distance (km, or write miles)", type: "length", min: 0.01, max: 100, value: 5 },
    { id: "volts", label: "Supply on the vehicle (V)", max: 1000, value: 12, more: true },
    { id: "maxBoardG", label: "Heaviest board (g), 0 = no limit", max: 5000, value: 0, more: true },
  ],
  run,
};
