/** Which transceiver pair carries these signals? Checks every pair and says why one does not fit. */
import { calculateLinkBudget } from "../calc-core.mjs";
import { CAMERAS, PAIRS, SENSORS, SUPPLY_VOLTS } from "./traits.mjs";
import { loadBar } from "../draw/gauges.mjs";
import { signalDiagram } from "../draw/pull-chart.mjs";
import { isGiven, optionsOf, quoteHref, signed } from "./kit.mjs";
import { asKm, down, up } from "./bands.mjs";

const LINE_MBPS = 100;
/** Planning limit for a 100 Mbit/s line that also carries control data. */
const USABLE_MBPS = 70;

const SERIAL = { none: "", sbus: "SBUS or CRSF", ttl: "UART or TTL", rs485: "RS485 or Modbus RTU", rs232: "RS232", can: "CAN bus" };
const SERIAL_OPTIONS = [["none", "None, or over the network"], ...Object.entries(SERIAL).slice(1)];
const VIDEO = { none: "", ahd: "AHD camera", hdmi: "HDMI", sdi: "SDI", usb: "USB camera" };
/** These reach the fiber as network video, so they need a network port and its bit rate. */
const TO_NETWORK = { hdmi: "an encoder", sdi: "an encoder", usb: "a small computer" };
const ENCODED_MBPS = CAMERAS.hd.mbps;

const linesOf = (v) => [v.serial, v.serial === "none" ? "none" : v.serial2].filter((kind) => kind !== "none");
/** CAN goes through a gateway into the network port, the other kinds need a data channel of their own. */
const channelsOf = (v) => linesOf(v).filter((kind) => kind !== "can");

function demand(v) {
  const converted = Object.hasOwn(TO_NETWORK, v.video);
  return {
    mbps: up(v.ipCams * v.camMbps + v.dataMbps + (converted ? ENCODED_MBPS : 0), 1),
    network: v.ipCams > 0 || v.dataMbps > 0 || converted || linesOf(v).includes("can"),
  };
}

function judgeNetwork(pair, { network, mbps }, analogCams, { no, ask }) {
  if (!network) return;
  if (pair.ethernet === "no") { no.push("no network port"); return; }
  if (pair.ethernet === "option") ask.push("network port is an option");
  if (mbps > LINE_MBPS) no.push(`${LINE_MBPS} Mbit/s line`);
  else if (mbps > USABLE_MBPS) ask.push("network almost full");
  if (analogCams > 0 && pair.together === "ask") ask.push("network and analog video at the same time");
}

function judgeSerial(pair, channels, { no, ask }) {
  for (const kind of new Set(channels)) {
    if (pair.serial.includes(kind)) continue;
    if (pair.serialOption?.includes(kind)) ask.push(`${SERIAL[kind]} is an option`);
    else no.push(`no ${SERIAL[kind]}`);
  }
  if (channels.length > 1) (pair.custom && pair.serial.length > 2 ? ask : no).push(pair.custom && pair.serial.length > 2 ? "two data channels" : "one data channel at most");
}

/** no = cannot do it; ask = we confirm it first. */
export function judgePair(pair, v) {
  const out = { no: [], ask: [] };
  judgeNetwork(pair, demand(v), v.analogCams, out);
  if (v.analogCams > pair.analog) out.no.push(`${pair.analog} analog camera at most`);
  judgeSerial(pair, channelsOf(v), out);
  if (v.distanceKm > pair.rangeKm) out.no.push(`rated for ${pair.rangeKm} km`);
  if (v.maxBoardG > 0 && pair.boardG && pair.boardG + 2 > v.maxBoardG) out.no.push(`allow ${pair.boardG + 2} g including tolerance`);
  if (v.maxBoardG > 0 && !pair.boardG) out.ask.push("board weight");
  if (lightLeft(pair, v.distanceKm) < 3) out.ask.push("less than 3 dB reserve");
  if (pair.custom) out.ask.push("made to order");
  return out;
}

/** A network port nobody needs counts a little against a pair, a missing one counts extra. */
const portCost = (pair, network) => (network ? (pair.ethernet === "no" ? 50 : 0) : pair.ethernet === "yes" ? 0.5 : 0);
/** Fewest problems first, then fewest open points. */
const score = ({ no, ask, pair }, network) => no.length * 100 + ask.length + portCost(pair, network);

/** Light left with the highest loss that our fiber may have: two connectors, two splices and a hull bulkhead, as in the configurator. */
function lightLeft(pair, distanceKm) {
  const result = calculateLinkBudget({ distanceKm, budgetDb: pair.budgetDb, preset: "worst" });
  return Math.min(result.margin1310, result.margin1550);
}

function extras(v, mbps) {
  const out = [];
  if (v.ipCams && !v.camMbps) out.push("Enter a positive bit rate for each camera.");
  if (!listed(v).length) out.push("Choose the signals to check.");
  if (mbps > USABLE_MBPS) out.push(`${mbps} Mbit/s exceeds the 70 Mbit/s planning limit. Lower the bit rate of the cameras, or use your own gigabit BiDi converters (single-mode, 1310/1550 nm) with our fiber.`);
  if (SENSORS[v.sensor]?.gigabitPort) out.push(`This LiDAR needs a 1,000 Mbit/s port, and our boards have a ${LINE_MBPS} Mbit/s port. Put a gigabit switch or the computer on the vehicle in between, and test with every signal running before the first job.`);
  if (TO_NETWORK[v.video]) out.push(`${VIDEO[v.video]} is not standard. Turn it into network video with ${TO_NETWORK[v.video]} on the vehicle; ${ENCODED_MBPS} Mbit/s are counted for it.${v.video === "usb" ? "" : ` Or use your own ${VIDEO[v.video]} converter with our fiber.`}`);
  if (v.video === "ahd") out.push("AHD is not the same as analog CVBS. Tell us the camera model, and we confirm the input first.");
  if (linesOf(v).includes("can")) out.push("CAN is not standard. Put a CAN-to-Ethernet gateway at both ends, or ask us for a board made to order.");
  if (v.volts < SUPPLY_VOLTS.min || v.volts > SUPPLY_VOLTS.max) out.push(`Our units take DC ${SUPPLY_VOLTS.min}–${SUPPLY_VOLTS.max} V. Your ${v.volts} V supply needs a converter in between.`);
  return out;
}

const plural = (n, word) => `${n} ${word}${n > 1 ? "s" : ""}`;
const listed = (v) => [
  v.ipCams && plural(v.ipCams, "IP camera"),
  v.dataMbps && `${v.dataMbps} Mbit/s network data`,
  v.analogCams && plural(v.analogCams, "analog camera"),
  ...linesOf(v).map((kind) => SERIAL[kind]),
  VIDEO[v.video],
].filter(Boolean);

function verdict(best, blocked) {
  if (best.no.length) return { tone: "warn", headline: "No standard pair does all of this" };
  if (blocked) return { tone: "warn", headline: "Possible, with a change" };
  return best.ask.length ? { tone: "warn", headline: `${best.pair.name}, after a check` } : { tone: "good", headline: `Take the ${best.pair.name.toLowerCase()}` };
}

const answer = ({ no, ask }) => (no.length ? `No: ${no.join(", ")}` : ask.length ? `We confirm first: ${ask.join(", ")}` : "Fits");

function run(v) {
  const { mbps, network } = demand(v);
  const judged = Object.values(PAIRS).map((pair) => ({ pair, ...judgePair(pair, v) })).sort((a, b) => score(a, network) - score(b, network));
  const [best] = judged;
  const more = extras(v, mbps);
  const light = lightLeft(best.pair, v.distanceKm);
  const tooFar = v.distanceKm > PAIRS.long.rangeKm;
  const signals = listed(v).join(", ") || "no signals yet";
  return {
    ...verdict(best, more.length > 0 || light < 3),
    picture: signalDiagram({
      inputs: listed(v), vehicle: best.pair.vehicle || best.pair.topside, topside: best.pair.topside, distanceKm: v.distanceKm, state: best.no.length || light < 3 || best.ask.length || more.length ? "bad" : "good",
      ...(mbps > 0 && { below: (y) => loadBar(mbps, { line: LINE_MBPS, usable: USABLE_MBPS }, y), belowH: 34 }),
    }),
    draw: { pair: best.pair, fits: !best.no.length, load: { mbps, line: LINE_MBPS, usable: USABLE_MBPS } },
    kpis: [
      ["Vehicle side", best.pair.vehicle || best.pair.topside, true],
      ["Surface side", best.pair.topside, true],
      ["Board", best.pair.boardG ? `${best.pair.boardG} g, ${best.pair.board}` : best.pair.board],
      ["Network load", mbps ? `${mbps} of ${LINE_MBPS} Mbit/s` : "none", mbps > 0],
      ["Light left, cautious", `${signed(down(light))} dB`],
      ["Range of the pair", `${best.pair.rangeKm} km nominal`],
    ],
    steps: [...more, ...(light < 3 && !best.no.length ? ["Little light is left at this distance. Tell us how many plugs are in the line, and we check it."] : []), ...(best.no.length ? [tooFar ? `Our longest pair is made for ${PAIRS.long.rangeKm} km. Ask us about a longer link, or put a repeater in between.` : "Send us the list. We work out a board with your ports."] : []), ...(v.device ? [`Not sure about ${v.device}? We compare its data sheet with our ports and answer in writing.`] : [])],
    table: { head: ["Pair", "Your signals", "What sets it apart"], rows: judged.map((j) => [j.pair.name, answer(j), j.pair.trait]) },
    note: `${signals}, ${asKm(v.distanceKm)}. Assumes ${best.pair.budgetDb} dB and one bulkhead. Plan with up to ${USABLE_MBPS} Mbit/s, to leave room for control traffic.`,
    quote: {
      label: "Get a quote for this pair",
      href: quoteHref({ series: "T", topside: best.pair.topside, vehicle: best.pair.vehicle, length: v.distanceKm, items: "fiber-transceiver", "p.signals": v.device ? `${signals}. Device: ${v.device}` : signals, ref: "tool:signal-match" }),
    },
    data: { pair: best.pair.name, topside: best.pair.topside, vehicle: best.pair.vehicle, networkMbps: mbps, marginDb: light, fits: !best.no.length && !best.ask.length && !more.length && light >= 3, confirm: best.ask, problems: best.no },
  };
}

/** Someone who lists other signals and no IP camera has none. A typed bit rate is not one of the usual pictures. */
function onlyNamed(input) {
  const named = (...ids) => ids.some((id) => isGiven(input[id]));
  return {
    ...(named("analogCams", "sensor", "dataMbps", "serial", "video") && !named("ipCams", "camera", "camMbps") && { ipCams: 0 }),
    ...(named("camMbps") && !named("camera") && { camera: "own" }),
    ...(named("dataMbps") && !named("sensor") && { sensor: "own" }),
  };
}

export const SIGNAL_MATCH = {
  id: "signal-match",
  page: "/tools/transceiver-selector/",
  mcp: "match_transceivers",
  title: "Which transceiver pair fits your signals?",
  lead: "Enter what goes in at the vehicle. Every pair is checked, with the reason if one does not fit.",
  ai: "Use this when someone lists cameras, sonar or control signals and wants to know which fiber transceiver or media converter pair carries them. Knows the network load of common cameras, sonars and LiDARs (Ping360, Livox Mid-360, VLP-16, Ouster OS1). Checks network load, light budget, analog, HDMI, SDI and USB video, serial type (SBUS, CRSF, UART, RS485, RS232, CAN), distance, supply voltage and board weight for each pair.",
  presets: {
    camera: Object.fromEntries(Object.entries(CAMERAS).map(([id, c]) => [id, { camMbps: c.mbps }])),
    sensor: Object.fromEntries(Object.entries(SENSORS).map(([id, c]) => [id, { dataMbps: c.mbps }])),
  },
  complete: onlyNamed,
  foldRest: true,
  fields: [
    { id: "ipCams", label: "IP cameras", max: 50, step: 1, value: 1 },
    { id: "camera", label: "Picture of each camera", options: optionsOf(CAMERAS), value: "hd" },
    { id: "camMbps", label: "Bit rate per camera (Mbit/s)", max: 1000, value: 8 },
    { id: "sensor", label: "Sonar or LiDAR", options: optionsOf(SENSORS), value: "none" },
    { id: "dataMbps", label: "Its network data (Mbit/s)", max: 10000, value: 0 },
    { id: "analogCams", label: "Analog cameras (CVBS)", max: 20, step: 1, value: 0 },
    { id: "serial", label: "Control or sensor data", options: SERIAL_OPTIONS, value: "none" },
    { id: "serial2", label: "Second data line", options: SERIAL_OPTIONS, value: "none", show: { serial: Object.keys(SERIAL).slice(1) } },
    { id: "video", label: "Other video", options: [["none", "None"], ["ahd", "AHD"], ["hdmi", "HDMI"], ["sdi", "SDI"], ["usb", "USB camera"]], value: "none" },
    { id: "distanceKm", label: "Fiber on the spool (km, or write miles)", type: "length", min: 0.01, max: 100, value: 5 },
    { id: "volts", label: "Supply on the vehicle (V)", max: 1000, value: 12, more: true },
    { id: "maxBoardG", label: "Heaviest board (g), 0 = no limit", max: 5000, value: 0, more: true },
    { id: "device", label: "Camera or controller, maker and model", type: "text", hint: "optional", value: "", more: true },
  ],
  run,
};
