/** Pull over distance: the dragged cable climbs with every bend, the fiber from a spool stays at the bottom. */
import { availableN, newtons } from "../field/kit.mjs";
import { BAD, HAIR, INK_2, INK_3, circle, el, figure, path, rect, soft, svg, text, textWidth } from "./svg.mjs";

const W = 360;
const H = 252;
const FROM = 44;
const TO = W - 14;
const TOP = 52;
const BASE = H - 40;
const CABLE_LINE = "#c2410c";
const FIBER_LINE = "#0369a1";

const nice = (max, count) => [1, 2, 5].flatMap((k) => [-2, -1, 0, 1, 2, 3, 4].map((e) => k * 10 ** e)).sort((a, b) => a - b).find((s) => max / s <= count);
const short = (n) => (n >= 10000 ? `${Math.round(n / 1000)}k` : n.toLocaleString("en-US", { maximumFractionDigits: 2 }));
const plain = (words) => words.split(" (")[0];

/** The room between two curves, kept inside the chart. */
function area([low, high], lengthM, x, y, maxN) {
  const along = (pullOf) => Array.from({ length: 61 }, (_, i) => (lengthM * i) / 60).map((m) => `${x(m).toFixed(1)} ${y(Math.min(pullOf(m), maxN)).toFixed(1)}`);
  return `M${along(high).join("L")}L${along(low).reverse().join("L")}Z`;
}

/** Points of a curve, cut off where it leaves the chart. */
function curve(pullOf, lengthM, x, y, maxN) {
  const points = [];
  for (let i = 0; i <= 60; i += 1) {
    const m = (lengthM * i) / 60;
    const n = pullOf(m);
    points.push([x(m), y(Math.min(n, maxN))]);
    if (n > maxN) break;
  }
  return `M${points.map((p) => p.map((v) => v.toFixed(1)).join(" ")).join("L")}`;
}

function limitLine(y, words, dashed) {
  return path(`M${FROM} ${y}H${TO}`, { stroke: INK_2, "stroke-width": 1.5, ...(dashed && { "stroke-dasharray": "6 4" }) }) + text(FROM + 6, y - 5, words, { size: 11, fill: INK_2, ...soft() });
}

/** Name and end value of both lines. */
const key = (cableN, fiberN) => [["Dragged cable", cableN, CABLE_LINE], ["Fiber from a spool", fiberN, FIBER_LINE]].map(([name, n, colour], i) => {
  const x = 10 + i * 172;
  return rect(x, 8, 4, 28, { fill: colour }) + figure(x + 11, 20, plain(newtons(n)), { size: 14, weight: 700 }) + text(x + 11 + textWidth(plain(newtons(n)), 14) + 6, 20, newtons(n).split(" (")[1]?.replace(")", "") ?? "", { size: 10.5, fill: INK_2 }) + text(x + 11, 34, name, { size: 11.5, fill: INK_2 });
}).join("");

/** cable(m), fiber(m): pull in newtons after m meters. between: the lowest and the highest cable curve. leftN: what the vehicle can pull. half: the part we plan with. */
export function pullChart({ cable, between, fiber, lengthM, leftN, half }) {
  const [cableN, fiberN] = [cable(lengthM), fiber(lengthM)];
  // A pull far above the vehicle leaves the chart at the top, otherwise its limit could not be read any more.
  const maxN = Math.max(1, leftN > 0 ? Math.min(Math.max(cableN, leftN), leftN * 2.4) : cableN) * 1.12;
  const x = (m) => FROM + (m / lengthM) * (TO - FROM);
  const y = (n) => BASE - (n / maxN) * (BASE - TOP);
  const stepN = nice(maxN, 5);
  const stepKm = nice(lengthM / 1000, 5);
  const across = Array.from({ length: Math.floor(maxN / stepN) + 1 }, (_, i) => i * stepN);
  const along = Array.from({ length: Math.floor(lengthM / 1000 / stepKm + 1e-9) + 1 }, (_, i) => i * stepKm);
  const out = cableN > maxN;
  const inner = [
    key(cableN, fiberN),
    leftN > 0 ? rect(FROM, TOP, TO - FROM, y(leftN) - TOP, { fill: BAD, opacity: 0.08 }) : "",
    across.map((n) => path(`M${FROM} ${y(n)}H${TO}`, { stroke: n ? HAIR : INK_3 }) + figure(FROM - 6, y(n) + 4, short(n), { size: 10, fill: INK_3, anchor: "end" })).join(""),
    along.map((km) => path(`M${x(km * 1000)} ${BASE}v5`, { stroke: INK_3 }) + figure(x(km * 1000), BASE + 17, short(km), { size: 10, fill: INK_3, anchor: "middle" })).join(""),
    text(FROM - 6, TOP - 5, "N", { size: 11, fill: INK_3, anchor: "end" }),
    text((FROM + TO) / 2, H - 8, "km from the entrance", { size: 11, fill: INK_3, anchor: "middle" }),
    between ? path(area(between, lengthM, x, y, maxN), { fill: CABLE_LINE, opacity: 0.16 }) : "",
    path(curve(fiber, lengthM, x, y, maxN), { stroke: FIBER_LINE, "stroke-width": 2.5 }),
    path(curve(cable, lengthM, x, y, maxN), { stroke: CABLE_LINE, "stroke-width": 2.5, "stroke-linejoin": "round" }),
    leftN > 0 ? limitLine(y(leftN), `Your vehicle pulls ${availableN(leftN)}`) + (y(leftN * half) - y(leftN) > 18 ? limitLine(y(leftN * half), "Half of it: plan up to here", true) : "") : "",
    circle(TO, y(fiberN), 4, { fill: FIBER_LINE, stroke: "#fff", "stroke-width": 1.5 }),
    out ? "" : circle(TO, y(cableN), 4, { fill: CABLE_LINE, stroke: "#fff", "stroke-width": 1.5 }),
  ].join("");
  return svg(W, H, `Pull after ${short(lengthM / 1000)} km: dragged cable ${newtons(cableN)}, fiber from a spool ${newtons(fiberN)}, vehicle ${availableN(leftN)}`, inner, { role: "img" });
}

const BOX_H = 26;
const block = (x, y, w, h, extra = {}) => rect(x, y, w, h, { rx: 3, fill: "#fff", stroke: INK_2, "stroke-width": 1.3, ...extra });

/**
 * What goes in at the vehicle, through the pair, to the surface. inputs: names. below: extra SVG under the diagram.
 * state: "good" or anything else, then the vehicle unit is outlined in red.
 */
export function signalDiagram({ inputs, vehicle, topside, distanceKm, state, below = () => "", belowH = 0 }) {
  const rows = inputs.length > 5 ? [...inputs.slice(0, 4), `${inputs.length - 4} more`] : inputs.length ? inputs : ["No signals yet"];
  const top = 30;
  const h = Math.max(74, rows.length * (BOX_H + 6) - 6);
  const mid = top + h / 2;
  const first = mid - (rows.length * (BOX_H + 6) - 6) / 2;
  const edge = state === "good" ? {} : { stroke: BAD, "stroke-width": 2 };
  const size = (sku) => Math.min(10.5, 74 / (sku.length * 0.6));
  const unit = (px, name, sku, w, more) => block(px, mid - 30, w, 60, more) + text(px + w / 2, mid - 6, name, { size: 11.5, weight: 700, anchor: "middle" }) + figure(px + w / 2, mid + 12, sku, { size: size(sku), fill: INK_2, anchor: "middle" });
  const wires = rows.map((name, i) => {
    const y = first + i * (BOX_H + 6) + BOX_H / 2;
    return path(`M112 ${y}H122V${mid - 20 + (40 * (i + 0.5)) / rows.length}H134`, { stroke: INK_3, "stroke-width": 1.3 }) + block(6, y - BOX_H / 2, 106, BOX_H) + text(14, y + 4, name, { size: Math.min(11.5, 92 / (name.length * 0.56)), weight: 600 });
  }).join("");
  const words = `${distanceKm} km`;
  const inner = [
    text(6, 14, "On the vehicle", { size: 11, weight: 600, fill: INK_3 }),
    text(W - 6, 14, "At the surface", { size: 11, weight: 600, fill: INK_3, anchor: "end" }),
    wires,
    path(`M216 ${mid}H272`, { stroke: "#a16207", "stroke-width": 5 }) + path(`M216 ${mid}H272`, { stroke: "#eab308", "stroke-width": 3 }),
    figure(244, mid - 9, words, { size: Math.min(11.5, 50 / (words.length * 0.6)), weight: 700, anchor: "middle" }),
    text(244, mid + 18, "one fiber", { size: 10.5, fill: INK_3, anchor: "middle" }),
    unit(134, "Board", vehicle, 82, edge),
    unit(272, "Unit", topside, 82, edge),
    el("g", {}, below(top + h + 16)),
  ].join("");
  return svg(W, top + h + 8 + belowH, `${rows.join(", ")} through ${vehicle} and ${topside} over ${distanceKm} km`, inner, { role: "img" });
}
