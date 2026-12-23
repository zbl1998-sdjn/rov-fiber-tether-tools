/** A distance that is not known to the meter: cautious, usual and best case on one scale. The planned job is a marker that can be moved. */
import { BAD, GOOD, HAIR, INK, INK_2, INK_3, WARN, caps, circle, el, figure, hatch, path, rect, svg, text, textWidth } from "./svg.mjs";
import { BANDS, BAND_NAMES, certainty, kmDown } from "../field/bands.mjs";

const W = 360;
const LEFT = 14;
const RIGHT = W - 14;
const BAR_Y = 54;
const BAR_H = 16;
const MIDDLE = BAR_Y + BAR_H / 2;
const LOOK = {
  cautious: { fill: "#0f8a63" },
  usual: { fill: "#8fd3b6" },
  best: { fill: "#fff", stroke: "#8fd3b6", hatched: true },
};
const MARKER = { sure: GOOD, likely: WARN, lucky: WARN, no: BAD };

/** Longer than anything the scale has to show: "no limit". */
const wordsFor = (km) => (Number.isFinite(km) ? `${kmDown(km).toLocaleString("en-US")} km` : "no limit");

function swatch(x, y, w, h, look) {
  return rect(x, y, w, h, { fill: look.fill, ...(look.stroke && { stroke: look.stroke }) }) + (look.hatched ? hatch(x, y, w, h, { step: 6, stroke: "#8fd3b6" }) : "");
}

/** A round end for the scale, so that it changes in steps and not with every meter. */
function scaleFor(bands, planned) {
  const longest = Math.max(planned * 1.15, ...BANDS.map((b) => bands[b]).filter(Number.isFinite).map((km) => Math.min(km, planned * 6)), 0.05);
  const step = [-2, -1, 0, 1, 2].flatMap((e) => [1, 2, 5].map((k) => k * 10 ** e)).find((s) => longest / s <= 6) ?? 1000;
  const count = Math.ceil(longest / step - 1e-9);
  return { max: count * step, ticks: Array.from({ length: count + 1 }, (_, i) => Number((i * step).toFixed(2))) };
}

/** The three zones, each from the end of the one before. */
function zones(bands, at) {
  let from = 0;
  return BANDS.map((band) => {
    const to = Math.max(from, bands[band]);
    const [x, end] = [at(from), at(to)];
    from = to;
    return el("g", {}, swatch(x, BAR_Y, Math.max(0, end - x), BAR_H, LOOK[band]));
  }).join("");
}

function marker(planned, bands, at) {
  const colour = MARKER[certainty(planned, bands)];
  const words = `your ${planned.toLocaleString("en-US")} km`;
  const wide = textWidth(words, 12.5) + 10;
  const x = at(planned);
  const box = Math.min(RIGHT - wide, Math.max(LEFT, x - wide / 2));
  return el("g", { "data-drag-km": "1" }, [
    rect(x - 22, 18, 44, 62, { fill: "transparent" }), // room for a finger
    rect(box, 22, wide, 20, { rx: 4, fill: colour }),
    text(box + wide / 2, 36, words, { size: 12.5, weight: 700, fill: "#fff", anchor: "middle" }),
    path(`M${x} 42V${MIDDLE}`, { stroke: colour, "stroke-width": 2.5 }),
    circle(x, MIDDLE, 9, { fill: "#fff", stroke: colour, "stroke-width": 3 }),
    path(`M${x - 2} ${MIDDLE - 3}v6M${x + 2} ${MIDDLE - 3}v6`, { stroke: colour, "stroke-width": 1.6 }),
  ].join(""));
}

const axis = (ticks, at) => path(ticks.map((t) => `M${at(t)} ${BAR_Y + BAR_H}v4`).join(""), { stroke: INK_3 })
  + ticks.map((t, i) => figure(at(t), BAR_Y + BAR_H + 16, t.toLocaleString("en-US"), { size: 10.5, fill: INK_3, anchor: i === 0 ? "start" : i === ticks.length - 1 ? "end" : "middle" })).join("");

const columns = (bands, names) => BANDS.map((band, i) => {
  const x = LEFT + i * 113;
  return swatch(x, 104, 4, 31, LOOK[band]) + figure(x + 12, 117, wordsFor(bands[band]), { size: 15, weight: 700, fill: INK }) + text(x + 12, 132, names[band], { size: 12, fill: INK_2 });
}).join("");

/** bands: { cautious, usual, best } in km. planned: the job in km. names: other words for the three. */
export function bandScale({ title, bands, planned, names = BAND_NAMES }) {
  const { max, ticks } = scaleFor(bands, planned);
  const at = (km) => LEFT + (Math.min(km, max) / max) * (RIGHT - LEFT);
  const inner = [
    caps(LEFT, 12, title),
    rect(LEFT, BAR_Y, RIGHT - LEFT, BAR_H, { fill: "#f1f5f9", stroke: HAIR }),
    zones(bands, at),
    axis(ticks, at),
    columns(bands, names),
    marker(planned, bands, at),
  ].join("");
  return svg(W, 140, `${title}: ${BANDS.map((b) => `${names[b].toLowerCase()} ${wordsFor(bands[b])}`).join(", ")}. Planned: ${planned} km`, inner, { role: "img", "data-from": LEFT, "data-to": RIGHT, "data-max": max });
}
