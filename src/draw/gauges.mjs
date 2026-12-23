/** Small instruments for the calculators: a length laid out to scale, a battery with what the route takes, a reading in its limits. */
import { BAD, GOOD, HAIR, INK, INK_2, INK_3, LIVE, WARN, caps, dimension, figure, hatch, path, rect, svg, text, textWidth } from "./svg.mjs";

const W = 360;
const LEFT = 12;
const RIGHT = W - 12;
const ROOM = RIGHT - LEFT;
/** Out, extra, back: three steps of one blue. The reserve is hatched, so it is never colour alone. */
const TONES = ["#075985", "#0284c7", "#7cc4ea"];
const LINE = 19;

const number = (n) => n.toLocaleString("en-US", { maximumFractionDigits: n < 10 ? 2 : n < 100 ? 1 : 0 });

/** Never more than there is, never less than is needed. */
const rounded = (n, way) => number(way(n * (n < 10 ? 100 : n < 100 ? 10 : 1) + (way === Math.floor ? 1e-6 : -1e-6)) / (n < 10 ? 100 : n < 100 ? 10 : 1));

/** One bar from pieces that follow each other. A piece without a tone is hatched. */
function bar(pieces, scale, y, h) {
  let x = LEFT;
  return pieces.map((p) => {
    const w = p.value * scale;
    const at = x;
    x += w;
    if (w < 0.5) return "";
    const width = Math.max(1, w - 1.5);
    return p.tone ? rect(at, y, width, h, { fill: p.tone }) : rect(at, y, width, h, { fill: "#fff", stroke: INK_3 }) + hatch(at, y, width, h, { step: 6, stroke: INK_3 });
  }).join("");
}

/** Names and values below a bar, one row each. */
const legend = (pieces, y, unit) => pieces.map((p, i) => {
  const at = y + i * LINE;
  const box = p.tone ? rect(LEFT, at - 9, 12, 10, { fill: p.tone }) : rect(LEFT, at - 9, 12, 10, { fill: "#fff", stroke: INK_3 }) + hatch(LEFT, at - 9, 12, 10, { step: 4, stroke: INK_3 });
  return box + text(LEFT + 20, at, p.name, { size: 12, fill: INK_2 }) + figure(RIGHT, at, `${number(p.value)} ${unit}`, { size: 12, weight: 600, anchor: "end" });
}).join("");

/** Fiber for one run, laid out to scale above the spool that holds it. pieces: [{ name, value }], the last one is the reserve. */
export function lengthBar({ pieces, holdsKm, spoolName }) {
  const shown = pieces.map((p, i) => ({ ...p, tone: i === pieces.length - 1 ? "" : TONES[i] })).filter((p) => p.value > 0.0005);
  const need = shown.reduce((sum, p) => sum + p.value, 0);
  const scale = ROOM / Math.max(need, holdsKm);
  const short = holdsKm < need - 0.005;
  const top = 52;
  const inner = [
    dimension([LEFT, 34], [LEFT + need * scale, 34], need * scale > 70 ? `${number(need)} km` : "", { size: 13 }),
    caps(LEFT, 14, "One run, to scale"),
    bar(shown, scale, top, 24),
    rect(LEFT, top + 32, holdsKm * scale, 14, { rx: 3, fill: "#fff", stroke: short ? BAD : GOOD, "stroke-width": 1.8 }),
    path(Array.from({ length: Math.max(0, Math.floor((holdsKm * scale - 6) / 5)) }, (_, i) => `M${LEFT + 5 + i * 5} ${top + 35}v8`).join(""), { stroke: "#eab308", "stroke-width": 1.4 }),
    text(LEFT, top + 62, `${spoolName} holds ${number(holdsKm)} km`, { size: 12, weight: 600 }),
    legend(shown, top + 88, "km"),
  ].join("");
  return svg(W, top + 88 + shown.length * LINE - 6, `${number(need)} km of fiber for one run, ${spoolName} holds ${number(holdsKm)} km`, inner, { role: "img" });
}

/** What the route takes, above the battery it has to come from. usable: what is left after cold and reserve. */
export function batteryBar({ pieces, usable, total, unit, note = "" }) {
  const shown = pieces.map((p, i) => ({ ...p, tone: TONES[i] })).filter((p) => p.value > 0);
  const need = shown.reduce((sum, p) => sum + p.value, 0);
  const scale = (ROOM - 8) / Math.max(need, total);
  const enough = need <= usable;
  const limit = LEFT + usable * scale;
  const held = [{ name: "You may use", value: usable, tone: enough ? "#a7d8c0" : "#f3b6b6" }, { name: "Reserve and cold", value: total - usable }];
  const inner = [
    caps(LEFT, 14, `Your route takes${note && `, ${note}`}`),
    bar(shown, scale, 22, 24),
    figure(RIGHT, 14, `${rounded(need, Math.ceil)} ${unit}`, { size: 13, weight: 700, fill: enough ? INK : BAD, anchor: "end" }),
    caps(LEFT, 66, "Your battery"),
    bar(held, scale, 74, 30),
    rect(LEFT - 2, 72, total * scale + 3, 34, { rx: 4, fill: "none", stroke: INK, "stroke-width": 1.8 }),
    rect(LEFT + total * scale + 1, 82, 6, 14, { rx: 1.5, fill: INK }),
    path(`M${limit} 18V112`, { stroke: enough ? GOOD : BAD, "stroke-width": 2, "stroke-dasharray": "5 3" }),
    figure(LEFT + 8, 94, `${rounded(usable, Math.floor)} ${unit}`, { size: 12.5, weight: 700 }),
    legend([...shown, held[1]].filter((p) => p.value > 0), 132, unit),
  ].join("");
  const rows = shown.length + (held[1].value > 0 ? 1 : 0);
  return svg(W, 132 + rows * LINE - 6, `The route takes ${number(need)} of ${number(usable)} ${unit} that you may use`, inner, { role: "img" });
}

const STATE = (r) => (r.loss > r.high ? BAD : r.loss < r.low ? WARN : GOOD);

/** One scale per wavelength: the green zone is normal, the pointer is the reading. rows: [{ nm, loss, low, typical, high }] */
export function readingGauge(rows) {
  const max = Math.max(...rows.map((r) => Math.max(r.high * 1.35, r.loss * 1.12, 0.5)));
  const at = (dB) => LEFT + (Math.max(0, dB) / max) * ROOM;
  const step = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50].find((s) => max / s <= 8) ?? 100;
  const ticks = Array.from({ length: Math.floor(max / step) + 1 }, (_, i) => i * step);
  const one = (r, i) => {
    const y = 22 + i * 92;
    const x = at(r.loss);
    const colour = STATE(r);
    const words = `${number(r.loss)} dB`;
    const wide = textWidth(words, 13) + 14;
    const box = Math.min(RIGHT - wide, Math.max(LEFT + 62, x - wide / 2));
    return figure(LEFT, y + 3, `${r.nm} nm`, { size: 12, weight: 700 })
      + rect(LEFT, y + 22, ROOM, 16, { fill: "#f1f5f9", stroke: HAIR }) + rect(at(r.low), y + 22, at(r.high) - at(r.low), 16, { fill: "#bfe5d2" })
      + path(ticks.map((t) => `M${at(t)} ${y + 38}v5`).join(""), { stroke: INK_3 }) + ticks.map((t) => (at(t) < RIGHT - 8 ? figure(at(t), y + 54, number(t), { size: 10, fill: INK_3, anchor: t ? "middle" : "start" }) : "")).join("")
      + path(`M${at(r.high)} ${y + 18}v24`, { stroke: INK, "stroke-width": 2 }) + (r.typical === null ? "" : path(`M${at(r.typical)} ${y + 22}v16`, { stroke: GOOD, "stroke-width": 1.5, "stroke-dasharray": "3 2" }))
      + rect(box, y - 11, wide, 20, { rx: 3, fill: colour }) + figure(box + wide / 2, y + 3.5, words, { size: 13, weight: 700, fill: "#fff", anchor: "middle" })
      + path(`M${x} ${y + 9}V${y + 40}`, { stroke: colour, "stroke-width": 2.5 }) + path(`M${x - 5} ${y + 15}l5 7l5 -7z`, { fill: colour, stroke: "none" });
  };
  const y = 22 + rows.length * 92 - 14;
  const key = rect(LEFT, y - 9, 12, 10, { fill: "#bfe5d2" }) + text(LEFT + 18, y, "normal", { size: 12, fill: INK_2 }) + path(`M${LEFT + 84} ${y - 10}v12`, { stroke: INK, "stroke-width": 2 }) + text(LEFT + 92, y, "limit", { size: 12, fill: INK_2 }) + (rows.every((r) => r.typical === null) ? "" : path(`M${LEFT + 144} ${y - 10}v12`, { stroke: GOOD, "stroke-width": 1.5, "stroke-dasharray": "3 2" }) + text(LEFT + 152, y, "usual", { size: 12, fill: INK_2 }));
  return svg(W, y + 10, rows.map((r) => `${r.nm} nm: ${number(r.loss)} dB, limit ${number(r.high)} dB`).join("; "), rows.map(one).join("") + key, { role: "img" });
}

/** Network load of the 100 Mbit/s line, with the mark up to which we plan. */
export function loadBar(mbps, { line, usable }, y) {
  const x = LEFT + 76;
  const room = RIGHT - x - 62;
  const share = Math.min(1, mbps / line);
  const colour = mbps > line ? BAD : mbps > usable ? WARN : LIVE;
  return text(LEFT, y + 10, "Network", { size: 12, fill: INK_2 }) + rect(x, y, room, 12, { fill: "#f1f5f9", stroke: HAIR }) + rect(x, y, room * share, 12, { fill: colour })
    + path(`M${x + room * (usable / line)} ${y - 4}v20`, { stroke: INK, "stroke-width": 1.5, "stroke-dasharray": "3 2" }) + figure(RIGHT, y + 10, `${number(mbps)}/${line} M`, { size: 11.5, weight: 600, anchor: "end" });
}
